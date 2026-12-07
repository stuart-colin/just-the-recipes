import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useUserCookbooks } from '@/hooks/useUserCookbooks';
import { createCookbook } from '@/lib/cookbookService';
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
    <div className="mt-8 space-y-8 max-w-3xl mx-auto">
      <div>
        <h2 className="text-2xl font-semibold mb-2">Your cookbooks</h2>
        <p className="text-muted-foreground text-sm">
          Open a cookbook to browse recipes, or share an unlisted link with friends.
        </p>
      </div>

      <form onSubmit={handleCreate} className="flex gap-2">
        <Input
          placeholder="New cookbook name"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={busy}
        />
        <Button type="submit" disabled={busy}>
          Create
        </Button>
      </form>
      {formError && <p className="text-sm text-destructive">{formError}</p>}

      {loading && <p className="text-center text-muted-foreground">Loading cookbooks…</p>}
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded text-center">
          {error}
        </div>
      )}

      {!loading && !error && cookbooks.length === 0 && (
        <p className="text-center text-muted-foreground">No cookbooks yet.</p>
      )}

      <div className="grid gap-4">
        {cookbooks.map((book) => (
          <Link key={book.id} to={`/book/${book.id}`}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer py-4">
              <CardHeader className="py-0">
                <CardTitle>{book.title}</CardTitle>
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
