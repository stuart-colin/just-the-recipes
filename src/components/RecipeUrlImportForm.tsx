import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { fetchImportedRecipe } from '@/lib/importRecipeUrl';
import { importCodeFromError, messageForImportCode } from '@/lib/importRecipeMessages';
import { isAllowedHttpUrl } from '@/lib/utils';
import type { RecipeInput } from '@/types';
import RecipeDetail from './RecipeDetail';

interface RecipeUrlImportFormProps {
  onSubmit: (data: RecipeInput) => Promise<boolean>;
}

const RecipeUrlImportForm = ({ onSubmit }: RecipeUrlImportFormProps) => {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [previewData, setPreviewData] = useState<RecipeInput | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleImport = async (event: FormEvent) => {
    event.preventDefault();
    if (isImporting || isSubmitting) return;

    const trimmed = url.trim();
    setPreviewData(null);
    setError('');

    if (!isAllowedHttpUrl(trimmed)) {
      setError(messageForImportCode('invalid-url'));
      return;
    }

    setIsImporting(true);
    try {
      const recipe = await fetchImportedRecipe(trimmed);
      setPreviewData(recipe);
    } catch (importError) {
      console.error('Recipe import failed', importError);
      setError(messageForImportCode(importCodeFromError(importError)));
    } finally {
      setIsImporting(false);
    }
  };

  const handleAdd = async () => {
    if (!previewData || isSubmitting || isImporting) return;
    setIsSubmitting(true);
    setError('');
    try {
      const success = await onSubmit(previewData);
      if (success) {
        setUrl('');
        setPreviewData(null);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleImport} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="recipeUrl">Recipe URL</Label>
        <Input
          id="recipeUrl"
          type="url"
          inputMode="url"
          placeholder="https://example.com/recipe"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            setPreviewData(null);
            setError('');
          }}
          disabled={isImporting || isSubmitting}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" disabled={isImporting || isSubmitting}>
        {isImporting ? 'Importing…' : 'Import'}
      </Button>

      {previewData && (
        <div className="mt-3 border-t pt-3 space-y-4">
          <h3 className="text-lg font-semibold">Recipe Preview</h3>
          <RecipeDetail
            selectedRecipe={{
              ...previewData,
              id: 'preview',
              slug: previewData.slug || 'preview',
            }}
            onClose={null}
          />
          <Button type="button" onClick={handleAdd} disabled={isSubmitting}>
            {isSubmitting ? 'Submitting…' : 'Add recipe'}
          </Button>
        </div>
      )}
    </form>
  );
};

export default RecipeUrlImportForm;
