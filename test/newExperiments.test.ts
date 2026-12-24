import { describe, expect, it } from 'vitest';
import { PavlovianSession } from '../src/engine/pavlovianSession';
import { TEMPLATES } from '../src/engine/templates';
import type { PavlovianProtocol } from '../src/engine/protocol';

function runPavlovian(p: PavlovianProtocol, seed: number) {
  const s = new PavlovianSession(p, seed);
  while (!s.done) s.step();
  return s.trialLog;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('Drug tolerance (Siegel, 1975; fig. 2.12)', () => {
  const t = TEMPLATES.find((x) => x.id === 'tolerancia-morfina')!;
  const latencies = (g: number, phase: string) => {
    const xs: number[] = [];
    for (let seed = 1; seed <= 20; seed++)
      for (const r of runPavlovian(t.groups[g]!.protocol as PavlovianProtocol, seed)) if (r.phaseName === phase) xs.push(r.pawLickLatencyS!);
    return mean(xs);
  };
  it('tolerance develops over the injections', () => {
    const first: number[] = [];
    const last: number[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      const log = runPavlovian(t.groups[0]!.protocol as PavlovianProtocol, seed);
      first.push(log[0]!.pawLickLatencyS!);
      last.push(log[7]!.pawLickLatencyS!);
    }
    expect(mean(first)).toBeGreaterThan(22);
    expect(mean(last)).toBeLessThan(15);
  });
  it('is lost in another room and shows a compensatory response with saline', () => {
    const same = latencies(0, 'Prueba: morfina en A');
    const other = latencies(1, 'Prueba: morfina en A');
    expect(same).toBeLessThan(15);
    expect(other).toBeGreaterThan(22);
    const salineSame = latencies(0, 'Prueba: salina en A');
    const salineOther = latencies(1, 'Prueba: salina en A');
    expect(salineSame).toBeLessThan(6);
    expect(salineOther).toBeGreaterThan(7.5);
  });
});

describe('Self-generated priming of the CS (Sunsay, Stetson & Bouton, 2004; fig. 4.11)', () => {
  const t = TEMPLATES.find((x) => x.id === 'autopreparacion-ec')!;
  const overBaseline = (g: number) => {
    const xs: number[] = [];
    for (let seed = 1; seed <= 12; seed++)
      for (const r of runPavlovian(t.groups[g]!.protocol as PavlovianProtocol, seed)) if (!r.label.includes('preparación')) xs.push(r.csEntries! - r.preCsEntries!);
    return mean(xs);
  };
  it('the same prime slows conditioning; a different prime changes little', () => {
    const control = overBaseline(0);
    const other = overBaseline(1);
    const same = overBaseline(2);
    expect(same).toBeLessThan(other - 0.5);
    expect(other).toBeLessThanOrEqual(control);
    expect(control - other).toBeLessThan(other - same);
  });
});

describe('Reconsolidation (Nader, Schafe & LeDoux, 2000; fig. 5.8)', () => {
  const t = TEMPLATES.find((x) => x.id === 'reconsolidacion')!;
  const freezing = (g: number) => {
    const xs: number[] = [];
    for (let seed = 1; seed <= 20; seed++)
      for (const r of runPavlovian(t.groups[g]!.protocol as PavlovianProtocol, seed)) if (r.phaseName === 'Día 3: prueba') xs.push(r.csFreezingPct!);
    return mean(xs);
  };
  it('anisomycin after reactivation impairs the memory; without reactivation it does not', () => {
    const vehicle = freezing(0);
    const aniso = freezing(1);
    const noReact = freezing(2);
    console.log('reconsolidation', vehicle.toFixed(0), aniso.toFixed(0), noReact.toFixed(0));
    expect(vehicle).toBeGreaterThan(55);
    expect(aniso).toBeLessThan(30);
    expect(noReact).toBeGreaterThan(55);
  });
});

import { DrinkSession, flavorMemoryAt, type DrinkProtocol, type DrinkRecord } from '../src/engine/drinkSession';
import { drinksOfDraft, procedureFor, type DrinkDraft } from '../src/manual/procedures';

function drinkRecords(id: string, group: number, seed: number): DrinkRecord[] {
  const s = new DrinkSession(TEMPLATES.find((x) => x.id === id)!.groups[group]!.protocol as DrinkProtocol, seed);
  const out: DrinkRecord[] = [];
  while (!s.done) {
    s.step();
    for (const e of s.drainEvents()) if (e.type === 'drink_record') out.push(e.record);
  }
  return out;
}
const lastPhaseRate = (id: string, group: number) => {
  const xs: number[] = [];
  for (let seed = 1; seed <= 10; seed++) {
    const rs = drinkRecords(id, group, seed);
    const last = rs.at(-1)!.phaseIndex;
    for (const r of rs) if (r.phaseIndex === last) xs.push(r.licksPerMin);
  }
  return mean(xs);
};

describe('Flavors in short-term memory (Bouton, 2016, figs. 6.2-6.3)', () => {
  const m = { focalHalfH: 3, primedHalfH: 8, displacement: 0.65 };
  it('a flavor fades from focal memory and a new flavor pushes it out', () => {
    const alone = flavorMemoryAt(m, { name: '', trials: 1, drinks: [{ cues: ['S'], durationS: 0 }] }, 3 * 3600).get('S')!;
    expect(alone).toBeCloseTo(0.5, 5);
    const pushed = flavorMemoryAt(m, { name: '', trials: 1, drinks: [{ cues: ['S'], durationS: 0 }, { cues: ['V'], durationS: 0 }] }, 3 * 3600).get('S')!;
    expect(pushed).toBeCloseTo(0.5 * 0.35, 5);
  });
  it('a primed flavor reaches focal memory only in part', () => {
    const ph = { name: '', trials: 1, drinks: [{ cues: ['V'], durationS: 0 }, { cues: ['V'], durationS: 0, gapBeforeS: 4 * 3600 }] };
    expect(flavorMemoryAt(m, ph, 4 * 3600).get('V')!).toBeLessThan(0.6);
  });
  it('a second flavor in the delay interferes with the aversion (Revusky, 1971)', () => {
    expect(lastPhaseRate('interferencia-sabor', 0)).toBeLessThan(0.7 * lastPhaseRate('interferencia-sabor', 1));
  });
  it('a prime weakens the aversion and a distractor restores it (Best et al., 1979)', () => {
    const [g1, g2, g3] = [0, 1, 2].map((g) => lastPhaseRate('seguridad-aprendida', g)) as [number, number, number];
    expect(g2).toBeGreaterThan(g1 * 2);
    expect(g3).toBeLessThan(g2 * 0.7);
    expect(g3).toBeGreaterThan(g1);
  });
});

describe('Odor potentiation by taste (Palmerino et al., 1980; fig. 6.5)', () => {
  it('an odor drunk with a taste is avoided more than an odor alone', () => {
    const oo = lastPhaseRate('potenciacion-olor', 0);
    const oto = lastPhaseRate('potenciacion-olor', 1);
    expect(oo).toBeGreaterThan(200);
    expect(oto).toBeLessThan(oo * 0.4);
  });
  it('without within-compound learning the taste overshadows the odor instead', () => {
    const p = structuredClone(TEMPLATES.find((x) => x.id === 'potenciacion-olor')!.groups[1]!.protocol) as DrinkProtocol;
    delete p.withinCompound;
    const s = new DrinkSession(p, 1);
    const rs: DrinkRecord[] = [];
    while (!s.done) {
      s.step();
      for (const e of s.drainEvents()) if (e.type === 'drink_record') rs.push(e.record);
    }
    expect(rs.at(-1)!.licksPerMin).toBeGreaterThan(lastPhaseRate('potenciacion-olor', 0) * 0.9);
  });
});

describe('the water bottle bench rebuilds the days of chapter 6 by hand', () => {
  it.each(['interferencia-sabor', 'seguridad-aprendida', 'potenciacion-olor'])('%s', (id) => {
    for (const g of TEMPLATES.find((x) => x.id === id)!.groups) {
      const proc = procedureFor(g.protocol)!;
      for (const ph of (g.protocol as DrinkProtocol).phases) {
        const d = proc.draft(ph as never, g.protocol as never) as unknown as DrinkDraft;
        const rebuilt = drinksOfDraft(d).map((x) => ({ ...x, gapBeforeS: x.gapBeforeS ?? 0 }));
        expect(rebuilt).toEqual(ph.drinks.map((x, i) => ({ ...x, gapBeforeS: x.gapBeforeS ?? (i > 0 ? (ph.gapS ?? 0) : 0) })));
      }
    }
  });
});
