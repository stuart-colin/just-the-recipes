import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import StarRating from './StarRating';
import RecipeMetaDetails from './RecipeMetaDetails';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  formatQuantity,
  parseServings,
  isAllowedHttpUrl,
  recipeDisplayTitle,
} from '@/lib/utils';
import type { Recipe, IngredientItem } from '@/types';

interface RecipeDetailProps {
  selectedRecipe: Recipe | null | undefined;
  onClose?: (() => void) | null;
  readOnly?: boolean;
}

type WakeLockSentinelLike = {
  release: () => Promise<void>;
  addEventListener: (type: string, listener: () => void) => void;
};

const RecipeDetail = ({ selectedRecipe, onClose, readOnly: _readOnly }: RecipeDetailProps) => {
  const navigate = useNavigate();

  const originalServings = parseServings(selectedRecipe?.servings);
  const [adjustedServings, setAdjustedServings] = useState(originalServings);
  const [cookModeUserIntent, setCookModeUserIntent] = useState(false);
  const [isWakeLockApiSupported, setIsWakeLockApiSupported] = useState(false);

  const cookModeIntentRef = useRef(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    cookModeIntentRef.current = cookModeUserIntent;
  }, [cookModeUserIntent]);

  useEffect(() => {
    if (selectedRecipe?.id) {
      setAdjustedServings(parseServings(selectedRecipe.servings));
    }
  }, [selectedRecipe?.id, selectedRecipe?.servings]);

  useEffect(() => {
    setIsWakeLockApiSupported(typeof navigator !== 'undefined' && 'wakeLock' in navigator);
  }, []);

  useEffect(() => {
    const acquireLock = async () => {
      if (
        !isWakeLockApiSupported ||
        !cookModeIntentRef.current ||
        document.visibilityState !== 'visible' ||
        wakeLockRef.current
      ) {
        return;
      }
      try {
        const wakeLockApi = (navigator as Navigator & {
          wakeLock: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
        }).wakeLock;
        const newLock = await wakeLockApi.request('screen');
        if (!cookModeIntentRef.current) {
          await newLock.release().catch(() => {});
          return;
        }
        newLock.addEventListener('release', () => {
          wakeLockRef.current = null;
        });
        wakeLockRef.current = newLock;
      } catch {
        setCookModeUserIntent(false);
        wakeLockRef.current = null;
      }
    };

    if (cookModeUserIntent && document.visibilityState === 'visible' && !wakeLockRef.current) {
      void acquireLock();
    }

    const handleVisibilityChange = () => {
      if (cookModeIntentRef.current && document.visibilityState === 'visible' && !wakeLockRef.current) {
        void acquireLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [cookModeUserIntent, isWakeLockApiSupported]);

  const handleDecrementServings = () => {
    setAdjustedServings((prev) => Math.max(1, prev - 1));
  };

  const handleIncrementServings = () => {
    setAdjustedServings((prev) => Math.max(1, prev + 1));
  };

  const handleResetServings = () => {
    setAdjustedServings(originalServings);
  };

  const handleCookModeToggle = (checked: boolean) => {
    setCookModeUserIntent(checked);
    cookModeIntentRef.current = checked;
    if (!checked && wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  };

  const handleCloseButtonClick = () => {
    if (typeof onClose === 'function') {
      onClose();
    } else {
      navigate(-1);
    }
  };

  const formatListItemContent = (item: IngredientItem | string | Record<string, unknown>, isIngredientList: boolean) => {
    if (typeof item === 'object' && item !== null) {
      const obj = item as IngredientItem & { text?: string };
      if (obj.name && typeof obj.quantity !== 'undefined') {
        let currentQuantity = obj.quantity;
        if (
          isIngredientList &&
          originalServings > 0 &&
          typeof obj.quantity === 'number'
        ) {
          const scalingFactor = adjustedServings / originalServings;
          currentQuantity = obj.quantity * scalingFactor;
        }

        const parts: string[] = [];
        if (currentQuantity != null && currentQuantity !== '') {
          parts.push(formatQuantity(currentQuantity));
        }
        if (obj.unit) parts.push(obj.unit);
        parts.push(obj.name);
        let content = parts.join(' ').replace(/\s+/g, ' ').trim();
        if (obj.description) {
          content = `${content}, ${obj.description}`;
        }
        return content;
      }
      if (obj.text && typeof obj.text === 'string') {
        return obj.text;
      }
      if (obj.name && typeof obj.name === 'string') {
        return obj.name;
      }
      return JSON.stringify(item);
    }
    if (typeof item === 'string') {
      return item;
    }
    return 'Invalid item data';
  };

  const renderGroupedList = (
    sections: Recipe['ingredients'] | Recipe['instructions'],
    listType: 'ul' | 'ol',
    groupKeyPrefix: string
  ) => {
    if (!Array.isArray(sections) || sections.length === 0) {
      return <p>Information not available.</p>;
    }
    const isIngredientList = groupKeyPrefix === 'ingredient';

    return sections.map((section, sectionIndex) => {
      const componentName = section.title || '';
      const itemList =
        'steps' in section
          ? section.steps
          : 'items' in section
            ? section.items
            : undefined;

      if (!Array.isArray(itemList)) {
        return null;
      }

      const listItems = itemList.map((item, index) => (
        <li key={`${groupKeyPrefix}-${sectionIndex}-item-${index}`}>
          {formatListItemContent(item as IngredientItem | string, isIngredientList)}
        </li>
      ));

      return (
        <div key={`${groupKeyPrefix}-${sectionIndex}`} className="mb-4">
          {componentName && <h4 className="text-md font-semibold mb-1">{componentName}</h4>}
          {listType === 'ul' ? (
            <ul className="list-disc list-inside space-y-1">{listItems}</ul>
          ) : (
            <ol className="list-decimal list-inside space-y-1">{listItems}</ol>
          )}
        </div>
      );
    });
  };

  if (!selectedRecipe) {
    return <div></div>;
  }

  const {
    author,
    rating,
    images,
    ingredients,
    instructions,
    source,
    prep_time,
    cook_time,
    total_time,
    inactive_time,
    serving_size,
    calories_per_serving,
    servings: initialServingsFromRecipe,
    notes,
    description,
    categories,
  } = selectedRecipe;

  const displayTitle = recipeDisplayTitle(selectedRecipe);
  const renderedIngredients = renderGroupedList(ingredients, 'ul', 'ingredient');
  const renderedInstructions = renderGroupedList(instructions, 'ol', 'instruction');
  const mainImage = images?.main;
  const secondaryImages =
    images?.gallery && Array.isArray(images.gallery)
      ? images.gallery
          .filter((url) => typeof url === 'string' && url.trim() !== '')
          .map((url, index) => ({ key: `gallery-${index}`, url }))
      : [];

  const sourceOk = source ? isAllowedHttpUrl(source) : false;

  return (
    <Card className="w-full relative">
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-4 right-4 h-8 w-8 z-10"
        onClick={handleCloseButtonClick}
        aria-label="Close recipe details or go back"
      >
        <X className="h-5 w-5" />
      </Button>
      <CardHeader>
        <CardTitle className="text-3xl font-bold">{displayTitle}</CardTitle>
        {description && (
          <CardDescription className="text-base mt-1">{description}</CardDescription>
        )}
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            {rating && <StarRating average={rating.average} votes={rating.votes} />}
            {author && (
              <CardDescription className="text-lg ml-2">By: {author}</CardDescription>
            )}
          </div>
          {isWakeLockApiSupported && (
            <div className="flex items-center space-x-2 mt-2 md:mt-0">
              <Switch
                id="cook-mode-toggle"
                checked={cookModeUserIntent}
                onCheckedChange={handleCookModeToggle}
                aria-label="Toggle Cook Mode"
              />
              <Label htmlFor="cook-mode-toggle" className="text-sm font-normal text-muted-foreground">
                Cook Mode
              </Label>
            </div>
          )}
        </div>
        {categories && categories.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {categories.map((category) => (
              <span
                key={category}
                className="px-1.5 py-0.5 text-[10px] leading-none bg-secondary text-secondary-foreground rounded-sm"
              >
                {category}
              </span>
            ))}
          </div>
        )}
      </CardHeader>
      <CardContent>
        <RecipeMetaDetails
          prep_time={prep_time}
          cook_time={cook_time}
          total_time={total_time}
          inactive_time={inactive_time}
          serving_size={serving_size}
          calories_per_serving={calories_per_serving}
          initialServingsFromRecipe={initialServingsFromRecipe}
          adjustedServings={adjustedServings}
          originalServings={originalServings}
          onDecrementServings={handleDecrementServings}
          onIncrementServings={handleIncrementServings}
          onResetServings={handleResetServings}
        />

        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-1 flex flex-col gap-4">
            {mainImage && (
              <img
                alt={displayTitle}
                src={mainImage}
                loading="lazy"
                className="w-full h-auto rounded-lg object-cover aspect-square"
              />
            )}
            {secondaryImages.map(({ key, url }) => (
              <img
                key={key}
                alt={`${displayTitle} - ${key} image`}
                src={url}
                loading="lazy"
                className="w-full h-auto rounded-lg object-cover"
              />
            ))}
          </div>
          <div className="md:col-span-2 grid gap-6">
            <div>
              <h3 className="text-xl font-semibold mb-2">Ingredients</h3>
              {renderedIngredients}
            </div>
            <div>
              <h3 className="text-xl font-semibold mb-2">Preparation</h3>
              {renderedInstructions}
            </div>
            {notes && notes.length > 0 && (
              <div className="mt-4 pt-4 border-t">
                <h4 className="text-md font-semibold mb-1">Notes</h4>
                <ul className="list-disc list-inside space-y-1 text-sm">
                  {notes.map((note, index) => (
                    <li key={`note-${index}`}>{note}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </CardContent>
      <CardFooter className="text-sm text-muted-foreground justify-end">
        {source ? (
          <>
            This recipe was originally found{' '}
            {sourceOk ? (
              <a
                href={source}
                className="text-primary hover:underline ml-1"
                target="_blank"
                rel="noopener noreferrer"
              >
                here
              </a>
            ) : (
              <span className="ml-1">here</span>
            )}
            .
          </>
        ) : (
          'Source information not available.'
        )}
      </CardFooter>
    </Card>
  );
};

export default RecipeDetail;
