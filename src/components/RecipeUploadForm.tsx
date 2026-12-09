import { useState, useRef, type ChangeEvent } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import RecipeManualForm from './RecipeManualForm';
import { recipeFromUpload } from '@/lib/recipeUpload';
import type { RecipeInput } from '@/types';

interface RecipeUploadFormProps {
  onSubmit: (data: RecipeInput) => Promise<boolean>;
}

function isJsonFile(file: File): boolean {
  return file.name.toLowerCase().endsWith('.json') || file.type === 'application/json';
}

const RecipeUploadForm = ({ onSubmit }: RecipeUploadFormProps) => {
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [previewData, setPreviewData] = useState<RecipeInput | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const [skippedFields, setSkippedFields] = useState<string[]>([]);
  const readGenerationRef = useRef(0);

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] ?? null;
    readGenerationRef.current += 1;
    const generation = readGenerationRef.current;

    if (!selectedFile) {
      setFileName('');
      setPreviewData(null);
      setError('');
      return;
    }

    if (!isJsonFile(selectedFile)) {
      setFileName('');
      setPreviewData(null);
      setError('Please select a valid JSON file.');
      return;
    }

    setFileName(selectedFile.name);
    setPreviewData(null);
    setError('');
    setSkippedFields([]);

    const reader = new FileReader();
    reader.onload = (event) => {
      if (generation !== readGenerationRef.current) return;
      try {
        const upload = recipeFromUpload(JSON.parse(String(event.target?.result ?? '')));
        if (upload) {
          setPreviewData(upload.recipe);
          setPreviewKey(generation);
          setError('');
          setSkippedFields(upload.skipped);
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

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="recipeFile">Upload Recipe JSON File</Label>
        <Input
          id="recipeFile"
          type="file"
          accept=".json,application/json"
          onChange={handleFileInputChange}
        />
        {fileName && (
          <p className="text-sm text-muted-foreground mt-1 pt-2">Selected: {fileName}</p>
        )}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {previewData && (
        <div className="mt-3 space-y-4 border-t pt-3">
          <h3 className="mb-3 text-lg font-semibold">Review before adding</h3>
          {skippedFields.length > 0 && (
            <p className="text-sm text-muted-foreground" role="status">
              Some fields had an unexpected format and were left out: {skippedFields.join(', ')}.
            </p>
          )}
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

export default RecipeUploadForm;
