import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/ui/button';
import RecipeUploadForm from './RecipeUploadForm';
import RecipeManualForm from './RecipeManualForm';
import RecipePasteForm from './RecipePasteForm';
import RecipeUrlImportForm from './RecipeUrlImportForm';
import { addRecipeToCookbook } from '@/lib/recipeService';
import { canUploadRecipeJson } from '@/lib/recipeJsonAccess';
import type { RecipeInput } from '@/types';

interface AddRecipeDialogContentProps {
  ownerId: string;
  cookbookId: string;
  onClose: () => void;
}

const AddRecipeDialogContent = ({ ownerId, cookbookId, onClose }: AddRecipeDialogContentProps) => {
  const { user } = useAuth();
  const [allowJson, setAllowJson] = useState(false);
  const [activeView, setActiveView] = useState<'url' | 'paste' | 'upload' | 'manual'>('url');
  const [submissionStatus, setSubmissionStatus] = useState<{
    message: string;
    type: '' | 'success' | 'error';
  }>({ message: '', type: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void canUploadRecipeJson(user).then((allowed) => {
      if (!cancelled) setAllowJson(allowed);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!allowJson && activeView === 'upload') setActiveView('url');
  }, [allowJson, activeView]);

  const handleRecipeSubmit = async (recipeData: RecipeInput): Promise<boolean> => {
    if (isSubmitting) return false;
    setSubmissionStatus({ message: '', type: '' });
    setIsSubmitting(true);
    try {
      await addRecipeToCookbook(ownerId, cookbookId, recipeData);
      setSubmissionStatus({ message: 'Recipe submitted successfully!', type: 'success' });
      onClose();
      return true;
    } catch (error) {
      console.error('Error submitting recipe:', error);
      setSubmissionStatus({
        message: error instanceof Error ? error.message : 'An error occurred.',
        type: 'error',
      });
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 mb-4">
        <Button
          variant={activeView === 'url' ? 'default' : 'outline'}
          onClick={() => setActiveView('url')}
          disabled={isSubmitting}
        >
          From URL
        </Button>
        <Button
          variant={activeView === 'paste' ? 'default' : 'outline'}
          onClick={() => setActiveView('paste')}
          disabled={isSubmitting}
        >
          Paste text
        </Button>
        {allowJson && (
          <Button
            variant={activeView === 'upload' ? 'default' : 'outline'}
            onClick={() => setActiveView('upload')}
            disabled={isSubmitting}
          >
            Upload JSON
          </Button>
        )}
        <Button
          variant={activeView === 'manual' ? 'default' : 'outline'}
          onClick={() => setActiveView('manual')}
          disabled={isSubmitting}
        >
          Enter Manually
        </Button>
      </div>

      {submissionStatus.message && (
        <p
          role="alert"
          className={`text-sm p-2 rounded border ${
            submissionStatus.type === 'success'
              ? 'border-success/40 bg-success/15 text-success-foreground'
              : 'border-destructive/30 bg-destructive/10 text-destructive'
          }`}
        >
          {submissionStatus.message}
        </p>
      )}

      {activeView === 'url' && (
        <RecipeUrlImportForm onSubmit={handleRecipeSubmit} jsonUpload={allowJson} />
      )}
      {activeView === 'paste' && <RecipePasteForm onSubmit={handleRecipeSubmit} />}
      {allowJson && activeView === 'upload' && <RecipeUploadForm onSubmit={handleRecipeSubmit} />}
      {activeView === 'manual' && <RecipeManualForm onSubmit={handleRecipeSubmit} />}
    </div>
  );
};

export default AddRecipeDialogContent;
