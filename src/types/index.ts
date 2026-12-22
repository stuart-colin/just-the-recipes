import type { Timestamp } from 'firebase/firestore';

export type CookbookVisibility = 'private' | 'unlisted';
export type RecipeVisibility = 'private' | 'unlisted';

export interface UserProfile {
  id: string;
  displayName: string | null;
  email: string | null;
  createdAt?: Timestamp | Date;
}

export interface Cookbook {
  id: string;
  ownerId: string;
  title: string;
  description?: string;
  /** Lucide icon name from the cookbook picker. */
  icon?: string;
  coverImage?: string;
  visibility: CookbookVisibility;
  shareId: string;
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

export interface IngredientItem {
  name: string;
  quantity?: number | string | null;
  unit?: string;
  description?: string;
}

export interface IngredientSection {
  title?: string;
  items: Array<IngredientItem | string>;
}

export interface InstructionSection {
  title?: string;
  steps: string[];
}

export interface CookEvent {
  id: string;
  cookedAt: Timestamp | Date;
  note?: string;
  createdAt?: Timestamp | Date;
}

export interface Recipe {
  id: string;
  ownerId?: string;
  /** Cookbooks this one recipe belongs to. Edits and cook history are shared. */
  cookbookIds?: string[];
  /** Cookbook the screen is showing the recipe from. */
  cookbookId?: string;
  title: string;
  author?: string;
  ingredients?: IngredientSection[];
  categories?: string[];
  name?: string;
  instructions?: InstructionSection[];
  images?: {
    main?: string;
    gallery?: string[];
    [key: string]: string | string[] | undefined;
  };
  description?: string;
  source?: string;
  prep_time?: string;
  cook_time?: string;
  inactive_time?: string;
  total_time?: string;
  servings?: number | string | null;
  serving_size?: string;
  calories_per_serving?: number | string | null;
  notes?: string[];
  /** Lowercased blob of title/author/categories/ingredient names for list search. */
  searchText?: string;
  slug: string;
  /** Present after the recipe has been shared on its own. */
  shareId?: string;
  visibility?: RecipeVisibility;
  /** Denormalized from cook events. */
  timesCooked?: number;
  lastCookedAt?: Timestamp | Date;
  /** Curated “house classic” pin. */
  onTopShelf?: boolean;
  createdAt?: Timestamp | Date;
  updatedAt?: Timestamp | Date;
}

/** Card/list projection — no ingredients, instructions, or notes payloads. */
export type RecipeSummary = Pick<
  Recipe,
  | 'id'
  | 'ownerId'
  | 'cookbookIds'
  | 'cookbookId'
  | 'title'
  | 'author'
  | 'name'
  | 'slug'
  | 'categories'
  | 'description'
  | 'prep_time'
  | 'cook_time'
  | 'total_time'
  | 'images'
  | 'searchText'
  | 'timesCooked'
  | 'lastCookedAt'
  | 'onTopShelf'
  | 'shareId'
  | 'visibility'
  | 'createdAt'
>;

export type RecipeInput = Omit<
  Recipe,
  | 'id'
  | 'slug'
  | 'createdAt'
  | 'updatedAt'
  | 'cookbookId'
  | 'cookbookIds'
  | 'ownerId'
  | 'searchText'
  | 'timesCooked'
  | 'lastCookedAt'
  | 'onTopShelf'
  | 'shareId'
  | 'visibility'
> & {
  slug?: string;
};

export interface ToMakeRecipeItem {
  id: string;
  title: string;
  name?: string;
  source: string;
  addedAt?: Timestamp | Date;
}
