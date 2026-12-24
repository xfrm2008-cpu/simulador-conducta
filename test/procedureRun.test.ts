/** Every non-Pavlovian experiment of the book can be carried out by hand (src/manual). */
import { describe, expect, it } from 'vitest';
import { isOperant, isPavlovian, isShaping, TEMPLATES, type AnyProtocol } from '../src/engine';
import { PROCEDURES, procedureFor, type AnyPhase } from '../src/manual/procedures';
import { ProcedureRun, type Reload } from '../src/manual/procedureRun';
import type { FromWorker, RunUpdate } from '../src/worker/messages';
import { SimulationHost } from '../src/worker/simulationHost';

/** The page and its worker, without the page. */
class Bench {
  readonly run: ProcedureRun;
  update?: RunUpdate;
  error = '';
  private readonly host = new SimulationHost((m: FromWorker) => {
    if (m.type === 'error') this.error = m.message;
    else if (m.type === 'update') {
      this.update = m.runs[0];
      const s = m.runs[0]!.snapshot as { phaseIndex: number; done: boolean };
      this.run.progress(m.progress, s.phaseIndex, s.done);
    }
  });

  constructor(protocol: AnyProtocol, withPlan: boolean) {
    const procedure = procedureFor(protocol);
    if (!procedure) throw new Error('no bench');
    this.run = new ProcedureRun(procedure, protocol, withPlan);
    const now = this.run.current();
    if (now) this.load({ protocol: now, steps: 0 });
  }

  load(r: Reload | null): void {
    if (!r) return;
    this.host.handle({ type: 'load', runs: [{ name: 'a mano', protocol: r.protocol }], seed: 5, growing: true, resume: { steps: [r.steps], pellets: [[]] } });
    if (r.skipToPhase !== undefined) this.host.handle({ type: 'skipTo', phase: r.skipToPhase });
    expect(this.error).toBe('');
  }

  watch(seconds: number): void {
    this.host.handle({ type: 'play', speed: 1 });
    for (let t = 0; t < seconds; t += 0.05) {
      if (this.run.idle) this.run.wait(0.05);
      this.host.tick(50);
    }
    this.host.handle({ type: 'pause' });
  }
}

const isProcedure = (p: AnyProtocol) => !isPavlovian(p) && !isShaping(p);
const templates = TEMPLATES.filter((t) => t.groups.every((g) => isProcedure(g.protocol)));

/** The longest experiment simulates its 21 sessions again at every step: over 4 s on the CI machine, too close to the default limit of 5 s. */
const LONG_MS = 30_000;

describe('procedures by hand', () => {
  it('there is a bench for every procedure, with a template of its own', () => {
    for (const t of templates) for (const g of t.groups) expect(procedureFor(g.protocol), t.id).not.toBeNull();
    for (const b of PROCEDURES) {
      const t = TEMPLATES.find((x) => x.id === b.template);
      expect(t && procedureFor(t.groups[b.group ?? 0]!.protocol)?.id).toBe(b.id);
    }
  });

  it.each(templates.map((t) => [t.id, t] as const))('%s: each phase can be started by hand and completed', (_id, t) => {
    for (const g of t.groups.slice(-1)) {
      const b = new Bench(g.protocol, true);
      const n = b.run.planSteps().length;
      for (let i = 0; i < n; i++) {
        if (i > 0) b.load(b.run.goTo(i));
        const buttons = b.run.procedure.trials(b.run.protocol).filter((x) => x.show?.(b.run.draft, b.run.protocol) ?? true);
        if (buttons[0] && !isOperant(g.protocol)) b.load(b.run.give(buttons[0].id));
        b.watch(40);
        b.load(b.run.complete());
        const step = b.run.planSteps()[i]!;
        expect(step.complete, `${step.name}: ${step.done}/${step.total}`).toBe(true);
        expect(step.done).toBeGreaterThanOrEqual(step.total - 1);
      }
    }
  }, LONG_MS);

  it('switching the light by hand gives stimulus control of the lever', () => {
    const t = TEMPLATES.find((x) => x.id === 'discriminacion-luz')!;
    const b = new Bench(t.groups[0]!.protocol, true);
    b.load(b.run.complete());
    b.load(b.run.goTo(1));
    for (let i = 0; i < 50; i++) {
      b.load(b.run.change((d) => ((d as AnyPhase & { stimulus: string | null }).stimulus = i % 2 === 0 ? 'L' : null)));
      b.watch(60);
    }
    const minutes = b.update!;
    expect(minutes).toBeDefined();
    const late = (b.run.current() as unknown as { phases: AnyPhase[] }).phases.length;
    expect(late).toBeGreaterThan(50);
    // Presses in the last visits with and without the light.
    let on = 0;
    let off = 0;
    for (let i = 0; i < 10; i++) {
      b.load(b.run.change((d) => ((d as AnyPhase & { stimulus: string | null }).stimulus = i % 2 === 0 ? 'L' : null)));
      const before = (b.update!.snapshot as { rat: { presses: number } }).rat.presses;
      b.watch(60);
      const presses = (b.update!.snapshot as { rat: { presses: number } }).rat.presses - before;
      if (i % 2 === 0) on += presses;
      else off += presses;
    }
    expect(on).toBeGreaterThan(3 * off);
  });

  it('time between presentations counts for habituation', () => {
    const t = TEMPLATES.find((x) => x.id === 'habituacion-especificidad')!;
    const after = (gap: number) => {
      const b = new Bench(t.groups[0]!.protocol, false);
      let shortTerm = 0;
      for (let i = 0; i < 15; i++) {
        b.load(b.run.give('N'));
        b.watch(gap);
        const last = b.update!.snapshot as unknown as { shortTerm?: number };
        shortTerm = last.shortTerm ?? 0;
      }
      return { shortTerm, phases: (b.run.current() as unknown as { phases: { restBeforeS?: number }[] }).phases };
    };
    const quick = after(4);
    const slow = after(60);
    expect(quick.phases[5]!.restBeforeS).toBeLessThan(5);
    expect(slow.phases[5]!.restBeforeS).toBeGreaterThan(50);
  });
});

describe('several subjects', () => {
  const template = (id: string) => TEMPLATES.find((t) => t.id === id)!.groups[0]!.protocol;

  it('the group reaches the same moment of the same phase as the animal in the box, even if its trials lasted differently', () => {
    for (const id of ['discriminacion-luz', 'evitacion-senalada']) {
      const protocol = template(id) as AnyProtocol & { phases: AnyPhase[] };
      const phases = [protocol.phases[0]!, { ...protocol.phases[0]!, name: 'segunda' }];
      let last: Extract<FromWorker, { type: 'update' }> | undefined;
      const host = new SimulationHost((m) => {
        if (m.type === 'error') throw new Error(m.message);
        if (m.type === 'update') last = m;
      });
      host.handle({ type: 'load', runs: [{ name: '', protocol: { ...protocol, phases } as AnyProtocol }], seed: 3, subjects: 4, growing: true });
      host.handle({ type: 'skipTo', phase: 1, ticks: 200 });
      for (let i = 0; i < 100; i++) host.tick(16);
      const { steps, phaseTick } = last!.progress;
      expect(steps).toHaveLength(4);
      steps.forEach((n, k) => expect(n - phaseTick![k]!, `${id}, animal ${k + 1}`).toBe(200));
    }
  });
});
