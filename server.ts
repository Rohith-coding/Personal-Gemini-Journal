import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI, Type } from '@google/genai';
import firebaseConfig from './firebase-applet-config.json';
import {
  getUserSession,
  getSessionMessages,
  addSessionMessage,
  touchSessionTimestamp,
  updateSessionSummaryData,
  getUserSessionsInDateRange,
  saveWeeklyDigest,
} from './server/firestoreUserApi';

// Initialize Firebase Admin SDK for auth token verification
if (getApps().length === 0) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const adminApp = getApp();
const adminAuth = getAuth(adminApp);

// Active summary locks to prevent repeated simultaneous requests per user session
const activeSummaryLocks = new Set<string>();
// Active digest locks to prevent duplicate simultaneous generation per user
const activeDigestLocks = new Set<string>();

// In-memory per-user rate limiting (e.g. max 20 requests per minute per user)
interface RateLimitRecord {
  count: number;
  resetTime: number;
}
const userRateLimits = new Map<string, RateLimitRecord>();

function isRateLimited(uid: string, limit = 20, windowMs = 60000): boolean {
  const now = Date.now();
  const record = userRateLimits.get(uid);
  if (!record || now > record.resetTime) {
    userRateLimits.set(uid, { count: 1, resetTime: now + windowMs });
    return false;
  }
  if (record.count >= limit) {
    return true;
  }
  record.count += 1;
  return false;
}

// Lazy initialization for GoogleGenAI with server-side environment key
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({ apiKey });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // JSON payload parser with reasonable limit
  app.use(express.json({ limit: '1mb' }));

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'Personal Gemini Journal API' });
  });

  /**
   * POST /api/chat
   * Secure multi-turn Gemini journal chat endpoint
   */
  app.post('/api/chat', async (req, res) => {
    try {
      // 1. Verify Authorization Bearer Header
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          error: 'Unauthorized: Missing or malformed authorization header.',
        });
      }

      const idToken = authHeader.substring('Bearer '.length).trim();
      if (!idToken) {
        return res.status(401).json({
          error: 'Unauthorized: Empty session credentials.',
        });
      }

      // 2. Verify token with Firebase Admin SDK and get UID only from verified token
      let uid: string;
      try {
        const decodedToken = await adminAuth.verifyIdToken(idToken);
        uid = decodedToken.uid;
      } catch {
        // Safe 401 response without leaking internal verification stack
        return res.status(401).json({
          error: 'Unauthorized: Invalid or expired session credentials.',
        });
      }

      // 3. Rate limiting per user
      if (isRateLimited(uid)) {
        return res.status(429).json({
          error: 'Too many reflections sent in a short time. Please pause for a moment.',
        });
      }

      // 4. Validate input: only sessionId and message text
      const { sessionId, message } = req.body || {};

      if (!sessionId || typeof sessionId !== 'string' || !sessionId.trim() || sessionId.length > 128) {
        return res.status(400).json({
          error: 'Invalid or missing sessionId.',
        });
      }

      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({
          error: 'Reflection message cannot be empty.',
        });
      }

      const trimmedMessage = message.trim();
      if (trimmedMessage.length > 4000) {
        return res.status(400).json({
          error: 'Message exceeds the maximum limit of 4,000 characters.',
        });
      }

      const cleanSessionId = sessionId.trim();

      // 5. Confirm the requested session belongs to the verified UID before reading or writing
      const session = await getUserSession(idToken, uid, cleanSessionId);
      if (!session) {
        return res.status(404).json({
          error: 'Journal session not found or unauthorized.',
        });
      }

      // 6. Save user message in users/{uid}/journalSessions/{sessionId}/messages/{messageId}
      const userMessage = await addSessionMessage(
        idToken,
        uid,
        cleanSessionId,
        'user',
        trimmedMessage
      );

      // 7. Load only the latest 12 messages from that same session as Gemini context
      const historyDocs = await getSessionMessages(
        idToken,
        uid,
        cleanSessionId,
        12,
        'desc'
      );

      // Reverse so messages are chronological (oldest to newest)
      historyDocs.reverse();

      const contents = historyDocs.map((msg) => ({
        role: msg.role === 'model' ? 'model' : 'user',
        parts: [{ text: msg.content }],
      }));

      // 8. Call Gemini API securely on server side
      const ai = getGeminiClient();
      const geminiResponse = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents,
        config: {
          systemInstruction:
            'You are a calm, empathetic, and thoughtful personal reflection companion for a private journal sanctuary. ' +
            'Your role is to help the user explore their thoughts, emotions, and experiences with quiet wisdom, warmth, and supportive curiosity. ' +
            'Ask gentle clarifying questions when appropriate, help them organize feelings, and avoid overly promotional, robotic, or preachy phrasing.',
          temperature: 0.7,
          maxOutputTokens: 1500,
        },
      });

      const geminiText =
        geminiResponse.text?.trim() ||
        'I am listening and here with you. Please continue whenever you feel ready.';

      // 9. Save Gemini response with role and server timestamp
      const modelMessage = await addSessionMessage(
        idToken,
        uid,
        cleanSessionId,
        'model',
        geminiText
      );

      // 10. Update session timestamp
      await touchSessionTimestamp(idToken, uid, cleanSessionId);

      // 11. Send successful response
      return res.json({
        success: true,
        userMessage: {
          id: userMessage.id,
          role: 'user',
          content: trimmedMessage,
        },
        modelMessage: {
          id: modelMessage.id,
          role: 'model',
          content: geminiText,
        },
      });
    } catch (err: unknown) {
      // Safe generic error logging without logging sensitive user journal text
      console.error(
        'Error handling /api/chat:',
        err instanceof Error ? err.message : 'Unknown server error'
      );

      return res.status(500).json({
        error: 'An error occurred while communicating with your journal companion. Please try again.',
      });
    }
  });

  /**
   * POST /api/sessions/:sessionId/summary
   * Secure server-side Gemini structured session summary generator
   */
  app.post('/api/sessions/:sessionId/summary', async (req, res) => {
    // 1. Require and verify Firebase ID token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Unauthorized: Missing or malformed authorization header.',
      });
    }

    const idToken = authHeader.substring('Bearer '.length).trim();
    if (!idToken) {
      return res.status(401).json({
        error: 'Unauthorized: Empty session credentials.',
      });
    }

    // 2. Derive uid only from verified token
    let uid: string;
    try {
      const decodedToken = await adminAuth.verifyIdToken(idToken);
      uid = decodedToken.uid;
    } catch {
      return res.status(401).json({
        error: 'Unauthorized: Invalid or expired session credentials.',
      });
    }

    const { sessionId } = req.params;
    if (!sessionId || typeof sessionId !== 'string' || !sessionId.trim() || sessionId.length > 128) {
      return res.status(400).json({
        error: 'Invalid or missing sessionId parameter.',
      });
    }

    const cleanSessionId = sessionId.trim();
    const lockKey = `${uid}:${cleanSessionId}`;

    // 3. Prevent repeated requests while a summary is already generating
    if (activeSummaryLocks.has(lockKey)) {
      return res.status(409).json({
        error: 'A summary is already being generated for this session. Please wait.',
      });
    }

    activeSummaryLocks.add(lockKey);

    try {
      // 4. Confirm the session belongs to uid before reading messages
      const session = await getUserSession(idToken, uid, cleanSessionId);
      if (!session) {
        return res.status(404).json({
          error: 'Journal session not found or unauthorized.',
        });
      }

      // 5. Load only that session's messages, never any other user's data
      const allMessages = await getSessionMessages(
        idToken,
        uid,
        cleanSessionId,
        200,
        'asc'
      );

      if (allMessages.length === 0) {
        return res.status(400).json({
          error: 'Cannot generate a summary for an empty session. Please write a reflection first.',
        });
      }

      const sessionTitle = session.title || 'Untitled Reflection';

      const dialogue = allMessages.map((msg) => {
        const speaker = msg.role === 'model' ? 'Gemini Companion' : 'Journaler';
        return `${speaker}: ${msg.content}`;
      }).join('\n\n');

      // 6. Call Gemini using structured JSON output
      const ai = getGeminiClient();
      const prompt =
        `Review the following private journal session titled "${sessionTitle}".\n\n` +
        `Journal Conversation:\n${dialogue}\n\n` +
        `Synthesize the entry into the requested structured JSON schema:
- summary: A thoughtful 2-4 sentence synthesis reflecting the user's emotions, experiences, and breakthroughs.
- mood: Exactly one of ["positive", "neutral", "stressed", "sad", "mixed"].
- tags: Array of up to 5 concise thematic tags (e.g. ["gratitude", "clarity", "work"]).
- actionItems: Array of up to 3 supportive, mindful next steps or action items.`;

      const geminiResponse = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a compassionate, thoughtful journal reflection synthesizer. ' +
            'Provide grounded, authentic summaries, mood analysis, tags, and gentle action items.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'A concise synthesis of the reflection themes and takeaways.',
              },
              mood: {
                type: Type.STRING,
                enum: ['positive', 'neutral', 'stressed', 'sad', 'mixed'],
                description: 'Overall emotional tone of the journal session.',
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 5 key topical or reflective tags.',
              },
              actionItems: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 3 constructive or mindful action items.',
              },
            },
            required: ['summary', 'mood', 'tags', 'actionItems'],
          },
        },
      });

      const responseText = geminiResponse.text?.trim() || '{}';
      let parsed: { summary?: unknown; mood?: unknown; tags?: unknown; actionItems?: unknown };
      try {
        parsed = JSON.parse(responseText);
      } catch {
        throw new Error('Failed to parse model JSON output');
      }

      // 7. Validate the returned JSON again on the server before saving
      const cleanSummary =
        typeof parsed.summary === 'string'
          ? parsed.summary.trim().substring(0, 2000)
          : '';

      if (!cleanSummary) {
        throw new Error('Model produced an empty summary.');
      }

      const validMoods = ['positive', 'neutral', 'stressed', 'sad', 'mixed'] as const;
      const moodCandidate =
        typeof parsed.mood === 'string' ? parsed.mood.toLowerCase().trim() : 'neutral';
      const cleanMood = validMoods.includes(moodCandidate as typeof validMoods[number])
        ? moodCandidate
        : 'neutral';

      const cleanTags: string[] = Array.isArray(parsed.tags)
        ? parsed.tags
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .map((t) => t.trim().toLowerCase().substring(0, 30))
            .slice(0, 5)
        : [];

      const cleanActionItems: string[] = Array.isArray(parsed.actionItems)
        ? parsed.actionItems
            .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
            .map((a) => a.trim().substring(0, 150))
            .slice(0, 3)
        : [];

      // 8. Save ONLY summary, mood, tags, actionItems, and updatedAt in users/{uid}/journalSessions/{sessionId}
      await updateSessionSummaryData(idToken, uid, cleanSessionId, {
        summary: cleanSummary,
        mood: cleanMood,
        tags: cleanTags,
        actionItems: cleanActionItems,
      });

      return res.json({
        success: true,
        data: {
          summary: cleanSummary,
          mood: cleanMood,
          tags: cleanTags,
          actionItems: cleanActionItems,
        },
      });
    } catch (err: unknown) {
      // Do not log messages, summaries, or secret values
      console.error(
        'Error generating session summary:',
        err instanceof Error ? err.message : 'Unknown server error'
      );

      return res.status(500).json({
        error: 'Unable to synthesize journal summary at this time. Please try again.',
      });
    } finally {
      // Always release lock
      activeSummaryLocks.delete(lockKey);
    }
  });

  /**
   * POST /api/weekly-digest
   * Secure server-side Weekly Reflection Digest endpoint.
   * - Requires and verifies Firebase ID token from Authorization header.
   * - Derives uid only from the verified token; rejects any external/body uid.
   * - Queries only users/{uid}/journalSessions in the specified date range.
   * - Sends only session summaries, mood indicators, tags, and action items to Gemini (NO full chat messages).
   * - Generates structured JSON: recurringThemes (max 5), moodTrend (string), wins (max 3), suggestedFocus (max 3), reflection (string).
   * - Validates output on the server before saving to users/{uid}/weeklyDigests/{digestId}.
   */
  app.post('/api/weekly-digest', async (req, res) => {
    // 1. Authorization header inspection
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Unauthorized: Missing or malformed authorization header.',
      });
    }

    const idToken = authHeader.split('Bearer ')[1]?.trim();
    if (!idToken) {
      return res.status(401).json({
        error: 'Unauthorized: Missing session token.',
      });
    }

    // 2. Cryptographically verify Firebase ID token and derive uid solely from it
    let uid: string;
    try {
      const decodedToken = await adminAuth.verifyIdToken(idToken);
      uid = decodedToken.uid;
      if (!uid) {
        throw new Error('Token does not contain a valid user identifier.');
      }
    } catch {
      return res.status(401).json({
        error: 'Unauthorized: Invalid or expired session credentials.',
      });
    }

    // Explicit security check: strictly forbid/ignore any uid provided in the request body
    if ('uid' in req.body || 'userId' in req.body) {
      delete (req.body as any).uid;
      delete (req.body as any).userId;
    }

    // Rate limiting check
    if (isRateLimited(`digest_${uid}`, 8, 60000)) {
      return res.status(429).json({
        error: 'Too many reflection requests. Please wait a moment before trying again.',
      });
    }

    // Validate date range parameters
    const { startDate, endDate } = req.body || {};
    if (!startDate || typeof startDate !== 'string' || !endDate || typeof endDate !== 'string') {
      return res.status(400).json({
        error: 'Please provide valid "startDate" and "endDate" strings (e.g. YYYY-MM-DD).',
      });
    }

    const startMs = new Date(startDate.includes('T') ? startDate : `${startDate}T00:00:00.000Z`).getTime();
    const endMs = new Date(endDate.includes('T') ? endDate : `${endDate}T23:59:59.999Z`).getTime();

    if (isNaN(startMs) || isNaN(endMs)) {
      return res.status(400).json({
        error: 'Invalid date format. Please provide valid date values.',
      });
    }

    if (startMs > endMs) {
      return res.status(400).json({
        error: 'Start date cannot be after end date.',
      });
    }

    // Concurrency lock per user
    const lockKey = `digest_${uid}`;
    if (activeDigestLocks.has(lockKey)) {
      return res.status(409).json({
        error: 'A weekly reflection digest is already generating for your account. Please wait a moment.',
      });
    }

    activeDigestLocks.add(lockKey);

    try {
      // 3. Query ONLY users/{uid}/journalSessions in the selected date range
      const sessions = await getUserSessionsInDateRange(idToken, uid, startDate, endDate);

      if (!sessions || sessions.length === 0) {
        return res.status(400).json({
          error: 'No journal sessions found in the selected date range. Write or select entries with reflections to generate a digest.',
        });
      }

      // 4. Send ONLY the selected user\'s summaries, mood values, tags, and action items (NO full chat messages)
      const sanitizedEntriesText = sessions.map((s, idx) => {
        const parts: string[] = [];
        const entryDate = s.createdAt ? s.createdAt.substring(0, 10) : 'Undated';
        parts.push(`Session ${idx + 1} (${entryDate}):`);
        if (s.title) parts.push(`  Title: ${s.title}`);
        if (s.mood) parts.push(`  Mood Indicator: ${s.mood}`);
        if (s.summary) parts.push(`  Session Summary: ${s.summary}`);
        if (s.tags && s.tags.length > 0) parts.push(`  Thematic Tags: ${s.tags.join(', ')}`);
        if (s.actionItems && s.actionItems.length > 0) parts.push(`  Action Items: ${s.actionItems.join('; ')}`);
        return parts.join('\n');
      }).join('\n\n');

      // 5. Call Gemini to generate structured JSON
      const ai = getGeminiClient();
      const weeklyDigestSchema = {
        type: Type.OBJECT,
        properties: {
          recurringThemes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Up to 5 recurring themes or life motifs discovered across these reflections.',
          },
          moodTrend: {
            type: Type.STRING,
            description: 'A thoughtful synthesis of the emotional arc, mood trajectories, and dominant feeling tones across this period.',
          },
          wins: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Up to 3 positive moments, victories, personal insights, or gratitude highlights.',
          },
          suggestedFocus: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Up to 3 gentle, mindful areas of intention, grounding, or focus for the upcoming week.',
          },
          reflection: {
            type: Type.STRING,
            description: 'A compassionate, cohesive 2-3 paragraph weekly synthesis connecting the themes, moods, and inner growth evident in the entries.',
          },
        },
        required: ['recurringThemes', 'moodTrend', 'wins', 'suggestedFocus', 'reflection'],
      };

      const prompt = `You are a mindful, compassionate, and observant journal companion.
Analyze the following session metadata for the date range ${startDate} to ${endDate}.
CRITICAL PRIVACY DIRECTIVE: You have only been supplied with session metadata, summaries, moods, tags, and action items. No raw conversation logs are provided.

Session Entries:
${sanitizedEntriesText}

Synthesize these reflections into a thoughtful weekly reflection digest following the required schema. Ensure the reflection is deeply encouraging, grounded, and attuned to the user's emotional journey.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: weeklyDigestSchema,
          systemInstruction: 'You are a warm, wise, and mindful journal mentor. Provide reflective synthesis and actionable mindfulness cues based strictly on the provided summaries and metadata.',
          temperature: 0.4,
        },
      });

      const responseText = response.text?.trim();
      if (!responseText) {
        throw new Error('Empty response received from Gemini.');
      }

      let parsed: any;
      try {
        parsed = JSON.parse(responseText);
      } catch {
        throw new Error('Malformed JSON received from Gemini.');
      }

      // 6. Strict server-side validation of Gemini output before saving
      const cleanThemes: string[] = Array.isArray(parsed.recurringThemes)
        ? parsed.recurringThemes
            .map((t: unknown) => (typeof t === 'string' ? t.trim() : ''))
            .filter((t: string) => t.length > 0)
            .slice(0, 5)
        : [];

      const cleanMoodTrend: string =
        typeof parsed.moodTrend === 'string' && parsed.moodTrend.trim().length > 0
          ? parsed.moodTrend.trim().slice(0, 500)
          : 'Reflective and balanced throughout the selected period.';

      const cleanWins: string[] = Array.isArray(parsed.wins)
        ? parsed.wins
            .map((w: unknown) => (typeof w === 'string' ? w.trim() : ''))
            .filter((w: string) => w.length > 0)
            .slice(0, 3)
        : [];

      const cleanSuggestedFocus: string[] = Array.isArray(parsed.suggestedFocus)
        ? parsed.suggestedFocus
            .map((f: unknown) => (typeof f === 'string' ? f.trim() : ''))
            .filter((f: string) => f.length > 0)
            .slice(0, 3)
        : [];

      const cleanReflection: string =
        typeof parsed.reflection === 'string' && parsed.reflection.trim().length > 0
          ? parsed.reflection.trim().slice(0, 4000)
          : 'A meaningful period of personal growth and thoughtful reflection.';

      const digestPayload = {
        startDate,
        endDate,
        recurringThemes: cleanThemes,
        moodTrend: cleanMoodTrend,
        wins: cleanWins,
        suggestedFocus: cleanSuggestedFocus,
        reflection: cleanReflection,
        sessionCount: sessions.length,
      };

      // 7. Save digest under users/{uid}/weeklyDigests/{digestId}
      const saved = await saveWeeklyDigest(idToken, uid, digestPayload);

      return res.json({
        success: true,
        digestId: saved.id,
        digest: {
          id: saved.id,
          ...digestPayload,
          createdAt: new Date().toISOString(),
        },
      });
    } catch (err: unknown) {
      // Do not log private reflection content, tokens, or secrets
      console.error(
        'Error generating weekly reflection digest:',
        err instanceof Error ? err.message : 'Unknown server error'
      );

      return res.status(500).json({
        error:
          err instanceof Error && err.message.includes('Firestore')
            ? 'Unable to save weekly digest to database. Please check permissions.'
            : 'Unable to generate weekly reflection digest at this time. Please try again.',
      });
    } finally {
      activeDigestLocks.delete(lockKey);
    }
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
