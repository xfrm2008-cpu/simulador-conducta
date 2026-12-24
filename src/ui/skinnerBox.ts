/**
 * Side view of a rat Skinner box drawn with Canvas 2D (no libraries).
 *
 * The engine decides what the rat does (press, eat, freeze, shock, explore);
 * this module only animates it: where the rat stands, its pose, and the state
 * of the lever, food cup, cue lights, speaker and grid floor. Visual-only
 * randomness (where the rat wanders) uses Math.random because it never
 * affects the simulation results.
 */
import { animalLook, drawMark, type AnimalLook } from './animalLook';
import { canvasSize } from './canvasSize';
import { soundEvents, soundFx, type SoundState } from './sound';
import type { BehaviorSnapshot, RatActivity, StimulusDef } from '../engine';

/** What the box needs to know each update; both session kinds provide it. */
export interface BoxSnapshot {
  activeCues: readonly string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  /** Box (context) of the current phase; each one looks different. */
  box?: string;
  /** Choice procedures: lever the rat is working on (0 = left, 1 = right). */
  side?: 0 | 1;
}

/** Each box has its own walls, as in context experiments (different rooms, looks and smells). */
const BOX_LOOK: Record<string, { top: string; bottom: string; pattern: 'grain' | 'stripes' | 'dots'; ink: string; name: string }> = {
  // Mid-tone walls so the white (albino) rat stands out: Samay blue, sage green, sand.
  A: { top: '#c6cdea', bottom: '#aab5df', pattern: 'grain', ink: 'rgba(37, 23, 119, 0.10)', name: 'Caja A' },
  B: { top: '#bdd5b1', bottom: '#a3c295', pattern: 'stripes', ink: 'rgba(52, 92, 40, 0.16)', name: 'Caja B' },
  C: { top: '#e6cfa6', bottom: '#d5b885', pattern: 'dots', ink: 'rgba(120, 78, 30, 0.22)', name: 'Caja C' },
};

/** Logical drawing size; the canvas is scaled to fit its CSS box. */
const W = 400;
const H = 220;
const FLOOR_Y = 182;
const WALL_X = 22;
const LEVER_Y = 128;
const CUP_Y = 166;

/** The rat is drawn 20 % larger than its base shape so it reads well on small screens. */
const RAT_SCALE = 1.2;
const RAT_X = { lever: 55, rightLever: 345, cup: 66, min: 90, max: 350 } as const;

/** ctx.roundRect with a plain rectangle fallback for older browsers. */
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | number[],
): void {
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

export const ACTIVITY_LABEL: Record<RatActivity, string> = {
  explore: 'explorando',
  press: 'presionando la palanca',
  eat: 'comiendo',
  freeze: 'congelada (inmóvil)',
  shock: 'sobresalto por el choque',
  approach: 'cerca de la palanca',
  sniff: 'olfateando la palanca',
  rear: 'erguida frente a la palanca',
  touch: 'sobre la palanca, tocándola',
  drink: 'bebiendo en el bebedero',
  wheel: 'corriendo en la rueda',
  feeder: 'esperando en el comedero',
  startle: 'sobresalto',
  orient: 'erguida, mirando hacia la luz',
  pace: 'recorriendo la caja (búsqueda general)',
};

/** Where the rat stands for each approximation to the lever press (shaping). */
const APPROX_X: Partial<Record<RatActivity, number>> = { approach: 125, sniff: 62, rear: 88, touch: 55, drink: 352, wheel: 250, feeder: 66 };

interface RatAnim {
  x: number;
  targetX: number;
  facing: 1 | -1;
  wanderTimer: number;
  /** Presses already animated; undefined = whatever the next data say is the starting point. */
  lastPresses: number | undefined;
  leverDown: number;
  jump: number;
}

export class SkinnerBoxView {
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly anim: RatAnim = {
    x: 200,
    targetX: 200,
    facing: -1,
    wanderTimer: 0,
    lastPresses: undefined,
    leverDown: 0,
    jump: 0,
  };
  private snapshot?: BoxSnapshot;
  private timeS = 0;
  private labels: [string, number, number][] = [];
  /** Show which box (context) the rat is in: only for experiments that use several boxes. */
  showBoxName = false;
  /** Choice procedures: a second lever on the right wall. */
  twoLevers = false;
  /** Periodic free food: a water bottle on the right wall and a running wheel, no lever. */
  periodicBox = false;
  /** Drinking (taste aversion): only the water bottle, no lever; water tinted while one of these taste cues is on. */
  drinkBox = false;
  /** Behavioral regulation: lever, feeder, water bottle and wheel; the bottle or wheel can be locked, and the wheel can turn by itself. */
  regulationBox = false;
  /** Avoidance: the response is a lever press, crossing a two-way shuttle box, turning a wheel, or there is none (freezing). */
  avoidanceResponse: 'lever' | 'shuttle' | 'wheel' | 'none' = 'lever';
  private shuttleSide: 0 | 1 = 0;
  bottleLocked = false;
  wheelLocked = false;
  wheelMotor = false;
  tasteCues: ReadonlySet<string> = new Set();
  private wheelAngle = 0;
  private pressedSide: 0 | 1 = 0;
  private soundState?: SoundState;
  private look: AnimalLook | null = null;
  /** The animal has just been put in the box: it appears in its place instead of walking there. */
  private arriving = false;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly stimuli: readonly StimulusDef[],
  ) {
    this.ctx = canvas.getContext('2d');
  }

  /** Take over from the view of the same session before a change, so the rat does not jump. */
  continueFrom(prev: SkinnerBoxView): void {
    Object.assign(this.anim, prev.anim);
    this.timeS = prev.timeS;
    this.wheelAngle = prev.wheelAngle;
    this.pressedSide = prev.pressedSide;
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
    this.anim.jump = 0;
    this.catchUp();
  }

  /** The next data are a starting point, not news: what the animal did before was not seen here. */
  catchUp(): void {
    this.anim.lastPresses = undefined;
    this.anim.leverDown = 0;
    this.soundState = undefined;
  }

  update(snapshot: BoxSnapshot): void {
    this.snapshot = snapshot;
    // Extra fields (clicks, phase, done) come from the session snapshot when it has them.
    const extra = snapshot as BoxSnapshot & { clicks?: number; phaseName?: string; done?: boolean };
    const state: SoundState = {
      activeCues: snapshot.activeCues,
      presses: snapshot.rat.presses,
      pellets: snapshot.rat.pellets,
      shock: snapshot.usOn,
      activity: snapshot.rat.activity,
      clicks: extra.clicks,
      phase: extra.phaseName,
      done: extra.done,
    };
    const { events, sustained } = soundEvents(this.soundState, state, this.stimuli);
    this.soundState = state;
    soundFx.report(this, events, sustained);
  }

  /** Advance the animation by dt seconds of wall-clock time and redraw. */
  draw(dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.timeS += dt;
    this.animate(dt);
    const dpr = window.devicePixelRatio || 1;
    const { w: cw, h: ch } = canvasSize(this.canvas);
    if (cw === 0 || ch === 0) return;
    if (this.canvas.width !== Math.round(cw * dpr) || this.canvas.height !== Math.round(ch * dpr)) {
      this.canvas.width = Math.round(cw * dpr);
      this.canvas.height = Math.round(ch * dpr);
    }
    const scale = Math.min(cw / W, ch / H);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (cw - W * scale) / 2, dpr * (ch - H * scale) / 2);
    ctx.clearRect(0, 0, W, H);
    this.labels = [];
    this.drawBox(ctx);
    this.drawRat(ctx);
    this.drawReaction(ctx);
    // Its number, under the floor so that it never covers the lever, the cup or the rat itself.
    if (this.look) this.labels.push([`Rata ${this.look.number}`, Math.max(WALL_X, Math.min(W - 130, this.anim.x - 16)), FLOOR_Y + 22]);
    // Labels last so the rat never hides them.
    ctx.fillStyle = '#5b5d78';
    ctx.font = '10px Montserrat, system-ui, sans-serif';
    // A light halo keeps a label readable when the rat stands behind it.
    ctx.strokeStyle = 'rgba(251, 246, 234, 0.92)';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    for (const [text, x, y] of this.labels) {
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
  }

  private animate(dt: number): void {
    const a = this.anim;
    const s = this.snapshot;
    const activity = s?.rat.activity ?? 'explore';
    if (s && s.rat.presses !== a.lastPresses) {
      if (a.lastPresses !== undefined) {
        a.leverDown = 0.25;
        this.pressedSide = s.side ?? 0;
        // Shuttle box: every response is a crossing to the other side.
        if (this.avoidanceResponse === 'shuttle' && (s.rat.presses - a.lastPresses) % 2 === 1) this.shuttleSide = this.shuttleSide === 0 ? 1 : 0;
      }
      a.lastPresses = s.rat.presses;
    }
    a.leverDown = Math.max(0, a.leverDown - dt);
    if (this.arriving) {
      a.targetX = RAT_X.min + (this.look?.spot ?? 0.5) * (RAT_X.max - RAT_X.min);
      a.wanderTimer = 1.5;
    }
    a.jump = activity === 'shock' || activity === 'startle' ? Math.min(1, a.jump + dt * 12) : Math.max(0, a.jump - dt * 4);

    const half = (W + WALL_X) / 2;
    if (this.avoidanceResponse === 'shuttle' && (activity === 'press' || activity === 'explore')) {
      // The rat stays in its compartment; a response takes it over the hurdle.
      const [lo, hi] = this.shuttleSide === 0 ? [RAT_X.min - 30, half - 40] : [half + 40, RAT_X.max];
      if (activity === 'press' || a.targetX < lo || a.targetX > hi) a.targetX = lo + Math.random() * (hi - lo);
      a.wanderTimer -= dt;
      if (a.wanderTimer <= 0) {
        a.targetX = lo + Math.random() * (hi - lo);
        a.wanderTimer = 1 + Math.random() * 2.5;
      }
    } else if (activity === 'press' && this.avoidanceResponse === 'wheel') a.targetX = APPROX_X.wheel as number;
    else if (activity === 'press') a.targetX = this.twoLevers && s?.side === 1 ? RAT_X.rightLever : RAT_X.lever;
    else if (activity === 'eat') a.targetX = RAT_X.cup;
    else if (APPROX_X[activity] !== undefined) a.targetX = APPROX_X[activity] as number;
    else if (activity === 'pace') {
      // General search: back and forth along the whole box.
      if (Math.abs(a.targetX - a.x) <= 2 || a.targetX < RAT_X.min) a.targetX = a.x < (RAT_X.min + RAT_X.max) / 2 ? RAT_X.max : RAT_X.min;
    } else if (activity === 'explore') {
      a.wanderTimer -= dt;
      if (a.wanderTimer <= 0) {
        // Rats on a lever-press baseline stay mostly near the front panel.
        const nearPanel = (s?.rat.presses ?? 0) > 0 && Math.random() < 0.6;
        a.targetX = nearPanel
          ? RAT_X.min + Math.random() * 60
          : RAT_X.min + Math.random() * (RAT_X.max - RAT_X.min);
        a.wanderTimer = 1 + Math.random() * 2.5;
      }
    }
    if (this.arriving && s) {
      a.x = a.targetX;
      this.arriving = false;
    }
    // Freezing and shock: the rat stays where it is.
    const moving = activity !== 'freeze' && activity !== 'shock' && activity !== 'startle' && activity !== 'orient';
    if (moving) {
      const dx = a.targetX - a.x;
      const step = Math.sign(dx) * Math.min(Math.abs(dx), 160 * dt);
      a.x += step;
      if (Math.abs(dx) > 2) a.facing = dx < 0 ? -1 : 1;
    }
    if (activity === 'orient') a.facing = -1;
    else if (activity !== 'explore' && activity !== 'pace' && activity !== 'freeze' && activity !== 'shock' && activity !== 'startle' && Math.abs(a.targetX - a.x) <= 2) {
      a.facing = (activity === 'press' && this.twoLevers && s?.side === 1) || activity === 'drink' ? 1 : -1;
    }
  }

  private drawBox(ctx: CanvasRenderingContext2D): void {
    const s = this.snapshot;
    const active = new Set(s?.activeCues ?? []);
    const shock = s?.usOn ?? false;

    // Warm, light chamber (nature theme, not a cold lab); box A has a soft
    // wood grain, B green bamboo stripes, C sky-blue dots.
    const look = BOX_LOOK[s?.box ?? 'A'] ?? BOX_LOOK.A!;
    const wall = ctx.createLinearGradient(0, 12, 0, FLOOR_Y);
    wall.addColorStop(0, look.top);
    wall.addColorStop(1, look.bottom);
    ctx.fillStyle = wall;
    ctx.fillRect(WALL_X, 12, W - WALL_X - 12, FLOOR_Y - 12);
    ctx.strokeStyle = look.ink;
    ctx.fillStyle = look.ink;
    ctx.lineWidth = look.pattern === 'stripes' ? 5 : 1;
    if (look.pattern === 'grain') {
      for (let y = 26; y < FLOOR_Y; y += 22) {
        ctx.beginPath();
        ctx.moveTo(WALL_X, y);
        ctx.bezierCurveTo(W * 0.35, y - 4, W * 0.65, y + 4, W - 12, y);
        ctx.stroke();
      }
    } else if (look.pattern === 'stripes') {
      for (let x = WALL_X + 14; x < W - 14; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 14);
        ctx.lineTo(x, FLOOR_Y);
        ctx.stroke();
      }
    } else {
      for (let y = 28; y < FLOOR_Y - 6; y += 18) {
        for (let x = WALL_X + 12 + ((y / 18) % 2) * 9; x < W - 16; x += 18) {
          ctx.beginPath();
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    if (this.showBoxName) this.labels.push([look.name, WALL_X + 8, 26]);
    // Bedding (wood shavings) under the grid.
    ctx.fillStyle = '#ead6a8';
    ctx.fillRect(WALL_X, FLOOR_Y + 2, W - WALL_X - 12, 9);
    ctx.fillStyle = '#d4b77c';
    for (let x = WALL_X + 4; x < W - 14; x += 7) ctx.fillRect(x, FLOOR_Y + 5 + ((x * 7) % 4), 3, 1.5);
    // Wooden frame.
    ctx.strokeStyle = '#a0703f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    roundRect(ctx, WALL_X, 12, W - WALL_X - 12, FLOOR_Y - 1, 4);
    ctx.stroke();
    // Front panel (left wall, wood).
    ctx.fillStyle = '#c89b67';
    ctx.beginPath();
    roundRect(ctx, 4, 12, WALL_X - 4, FLOOR_Y - 1, [4, 0, 0, 4]);
    ctx.fill();

    // House light (always on, dim).
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(W / 2, 16, 5, 0, Math.PI);
    ctx.fill();

    // Cue devices on the front panel and back wall, by stimulus kind.
    let lightIdx = 0;
    let speakerIdx = 0;
    for (const st of this.stimuli) {
      const on = active.has(st.id);
      if (st.kind === 'light' || st.kind === 'other') {
        const y = 44 + lightIdx * 26;
        lightIdx++;
        if (on) {
          const g = ctx.createRadialGradient(WALL_X, y, 2, WALL_X, y, 70);
          g.addColorStop(0, 'rgba(255, 214, 10, 0.55)');
          g.addColorStop(1, 'rgba(255, 214, 10, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(WALL_X, y - 70, 80, 140);
        }
        ctx.fillStyle = on ? '#ffc93c' : '#7d6a52';
        ctx.beginPath();
        ctx.arc(WALL_X + 2, y, 7, -Math.PI / 2, Math.PI / 2);
        ctx.fill();
        this.tag(ctx, st.label, WALL_X + 12, y + 3);
      } else {
        const x = W - 46 - speakerIdx * 72;
        speakerIdx++;
        ctx.fillStyle = '#7a5434';
        ctx.beginPath();
        roundRect(ctx, x, 20, 26, 18, 4);
        ctx.fill();
        ctx.fillStyle = '#4e3520';
        for (let i = 0; i < 3; i++) ctx.fillRect(x + 4, 24 + i * 5, 18, 2);
        this.tag(ctx, st.label, x, 50);
        if (on) this.drawSound(ctx, x - 2, 29, st.kind === 'noise');
      }
    }

    if (this.periodicBox || this.drinkBox || this.regulationBox) this.drawBottleAndWheel(ctx);
    if (this.avoidanceResponse === 'wheel') this.drawWheel(ctx, s?.rat.activity === 'press', 'Rueda (girarla evita el choque)');
    if (this.avoidanceResponse === 'shuttle') {
      // Two compartments with a low hurdle in the middle.
      const hx = (W + WALL_X) / 2;
      ctx.fillStyle = '#a07a52';
      ctx.fillRect(hx - 3, FLOOR_Y - 26, 6, 26);
      this.tag(ctx, 'Valla: cruzar evita el choque', hx - 70, FLOOR_Y - 32);
    }
    // Lever(s).
    const tiltOf = (side: 0 | 1) => (this.anim.leverDown > 0 && this.pressedSide === side ? 6 : 0);
    if (!this.periodicBox && !this.drinkBox && this.avoidanceResponse === 'lever') {
      ctx.fillStyle = '#8c7a62';
      ctx.beginPath();
      ctx.moveTo(WALL_X, LEVER_Y - 3);
      ctx.lineTo(WALL_X + 26, LEVER_Y - 3 + tiltOf(0));
      ctx.lineTo(WALL_X + 26, LEVER_Y + 2 + tiltOf(0));
      ctx.lineTo(WALL_X, LEVER_Y + 3);
      ctx.fill();
      this.tag(ctx, this.twoLevers ? 'Palanca izq.' : 'Palanca', WALL_X + 30, LEVER_Y - 6);
    }
    if (this.twoLevers) {
      const rx = W - 12;
      ctx.fillStyle = '#c89b67';
      ctx.fillRect(rx - 3, LEVER_Y - 14, 3, 28);
      ctx.fillStyle = '#8c7a62';
      ctx.beginPath();
      ctx.moveTo(rx, LEVER_Y - 3);
      ctx.lineTo(rx - 26, LEVER_Y - 3 + tiltOf(1));
      ctx.lineTo(rx - 26, LEVER_Y + 2 + tiltOf(1));
      ctx.lineTo(rx, LEVER_Y + 3);
      ctx.fill();
      this.tag(ctx, 'Palanca der.', rx - 82, LEVER_Y - 6);
    }

    // Food cup with a pellet while the rat eats.
    ctx.fillStyle = '#7a6a55';
    ctx.fillRect(WALL_X, CUP_Y - 4, 20, 12);
    ctx.fillStyle = '#3d342a';
    ctx.fillRect(WALL_X + 2, CUP_Y - 2, 16, 4);
    if (s?.rat.activity === 'eat') {
      ctx.fillStyle = '#b5835a';
      ctx.beginPath();
      ctx.arc(WALL_X + 10, CUP_Y - 3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    this.tag(ctx, 'Comedero', WALL_X + 24, CUP_Y - 8);

    // Grid floor: while the shock is on a soft glow pulses over the rods,
    // which light up and spark (a cartoon of electricity, nothing graphic).
    if (shock) {
      const pulse = 0.55 + 0.45 * Math.sin(this.timeS * 30);
      const glow = ctx.createLinearGradient(0, FLOOR_Y - 26, 0, FLOOR_Y + 6);
      glow.addColorStop(0, 'rgba(255, 224, 102, 0)');
      glow.addColorStop(1, `rgba(255, 214, 10, ${0.45 * pulse})`);
      ctx.fillStyle = glow;
      ctx.fillRect(WALL_X, FLOOR_Y - 26, W - WALL_X - 6, 32);
    }
    ctx.fillStyle = shock ? (Math.sin(this.timeS * 40) > -0.3 ? '#ffd43b' : '#fff3bf') : '#b49a6a';
    for (let x = WALL_X + 6; x < W - 12; x += 11) {
      ctx.beginPath();
      ctx.arc(x, FLOOR_Y + 3, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (shock) {
      ctx.strokeStyle = '#f08c00';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) {
        const x = WALL_X + 20 + ((i * 47 + Math.floor(this.timeS * 20) * 13) % (W - WALL_X - 40));
        ctx.beginPath();
        ctx.moveTo(x, FLOOR_Y);
        ctx.lineTo(x + 3, FLOOR_Y - 6);
        ctx.lineTo(x - 2, FLOOR_Y - 9);
        ctx.lineTo(x + 2, FLOOR_Y - 14);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#5b5d78';
    ctx.font = '10px Montserrat, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(shock ? '⚡ Rejilla: ¡choque!' : 'Rejilla', W - 14, FLOOR_Y + 22);
    ctx.textAlign = 'left';
  }

  /** Periodic-food box: water bottle spout on the right wall and a running wheel. */
  private drawBottleAndWheel(ctx: CanvasRenderingContext2D): void {
    const activity = this.snapshot?.rat.activity;
    // Bottle outside the right wall, spout poking in.
    const bx = W - 14;
    const tasted = (this.snapshot?.activeCues ?? []).some((c) => this.tasteCues.has(c));
    ctx.fillStyle = tasted ? 'rgba(176, 82, 140, 0.45)' : 'rgba(61, 127, 166, 0.35)';
    ctx.fillRect(bx - 2, FLOOR_Y - 92, 14, 52);
    ctx.fillStyle = '#9aa7ad';
    ctx.fillRect(bx - 12, FLOOR_Y - 36, 14, 3);
    if (activity === 'drink') {
      ctx.fillStyle = '#3d7fa6';
      ctx.beginPath();
      ctx.arc(bx - 13, FLOOR_Y - 31 + ((this.timeS * 4) % 1) * 6, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    const bottle = tasted ? 'Bebedero (con sabor)' : this.bottleLocked ? 'Bebedero (cerrado)' : 'Bebedero';
    this.tag(ctx, bottle, bx - bottle.length * 5.6, FLOOR_Y - 44);
    if (this.bottleLocked) {
      ctx.fillStyle = '#b23a3a';
      ctx.fillRect(bx - 14, FLOOR_Y - 39, 4, 9);
    }
    if (!this.periodicBox && !this.regulationBox) return;
    const wheel = this.wheelMotor ? 'Rueda (motor encendido)' : this.wheelLocked ? 'Rueda (trabada)' : 'Rueda';
    this.drawWheel(ctx, activity === 'wheel', wheel);
  }

  /** Running wheel in the middle of the box. */
  private drawWheel(ctx: CanvasRenderingContext2D, spinning: boolean, label: string): void {
    const cx = 250;
    const cy = FLOOR_Y - 36;
    const r = 34;
    if (spinning) this.wheelAngle += 0.12;
    ctx.strokeStyle = '#a07a52';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      const t = this.wheelAngle + (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + r * Math.cos(t), cy + r * Math.sin(t));
      ctx.stroke();
    }
    ctx.fillStyle = '#a07a52';
    ctx.fillRect(cx - 2, cy, 4, FLOOR_Y - cy);
    if (this.wheelLocked && !this.wheelMotor) {
      ctx.strokeStyle = '#b23a3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - r, cy + r);
      ctx.lineTo(cx + r, cy - r);
      ctx.stroke();
    }
    this.tag(ctx, label, cx - label.length * 2.8, cy - r - 4);
  }

  private drawSound(ctx: CanvasRenderingContext2D, x: number, y: number, noise: boolean): void {
    ctx.strokeStyle = '#3d7fa6';
    ctx.lineWidth = 1.5;
    const phase = (this.timeS * 3) % 1;
    for (let i = 0; i < 3; i++) {
      const r = 8 + (i + phase) * 7;
      ctx.globalAlpha = 1 - (i + phase) / 3;
      ctx.beginPath();
      if (noise) {
        for (let k = 0; k <= 10; k++) {
          const ang = Math.PI * 0.75 + (k / 10) * Math.PI * 0.5;
          const rr = r + ((k * 7 + i * 3 + Math.floor(this.timeS * 15)) % 5) - 2;
          const px = x + Math.cos(ang) * rr;
          const py = y + Math.sin(ang) * rr;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      } else {
        ctx.arc(x, y, r, Math.PI * 0.75, Math.PI * 1.25);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private tag(_ctx: CanvasRenderingContext2D, text: string, x: number, y: number): void {
    this.labels.push([text, x, y]);
  }

  /**
   * Cartoon reaction marks: short "surprise" lines around the head when the
   * rat jumps at a shock or startles at a sudden noise, and a small "!" for the
   * shock. Gentle on purpose: it shows the reaction without depicting pain.
   */
  private drawReaction(ctx: CanvasRenderingContext2D): void {
    const a = this.anim;
    const activity = this.snapshot?.rat.activity ?? 'explore';
    const strength = activity === 'shock' || activity === 'startle' ? Math.max(0.6, a.jump) : a.jump;
    if (strength < 0.15) return;
    const headX = a.x + (a.facing === -1 ? -24 : 24);
    const headY = FLOOR_Y - 26 - a.jump * 22;
    ctx.save();
    ctx.globalAlpha = Math.min(1, strength);
    ctx.strokeStyle = '#f08c00';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    const wobble = Math.sin(this.timeS * 25) * 1.5;
    for (const ang of [-2.4, -1.9, -1.25, -0.7]) {
      const dir = a.facing === -1 ? ang : -Math.PI - ang;
      const r1 = 13 + wobble;
      const r2 = 20 + wobble;
      ctx.beginPath();
      ctx.moveTo(headX + Math.cos(dir) * r1, headY + Math.sin(dir) * r1);
      ctx.lineTo(headX + Math.cos(dir) * r2, headY + Math.sin(dir) * r2);
      ctx.stroke();
    }
    if (activity === 'shock' || (this.snapshot?.usOn ?? false)) {
      const bx = headX;
      const by = headY - 26;
      ctx.fillStyle = '#fffaf0';
      ctx.strokeStyle = '#f08c00';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c05f00';
      ctx.font = 'bold 10px Montserrat, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', bx, by + 3.5);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  private drawRat(ctx: CanvasRenderingContext2D): void {
    const a = this.anim;
    const activity = this.snapshot?.rat.activity ?? 'explore';
    const walking = Math.abs(a.targetX - a.x) > 2 && activity !== 'freeze' && activity !== 'shock' && activity !== 'startle' && activity !== 'orient';
    const bob = walking ? Math.sin(this.timeS * 18) * 1.2 : 0;
    // Freezing: crouched and still, only slow breathing.
    const breathe = activity === 'freeze' ? Math.sin(this.timeS * 4) * 0.4 : 0;
    const crouch = activity === 'freeze' ? 3 : 0;
    const lift = a.jump * 22;
    // A quick shiver while the shock lasts.
    const shiver = activity === 'shock' ? Math.sin(this.timeS * 70) * 1.2 : 0;

    ctx.save();
    // Keep the tail from poking through the front panel when the rat faces away.
    ctx.beginPath();
    ctx.rect(WALL_X, 0, W - WALL_X, H);
    ctx.clip();
    ctx.translate(a.x + shiver, FLOOR_Y - 14 + crouch - lift + bob);
    const size = RAT_SCALE * (this.look?.scale ?? 1);
    ctx.scale(a.facing === -1 ? size : -size, size);
    // Pose: rearing at the lever, head down at the cup.
    let tilt = 0;
    // Positive tilt raises the head (the rat faces left before mirroring).
    if (activity === 'press' || activity === 'touch' || activity === 'rear' || activity === 'orient') tilt = 0.8;
    else if (activity === 'sniff') tilt = 0.15;
    else if (activity === 'eat') tilt = -0.08;
    else if (activity === 'shock' || activity === 'startle') tilt = 0.3;
    // Tail stays on the floor; only the body rotates, around the hindquarters.
    ctx.strokeStyle = '#c9a7a0';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(24, 6);
    ctx.quadraticCurveTo(46, 12 + (walking ? Math.sin(this.timeS * 6) * 3 : 0), 62, 4);
    ctx.stroke();
    ctx.translate(24, 12);
    ctx.rotate(tilt);
    ctx.translate(-24, -12);

    // White laboratory (albino) rat: white fur with a soft outline, pink ears, red eyes.
    const fur = '#fdfcf8';
    const outline = '#8f877c';
    const dark = '#f1c3c0';
    // Legs.
    ctx.fillStyle = '#e3b5ae';
    if (tilt < 0.5) {
      ctx.fillRect(-12, 9 - crouch, 4, 4 + crouch);
      ctx.fillRect(14, 9 - crouch, 5, 4 + crouch);
    } else {
      ctx.fillRect(14, 9, 5, 4);
    }
    // Body and head: outline first, then the white fill, so they read as one shape.
    ctx.fillStyle = fur;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.1;
    const shape = () => {
      ctx.beginPath();
      ctx.ellipse(6, 0, 22 + breathe, 11 + breathe, 0, 0, Math.PI * 2);
      ctx.moveTo(-6, -2);
      ctx.ellipse(-17, -2, 11, 7.5, -0.15, 0, Math.PI * 2);
      // Snout wound the same way as the ellipses, so the overlap with the head
      // does not cancel out under the nonzero fill rule (it showed as a gap).
      ctx.moveTo(-24, 3);
      ctx.lineTo(-33, -1);
      ctx.lineTo(-24, -6);
    };
    shape();
    ctx.stroke();
    shape();
    ctx.fill();
    drawMark(ctx, this.look, 9, -5);
    // Front paw reaching the lever when pressing.
    if (activity === 'press' || activity === 'touch') {
      ctx.fillStyle = '#e3b5ae';
      ctx.fillRect(-20, 6, 8, 3);
    }
    // Ear with a pink inside, nose, whiskers, eye that blinks now and then.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(-12, -9, 4, 5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = '#e58f8f';
    ctx.beginPath();
    ctx.ellipse(-12, -9, 2.2, 3.1, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e58f8f';
    ctx.beginPath();
    ctx.arc(-33, -1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70, 60, 50, 0.55)';
    ctx.lineWidth = 0.6;
    const twitch = activity === 'freeze' ? 0 : Math.sin(this.timeS * 9) * 0.8;
    for (const dy of [-2, 0.5, 3]) {
      ctx.beginPath();
      ctx.moveTo(-29, 0);
      ctx.lineTo(-40, dy * 1.6 + twitch);
      ctx.stroke();
    }
    const blink = activity !== 'freeze' && this.timeS % 3.7 < 0.12;
    ctx.fillStyle = '#b3123a';
    if (blink) {
      ctx.fillRect(-22.5, -4.3, 3, 0.8);
    } else {
      ctx.beginPath();
      ctx.arc(-21, -4, activity === 'freeze' || activity === 'shock' ? 1.9 : 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-21.5, -4.6, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
