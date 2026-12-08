export interface IngredientItemForm {
  name: string;
  quantity: number | string | null;
  unit: string;
  description: string;
  /** One text line, used for imported ingredients that have no quantity or unit. */
  plain?: boolean;
}

export interface IngredientGroupForm {
  id: string;
  title: string;
  items: IngredientItemForm[];
}

export interface InstructionGroupForm {
  id: string;
  title: string;
  steps: string[];
}

export interface RecipeFormState {
  title: string;
  author: string;
  description: string;
  source: string;
  servings: number | string | null;
  serving_size: string;
  calories_per_serving: number | null;
  prep_time: string;
  cook_time: string;
  inactive_time: string;
  total_time: string;
  categories: string[];
  images: { main: string; gallery: string[] };
  ingredients: IngredientGroupForm[];
  instructions: InstructionGroupForm[];
  notes: string[];
}

export type RecipeAction =
  | { type: 'UPDATE_FIELD'; payload: { name: string; value: string } }
  | { type: 'UPDATE_NESTED_FIELD'; payload: { parentKey: string; childKey: string; value: string } }
  | { type: 'ADD_INGREDIENT_GROUP'; payload: { title: string; id: string } }
  | { type: 'REMOVE_INGREDIENT_GROUP'; payload: { groupId: string } }
  | { type: 'UPDATE_INGREDIENT_GROUP_NAME'; payload: { groupId: string; newName: string } }
  | { type: 'ADD_INGREDIENT_ITEM'; payload: { groupId: string } }
  | { type: 'REMOVE_INGREDIENT_ITEM'; payload: { groupId: string; itemIndex: number } }
  | { type: 'UPDATE_INGREDIENT_ITEM'; payload: { groupId: string; itemIndex: number; field: string; value: string } }
  | { type: 'REPLACE_INGREDIENT_ITEM'; payload: { groupId: string; itemIndex: number; item: IngredientItemForm } }
  | { type: 'ADD_INSTRUCTION_GROUP'; payload: { title: string; id: string } }
  | { type: 'REMOVE_INSTRUCTION_GROUP'; payload: { groupId: string } }
  | { type: 'UPDATE_INSTRUCTION_GROUP_NAME'; payload: { groupId: string; newName: string } }
  | { type: 'ADD_INSTRUCTION_STEP'; payload: { groupId: string } }
  | { type: 'REMOVE_INSTRUCTION_STEP'; payload: { groupId: string; stepIndex: number } }
  | { type: 'UPDATE_INSTRUCTION_STEP'; payload: { groupId: string; stepIndex: number; value: string } }
  | { type: 'RESET_FORM' };

function parseQuantity(value: string): number | string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const amount = Number(trimmed);
    return Number.isFinite(amount) ? amount : trimmed;
  }
  return trimmed;
}

function parseServings(value: string): number | string | null {
  return parseQuantity(value);
}

export const createInitialRecipeState = (): RecipeFormState => ({
  title: '',
  author: '',
  description: '',
  source: '',
  servings: null,
  serving_size: '',
  calories_per_serving: null,
  prep_time: '',
  cook_time: '',
  inactive_time: '',
  total_time: '',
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

export const initialRecipeState = createInitialRecipeState();

export const recipeReducer = (state: RecipeFormState, action: RecipeAction): RecipeFormState => {
  switch (action.type) {
    case 'UPDATE_FIELD': {
      const { name, value } = action.payload;
      if (name === 'calories_per_serving') {
        const numValue = parseFloat(value);
        return {
          ...state,
          calories_per_serving: value.trim() === '' || Number.isNaN(numValue) ? null : numValue,
        };
      }
      if (name === 'servings') {
        return { ...state, servings: parseServings(value) };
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
    case 'REPLACE_INGREDIENT_ITEM': {
      const { groupId, itemIndex, item } = action.payload;
      return {
        ...state,
        ingredients: state.ingredients.map((group) =>
          group.id === groupId
            ? {
                ...group,
                items: group.items.map((current, index) => (index === itemIndex ? item : current)),
              }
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
              return { ...item, quantity: parseQuantity(value) };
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
