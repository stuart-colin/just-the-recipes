import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Folders, Save } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useUserCookbooks } from '@/hooks/useUserCookbooks';
import { createCookbook, getCookbookByShareCode } from '@/lib/cookbookService';
import {
  getRecipeByShareCode,
  getRecipeBySlug,
  saveRecipeCopy,
  setRecipeCookbooks,
} from '@/lib/recipeService';
import { recipeCookbookIds } from '@/lib/recipeMembership';
import {
  cookbookSharePath,
  recipeSharePath,
  shareNameSegment,
  soloRecipeSharePath,
} from '@/lib/shareLinks';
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
  const solo = !slug;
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
      setError(null);
      setCookbook(null);
      setRecipe(null);
      try {
        if (solo) {
          const found = await getRecipeByShareCode(code);
          if (!found) throw new Error('This shared recipe is unavailable or private.');
          if (!cancelled) setRecipe(found);
          return;
        }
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
  }, [code, slug, solo]);

  useEffect(() => {
    if (!recipe) return;
    if (solo) {
      if (name !== shareNameSegment(recipe.title, 'recipe')) {
        navigate(soloRecipeSharePath({ title: recipe.title, shareId: recipe.shareId || code }), {
          replace: true,
        });
      }
      return;
    }
    if (cookbook && name !== shareNameSegment(cookbook.title)) {
      navigate(recipeSharePath(cookbook, slug), { replace: true });
    }
  }, [cookbook, recipe, name, slug, solo, code, navigate]);

  const backTo = solo ? undefined : cookbook ? cookbookSharePath(cookbook) : `/s/${name}/${code}`;
  const backLabel = solo ? undefined : cookbook?.title || 'Shared cookbook';
  const ownsRecipe = Boolean(user && recipe?.ownerId && recipe.ownerId === user.uid);
  const ownsCookbook = Boolean(user && cookbook && cookbook.ownerId === user.uid);
  const ownerView = solo ? ownsRecipe : ownsCookbook;
  const membershipCookbookId = cookbook?.id || (recipe ? recipeCookbookIds(recipe)[0] : '') || '';

  const handleSave = async (destCookbookId: string, destTitle?: string) => {
    if (!user || !recipe) return;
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
    if (!user || !recipe || !membershipCookbookId) return;
    const updated = await setRecipeCookbooks(user.uid, membershipCookbookId, recipe.id, cookbookIds);
    const nextIds = recipeCookbookIds(updated);
    if (!nextIds.includes(membershipCookbookId)) {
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
        backLabel={backLabel}
      />
    );
  }

  return (
    <div className="mt-6 space-y-6">
      <PageHeader
        backTo={backTo}
        backLabel={backLabel}
        actions={
          user ? (
            <Button
              variant="outline"
              size="icon"
              aria-label={ownerView ? 'Cookbooks' : 'Save a copy'}
              title={ownerView ? 'Cookbooks' : 'Save a copy'}
              onClick={() => setPickerOpen(true)}
            >
              {ownerView ? <Folders /> : <Save />}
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
      {user && ownerView && membershipCookbookId && (
        <CookbookMembershipDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          cookbooks={cookbooks}
          memberIds={recipeCookbookIds(recipe)}
          currentCookbookId={membershipCookbookId}
          loading={cookbooksLoading}
          onSave={handleMembership}
          onCreate={async ({ title, description, icon }) => {
            if (!user) throw new Error('Sign in to create a cookbook.');
            return createCookbook(user.uid, title, description, icon);
          }}
        />
      )}
      {user && !ownerView && (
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
