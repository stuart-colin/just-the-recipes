import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { recipeFromJsonLd } from './schemaRecipe';
import { validateRecipeInput } from './validation';

const require = createRequire(import.meta.url);
const { checkRecipeUrl } = require('../../functions/safeUrl.js') as {
  checkRecipeUrl: (input: unknown) => { ok: true; href: string; hostname: string } | { ok: false; code: string };
};
const { extractJsonLd } = require('../../functions/extractJsonLd.js') as {
  extractJsonLd: (html: string) => unknown[];
};
const { extractPageImageUrls } = require('../../functions/extractPageImages.js') as {
  extractPageImageUrls: (html: string) => string[];
};

const source = 'https://example.com/chili';

describe('recipeFromJsonLd', () => {
  it('maps a schema.org Recipe inside @graph', () => {
    const recipe = recipeFromJsonLd(
      {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'BreadcrumbList', itemListElement: [] },
          {
            '@type': ['https://schema.org/Recipe'],
            name: 'Weeknight Chili',
            author: { '@type': 'Person', name: 'Ada Lovelace' },
            description: '<p>A <b>bold</b> pot.</p>',
            recipeIngredient: ['1 lb beef', 'fish &amp; chips'],
            recipeInstructions: [
              {
                '@type': 'HowToSection',
                name: 'Prep',
                itemListElement: [
                  { '@type': 'HowToStep', text: 'Chop the onions.' },
                  { '@type': 'HowToStep', text: 'Brown the beef.' },
                ],
              },
              'Simmer for an hour.',
            ],
            prepTime: 'PT20M',
            cookTime: 'PT1H30M',
            totalTime: 'PT1H50M',
            recipeYield: '6 servings',
            recipeCategory: 'Dinner',
            recipeCuisine: ['American', 'Tex-Mex'],
            keywords: 'chili, weeknight, Dinner',
            image: [
              { '@type': 'ImageObject', url: 'https://cdn.example.com/chili.jpg' },
              'https://cdn.example.com/chili-2.jpg',
              'javascript:alert(1)',
            ],
            nutrition: { '@type': 'NutritionInformation', calories: '420 calories' },
          },
        ],
      },
      source
    );

    expect(recipe).toMatchObject({
      title: 'Weeknight Chili',
      author: 'Ada Lovelace',
      description: 'A bold pot.',
      ingredients: [{ items: [{ name: 'beef', quantity: 1, unit: 'lb' }, 'fish & chips'] }],
      instructions: [
        { title: 'Prep', steps: ['Chop the onions.', 'Brown the beef.'] },
        { steps: ['Simmer for an hour.'] },
      ],
      prep_time: '20 min',
      cook_time: '1 hr 30 min',
      total_time: '1 hr 50 min',
      servings: '6 servings',
      categories: ['Dinner', 'American', 'Tex-Mex', 'chili', 'weeknight'],
      images: {
        main: 'https://cdn.example.com/chili.jpg',
        gallery: ['https://cdn.example.com/chili-2.jpg'],
      },
      calories_per_serving: 420,
      source,
    });
    expect(validateRecipeInput(recipe)).toMatchObject({ title: 'Weeknight Chili' });
  });

  it('reads a recipe nested as mainEntity', () => {
    const recipe = recipeFromJsonLd(
      {
        '@type': 'WebPage',
        mainEntity: { '@type': 'Recipe', name: 'Soup', recipeIngredient: ['water'] },
      },
      source
    );
    expect(recipe?.title).toBe('Soup');
    expect(recipe?.ingredients).toEqual([{ items: ['water'] }]);
  });

  it('keeps already-readable times and splits newline steps', () => {
    const recipe = recipeFromJsonLd(
      {
        '@type': 'Recipe',
        name: 'Beans',
        prepTime: '15 minutes',
        recipeInstructions: 'Soak overnight.\nSimmer.',
      },
      source
    );
    expect(recipe?.prep_time).toBe('15 minutes');
    expect(recipe?.instructions).toEqual([{ steps: ['Soak overnight.', 'Simmer.'] }]);
  });

  it('keeps one copy when a page lists the same photo at several sizes', () => {
    const wordpress = recipeFromJsonLd(
      {
        '@type': 'Recipe',
        name: 'Broccoli Cheddar Soup',
        image: [
          'https://www.skinnytaste.com/wp-content/uploads/2023/03/Broccoli-Cheddar-Soup-8-500x500.jpg',
          'https://www.skinnytaste.com/wp-content/uploads/2023/03/Broccoli-Cheddar-Soup-8.jpg',
          'https://www.skinnytaste.com/wp-content/uploads/2023/03/Broccoli-Cheddar-Soup-8-500x375.jpg',
          'https://www.skinnytaste.com/wp-content/uploads/2023/03/Broccoli-Cheddar-Soup-8-480x270.jpg',
        ],
      },
      source
    );
    expect(wordpress?.images).toEqual({
      main: 'https://www.skinnytaste.com/wp-content/uploads/2023/03/Broccoli-Cheddar-Soup-8.jpg',
    });

    const nyt = recipeFromJsonLd(
      {
        '@type': 'Recipe',
        name: 'Espresso Martini',
        image: [
          {
            '@id': 'nyt://image/abc#facebookJumbo',
            '@type': 'ImageObject',
            url: 'https://static01.nyt.com/images/martini-facebookJumbo.jpg',
            width: '1050',
            height: '549',
          },
          {
            '@id': 'nyt://image/abc#superJumbo',
            '@type': 'ImageObject',
            url: 'https://static01.nyt.com/images/martini-superJumbo.jpg',
            width: '2048',
            height: '1365',
          },
        ],
      },
      source
    );
    expect(nyt?.images).toEqual({
      main: 'https://static01.nyt.com/images/martini-superJumbo.jpg',
    });
  });

  it('keeps a step photo and page photos that share the hero name', () => {
    const recipe = recipeFromJsonLd(
      {
        '@type': 'Recipe',
        name: 'Broccoli Cheddar Soup',
        image: 'https://www.skinnytaste.com/wp-content/uploads/2023/03/Broccoli-Cheddar-Soup-8.jpg',
        recipeInstructions: [
          {
            '@type': 'HowToStep',
            text: 'Simmer.',
            image: 'https://cdn.example.com/steps/simmer.jpg',
          },
        ],
      },
      source,
      [
        'https://www.skinnytaste.com/wp-content/uploads/2023/03/Broccoli-Cheddar-Soup-6.jpg',
        'https://www.skinnytaste.com/wp-content/uploads/2023/03/Broccoli-Cheddar-Soup-Ingredients-Labeled.jpg',
        'https://www.skinnytaste.com/wp-content/uploads/2013/12/Baked-Salmon-Cakes-6.jpg',
        'https://www.skinnytaste.com/wp-content/uploads/2023/01/skinnytaste-logo.png',
      ]
    );
    expect(recipe?.images).toEqual({
      main: 'https://www.skinnytaste.com/wp-content/uploads/2023/03/Broccoli-Cheddar-Soup-8.jpg',
      gallery: [
        'https://cdn.example.com/steps/simmer.jpg',
        'https://www.skinnytaste.com/wp-content/uploads/2023/03/Broccoli-Cheddar-Soup-6.jpg',
        'https://www.skinnytaste.com/wp-content/uploads/2023/03/Broccoli-Cheddar-Soup-Ingredients-Labeled.jpg',
      ],
    });
  });

  it('returns null when the page has no Recipe', () => {
    expect(recipeFromJsonLd({ '@type': 'Article', headline: 'Nope' }, source)).toBeNull();
    expect(recipeFromJsonLd({ '@type': 'Recipe' }, source)).toBeNull();
  });
});

describe('checkRecipeUrl', () => {
  it('accepts a public http(s) URL', () => {
    expect(checkRecipeUrl('https://example.com/recipes/chili')).toMatchObject({
      ok: true,
      hostname: 'example.com',
    });
    expect(checkRecipeUrl('https://1.1.1.1/foo')).toMatchObject({ ok: true, hostname: '1.1.1.1' });
    expect(checkRecipeUrl('http://[2001:4860:4860::8888]/')).toMatchObject({
      ok: true,
      hostname: '2001:4860:4860::8888',
    });
  });

  it('rejects non-http URLs, credentials, and overlong input', () => {
    expect(checkRecipeUrl('ftp://example.com')).toMatchObject({ ok: false, code: 'invalid-url' });
    expect(checkRecipeUrl('javascript:alert(1)')).toMatchObject({ ok: false, code: 'invalid-url' });
    expect(checkRecipeUrl('https://user:pass@example.com/a')).toMatchObject({
      ok: false,
      code: 'invalid-url',
    });
    expect(checkRecipeUrl(`https://example.com/${'a'.repeat(2100)}`)).toMatchObject({
      ok: false,
      code: 'invalid-url',
    });
    expect(checkRecipeUrl('')).toMatchObject({ ok: false, code: 'invalid-url' });
  });

  it('rejects loopback, private, link-local, and metadata targets', () => {
    const blocked = [
      'http://127.0.0.1/',
      'http://2130706433/',
      'http://0177.0.0.1/',
      'http://10.1.2.3/',
      'http://192.168.1.9/',
      'http://172.16.0.4/',
      'http://169.254.169.254/',
      'http://localhost/admin',
      'http://metadata.google.internal/computeMetadata/v1/',
      'http://[::1]/',
      'http://[::ffff:127.0.0.1]/',
      'http://[fc00::1]/',
      'http://[fe80::1]/',
      'http://[2002:7f00:1::]/',
    ];
    for (const url of blocked) {
      expect(checkRecipeUrl(url), url).toMatchObject({ ok: false, code: 'blocked-host' });
    }
  });
});

describe('extractPageImageUrls', () => {
  it('keeps the largest photo in a srcset and skips logos', () => {
    const html = `
      <img src="https://example.com/logo.png" alt="logo">
      <img src="data:image/svg+xml,foo" data-lazy-srcset="https://example.com/soup-6-500x750.jpg 500w, https://example.com/soup-6.jpg 1200w">
    `;
    expect(extractPageImageUrls(html)).toEqual(['https://example.com/soup-6.jpg']);
  });
});

describe('extractJsonLd', () => {
  it('parses JSON-LD script tags and skips broken ones', () => {
    const html = `
      <script type="application/ld+json">{not json}</script>
      <script id="recipe" type="application/ld+json">
        {"@type":"Recipe","name":"Soup"}
      </script>
    `;
    expect(extractJsonLd(html)).toEqual([{ '@type': 'Recipe', name: 'Soup' }]);
  });
});
