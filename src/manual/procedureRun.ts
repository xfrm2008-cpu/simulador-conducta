/**
 * A procedure carried out by hand: a protocol that grows while it runs.
 *
 * Nothing about the engine changes. The run keeps the phases done so far and,
 * in procedures where time goes by on its own (lever, avoidance...), a phase
 * in course with no fixed end. When the student changes a control, the phase
 * in course is closed at that moment and a new one starts; a trial given by
 * hand is one more phase. The session is then rebuilt by replaying the longer
 * protocol up to the same tick: with the same seed the past comes out
 * identical (test/procedureReplay.test.ts), so the animal goes on from where
 * it was, and the charts and tables of the programmed experiments work as
 * they are. No DOM here.
 */
import { TICK_MS, type AnyProtocol } from '../engine';
import type { RunProgress } from '../worker/messages';
import { readyForHand, TIME, type AnyPhase, type Procedure } from './procedures';

export interface PlanStep {
  name: string;
  how: string;
  /** Trials (or seconds) of the phase of the book and those already done. */
  total: number;
  done: number;
  isTime: boolean;
  complete: boolean;
}

/** What to load in the worker after a change. */
export interface Reload {
  protocol: AnyProtocol;
  /** Go on from this tick... */
  steps: number;
  /** ...or fast-forward to the start of this phase (or to the end, if there is none). */
  skipToPhase?: number;
}

const toTicks = (s: number) => Math.round((s * 1000) / TICK_MS);

export class ProcedureRun {
  readonly protocol: AnyProtocol;
  /** Settings of the bench. */
  draft: AnyPhase;
  /** Phase of the book being reproduced, or -1. */
  step = -1;
  private readonly plan: readonly AnyPhase[];
  private readonly past: { phase: AnyPhase; step: number }[] = [];
  /** Where the session is, from the worker. */
  private steps = 0;
  private phaseTicks = 0;
  private phaseIndex = 0;
  private waiting = true;
  /** Seconds without anything since the last trial (procedures without a phase in course). */
  idleS = 0;
  /** All of it, for the clock. */
  totalIdleS = 0;

  constructor(
    readonly procedure: Procedure,
    /** Animal and equipment; its phases are the plan when `withPlan`. */
    source: AnyProtocol,
    withPlan: boolean,
  ) {
    this.protocol = readyForHand(source);
    const phases = (source as unknown as { phases: AnyPhase[] }).phases;
    this.plan = withPlan ? phases : [];
    this.draft = procedure.draft(phases[0] as AnyPhase, this.protocol);
    if (withPlan) this.step = 0;
    else this.draft.name = 'Sesión';
  }

  get live(): boolean {
    return this.procedure.live !== undefined;
  }

  /** Nothing is running: the animal waits for the next trial. */
  get idle(): boolean {
    return !this.live && this.waiting;
  }

  /** A trial is running in a procedure whose time goes by on its own. */
  get inTrial(): boolean {
    return this.live && this.phaseIndex < this.past.length;
  }

  /** Seconds since the last change, in procedures whose time goes by on its own. */
  get phaseS(): number {
    return (this.phaseTicks * TICK_MS) / 1000;
  }

  /** Where the animal in the box is, for the rest of its group to follow it. */
  get position(): { phase: number; ticks: number } {
    return { phase: this.phaseIndex, ticks: this.phaseTicks };
  }

  get started(): boolean {
    return this.past.length > 0 || this.steps > 0;
  }

  /** The protocol as it stands, or null before the first trial. */
  current(): AnyProtocol | null {
    const phases = this.past.map((x) => x.phase);
    if (this.procedure.live) phases.push(this.procedure.live(this.draft, this.protocol));
    return phases.length > 0 ? ({ ...this.protocol, phases } as AnyProtocol) : null;
  }

  /** Follow the worker. */
  progress(p: RunProgress, phaseIndex: number, done: boolean): void {
    this.steps = p.steps[0] ?? 0;
    this.phaseTicks = this.steps - (p.phaseTick?.[0] ?? 0);
    this.phaseIndex = phaseIndex;
    this.waiting = done;
  }

  /** Time goes by between trials. */
  wait(seconds: number): void {
    if (!this.idle || this.past.length === 0) return;
    this.idleS += seconds;
    this.totalIdleS += seconds;
  }

  /** Close the phase in course at this moment. */
  private cut(): void {
    if (!this.procedure.live || this.inTrial || this.phaseTicks <= 0) return;
    const phase = { ...this.procedure.live(this.draft, this.protocol), durationS: (this.phaseTicks * TICK_MS) / 1000 };
    this.past.push({ phase, step: this.step });
    this.phaseTicks = 0;
    this.phaseIndex = this.past.length;
  }

  /** Change the settings. Returns what to load, or null if only the next trials are affected. */
  change(fn: (draft: AnyPhase) => void): Reload | null {
    const before = this.procedure.live ? JSON.stringify(this.procedure.live(this.draft, this.protocol)) : '';
    const next = structuredClone(this.draft);
    fn(next);
    if (!this.procedure.live) {
      this.draft = next;
      return null;
    }
    if (JSON.stringify(this.procedure.live(next, this.protocol)) === before) {
      this.draft = next;
      return null;
    }
    this.cut();
    this.draft = next;
    return { protocol: this.current() as AnyProtocol, steps: this.steps };
  }

  /** Give `n` trials of one kind now. */
  give(trialId: string, n = 1): Reload | null {
    const button = this.procedure.trials(this.protocol).find((t) => t.id === trialId);
    if (!button) return null;
    return this.add(button.build(this.draft, Math.max(1, Math.round(n)), this.idleS, this.protocol));
  }

  private add(phases: readonly AnyPhase[], keepName = false): Reload | null {
    if (phases.length === 0) return null;
    this.cut();
    const steps = this.steps + (this.idle && this.past.length > 0 ? toTicks(this.procedure.skipS?.(this.idleS) ?? 0) : 0);
    if (this.procedure.skipS && this.idle) this.totalIdleS -= this.idleS;
    for (const raw of phases) {
      const phase = keepName ? raw : { ...raw, name: raw.name || this.draft.name };
      const last = this.past.at(-1);
      const merged = last && last.step === this.step ? (this.procedure.merge?.(last.phase, phase) ?? null) : null;
      if (last && merged) last.phase = merged;
      else this.past.push({ phase: this.continued(phase), step: this.step });
    }
    this.idleS = 0;
    // Rests are used once.
    const d = this.draft as AnyPhase & { restHours?: number; restDaysBefore?: number };
    if (d.restHours) d.restHours = 0;
    if (d.restDaysBefore) d.restDaysBefore = 0;
    this.waiting = false;
    return { protocol: this.current() as AnyProtocol, steps };
  }

  /** Habituation: single presentations of the same stimulus share their block. */
  private continued(phase: AnyPhase): AnyPhase {
    if (this.protocol && (this.protocol as { kind?: string }).kind !== 'habituation') return phase;
    const last = this.past.at(-1);
    const same = last?.step === this.step && (last.phase as { stimulus?: string }).stimulus === (phase as { stimulus?: string }).stimulus;
    return { ...phase, continues: same } as AnyPhase;
  }

  // --- The experiment of the book, phase by phase ----------------------------

  private doneIn(step: number): Map<string, number> {
    const sum = new Map<string, number>();
    const add = (ph: AnyPhase) => {
      for (const [k, v] of this.procedure.count(ph, this.protocol)) sum.set(k, (sum.get(k) ?? 0) + v);
    };
    for (const x of this.past) if (x.step === step) add(x.phase);
    if (this.procedure.live && step === this.step && !this.inTrial && this.phaseTicks > 0) add({ ...this.procedure.live(this.draft, this.protocol), durationS: (this.phaseTicks * TICK_MS) / 1000 } as AnyPhase);
    return sum;
  }

  planSteps(): PlanStep[] {
    const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
    return this.plan.map((ph, i) => {
      const goal = this.procedure.count(ph, this.protocol);
      const done = this.doneIn(i);
      // Only what the phase asks for counts, and no more than it asks.
      const got = [...goal].reduce((a, [k, v]) => a + Math.min(v, done.get(k) ?? 0), 0);
      const pooled = this.procedure.id === 'pico' || this.procedure.id === 'biseccion' ? Math.min(sum(goal), sum(done)) : got;
      const total = sum(goal);
      return {
        name: ph.name,
        how: this.procedure.how(ph, this.protocol),
        total,
        done: pooled,
        isTime: [...goal.keys()].every((k) => k === TIME || k === 'sidman' || k === 'rest' || k === 'freeze-avoid' || k === 'freeze-punish'),
        complete: this.procedure.remaining(ph, done, this.protocol) === null,
      };
    });
  }

  /** Set the controls for a phase of the book. */
  goTo(step: number): Reload | null {
    const ph = this.plan[step];
    if (!ph) return null;
    const draft = this.procedure.draft(ph, this.protocol);
    this.cut();
    this.step = step;
    this.draft = draft;
    const protocol = this.current();
    return this.procedure.live && protocol ? { protocol, steps: this.steps } : null;
  }

  /** Let the simulator do what is left of the phase, exactly as the programmed experiment would. */
  complete(): Reload | null {
    const ph = this.plan[this.step];
    const rest = ph ? this.procedure.remaining(ph, this.doneIn(this.step), this.protocol) : null;
    if (!rest) return null;
    const reload = this.add([rest], true);
    if (!reload) return null;
    return { ...reload, skipToPhase: this.past.length };
  }
}
