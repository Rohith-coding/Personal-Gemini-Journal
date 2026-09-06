import { useState, useMemo } from 'react';
import { useNavigate, useSearchParams, useOutletContext } from 'react-router-dom';
import type { JournalSession } from '../types';
import { formatFirestoreTimestamp, updateJournalSession, deleteJournalSession } from '../lib/firestore';
import { 
  History, 
  Search, 
  Filter, 
  Calendar, 
  Tag, 
  Clock, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  ArrowRight, 
  Loader2, 
  Smile, 
  CheckSquare, 
  Sparkles,
  HeartHandshake
} from 'lucide-react';

interface HistoryPageProps {
  sessions?: JournalSession[];
  loading?: boolean;
}

interface OutletContextType {
  sessions: JournalSession[];
  loading: boolean;
}

const MOOD_FILTERS = [
  { id: 'all', label: 'All Moods' },
  { id: 'positive', label: 'Uplifted ☀️' },
  { id: 'neutral', label: 'Calm 🌿' },
  { id: 'stressed', label: 'Stressed 🌪️' },
  { id: 'sad', label: 'Vulnerable 🌧️' },
  { id: 'mixed', label: 'Mixed 🌀' },
];

export function HistoryPage(props: HistoryPageProps) {
  const outlet = useOutletContext<OutletContextType | null>();
  const sessions = props.sessions ?? outlet?.sessions ?? [];
  const loading = props.loading ?? outlet?.loading ?? false;

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialSearch = searchParams.get('search') || '';
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedMood, setSelectedMood] = useState<string>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [isSavingTitle, setIsSavingTitle] = useState(false);

  // Delete state
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // All unique tags across all sessions
  const allUniqueTags = useMemo(() => {
    const tagsSet = new Set<string>();
    sessions.forEach((s) => {
      if (Array.isArray(s.tags)) {
        s.tags.forEach((t) => {
          const cleaned = t.trim().toLowerCase();
          if (cleaned) tagsSet.add(cleaned);
        });
      }
    });
    return Array.from(tagsSet).sort();
  }, [sessions]);

  // Filtered & sorted sessions
  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      // Search text in title, summary, or tags
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = s.title?.toLowerCase().includes(query);
        const matchesSummary = s.summary?.toLowerCase().includes(query);
        const matchesTags = s.tags?.some((t) => t.toLowerCase().includes(query));
        if (!matchesTitle && !matchesSummary && !matchesTags) {
          return false;
        }
      }

      // Mood filter
      if (selectedMood !== 'all') {
        const sessionMood = (s.mood || 'neutral').toLowerCase();
        if (sessionMood !== selectedMood) {
          return false;
        }
      }

      // Tag filter
      if (selectedTag !== 'all') {
        const hasTag = s.tags?.some((t) => t.toLowerCase() === selectedTag.toLowerCase());
        if (!hasTag) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      const timeA = typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt 
        ? a.createdAt.seconds * 1000 
        : new Date(a.createdAt as string).getTime();
      const timeB = typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt 
        ? b.createdAt.seconds * 1000 
        : new Date(b.createdAt as string).getTime();

      return sortOrder === 'newest' ? timeB - timeA : timeA - timeB;
    });
  }, [sessions, searchQuery, selectedMood, selectedTag, sortOrder]);

  const handleStartEdit = (session: JournalSession) => {
    setEditingId(session.id);
    setEditTitle(session.title);
  };

  const handleSaveTitle = async (sessionId: string) => {
    if (!editTitle.trim()) {
      setEditingId(null);
      return;
    }
    setIsSavingTitle(true);
    try {
      await updateJournalSession(sessionId, { title: editTitle.trim() });
      setEditingId(null);
    } catch {
      // Handled
    } finally {
      setIsSavingTitle(false);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    setDeletingId(sessionId);
    try {
      await deleteJournalSession(sessionId);
      setConfirmDeleteId(null);
    } catch {
      // Handled
    } finally {
      setDeletingId(null);
    }
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedMood('all');
    setSelectedTag('all');
    setSearchParams({});
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 sm:px-8 sm:py-8 space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1E293B]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400 mb-1">
            <History className="h-4 w-4" />
            <span>Vault Archives</span>
          </div>
          <h1 className="text-3xl font-light tracking-tight text-white">
            Reflection History
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Search, filter, and review your private journal dialogues.
          </p>
        </div>

        <div className="text-xs text-slate-400">
          Showing <span className="text-white font-semibold">{filteredSessions.length}</span> of {sessions.length} sessions
        </div>
      </div>

      {/* Filter and Search Controls (Warm Light Card) */}
      <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B] space-y-4">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            id="history-search-input"
            placeholder="Search reflections by keywords, summaries, or themes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Filter Pills & Selectors */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {/* Mood Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Mood:
            </span>
            {MOOD_FILTERS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMood(m.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                  selectedMood === m.id
                    ? 'bg-slate-900 text-white font-semibold shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Tag and Sort Dropdowns */}
          <div className="flex items-center gap-2.5 ml-auto">
            {/* Tag Selector */}
            <div className="flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={selectedTag}
                onChange={(e) => setSelectedTag(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 focus:outline-hidden"
              >
                <option value="all">All Tags ({allUniqueTags.length})</option>
                {allUniqueTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Order */}
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 focus:outline-hidden"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>
      </div>

      {/* Session Cards List */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-2 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <span className="text-xs">Loading reflection history...</span>
        </div>
      ) : filteredSessions.length === 0 ? (
        /* Empty Filter State */
        <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-12 text-center text-[#1E293B] shadow-sm space-y-3">
          <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
            <Filter className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            No reflections match your criteria
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Try resetting your search query or mood filter to see all recorded entries.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-2 px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        /* Grid of Warm Light Session Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSessions.map((session) => (
            <div
              key={session.id}
              onClick={() => navigate(`/session/${session.id}`)}
              className="group rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B] hover:border-indigo-300 hover:shadow-md transition cursor-pointer flex flex-col justify-between"
            >
              <div>
                {/* Header: Title or Edit Form */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    {editingId === session.id ? (
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          maxLength={200}
                          autoFocus
                          className="w-full rounded-lg border border-indigo-500 bg-white px-2 py-1 text-xs font-semibold text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveTitle(session.id)}
                          disabled={isSavingTitle}
                          className="p-1 rounded text-emerald-600 hover:bg-emerald-50"
                        >
                          {isSavingTitle ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1 rounded text-slate-400 hover:bg-slate-100"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-baseline gap-2">
                        <h3 className="text-sm sm:text-base font-semibold text-slate-900 tracking-tight truncate">
                          {session.title || 'Untitled Reflection'}
                        </h3>
                        {session.mood && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 capitalize">
                            {session.mood}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatFirestoreTimestamp(session.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Quick Edit & Delete Actions */}
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    {editingId !== session.id && (
                      <button
                        type="button"
                        onClick={() => handleStartEdit(session)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-slate-800 rounded transition"
                        title="Edit title"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {confirmDeleteId === session.id ? (
                      <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 rounded p-0.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(session.id)}
                          disabled={deletingId === session.id}
                          className="text-[10px] font-bold text-rose-700 px-1.5 py-0.5 rounded hover:bg-rose-100"
                        >
                          {deletingId === session.id ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="p-0.5 text-slate-400 hover:text-slate-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(session.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 rounded transition"
                        title="Delete reflection"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Summary / Excerpt */}
                <p className="mt-3 text-xs text-slate-600 font-editorial leading-relaxed line-clamp-3">
                  {session.summary || 'Private multi-turn conversation stored in Firestore. Tap to open and converse.'}
                </p>
              </div>

              {/* Tags & Bottom Action Row */}
              <div className="mt-4 pt-3 border-t border-slate-200/80 flex items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {session.tags?.slice(0, 3).map((t) => (
                    <span key={t} className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      #{t}
                    </span>
                  ))}
                  {session.actionItems?.length > 0 && (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-medium">
                      {session.actionItems.length} next steps
                    </span>
                  )}
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 group-hover:text-indigo-800 transition">
                  <span>Open</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Required Disclaimer */}
      <div className="p-4 rounded-xl bg-[#0B1224] border border-[#1E293B] text-slate-400 text-xs flex items-center gap-3">
        <HeartHandshake className="h-4 w-4 text-indigo-400 shrink-0" />
        <span>ReflectVault supports reflection and is not a substitute for professional care.</span>
      </div>
    </div>
  );
}
