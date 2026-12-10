import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { FeedbackDialog } from '@/components/FeedbackDialog';
import { Button } from '@/components/ui/button';

export function AppLayout() {
  const { user, signOut } = useAuth();
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  return (
    <div className="container mx-auto px-2 sm:px-4 py-8">
      <header className="space-y-3">
        <div className="flex items-center justify-end gap-2 min-h-8">
          {user && (
            <span className="text-xs text-muted-foreground hidden sm:inline max-w-[12rem] truncate">
              {user.displayName || user.email}
            </span>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => setFeedbackOpen(true)}>
            Feedback
          </Button>
          {user && (
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              Sign out
            </Button>
          )}
        </div>
        <div className="text-center">
          <h1 className="text-5xl mb-2 font-bold font-brand text-primary">
            <Link to={user ? '/' : '/login'}>Just the Recipes.</Link>
          </h1>
          <p className="text-muted-foreground font-sans italic">
            All of the marshmallow, none of the fluff.
          </p>
        </div>
      </header>
      <Outlet />
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </div>
  );
}
