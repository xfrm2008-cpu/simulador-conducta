/**
 * Seed sweep for validity audits (see scripts/barrido-semillas.mjs).
 *
 * When SEED_OFFSET is set, every Rng in the engine is seeded with
 * `seed + SEED_OFFSET`, so the whole test suite runs on different random
 * draws. A qualitative result that only holds for the hard-coded seeds of a
 * test shows up as a failure under some offsets. Normal runs (no variable)
 * are untouched.
 */
import { vi } from 'vitest';

vi.mock('../../src/engine/rng', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../../src/engine/rng')>();
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
  const offset = Number(env.SEED_OFFSET ?? 0);
  if (!offset) return mod;
  class OffsetRng extends mod.Rng {
    constructor(seed: number) {
      super(Number.isFinite(seed) ? Math.trunc(seed) + offset : seed);
    }
  }
  return { ...mod, Rng: OffsetRng };
});
