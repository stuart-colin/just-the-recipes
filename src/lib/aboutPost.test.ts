import { describe, expect, it } from 'vitest';
import {
  JUMP_TARGETS,
  PUNCHLINE_STAGE,
  RECIPE_SECTION_IDS,
  RECIPE_STAGE,
  pickJumpTarget,
  stageForJumpTarget,
} from './aboutPost';

describe('about post jump targets', () => {
  it('never includes the recipe', () => {
    const ids = JUMP_TARGETS.map((target) => target.id);
    for (const recipeId of RECIPE_SECTION_IDS) {
      expect(ids).not.toContain(recipeId);
    }
  });

  it('only lands before the recipe and the punchline', () => {
    for (const target of JUMP_TARGETS) {
      expect(stageForJumpTarget(target.id)).toBe(target.stage);
      expect(target.stage).toBeLessThan(RECIPE_STAGE);
      expect(target.stage).toBeLessThan(PUNCHLINE_STAGE);
    }
  });

  it('skips the section already on screen', () => {
    const first = JUMP_TARGETS[0].id;
    expect(pickJumpTarget(first, 0)).not.toBe(first);
  });

  it('stays on a real section for any roll', () => {
    const ids = new Set(JUMP_TARGETS.map((target) => target.id));
    let previous: string | null = null;
    for (let step = 0; step < 40; step += 1) {
      const id = pickJumpTarget(previous, (step * 0.17) % 1);
      expect(ids.has(id)).toBe(true);
      expect(RECIPE_SECTION_IDS).not.toContain(id);
      if (previous) expect(id).not.toBe(previous);
      previous = id;
    }
  });
});
