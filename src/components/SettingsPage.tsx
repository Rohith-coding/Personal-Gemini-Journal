import { useAuth } from '../context/AuthContext';
import { 
  Settings, 
  ShieldCheck, 
  Lock, 
  User, 
  LogOut, 
  HeartHandshake, 
  Sparkles, 
  Database,
  Info
} from 'lucide-react';

export function SettingsPage() {
  const { user, signOut, loading } = useAuth();

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:px-8 sm:py-8 space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="pb-4 border-b border-[#1E293B]">
        <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400 mb-1">
          <Settings className="h-4 w-4" />
          <span>System &amp; Account</span>
        </div>
        <h1 className="text-3xl font-light tracking-tight text-white">
          Settings &amp; Sanctuary Profile
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-400">
          Manage your verified Google account, inspect data partitions, and review privacy guarantees.
        </p>
      </div>

      {/* Account Info Card (Warm Light Card) */}
      <section className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-6 shadow-sm text-[#1E293B] space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <User className="h-4 w-4 text-indigo-600" />
          <span>Authenticated Account</span>
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-white border border-slate-200">
          <div className="flex items-center gap-3">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt="Profile"
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-xl object-cover ring-2 ring-indigo-500/30"
              />
            ) : (
              <div className="h-12 w-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-lg">
                {(user?.displayName || 'U')[0].toUpperCase()}
              </div>
            )}
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {user?.displayName || 'ReflectVault Member'}
              </h3>
              <p className="text-xs text-slate-500">{user?.email}</p>
              <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400">
                <span>Provider: {user?.isDemo ? 'Local Demo' : 'Google Identity'}</span>
                <span>•</span>
                <span className="font-mono">UID: {user?.uid.substring(0, 12)}...</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOut()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>

      {/* Cloud Partition & Privacy Architecture (Warm Light Card) */}
      <section className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-6 shadow-sm text-[#1E293B] space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <Database className="h-4 w-4 text-emerald-600" />
          <span>Cloud Isolation &amp; Storage Architecture</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Firestore User Partition
            </span>
            <p className="text-xs font-mono text-slate-800 bg-slate-50 p-2 rounded border border-slate-200 truncate">
              users/{user?.uid}/journalSessions
            </p>
            <p className="text-[11px] text-slate-500 pt-1">
              Strict Attribute-Based Access Control (ABAC) restricts read and write operations solely to your authenticated UID.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Weekly Digests Subcollection
            </span>
            <p className="text-xs font-mono text-slate-800 bg-slate-50 p-2 rounded border border-slate-200 truncate">
              users/{user?.uid}/weeklyDigests
            </p>
            <p className="text-[11px] text-slate-500 pt-1">
              Synthesized digests containing emotional trajectories, wins, and intentions are stored under your private path.
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-semibold text-emerald-900">Zero-Training Guarantee</h4>
            <p className="text-emerald-800 leading-relaxed text-[11px]">
              Personal Gemini Journal and ReflectVault operate under zero-retention principles. Your private thoughts and reflections are never shared across users or used to train general public models without explicit authorization.
            </p>
          </div>
        </div>
      </section>

      {/* Reflection Guidelines & Health Advisory (Warm Light Card) */}
      <section className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-6 shadow-sm text-[#1E293B] space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <Info className="h-4 w-4 text-indigo-600" />
          <span>Mindful Practice &amp; Boundaries</span>
        </h2>

        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-2 text-xs text-slate-700 leading-relaxed">
          <p>
            ReflectVault is designed to assist you in noticing patterns, articulating emotions, and cultivating daily mindfulness through structured conversational prompts.
          </p>
        </div>

        {/* Required Medical & Care Disclaimer */}
        <div className="p-4 rounded-xl bg-indigo-50/80 border border-indigo-200 text-indigo-950 flex items-start gap-3">
          <HeartHandshake className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-semibold text-indigo-900 text-xs">Care &amp; Wellness Notice</h4>
            <p className="mt-0.5 text-xs text-indigo-800 leading-relaxed font-medium">
              ReflectVault supports reflection and is not a substitute for professional care. If you are experiencing acute distress or need psychological diagnosis or medical treatment, please reach out to licensed healthcare providers or local crisis helplines.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
