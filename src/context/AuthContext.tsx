import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { UserProfile } from '../types';
import { 
  signInWithGoogle as authSignInWithGoogle, 
  signOutUser as authSignOutUser, 
  subscribeToAuthChanges, 
  getFriendlyAuthErrorMessage,
  isFirebaseConfigured 
} from '../lib/firebase';

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  isFirebaseConfigured: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((newUser) => {
      setUser(newUser);
      setLoading(false);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const clearError = () => {
    setError(null);
  };

  const handleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const loggedUser = await authSignInWithGoogle();
      setUser(loggedUser);
      setError(null);
    } catch (err: unknown) {
      // Convert to user-safe message without logging sensitive tokens, credentials, or traces
      const safeMessage = getFriendlyAuthErrorMessage(err);
      setError(safeMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    setError(null);
    try {
      await authSignOutUser();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        clearError,
        isFirebaseConfigured,
        signInWithGoogle: handleSignIn,
        signOut: handleSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
