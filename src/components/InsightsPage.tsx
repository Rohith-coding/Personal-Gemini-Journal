import { useState, useMemo, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { auth } from '../lib/firebase';
import { 
  subscribeToUserWeeklyDigests, 
  deleteWeeklyDigest, 
  formatFirestoreTimestamp 
} from '../lib/firestore';
import type { JournalSession, WeeklyDigest } from '../types';
import { 
  TrendingUp, 
  Calendar, 
  Tag, 
  Sparkles, 
  Award, 
  Compass, 
  Loader2, 
  AlertCircle, 
  ShieldCheck, 
  CheckCircle2, 
  ArrowRight, 
  Trash2, 
  Layers, 
  BookOpen,
  Smile,
  HeartHandshake
} from 'lucide-react';

interface InsightsPageProps {
  sessions?: JournalSession[];
}

interface OutletContextType {
  sessions: JournalSession[];
}

export function InsightsPage(props: InsightsPageProps) {
  const outlet = useOutletContext<OutletContextType | null>();
  const sessions = props.sessions ?? outlet?.sessions ?? [];
  const { user } = useAuth();

  // 7 / 30 day timeframe selector
  const [timeframe, setTimeframe] = useState<'7' | '30'>('7');

  // Weekly digests state
  const [digests, setDigests] = useState<WeeklyDigest[]>([]);
  const [loadingDigests, setLoadingDigests] = useState<boolean>(true);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [selectedDigestId, setSelectedDigestId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Date range picker for generating new weekly digest
  const defaultDates = useMemo(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (timeframe === '7' ? 7 : 30));
    return {
      start: start.toISOString().substring(0, 10),
      end: end.toISOString().substring(0, 10),
    };
  }, [timeframe]);

  const [startDate, setStartDate] = useState<string>(defaultDates.start);
  const [endDate, setEndDate] = useState<string>(defaultDates.end);

  useEffect(() => {
    setStartDate(defaultDates.start);
    setEndDate(defaultDates.end);
  }, [defaultDates]);

  // Subscribe to real-time weekly digests from Firestore
  useEffect(() => {
    if (!user) return;
    setLoadingDigests(true);
    const unsub = subscribeToUserWeeklyDigests(
      (loadedDigests) => {
        setDigests(loadedDigests);
        setLoadingDigests(false);
        if (loadedDigests.length > 0 && !selectedDigestId) {
          setSelectedDigestId(loadedDigests[0].id);
        }
      },
      () => {
        setLoadingDigests(false);
        setGenerationError('Unable to load saved digests.');
      }
    );

    return () => unsub();
  }, [user]);

  // Filter sessions within selected timeframe (7 or 30 days)
  const timeframeSessions = useMemo(() => {
    const days = parseInt(timeframe, 10);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffMs = cutoff.getTime();

    return sessions.filter((s) => {
      let time = 0;
      if (typeof s.createdAt === 'object' && s.createdAt && 'seconds' in s.createdAt) {
        time = s.createdAt.seconds * 1000;
      } else if (typeof s.createdAt === 'string') {
        time = new Date(s.createdAt).getTime();
      }
      return time >= cutoffMs;
    });
  }, [sessions, timeframe]);

  // Mood scoring map
  const moodScoreMap: Record<string, { score: number; label: string; color: string }> = {
    positive: { score: 5, label: 'Uplifted', color: '#10B981' },
    neutral: { score: 4, label: 'Calm', color: '#6366F1' },
    mixed: { score: 3, label: 'Mixed', color: '#8B5CF6' },
    stressed: { score: 2, label: 'Stressed', color: '#F59E0B' },
    sad: { score: 1, label: 'Vulnerable', color: '#0EA5E9' },
  };

  // Timeline points
  const timelinePoints = useMemo(() => {
    return [...timeframeSessions]
      .sort((a, b) => {
        const timeA = typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt 
          ? a.createdAt.seconds * 1000 
          : new Date(a.createdAt as string).getTime();
        const timeB = typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt 
          ? b.createdAt.seconds * 1000 
          : new Date(b.createdAt as string).getTime();
        return timeA - timeB;
      })
      .map((s, idx) => {
        const key = (s.mood || 'neutral').toLowerCase().trim();
        const info = moodScoreMap[key] || moodScoreMap.neutral;
        return {
          id: s.id,
          title: s.title || `Session ${idx + 1}`,
          date: formatFirestoreTimestamp(s.createdAt).split(',')[0],
          score: info.score,
          label: info.label,
          color: info.color,
        };
      });
  }, [timeframeSessions]);

  // Top tags within timeframe
  const frequentTags = useMemo(() => {
    const counts: Record<string, number> = {};
    timeframeSessions.forEach((s) => {
      if (Array.isArray(s.tags)) {
        s.tags.forEach((tag) => {
          const t = tag.trim().toLowerCase();
          if (t) counts[t] = (counts[t] || 0) + 1;
        });
      }
    });

    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const maxCount = entries[0]?.[1] || 1;

    return entries.slice(0, 8).map(([name, count]) => ({
      name,
      count,
      percent: Math.round((count / maxCount) * 100),
    }));
  }, [timeframeSessions]);

  // Dominant emotional tone
  const dominantMood = useMemo(() => {
    if (timeframeSessions.length === 0) return 'None recorded';
    const counts: Record<string, number> = {};
    timeframeSessions.forEach((s) => {
      const m = (s.mood || 'neutral').toLowerCase();
      counts[m] = (counts[m] || 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const topKey = sorted[0]?.[0] || 'neutral';
    return moodScoreMap[topKey]?.label || topKey;
  }, [timeframeSessions]);

  // Generate weekly digest via server endpoint
  const handleGenerateDigest = async () => {
    if (!user) return;
    setIsGenerating(true);
    setGenerationError(null);

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error('Authentication required.');

      const idToken = await currentUser.getIdToken();
      const response = await fetch('/api/weekly-digest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          startDate,
          endDate,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Failed to synthesize reflection digest.');
      }

      if (result.digestId) {
        setSelectedDigestId(result.digestId);
      }
    } catch (err: unknown) {
      setGenerationError(
        err instanceof Error ? err.message : 'Unable to synthesize reflection digest.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteDigest = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteWeeklyDigest(id);
      if (selectedDigestId === id) {
        setSelectedDigestId(null);
      }
    } catch {
      setGenerationError('Failed to remove digest.');
    } finally {
      setDeletingId(null);
    }
  };

  const selectedDigest = digests.find((d) => d.id === selectedDigestId) || digests[0];

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 sm:px-8 sm:py-8 space-y-8 animate-fadeIn">
      {/* Top Header & 7 / 30 Day Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1E293B]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400 mb-1">
            <TrendingUp className="h-4 w-4" />
            <span>Emotional Metrics &amp; Patterns</span>
          </div>
          <h1 className="text-3xl font-light tracking-tight text-white">
            Insights &amp; Syntheses
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Uncover emotional trajectories, recurring themes, and long-term milestones.
          </p>
        </div>

        {/* 7 / 30 Day Mood Selector */}
        <div className="inline-flex p-1 rounded-xl bg-[#0B1224] border border-[#1E293B] shadow-xs">
          <button
            type="button"
            id="timeframe-7-btn"
            onClick={() => setTimeframe('7')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              timeframe === '7'
                ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Past 7 Days
          </button>
          <button
            type="button"
            id="timeframe-30-btn"
            onClick={() => setTimeframe('30')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              timeframe === '30'
                ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Past 30 Days
          </button>
        </div>
      </div>

      {/* Overview Stat Cards (Warm Light Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Completed Sessions ({timeframe}d)
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-light text-slate-900 tracking-tight">
              {timeframeSessions.length}
            </span>
            <span className="text-xs font-medium text-slate-600">reflections</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {timeframeSessions.length > 0 ? 'Consistent reflective engagement.' : 'No sessions in this window.'}
          </p>
        </div>

        <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Dominant Emotional Tone
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-light text-indigo-700 tracking-tight">
              {dominantMood}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Primary sentiment extracted from session dialogues.
          </p>
        </div>

        <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Total Thematic Tags
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-light text-slate-900 tracking-tight">
              {frequentTags.length}
            </span>
            <span className="text-xs font-medium text-slate-600">unique areas</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Categorized automatically by Gemini analysis.
          </p>
        </div>
      </div>

      {/* Mood Timeline Chart (Warm Light Card) */}
      <section className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-6 shadow-sm text-[#1E293B]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6 pb-3 border-b border-slate-200/80">
          <div>
            <h2 className="text-base font-semibold text-slate-900 tracking-tight flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-indigo-600" />
              <span>Mood Timeline ({timeframe} Days)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Visual trajectory of emotional states across sessions.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Uplifted (5)
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-indigo-500" /> Calm (4)
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> Stressed (2)
            </span>
          </div>
        </div>

        {timelinePoints.length < 2 ? (
          <div className="py-12 text-center text-xs text-slate-500 space-y-1">
            <p>At least 2 reflections are needed in this timeframe to render the timeline curve.</p>
            <p className="text-[11px] text-slate-400">Continue conversing in the Journal to populate your arc.</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="w-full h-44 relative">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 700 140" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="insightsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#818CF8" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#C7D2FE" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal reference lines */}
                <line x1="0" y1="20" x2="700" y2="20" stroke="#E2E8F0" strokeDasharray="3 3" />
                <line x1="0" y1="60" x2="700" y2="60" stroke="#E2E8F0" strokeDasharray="3 3" />
                <line x1="0" y1="100" x2="700" y2="100" stroke="#E2E8F0" strokeDasharray="3 3" />

                {(() => {
                  const count = timelinePoints.length;
                  const stepX = 700 / Math.max(1, count - 1);
                  const coords = timelinePoints.map((pt, i) => {
                    const x = i * stepX;
                    const y = 125 - ((pt.score - 1) / 4) * 105;
                    return { x, y, pt };
                  });

                  const pathD = coords.reduce((acc, c, i) => {
                    return i === 0 ? `M ${c.x} ${c.y}` : `${acc} L ${c.x} ${c.y}`;
                  }, '');

                  const areaD = `${pathD} L ${coords[coords.length - 1].x} 140 L ${coords[0].x} 140 Z`;

                  return (
                    <>
                      <path d={areaD} fill="url(#insightsGradient)" />
                      <path d={pathD} fill="none" stroke="#6366F1" strokeWidth="3" strokeLinecap="round" />
                      {coords.map((c, idx) => (
                        <g key={idx}>
                          <circle cx={c.x} cy={c.y} r="5" fill="#FFFFFF" stroke={c.pt.color} strokeWidth="3" />
                        </g>
                      ))}
                    </>
                  );
                })()}
              </svg>
            </div>

            {/* X-axis session labels */}
            <div className="flex justify-between text-[10px] text-slate-500 font-medium px-1">
              {timelinePoints.map((pt, i) => (
                <div key={i} className="flex flex-col items-center">
                  <span className="font-semibold text-slate-800">{pt.label}</span>
                  <span className="text-[9px] text-slate-400">{pt.date}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Frequently Occurring Tags & Top Themes (Warm Light Card) */}
      <section className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-6 shadow-sm text-[#1E293B]">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200/80">
          <h2 className="text-base font-semibold text-slate-900 tracking-tight flex items-center gap-2">
            <Tag className="h-4 w-4 text-indigo-600" />
            <span>Frequently Occurring Thematic Tags</span>
          </h2>
          <span className="text-xs text-slate-500">Ranked by frequency</span>
        </div>

        {frequentTags.length === 0 ? (
          <p className="text-xs text-slate-500 italic py-4 text-center">
            No thematic tags have been extracted in this {timeframe}-day window yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {frequentTags.map((tag) => (
              <div key={tag.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">#{tag.name}</span>
                  <span className="text-slate-500">{tag.count} {tag.count === 1 ? 'mention' : 'mentions'}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300"
                    style={{ width: `${tag.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Weekly Reflection Digest Section (Warm Light Card) */}
      <section className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-6 shadow-sm text-[#1E293B] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 mb-1">
              <Sparkles className="h-4 w-4" />
              <span>Comprehensive AI Synthesis</span>
            </div>
            <h2 className="text-xl font-light tracking-tight text-slate-900">
              Weekly Reflection Digest
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 max-w-xl">
              Select any custom date range of your entries to synthesize emotional arcs, personal victories, and mindful intentions.
            </p>
          </div>

          {/* Date Pickers & Generator */}
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 shadow-2xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 shadow-2xs"
              />
            </div>

            <button
              id="generate-digest-btn"
              type="button"
              onClick={handleGenerateDigest}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold transition disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Synthesizing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  <span>Generate Digest</span>
                </>
              )}
            </button>
          </div>
        </div>

        {generationError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-center justify-between">
            <span>{generationError}</span>
            <button type="button" onClick={() => setGenerationError(null)} className="text-rose-500 hover:text-rose-800">
              Dismiss
            </button>
          </div>
        )}

        {/* Digest Viewer Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Saved Digests Sidebar */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
            <div className="p-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-slate-500" />
                <span>Saved Digests ({digests.length})</span>
              </span>
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
              {loadingDigests ? (
                <div className="p-6 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                  <span>Loading digests...</span>
                </div>
              ) : digests.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No digests synthesized yet. Select dates above and click Generate.
                </div>
              ) : (
                digests.map((d) => {
                  const isSelected = selectedDigest?.id === d.id;
                  return (
                    <div
                      key={d.id}
                      onClick={() => setSelectedDigestId(d.id)}
                      className={`p-3.5 flex items-start justify-between gap-2 transition cursor-pointer ${
                        isSelected ? 'bg-indigo-50/70 border-l-2 border-indigo-600' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-900 block truncate">
                          {d.startDate} to {d.endDate}
                        </span>
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {d.moodTrend || d.reflection}
                        </p>
                        <span className="text-[10px] text-slate-400 mt-1 block">
                          {d.sessionCount} sessions analyzed
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteDigest(d.id);
                        }}
                        disabled={deletingId === d.id}
                        className="p-1 text-slate-400 hover:text-rose-600 transition"
                      >
                        {deletingId === d.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Digest Details */}
          <div className="lg:col-span-8">
            {selectedDigest ? (
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Synthesis: {selectedDigest.startDate} &mdash; {selectedDigest.endDate}
                    </h3>
                    <span className="text-[10px] text-slate-400">
                      Generated {formatFirestoreTimestamp(selectedDigest.createdAt)}
                    </span>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
                    {selectedDigest.sessionCount} sessions
                  </span>
                </div>

                {/* Mood Trend */}
                <div className="p-3.5 rounded-lg bg-indigo-50/50 border border-indigo-100">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 block mb-1">
                    Emotional Arc &amp; Mood Trend
                  </span>
                  <p className="text-xs text-slate-800 leading-relaxed font-editorial">
                    {selectedDigest.moodTrend}
                  </p>
                </div>

                {/* Recurring Themes */}
                {selectedDigest.recurringThemes && selectedDigest.recurringThemes.length > 0 && (
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                      Recurring Themes
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedDigest.recurringThemes.map((t, i) => (
                        <span key={i} className="text-xs px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Comprehensive Reflection Narrative */}
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Comprehensive Narrative Synthesis
                  </span>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs sm:text-sm font-editorial text-slate-800 leading-relaxed whitespace-pre-line">
                    {selectedDigest.reflection}
                  </div>
                </div>

                {/* Wins and Focus Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {/* Wins */}
                  <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                    <span className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5 mb-2">
                      <Award className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Personal Wins &amp; Insights</span>
                    </span>
                    <ul className="space-y-1.5 text-xs text-emerald-950">
                      {selectedDigest.wins?.map((w, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{w}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Suggested Focus */}
                  <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200">
                    <span className="text-xs font-semibold text-amber-900 flex items-center gap-1.5 mb-2">
                      <Compass className="h-3.5 w-3.5 text-amber-600" />
                      <span>Suggested Intentions &amp; Focus</span>
                    </span>
                    <ul className="space-y-1.5 text-xs text-amber-950">
                      {selectedDigest.suggestedFocus?.map((f, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <ArrowRight className="h-3 w-3 text-amber-600 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white p-12 text-center text-xs text-slate-400">
                Select or generate a reflection digest to inspect insights here.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Required Care Disclaimer */}
      <div className="p-4 rounded-xl bg-[#0B1224] border border-[#1E293B] text-slate-400 text-xs flex items-center gap-3">
        <HeartHandshake className="h-4 w-4 text-indigo-400 shrink-0" />
        <span>ReflectVault supports reflection and is not a substitute for professional care.</span>
      </div>
    </div>
  );
}
