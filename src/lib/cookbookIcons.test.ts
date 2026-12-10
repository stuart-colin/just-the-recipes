import { describe, expect, it } from 'vitest';
import { cookbookIconName } from './cookbookIcons';

describe('cookbookIconName', () => {
  it('keeps a known icon', () => {
    expect(cookbookIconName('BookOpen')).toBe('BookOpen');
  });

  it('drops a blank or unknown icon', () => {
    expect(cookbookIconName('')).toBeUndefined();
    expect(cookbookIconName(null)).toBeUndefined();
    expect(cookbookIconName('NotAnIcon')).toBeUndefined();
  });
});