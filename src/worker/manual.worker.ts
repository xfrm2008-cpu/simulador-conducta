/// <reference lib="webworker" />
/** Web Worker entry of the live practice session: ~30 updates per second, actions applied on arrival. */
import { ManualHost, type ToManual } from './manualHost';

declare const self: DedicatedWorkerGlobalScope;

const UPDATE_INTERVAL_MS = 33;
const host = new ManualHost((m) => self.postMessage(m));
let last = performance.now();

self.onmessage = (event: MessageEvent<ToManual>) => {
  // Bring the session up to this moment, so the action falls where the student meant it.
  const now = performance.now();
  host.tick(now - last);
  last = now;
  host.handle(event.data);
};

setInterval(() => {
  const now = performance.now();
  host.tick(now - last);
  last = now;
}, UPDATE_INTERVAL_MS);
