/**
 * Tabs under the controls: the animated box gets the whole stage, and the
 * per-group charts and the group comparison open only when asked for.
 */
export type ViewTab = "caja" | "graficas" | "comparacion";

export const VIEW_TABS: readonly ViewTab[] = [
  "caja",
  "graficas",
  "comparacion",
];

/** The comparison tab exists only when the experiment has a group figure. */
export function availableTab(tab: ViewTab, hasFigure: boolean): ViewTab {
  return tab === "comparacion" && !hasFigure ? "caja" : tab;
}

/** After "Hasta el final" the results matter more than the animal. */
export function tabAfterEnd(hasFigure: boolean): ViewTab {
  return hasFigure ? "comparacion" : "graficas";
}

/**
 * Splits a group card into its stage (title, lamps, box, status, counters,
 * buttons) and its charts: everything from the first chart heading on.
 */
export function splitGroupCard(article: HTMLElement): void {
  const kids = Array.from(article.children);
  const first = kids.findIndex((k) => k.tagName === "H3");
  if (first < 0) return;
  const charts = document.createElement("div");
  charts.className = "charts";
  charts.append(...kids.slice(first));
  article.append(charts);
}
