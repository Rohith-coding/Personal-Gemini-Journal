import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { auth } from '../lib/firebase';
import { 
  subscribeToUserWeeklyDigests, 
  deleteWeeklyDigest, 
  formatFirestoreTimestamp 
} from '../lib/firestore';
import type { WeeklyDigest, JournalSession } from '../types';
import { 
  Sparkles, 
  Calendar, 
  TrendingUp, 
  CheckCircle2, 
  Compass, 
  Loader2, 
  AlertCircle, 
  Trash2, 
  RefreshCw, 
  Clock, 
  ChevronRight,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  Award,
  Layers
} from 'lucide-react';

interface WeeklyReflectionSectionProps {
  sessions: JournalSession[];
}

export function WeeklyReflectionSection({ sessions }: WeeklyReflectionSectionProps) {
  const { user } = useAuth();

  // Date range defaults: past 7 days up to today
  const defaultDates = useMemo(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 7);
    return {
      start: start.toISOString().substring(0, 10),
      end: end.toISOString().substring(0, 10),
    };
  }, []);

  const [startDate, setStartDate] = useState<string>(defaultDates.start);
  const [endDate, setEndDate] = useState<string>(defaultDates.end);

  const [digests, setDigests] = useState<WeeklyDigest[]>([]);
  const [loadingDigests, setLoadingDigests] = useState<boolean>(true);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [selectedDigestId, setSelectedDigestId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Subscribe to real-time weekly digests from users/{uid}/weeklyDigests
  useEffect(() => {
    if (!user) return;
    setLoadingDigests(true);
    const unsub = subscribeToUserWeeklyDigests(
      (loadedDigests) => {
        setDigests(loadedDigests);
        setLoadingDigests(false);
        // Automatically select the most recent digest if none selected
        if (loadedDigests.length > 0 && !selectedDigestId) {
          setSelectedDigestId(loadedDigests[0].id);
        }
      },
      (err) => {
        setLoadingDigests(false);
        // Safe, non-revealing error message
        setGenerationError('Unable to load reflection digests from Firestore.');
      }
    );

    return () => unsub();
  }, [user]);

  // Count matching sessions in current selected date range
  const matchingSessions = useMemo(() => {
    const startMs = new Date(`${startDate}T00:00:00`).getTime();
    const endMs = new Date(`${endDate}T23:59:59`).getTime();

    return sessions.filter((s) => {
      let time = 0;
      if (typeof s.createdAt === 'object' && s.createdAt && 'seconds' in s.createdAt) {
        time = s.createdAt.seconds * 1000;
      } else if (typeof s.createdAt === 'string') {
        time = new Date(s.createdAt).getTime();
      }
      return time >= startMs && time <= endMs;
    });
  }, [sessions, startDate, endDate]);

  // Preset Date range pickers
  const applyPreset = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    setStartDate(start.toISOString().substring(0, 10));
    setEndDate(end.toISOString().substring(0, 10));
    setGenerationError(null);
  };

  // Generate new weekly digest via secure server endpoint POST /api/weekly-digest
  const handleGenerateDigest = async () => {
    if (!user) return;
    if (matchingSessions.length === 0) {
      setGenerationError(
        'No journal sessions found within this date range. Please choose a range that includes reflections.'
      );
      return;
    }

    setIsGenerating(true);
    setGenerationError(null);

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('Authentication required.');
      }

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
          // CRITICAL: NEVER pass UID in the request body
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to generate weekly reflection digest.');
      }

      if (result.digestId) {
        setSelectedDigestId(result.digestId);
      }
    } catch (err: unknown) {
      setGenerationError(
        err instanceof Error ? err.message : 'An error occurred while synthesizing your digest.'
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
      setGenerationError('Failed to remove reflection digest.');
    } finally {
      setDeletingId(null);
    }
  };

  const selectedDigest = digests.find((d) => d.id === selectedDigestId) || digests[0];

  return (
    <div id="weekly-reflection-section" className="flex flex-col gap-6 animate-fadeIn">
      {/* Section Header Card */}
      <div className="rounded-2xl border border-[#E5E1D8] bg-white p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#6B7280]">
              <span className="inline-flex items-center gap-1 text-[#6366f1] font-medium">
                <Sparkles className="h-3.5 w-3.5" /> Mindful Synthesis
              </span>
              <span className="text-[#E5E1D8]">•</span>
              <span className="inline-flex items-center gap-1 text-[#10B981] text-[11px]">
                <ShieldCheck className="h-3 w-3" /> Summaries Only (No Raw Chat)
              </span>
            </div>
            <h2 className="mt-1.5 text-2xl font-light tracking-tight text-[#111827]">
              Weekly Reflection
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] max-w-xl">
              Select a date range of your journal sessions to uncover recurring themes, emotional arcs, personal wins, and mindful intentions.
            </p>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-center">
            <button
              type="button"
              onClick={() => applyPreset(7)}
              className="rounded-full border border-[#E5E1D8] bg-[#FAF9F6] px-3 py-1 text-xs font-medium text-[#4B5563] hover:bg-[#F3F4F6] transition"
            >
              Past 7 Days
            </button>
            <button
              type="button"
              onClick={() => applyPreset(14)}
              className="rounded-full border border-[#E5E1D8] bg-[#FAF9F6] px-3 py-1 text-xs font-medium text-[#4B5563] hover:bg-[#F3F4F6] transition"
            >
              Past 14 Days
            </button>
            <button
              type="button"
              onClick={() => applyPreset(30)}
              className="rounded-full border border-[#E5E1D8] bg-[#FAF9F6] px-3 py-1 text-xs font-medium text-[#4B5563] hover:bg-[#F3F4F6] transition"
            >
              Past 30 Days
            </button>
          </div>
        </div>

        {/* Date Range Selection & Action Bar */}
        <div className="mt-6 pt-5 border-t border-[#E5E1D8] flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-md w-full">
            <div>
              <label htmlFor="digest-start-date" className="block text-[11px] font-semibold text-[#374151] mb-1">
                Start Date
              </label>
              <input
                id="digest-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-[#E5E1D8] bg-white px-3 py-2 text-xs text-[#111827] focus:outline-hidden focus:border-[#6366f1] shadow-2xs"
              />
            </div>
            <div>
              <label htmlFor="digest-end-date" className="block text-[11px] font-semibold text-[#374151] mb-1">
                End Date
              </label>
              <input
                id="digest-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-[#E5E1D8] bg-white px-3 py-2 text-xs text-[#111827] focus:outline-hidden focus:border-[#6366f1] shadow-2xs"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-[11px] font-medium text-[#6B7280]">
                {matchingSessions.length} {matchingSessions.length === 1 ? 'session' : 'sessions'} found
              </span>
              <p className="text-[10px] text-[#9CA3AF]">in selected range</p>
            </div>

            <button
              id="generate-weekly-digest-btn"
              type="button"
              onClick={handleGenerateDigest}
              disabled={isGenerating || matchingSessions.length === 0}
              className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-5 py-2.5 text-xs font-medium text-white shadow-xs hover:opacity-90 transition disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                  <span>Synthesizing Digest...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-[#F59E0B]" />
                  <span>Generate Weekly Reflection</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Error Alert State */}
        {generationError && (
          <div
            id="digest-error-state"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-800 flex items-start justify-between gap-3 animate-fadeIn"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{generationError}</span>
            </div>
            <button
              type="button"
              onClick={() => setGenerationError(null)}
              className="text-rose-400 hover:text-rose-700 text-xs font-semibold"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Loading State during Generation */}
      {isGenerating && (
        <div
          id="digest-generating-state"
          className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-8 text-center shadow-xs flex flex-col items-center justify-center gap-3 animate-pulse"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#6366f1] shadow-xs">
            <Loader2 className="h-6 w-6 animate-spin text-[#6366f1]" />
          </div>
          <h3 className="text-sm font-semibold text-indigo-950">
            Synthesizing Your Weekly Reflection
          </h3>
          <p className="text-xs text-indigo-700 max-w-md leading-relaxed">
            Extracting emotional arcs, recurring themes, victories, and mindful focus areas from your {matchingSessions.length} journal sessions...
          </p>
        </div>
      )}

      {/* Main Content Layout: Past Digests & Selected Digest View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: List of Saved Digests */}
        <div className="lg:col-span-4 rounded-2xl border border-[#E5E1D8] bg-white shadow-xs overflow-hidden flex flex-col">
          <div className="p-4 border-b border-[#E5E1D8] flex items-center justify-between bg-[#F9FAFB]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#111827]">
              <Layers className="h-3.5 w-3.5 text-[#6B7280]" />
              <span>Saved Digests ({digests.length})</span>
            </div>
            <span className="text-[10px] text-[#9CA3AF]">users/{user?.uid.substring(0, 5)}...</span>
          </div>

          <div className="max-h-[500px] overflow-y-auto divide-y divide-[#E5E1D8]">
            {loadingDigests ? (
              // Loading State for Digests List
              <div id="digests-list-loading" className="flex flex-col items-center justify-center p-8 gap-2 text-center">
                <Loader2 className="h-5 w-5 animate-spin text-[#9CA3AF]" />
                <p className="text-xs text-[#6B7280]">Loading reflection digests...</p>
              </div>
            ) : digests.length === 0 ? (
              // Empty State for Digests List
              <div id="digests-empty-state" className="p-8 text-center flex flex-col items-center justify-center gap-2">
                <div className="w-10 h-10 rounded-full bg-[#F3F4F6] flex items-center justify-center text-[#9CA3AF]">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-semibold text-[#374151]">No digests generated yet</h4>
                <p className="text-[11px] text-[#6B7280] max-w-[200px]">
                  Pick a date range with journal sessions above and click &quot;Generate Weekly Reflection&quot;.
                </p>
              </div>
            ) : (
              // Saved Digests List
              digests.map((digest) => {
                const isSelected = selectedDigest?.id === digest.id;
                return (
                  <div
                    key={digest.id}
                    className={`p-3.5 flex items-start justify-between gap-2 transition cursor-pointer ${
                      isSelected ? 'bg-[#FAF9F6] border-l-2 border-l-[#111827]' : 'hover:bg-[#F9FAFB]'
                    }`}
                    onClick={() => setSelectedDigestId(digest.id)}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
                        <Calendar className="h-3 w-3 text-[#6B7280] shrink-0" />
                        <span className="truncate">
                          {digest.startDate} to {digest.endDate}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#6B7280] line-clamp-2">
                        {digest.moodTrend || digest.reflection}
                      </p>
                      <div className="mt-2 flex items-center gap-2 text-[10px] text-[#9CA3AF]">
                        <span>{digest.sessionCount} sessions</span>
                        <span>•</span>
                        <span>{formatFirestoreTimestamp(digest.createdAt)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteDigest(digest.id);
                      }}
                      disabled={deletingId === digest.id}
                      className="p-1.5 text-[#9CA3AF] hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                      title="Delete digest"
                    >
                      {deletingId === digest.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Active Digest Detailed Synthesis Card */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {!selectedDigest ? (
            // Empty State when no digest is selected or available
            <div
              id="selected-digest-empty-card"
              className="rounded-2xl border border-dashed border-[#E5E1D8] bg-white p-12 text-center shadow-xs flex flex-col items-center justify-center gap-3"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#FAF9F6] border border-[#E5E1D8] flex items-center justify-center text-[#6B7280]">
                <Sparkles className="h-6 w-6 text-[#F59E0B]" />
              </div>
              <h3 className="text-base font-light text-[#111827]">
                Your Mindful Weekly Digest
              </h3>
              <p className="text-xs text-[#6B7280] max-w-sm leading-relaxed">
                Choose a date range above with reflections and click &quot;Generate Weekly Reflection&quot; to synthesize recurring themes, mood trajectories, and focus areas.
              </p>
            </div>
          ) : (
            // Full Weekly Digest Display
            <div
              id={`digest-card-${selectedDigest.id}`}
              className="rounded-2xl border border-[#E5E1D8] bg-white p-6 shadow-xs flex flex-col gap-6"
            >
              {/* Digest Top Meta */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-[#E5E1D8]">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                    <span className="font-medium text-[#111827]">
                      {selectedDigest.startDate} &mdash; {selectedDigest.endDate}
                    </span>
                    <span className="text-[#E5E1D8]">•</span>
                    <span className="text-[11px] text-[#9CA3AF]">
                      {selectedDigest.sessionCount} {selectedDigest.sessionCount === 1 ? 'session' : 'sessions'} analyzed
                    </span>
                  </div>
                  <h3 className="mt-1 text-xl font-light tracking-tight text-[#111827]">
                    Reflective Synthesis
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-[#9CA3AF]">
                    Generated {formatFirestoreTimestamp(selectedDigest.createdAt)}
                  </span>
                </div>
              </div>

              {/* Mood Trend Card */}
              <div className="rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-4 flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#374151]">
                  <TrendingUp className="h-4 w-4 text-[#6366f1]" />
                  <span>Emotional Arc &amp; Mood Trend</span>
                </div>
                <p className="text-xs text-[#4B5563] leading-relaxed">
                  {selectedDigest.moodTrend}
                </p>
              </div>

              {/* Recurring Themes */}
              {selectedDigest.recurringThemes && selectedDigest.recurringThemes.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-[#111827]">
                    Recurring Themes (Up to 5)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {selectedDigest.recurringThemes.map((theme, i) => (
                      <span
                        key={i}
                        className="rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 text-xs font-medium text-indigo-700 shadow-2xs"
                      >
                        #{theme}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Narrative Reflection */}
              <div className="flex flex-col gap-2 pt-2">
                <span className="text-xs font-semibold text-[#111827]">
                  Comprehensive Synthesis
                </span>
                <div className="text-xs text-[#374151] leading-relaxed whitespace-pre-line bg-[#FAF9F6] p-4 rounded-xl border border-[#E5E1D8]">
                  {selectedDigest.reflection}
                </div>
              </div>

              {/* Two Column Grid: Wins & Suggested Focus */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {/* Wins & Milestones */}
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                    <Award className="h-4 w-4 text-emerald-600" />
                    <span>Personal Wins &amp; Insights</span>
                  </div>
                  {selectedDigest.wins && selectedDigest.wins.length > 0 ? (
                    <ul className="flex flex-col gap-2">
                      {selectedDigest.wins.map((win, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-emerald-950">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="leading-snug">{win}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-emerald-800 italic">No specific wins recorded.</p>
                  )}
                </div>

                {/* Suggested Focus Areas */}
                <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-4 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                    <Compass className="h-4 w-4 text-amber-600" />
                    <span>Suggested Intentions &amp; Focus</span>
                  </div>
                  {selectedDigest.suggestedFocus && selectedDigest.suggestedFocus.length > 0 ? (
                    <ul className="flex flex-col gap-2">
                      {selectedDigest.suggestedFocus.map((focus, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-amber-950">
                          <ArrowRight className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <span className="leading-snug">{focus}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-amber-800 italic">Continue steady reflection practice.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
