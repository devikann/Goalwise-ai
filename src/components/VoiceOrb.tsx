import React from 'react';
import { Mic, MicOff, Loader2, Volume2, Sparkles, Radio, Zap, AudioWaveform } from 'lucide-react';

interface VoiceOrbProps {
  isRecording: boolean;
  isAgentThinking: boolean;
  isSpeaking: boolean;
  audioLevel: number; // 0 to 1
  interimTranscript: string;
  errorMessage?: string | null;
  onClearError?: () => void;
  onToggleRecording: () => void;
  onStopSpeaking: () => void;
  onQuickPrompt?: (prompt: string) => void;
}

export const VoiceOrb: React.FC<VoiceOrbProps> = ({
  isRecording,
  isAgentThinking,
  isSpeaking,
  audioLevel,
  interimTranscript,
  errorMessage,
  onClearError,
  onToggleRecording,
  onStopSpeaking,
  onQuickPrompt,
}) => {
  // Dynamic scale from audio input (1.0 to 1.3)
  const dynamicScale = 1 + Math.min(0.3, (audioLevel || 0) * 0.3);

  const quickPrompts = [
    "Save ₹80,000 for a laptop in 8 months",
    "I have ₹15,000 spare a month",
    "What if I save ₹2,000 more?",
    "Emergency fund status",
  ];

  return (
    <div className="bg-white text-slate-900 rounded-2xl border border-slate-200/90 shadow-2xs p-6 relative overflow-hidden mb-6 flex flex-col items-center justify-center">
      {/* Voice Status Pill */}
      <div className="z-10 mb-3">
        {isRecording ? (
          <div className="flex items-center gap-2 px-3.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold animate-pulse shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
            <Radio className="w-3.5 h-3.5 text-rose-600" />
            Listening... (Tap orb to process)
          </div>
        ) : isAgentThinking ? (
          <div className="flex items-center gap-2 px-3.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold shadow-2xs">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
            Computing financial plan...
          </div>
        ) : isSpeaking ? (
          <div className="flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold shadow-2xs">
            <Volume2 className="w-3.5 h-3.5 animate-bounce text-emerald-600" />
            Speaking response (Tap orb to pause)
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            Voice AI Financial Advisor
          </div>
        )}
      </div>

      {/* Central Interactive Voice Orb Button */}
      <div className="relative flex items-center justify-center my-3 z-10">
        {/* Pulse rings when recording */}
        {isRecording && (
          <>
            <div
              className="absolute w-36 h-36 rounded-full bg-rose-500/10 animate-ping pointer-events-none"
              style={{ animationDuration: '2s' }}
            />
            <div
              className="absolute w-44 h-44 rounded-full border border-rose-300 pointer-events-none transition-transform duration-100"
              style={{ transform: `scale(${dynamicScale})` }}
            />
          </>
        )}

        {isSpeaking && (
          <div className="absolute w-36 h-36 rounded-full bg-emerald-500/15 animate-pulse pointer-events-none" />
        )}

        <button
          id="btn-voice-orb"
          onClick={() => {
            if (isSpeaking) {
              onStopSpeaking();
            } else {
              onToggleRecording();
            }
          }}
          disabled={isAgentThinking}
          className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full relative flex items-center justify-center transition-all duration-200 transform active:scale-95 focus:outline-none cursor-pointer shadow-sm ${
            isRecording
              ? 'bg-rose-600 text-white ring-4 ring-rose-200 shadow-rose-500/20'
              : isAgentThinking
              ? 'bg-indigo-600 text-white ring-4 ring-indigo-200 animate-pulse'
              : isSpeaking
              ? 'bg-emerald-600 text-white ring-4 ring-emerald-200 shadow-emerald-500/20'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white ring-4 ring-emerald-100 hover:ring-emerald-200'
          }`}
          style={{
            transform: isRecording ? `scale(${dynamicScale})` : undefined,
          }}
        >
          {isRecording ? (
            <MicOff className="w-9 h-9 text-white animate-pulse" />
          ) : isAgentThinking ? (
            <Loader2 className="w-9 h-9 text-white animate-spin" />
          ) : isSpeaking ? (
            <Volume2 className="w-9 h-9 text-white animate-pulse" />
          ) : (
            <Mic className="w-9 h-9 text-white" />
          )}
        </button>
      </div>

      {/* Waveform visualizer */}
      {isRecording && (
        <div className="flex items-center gap-1 my-2 h-6 z-10">
          {[0.3, 0.6, 0.9, 0.4, 1.0, 0.8, 0.5, 0.95, 0.35, 0.7, 0.4].map((h, i) => {
            const dynamicH = Math.max(4, Math.round(h * 24 * (0.4 + (audioLevel || 0.3) * 0.6)));
            return (
              <div
                key={i}
                className="w-1 bg-rose-500 rounded-full transition-all duration-75"
                style={{ height: `${dynamicH}px` }}
              />
            );
          })}
        </div>
      )}

      {/* Live Interim Transcript */}
      {isRecording && interimTranscript && (
        <div className="z-10 mt-2 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 max-w-md text-center text-xs text-slate-800 shadow-2xs font-medium">
          <span className="text-slate-400 mr-1">“</span>
          {interimTranscript}
          <span className="text-slate-400 ml-1">”</span>
        </div>
      )}

      {/* Error / Permission Diagnostic Alert */}
      {errorMessage && (
        <div className="z-10 mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 max-w-md text-center text-xs text-amber-900 shadow-2xs">
          <p className="font-semibold mb-1 text-amber-950">Microphone Notice</p>
          <p className="text-[11px] text-amber-800 mb-2">{errorMessage}</p>
          {onClearError && (
            <button
              onClick={onClearError}
              className="px-2.5 py-1 bg-amber-200/80 hover:bg-amber-200 text-amber-900 font-semibold rounded-lg text-[10px] cursor-pointer"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Prompt suggestions chips */}
      {!isRecording && !isAgentThinking && onQuickPrompt && (
        <div className="z-10 mt-3 w-full text-center">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Try asking or tapping:
          </p>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {quickPrompts.map((prompt, i) => (
              <button
                key={i}
                onClick={() => onQuickPrompt(prompt)}
                className="text-xs px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 border border-slate-200/90 text-slate-600 transition-colors cursor-pointer text-left"
              >
                "{prompt}"
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

