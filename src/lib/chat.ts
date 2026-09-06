import { auth } from './firebase';

/**
 * Sends a user message to the secure server-side /api/chat endpoint.
 * Passes the verified Firebase ID Token via Authorization: Bearer header.
 */
export async function sendChatMessage(
  sessionId: string, 
  message: string
): Promise<{ success: boolean }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required. Please sign in to converse with your journal companion.');
  }

  // Retrieve cryptographically signed Firebase ID token for Authorization header
  const idToken = await currentUser.getIdToken();
  if (!idToken) {
    throw new Error('Security check failed: No verified identity token available.');
  }

  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      sessionId: sessionId.trim(),
      message: message.trim(),
    }),
  });

  const responseData = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Authentication session expired. Please sign in again.');
    }
    if (response.status === 429) {
      throw new Error('You are sending messages quickly. Please pause for a moment to reflect.');
    }
    if (response.status === 404) {
      throw new Error('This journal session could not be found or does not belong to your account.');
    }
    throw new Error(
      responseData.error || 'The journal companion is temporarily unavailable. Please retry shortly.'
    );
  }

  return { success: true };
}

export interface SummaryResult {
  summary: string;
  mood: string;
  tags: string[];
  actionItems: string[];
}

/**
 * Calls the secure server-side endpoint POST /api/sessions/{sessionId}/summary
 * to generate a structured synthesis using Gemini.
 */
export async function generateSessionSummary(
  sessionId: string
): Promise<{ success: boolean; data: SummaryResult }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required. Please sign in to summarize your journal session.');
  }

  const idToken = await currentUser.getIdToken();
  if (!idToken) {
    throw new Error('Security check failed: No verified identity token available.');
  }

  const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId.trim())}/summary`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${idToken}`,
    },
  });

  const responseData = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Authentication session expired. Please sign in again.');
    }
    if (response.status === 409) {
      throw new Error('A summary is currently being generated. Please wait.');
    }
    if (response.status === 400) {
      throw new Error(responseData.error || 'Cannot summarize an empty session. Please add reflections first.');
    }
    if (response.status === 404) {
      throw new Error('Journal session could not be found or unauthorized.');
    }
    throw new Error(
      responseData.error || 'Unable to generate reflection summary. Please try again.'
    );
  }

  return responseData;
}

