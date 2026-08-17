/**
 * Audio Recording and Speech Synthesis Utilities for GoalWise AI
 */

export interface VoiceRecorderState {
  isRecording: boolean;
  audioBlob: Blob | null;
  audioBase64: string | null;
  interimTranscript: string;
}

// Check if SpeechRecognition is available in browser
export const hasNativeSpeechRecognition = (): boolean => {
  return typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
};

export class VoiceController {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private speechRecognition: any = null;
  private audioContext: AudioContext | null = null;
  private isSpeaking: boolean = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private currentAudioElement: HTMLAudioElement | null = null;
  private latestTranscript: string = '';

  // Start live speech recognition (if available) + MediaRecorder
  public async startRecording(
    onInterimTranscript?: (text: string) => void,
    onAudioLevel?: (level: number) => void
  ): Promise<MediaStream> {
    this.audioChunks = [];
    this.latestTranscript = '';

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone access is not supported on this browser or connection. Please use HTTPS or Chrome/Edge/Firefox.');
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (e: any) {
      console.warn('getUserMedia with constraints failed, retrying simple audio request:', e);
      // Fallback to basic audio constraint without options
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }

    // 1. MediaRecorder setup with supported mimeType fallback
    let options: MediaRecorderOptions = {};
    if (typeof MediaRecorder !== 'undefined') {
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        options = { mimeType: 'audio/webm;codecs=opus' };
      } else if (MediaRecorder.isTypeSupported('audio/webm')) {
        options = { mimeType: 'audio/webm' };
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        options = { mimeType: 'audio/mp4' };
      } else if (MediaRecorder.isTypeSupported('audio/aac')) {
        options = { mimeType: 'audio/aac' };
      }
    }

    try {
      this.mediaRecorder = new MediaRecorder(stream, options);
    } catch (err) {
      console.warn('MediaRecorder with options failed, falling back to default:', err);
      this.mediaRecorder = new MediaRecorder(stream);
    }

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.audioChunks.push(event.data);
      }
    };
    this.mediaRecorder.start(200);

    // 2. Audio Level Analyzer for visualizer
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.audioContext = new AudioCtx();
        if (this.audioContext.state === 'suspended') {
          await this.audioContext.resume();
        }
        const source = this.audioContext.createMediaStreamSource(stream);
        const analyser = this.audioContext.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const checkLevel = () => {
          if (!this.mediaRecorder || this.mediaRecorder.state !== 'recording') return;
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          const normalized = Math.min(1, avg / 128);
          if (onAudioLevel) onAudioLevel(normalized);
          requestAnimationFrame(checkLevel);
        };
        checkLevel();
      }
    } catch (e) {
      console.warn('Audio analyzer not supported:', e);
    }

    // 3. Native SpeechRecognition for live real-time feedback
    if (hasNativeSpeechRecognition() && onInterimTranscript) {
      try {
        const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        this.speechRecognition = new SpeechRec();
        this.speechRecognition.continuous = true;
        this.speechRecognition.interimResults = true;
        this.speechRecognition.lang = 'en-US';

        let accumulated = '';
        this.speechRecognition.onresult = (event: any) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              accumulated += (accumulated ? ' ' : '') + transcript;
            } else {
              interim += transcript;
            }
          }
          const full = (accumulated + ' ' + interim).trim();
          this.latestTranscript = full;
          onInterimTranscript(full);
        };

        this.speechRecognition.onerror = (e: any) => {
          console.warn('SpeechRecognition warning:', e?.error);
        };

        this.speechRecognition.onend = () => {
          // If still recording, try to restart SpeechRec
          if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
            try {
              this.speechRecognition.start();
            } catch {
              // ignore
            }
          }
        };

        this.speechRecognition.start();
      } catch (err) {
        console.warn('SpeechRecognition initialization error:', err);
      }
    }

    return stream;
  }

  // Stop recording and return audio blob, base64 & transcribed text
  public async stopRecording(): Promise<{ blob: Blob; base64: string; mimeType: string; transcript: string }> {
    return new Promise((resolve) => {
      const finalTranscript = this.latestTranscript;

      if (this.speechRecognition) {
        try {
          this.speechRecognition.onend = null;
          this.speechRecognition.stop();
        } catch {
          // ignore
        }
      }

      if (this.audioContext) {
        try {
          this.audioContext.close();
        } catch {
          // ignore
        }
      }

      if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
        const emptyBlob = new Blob([], { type: 'audio/webm' });
        resolve({ blob: emptyBlob, base64: '', mimeType: 'audio/webm', transcript: finalTranscript });
        return;
      }

      this.mediaRecorder.onstop = async () => {
        const mimeType = this.mediaRecorder?.mimeType || 'audio/webm';
        const blob = new Blob(this.audioChunks, { type: mimeType });

        // Stop all tracks in stream
        if (this.mediaRecorder?.stream) {
          this.mediaRecorder.stream.getTracks().forEach((track) => track.stop());
        }

        const base64 = await blobToBase64(blob);
        resolve({ blob, base64, mimeType, transcript: finalTranscript });
      };

      this.mediaRecorder.stop();
    });
  }

  // Play audio response with native SpeechSynthesis or raw audio
  public speakText(text: string, onStart?: () => void, onEnd?: () => void): void {
    if (typeof window === 'undefined') {
      if (onEnd) onEnd();
      return;
    }

    // Cancel any previous speech
    this.stopSpeaking();

    if (!window.speechSynthesis) {
      if (onEnd) onEnd();
      return;
    }

    // Resume speech synthesis if browser paused it
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch {
      // ignore
    }

    // Clean text of technical tokens or markup for clean voice output
    const cleanSpeech = text
      .replace(/[\*\_#`]/g, '')
      .replace(/₹/g, 'Rupees ')
      .replace(/~/g, 'approximately ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanSpeech) {
      if (onEnd) onEnd();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(cleanSpeech);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    // Pick best English voice if available
    const setVoiceAndSpeak = () => {
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find((v) => v.lang.includes('en-IN') && !v.name.includes('Google')) ||
        voices.find((v) => v.name.includes('Natural') || v.name.includes('Google US English') || v.name.includes('Samantha') || v.name.includes('Karen')) ||
        voices.find((v) => v.lang.startsWith('en'));

      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      utterance.onstart = () => {
        this.isSpeaking = true;
        if (onStart) onStart();
      };

      utterance.onend = () => {
        this.isSpeaking = false;
        this.currentUtterance = null;
        if (onEnd) onEnd();
      };

      utterance.onerror = (e) => {
        console.warn('SpeechSynthesis error:', e);
        this.isSpeaking = false;
        this.currentUtterance = null;
        if (onEnd) onEnd();
      };

      this.currentUtterance = utterance;
      window.speechSynthesis.speak(utterance);
    };

    if (window.speechSynthesis.getVoices().length > 0) {
      setVoiceAndSpeak();
    } else {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.onvoiceschanged = null;
        setVoiceAndSpeak();
      };
      // Fallback timeout in case onvoiceschanged does not fire
      setTimeout(setVoiceAndSpeak, 100);
    }
  }

  public stopSpeaking(): void {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
      this.isSpeaking = false;
      this.currentUtterance = null;
    }
    if (this.currentAudioElement) {
      try {
        this.currentAudioElement.pause();
        this.currentAudioElement = null;
      } catch {
        // ignore
      }
    }
  }

  public getSpeakingState(): boolean {
    return this.isSpeaking;
  }
}

// Convert Blob to pure base64 string
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
