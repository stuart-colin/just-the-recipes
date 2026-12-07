import { describe, expect, it } from 'vitest';
import { validateRecipeInput } from './validation';

describe('validateRecipeInput', () => {
  it('requires a title', () => {
    expect(() => validateRecipeInput({})).toThrow();
  });

  it('accepts a minimal recipe', () => {
    const result = validateRecipeInput({ title: 'Soup' });
    expect(result.title).toBe('Soup');
  });

  it('rejects javascript source URLs', () => {
    expect(() =>
      validateRecipeInput({ title: 'Bad', source: 'javascript:alert(1)' })
    ).toThrow();
  });
});
