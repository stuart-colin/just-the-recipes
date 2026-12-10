import { Button } from '@/components/ui/button';
import { RotateCcw, Plus, Minus } from 'lucide-react';

interface RecipeMetaDetailsProps {
  prep_time?: string | null;
  cook_time?: string | null;
  total_time?: string | null;
  inactive_time?: string | null;
  serving_size?: string | null;
  calories_per_serving?: string | number | null;
  initialServingsFromRecipe?: string | number | null;
  adjustedServings: number;
  originalServings: number;
  onDecrementServings: () => void;
  onIncrementServings: () => void;
  onResetServings: () => void;
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="text-sm">
      <span className="font-semibold text-muted-foreground">{label}: </span>
      <span>{children}</span>
    </div>
  );
}

const RecipeMetaDetails = ({
  prep_time,
  cook_time,
  total_time,
  inactive_time,
  serving_size,
  calories_per_serving,
  initialServingsFromRecipe,
  adjustedServings,
  originalServings,
  onDecrementServings,
  onIncrementServings,
  onResetServings,
}: RecipeMetaDetailsProps) => {
  if (
    !prep_time &&
    !cook_time &&
    !total_time &&
    !inactive_time &&
    !serving_size &&
    (calories_per_serving == null || calories_per_serving === '') &&
    !initialServingsFromRecipe
  ) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-2 mb-6 pb-4 border-b">
      {initialServingsFromRecipe != null && initialServingsFromRecipe !== '' && (
        <div className="text-sm flex items-center gap-2">
          <span className="font-semibold text-muted-foreground">Servings: </span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onDecrementServings}
            disabled={adjustedServings <= 1}
            aria-label="Decrease servings"
            title="Decrease servings"
          >
            <Minus />
          </Button>
          <span className="min-w-[2ch] text-center font-medium">{adjustedServings}</span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onIncrementServings}
            aria-label="Increase servings"
            title="Increase servings"
          >
            <Plus />
          </Button>
          {adjustedServings !== originalServings && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onResetServings}
              aria-label="Reset servings"
              title="Reset servings"
            >
              <RotateCcw />
            </Button>
          )}
        </div>
      )}
      {serving_size && <MetaRow label="Serving Size">{serving_size}</MetaRow>}
      {calories_per_serving != null && calories_per_serving !== '' && (
        <MetaRow label="Calories/Serving">{calories_per_serving}</MetaRow>
      )}
      {prep_time && <MetaRow label="Prep Time">{prep_time}</MetaRow>}
      {cook_time && <MetaRow label="Cook Time">{cook_time}</MetaRow>}
      {inactive_time && <MetaRow label="Inactive Time">{inactive_time}</MetaRow>}
      {total_time && <MetaRow label="Total Time">{total_time}</MetaRow>}
    </div>
  );
};

export default RecipeMetaDetails;
