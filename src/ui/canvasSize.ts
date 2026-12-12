/**
 * CSS size of canvases without forcing a layout on every frame.
 *
 * Reading `clientWidth` after the page text changed makes the browser lay
 * out the page again at once; with many charts and boxes that cost most of
 * the frame on slow computers. A ResizeObserver keeps the sizes instead, and
 * a hidden canvas (closed tab) reports 0 × 0 so it is not drawn at all. When
 * a canvas appears or changes size, the listeners are told so the app redraws.
 */
const sizes = new WeakMap<HTMLCanvasElement, { w: number; h: number }>();
const listeners = new Set<() => void>();
let observer: ResizeObserver | null = null;

function observe(canvas: HTMLCanvasElement): void {
  if (typeof ResizeObserver === "undefined") return;
  observer ??= new ResizeObserver((entries) => {
    for (const e of entries) {
      const box = e.contentBoxSize?.[0];
      const w = box ? box.inlineSize : e.contentRect.width;
      const h = box ? box.blockSize : e.contentRect.height;
      sizes.set(e.target as HTMLCanvasElement, { w, h });
    }
    for (const fn of listeners) fn();
  });
  observer.observe(canvas);
}

/** CSS width and height of the canvas (0 × 0 while hidden). */
export function canvasSize(canvas: HTMLCanvasElement): {
  w: number;
  h: number;
} {
  const known = sizes.get(canvas);
  if (known) return known;
  // First time: measure once and start observing.
  const s = { w: canvas.clientWidth, h: canvas.clientHeight };
  sizes.set(canvas, s);
  observe(canvas);
  return s;
}

/** Called whenever an observed canvas changes size (e.g. its tab opens). */
export function onCanvasResize(fn: () => void): void {
  listeners.add(fn);
}
