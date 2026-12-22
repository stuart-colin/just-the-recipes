import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Info, MessageSquare } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { AboutDialog } from '@/components/AboutDialog';
import { AccountMenu } from '@/components/AccountMenu';
import { FeedbackDialog } from '@/components/FeedbackDialog';
import { Button } from '@/components/ui/button';

export function AppLayout() {
  const { user, signOut } = useAuth();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <div className="container mx-auto px-2 sm:px-4 py-8">
      <header>
        <div className="lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center">
          <div className="mb-3 flex min-h-8 items-center justify-end gap-2 lg:col-start-3 lg:row-start-1 lg:mb-0">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="rounded-full"
              aria-label="About"
              title="About"
              aria-haspopup="dialog"
              aria-expanded={aboutOpen}
              onClick={() => setAboutOpen(true)}
            >
              <Info />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="rounded-full"
              aria-label="Feedback"
              title="Feedback"
              onClick={() => setFeedbackOpen(true)}
            >
              <MessageSquare />
            </Button>
            <AccountMenu key={user?.uid ?? 'signed-out'} user={user} onSignOut={() => void signOut()} />
          </div>
          <h1 className="text-center text-5xl font-bold font-brand text-primary lg:col-start-2 lg:row-start-1">
            <Link to={user ? '/' : '/login'}>Just the Recipes.</Link>
          </h1>
        </div>
        <p className="mt-2 text-center font-sans italic text-muted-foreground">
          All of the marshmallow, none of the fluff.
        </p>
      </header>
      <Outlet />
      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </div>
  );
}
