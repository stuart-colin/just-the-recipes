import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ClipboardList, Link2, Plus } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useCookbookRecipes } from '@/hooks/useCookbookRecipes';
import { useToMakeListener } from '@/hooks/useToMakeListener';
import { getCookbookById, updateCookbookVisibility } from '@/lib/cookbookService';
import { addToMakeItem, removeToMakeItem } from '@/lib/toMakeService';
import type { Recipe } from '@/types';
import SearchBar from '@/components/SearchBar';
import RecipeList from '@/components/RecipeList';
import AddRecipeToMakeForm from '@/components/AddRecipeToMakeForm';
import RecipesToMakeList from '@/components/RecipesToMakeList';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useEffect } from 'react';
import type { Cookbook } from '@/types';

const AddRecipeDialogContent = lazy(() => import('@/components/AddRecipeDialogContent'));

function filterRecipes(recipes: Recipe[], searchTerm: string): Recipe[] {
  if (!searchTerm) return recipes;
  const term = searchTerm.toLowerCase();
  return recipes.filter((recipe) => {
    if (!recipe) return false;
    const titleMatch = recipe.title?.toLowerCase().includes(term);
    const authorMatch = recipe.author?.toLowerCase().includes(term);

    const ingredientsMatch =
      Array.isArray(recipe.ingredients) &&
      recipe.ingredients.some((section) => {
        if (!section || !Array.isArray(section.items)) return false;
        return section.items.some((ingredient) => {
          if (typeof ingredient === 'string') return ingredient.toLowerCase().includes(term);
          if (ingredient && typeof ingredient.name === 'string') {
            return ingredient.name.toLowerCase().includes(term);
          }
          return false;
        });
      });

    const categoriesMatch =
      Array.isArray(recipe.categories) &&
      recipe.categories.some((category) => typeof category === 'string' && category.toLowerCase().includes(term));

    return Boolean(titleMatch || authorMatch || ingredientsMatch || categoriesMatch);
  });
}

export default function CookbookPage() {
  const { cookbookId = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { recipes, loading, error } = useCookbookRecipes(cookbookId);
  const { items: recipesToMake, loading: loadingToMake, error: toMakeError } = useToMakeListener(user?.uid);

  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [cookbookError, setCookbookError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddRecipeModal, setShowAddRecipeModal] = useState(false);
  const [showToMakeModal, setShowToMakeModal] = useState(false);
  const [isProcessingToMake, setIsProcessingToMake] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const book = await getCookbookById(cookbookId);
        if (cancelled) return;
        if (!book) {
          setCookbookError('Cookbook not found.');
          return;
        }
        if (user && book.ownerId !== user.uid) {
          setCookbookError('You do not own this cookbook.');
          return;
        }
        setCookbook(book);
      } catch (err) {
        if (!cancelled) {
          setCookbookError(err instanceof Error ? err.message : 'Failed to load cookbook');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cookbookId, user]);

  const filteredRecipes = useMemo(() => filterRecipes(recipes, searchTerm), [recipes, searchTerm]);

  const onRecipeSelect = (recipe: Recipe) => {
    if (!recipe.slug) {
      console.error('Recipe missing slug', recipe);
      return;
    }
    navigate(`/book/${cookbookId}/r/${recipe.slug}`);
  };

  const handleAddToMake = async (recipeData: { title: string; source: string }) => {
    if (!user) return;
    setIsProcessingToMake(true);
    try {
      await addToMakeItem(user.uid, recipeData, recipesToMake);
    } finally {
      setIsProcessingToMake(false);
    }
  };

  const handleRemoveToMake = async (id: string) => {
    if (!user) return;
    try {
      await removeToMakeItem(user.uid, id);
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleShare = async () => {
    if (!cookbook) return;
    const next = cookbook.visibility === 'unlisted' ? 'private' : 'unlisted';
    await updateCookbookVisibility(cookbook.id, next);
    setCookbook({ ...cookbook, visibility: next });
    if (next === 'unlisted') {
      const url = `${window.location.origin}/s/${cookbook.shareId}`;
      try {
        await navigator.clipboard.writeText(url);
        setShareMessage('Share link copied to clipboard.');
      } catch {
        setShareMessage(`Share link: ${url}`);
      }
    } else {
      setShareMessage('Cookbook is private again.');
    }
  };

  const copyShareLink = async () => {
    if (!cookbook) return;
    const url = `${window.location.origin}/s/${cookbook.shareId}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareMessage('Share link copied to clipboard.');
    } catch {
      setShareMessage(`Share link: ${url}`);
    }
  };

  if (cookbookError) {
    return (
      <div className="text-center mt-10 space-y-4">
        <p className="text-destructive">{cookbookError}</p>
        <Button asChild variant="outline">
          <Link to="/">Back to cookbooks</Link>
        </Button>
      </div>
    );
  }

  if (!cookbook) {
    return <p className="text-center py-10 text-muted-foreground">Loading cookbook…</p>;
  }

  return (
    <div className="flex flex-col space-y-8 mt-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Button asChild variant="ghost" size="sm" className="mb-1 -ml-2">
            <Link to="/">← All cookbooks</Link>
          </Button>
          <h2 className="text-2xl font-semibold">{cookbook.title}</h2>
          <p className="text-sm text-muted-foreground">
            {cookbook.visibility === 'unlisted' ? 'Unlisted — anyone with the link can view' : 'Private'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void handleToggleShare()}>
            {cookbook.visibility === 'unlisted' ? 'Make private' : 'Share cookbook'}
          </Button>
          {cookbook.visibility === 'unlisted' && (
            <Button variant="outline" size="sm" onClick={() => void copyShareLink()}>
              <Link2 className="h-4 w-4 mr-1" />
              Copy link
            </Button>
          )}
        </div>
      </div>
      {shareMessage && <p className="text-sm text-muted-foreground">{shareMessage}</p>}

      <div className="flex flex-col md:flex-row items-center justify-center gap-4 w-full max-w-xl mx-auto">
        <section className="w-full md:flex-grow">
          <SearchBar searchTerm={searchTerm} onSearchChange={setSearchTerm} />
        </section>
        <div className="flex gap-2">
          <Dialog open={showToMakeModal} onOpenChange={setShowToMakeModal}>
            <DialogTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Open Recipes to Make list">
                <ClipboardList className="h-5 w-5" />
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Recipes to Make</DialogTitle>
              </DialogHeader>
              <AddRecipeToMakeForm onAddRecipe={handleAddToMake} isProcessing={isProcessingToMake} />
              {loadingToMake && <p className="text-center py-4">Loading list…</p>}
              {toMakeError && <p className="text-center text-destructive py-4">{toMakeError}</p>}
              {!loadingToMake && !toMakeError && recipesToMake.length === 0 && (
                <p className="text-center text-muted-foreground py-4">Your &quot;Recipes to Make&quot; list is empty.</p>
              )}
              {!loadingToMake && !toMakeError && recipesToMake.length > 0 && (
                <RecipesToMakeList recipesToMake={recipesToMake} onRemoveRecipe={handleRemoveToMake} />
              )}
            </DialogContent>
          </Dialog>

          <Dialog open={showAddRecipeModal} onOpenChange={setShowAddRecipeModal}>
            <DialogTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Add new recipe">
                <Plus className="h-5 w-5" />
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg md:max-w-xl lg:max-w-7xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add New Recipe</DialogTitle>
              </DialogHeader>
              <Suspense fallback={<p>Loading form…</p>}>
                <AddRecipeDialogContent
                  cookbookId={cookbookId}
                  onClose={() => setShowAddRecipeModal(false)}
                />
              </Suspense>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {loading && (
        <div className="text-center py-10">
          <p>Loading your delicious recipes…</p>
        </div>
      )}

      {!loading && error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded text-center" role="alert">
          <strong className="font-bold">Oops! Something went wrong.</strong>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && (
        filteredRecipes.length > 0 ? (
          <RecipeList onRecipeSelect={onRecipeSelect} recipes={filteredRecipes} />
        ) : (
          <div className="text-center py-10 text-muted-foreground">
            {searchTerm ? 'No recipes match your search.' : 'No recipes yet. Why not add one?'}
          </div>
        )
      )}
    </div>
  );
}
