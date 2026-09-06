import type { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isDemo?: boolean;
}

/**
 * Exact schema for private journal session documents:
 * users/{uid}/journalSessions/{sessionId}
 * 
 * Must contain ONLY:
 * title, createdAt, updatedAt, summary, mood, tags, actionItems
 */
export interface JournalSessionDoc {
  title: string;
  createdAt: Timestamp | { seconds: number; nanoseconds: number } | string;
  updatedAt: Timestamp | { seconds: number; nanoseconds: number } | string;
  summary: string;
  mood: string;
  tags: string[];
  actionItems: string[];
}

export interface JournalSession extends JournalSessionDoc {
  id: string;
}

export interface JournalMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  createdAt: Timestamp | { seconds: number; nanoseconds: number } | string;
}

export type AuthState = {
  user: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  error: string | null;
};

export interface WeeklyDigest {
  id: string;
  startDate: string;
  endDate: string;
  recurringThemes: string[];
  moodTrend: string;
  wins: string[];
  suggestedFocus: string[];
  reflection: string;
  sessionCount: number;
  createdAt: Timestamp | { seconds: number; nanoseconds: number } | string;
}

