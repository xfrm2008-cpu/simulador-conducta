/**
 * Mazes seen from above (src/engine/mazeSession.ts): the corridors, the food
 * in the goal, and the rat running. The engine gives the rat's place; the view
 * only follows it smoothly.
 */
import { MULTI_T_BLIND, MULTI_T_Y, multiTLayout, PLUS_POS, POOL_PLATFORM_R, radialEnd, RUNWAY_X, RUNWAY_Y, type MazeSnapshot } from '../engine';
import { animalLook, drawMark, type AnimalLook } from './animalLook';
import { canvasSize } from './canvasSize';
import { soundEvents, soundFx, type SoundState } from './sound';

const W = 400;
const H = 220;
const PAD = 14;
const LANE = 11;
const FLOOR = '#f1ead7';
const WALL = '#9c7b55';
const INK = '#5b5d78';

export class MazeBoxView {
  private readonly ctx: CanvasRenderingContext2D | null;
  private snapshot?: MazeSnapshot;
  private x = 0.03;
  private y = 0.5;
  private heading = 0;
  private timeS = 0;
  private look: AnimalLook | null = null;
  private arriving = true;
  /** Water maze: the path swum in this trial. */
  private trail: [number, number][] = [];
  private trailTrial = -1;
  private soundState?: SoundState;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly units: number,
    private readonly apparatus: MazeSnapshot['apparatus'] = 'multiT',
    private readonly arms = 8,
  ) {
    this.ctx = canvas.getContext('2d');
  }

  continueFrom(prev: MazeBoxView): void {
    this.x = prev.x;
    this.y = prev.y;
    this.heading = prev.heading;
    this.timeS = prev.timeS;
    this.soundState = prev.soundState;
  }

  label(animal: number): void {
    this.look = animalLook(animal);
  }

  showAnimal(animal: number): void {
    this.label(animal);
    this.arriving = true;
  }

  catchUp(): void {
    this.arriving = true;
  }

  update(snapshot: MazeSnapshot): void {
    this.snapshot = snapshot;
    // In the water maze the reinforcer is the platform, not food.
    const pool = snapshot.apparatus === 'pool';
    const state: SoundState = {
      activeCues: [],
      ...(pool ? { platforms: snapshot.rat.pellets, swimming: !snapshot.away && snapshot.rat.activity === 'explore' } : { pellets: snapshot.rat.pellets }),
      phase: snapshot.phaseName,
      done: snapshot.done,
    };
    const { events, sustained } = soundEvents(this.soundState, state, []);
    this.soundState = state;
    soundFx.report(this, events, sustained);
  }

  /** Maze coordinates (0-1) to the drawing. */
  private px(x: number): number {
    return PAD + x * (W - 2 * PAD);
  }
  private py(y: number): number {
    return PAD + y * (H - 2 * PAD);
  }

  draw(dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.timeS += dt;
    const s = this.snapshot;
    if (s) {
      if (this.arriving) {
        this.x = s.x;
        this.y = s.y;
        this.arriving = false;
      }
      // Follow the engine closely; long jumps (a new trial) are made at once.
      const d = Math.hypot(s.x - this.x, s.y - this.y);
      if (d > 0.25) {
        this.x = s.x;
        this.y = s.y;
      } else {
        const k = Math.min(1, dt * 12);
        this.x += (s.x - this.x) * k;
        this.y += (s.y - this.y) * k;
      }
      if (d > 0.002) this.heading = Math.atan2(s.y - this.y, s.x - this.x) || s.heading;
    }
    const dpr = window.devicePixelRatio || 1;
    const { w: cw, h: ch } = canvasSize(this.canvas);
    if (cw === 0 || ch === 0) return;
    if (this.canvas.width !== Math.round(cw * dpr) || this.canvas.height !== Math.round(ch * dpr)) {
      this.canvas.width = Math.round(cw * dpr);
      this.canvas.height = Math.round(ch * dpr);
    }
    const scale = Math.min(cw / W, ch / H);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, (dpr * (cw - W * scale)) / 2, (dpr * (ch - H * scale)) / 2);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#e4e8f4';
    ctx.fillRect(0, 0, W, H);
    const kind = s?.apparatus ?? this.apparatus;
    if (kind === 'runway') this.drawRunway(ctx, s);
    else if (kind === 'pool') this.drawPool(ctx, s);
    else if (kind === 'plus') this.drawPlus(ctx, s);
    else if (kind === 'radial') this.drawRadial(ctx, s);
    else this.drawMultiT(ctx, s);
    if (s && !s.away) this.drawRat(ctx, this.px(this.x), this.py(this.y), this.heading, s.rat.activity === 'eat');
    else if (s) this.drawAway(ctx);
    if (this.look) {
      ctx.font = '10px Montserrat, system-ui, sans-serif';
      ctx.fillStyle = INK;
      ctx.fillText(`Rata ${this.look.number}`, W - 52, H - 4);
    }
  }

  private lane(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
    ctx.strokeStyle = WALL;
    ctx.lineCap = 'square';
    ctx.lineWidth = LANE + 4;
    ctx.beginPath();
    ctx.moveTo(this.px(x1), this.py(y1));
    ctx.lineTo(this.px(x2), this.py(y2));
    ctx.stroke();
  }

  private floor(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
    ctx.strokeStyle = FLOOR;
    ctx.lineCap = 'square';
    ctx.lineWidth = LANE;
    ctx.beginPath();
    ctx.moveTo(this.px(x1), this.py(y1));
    ctx.lineTo(this.px(x2), this.py(y2));
    ctx.stroke();
  }

  private tag(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, align: CanvasTextAlign = 'center'): void {
    ctx.font = '9px Montserrat, system-ui, sans-serif';
    ctx.fillStyle = INK;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    ctx.textAlign = 'left';
  }

  private food(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = '#b07a3a';
    for (const [dx, dy] of [[-3, 0], [2, -2], [3, 3]] as const) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawMultiT(ctx: CanvasRenderingContext2D, s?: MazeSnapshot): void {
    const { x, blindUp } = multiTLayout(this.units);
    const segs: [number, number, number, number][] = [[0.03, MULTI_T_Y, 0.97, MULTI_T_Y]];
    x.forEach((xi, i) => segs.push([xi, MULTI_T_Y, xi, MULTI_T_Y + (blindUp[i] ? -MULTI_T_BLIND : MULTI_T_BLIND)]));
    for (const g of segs) this.lane(ctx, ...g);
    for (const g of segs) this.floor(ctx, ...g);
    // Start and goal boxes.
    ctx.fillStyle = WALL;
    ctx.fillRect(this.px(0) - 4, this.py(MULTI_T_Y) - 16, 22, 32);
    ctx.fillRect(this.px(1) - 18, this.py(MULTI_T_Y) - 16, 22, 32);
    ctx.fillStyle = FLOOR;
    ctx.fillRect(this.px(0) - 1, this.py(MULTI_T_Y) - 13, 16, 26);
    ctx.fillRect(this.px(1) - 15, this.py(MULTI_T_Y) - 13, 16, 26);
    this.tag(ctx, 'Salida', this.px(0) + 7, this.py(MULTI_T_Y) + 28);
    this.tag(ctx, 'Meta', this.px(1) - 7, this.py(MULTI_T_Y) + 28);
    if (s?.foodAt === 'goal') this.food(ctx, this.px(1) - 7, this.py(MULTI_T_Y));
    this.tag(ctx, 'Callejones sin salida: arriba o abajo de cada punto de elección (esquema)', W / 2, H - 4);
    // Knowledge of each point, under the corridor: the latent map.
    if (s?.knowledge) {
      s.knowledge.forEach((k, i) => {
        const cx = this.px(x[i] as number);
        const cy = this.py(MULTI_T_Y) + (blindUp[i] ? 14 : -14);
        ctx.fillStyle = `rgba(46, 49, 146, ${0.15 + 0.75 * k})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  private drawPlus(ctx: CanvasRenderingContext2D, s?: MazeSnapshot): void {
    const [cx, cy] = PLUS_POS.C;
    const arms = (['S1', 'S2', 'G1', 'G2'] as const).map((k) => [cx, cy, PLUS_POS[k][0], PLUS_POS[k][1]] as [number, number, number, number]);
    for (const g of arms) this.lane(ctx, ...g);
    for (const g of arms) this.floor(ctx, ...g);
    const lbl = { S1: 'S1 (salida sur)', S2: 'S2 (salida norte)', G1: 'G1 (oeste)', G2: 'G2 (este)' } as const;
    this.tag(ctx, lbl.S1, this.px(PLUS_POS.S1[0]) + 46, this.py(PLUS_POS.S1[1]) + 3);
    this.tag(ctx, lbl.S2, this.px(PLUS_POS.S2[0]) + 46, this.py(PLUS_POS.S2[1]) + 3);
    this.tag(ctx, lbl.G1, this.px(PLUS_POS.G1[0]), this.py(PLUS_POS.G1[1]) - 12);
    this.tag(ctx, lbl.G2, this.px(PLUS_POS.G2[0]), this.py(PLUS_POS.G2[1]) - 12);
    // The unused start is closed by a block.
    if (s && !s.away && s.start) {
      const closed = s.start === 'S1' ? 'S2' : 'S1';
      ctx.fillStyle = WALL;
      const bx = this.px(PLUS_POS[closed][0]);
      const by = this.py((PLUS_POS[closed][1] + cy) / 2);
      ctx.fillRect(bx - 9, by - 3, 18, 6);
    }
    if (s?.foodAt === 'G1' || s?.foodAt === 'G2') this.food(ctx, this.px(PLUS_POS[s.foodAt][0]), this.py(PLUS_POS[s.foodAt][1]));
    this.tag(ctx, 'Laberinto en cruz elevado, visto desde arriba', 8, H - 4, 'left');
  }

  private drawAway(ctx: CanvasRenderingContext2D): void {
    const s = this.snapshot;
    const midTrial = s?.apparatus === 'radial' && s.emptied?.some(Boolean);
    if (s?.apparatus === 'radial') {
      // Two short lines in the corner, clear of the object over the top arm.
      const [first, second] = midTrial ? ['Pausa: la rata no está', 'en los brazos; luego sigue'] : ['Entre ensayos: la rata', 'está fuera del laberinto'];
      this.tag(ctx, first, 8, 12, 'left');
      this.tag(ctx, second, 8, 23, 'left');
    } else if (s?.apparatus === 'runway') {
      this.tag(ctx, 'Entre ensayos: la rata está fuera del corredor', W / 2 - 100, 14, 'left');
    } else if (s?.apparatus === 'pool') {
      this.tag(ctx, 'Entre ensayos: la rata', 8, 12, 'left');
      this.tag(ctx, 'está fuera de la piscina', 8, 23, 'left');
    } else this.tag(ctx, midTrial ? 'Pausa: la rata está fuera de la vista; luego sigue el ensayo' : 'Entre ensayos: la rata está fuera del laberinto', W / 2, 12);
  }

  private drawRunway(ctx: CanvasRenderingContext2D, s?: MazeSnapshot): void {
    const [x0, x1, x2] = RUNWAY_X;
    const y = RUNWAY_Y;
    this.lane(ctx, x0, y, x2, y);
    // Boxes: the start box, goal box 1 (the start of alley 2) and goal box 2.
    const box = (x: number) => {
      ctx.fillStyle = WALL;
      ctx.fillRect(this.px(x) - 17, this.py(y) - 17, 34, 34);
    };
    [x0, x1, x2].forEach(box);
    this.floor(ctx, x0, y, x2, y);
    for (const x of [x0, x1, x2]) {
      ctx.fillStyle = FLOOR;
      ctx.fillRect(this.px(x) - 14, this.py(y) - 14, 28, 28);
    }
    const food = s?.runwayFood ?? [false, false];
    if (food[0]) this.food(ctx, this.px(x1) + 6, this.py(y) + 6);
    if (food[1]) this.food(ctx, this.px(x2) + 6, this.py(y) + 6);
    ctx.font = '9px Montserrat, system-ui, sans-serif';
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.fillText('Salida', this.px(x0), this.py(y) + 30);
    ctx.fillText('Meta 1', this.px(x1), this.py(y) + 30);
    ctx.fillText('Meta 2', this.px(x2), this.py(y) + 30);
    ctx.font = 'bold 11px Montserrat, system-ui, sans-serif';
    ctx.fillText('A1', this.px((x0 + x1) / 2), this.py(y) - 14);
    ctx.fillText('A2', this.px((x1 + x2) / 2), this.py(y) - 14);
    ctx.textAlign = 'left';
    if (s && !s.away && (s.frustration ?? 0) > 0.05) this.tag(ctx, `Meta 1 vacía: frustración ${(s.frustration ?? 0).toFixed(2)}`, this.px(x1) - 40, this.py(y) - 34, 'left');
    this.tag(ctx, 'Corredor doble visto desde arriba: la meta de A1 es la salida de A2', 8, H - 4, 'left');
  }

  private drawPool(ctx: CanvasRenderingContext2D, s?: MazeSnapshot): void {
    const cx = this.px(0.5);
    const cy = this.py(0.5);
    const R = 90;
    const room = s?.roomOn ?? true;
    if (room) {
      // Things in the room: a window, a door, a poster and a lamp.
      ctx.fillStyle = '#a5d8ff';
      ctx.fillRect(cx - 150, 34, 46, 12);
      ctx.fillStyle = '#9c6b3e';
      ctx.fillRect(cx + 122, cy - 40, 12, 44);
      ctx.fillStyle = '#69db7c';
      ctx.fillRect(cx + 108, H - 44, 30, 22);
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.arc(cx - 128, H - 40, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '8px Montserrat, system-ui, sans-serif';
      ctx.fillStyle = INK;
      ctx.fillText('ventana', cx - 146, 56);
      ctx.fillText('puerta', cx + 112, cy + 16);
      ctx.fillText('cartel', cx + 111, H - 48);
      ctx.fillText('lámpara', cx - 145, H - 24);
    } else {
      ctx.strokeStyle = '#2b2d42';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, cy, R + 9, 0, Math.PI * 2);
      ctx.stroke();
      this.tag(ctx, 'Cortina cerrada:', 8, H - 14, 'left');
      this.tag(ctx, 'la sala no se ve', 8, H - 3, 'left');
    }
    ctx.fillStyle = '#d0e4ee';
    ctx.strokeStyle = '#7d8b99';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Quadrants and the points of the compass.
    ctx.strokeStyle = 'rgba(91, 93, 120, 0.25)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(cx - R, cy);
    ctx.lineTo(cx + R, cy);
    ctx.moveTo(cx, cy - R);
    ctx.lineTo(cx, cy + R);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 8px Montserrat, system-ui, sans-serif';
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, cy - R + 10);
    ctx.fillText('S', cx, cy + R - 4);
    ctx.fillText('E', cx + R - 7, cy + 3);
    ctx.fillText('O', cx - R + 7, cy + 3);
    ctx.textAlign = 'left';
    // The platform, just under the surface, and the beacon next to it.
    if (s?.platformAt) {
      const [x, y] = s.platformAt;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.strokeStyle = 'rgba(91, 93, 120, 0.6)';
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(this.px(x), this.py(y), POOL_PLATFORM_R * R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      if (s.beaconOn) {
        ctx.fillStyle = '#e8590c';
        ctx.fillRect(this.px(x) + 5, this.py(y) - 14, 3, 14);
        ctx.beginPath();
        ctx.arc(this.px(x) + 6.5, this.py(y) - 15, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The path swum in this trial.
    if (s) {
      if (s.trial !== this.trailTrial) {
        this.trail = [];
        this.trailTrial = s.trial;
      }
      if (!s.away) {
        const lastPt = this.trail.at(-1);
        if (!lastPt || Math.hypot(lastPt[0] - this.x, lastPt[1] - this.y) > 0.004) this.trail.push([this.x, this.y]);
      }
      if (this.trail.length > 1) {
        ctx.strokeStyle = 'rgba(46, 49, 146, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        this.trail.forEach(([x, y], i) => (i ? ctx.lineTo(this.px(x), this.py(y)) : ctx.moveTo(this.px(x), this.py(y))));
        ctx.stroke();
      }
    }
    this.tag(ctx, 'Piscina vista desde arriba;', W - 120, 12, 'left');
    this.tag(ctx, 'la línea es el recorrido', W - 120, 23, 'left');
  }

  private drawRadial(ctx: CanvasRenderingContext2D, s?: MazeSnapshot): void {
    const n = s?.arms ?? this.arms;
    const ends = Array.from({ length: n }, (_, i) => radialEnd(i, n));
    for (const [x, y] of ends) this.lane(ctx, 0.5, 0.5, x, y);
    ctx.fillStyle = WALL;
    ctx.beginPath();
    ctx.arc(this.px(0.5), this.py(0.5), 15, 0, Math.PI * 2);
    ctx.fill();
    for (const [x, y] of ends) this.floor(ctx, 0.5, 0.5, x, y);
    ctx.fillStyle = FLOOR;
    ctx.beginPath();
    ctx.arc(this.px(0.5), this.py(0.5), 12, 0, Math.PI * 2);
    ctx.fill();
    // Food left at the end of each arm, and the object outside the maze in front of it.
    const cueAt = s?.cueAt ?? Array.from({ length: n }, (_, i) => i);
    ends.forEach(([x, y], i) => {
      if (s && !s.away && !(s.emptied?.[i] ?? false)) this.food(ctx, this.px(x), this.py(y));
      const [ox, oy] = radialEnd(i, n, 0.49);
      this.object(ctx, this.px(ox), this.py(oy), cueAt[i] ?? i);
    });
    this.tag(ctx, 'Laberinto radial, visto desde arriba;', 8, H - 14, 'left');
    this.tag(ctx, 'afuera, un objeto frente a cada brazo', 8, H - 3, 'left');
  }

  /** The object outside the maze: a coloured shape with its letter. */
  private object(ctx: CanvasRenderingContext2D, x: number, y: number, cue: number): void {
    const colors = ['#e8590c', '#2b6cb0', '#2f9e44', '#c2255c', '#7048e8', '#b8860b', '#0b7285', '#5c940d', '#d6336c', '#495057', '#f08c00', '#1971c2'];
    ctx.fillStyle = colors[cue % colors.length] as string;
    ctx.beginPath();
    const shape = Math.floor(cue / colors.length) % 3;
    if (shape === 0) ctx.arc(x, y, 6, 0, Math.PI * 2);
    else if (shape === 1) ctx.rect(x - 5.5, y - 5.5, 11, 11);
    else {
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x + 6.5, y + 5);
      ctx.lineTo(x - 6.5, y + 5);
      ctx.closePath();
    }
    ctx.fill();
    ctx.font = 'bold 7px Montserrat, system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(String.fromCharCode(65 + cue), x, y + 2.5);
    ctx.textAlign = 'left';
  }

  private drawRat(ctx: CanvasRenderingContext2D, x: number, y: number, heading: number, eating: boolean): void {
    const sc = (this.look?.scale ?? 1) * 0.7;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.scale(sc, sc);
    // Tail.
    ctx.strokeStyle = '#d9a3a3';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(-26, Math.sin(this.timeS * 6) * 5, -36, Math.sin(this.timeS * 6 + 1) * 3);
    ctx.stroke();
    // Body and head.
    ctx.fillStyle = '#fbfbfb';
    ctx.strokeStyle = '#9a9aa8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(16, 0, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ears and eyes.
    ctx.fillStyle = '#f2b6b6';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(12, side * 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#c0392b';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(19, side * 2.6, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (eating) {
      ctx.fillStyle = '#b07a3a';
      ctx.beginPath();
      ctx.arc(25, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    drawMark(ctx, this.look, x, y - 9);
  }
}
