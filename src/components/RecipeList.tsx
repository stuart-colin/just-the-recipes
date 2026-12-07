import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import StarRating from './StarRating';
import { recipeDisplayTitle } from '@/lib/utils';
import type { RecipeSummary } from '@/types';

interface RecipeListProps {
  recipes: RecipeSummary[];
  onRecipeSelect: (recipe: RecipeSummary) => void;
}

const RecipeList = ({ recipes, onRecipeSelect }: RecipeListProps) => {
  const renderedRecipes = recipes.map((recipe) => {
    const displayTitle = recipeDisplayTitle(recipe);
    return (
      <Card
        key={recipe.id}
        className="cursor-pointer hover:shadow-lg transition-shadow gap-0 p-0"
        onClick={() => onRecipeSelect(recipe)}
      >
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
          <CardTitle className="text-xl font-semibold mb-1">{displayTitle}</CardTitle>
          <div className="flex items-center justify-between mb-2">
            {recipe?.author && (
              <CardDescription className="text-sm text-muted-foreground">
                By: {recipe.author}
              </CardDescription>
            )}
            {recipe?.rating &&
              ((Number(recipe.rating.average) > 0) || (Number(recipe.rating.votes) > 0)) && (
                <StarRating average={recipe.rating.average} votes={recipe.rating.votes} />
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
                    className="px-1.5 py-0.5 text-[10px] leading-none bg-secondary text-secondary-foreground rounded-sm"
                  >
                    {category}
                  </span>
                ))}
              </div>
            )}
          </CardFooter>
        )}
      </Card>
    );
  });

  return <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-3">{renderedRecipes}</div>;
};

export default RecipeList;
