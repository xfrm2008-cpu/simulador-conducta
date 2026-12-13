import { describe, expect, it } from 'vitest';
import { findTemplate, incentiveFactor, OperantSession, type MinuteRecord, type OperantProtocol } from '../src/engine';

function run(id: string, seed = 3): Record<string, readonly MinuteRecord[]> {
  const out: Record<string, readonly MinuteRecord[]> = {};
  for (const g of findTemplate(id)!.groups) {
    const s = new OperantSession(g.protocol as OperantProtocol, seed);
    while (!s.done) s.step();
    out[g.name] = s.minuteLog;
  }
  return out;
}

const sum = (m: readonly MinuteRecord[], from = 0, to = m.length) => m.slice(from, to).reduce((a, r) => a + r.presses, 0);
const inPhase = (m: readonly MinuteRecord[], i: number) => m.filter((r) => r.phaseIndex === i);

describe('motivation (chapters 2 and 9)', () => {
  it('incentive factor is 1 for one pellet and saturates', () => {
    expect(incentiveFactor(1)).toBe(1);
    expect(incentiveFactor(4)).toBeCloseTo(1.6, 10);
    expect(incentiveFactor(100)).toBeLessThan(2);
  });

  it('bigger reinforcers: faster acquisition and higher rate', () => {
    const g = run('magnitud-reforzador');
    expect(sum(g['4 bolitas']!, 0, 10)).toBeGreaterThan(1.5 * sum(g['1 bolita']!, 0, 10));
    expect(sum(g['4 bolitas']!, 20)).toBeGreaterThan(sum(g['1 bolita']!, 20));
  });

  it('delayed reinforcers are learned more slowly, the longer the delay', () => {
    const g = run('demora-reforzador');
    const s = (n: string) => g[n]!.at(-1)!.strength;
    expect(s('Demora de 4 s')).toBeLessThan(s('Sin demora'));
    expect(s('Demora de 16 s')).toBeLessThan(s('Demora de 4 s') / 2);
  });

  it('successive negative contrast: the shifted rat drops below the always-small one, then recovers', () => {
    const g = run('contraste-negativo');
    const small = inPhase(g['Siempre 1 bolita']!, 1);
    const shifted = inPhase(g['4 bolitas → 1 bolita']!, 1);
    // From minute 2 on: in the first minute or two the shifted rat has not yet
    // collected (tasted) a 1-pellet reinforcer, so its rate is still high.
    expect(sum(shifted, 2, 10)).toBeLessThan(0.75 * sum(small, 2, 10));
    expect(sum(shifted, 20)).toBeGreaterThan(0.75 * sum(small, 20));
  });

  it('more deprivation, more responses in extinction (Perin)', () => {
    const g = run('privacion-extincion');
    expect(sum(inPhase(g['22 h sin comer']!, 1))).toBeGreaterThan(1.5 * sum(inPhase(g['3 h sin comer']!, 1)));
  });

  it('partial reinforcement extinction effect', () => {
    const g = run('reforzamiento-parcial');
    const last = (n: string) => sum(inPhase(g[n]!, 1), 15);
    expect(sum(inPhase(g['Parcial (RV 5)']!, 1))).toBeGreaterThan(1.5 * sum(inPhase(g['Continuo (RFC)']!, 1)));
    expect(last('Parcial (RV 5)')).toBeGreaterThan(last('Continuo (RFC)'));
  });

  it('protocols saved without the new parameters still run with their defaults', () => {
    const p = findTemplate('extincion-operante')!.groups[0]!.protocol as OperantProtocol;
    const { incentiveRate: _a, contrastGain: _b, delayDiscount: _c, ...old } = p.params;
    const s = new OperantSession({ ...p, params: old as OperantProtocol['params'] }, 1);
    while (!s.done) s.step();
    expect(s.minuteLog.length).toBeGreaterThan(10);
  });
});

describe('variable-interval schedules', () => {
  it('Fleshler-Hoffman intervals average the programmed mean and stay bounded', async () => {
    const { Rng } = await import('../src/engine/rng');
    const rng = new Rng(5);
    const xs = Array.from({ length: 12000 }, () => rng.fleshlerHoffman(60));
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean).toBeGreaterThan(57);
    expect(mean).toBeLessThan(63);
    expect(Math.max(...xs)).toBeLessThanOrEqual(60 * (1 + Math.log(12)) + 1e-9);
  });

  it('a well-trained rat on VI keeps its strength when nothing changes (any seed)', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const vi60 = run('programas-reforzamiento', seed)['Intervalo variable (IV 60 s)']!;
      const small = run('contraste-negativo', seed)['Siempre 1 bolita']!;
      expect(Math.min(...vi60.map((r) => r.strength))).toBeGreaterThan(0.95);
      expect(Math.min(...small.map((r) => r.strength))).toBeGreaterThan(0.95);
    }
  });
});
