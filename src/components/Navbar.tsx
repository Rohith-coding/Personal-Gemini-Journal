import { Shield, Sparkles, BookOpen, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, loading, signInWithGoogle, signOut } = useAuth();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E5E1D8] bg-white/80 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
        {/* Brand identity */}
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-[#6366f1] to-[#a855f7] shadow-xs flex items-center justify-center text-white font-medium text-xs">
            <BookOpen className="h-4 w-4 text-white" />
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-xl font-medium tracking-tight text-[#111827]">
              Gemini Journal
            </span>
            <span className="hidden items-center gap-1 rounded-full bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-medium text-[#6B7280] border border-[#E5E1D8] sm:inline-flex">
              <Shield className="h-3 w-3 text-[#6366f1]" /> Private Shell
            </span>
          </div>
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-4 sm:gap-6">
          <span className="hidden text-sm text-[#6B7280] hover:text-[#111827] cursor-default md:inline-block">
            End-to-End Private
          </span>

          {user ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2.5 rounded-full border border-[#E5E1D8] bg-white py-1 pl-2 pr-3 shadow-xs">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User profile'}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full object-cover ring-1 ring-[#E5E1D8]"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E5E1D8] text-xs font-semibold text-[#111827]">
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="text-xs font-medium text-[#374151] max-w-[130px] truncate">
                  {user.displayName || user.email?.split('@')[0] || 'Journaler'}
                </span>
                {user.isDemo && (
                  <span className="text-[10px] bg-[#F3F4F6] text-[#6B7280] px-1.5 py-0.5 rounded font-mono">
                    demo
                  </span>
                )}
              </div>

              <button
                id="navbar-sign-out-btn"
                type="button"
                onClick={() => signOut()}
                disabled={loading}
                className="text-sm font-medium px-4 py-2 border border-[#E5E1D8] rounded-full bg-white hover:bg-[#F3F4F6] text-[#2C2C2C] transition-colors focus:outline-hidden disabled:opacity-50"
                title="Sign out of your journal"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <button
              id="navbar-google-signin-btn"
              type="button"
              onClick={() => signInWithGoogle()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-full border border-[#E5E1D8] bg-white px-4 py-2 text-sm font-medium text-[#111827] shadow-xs hover:bg-[#F3F4F6] transition-colors focus:outline-hidden disabled:opacity-50"
            >
              {/* Google G icon */}
              <svg className="h-4 w-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{loading ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
