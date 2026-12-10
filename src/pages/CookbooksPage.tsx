import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useOwnedRecipeCounts } from '@/hooks/useOwnedRecipeCounts';
import { useUserCookbooks } from '@/hooks/useUserCookbooks';
import { createCookbook, updateCookbookDetails } from '@/lib/cookbookService';
import { CookbookDeleteDialog } from '@/components/CookbookDeleteDialog';
import { CookbookEditorDialog } from '@/components/CookbookEditorDialog';
import { CookbookShareActions } from '@/components/CookbookShareActions';
import { CookbookIcon } from '@/components/CookbookIcon';
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/states/LoadingState';
import { EmptyState } from '@/components/states/EmptyState';
import { InlineError } from '@/components/states/ErrorState';
import { Button } from '@/components/ui/button';
import { Card, CardDescription } from '@/components/ui/card';
import type { Cookbook } from '@/types';

function recipeCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'recipe' : 'recipes'}`;
}

export default function CookbooksPage() {
  const { user } = useAuth();
  const { cookbooks, loading, error } = useUserCookbooks(user?.uid);
  const { counts, loading: countsLoading } = useOwnedRecipeCounts(user?.uid);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Cookbook | null>(null);
  const [deleting, setDeleting] = useState<Cookbook | null>(null);

  return (
    <div className="mt-6 space-y-6 max-w-3xl mx-auto">
      <PageHeader
        title={
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold">Your cookbooks</h2>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Add cookbook"
              title="Add cookbook"
              onClick={() => {
                setEditing(null);
                setCreating(true);
              }}
            >
              <Plus />
            </Button>
          </div>
        }
        subtitle="Open a cookbook to browse recipes, or share an unlisted link with friends."
      />

      {loading && <LoadingState label="Loading cookbooks…" />}
      {error && <InlineError message={error} />}

      {!loading && !error && cookbooks.length === 0 && <EmptyState title="No cookbooks yet." />}

      <div className="grid gap-2">
        {cookbooks.map((book) => (
          <Card key={book.id} className="hover:shadow-md transition-shadow py-4">
            <div className="flex items-start justify-between gap-3 px-6">
              <Link
                to={`/book/${book.id}`}
                className="block min-w-0 flex-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-start gap-3">
                  <CookbookIcon name={book.icon} className="text-xl" />
                  <div className="min-w-0">
                    <h3 className="text-xl font-semibold">{book.title}</h3>
                    {book.description && (
                      <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm font-normal text-muted-foreground">
                        {book.description}
                      </p>
                    )}
                    <CardDescription className={book.description ? 'mt-1' : undefined}>
                      {countsLoading ? '…' : recipeCountLabel(counts[book.id] ?? 0)}
                    </CardDescription>
                  </div>
                </div>
              </Link>
              <div className="flex shrink-0 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Edit ${book.title}`}
                  title="Edit cookbook"
                  onClick={() => {
                    setCreating(false);
                    setEditing(book);
                  }}
                >
                  <Pencil />
                </Button>
                <CookbookShareActions cookbook={book} />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Delete ${book.title}`}
                  title="Delete cookbook"
                  onClick={() => {
                    setCreating(false);
                    setEditing(null);
                    setDeleting(book);
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <CookbookEditorDialog
        open={creating || editing !== null}
        mode={editing ? 'edit' : 'create'}
        initialTitle={editing?.title ?? ''}
        initialDescription={editing?.description ?? ''}
        initialIcon={editing?.icon}
        onOpenChange={(open) => {
          if (open) return;
          setCreating(false);
          setEditing(null);
        }}
        onSubmit={async ({ title, description, icon }) => {
          if (!user) throw new Error('Sign in to save this cookbook.');
          if (editing) {
            await updateCookbookDetails(editing.id, { title, description, icon });
            return;
          }
          await createCookbook(user.uid, title, description, icon);
        }}
      />

      <CookbookDeleteDialog
        cookbook={deleting}
        ownerId={user?.uid}
        otherCookbooks={cookbooks}
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        onCreate={async ({ title, description, icon }) => {
          if (!user) throw new Error('Sign in to create a cookbook.');
          return createCookbook(user.uid, title, description, icon);
        }}
        onDeleted={() => setDeleting(null)}
      />
    </div>
  );
}
