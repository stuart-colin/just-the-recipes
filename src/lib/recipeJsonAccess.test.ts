import { describe, expect, it } from 'vitest';
import { hasAdminClaim } from './recipeJsonAccess';

describe('hasAdminClaim', () => {
  it('allows an admin claim', () => {
    expect(hasAdminClaim({ admin: true })).toBe(true);
  });

  it('hides JSON upload without that claim', () => {
    expect(hasAdminClaim(undefined)).toBe(false);
    expect(hasAdminClaim({})).toBe(false);
    expect(hasAdminClaim({ admin: false })).toBe(false);
  });
});
