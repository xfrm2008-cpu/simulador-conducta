/**
 * Mazes: what the rat learns about places (Bouton, 2016, ch. 7, pp. 249-252,
 * figs. 7.3-7.4; ch. 8, pp. 328-331, figs. 8.23-8.24).
 *
 * Three apparatus, run in discrete trials:
 *
 * - "multiT": Tolman and Honzik's (1930) maze of 14 T units. At each choice
 *   point one way goes on and the other ends in a blind alley; entering a blind
 *   alley is an error. The rat starts in the start box and runs to the goal box,
 *   which has food or not.
 * - "plus": the elevated plus maze of Tolman, Ritchie and Kalish (1946b), with
 *   two starts (S1 south, S2 north) and two goals (G1 west, G2 east). The food
 *   follows a place (always G1) or a response (always the same turn).
 * - "radial": Olton's radial maze, with food at the end of every arm and an
 *   object outside the maze at the end of each one. The rat collects the food;
 *   going back into an arm already emptied is an error. A trial can stop after
 *   some choices for a while (the rat is taken out), and the objects can be
 *   rotated or transposed meanwhile (Suzuki, Augerinos & Black, 1980).
 * - "runway": Amsel's double runway (ch. 9, pp. 380-382, fig. 9.11): the goal
 *   box of the first alley is the start box of the second one.
 * - "pool": Morris's water maze (ch. 8, pp. 347-352, figs. 8.34 and 8.36). The
 *   rat swims in a round pool of milky water until it finds a platform hidden
 *   under the surface. Cues in the room show where it is; a curtain can hide
 *   them, and a beacon (a stick next to the platform) can mark it.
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
 * Radial maze (working memory). The rat knows each place by the objects
 * around it (a configuration of landmarks) and keeps a list in working memory.
 * In the first half of the trial the list holds the places it has visited
 * (retrospective code); halfway, it switches to the places it still has to
 * visit (prospective code), as Cook, Brown and Riley (1985) found. So it never
 * holds more than half of the places. At each choice it picks at random among
 * the arms whose places are not marked as done, except for a small slip rate.
 * Every item on the list can be lost: a little at each choice (interference)
 * and, if the rat is taken out of the maze, with probability
 * 1 − 2^(−pause / memoryHalfLifeS). A lost visited place may be entered again
 * (an error); a lost place to visit is skipped, and when the list runs out
 * with food still left the rat searches at random. Rotating the objects moves
 * the places with them; transposing them breaks the configurations, so the
 * list no longer matches any arm and the rat chooses at random.
 *
 * Water maze (landmarks follow associative rules). The room cues and the
 * beacon each gain strength with the Rescorla-Wagner rule on every trial that
 * ends on the platform: V_i += alpha_i · (1 − sum of V of the cues present),
 * so a beacon learned first leaves little to learn about the room (blocking,
 * Roberts & Pearce, 1999). The room cues also keep where the platform was, in
 * room coordinates. Swimming is a correlated random walk: every quarter of a
 * second the rat turns toward the beacon (weight V_beacon) and toward the
 * remembered place (weight V_room), with noise that shrinks as the pull grows;
 * a rat that knows nothing goes round along the wall (thigmotaxis), turning
 * back now and then. If it reaches
 * the remembered place and finds nothing, its trust in it fades within a few
 * seconds and it searches farther away (Morris, 1981: new place). A trial ends
 * on the platform, or after `swimS`: with a platform the rat is then guided to
 * it; without one (a probe) it is taken out, and the time it spent in the
 * quadrant where it was trained is the measure.
 *
 * Double runway (frustration, Amsel). The expectancy of food in each goal box
 * (E1, E2) is learned with the delta rule (`runwayRate`), and a habit H of
 * running grows with every run (`habitRate`). Speed in an alley is
 * vMin + (vMax − vMin) · H · (0.4 + 0.6 · E) of its goal box. Getting nothing
 * in goal box 1 when food was expected gives a primary frustration
 * F = max(0, E1 − food), which energizes the next response: the speed in
 * alley 2 gains `frustrationGain` · F (Amsel & Roussel, 1952; Wagner, 1959).
 * Rats that were never fed in goal box 1 expect nothing there and are not
 * frustrated.
 *
 * Determinism: all randomness uses the seeded Rng.
 */
import { secondsToTicks, TICK_MS, type Steppable } from './fixedStep';
import type { BehaviorSnapshot, RatActivity } from './ratBehavior';
import { Rng } from './rng';

export type MazeApparatus = 'multiT' | 'plus' | 'radial' | 'pool' | 'runway';
/** Water maze: the start points on the wall and the quadrants of the pool. */
export type PoolStart = 'N' | 'E' | 'S' | 'W';
export type PoolQuadrant = 'NE' | 'NW' | 'SE' | 'SW';
export type PlusStart = 'S1' | 'S2';
export type PlusGoal = 'G1' | 'G2';

export const MAZE_LABEL: Record<MazeApparatus, string> = {
  multiT: 'Laberinto de 14 unidades en T (Tolman y Honzik)',
  plus: 'Laberinto en cruz elevado (Tolman, Ritchie y Kalish)',
  radial: 'Laberinto radial (Olton)',
  pool: 'Piscina de Morris (laberinto de agua)',
  runway: 'Corredor doble (Amsel)',
};

export type CueChange = 'none' | 'rotate' | 'transpose';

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
  /** Radial maze: the rat is taken out after this many choices... */
  pauseAfter?: number;
  /** ...for this long (s)... */
  pauseS?: number;
  /** ...and meanwhile the objects outside the maze are moved. */
  cueChange?: CueChange;
  /** Water maze: where the rat is put in ("random": any; "novel": one it has not started from)... */
  start?: PoolStart | 'random' | 'novel';
  /** ...where the platform is ("none": a probe without it)... */
  platform?: PoolQuadrant | 'none';
  /** ...whether a beacon marks it, whether the room cues can be seen, and the longest swim (s). */
  beacon?: boolean;
  room?: boolean;
  swimS?: number;
  /** Double runway: probability of food in goal box 1, and food in goal box 2. */
  reward1Prob?: number;
  reward2?: boolean;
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
  /** Radial maze: arms; slips (a choice at random); loss of each item of the list per choice; half-life of the list out of the maze (s); whether the rat switches to the places still to visit halfway. */
  arms: number;
  slipRate: number;
  itemLoss: number;
  memoryHalfLifeS: number;
  dualCode: boolean;
  /** Water maze: learning rates of the room cues and of the beacon; swimming speed (pool radii per second); seconds of finding nothing before the rat gives up a place. */
  roomRate: number;
  beaconRate: number;
  swimSpeed: number;
  giveUpS: number;
  /** Double runway: learning of the expectancy of food, growth of the habit of running, extra speed per unit of frustration (ft/s), slowest and fastest speeds (ft/s). */
  runwayRate: number;
  habitRate: number;
  frustrationGain: number;
  minSpeed: number;
  maxSpeed: number;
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
  arms: 8,
  slipRate: 0.05,
  itemLoss: 0.02,
  memoryHalfLifeS: 2400,
  dualCode: true,
  roomRate: 0.12,
  beaconRate: 0.035,
  swimSpeed: 0.27,
  giveUpS: 8,
  runwayRate: 0.08,
  habitRate: 0.04,
  frustrationGain: 0.7,
  minSpeed: 0.5,
  maxSpeed: 2.5,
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
  /** Radial maze: arms entered in order, the object at each one, and where the pause came. */
  arms?: number[];
  cues?: number[];
  pauseAfter?: number;
  cueChange?: CueChange;
  /** Water maze: start, platform, beacon and room cues, whether it found the platform, seconds to find it, seconds in the quadrant where it was trained, and its path (pool coordinates, one point a second). */
  poolStart?: PoolStart;
  platform?: PoolQuadrant | 'none';
  beacon?: boolean;
  room?: boolean;
  found?: boolean;
  latencyS?: number;
  quadrantS?: number;
  trainedQuadrant?: PoolQuadrant;
  path?: [number, number][];
  /** Double runway: food in each goal box, speed in each alley (ft/s) and frustration after goal box 1. */
  food1?: boolean;
  food2?: boolean;
  speed1?: number;
  speed2?: number;
  frustration?: number;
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
  /** Radial maze: arms, the object at each arm, arms already emptied, the code in use. */
  arms?: number;
  cueAt?: number[];
  emptied?: boolean[];
  code?: 'retro' | 'pro';
  /** Water maze: the platform (maze coordinates; null in a probe), the beacon, the room cues, and what the rat has learned. */
  platformAt?: [number, number] | null;
  beaconOn?: boolean;
  roomOn?: boolean;
  vRoom?: number;
  vBeacon?: number;
  /** Double runway: food in each goal box now, the expectancies and the frustration of this trial. */
  runwayFood?: [boolean, boolean];
  e1?: number;
  e2?: number;
  frustration?: number;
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

/** Radial maze: the end of arm i of n (arm 0 points north; maze coordinates, drawn on a 400 × 220 box). */
export const RADIAL_ASPECT = 192 / 372;
export function radialEnd(i: number, n: number, r = 0.4): [number, number] {
  const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
  return [0.5 + r * Math.cos(a) * RADIAL_ASPECT, 0.5 + r * Math.sin(a)];
}

/** Plus maze: positions of the center, starts and goals. */
/** Water maze: the pool in the drawing, in maze coordinates (a circle of 90 px in a 372 x 192 area). */
export const POOL_RX = 90 / 372;
export const POOL_RY = 90 / 192;
export const POOL_PLATFORM_R = 0.09;
const POOL_STARTS: Record<PoolStart, [number, number]> = { N: [0, 0.95], E: [0.95, 0], S: [0, -0.95], W: [-0.95, 0] };
const POOL_QUADRANTS: Record<PoolQuadrant, [number, number]> = { NE: [0.35, 0.35], NW: [-0.35, 0.35], SE: [0.35, -0.35], SW: [-0.35, -0.35] };
/** Pool coordinates (center 0, radius 1, north up) to maze coordinates. */
export function poolToMaze(u: number, v: number): [number, number] {
  return [0.5 + u * POOL_RX, 0.5 - v * POOL_RY];
}
export function poolQuadrantOf(u: number, v: number): PoolQuadrant {
  return v >= 0 ? (u >= 0 ? 'NE' : 'NW') : u >= 0 ? 'SE' : 'SW';
}
export function poolPlatform(q: PoolQuadrant): [number, number] {
  return POOL_QUADRANTS[q];
}

/** Double runway: x of the start box, goal box 1 (start of alley 2) and goal box 2; length of an alley (ft). */
export const RUNWAY_X = [0.05, 0.5, 0.95] as const;
export const RUNWAY_Y = 0.5;
const RUNWAY_FT = 3.5;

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
  if (p.apparatus !== 'multiT' && p.apparatus !== 'plus' && p.apparatus !== 'radial' && p.apparatus !== 'pool' && p.apparatus !== 'runway') fail('laberinto desconocido');
  const k = { ...DEFAULT_MAZE_PARAMS, ...p.params };
  if (!(Number.isInteger(k.arms) && k.arms >= 3 && k.arms <= 24)) fail('el laberinto radial debe tener entre 3 y 24 brazos');
  if (!(k.memoryHalfLifeS > 0)) fail('la vida media de la memoria debe ser mayor que 0');
  if (!(Number.isInteger(k.units) && k.units >= 2 && k.units <= 30)) fail('el laberinto debe tener entre 2 y 30 unidades');
  for (const [name, v] of [
    ['el aprendizaje del laberinto', k.mapRate],
    ['el aprendizaje de la comida', k.incentiveRate],
    ['la motivación sin comida', k.baseMotivation],
    ['el acierto al azar', k.chance],
    ['el acierto tras un callejón', k.returnCorrect],
    ['el aprendizaje de lugares', k.placeRate],
    ['el aprendizaje de giros', k.responseRate],
    ['la tasa de despistes', k.slipRate],
    ['la pérdida por elección', k.itemLoss],
    ['el aprendizaje de las claves de la sala', k.roomRate],
    ['el aprendizaje del faro', k.beaconRate],
    ['el aprendizaje de la comida en el corredor', k.runwayRate],
    ['el crecimiento del hábito', k.habitRate],
  ] as const)
    if (!(v >= 0 && v <= 1)) fail(`${name} debe estar entre 0 y 1`);
  if (!(k.choiceBeta > 0)) fail('la precisión de la elección debe ser mayor que 0');
  if (!(k.speed > 0)) fail('la velocidad debe ser mayor que 0');
  if (!(k.swimSpeed > 0)) fail('la velocidad de nado debe ser mayor que 0');
  if (!(k.maxSpeed > k.minSpeed && k.minSpeed > 0)) fail('la velocidad máxima debe ser mayor que la mínima, y esta mayor que 0');
  if (!(k.frustrationGain >= 0)) fail('el efecto de la frustración no puede ser negativo');
  if (!(k.giveUpS > 0)) fail('el tiempo para dejar de buscar debe ser mayor que 0');
  if (p.phases.length === 0) fail('debe tener al menos una fase');
  for (const ph of p.phases) {
    if (!(Number.isInteger(ph.trials) && ph.trials >= 1)) fail(`los ensayos de "${ph.name}" deben ser un entero ≥ 1`);
    if (!((ph.itiS ?? 20) >= 0)) fail(`el intervalo de "${ph.name}" no puede ser negativo`);
    if (p.apparatus === 'plus') {
      if (ph.rule !== 'place' && ph.rule !== 'response') fail(`"${ph.name}" debe decir si la comida sigue a un lugar o a un giro`);
      if (ph.rule === 'place' && ph.goal !== 'G1' && ph.goal !== 'G2') fail(`meta desconocida en "${ph.name}"`);
      if (ph.rule === 'response' && ph.turn !== 'left' && ph.turn !== 'right') fail(`giro desconocido en "${ph.name}"`);
    }
    if (ph.pauseAfter !== undefined && !(Number.isInteger(ph.pauseAfter) && ph.pauseAfter >= 1 && ph.pauseAfter < k.arms)) fail(`la pausa de "${ph.name}" debe llegar tras 1 a ${k.arms - 1} elecciones`);
    if (!((ph.pauseS ?? 0) >= 0)) fail(`la pausa de "${ph.name}" no puede ser negativa`);
    if (!((ph.reward1Prob ?? 0) >= 0 && (ph.reward1Prob ?? 0) <= 1)) fail(`la probabilidad de comida en la meta 1 de "${ph.name}" debe estar entre 0 y 1`);
    if (p.apparatus === 'pool') {
      if (ph.platform !== undefined && ph.platform !== 'none' && !(ph.platform in POOL_QUADRANTS)) fail(`plataforma desconocida en "${ph.name}"`);
      if (ph.start !== undefined && ph.start !== 'random' && ph.start !== 'novel' && !(ph.start in POOL_STARTS)) fail(`salida desconocida en "${ph.name}"`);
      if (!((ph.swimS ?? 60) >= 5)) fail(`el nado de "${ph.name}" debe durar al menos 5 s`);
      if (ph.beacon && (ph.platform ?? 'NE') === 'none') fail(`"${ph.name}": el faro marca la plataforma; sin plataforma no hay faro`);
    }
  }
}

interface Waypoint {
  x: number;
  y: number;
  /** Seconds to stay there after arriving. */
  pause: number;
  /** Radial maze: out of the maze during the pause; arm emptied on arrival; objects as from arrival; code as from arrival. */
  hidden?: boolean;
  empties?: number;
  cueAt?: number[];
  code?: 'retro' | 'pro';
  /** Seconds to get here from the previous point (instead of the running speed). */
  t?: number;
  /** Double runway: arriving at a goal box. */
  runwayEvent?: 'goal1' | 'goal2';
}

const DEFAULT_ITI_S = 20;
/** Water maze: mean time a rat that goes round the wall keeps the same direction (s). */
const WALL_TURN_S = 30;
const RECENT_ARMS = 3;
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
  // Radial maze.
  private cueAt: number[] = [];
  private emptied: boolean[] = [];
  private code: 'retro' | 'pro' = 'retro';
  private radialArms: number[] = [];
  private radialCues: number[] = [];
  private hidden = false;
  // Water maze.
  private vRoom = 0;
  private vBeacon = 0;
  private roomGoal: [number, number] | null = null;
  private trainedQuadrant: PoolQuadrant | null = null;
  private readonly usedStarts = new Set<PoolStart>();
  private poolRecord: Partial<MazeTrial> = {};
  // Double runway.
  private e1 = 0;
  private e2 = 0;
  private habit = 0;
  private runwayRecord: Partial<MazeTrial> = {};
  private runwayFood: [boolean, boolean] = [false, false];
  private frustration = 0;

  constructor(protocol: MazeProtocol, seed: number) {
    validateMazeProtocol(protocol);
    this.protocol = protocol;
    this.seed = seed;
    this.p = { ...DEFAULT_MAZE_PARAMS, ...protocol.params };
    this.rng = new Rng(seed);
    this.knowledge = Array.from({ length: this.p.units }, () => 0);
    if (protocol.apparatus === 'plus') [this.x, this.y] = PLUS_POS.S1;
    if (protocol.apparatus === 'pool') [this.x, this.y] = poolToMaze(...POOL_STARTS.W);
    if (protocol.apparatus === 'runway') [this.x, this.y] = [RUNWAY_X[0], RUNWAY_Y];
    if (protocol.apparatus === 'radial') {
      this.x = 0.5;
      this.y = 0.5;
      this.cueAt = Array.from({ length: this.p.arms }, (_, i) => i);
      this.emptied = Array.from({ length: this.p.arms }, () => false);
    }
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
    if (this.protocol.apparatus === 'runway') {
      this.food = null;
      this.path = this.runwayPath();
      [this.x, this.y] = [RUNWAY_X[0], RUNWAY_Y];
    } else if (this.protocol.apparatus === 'pool') {
      this.food = null;
      this.path = this.poolPath();
      [this.x, this.y] = [this.path[0]!.x, this.path[0]!.y];
    } else if (this.protocol.apparatus === 'radial') {
      this.food = 'goal';
      this.x = 0.5;
      this.y = 0.5;
      this.path = this.radialPath();
    } else if (this.protocol.apparatus === 'multiT') {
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

  /** The whole radial trial, choice by choice (see the model at the top). */
  private radialPath(): Waypoint[] {
    const n = this.p.arms;
    const ph = this.phase;
    let cueAt = Array.from({ length: n }, (_, i) => i);
    this.cueAt = cueAt;
    this.emptied = Array.from({ length: n }, () => false);
    this.code = 'retro';
    this.radialArms = [];
    this.radialCues = [];
    const emptied = new Set<number>();
    /** Places on the list: visited ones (retro) or still to visit (pro). */
    let list = new Set<number>();
    let code: 'retro' | 'pro' = 'retro';
    let scrambled = false;
    /** The last few arms, held for a moment apart from the list. */
    const recent: number[] = [];
    let pendingErrors = 0;
    const pts: Waypoint[] = [{ x: 0.5, y: 0.5, pause: 1, cueAt: [...cueAt], code }];
    const lose = (pLoss: number) => {
      for (const c of [...list]) if (this.rng.chance(pLoss)) list.delete(c);
    };
    for (let choice = 0; choice < 2 * n && emptied.size < n; choice++) {
      if (ph.pauseAfter !== undefined && choice === ph.pauseAfter) {
        // Each place on the list may be lost out of the maze; each one lost costs a
        // wrong arm later in the trial, whichever the code (Cook et al., 1985).
        const pLoss = 1 - 2 ** (-(ph.pauseS ?? 0) / this.p.memoryHalfLifeS);
        for (let i = 0; i < list.size; i++) if (this.rng.chance(pLoss)) pendingErrors++;
        if (ph.cueChange === 'rotate') cueAt = cueAt.map((_, a) => cueAt[(a + n - Math.floor(n / 2)) % n] as number);
        else if (ph.cueChange === 'transpose') {
          cueAt = this.shuffle(cueAt);
          scrambled = true;
        }
        pts.push({ x: 0.5, y: 0.5, pause: Math.max(1, ph.pauseS ?? 0), hidden: true, cueAt: [...cueAt] }, { x: 0.5, y: 0.5, pause: 0.5 });
      }
      if (this.p.dualCode && code === 'retro' && choice === Math.floor(n / 2)) {
        // From the places visited to the places still to visit.
        list = new Set(Array.from({ length: n }, (_, c) => c).filter((c) => !list.has(c)));
        code = 'pro';
        pts[pts.length - 1]!.code = code;
      }
      lose(this.p.itemLoss);
      const done = (a: number) => {
        const c = cueAt[a] as number;
        return code === 'retro' ? list.has(c) : !list.has(c);
      };
      const all = Array.from({ length: n }, (_, a) => a);
      // Transposed objects: no arm looks like a remembered place.
      let open = scrambled ? all : all.filter((a) => !done(a));
      // The list ran out with food left: search, avoiding only the last few arms.
      if (open.length === 0) open = all.filter((a) => !recent.includes(a));
      // A place lost out of the maze: now and then, an arm already emptied.
      const visitedArms = all.filter((a) => emptied.has(a) && !recent.includes(a));
      const remaining = n - emptied.size;
      if (pendingErrors > 0 && visitedArms.length > 0 && (remaining <= 1 || this.rng.chance(pendingErrors / (pendingErrors + remaining)))) {
        pendingErrors--;
        open = visitedArms;
      }
      const arm = this.rng.chance(this.p.slipRate) || open.length === 0 ? this.rng.int(0, n - 1) : (open[this.rng.int(0, open.length - 1)] as number);
      recent.push(arm);
      if (recent.length > RECENT_ARMS) recent.shift();
      const cue = cueAt[arm] as number;
      if (code === 'retro') list.add(cue);
      else list.delete(cue);
      this.radialArms.push(arm);
      this.radialCues.push(cue);
      const [ex, ey] = radialEnd(arm, n);
      const fresh = !emptied.has(arm);
      emptied.add(arm);
      pts.push({ x: ex, y: ey, pause: fresh ? 2 : 0.6, empties: arm }, { x: 0.5, y: 0.5, pause: 0.3 });
    }
    return pts;
  }

  /** Both runs of the double runway (see the model at the top). */
  private runwayPath(): Waypoint[] {
    const ph = this.phase;
    const k = this.p;
    const food1 = this.rng.chance(ph.reward1Prob ?? 0);
    const food2 = ph.reward2 ?? true;
    const speed = (e: number) => k.minSpeed + (k.maxSpeed - k.minSpeed) * this.habit * (0.4 + 0.6 * e);
    const jitter = () => Math.exp(this.gauss() * 0.08);
    const speed1 = speed(this.e1) * jitter();
    const frustration = Math.max(0, this.e1 - (food1 ? 1 : 0));
    const speed2 = (speed(this.e2) + k.frustrationGain * frustration) * jitter();
    this.runwayFood = [food1, food2];
    this.frustration = 0;
    this.runwayRecord = { food1, food2, speed1: Math.round(speed1 * 100) / 100, speed2: Math.round(speed2 * 100) / 100, frustration: Math.round(frustration * 100) / 100 };
    // Learning happens on the way: the expectancies are updated when the rat sees each goal box.
    this.e1 += k.runwayRate * ((food1 ? 1 : 0) - this.e1);
    this.e2 += k.runwayRate * ((food2 ? 1 : 0) - this.e2);
    this.habit += k.habitRate * (1 - this.habit);
    const [x0, x1, x2] = RUNWAY_X;
    return [
      { x: x0, y: RUNWAY_Y, pause: 1 },
      { x: x1, y: RUNWAY_Y, pause: food1 ? EAT_S : 3, t: RUNWAY_FT / speed1, runwayEvent: 'goal1' },
      { x: x2, y: RUNWAY_Y, pause: food2 ? EAT_S : 2, t: RUNWAY_FT / speed2, runwayEvent: 'goal2' },
    ];
  }

  /** The whole swim (see the model at the top), one point every quarter of a second. */
  private poolPath(): Waypoint[] {
    const ph = this.phase;
    const k = this.p;
    const room = ph.room ?? true;
    const platformQ = ph.platform ?? 'NE';
    const platform = platformQ === 'none' ? null : POOL_QUADRANTS[platformQ];
    const beacon = (ph.beacon ?? false) && platform !== null;
    if (platformQ !== 'none' && this.trainedQuadrant === null) this.trainedQuadrant = platformQ;
    const starts: PoolStart[] = ['N', 'E', 'S', 'W'];
    let start: PoolStart;
    if (ph.start === 'random' || ph.start === undefined) start = starts[this.rng.int(0, 3)] as PoolStart;
    else if (ph.start === 'novel') {
      const fresh = starts.filter((s) => !this.usedStarts.has(s));
      const from = fresh.length ? fresh : starts;
      start = from[this.rng.int(0, from.length - 1)] as PoolStart;
    } else start = ph.start;
    this.usedStarts.add(start);
    const dt = 0.25;
    const swimS = ph.swimS ?? 60;
    let [u, v] = POOL_STARTS[start];
    // Facing the center, as a rat put in against the wall.
    let heading = Math.atan2(-v, -u);
    /** Which way round it goes when it swims along the wall. */
    let side = this.rng.chance(0.5) ? 1 : -1;
    let trust = 1;
    const known = Math.min(1, this.vRoom + this.vBeacon);
    let t = 0;
    let quadrantS = 0;
    let found = false;
    const toMaze = (a: number, b: number, pause: number, extra: Partial<Waypoint> = {}): Waypoint => {
      const [x, y] = poolToMaze(a, b);
      return { x, y, pause, t: dt, ...extra };
    };
    const pts: Waypoint[] = [{ ...toMaze(u, v, 1), t: undefined }];
    const path: [number, number][] = [[u, v]];
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    while (t < swimS) {
      let dx = 0;
      let dy = 0;
      let w = 0;
      if (room && this.roomGoal && this.vRoom > 0) {
        const [gx, gy] = this.roomGoal;
        const d = Math.hypot(gx - u, gy - v);
        const pull = this.vRoom * trust;
        if (d > 1e-6) {
          dx += (pull * (gx - u)) / d;
          dy += (pull * (gy - v)) / d;
        }
        w += pull;
        // Nothing where it should be: the place is given up for a while.
        if (d < 0.2) trust *= Math.exp(-dt / k.giveUpS);
        else trust += (1 - trust) * (dt / 20);
      }
      if (beacon && platform && this.vBeacon > 0) {
        const d = Math.hypot(platform[0] - u, platform[1] - v);
        if (d > 1e-6) {
          dx += (this.vBeacon * (platform[0] - u)) / d;
          dy += (this.vBeacon * (platform[1] - v)) / d;
        }
        w += this.vBeacon;
      }
      const strength = Math.min(1, w);
      // With little to go by, the rat swims along the wall.
      const r = Math.hypot(u, v);
      if (strength < 1 && r > 1e-6) {
        if (this.rng.chance(dt / WALL_TURN_S)) side = -side;
        const tangent = Math.atan2(v, u) + (Math.PI / 2) * side;
        // A trained rat knows the platform is away from the wall, and looks for it at that distance.
        const out = r < 0.75 - 0.25 * known ? 0.6 : r > 0.75 ? -0.6 * known : 0;
        const tw = (1 - strength) * 0.8;
        dx += tw * (Math.cos(tangent) + (out * u) / r);
        dy += tw * (Math.sin(tangent) + (out * v) / r);
      }
      const desired = Math.atan2(dy, dx);
      const noise = 0.8 * (1 - 0.75 * strength);
      heading = wrap(heading + 0.5 * wrap(desired - heading) + this.gauss() * noise);
      u += k.swimSpeed * dt * Math.cos(heading);
      v += k.swimSpeed * dt * Math.sin(heading);
      const rr = Math.hypot(u, v);
      if (rr > 0.95) {
        u *= 0.95 / rr;
        v *= 0.95 / rr;
        // Slide along the wall in the direction of its round.
        heading = wrap(Math.atan2(v, u) + side * (Math.PI / 2 + 0.4 + this.gauss() * 0.2));
      }
      t += dt;
      if (this.trainedQuadrant && poolQuadrantOf(u, v) === this.trainedQuadrant) quadrantS += dt;
      if (Math.abs(t - Math.round(t)) < 1e-6) path.push([Math.round(u * 100) / 100, Math.round(v * 100) / 100]);
      if (platform && Math.hypot(platform[0] - u, platform[1] - v) < POOL_PLATFORM_R) {
        found = true;
        pts.push(toMaze(u, v, 0));
        break;
      }
      pts.push(toMaze(u, v, 0));
    }
    const last = pts[pts.length - 1] as Waypoint;
    if (platform) {
      // On the platform for a while (guided there if it did not find it).
      if (!found) pts.push({ ...toMaze(platform[0], platform[1], 0), t: 3 });
      (pts[pts.length - 1] as Waypoint).pause = 5;
    } else last.pause = 0.5;
    this.poolRecord = {
      poolStart: start,
      platform: platformQ,
      beacon,
      room,
      found,
      latencyS: Math.round(t * 100) / 100,
      quadrantS: Math.round(quadrantS * 100) / 100,
      path,
      ...(this.trainedQuadrant ? { trainedQuadrant: this.trainedQuadrant } : {}),
    };
    return pts;
  }

  /** A standard normal number (Box-Muller). */
  private gauss(): number {
    const a = Math.max(1e-12, this.rng.next());
    return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * this.rng.next());
  }

  private shuffle<T>(xs: T[]): T[] {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.rng.int(0, i);
      [a[i], a[j]] = [a[j] as T, a[i] as T];
    }
    return a;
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
    this.segT += b.t !== undefined ? dt / b.t : len > 0 ? (this.p.speed * dt) / len : 1;
    this.heading = Math.atan2(b.y - a.y, b.x - a.x);
    if (this.segT >= 1) {
      this.seg++;
      this.segT = 0;
      this.x = b.x;
      this.y = b.y;
      this.pauseLeft = b.pause;
      this.hidden = b.hidden ?? false;
      if (b.cueAt) this.cueAt = b.cueAt;
      if (b.code) this.code = b.code;
      if (b.empties !== undefined) {
        if (!this.emptied[b.empties]) {
          this.reinforcerTicks.push(this.tick);
          this.eating = true;
        }
        this.emptied[b.empties] = true;
      } else this.eating = false;
      if (this.errorAt.includes(this.seg)) this.errors++;
      const last = this.seg === this.path.length - 1;
      if (b.runwayEvent) {
        const i = b.runwayEvent === 'goal1' ? 0 : 1;
        if (this.runwayFood[i]) {
          this.eating = true;
          this.reinforcerTicks.push(this.tick);
        } else if (i === 0) this.frustration = this.runwayRecord.frustration ?? 0;
      }
      if (last && this.protocol.apparatus === 'pool' && this.poolRecord.platform !== 'none') {
        // Out of the water: the platform is the reinforcer.
        this.reinforcerTicks.push(this.tick);
      }
      if (last && this.food !== null && this.protocol.apparatus !== 'radial' && (this.protocol.apparatus === 'multiT' || this.chosen === this.food)) {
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
    const fed = this.protocol.apparatus === 'runway' ? this.runwayFood.some(Boolean) : this.protocol.apparatus === 'pool' ? this.poolRecord.platform !== 'none' : this.protocol.apparatus === 'multiT' ? this.food !== null : this.chosen === this.food;
    const record: MazeTrial = {
      trial: this.trialNo,
      phaseIndex: this.phaseIdx,
      phaseName: this.phase.name,
      reward: fed,
      timeS: ((this.tick - this.trialStart) * TICK_MS) / 1000,
    };
    if (this.protocol.apparatus === 'runway') {
      Object.assign(record, this.runwayRecord);
    } else if (this.protocol.apparatus === 'pool') {
      Object.assign(record, this.poolRecord);
      const q = this.poolRecord.platform;
      if (q && q !== 'none') {
        // Rescorla-Wagner over the cues present when the rat got out of the water.
        const room = this.poolRecord.room ?? true;
        const beacon = this.poolRecord.beacon ?? false;
        const err = 1 - (room ? this.vRoom : 0) - (beacon ? this.vBeacon : 0);
        if (room) {
          this.vRoom += this.p.roomRate * err;
          const target = POOL_QUADRANTS[q];
          this.roomGoal = this.roomGoal ? [this.roomGoal[0] + (target[0] - this.roomGoal[0]) * 0.5, this.roomGoal[1] + (target[1] - this.roomGoal[1]) * 0.5] : [...target];
        }
        if (beacon) this.vBeacon += this.p.beaconRate * err;
      }
    } else if (this.protocol.apparatus === 'radial') {
      const seen = new Set<number>();
      record.errors = this.radialArms.filter((a) => (seen.has(a) ? true : (seen.add(a), false))).length;
      record.arms = [...this.radialArms];
      record.cues = [...this.radialCues];
      if (this.phase.pauseAfter !== undefined) {
        record.pauseAfter = this.phase.pauseAfter;
        record.cueChange = this.phase.cueChange ?? 'none';
      }
    } else if (this.protocol.apparatus === 'multiT') {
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
    this.hidden = false;
    if (this.protocol.apparatus === 'runway') {
      [this.x, this.y] = [RUNWAY_X[0], RUNWAY_Y];
      this.frustration = 0;
    } else if (this.protocol.apparatus === 'pool') {
      // Stays where it was until the next trial (drawn as out of the pool).
    } else if (this.protocol.apparatus === 'radial') {
      this.x = 0.5;
      this.y = 0.5;
      this.cueAt = Array.from({ length: this.p.arms }, (_, i) => i);
      this.emptied = Array.from({ length: this.p.arms }, () => false);
    } else {
      this.x = this.protocol.apparatus === 'multiT' ? 0.03 : PLUS_POS[this.trialNo % 2 === 0 ? 'S1' : 'S2'][0];
      this.y = this.protocol.apparatus === 'multiT' ? MULTI_T_Y : PLUS_POS[this.trialNo % 2 === 0 ? 'S1' : 'S2'][1];
    }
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
      away: !this.running || this.hidden,
      trial: this.trialNo,
      errors: this.errors,
      foodAt: this.running ? this.food : null,
      ...(this.protocol.apparatus === 'plus'
        ? { start: this.start, placeValues: [...this.place] as [number, number], turnValues: [...this.turn] as [number, number] }
        : this.protocol.apparatus === 'runway'
          ? {
              runwayFood: this.running ? ([...this.runwayFood] as [boolean, boolean]) : ([false, false] as [boolean, boolean]),
              e1: this.e1,
              e2: this.e2,
              frustration: this.frustration,
            }
          : this.protocol.apparatus === 'pool'
          ? {
              platformAt: this.running && this.poolRecord.platform && this.poolRecord.platform !== 'none' ? poolToMaze(...POOL_QUADRANTS[this.poolRecord.platform]) : null,
              beaconOn: this.running && (this.poolRecord.beacon ?? false),
              roomOn: this.running ? (this.poolRecord.room ?? true) : (this.phase.room ?? true),
              vRoom: this.vRoom,
              vBeacon: this.vBeacon,
            }
          : this.protocol.apparatus === 'radial'
          ? { arms: this.p.arms, cueAt: [...this.cueAt], emptied: [...this.emptied], code: this.code }
          : { knowledge: [...this.knowledge], expectancy: this.expectancy }),
    };
  }
}
