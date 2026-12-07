const IMPORT_CODES = [
  'invalid-url',
  'blocked-host',
  'fetch-failed',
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

export function messageForImportCode(code: string): string {
  switch (code) {
    case 'invalid-url':
      return 'Enter a public http or https link.';
    case 'blocked-host':
      return 'That link points at a private address.';
    case 'no-jsonld':
      return 'This page has no structured recipe data. JSON upload is still available.';
    case 'no-recipe':
      return 'This page has no structured recipe. JSON upload is still available.';
    case 'auth-required':
      return 'Sign in again to import a recipe.';
    case 'fetch-failed':
      return "That page didn't respond. JSON upload is still available.";
    default:
      return "Couldn't import that page. JSON upload is still available.";
  }
}
