import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Folders, Save } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useUserCookbooks } from '@/hooks/useUserCookbooks';
import { createCookbook, getCookbookByShareCode } from '@/lib/cookbookService';
import { getRecipeBySlug, saveRecipeCopy, setRecipeCookbooks } from '@/lib/recipeService';
import { recipeCookbookIds } from '@/lib/recipeMembership';
import { cookbookSharePath, recipeSharePath, shareNameSegment } from '@/lib/shareLinks';
import type { Cookbook, Recipe } from '@/types';
import RecipeDetail from '@/components/RecipeDetail';
import { CookbookMembershipDialog } from '@/components/CookbookMembershipDialog';
import { CookbookPickerDialog } from '@/components/CookbookPickerDialog';
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/states/LoadingState';
import { ErrorState } from '@/components/states/ErrorState';
import { Button } from '@/components/ui/button';

export default function ShareRecipePage() {
  const { name = '', code = '', slug = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { cookbooks, loading: cookbooksLoading } = useUserCookbooks(user?.uid);
  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const book = await getCookbookByShareCode(code);
        if (!book) throw new Error('This shared cookbook is unavailable or private.');
        if (!cancelled) setCookbook(book);
        const found = await getRecipeBySlug(book.ownerId, book.id, slug);
        if (!found) throw new Error('Recipe not found.');
        if (!cancelled) setRecipe(found);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load recipe');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code, slug]);

  useEffect(() => {
    if (cookbook && recipe && name !== shareNameSegment(cookbook.title)) {
      navigate(recipeSharePath(cookbook, slug), { replace: true });
    }
  }, [cookbook, recipe, name, slug, navigate]);

  const backTo = cookbook ? cookbookSharePath(cookbook) : `/s/${name}/${code}`;
  const ownsCookbook = Boolean(user && cookbook && cookbook.ownerId === user.uid);

  const handleSave = async (destCookbookId: string, destTitle?: string) => {
    if (!user || !cookbook || !recipe) return;
    const destName = cookbooks.find((book) => book.id === destCookbookId)?.title || destTitle;
    setSaving(true);
    try {
      const copy = await saveRecipeCopy(user.uid, destCookbookId, recipe);
      toast.success(`Saved a copy to ${destName || 'cookbook'}`);
      navigate(`/book/${destCookbookId}/r/${copy.slug}`);
      setPickerOpen(false);
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Could not save that recipe.');
    } finally {
      setSaving(false);
    }
  };

  const handleMembership = async (cookbookIds: string[]) => {
    if (!user || !cookbook || !recipe) return;
    const updated = await setRecipeCookbooks(user.uid, cookbook.id, recipe.id, cookbookIds);
    const nextIds = recipeCookbookIds(updated);
    if (!nextIds.includes(cookbook.id)) {
      toast.success('Removed from this cookbook');
      navigate(`/book/${nextIds[0]}/r/${encodeURIComponent(updated.slug)}`);
      return;
    }
    setRecipe(updated);
    toast.success('Updated cookbooks');
  };

  if (loading) {
    return <LoadingState label="Loading recipe…" />;
  }

  if (error || !recipe) {
    return (
      <ErrorState
        title="Unavailable"
        message={error || 'Recipe not found.'}
        backTo={backTo}
        backLabel="Shared cookbook"
      />
    );
  }

  return (
    <div className="mt-6 space-y-6">
      <PageHeader
        backTo={backTo}
        backLabel="Shared cookbook"
        actions={
          user ? (
            <Button
              variant="outline"
              size="icon"
              aria-label={ownsCookbook ? 'Cookbooks' : 'Save a copy'}
              title={ownsCookbook ? 'Cookbooks' : 'Save a copy'}
              onClick={() => setPickerOpen(true)}
            >
              {ownsCookbook ? <Folders /> : <Save />}
            </Button>
          ) : (
            <Button variant="outline" size="icon" aria-label="Save a copy" title="Save a copy" asChild>
              <Link to="/login" state={{ from: location.pathname }}>
                <Save />
              </Link>
            </Button>
          )
        }
      />
      <RecipeDetail selectedRecipe={recipe} readOnly />
      {user && ownsCookbook && cookbook && (
        <CookbookMembershipDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          cookbooks={cookbooks}
          memberIds={recipeCookbookIds(recipe)}
          currentCookbookId={cookbook.id}
          loading={cookbooksLoading}
          onSave={handleMembership}
          onCreate={async ({ title, description, icon }) => {
            if (!user) throw new Error('Sign in to create a cookbook.');
            return createCookbook(user.uid, title, description, icon);
          }}
        />
      )}
      {user && !ownsCookbook && (
        <CookbookPickerDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          title="Save a copy"
          description="This becomes your own recipe. Later edits stay separate, and cook history starts over."
          cookbooks={cookbooks}
          loading={cookbooksLoading}
          busy={saving}
          onSelect={(id, title) => handleSave(id, title)}
          onCreate={async ({ title, description, icon }) => {
            if (!user) throw new Error('Sign in to create a cookbook.');
            return createCookbook(user.uid, title, description, icon);
          }}
        />
      )}
    </div>
  );
}
