import { useState, type FormEvent } from 'react';
import type { JournalSession } from '../types';
import { formatFirestoreTimestamp, updateJournalSession, deleteJournalSession } from '../lib/firestore';
import { 
  Calendar, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  Clock, 
  Tag, 
  CheckSquare, 
  Loader2,
  Sparkles,
  MessageSquare
} from 'lucide-react';

interface SessionCardProps {
  key?: string;
  session: JournalSession;
  isSelected?: boolean;
  onSelect?: () => void;
}

export function SessionCard({ session, isSelected = false, onSelect }: SessionCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(session.title);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  const handleSaveTitle = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!editTitle.trim() || editTitle.trim() === session.title) {
      setIsEditing(false);
      return;
    }
    setIsSaving(true);
    try {
      await updateJournalSession(session.id, { title: editTitle.trim() });
      setIsEditing(false);
    } catch {
      // Handled via firestore error logger
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteJournalSession(session.id);
    } catch {
      setIsDeleting(false);
      setShowConfirmDelete(false);
    }
  };

  return (
    <div
      id={`session-card-${session.id}`}
      onClick={onSelect}
      className={`group relative rounded-2xl border p-5 transition-all duration-150 ${
        isSelected 
          ? 'border-[#111827] bg-[#FAF9F6] shadow-xs' 
          : 'border-[#E5E1D8] bg-white hover:border-[#9CA3AF] hover:shadow-xs'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {/* Title or Edit Input */}
          {isEditing ? (
            <form onSubmit={handleSaveTitle} className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                maxLength={200}
                autoFocus
                className="w-full rounded-lg border border-[#9CA3AF] bg-white px-2.5 py-1 text-sm font-medium text-[#111827] focus:outline-hidden focus:ring-1 focus:ring-[#111827]"
              />
              <button
                type="submit"
                disabled={isSaving}
                className="p-1 rounded-md text-emerald-600 hover:bg-emerald-50 transition"
                title="Save Title"
              >
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditTitle(session.title);
                  setIsEditing(false);
                }}
                className="p-1 rounded-md text-gray-400 hover:bg-gray-100 transition"
                title="Cancel"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div className="flex items-baseline gap-2">
              <h4 className="text-base font-medium text-[#111827] tracking-tight truncate">
                {session.title || 'Untitled Reflection'}
              </h4>
              {session.mood && (
                <span className="rounded-full bg-[#FAF9F6] border border-[#E5E1D8] px-2 py-0.5 text-[10px] font-medium text-[#6B7280]">
                  {session.mood}
                </span>
              )}
            </div>
          )}

          {/* Timestamps */}
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {formatFirestoreTimestamp(session.createdAt)}
            </span>
            <span className="text-[#E5E1D8]">•</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              Updated {formatFirestoreTimestamp(session.updatedAt)}
            </span>
          </div>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {!isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg text-gray-400 hover:text-[#111827] hover:bg-gray-100 transition"
              title="Edit session title"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
          )}

          {showConfirmDelete ? (
            <div className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 p-1">
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="text-[11px] font-semibold text-rose-700 px-2 py-0.5 rounded hover:bg-rose-100"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={() => setShowConfirmDelete(false)}
                className="text-gray-400 hover:text-gray-600 p-0.5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowConfirmDelete(true)}
              className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition"
              title="Delete session"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Summary / Preview snippet */}
      <div className="mt-3 text-xs text-[#6B7280] leading-relaxed line-clamp-2 font-editorial">
        {session.summary ? (
          session.summary
        ) : (
          <span className="italic text-[#9CA3AF]">
            Private reflection session initialized with server timestamps. Tap to converse with Gemini.
          </span>
        )}
      </div>

      {/* Action and Tags row */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5E1D8]/60">
        <div className="flex flex-wrap items-center gap-2">
          {session.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[10px] text-[#4B5563]"
            >
              <Tag className="h-2.5 w-2.5" />
              {tag}
            </span>
          ))}
          {session.actionItems.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] text-indigo-700 font-medium">
              <CheckSquare className="h-2.5 w-2.5" />
              {session.actionItems.length} action items
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onSelect) onSelect();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#FAF9F6] border border-[#E5E1D8] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#111827] hover:text-white hover:border-[#111827] transition"
        >
          <Sparkles className="h-3 w-3 text-[#6366f1]" />
          <span>Reflect with Gemini</span>
        </button>
      </div>
    </div>
  );
}
