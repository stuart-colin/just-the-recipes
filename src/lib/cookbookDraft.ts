export const COOKBOOK_TITLE_MAX = 120;
export const COOKBOOK_DESCRIPTION_MAX = 1000;

export function normalizeCookbookDraft(input: {
  title: string;
  description?: string;
}): { title: string; description?: string } {
  const title = input.title.trim();
  if (!title) throw new Error('Cookbook name is required.');
  if (title.length > COOKBOOK_TITLE_MAX) throw new Error('Cookbook name is too long.');

  const description = (input.description ?? '').trim();
  if (description.length > COOKBOOK_DESCRIPTION_MAX) throw new Error('Description is too long.');

  return description ? { title, description } : { title };
}
