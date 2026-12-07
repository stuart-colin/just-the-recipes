/** Shared helpers for titled form groups (ingredients / instructions). */

export function findDuplicateGroupTitle<T extends { id: string; title: string }>(
  groups: T[],
  title: string,
  exceptId?: string
): boolean {
  const trimmed = title.trim();
  if (!trimmed) return false;
  return groups.some((group) => group.id !== exceptId && group.title === trimmed);
}

export function canAddGroupTitle<T extends { title: string }>(
  groups: T[],
  title: string
): { ok: true; title: string } | { ok: false; reason: 'empty' | 'duplicate' } {
  const trimmed = title.trim();
  if (!trimmed) return { ok: false, reason: 'empty' };
  if (groups.some((group) => group.title === trimmed)) {
    return { ok: false, reason: 'duplicate' };
  }
  return { ok: true, title: trimmed };
}
