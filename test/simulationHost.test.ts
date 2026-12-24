import { describe, expect, it } from 'vitest';
import { findTemplate, type PavlovianProtocol } from '../src/engine';
import type { FromWorker } from '../src/worker/messages';
import { SimulationHost, groupSeed } from '../src/worker/simulationHost';

describe('SimulationHost (worker core)', () => {
  const template = findTemplate('bloqueo-kamin')!;
  const runs = template.groups.map((g) => ({ name: g.name, protocol: g.protocol }));

  it('streams trial records while playing and stops at the end', () => {
    const messages: FromWorker[] = [];
    const host = new SimulationHost((m) => messages.push(m));
    host.handle({ type: 'load', runs, seed: 10 });
    host.handle({ type: 'play', speed: 100 });
    let guard = 0;
    while (host.playing && guard++ < 100_000) host.tick(33);
    const trials = messages.flatMap((m) => (m.type === 'update' ? m.runs[0]!.newTrials : []));
    expect(trials.map((t) => t.trial)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    const last = messages.at(-1)!;
    expect(last.type === 'update' && last.playing).toBe(false);
  });

  it('runToEnd gives the same result as playing in real time', () => {
    const collect = (play: boolean) => {
      const msgs: FromWorker[] = [];
      const host = new SimulationHost((m) => msgs.push(m));
      host.handle({ type: 'load', runs, seed: 10 });
      if (play) {
        host.handle({ type: 'play', speed: 10 });
        while (host.playing) host.tick(1000);
      } else {
        host.handle({ type: 'runToEnd' });
      }
      // Group by run: batches interleave runs differently depending on pacing.
      return runs.map((_, i) => msgs.flatMap((m) => (m.type === 'update' ? m.runs[i]!.newTrials : [])));
    };
    expect(collect(true)).toEqual(collect(false));
  });

  it('nextPhase stops where the next phase starts and keeps the same data as runToEnd', () => {
    const msgs: FromWorker[] = [];
    const host = new SimulationHost((m) => msgs.push(m));
    host.handle({ type: 'load', runs, seed: 10 });
    host.handle({ type: 'nextPhase' });
    const last = msgs.at(-1)!;
    if (last.type !== 'update') throw new Error('expected an update');
    expect(last.done).toBe(false);
    expect((last.runs[0]!.snapshot as { phaseIndex: number }).phaseIndex).toBe(1);
    const trials = msgs.flatMap((m) => (m.type === 'update' ? m.runs[0]!.newTrials : []));
    expect(trials.length).toBeGreaterThan(0);
    expect(trials.every((t) => t.phaseIndex === 0)).toBe(true);
    let guard = 0;
    while (!(msgs.at(-1) as { done?: boolean }).done && guard++ < 10) host.handle({ type: 'nextPhase' });
    const all = msgs.flatMap((m) => (m.type === 'update' ? m.runs[0]!.newTrials : []));
    const ref: FromWorker[] = [];
    const other = new SimulationHost((m) => ref.push(m));
    other.handle({ type: 'load', runs, seed: 10 });
    other.handle({ type: 'runToEnd' });
    const refTrials = ref.flatMap((m) => (m.type === 'update' ? m.runs[0]!.newTrials : []));
    expect(trials.length).toBe(refTrials.filter((t) => t.phaseIndex === 0).length);
    expect(all).toEqual(refTrials);
  });

  it('reports invalid protocols as errors instead of throwing', () => {
    const messages: FromWorker[] = [];
    const host = new SimulationHost((m) => messages.push(m));
    const bad = structuredClone(runs[0]!);
    (bad.protocol as PavlovianProtocol).phases[0]!.trials[0]!.cues = ['Z'];
    host.handle({ type: 'load', runs: [bad], seed: 1 });
    expect(messages[0]?.type).toBe('error');
  });

  it('derives distinct reproducible seeds per group', () => {
    expect(groupSeed(5, 0)).toBe(5);
    expect(groupSeed(5, 1)).not.toBe(groupSeed(5, 2));
    expect(groupSeed(5, 1)).toBe(groupSeed(5, 1));
  });
});
