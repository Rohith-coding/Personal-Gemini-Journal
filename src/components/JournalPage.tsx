import { useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import type { JournalSession } from '../types';
import { formatFirestoreTimestamp } from '../lib/firestore';
import { 
  PenTool, 
  Sparkles, 
  Brain, 
  Scale, 
  Heart, 
  GraduationCap, 
  SunMedium, 
  Plus, 
  ArrowRight, 
  Calendar, 
  Loader2, 
  Tag, 
  Compass,
  MessageSquare
} from 'lucide-react';

interface JournalPageProps {
  sessions?: JournalSession[];
  loading?: boolean;
  onCreateSession?: (initialTitle?: string, initialMood?: string) => Promise<string | undefined | void>;
  isCreating?: boolean;
}

interface OutletContextType {
  sessions: JournalSession[];
  loading: boolean;
  isCreating: boolean;
  onCreateSession: (initialTitle?: string, seedPrompt?: string) => Promise<string | void>;
  error: string | null;
}

interface GuidedMode {
  id: string;
  name: string;
  description: string;
  icon: typeof Brain;
  color: string;
  bg: string;
  border: string;
  prompts: string[];
  suggestedMood: string;
}

const GUIDED_MODES: GuidedMode[] = [
  {
    id: 'brain-dump',
    name: 'Brain Dump',
    description: 'Unload racing ideas, mental clutter, and unfiltered stream-of-consciousness thoughts.',
    icon: Brain,
    color: 'text-indigo-400',
    bg: 'bg-indigo-500/10',
    border: 'border-indigo-500/30',
    suggestedMood: 'mixed',
    prompts: [
      'What is swirling in your mind right now that needs to be let out?',
      'Write continuously for 3 minutes without worrying about grammar or structure.',
      'What feels overwhelming or noisy in your head today?',
    ],
  },
  {
    id: 'decision-helper',
    name: 'Decision Helper',
    description: 'Weigh choices, clarify your inner values, and discover what your gut is telling you.',
    icon: Scale,
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/30',
    suggestedMood: 'neutral',
    prompts: [
      'What crossroad or choice are you currently facing?',
      'If fear or judgment was completely removed, what would you choose?',
      'What would your future self thank you for choosing?',
    ],
  },
  {
    id: 'gratitude',
    name: 'Gratitude',
    description: 'Anchor in what is working, simple unassuming joys, and quiet appreciations.',
    icon: Heart,
    color: 'text-rose-400',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/30',
    suggestedMood: 'positive',
    prompts: [
      'Name three simple moments or sensory experiences from today that felt gentle.',
      'Who is someone you appreciate having in your corner, and why?',
      'What is a challenge that taught you something valuable?',
    ],
  },
  {
    id: 'exam-stress',
    name: 'Exam Stress',
    description: 'Decompress academic, deadline, or test pressure, reframe anxiety, and regain steady focus.',
    icon: GraduationCap,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    suggestedMood: 'stressed',
    prompts: [
      'What upcoming test or deadline is causing tension in your chest or shoulders?',
      'What is one realistic, manageable chunk you can focus on next?',
      'Remind yourself of times you overcame difficulty in the past.',
    ],
  },
  {
    id: 'daily-check-in',
    name: 'Daily Check-in',
    description: 'A balanced reflection on energy levels, emotions, and mindful personal intentions.',
    icon: SunMedium,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    suggestedMood: 'neutral',
    prompts: [
      'How would you describe your emotional energy on a scale from 1 to 10 today?',
      'What was the high point and low point of your day?',
      'What is one intention you want to carry into tomorrow?',
    ],
  },
];

export function JournalPage(props: JournalPageProps) {
  const outlet = useOutletContext<OutletContextType | null>();
  const sessions = props.sessions ?? outlet?.sessions ?? [];
  const loading = props.loading ?? outlet?.loading ?? false;
  const isCreating = props.isCreating ?? outlet?.isCreating ?? false;
  const onCreateSession = props.onCreateSession ?? outlet?.onCreateSession;

  const navigate = useNavigate();
  const [selectedModeId, setSelectedModeId] = useState<string>('brain-dump');

  const activeMode = GUIDED_MODES.find((m) => m.id === selectedModeId) || GUIDED_MODES[0];

  const handleLaunchMode = async (promptText?: string) => {
    if (!onCreateSession) return;
    const title = `${activeMode.name} • ${new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date())}`;
    const newId = await onCreateSession(title, promptText || activeMode.prompts[0]);
    if (newId) {
      if (promptText) {
        // Store starter prompt in sessionStorage to inject into composer
        sessionStorage.setItem(`reflectvault_seed_${newId}`, promptText);
      }
      navigate(`/session/${newId}`);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 sm:px-8 sm:py-8 space-y-8 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1E293B]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400 mb-1">
            <PenTool className="h-4 w-4" />
            <span>ReflectVault Studio</span>
          </div>
          <h1 className="text-3xl font-light tracking-tight text-white">
            Journal Reflection Sanctuary
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400 max-w-xl">
            Choose a guided reflection mode or begin an open sanctuary session. Converse privately with your Gemini companion.
          </p>
        </div>

        <button
          id="journal-new-blank-session-btn"
          type="button"
          onClick={() => handleLaunchMode()}
          disabled={isCreating}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white text-xs font-semibold shadow-xs transition active:scale-98 disabled:opacity-50"
        >
          {isCreating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-white" />
              <span>Preparing...</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>New Blank Reflection</span>
            </>
          )}
        </button>
      </div>

      {/* Guided Reflection Mode Chips Section (Warm Light Card) */}
      <section className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-6 shadow-sm text-[#1E293B]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 tracking-tight flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <span>Guided Reflection Modes</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a specialized intention framework to focus your companion dialogue.
            </p>
          </div>
        </div>

        {/* 5 Guided Mode Chips */}
        <div className="flex flex-wrap gap-2.5 mb-6">
          {GUIDED_MODES.map((mode) => {
            const Icon = mode.icon;
            const isSelected = mode.id === selectedModeId;

            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSelectedModeId(mode.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                <Icon className={`h-4 w-4 ${isSelected ? 'text-indigo-300' : 'text-slate-500'}`} />
                <span>{mode.name}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Mode Spotlight & Prompt Suggestions */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                <activeMode.icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{activeMode.name} Framework</h3>
                <p className="text-xs text-slate-600 mt-0.5">{activeMode.description}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleLaunchMode()}
              disabled={isCreating}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
            >
              <span>Begin Mode</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Prompt Suggestions */}
          <div className="pt-3 border-t border-slate-100">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2.5">
              Suggested Reflection Starters (Click to Launch)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {activeMode.prompts.map((prompt, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleLaunchMode(prompt)}
                  disabled={isCreating}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-indigo-50/50 hover:border-indigo-200 text-left transition group"
                >
                  <p className="text-xs font-editorial text-slate-700 leading-relaxed group-hover:text-indigo-950">
                    &ldquo;{prompt}&rdquo;
                  </p>
                  <div className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-indigo-600 opacity-0 group-hover:opacity-100 transition">
                    <span>Use this prompt</span>
                    <ArrowRight className="h-3 w-3" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Ongoing & Recent Sessions Grid (Warm Light Card) */}
      <section className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-6 shadow-sm text-[#1E293B]">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200/80">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900 tracking-tight">
              Recent Reflection Conversations
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/history')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition"
          >
            View all ({sessions.length})
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            <span className="text-xs">Loading reflection sessions...</span>
          </div>
        ) : sessions.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-xs text-slate-600">You haven&apos;t started any reflection sessions yet.</p>
            <p className="text-[11px] text-slate-400">Select any guided mode above to begin.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {sessions.slice(0, 6).map((session) => (
              <div
                key={session.id}
                onClick={() => navigate(`/session/${session.id}`)}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:shadow-xs transition cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <h3 className="text-xs font-semibold text-slate-900 truncate">
                      {session.title || 'Untitled Reflection'}
                    </h3>
                    {session.mood && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium capitalize">
                        {session.mood}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 font-editorial line-clamp-2 leading-relaxed">
                    {session.summary || 'Tap to converse and reflect with Gemini.'}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {formatFirestoreTimestamp(session.createdAt)}
                  </span>
                  <span className="font-semibold text-indigo-600 flex items-center gap-1">
                    <span>Continue</span>
                    <ArrowRight className="h-2.5 w-2.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
