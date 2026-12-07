import { useState, useRef, type FormEvent, type ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import RecipeDetail from './RecipeDetail';
import type { RecipeInput } from '@/types';

interface RecipeUploadFormProps {
  onSubmit: (data: RecipeInput) => Promise<boolean>;
}

function isJsonFile(file: File): boolean {
  return file.name.toLowerCase().endsWith('.json') || file.type === 'application/json';
}

const RecipeUploadForm = ({ onSubmit }: RecipeUploadFormProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [previewData, setPreviewData] = useState<RecipeInput | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const readGenerationRef = useRef(0);

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] ?? null;
    readGenerationRef.current += 1;
    const generation = readGenerationRef.current;

    if (!selectedFile) {
      setFile(null);
      setFileName('');
      setPreviewData(null);
      setError('');
      return;
    }

    if (!isJsonFile(selectedFile)) {
      setFile(null);
      setFileName('');
      setPreviewData(null);
      setError('Please select a valid JSON file.');
      return;
    }

    setFile(selectedFile);
    setFileName(selectedFile.name);
    setPreviewData(null);
    setError('');

    const reader = new FileReader();
    reader.onload = (event) => {
      if (generation !== readGenerationRef.current) return;
      try {
        const parsedData = JSON.parse(String(event.target?.result ?? '')) as RecipeInput;
        if (parsedData && (parsedData.title || parsedData.name)) {
          setPreviewData(parsedData);
          setError('');
        } else {
          setPreviewData(null);
          setError(
            'The JSON file does not seem to be a valid recipe format (e.g., missing title).'
          );
        }
      } catch {
        setPreviewData(null);
        setError('Invalid JSON file. Please check the file content and format.');
      }
    };
    reader.readAsText(selectedFile);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!file || !previewData || isSubmitting) {
      if (!file || !previewData) {
        setError('Please select a file and ensure it is parsed correctly for preview.');
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const success = await onSubmit(previewData);
      if (success) {
        setFile(null);
        setFileName('');
        setPreviewData(null);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="recipeFile">Upload Recipe JSON File</Label>
        <Input
          id="recipeFile"
          type="file"
          accept=".json,application/json"
          onChange={handleFileInputChange}
          className="mt-1"
          disabled={isSubmitting}
        />
        {fileName && (
          <p className="text-sm text-muted-foreground mt-1 pt-2">Selected: {fileName}</p>
        )}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {previewData && (
        <div className="mt-3 border-t pt-3">
          <h3 className="text-lg font-semibold mb-3">Recipe Preview</h3>
          <RecipeDetail
            selectedRecipe={{
              ...previewData,
              id: 'preview',
              slug: previewData.slug || 'preview',
            }}
            onClose={null}
          />
        </div>
      )}

      <Button
        type="submit"
        disabled={!file || !previewData || !!error || isSubmitting}
        className="mt-4"
      >
        {isSubmitting ? 'Submitting...' : 'Upload and Submit Recipe'}
      </Button>
    </form>
  );
};

export default RecipeUploadForm;
