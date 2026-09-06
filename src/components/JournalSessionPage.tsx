import { useState, useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  getJournalSession, 
  subscribeToSessionMessages, 
  updateJournalSession, 
  formatFirestoreTimestamp 
} from '../lib/firestore';
import { sendChatMessage, generateSessionSummary } from '../lib/chat';
import { SessionSummaryCard } from './SessionSummaryCard';
import type { JournalSession, JournalMessage } from '../types';
import { 
  ArrowLeft, 
  Sparkles, 
  Send, 
  Loader2, 
  Calendar, 
  Clock, 
  Edit3, 
  Check, 
  X, 
  AlertCircle,
  ShieldCheck,
  MessageSquare,
  Brain,
  Scale,
  Heart,
  GraduationCap,
  SunMedium,
  HeartHandshake,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

const GUIDED_MODES = [
  { id: 'brain-dump', name: 'Brain Dump', icon: Brain, prompt: 'I want to dump all my racing thoughts without filter: ' },
  { id: 'decision-helper', name: 'Decision Helper', icon: Scale, prompt: 'I am trying to make a difficult choice between: ' },
  { id: 'gratitude', name: 'Gratitude', icon: Heart, prompt: 'Three simple things that grounded me today are: ' },
  { id: 'exam-stress', name: 'Exam Stress', icon: GraduationCap, prompt: 'The pressure I am feeling regarding my upcoming deadline/exam is: ' },
  { id: 'daily-check-in', name: 'Daily Check-in', icon: SunMedium, prompt: 'Checking in on my headspace, energy, and emotions: ' },
];

const PROMPT_SUGGESTIONS = [
  'What thought has been taking up unnecessary space in my mind today?',
  'What is one quiet victory or gentle moment I experienced?',
  'A feeling I am finding difficult to articulate right now is...',
  'What do I need most in this moment: rest, action, or acceptance?',
];

export function JournalSessionPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [session, setSession] = useState<JournalSession | null>(null);
  const [messages, setMessages] = useState<JournalMessage[]>([]);
  const [sessionLoading, setSessionLoading] = useState<boolean>(true);
  const [messagesLoading, setMessagesLoading] = useState<boolean>(true);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [inputValue, setInputValue] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState<boolean>(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [showPrompts, setShowPrompts] = useState<boolean>(true);

  // Inline editing of session title
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [isSavingTitle, setIsSavingTitle] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to latest message
  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    if (!messagesLoading) {
      scrollToBottom('smooth');
    }
  }, [messages, messagesLoading, isSending]);

  // Check for seed prompt from sessionStorage
  useEffect(() => {
    if (sessionId) {
      const seed = sessionStorage.getItem(`reflectvault_seed_${sessionId}`);
      if (seed) {
        setInputValue(seed);
        sessionStorage.removeItem(`reflectvault_seed_${sessionId}`);
      }
    }
  }, [sessionId]);

  // Load session metadata
  useEffect(() => {
    if (!sessionId || !user) return;

    let isMounted = true;
    setSessionLoading(true);

    getJournalSession(sessionId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setErrorBanner('This reflection session does not exist or has been removed.');
        } else {
          setSession(data);
          setEditTitle(data.title);
        }
      })
      .catch(() => {
        if (isMounted) {
          setErrorBanner('Unable to load this reflection session. Please check your connection.');
        }
      })
      .finally(() => {
        if (isMounted) setSessionLoading(false);
      });

    // Real-time listener for messages
    const unsubscribeMessages = subscribeToSessionMessages(
      sessionId,
      (loadedMessages) => {
        if (!isMounted) return;
        setMessages(loadedMessages);
        setMessagesLoading(false);
      },
      () => {
        if (isMounted) {
          setMessagesLoading(false);
          setErrorBanner('Unable to sync previous messages for this session.');
        }
      }
    );

    return () => {
      isMounted = false;
      unsubscribeMessages();
    };
  }, [sessionId, user]);

  // Handle message submission
  const handleSendMessage = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!sessionId || isSending) return;

    const trimmed = inputValue.trim();
    if (!trimmed) return;

    if (trimmed.length > 4000) {
      setErrorBanner('Message exceeds 4,000 characters. Please shorten your reflection.');
      return;
    }

    setIsSending(true);
    setErrorBanner(null);
    setInputValue('');

    try {
      await sendChatMessage(sessionId, trimmed);
      textareaRef.current?.focus();
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to reach Gemini companion. Please try again.'
      );
      setInputValue(trimmed);
    } finally {
      setIsSending(false);
    }
  };

  // Keyboard shortcut: Enter to submit, Shift+Enter for newline
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleSaveTitle = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!sessionId || !editTitle.trim() || editTitle.trim() === session?.title) {
      setIsEditingTitle(false);
      return;
    }
    setIsSavingTitle(true);
    try {
      await updateJournalSession(sessionId, { title: editTitle.trim() });
      setSession((prev) => (prev ? { ...prev, title: editTitle.trim() } : null));
      setIsEditingTitle(false);
    } catch {
      setErrorBanner('Could not update session title.');
    } finally {
      setIsSavingTitle(false);
    }
  };

  // Securely generate structured Gemini session summary
  const handleGenerateSummary = async () => {
    if (!sessionId || isGeneratingSummary) return;

    if (messages.length === 0) {
      setSummaryError('Record at least one message before generating a session summary.');
      return;
    }

    setIsGeneratingSummary(true);
    setSummaryError(null);

    try {
      const result = await generateSessionSummary(sessionId);
      if (result?.data) {
        setSession((prev) => (prev ? { ...prev, ...result.data } : null));
      }
    } catch (err) {
      setSummaryError(
        err instanceof Error ? err.message : 'Unable to synthesize reflection summary. Please try again.'
      );
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  // Editable summary panel save handler
  const handleSaveSummaryPanel = async (updated: {
    summary: string;
    mood: string;
    tags: string[];
    actionItems: string[];
  }) => {
    if (!sessionId) return;
    try {
      await updateJournalSession(sessionId, updated);
      setSession((prev) => (prev ? { ...prev, ...updated } : null));
    } catch {
      setErrorBanner('Failed to save summary edits to Firestore.');
    }
  };

  const handleSelectGuidedMode = (mode: typeof GUIDED_MODES[0]) => {
    setInputValue(mode.prompt);
    textareaRef.current?.focus();
  };

  const handleSelectPrompt = (prompt: string) => {
    setInputValue(prompt);
    textareaRef.current?.focus();
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-6 sm:px-6 sm:py-8 flex flex-col min-h-[calc(100vh-4.5rem)] space-y-5 animate-fadeIn">
      {/* Top Header & Session Bar */}
      <div className="flex flex-col gap-4 border-b border-[#1E293B] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            id="back-to-journal-btn"
            type="button"
            onClick={() => navigate('/journal')}
            className="inline-flex items-center gap-2 text-xs font-semibold px-3.5 py-1.5 rounded-xl border border-slate-700 bg-[#0B1224] text-slate-300 hover:text-white hover:bg-slate-800 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Journal</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Private Session Context (12-turn memory)</span>
          </div>
        </div>

        {/* Title and Timestamps */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            {isEditingTitle ? (
              <form onSubmit={handleSaveTitle} className="flex items-center gap-2 max-w-lg">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  maxLength={200}
                  autoFocus
                  className="w-full rounded-xl border border-indigo-500 bg-[#0B1224] px-3 py-1.5 text-lg font-light text-white focus:outline-hidden"
                />
                <button
                  type="submit"
                  disabled={isSavingTitle}
                  className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10 transition"
                  title="Save title"
                >
                  {isSavingTitle ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditTitle(session?.title || '');
                    setIsEditingTitle(false);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 transition"
                  title="Cancel"
                >
                  <X className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-light tracking-tight text-white truncate">
                  {session?.title || (sessionLoading ? 'Loading reflection...' : 'Untitled Reflection')}
                </h1>
                <button
                  type="button"
                  onClick={() => setIsEditingTitle(true)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                  title="Edit title"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
              </div>
            )}

            {session && (
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  Created {formatFirestoreTimestamp(session.createdAt)}
                </span>
                <span className="text-slate-600">•</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Updated {formatFirestoreTimestamp(session.updatedAt)}
                </span>
              </div>
            )}
          </div>

          {/* Action: Generate Summary if none exists */}
          {!session?.summary && (
            <button
              id="generate-summary-top-btn"
              type="button"
              disabled={isGeneratingSummary || messages.length === 0 || messagesLoading}
              onClick={handleGenerateSummary}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white text-xs font-semibold shadow-xs transition disabled:opacity-40"
            >
              {isGeneratingSummary ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                  <span>Synthesizing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-indigo-200" />
                  <span>Synthesize Summary</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Guided Mode Chips Bar */}
      <div className="rounded-[16px] bg-[#0B1224] border border-[#1E293B] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 shrink-0">
          <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
          <span>Reflection Modes:</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {GUIDED_MODES.map((mode) => {
            const Icon = mode.icon;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleSelectGuidedMode(mode)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white hover:border-indigo-400 hover:bg-indigo-500/10 transition cursor-pointer"
              >
                <Icon className="h-3.5 w-3.5 text-indigo-400" />
                <span>{mode.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Banners */}
      {(errorBanner || summaryError) && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200 flex items-start justify-between gap-3 animate-fadeIn">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorBanner || summaryError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorBanner(null);
              setSummaryError(null);
            }}
            className="text-rose-400 hover:text-rose-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Editable Session Summary Card (Warm Light Card) */}
      {session?.summary && (
        <SessionSummaryCard
          summary={session.summary}
          mood={session.mood || 'neutral'}
          tags={session.tags || []}
          actionItems={session.actionItems || []}
          isGenerating={isGeneratingSummary}
          onRegenerate={handleGenerateSummary}
          canRegenerate={messages.length > 0}
          onSaveSummary={handleSaveSummaryPanel}
        />
      )}

      {/* Distraction-Free Conversation Container (Warm Light Card inside Calm Dark Navy) */}
      <div className="flex-1 flex flex-col rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] text-[#1E293B] shadow-sm overflow-hidden min-h-[460px]">
        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 max-h-[560px]">
          {messagesLoading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              <span className="text-xs">Accessing your private reflection log...</span>
            </div>
          ) : messages.length === 0 ? (
            /* Empty Chat State with Prompt Suggestions */
            <div className="py-8 max-w-lg mx-auto text-center space-y-4">
              <div className="h-12 w-12 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center mx-auto">
                <MessageSquare className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-medium text-slate-900">
                  Begin your reflection dialogue
                </h3>
                <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto leading-relaxed">
                  Write without judgment. Your entries are stored in your private Firestore account, and Gemini responds with gentle, focused inquiries.
                </p>
              </div>

              {/* Prompt Suggestions */}
              <div className="pt-2 text-left">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Prompt Suggestions
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPrompts(!showPrompts)}
                    className="text-[11px] text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <span>{showPrompts ? 'Hide' : 'Show'}</span>
                    {showPrompts ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </button>
                </div>

                {showPrompts && (
                  <div className="space-y-2">
                    {PROMPT_SUGGESTIONS.map((prompt, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSelectPrompt(prompt)}
                        className="w-full text-left p-3 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/50 text-xs font-editorial text-slate-700 transition"
                      >
                        &ldquo;{prompt}&rdquo;
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Render Message History */
            messages.map((msg) => {
              const isUser = msg.role === 'user';

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-2 mb-1 px-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {isUser ? 'You' : 'Gemini Companion'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatFirestoreTimestamp(msg.createdAt)}
                    </span>
                  </div>

                  <div
                    className={`max-w-2xl rounded-2xl p-4 sm:p-5 text-xs sm:text-sm leading-relaxed ${
                      isUser
                        ? 'bg-[#0B1224] text-white border border-slate-800 rounded-tr-xs shadow-xs'
                        : 'bg-white text-[#1E293B] border border-slate-200/90 font-editorial rounded-tl-xs shadow-2xs'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  </div>
                </div>
              );
            })
          )}

          {/* Active Thinking / Generating Indicator */}
          {isSending && (
            <div className="flex flex-col items-start animate-fadeIn">
              <div className="flex items-center gap-2 mb-1 px-1">
                <span className="text-[10px] font-semibold text-indigo-600 uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  Gemini Companion
                </span>
                <span className="text-[10px] text-slate-400">Thinking...</span>
              </div>

              <div className="rounded-2xl rounded-tl-xs border border-indigo-200 bg-indigo-50/60 p-4 text-xs text-indigo-900 flex items-center gap-2.5">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                <span>Contemplating your reflection with care...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Polished Composer Bar */}
        <div className="p-4 border-t border-slate-200 bg-[#F9F7F2]">
          <form onSubmit={handleSendMessage} className="relative flex flex-col gap-2">
            <div className="relative rounded-2xl border border-slate-300 bg-white focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition shadow-2xs">
              <textarea
                ref={textareaRef}
                id="journal-chat-textarea"
                rows={3}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Write your thoughts freely... (Enter to send, Shift+Enter for new line)"
                disabled={isSending}
                maxLength={4000}
                className="w-full resize-none bg-transparent p-3.5 pr-14 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-hidden disabled:opacity-50"
              />

              {/* Send Button */}
              <div className="absolute right-2.5 bottom-2.5 flex items-center gap-2">
                <button
                  id="send-reflection-btn"
                  type="submit"
                  disabled={isSending || !inputValue.trim()}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-30 disabled:cursor-not-allowed transition shadow-2xs"
                  title="Send reflection"
                >
                  {isSending ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Composer Footer: Disclaimer & Character Counter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-1 text-[11px] text-slate-500">
              <span className="flex items-center gap-1 text-[10px] text-slate-500">
                <HeartHandshake className="h-3 w-3 text-indigo-500" />
                ReflectVault supports reflection and is not a substitute for professional care.
              </span>
              <span className={inputValue.length > 3800 ? 'text-amber-600 font-bold' : 'text-slate-400'}>
                {inputValue.length} / 4,000
              </span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
