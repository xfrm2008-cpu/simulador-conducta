/**
 * With groups of subjects, what tells one animal from another in the box: its
 * number beside it, a coloured mark on its back (laboratories mark animals
 * with dye or rings for the same reason) and a small difference in size.
 * Only the drawing changes; the engine knows nothing about it.
 */
export interface AnimalLook {
  /** Shown beside the animal, from 1. */
  number: number;
  /** null = no mark: the first animal looks like the one of the single-subject mode. */
  mark: { color: string; spots: number } | null;
  scale: number;
  /** Where in the box it stands when it comes into view, from 0 to 1. */
  spot: number;
}

const MARK_COLORS = ['#e8590c', '#2b6cb0', '#2f9e44', '#c2255c', '#7048e8', '#b8860b'];
const MAX_SPOTS = 5;

/** The look of an animal of the group (0 = the first). The 30 are all different. */
export function animalLook(animal: number): AnimalLook {
  const spread = (animal * 0.618034 + 0.5) % 1;
  return {
    number: animal + 1,
    mark: animal === 0 ? null : { color: MARK_COLORS[animal % MARK_COLORS.length] as string, spots: 1 + (Math.floor(animal / MARK_COLORS.length) % MAX_SPOTS) },
    scale: animal === 0 ? 1 : 0.92 + 0.16 * spread,
    spot: spread,
  };
}

/** The mark: a row of dots along the back, centred at (x, y). */
export function drawMark(ctx: CanvasRenderingContext2D, look: AnimalLook | null, x: number, y: number): void {
  if (!look?.mark) return;
  const { color, spots } = look.mark;
  ctx.fillStyle = color;
  for (let i = 0; i < spots; i++) {
    ctx.beginPath();
    ctx.arc(x + (i - (spots - 1) / 2) * 6.4, y, 2.7, 0, Math.PI * 2);
    ctx.fill();
  }
}
