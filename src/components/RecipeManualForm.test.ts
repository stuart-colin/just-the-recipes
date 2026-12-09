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
  });
});
