import { Link } from 'react-router-dom';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Bookmark } from 'lucide-react';
import { formatRelativeCooked, recipeDisplayTitle } from '@/lib/utils';
import type { RecipeSummary } from '@/types';

interface RecipeListProps {
  recipes: RecipeSummary[];
  recipeHref: (recipe: RecipeSummary) => string;
  /** Owner cookbook list shows cook journal badges; share views hide them. */
  showCookMeta?: boolean;
}

const RecipeList = ({ recipes, recipeHref, showCookMeta = true }: RecipeListProps) => {
  const renderedRecipes = recipes.map((recipe) => {
    const displayTitle = recipeDisplayTitle(recipe);
    const timesCooked = typeof recipe.timesCooked === 'number' ? recipe.timesCooked : 0;
    const href = recipeHref(recipe);

    return (
      <Link
        key={recipe.id}
        to={href}
        className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Card className="hover:shadow-md transition-shadow gap-0 p-0 h-full">
          <CardHeader className="p-0">
            {recipe?.images?.main && (
              <img
                alt={displayTitle}
                src={recipe.images.main}
                loading="lazy"
                width={400}
                height={144}
                className="w-full h-36 object-cover rounded-t-lg"
              />
            )}
          </CardHeader>
          <CardContent className="p-3">
            <div className="flex items-start justify-between gap-2 mb-1">
              <CardTitle className="text-xl font-semibold">{displayTitle}</CardTitle>
              {showCookMeta && recipe.onTopShelf && (
                <Bookmark className="size-4 shrink-0 mt-1 fill-current" aria-label="Top Shelf" />
              )}
            </div>
            <div className="flex items-center justify-between mb-2 gap-2">
              {recipe?.author ? (
                <CardDescription className="text-sm text-muted-foreground">
                  By: {recipe.author}
                </CardDescription>
              ) : (
                <span />
              )}
              {showCookMeta && (
                <span className="text-xs text-muted-foreground shrink-0">
                  {timesCooked > 0
                    ? `×${timesCooked} · ${formatRelativeCooked(recipe.lastCookedAt)}`
                    : 'Never cooked'}
                </span>
              )}
            </div>
            {recipe?.description && (
              <p className="text-sm text-muted-foreground line-clamp-3 mb-3">{recipe.description}</p>
            )}
          </CardContent>
          {(recipe?.prep_time ||
            recipe?.cook_time ||
            recipe?.total_time ||
            (recipe.categories && recipe.categories.length > 0)) && (
            <CardFooter className="p-3 pt-0 text-xs flex flex-col items-start">
              {(recipe?.prep_time || recipe?.cook_time || recipe?.total_time) && (
                <div className="text-muted-foreground mb-3">
                  <span>
                    {recipe?.prep_time && `Prep: ${recipe.prep_time}`}
                    {recipe?.cook_time && `${recipe?.prep_time ? ' | ' : ''}Cook: ${recipe.cook_time}`}
                    {recipe?.total_time &&
                      `${recipe?.prep_time || recipe?.cook_time ? ' | ' : ''}Total: ${recipe.total_time}`}
                  </span>
                </div>
              )}
              {recipe.categories && recipe.categories.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {recipe.categories.map((category) => (
                    <span
                      key={category}
                      className="px-1.5 py-0.5 text-xs leading-none bg-secondary text-secondary-foreground rounded-sm"
                    >
                      {category}
                    </span>
                  ))}
                </div>
              )}
            </CardFooter>
          )}
        </Card>
      </Link>
    );
  });

  return <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-3">{renderedRecipes}</div>;
};

export default RecipeList;
