/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LayoutGroup, MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { AppShell } from '@/src/components/layout/AppShell';
import { AuthProvider, useAuth } from '@/src/contexts/AuthContext';
import { AlbumDetailPage } from '@/src/pages/AlbumDetailPage';
import { ArtistDetailPage } from '@/src/pages/ArtistDetailPage';
import { AuthPage } from '@/src/pages/AuthPage';
import { HomePage } from '@/src/pages/HomePage';
import { LibraryPage } from '@/src/pages/LibraryPage';
import { OnboardingPage } from '@/src/pages/OnboardingPage';
import { ProfilePage } from '@/src/pages/ProfilePage';
import { SearchPage } from '@/src/pages/SearchPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

function ProtectedRoute({
  children,
  allowUnboarded = false,
}: {
  children: React.ReactNode;
  allowUnboarded?: boolean;
}) {
  const { authReady, firebaseUser, userProfile } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#090912] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-[#A78BFA] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!firebaseUser || !firebaseUser.emailVerified) {
    return <Navigate to="/auth" replace />;
  }

  if (
    !allowUnboarded &&
    userProfile &&
    !userProfile.onboardingCompleted &&
    !userProfile.onboardingSkipped
  ) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MotionConfig reducedMotion="user">
            <LayoutGroup>
              <BrowserRouter>
                <Routes>
                  <Route path="/auth" element={<AuthPage />} />
                  <Route
                    path="/onboarding"
                    element={
                      <ProtectedRoute allowUnboarded>
                        <OnboardingPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/"
                    element={
                      <ProtectedRoute>
                        <AppShell />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<HomePage />} />
                    <Route path="search" element={<SearchPage />} />
                    <Route path="library" element={<LibraryPage />} />
                    <Route path="profile" element={<ProfilePage />} />
                    <Route path="album/:albumId" element={<AlbumDetailPage />} />
                    <Route path="artist/:artistId" element={<ArtistDetailPage />} />
                  </Route>
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </BrowserRouter>
            </LayoutGroup>
          </MotionConfig>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
