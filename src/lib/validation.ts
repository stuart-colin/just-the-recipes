import { z } from 'zod';
import { isAllowedHttpUrl } from './utils';

const optionalHttpUrl = z
  .string()
  .max(2048)
  .optional()
  .nullable()
  .refine((v) => !v || isAllowedHttpUrl(v), { message: 'URL must be http or https' });

const ingredientItemSchema = z.union([
  z.string().max(500),
  z.object({
    name: z.string().max(200),
    quantity: z.union([z.number(), z.string().max(50), z.null()]).optional(),
    unit: z.string().max(50).optional(),
    description: z.string().max(500).optional(),
  }),
]);

export const recipeInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  author: z.string().max(200).optional(),
  name: z.string().max(200).optional(),
  description: z.string().max(5000).optional(),
  source: optionalHttpUrl,
  prep_time: z.string().max(100).optional(),
  cook_time: z.string().max(100).optional(),
  inactive_time: z.string().max(100).optional(),
  total_time: z.string().max(100).optional(),
  servings: z.union([z.number(), z.string().max(50), z.null()]).optional(),
  serving_size: z.string().max(100).optional(),
  calories_per_serving: z.union([z.number(), z.string().max(50), z.null()]).optional(),
  rating: z
    .object({
      average: z.union([z.string(), z.number()]).optional(),
      votes: z.union([z.string(), z.number()]).optional(),
    })
    .optional(),
  categories: z.array(z.string().max(100)).max(50).optional(),
  notes: z.array(z.string().max(2000)).max(100).optional(),
  images: z
    .object({
      main: optionalHttpUrl,
      gallery: z.array(z.string().max(2048)).max(20).optional(),
    })
    .passthrough()
    .optional(),
  ingredients: z
    .array(
      z.object({
        title: z.string().max(200).optional(),
        items: z.array(ingredientItemSchema).max(200),
      })
    )
    .max(50)
    .optional(),
  instructions: z
    .array(
      z.object({
        title: z.string().max(200).optional(),
        steps: z.array(z.string().max(5000)).max(200),
      })
    )
    .max(50)
    .optional(),
  slug: z.string().max(200).optional(),
});

export type ValidatedRecipeInput = z.infer<typeof recipeInputSchema>;

export function validateRecipeInput(data: unknown): ValidatedRecipeInput {
  return recipeInputSchema.parse(data);
}
