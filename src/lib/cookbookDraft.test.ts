import { describe, expect, it } from 'vitest';
import { normalizeCookbookDraft } from './cookbookDraft';

describe('normalizeCookbookDraft', () => {
  it('trims the title and drops a blank description', () => {
    expect(normalizeCookbookDraft({ title: '  Weeknights  ', description: '   ' })).toEqual({
      title: 'Weeknights',
    });
  });

  it('keeps a description', () => {
    expect(normalizeCookbookDraft({ title: 'Weeknights', description: '  Soups and stews  ' })).toEqual({
      title: 'Weeknights',
      description: 'Soups and stews',
    });
  });

  it('requires a name', () => {
    expect(() => normalizeCookbookDraft({ title: '  ' })).toThrow(/required/);
  });

  it('rejects an overlong name', () => {
    expect(() => normalizeCookbookDraft({ title: 'a'.repeat(121) })).toThrow(/too long/);
  });
});
