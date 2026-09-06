import { GoogleSignInButton } from './GoogleSignInButton';
import { useAuth } from '../context/AuthContext';
import { 
  ShieldCheck, 
  Lock, 
  Sparkles, 
  Feather, 
  HeartHandshake, 
  BookOpen,
  AlertCircle,
  X,
  Compass,
  Smile
} from 'lucide-react';

export function PublicLanding() {
  const { error, clearError } = useAuth();

  return (
    <div className="flex flex-col min-h-screen bg-[#0A0F1D] text-[#E2E8F0]">
      {/* Top Navbar */}
      <header className="border-b border-[#1E293B]/70 bg-[#0B1224]/80 backdrop-blur-md sticky top-0 z-30 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-[#6366F1] via-[#818CF8] to-[#C084FC] p-0.5 flex items-center justify-center">
              <div className="h-full w-full bg-[#0B1224] rounded-[10px] flex items-center justify-center">
                <Sparkles className="h-4 w-4 text-[#A5B4FC]" />
              </div>
            </div>
            <div>
              <span className="text-lg font-semibold text-white tracking-tight">ReflectVault</span>
              <span className="hidden sm:inline-block ml-2 text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-medium">
                Sanctuary
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-block text-xs text-slate-400">
              Zero-Knowledge Firestore Shell
            </span>
            <GoogleSignInButton id="nav-google-signin-btn" />
          </div>
        </div>
      </header>

      {/* Main Hero Section */}
      <main className="flex-1 max-w-5xl mx-auto px-4 py-12 sm:px-8 sm:py-16 flex flex-col items-center justify-center text-center space-y-8 animate-fadeIn">
        {/* Eyebrow Badge */}
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1 text-xs font-semibold text-indigo-300 shadow-xs">
          <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Private Cloud Isolation • Google Firebase Authentication</span>
        </div>

        {/* Hero Headline */}
        <div className="space-y-4 max-w-3xl">
          <h1 className="text-4xl sm:text-6xl font-light tracking-tight text-white leading-tight">
            Your sacred vault for <span className="italic font-normal bg-gradient-to-r from-indigo-400 to-purple-300 bg-clip-text text-transparent">clarity and self-reflection</span>.
          </h1>
          <p className="text-sm sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
            ReflectVault provides a tranquil, judgment-free space to converse with an AI companion, process emotional states, track recurring themes, and synthesize weekly milestones.
          </p>
        </div>

        {/* Error notification banner if any */}
        {error && (
          <div className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-left shadow-xs flex items-start justify-between gap-3 text-xs text-rose-200">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
              <div>
                <p className="font-semibold text-rose-100">Authentication Notice</p>
                <p className="mt-0.5 text-rose-300">{error}</p>
              </div>
            </div>
            <button type="button" onClick={clearError} className="text-rose-400 hover:text-white p-1">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Warm Light Card Preview & CTA */}
        <div className="w-full max-w-xl rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-6 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.4)] text-[#1E293B] text-left space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                <Feather className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                  Quiet Reflection Space
                </h3>
                <span className="text-[10px] text-slate-500">Private multi-turn companion</span>
              </div>
            </div>
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Encrypted Shell
            </span>
          </div>

          <p className="text-sm sm:text-base font-editorial italic text-slate-800 leading-relaxed">
            &ldquo;When thoughts feel tangled, putting them into words creates space to breathe. Here, your reflections belong strictly to you.&rdquo;
          </p>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">#BrainDump</span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">#Gratitude</span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">#Clarity</span>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-col items-center gap-3">
            <GoogleSignInButton id="landing-main-google-btn" size="lg" />
            <span className="text-[11px] text-slate-500">
              Instant sign-in with your personal Google account. No passwords required.
            </span>
          </div>
        </div>

        {/* Three Guarantees Grid (Warm Light Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full text-left pt-6">
          <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B] space-y-2">
            <div className="p-2 w-fit rounded-xl bg-indigo-50 text-indigo-600">
              <Lock className="h-4 w-4" />
            </div>
            <h3 className="text-xs font-semibold text-slate-900">Firestore Cloud ABAC</h3>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Rules strictly restrict database operations to <code className="text-[10px] font-mono bg-slate-100 px-1 py-0.5 rounded">users/&#123;uid&#125;</code>.
            </p>
          </div>

          <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B] space-y-2">
            <div className="p-2 w-fit rounded-xl bg-purple-50 text-purple-600">
              <Sparkles className="h-4 w-4" />
            </div>
            <h3 className="text-xs font-semibold text-slate-900">Guided Reflection Modes</h3>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Frameworks for Brain Dump, Decision Helper, Gratitude, Exam Stress, and Daily Check-ins.
            </p>
          </div>

          <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 shadow-sm text-[#1E293B] space-y-2">
            <div className="p-2 w-fit rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <h3 className="text-xs font-semibold text-slate-900">Zero Public Feeds</h3>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              No engagement metrics, social ranking, or algorithms. Pure self-paced reflection.
            </p>
          </div>
        </div>

        {/* Required Care Notice */}
        <div className="max-w-xl mx-auto p-4 rounded-xl bg-[#0B1224] border border-[#1E293B] text-slate-400 text-xs flex items-center gap-3 text-left">
          <HeartHandshake className="h-5 w-5 text-indigo-400 shrink-0" />
          <span className="leading-snug">
            ReflectVault supports reflection and is not a substitute for professional care.
          </span>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1E293B] bg-[#0B1224] px-6 py-6 text-center text-xs text-slate-500">
        <p>© 2026 ReflectVault. Personal reflection sanctuary powered by Gemini and Google Firebase.</p>
      </footer>
    </div>
  );
}
