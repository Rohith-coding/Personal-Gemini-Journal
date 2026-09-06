import { type ReactNode } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Sun, 
  PenTool, 
  TrendingUp, 
  History, 
  Settings, 
  LogOut, 
  ShieldCheck, 
  Plus, 
  Sparkles,
  HeartHandshake,
  Loader2
} from 'lucide-react';

interface AppLayoutProps {
  children: ReactNode;
  onQuickNewSession?: () => void;
  isCreatingSession?: boolean;
}

export function AppLayout({ children, onQuickNewSession, isCreatingSession }: AppLayoutProps) {
  const { user, signOut, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const userInitials = (user?.displayName || user?.email || 'RV')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  const navItems = [
    { label: 'Today', path: '/today', icon: Sun, id: 'nav-today' },
    { label: 'Journal', path: '/journal', icon: PenTool, id: 'nav-journal' },
    { label: 'Insights', path: '/insights', icon: TrendingUp, id: 'nav-insights' },
    { label: 'History', path: '/history', icon: History, id: 'nav-history' },
    { label: 'Settings', path: '/settings', icon: Settings, id: 'nav-settings' },
  ];

  const handleCreateClick = () => {
    if (onQuickNewSession) {
      onQuickNewSession();
    } else {
      navigate('/journal');
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0F1D] text-[#E2E8F0] flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex flex-col w-64 shrink-0 border-r border-[#1E293B]/70 bg-[#0B1224] p-5 justify-between sticky top-0 h-screen z-30">
        <div className="flex flex-col gap-6">
          {/* Brand Header */}
          <div className="flex items-center gap-3 px-2">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-[#6366F1] via-[#818CF8] to-[#C084FC] p-0.5 shadow-[0_0_20px_rgba(99,102,241,0.35)] flex items-center justify-center">
              <div className="h-full w-full bg-[#0B1224] rounded-[14px] flex items-center justify-center">
                <Sparkles className="h-5 w-5 text-[#A5B4FC]" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-medium tracking-tight text-white">
                  ReflectVault
                </span>
                <span className="text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Pro
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Personal Reflection Sanctuary</p>
            </div>
          </div>

          {/* Quick Action: Start Reflecting CTA */}
          <button
            id="sidebar-start-reflecting-btn"
            type="button"
            onClick={handleCreateClick}
            disabled={isCreatingSession}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] hover:from-[#4338CA] hover:to-[#6D28D9] text-white text-xs font-semibold shadow-[0_4px_16px_rgba(99,102,241,0.25)] transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {isCreatingSession ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-white" />
                <span>Preparing Session...</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>Start Reflecting</span>
              </>
            )}
          </button>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1.5">
            <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Menu
            </span>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname.startsWith(item.path);

              return (
                <NavLink
                  key={item.path}
                  id={item.id}
                  to={item.path}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-500/20 to-purple-500/10 text-white border border-indigo-500/30 shadow-xs'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${isActive ? 'text-[#818CF8]' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                  {isActive && (
                    <div className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.8)]" />
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Disclaimer, User Profile, Sign Out */}
        <div className="flex flex-col gap-3 pt-4 border-t border-[#1E293B]/70">
          {/* Required Disclaimer */}
          <div className="rounded-xl bg-[#0F172A]/70 border border-[#1E293B] p-2.5 text-[10px] text-slate-400 flex items-start gap-2">
            <HeartHandshake className="h-3.5 w-3.5 text-indigo-400 shrink-0 mt-0.5" />
            <span className="leading-snug">
              ReflectVault supports reflection and is not a substitute for professional care.
            </span>
          </div>

          {/* User Account Tile */}
          <div className="rounded-xl bg-[#0F172A]/90 border border-[#1E293B] p-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Avatar'}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-lg object-cover ring-1 ring-indigo-500/40 shrink-0"
                />
              ) : (
                <div className="h-8 w-8 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-xs font-bold text-indigo-200 shrink-0">
                  {userInitials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-200 truncate">
                  {user?.displayName || user?.email?.split('@')[0] || 'Member'}
                </p>
                <div className="flex items-center gap-1 text-[10px] text-emerald-400">
                  <ShieldCheck className="h-3 w-3 text-emerald-400" />
                  <span>Private Firestore</span>
                </div>
              </div>
            </div>

            <button
              id="sidebar-signout-btn"
              type="button"
              onClick={() => signOut()}
              disabled={authLoading}
              title="Sign Out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 border-b border-[#1E293B] bg-[#0B1224]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#C084FC] p-0.5 flex items-center justify-center">
            <div className="h-full w-full bg-[#0B1224] rounded-[10px] flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-[#A5B4FC]" />
            </div>
          </div>
          <span className="text-base font-semibold text-white tracking-tight">ReflectVault</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCreateClick}
            disabled={isCreatingSession}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Reflect</span>
          </button>
          <NavLink
            to="/settings"
            className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 transition"
          >
            <Settings className="h-4 w-4" />
          </NavLink>
        </div>
      </header>

      {/* Main Content Area with calm dark-navy background */}
      <main className="flex-1 min-w-0 pb-20 md:pb-8 overflow-y-auto">
        {children}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B1224]/95 backdrop-blur-md border-t border-[#1E293B] px-2 py-2 flex items-center justify-around">
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname.startsWith(item.path);

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition ${
                isActive
                  ? 'text-[#818CF8]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
