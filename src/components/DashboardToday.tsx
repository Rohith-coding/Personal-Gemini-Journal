import { useState, useMemo, useEffect } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { JournalSession, WeeklyDigest } from '../types';
import { formatFirestoreTimestamp, subscribeToUserWeeklyDigests } from '../lib/firestore';
import { 
  Sparkles, 
  Calendar, 
  Flame, 
  ArrowRight, 
  ShieldCheck, 
  TrendingUp, 
  Plus, 
  Brain, 
  Scale, 
  Clock, 
  Tag, 
  CheckCircle2, 
  Loader2, 
  Feather, 
  Smile, 
  Compass, 
  AlertCircle,
  HelpCircle
} from 'lucide-react';

interface DashboardTodayProps {
  sessions?: JournalSession[];
  digests?: WeeklyDigest[];
  loading?: boolean;
  error?: string | null;
  onCreateSession?: (initialTitle?: string, seedPrompt?: string) => Promise<string | void>;
  isCreating?: boolean;
  onRetry?: () => void;
}

interface OutletContextType {
  sessions: JournalSession[];
  loading: boolean;
  isCreating: boolean;
  onCreateSession: (initialTitle?: string, seedPrompt?: string) => Promise<string | void>;
  error: string | null;
}

const MOOD_CHECK_IN_OPTIONS = [
  { id: 'positive', label: 'Uplifted', emoji: '☀️', bg: 'hover:bg-amber-50 hover:border-amber-300', text: 'text-amber-800' },
  { id: 'neutral', label: 'Calm', emoji: '🌿', bg: 'hover:bg-emerald-50 hover:border-emerald-300', text: 'text-emerald-800' },
  { id: 'stressed', label: 'Stressed', emoji: '🌪️', bg: 'hover:bg-rose-50 hover:border-rose-300', text: 'text-rose-800' },
  { id: 'sad', label: 'Vulnerable', emoji: '🌧️', bg: 'hover:bg-sky-50 hover:border-sky-300', text: 'text-sky-800' },
  { id: 'mixed', label: 'Mixed', emoji: '🌀', bg: 'hover:bg-indigo-50 hover:border-indigo-300', text: 'text-indigo-800' },
];

export function DashboardToday(props: DashboardTodayProps) {
  const outlet = useOutletContext<OutletContextType | null>();
  const sessions = props.sessions ?? outlet?.sessions ?? [];
  const loading = props.loading ?? outlet?.loading ?? false;
  const error = props.error ?? outlet?.error ?? null;
  const isCreating = props.isCreating ?? outlet?.isCreating ?? false;
  const onCreateSession = props.onCreateSession ?? outlet?.onCreateSession;
  const onRetry = props.onRetry;

  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedMood, setSelectedMood] = useState<string | null>(null);

  // Load digests if not passed in props
  const [localDigests, setLocalDigests] = useState<WeeklyDigest[]>(props.digests || []);
  useEffect(() => {
    if (props.digests) {
      setLocalDigests(props.digests);
      return;
    }
    if (!user) return;
    const unsub = subscribeToUserWeeklyDigests(
      (loaded) => setLocalDigests(loaded),
      () => {}
    );
    return () => unsub();
  }, [user, props.digests]);

  const digests = props.digests || localDigests;

  // Time-of-day greeting
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const todayFormatted = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date());
  }, []);

  // Calculate journal streak (consecutive days with sessions)
  const streakCount = useMemo(() => {
    if (sessions.length === 0) return 0;
    
    // Extract unique YYYY-MM-DD dates sorted descending
    const dateStrings = new Set<string>();
    sessions.forEach((s) => {
      let date: Date | null = null;
      if (typeof s.createdAt === 'object' && s.createdAt && 'seconds' in s.createdAt) {
        date = new Date(s.createdAt.seconds * 1000);
      } else if (typeof s.createdAt === 'string') {
        date = new Date(s.createdAt);
      }
      if (date && !isNaN(date.getTime())) {
        dateStrings.add(date.toISOString().substring(0, 10));
      }
    });

    const sortedDates = Array.from(dateStrings).sort().reverse();
    if (sortedDates.length === 0) return 0;

    const todayStr = new Date().toISOString().substring(0, 10);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().substring(0, 10);

    // If no session today or yesterday, streak is broken unless they just started
    if (sortedDates[0] !== todayStr && sortedDates[0] !== yesterdayStr) {
      return 0;
    }

    let streak = 0;
    let checkDate = new Date(sortedDates[0]);

    for (let i = 0; i < sortedDates.length; i++) {
      const expectedStr = checkDate.toISOString().substring(0, 10);
      if (sortedDates[i] === expectedStr) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    return Math.max(1, streak);
  }, [sessions]);

  // Aggregate top thematic tags
  const topThemes = useMemo(() => {
    const counts: Record<string, number> = {};
    sessions.forEach((s) => {
      if (Array.isArray(s.tags)) {
        s.tags.forEach((tag) => {
          const t = tag.trim().toLowerCase();
          if (t) {
            counts[t] = (counts[t] || 0) + 1;
          }
        });
      }
    });

    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [sessions]);

  // Mood trend data points (last 7 sessions)
  const recentMoodPoints = useMemo(() => {
    const moodScoreMap: Record<string, number> = {
      positive: 5,
      neutral: 4,
      mixed: 3,
      stressed: 2,
      sad: 1,
    };

    return sessions
      .slice(0, 7)
      .reverse()
      .map((s, idx) => ({
        id: s.id,
        date: formatFirestoreTimestamp(s.createdAt).split(',')[0] || `Session ${idx + 1}`,
        score: moodScoreMap[s.mood?.toLowerCase()] || 3,
        mood: s.mood || 'neutral',
        title: s.title,
      }));
  }, [sessions]);

  // Most recent reflection
  const latestSession = sessions[0] || null;

  // Latest weekly digest
  const latestDigest = digests[0] || null;

  const handleMoodCheckIn = async (moodId: string, moodLabel: string) => {
    setSelectedMood(moodId);
    const title = `${moodLabel} Reflection • ${new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date())}`;
    const newId = await onCreateSession(title, moodId);
    if (newId) {
      navigate(`/session/${newId}`);
    }
  };

  const handleStartReflecting = async () => {
    const newId = await onCreateSession();
    if (newId) {
      navigate(`/session/${newId}`);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 sm:px-8 sm:py-8 space-y-6 animate-fadeIn">
      {/* Top Header & Greeting */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-2 border-b border-[#1E293B]">
        <div>
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-medium mb-1">
            <Calendar className="h-3.5 w-3.5" />
            <span>{todayFormatted}</span>
            <span className="text-slate-600">•</span>
            <span className="inline-flex items-center gap-1 text-emerald-400 text-[11px]">
              <ShieldCheck className="h-3 w-3" /> Zero-Trust Firestore ABAC
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
            {greeting}, {user?.displayName?.split(' ')[0] || 'Reflector'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Welcome to your vault. Take a conscious breath and ground your thoughts.
          </p>
        </div>

        {/* Start Reflecting CTA Button */}
        <div className="flex items-center gap-3">
          <button
            id="today-start-reflecting-cta"
            type="button"
            onClick={handleStartReflecting}
            disabled={isCreating}
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-medium text-sm shadow-[0_4px_20px_rgba(99,102,241,0.35)] transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {isCreating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-white" />
                <span>Opening Vault...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-indigo-200" />
                <span>Start Reflecting</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Safe Sync Error Banner */}
      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-rose-200 flex items-start justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
            <div>
              <p className="font-semibold text-rose-100">Firestore Synchronization Notice</p>
              <p className="mt-0.5 text-rose-300">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-2 text-[11px] underline font-medium hover:text-white"
              >
                Retry connection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mood Check-in Card (Warm Light Card) */}
      <section className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 sm:p-6 shadow-sm text-[#1E293B]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 uppercase tracking-wider">
              <Smile className="h-3.5 w-3.5" />
              <span>Daily Mood Check-In</span>
            </div>
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight mt-0.5">
              How are you feeling in this exact moment?
            </h2>
          </div>
          <span className="text-[11px] text-slate-500 italic">
            Select to begin a themed reflection
          </span>
        </div>

        {/* Five Labeled Mood Check-In Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
          {MOOD_CHECK_IN_OPTIONS.map((mood) => (
            <button
              key={mood.id}
              id={`mood-checkin-${mood.id}`}
              type="button"
              onClick={() => handleMoodCheckIn(mood.id, mood.label)}
              disabled={isCreating}
              className={`flex flex-col items-center justify-center p-3.5 rounded-xl border border-slate-200 bg-white transition-all duration-150 active:scale-95 disabled:opacity-50 cursor-pointer shadow-2xs group ${mood.bg}`}
            >
              <span className="text-2xl mb-1 group-hover:scale-110 transition-transform">
                {mood.emoji}
              </span>
              <span className={`text-xs font-semibold text-slate-800 ${mood.text}`}>
                {mood.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Three Highlight Metric Cards (Warm Light Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Streak Card */}
        <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Current Streak
            </span>
            <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-600">
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-light tracking-tight text-slate-900">
              {streakCount}
            </span>
            <span className="text-xs font-medium text-slate-600">
              {streakCount === 1 ? 'day active' : 'consecutive days'}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            {streakCount > 0 
              ? 'Consistency builds mindfulness and emotional clarity.' 
              : 'Write a reflection today to light your streak.'}
          </p>
        </div>

        {/* Total Sessions Card */}
        <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Vault Entries
            </span>
            <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600">
              <Feather className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-light tracking-tight text-slate-900">
              {loading ? '—' : sessions.length}
            </span>
            <span className="text-xs font-medium text-slate-600">
              {sessions.length === 1 ? 'reflection' : 'reflections'}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Stored in private path <span className="font-mono text-[10px]">users/&#123;uid&#125;/...</span>
          </p>
        </div>

        {/* Privacy Cloud Isolation Badge Card */}
        <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Privacy Architecture
            </span>
            <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-lg font-medium text-slate-900">
              End-to-End Vault
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
              Active
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
            No public feeds. No model training on personal reflection text.
          </p>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (8 cols): Recent Reflection & Mood Trend Chart */}
        <div className="lg:col-span-8 space-y-6">
          {/* Recent Reflection Card (Warm Light Card) */}
          <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-6 shadow-sm text-[#1E293B]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 mb-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-600" />
                <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">
                  Most Recent Reflection
                </h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('/history')}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 transition"
              >
                <span>View all in History</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {loading ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                <span className="text-xs">Accessing vault...</span>
              </div>
            ) : latestSession ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-base sm:text-lg font-medium text-slate-900 tracking-tight">
                    {latestSession.title || 'Untitled Reflection'}
                  </h4>
                  {latestSession.mood && (
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {latestSession.mood}
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-slate-600 font-editorial leading-relaxed line-clamp-3">
                  {latestSession.summary || 'Session recorded with private server timestamps. Tap to continue conversing with your companion.'}
                </p>

                {latestSession.tags && latestSession.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {latestSession.tags.map((t) => (
                      <span
                        key={t}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    {formatFirestoreTimestamp(latestSession.createdAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/session/${latestSession.id}`)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 px-3.5 py-1.5 rounded-xl transition"
                  >
                    <span>Open Session</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ) : (
              /* First-Time User State */
              <div className="py-6 text-center space-y-3">
                <div className="h-12 w-12 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center mx-auto">
                  <Feather className="h-6 w-6" />
                </div>
                <h4 className="text-base font-semibold text-slate-900">
                  Welcome to ReflectVault
                </h4>
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  Your sanctuary is empty and ready. Speak your thoughts freely without judgment. Your reflections are stored only in your private cloud partition.
                </p>
                <button
                  type="button"
                  onClick={handleStartReflecting}
                  disabled={isCreating}
                  className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create First Reflection Seed</span>
                </button>
              </div>
            )}
          </div>

          {/* Mood Trend Chart Card (Warm Light Card) */}
          <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-6 shadow-sm text-[#1E293B]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-indigo-600" />
                <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">
                  Recent Mood Trajectory
                </h3>
              </div>
              <span className="text-[11px] text-slate-500">Last 7 reflections</span>
            </div>

            {recentMoodPoints.length < 2 ? (
              <div className="py-8 text-center text-xs text-slate-500 space-y-1">
                <p>Record a few reflections to visualize your emotional trajectory.</p>
                <p className="text-[11px] text-slate-400">ReflectVault maps moods to highlight patterns and balance.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Visual SVG Timeline Chart */}
                <div className="w-full h-36 relative">
                  <svg className="w-full h-full overflow-visible" viewBox="0 0 600 120" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="moodGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#818CF8" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#C7D2FE" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Background Guideline grids */}
                    <line x1="0" y1="20" x2="600" y2="20" stroke="#E2E8F0" strokeDasharray="3 3" />
                    <line x1="0" y1="60" x2="600" y2="60" stroke="#E2E8F0" strokeDasharray="3 3" />
                    <line x1="0" y1="100" x2="600" y2="100" stroke="#E2E8F0" strokeDasharray="3 3" />

                    {/* Area under curve */}
                    {(() => {
                      const count = recentMoodPoints.length;
                      const stepX = 600 / Math.max(1, count - 1);
                      const points = recentMoodPoints.map((pt, i) => {
                        const x = i * stepX;
                        // Score 1 (bottom) to 5 (top)
                        const y = 110 - ((pt.score - 1) / 4) * 90;
                        return { x, y };
                      });

                      const pathD = points.reduce((acc, p, i) => {
                        return i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
                      }, '');

                      const areaD = `${pathD} L ${points[points.length - 1].x} 120 L ${points[0].x} 120 Z`;

                      return (
                        <>
                          <path d={areaD} fill="url(#moodGradient)" />
                          <path d={pathD} fill="none" stroke="#6366F1" strokeWidth="2.5" strokeLinecap="round" />
                          {points.map((p, idx) => (
                            <g key={idx}>
                              <circle cx={p.x} cy={p.y} r="4" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="2.5" />
                            </g>
                          ))}
                        </>
                      );
                    })()}
                  </svg>
                </div>

                {/* Point Labels */}
                <div className="flex justify-between text-[10px] text-slate-500 font-medium px-1">
                  {recentMoodPoints.map((pt, i) => (
                    <div key={i} className="flex flex-col items-center">
                      <span className="capitalize text-slate-700">{pt.mood}</span>
                      <span className="text-[9px] text-slate-400">{pt.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (4 cols): Quick Actions, Top Themes & Weekly Digest Card */}
        <div className="lg:col-span-4 space-y-6">
          {/* Quick Actions Panel (Warm Light Card) */}
          <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B]">
            <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider mb-3">
              Quick Reflection Modes
            </h3>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onCreateSession('Brain Dump • Stream of Consciousness').then(id => id && navigate(`/session/${id}`))}
                className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40 text-left transition group cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                    <Brain className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-900 block">Brain Dump</span>
                    <span className="text-[10px] text-slate-500">Unload mental racing thoughts</span>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 transition" />
              </button>

              <button
                type="button"
                onClick={() => onCreateSession('Decision Helper • Values Clarifier').then(id => id && navigate(`/session/${id}`))}
                className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40 text-left transition group cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-purple-50 text-purple-600">
                    <Scale className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-900 block">Decision Helper</span>
                    <span className="text-[10px] text-slate-500">Weigh paths and listen to intuition</span>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-purple-600 transition" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/insights')}
                className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40 text-left transition group cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                    <Compass className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-900 block">Weekly Synthesis</span>
                    <span className="text-[10px] text-slate-500">Generate AI reflection digest</span>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-emerald-600 transition" />
              </button>
            </div>
          </div>

          {/* Top-Theme Chips (Warm Light Card) */}
          <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-indigo-600" />
                <span>Top Themes</span>
              </h3>
              <span className="text-[10px] text-slate-400">Recurring tags</span>
            </div>

            {topThemes.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-2">
                Tags will automatically populate as you record and synthesize reflections.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {topThemes.map(([theme, count]) => (
                  <button
                    key={theme}
                    type="button"
                    onClick={() => navigate(`/history?search=${encodeURIComponent(theme)}`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-white border border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-700 transition"
                  >
                    <span>#{theme}</span>
                    <span className="text-[10px] font-bold text-slate-400">({count})</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Weekly Insight Card (Warm Light Card) */}
          <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                <span>Weekly Insight</span>
              </h3>
              <button
                type="button"
                onClick={() => navigate('/insights')}
                className="text-[11px] font-medium text-indigo-600 hover:underline"
              >
                Insights Hub
              </button>
            </div>

            {latestDigest ? (
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 text-xs text-indigo-950 font-editorial leading-relaxed">
                  &ldquo;{latestDigest.moodTrend || latestDigest.reflection.slice(0, 160)}...&rdquo;
                </div>
                <div className="text-[10px] text-slate-400">
                  Synthesized for {latestDigest.startDate} &mdash; {latestDigest.endDate}
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-slate-600">
                <p>
                  ReflectVault connects the dots across your entries to highlight personal wins and mindfulness focus.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/insights')}
                  className="w-full text-center py-2 px-3 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-medium text-xs transition mt-2"
                >
                  Generate Weekly Digest
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
