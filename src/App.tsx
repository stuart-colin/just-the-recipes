import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { LoadingState } from '@/components/states/LoadingState';

const LoginPage = lazy(() => import('@/pages/LoginPage'));
const CookbooksPage = lazy(() => import('@/pages/CookbooksPage'));
const CookbookPage = lazy(() => import('@/pages/CookbookPage'));
const RecipePage = lazy(() => import('@/pages/RecipePage'));
const ShareCookbookPage = lazy(() => import('@/pages/ShareCookbookPage'));
const ShareRecipePage = lazy(() => import('@/pages/ShareRecipePage'));

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingState />}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/s/:name/:code" element={<ShareCookbookPage />} />
            <Route path="/s/:name/:code/:slug" element={<ShareRecipePage />} />
            <Route path="/r/:name/:code" element={<ShareRecipePage />} />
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
