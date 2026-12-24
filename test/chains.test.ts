import { describe, expect, it } from 'vitest';
import {
  DEFAULT_OPERANT_PARAMS,
  findTemplate,
  fitHyperbola,
  herrnsteinFactor,
  operantMinutesTable,
  OperantSession,
  toCsv,
  validateOperantProtocol,
  type MinuteRecord,
  type OperantProtocol,
} from '../src/engine';

const SEED = 4;

function run(id: string, seed = SEED): Record<string, readonly MinuteRecord[]> {
  const out: Record<string, readonly MinuteRecord[]> = {};
  for (const g of findTemplate(id)!.groups) {
    const s = new OperantSession(g.protocol as OperantProtocol, seed);
    while (!s.done) s.step();
    out[g.name] = s.minuteLog;
  }
  return out;
}

/** Presses per minute in one link of a chain over a set of minutes. */
function linkRate(minutes: readonly MinuteRecord[], link: number): number {
  let presses = 0;
  let seconds = 0;
  for (const m of minutes) {
    presses += m.linkPresses?.[link] ?? 0;
    seconds += m.linkSeconds?.[link] ?? 0;
  }
  return (60 * presses) / seconds;
}

describe("Herrnstein's hyperbola (chapter 7, pp. 264-266)", () => {
  it('the rate factor is 1 at one reinforcer per minute and saturates at 1 + Re', () => {
    expect(herrnsteinFactor(1, 0.5)).toBeCloseTo(1, 10);
    expect(herrnsteinFactor(0, 0.5)).toBe(0);
    expect(herrnsteinFactor(1000, 0.5)).toBeLessThan(1.5);
    expect(herrnsteinFactor(1000, 0.5)).toBeGreaterThan(1.49);
    expect(herrnsteinFactor(0.1, 0)).toBe(1);
  });

  it('fits k and Re of a hyperbola', () => {
    const pts = [5, 20, 60, 120, 300].map((r) => ({ r, b: (50 * r) / (r + 30) }));
    const fit = fitHyperbola(pts)!;
    expect(fit.k).toBeCloseTo(50, 0);
    expect(fit.re).toBeGreaterThan(27);
    expect(fit.re).toBeLessThan(33);
  });

  it('response rate rises with the reinforcement rate, quickly at first and then levelling off', () => {
    // One rat per schedule is noisy (as in real data), so average four seeds.
    const seeds = [1, 2, 3, 4];
    const runs = seeds.map((seed) => Object.values(run('hiperbola-herrnstein', seed)));
    const pts = runs[0]!.map((_, i) => {
      const rows = runs.flatMap((r) => r[i]!.slice(10));
      return {
        r: (60 * rows.reduce((a, x) => a + x.reinforcers, 0)) / rows.length,
        b: rows.reduce((a, x) => a + x.presses, 0) / rows.length,
      };
    });
    // The two richest schedules are close to the plateau, so they may tie.
    expect(pts[2]!.b).toBeLessThan(1.03 * pts[0]!.b);
    expect(pts[4]!.b).toBeLessThan(pts[2]!.b);
    // Groups go from IV 10 s (richest) to IV 240 s (leanest).
    expect(pts[0]!.b).toBeGreaterThan(1.7 * pts[4]!.b);
    // Concave: the curve is steeper among lean schedules than among rich ones.
    const slope = (i: number, j: number) => (pts[i]!.b - pts[j]!.b) / (pts[i]!.r - pts[j]!.r);
    expect(slope(2, 4)).toBeGreaterThan(2 * slope(0, 2));
    const fit = fitHyperbola(pts)!;
    expect(fit.k).toBeGreaterThan(30);
    expect(fit.k).toBeLessThan(70);
  });
});

describe('conditioned reinforcement and chains (chapter 7, pp. 254-256)', () => {
  it('pressing in the dark increases when it turns on the light that signalled food', () => {
    const g = run('reforzamiento-condicionado');
    const chain = g['Presionar a oscuras enciende la luz']!.filter((m) => m.phaseIndex === 2);
    const control = g['Control: la luz no depende de la rata']!.filter((m) => m.phaseIndex === 2);
    const darkChain = linkRate(chain.slice(-10), 0);
    const dark = control.filter((m) => m.stimulus === null);
    const darkControl = dark.reduce((a, m) => a + m.presses, 0) / dark.length;
    expect(darkChain).toBeGreaterThan(1.5 * darkControl);
    // It grows during the test.
    expect(darkChain).toBeGreaterThan(linkRate(chain.slice(0, 5), 0));
  });

  it('in a chain the rat presses faster the closer the link is to food, and less at the start than in a tandem', () => {
    const g = run('cadena-conducta');
    const chain = g['Cadena: nada → tono → luz → comida']!.filter((m) => m.phaseIndex === 1).slice(20);
    const tandem = g['Tándem: sin señales']!.filter((m) => m.phaseIndex === 1).slice(20);
    const c = [0, 1, 2].map((i) => linkRate(chain, i));
    expect(c[0]!).toBeLessThan(c[1]!);
    expect(c[1]!).toBeLessThan(c[2]!);
    expect(c[0]!).toBeLessThan(linkRate(tandem, 0));
  });

  it('a click at the response bridges a delay of reinforcement', () => {
    const g = run('clic-demora');
    const late = (n: string) => g[n]!.slice(20).reduce((a, m) => a + m.presses, 0);
    expect(late('Demora de 8 s con clic')).toBeGreaterThan(1.5 * late('Demora de 8 s'));
    expect(late('Demora de 8 s con clic')).toBeLessThanOrEqual(late('Sin demora'));
  });

  it('validates chained schedules', () => {
    const base = findTemplate('cadena-conducta')!.groups[0]!.protocol as OperantProtocol;
    const short: OperantProtocol = structuredClone(base);
    short.phases[1]!.schedule.components = short.phases[1]!.schedule.components!.slice(0, 1);
    expect(() => validateOperantProtocol(short)).toThrow();
    const unknown: OperantProtocol = structuredClone(base);
    unknown.phases[1]!.schedule.components![1]!.stimulus = 'Z';
    expect(() => validateOperantProtocol(unknown)).toThrow();
    const nested: OperantProtocol = structuredClone(base);
    nested.phases[1]!.schedule.components![0]!.schedule = { type: 'CHAIN', components: [] };
    expect(() => validateOperantProtocol(nested)).toThrow();
  });

  it('exports presses and time per link to CSV', () => {
    const p: OperantProtocol = {
      version: 1,
      kind: 'operant',
      name: 't',
      stimuli: [{ id: 'L', label: 'Luz', kind: 'light', alpha: 0.3 }],
      params: { ...DEFAULT_OPERANT_PARAMS },
      phases: [
        {
          name: 'c',
          schedule: {
            type: 'CHAIN',
            components: [
              { stimulus: null, schedule: { type: 'VI', value: 10 } },
              { stimulus: 'L', schedule: { type: 'VI', value: 10 } },
            ],
          },
          durationS: 300,
        },
      ],
    };
    const s = new OperantSession(p, 1);
    while (!s.done) s.step();
    const t = operantMinutesTable(s.minuteLog);
    expect(t.columns).toContain('presiones_eslabon_2');
    const secs = t.rows.map((r) => Number(r['segundos_eslabon_1']) + Number(r['segundos_eslabon_2']));
    for (const x of secs) expect(x).toBeCloseTo(60, 6);
    expect(toCsv(t)).toContain('segundos_eslabon_1');
  });
});
