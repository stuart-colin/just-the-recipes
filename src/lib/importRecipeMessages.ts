const IMPORT_CODES = [
  'invalid-url',
  'blocked-host',
  'fetch-failed',
  'import-blocked',
  'no-jsonld',
  'no-recipe',
  'auth-required',
] as const;

export type ImportCode = (typeof IMPORT_CODES)[number];

export function importCodeFromError(error: unknown): ImportCode | 'unknown' {
  const message = error instanceof Error ? error.message : '';
  const found = IMPORT_CODES.find((code) => message === code || message.endsWith(` ${code}`));
  return found ?? 'unknown';
}

export function messageForImportCode(code: string, options?: { jsonUpload?: boolean }): string {
  const jsonHint = options?.jsonUpload ? ' JSON upload is still available.' : '';
  switch (code) {
    case 'invalid-url':
      return 'Enter a public http or https link.';
    case 'blocked-host':
      return 'That link points at a private address.';
    case 'no-jsonld':
      return `This page has no structured recipe data.${jsonHint}`;
    case 'no-recipe':
      return `This page has no structured recipe.${jsonHint}`;
    case 'auth-required':
      return 'Sign in again to import a recipe.';
    case 'fetch-failed':
      return `That page didn't respond.${jsonHint}`;
    case 'import-blocked':
      return 'Import is blocked on this domain. Paste the recipe text or enter it manually.';
    default:
      return `Couldn't import that page.${jsonHint}`;
  }
}
