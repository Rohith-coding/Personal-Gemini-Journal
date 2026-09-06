import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut as fbSignOut, 
  onAuthStateChanged,
  browserLocalPersistence,
  setPersistence,
  type Auth, 
  type User 
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, type Firestore } from 'firebase/firestore';
import type { UserProfile } from '../types';
import firebaseConfig from '../../firebase-applet-config.json';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && 
  firebaseConfig.authDomain && 
  firebaseConfig.projectId
);

let app: FirebaseApp;
if (getApps().length === 0) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}

// CRITICAL: Bind to the exact provisioned firestoreDatabaseId
export const db: Firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth: Auth = getAuth(app);

// Persist authentication state safely across sessions
if (typeof window !== 'undefined') {
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Safe fallback if storage/cookies are restricted
  });
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Test connection per skill guidelines
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

/**
 * Returns a user-safe error message for authentication failures.
 * Never outputs sensitive tokens, credentials, or internal details.
 */
export function getFriendlyAuthErrorMessage(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return 'Unable to complete sign-in. Please try again.';
  }
  const code = (error as { code?: string }).code;
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'The sign-in popup was closed before completing. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled. Please try again.';
    case 'auth/popup-blocked':
      return 'The sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/network-request-failed':
      return 'A network error occurred during sign-in. Please check your connection and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for authentication in the Firebase console.';
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not enabled in the Firebase project settings.';
    case 'auth/invalid-api-key':
      return 'The configured Firebase API key is invalid.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    default:
      return 'An error occurred while signing in with Google. Please try again.';
  }
}

export function subscribeToAuthChanges(callback: (user: UserProfile | null) => void): () => void {
  return onAuthStateChanged(auth, (firebaseUser: User | null) => {
    if (firebaseUser) {
      const profile: UserProfile = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName || 'Journaler',
        photoURL: firebaseUser.photoURL,
      };
      try {
        localStorage.setItem('gemini_journal_session_user', JSON.stringify(profile));
      } catch {
        // Safe handling if localStorage is disabled
      }
      callback(profile);
    } else {
      try {
        localStorage.removeItem('gemini_journal_session_user');
      } catch {
        // Safe handling
      }
      callback(null);
    }
  });
}

export async function signInWithGoogle(): Promise<UserProfile> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const userProfile: UserProfile = {
      uid: result.user.uid,
      email: result.user.email,
      displayName: result.user.displayName || 'Journaler',
      photoURL: result.user.photoURL,
    };
    try {
      localStorage.setItem('gemini_journal_session_user', JSON.stringify(userProfile));
    } catch {
      // Safe handling
    }
    return userProfile;
  } catch (err: unknown) {
    // Re-throw so AuthContext can handle user-safe error message and display to user
    // Strictly NO sensitive logs to avoid exposing credentials or internal tokens!
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  try {
    localStorage.removeItem('gemini_journal_session_user');
  } catch {
    // Safe handling
  }
  try {
    await fbSignOut(auth);
  } catch {
    // Suppress sensitive details
  }
}
