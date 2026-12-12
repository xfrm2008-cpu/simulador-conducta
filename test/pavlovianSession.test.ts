import { describe, expect, it } from 'vitest';
import {
  FixedStepRunner,
  PavlovianSession,
  TICK_MS,
  type PavlovianProtocol,
  type SessionEvent,
} from '../src/engine';

function makeProtocol(overrides: Partial<PavlovianProtocol['phases'][number]> = {}): PavlovianProtocol {
  return {
    version: 1,
    name: 'test',
    stimuli: [
      { id: 'T', label: 'Tono', kind: 'tone', alpha: 0.3 },
      { id: 'L', label: 'Luz', kind: 'light', alpha: 0.3 },
    ],
    context: { enabled: false, alpha: 0.1 },
    rw: { betaReinforced: 0.5, betaNonreinforced: 0.5 },
    phases: [
      {
        name: 'Adquisición',
        trials: [
          { cues: ['T'], us: true, count: 10 },
          { cues: ['L'], us: false, count: 10 },
        ],
        order: 'random',
        csDurationS: 10,
        traceIntervalS: 0,
        usDurationS: 0.5,
        itiMeanS: 60,
        itiDistribution: 'exponential',
        ...overrides,
      },
    ],
  };
}

function runAll(protocol: PavlovianProtocol, seed: number) {
  const session = new PavlovianSession(protocol, seed);
  const events: SessionEvent[] = [];
  while (!session.done) {
    session.step();
    events.push(...session.drainEvents());
  }
  return { session, events };
}

describe('PavlovianSession', () => {
  it('is deterministic for a given seed', () => {
    const a = runAll(makeProtocol(), 2024);
    const b = runAll(makeProtocol(), 2024);
    expect(a.events).toEqual(b.events);
    expect(a.session.trialLog).toEqual(b.session.trialLog);
  });

  it('changes trial order and ITIs with a different seed', () => {
    const a = runAll(makeProtocol(), 1).session.trialLog.map((r) => [r.label, r.timeS]);
    const b = runAll(makeProtocol(), 2).session.trialLog.map((r) => [r.label, r.timeS]);
    expect(a).not.toEqual(b);
  });

  it('runs every trial once and applies Rescorla-Wagner at trial end', () => {
    const { session } = runAll(makeProtocol(), 3);
    expect(session.trialLog).toHaveLength(20);
    const last = session.trialLog.at(-1)!;
    expect(last.strengths.T).toBeCloseTo(1 - 0.85 ** 10, 10);
    expect(last.strengths.L).toBe(0);
  });

  it('gives identical results at x1 and x100 (fixed time step)', () => {
    const slow = new PavlovianSession(makeProtocol(), 77);
    const fast = new PavlovianSession(makeProtocol(), 77);
    const slowRunner = new FixedStepRunner(slow);
    const fastRunner = new FixedStepRunner(fast);
    while (!slow.done) slowRunner.advance(16.7, 1 * 100); // many small frames
    while (!fast.done) fastRunner.advance(1000, 100); // few large frames
    expect(fast.trialLog).toEqual(slow.trialLog);
    expect(fast.snapshot().tick).toBe(slow.snapshot().tick);
  });

  it('times segments in whole ticks: CS on for its duration, US for its duration', () => {
    const protocol = makeProtocol({ trials: [{ cues: ['T'], us: true, count: 1 }], itiDistribution: 'fixed' });
    const { events } = runAll(protocol, 1);
    const starts = events.filter((e) => e.type === 'segment_start');
    const at = (seg: string) => starts.find((e) => e.type === 'segment_start' && e.segment === seg)!.tick;
    expect(at('cs') - at('iti')).toBe((60 * 1000) / TICK_MS);
    expect(at('us') - at('cs')).toBe((10 * 1000) / TICK_MS);
    const end = events.find((e) => e.type === 'session_end')!.tick;
    expect(end - at('us')).toBe(500 / TICK_MS);
  });

  it('keeps the CS on during the US in delay conditioning but not in trace conditioning', () => {
    const observe = (trace: number) => {
      const s = new PavlovianSession(
        makeProtocol({ trials: [{ cues: ['T'], us: true, count: 1 }], traceIntervalS: trace, itiDistribution: 'fixed' }),
        1,
      );
      const seen = new Set<string>();
      while (!s.done) {
        const snap = s.snapshot();
        seen.add(`${snap.segment}:${snap.activeCues.join('')}:${snap.usOn}`);
        s.step();
      }
      return seen;
    };
    const delay = observe(0);
    expect(delay.has('us:T:true')).toBe(true);
    expect([...delay].some((k) => k.startsWith('trace'))).toBe(false);
    const trace = observe(5);
    expect(trace.has('trace::false')).toBe(true);
    expect(trace.has('us::true')).toBe(true);
  });

  it('does not change strengths in a phase with learning disabled', () => {
    const protocol = makeProtocol({ trials: [{ cues: ['T'], us: true, count: 5 }] });
    protocol.phases.push({ ...protocol.phases[0]!, name: 'Prueba', learning: false, trials: [{ cues: ['T'], us: false, count: 3 }] });
    const log = runAll(protocol, 9).session.trialLog;
    const afterTraining = log[4]!.strengths.T;
    for (const r of log.slice(5)) {
      expect(r.strengths.T).toBe(afterTraining);
      expect(r.prediction).toBe(afterTraining);
    }
  });

  it('emits phase_start events in order and reports progress in snapshots', () => {
    const protocol = makeProtocol({ trials: [{ cues: ['T'], us: true, count: 2 }] });
    protocol.phases.push({ ...protocol.phases[0]!, name: 'Extinción', trials: [{ cues: ['T'], us: false, count: 2 }] });
    const { events, session } = runAll(protocol, 4);
    expect(events.filter((e) => e.type === 'phase_start').map((e) => e.type === 'phase_start' && e.name)).toEqual([
      'Adquisición',
      'Extinción',
    ]);
    const snap = session.snapshot();
    expect(snap.done).toBe(true);
    expect(snap.segment).toBe('done');
    expect(snap.totalTrials).toBe(4);
  });

  it('includes the context as a cue when enabled', () => {
    const protocol = makeProtocol({ trials: [{ cues: [], us: true, count: 5 }] });
    protocol.context.enabled = true;
    const last = runAll(protocol, 1).session.trialLog.at(-1)!;
    expect(last.label).toBe('EI solo');
    expect(last.strengths.CTX).toBeGreaterThan(0);
  });

  it('rejects invalid protocols with a Spanish message', () => {
    expect(() => new PavlovianSession(makeProtocol({ trials: [{ cues: ['X'], us: true, count: 1 }] }), 1)).toThrow(
      /estímulo desconocido/,
    );
    expect(() => new PavlovianSession(makeProtocol({ trials: [{ cues: [], us: false, count: 1 }] }), 1)).toThrow(
      /contexto/,
    );
  });
});
