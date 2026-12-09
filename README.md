# Personal Gemini Journal

A privacy-first, mindful reflection sanctuary featuring Google Authentication, user-isolated Firestore persistence, server-mediated Gemini dialogue, structured session summaries, and weekly reflection digests.

---

## 1. Architecture Overview

- **Frontend**: React 19 with Vite, Tailwind CSS, Lucide Icons, and React Router.
- **Backend API**: Express server running on port 3000 as Vite middleware in development and a standalone service in production (`dist/server.cjs`).
- **Authentication**: Firebase Authentication with Google Sign-In (`select_account` prompt and local persistence).
- **Database**: Cloud Firestore, with the database selected by `firestoreDatabaseId`.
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

### 1. Clone and install

Use Node.js 22 LTS and npm.

```bash
git clone https://github.com/Rohith-coding/Personal-Gemini-Journal.git
cd Personal-Gemini-Journal
npm install
```

### 2. Configure a development Firebase project

1. Register a web app in a Firebase project you control. In [`firebase-applet-config.json`](firebase-applet-config.json), replace the existing web app values with the values from **Project settings → Your apps**. The client and server both read this file; the `VITE_FIREBASE_*` entries in `.env.example` do not override it.
2. [Enable Google sign-in](https://firebase.google.com/docs/auth/web/google-signin) under **Authentication → Sign-in method**. In your development project, add `localhost` under **Authentication → Settings → Authorized domains** if it is not already listed.
3. Create a Firestore database and set `firestoreDatabaseId` in the config to its exact ID. For the default database, use `(default)`. Apply [`firestore.rules`](firestore.rules) to that database before creating entries; don't open the database to public reads or writes.

### 3. Add the Gemini key and start

Copy [`.env.example`](.env.example) to `.env` in the repo root and replace the placeholder:

```dotenv
GEMINI_API_KEY=your-gemini-api-key
```

Keep `.env` local and never prefix the Gemini key with `VITE_`. The key is used by the server when an AI feature is called.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). For a quick startup check, open [http://localhost:3000/api/health](http://localhost:3000/api/health) and look for `"status":"ok"`. This checks the server only. To check the full flow, sign in with a test account and use a fictional entry to try chat and summary generation.

### If setup gets stuck

| Symptom | Check |
| --- | --- |
| `auth/unauthorized-domain` | Add `localhost` to the authorized domains of the development Firebase project and use the documented localhost URL. |
| Firestore permission denied | Make sure you're signed in and the repository rules are deployed to the database named in `firestoreDatabaseId`. |
| The health endpoint works but chat or summary fails | Check the server-side `GEMINI_API_KEY` and restart the dev server after editing `.env`. |
| Port 3000 is already in use | Stop the other local process using that port. The server currently listens on port 3000. |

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
   - Verify unauthenticated requests to the protected chat, summary, and digest endpoints return `401 Unauthorized`. The health endpoint is public.
   - Verify accessing Firestore collections of another user returns permission denied.

---

## 6. Production Build

Deploy the rules to the intended Firebase project and database before starting the app against it. If using the CLI, first [configure the target database and rules file in `firebase.json`](https://firebase.google.com/docs/rules/manage-deploy); this repository does not ship that CLI config.

```bash
npm run build
```

Set `NODE_ENV=production` before starting the bundled server. On macOS/Linux, run `NODE_ENV=production npm start`. In Windows PowerShell, run `$env:NODE_ENV = 'production'; npm start`. Set `GEMINI_API_KEY` in the host's server environment for deployed runs. The server listens on port 3000, so configure the hosting runtime to route traffic to that port.
