import { 
  collection, 
  doc, 
  getDoc,
  addDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  orderBy,
  serverTimestamp,
  type Unsubscribe
} from 'firebase/firestore';
import { db, auth } from './firebase';
import type { JournalSession, JournalSessionDoc, JournalMessage, WeeklyDigest } from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function formatFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
}

/**
 * Standardized Firestore error handler conforming to skill requirements.
 * Logs structured diagnostic JSON and throws formatted error.
 */
export function handleFirestoreError(
  error: unknown, 
  operationType: OperationType, 
  path: string | null
): never {
  const errInfo = formatFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Ensures access only uses the verified Firebase UID from the active session.
 * Rejects any external, URL-supplied, or spoofed UID.
 */
function getVerifiedUid(): string {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.uid) {
    throw new Error('Authentication required: No verified user session found.');
  }
  return currentUser.uid;
}

/**
 * Subscribes in real-time to the authenticated user's private journal sessions.
 * Strictly queries `users/{uid}/journalSessions` using the authenticated Firebase UID.
 */
export function subscribeToUserJournalSessions(
  onData: (sessions: JournalSession[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  let uid: string;
  try {
    uid = getVerifiedUid();
  } catch (err) {
    onError(err instanceof Error ? err : new Error('User not authenticated'));
    return () => {};
  }

  const sessionsCollectionPath = `users/${uid}/journalSessions`;
  const sessionsColRef = collection(db, 'users', uid, 'journalSessions');
  const sessionsQuery = query(sessionsColRef, orderBy('createdAt', 'desc'));

  return onSnapshot(
    sessionsQuery,
    (snapshot) => {
      const sessions: JournalSession[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          title: data.title ?? 'Untitled Reflection',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
          summary: data.summary ?? '',
          mood: data.mood ?? '',
          tags: Array.isArray(data.tags) ? data.tags : [],
          actionItems: Array.isArray(data.actionItems) ? data.actionItems : [],
        };
      });
      onData(sessions);
    },
    (error) => {
      const errInfo = formatFirestoreErrorInfo(error, OperationType.LIST, sessionsCollectionPath);
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      onError(new Error(JSON.stringify(errInfo)));
    }
  );
}

/**
 * Creates an empty private journal session for the authenticated user.
 * Document contains ONLY the 7 required fields with server timestamps:
 * title, createdAt, updatedAt, summary, mood, tags, actionItems
 */
export async function createNewJournalSession(initialTitle?: string): Promise<string> {
  const uid = getVerifiedUid();
  const sessionsCollectionPath = `users/${uid}/journalSessions`;

  // Exact shape conforming strictly to security rules and blueprint
  const newSessionData: Omit<JournalSessionDoc, 'createdAt' | 'updatedAt'> & {
    createdAt: ReturnType<typeof serverTimestamp>;
    updatedAt: ReturnType<typeof serverTimestamp>;
  } = {
    title: initialTitle?.trim() || 'Untitled Reflection',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    summary: '',
    mood: '',
    tags: [],
    actionItems: [],
  };

  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'journalSessions'), newSessionData);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, sessionsCollectionPath);
  }
}

/**
 * Updates a private journal session document.
 * Modifiable fields: title, summary, mood, tags, actionItems (along with updated server timestamp).
 */
export async function updateJournalSession(
  sessionId: string,
  updates: Partial<Pick<JournalSessionDoc, 'title' | 'summary' | 'mood' | 'tags' | 'actionItems'>>
): Promise<void> {
  const uid = getVerifiedUid();
  const docPath = `users/${uid}/journalSessions/${sessionId}`;

  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.summary !== undefined) payload.summary = updates.summary;
  if (updates.mood !== undefined) payload.mood = updates.mood;
  if (updates.tags !== undefined) payload.tags = updates.tags;
  if (updates.actionItems !== undefined) payload.actionItems = updates.actionItems;

  try {
    const sessionDocRef = doc(db, 'users', uid, 'journalSessions', sessionId);
    await updateDoc(sessionDocRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

/**
 * Deletes a private journal session belonging to the authenticated user.
 */
export async function deleteJournalSession(sessionId: string): Promise<void> {
  const uid = getVerifiedUid();
  const docPath = `users/${uid}/journalSessions/${sessionId}`;

  try {
    const sessionDocRef = doc(db, 'users', uid, 'journalSessions', sessionId);
    await deleteDoc(sessionDocRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

/**
 * Formats Firestore timestamps safely for display.
 */
export function formatFirestoreTimestamp(timestamp: unknown): string {
  if (!timestamp) return 'Just now';
  if (typeof timestamp === 'object' && timestamp !== null && 'toDate' in timestamp && typeof (timestamp as { toDate: () => Date }).toDate === 'function') {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format((timestamp as { toDate: () => Date }).toDate());
  }
  if (typeof timestamp === 'object' && timestamp !== null && 'seconds' in timestamp) {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date((timestamp as { seconds: number }).seconds * 1000));
  }
  if (typeof timestamp === 'string') {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(timestamp));
  }
  return 'Just now';
}

/**
 * Fetches a single private journal session by ID.
 */
export async function getJournalSession(sessionId: string): Promise<JournalSession | null> {
  const uid = getVerifiedUid();
  const docPath = `users/${uid}/journalSessions/${sessionId}`;
  try {
    const docRef = doc(db, 'users', uid, 'journalSessions', sessionId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      title: data.title ?? 'Untitled Reflection',
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      summary: data.summary ?? '',
      mood: data.mood ?? '',
      tags: Array.isArray(data.tags) ? data.tags : [],
      actionItems: Array.isArray(data.actionItems) ? data.actionItems : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

/**
 * Subscribes to multi-turn reflection messages for a given session.
 */
export function subscribeToSessionMessages(
  sessionId: string,
  onData: (messages: JournalMessage[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  let uid: string;
  try {
    uid = getVerifiedUid();
  } catch (err) {
    onError(err instanceof Error ? err : new Error('User not authenticated'));
    return () => {};
  }

  const messagesPath = `users/${uid}/journalSessions/${sessionId}/messages`;
  const messagesColRef = collection(db, 'users', uid, 'journalSessions', sessionId, 'messages');
  const messagesQuery = query(messagesColRef, orderBy('createdAt', 'asc'));

  return onSnapshot(
    messagesQuery,
    (snapshot) => {
      const messages: JournalMessage[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          role: data.role === 'model' || data.role === 'assistant' ? 'model' : 'user',
          content: data.content ?? '',
          createdAt: data.createdAt,
        };
      });
      onData(messages);
    },
    (error) => {
      const errInfo = formatFirestoreErrorInfo(error, OperationType.LIST, messagesPath);
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      onError(new Error(JSON.stringify(errInfo)));
    }
  );
}

/**
 * Subscribes to the authenticated user's weekly digests: users/{uid}/weeklyDigests
 */
export function subscribeToUserWeeklyDigests(
  onData: (digests: WeeklyDigest[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  let uid: string;
  try {
    uid = getVerifiedUid();
  } catch (err) {
    onError(err instanceof Error ? err : new Error('User not authenticated'));
    return () => {};
  }

  const digestsPath = `users/${uid}/weeklyDigests`;
  const digestsColRef = collection(db, 'users', uid, 'weeklyDigests');
  const digestsQuery = query(digestsColRef, orderBy('createdAt', 'desc'));

  return onSnapshot(
    digestsQuery,
    (snapshot) => {
      const digests: WeeklyDigest[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          startDate: data.startDate ?? '',
          endDate: data.endDate ?? '',
          recurringThemes: Array.isArray(data.recurringThemes) ? data.recurringThemes : [],
          moodTrend: data.moodTrend ?? '',
          wins: Array.isArray(data.wins) ? data.wins : [],
          suggestedFocus: Array.isArray(data.suggestedFocus) ? data.suggestedFocus : [],
          reflection: data.reflection ?? '',
          sessionCount: typeof data.sessionCount === 'number' ? data.sessionCount : 0,
          createdAt: data.createdAt,
        };
      });
      onData(digests);
    },
    (error) => {
      const errInfo = formatFirestoreErrorInfo(error, OperationType.LIST, digestsPath);
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      onError(new Error(JSON.stringify(errInfo)));
    }
  );
}

/**
 * Deletes a weekly digest: users/{uid}/weeklyDigests/{digestId}
 */
export async function deleteWeeklyDigest(digestId: string): Promise<void> {
  const uid = getVerifiedUid();
  const docPath = `users/${uid}/weeklyDigests/${digestId}`;
  try {
    const docRef = doc(db, 'users', uid, 'weeklyDigests', digestId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}



