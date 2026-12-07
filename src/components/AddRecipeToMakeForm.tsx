import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isAllowedHttpUrl } from '@/lib/utils';

interface AddRecipeToMakeFormProps {
  onAddRecipe: (recipe: { title: string; source: string }) => Promise<void>;
  isProcessing?: boolean;
}

const AddRecipeToMakeForm = ({ onAddRecipe, isProcessing }: AddRecipeToMakeFormProps) => {
  const [recipeName, setRecipeName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isProcessing) return;

    setError('');

    if (!recipeName.trim() || !sourceUrl.trim()) {
      setError('Please enter both a recipe name and a source URL.');
      return;
    }

    if (!isAllowedHttpUrl(sourceUrl.trim())) {
      setError('Please enter a valid http(s) URL for the source.');
      return;
    }

    try {
      await onAddRecipe({ title: recipeName.trim(), source: sourceUrl.trim() });
      setRecipeName('');
      setSourceUrl('');
    } catch (addError) {
      console.error('Error adding recipe:', addError);
      setError(addError instanceof Error ? addError.message : 'Failed to add recipe. Please try again.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="recipeName">Recipe Name</Label>
        <Input
          id="recipeName"
          type="text"
          value={recipeName}
          onChange={(e) => setRecipeName(e.target.value)}
          required
          disabled={isProcessing}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="sourceUrl">Source URL</Label>
        <Input
          id="sourceUrl"
          type="url"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          required
          disabled={isProcessing}
        />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={isProcessing}>
        {isProcessing ? 'Adding…' : 'Add to List'}
      </Button>
    </form>
  );
};

export default AddRecipeToMakeForm;
