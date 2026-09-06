# Personal Gemini Journal

A privacy-first, mindful reflection sanctuary featuring Google Authentication, user-isolated Firestore persistence, server-mediated Gemini dialogue, structured session summaries, and weekly reflection digests.

---

## 1. Architecture Overview

- **Frontend**: React 18 with Vite, Tailwind CSS, Lucide Icons, and React Router.
- **Backend API**: Express server running on port 3000 as Vite middleware in development and a standalone service in production (`dist/server.cjs`).
- **Authentication**: Firebase Authentication with Google Sign-In (`select_account` prompt and local persistence).
- **Database**: Cloud Firestore provisioned with database ID `ai-studio-personalgeminijo-76da7f23-6d0e-4e30-8e07-61b46d4da939`.
- **AI Synthesis**: Google Gen AI SDK (`@google/genai`) using `gemini-2.5-flash` with structured JSON schema outputs.

---

## 2. Security Decisions & Guardrails

1. **Strict Token Verification**:
   - Every protected API endpoint (`/api/chat`, `/api/sessions/:sessionId/summary`, `/api/weekly-digest`) requires an `Authorization: Bearer <idToken>` header.
   - The token is cryptographically verified on the server using `firebase-admin/auth`.

2. **Derived Identity Isolation**:
   - The user's `uid` is strictly extracted from `decodedToken.uid`.
   - The server never accepts, trusts, or uses a `uid` or `userId` supplied in the request body or URL parameters.

3. **User-Scoped Firestore Operations**:
   - Server-side Firestore operations use the caller's verified ID token (`server/firestoreUserApi.ts`), ensuring every read, write, and query is evaluated against Firebase Security Rules within the user's authenticated scope.

4. **Firestore Security Rules**:
   - Default deny: `match /{document=**} { allow read, write: if false; }`.
   - Access is permitted strictly when `request.auth != null && request.auth.uid == uid`.
   - Enforces strict document schemas, maximum string lengths, and server timestamps (`request.time`).

5. **Server-Side AI Secrets**:
   - `GEMINI_API_KEY` is loaded lazily from server environment secrets and never exposed or prefixed with `VITE_`.
   - Clients only receive synthesized reflections, never model prompts or internal keys.

6. **Privacy Boundary for Digests**:
   - When generating Weekly Reflection Digests, only session titles, dates, summaries, mood values, category tags, and action items are sent to Gemini.
   - Full conversational chat messages are **never** forwarded to the digest prompt.

7. **Zero-Leak Logging & Concurrency Control**:
   - Server console logs emit only sanitized generic operational errors—never tokens, private user journal text, or API secrets.
   - Per-user in-memory locks and rate limits prevent concurrent re-entrant requests.

---

## 3. User-Isolated Firestore Paths

| Path | Description | Access Rule |
| :--- | :--- | :--- |
| `users/{uid}/journalSessions/{sessionId}` | Private journal session metadata, title, summary, mood, tags, and action items | `request.auth.uid == uid` |
| `users/{uid}/journalSessions/{sessionId}/messages/{messageId}` | Multi-turn journal conversation messages | `request.auth.uid == uid` |
| `users/{uid}/weeklyDigests/{digestId}` | Weekly reflection synthesis, recurring themes, mood trends, wins, and focus areas | `request.auth.uid == uid` |

---

## 4. Setup & Running Locally

### Prerequisites
- Node.js 20+
- Valid Firebase Project configuration (populated in `firebase-applet-config.json`)
- Gemini API Key configured in your environment

### Environment Configuration
Create a `.env` file referencing `.env.example`:
```bash
GEMINI_API_KEY="your-gemini-api-key"
```

### Installation
```bash
npm install
```

### Development
```bash
npm run dev
```
The application runs on `http://localhost:3000`.

### Production Build
```bash
npm run build
npm start
```

---

## 5. Testing & Verification Checklist

1. **Authentication Flow**:
   - Visit `/` unauthenticated $\rightarrow$ redirects or displays Google Sign-In prompt.
   - Click "Sign in with Google" $\rightarrow$ popup authenticates user and redirects to `/dashboard`.
   - Click "Sign Out" $\rightarrow$ session clears and redirects back to `/`.

2. **Session Creation & Chat**:
   - Click "New Journal Session" $\rightarrow$ creates session in `users/{uid}/journalSessions` with server timestamp.
   - Type a reflection $\rightarrow$ `POST /api/chat` sends message with `Authorization: Bearer <token>`, returns supportive Gemini response, and writes to `messages` subcollection.

3. **Session Summary Generation**:
   - Click "Generate Summary" $\rightarrow$ `POST /api/sessions/{sessionId}/summary` validates token, verifies ownership, loads session messages, calls Gemini with JSON schema, and updates session with summary, mood, tags, and action items.

4. **Weekly Reflection Digest**:
   - Navigate to "Weekly Reflection" tab on the dashboard.
   - Select a date range containing entries $\rightarrow$ displays session count.
   - Click "Generate Weekly Reflection" $\rightarrow$ `POST /api/weekly-digest` extracts metadata, calls Gemini structured synthesis, and saves to `users/{uid}/weeklyDigests/{digestId}`.
   - Verify mood trend, recurring themes, wins, and suggested focus render cleanly.

5. **Security Isolation**:
   - Verify unauthenticated requests to `/api/*` return `401 Unauthorized`.
   - Verify accessing Firestore collections of another user returns permission denied.

---

## 6. Deployment Steps

1. **Deploy Firestore Rules**:
   - Rules in `firestore.rules` are deployed via `deploy_firebase` or Firebase CLI:
     ```bash
     firebase deploy --only firestore:rules
     ```
2. **Deploy to Cloud Run / Container**:
   - Build assets: `npm run build`
   - Start container: `node dist/server.cjs` (listening on port 3000)
