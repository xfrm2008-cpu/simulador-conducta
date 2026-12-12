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
