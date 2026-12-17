import { useEffect, useState, useReducer, type FormEvent, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PlusCircle, XCircle } from 'lucide-react';
import { useDynamicList } from '@/hooks/useDynamicList';
import { canAddGroupTitle, findDuplicateGroupTitle } from '@/lib/namedGroups';
import { parseIngredientLine } from '@/lib/parseIngredientLine';
import { formStateToRecipeInput, recipeInputToFormState } from '@/lib/recipeFormState';
import {
  createInitialRecipeState,
  recipeReducer,
  type IngredientGroupForm,
  type InstructionGroupForm,
  type RecipeFormState,
} from '@/lib/recipeFormReducer';
import { isAllowedHttpUrl } from '@/lib/utils';
import InlineEditable from './InlineEditable';
import RecipeSectionGroup from './RecipeSectionGroup';
import type { RecipeInput } from '@/types';

interface RecipeManualFormProps {
  onSubmit: (data: RecipeInput) => Promise<boolean>;
  initialRecipe?: RecipeInput;
  submitLabel?: string;
  resetOnSuccess?: boolean;
  onCancel?: () => void;
  cancelLabel?: string;
  onDelete?: () => void;
  deleteLabel?: string;
}

function RecipePhoto({ url, alt }: { url: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [url]);
  if (!url || failed) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-muted p-2 text-center text-xs text-muted-foreground">
        Photo unavailable
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      className="aspect-square w-full rounded-lg object-cover"
      onError={() => setFailed(true)}
    />
  );
}

const RecipeManualForm = ({
  onSubmit,
  initialRecipe,
  submitLabel = 'Submit Recipe',
  resetOnSuccess = true,
  onCancel,
  cancelLabel = 'Cancel',
  onDelete,
  deleteLabel = 'Delete recipe',
}: RecipeManualFormProps) => {
  const [seed] = useState<RecipeFormState>(() =>
    initialRecipe ? recipeInputToFormState(initialRecipe) : createInitialRecipeState()
  );
  const [recipeData, dispatch] = useReducer(recipeReducer, seed);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    list: categories,
    newItem: newCategory,
    setNewItem: setNewCategory,
    addItem: addCategory,
    flushPending: flushCategories,
    removeItem: removeCategory,
    updateList: updateCategoriesList,
  } = useDynamicList(seed.categories);
  const {
    list: galleryImages,
    newItem: newGalleryImage,
    setNewItem: setNewGalleryImage,
    addItem: addGalleryImage,
    flushPending: flushGallery,
    removeItem: removeGalleryImage,
    updateList: updateGalleryImagesList,
  } = useDynamicList(seed.images.gallery);
  const {
    list: notes,
    newItem: newNote,
    setNewItem: setNewNote,
    addItem: addNote,
    flushPending: flushNotes,
    removeItem: removeNote,
    updateList: updateNotesList,
  } = useDynamicList(seed.notes);

  const handleFieldSave = (name: string, value: string) => {
    dispatch({ type: 'UPDATE_FIELD', payload: { name, value } });
  };

  const handleNestedFieldSave = (parentKey: string, childKey: string, value: string) => {
    if (parentKey === 'images' && childKey === 'main' && value.trim() && !isAllowedHttpUrl(value.trim())) {
      setFormError('Photo URL must start with http:// or https://.');
      return;
    }
    setFormError(null);
    dispatch({ type: 'UPDATE_NESTED_FIELD', payload: { parentKey, childKey, value: value.trim() } });
  };

  const addPhoto = () => {
    const url = newGalleryImage.trim();
    if (!url) return;
    if (!isAllowedHttpUrl(url)) {
      setFormError('Photo URL must start with http:// or https://.');
      return;
    }
    if (galleryImages.length >= 20) {
      setFormError('A recipe can have up to 20 extra photos.');
      return;
    }
    setFormError(null);
    addGalleryImage();
  };

  const promoteGalleryPhoto = (index: number) => {
    const url = galleryImages[index];
    if (!url) return;
    const next = galleryImages.filter((_, itemIndex) => itemIndex !== index);
    const previous = recipeData.images.main.trim();
    if (previous && previous !== url) next.unshift(previous);
    updateGalleryImagesList(next);
    dispatch({
      type: 'UPDATE_NESTED_FIELD',
      payload: { parentKey: 'images', childKey: 'main', value: url },
    });
  };

  const [newIngredientGroupName, setNewIngredientGroupName] = useState('');

  const handleAddIngredientGroup = () => {
    const result = canAddGroupTitle(recipeData.ingredients, newIngredientGroupName);
    if (!result.ok) {
      if (result.reason === 'duplicate') {
        setFormError('Ingredient group name already exists.');
      }
      return;
    }
    setFormError(null);
    dispatch({
      type: 'ADD_INGREDIENT_GROUP',
      payload: {
        title: result.title,
        id: `ingredient-group-${Date.now()}-${recipeData.ingredients.length}`,
      },
    });
    setNewIngredientGroupName('');
  };

  const handleRemoveIngredientGroup = (groupIdToRemove: string) => {
    dispatch({ type: 'REMOVE_INGREDIENT_GROUP', payload: { groupId: groupIdToRemove } });
  };

  const handleIngredientGroupNameChange = (
    groupIdToChange: string,
    _oldNameIgnored: string,
    newName: string
  ) => {
    const trimmedNewName = newName.trim();
    if (!trimmedNewName) return;
    if (findDuplicateGroupTitle(recipeData.ingredients, trimmedNewName, groupIdToChange)) {
      setFormError('New ingredient group name already exists.');
      return;
    }
    setFormError(null);
    dispatch({
      type: 'UPDATE_INGREDIENT_GROUP_NAME',
      payload: { groupId: groupIdToChange, newName: trimmedNewName },
    });
  };

  const handleAddIngredientItem = (groupId: string) => {
    dispatch({ type: 'ADD_INGREDIENT_ITEM', payload: { groupId } });
  };

  const handleRemoveIngredientItem = (groupId: string, itemIndexToRemove: number) => {
    dispatch({
      type: 'REMOVE_INGREDIENT_ITEM',
      payload: { groupId, itemIndex: itemIndexToRemove },
    });
  };

  const expandIngredientItem = (groupId: string, itemIndex: number, line: string) => {
    const parsed = parseIngredientLine(line);
    const item =
      typeof parsed === 'string'
        ? { name: parsed, quantity: null, unit: '', description: '' }
        : {
            name: parsed.name,
            quantity: parsed.quantity ?? null,
            unit: parsed.unit ?? '',
            description: parsed.description ?? '',
          };
    dispatch({ type: 'REPLACE_INGREDIENT_ITEM', payload: { groupId, itemIndex, item } });
  };

  const handleIngredientItemChange = (
    groupId: string,
    itemIndex: number,
    field: string,
    value: string
  ) => {
    dispatch({
      type: 'UPDATE_INGREDIENT_ITEM',
      payload: { groupId, itemIndex, field, value },
    });
  };

  const [newInstructionGroupNameState, setNewInstructionGroupNameState] = useState('');

  const handleAddInstructionGroup = () => {
    const result = canAddGroupTitle(recipeData.instructions, newInstructionGroupNameState);
    if (!result.ok) {
      if (result.reason === 'duplicate') {
        setFormError('Preparation group name already exists.');
      }
      return;
    }
    setFormError(null);
    dispatch({
      type: 'ADD_INSTRUCTION_GROUP',
      payload: {
        title: result.title,
        id: `instr-group-${Date.now()}-${recipeData.instructions.length}`,
      },
    });
    setNewInstructionGroupNameState('');
  };

  const handleRemoveInstructionGroup = (groupIdToRemove: string) => {
    dispatch({ type: 'REMOVE_INSTRUCTION_GROUP', payload: { groupId: groupIdToRemove } });
  };

  const handleInstructionGroupNameChange = (
    groupIdToChange: string,
    _oldNameIgnored: string,
    newName: string
  ) => {
    const trimmedNewName = newName.trim();
    if (!trimmedNewName) return;
    if (findDuplicateGroupTitle(recipeData.instructions, trimmedNewName, groupIdToChange)) {
      setFormError('New preparation group name already exists.');
      return;
    }
    setFormError(null);
    dispatch({
      type: 'UPDATE_INSTRUCTION_GROUP_NAME',
      payload: { groupId: groupIdToChange, newName: trimmedNewName },
    });
  };

  const handleAddInstructionStep = (groupId: string) => {
    dispatch({ type: 'ADD_INSTRUCTION_STEP', payload: { groupId } });
  };

  const handleRemoveInstructionStep = (groupId: string, stepIndexToRemove: number) => {
    dispatch({
      type: 'REMOVE_INSTRUCTION_STEP',
      payload: { groupId, stepIndex: stepIndexToRemove },
    });
  };

  const handleInstructionStepChange = (groupId: string, stepIndex: number, value: string) => {
    dispatch({ type: 'UPDATE_INSTRUCTION_STEP', payload: { groupId, stepIndex, value } });
  };

  const handleEnterAdd =
    (addFn: () => void) => (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addFn();
      }
    };

  const handleFullSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!recipeData.title.trim()) {
      setFormError('Recipe title is required.');
      return;
    }
    setFormError(null);

    // Flush pending list inputs and group names before submit
    const flushedCategories = flushCategories();
    const flushedGallery = flushGallery();
    const flushedNotes = flushNotes();

    if (recipeData.images.main.trim() && !isAllowedHttpUrl(recipeData.images.main.trim())) {
      setFormError('Photo URL must start with http:// or https://.');
      return;
    }
    if (flushedGallery.some((url) => !isAllowedHttpUrl(url))) {
      setFormError('Each photo URL must start with http:// or https://.');
      return;
    }
    if (flushedGallery.length > 20) {
      setFormError('A recipe can have up to 20 extra photos.');
      return;
    }
    if (recipeData.source.trim() && !isAllowedHttpUrl(recipeData.source.trim())) {
      setFormError('Source URL must start with http:// or https://.');
      return;
    }

    let ingredientsSource: IngredientGroupForm[] = recipeData.ingredients;
    let instructionsSource: InstructionGroupForm[] = recipeData.instructions;

    const pendingIng = canAddGroupTitle(ingredientsSource, newIngredientGroupName);
    if (pendingIng.ok) {
      ingredientsSource = [
        ...ingredientsSource,
        {
          id: `ingredient-group-${Date.now()}-flush`,
          title: pendingIng.title,
          items: [{ name: '', quantity: null, unit: '', description: '' }],
        },
      ];
      setNewIngredientGroupName('');
    }

    const pendingInstr = canAddGroupTitle(instructionsSource, newInstructionGroupNameState);
    if (pendingInstr.ok) {
      instructionsSource = [
        ...instructionsSource,
        {
          id: `instr-group-${Date.now()}-flush`,
          title: pendingInstr.title,
          steps: [''],
        },
      ];
      setNewInstructionGroupNameState('');
    }

    const finalRecipeData = formStateToRecipeInput({
      ...recipeData,
      categories: flushedCategories,
      notes: flushedNotes,
      images: { main: recipeData.images.main, gallery: flushedGallery },
      ingredients: ingredientsSource,
      instructions: instructionsSource,
    });

    setIsSubmitting(true);
    try {
      const success = await onSubmit(finalRecipeData);
      if (success && resetOnSuccess) {
        dispatch({ type: 'RESET_FORM' });
        updateCategoriesList([]);
        updateGalleryImagesList([]);
        updateNotesList([]);
        setNewIngredientGroupName('');
        setNewInstructionGroupNameState('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleFullSubmit} className="space-y-6 text-sm">
      <div className="rounded-xl border bg-card p-4 shadow-sm">
        <div className="mb-4 pb-4 border-b">
          <div className="text-3xl font-semibold mb-1">
            <InlineEditable
              value={recipeData.title}
              onSave={(value) => handleFieldSave('title', value)}
              placeholder="Recipe Title"
              inputClassName="text-3xl font-semibold"
              displayClassName="text-3xl font-semibold"
            />
          </div>
          <div className="text-lg text-muted-foreground">
            By:{' '}
            <InlineEditable
              value={recipeData.author}
              onSave={(value) => handleFieldSave('author', value)}
              placeholder="Author Name"
              inputClassName="text-lg"
              displayClassName="text-lg"
            />
          </div>
          <div className="mt-3 text-base text-muted-foreground">
            <InlineEditable
              value={recipeData.description}
              onSave={(value) => handleFieldSave('description', value)}
              placeholder="Description"
              inputType="textarea"
              inputClassName="text-base"
              displayClassName="text-base"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mb-6 pb-4 border-b">
          <div className="text-sm">
            <span className="font-semibold text-muted-foreground">Servings: </span>
            <InlineEditable
              value={recipeData.servings}
              onSave={(v) => handleFieldSave('servings', v)}
              placeholder="e.g. 4 or 6 servings"
              inputClassName="w-28 text-sm"
              displayClassName="text-sm"
            />
          </div>
          <div className="text-sm">
            <span className="font-semibold text-muted-foreground">Serving Size: </span>
            <InlineEditable
              value={recipeData.serving_size}
              onSave={(v) => handleFieldSave('serving_size', v)}
              placeholder="e.g. 1 cup"
              inputClassName="text-sm"
              displayClassName="text-sm"
            />
          </div>
          <div className="text-sm">
            <span className="font-semibold text-muted-foreground">Calories/Serving: </span>
            <InlineEditable
              value={recipeData.calories_per_serving}
              onSave={(v) => handleFieldSave('calories_per_serving', v)}
              placeholder="e.g. 250"
              inputType="number"
              inputClassName="w-20 text-sm"
              displayClassName="text-sm"
            />
          </div>
          <div className="text-sm">
            <span className="font-semibold text-muted-foreground">Prep Time: </span>
            <InlineEditable
              value={recipeData.prep_time}
              onSave={(v) => handleFieldSave('prep_time', v)}
              placeholder="e.g. 15 mins"
              inputClassName="text-sm"
              displayClassName="text-sm"
            />
          </div>
          <div className="text-sm">
            <span className="font-semibold text-muted-foreground">Cook Time: </span>
            <InlineEditable
              value={recipeData.cook_time}
              onSave={(v) => handleFieldSave('cook_time', v)}
              placeholder="e.g. 30 mins"
              inputClassName="text-sm"
              displayClassName="text-sm"
            />
          </div>
          <div className="text-sm">
            <span className="font-semibold text-muted-foreground">Inactive Time: </span>
            <InlineEditable
              value={recipeData.inactive_time}
              onSave={(v) => handleFieldSave('inactive_time', v)}
              placeholder="e.g. 1 hr"
              inputClassName="text-sm"
              displayClassName="text-sm"
            />
          </div>
          <div className="text-sm">
            <span className="font-semibold text-muted-foreground">Total Time: </span>
            <InlineEditable
              value={recipeData.total_time}
              onSave={(v) => handleFieldSave('total_time', v)}
              placeholder="e.g. 45 mins"
              inputClassName="text-sm"
              displayClassName="text-sm"
            />
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-1 space-y-4">
            <div>
              {recipeData.images.main ? (
                <RecipePhoto url={recipeData.images.main} alt="Main recipe" />
              ) : (
                <div className="mb-2 flex aspect-square w-full items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <span>Add main photo</span>
                </div>
              )}
              <div className="mt-2 flex items-start gap-2">
                <div className="min-w-0 flex-grow">
                  <InlineEditable
                    value={recipeData.images.main}
                    onSave={(value) => handleNestedFieldSave('images', 'main', value)}
                    placeholder="Main photo URL"
                    inputType="url"
                    inputClassName="w-full text-xs"
                    displayClassName="text-xs break-all"
                  />
                </div>
                {recipeData.images.main && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleNestedFieldSave('images', 'main', '')}
                    aria-label="Remove main photo"
                    title="Remove main photo"
                  >
                    <XCircle className="h-3 w-3 text-destructive" />
                  </Button>
                )}
              </div>
            </div>
            <div>
              <Label className="mb-2 block font-semibold text-muted-foreground">More photos</Label>
              <div className="grid grid-cols-2 gap-3">
                {galleryImages.map((imgUrl, index) => (
                  <div key={`gallery-${imgUrl}-${index}`} className="space-y-1">
                    <RecipePhoto url={imgUrl} alt="" />
                    <div className="flex items-center justify-between gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => promoteGalleryPhoto(index)}
                      >
                        Use as main
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeGalleryImage(index)}
                        aria-label="Remove photo"
                        title="Remove photo"
                      >
                        <XCircle className="h-3 w-3 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Input
                  placeholder="Add a photo URL"
                  type="url"
                  value={newGalleryImage}
                  onChange={(e) => setNewGalleryImage(e.target.value)}
                  onKeyDown={handleEnterAdd(addPhoto)}
                  className="h-9 text-sm"
                />
                <Button
                  type="button"
                  onClick={addPhoto}
                  size="icon"
                  variant="ghost"
                  aria-label="Add photo"
                  title="Add photo"
                >
                  <PlusCircle />
                </Button>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 space-y-6">
            <div>
              <h3 className="text-xl font-semibold mb-2">Ingredients</h3>
              {recipeData.ingredients.map((group) => (
                <RecipeSectionGroup
                  key={group.id}
                  group={group}
                  onGroupNameChange={handleIngredientGroupNameChange}
                  onRemoveGroup={handleRemoveIngredientGroup}
                  onAddItem={handleAddIngredientItem}
                  addItemLabel="Add ingredient"
                  groupTitlePlaceholder="Group Name"
                  removeGroupAriaLabel="Remove ingredient group"
                >
                  {group.items.map((item, itemIndex) =>
                    item.plain ? (
                      <div
                        key={`item-${group.id}-${itemIndex}`}
                        className="mb-1 flex items-center gap-2 text-sm"
                      >
                        <div className="min-w-0 flex-grow">
                          <InlineEditable
                            value={item.name}
                            onSave={(v) =>
                              handleIngredientItemChange(group.id, itemIndex, 'name', v)
                            }
                            placeholder="Ingredient"
                            inputClassName="w-full text-sm"
                            displayClassName="text-sm"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 shrink-0 px-2 text-xs"
                          onClick={() => expandIngredientItem(group.id, itemIndex, item.name)}
                        >
                          Add amounts
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveIngredientItem(group.id, itemIndex)}
                          aria-label="Remove ingredient"
                          title="Remove ingredient"
                          className="h-6 w-6"
                        >
                          <XCircle className="h-3 w-3 text-destructive" />
                        </Button>
                      </div>
                    ) : (
                    <div
                      key={`item-${group.id}-${itemIndex}`}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 mb-1 items-center text-sm"
                    >
                      <div className="sm:col-span-1">
                        <InlineEditable
                          value={item.quantity}
                          onSave={(v) =>
                            handleIngredientItemChange(group.id, itemIndex, 'quantity', v)
                          }
                          placeholder="Qty"
                          inputClassName="w-full text-sm h-7"
                          displayClassName="text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <InlineEditable
                          value={item.unit}
                          onSave={(v) =>
                            handleIngredientItemChange(group.id, itemIndex, 'unit', v)
                          }
                          placeholder="Unit"
                          inputClassName="w-full text-sm h-7"
                          displayClassName="text-sm"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <InlineEditable
                          value={item.name}
                          onSave={(v) =>
                            handleIngredientItemChange(group.id, itemIndex, 'name', v)
                          }
                          placeholder="Ingredient Name"
                          inputClassName="w-full text-sm h-7"
                          displayClassName="text-sm"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <InlineEditable
                          value={item.description}
                          onSave={(v) =>
                            handleIngredientItemChange(group.id, itemIndex, 'description', v)
                          }
                          placeholder="Description"
                          inputClassName="w-full text-sm h-7"
                          displayClassName="text-sm"
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveIngredientItem(group.id, itemIndex)}
                          aria-label="Remove ingredient item"
                          title="Remove ingredient"
                          className="h-6 w-6"
                        >
                          <XCircle className="h-3 w-3 text-destructive" />
                        </Button>
                      </div>
                    </div>
                    )
                  )}
                </RecipeSectionGroup>
              ))}
              <div className="flex items-center gap-2 mt-3 pt-3 border-t">
                <Input
                  placeholder="New Ingredient Group Name"
                  value={newIngredientGroupName}
                  onChange={(e) => setNewIngredientGroupName(e.target.value)}
                  className="h-9 text-sm flex-grow"
                  onKeyDown={handleEnterAdd(handleAddIngredientGroup)}
                />
                <Button
                  type="button"
                  onClick={handleAddIngredientGroup}
                  size="icon"
                  variant="ghost"
                  aria-label="Add ingredient group"
                  title="Add ingredient group"
                >
                  <PlusCircle />
                </Button>
              </div>
            </div>

            <div>
              <h3 className="text-xl font-semibold mb-2">Preparation</h3>
              {recipeData.instructions.map((group) => (
                <RecipeSectionGroup
                  key={group.id}
                  group={group}
                  onGroupNameChange={handleInstructionGroupNameChange}
                  onRemoveGroup={handleRemoveInstructionGroup}
                  onAddItem={handleAddInstructionStep}
                  addItemLabel="Add step"
                  groupTitlePlaceholder="Preparation Group Name"
                  removeGroupAriaLabel="Remove preparation group"
                >
                  {group.steps.map((step, stepIndex) => (
                    <div
                      key={`step-${group.id}-${stepIndex}`}
                      className="flex items-center gap-2 mb-1"
                    >
                      <div className="flex-grow">
                        <InlineEditable
                          value={step}
                          onSave={(v) => handleInstructionStepChange(group.id, stepIndex, v)}
                          placeholder={`Step ${stepIndex + 1}`}
                          inputType="textarea"
                          inputClassName="w-full text-sm"
                          displayClassName="text-sm w-full"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveInstructionStep(group.id, stepIndex)}
                        aria-label="Remove step"
                        title="Remove step"
                        className="h-6 w-6 self-start"
                      >
                        <XCircle className="h-3 w-3 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </RecipeSectionGroup>
              ))}
              <div className="flex items-center gap-2 mt-3 pt-3 border-t">
                <Input
                  placeholder="New Preparation Group Name"
                  value={newInstructionGroupNameState}
                  onChange={(e) => setNewInstructionGroupNameState(e.target.value)}
                  className="h-9 text-sm flex-grow"
                  onKeyDown={handleEnterAdd(handleAddInstructionGroup)}
                />
                <Button
                  type="button"
                  onClick={handleAddInstructionGroup}
                  size="icon"
                  variant="ghost"
                  aria-label="Add preparation group"
                  title="Add preparation group"
                >
                  <PlusCircle />
                </Button>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t">
              <Label className="font-semibold text-muted-foreground block mb-1">Categories</Label>
              {categories.map((cat, index) => (
                <div key={`cat-${index}`} className="flex items-center gap-2 mb-1 text-xs">
                  <div className="min-w-0 flex-grow">
                    <InlineEditable
                      value={cat}
                      onSave={(value) => {
                        const trimmed = value.trim();
                        if (!trimmed) {
                          removeCategory(index);
                          return;
                        }
                        updateCategoriesList(
                          categories.map((item, itemIndex) => (itemIndex === index ? trimmed : item))
                        );
                      }}
                      placeholder="Category"
                      inputClassName="text-xs"
                      displayClassName="text-xs"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeCategory(index)}
                    aria-label="Remove category"
                    title="Remove category"
                   
                  >
                    <XCircle className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <Input
                  placeholder="New category"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  onKeyDown={handleEnterAdd(addCategory)}
                  className="text-sm h-9"
                />
                <Button
                  type="button"
                  onClick={addCategory}
                  size="icon"
                  variant="ghost"
                  aria-label="Add category"
                  title="Add category"
                >
                  <PlusCircle />
                </Button>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t">
              <Label className="font-semibold text-muted-foreground block mb-1">Notes</Label>
              {notes.map((note, index) => (
                <div key={`note-${index}`} className="mb-1 flex items-start gap-2 text-sm">
                  <div className="min-w-0 flex-grow">
                    <InlineEditable
                      value={note}
                      onSave={(value) => {
                        const trimmed = value.trim();
                        if (!trimmed) {
                          removeNote(index);
                          return;
                        }
                        updateNotesList(
                          notes.map((item, itemIndex) => (itemIndex === index ? trimmed : item))
                        );
                      }}
                      placeholder="Note"
                      inputType="textarea"
                      inputClassName="text-sm"
                      displayClassName="text-sm whitespace-pre-wrap"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeNote(index)}
                    aria-label="Remove note"
                    title="Remove note"
                   
                  >
                    <XCircle className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <Input
                  placeholder="New note"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  onKeyDown={handleEnterAdd(addNote)}
                  className="text-sm h-9"
                />
                <Button
                  type="button"
                  onClick={addNote}
                  size="icon"
                  variant="ghost"
                  aria-label="Add note"
                  title="Add note"
                >
                  <PlusCircle />
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t text-sm text-muted-foreground">
          Source URL:{' '}
          <InlineEditable
            value={recipeData.source}
            onSave={(value) => handleFieldSave('source', value)}
            placeholder="Enter Source URL"
            inputType="url"
            inputClassName="w-full text-sm"
            displayClassName="text-primary hover:underline"
          />
        </div>
      </div>

      {formError && (
        <p className="text-sm text-destructive" role="alert">
          {formError}
        </p>
      )}

      {onDelete ? (
        <DialogFooter className="flex-row justify-between sm:justify-between">
          <Button type="button" variant="destructive" onClick={onDelete} disabled={isSubmitting}>
            {deleteLabel}
          </Button>
          <div className="flex gap-2">
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
                {cancelLabel}
              </Button>
            )}
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : submitLabel}
            </Button>
          </div>
        </DialogFooter>
      ) : onCancel ? (
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            {cancelLabel}
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : submitLabel}
          </Button>
        </DialogFooter>
      ) : (
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </Button>
      )}
    </form>
  );
};

export default RecipeManualForm;
