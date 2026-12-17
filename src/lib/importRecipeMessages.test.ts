import { describe, expect, it } from 'vitest';
import { importCodeFromError, messageForImportCode } from './importRecipeMessages';

describe('importRecipeMessages', () => {
  it('reads a callable error code from the message', () => {
    expect(importCodeFromError(new Error('no-jsonld'))).toBe('no-jsonld');
    expect(importCodeFromError(new Error('blocked-host'))).toBe('blocked-host');
    expect(importCodeFromError(new Error('something else'))).toBe('unknown');
  });

  it('mentions JSON upload only for people who can use it', () => {
    expect(messageForImportCode('no-recipe')).not.toMatch(/JSON upload/);
    expect(messageForImportCode('no-recipe', { jsonUpload: true })).toMatch(/JSON upload/);
    expect(messageForImportCode('invalid-url')).toMatch(/http/);
    expect(messageForImportCode('unknown')).not.toMatch(/JSON upload/);
    expect(messageForImportCode('unknown', { jsonUpload: true })).toMatch(/JSON upload/);
  });

  it('points a blocked import at manual entry', () => {
    expect(messageForImportCode('import-blocked')).toBe(
      'Import is blocked on this domain. Paste the recipe text or enter it manually.'
    );
    expect(messageForImportCode('import-blocked', { jsonUpload: true })).not.toMatch(/JSON/);
    expect(importCodeFromError(new Error('import-blocked'))).toBe('import-blocked');
  });
});
