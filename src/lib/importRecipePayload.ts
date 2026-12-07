export function readImportPayload(data: unknown): {
  blocks: unknown[];
  finalUrl: string;
  pageImages: string[];
} {
  if (!data || typeof data !== 'object') throw new Error('fetch-failed');
  const record = data as { jsonLd?: unknown; finalUrl?: unknown; pageImages?: unknown };
  if (typeof record.jsonLd !== 'string' || typeof record.finalUrl !== 'string') {
    throw new Error('fetch-failed');
  }
  let blocks: unknown;
  try {
    blocks = JSON.parse(record.jsonLd);
  } catch {
    throw new Error('fetch-failed');
  }
  if (!Array.isArray(blocks)) throw new Error('fetch-failed');
  const pageImages = Array.isArray(record.pageImages)
    ? record.pageImages.filter((url): url is string => typeof url === 'string')
    : [];
  return { blocks, finalUrl: record.finalUrl, pageImages };
}
