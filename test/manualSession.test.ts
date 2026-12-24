import { describe, expect, it } from 'vitest';
import { isPavlovian, isShaping, PavlovianSession, TEMPLATES, type PavlovianProtocol, type TrialRecord, type TrialTypeDef } from '../src/engine';
import { ManualSession, type ManualTrial } from '../src/engine/manualSession';
import { goals, phaseActions, programTrial, remainingProgram, usKindOf } from '../src/manual/pavlovianPlan';
import { procedureFor } from '../src/manual/procedures';
import { ManualHost, type FromManual, type ManualUpdate } from '../src/worker/manualHost';

const wait = (s: ManualSession, seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) s.step();
};

/** One stimulus switched on and off by hand, with a consequence just before it goes off. */
function trial(s: ManualSession, id: string, seconds: number, us: 'food' | 'shock' | null, iti = 40): ManualTrial {
  wait(s, iti);
  s.act({ type: 'cue', id, on: true });
  wait(s, seconds);
  if (us) s.act({ type: us });
  s.act({ type: 'cue', id, on: false });
  wait(s, 11);
  return s.drainTrials().at(-1) as ManualTrial;
}

const SEEDS = [1, 2, 3, 4, 5, 6];
const mean = (f: (seed: number) => number) => SEEDS.reduce((a, seed) => a + f(seed), 0) / SEEDS.length;
const pavlovian = TEMPLATES.flatMap((t) => t.groups.filter((g) => isPavlovian(g.protocol)).map((g) => ({ name: `${t.id} · ${g.name}`, protocol: g.protocol as PavlovianProtocol })));

describe('manual session: free box', () => {
  it('is reproducible with the same seed and the same acts', () => {
    const run = () => {
      const s = new ManualSession({ animal: 'rat', experience: 'trained' }, 7);
      for (let i = 0; i < 4; i++) trial(s, 'T', 10, 'shock');
      return [s.responseTicks, s.snapshot()];
    };
    expect(run()).toEqual(run());
  });

  it('a tone paired with shock by hand freezes the rat, and alone it extinguishes', () => {
    const freezing = (extinction: number) =>
      mean((seed) => {
        const s = new ManualSession({ animal: 'rat', experience: 'trained' }, seed);
        for (let i = 0; i < 6; i++) trial(s, 'T', 15, 'shock');
        for (let i = 0; i < extinction; i++) trial(s, 'T', 15, null);
        return trial(s, 'T', 15, null).during.freezingPct;
      });
    expect(freezing(0)).toBeGreaterThan(60);
    expect(freezing(15)).toBeLessThan(freezing(0) / 2);
  });

  it('pressing goes on while the lever pays and falls when it stops', () => {
    const lastMinutes = (value: 'crf' | 'none') =>
      mean((seed) => {
        const s = new ManualSession({ animal: 'rat', experience: 'trained' }, seed);
        s.act({ type: 'contingency', value });
        wait(s, 20 * 60);
        const before = s.responseTicks.length;
        wait(s, 300);
        return s.responseTicks.length - before;
      });
    expect(lastMinutes('none')).toBeLessThan(lastMinutes('crf') / 3);
  });

  it('a key lit before grain makes the naive pigeon peck it (autoshaping)', () => {
    const pecks = mean((seed) => {
      const s = new ManualSession({ animal: 'pigeon', experience: 'naive' }, seed);
      const first = trial(s, 'R', 10, 'food', 20).during.responses;
      for (let i = 0; i < 15; i++) trial(s, 'R', 10, 'food', 20);
      return trial(s, 'R', 10, null, 20).during.responses - first;
    });
    expect(pecks).toBeGreaterThan(2);
  });
});

describe('manual session: every Pavlovian experiment of the book', () => {
  it('covers all the templates: each one has a bench', () => {
    for (const t of TEMPLATES) for (const g of t.groups) {
      expect(isPavlovian(g.protocol) || isShaping(g.protocol) || procedureFor(g.protocol) !== undefined, t.id).toBe(true);
    }
  });

  it.each(pavlovian)('$name: by hand it teaches the same as programmed', ({ protocol: p }) => {
    const auto = new PavlovianSession(p, 1);
    while (!auto.done) auto.step();
    const s = new ManualSession({ animal: p.signTracking ? 'pigeon' : 'rat', experience: 'naive', protocol: p }, 1);
    let phase = -1;
    let gap: number | null = null;
    for (const r of auto.trialLog) {
      const ph = p.phases[r.phaseIndex]!;
      if (r.phaseIndex !== phase) {
        phase = r.phaseIndex;
        for (const a of phaseActions(p, phase)) s.act(a);
      }
      if (r.label.includes('(preparación)')) {
        // The prime alone; the trial that follows comes after its gap.
        const primed = ph.trials.find((t) => t.prime?.cues.join() === r.cues.join())!;
        wait(s, ph.itiMeanS);
        r.cues.forEach((id) => s.act({ type: 'cue', id, on: true }));
        wait(s, ph.csDurationS);
        r.cues.forEach((id) => s.act({ type: 'cue', id, on: false }));
        gap = primed.prime!.gapS;
        continue;
      }
      const def = ph.trials.find((t) => t.us === r.us && t.cues.join() === r.cues.join() && (t.then ?? []).join() === (r.then ?? []).join()) as TrialTypeDef;
      const one = programTrial(p, ph, def);
      const on = (cues: string[], v: boolean) => cues.forEach((id) => s.act({ type: 'cue', id, on: v }));
      const us = () => one.us && s.act({ type: one.us, magnitude: one.magnitude ?? 1 });
      wait(s, gap ?? ph.itiMeanS);
      gap = null;
      if (one.cues.length === 0) {
        if (one.us) us();
        else wait(s, one.csS);
        continue;
      }
      if (one.backwardS !== undefined) {
        us();
        wait(s, one.backwardS);
      }
      const parts = [one.cues, ...(one.then ? [one.then] : [])];
      parts.forEach((cues, i) => {
        on(cues, true);
        wait(s, one.csS);
        if (i === parts.length - 1 && one.backwardS === undefined && !one.traceS) us();
        on(cues, false);
      });
      if (one.traceS) {
        wait(s, one.traceS);
        us();
      }
    }
    wait(s, 15);
    const withCue = (log: readonly TrialRecord[]) => log.filter((r) => r.cues.length > 0).slice(-4).map((r) => r.prediction);
    const byHand = withCue(s.drainTrials().map((t) => t.record));
    const programmed = withCue(auto.trialLog);
    expect(byHand).toHaveLength(programmed.length);
    byHand.forEach((v, i) => expect(Math.abs(v - (programmed[i] as number)), `trial ${i}`).toBeLessThan(0.12));
  });

  it.each(pavlovian)('$name: the automatic trials complete every phase of the plan', ({ protocol: p }) => {
    const out: ManualUpdate[] = [];
    const host = new ManualHost((m: FromManual) => {
      if (m.type === 'error') throw new Error(m.message);
      out.push(m);
    });
    host.handle({ type: 'load', loadId: 1, seed: 1, config: { animal: p.signTracking ? 'pigeon' : 'rat', experience: 'naive', protocol: p } });
    p.phases.forEach((_, i) => {
      if (i > 0) for (const action of phaseActions(p, i)) host.handle({ type: 'act', action });
      host.handle({ type: 'act', action: { type: 'program', trials: remainingProgram(p, i, new Map()) } });
      out.length = 0;
      host.handle({ type: 'finishProgram' });
      const labels = new Map<string, number>();
      for (const m of out.flatMap((u) => u.trials).flatMap((t) => [t.before, t.during])) {
        for (const pct of [m.freezingPct, m.nearKeyPct]) {
          expect(pct).toBeGreaterThanOrEqual(0);
          expect(pct).toBeLessThanOrEqual(100);
        }
      }
      for (const t of out.flatMap((u) => u.trials)) if (t.record.phaseIndex === i) labels.set(t.record.label, (labels.get(t.record.label) ?? 0) + 1);
      for (const g of goals(p, i, labels)) expect(g.done, `${p.phases[i]!.name}: ${g.how}`).toBe(g.trial.count);
    });
    expect(['food', 'shock']).toContain(usKindOf(p));
  });
});

describe('manual host', () => {
  it('runs in real time, reports events and gives other subjects the same acts', () => {
    const out: ManualUpdate[] = [];
    const host = new ManualHost((m) => m.type === 'update' && out.push(m));
    host.handle({ type: 'load', loadId: 3, seed: 1, subjects: 3, config: { animal: 'rat', experience: 'naive' } });
    host.handle({ type: 'act', action: { type: 'program', trials: [{ cues: ['T'], us: 'shock', csS: 10, gapS: 5 }] } });
    host.handle({ type: 'finishProgram' });
    const last = out.at(-1) as ManualUpdate;
    expect(last.loadId).toBe(3);
    expect(last.trials).toHaveLength(1);
    expect(last.others.map((o) => o.length)).toEqual([1, 1]);
  });

  it('the first animal of a group is the one of the single-subject mode, and the others learn at their own pace', () => {
    const strengths = (subjects: number) => {
      let last: ManualUpdate | undefined;
      const host = new ManualHost((m) => m.type === 'update' && (last = m));
      host.handle({ type: 'load', loadId: 1, seed: 9, subjects, config: { animal: 'rat', experience: 'trained' } });
      host.handle({ type: 'act', action: { type: 'program', trials: Array.from({ length: 4 }, () => ({ cues: ['T'], us: 'shock' as const, csS: 10, gapS: 30 })) } });
      host.handle({ type: 'finishProgram' });
      return [last!.trials, ...last!.others].map((ts) => ts.at(-1)!.strengths.shock.T!);
    };
    const group = strengths(30);
    expect(group[0]).toBe(strengths(1)[0]);
    expect(new Set(group).size).toBeGreaterThan(20);
    expect(group.reduce((a, b) => a + b, 0) / 30).toBeCloseTo(group[0]!, 1);
  });
});
