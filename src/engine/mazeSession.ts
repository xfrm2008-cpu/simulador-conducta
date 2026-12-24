/**
 * Mazes: what the rat learns about places (Bouton, 2016, ch. 7, pp. 249-252;
 * figs. 7.3-7.4).
 *
 * Two apparatus, run in discrete trials:
 *
 * - "multiT": Tolman and Honzik's (1930) maze of 14 T units. At each choice
 *   point one way goes on and the other ends in a blind alley; entering a blind
 *   alley is an error. The rat starts in the start box and runs to the goal box,
 *   which has food or not.
 * - "plus": the elevated plus maze of Tolman, Ritchie and Kalish (1946b), with
 *   two starts (S1 south, S2 north) and two goals (G1 west, G2 east). The food
 *   follows a place (always G1) or a response (always the same turn).
 *
 * Model.
 *
 * Multiple-T maze (latent learning). The rat learns which way is right at each
 * choice point simply by going through the maze, food or no food: its
 * knowledge k of each point grows as k += alpha · (1 − k) every time it leaves
 * the point by the right way. Food only changes how much it cares about
 * getting to the goal box: the expectancy E of food there is learned with the
 * Rescorla-Wagner rule (rate `incentiveRate`, lambda 1 with food, 0 without),
 * and motivation is m = mBase + (1 − mBase) · E. At a choice point the rat
 * takes the right way with p = chance + (1 − chance) · k · m; after a blind
 * alley it is more likely to take the other way (`returnCorrect`). So without
 * food errors fall only a little, and when food appears after trials without
 * it, the knowledge already there shows at once (fig. 7.4B).
 *
 * Plus maze (place versus response). Two systems learn side by side with the
 * delta rule: the value of each goal place (rate `placeRate`) and the value of
 * each turn (rate `responseRate`). At the center the rat chooses with
 * p(west) = logistic(beta · (difference of place values + difference of turn
 * values toward the west)). Places are learned faster than turns, as Tolman
 * thought ("it is easier for rats to learn about places than about responses").
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from './fixedStep';
import type { BehaviorSnapshot, RatActivity } from './ratBehavior';
import { Rng } from './rng';

export type MazeApparatus = 'multiT' | 'plus';
export type PlusStart = 'S1' | 'S2';
export type PlusGoal = 'G1' | 'G2';

export const MAZE_LABEL: Record<MazeApparatus, string> = {
  multiT: 'Laberinto de 14 unidades en T (Tolman y Honzik)',
  plus: 'Laberinto en cruz elevado (Tolman, Ritchie y Kalish)',
};

export interface MazePhaseDef {
  name: string;
  trials: number;
  /** Multiple-T maze: food in the goal box. */
  reward?: boolean;
  /**
   * Plus maze: where the food is. "place": always at `goal`; "response": always
   * at the end of the same turn (`turn`), whatever the start. Starts alternate S1, S2...
   */
  rule?: 'place' | 'response';
  goal?: PlusGoal;
  turn?: 'left' | 'right';
  /** Seconds out of the maze between trials (the original: a day). */
  itiS?: number;
}

export interface MazeParams {
  /** Multiple-T maze: choice points. */
  units: number;
  /** Learning of the right way at a point, every time the rat takes it. */
  mapRate: number;
  /** Learning of the expectancy of food in the goal box. */
  incentiveRate: number;
  /** Motivation to reach the goal box without food (exploration, getting out). */
  baseMotivation: number;
  /** Probability of the right way at a point the rat knows nothing about. */
  chance: number;
  /** Probability of the right way just after leaving a blind alley. */
  returnCorrect: number;
  /** Plus maze: learning rates of places and of turns, and sharpness of the choice. */
  placeRate: number;
  responseRate: number;
  choiceBeta: number;
  /** Running speed (maze lengths per second; the maze is 1 long). */
  speed: number;
}

export const DEFAULT_MAZE_PARAMS: MazeParams = {
  units: 14,
  mapRate: 0.07,
  incentiveRate: 0.7,
  baseMotivation: 0.25,
  chance: 0.5,
  returnCorrect: 0.8,
  placeRate: 0.12,
  responseRate: 0.025,
  choiceBeta: 6,
  speed: 0.1,
};

export interface MazeProtocol {
  version: 1;
  kind: 'maze';
  name: string;
  description?: string;
  apparatus: MazeApparatus;
  params: MazeParams;
  phases: MazePhaseDef[];
}

export interface MazeTrial {
  trial: number;
  phaseIndex: number;
  phaseName: string;
  /** Multiple-T maze: blind alleys entered. */
  errors?: number;
  /** Plus maze: start, goal reached and whether it had food. */
  start?: PlusStart;
  goal?: PlusGoal;
  correct?: boolean;
  reward: boolean;
  timeS: number;
}

export interface MazeSnapshot {
  kind: 'maze';
  tick: number;
  timeS: number;
  done: boolean;
  phaseIndex: number;
  phaseName: string;
  activeCues: string[];
  usOn: boolean;
  rat: BehaviorSnapshot;
  apparatus: MazeApparatus;
  /** Where the rat is, in maze coordinates (0-1), and where it looks (radians). */
  x: number;
  y: number;
  heading: number;
  /** Out of the maze between trials. */
  away: boolean;
  trial: number;
  /** Errors so far in this trial (multiple-T) and food in the goal now. */
  errors: number;
  foodAt: PlusGoal | 'goal' | null;
  start?: PlusStart;
  /** Multiple-T: knowledge of each point; expectancy of food. */
  knowledge?: number[];
  expectancy?: number;
  /** Plus maze: values of the places [G1, G2] and of the turns [left, right]. */
  placeValues?: [number, number];
  turnValues?: [number, number];
}

export type MazeEvent =
  | { type: 'phase_start'; tick: number; phaseIndex: number; name: string }
  | { type: 'maze_trial'; tick: number; record: MazeTrial }
  | { type: 'session_end'; tick: number };

/** Layout of the multiple-T maze: corridor at mid height, blind alleys up or down. */
export function multiTLayout(units: number): { x: number[]; blindUp: boolean[] } {
  const x = Array.from({ length: units }, (_, i) => 0.08 + (0.84 * (i + 0.5)) / units);
  // Blind alleys alternate in an irregular pattern, as in a real maze.
  const blindUp = Array.from({ length: units }, (_, i) => (i * 7 + 3) % 5 < 2 !== (i % 2 === 0));
  return { x, blindUp };
}
export const MULTI_T_Y = 0.5;
export const MULTI_T_BLIND = 0.28;

/** Plus maze: positions of the center, starts and goals. */
export const PLUS_POS = { C: [0.5, 0.5], S1: [0.5, 0.92], S2: [0.5, 0.08], G1: [0.08, 0.5], G2: [0.92, 0.5] } as const;

/** The goal at the end of a turn from a start (S1 faces north: left is west, G1). */
export function plusGoalOf(start: PlusStart, turn: 'left' | 'right'): PlusGoal {
  return (start === 'S1') === (turn === 'left') ? 'G1' : 'G2';
}

export function validateMazeProtocol(p: MazeProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1 || p.kind !== 'maze') fail('versión o tipo de protocolo no soportado');
  if (p.apparatus !== 'multiT' && p.apparatus !== 'plus') fail('laberinto desconocido');
  const k = { ...DEFAULT_MAZE_PARAMS, ...p.params };
  if (!(Number.isInteger(k.units) && k.units >= 2 && k.units <= 30)) fail('el laberinto debe tener entre 2 y 30 unidades');
  for (const [name, v] of [
    ['el aprendizaje del laberinto', k.mapRate],
    ['el aprendizaje de la comida', k.incentiveRate],
    ['la motivación sin comida', k.baseMotivation],
    ['el acierto al azar', k.chance],
    ['el acierto tras un callejón', k.returnCorrect],
    ['el aprendizaje de lugares', k.placeRate],
    ['el aprendizaje de giros', k.responseRate],
  ] as const)
    if (!(v >= 0 && v <= 1)) fail(`${name} debe estar entre 0 y 1`);
  if (!(k.choiceBeta > 0)) fail('la precisión de la elección debe ser mayor que 0');
  if (!(k.speed > 0)) fail('la velocidad debe ser mayor que 0');
  if (p.phases.length === 0) fail('debe tener al menos una fase');
  for (const ph of p.phases) {
    if (!(Number.isInteger(ph.trials) && ph.trials >= 1)) fail(`los ensayos de "${ph.name}" deben ser un entero ≥ 1`);
    if (!((ph.itiS ?? 20) >= 0)) fail(`el intervalo de "${ph.name}" no puede ser negativo`);
    if (p.apparatus === 'plus') {
      if (ph.rule !== 'place' && ph.rule !== 'response') fail(`"${ph.name}" debe decir si la comida sigue a un lugar o a un giro`);
      if (ph.rule === 'place' && ph.goal !== 'G1' && ph.goal !== 'G2') fail(`meta desconocida en "${ph.name}"`);
      if (ph.rule === 'response' && ph.turn !== 'left' && ph.turn !== 'right') fail(`giro desconocido en "${ph.name}"`);
    }
  }
}

interface Waypoint {
  x: number;
  y: number;
  /** Seconds to stay there after arriving. */
  pause: number;
}

const DEFAULT_ITI_S = 20;
const EAT_S = 4;

export class MazeSession implements Steppable {
  readonly protocol: MazeProtocol;
  readonly seed: number;
  readonly pressTicks: number[] = [];
  readonly reinforcerTicks: number[] = [];
  private readonly rng: Rng;
  private readonly p: MazeParams;
  private readonly trials: MazeTrial[] = [];
  private events: MazeEvent[] = [];

  private tick = 0;
  private phaseIdx = 0;
  private trialsLeft = 0;
  private finished = false;
  private trialNo = 0;
  private trialStart = 0;
  private awayUntil = 0;

  // Learning.
  private readonly knowledge: number[];
  private expectancy = 0;
  private readonly place: [number, number] = [0, 0];
  private readonly turn: [number, number] = [0, 0];

  // The trial in course.
  private path: Waypoint[] = [];
  private seg = 0;
  private segT = 0;
  private pauseLeft = 0;
  private x = 0.03;
  private y = MULTI_T_Y;
  private heading = 0;
  private running = false;
  private errors = 0;
  private errorAt: number[] = [];
  private eating = false;
  private start: PlusStart = 'S1';
  private chosen: PlusGoal = 'G1';
  private food: PlusGoal | 'goal' | null = null;

  constructor(protocol: MazeProtocol, seed: number) {
    validateMazeProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.p = { ...DEFAULT_MAZE_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.knowledge = Array.from({ length: this.p.units }, () => 0);
    if (protocol.apparatus === 'plus') [this.x, this.y] = PLUS_POS.S1;
    this.enterPhase(0);
  }

  get done(): boolean {
    return this.finished;
  }

  get trialLog(): readonly MazeTrial[] {
    return this.trials;
  }

  drainEvents(): MazeEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private get phase(): MazePhaseDef {
    return this.protocol.phases[this.phaseIdx] as MazePhaseDef;
  }

  private enterPhase(i: number): void {
    this.phaseIdx = i;
    this.trialsLeft = this.phase.trials;
    this.events.push({ type: 'phase_start', tick: this.tick, phaseIndex: i, name: this.phase.name });
    // The first trial starts after a short wait, so the rat is seen in the start box.
    this.awayUntil = this.tick + secondsToTicks(this.trialsLeft > 0 && this.trialNo === 0 ? 2 : 0);
  }

  step(): void {
    if (this.finished) return;
    this.tick++;
    if (this.running) this.advance();
    else if (this.tick >= this.awayUntil) {
      if (this.trialsLeft > 0) this.beginTrial();
      else if (this.phaseIdx + 1 < this.protocol.phases.length) this.enterPhase(this.phaseIdx + 1);
      else {
        this.finished = true;
        this.events.push({ type: 'session_end', tick: this.tick });
      }
    }
  }

  // --- Trials ---------------------------------------------------------------

  private beginTrial(): void {
    this.trialNo++;
    this.trialStart = this.tick;
    this.errors = 0;
    this.errorAt = [];
    this.eating = false;
    this.running = true;
    this.seg = 0;
    this.segT = 0;
    if (this.protocol.apparatus === 'multiT') {
      this.food = this.phase.reward ? 'goal' : null;
      this.path = this.multiTPath();
      this.x = 0.03;
      this.y = MULTI_T_Y;
    } else {
      const ph = this.phase;
      this.start = this.trialNo % 2 === 1 ? 'S1' : 'S2';
      this.food = ph.rule === 'place' ? (ph.goal as PlusGoal) : plusGoalOf(this.start, ph.turn as 'left' | 'right');
      this.chosen = this.plusChoice();
      const [sx, sy] = PLUS_POS[this.start];
      const [cx, cy] = PLUS_POS.C;
      const [gx, gy] = PLUS_POS[this.chosen];
      this.x = sx;
      this.y = sy;
      this.path = [
        { x: sx, y: sy, pause: 1 },
        { x: cx, y: cy, pause: 0.8 },
        { x: gx, y: gy, pause: this.chosen === this.food ? EAT_S : 1.5 },
      ];
    }
    this.pauseLeft = this.path[0]?.pause ?? 0;
  }

  /** The whole run through the multiple-T maze, choice by choice. */
  private multiTPath(): Waypoint[] {
    const { x, blindUp } = multiTLayout(this.p.units);
    const m = this.p.baseMotivation + (1 - this.p.baseMotivation) * this.expectancy;
    const pts: Waypoint[] = [{ x: 0.03, y: MULTI_T_Y, pause: 1 }];
    x.forEach((xi, i) => {
      pts.push({ x: xi, y: MULTI_T_Y, pause: 0.3 });
      let p = this.p.chance + (1 - this.p.chance) * (this.knowledge[i] as number) * m;
      // A rat that is not after anything dawdles, and sometimes goes back into a blind alley.
      while (!this.rng.chance(p)) {
        const by = MULTI_T_Y + (blindUp[i] ? -MULTI_T_BLIND : MULTI_T_BLIND);
        pts.push({ x: xi, y: by, pause: 0.6 }, { x: xi, y: MULTI_T_Y, pause: 0.3 });
        this.errorAt.push(pts.length - 2);
        p = this.p.returnCorrect;
      }
    });
    pts.push({ x: 0.97, y: MULTI_T_Y, pause: this.food ? EAT_S : 1.5 });
    return pts;
  }

  private plusChoice(): PlusGoal {
    // Turn toward the west (G1): left from S1, right from S2.
    const westTurn = this.start === 'S1' ? 0 : 1;
    const d = this.place[0] - this.place[1] + (this.turn[westTurn] as number) - (this.turn[1 - westTurn] as number);
    return this.rng.chance(1 / (1 + Math.exp(-this.p.choiceBeta * d))) ? 'G1' : 'G2';
  }

  private advance(): void {
    const dt = TICK_MS / 1000;
    if (this.pauseLeft > 0) {
      this.pauseLeft -= dt;
      if (this.pauseLeft <= 0 && this.seg >= this.path.length - 1) this.endTrial();
      return;
    }
    const a = this.path[this.seg] as Waypoint;
    const b = this.path[this.seg + 1];
    if (!b) {
      this.endTrial();
      return;
    }
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    this.segT += len > 0 ? (this.p.speed * dt) / len : 1;
    this.heading = Math.atan2(b.y - a.y, b.x - a.x);
    if (this.segT >= 1) {
      this.seg++;
      this.segT = 0;
      this.x = b.x;
      this.y = b.y;
      this.pauseLeft = b.pause;
      if (this.errorAt.includes(this.seg)) this.errors++;
      const last = this.seg === this.path.length - 1;
      if (last && this.food !== null && (this.protocol.apparatus === 'multiT' || this.chosen === this.food)) {
        this.eating = true;
        this.reinforcerTicks.push(this.tick);
      }
    } else {
      this.x = a.x + (b.x - a.x) * this.segT;
      this.y = a.y + (b.y - a.y) * this.segT;
    }
  }

  private endTrial(): void {
    this.running = false;
    this.eating = false;
    const fed = this.protocol.apparatus === 'multiT' ? this.food !== null : this.chosen === this.food;
    const record: MazeTrial = {
      trial: this.trialNo,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      reward: fed,
      timeS: ((this.tick - this.trialStart) * TICK_MS) / 1000,
    };
    if (this.protocol.apparatus === 'multiT') {
      record.errors = this.errors;
      // Going through the maze teaches its layout, food or not.
      for (let i = 0; i < this.knowledge.length; i++) this.knowledge[i]! += this.p.mapRate * (1 - this.knowledge[i]!);
      this.expectancy += this.p.incentiveRate * ((fed ? 1 : 0) - this.expectancy);
    } else {
      record.start = this.start;
      record.goal = this.chosen;
      record.correct = fed;
      const g: 0 | 1 = this.chosen === 'G1' ? 0 : 1;
      const turnIdx: 0 | 1 = (this.start === 'S1') === (this.chosen === 'G1') ? 0 : 1;
      const r = fed ? 1 : 0;
      this.place[g] += this.p.placeRate * (r - this.place[g]);
      this.turn[turnIdx] += this.p.responseRate * (r - this.turn[turnIdx]);
      // The other place and turn are learned about by contrast (the food was not there).
      const og = (1 - g) as 0 | 1;
      const ot = (1 - turnIdx) as 0 | 1;
      this.place[og] += this.p.placeRate * (1 - r - this.place[og]) * 0.5;
      this.turn[ot] += this.p.responseRate * (1 - r - this.turn[ot]) * 0.5;
    }
    this.trials.push(record);
    this.events.push({ type: 'maze_trial', tick: this.tick, record });
    this.trialsLeft--;
    this.awayUntil = this.tick + Math.max(1, secondsToTicks(this.phase.itiS ?? DEFAULT_ITI_S));
    this.x = this.protocol.apparatus === 'multiT' ? 0.03 : PLUS_POS[this.trialNo % 2 === 0 ? 'S1' : 'S2'][0];
    this.y = this.protocol.apparatus === 'multiT' ? MULTI_T_Y : PLUS_POS[this.trialNo % 2 === 0 ? 'S1' : 'S2'][1];
    this.food = null;
  }

  snapshot(): MazeSnapshot {
    const activity: RatActivity = this.eating ? 'eat' : this.running && this.pauseLeft <= 0 ? 'explore' : this.running ? 'sniff' : 'explore';
    return {
      kind: 'maze',
      tick: this.tick,
      timeS: (this.tick * TICK_MS) / 1000,
      done: this.finished,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      activeCues: [],
      usOn: false,
      rat: { activity, presses: 0, pellets: this.reinforcerTicks.length, fear: 0 },
      apparatus: this.protocol.apparatus,
      x: this.x,
      y: this.y,
      heading: this.heading,
      away: !this.running,
      trial: this.trialNo,
      errors: this.errors,
      foodAt: this.running ? this.food : null,
      ...(this.protocol.apparatus === 'plus' ? { start: this.start, placeValues: [...this.place] as [number, number], turnValues: [...this.turn] as [number, number] } : { knowledge: [...this.knowledge], expectancy: this.expectancy }),
    };
  }
}
