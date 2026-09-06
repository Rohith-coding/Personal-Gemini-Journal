import { useState } from 'react';
import { 
  Sparkles, 
  Tag, 
  CheckCircle2, 
  RotateCw, 
  Loader2, 
  Edit3, 
  Check, 
  X, 
  Plus, 
  Trash2,
  Smile
} from 'lucide-react';

interface SessionSummaryCardProps {
  summary: string;
  mood: string;
  tags: string[];
  actionItems: string[];
  isGenerating?: boolean;
  onRegenerate?: () => void;
  canRegenerate?: boolean;
  onSaveSummary?: (updated: {
    summary: string;
    mood: string;
    tags: string[];
    actionItems: string[];
  }) => Promise<void>;
}

const MOOD_OPTIONS = [
  { id: 'positive', label: 'Positive & Uplifted', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { id: 'neutral', label: 'Neutral & Calm', color: 'bg-slate-50 text-slate-800 border-slate-200' },
  { id: 'stressed', label: 'Stressed & Processing', color: 'bg-rose-50 text-rose-800 border-rose-200' },
  { id: 'sad', label: 'Melancholy & Vulnerable', color: 'bg-sky-50 text-sky-800 border-sky-200' },
  { id: 'mixed', label: 'Mixed & Reflective', color: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
];

export function SessionSummaryCard({
  summary,
  mood,
  tags,
  actionItems,
  isGenerating = false,
  onRegenerate,
  canRegenerate = true,
  onSaveSummary,
}: SessionSummaryCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftSummary, setDraftSummary] = useState(summary);
  const [draftMood, setDraftMood] = useState(mood || 'neutral');
  const [draftTags, setDraftTags] = useState<string[]>(tags || []);
  const [newTagInput, setNewTagInput] = useState('');
  const [draftActionItems, setDraftActionItems] = useState<string[]>(actionItems || []);
  const [newActionInput, setNewActionInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const normalizedMood = (mood || 'neutral').toLowerCase().trim();
  const currentMoodOption = MOOD_OPTIONS.find((m) => m.id === normalizedMood) || MOOD_OPTIONS[1];

  const handleStartEdit = () => {
    setDraftSummary(summary);
    setDraftMood(mood || 'neutral');
    setDraftTags([...(tags || [])]);
    setDraftActionItems([...(actionItems || [])]);
    setIsEditing(true);
  };

  const handleAddTag = () => {
    const cleaned = newTagInput.trim().replace(/^#/, '').toLowerCase();
    if (cleaned && !draftTags.includes(cleaned)) {
      setDraftTags([...draftTags, cleaned]);
      setNewTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setDraftTags(draftTags.filter((t) => t !== tagToRemove));
  };

  const handleAddActionItem = () => {
    const cleaned = newActionInput.trim();
    if (cleaned) {
      setDraftActionItems([...draftActionItems, cleaned]);
      setNewActionInput('');
    }
  };

  const handleRemoveActionItem = (index: number) => {
    setDraftActionItems(draftActionItems.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!onSaveSummary) {
      setIsEditing(false);
      return;
    }
    setIsSaving(true);
    try {
      await onSaveSummary({
        summary: draftSummary.trim(),
        mood: draftMood,
        tags: draftTags,
        actionItems: draftActionItems,
      });
      setIsEditing(false);
    } catch {
      // Error handling by parent
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-[16px] bg-[#FDFCF7] border border-[#E7E2D8] p-5 sm:p-6 shadow-sm text-[#1E293B] mb-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 shadow-2xs">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-900 tracking-tight block">
              Session Synthesis &amp; Takeaways
            </span>
            <span className="text-[10px] text-slate-500">
              Gemini structured reflection summary
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Mood Pill (in View Mode) */}
          {!isEditing && (
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-semibold ${currentMoodOption.color}`}
            >
              <Smile className="h-3 w-3" />
              <span>{currentMoodOption.label}</span>
            </div>
          )}

          {/* Edit / Save Action Buttons */}
          {isEditing ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition disabled:opacity-50"
              >
                {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                disabled={isSaving}
                className="p-1 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 transition"
                title="Cancel Edit"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                id="edit-summary-btn"
                type="button"
                onClick={handleStartEdit}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition shadow-2xs"
                title="Edit summary, tags, or action items"
              >
                <Edit3 className="h-3 w-3" />
                <span>Edit</span>
              </button>

              {onRegenerate && (
                <button
                  id="regenerate-summary-btn"
                  type="button"
                  disabled={isGenerating || !canRegenerate}
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-2xs"
                  title="Re-synthesize summary with Gemini"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin text-indigo-600" />
                      <span>Synthesizing...</span>
                    </>
                  ) : (
                    <>
                      <RotateCw className="h-3 w-3" />
                      <span>Regenerate</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Body: Edit Mode vs View Mode */}
      {isEditing ? (
        <div className="space-y-4">
          {/* Mood Selector in Edit Mode */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Emotional State
            </label>
            <div className="flex flex-wrap gap-2">
              {MOOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraftMood(opt.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
                    draftMood === opt.id
                      ? `${opt.color} ring-2 ring-indigo-500/40 font-bold`
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Summary Textarea */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Reflection Narrative &amp; Core Insight
            </label>
            <textarea
              rows={4}
              value={draftSummary}
              onChange={(e) => setDraftSummary(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs sm:text-sm text-slate-900 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Tags Editor */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Thematic Tags
            </label>
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              {draftTags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs border border-indigo-200"
                >
                  <span>#{t}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(t)}
                    className="hover:text-rose-600 p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 max-w-sm">
              <input
                type="text"
                placeholder="Add tag (e.g. mindfulness)"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:outline-hidden focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
              >
                Add
              </button>
            </div>
          </div>

          {/* Action Items Editor */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Mindful Action Items
            </label>
            <div className="space-y-1.5 mb-2">
              {draftActionItems.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-800"
                >
                  <span className="leading-snug">{item}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveActionItem(idx)}
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Add new action item..."
                value={newActionInput}
                onChange={(e) => setNewActionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddActionItem();
                  }
                }}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-hidden focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleAddActionItem}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
              >
                <Plus className="h-3 w-3" />
                <span>Add Item</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* View Mode */
        <div>
          {/* Summary Narrative */}
          <div className="font-editorial text-sm sm:text-base leading-relaxed text-slate-800 mb-5 whitespace-pre-wrap">
            {summary}
          </div>

          {/* Bottom Grid: Tags & Action Items */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-slate-200/80">
            {/* Tags */}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                Thematic Tags
              </span>
              {tags && tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 font-medium"
                    >
                      <Tag className="h-3 w-3 text-indigo-500" />
                      <span>#{tag}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-xs italic text-slate-400">None identified</span>
              )}
            </div>

            {/* Action Items */}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                Mindful Intentions &amp; Next Steps
              </span>
              {actionItems && actionItems.length > 0 ? (
                <div className="space-y-1.5">
                  {actionItems.map((item, index) => (
                    <div
                      key={index}
                      className="flex items-start gap-2 rounded-xl bg-white border border-slate-200/80 p-2.5 text-xs text-slate-800 shadow-2xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                      <span className="leading-snug">{item}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <span className="text-xs italic text-slate-400">
                  No action items recorded for this reflection
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
