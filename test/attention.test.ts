import { describe, expect, it } from 'vitest';
import { AttentionModel, findTemplate, PavlovianSession, RWModel, type PavlovianProtocol, type TrialRecord } from '../src/engine';

const setup = { alpha: { T: 0.3, L: 0.3 }, betaReinforced: 0.5, betaNonreinforced: 0.5, contextAlpha: null };

function run(id: string, seed = 5): Record<string, readonly TrialRecord[]> {
  const out: Record<string, readonly TrialRecord[]> = {};
  for (const g of findTemplate(id)!.groups) {
    const s = new PavlovianSession(g.protocol as PavlovianProtocol, seed);
    while (!s.done) s.step();
    out[g.name] = s.trialLog;
  }
  return out;
}

const inPhase = (log: readonly TrialRecord[], index: number, cue: string) =>
  log.filter((r) => r.phaseIndex === index).map((r) => r.strengths[cue]!);

describe('attention models', () => {
  it('Pearce-Hall: a novel cue starts like RW, and α follows the last surprise', () => {
    const ph = new AttentionModel(setup, { model: 'pearce-hall', rate: 0.1 });
    const rw = new RWModel(setup);
    ph.trial(['T'], 1, 'A');
    rw.trial(['T'], 1, 'A');
    expect(ph.snapshot('A').T).toBeCloseTo(rw.snapshot('A').T!, 10);
    expect(ph.attention().T).toBeCloseTo(0.1 * 1 + 0.9 * 1, 10);
    for (let i = 0; i < 60; i++) ph.trial(['T'], 1, 'A');
    expect(ph.attention().T!).toBeLessThan(0.2);
  });

  it('Pearce-Hall: nonreinforced preexposure lowers α (latent inhibition)', () => {
    const ph = new AttentionModel(setup, { model: 'pearce-hall', rate: 0.1 });
    for (let i = 0; i < 20; i++) ph.trial(['T'], 0, 'A');
    expect(ph.attention().T!).toBeCloseTo(0.9 ** 20, 10);
    expect(ph.attention().L).toBe(1);
  });

  it('Mackintosh: α rises for the best predictor and falls for a redundant one', () => {
    const m = new AttentionModel(setup, { model: 'mackintosh', rate: 0.2 });
    for (let i = 0; i < 20; i++) m.trial(['T'], 1, 'A');
    const aT = m.attention().T!;
    expect(aT).toBeGreaterThan(0.9);
    for (let i = 0; i < 8; i++) m.trial(['T', 'L'], 1, 'A');
    expect(m.attention().L!).toBeLessThan(0.1);
    expect(m.attention().T!).toBeGreaterThan(0.9);
  });
});

describe('chapter 3-4 attention templates', () => {
  it('latent inhibition: slower conditioning after preexposure with attention models, none with RW', () => {
    const g = run('inhibicion-latente');
    const early = (name: string) => inPhase(g[name]!, 1, 'T')[2]!;
    const control = early('Control · Pearce-Hall');
    expect(early('Preexpuesto · Pearce-Hall')).toBeLessThan(control / 2);
    expect(early('Preexpuesto · Mackintosh')).toBeLessThan(control / 2);
    // RW: exactly as a novel tone, 1 − (1 − αβ)^3.
    expect(early('Preexpuesto · Rescorla-Wagner')).toBeCloseTo(1 - 0.85 ** 3, 10);
  });

  it('Hall-Pearce negative transfer: Pearce-Hall predicts slower learning for group 1, Mackintosh faster', () => {
    const g = run('hall-pearce');
    const gain = (name: string) => {
      const v = inPhase(g[name]!, 1, 'T');
      const start = g[name]!.filter((r) => r.phaseIndex === 0).at(-1)!.strengths.T!;
      return v[4]! - start;
    };
    expect(gain('Grupo 1 (tono) · Pearce-Hall')).toBeLessThan(gain('Grupo 2 (luz) · Pearce-Hall') / 2);
    expect(inPhase(g['Grupo 1 (tono) · Mackintosh']!, 1, 'T')[1]!).toBeGreaterThan(inPhase(g['Grupo 2 (luz) · Mackintosh']!, 1, 'T')[1]!);
  });

  it('Mackintosh and Turner: the redundant light is learned less only with Mackintosh', () => {
    const g = run('mackintosh-turner');
    const l = (name: string) => g[name]!.at(-1)!.strengths.L!;
    expect(l('Grupo 2 · Mackintosh')).toBeLessThan(l('Grupo 1 · Mackintosh') / 2);
    expect(l('Grupo 2 · Rescorla-Wagner')).toBeCloseTo(l('Grupo 1 · Rescorla-Wagner'), 1);
  });
});
