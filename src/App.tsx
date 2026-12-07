import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { ErrorBoundary } from '@/components/ErrorBoundary';

const LoginPage = lazy(() => import('@/pages/LoginPage'));
const CookbooksPage = lazy(() => import('@/pages/CookbooksPage'));
const CookbookPage = lazy(() => import('@/pages/CookbookPage'));
const RecipePage = lazy(() => import('@/pages/RecipePage'));
const ShareCookbookPage = lazy(() => import('@/pages/ShareCookbookPage'));
const ShareRecipePage = lazy(() => import('@/pages/ShareRecipePage'));

function RouteFallback() {
  return <p className="text-center py-10 text-muted-foreground">Loading…</p>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/s/:shareId" element={<ShareCookbookPage />} />
            <Route path="/s/:shareId/r/:slug" element={<ShareRecipePage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <CookbooksPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/book/:cookbookId"
              element={
                <ProtectedRoute>
                  <CookbookPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/book/:cookbookId/r/:slug"
              element={
                <ProtectedRoute>
                  <RecipePage />
                </ProtectedRoute>
              }
            />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
