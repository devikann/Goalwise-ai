import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Volume2, Sparkles, ArrowRight, ShieldCheck, CheckCircle, Zap } from 'lucide-react';
import { ConversationTurn, CurrencyCode } from '../types.ts';

interface TranscriptChatProps {
  history: ConversationTurn[];
  isAgentThinking: boolean;
  currency: CurrencyCode;
  onSendMessage: (text: string) => void;
  onPlaySpeech: (text: string) => void;
  onSelectPrompt: (prompt: string) => void;
}

export const TranscriptChat: React.FC<TranscriptChatProps> = ({
  history,
  isAgentThinking,
  currency,
  onSendMessage,
  onPlaySpeech,
  onSelectPrompt,
}) => {
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [history, isAgentThinking]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isAgentThinking) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  const samplePrompts = [
    'I want to save ₹80,000 for a laptop in 8 months',
    'I have ₹15,000 spare a month, negotiate my goals',
    'Actually the trip is a wedding, it cannot move',
    'I saved ₹6,000 this month for laptop',
    'What if I save ₹2,000 more every month?',
  ];

  // Map technical tool names to clean human-friendly badges
  const getToolActionLabel = (toolName: string) => {
    switch (toolName) {
      case 'add_goal':
        return 'Goal Added';
      case 'calculate_monthly_requirement':
        return 'Monthly Target Calculated';
      case 'negotiate_goals':
        return 'Plan Optimized';
      case 'log_contribution':
        return 'Deposit Recorded';
      case 'simulate_savings_pace':
        return 'Simulation Generated';
      case 'get_money_health_score':
        return 'Health Score Verified';
      case 'delete_goal':
        return 'Goal Removed';
      case 'update_goal':
        return 'Goal Updated';
      default:
        return 'Data Updated';
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 flex flex-col h-[520px] shadow-2xs overflow-hidden relative">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/70 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-600 flex items-center justify-center text-white">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-900 block">
              AI Financial Advisor
            </span>
            <span className="text-[10px] text-slate-500 block -mt-0.5">
              Multi-turn goal planning & negotiation
            </span>
          </div>
        </div>
        <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
          <ShieldCheck className="w-3 h-3 text-emerald-600" />
          Calculated from your financial data
        </span>
      </div>

      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-white">
        {history.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 border border-emerald-200 shadow-xs">
              <Sparkles className="w-6 h-6" />
            </div>
            <p className="font-display text-base font-bold text-slate-900 mb-1">How can I help with your goals?</p>
            <p className="text-xs text-slate-500 max-w-xs mb-5">
              Speak using the microphone or select one of the suggested prompts to calculate monthly allocations and negotiate trade-offs.
            </p>

            <div className="w-full max-w-md space-y-2 text-left">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Suggested Questions:</span>
              {samplePrompts.slice(0, 3).map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => onSelectPrompt(prompt)}
                  className="w-full text-left px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200 text-xs text-slate-700 border border-slate-200/80 transition-all flex items-center justify-between group cursor-pointer shadow-2xs active:scale-[0.99]"
                >
                  <span className="truncate">{prompt}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0 ml-1 transition-transform group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          history.map((turn) => (
            <div
              key={turn.id}
              className={`flex gap-3 ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {turn.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div className={`max-w-[85%] space-y-1.5 ${turn.role === 'user' ? 'items-end' : 'items-start'}`}>
                {/* Clean Tool Execution Badges */}
                {turn.tool_calls && turn.tool_calls.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {turn.tool_calls.map((tool, tIdx) => (
                      <span
                        key={tIdx}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-[10px] font-medium text-slate-700 shadow-2xs"
                      >
                        <Zap className="w-3 h-3 text-emerald-600" />
                        <span>{getToolActionLabel(tool.name)}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Message Bubble */}
                <div
                  className={`p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                    turn.role === 'user'
                      ? 'bg-slate-900 text-white rounded-tr-xs font-medium shadow-xs'
                      : 'bg-slate-50 text-slate-800 border border-slate-200/80 rounded-tl-xs'
                  }`}
                >
                  {turn.content}
                </div>

                {/* Assistant replay voice button */}
                {turn.role === 'assistant' && (
                  <button
                    onClick={() => onPlaySpeech(turn.content)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-emerald-700 font-medium transition-colors ml-1 cursor-pointer"
                    title="Play voice audio response"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Listen again</span>
                  </button>
                )}
              </div>

              {turn.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))
        )}

        {/* Thinking Indicator */}
        {isAgentThinking && (
          <div className="flex gap-3 justify-start items-center">
            <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center gap-2 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" />
              <span>Analyzing financial models & trade-offs...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Action Chips */}
      <div className="px-4 py-2 bg-slate-50/80 border-t border-slate-200/80 overflow-x-auto whitespace-nowrap scrollbar-none flex items-center gap-2">
        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider shrink-0 mr-1">Suggested:</span>
        {samplePrompts.map((p, idx) => (
          <button
            key={idx}
            onClick={() => onSelectPrompt(p)}
            className="inline-block px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 transition-colors shadow-2xs cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Keyboard Input Bar */}
      <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
        <input
          id="input-chat-transcript"
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Ask GoalWise or describe a financial goal..."
          disabled={isAgentThinking}
          className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-slate-900 placeholder:text-slate-400 transition-all"
        />
        <button
          id="btn-send-chat"
          type="submit"
          disabled={!inputText.trim() || isAgentThinking}
          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1.5 text-xs shadow-2xs active:scale-95 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
};

