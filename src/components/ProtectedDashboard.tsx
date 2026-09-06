import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EmptySessionList } from './EmptySessionList';
import { SessionCard } from './SessionCard';
import { WeeklyReflectionSection } from './WeeklyReflectionSection';
import type { JournalSession } from '../types';
import { 
  subscribeToUserJournalSessions, 
  createNewJournalSession 
} from '../lib/firestore';
import { 
  ShieldCheck, 
  Search, 
  Calendar, 
  Sparkles, 
  Lock,
  Archive,
  Plus,
  Loader2,
  AlertCircle,
  RefreshCw,
  X,
  FileText
} from 'lucide-react';

export function ProtectedDashboard() {
  const { user, signOut, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<JournalSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState<boolean>(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'calm' | 'reflective'>('all');
  const [activeSection, setActiveSection] = useState<'sessions' | 'weekly-reflection'>('sessions');

  // Real-time Firestore subscription to users/{uid}/journalSessions
  const setupSubscription = useCallback(() => {
    if (!user) return () => {};

    setSessionsLoading(true);
    setSessionsError(null);

    const unsubscribe = subscribeToUserJournalSessions(
      (loadedSessions) => {
        setSessions(loadedSessions);
        setSessionsLoading(false);
        setSessionsError(null);
      },
      (err) => {
        // Safe user-facing error message, no sensitive credentials exposed
        setSessionsLoading(false);
        setSessionsError(
          err.message.includes('permission')
            ? 'Access restricted: Please verify you are authenticated to view your private sessions.'
            : 'Unable to synchronize private journal sessions with Cloud Firestore. Please retry.'
        );
      }
    );

    return unsubscribe;
  }, [user]);

  useEffect(() => {
    const unsub = setupSubscription();
    return () => {
      unsub();
    };
  }, [setupSubscription]);

  // Handle "New Journal Session" click
  const handleCreateNewSession = async (initialTitle?: string) => {
    setIsCreating(true);
    setSessionsError(null);
    try {
      const newSessionId = await createNewJournalSession(initialTitle);
      navigate(`/session/${newSessionId}`);
    } catch (err: unknown) {
      setSessionsError(
        'Unable to create a new session. Please verify your Firestore connection and try again.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  // Filtered sessions
  const filteredSessions = sessions.filter((session) => {
    const matchesSearch = 
      session.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      session.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      session.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;
    if (activeFilter === 'all') return true;
    if (activeFilter === 'calm') return session.mood.toLowerCase() === 'calm';
    if (activeFilter === 'reflective') return session.mood.toLowerCase() === 'reflective';
    return true;
  });

  // Format today's date in calm literary style
  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  // User initials for the minimalist avatar
  const userInitials = (user?.displayName || user?.email || 'JS')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-6 sm:px-8 sm:py-8">
      {/* Top Welcome & Navigation Bar for Sanctuary */}
      <div className="mb-6 flex flex-col gap-4 border-b border-[#E5E1D8] pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#6B7280]">
            <Calendar className="h-3.5 w-3.5 text-[#9CA3AF]" />
            <span>{todayFormatted}</span>
            <span className="text-[#E5E1D8]">•</span>
            <span className="inline-flex items-center gap-1 text-[#10B981] font-medium">
              <ShieldCheck className="h-3.5 w-3.5" /> Protected Sanctuary
            </span>
          </div>

          <h1 className="mt-1.5 text-3xl sm:text-4xl font-light tracking-tight text-[#111827]">
            Welcome back, {user?.displayName?.split(' ')[0] || 'Journaler'}
          </h1>

          <p className="mt-1 text-sm text-[#6B7280]">
            Your personal reflection space. Only you have access to this sanctuary.
          </p>
        </div>

        {/* Action buttons matching Clean Minimalism */}
        <div className="flex items-center gap-3">
          <button
            id="dashboard-new-session-header-btn"
            type="button"
            onClick={() => handleCreateNewSession()}
            disabled={isCreating}
            className="inline-flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-full bg-[#111827] text-white hover:opacity-90 transition disabled:opacity-50"
          >
            {isCreating ? (
              <Loader2 className="h-4 w-4 animate-spin text-white" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            <span>New Journal Session</span>
          </button>

          <button
            id="dashboard-signout-btn"
            type="button"
            onClick={() => signOut()}
            disabled={authLoading}
            className="text-sm font-medium px-4 py-2 border border-[#E5E1D8] rounded-full bg-white hover:bg-[#F3F4F6] text-[#2C2C2C] transition-colors focus:outline-hidden disabled:opacity-50"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Safe Error State Alert */}
      {sessionsError && (
        <div
          id="firestore-error-banner"
          className="mb-6 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 shadow-xs animate-fadeIn"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold text-rose-900">
                  Firestore Synchronization Notice
                </h4>
                <p className="mt-0.5 text-xs text-rose-700 leading-relaxed">
                  {sessionsError}
                </p>
                <button
                  type="button"
                  onClick={() => setupSubscription()}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-medium text-rose-800 hover:bg-rose-100 transition"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Retry Connection</span>
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSessionsError(null)}
              className="rounded-lg p-1 text-rose-400 hover:bg-rose-100 hover:text-rose-700 transition"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Dashboard Section Switcher: Journal Entries & Weekly Reflection */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E5E1D8] pb-4">
        <div className="flex items-center gap-2">
          <button
            id="tab-journal-sessions"
            type="button"
            onClick={() => setActiveSection('sessions')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
              activeSection === 'sessions'
                ? 'bg-[#111827] text-white shadow-xs'
                : 'bg-white border border-[#E5E1D8] text-[#4B5563] hover:bg-[#F3F4F6]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Journal Entries ({sessions.length})</span>
          </button>

          <button
            id="tab-weekly-reflection"
            type="button"
            onClick={() => setActiveSection('weekly-reflection')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
              activeSection === 'weekly-reflection'
                ? 'bg-[#111827] text-white shadow-xs'
                : 'bg-white border border-[#E5E1D8] text-[#4B5563] hover:bg-[#F3F4F6]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
            <span>Weekly Reflection</span>
          </button>
        </div>

        {activeSection === 'sessions' && (
          <span className="text-xs text-[#9CA3AF]">
            Real-time Firestore sync active
          </span>
        )}
      </div>

      {activeSection === 'weekly-reflection' ? (
        <WeeklyReflectionSection sessions={sessions} />
      ) : (
        /* Main Two-Column Clean Minimalism Layout */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Sessions Sidebar / Panel */}
          <aside className="lg:col-span-4 rounded-2xl border border-[#E5E1D8] bg-white shadow-xs overflow-hidden flex flex-col">
            {/* New Session Button in Sidebar */}
            <div className="p-5 border-b border-[#E5E1D8]">
              <button
                id="sidebar-new-session-btn"
                type="button"
                onClick={() => handleCreateNewSession()}
                disabled={isCreating}
                className="w-full flex items-center justify-center gap-2 py-3 bg-[#111827] text-white rounded-xl font-medium text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {isCreating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Creating Session...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>New Journal Session</span>
                  </>
                )}
              </button>
            </div>

            {/* Sessions List Container */}
            <div className="flex-1 min-h-[300px] max-h-[500px] overflow-y-auto">
              {sessionsLoading ? (
                // Loading State in Sidebar
                <div className="flex flex-col items-center justify-center p-8 text-center gap-3">
                  <Loader2 className="h-6 w-6 animate-spin text-[#9CA3AF]" />
                  <p className="text-xs text-[#6B7280]">
                    Loading your private sessions...
                  </p>
                </div>
              ) : sessions.length === 0 ? (
                // Empty State in Sidebar
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <div className="w-12 h-12 bg-[#F3F4F6] rounded-full flex items-center justify-center mb-4 text-[#9CA3AF]">
                    <Archive className="w-6 h-6 text-[#9CA3AF]" />
                  </div>
                  <h3 className="text-sm font-medium text-[#374151] mb-1">No sessions yet</h3>
                  <p className="text-xs text-[#6B7280] max-w-[200px]">
                    Your private sessions will be listed here chronologically.
                  </p>
                </div>
              ) : (
                // Sessions list
                <div className="divide-y divide-[#E5E1D8]">
                  {sessions.map((session) => (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => navigate(`/session/${session.id}`)}
                      className="w-full text-left p-4 transition-colors flex flex-col gap-1 hover:bg-[#F9FAFB] cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#111827] truncate max-w-[180px]">
                          {session.title || 'Untitled Reflection'}
                        </span>
                        {session.mood && (
                          <span className="text-[10px] rounded-full bg-[#FAF9F6] border border-[#E5E1D8] px-2 py-0.5 text-[#6B7280]">
                            {session.mood}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#6B7280] truncate">
                        {session.summary || 'Empty session initialized with server timestamp.'}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* User Workspace Profile Bar */}
            <div className="p-4 sm:p-5 border-t border-[#E5E1D8] bg-[#F9FAFB]">
              <div className="flex items-center gap-3">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Profile'}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover ring-1 ring-[#E5E1D8]"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#E5E1D8] flex items-center justify-center text-xs font-semibold text-[#111827]">
                    {userInitials}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[#111827] truncate">
                    {user?.displayName || user?.email || 'User Workspace'}
                  </p>
                  <p className="text-[10px] text-[#6B7280] truncate">
                    UID: {user?.uid.substring(0, 10)}... (Verified)
                  </p>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Content Area */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            {/* Privacy & Shell Metrics Row */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#E5E1D8] bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-[#9CA3AF] tracking-tight">Total Entries</span>
                  <Archive className="h-4 w-4 text-[#9CA3AF]" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-light tracking-tight text-[#111827]">
                    {sessionsLoading ? '—' : sessions.length}
                  </span>
                  <span className="text-xs text-[#9CA3AF]">
                    {sessions.length === 1 ? 'session' : 'sessions'}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E1D8] bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-[#9CA3AF] tracking-tight">Firestore Path</span>
                  <FileText className="h-4 w-4 text-[#6366f1]" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-sm font-medium tracking-tight text-[#111827] truncate">
                    users/{user?.uid.substring(0, 6)}.../journalSessions
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E1D8] bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-[#9CA3AF] tracking-tight">Persistence</span>
                  <Lock className="h-4 w-4 text-[#10B981]" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-xl font-light tracking-tight text-[#111827]">Firestore</span>
                  <span className="text-xs text-[#10B981] font-medium">Synced</span>
                </div>
              </div>
            </div>

            {/* Session Search & Filter Bar */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9CA3AF]" />
                <input
                  id="journal-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search your private reflection sessions..."
                  className="w-full rounded-xl border border-[#E5E1D8] bg-white py-2 pl-9 pr-3 text-xs text-[#111827] placeholder-[#9CA3AF] focus:outline-hidden focus:border-[#9CA3AF] shadow-xs"
                />
              </div>

              <div className="flex items-center gap-1.5 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    activeFilter === 'all'
                      ? 'bg-[#111827] text-white'
                      : 'bg-white border border-[#E5E1D8] text-[#6B7280] hover:bg-[#F3F4F6]'
                  }`}
                >
                  All Sessions ({sessions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter('calm')}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    activeFilter === 'calm'
                      ? 'bg-[#111827] text-white'
                      : 'bg-white border border-[#E5E1D8] text-[#6B7280] hover:bg-[#F3F4F6]'
                  }`}
                >
                  Calm
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter('reflective')}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    activeFilter === 'reflective'
                      ? 'bg-[#111827] text-white'
                      : 'bg-white border border-[#E5E1D8] text-[#6B7280] hover:bg-[#F3F4F6]'
                  }`}
                >
                  Reflective
                </button>
              </div>
            </div>

            {/* Conditional Content Rendering: Loading / Empty / List */}
            {sessionsLoading ? (
              // Full Dashboard Loading State
              <div className="rounded-[28px] border border-[#E5E1D8] bg-white p-12 text-center shadow-xs flex flex-col items-center justify-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
                <h3 className="text-lg font-light text-[#111827]">
                  Retrieving your private reflections
                </h3>
                <p className="text-xs text-[#6B7280] max-w-sm">
                  Connecting securely to Cloud Firestore under your authenticated UID.
                </p>
              </div>
            ) : sessions.length === 0 ? (
              // Empty State
              <EmptySessionList 
                onNewSessionClick={handleCreateNewSession} 
                isCreating={isCreating}
              />
            ) : (
              // Active Sessions List
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-[#111827]">
                    Saved Journal Sessions ({filteredSessions.length})
                  </span>
                  <span className="text-xs text-[#9CA3AF]">
                    Only you have permission to access these entries
                  </span>
                </div>

                <div className="grid gap-3.5">
                  {filteredSessions.map((session) => (
                    <SessionCard
                      key={session.id}
                      session={session}
                      isSelected={false}
                      onSelect={() => navigate(`/session/${session.id}`)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Clean Minimalism Footer */}
      <footer className="mt-12 min-h-16 py-4 flex flex-col sm:flex-row items-center justify-between border-t border-[#E5E1D8] bg-transparent text-xs text-[#6B7280] gap-3">
        <div className="flex items-center gap-6">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold text-[#9CA3AF] tracking-tight">Security Model</span>
            <span className="text-xs font-medium text-[#111827]">Zero-Trust Firestore ABAC</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold text-[#9CA3AF] tracking-tight">Session Scope</span>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 bg-[#10B981] rounded-full"></div>
              <span className="text-xs font-medium text-[#111827]">users/&#123;uid&#125;/journalSessions</span>
            </div>
          </div>
        </div>
        <p className="text-[11px] text-[#9CA3AF]">
          Private Firestore Persistence Active. Gemini chat paused per current stage instructions.
        </p>
      </footer>
    </div>
  );
}
