import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import RecipeManualForm from './RecipeManualForm';

describe('RecipeManualForm', () => {
  it('shows imported photos and a one-line ingredient', () => {
    const html = renderToStaticMarkup(
      createElement(RecipeManualForm, {
        initialRecipe: {
          title: 'Soup',
          description: 'A bold pot.',
          ingredients: [
            {
              items: [
                { quantity: 1, unit: 'cup', name: 'broccoli' },
                'About 2 cups stock',
                'salt to taste',
              ],
            },
          ],
          images: {
            main: 'https://cdn.example.com/soup.jpg',
            gallery: ['https://cdn.example.com/soup-2.jpg'],
          },
        },
        onSubmit: async () => true,
        submitLabel: 'Add recipe',
      })
    );

    expect(html).toContain('A bold pot.');
    expect(html).toContain('broccoli');
    expect(html).toContain('About 2 cups stock');
    expect(html).toContain('salt to taste');
    expect(html).toContain('Add amounts');
    expect(html).toContain('Use as main');
    expect(html).toContain('https://cdn.example.com/soup.jpg');
    expect(html).toContain('https://cdn.example.com/soup-2.jpg');
    expect(html).toContain('Add recipe');
    expect(html).not.toContain('>Qty<');
    expect(html).not.toContain('Delete recipe');
  });

  it('puts delete on the left and cancel with save on the right', () => {
    const html = renderToStaticMarkup(
      createElement(RecipeManualForm, {
        initialRecipe: { title: 'Soup' },
        onSubmit: async () => true,
        submitLabel: 'Save changes',
        onCancel: () => {},
        onDelete: () => {},
      })
    );

    const footer = html.slice(html.indexOf('data-slot="dialog-footer"'));
    const deleteAt = footer.indexOf('Delete recipe');
    const cancelAt = footer.indexOf('>Cancel<');
    const saveAt = footer.indexOf('Save changes');
    expect(deleteAt).toBeGreaterThan(-1);
    expect(cancelAt).toBeGreaterThan(deleteAt);
    expect(saveAt).toBeGreaterThan(cancelAt);
    expect(footer).toContain('justify-between');
  });
});
