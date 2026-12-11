/** Sections a "jump to recipe" click may land on. The recipe itself is never one of them. */
export const JUMP_TARGETS = [
  { id: 'before-we-get-started', stage: 0 },
  { id: 'intro-to-intro', stage: 0 },
  { id: 'the-best', stage: 1 },
  { id: 'tuscany', stage: 1 },
  { id: 'tuscany-taught', stage: 2 },
  { id: 'why-love', stage: 2 },
  { id: 'fall', stage: 2 },
  { id: 'more-fall', stage: 3 },
  { id: 'weeknight', stage: 3 },
  { id: 'healthy', stage: 3 },
  { id: 'ingredients', stage: 3 },
  { id: 'pan', stage: 4 },
  { id: 'salt', stage: 4 },
  { id: 'tips', stage: 4 },
  { id: 'hubs', stage: 4 },
  { id: 'ahead', stage: 4 },
  { id: 'substitute', stage: 4 },
  { id: 'people-also-ask', stage: 4 },
] as const;

export type AboutJumpId = (typeof JUMP_TARGETS)[number]['id'];

/** Rendered in the post, and intentionally absent from {@link JUMP_TARGETS}. */
export const HOW_TO_SECTION_ID = 'how-to-make';
export const RECIPE_CARD_SECTION_ID = 'recipe-card';
export const RECIPE_SECTION_IDS = [HOW_TO_SECTION_ID, RECIPE_CARD_SECTION_ID] as const;

/** First stage that contains the method and the recipe card. */
export const RECIPE_STAGE = 5;
/** Final expand, the actual point of the post. */
export const PUNCHLINE_STAGE = 6;

export function stageForJumpTarget(id: AboutJumpId): number {
  const match = JUMP_TARGETS.find((target) => target.id === id);
  if (!match) {
    throw new Error(`Unknown about-post section: ${id}`);
  }
  return match.stage;
}

function isAboutJumpId(id: string): id is AboutJumpId {
  return JUMP_TARGETS.some((target) => target.id === id);
}

/** Pick a random non-recipe section, avoiding the one already on screen when possible. */
export function pickJumpTarget(previous: string | null, random: number): AboutJumpId {
  const ids = JUMP_TARGETS.map((target) => target.id);
  const pool =
    previous && isAboutJumpId(previous) && ids.length > 1 ? ids.filter((id) => id !== previous) : ids;
  const value = Number.isFinite(random) ? random : 0;
  const index = Math.min(pool.length - 1, Math.max(0, Math.floor(value * pool.length)));
  return pool[index];
}
