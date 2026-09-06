/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { PublicLanding } from './components/PublicLanding';
import { SanctuaryContainer } from './components/SanctuaryContainer';
import { DashboardToday } from './components/DashboardToday';
import { JournalPage } from './components/JournalPage';
import { InsightsPage } from './components/InsightsPage';
import { HistoryPage } from './components/HistoryPage';
import { SettingsPage } from './components/SettingsPage';
import { JournalSessionPage } from './components/JournalSessionPage';
import { Feather } from 'lucide-react';

function LoadingScreen() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center p-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3F4F6] text-[#6B7280] animate-pulse">
        <Feather className="h-6 w-6" />
      </div>
      <p className="mt-4 font-editorial text-lg text-[#111827]">
        Entering your reflection sanctuary...
      </p>
      <p className="mt-1 text-xs text-[#9CA3AF]">
        Verifying secure session
      </p>
    </div>
  );
}

/**
 * Public route component:
 * Unauthenticated users see the landing page with Sign in with Google.
 * Signed-in users are automatically redirected to /today.
 */
function PublicRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  if (user) {
    return <Navigate to="/today" replace />;
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#2C2C2C] selection:bg-[#E5E1D8]">
      <Navbar />
      <PublicLanding />
    </div>
  );
}

/**
 * Protected route component:
 * Authenticated users see protected children.
 * Unauthenticated visitors are automatically redirected to the landing/sign-in page (/).
 */
function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

/**
 * Fallback route handler
 */
function CatchAllRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  return <Navigate to={user ? '/today' : '/'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Landing & sign-in page at / */}
          <Route path="/" element={<PublicRoute />} />
          
          {/* Protected Sanctuary Layout */}
          <Route
            element={
              <ProtectedRoute>
                <SanctuaryContainer />
              </ProtectedRoute>
            }
          >
            <Route path="/today" element={<DashboardToday />} />
            <Route path="/dashboard" element={<Navigate to="/today" replace />} />
            <Route path="/journal" element={<JournalPage />} />
            <Route path="/insights" element={<InsightsPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          {/* Protected multi-turn Gemini chat inside journal session */}
          <Route
            path="/session/:sessionId"
            element={
              <ProtectedRoute>
                <JournalSessionPage />
              </ProtectedRoute>
            }
          />
          
          {/* Catch-all route */}
          <Route path="*" element={<CatchAllRoute />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
