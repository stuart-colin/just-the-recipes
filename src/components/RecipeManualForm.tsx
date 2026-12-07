import { useState, useReducer, type FormEvent, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PlusCircle, XCircle } from 'lucide-react';
import { useDynamicList } from '@/hooks/useDynamicList';
import InlineEditable from './InlineEditable';
import RecipeSectionGroup from './RecipeSectionGroup';
import type { RecipeInput } from '@/types';

interface IngredientItemForm {
  name: string;
  quantity: number | null;
  unit: string;
  description: string;
}

interface IngredientGroupForm {
  id: string;
  title: string;
  items: IngredientItemForm[];
}

interface InstructionGroupForm {
  id: string;
  title: string;
  steps: string[];
}

interface RecipeFormState {
  title: string;
  author: string;
  source: string;
  servings: number | null;
  serving_size: string;
  calories_per_serving: number | null;
  prep_time: string;
  cook_time: string;
  inactive_time: string;
  total_time: string;
  rating: { average: string; votes: string };
  categories: string[];
  images: { main: string; gallery: string[] };
  ingredients: IngredientGroupForm[];
  instructions: InstructionGroupForm[];
  notes: string[];
}

type RecipeAction =
  | { type: 'UPDATE_FIELD'; payload: { name: string; value: string } }
  | { type: 'UPDATE_NESTED_FIELD'; payload: { parentKey: string; childKey: string; value: string } }
  | { type: 'ADD_INGREDIENT_GROUP'; payload: { title: string; id: string } }
  | { type: 'REMOVE_INGREDIENT_GROUP'; payload: { groupId: string } }
  | { type: 'UPDATE_INGREDIENT_GROUP_NAME'; payload: { groupId: string; newName: string } }
  | { type: 'ADD_INGREDIENT_ITEM'; payload: { groupId: string } }
  | { type: 'REMOVE_INGREDIENT_ITEM'; payload: { groupId: string; itemIndex: number } }
  | { type: 'UPDATE_INGREDIENT_ITEM'; payload: { groupId: string; itemIndex: number; field: string; value: string } }
  | { type: 'ADD_INSTRUCTION_GROUP'; payload: { title: string; id: string } }
  | { type: 'REMOVE_INSTRUCTION_GROUP'; payload: { groupId: string } }
  | { type: 'UPDATE_INSTRUCTION_GROUP_NAME'; payload: { groupId: string; newName: string } }
  | { type: 'ADD_INSTRUCTION_STEP'; payload: { groupId: string } }
  | { type: 'REMOVE_INSTRUCTION_STEP'; payload: { groupId: string; stepIndex: number } }
  | { type: 'UPDATE_INSTRUCTION_STEP'; payload: { groupId: string; stepIndex: number; value: string } }
  | { type: 'RESET_FORM' };

const createInitialRecipeState = (): RecipeFormState => ({
  title: '',
  author: '',
  source: '',
  servings: null,
  serving_size: '',
  calories_per_serving: null,
  prep_time: '',
  cook_time: '',
  inactive_time: '',
  total_time: '',
  rating: { average: '', votes: '' },
  categories: [],
  images: { main: '', gallery: [] },
  ingredients: [
    {
      id: `ingredient-group-${Date.now()}`,
      title: 'Main Ingredients',
      items: [{ name: '', quantity: null, unit: '', description: '' }],
    },
  ],
  instructions: [
    {
      id: `preparation-group-${Date.now()}`,
      title: 'Main Steps',
      steps: [''],
    },
  ],
  notes: [],
});

const initialRecipeState = createInitialRecipeState();

const recipeReducer = (state: RecipeFormState, action: RecipeAction): RecipeFormState => {
  switch (action.type) {
    case 'UPDATE_FIELD': {
      const { name, value } = action.payload;
      if (name === 'servings' || name === 'calories_per_serving') {
        const numValue = parseFloat(value);
        return { ...state, [name]: value === '' ? null : Number.isNaN(numValue) ? null : numValue };
      }
      return { ...state, [name]: value };
    }
    case 'UPDATE_NESTED_FIELD': {
      const { parentKey, childKey, value } = action.payload;
      const parent = state[parentKey as keyof RecipeFormState];
      if (parent && typeof parent === 'object' && !Array.isArray(parent)) {
        return {
          ...state,
          [parentKey]: {
            ...(parent as Record<string, unknown>),
            [childKey]: value,
          },
        };
      }
      return state;
    }
    case 'ADD_INGREDIENT_GROUP': {
      const { title, id } = action.payload;
      const currentIngredients = Array.isArray(state.ingredients) ? state.ingredients : [];
      return {
        ...state,
        ingredients: [
          ...currentIngredients,
          { id, title, items: [{ name: '', quantity: null, unit: '', description: '' }] },
        ],
      };
    }
    case 'REMOVE_INGREDIENT_GROUP':
      return {
        ...state,
        ingredients: state.ingredients.filter((group) => group.id !== action.payload.groupId),
      };
    case 'UPDATE_INGREDIENT_GROUP_NAME': {
      const { groupId, newName } = action.payload;
      return {
        ...state,
        ingredients: state.ingredients.map((group) =>
          group.id === groupId ? { ...group, title: newName } : group
        ),
      };
    }
    case 'ADD_INGREDIENT_ITEM': {
      const { groupId } = action.payload;
      return {
        ...state,
        ingredients: state.ingredients.map((group) =>
          group.id === groupId
            ? {
                ...group,
                items: [...group.items, { name: '', quantity: null, unit: '', description: '' }],
              }
            : group
        ),
      };
    }
    case 'REMOVE_INGREDIENT_ITEM': {
      const { groupId, itemIndex } = action.payload;
      return {
        ...state,
        ingredients: state.ingredients.map((group) =>
          group.id === groupId
            ? { ...group, items: group.items.filter((_, i) => i !== itemIndex) }
            : group
        ),
      };
    }
    case 'UPDATE_INGREDIENT_ITEM': {
      const { groupId, itemIndex, field, value } = action.payload;
      return {
        ...state,
        ingredients: state.ingredients.map((group) => {
          if (group.id !== groupId) return group;
          const updatedItems = group.items.map((item, idx) => {
            if (idx !== itemIndex) return item;
            if (field === 'quantity') {
              const numValue = parseFloat(value);
              return {
                ...item,
                quantity: value === '' ? null : Number.isNaN(numValue) ? null : numValue,
              };
            }
            return { ...item, [field]: value };
          });
          return { ...group, items: updatedItems };
        }),
      };
    }
    case 'ADD_INSTRUCTION_GROUP': {
      const { title, id } = action.payload;
      const currentInstructions = Array.isArray(state.instructions) ? state.instructions : [];
      return {
        ...state,
        instructions: [...currentInstructions, { id, title, steps: [''] }],
      };
    }
    case 'REMOVE_INSTRUCTION_GROUP':
      return {
        ...state,
        instructions: state.instructions.filter((group) => group.id !== action.payload.groupId),
      };
    case 'UPDATE_INSTRUCTION_GROUP_NAME': {
      const { groupId, newName } = action.payload;
      return {
        ...state,
        instructions: state.instructions.map((group) =>
          group.id === groupId ? { ...group, title: newName } : group
        ),
      };
    }
    case 'ADD_INSTRUCTION_STEP': {
      const { groupId } = action.payload;
      return {
        ...state,
        instructions: state.instructions.map((group) =>
          group.id === groupId ? { ...group, steps: [...group.steps, ''] } : group
        ),
      };
    }
    case 'REMOVE_INSTRUCTION_STEP': {
      const { groupId, stepIndex } = action.payload;
      return {
        ...state,
        instructions: state.instructions.map((group) =>
          group.id === groupId
            ? { ...group, steps: group.steps.filter((_, i) => i !== stepIndex) }
            : group
        ),
      };
    }
    case 'UPDATE_INSTRUCTION_STEP': {
      const { groupId, stepIndex, value } = action.payload;
      return {
        ...state,
        instructions: state.instructions.map((group) => {
          if (group.id !== groupId) return group;
          const updatedSteps = [...group.steps];
          updatedSteps[stepIndex] = value;
          return { ...group, steps: updatedSteps };
        }),
      };
    }
    case 'RESET_FORM':
      return createInitialRecipeState();
    default:
      return state;
  }
};

interface RecipeManualFormProps {
  onSubmit: (data: RecipeInput) => Promise<boolean>;
}

const RecipeManualForm = ({ onSubmit }: RecipeManualFormProps) => {
  const [recipeData, dispatch] = useReducer(recipeReducer, initialRecipeState);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    list: categories,
    newItem: newCategory,
    setNewItem: setNewCategory,
    addItem: addCategory,
    flushPending: flushCategories,
    removeItem: removeCategory,
    updateList: updateCategoriesList,
  } = useDynamicList(initialRecipeState.categories);
  const {
    list: galleryImages,
    newItem: newGalleryImage,
    setNewItem: setNewGalleryImage,
    addItem: addGalleryImage,
    flushPending: flushGallery,
    removeItem: removeGalleryImage,
    updateList: updateGalleryImagesList,
  } = useDynamicList(initialRecipeState.images.gallery);
  const {
    list: notes,
    newItem: newNote,
    setNewItem: setNewNote,
    addItem: addNote,
    flushPending: flushNotes,
    removeItem: removeNote,
    updateList: updateNotesList,
  } = useDynamicList(initialRecipeState.notes);

  const handleFieldSave = (name: string, value: string) => {
    dispatch({ type: 'UPDATE_FIELD', payload: { name, value } });
  };

  const handleNestedFieldSave = (parentKey: string, childKey: string, value: string) => {
    dispatch({ type: 'UPDATE_NESTED_FIELD', payload: { parentKey, childKey, value } });
  };

  const [newIngredientGroupName, setNewIngredientGroupName] = useState('');

  const handleAddIngredientGroup = () => {
    const trimmedGroupName = newIngredientGroupName.trim();
    const currentIngredients = Array.isArray(recipeData.ingredients) ? recipeData.ingredients : [];
    if (trimmedGroupName && !currentIngredients.find((group) => group.title === trimmedGroupName)) {
      const newGroupId = `ingredient-group-${Date.now()}-${currentIngredients.length}`;
      dispatch({ type: 'ADD_INGREDIENT_GROUP', payload: { title: trimmedGroupName, id: newGroupId } });
      setNewIngredientGroupName('');
    } else if (currentIngredients.find((group) => group.title === trimmedGroupName)) {
      alert('Ingredient group name already exists.');
    }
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
    if (trimmedNewName) {
      const nameExistsInOtherGroup = recipeData.ingredients.some(
        (group) => group.id !== groupIdToChange && group.title === trimmedNewName
      );
      if (nameExistsInOtherGroup) {
        alert('New ingredient group name already exists.');
        return;
      }
      dispatch({
        type: 'UPDATE_INGREDIENT_GROUP_NAME',
        payload: { groupId: groupIdToChange, newName: trimmedNewName },
      });
    }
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
    const trimmedGroupName = newInstructionGroupNameState.trim();
    const currentInstructions = Array.isArray(recipeData.instructions)
      ? recipeData.instructions
      : [];
    if (
      trimmedGroupName &&
      !currentInstructions.find((group) => group.title === trimmedGroupName)
    ) {
      const newGroupId = `instr-group-${Date.now()}-${currentInstructions.length}`;
      dispatch({
        type: 'ADD_INSTRUCTION_GROUP',
        payload: { title: trimmedGroupName, id: newGroupId },
      });
      setNewInstructionGroupNameState('');
    } else if (currentInstructions.find((group) => group.title === trimmedGroupName)) {
      alert('Preparation group name already exists.');
    }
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
    if (trimmedNewName) {
      const nameExistsInOtherGroup = recipeData.instructions.some(
        (group) => group.id !== groupIdToChange && group.title === trimmedNewName
      );
      if (nameExistsInOtherGroup) {
        alert('New preparation group name already exists.');
        return;
      }
      dispatch({
        type: 'UPDATE_INSTRUCTION_GROUP_NAME',
        payload: { groupId: groupIdToChange, newName: trimmedNewName },
      });
    }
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
      alert('Recipe title is required.');
      return;
    }

    // Flush pending list inputs and group names before submit
    const flushedCategories = flushCategories();
    const flushedGallery = flushGallery();
    const flushedNotes = flushNotes();

    let ingredientsSource = recipeData.ingredients;
    let instructionsSource = recipeData.instructions;

    const pendingIngName = newIngredientGroupName.trim();
    if (
      pendingIngName &&
      !ingredientsSource.find((group) => group.title === pendingIngName)
    ) {
      ingredientsSource = [
        ...ingredientsSource,
        {
          id: `ingredient-group-${Date.now()}-flush`,
          title: pendingIngName,
          items: [{ name: '', quantity: null, unit: '', description: '' }],
        },
      ];
      setNewIngredientGroupName('');
    }

    const pendingInstrName = newInstructionGroupNameState.trim();
    if (
      pendingInstrName &&
      !instructionsSource.find((group) => group.title === pendingInstrName)
    ) {
      instructionsSource = [
        ...instructionsSource,
        {
          id: `instr-group-${Date.now()}-flush`,
          title: pendingInstrName,
          steps: [''],
        },
      ];
      setNewInstructionGroupNameState('');
    }

    const ingredientsForSubmission = (Array.isArray(ingredientsSource) ? ingredientsSource : [])
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.name?.trim() ||
            (item.quantity !== null && item.quantity?.toString().trim()) ||
            item.unit?.trim() ||
            item.description?.trim()
        ),
      }))
      .filter((group) => group.title?.trim() && group.items.length > 0);

    const instructionsForSubmission = (Array.isArray(instructionsSource) ? instructionsSource : [])
      .map((group) => ({
        ...group,
        steps: group.steps.filter((step) => step.trim()),
      }))
      .filter((group) => group.title?.trim() && group.steps.length > 0);

    const finalRecipeData: RecipeInput = {
      title: recipeData.title,
      author: recipeData.author || undefined,
      source: recipeData.source || undefined,
      servings: recipeData.servings,
      serving_size: recipeData.serving_size || undefined,
      calories_per_serving: recipeData.calories_per_serving,
      prep_time: recipeData.prep_time || undefined,
      cook_time: recipeData.cook_time || undefined,
      inactive_time: recipeData.inactive_time || undefined,
      total_time: recipeData.total_time || undefined,
      rating: {
        average: recipeData.rating.average,
        votes: recipeData.rating.votes,
      },
      categories: flushedCategories,
      images: { main: recipeData.images.main, gallery: flushedGallery },
      notes: flushedNotes,
      ingredients: ingredientsForSubmission.map(({ id: _id, ...rest }) => rest),
      instructions: instructionsForSubmission.map(({ id: _id, ...rest }) => rest),
    };

    setIsSubmitting(true);
    try {
      const success = await onSubmit(finalRecipeData);
      if (success) {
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
      <div className="border rounded-lg p-4">
        <div className="mb-4 pb-4 border-b">
          <h2 className="text-3xl font-bold mb-1">
            <InlineEditable
              value={recipeData.title}
              onSave={(value) => handleFieldSave('title', value)}
              placeholder="Recipe Title"
              inputClassName="text-3xl font-bold"
              displayClassName="text-3xl font-bold"
            />
          </h2>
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
          <div className="mt-1 text-sm">
            Rating:{' '}
            <InlineEditable
              value={recipeData.rating.average}
              onSave={(v) => handleNestedFieldSave('rating', 'average', v)}
              placeholder="Avg"
              inputType="number"
              inputClassName="w-16 text-sm"
              displayClassName="text-sm"
            />
            {' / '}
            <InlineEditable
              value={recipeData.rating.votes}
              onSave={(v) => handleNestedFieldSave('rating', 'votes', v)}
              placeholder="Votes"
              inputType="number"
              inputClassName="w-16 text-sm"
              displayClassName="text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mb-6 pb-4 border-b">
          <div className="text-sm">
            <span className="font-semibold text-muted-foreground">Servings: </span>
            <InlineEditable
              value={recipeData.servings}
              onSave={(v) => handleFieldSave('servings', v)}
              placeholder="e.g. 4"
              inputType="number"
              inputClassName="w-16 text-sm"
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
                <img
                  src={recipeData.images.main}
                  alt="Main recipe"
                  loading="lazy"
                  className="w-full h-auto rounded-lg object-cover aspect-square mb-2"
                />
              ) : (
                <div className="w-full aspect-square bg-muted rounded-lg flex items-center justify-center text-muted-foreground mb-2">
                  <span>Add Main Image</span>
                </div>
              )}
              <InlineEditable
                value={recipeData.images.main}
                onSave={(value) => handleNestedFieldSave('images', 'main', value)}
                placeholder="Enter Main Image URL"
                inputType="url"
                inputClassName="w-full text-xs"
                displayClassName="text-xs"
              />
            </div>
            <div>
              <Label className="font-semibold text-muted-foreground block mb-1">
                Gallery Image URLs
              </Label>
              {galleryImages.map((imgUrl, index) => (
                <div key={`gallery-${index}`} className="flex items-center gap-2 mb-2">
                  <span className="text-xs truncate flex-grow" title={imgUrl}>
                    {imgUrl || 'Empty URL'}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeGalleryImage(index)}
                    aria-label="Remove gallery image"
                  >
                    <XCircle className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <Input
                  placeholder="New gallery image URL"
                  type="url"
                  value={newGalleryImage}
                  onChange={(e) => setNewGalleryImage(e.target.value)}
                  onKeyDown={handleEnterAdd(addGalleryImage)}
                  className="text-sm h-9"
                />
                <Button
                  type="button"
                  onClick={addGalleryImage}
                  size="icon"
                  variant="ghost"
                  aria-label="Add gallery image"
                >
                  <PlusCircle className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 space-y-6">
            <div>
              <h3 className="text-xl font-semibold mb-2">Ingredients</h3>
              {(Array.isArray(recipeData.ingredients) ? recipeData.ingredients : []).map(
                (group) => (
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
                    {group.items.map((item, itemIndex) => (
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
                            inputType="number"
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
                            className="h-6 w-6"
                          >
                            <XCircle className="h-3 w-3 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </RecipeSectionGroup>
                )
              )}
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
                >
                  <PlusCircle className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div>
              <h3 className="text-xl font-semibold mb-2">Preparation</h3>
              {(Array.isArray(recipeData.instructions) ? recipeData.instructions : []).map(
                (group) => (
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
                          className="h-6 w-6 self-start"
                        >
                          <XCircle className="h-3 w-3 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </RecipeSectionGroup>
                )
              )}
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
                >
                  <PlusCircle className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t">
              <Label className="font-semibold text-muted-foreground block mb-1">Categories</Label>
              {categories.map((cat, index) => (
                <div key={`cat-${index}`} className="flex items-center gap-2 mb-1 text-xs">
                  <span className="truncate flex-grow">{cat}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeCategory(index)}
                    aria-label="Remove category"
                    className="h-4 w-4"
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
                >
                  <PlusCircle className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t">
              <Label className="font-semibold text-muted-foreground block mb-1">Notes</Label>
              {notes.map((note, index) => (
                <div key={`note-${index}`} className="flex items-center gap-2 mb-1 text-xs">
                  <span className="truncate flex-grow">{note}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeNote(index)}
                    aria-label="Remove note"
                    className="h-4 w-4"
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
                >
                  <PlusCircle className="h-4 w-4" />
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

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? 'Submitting...' : 'Submit Recipe'}
      </Button>
    </form>
  );
};

export default RecipeManualForm;
