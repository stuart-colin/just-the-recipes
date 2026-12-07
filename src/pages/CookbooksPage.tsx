import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useUserCookbooks } from '@/hooks/useUserCookbooks';
import { createCookbook } from '@/lib/cookbookService';
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/states/LoadingState';
import { EmptyState } from '@/components/states/EmptyState';
import { InlineError } from '@/components/states/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function CookbooksPage() {
  const { user } = useAuth();
  const { cookbooks, loading, error } = useUserCookbooks(user?.uid);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setFormError(null);
    try {
      await createCookbook(user.uid, title || 'Untitled Cookbook');
      setTitle('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create cookbook');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 space-y-6 max-w-3xl mx-auto">
      <PageHeader
        title="Your cookbooks"
        subtitle="Open a cookbook to browse recipes, or share an unlisted link with friends."
      />

      <form onSubmit={handleCreate} className="flex gap-2">
        <Input
          placeholder="New cookbook name"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={busy}
        />
        <Button type="submit" disabled={busy}>
          {busy ? 'Creating…' : 'Create'}
        </Button>
      </form>
      {formError && <p className="text-sm text-destructive">{formError}</p>}

      {loading && <LoadingState label="Loading cookbooks…" />}
      {error && <InlineError message={error} />}

      {!loading && !error && cookbooks.length === 0 && <EmptyState title="No cookbooks yet." />}

      <div className="grid gap-2">
        {cookbooks.map((book) => (
          <Link
            key={book.id}
            to={`/book/${book.id}`}
            className="block cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Card className="hover:shadow-md transition-shadow py-4">
              <CardHeader className="py-0">
                <CardTitle as="h3">{book.title}</CardTitle>
                <CardDescription>
                  {book.visibility === 'unlisted' ? 'Shared via link' : 'Private'}
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
