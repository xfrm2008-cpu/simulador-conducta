/**
 * Side view of a pigeon chamber drawn with Canvas 2D (phase 2).
 *
 * The engine decides what the bird does (stand near the key, peck it, stay
 * away, eat grain); this module only animates it. Visual-only randomness
 * (where the bird wanders) uses Math.random because it never affects the
 * simulation results.
 */
import { animalLook, drawMark, type AnimalLook } from "./animalLook";
import { canvasSize } from "./canvasSize";
import type { PigeonActivity, StimulusDef } from "../engine";
import { soundEvents, soundFx, type SoundState } from "./sound";

export interface PigeonBoxSnapshot {
  activeCues: readonly string[];
  /** Grain hopper raised. */
  hopperUp: boolean;
  activity: PigeonActivity;
  pecks: number;
  /** Generalization: how the single key looks (null = dark), overriding the key stimuli. */
  keyLook?: { color: string; barDeg?: number; tone?: boolean } | null;
  /** Matching-to-sample: several keys, top to bottom (null = dark). */
  keyLooks?: ({ color: string } | null)[];
  /** Categorization: the picture on the screen (an emoji), or null when the screen is dark. */
  picture?: string | null;
  /** For sounds: current phase and whether the session ended. */
  phase?: string;
  done?: boolean;
}

/** Approximate colour of a wavelength of light (nm), for drawing the key. */
export function wavelengthColor(nm: number): string {
  const stops: [number, number, number, number][] = [
    [450, 70, 90, 220],
    [490, 40, 170, 210],
    [520, 60, 190, 80],
    [550, 150, 200, 40],
    [570, 225, 215, 40],
    [590, 245, 170, 30],
    [620, 235, 90, 30],
    [660, 200, 40, 40],
  ];
  let a = stops[0] as [number, number, number, number];
  if (nm <= a[0]) return `rgb(${a[1]}, ${a[2]}, ${a[3]})`;
  for (const b of stops.slice(1)) {
    if (nm <= b[0]) {
      const t = (nm - a[0]) / (b[0] - a[0]);
      const mix = (k: 1 | 2 | 3) => Math.round(a[k] + (b[k] - a[k]) * t);
      return `rgb(${mix(1)}, ${mix(2)}, ${mix(3)})`;
    }
    a = b;
  }
  return `rgb(${a[1]}, ${a[2]}, ${a[3]})`;
}

export const PIGEON_ACTIVITY_LABEL: Record<PigeonActivity, string> = {
  peck: "picoteando la tecla",
  near: "junto a la tecla",
  away: "lejos de la tecla",
  eat: "comiendo grano",
};

const W = 400;
const H = 220;
const FLOOR_Y = 186;
const WALL_X = 26;
const KEY_Y = 78;
const HOPPER_Y = 150;
const X = { key: 74, hopper: 70, min: 150, max: 350 } as const;

export class PigeonBoxView {
  private readonly ctx: CanvasRenderingContext2D | null;
  private snapshot?: PigeonBoxSnapshot;
  private timeS = 0;
  private x = 250;
  private targetX = 250;
  private wanderTimer = 0;
  private facing: 1 | -1 = -1;
  private soundState?: SoundState;
  private look: AnimalLook | null = null;
  /** The pigeon has just been put in the box: it appears in its place instead of walking there. */
  private arriving = false;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly stimuli: readonly StimulusDef[],
  ) {
    this.ctx = canvas.getContext("2d");
  }

  /** Take over from the view of the same session before a change, so the pigeon does not jump. */
  continueFrom(prev: PigeonBoxView): void {
    this.x = prev.x;
    this.targetX = prev.targetX;
    this.wanderTimer = prev.wanderTimer;
    this.facing = prev.facing;
    this.timeS = prev.timeS;
    this.soundState = prev.soundState;
  }

  /** Groups of subjects: number and mark of the animal in the box. */
  label(animal: number): void {
    this.look = animalLook(animal);
  }

  /** Puts another animal of the group in the box, in a place of its own. */
  showAnimal(animal: number): void {
    this.label(animal);
    this.snapshot = undefined;
    this.arriving = true;
    this.catchUp();
  }

  /** The next data are a starting point, not news: what the animal did before was not seen here. */
  catchUp(): void {
    this.soundState = undefined;
  }

  update(snapshot: PigeonBoxSnapshot): void {
    this.snapshot = snapshot;
    // Keys lit through keyLook/keyLooks and the picture screen also count as lights.
    const lit =
      (snapshot.keyLook ? 1 : 0) + (snapshot.keyLooks ?? []).filter((k) => k !== null).length + (snapshot.picture ? 1 : 0);
    const state: SoundState = { activeCues: snapshot.activeCues, pecks: snapshot.pecks, hopperUp: snapshot.hopperUp, lit, phase: snapshot.phase, done: snapshot.done };
    const { events, sustained } = soundEvents(this.soundState, state, this.stimuli);
    this.soundState = state;
    soundFx.report(this, events, sustained);
  }

  draw(dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.timeS += dt;
    this.animate(dt);
    const dpr = window.devicePixelRatio || 1;
    const { w: cw, h: ch } = canvasSize(this.canvas);
    if (cw === 0 || ch === 0) return;
    if (
      this.canvas.width !== Math.round(cw * dpr) ||
      this.canvas.height !== Math.round(ch * dpr)
    ) {
      this.canvas.width = Math.round(cw * dpr);
      this.canvas.height = Math.round(ch * dpr);
    }
    const scale = Math.min(cw / W, ch / H);
    ctx.setTransform(
      dpr * scale,
      0,
      0,
      dpr * scale,
      (dpr * (cw - W * scale)) / 2,
      (dpr * (ch - H * scale)) / 2,
    );
    ctx.clearRect(0, 0, W, H);
    this.drawChamber(ctx);
    this.drawPigeon(ctx);
    if (this.look) {
      // Its number, under the floor so that it never covers the bird.
      ctx.font = "10px Montserrat, system-ui, sans-serif";
      ctx.fillStyle = "#5b5d78";
      ctx.fillText(`Paloma ${this.look.number}`, Math.max(WALL_X, Math.min(W - 80, this.x - 22)), FLOOR_Y + 20);
    }
  }

  private animate(dt: number): void {
    const a = this.snapshot?.activity ?? "away";
    if (this.arriving) {
      this.targetX = X.min + (this.look?.spot ?? 0.5) * (X.max - X.min);
      this.wanderTimer = 1.5;
    }
    if (a === "peck" || a === "near") this.targetX = X.key + 34;
    else if (a === "eat") this.targetX = X.hopper + 36;
    else {
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0 || this.targetX < X.min) {
        this.targetX = X.min + Math.random() * (X.max - X.min);
        this.wanderTimer = 1.5 + Math.random() * 2.5;
      }
    }
    if (this.arriving && this.snapshot) {
      this.x = this.targetX;
      this.arriving = false;
    }
    const dx = this.targetX - this.x;
    const step = Math.min(Math.abs(dx), dt * 140);
    this.x += Math.sign(dx) * step;
    if (Math.abs(dx) > 2) this.facing = dx < 0 ? -1 : 1;
    else if (a !== "away") this.facing = -1;
  }

  private drawChamber(ctx: CanvasRenderingContext2D): void {
    const s = this.snapshot;
    const active = new Set(s?.activeCues ?? []);
    const wall = ctx.createLinearGradient(0, 12, 0, FLOOR_Y);
    wall.addColorStop(0, "#f4f1e4");
    wall.addColorStop(1, "#e6e0c8");
    ctx.fillStyle = wall;
    ctx.fillRect(WALL_X, 12, W - WALL_X - 12, FLOOR_Y - 12);
    // Front panel (wood) with the keys and the hopper opening.
    ctx.fillStyle = "#c9a272";
    ctx.fillRect(10, 12, WALL_X - 4, FLOOR_Y - 12);
    ctx.fillStyle = "#b08a5a";
    ctx.fillRect(WALL_X - 2, 12, 6, FLOOR_Y - 12);
    // Keys: one per key stimulus (or a dark one).
    const look = s?.keyLook;
    const keys: StimulusDef[] =
      look !== undefined
        ? look
          ? [{ id: "__look__", label: "", kind: "key", color: look.color, alpha: 0 }]
          : []
        : this.stimuli.filter((st) => st.kind === "key");
    let list: (StimulusDef | undefined)[] = keys.length ? keys : [undefined];
    // A row of keys with given looks (matching-to-sample): undefined = dark key.
    if (s?.keyLooks) list = s.keyLooks.map((l) => (l ? { id: "__look__", label: "", kind: "key", color: l.color, alpha: 0 } : undefined));
    list.forEach((k, i) => {
      const y = KEY_Y + (i - (list.length - 1) / 2) * 30;
      const on = k !== undefined && (k.id === "__look__" || active.has(k.id));
      if (on) {
        const glow = ctx.createRadialGradient(
          WALL_X + 6,
          y,
          2,
          WALL_X + 6,
          y,
          26,
        );
        glow.addColorStop(0, k.color ?? "#e9c46a");
        glow.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = glow;
        ctx.globalAlpha = 0.65;
        ctx.fillRect(WALL_X, y - 26, 40, 52);
        ctx.globalAlpha = 1;
      }
      ctx.beginPath();
      ctx.arc(WALL_X + 4, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = on ? (k?.color ?? "#e9c46a") : "#8c8473";
      ctx.fill();
      ctx.strokeStyle = "#5e5546";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (on && look?.barDeg !== undefined) {
        // Black line on the key; 90° = vertical.
        const r = (look.barDeg * Math.PI) / 180;
        ctx.strokeStyle = "#1f1b16";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(WALL_X + 4 - 7 * Math.cos(r), y + 7 * Math.sin(r));
        ctx.lineTo(WALL_X + 4 + 7 * Math.cos(r), y - 7 * Math.sin(r));
        ctx.stroke();
      }
    });
    if (look?.tone) {
      ctx.strokeStyle = "#8a4f7d";
      ctx.lineWidth = 1.5;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(W - 30, 40, 5 * i + 2 * Math.sin(this.timeS * 6), Math.PI * 0.75, Math.PI * 1.25);
        ctx.stroke();
      }
      ctx.fillStyle = "#5b5d78";
      ctx.font = "10px Montserrat, system-ui, sans-serif";
      ctx.fillText("Tono", W - 46, 62);
    }
    // Hopper opening; grain visible when raised.
    ctx.fillStyle = "#3b3328";
    ctx.fillRect(WALL_X - 2, HOPPER_Y - 12, 14, 24);
    if (s?.hopperUp) {
      ctx.fillStyle = "#f2d48a";
      ctx.fillRect(WALL_X - 2, HOPPER_Y - 12, 14, 24);
      ctx.fillStyle = "#c99a3b";
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(
          WALL_X + 1 + (i % 3) * 4,
          HOPPER_Y + 2 + Math.floor(i / 3) * 3,
          1.3,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    // House light and floor.
    ctx.fillStyle = "#f6e7a8";
    ctx.beginPath();
    ctx.arc(W / 2, 14, 6, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = "#a58d63";
    ctx.fillRect(WALL_X, FLOOR_Y, W - WALL_X - 12, 6);
    ctx.fillStyle = "#5b5d78";
    ctx.font = "10px Montserrat, system-ui, sans-serif";
    ctx.fillText(
      list.length > 1 ? "Teclas" : "Tecla",
      WALL_X + 14,
      KEY_Y - 16 - (list.length - 1) * 15,
    );
    ctx.fillText("Comedero (grano)", WALL_X + 16, HOPPER_Y + 22);
    if (s?.picture !== undefined) {
      // Screen with the picture, beside the keys.
      const sx = WALL_X + 44;
      const sy = 24;
      ctx.fillStyle = s.picture ? "#fbfaf5" : "#4a4438";
      ctx.strokeStyle = "#5e5546";
      ctx.lineWidth = 2;
      ctx.fillRect(sx, sy, 46, 38);
      ctx.strokeRect(sx, sy, 46, 38);
      if (s.picture) {
        ctx.font = "24px system-ui, 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(s.picture, sx + 23, sy + 20);
        ctx.textAlign = "start";
        ctx.textBaseline = "alphabetic";
      }
      ctx.fillStyle = "#5b5d78";
      ctx.font = "10px Montserrat, system-ui, sans-serif";
      ctx.fillText("Pantalla", sx + 4, sy + 50);
    }
  }

  private drawPigeon(ctx: CanvasRenderingContext2D): void {
    const a = this.snapshot?.activity ?? "away";
    const bob = Math.sin(this.timeS * (a === "away" ? 6 : 3)) * 1.2;
    const peck = a === "peck" ? Math.abs(Math.sin(this.timeS * 18)) : 0;
    ctx.save();
    ctx.translate(this.x, FLOOR_Y - 34 + bob * 0.3);
    const size = this.look?.scale ?? 1;
    ctx.scale(this.facing === -1 ? size : -size, size);
    // Legs
    ctx.strokeStyle = "#c0612b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2, 14);
    ctx.lineTo(-4, 34);
    ctx.moveTo(6, 14);
    ctx.lineTo(6, 34);
    ctx.stroke();
    // Tail
    ctx.fillStyle = "#6d7480";
    ctx.beginPath();
    ctx.moveTo(18, -2);
    ctx.lineTo(42, 8);
    ctx.lineTo(18, 10);
    ctx.closePath();
    ctx.fill();
    // Body and wing
    ctx.fillStyle = "#8f98a6";
    ctx.beginPath();
    ctx.ellipse(4, 2, 22, 15, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7b8492";
    ctx.beginPath();
    ctx.ellipse(10, 0, 14, 9, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#59606b";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6, 3);
    ctx.lineTo(20, 1);
    ctx.moveTo(6, 6);
    ctx.lineTo(20, 5);
    ctx.stroke();
    drawMark(ctx, this.look, 6, -9);
    // Neck and head: forward when pecking, down when eating, up near the key.
    const headX = a === "eat" ? -24 : -16 - peck * 10;
    const headY =
      a === "eat"
        ? 18
        : a === "near" || a === "peck"
          ? -24 + peck * 2
          : -20 + bob;
    ctx.fillStyle = "#5f8f86";
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.quadraticCurveTo(headX + 2, headY + 6, headX + 4, headY + 2);
    ctx.lineTo(headX + 10, headY + 4);
    ctx.quadraticCurveTo(-2, -2, -2, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#7d8693";
    ctx.beginPath();
    ctx.arc(headX, headY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d9b48a";
    ctx.beginPath();
    ctx.moveTo(headX - 6, headY - 1);
    ctx.lineTo(headX - 13, headY + 1);
    ctx.lineTo(headX - 6, headY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#c0612b";
    ctx.beginPath();
    ctx.arc(headX - 2, headY - 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
