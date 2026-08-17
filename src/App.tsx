import React, { useState, useEffect, useRef } from 'react';
import { Navbar, NavTab } from './components/Navbar.tsx';
import { BudgetHealthBar } from './components/BudgetHealthBar.tsx';
import { VoiceOrb } from './components/VoiceOrb.tsx';
import { TranscriptChat } from './components/TranscriptChat.tsx';
import { GoalCard } from './components/GoalCard.tsx';
import { GoalNegotiationView } from './components/GoalNegotiationView.tsx';
import { WhatIfSimulatorModal } from './components/WhatIfSimulatorModal.tsx';
import { CreateGoalModal } from './components/CreateGoalModal.tsx';
import { ContributeModal } from './components/ContributeModal.tsx';
import { DemoScriptModal } from './components/DemoScriptModal.tsx';
import { DisclaimerBanner } from './components/DisclaimerBanner.tsx';
import {
  Goal,
  Contribution,
  FinancialSummary,
  ConversationTurn,
  NegotiationProposal,
  CurrencyCode,
} from './types.ts';
import { VoiceController } from './utils/audio.ts';
import { formatCurrency } from './utils/formatters.ts';
import {
  getLocalStoredGoals,
  saveLocalGoals,
  getLocalBudget,
  saveLocalBudget,
  getLocalContributions,
  saveLocalContributions,
  processClientAgentMessage,
} from './utils/clientAgent.ts';
import {
  computeFinancialSummary,
  refreshGoalCalculations,
  suggestReallocation,
  addMonthsToDate,
} from './utils/mathEngine.ts';
import {
  auth,
  loginWithGoogle,
  logoutUser,
  testConnection,
} from './firebase.ts';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  syncGoalsToFirestore,
  subscribeToGoals,
  subscribeToContributions,
  saveGoalToFirestore,
  deleteGoalFromFirestore,
  saveContributionToFirestore,
  syncUserProfile,
} from './utils/firebaseSync.ts';
import {
  Sparkles,
  Plus,
  Search,
  ArrowUpDown,
  Filter,
  Bot,
  Target,
  TrendingUp,
  LayoutDashboard,
  Calendar,
  CheckCircle2,
  Sliders,
} from 'lucide-react';

export default function App() {
  // Navigation State
  const [currentTab, setCurrentTab] = useState<NavTab>('overview');

  // Financial State
  const [goals, setGoals] = useState<Goal[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [summary, setSummary] = useState<FinancialSummary>({
    total_saved: 0,
    total_target: 0,
    total_monthly_required: 0,
    monthly_budget: 15000,
    active_goals_count: 0,
    completed_goals_count: 0,
    health: {
      score: 75,
      label: 'Strong',
      on_track_ratio: 100,
      emergency_fund_status: 'Building',
      monthly_budget_utilization: 100,
      description: 'Solid savings trajectory across active goals.',
    },
  });

  // Conversation & Negotiation State
  const [history, setHistory] = useState<ConversationTurn[]>([]);
  const [activeProposal, setActiveProposal] = useState<NegotiationProposal | null>(null);
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [isVoiceMuted, setIsVoiceMuted] = useState(false);

  // Audio / Voice Interaction State
  const [isRecording, setIsRecording] = useState(false);
  const [isAgentThinking, setIsAgentThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceErrorMessage, setVoiceErrorMessage] = useState<string | null>(null);

  // Filtering & Search for Goals
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'active' | 'safety_net' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'deadline' | 'target' | 'progress' | 'priority'>('deadline');

  // Modals
  const [isDemoScriptOpen, setIsDemoScriptOpen] = useState(false);
  const [isCreateGoalOpen, setIsCreateGoalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [contributeGoal, setContributeGoal] = useState<Goal | null>(null);
  const [simulatorGoal, setSimulatorGoal] = useState<Goal | null>(null);

  // Firebase User & Sync State
  const [user, setUser] = useState<User | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Audio Controller Ref
  const voiceControllerRef = useRef<VoiceController | null>(null);

  // Initialize Voice Controller, Firebase Connection & Auth Listener on Mount
  useEffect(() => {
    voiceControllerRef.current = new VoiceController();
    testConnection();
    fetchData();

    // Firebase Auth State Listener
    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Sync user profile to Firestore
        syncUserProfile({
          userId: currentUser.uid,
          email: currentUser.email || '',
          displayName: currentUser.displayName || 'User',
          monthlyBudget: summary.monthly_budget,
          currency,
          updatedAt: new Date().toISOString(),
        }).catch((err) => console.warn('User profile sync:', err));
      }
    });

    return () => {
      unsubscribeAuth();
      if (voiceControllerRef.current) {
        voiceControllerRef.current.stopSpeaking();
      }
    };
  }, []);

  // Firebase Real-time Listener when user is authenticated
  useEffect(() => {
    if (!user) return;

    setIsSyncing(true);
    const unsubscribeGoals = subscribeToGoals(
      user.uid,
      (firestoreGoals) => {
        if (firestoreGoals && firestoreGoals.length > 0) {
          setGoals(firestoreGoals);
        }
        setIsSyncing(false);
      },
      (err) => {
        console.warn('Firestore subscription notice:', err);
        setIsSyncing(false);
      }
    );

    const unsubscribeContribs = subscribeToContributions(
      user.uid,
      (firestoreContribs) => {
        if (firestoreContribs && firestoreContribs.length > 0) {
          setContributions(firestoreContribs);
        }
      },
      (err) => console.warn('Contributions subscription notice:', err)
    );

    return () => {
      unsubscribeGoals();
      unsubscribeContribs();
    };
  }, [user]);

  const handleGoogleLogin = async () => {
    try {
      const loggedUser = await loginWithGoogle();
      if (loggedUser && goals.length > 0) {
        // Initial sync of existing goals to Firestore
        syncGoalsToFirestore(goals).catch((err) => console.warn('Initial goal sync error:', err));
      }
    } catch (err) {
      console.error('Google Sign-In failed:', err);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
      setUser(null);
    } catch (err) {
      console.error('Sign-out error:', err);
    }
  };

  const fetchData = async () => {
    try {
      const [goalsRes, summaryRes, contribsRes] = await Promise.all([
        fetch('/api/goals'),
        fetch('/api/summary'),
        fetch('/api/contributions'),
      ]);

      let loadedGoals: Goal[] | null = null;
      if (goalsRes.ok) {
        const contentType = goalsRes.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const goalsData = await goalsRes.json();
          if (Array.isArray(goalsData)) {
            loadedGoals = goalsData;
            setGoals(goalsData);
          } else if (goalsData && Array.isArray(goalsData.goals)) {
            loadedGoals = goalsData.goals;
            setGoals(goalsData.goals);
            if (goalsData.summary) setSummary(goalsData.summary);
            if (Array.isArray(goalsData.contributions)) setContributions(goalsData.contributions);
            if (goalsData.last_proposal) setActiveProposal(goalsData.last_proposal);
          }
        }
      }

      if (!loadedGoals) {
        // Fallback to local storage
        const local = getLocalStoredGoals();
        const localBudget = getLocalBudget();
        const localContribs = getLocalContributions();
        setGoals(local);
        setContributions(localContribs);
        setSummary(computeFinancialSummary(local, localBudget));
      }

      if (summaryRes.ok) {
        const contentType = summaryRes.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const summaryData = await summaryRes.json();
          if (summaryData && typeof summaryData === 'object' && 'health' in summaryData) {
            setSummary(summaryData);
          }
        }
      }
      if (contribsRes.ok) {
        const contentType = contribsRes.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const contribsData = await contribsRes.json();
          if (Array.isArray(contribsData)) {
            setContributions(contribsData);
          }
        }
      }
    } catch (err) {
      console.warn('Backend API not responding, running with client-side engine:', err);
      const local = getLocalStoredGoals();
      const localBudget = getLocalBudget();
      const localContribs = getLocalContributions();
      setGoals(local);
      setContributions(localContribs);
      setSummary(computeFinancialSummary(local, localBudget));
    }
  };

  // Voice Interaction Handlers
  const handleToggleRecording = async () => {
    if (!voiceControllerRef.current) return;

    if (isRecording) {
      setIsRecording(false);
      const capturedInterim = interimTranscript;
      setInterimTranscript('');
      try {
        const audioResult = await voiceControllerRef.current.stopRecording();
        const candidateText = capturedInterim.trim() || (audioResult.transcript && audioResult.transcript.trim()) || '';
        
        if (candidateText) {
          handleSendMessage(candidateText);
        } else if (audioResult && audioResult.base64 && audioResult.base64.length > 50) {
          // If browser SpeechRecognition did not catch text, transcribe via Gemini server-side
          setIsAgentThinking(true);
          try {
            const trRes = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audio_base64: audioResult.base64,
                mime_type: audioResult.mimeType,
              }),
            });
            if (trRes.ok) {
              const trData = await trRes.json();
              if (trData.text && trData.text.trim()) {
                handleSendMessage(trData.text.trim());
              } else {
                setIsAgentThinking(false);
              }
            } else {
              setIsAgentThinking(false);
            }
          } catch (trErr) {
            console.error('Server transcription fallback error:', trErr);
            setIsAgentThinking(false);
          }
        }
      } catch (err) {
        console.error('Error stopping recording:', err);
      }
    } else {
      // If agent is currently speaking, stop it first
      stopSpeaking();
      setVoiceErrorMessage(null);

      try {
        await voiceControllerRef.current.startRecording(
          (interim) => setInterimTranscript(interim),
          (level) => setAudioLevel(level)
        );
        setIsRecording(true);
      } catch (err: any) {
        console.error('Microphone recording error:', err);
        setIsRecording(false);
        const errName = err?.name || '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setVoiceErrorMessage('Microphone access was blocked. Please click the camera/lock icon in your browser address bar and allow Microphone permissions, then try again.');
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setVoiceErrorMessage('No microphone device found on your system. Please plug in a headset or microphone and retry.');
        } else {
          setVoiceErrorMessage(err?.message || 'Unable to access microphone. Please check your browser audio permissions.');
        }
      }
    }
  };

  const playSpeech = (text: string) => {
    if (isVoiceMuted || !voiceControllerRef.current) return;
    try {
      voiceControllerRef.current.speakText(
        text,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    } catch (err) {
      console.warn('Speech playback failed:', err);
    }
  };

  const stopSpeaking = () => {
    if (voiceControllerRef.current) {
      voiceControllerRef.current.stopSpeaking();
    }
    setIsSpeaking(false);
  };

  // Main Agent Message Dispatcher
  const handleSendMessage = async (text: string) => {
    if (!text.trim() || isAgentThinking) return;

    stopSpeaking();
    setIsAgentThinking(true);

    const userTurn: ConversationTurn = {
      id: `turn-${Date.now()}-user`,
      role: 'user',
      content: text.trim(),
      timestamp: new Date().toISOString(),
    };

    setHistory((prev) => [...prev, userTurn]);

    let handledByServer = false;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text.trim(),
          history,
          activeProposal,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        handledByServer = true;

        const agentTurn: ConversationTurn = {
          id: `turn-${Date.now()}-agent`,
          role: 'assistant',
          content: data.reply || "I've updated your financial plan according to deterministic calculations.",
          timestamp: new Date().toISOString(),
          negotiation_proposal: data.negotiationProposal || undefined,
          tool_calls: data.toolExecutions || undefined,
        };

        setHistory((prev) => [...prev, agentTurn]);

        if (data.negotiationProposal || data.negotiation_proposal) {
          setActiveProposal(data.negotiationProposal || data.negotiation_proposal);
        }

        if (Array.isArray(data.goals)) {
          setGoals(data.goals);
        } else if (Array.isArray(data.goals_updated)) {
          setGoals(data.goals_updated);
        }
        if (data.summary) setSummary(data.summary);
        if (Array.isArray(data.contributions)) setContributions(data.contributions);

        if (!isVoiceMuted && agentTurn.content) {
          playSpeech(agentTurn.content);
        }
      }
    } catch (err) {
      console.warn('Server chat API unavailable, utilizing intelligent client agent fallback:', err);
    }

    if (!handledByServer) {
      // Fallback: Client-Side Execution Engine
      try {
        const currentBudget = summary.monthly_savings_budget || getLocalBudget();
        const clientResult = processClientAgentMessage(text.trim(), goals, currentBudget, activeProposal);

        setGoals(clientResult.goals);
        setSummary(clientResult.summary);
        if (clientResult.negotiationProposal) {
          setActiveProposal(clientResult.negotiationProposal);
        }

        const agentTurn: ConversationTurn = {
          id: `turn-${Date.now()}-agent`,
          role: 'assistant',
          content: clientResult.reply,
          timestamp: new Date().toISOString(),
          negotiation_proposal: clientResult.negotiationProposal,
          tool_calls: clientResult.toolExecutions,
        };

        setHistory((prev) => [...prev, agentTurn]);

        if (!isVoiceMuted && agentTurn.content) {
          playSpeech(agentTurn.content);
        }
      } catch (fallbackErr) {
        console.error('Fallback error:', fallbackErr);
        const errorTurn: ConversationTurn = {
          id: `turn-${Date.now()}-agent-err`,
          role: 'assistant',
          content: "I've recorded your goal calculation request. Please review your active goals in the dashboard.",
          timestamp: new Date().toISOString(),
        };
        setHistory((prev) => [...prev, errorTurn]);
      }
    }

    setIsAgentThinking(false);
  };

  // Save / Update Goal
  const handleSaveGoal = async (goalData: {
    id?: string;
    name: string;
    target_amount: number;
    target_date: string;
    priority: any;
    category: any;
    initial_amount?: number;
    notes?: string;
  }) => {
    let savedOnServer = false;
    try {
      const method = goalData.id ? 'PUT' : 'POST';
      const url = goalData.id ? `/api/goals/${goalData.id}` : '/api/goals';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(goalData),
      });

      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (Array.isArray(data.goals)) setGoals(data.goals);
        if (data.summary) setSummary(data.summary);
        savedOnServer = true;
      }
    } catch (err) {
      console.warn('Save goal on server failed, updating locally:', err);
    }

    if (!savedOnServer) {
      const existing = [...goals];
      if (goalData.id) {
        const idx = existing.findIndex((g) => g.id === goalData.id);
        if (idx >= 0) {
          existing[idx] = refreshGoalCalculations({
            ...existing[idx],
            name: goalData.name,
            target_amount: goalData.target_amount,
            target_date: goalData.target_date,
            priority: goalData.priority,
            category: goalData.category,
            current_amount: goalData.initial_amount ?? existing[idx].current_amount,
            notes: goalData.notes,
          });
        }
      } else {
        const newG = refreshGoalCalculations({
          id: `goal-${Date.now()}`,
          name: goalData.name,
          target_amount: goalData.target_amount,
          current_amount: goalData.initial_amount || 0,
          target_date: goalData.target_date,
          priority: goalData.priority,
          category: goalData.category,
          status: 'active',
          monthly_required: 0,
          months_remaining: 1,
          on_track: true,
          created_at: new Date().toISOString(),
          notes: goalData.notes,
        });
        existing.push(newG);
      }
      setGoals(existing);
      saveLocalGoals(existing);
      setSummary(computeFinancialSummary(existing, summary.monthly_savings_budget));
    }
  };

  // Delete Goal
  const handleDeleteGoal = async (goalId: string, goalName: string) => {
    let deletedOnServer = false;
    try {
      const res = await fetch(`/api/goals/${goalId}`, {
        method: 'DELETE',
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (Array.isArray(data.goals)) setGoals(data.goals);
        if (data.summary) setSummary(data.summary);
        deletedOnServer = true;
      }
    } catch (err) {
      console.warn('Server delete failed, updating locally:', err);
    }

    if (!deletedOnServer) {
      const updated = goals.filter((g) => g.id !== goalId);
      setGoals(updated);
      saveLocalGoals(updated);
      setSummary(computeFinancialSummary(updated, summary.monthly_savings_budget));
    }

    const auditTurn: ConversationTurn = {
      id: `turn-${Date.now()}-agent-del`,
      role: 'assistant',
      content: `Goal "${goalName}" was deleted. Recalculated total monthly requirements.`,
      timestamp: new Date().toISOString(),
    };
    setHistory((prev) => [...prev, auditTurn]);
  };

  // Record Savings Contribution
  const handleSaveContribution = async (goalId: string, amount: number, note?: string) => {
    let recordedOnServer = false;
    try {
      const res = await fetch('/api/contributions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal_id: goalId, amount, note }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (Array.isArray(data.goals)) setGoals(data.goals);
        if (data.summary) setSummary(data.summary);
        if (Array.isArray(data.contributions)) setContributions(data.contributions);
        recordedOnServer = true;
      }
    } catch (err) {
      console.warn('Server contribution record failed, updating locally:', err);
    }

    if (!recordedOnServer) {
      const updated = goals.map((g) => {
        if (g.id === goalId) {
          return refreshGoalCalculations({
            ...g,
            current_amount: g.current_amount + amount,
          });
        }
        return g;
      });
      setGoals(updated);
      saveLocalGoals(updated);

      const newContrib: Contribution = {
        id: `contrib-${Date.now()}`,
        goal_id: goalId,
        amount,
        date: new Date().toISOString().split('T')[0],
        note,
      };
      const updatedContribs = [newContrib, ...contributions];
      setContributions(updatedContribs);
      saveLocalContributions(updatedContribs);
      setSummary(computeFinancialSummary(updated, summary.monthly_savings_budget));
    }

    const targetGoal = Array.isArray(goals) ? goals.find((g) => g.id === goalId) : null;
    const auditTurn: ConversationTurn = {
      id: `turn-${Date.now()}-agent-contrib`,
      role: 'assistant',
      content: `Recorded deposit of ${formatCurrency(amount, currency)} for ${targetGoal ? targetGoal.name : 'your goal'}. Remaining monthly demand re-evaluated.`,
      timestamp: new Date().toISOString(),
    };
    setHistory((prev) => [...prev, auditTurn]);
  };

  // Apply Negotiation Plan
  const handleApplyNegotiationPlan = async (proposal: NegotiationProposal) => {
    let appliedOnServer = false;
    try {
      const res = await fetch('/api/negotiation/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposal_id: proposal.id }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (Array.isArray(data.goals)) setGoals(data.goals);
        if (data.summary) setSummary(data.summary);
        if (Array.isArray(data.contributions)) setContributions(data.contributions);
        appliedOnServer = true;
      }
    } catch (err) {
      console.warn('Server apply negotiation failed, applying locally:', err);
    }

    if (!appliedOnServer) {
      const updated = goals.map((g) => {
        const pausedMatch = proposal.paused_goals.find((p) => p.goal_id === g.id);
        if (pausedMatch) {
          return refreshGoalCalculations({ ...g, status: 'paused' });
        }
        const reducedMatch = proposal.reduced_goals.find((r) => r.goal_id === g.id);
        if (reducedMatch) {
          return refreshGoalCalculations({ ...g, target_date: reducedMatch.new_target_date });
        }
        return refreshGoalCalculations(g);
      });
      setGoals(updated);
      saveLocalGoals(updated);
      setSummary(computeFinancialSummary(updated, proposal.monthly_budget));
    }

    setActiveProposal(null);

    const confirmTurn: ConversationTurn = {
      id: `turn-${Date.now()}-agent-applied`,
      role: 'assistant',
      content: `Trade-off plan applied successfully across your goals.`,
      timestamp: new Date().toISOString(),
    };
    setHistory((prev) => [...prev, confirmTurn]);
    if (!isVoiceMuted) playSpeech(confirmTurn.content);
  };

  // Negotiation Pushback
  const handlePushback = (constraintText: string) => {
    handleSendMessage(constraintText);
  };

  // Update Budget
  const handleUpdateBudget = async (newBudget: number) => {
    let updatedOnServer = false;
    try {
      const res = await fetch('/api/budget', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monthly_budget: newBudget }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.summary) setSummary(data.summary);
        if (Array.isArray(data.goals)) setGoals(data.goals);
        updatedOnServer = true;
      }
    } catch (err) {
      console.warn('Server budget update failed, updating locally:', err);
    }

    if (!updatedOnServer) {
      saveLocalBudget(newBudget);
      setSummary(computeFinancialSummary(goals, newBudget));
    }
  };

  // Reset Data
  const handleResetData = async (mode: 'seed' | 'clean') => {
    try {
      const res = await fetch('/api/reset-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        setGoals(Array.isArray(data.goals) ? data.goals : []);
        setContributions(Array.isArray(data.contributions) ? data.contributions : []);
        if (data.summary) setSummary(data.summary);
        setActiveProposal(null);
        setHistory([]);
        return;
      }
    } catch (err) {
      console.warn('Server reset failed, performing local reset:', err);
    }

    // Local fallback reset
    if (mode === 'clean') {
      setGoals([]);
      setContributions([]);
      saveLocalGoals([]);
      saveLocalContributions([]);
      setSummary(computeFinancialSummary([], 30000));
    } else {
      localStorage.removeItem('goalwise_goals_data');
      const seeded = getLocalStoredGoals();
      setGoals(seeded);
      setContributions([]);
      saveLocalGoals(seeded);
      setSummary(computeFinancialSummary(seeded, 30000));
    }
    setActiveProposal(null);
    setHistory([]);
  };

  // Filtered & Sorted Goals
  const safeGoals = Array.isArray(goals) ? goals : [];
  const filteredGoals = safeGoals
    .filter((g) => {
      // Category / status filter
      if (selectedFilter === 'active' && g.status !== 'active') return false;
      if (selectedFilter === 'safety_net' && g.category !== 'safety_net') return false;
      if (selectedFilter === 'completed' && g.status !== 'completed' && g.current_amount < g.target_amount) return false;

      // Text search
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = g.name.toLowerCase().includes(query);
        const matchesCategory = g.category.toLowerCase().includes(query);
        const matchesNotes = (g.notes || '').toLowerCase().includes(query);
        if (!matchesName && !matchesCategory && !matchesNotes) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'deadline') {
        return new Date(a.target_date).getTime() - new Date(b.target_date).getTime();
      }
      if (sortBy === 'target') {
        return b.target_amount - a.target_amount;
      }
      if (sortBy === 'progress') {
        const aPct = a.current_amount / Math.max(1, a.target_amount);
        const bPct = b.current_amount / Math.max(1, b.target_amount);
        return bPct - aPct;
      }
      if (sortBy === 'priority') {
        const priorityOrder: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
        return (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0);
      }
      return 0;
    });

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col font-sans antialiased selection:bg-emerald-100 selection:text-emerald-900">
      {/* Top Navbar */}
      <Navbar
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        currency={currency}
        onCurrencyChange={setCurrency}
        isVoiceMuted={isVoiceMuted}
        onToggleVoiceMute={() => {
          setIsVoiceMuted((prev) => !prev);
          stopSpeaking();
        }}
        onOpenDemoScript={() => setIsDemoScriptOpen(true)}
        onResetData={handleResetData}
        onOpenNewGoalModal={() => {
          setEditingGoal(null);
          setIsCreateGoalOpen(true);
        }}
        user={user}
        onLogin={handleGoogleLogin}
        onLogout={handleLogout}
        isSyncing={isSyncing}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Workspace Header & Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-200/90">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-0.5">
              <span>GoalWise Workspace</span>
              <span>/</span>
              <span className="text-emerald-700 capitalize font-semibold">{currentTab}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              {currentTab === 'overview' && 'Financial Planning Overview'}
              {currentTab === 'goals' && 'Financial Goals Matrix'}
              {currentTab === 'advisor' && 'AI Planning & Voice Assistant'}
              {currentTab === 'scenarios' && 'What-If & Trade-off Scenarios'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Calculations Active</span>
            </div>
            <button
              onClick={() => setIsDemoScriptOpen(true)}
              className="text-xs font-semibold text-slate-700 hover:text-slate-900 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
            >
              Demo Script
            </button>
          </div>
        </div>

        {/* Budget Health KPI Cards (Always in Overview & Scenarios) */}
        {(currentTab === 'overview' || currentTab === 'scenarios') && (
          <div className="mb-6">
            <BudgetHealthBar
              summary={summary}
              currency={currency}
              onUpdateBudget={handleUpdateBudget}
              onTriggerNegotiation={() => {
                handleSendMessage(`I have a monthly budget of ₹${summary.monthly_budget.toLocaleString()}, please negotiate trade-offs across my goals.`);
              }}
            />
          </div>
        )}

        {/* Active Trade-off Negotiation View (Prominent when active) */}
        {activeProposal && (
          <div className="mb-6">
            <GoalNegotiationView
              proposal={activeProposal}
              currency={currency}
              onApplyPlan={handleApplyNegotiationPlan}
              onPushback={handlePushback}
              onDismiss={() => setActiveProposal(null)}
            />
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 1: OVERVIEW (Balanced 2-Column Dashboard) */}
        {/* ========================================================================= */}
        {currentTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 Columns: Goals & Active Commitments */}
            <div className="lg:col-span-7 space-y-4">
              {/* Section Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-emerald-600" />
                  <h2 className="font-display font-bold text-sm text-slate-900">Active Goals</h2>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                    {safeGoals.length}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Category Filter Pills */}
                  <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                    {(['all', 'active', 'safety_net', 'completed'] as const).map((filter) => (
                      <button
                        key={filter}
                        onClick={() => setSelectedFilter(filter)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize transition-all cursor-pointer ${
                          selectedFilter === filter
                            ? 'bg-white text-slate-900 shadow-2xs font-bold'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        {filter === 'safety_net' ? 'Safety Net' : filter}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => {
                      setEditingGoal(null);
                      setIsCreateGoalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-2xs transition-all flex items-center gap-1 cursor-pointer active:scale-95"
                    title="Add Goal"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Goal</span>
                  </button>
                </div>
              </div>

              {/* Goals Cards List */}
              {filteredGoals.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/90 p-8 text-center shadow-2xs">
                  <Target className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <h3 className="font-display text-sm font-bold text-slate-900 mb-1">No goals found</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                    Speak into the voice orb or click New Goal to set up your first savings target.
                  </p>
                  <button
                    onClick={() => {
                      setEditingGoal(null);
                      setIsCreateGoalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors cursor-pointer"
                  >
                    + Create First Goal
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredGoals.map((goal) => {
                    const isPartNegotiation = activeProposal?.affected_goal_ids?.includes(goal.id);
                    return (
                      <GoalCard
                        key={goal.id}
                        goal={goal}
                        currency={currency}
                        isNegotiating={isPartNegotiation}
                        onContribute={(g) => setContributeGoal(g)}
                        onSimulate={(g) => setSimulatorGoal(g)}
                        onEdit={(g) => {
                          setEditingGoal(g);
                          setIsCreateGoalOpen(true);
                        }}
                        onDelete={handleDeleteGoal}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right 5 Columns: AI Voice Assistant & Live Console */}
            <div className="lg:col-span-5 space-y-4">
              {/* Voice Orb Interaction Widget */}
              <VoiceOrb
                isRecording={isRecording}
                isAgentThinking={isAgentThinking}
                isSpeaking={isSpeaking}
                audioLevel={audioLevel}
                interimTranscript={interimTranscript}
                errorMessage={voiceErrorMessage}
                onClearError={() => setVoiceErrorMessage(null)}
                onToggleRecording={handleToggleRecording}
                onStopSpeaking={stopSpeaking}
              />

              {/* Transcript Chat Console */}
              <TranscriptChat
                history={history}
                isAgentThinking={isAgentThinking}
                currency={currency}
                onSendMessage={handleSendMessage}
                onPlaySpeech={playSpeech}
                onSelectPrompt={handleSendMessage}
              />
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: GOALS (Full Matrix View with Search & Sort) */}
        {/* ========================================================================= */}
        {currentTab === 'goals' && (
          <div className="space-y-4">
            {/* Top Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
              {/* Search Bar */}
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search goals by name, category, or note..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white placeholder:text-slate-400"
                />
              </div>

              {/* Filters & Sorting */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Category Filter */}
                <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                  {(['all', 'active', 'safety_net', 'completed'] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setSelectedFilter(filter)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize transition-all cursor-pointer ${
                        selectedFilter === filter
                          ? 'bg-white text-slate-900 shadow-2xs font-bold'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {filter === 'safety_net' ? 'Safety Net' : filter}
                    </button>
                  ))}
                </div>

                {/* Sort Dropdown */}
                <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
                  >
                    <option value="deadline">Sort: Deadline</option>
                    <option value="target">Sort: Target Amount</option>
                    <option value="progress">Sort: % Funded</option>
                    <option value="priority">Sort: Priority</option>
                  </select>
                </div>

                {/* Add Goal Button */}
                <button
                  onClick={() => {
                    setEditingGoal(null);
                    setIsCreateGoalOpen(true);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Goal</span>
                </button>
              </div>
            </div>

            {/* Goals Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredGoals.map((goal) => {
                const isPartNegotiation = activeProposal?.affected_goal_ids?.includes(goal.id);
                return (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    currency={currency}
                    isNegotiating={isPartNegotiation}
                    onContribute={(g) => setContributeGoal(g)}
                    onSimulate={(g) => setSimulatorGoal(g)}
                    onEdit={(g) => {
                      setEditingGoal(g);
                      setIsCreateGoalOpen(true);
                    }}
                    onDelete={handleDeleteGoal}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: AI ADVISOR (Dedicated Conversation & Voice Studio) */}
        {/* ========================================================================= */}
        {currentTab === 'advisor' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-6xl mx-auto items-start">
            <div className="lg:col-span-5 space-y-4">
              <VoiceOrb
                isRecording={isRecording}
                isAgentThinking={isAgentThinking}
                isSpeaking={isSpeaking}
                audioLevel={audioLevel}
                interimTranscript={interimTranscript}
                errorMessage={voiceErrorMessage}
                onClearError={() => setVoiceErrorMessage(null)}
                onToggleRecording={handleToggleRecording}
                onStopSpeaking={stopSpeaking}
              />

              <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-3">
                <h3 className="font-display text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  Sample Voice Prompts
                </h3>
                <div className="space-y-1.5">
                  {[
                    "I want to save ₹80,000 for a laptop in 8 months",
                    "I can only save ₹5,000 a month, will I make it?",
                    "I want to save for a laptop, emergency fund, and trip with ₹15,000 monthly budget",
                    "Actually the trip is a wedding, it cannot move",
                    "I saved ₹6,000 this month for laptop",
                    "What if I saved ₹2,000 more a month?",
                  ].map((cmd, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSendMessage(cmd)}
                      className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50 text-xs text-slate-700 hover:text-emerald-900 border border-slate-200/70 hover:border-emerald-200 transition-all flex items-center justify-between group cursor-pointer"
                    >
                      <span className="truncate">"{cmd}"</span>
                      <span className="text-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <TranscriptChat
                history={history}
                isAgentThinking={isAgentThinking}
                currency={currency}
                onSendMessage={handleSendMessage}
                onPlaySpeech={playSpeech}
                onSelectPrompt={handleSendMessage}
              />
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: SCENARIOS (What-If Projections & Trade-offs) */}
        {/* ========================================================================= */}
        {currentTab === 'scenarios' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-2xs">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">What-If Scenario Simulation Center</h2>
                  <p className="text-xs text-slate-500">
                    Select any goal to explore before/after trajectory curves with adjusted monthly contributions.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-2">
                {safeGoals.map((g) => (
                  <div
                    key={g.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between hover:border-slate-300 transition-all"
                  >
                    <div>
                      <h4 className="font-bold text-slate-900 text-xs sm:text-sm">{g.name}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatCurrency(g.monthly_required, currency)}/mo • Due {g.target_date}
                      </p>
                    </div>
                    <button
                      onClick={() => setSimulatorGoal(g)}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-indigo-700 border border-slate-200 text-xs font-semibold transition-all shadow-2xs cursor-pointer"
                    >
                      Simulate
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Website Footer & Disclaimer */}
      <DisclaimerBanner />

      {/* Modals */}
      {isCreateGoalOpen && (
        <CreateGoalModal
          initialGoal={editingGoal}
          currency={currency}
          onClose={() => {
            setIsCreateGoalOpen(false);
            setEditingGoal(null);
          }}
          onSaveGoal={handleSaveGoal}
        />
      )}

      {contributeGoal && (
        <ContributeModal
          goal={contributeGoal}
          currency={currency}
          onClose={() => setContributeGoal(null)}
          onSaveContribution={handleSaveContribution}
        />
      )}

      {simulatorGoal && (
        <WhatIfSimulatorModal
          goal={simulatorGoal}
          currency={currency}
          onClose={() => setSimulatorGoal(null)}
        />
      )}

      {isDemoScriptOpen && (
        <DemoScriptModal
          onClose={() => setIsDemoScriptOpen(false)}
          onExecutePrompt={handleSendMessage}
        />
      )}
    </div>
  );
}

