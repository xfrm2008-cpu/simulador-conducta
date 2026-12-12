import { describe, expect, it } from 'vitest';
import {
  choiceMinutesTable,
  ChoiceSession,
  DEFAULT_CHOICE_PARAMS,
  DEFAULT_OPERANT_PARAMS,
  findTemplate,
  toCsv,
  validateChoiceProtocol,
  type ChoiceMinute,
  type ChoiceProtocol,
} from '../src/engine';

function runProtocol(p: ChoiceProtocol, seed = 5): readonly ChoiceMinute[] {
  const s = new ChoiceSession(p, seed);
  while (!s.done) s.step();
  return s.minuteLog;
}

function run(id: string, seed = 5): Record<string, readonly ChoiceMinute[]> {
  const out: Record<string, readonly ChoiceMinute[]> = {};
  for (const g of findTemplate(id)!.groups) out[g.name] = runProtocol(g.protocol as ChoiceProtocol, seed);
  return out;
}

/** Share of presses and of reinforcers on the left lever after the first 20 minutes. */
function shares(m: readonly ChoiceMinute[]): { b: number; r: number } {
  let bl = 0, br = 0, rl = 0, rr = 0;
  for (const x of m.slice(20)) {
    bl += x.pressesBySide[0];
    br += x.pressesBySide[1];
    rl += x.reinforcersBySide[0];
    rr += x.reinforcersBySide[1];
  }
  return { b: bl / (bl + br), r: rl / (rl + rr) };
}

const proto = (changeoverDelayS?: number): ChoiceProtocol => ({
  version: 1,
  kind: 'choice',
  name: 'test',
  params: { ...DEFAULT_OPERANT_PARAMS, ...DEFAULT_CHOICE_PARAMS },
  phases: [
    {
      name: 'Concurrente',
      schedules: [
        { type: 'VI', value: 30 },
        { type: 'VI', value: 90 },
      ],
      durationS: 1800,
      changeoverDelayS,
    },
  ],
});

describe('choice between two levers (chapter 7)', () => {
  it('matching law: the share of presses tracks the share of reinforcers', () => {
    const g = run('ley-de-igualacion');
    const pts = Object.values(g).map(shares);
    for (const { b, r } of pts) expect(Math.abs(b - r)).toBeLessThan(0.15);
    // Preference orders like the schedules: richer left lever, more left presses.
    const bs = pts.map((p) => p.b);
    for (let i = 1; i < bs.length; i++) expect(bs[i]!).toBeLessThan(bs[i - 1]!);
    // Equal schedules give indifference.
    expect(Math.abs(pts[2]!.b - 0.5)).toBeLessThan(0.15);
  });

  it('ratio schedules push preference further toward the richer lever than interval schedules', () => {
    for (const seed of [5, 6, 7]) {
      const g = run('eleccion-razon', seed);
      const last = (m: readonly ChoiceMinute[]) => shares(m.slice(-50)).b;
      const ratio = last(g['RV 20 (izq.) · RV 40 (der.)']!);
      const interval = last(g['IV 20 s (izq.) · IV 40 s (der.)']!);
      expect(ratio).toBeGreaterThan(0.8);
      expect(ratio).toBeGreaterThan(interval + 0.05);
    }
  });

  it('is deterministic for a given seed', () => {
    const a = runProtocol(proto(), 11);
    const b = runProtocol(proto(), 11);
    expect(b).toEqual(a);
    const c = runProtocol(proto(), 12);
    expect(c).not.toEqual(a);
  });

  it('rejects invalid protocols', () => {
    const bad = proto();
    bad.phases[0]!.schedules = [{ type: 'FR', value: 0 }, { type: 'VI', value: 30 }];
    expect(() => validateChoiceProtocol(bad)).toThrow();
    const mult = proto();
    mult.phases[0]!.schedules[1] = { type: 'MULT' } as never;
    expect(() => validateChoiceProtocol(mult)).toThrow();
  });

  it('exports one CSV row per minute with presses and reinforcers per lever', () => {
    const m = runProtocol(proto());
    const t = choiceMinutesTable(m);
    expect(t.rows).toHaveLength(30);
    const csv = toCsv(t);
    expect(csv).toContain('presiones_izq;presiones_der;reforzadores_izq;reforzadores_der');
  });
});
