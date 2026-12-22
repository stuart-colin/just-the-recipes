import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { slugify } from './utils';

const require = createRequire(import.meta.url);
const shareOg = require('../../functions/shareOg.js') as {
  slugify: (text: string) => string;
  parseSharePath: (
    pathname: string
  ) => { kind: 'cookbook' | 'recipe'; code: string; slug: string | null } | null;
  injectPreviewTags: (
    shellHtml: string,
    meta: { title: string; description: string; image: string; url: string }
  ) => string;
};

const SHELL = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Just the Recipes</title>
    <script type="module" crossorigin src="/assets/index-abc123.js"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

const META = {
  title: 'Mom\'s "Best" Pie $& <script>',
  description: 'Flaky & good',
  image: 'https://example.com/pie.jpg',
  url: 'https://just-the-recipes.web.app/s/pies/x7k2m9q',
};

describe('parseSharePath', () => {
  it('parses cookbook and recipe share paths', () => {
    expect(shareOg.parseSharePath('/s/weeknight-dinners/x7k2m9q')).toEqual({
      kind: 'cookbook',
      code: 'x7k2m9q',
      slug: null,
    });
    expect(shareOg.parseSharePath('/s/weeknight-dinners/x7k2m9q/chocolate-chip-cookies')).toEqual({
      kind: 'cookbook',
      code: 'x7k2m9q',
      slug: 'chocolate-chip-cookies',
    });
    expect(shareOg.parseSharePath('/r/weeknight-dinners/x7k2m9q')).toEqual({
      kind: 'recipe',
      code: 'x7k2m9q',
      slug: null,
    });
  });

  it('ignores the name segment', () => {
    expect(shareOg.parseSharePath('/s/old-name/x7k2m9q')?.code).toBe('x7k2m9q');
    expect(shareOg.parseSharePath('/r/old-name/x7k2m9q')?.code).toBe('x7k2m9q');
  });

  it('rejects old-style and malformed paths', () => {
    expect(shareOg.parseSharePath('/s/3f9a2c71e04b4d8e9a1f6c2b5d7e8a90')).toBeNull();
    expect(shareOg.parseSharePath('/s/3f9a2c71e04b4d8e9a1f6c2b5d7e8a90/r/pie')).toBeNull();
    expect(shareOg.parseSharePath('/s/')).toBeNull();
    expect(shareOg.parseSharePath('/s/name/x7k2m9q/pie/extra')).toBeNull();
    expect(shareOg.parseSharePath('/s/name/x7k2m9q/%E0%A4%A')).toBeNull();
    expect(shareOg.parseSharePath('/r/name/x7k2m9q/extra')).toBeNull();
    expect(shareOg.parseSharePath('/r/name')).toBeNull();
  });
});

describe('injectPreviewTags', () => {
  const html = shareOg.injectPreviewTags(SHELL, META);

  it('keeps the app shell so browsers load the app instead of redirecting', () => {
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('src="/assets/index-abc123.js"');
    expect(html).not.toContain('location.replace');
  });

  it('replaces the title and adds escaped preview tags', () => {
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html).not.toContain('<title>Just the Recipes</title>');
    expect(html).toContain('<title>Mom&#39;s &quot;Best&quot; Pie $&amp; &lt;script&gt;</title>');
    expect(html).toContain('<meta property="og:url" content="https://just-the-recipes.web.app/s/pies/x7k2m9q" />');
    expect(html).not.toContain('<script>');
  });

  it('does not duplicate tags when the shell already has preview tags', () => {
    const twice = shareOg.injectPreviewTags(html, META);
    expect(twice.match(/<title>/g)).toHaveLength(1);
    expect(twice.match(/og:title/g)).toHaveLength(1);
  });
});

describe('slugify parity', () => {
  it('matches the app slugify so canonical names agree', () => {
    for (const title of ["Mom's Pasta", 'Café Crème', '  Weeknight  Dinners!! ', '---']) {
      expect(shareOg.slugify(title)).toBe(slugify(title));
    }
  });
});
