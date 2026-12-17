import { useState, type FormEvent } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { fetchImportedRecipe } from '@/lib/importRecipeUrl';
import { importCodeFromError, messageForImportCode } from '@/lib/importRecipeMessages';
import { isAllowedHttpUrl } from '@/lib/utils';
import type { RecipeInput } from '@/types';
import RecipeManualForm from './RecipeManualForm';

interface RecipeUrlImportFormProps {
  onSubmit: (data: RecipeInput) => Promise<boolean>;
  jsonUpload?: boolean;
}

const RecipeUrlImportForm = ({ onSubmit, jsonUpload = false }: RecipeUrlImportFormProps) => {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [previewData, setPreviewData] = useState<RecipeInput | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const [isImporting, setIsImporting] = useState(false);

  const handleImport = async (event: FormEvent) => {
    event.preventDefault();
    if (isImporting) return;

    const trimmed = url.trim();
    setPreviewData(null);
    setError('');

    if (!isAllowedHttpUrl(trimmed)) {
      setError(messageForImportCode('invalid-url', { jsonUpload }));
      return;
    }

    setIsImporting(true);
    try {
      const recipe = await fetchImportedRecipe(trimmed);
      setPreviewData(recipe);
      setPreviewKey((key) => key + 1);
    } catch (importError) {
      console.error('Recipe import failed', importError);
      setError(messageForImportCode(importCodeFromError(importError), { jsonUpload }));
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-4">
    <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600/80" aria-hidden="true" />
      <span>Some sites protect their pages, so an import may not work.</span>
    </p>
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
          disabled={isImporting}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" disabled={isImporting}>
        {isImporting ? 'Importing…' : 'Import'}
      </Button>
    </form>

      {previewData && (
        <div className="mt-3 space-y-4 border-t pt-3">
          <h3 className="text-lg font-semibold">Review before adding</h3>
          <RecipeManualForm
            key={previewKey}
            initialRecipe={previewData}
            onSubmit={onSubmit}
            submitLabel="Add recipe"
            resetOnSuccess={false}
          />
        </div>
      )}
    </div>
  );
};

export default RecipeUrlImportForm;
