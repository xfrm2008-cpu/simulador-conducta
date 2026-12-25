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

import { contingencyRate, RegulationSession, regulationTargets, type RegulationProtocol, type RegulationRecord } from '../src/engine/regulationSession';

function regulationRecords(p: RegulationProtocol, seed: number): RegulationRecord[] {
  const s = new RegulationSession(p, seed);
  const out: RegulationRecord[] = [];
  while (!s.done) {
    s.step();
    for (const e of s.drainEvents()) if (e.type === 'regulation_session') out.push(e.record);
  }
  return out;
}
const regulationTemplate = (id: string, g: number) => structuredClone(TEMPLATES.find((x) => x.id === id)!.groups[g]!.protocol) as RegulationProtocol;
/** Mean units of activity `a` in the baseline (0) and the contingency (1) over 5 rats. */
const regulationUnits = (p: RegulationProtocol, a: number): [number, number] => {
  const rs = [1, 2, 3, 4, 5].map((seed) => regulationRecords(p, seed));
  return [0, 1].map((k) => mean(rs.map((r) => r[k]!.units[a]!))) as [number, number];
};

describe('Behavioral regulation (Bouton, 2016, pp. 277-284)', () => {
  it('the minimum distance point is the perpendicular foot on the schedule line (fig. 7.19)', () => {
    const c = { instrumental: 'press', contingent: 'eat', requirement: 3, amount: 1, mode: 'access' } as const;
    expect(contingencyRate(c)).toBe(1);
    const t = regulationTargets([50, 150, 0, 0], [1, 1, 1, 1], 3600, c);
    // Closest point of the line B = A to (50, 150): (100, 100), as in the book.
    expect(t[0]).toBeCloseTo(100, 6);
    expect(t[1]).toBeCloseTo(100, 6);
  });
  it('access that does not deprive the contingent activity changes nothing', () => {
    const t = regulationTargets([100, 0, 270, 90], [1, 1, 1, 1], 900, { instrumental: 'drink', contingent: 'wheel', requirement: 10, amount: 6, mode: 'access' });
    expect(t).toEqual([100, 0, 270, 90]);
  });
  it('the preference for the reinforcer predicts the presses (Premack, fig. 7.18)', () => {
    const presses = [0, 1, 2, 3, 4].map((g) => regulationUnits(regulationTemplate('premack-preferencia', g), 0));
    for (let g = 1; g < 5; g++) expect(presses[g]![1]).toBeGreaterThan(presses[g - 1]![1]);
    for (const [base, cont] of presses) expect(cont).toBeGreaterThan(base);
  });
  it('forced running punishes drinking in thirsty rats and reinforces it in sated ones', () => {
    const [thirstyBase, thirsty] = regulationUnits(regulationTemplate('premack-castigo', 0), 2);
    const [satedBase, sated] = regulationUnits(regulationTemplate('premack-castigo', 1), 2);
    expect(thirsty).toBeLessThan(thirstyBase * 0.4);
    expect(sated).toBeGreaterThan(satedBase * 1.8);
  });
  it('a less preferred activity reinforces a preferred one only when deprived (response deprivation)', () => {
    const [b0, deprived] = regulationUnits(regulationTemplate('privacion-respuesta', 0), 2);
    const [b1, enough] = regulationUnits(regulationTemplate('privacion-respuesta', 1), 2);
    expect(deprived).toBeGreaterThan(b0 * 1.1);
    expect(Math.abs(enough - b1)).toBeLessThan(b1 * 0.05);
  });
  it('presses rise and then fall as the ratio grows, and food always falls (fig. 7.20)', () => {
    const rs = [0, 1, 2, 3, 4, 5].map((g) => regulationUnits(regulationTemplate('distancia-minima', g), 0)[1]);
    const food = [0, 1, 2, 3, 4, 5].map((g) => regulationUnits(regulationTemplate('distancia-minima', g), 1)[1]);
    const peak = rs.indexOf(Math.max(...rs));
    expect(peak).toBeGreaterThan(0);
    expect(peak).toBeLessThan(5);
    for (let g = 1; g < 6; g++) expect(food[g]).toBeLessThan(food[g - 1]!);
  });
  it('the claims of the guide hold: weaker punishment, weights, more food wanted', () => {
    const p = regulationTemplate('premack-castigo', 0);
    p.phases[1]!.contingency!.amount = 2;
    const [base, mild] = regulationUnits(p, 2);
    expect(mild).toBeGreaterThan(base * 0.8);
    const q = regulationTemplate('privacion-respuesta', 0);
    q.params.weights = [1, 1, 1, 1];
    const [b, w1] = regulationUnits(q, 2);
    expect(w1).toBeLessThan(b * 1.06);
  });
});

import { AversiveSession, type AversiveMinute, type AversiveProtocol, type AversiveTrial } from '../src/engine';

function aversiveRun(p: AversiveProtocol, seed: number): { trials: readonly AversiveTrial[]; minutes: AversiveMinute[] } {
  const s = new AversiveSession(p, seed);
  const minutes: AversiveMinute[] = [];
  while (!s.done) {
    s.step();
    for (const e of s.drainEvents()) if (e.type === 'aversive_minute') minutes.push(e.record);
  }
  return { trials: s.trialLog, minutes };
}
const aversiveGroups = (id: string) => TEMPLATES.find((t) => t.id === id)!.groups.map((g) => g.protocol as AversiveProtocol);
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('Transfer of Pavlovian fear to avoidance (Rescorla & LoLordo, 1965; fig. 9.15)', () => {
  it('the CS+ raises avoidance above the baseline and the CS− lowers it below', () => {
    const base: number[] = [];
    const plus: number[] = [];
    const minus: number[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const probes = aversiveRun(aversiveGroups('evitacion-transferencia')[0]!, seed).trials.filter((t) => t.outcome === 'probe');
      expect(probes).toHaveLength(16);
      base.push(avg(probes.map((t) => t.ratePre ?? 0)));
      plus.push(avg(probes.filter((t) => t.cues?.join() === 'T').map((t) => t.rateCs ?? 0)));
      minus.push(avg(probes.filter((t) => t.cues?.join() === 'L').map((t) => t.rateCs ?? 0)));
    }
    expect(avg(plus)).toBeGreaterThan(avg(base) * 1.2);
    expect(avg(minus)).toBeLessThan(avg(base) * 0.7);
  }, 30_000);
});

describe('The avoidance response matters (Bolles, Stokes & Younger, 1966; fig. 10.5)', () => {
  const share = (p: AversiveProtocol) =>
    avg([1, 2, 3].map((seed) => {
      const t = aversiveRun(p, seed).trials;
      return t.filter((x) => x.outcome === 'avoid' || x.outcome === 'warned').length / t.length;
    }));
  const cells = aversiveGroups('evitacion-respuesta-bolles').map(share);
  it('in the shuttle box both terminating the warning and avoiding count', () => {
    const [both, avoidOnly, termOnly, none] = cells as [number, number, number, number];
    expect(both).toBeGreaterThan(avoidOnly);
    expect(avoidOnly).toBeGreaterThan(none + 0.15);
    expect(termOnly).toBeGreaterThan(none + 0.1);
    expect(both).toBeGreaterThan(0.55);
    expect(none).toBeLessThan(0.25);
  });
  it('in the wheel avoiding counts most and terminating the warning little', () => {
    const [both, avoidOnly, termOnly, none] = cells.slice(4) as [number, number, number, number];
    expect(both - avoidOnly).toBeLessThan(0.15);
    expect(avoidOnly).toBeGreaterThan(termOnly + 0.25);
    expect(termOnly).toBeGreaterThan(none);
    expect(both).toBeGreaterThan(0.7);
  });
}, 60_000);

describe('Freezing to avoid and punished freezing (Bolles & Riley, 1973; fig. 10.8)', () => {
  const frozen = (p: AversiveProtocol, seed: number) => {
    const m = aversiveRun(p, seed).minutes.filter((x) => x.phaseName === p.phases[1]!.name);
    return avg(m.map((x) => x.freezeS)) / 60;
  };
  it('freezing that avoids stays near 100 %; punished freezing settles well above zero', () => {
    const [avoid, punish] = aversiveGroups('congelamiento-evitacion');
    const a = avg([1, 2, 3].map((s) => frozen(avoid!, s)));
    const p = avg([1, 2, 3].map((s) => frozen(punish!, s)));
    expect(a).toBeGreaterThan(0.85);
    expect(p).toBeGreaterThan(0.4);
    expect(p).toBeLessThan(0.8);
  });
});

import { ProcedureRun } from '../src/manual/procedureRun';
describe('the avoidance bench gives the new trials by hand', () => {
  it('Pavlovian trials without a lever and test stimuli during Sidman', () => {
    const p = aversiveGroups('evitacion-transferencia')[0]!;
    const run = new ProcedureRun(procedureFor(p)!, p, false);
    const pav = run.procedure.trials(run.protocol).find((t) => t.id === 'pav-T+')!.build(run.draft, 3, 0, run.protocol)[0] as AversiveProtocol['phases'][number];
    expect(pav.procedure).toBe('pavlovian');
    expect(pav.pavlovianTrials).toEqual([{ cues: ['T'], shock: true, count: 3 }]);
    run.draft = { ...run.draft, running: 'sidman' } as typeof run.draft;
    const probe = run.procedure.trials(run.protocol).find((t) => t.id === 'probe-L')!.build(run.draft, 1, 0, run.protocol)[0] as AversiveProtocol['phases'][number];
    const s = aversiveRun({ ...p, phases: [p.phases[0]!, probe] }, 1);
    expect(s.trials.filter((t) => t.outcome === 'probe')).toHaveLength(1);
  });
});

import { ChoiceSession, choiceMinutesTable, type ChoiceProtocol } from '../src/engine';

describe('S-(R-O): the light and the noise say which lever earns which outcome (Colwill & Rescorla, 1990b; fig. 10.22)', () => {
  const p = TEMPLATES.find((t) => t.id === 'senal-respuesta-resultado')!.groups[0]!.protocol as ChoiceProtocol;
  const test = (q: ChoiceProtocol, seed: number) => {
    const s = new ChoiceSession(q, seed);
    while (!s.done) {
      s.step();
      s.drainEvents();
    }
    const m = s.minuteLog.filter((x) => x.phaseIndex === q.phases.length - 1);
    const rate = (cue: string, side: 0 | 1) => avg(m.filter((x) => x.stimulus === cue).map((x) => x.pressesBySide[side]));
    return { L: [rate('L', 0), rate('L', 1)], N: [rate('N', 0), rate('N', 1)], log: s.minuteLog };
  };
  it('each signal lowers the lever that earned the devalued outcome under it', () => {
    const runs = [1, 2, 3].map((seed) => test(p, seed));
    const m = (f: (r: (typeof runs)[number]) => number) => avg(runs.map(f));
    expect(m((r) => r.L[0]!)).toBeGreaterThan(1.5 * m((r) => r.L[1]!));
    expect(m((r) => r.N[1]!)).toBeGreaterThan(1.5 * m((r) => r.N[0]!));
  });
  it('devaluing the pellets instead reverses both (the guide)', () => {
    const q = structuredClone(p);
    q.phases.at(-1)!.outcomeValues = [0.1, 1];
    const runs = [1, 2, 3].map((seed) => test(q, seed));
    expect(avg(runs.map((r) => r.L[1]!))).toBeGreaterThan(avg(runs.map((r) => r.L[0]!)));
    expect(avg(runs.map((r) => r.N[0]!))).toBeGreaterThan(avg(runs.map((r) => r.N[1]!)));
  });
  it('the table says which signal was on in each minute', () => {
    const t = choiceMinutesTable(test(p, 1).log);
    expect(t.columns).toContain('estimulo');
    expect(t.rows[0]!['estimulo']).toBe('L');
    expect(t.rows[2]!['estimulo']).toBe('N');
  });
});

import { MazeSession, mazeTrialsTable, type MazeProtocol, type MazeTrial } from '../src/engine';

function mazeRun(p: MazeProtocol, seed: number): readonly MazeTrial[] {
  const s = new MazeSession(p, seed);
  while (!s.done) {
    s.step();
    s.drainEvents();
  }
  return s.trialLog;
}
const mazeGroups = (id: string) => TEMPLATES.find((t) => t.id === id)!.groups.map((g) => g.protocol as MazeProtocol);
const meanErrors = (p: MazeProtocol, from: number, to: number) =>
  avg(Array.from({ length: 12 }, (_, s) => avg(mazeRun(p, s + 1).slice(from, to).map((t) => t.errors ?? 0))));

describe('Latent learning (Tolman & Honzik, 1930; fig. 7.4)', () => {
  const [r, nr, nrr] = mazeGroups('aprendizaje-latente') as [MazeProtocol, MazeProtocol, MazeProtocol];
  it('errors fall with food, hardly without it', () => {
    expect(meanErrors(r, 14, 17)).toBeLessThan(meanErrors(r, 0, 3) * 0.5);
    expect(meanErrors(nr, 14, 17)).toBeGreaterThan(meanErrors(nr, 0, 3) * 0.7);
  });
  it('after the first food, NR-R makes as few errors as R at once', () => {
    expect(meanErrors(nrr, 9, 11)).toBeGreaterThan(meanErrors(r, 9, 11) * 1.4);
    expect(meanErrors(nrr, 12, 17)).toBeLessThan(meanErrors(r, 12, 17) * 1.2);
    expect(meanErrors(nrr, 12, 17)).toBeLessThan(meanErrors(nr, 12, 17) * 0.6);
  });
  it('one row per trial with its errors', () => {
    const t = mazeTrialsTable(mazeRun(r, 1));
    expect(t.rows).toHaveLength(17);
    expect(t.columns).toContain('errores');
  });
});

describe('Place versus response learning (Tolman, Ritchie & Kalish, 1946b; fig. 7.3)', () => {
  const [place, response] = mazeGroups('lugar-respuesta') as [MazeProtocol, MazeProtocol];
  const correct = (p: MazeProtocol, from: number, to: number) => avg(Array.from({ length: 12 }, (_, s) => avg(mazeRun(p, s + 1).slice(from, to).map((t) => (t.correct ? 1 : 0)))));
  it('places are learned faster than turns', () => {
    expect(correct(place, 8, 16)).toBeGreaterThan(correct(response, 8, 16) + 0.15);
    expect(correct(place, 8, 16)).toBeGreaterThan(0.9);
  });
  it('the starts alternate and food follows the rule', () => {
    const t = mazeRun(response, 3);
    expect(t.slice(0, 4).map((x) => x.start)).toEqual(['S1', 'S2', 'S1', 'S2']);
    // Turning left from S1 leads to G1 and from S2 to G2.
    for (const x of t) expect(x.correct).toBe(x.goal === (x.start === 'S1' ? 'G1' : 'G2'));
  });
});

import { errorsAfter } from '../src/engine';
describe('Radial maze working memory (Olton, 1978; Suzuki et al., 1980; Cook, Brown & Riley, 1985)', () => {
  const col = (p: MazeProtocol, c: string, seeds = 12) =>
    avg(Array.from({ length: seeds }, (_, s) => mazeTrialsTable(mazeRun(p, s + 1)).rows.map((r) => r[c]).filter((v) => v !== '' && v !== undefined).map(Number)).flat());
  it('rats rarely repeat an arm, with 8 arms and with 17', () => {
    const [eight, seventeen] = mazeGroups('laberinto-radial') as [MazeProtocol, MazeProtocol];
    expect(col(eight, 'distintos_primeras')).toBeGreaterThan(7.2);
    expect(col(seventeen, 'distintos_primeras')).toBeGreaterThan(14);
  });
  it('rats follow the objects when they rotate and choose by chance when they are scrambled (fig. 8.23)', () => {
    const [same, rotate, transpose] = mazeGroups('radial-rotacion') as [MazeProtocol, MazeProtocol, MazeProtocol];
    expect(col(same, 'objetos_nuevos_tras_pausa')).toBeGreaterThan(80);
    expect(col(same, 'brazos_nuevos_tras_pausa')).toBeGreaterThan(80);
    expect(col(rotate, 'objetos_nuevos_tras_pausa')).toBeGreaterThan(80);
    expect(col(rotate, 'brazos_nuevos_tras_pausa')).toBeLessThan(60);
    for (const c of ['objetos_nuevos_tras_pausa', 'brazos_nuevos_tras_pausa']) {
      expect(col(transpose, c)).toBeGreaterThan(30);
      expect(col(transpose, c)).toBeLessThan(70);
    }
  });
  it('a pause hurts most in the middle of the trial (fig. 8.24A)', () => {
    const groups = mazeGroups('radial-codigo');
    const control = groups[0] as MazeProtocol;
    const extra = (g: number, k: number) => {
      const after = (p: MazeProtocol) => avg(Array.from({ length: 12 }, (_, s) => mazeRun(p, s + 1).map((t) => errorsAfter(t.arms ?? [], k))).flat());
      return after(groups[g] as MazeProtocol) - after(control);
    };
    const at2 = extra(1, 2);
    const at6 = extra(3, 6);
    const at10 = extra(5, 10);
    expect(at6).toBeGreaterThan(at2 + 0.3);
    expect(at6).toBeGreaterThan(at10 + 0.3);
  });
});

describe('The water maze (Morris, 1981, fig. 8.34; Roberts & Pearce, 1999, fig. 8.36)', () => {
  const lastOf = (p: MazeProtocol, f: (t: MazeTrial) => number) => avg(Array.from({ length: 20 }, (_, s) => f(mazeRun(p, s + 1).at(-1) as MazeTrial)));
  it('rats learn a place: a new start costs nothing, a moved platform sends them to the old place first', () => {
    const [same, moved, control] = mazeGroups('piscina-morris') as [MazeProtocol, MazeProtocol, MazeProtocol];
    const first = avg(Array.from({ length: 20 }, (_, s) => mazeRun(control, s + 1)[0]!.latencyS!));
    const sameLat = lastOf(same, (t) => t.latencyS!);
    expect(first).toBeGreaterThan(40);
    expect(sameLat).toBeLessThan(12);
    expect(lastOf(control, (t) => t.latencyS!)).toBeLessThan(12);
    expect(lastOf(moved, (t) => t.latencyS!)).toBeGreaterThan(sameLat + 10);
    expect(lastOf(moved, (t) => t.quadrantS!)).toBeGreaterThan(8);
    // They do find the new platform in the end.
    expect(lastOf(moved, (t) => (t.found ? 1 : 0))).toBeGreaterThan(0.6);
  });
  it('a beacon learned first blocks learning about the room', () => {
    const [block, oneSession, none] = mazeGroups('piscina-bloqueo') as [MazeProtocol, MazeProtocol, MazeProtocol];
    const q = (p: MazeProtocol) => lastOf(p, (t) => t.quadrantS!);
    // Directionless: about a quarter of the 60 s, not stuck far from the quadrant.
    expect(q(block)).toBeGreaterThan(9);
    expect(q(block)).toBeLessThan(18);
    expect(q(oneSession)).toBeGreaterThan(q(block) + 4);
    expect(q(none)).toBeGreaterThan(q(block) + 8);
  });
  it('a blocked rat goes round the whole pool instead of dithering in one spot', () => {
    const p = mazeGroups('piscina-bloqueo')[0] as MazeProtocol;
    for (let seed = 1; seed <= 10; seed++) {
      const path = mazeRun(p, seed).at(-1)!.path!;
      const quadrants = new Set(path.map(([u, v]) => `${u >= 0}${v >= 0}`));
      expect(quadrants.size).toBe(4);
    }
  });
  it('one row per swim, with the path', () => {
    const t = mazeTrialsTable(mazeRun((mazeGroups('piscina-bloqueo')[2] as MazeProtocol), 1));
    expect(t.columns).toContain('tiempo_cuadrante_s');
    expect(t.rows.at(-1)!['plataforma']).toBe('sin plataforma');
    expect(String(t.rows[0]!['recorrido']).split(' ').length).toBeGreaterThan(2);
  });
});

describe('Frustration in the double runway (Amsel & Roussel, 1952; Wagner, 1959; fig. 9.11)', () => {
  const [exp, control] = mazeGroups('frustracion-doble-corredor') as [MazeProtocol, MazeProtocol];
  const runs = (p: MazeProtocol) => Array.from({ length: 12 }, (_, s) => mazeRun(p, s + 1).slice(80, 112)).flat();
  it('rats run faster in the second alley after an expected reward fails to come', () => {
    const e = runs(exp);
    const afterFood = avg(e.filter((t) => t.food1).map((t) => t.speed2!));
    const afterNone = avg(e.filter((t) => !t.food1).map((t) => t.speed2!));
    const never = avg(runs(control).map((t) => t.speed2!));
    expect(afterNone).toBeGreaterThan(afterFood + 0.4);
    expect(afterNone).toBeGreaterThan(never + 0.4);
    expect(Math.abs(afterFood - never)).toBeLessThan(0.3);
  });
  it('training always feeds the experimental rats in goal box 1, so both groups run alike', () => {
    const last = (p: MazeProtocol) => Array.from({ length: 12 }, (_, s) => mazeRun(p, s + 1).slice(64, 80)).flat();
    expect(last(exp).every((t) => t.food1)).toBe(true);
    expect(Math.abs(avg(last(exp).map((t) => t.speed2!)) - avg(last(control).map((t) => t.speed2!)))).toBeLessThan(0.2);
  });
  it('one row per trial with both speeds', () => {
    const t = mazeTrialsTable(mazeRun(control, 1));
    expect(t.rows).toHaveLength(112);
    expect(t.columns).toEqual(expect.arrayContaining(['velocidad_a1', 'velocidad_a2', 'comida_a1']));
  });
});

import { labelSpots, yStep } from '../src/ui/chart';
describe('axis labels say where their lines are', () => {
  it.each([
    [1, (v: number) => v.toFixed(1)],
    [13, (v: number) => v.toFixed(0)],
    [10, (v: number) => v.toFixed(0)],
    [250, (v: number) => v.toFixed(0)],
    [32, (v: number) => `${v.toFixed(0)} s`],
    [0.6, (v: number) => v.toFixed(2)],
    [100, (v: number) => `${v.toFixed(0)} %`],
    [2.9, (v: number) => v.toFixed(1)],
  ])('up to %s', (max, format) => {
    const step = yStep(max, format);
    expect(max / step).toBeGreaterThanOrEqual(2);
    expect(max / step).toBeLessThanOrEqual(6);
    for (let k = 0; k <= 6; k++) expect(Number.parseFloat(format(step * k))).toBeCloseTo(step * k, 6);
  });
});

describe('labels of the points in a scatter chart', () => {
  const area = { left: 0, right: 200, bottom: 100 };
  it('go to the left of a point near the right edge', () => {
    const [spot] = labelSpots([{ x: 190, y: 50, w: 60 }], area);
    expect(spot!.x + 60).toBeLessThan(190);
  });
  it('do not cover the next point', () => {
    const [spot] = labelSpots([{ x: 80, y: 50, w: 40 }, { x: 100, y: 45, w: 40 }], area);
    expect(spot!.x + 40).toBeLessThan(80);
  });
});
