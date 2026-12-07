import { Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import LoginPage from '@/pages/LoginPage';
import CookbooksPage from '@/pages/CookbooksPage';
import CookbookPage from '@/pages/CookbookPage';
import RecipePage from '@/pages/RecipePage';
import ShareCookbookPage from '@/pages/ShareCookbookPage';
import ShareRecipePage from '@/pages/ShareRecipePage';

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<p className="text-center py-10">Loading…</p>}>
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
