import { useEffect, useRef, useState, type FormEvent } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { EMPTY_RECIPE_TEXT, recipeFromPasteSections } from '@/lib/parseRecipeText';
import type { RecipeInput } from '@/types';
import RecipeManualForm from './RecipeManualForm';

interface RecipePasteFormProps {
  onSubmit: (data: RecipeInput) => Promise<boolean>;
}

function PasteBetaNote() {
  return (
    <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600/80" aria-hidden="true" />
      <span>Beta. Organizing a paste can miss or mix up details.</span>
    </p>
  );
}

const RecipePasteForm = ({ onSubmit }: RecipePasteFormProps) => {
  const [details, setDetails] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [steps, setSteps] = useState('');
  const [error, setError] = useState('');
  const [previewData, setPreviewData] = useState<RecipeInput | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroller = rootRef.current?.closest('[data-slot="dialog-content"]');
    if (scroller instanceof HTMLElement) scroller.scrollTop = 0;
  }, [previewData]);

  const clearPreview = () => {
    setPreviewData(null);
    setError('');
  };

  const handleOrganize = (event: FormEvent) => {
    event.preventDefault();
    setPreviewData(null);
    setError('');

    try {
      const recipe = recipeFromPasteSections({ details, ingredients, steps });
      setPreviewData(recipe);
      setPreviewKey((key) => key + 1);
    } catch (organizeError) {
      setError(organizeError instanceof Error ? organizeError.message : EMPTY_RECIPE_TEXT);
    }
  };

  if (previewData) {
    return (
      <div ref={rootRef} className="space-y-4">
        <PasteBetaNote />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Review before adding</h3>
          <Button type="button" variant="outline" onClick={() => setPreviewData(null)}>
            Edit paste
          </Button>
        </div>
        <RecipeManualForm
          key={previewKey}
          initialRecipe={previewData}
          onSubmit={onSubmit}
          submitLabel="Add recipe"
          resetOnSuccess={false}
          onCancel={() => setPreviewData(null)}
          cancelLabel="Edit paste"
        />
      </div>
    );
  }

  return (
    <div ref={rootRef} className="space-y-4">
      <PasteBetaNote />
      <form onSubmit={handleOrganize} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="recipeDetails">Title and details</Label>
          <Textarea
            id="recipeDetails"
            value={details}
            onChange={(event) => {
              setDetails(event.target.value);
              clearPreview();
            }}
            placeholder={'BLT Dip\nBy J. Kenji López-Alt\nServes 8\nPrep time: 10 minutes'}
            rows={5}
            className="min-h-28"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="recipeIngredients">Ingredients</Label>
          <Textarea
            id="recipeIngredients"
            value={ingredients}
            onChange={(event) => {
              setIngredients(event.target.value);
              clearPreview();
            }}
            placeholder={'1 cup mayonnaise\n1/2 cup onion, diced'}
            rows={6}
            className="min-h-32"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="recipeSteps">Directions and Notes</Label>
          <Textarea
            id="recipeSteps"
            value={steps}
            onChange={(event) => {
              setSteps(event.target.value);
              clearPreview();
            }}
            placeholder={'1. Stir everything together.\n2. Chill for an hour.'}
            rows={6}
            className="min-h-32"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" disabled={!ingredients.trim() && !steps.trim()}>
          Organize
        </Button>
      </form>
    </div>
  );
};

export default RecipePasteForm;
