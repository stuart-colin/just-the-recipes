import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
    <Card className="mt-8">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Add a Recipe to Make</CardTitle>
        <CardDescription className="text-sm text-muted-foreground">
          Bookmark a recipe from anywhere on the web.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-2">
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
          <div className="grid gap-2">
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
            {isProcessing ? 'Adding...' : 'Add to List'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

export default AddRecipeToMakeForm;
