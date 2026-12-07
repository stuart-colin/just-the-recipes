import { describe, expect, it } from 'vitest';
import { importCodeFromError, messageForImportCode } from './importRecipeMessages';

describe('importRecipeMessages', () => {
  it('reads a callable error code from the message', () => {
    expect(importCodeFromError(new Error('no-jsonld'))).toBe('no-jsonld');
    expect(importCodeFromError(new Error('blocked-host'))).toBe('blocked-host');
    expect(importCodeFromError(new Error('something else'))).toBe('unknown');
  });

  it('points a missing recipe back at JSON upload', () => {
    expect(messageForImportCode('no-recipe')).toMatch(/JSON upload/);
    expect(messageForImportCode('invalid-url')).toMatch(/http/);
    expect(messageForImportCode('unknown')).toMatch(/JSON upload/);
  });
});
