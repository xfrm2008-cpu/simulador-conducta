/**
 * Live status lines above and below each animated box change length as the
 * simulation runs; when one wraps to an extra line, the box (and every card
 * below it) jumps. Each line keeps the tallest height it has reached, and the
 * same line in every group card shares that height, so boxes stay aligned and
 * the layout settles at most once. A change of window width starts over,
 * because the wrapping changes with it.
 */
const held = new WeakMap<HTMLElement, number>();
let lastWidth = 0;

export function holdStatusHeights(root: ParentNode = document): void {
  const width = window.innerWidth;
  const reset = width !== lastWidth;
  lastWidth = width;
  // The n-th status line of every card, side by side.
  const byRole: HTMLElement[][] = [];
  for (const card of root.querySelectorAll<HTMLElement>('#groups .group:not(.figure)')) {
    Array.from(card.children)
      .filter((c): c is HTMLElement => c instanceof HTMLElement && c.classList.contains('status'))
      .forEach((el, i) => (byRole[i] ??= []).push(el));
  }
  for (const els of byRole) {
    if (reset) for (const el of els) el.style.minHeight = '';
    let top = 0;
    for (const el of els) {
      const h = Math.ceil(el.getBoundingClientRect().height);
      top = Math.max(top, h, reset ? 0 : (held.get(el) ?? 0));
    }
    for (const el of els) {
      if (top > (held.get(el) ?? 0) || reset) {
        held.set(el, top);
        el.style.minHeight = `${top}px`;
      }
    }
  }
}
