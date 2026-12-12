/// <reference lib="webworker" />
/**
 * Web Worker entry: runs the simulation off the UI thread. Updates are posted
 * at ~30 Hz no matter the speed, so x100 does not flood the UI with messages.
 */
import type { ToWorker } from './messages';
import { SimulationHost } from './simulationHost';

declare const self: DedicatedWorkerGlobalScope;

const UPDATE_INTERVAL_MS = 33;
const host = new SimulationHost((msg) => self.postMessage(msg));
let last = performance.now();

self.onmessage = (event: MessageEvent<ToWorker>) => {
  if (event.data.type === 'play') last = performance.now();
  host.handle(event.data);
};

setInterval(() => {
  const now = performance.now();
  host.tick(now - last);
  last = now;
}, UPDATE_INTERVAL_MS);
