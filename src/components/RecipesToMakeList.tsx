import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { isAllowedHttpUrl } from '@/lib/utils';
import type { ToMakeRecipeItem } from '@/types';

interface RecipesToMakeListProps {
  recipesToMake: ToMakeRecipeItem[];
  onRemoveRecipe: (id: string) => void;
}

const RecipesToMakeList = ({ recipesToMake, onRemoveRecipe }: RecipesToMakeListProps) => {
  if (!recipesToMake || recipesToMake.length === 0) {
    return null;
  }

  return (
    <Card className="mt-8">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Recipes to Make</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2">
          {recipesToMake.map((recipe, index) => {
            const title = recipe.title || recipe.name || 'Untitled Recipe';
            const sourceOk = isAllowedHttpUrl(recipe.source);
            return (
              <li
                key={recipe.id || `${title}-${index}`}
                className="flex justify-between items-center p-2 rounded hover:bg-muted/50"
              >
                {sourceOk ? (
                  <a
                    href={recipe.source}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline text-sm truncate"
                    title={title}
                  >
                    {title}
                  </a>
                ) : (
                  <span className="text-sm truncate" title={title}>
                    {title}
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-destructive flex-shrink-0"
                  onClick={() => onRemoveRecipe(recipe.id)}
                  aria-label={`Remove ${title} from list`}
                >
                  <X className="h-4 w-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
};

export default RecipesToMakeList;
