import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from './AppLayout';
import type { JournalSession } from '../types';
import { 
  subscribeToUserJournalSessions, 
  createNewJournalSession 
} from '../lib/firestore';

export function SanctuaryContainer() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState<JournalSession[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Real-time Firestore subscription to users/{uid}/journalSessions
  const setupSubscription = useCallback(() => {
    if (!user) return () => {};

    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToUserJournalSessions(
      (loadedSessions) => {
        setSessions(loadedSessions);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setError(err.message || 'Unable to sync private journal sessions.');
      }
    );

    return unsubscribe;
  }, [user]);

  useEffect(() => {
    const unsub = setupSubscription();
    return () => {
      unsub();
    };
  }, [setupSubscription]);

  // Unified session creator
  const handleCreateSession = async (initialTitle?: string, seedPrompt?: string) => {
    if (isCreating) return;
    setIsCreating(true);
    setError(null);
    try {
      const newSessionId = await createNewJournalSession(initialTitle);
      if (seedPrompt) {
        sessionStorage.setItem(`reflectvault_seed_${newSessionId}`, seedPrompt);
      }
      navigate(`/session/${newSessionId}`);
    } catch {
      setError('Unable to create new session. Please retry.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <AppLayout 
      onQuickNewSession={() => handleCreateSession()} 
      isCreatingSession={isCreating}
    >
      <Outlet context={{ 
        sessions, 
        loading, 
        isCreating, 
        onCreateSession: handleCreateSession, 
        error 
      }} />
    </AppLayout>
  );
}
