import { describe, expect, it } from 'vitest';
import { isPavlovian, isShaping, TEMPLATES, type AnyProtocol } from '../src/engine';
import type { FromWorker, RunUpdate } from '../src/worker/messages';
import { SimulationHost } from '../src/worker/simulationHost';

/** Everything a run logged, whatever its kind. */
function log(update: RunUpdate): string {
  const { snapshot: _snapshot, name: _name, ...rest } = update;
  // Minutes count shocks (0) only when some phase punishes.
  return JSON.stringify(rest).replaceAll(',"shocks":0', '');
}

function run(protocol: AnyProtocol, resumeAt = 0): { update: RunUpdate; steps: number } {
  let last: FromWorker | undefined;
  const host = new SimulationHost((m) => (last = m));
  host.handle({ type: 'load', runs: [{ name: 'g', protocol }], seed: 7, growing: true, resume: { steps: [resumeAt], pellets: [[]] } });
  const first = last as Extract<FromWorker, { type: 'update' }>;
  if (last?.type === 'error') throw new Error(last.message);
  return { update: first.runs[0]!, steps: first.progress.steps[0]! };
}

/**
 * The manual lab adds phases to a running procedure by loading the longer
 * protocol and replaying it up to the same tick. That is only valid if the
 * phases already run come out the same whatever is added after them.
 */
describe('adding phases to a running procedure', () => {
  for (const t of TEMPLATES) {
    const p = t.groups[0]!.protocol;
    if (isPavlovian(p) || isShaping(p) || p.phases.length < 2) continue;
    it(t.id, () => {
      const short = { ...p, phases: p.phases.slice(0, 1) } as AnyProtocol;
      const alone = run(short, 50_000_000);
      const extended = run(p, alone.steps);
      expect(log(extended.update)).toBe(log(alone.update));
    });
  }
});
