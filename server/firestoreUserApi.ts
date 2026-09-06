import crypto from 'crypto';
import firebaseConfig from '../firebase-applet-config.json';

const BASE_URL = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;

export interface SessionDocument {
  title: string;
  createdAt: string;
  updatedAt: string;
  summary: string;
  mood: string;
  tags: string[];
  actionItems: string[];
}

export interface MessageDocument {
  id: string;
  role: 'user' | 'model';
  content: string;
  createdAt: string;
}

// Convert Firestore REST value structure into native JS primitives
function parseFirestoreFields(fields?: Record<string, any>): Record<string, any> {
  if (!fields) return {};
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(fields)) {
    if (!val || typeof val !== 'object') continue;
    if ('stringValue' in val) {
      result[key] = val.stringValue;
    } else if ('integerValue' in val) {
      result[key] = Number(val.integerValue);
    } else if ('doubleValue' in val) {
      result[key] = val.doubleValue;
    } else if ('booleanValue' in val) {
      result[key] = val.booleanValue;
    } else if ('timestampValue' in val) {
      result[key] = val.timestampValue;
    } else if ('arrayValue' in val) {
      result[key] = (val.arrayValue.values || []).map((item: any) => {
        if (item && typeof item === 'object') {
          if ('stringValue' in item) return item.stringValue;
          if ('integerValue' in item) return Number(item.integerValue);
          if ('booleanValue' in item) return item.booleanValue;
          if ('mapValue' in item) return parseFirestoreFields(item.mapValue.fields);
        }
        return item;
      });
    } else if ('mapValue' in val) {
      result[key] = parseFirestoreFields(val.mapValue.fields);
    } else if ('nullValue' in val) {
      result[key] = null;
    }
  }
  return result;
}

/**
 * Fetch a session document directly using the authenticated user's ID token.
 */
export async function getUserSession(
  idToken: string,
  uid: string,
  sessionId: string
): Promise<SessionDocument | null> {
  const url = `${BASE_URL}/users/${encodeURIComponent(uid)}/journalSessions/${encodeURIComponent(sessionId)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (res.status === 404) {
    return null;
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore session fetch failed with status ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const parsed = parseFirestoreFields(data.fields) as SessionDocument;
  return parsed;
}

/**
 * Fetch messages for a session using structuredQuery.
 */
export async function getSessionMessages(
  idToken: string,
  uid: string,
  sessionId: string,
  limit?: number,
  order: 'asc' | 'desc' = 'asc'
): Promise<MessageDocument[]> {
  const url = `${BASE_URL}/users/${encodeURIComponent(uid)}/journalSessions/${encodeURIComponent(sessionId)}:runQuery`;
  
  const structuredQuery: Record<string, any> = {
    from: [{ collectionId: 'messages' }],
    orderBy: [
      {
        field: { fieldPath: 'createdAt' },
        direction: order === 'desc' ? 'DESCENDING' : 'ASCENDING',
      },
    ],
  };

  if (typeof limit === 'number' && limit > 0) {
    structuredQuery.limit = limit;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ structuredQuery }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore messages query failed with status ${res.status}: ${errText}`);
  }

  const items = (await res.json()) as Array<{
    document?: { name: string; fields: Record<string, any>; createTime: string };
  }>;

  const results: MessageDocument[] = [];
  for (const item of items) {
    if (item.document && item.document.name) {
      const parsedFields = parseFirestoreFields(item.document.fields);
      const nameParts = item.document.name.split('/');
      const docId = nameParts[nameParts.length - 1];
      results.push({
        id: docId,
        role: parsedFields.role === 'model' ? 'model' : 'user',
        content: typeof parsedFields.content === 'string' ? parsedFields.content : '',
        createdAt: parsedFields.createdAt || item.document.createTime || new Date().toISOString(),
      });
    }
  }

  return results;
}

/**
 * Add a message using Firestore commit with server-side REQUEST_TIME transform.
 */
export async function addSessionMessage(
  idToken: string,
  uid: string,
  sessionId: string,
  role: 'user' | 'model',
  content: string
): Promise<{ id: string }> {
  const messageId = crypto.randomUUID().replace(/-/g, '');
  const docPath = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/users/${uid}/journalSessions/${sessionId}/messages/${messageId}`;
  const commitUrl = `${BASE_URL}:commit`;

  const body = {
    writes: [
      {
        update: {
          name: docPath,
          fields: {
            role: { stringValue: role },
            content: { stringValue: content },
          },
        },
        updateTransforms: [
          {
            fieldPath: 'createdAt',
            setToServerValue: 'REQUEST_TIME',
          },
        ],
      },
    ],
  };

  const res = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore add message failed with status ${res.status}: ${errText}`);
  }

  return { id: messageId };
}

/**
 * Update the session's updatedAt timestamp.
 */
export async function touchSessionTimestamp(
  idToken: string,
  uid: string,
  sessionId: string
): Promise<void> {
  const docPath = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/users/${uid}/journalSessions/${sessionId}`;
  const commitUrl = `${BASE_URL}:commit`;

  const body = {
    writes: [
      {
        transform: {
          document: docPath,
          fieldTransforms: [
            {
              fieldPath: 'updatedAt',
              setToServerValue: 'REQUEST_TIME',
            },
          ],
        },
      },
    ],
  };

  const res = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore touch timestamp failed with status ${res.status}: ${errText}`);
  }
}

/**
 * Update session summary, mood, tags, actionItems, and updatedAt in users/{uid}/journalSessions/{sessionId}.
 */
export async function updateSessionSummaryData(
  idToken: string,
  uid: string,
  sessionId: string,
  summaryData: {
    summary: string;
    mood: string;
    tags: string[];
    actionItems: string[];
  }
): Promise<void> {
  const docPath = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/users/${uid}/journalSessions/${sessionId}`;
  const commitUrl = `${BASE_URL}:commit`;

  const body = {
    writes: [
      {
        update: {
          name: docPath,
          fields: {
            summary: { stringValue: summaryData.summary },
            mood: { stringValue: summaryData.mood },
            tags: {
              arrayValue: {
                values: summaryData.tags.map((tag) => ({ stringValue: tag })),
              },
            },
            actionItems: {
              arrayValue: {
                values: summaryData.actionItems.map((item) => ({ stringValue: item })),
              },
            },
          },
        },
        updateMask: {
          fieldPaths: ['summary', 'mood', 'tags', 'actionItems'],
        },
        updateTransforms: [
          {
            fieldPath: 'updatedAt',
            setToServerValue: 'REQUEST_TIME',
          },
        ],
      },
    ],
  };

  const res = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore update summary failed with status ${res.status}: ${errText}`);
  }
}

/**
 * Fetch all sessions belonging to user and filter by date range.
 */
export async function getUserSessionsInDateRange(
  idToken: string,
  uid: string,
  startDateStr: string,
  endDateStr: string
): Promise<Array<SessionDocument & { id: string }>> {
  const url = `${BASE_URL}/users/${encodeURIComponent(uid)}/journalSessions?pageSize=300`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (res.status === 404) {
    return [];
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore list sessions failed with status ${res.status}: ${errText}`);
  }

  const data = await res.json().catch(() => ({}));
  const rawDocs: any[] = data.documents || [];

  const startMs = new Date(startDateStr.includes('T') ? startDateStr : `${startDateStr}T00:00:00.000Z`).getTime();
  const endMs = new Date(endDateStr.includes('T') ? endDateStr : `${endDateStr}T23:59:59.999Z`).getTime();

  const sessions: Array<SessionDocument & { id: string }> = [];

  for (const doc of rawDocs) {
    if (!doc || !doc.name) continue;
    const nameParts = doc.name.split('/');
    const docId = nameParts[nameParts.length - 1];
    const parsed = parseFirestoreFields(doc.fields) as SessionDocument;
    const createdAtIso = parsed.createdAt || doc.createTime || new Date().toISOString();
    const createdMs = new Date(createdAtIso).getTime();

    if (!isNaN(createdMs) && createdMs >= startMs && createdMs <= endMs) {
      sessions.push({
        ...parsed,
        id: docId,
        createdAt: createdAtIso,
      });
    }
  }

  // Sort ascending by creation time
  sessions.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  return sessions;
}

/**
 * Save a newly generated weekly digest to users/{uid}/weeklyDigests/{digestId}
 */
export async function saveWeeklyDigest(
  idToken: string,
  uid: string,
  digestData: {
    startDate: string;
    endDate: string;
    recurringThemes: string[];
    moodTrend: string;
    wins: string[];
    suggestedFocus: string[];
    reflection: string;
    sessionCount: number;
  }
): Promise<{ id: string }> {
  const digestId = crypto.randomUUID().replace(/-/g, '');
  const docPath = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/users/${uid}/weeklyDigests/${digestId}`;
  const commitUrl = `${BASE_URL}:commit`;

  const body = {
    writes: [
      {
        update: {
          name: docPath,
          fields: {
            startDate: { stringValue: digestData.startDate },
            endDate: { stringValue: digestData.endDate },
            recurringThemes: {
              arrayValue: {
                values: digestData.recurringThemes.map((t) => ({ stringValue: t })),
              },
            },
            moodTrend: { stringValue: digestData.moodTrend },
            wins: {
              arrayValue: {
                values: digestData.wins.map((w) => ({ stringValue: w })),
              },
            },
            suggestedFocus: {
              arrayValue: {
                values: digestData.suggestedFocus.map((s) => ({ stringValue: s })),
              },
            },
            reflection: { stringValue: digestData.reflection },
            sessionCount: { integerValue: String(digestData.sessionCount) },
          },
        },
        updateTransforms: [
          {
            fieldPath: 'createdAt',
            setToServerValue: 'REQUEST_TIME',
          },
        ],
      },
    ],
  };

  const res = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore save weekly digest failed with status ${res.status}: ${errText}`);
  }

  return { id: digestId };
}

