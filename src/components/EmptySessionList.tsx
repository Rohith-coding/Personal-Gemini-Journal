import { Archive, Plus, Shield, Compass, Sparkles, Loader2 } from 'lucide-react';

interface EmptySessionListProps {
  onNewSessionClick: (initialTitle?: string) => void;
  isCreating?: boolean;
}

const CALM_REFLECTION_PROMPTS = [
  {
    title: 'Daily Grounding',
    question: 'What is one quiet moment from today that brought you a sense of steady peace?',
    tag: 'Mindfulness',
  },
  {
    title: 'Mental Clarity',
    question: 'What thought has been taking up unnecessary space in your mind, and can you let it rest?',
    tag: 'Clarity',
  },
  {
    title: 'Grateful Pause',
    question: 'Name three simple, unassuming things you encountered today that you are glad exist.',
    tag: 'Gratitude',
  },
];

export function EmptySessionList({ onNewSessionClick, isCreating = false }: EmptySessionListProps) {
  return (
    <div className="w-full">
      {/* Empty State Container */}
      <div className="relative overflow-hidden rounded-[28px] border border-[#E5E1D8] bg-white p-8 text-center shadow-xs sm:p-10">
        <div className="relative mx-auto max-w-lg">
          {/* Calm Neutral Icon */}
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F4F6] text-[#9CA3AF]">
            <Archive className="h-6 w-6 text-[#9CA3AF]" />
          </div>

          <h3 className="text-xl sm:text-2xl font-light tracking-tight text-[#111827] mb-2">
            No journal sessions yet
          </h3>

          <p className="text-sm leading-relaxed text-[#6B7280]">
            Your private reflection sanctuary is ready. Create your first session to begin persisting entries securely in Cloud Firestore.
          </p>

          {/* Action button */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              id="empty-state-new-session-btn"
              type="button"
              onClick={() => onNewSessionClick()}
              disabled={isCreating}
              className="inline-flex items-center gap-2 rounded-xl bg-[#111827] px-6 py-3 text-sm font-medium text-white shadow-xs transition hover:opacity-90 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCreating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                  <span>Creating Session...</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>New Journal Session</span>
                </>
              )}
            </button>
          </div>

          {/* Security & Firestore Status Notice */}
          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#E5E1D8] bg-[#FAF9F6] px-3.5 py-1.5 text-xs text-[#6B7280]">
            <Shield className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
            <span>Private Firestore: users/&#123;uid&#125;/journalSessions</span>
          </div>
        </div>

        {/* Reflection Starters Section */}
        <div className="mt-10 border-t border-[#E5E1D8]/70 pt-8 text-left">
          <div className="flex items-center justify-between pb-4">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#6366f1]" />
              <span className="text-[10px] uppercase font-bold text-[#9CA3AF] tracking-tight">
                Gentle Reflection Starters
              </span>
            </div>
            <span className="text-xs text-[#9CA3AF]">Click starter to begin</span>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-3">
            {CALM_REFLECTION_PROMPTS.map((prompt) => (
              <button
                key={prompt.title}
                type="button"
                onClick={() => onNewSessionClick(prompt.title)}
                disabled={isCreating}
                className="group flex flex-col justify-between rounded-xl border border-[#E5E1D8] bg-[#FAF9F6] p-4 text-left transition hover:border-[#9CA3AF] hover:bg-white active:scale-[0.99] disabled:opacity-50"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#111827]">
                      {prompt.title}
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] text-[#6B7280] border border-[#E5E1D8]">
                      {prompt.tag}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#6B7280] font-editorial line-clamp-3">
                    &ldquo;{prompt.question}&rdquo;
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1 text-[11px] font-medium text-[#6B7280] group-hover:text-[#111827]">
                  <Sparkles className="h-3 w-3 text-[#6366f1]" />
                  <span>Start with this theme</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
