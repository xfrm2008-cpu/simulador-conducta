/**
 * Summary analyses computed across groups (pure functions, used by the UI and
 * tested in Node).
 */

export interface RatePoint {
  /** Reinforcers obtained per hour. */
  r: number;
  /** Responses per minute. */
  b: number;
}

/**
 * Least-squares fit of Herrnstein's hyperbola B = k · R / (R + Re)
 * (Bouton, pp. 264-266, fig. 7.11). For each candidate Re on a log grid the
 * best k has a closed form; the Re with the smallest error wins.
 */
export function fitHyperbola(points: readonly RatePoint[]): { k: number; re: number } | null {
  const pts = points.filter((p) => Number.isFinite(p.r) && Number.isFinite(p.b) && p.r >= 0);
  if (pts.length < 2) return null;
  let best: { k: number; re: number; err: number } | null = null;
  for (let i = 0; i <= 200; i++) {
    const re = 10 ** (-1 + (4 * i) / 200); // 0.1 .. 1000 reinforcers per hour
    let num = 0;
    let den = 0;
    for (const p of pts) {
      const x = p.r / (p.r + re);
      num += x * p.b;
      den += x * x;
    }
    if (den === 0) continue;
    const k = num / den;
    let err = 0;
    for (const p of pts) err += (p.b - (k * p.r) / (p.r + re)) ** 2;
    if (!best || err < best.err) best = { k, re, err };
  }
  return best && { k: best.k, re: best.re };
}
