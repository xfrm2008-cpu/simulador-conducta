/**
 * What the student can do by hand in each procedure that is not Pavlovian
 * (the free session of engine/manualSession.ts covers those).
 *
 * A procedure run by hand is a normal protocol whose phases are added as the
 * student acts (see procedureRun.ts). Each entry says which settings of the
 * coming phase can be changed, which trials can be given one by one, and how
 * the phases of a book experiment are split into them. The labels and hints
 * are the user documentation of every control, and are shown in the page.
 */
import {
  CATEGORY_NAMES,
  isAversive,
  isCategory,
  isChoice,
  isDelayChoice,
  isDmts,
  isDrink,
  isEconomy,
  isRegulation,
  isMaze,
  type MazePhaseDef,
  type MazeProtocol,
  REGULATION_ACTIVITIES,
  REGULATION_LABEL,
  REGULATION_UNIT_NAME,
  type RegulationActivity,
  type RegulationContingency,
  type RegulationPhaseDef,
  type RegulationProtocol,
  isGeneralization,
  isHabituation,
  isOperant,
  isPeriodic,
  isPit,
  isTiming,
  scheduleLabel,
  type AnyProtocol,
  type AversiveCue,
  type AversivePavlovianTrial,
  type AversivePhaseDef,
  type AversiveProtocol,
  type CategoryPhaseDef,
  type CategoryProtocol,
  type ChoicePhaseDef,
  type ChoiceProtocol,
  type DelayChoicePhaseDef,
  type DelayChoiceProtocol,
  type DmtsPhaseDef,
  type DmtsProtocol,
  type DrinkDef,
  type DrinkPhaseDef,
  type DrinkProtocol,
  type EconomyPhaseDef,
  type EconomyProtocol,
  type GeneralizationProtocol,
  type HabituationPhaseDef,
  type HabituationProtocol,
  type KeyPhaseDef,
  type OperantPhaseDef,
  type OperantProtocol,
  type PeriodicPhaseDef,
  type PeriodicProtocol,
  type PitPhaseDef,
  type PitProtocol,
  type ScheduleDef,
  type TimingPhaseDef,
  type TimingProtocol,
} from '../engine';

/** Length given to the phase in course: it ends when the student changes something. */
export const LIVE_PHASE_S = 86400;

export interface AnyPhase {
  name: string;
}

interface ControlBase<D, P> {
  id: string;
  label: string;
  /** What raising, lowering or switching it does to the behaviour. */
  hint: string;
  show?(d: D, p: P): boolean;
}
export type Control<D, P> = ControlBase<D, P> &
  (
    | { type: 'number'; unit?: string; min: number; max: number; step: number; get(d: D): number; set(d: D, v: number, p: P): void }
    | { type: 'select'; options(p: P): [string, string][]; get(d: D): string; set(d: D, v: string, p: P): void }
    | { type: 'check'; get(d: D): boolean; set(d: D, v: boolean, p: P): void }
    | { type: 'schedule'; get(d: D): ScheduleDef; set(d: D, v: ScheduleDef, p: P): void }
    /** A light or tone the student switches: only one can be on. */
    | { type: 'lamp'; options(p: P): [string, string][]; get(d: D): string | null; set(d: D, v: string | null): void }
  );

/** A trial the student gives with one click. */
export interface TrialButton<D, Ph, P> {
  id: string;
  label: string;
  hint: string;
  /** Colour of the button's dot (key colours). */
  swatch?: string;
  show?(d: D, p: P): boolean;
  /** `n` trials; `idleS`: time with nothing since the last one. */
  build(d: D, n: number, idleS: number, p: P): Ph[];
}

export interface Procedure<D extends AnyPhase = AnyPhase, Ph extends AnyPhase = AnyPhase, P = AnyProtocol> {
  id: string;
  title: string;
  /** What this bench is for, in one or two sentences. */
  blurb: string;
  /** Experiment whose animal and equipment the free bench uses. */
  template: string;
  /** Group of that experiment. */
  group?: number;
  matches(p: AnyProtocol): boolean;
  /** Settings of the bench for a phase of the book, or to start with. */
  draft(ph: Ph, p: P): D;
  /** The phase in course while the student does nothing (procedures where time runs by itself). */
  live?(d: D, p: P): Ph;
  controls: Control<D, P>[];
  trials(p: P): TrialButton<D, Ph, P>[];
  /** Adds the new phase to the last one when they are the same block of trials. */
  merge?(last: Ph, next: Ph): Ph | null;
  /** Whether time with nothing between trials runs in the session itself: ticks (s) already elapsed. */
  skipS?(idleS: number): number;
  /** Seconds or trials that a phase contains, by kind of trial. */
  count(ph: Ph, p: P): Map<string, number>;
  /** What is left of a phase of the book after `done`, or null. */
  remaining(step: Ph, done: Map<string, number>, p: P): Ph | null;
  /** How to do a phase of the book by hand. */
  how(step: Ph, p: P): string;
}

export const TIME = 'time';

const mins = (s: number) => (s >= 5400 ? `${round(s / 3600)} h` : s >= 60 ? `${round(s / 60)} min` : `${round(s)} s`);
const round = (x: number) => Math.round(x * 100) / 100;
const left = (total: number, done: number) => Math.max(0, total - done);
const one = (key: string, n: number) => new Map([[key, n]]);
const timed = (d: number | undefined, done: Map<string, number>) => {
  const s = left(d ?? 0, done.get(TIME) ?? 0);
  return s > 0.5 ? s : 0;
};

// --- Lever and schedules ----------------------------------------------------

export interface OperantDraft extends OperantPhaseDef {
  /** Stimulus on now, and the schedule with and without a stimulus. */
  stimulus: string | null;
  onSchedule: ScheduleDef;
  /** The composite schedule of the book, when the apparatus runs it by itself. */
  auto: ScheduleDef | null;
  automatic: boolean;
}

const plain = (s: ScheduleDef): boolean => s.type !== 'MULT' && s.type !== 'CHAIN';

function operantLive(d: OperantDraft, p: OperantProtocol): OperantPhaseDef {
  const { stimulus, onSchedule, auto, automatic, freePellets: _free, ...ph } = d;
  const hand = stimulus === null ? d.schedule : onSchedule;
  const schedule: ScheduleDef = auto && automatic ? auto : (p.stimuli ?? []).length > 0 ? { type: 'MULT', componentS: LIVE_PHASE_S, components: [{ stimulus, schedule: hand }] } : hand;
  return { ...ph, schedule, durationS: LIVE_PHASE_S };
}

const operant: Procedure<OperantDraft, OperantPhaseDef, OperantProtocol> = {
  id: 'palanca',
  title: 'Palanca y programas de reforzamiento',
  blurb: 'La rata trabaja con una palanca. Cambia el programa, enciende o apaga la luz, varía la comida, el hambre o el castigo mientras presiona, y mira cómo responde el registro acumulativo.',
  template: 'discriminacion-luz',
  matches: isOperant,
  draft(ph) {
    const comps = ph.schedule.components ?? [];
    const on = comps.find((c) => c.stimulus !== null)?.schedule;
    const off = comps.find((c) => c.stimulus === null)?.schedule;
    const composite = !plain(ph.schedule);
    return {
      ...ph,
      stimulus: null,
      schedule: composite ? (off ?? comps[0]?.schedule ?? { type: 'EXT' }) : ph.schedule,
      onSchedule: on ?? (plain(ph.schedule) ? ph.schedule : { type: 'EXT' }),
      auto: composite ? ph.schedule : null,
      automatic: ph.schedule.type === 'CHAIN',
    };
  },
  live: operantLive,
  controls: [
    {
      id: 'automatic',
      type: 'check',
      label: 'Que el aparato cambie los estímulos solo',
      hint: 'Con la casilla marcada, el programa múltiple o encadenado del libro enciende y apaga la luz por su cuenta. Desmárcala para encenderla y apagarla tú. En una cadena conviene dejarla marcada, porque cada eslabón se enciende cuando la rata cumple el anterior.',
      show: (d) => d.auto !== null,
      get: (d) => d.automatic,
      set: (d, v) => (d.automatic = v),
    },
    {
      id: 'stimulus',
      type: 'lamp',
      label: 'Estímulo sobre la palanca',
      hint: 'Enciéndelo y apágalo cuando quieras. Si con el estímulo encendido la palanca da comida y con él apagado no, se vuelve un estímulo discriminativo: poco a poco la rata presiona solo cuando está encendido. También adquiere valor propio y puede reforzar otras respuestas.',
      show: (d, p) => (p.stimuli ?? []).length > 0 && !(d.auto && d.automatic),
      options: (p) => (p.stimuli ?? []).map((s) => [s.id, s.label]),
      get: (d) => d.stimulus,
      set: (d, v) => (d.stimulus = v),
    },
    {
      id: 'schedule',
      type: 'schedule',
      label: 'Programa (sin estímulo encendido)',
      hint: 'Qué debe hacer la rata para ganar comida. RFC: cada presión. RF y RV: cada cierto número de presiones, fijo o en promedio; producen tasas altas, y el RF pausas tras cada comida. IF e IV: la primera presión después de un tiempo; el IF produce festón y el IV una tasa moderada y constante. Extinción: presionar no da nada, y la tasa sube un momento y luego cae. Cuanto mayor es el valor, menos comida por respuesta y más tarda en extinguirse después.',
      show: (d) => !(d.auto && d.automatic),
      get: (d) => d.schedule,
      set: (d, v) => (d.schedule = v),
    },
    {
      id: 'onSchedule',
      type: 'schedule',
      label: 'Programa con el estímulo encendido',
      hint: 'Rige mientras el estímulo está encendido. Cuanto más se diferencia del programa sin estímulo, más clara es la discriminación. Si los dos son iguales, el estímulo no informa de nada y la rata lo ignora.',
      show: (d, p) => (p.stimuli ?? []).length > 0 && !(d.auto && d.automatic),
      get: (d) => d.onSchedule,
      set: (d, v) => (d.onSchedule = v),
    },
    {
      id: 'magnitude',
      type: 'number',
      label: 'Bolitas por reforzador',
      hint: 'Más bolitas hacen que la rata presione más rápido. Lo que cuenta es la comparación con lo que esperaba: si bajas de 4 a 1 de golpe, responde por debajo de una rata que siempre recibió 1 (contraste negativo).',
      min: 1,
      max: 10,
      step: 1,
      get: (d) => d.magnitude ?? 1,
      set: (d, v) => (d.magnitude = v),
    },
    {
      id: 'delayS',
      type: 'number',
      unit: 's',
      label: 'Demora de la comida',
      hint: 'Tiempo entre la presión y la bolita. Cada segundo de más debilita el reforzador, así que la rata aprende más despacio y presiona menos. El clic del comedero compensa parte de la demora.',
      min: 0,
      max: 60,
      step: 1,
      get: (d) => d.delayS ?? 0,
      set: (d, v) => (d.delayS = v),
    },
    {
      id: 'delayCue',
      type: 'check',
      label: 'Clic del comedero al presionar',
      hint: 'Con demora, el clic suena justo después de la presión y funciona como reforzador condicionado: salva casi toda la demora. Sin demora no cambia nada.',
      show: (d) => (d.delayS ?? 0) > 0,
      get: (d) => d.delayCue ?? false,
      set: (d, v) => (d.delayCue = v),
    },
    {
      id: 'drive',
      type: 'number',
      label: 'Hambre',
      hint: '1 es la privación habitual (cerca del 85 % de su peso). Al bajarla, la rata presiona menos; al subirla, más, y resiste más tiempo en extinción. En los experimentos de aprendizaje de incentivo el cambio de hambre solo se nota si la rata ya comió esas bolitas con ese nivel de hambre.',
      min: 0,
      max: 2,
      step: 0.1,
      get: (d) => d.drive ?? 1,
      set: (d, v) => (d.drive = v),
    },
    {
      id: 'satiation',
      type: 'number',
      label: 'Bolitas que la sacian (0 = nunca)',
      hint: 'Con un número, el hambre baja a medida que come: es una economía cerrada, la de las curvas de demanda. Cuanto menor es, antes deja de trabajar. Con 0 el hambre no cambia durante la sesión. La cuenta empieza de nuevo cuando cambias de programa.',
      min: 0,
      max: 1000,
      step: 10,
      get: (d) => d.satiation ?? 0,
      set: (d, v) => {
        if (v > 0) d.satiation = v;
        else delete d.satiation;
      },
    },
    {
      id: 'outcomeValue',
      type: 'number',
      label: 'Valor actual de la comida',
      hint: '1 es el de siempre y 0 es comida devaluada, por ejemplo por malestar. Una acción dirigida a la meta cae enseguida al devaluar, incluso en extinción. Si la rata está muy entrenada, la respuesta es ya un hábito y casi no cambia.',
      min: 0,
      max: 1,
      step: 0.1,
      get: (d) => d.outcomeValue ?? 1,
      set: (d, v) => (d.outcomeValue = v),
    },
    {
      id: 'punish',
      type: 'check',
      label: 'Castigar la presión con choque',
      hint: 'Algunas presiones reciben un choque. La respuesta baja tanto más cuanto más intenso, inmediato y frecuente es el choque; al quitarlo se recupera.',
      get: (d) => !!d.punishment,
      set: (d, v) => {
        if (v) d.punishment = { schedule: { type: 'VR', value: 10 }, intensity: 0.8 };
        else delete d.punishment;
      },
    },
    {
      id: 'punishEvery',
      type: 'number',
      label: 'Un choque cada … presiones, en promedio',
      hint: 'Con 1 se castigan todas. Cuanto menor es el número, más baja la tasa.',
      show: (d) => !!d.punishment,
      min: 1,
      max: 100,
      step: 1,
      get: (d) => d.punishment?.schedule.value ?? 1,
      set: (d, v) => d.punishment && (d.punishment = { ...d.punishment, schedule: v <= 1 ? { type: 'CRF' } : { type: 'VR', value: Math.round(v) } }),
    },
    {
      id: 'punishIntensity',
      type: 'number',
      label: 'Intensidad del choque',
      hint: '1 es moderado. Un choque débil suprime poco y la rata se recupera; uno intenso suprime casi por completo y por más tiempo.',
      show: (d) => !!d.punishment,
      min: 0.02,
      max: 4,
      step: 0.1,
      get: (d) => d.punishment?.intensity ?? 1,
      set: (d, v) => d.punishment && (d.punishment = { ...d.punishment, intensity: v }),
    },
    {
      id: 'punishDelay',
      type: 'number',
      unit: 's',
      label: 'Demora del choque',
      hint: 'Cuanto más tarda el choque, menos se asocia con la presión y menos la suprime; el miedo a la caja permanece.',
      show: (d) => !!d.punishment,
      min: 0,
      max: 60,
      step: 1,
      get: (d) => d.punishment?.delayS ?? 0,
      set: (d, v) => d.punishment && (d.punishment = { ...d.punishment, delayS: v }),
    },
  ],
  trials: () => [
    {
      id: 'free',
      label: 'Retirar la palanca y dar 30 bolitas',
      hint: 'La rata come 30 bolitas en 15 minutos, sin trabajar, con el hambre que marca el control. Así aprende cuánto valen con esa hambre (aprendizaje de incentivo).',
      build: (d) => [{ name: d.name, schedule: { type: 'EXT' }, durationS: 900, drive: d.drive ?? 1, freePellets: 30 }],
    },
  ],
  count: (ph) => (ph.freePellets ? one('free', ph.freePellets) : one(TIME, ph.durationS)),
  remaining(step, done) {
    if (step.freePellets) return done.has('free') ? null : step;
    const durationS = timed(step.durationS, done);
    return durationS > 0 ? { ...step, durationS } : null;
  },
  how(step, p) {
    if (step.freePellets) return `Pulsa «Retirar la palanca y dar 30 bolitas» con el hambre en ${step.drive ?? 1}.`;
    const time = mins(step.durationS);
    if (step.schedule.type === 'CHAIN') return `Deja correr ${time}: la cadena avanza con las respuestas de la rata.`;
    if (step.schedule.type === 'MULT') {
      const names = new Map((p.stimuli ?? []).map((s) => [s.id, s.label.toLowerCase()]));
      const parts = (step.schedule.components ?? []).map((c) => `${c.stimulus ? `${names.get(c.stimulus) ?? c.stimulus} encendida` : 'todo apagado'}: ${scheduleLabel(c.schedule)}`);
      return `Alterna cada ${step.schedule.componentS ?? 60} s durante ${time} (${parts.join(' · ')}). El programa de cada momento ya está puesto: solo enciende y apaga.`;
    }
    return `Deja correr ${time} con ${scheduleLabel(step.schedule)}.`;
  },
};

// --- Two levers ---------------------------------------------------------------

const choice: Procedure<ChoicePhaseDef, ChoicePhaseDef, ChoiceProtocol> = {
  id: 'dos-palancas',
  title: 'Dos palancas: elección',
  blurb: 'La rata reparte su conducta entre dos palancas. Cambia el programa, el valor de la comida o el castigo de cada una y mira cómo se mueve la preferencia.',
  template: 'ley-de-igualacion',
  matches: isChoice,
  draft: (ph) => structuredClone(ph),
  live: (d) => ({ ...d, durationS: LIVE_PHASE_S }),
  controls: [
    ...([0, 1] as const).map(
      (side): Control<ChoicePhaseDef, ChoiceProtocol> => ({
        id: `schedule${side}`,
        type: 'schedule',
        label: `Programa de la palanca ${side === 0 ? 'izquierda' : 'derecha'}`,
        hint: 'La rata reparte sus respuestas casi en la misma proporción en que cada palanca le da comida (ley de igualación). Al hacer más pobre un lado, sus respuestas pasan al otro. Con dos programas de razón termina eligiendo casi solo el más barato.',
        get: (d) => d.schedules[side],
        set: (d, v) => (d.schedules = side === 0 ? [v, d.schedules[1]] : [d.schedules[0], v]),
      }),
    ),
    {
      id: 'cod',
      type: 'number',
      unit: 's',
      label: 'Demora de cambio',
      hint: 'Tiempo sin comida tras cambiar de palanca. Con 0 la rata salta de una a otra y la preferencia se aplana hacia la mitad; con unos segundos se acerca a la igualación.',
      min: 0,
      max: 20,
      step: 0.5,
      get: (d) => d.changeoverDelayS ?? 2,
      set: (d, v) => (d.changeoverDelayS = v),
    },
    ...([0, 1] as const).map(
      (side): Control<ChoicePhaseDef, ChoiceProtocol> => ({
        id: `value${side}`,
        type: 'number',
        label: `Valor de la comida ${side === 0 ? 'izquierda' : 'derecha'}`,
        hint: 'Cada palanca da una comida distinta. Bájalo hacia 0 para devaluar solo una, por ejemplo por malestar: la rata deja de trabajar en esa palanca y sigue en la otra, incluso en extinción.',
        show: (d) => !d.signals,
        min: 0,
        max: 1,
        step: 0.1,
        get: (d) => d.outcomeValues?.[side] ?? 1,
        set: (d, v) => {
          const [a, b] = d.outcomeValues ?? [1, 1];
          d.outcomeValues = side === 0 ? [v, b] : [a, v];
        },
      }),
    ),
    {
      id: 'signals',
      type: 'check',
      label: 'La luz y el ruido se alternan e indican qué da cada palanca',
      hint: 'Con la luz, la izquierda da bolitas y la derecha agua azucarada; con el ruido, al revés (Colwill y Rescorla, 1990b; fig. 10.22). Así la rata tiene que saber qué respuesta da qué consecuencia con cada estímulo: E-(R-C).',
      show: (_d, p) => SRO_STIMULI.every((id) => (p.stimuli ?? []).some((x) => x.id === id)),
      get: (d) => !!d.signals,
      set: (d, v) => {
        if (v) d.signals = { componentS: 120, components: [{ stimulus: 'L', outcomes: [0, 1] }, { stimulus: 'N', outcomes: [1, 0] }] };
        else delete d.signals;
      },
    },
    {
      id: 'componentS',
      type: 'number',
      unit: 'min',
      label: 'Cada estímulo dura',
      hint: 'Tiempo de la luz y del ruido antes de pasar al otro.',
      show: (d) => !!d.signals,
      min: 1,
      max: 10,
      step: 1,
      get: (d) => (d.signals?.componentS ?? 120) / 60,
      set: (d, v) => d.signals && (d.signals = { ...d.signals, componentS: Math.max(1, Math.round(v)) * 60 }),
    },
    ...([0, 1] as const).map(
      (outcome): Control<ChoicePhaseDef, ChoiceProtocol> => ({
        id: `outcomeValue${outcome}`,
        type: 'number',
        label: `Valor ${outcome === 0 ? 'de las bolitas' : 'del agua azucarada'}`,
        hint: 'Bájalo hacia 0 para devaluarlo, por ejemplo por malestar. Con la luz y el ruido, la rata deja de presionar la palanca que da ese resultado con el estímulo presente.',
        show: (d) => !!d.signals,
        min: 0,
        max: 1,
        step: 0.1,
        get: (d) => d.outcomeValues?.[outcome] ?? 1,
        set: (d, v) => {
          const [a, b] = d.outcomeValues ?? [1, 1];
          d.outcomeValues = outcome === 0 ? [v, b] : [a, v];
        },
      }),
    ),
    {
      id: 'punish',
      type: 'select',
      label: 'Castigar con choque',
      hint: 'El choque sigue solo a las presiones de esa palanca. Al principio bajan las dos, por miedo a la caja; después la rata aprende cuál es la castigada y se pasa a la otra.',
      options: () => [
        ['', 'ninguna'],
        ['0', 'la izquierda'],
        ['1', 'la derecha'],
      ],
      get: (d) => (d.punishment ? String(d.punishment.side) : ''),
      set: (d, v) => {
        if (v === '') delete d.punishment;
        else d.punishment = { schedule: { type: 'VR', value: 10 }, intensity: 1, ...d.punishment, side: v === '0' ? 0 : 1 };
      },
    },
    {
      id: 'punishIntensity',
      type: 'number',
      label: 'Intensidad del choque',
      hint: 'Más intensidad suprime más y hace más rápido el paso a la otra palanca.',
      show: (d) => !!d.punishment,
      min: 0.02,
      max: 4,
      step: 0.1,
      get: (d) => d.punishment?.intensity ?? 1,
      set: (d, v) => d.punishment && (d.punishment = { ...d.punishment, intensity: v }),
    },
  ],
  trials: () => [],
  count: (ph) => one(TIME, ph.durationS),
  remaining(step, done) {
    const durationS = timed(step.durationS, done);
    return durationS > 0 ? { ...step, durationS } : null;
  },
  how: (step) =>
    `Deja correr ${mins(step.durationS)} con ${scheduleLabel(step.schedules[0])} a la izquierda y ${scheduleLabel(step.schedules[1])} a la derecha` +
    (step.signals ? `, con la luz y el ruido alternándose cada ${mins(step.signals.componentS)}${step.outcomeValues?.some((v) => v < 1) ? ' y el agua azucarada devaluada' : ''}.` : '.'),
};

const SRO_STIMULI = ['L', 'N'];

// --- Self-control -------------------------------------------------------------

const HAND_ITI_S = 2;

const delayChoice: Procedure<DelayChoicePhaseDef, DelayChoicePhaseDef, DelayChoiceProtocol> = {
  id: 'autocontrol',
  title: 'Autocontrol: poco ahora o mucho después',
  blurb: 'En cada ensayo la rata elige entre una recompensa pequeña y cercana (izquierda) y otra grande y demorada (derecha). Mueve las cantidades y las demoras y busca el punto en que cambia de preferencia.',
  template: 'autocontrol',
  matches: isDelayChoice,
  draft: (ph) => structuredClone(ph),
  controls: ([0, 1] as const).flatMap((side): Control<DelayChoicePhaseDef, DelayChoiceProtocol>[] => {
    const name = side === 0 ? 'izquierda' : 'derecha';
    const change = (d: DelayChoicePhaseDef, patch: { magnitude?: number; delayS?: number }) => {
      const next = { ...d.options[side], ...patch };
      d.options = side === 0 ? [next, d.options[1]] : [d.options[0], next];
    };
    return [
      {
        id: `magnitude${side}`,
        type: 'number',
        label: `Bolitas de la palanca ${name}`,
        hint: 'Más bolitas aumentan su valor, pero ese valor se divide por la demora: valor = bolitas / (1 + k · demora).',
        min: 1,
        max: 20,
        step: 1,
        get: (d) => d.options[side].magnitude,
        set: (d, v) => change(d, { magnitude: v }),
      },
      {
        id: `delay${side}`,
        type: 'number',
        unit: 's',
        label: `Demora de la palanca ${name}`,
        hint: 'Los primeros segundos de demora quitan mucho valor y los siguientes cada vez menos. Por eso, al sumar la misma demora a las dos opciones, la preferencia pasa de la pequeña a la grande.',
        min: 0,
        max: 120,
        step: 1,
        get: (d) => d.options[side].delayS,
        set: (d, v) => change(d, { delayS: v }),
      },
    ];
  }),
  trials: () => [
    {
      id: 'forced',
      label: 'Obligarla a probar las dos palancas',
      hint: 'Dos ensayos con una sola palanca disponible, primero la izquierda y luego la derecha. Hazlo cada vez que cambies las cantidades o las demoras, para que conozca las opciones antes de elegir.',
      build: (d, n) => [{ ...d, trials: 0, forcedTrials: 2 * n, itiS: HAND_ITI_S }],
    },
    {
      id: 'free',
      label: 'Ensayo de elección libre',
      hint: 'Las dos palancas están disponibles y la rata elige. Repite varios: la preferencia es el porcentaje de elecciones de cada lado.',
      build: (d, n) => [{ ...d, trials: n, forcedTrials: 0, itiS: HAND_ITI_S }],
    },
  ],
  merge(last, next) {
    if (JSON.stringify(last.options) !== JSON.stringify(next.options) || last.name !== next.name) return null;
    // Forced trials always come first in a phase.
    if (last.trials > 0 && (next.forcedTrials ?? 4) > 0) return null;
    return { ...last, trials: last.trials + next.trials, forcedTrials: (last.forcedTrials ?? 4) + (next.forcedTrials ?? 4) };
  },
  count: (ph) =>
    new Map([
      ['forced', ph.forcedTrials ?? 4],
      ['free', ph.trials],
    ]),
  remaining(step, done) {
    const trials = left(step.trials, done.get('free') ?? 0);
    const forcedTrials = left(step.forcedTrials ?? 4, done.get('forced') ?? 0);
    return trials + forcedTrials > 0 ? { ...step, trials, forcedTrials } : null;
  },
  how: (step) => `${step.forcedTrials ?? 4} ensayos obligados (la mitad con cada palanca) y ${step.trials} de elección libre.`,
};

// --- Avoidance and escape -------------------------------------------------------

export type AversiveRunning = 'rest' | 'sidman' | 'freeze-avoid' | 'freeze-punish';

export interface AversiveDraft extends AversivePhaseDef {
  /** What goes on by itself between the trials given by hand. */
  running: AversiveRunning;
  /** How long a test stimulus lasts during avoidance. */
  transferCsS?: number;
}

const runningOf = (ph: AversivePhaseDef): AversiveRunning =>
  ph.procedure === 'sidman' || ph.procedure === 'transfer' ? 'sidman' : ph.procedure === 'freeze-avoid' || ph.procedure === 'freeze-punish' ? ph.procedure : 'rest';

const bare = (d: AversiveDraft): AversivePhaseDef => {
  const { running: _r, transferCsS: _c, durationS: _d, trials: _t, pavlovianTrials: _p, probes: _q, ...ph } = d;
  return ph;
};

const aversiveTrials = (d: AversiveDraft, n: number, procedure: AversivePhaseDef['procedure']): AversivePhaseDef[] => [
  { ...bare(d), procedure, trials: n, itiMeanS: n > 1 ? (d.itiMeanS ?? 60) : 1 },
];

const cueKey = (cues: readonly string[]) => cues.join('+');
const pavKey = (t: AversivePavlovianTrial) => `pav:${cueKey(t.cues)}${t.shock ? '+' : '-'}`;
const probeKey = (cues: readonly string[]) => `probe:${cueKey(cues)}`;
const cueName = (cues: readonly string[]) => cues.map((c) => (c === 'T' ? 'tono' : 'luz')).join(' y ');

const pavlovianTrials = (d: AversiveDraft, n: number, cues: AversiveCue[], shock: boolean): AversivePhaseDef[] => [
  { ...bare(d), procedure: 'pavlovian', csS: d.csS ?? 10, itiMeanS: n > 1 ? (d.itiMeanS ?? 60) : 1, pavlovianTrials: [{ cues, shock, count: n }] },
];

/** A stimulus during the avoidance already running: Sidman goes on while it lasts (fig. 9.15). */
const probeTrials = (d: AversiveDraft, n: number, cues: AversiveCue[]): AversivePhaseDef[] => {
  const csS = d.transferCsS ?? 30;
  return [{ ...bare(d), procedure: 'transfer', ssS: d.ssS ?? 5, rsS: d.rsS ?? 20, csS, durationS: n * 3 * csS + 1, probes: [{ cues, count: n }], probeNow: true }];
};

const aversive: Procedure<AversiveDraft, AversivePhaseDef, AversiveProtocol> = {
  id: 'evitacion',
  title: 'Evitación, escape y desamparo',
  blurb: 'La palanca no da comida: apaga o evita choques. Da tú cada ensayo, con aviso o sin él, con escape posible o no, y mira cómo cambian la latencia y el miedo.',
  template: 'evitacion-senalada',
  matches: isAversive,
  draft: (ph) => ({ ...structuredClone(ph), running: runningOf(ph), ...(ph.procedure === 'transfer' ? { transferCsS: ph.csS ?? 30 } : {}) }),
  live: (d) => (d.running === 'rest' ? { ...bare(d), procedure: 'rest', durationS: LIVE_PHASE_S } : { ...bare(d), procedure: d.running, durationS: LIVE_PHASE_S }),
  controls: [
    {
      id: 'warningS',
      type: 'number',
      unit: 's',
      label: 'Aviso antes del choque',
      hint: 'Tiempo que la rata tiene para responder y evitar el choque. Si es muy corto no le da tiempo y solo escapa; si es más largo, evita más.',
      show: (d) => d.running === 'rest',
      min: 1,
      max: 60,
      step: 1,
      get: (d) => d.warningS ?? 10,
      set: (d, v) => (d.warningS = v),
    },
    {
      id: 'csTerminates',
      type: 'check',
      label: 'La respuesta apaga el aviso',
      hint: 'Según la teoría de los dos factores, lo que refuerza la respuesta es que se apague la señal temida. Si el aviso sigue sonando después de responder, la evitación se aprende bastante menos.',
      show: (d) => d.running === 'rest',
      get: (d) => d.csTerminates ?? true,
      set: (d, v) => (d.csTerminates = v),
    },
    {
      id: 'avoidable',
      type: 'check',
      label: 'La respuesta evita el choque',
      hint: 'Si no lo evita, el choque llega igual al final del aviso, responda o no. Bolles y sus colegas (1966) vieron que esto importa mucho en la rueda y poco en la caja de dos compartimentos (fig. 10.5).',
      show: (d) => d.running === 'rest',
      get: (d) => d.avoidable ?? true,
      set: (d, v) => (d.avoidable = v ? undefined : false),
    },
    {
      id: 'maxShockS',
      type: 'number',
      unit: 's',
      label: 'El choque termina solo a los',
      hint: 'En evitación y escape, el choque se corta cuando la rata responde o al llegar a este tiempo. Un límite corto le quita ocasiones de escapar.',
      show: (d) => d.running === 'rest',
      min: 1,
      max: 60,
      step: 1,
      get: (d) => d.maxShockS ?? 30,
      set: (d, v) => (d.maxShockS = v),
    },
    {
      id: 'shockS',
      type: 'number',
      unit: 's',
      label: 'Duración del choque inescapable',
      hint: 'Solo para los choques que la rata no puede controlar. Cuantos más reciba, más aprende que nada de lo que hace sirve y más le cuesta escapar después (desamparo aprendido).',
      show: (d) => d.running === 'rest',
      min: 1,
      max: 60,
      step: 1,
      get: (d) => d.shockS ?? 5,
      set: (d, v) => (d.shockS = v),
    },
    {
      id: 'csS',
      type: 'number',
      unit: 's',
      label: 'Duración del tono o la luz pavlovianos',
      hint: 'Para los ensayos pavlovianos sin palanca: cuánto dura cada estímulo. Con choque, el choque llega al final.',
      show: (d) => d.running === 'rest',
      min: 1,
      max: 120,
      step: 1,
      get: (d) => d.csS ?? 10,
      set: (d, v) => (d.csS = v),
    },
    {
      id: 'itiMeanS',
      type: 'number',
      unit: 's',
      label: 'Intervalo entre ensayos, si das varios',
      hint: 'Se usa al pedir más de un ensayo. Con intervalos cortos el miedo a la caja no baja entre un ensayo y otro.',
      show: (d) => d.running === 'rest',
      min: 5,
      max: 300,
      step: 5,
      get: (d) => d.itiMeanS ?? 60,
      set: (d, v) => (d.itiMeanS = v),
    },
    {
      id: 'running',
      type: 'select',
      label: 'Lo que corre solo entre ensayos',
      hint: 'Evitación de Sidman: los choques llegan a intervalos regulares y cada respuesta los aplaza. Congelarse evita o se castiga: lo que cuenta es quedarse quieta (Bolles y Riley, 1973, fig. 10.8).',
      options: () => [
        ['rest', 'Nada: la rata espera tus ensayos'],
        ['sidman', 'Evitación de Sidman (sin aviso)'],
        ['freeze-avoid', 'Congelarse evita el choque'],
        ['freeze-punish', 'Congelarse se castiga'],
      ],
      get: (d) => d.running,
      set: (d, v) => (d.running = v as AversiveRunning),
    },
    {
      id: 'rsS',
      type: 'number',
      unit: 's',
      label: 'Cada respuesta aplaza el choque',
      hint: 'Intervalo respuesta-choque. Cuanto más largo es, menos necesita responder y menor es la tasa.',
      show: (d) => d.running === 'sidman',
      min: 1,
      max: 120,
      step: 1,
      get: (d) => d.rsS ?? 20,
      set: (d, v) => (d.rsS = v),
    },
    {
      id: 'rsFreeze',
      type: 'number',
      unit: 's',
      label: 'Congelada, el choque llega a los',
      hint: 'Si congelarse evita, cada momento quieta aplaza el choque este tiempo. Si se castiga, es lo que tarda en llegar el choque una vez quieta.',
      show: (d) => d.running === 'freeze-avoid' || d.running === 'freeze-punish',
      min: 1,
      max: 120,
      step: 1,
      get: (d) => d.rsS ?? 15,
      set: (d, v) => (d.rsS = v),
    },
    {
      id: 'ssS',
      type: 'number',
      unit: 's',
      label: 'Si no responde, un choque cada',
      hint: 'Intervalo choque-choque. Si es más corto que el que gana al responder, vale la pena responder y aprende antes. Con congelamiento: cada cuánto llegan los choques mientras siga haciendo lo que se castiga.',
      show: (d) => d.running !== 'rest',
      min: 1,
      max: 120,
      step: 1,
      get: (d) => d.ssS ?? 5,
      set: (d, v) => (d.ssS = v),
    },
    {
      id: 'transferCsS',
      type: 'number',
      unit: 's',
      label: 'Duración del tono o la luz de prueba',
      hint: 'Para presentar un estímulo pavloviano mientras la rata evita (prueba de transferencia, fig. 9.15).',
      show: (d) => d.running === 'sidman',
      min: 5,
      max: 120,
      step: 5,
      get: (d) => d.transferCsS ?? 30,
      set: (d, v) => (d.transferCsS = v),
    },
    {
      id: 'box',
      type: 'select',
      label: 'Caja',
      hint: 'Una caja nueva no conserva el miedo de la anterior, pero sí lo que la rata aprendió sobre si puede controlar el choque.',
      options: () => ['A', 'B', 'C'].map((b) => [b, b]),
      get: (d) => d.box ?? 'A',
      set: (d, v) => (d.box = v),
    },
  ],
  trials: () => [
    {
      id: 'signaled',
      label: 'Ensayo con aviso (evitación)',
      hint: 'Enciende el aviso y, si la rata no responde a tiempo, llega el choque. Primero escapa y, tras varios ensayos, responde durante el aviso.',
      show: (d) => d.running === 'rest',
      build: (d, n) => aversiveTrials(d, n, 'signaled'),
    },
    {
      id: 'escape',
      label: 'Choque con escape',
      hint: 'El choque empieza sin aviso y termina cuando la rata responde. Sirve para enseñar a escapar y como prueba después de choques inescapables.',
      show: (d) => d.running === 'rest',
      build: (d, n) => aversiveTrials(d, n, 'escape'),
    },
    {
      id: 'inescapable',
      label: 'Choque inescapable',
      hint: 'Haga lo que haga, el choque dura lo mismo. Muchos seguidos producen desamparo: después casi no intenta escapar.',
      show: (d) => d.running === 'rest',
      build: (d, n) => aversiveTrials(d, n, 'inescapable'),
    },
    {
      id: 'pav-T+',
      label: 'Tono seguido de choque (sin palanca)',
      hint: 'Ensayo pavloviano: el tono se vuelve un EC+ que anuncia el choque. La palanca no está, así que la rata no puede hacer nada.',
      show: (d) => d.running === 'rest',
      build: (d, n) => pavlovianTrials(d, n, ['T'], true),
    },
    {
      id: 'pav-TL-',
      label: 'Tono y luz juntos, sin choque',
      hint: 'Si el tono solo va seguido de choque y con la luz nunca, la luz se vuelve un inhibidor condicionado (EC−): anuncia que no habrá choque.',
      show: (d) => d.running === 'rest',
      build: (d, n) => pavlovianTrials(d, n, ['T', 'L'], false),
    },
    {
      id: 'pav-L-',
      label: 'Luz sola, sin choque',
      hint: 'Presenta la luz sin nada después.',
      show: (d) => d.running === 'rest',
      build: (d, n) => pavlovianTrials(d, n, ['L'], false),
    },
    {
      id: 'probe-T',
      label: 'Prueba: tono mientras evita',
      hint: 'Con la evitación de Sidman en marcha, el tono que anunciaba choques hace que la rata responda más.',
      show: (d) => d.running === 'sidman',
      build: (d, n) => probeTrials(d, n, ['T']),
    },
    {
      id: 'probe-L',
      label: 'Prueba: luz mientras evita',
      hint: 'La luz que anunciaba que no habría choque hace que la rata responda menos.',
      show: (d) => d.running === 'sidman',
      build: (d, n) => probeTrials(d, n, ['L']),
    },
  ],
  count: (ph) => {
    if (ph.procedure === 'pavlovian') {
      const m = new Map<string, number>();
      for (const t of ph.pavlovianTrials ?? []) m.set(pavKey(t), (m.get(pavKey(t)) ?? 0) + t.count);
      return m;
    }
    if (ph.procedure === 'transfer') {
      const m = new Map<string, number>([['sidman', ph.durationS ?? 0]]);
      for (const t of ph.probes ?? []) m.set(probeKey(t.cues), (m.get(probeKey(t.cues)) ?? 0) + t.count);
      return m;
    }
    if (ph.procedure === 'sidman' || ph.procedure === 'rest' || ph.procedure === 'freeze-avoid' || ph.procedure === 'freeze-punish') return one(ph.procedure, ph.durationS ?? 0);
    return one(ph.procedure, ph.trials ?? 0);
  },
  remaining(step, done) {
    if (step.procedure === 'pavlovian') {
      const used = new Map(done);
      const rest: AversivePavlovianTrial[] = [];
      for (const t of step.pavlovianTrials ?? []) {
        const k = pavKey(t);
        const have = used.get(k) ?? 0;
        used.set(k, Math.max(0, have - t.count));
        const count = left(t.count, have);
        if (count > 0) rest.push({ ...t, count });
      }
      return rest.length > 0 ? { ...step, pavlovianTrials: rest } : null;
    }
    if (step.procedure === 'transfer') {
      const probes = (step.probes ?? []).map((t) => ({ ...t, count: left(t.count, done.get(probeKey(t.cues)) ?? 0) })).filter((t) => t.count > 0);
      const durationS = left(step.durationS ?? 0, done.get('sidman') ?? 0);
      const need = probes.reduce((a, t) => a + t.count, 0) * 3 * (step.csS ?? 30);
      if (durationS <= 0.5 && probes.length === 0) return null;
      return { ...step, durationS: Math.max(durationS, need, 1), probes };
    }
    const d = done.get(step.procedure) ?? 0;
    if (step.procedure === 'sidman' || step.procedure === 'rest' || step.procedure === 'freeze-avoid' || step.procedure === 'freeze-punish') {
      const durationS = left(step.durationS ?? 0, d);
      return durationS > 0.5 ? { ...step, durationS } : null;
    }
    const trials = left(step.trials ?? 0, d);
    return trials > 0 ? { ...step, trials } : null;
  },
  how(step) {
    const n = step.trials ?? 0;
    const every = `uno cada ${step.itiMeanS ?? 60} s más o menos`;
    if (step.procedure === 'signaled') {
      const what = step.avoidable === false ? (step.csTerminates === false ? ', sin que la respuesta apague el aviso ni evite el choque' : ', en que la respuesta apaga el aviso pero no evita el choque') : step.csTerminates === false ? ', en que la respuesta evita el choque pero no apaga el aviso' : '';
      return `${n} ensayos con aviso${what}, ${every}.`;
    }
    if (step.procedure === 'escape') return `${n} choques con escape, ${every}.`;
    if (step.procedure === 'inescapable') return `${n} choques inescapables, ${every}.`;
    if (step.procedure === 'sidman') return `Deja correr ${mins(step.durationS ?? 0)} con la evitación de Sidman en marcha.`;
    if (step.procedure === 'pavlovian') return `Sin palanca: ${(step.pavlovianTrials ?? []).map((t) => `${t.count} ensayos de ${cueName(t.cues)} ${t.shock ? 'seguidos de choque' : 'sin choque'}`).join(' y ')}, mezclados.`;
    if (step.procedure === 'transfer') return `Con la evitación de Sidman en marcha durante ${mins(step.durationS ?? 0)}, presenta ${(step.probes ?? []).map((t) => `${t.count} veces ${cueName(t.cues) === 'tono' ? 'el tono' : `la ${cueName(t.cues)}`}`).join(' y ')} con los botones de prueba.`;
    if (step.procedure === 'freeze-avoid') return `Deja correr ${mins(step.durationS ?? 0)} con «Congelarse evita el choque».`;
    if (step.procedure === 'freeze-punish') return `Deja correr ${mins(step.durationS ?? 0)} con «Congelarse se castiga».`;
    return `Deja a la rata en la caja ${mins(step.durationS ?? 0)}, sin choques.`;
  },
};

// --- Water bottle -----------------------------------------------------------------

export interface DrinkDraft extends DrinkPhaseDef {
  cues: string[];
  minutes: number;
  /** Optional bottles of the same day (figs. 6.2-6.3): a prime hours before, a distractor after the prime, a second bottle after the main one. */
  prime: string[] | null;
  primeH: number;
  distractor: string[] | null;
  distractorMin: number;
  second: string[] | null;
  secondMin: number;
}

/**
 * The main bottle of a day: the one after a wait of an hour or more (after a
 * prime), otherwise the first.
 */
export function mainDrinkIndex(ph: DrinkPhaseDef): number {
  const i = ph.drinks.findIndex((d, k) => k > 0 && (d.gapBeforeS ?? 0) >= 3600);
  return i < 0 ? 0 : i;
}

/** The bottles of one day, in order, from the bench's choices. */
export function drinksOfDraft(d: DrinkDraft): DrinkDef[] {
  const out: DrinkDef[] = [];
  const main: DrinkDef = { cues: d.cues, durationS: d.minutes * 60 };
  if (d.prime) {
    out.push({ cues: d.prime, durationS: 300 });
    let used = 300;
    if (d.distractor) {
      out.push({ cues: d.distractor, durationS: 300, gapBeforeS: d.distractorMin * 60 });
      used += d.distractorMin * 60 + 300;
    }
    main.gapBeforeS = Math.max(0, d.primeH * 3600 - used);
  }
  out.push(main);
  if (d.second) out.push({ cues: d.second, durationS: 300, gapBeforeS: d.secondMin * 60 });
  return out;
}

const cueOptions = (p: DrinkProtocol, none: string): [string, string][] => {
  const all: [string, string][] = [['-', none], ['', 'agua sola'], ...p.cues.map((c): [string, string] => [c.id, c.label])];
  return all;
};
const optionalCues = (v: string): string[] | null => (v === '-' ? null : v === '' ? [] : v.split('+'));
const optionalValue = (cues: string[] | null): string => (cues === null ? '-' : cues.join('+'));

const drink: Procedure<DrinkDraft, DrinkPhaseDef, DrinkProtocol> = {
  id: 'bebedero',
  title: 'Bebedero: aversión al sabor',
  blurb: 'Cada día la rata bebe de una botella. Decide qué lleva el agua, y si después viene malestar o un choque y con cuánta demora.',
  template: 'garcia-koelling',
  matches: isDrink,
  draft(ph) {
    const { outcome, ...rest } = ph;
    const m = mainDrinkIndex(ph);
    const main = ph.drinks[m];
    const prime = m > 0 ? ph.drinks[0] : undefined;
    const distractor = m > 1 ? ph.drinks[1] : undefined;
    const second = ph.drinks[m + 1];
    const startOf = (i: number) => ph.drinks.slice(0, i + 1).reduce((t, d, k) => t + (k > 0 ? (d.gapBeforeS ?? ph.gapS ?? 0) : 0) + (k < i ? d.durationS : 0), 0);
    return {
      ...rest,
      ...(outcome ? { outcome } : {}),
      cues: [...(main?.cues ?? [])],
      minutes: (main?.durationS ?? 600) / 60,
      prime: prime ? [...prime.cues] : null,
      primeH: prime ? startOf(m) / 3600 : 4,
      distractor: distractor ? [...distractor.cues] : null,
      distractorMin: distractor ? (distractor.gapBeforeS ?? ph.gapS ?? 0) / 60 : 10,
      second: second ? [...second.cues] : null,
      secondMin: second ? (second.gapBeforeS ?? ph.gapS ?? 0) / 60 : 15,
    };
  },
  controls: [
    {
      id: 'cues',
      type: 'select',
      label: 'Qué lleva el agua',
      hint: 'El sabor se asocia con el malestar, y la luz con el clic se asocian con el choque; las combinaciones cruzadas casi no se aprenden (preparación). El agua sola sirve de comparación.',
      options: (p) => {
        const all: [string, string][] = [['', 'agua sola'], ...p.cues.map((c): [string, string] => [c.id, c.label])];
        if (p.cues.length > 1) all.push([p.cues.map((c) => c.id).join('+'), p.cues.map((c) => c.label).join(' + ')]);
        return all;
      },
      get: (d) => d.cues.join('+'),
      set: (d, v) => (d.cues = v === '' ? [] : v.split('+')),
    },
    {
      id: 'minutes',
      type: 'number',
      unit: 'min',
      label: 'Tiempo con la botella',
      hint: 'Más tiempo da una medida más estable de cuánto bebe. No cambia cuánto aprende en ese ensayo.',
      min: 1,
      max: 30,
      step: 1,
      get: (d) => d.minutes,
      set: (d, v) => (d.minutes = v),
    },
    {
      id: 'second',
      type: 'select',
      label: 'Segunda botella el mismo día',
      hint: 'Un segundo sabor entre la primera botella y el malestar saca a la primera de la memoria y la aversión a ella es menor (interferencia, fig. 6.2). Con agua sola no interfiere.',
      options: (p) => cueOptions(p, 'ninguna'),
      get: (d) => optionalValue(d.second),
      set: (d, v) => (d.second = optionalCues(v)),
    },
    {
      id: 'secondMin',
      type: 'number',
      unit: 'min',
      label: 'Minutos entre la primera botella y la segunda',
      hint: 'La demora del malestar se cuenta desde el final de la última botella.',
      show: (d) => d.second !== null,
      min: 0,
      max: 600,
      step: 5,
      get: (d) => d.secondMin,
      set: (d, v) => (d.secondMin = v),
    },
    {
      id: 'prime',
      type: 'select',
      label: 'Botella de preparación horas antes',
      hint: 'Probar el mismo sabor unas horas antes lo deja en la memoria de corto plazo: ya no es sorpresivo y se aprende menos sobre él ("seguridad aprendida", fig. 6.3).',
      options: (p) => cueOptions(p, 'ninguna'),
      get: (d) => optionalValue(d.prime),
      set: (d, v) => (d.prime = optionalCues(v)),
    },
    {
      id: 'primeH',
      type: 'number',
      unit: 'h',
      label: 'Horas entre la preparación y la botella principal',
      hint: 'Best y sus colegas dejaron 4 horas. Con muchas horas la preparación ya se olvidó y no tiene efecto.',
      show: (d) => d.prime !== null,
      min: 0.5,
      max: 24,
      step: 0.5,
      get: (d) => d.primeH,
      set: (d, v) => (d.primeH = v),
    },
    {
      id: 'distractor',
      type: 'select',
      label: 'Sabor distractor después de la preparación',
      hint: 'Un sabor nuevo justo después de la preparación la saca de la memoria y el sabor vuelve a ser sorpresivo (grupo 3 de la fig. 6.3).',
      show: (d) => d.prime !== null,
      options: (p) => cueOptions(p, 'ninguno'),
      get: (d) => optionalValue(d.distractor),
      set: (d, v) => (d.distractor = optionalCues(v)),
    },
    {
      id: 'distractorMin',
      type: 'number',
      unit: 'min',
      label: 'Minutos entre la preparación y el distractor',
      hint: 'Poco después de la preparación, como en el experimento.',
      show: (d) => d.prime !== null && d.distractor !== null,
      min: 0,
      max: 120,
      step: 5,
      get: (d) => d.distractorMin,
      set: (d, v) => (d.distractorMin = v),
    },
    {
      id: 'outcome',
      type: 'select',
      label: 'Después de beber',
      hint: 'Con malestar, la rata bebe menos de ese sabor desde el primer ensayo. Con choque, evita la luz y el clic. Sin nada, la aversión se va extinguiendo.',
      options: () => [
        ['', 'nada'],
        ['illness', 'malestar'],
        ['shock', 'choque'],
      ],
      get: (d) => d.outcome ?? '',
      set: (d, v) => {
        if (v === 'illness' || v === 'shock') d.outcome = v;
        else delete d.outcome;
      },
    },
    {
      id: 'delay',
      type: 'number',
      unit: 'h',
      label: 'Demora del malestar',
      hint: 'La aversión al sabor tolera horas de demora: con una hora casi no se pierde nada y con 12 horas queda más o menos la mitad. Ningún otro condicionamiento soporta tanto.',
      show: (d) => d.outcome === 'illness',
      min: 0,
      max: 48,
      step: 0.5,
      get: (d) => (d.delayS ?? 0) / 3600,
      set: (d, v) => (d.delayS = v * 3600),
    },
    {
      id: 'rest',
      type: 'number',
      unit: 'días',
      label: 'Descanso antes de la próxima botella',
      hint: 'Días de más en la jaula hogar, además del día que separa los ensayos. Tras una extinción, un descanso largo hace reaparecer parte de la aversión (recuperación espontánea). Vuelve a 0 después de usarlo.',
      min: 0,
      max: 60,
      step: 1,
      get: (d) => d.restDaysBefore ?? 0,
      set: (d, v) => (d.restDaysBefore = v),
    },
  ],
  trials: () => [
    {
      id: 'drink',
      label: 'Poner la botella',
      hint: 'La rata bebe durante el tiempo indicado y luego recibe la consecuencia elegida. Entre una botella y la siguiente pasa un día.',
      build: (d, n) => {
        const { cues: _c, minutes: _m, prime: _p, primeH: _ph, distractor: _d, distractorMin: _dm, second: _s, secondMin: _sm, restDaysBefore, gapS: _g, ...ph } = d;
        return [{ ...ph, trials: n, drinks: drinksOfDraft(d), ...(restDaysBefore ? { restDaysBefore } : {}) }];
      },
    },
  ],
  count: (ph) => {
    const m = new Map<string, number>();
    for (const d of ph.drinks) m.set(d.cues.join('+'), (m.get(d.cues.join('+')) ?? 0) + ph.trials);
    return m;
  },
  remaining(step, done) {
    const lefts = step.drinks.map((d) => left(step.trials, done.get(d.cues.join('+')) ?? 0));
    const trials = Math.max(...lefts);
    if (trials === 0) return null;
    const { restDaysBefore, ...ph } = step;
    return { ...ph, trials, drinks: step.drinks.filter((_, i) => lefts[i] === trials), ...(restDaysBefore && done.size === 0 ? { restDaysBefore } : {}) };
  },
  how(step, p) {
    const names = (cues: string[]) => (cues.length === 0 ? 'agua sola' : cues.map((id) => p.cues.find((c) => c.id === id)?.label ?? id).join(' + '));
    const after = step.outcome === 'shock' ? ', con choque' : step.outcome === 'illness' ? `, con malestar ${step.delayS ? `${mins(step.delayS)} después` : 'enseguida'}` : '';
    const wait = (d: DrinkDef, i: number) => (i > 0 && (d.gapBeforeS ?? 0) > 0 ? `${mins(d.gapBeforeS as number)} después, ` : '');
    return `${step.drinks.map((d, i) => `${wait(d, i)}${step.trials} × ${names(d.cues)} (${mins(d.durationS)})`).join(' y ')}${after}.${step.restDaysBefore ? ` Antes, ${step.restDaysBefore} días de descanso.` : ''}`;
  },
};

// --- Habituation ----------------------------------------------------------------

export interface HabituationDraft extends HabituationPhaseDef {
  restHours: number;
}

const habituation: Procedure<HabituationDraft, HabituationPhaseDef, HabituationProtocol> = {
  id: 'habituacion',
  title: 'Habituación y sensibilización',
  blurb: 'Presenta tú mismo el estímulo, una y otra vez, y mira si la rata todavía se sobresalta. El reloj importa: el ritmo con que lo repites decide cuánto se habitúa y cuánto le dura.',
  template: 'habituacion-especificidad',
  matches: isHabituation,
  draft: (ph) => ({ ...ph, restHours: 0 }),
  controls: [
    {
      id: 'isiS',
      type: 'number',
      unit: 's',
      label: 'Intervalo, si das varios',
      hint: 'Tiempo entre un estímulo y el siguiente al pedir más de uno. Seguidos (pocos segundos) la respuesta cae más rápido, pero se recupera; espaciados cae menos y dura más (habituación a largo plazo).',
      min: 1.5,
      max: 600,
      step: 0.5,
      get: (d) => d.isiS,
      set: (d, v) => (d.isiS = v),
    },
    {
      id: 'rest',
      type: 'number',
      unit: 'h',
      label: 'Descanso en la jaula hogar',
      hint: 'Horas que pasan antes del próximo estímulo. La habituación a corto plazo desaparece en minutos y la respuesta reaparece (recuperación espontánea); la de largo plazo tarda días en perderse. Vuelve a 0 después de usarlo.',
      min: 0,
      max: 720,
      step: 1,
      get: (d) => d.restHours,
      set: (d, v) => (d.restHours = v),
    },
  ],
  trials: (p) =>
    p.stimuli.map((s) => ({
      id: s.id,
      label: `Presentar ${s.label.toLowerCase()}`,
      hint: `${s.intensity > 1 ? 'Es intenso: además de habituar, sensibiliza, y las primeras respuestas pueden aumentar.' : 'La respuesta baja con la repetición.'} La habituación es propia de cada estímulo: si cambias a otro, la respuesta vuelve.`,
      build: (d, n, idleS) => {
        const { restHours, ...ph } = d;
        return [{ ...ph, stimulus: s.id, count: n, isiS: n > 1 ? d.isiS : 1.5, restBeforeS: idleS + restHours * 3600 }];
      },
    })),
  count: (ph) => one(ph.stimulus, ph.count),
  remaining(step, done) {
    const count = left(step.count, done.get(step.stimulus) ?? 0);
    const { restBeforeS, ...ph } = step;
    return count > 0 ? { ...ph, count, ...(restBeforeS && done.size === 0 ? { restBeforeS } : {}) } : null;
  },
  how(step, p) {
    const name = p.stimuli.find((s) => s.id === step.stimulus)?.label.toLowerCase() ?? step.stimulus;
    return `${step.count} presentaciones de ${name}, una cada ${step.isiS} s.${step.restBeforeS ? ` Antes, ${step.restBeforeS >= 5400 ? `${round(step.restBeforeS / 3600)} h` : mins(step.restBeforeS)} de descanso.` : ''}`;
  },
};

// --- Key colours --------------------------------------------------------------

export interface KeyDraft extends KeyPhaseDef {
  reinforced: boolean;
  versus: string;
}

const keyId = (c: { stimulus: string; versus?: string }) => `${c.stimulus}${c.versus ? `|${c.versus}` : ''}`;

const generalization: Procedure<KeyDraft, KeyPhaseDef, GeneralizationProtocol> = {
  id: 'tecla',
  title: 'Paloma y tecla: generalización y discriminación',
  blurb: 'Ilumina la tecla con el estímulo que quieras, con comida o sin ella. Entrena con unos y prueba con los demás para dibujar el gradiente de generalización.',
  template: 'generalizacion-color',
  matches: isGeneralization,
  draft: (ph) => ({ ...structuredClone(ph), reinforced: ph.components.some((c) => c.reinforced), versus: '' }),
  controls: [
    {
      id: 'reinforced',
      type: 'check',
      label: 'Picar da comida',
      hint: 'Marcada, el estímulo es S+: picotear da grano de vez en cuando y la paloma pica cada vez más. Sin marcar, es S−: pierde fuerza y, si se parece al S+, empuja el máximo del gradiente hacia el lado contrario.',
      show: (d) => d.learning && d.versus === '',
      get: (d) => d.reinforced,
      set: (d, v) => (d.reinforced = v),
    },
    {
      id: 'learning',
      type: 'check',
      label: 'La paloma aprende (entrenamiento)',
      hint: 'Sin marcar es una prueba en extinción: se mide cuánto pica a cada estímulo sin que lo aprendido cambie. Úsala para el gradiente.',
      get: (d) => d.learning,
      set: (d, v) => {
        d.learning = v;
        if (!v) d.reinforced = false;
      },
    },
    {
      id: 'componentS',
      type: 'number',
      unit: 's',
      label: 'Tiempo que la tecla sigue encendida',
      hint: 'Más tiempo da una medida más estable de los picotazos. Cada encendido cuenta como un ensayo de aprendizaje, dure lo que dure.',
      min: 5,
      max: 120,
      step: 5,
      get: (d) => d.componentS,
      set: (d, v) => (d.componentS = v),
    },
    {
      id: 'versus',
      type: 'select',
      label: 'Segunda tecla, para que elija',
      hint: 'Enciende dos teclas a la vez, sin comida, y la paloma pica la que tiene más valor neto. Con esto se prueba la transposición.',
      show: (d) => !d.learning,
      options: (p) => [['', 'ninguna'], ...p.stimuli.map((s): [string, string] => [s.id, s.label])],
      get: (d) => d.versus,
      set: (d, v) => (d.versus = v),
    },
  ],
  trials: (p) =>
    p.stimuli.map((s) => ({
      id: s.id,
      label: s.label,
      hint: `Enciende «${s.label}» el tiempo indicado, con las opciones que hayas marcado.`,
      show: (d) => d.versus !== s.id,
      build: ({ reinforced, versus, ...d }, n) => [
        { ...d, components: [versus && !d.learning ? { stimulus: s.id, versus, reinforced: false, count: n } : { stimulus: s.id, reinforced: reinforced && d.learning, count: n }] },
      ],
    })),
  count(ph) {
    const m = new Map<string, number>();
    for (const c of ph.components) m.set(keyId(c), (m.get(keyId(c)) ?? 0) + c.count);
    return m;
  },
  remaining(step, done) {
    const components = step.components.map((c) => ({ ...c, count: left(c.count, done.get(keyId(c)) ?? 0) })).filter((c) => c.count > 0);
    return components.length > 0 ? { ...step, components } : null;
  },
  how(step, p) {
    const name = (id: string) => p.stimuli.find((s) => s.id === id)?.label ?? id;
    return `${step.components.map((c) => `${c.count} × ${name(c.stimulus)}${c.versus ? ` frente a ${name(c.versus)}` : c.reinforced ? ' con comida' : ' sin comida'}`).join(', ')}. ${step.componentS} s cada vez, en orden mezclado.`;
  },
};

// --- Matching to sample ----------------------------------------------------------

const dmts: Procedure<DmtsPhaseDef, DmtsPhaseDef, DmtsProtocol> = {
  id: 'memoria',
  title: 'Paloma e igualación a la muestra',
  blurb: 'La paloma ve un color, espera y debe elegir el mismo entre dos. Cambia la demora, el tiempo de estudio y el descanso entre ensayos, y mira cuánto recuerda.',
  template: 'igualacion-demorada',
  matches: isDmts,
  draft: (ph) => ({ ...ph, delaysS: [ph.delaysS[0] ?? 0] }),
  controls: [
    {
      id: 'delay',
      type: 'number',
      unit: 's',
      label: 'Demora',
      hint: 'Tiempo entre la muestra y la elección. La memoria se pierde en segundos: a más demora, más errores, hasta acertar por azar (50 %).',
      min: 0,
      max: 30,
      step: 1,
      get: (d) => d.delaysS[0] ?? 0,
      set: (d, v) => (d.delaysS = [v]),
    },
    {
      id: 'pecks',
      type: 'number',
      label: 'Picotazos a la muestra',
      hint: 'Cuántas veces debe picar la muestra antes de que se apague. Más picotazos son más tiempo de estudio y mejor recuerdo.',
      min: 1,
      max: 40,
      step: 1,
      get: (d) => d.samplePecks,
      set: (d, v) => (d.samplePecks = v),
    },
    {
      id: 'sample',
      type: 'select',
      label: 'Color de la muestra',
      hint: 'Si repites el color del ensayo anterior, el recuerdo de aquel ayuda; si lo cambias enseguida, interfiere (interferencia proactiva).',
      options: () => [
        ['', 'al azar'],
        ['red', 'rojo'],
        ['green', 'verde'],
      ],
      get: (d) => d.sample ?? '',
      set: (d, v) => {
        if (v === 'red' || v === 'green') d.sample = v;
        else delete d.sample;
      },
    },
    {
      id: 'iti',
      type: 'number',
      unit: 's',
      label: 'Intervalo, si das varios',
      hint: 'Descanso entre ensayos al pedir más de uno. Si los das de uno en uno, cuenta el tiempo que tú dejes pasar. Con descansos cortos el ensayo anterior interfiere más.',
      min: 1,
      max: 120,
      step: 1,
      get: (d) => d.itiS,
      set: (d, v) => (d.itiS = v),
    },
  ],
  trials: () => [
    {
      id: 'trial',
      label: 'Encender la muestra',
      hint: 'Empieza un ensayo: muestra, demora y elección entre los dos colores. Si acierta, come.',
      build: (d, n, idleS) => [{ ...d, trialsPerDelay: 1, itiS: Math.max(1, idleS) }, ...(n > 1 ? [{ ...d, trialsPerDelay: n - 1 }] : [])],
    },
  ],
  skipS: (idleS) => Math.max(0, idleS - 0.5),
  count: (ph) => new Map(ph.delaysS.map((d) => [String(d), ph.trialsPerDelay])),
  remaining(step, done) {
    const n = Math.max(...step.delaysS.map((d) => left(step.trialsPerDelay, done.get(String(d)) ?? 0)));
    const delaysS = step.delaysS.filter((d) => left(step.trialsPerDelay, done.get(String(d)) ?? 0) > 0);
    return n > 0 ? { ...step, trialsPerDelay: n, delaysS } : null;
  },
  how: (step) => `${step.trialsPerDelay} ensayos con cada demora (${step.delaysS.join(', ')} s) mezcladas, ${step.samplePecks} picotazos a la muestra y ${step.itiS} s entre ensayos.`,
};

// --- Timing ------------------------------------------------------------------------

export type TimingDraft = TimingPhaseDef & { testS?: number };

const HAND_TIMING_ITI_S = 5;
const byHand = (d: TimingDraft, n: number) => {
  const { testS: _t, ...ph } = d;
  return { ...ph, trials: n, itiMeanS: n > 1 ? d.itiMeanS : HAND_TIMING_ITI_S };
};
const isPeak = (p: AnyProtocol) => isTiming(p) && p.phases[0]?.task === 'peak';

const timingCount = (ph: TimingPhaseDef) => one(ph.task === 'bisection' && ph.testDurationsS ? 'test' : ph.task === 'peak' && ph.probeFraction === 1 ? 'probe' : 'train', ph.trials);
const timingRemaining = (step: TimingPhaseDef, done: Map<string, number>) => {
  const trials = left(step.trials, [...done.values()].reduce((a, b) => a + b, 0));
  return trials > 0 ? { ...step, trials } : null;
};

const peak: Procedure<TimingDraft, TimingPhaseDef, TimingProtocol> = {
  id: 'pico',
  title: 'Estimar el tiempo: procedimiento de pico',
  blurb: 'La luz se enciende y la primera presión después de cierto tiempo da comida. En los ensayos vacíos la luz sigue y no hay comida: ahí se ve a qué hora la espera la rata.',
  template: 'procedimiento-pico',
  matches: isPeak,
  draft: (ph) => ({ ...ph }),
  controls: [
    {
      id: 'interval',
      type: 'number',
      unit: 's',
      label: 'La comida llega a los',
      hint: 'La rata aprende este tiempo y presiona más alrededor de él. Con un tiempo más largo el pico se corre a la derecha y se ensancha en la misma proporción (propiedad escalar).',
      min: 5,
      max: 120,
      step: 5,
      get: (d) => (d.task === 'peak' ? d.intervalS : 0),
      set: (d, v) => d.task === 'peak' && (d.intervalS = v),
    },
    {
      id: 'iti',
      type: 'number',
      unit: 's',
      label: 'Intervalo, si das varios',
      hint: 'Tiempo a oscuras entre ensayos. Separa un ensayo del siguiente; no cambia la hora que la rata aprende.',
      min: 5,
      max: 120,
      step: 5,
      get: (d) => d.itiMeanS,
      set: (d, v) => (d.itiMeanS = v),
    },
  ],
  trials: () => [
    {
      id: 'food',
      label: 'Encender la luz, con comida',
      hint: 'Ensayo normal. Da muchos antes de probar: la rata necesita decenas para aprender la hora.',
      build: (d, n) => [{ ...byHand(d, n), ...(d.task === 'peak' ? { probeFraction: 0 } : {}) } as TimingPhaseDef],
    },
    {
      id: 'probe',
      label: 'Encender la luz, ensayo vacío',
      hint: 'La luz dura varias veces más y no hay comida. La curva de presiones sube hasta la hora aprendida y luego baja.',
      build: (d, n) => [{ ...byHand(d, n), ...(d.task === 'peak' ? { probeFraction: 1 } : {}) } as TimingPhaseDef],
    },
  ],
  count: timingCount,
  remaining: timingRemaining,
  how: (step) => (step.task === 'peak' ? `${step.trials} ensayos de ${step.intervalS} s; uno de cada ${Math.round(1 / Math.max(0.01, step.probeFraction))} vacío, sin comida.` : ''),
};

const bisection: Procedure<TimingDraft, TimingPhaseDef, TimingProtocol> = {
  id: 'biseccion',
  title: 'Estimar el tiempo: señal corta o larga',
  blurb: 'La rata aprende a presionar una palanca tras una señal corta y la otra tras una larga. Luego prueba con duraciones intermedias y busca la que le parece justo en el medio.',
  template: 'biseccion-temporal',
  matches: (p) => isTiming(p) && !isPeak(p),
  draft: (ph) => ({ ...ph, testS: ph.task === 'bisection' ? round(Math.sqrt(ph.shortS * ph.longS)) : 8 }),
  controls: [
    {
      id: 'short',
      type: 'number',
      unit: 's',
      label: 'Señal corta',
      hint: 'Después de esta señal, la palanca izquierda da comida. Cuanto más cerca está de la larga, más se confunden.',
      min: 1,
      max: 60,
      step: 1,
      get: (d) => (d.task === 'bisection' ? d.shortS : 0),
      set: (d, v) => d.task === 'bisection' && v < d.longS && (d.shortS = v),
    },
    {
      id: 'long',
      type: 'number',
      unit: 's',
      label: 'Señal larga',
      hint: 'Después de esta, la derecha. El punto medio de la rata no es el promedio, sino la media geométrica: entre 4 y 16 s, 8 s.',
      min: 2,
      max: 120,
      step: 1,
      get: (d) => (d.task === 'bisection' ? d.longS : 0),
      set: (d, v) => d.task === 'bisection' && v > d.shortS && (d.longS = v),
    },
    {
      id: 'test',
      type: 'number',
      unit: 's',
      label: 'Señal de prueba',
      hint: 'Duración intermedia que se presenta sin comida. Mira qué palanca elige: cerca del punto medio reparte sus elecciones por igual.',
      min: 1,
      max: 120,
      step: 0.5,
      get: (d) => d.testS ?? 8,
      set: (d, v) => (d.testS = v),
    },
  ],
  trials: () => [
    ...(['short', 'long'] as const).map((which) => ({
      id: which,
      label: which === 'short' ? 'Dar la señal corta' : 'Dar la señal larga',
      hint: 'Ensayo de entrenamiento: si elige la palanca que corresponde, come. Mezcla cortas y largas.',
      build: (d: TimingDraft, n: number): TimingPhaseDef[] => {
        if (d.task !== 'bisection') return [];
        const { testDurationsS: _a, testFraction: _b, ...ph } = byHand(d, n) as TimingPhaseDef & { task: 'bisection' };
        return [{ ...ph, trainDurationS: which === 'short' ? d.shortS : d.longS }];
      },
    })),
    {
      id: 'test',
      label: 'Dar la señal de prueba',
      hint: 'Sin comida, haga lo que haga: solo mide la elección. Repite varias veces cada duración.',
      build: (d, n) => (d.task === 'bisection' ? [{ ...(byHand(d, n) as TimingPhaseDef & { task: 'bisection' }), testDurationsS: [d.testS ?? 8], testFraction: 1 }] : []),
    },
  ],
  count: timingCount,
  remaining: timingRemaining,
  how: (step) =>
    step.task !== 'bisection'
      ? ''
      : step.testDurationsS
        ? `${step.trials} ensayos: ${step.testFraction === undefined ? 'algunos' : `el ${Math.round(100 * step.testFraction)} %`} con señales de prueba de ${step.testDurationsS.join(', ')} s y el resto cortas o largas.`
        : `${step.trials} ensayos, mitad con la señal de ${step.shortS} s y mitad con la de ${step.longS} s.`,
};

// --- Periodic food ----------------------------------------------------------------

const periodic: Procedure<PeriodicPhaseDef, PeriodicPhaseDef, PeriodicProtocol> = {
  id: 'comida-periodica',
  title: 'Comida periódica: conducta supersticiosa',
  blurb: 'La comida llega sola, haga lo que haga la rata. Mira cómo se organiza su conducta entre una bolita y otra: bebe, corre en la rueda y, al final, busca en el comedero.',
  template: 'supersticion',
  matches: isPeriodic,
  draft: (ph) => ({ ...ph }),
  live: (d) => ({ ...d, durationS: LIVE_PHASE_S }),
  controls: [
    {
      id: 'schedule',
      type: 'select',
      label: 'La comida llega',
      hint: 'A tiempo fijo la rata aprende cuándo toca y reparte sus actividades en el intervalo. A tiempo variable no puede anticiparla y busca en el comedero todo el tiempo por igual.',
      options: () => [
        ['FT', 'a tiempo fijo'],
        ['VT', 'a tiempo variable'],
      ],
      get: (d) => d.schedule,
      set: (d, v) => (d.schedule = v === 'VT' ? 'VT' : 'FT'),
    },
    {
      id: 'interval',
      type: 'number',
      unit: 's',
      label: 'Una bolita cada',
      hint: 'Con intervalos más largos hay más tiempo para beber y correr entre comidas; con muy cortos la rata casi no se aparta del comedero.',
      min: 5,
      max: 180,
      step: 1,
      get: (d) => d.intervalS,
      set: (d, v) => (d.intervalS = v),
    },
  ],
  trials: () => [],
  count: (ph) => one(TIME, ph.durationS),
  remaining(step, done) {
    const durationS = timed(step.durationS, done);
    return durationS > 0 ? { ...step, durationS } : null;
  },
  how: (step) => `Deja correr ${mins(step.durationS)}, con una bolita cada ${step.intervalS} s${step.schedule === 'VT' ? ' en promedio' : ''}.`,
};

// --- Two commodities --------------------------------------------------------------

const economy: Procedure<EconomyPhaseDef, EconomyPhaseDef, EconomyProtocol> = {
  id: 'economia',
  title: 'Economía: dos reforzadores con precio',
  blurb: 'Cada palanca vende un producto y el precio son presiones. Cambia los precios de un día a otro y mira si la rata sustituye un producto por el otro o los pide juntos.',
  template: 'sustitutos-complementos',
  matches: isEconomy,
  draft: (ph) => structuredClone(ph),
  controls: ([0, 1] as const).map(
    (side): Control<EconomyPhaseDef, EconomyProtocol> => ({
      id: `price${side}`,
      type: 'number',
      label: `Precio ${side === 0 ? 'de la izquierda (A)' : 'de la derecha (B)'}, en presiones`,
      hint: 'Al subir el precio de A se consume menos de A. Lo que pasa con B dice cómo se relacionan: si son sustitutos, B sube; si son complementos, B baja también; si son independientes, no cambia.',
      min: 1,
      max: 200,
      step: 1,
      get: (d) => d.prices[side],
      set: (d, v) => (d.prices = side === 0 ? [Math.round(v), d.prices[1]] : [d.prices[0], Math.round(v)]),
    }),
  ),
  trials: () => [
    {
      id: 'day',
      label: 'Empezar un día (1 h)',
      hint: 'La rata trabaja una hora con esos precios. Al terminar se anota cuánto consumió de cada producto; entonces cambia un precio y empieza otro día.',
      build: (d, n) => Array.from({ length: n }, () => ({ ...d, durationS: 3600, name: `Día con A a RF ${d.prices[0]} y B a RF ${d.prices[1]}` })),
    },
  ],
  count: () => one('day', 1),
  remaining: (step, done) => (done.has('day') ? null : step),
  how: (step) => `Un día con A a ${step.prices[0]} y B a ${step.prices[1]} presiones.`,
};

// --- Mazes (Tolman) -------------------------------------------------------------------

const MAZE_TRIALS = 'trials';

const maze: Procedure<MazePhaseDef, MazePhaseDef, MazeProtocol> = {
  id: 'laberinto',
  title: 'Laberintos y corredores',
  blurb: 'Pon a la rata en el laberinto, un ensayo cada vez. Con el de 14 unidades verás el aprendizaje latente; con la cruz, si aprende lugares o giros; con el radial, cómo recuerda los brazos que ya vació; con la piscina, cómo encuentra una plataforma escondida; con el corredor doble, la frustración.',
  template: 'aprendizaje-latente',
  matches: isMaze,
  draft: (ph) => structuredClone(ph),
  controls: [
    {
      id: 'reward',
      type: 'check',
      label: 'Comida en la meta',
      hint: 'Sin comida la rata igual aprende el camino, pero no lo muestra: no tiene motivo para llegar rápido. En cuanto encuentra comida, usa lo que ya sabía (aprendizaje latente, fig. 7.4).',
      show: (d, p) => d.rule === undefined && p.apparatus === 'multiT',
      get: (d) => d.reward ?? false,
      set: (d, v) => (d.reward = v),
    },
    {
      id: 'rule',
      type: 'select',
      label: 'La comida sigue a',
      hint: 'Un lugar: siempre en la misma meta, salga de donde salga (hay que girar distinto según la salida). Una respuesta: siempre al final del mismo giro, así que cambia de meta. Las ratas aprenden antes el lugar.',
      show: (d) => d.rule !== undefined,
      options: () => [
        ['place', 'un lugar (siempre la misma meta)'],
        ['response', 'una respuesta (siempre el mismo giro)'],
      ],
      get: (d) => d.rule ?? 'place',
      set: (d, v) => {
        d.rule = v as 'place' | 'response';
        if (v === 'place') d.goal ??= 'G1';
        else d.turn ??= 'left';
      },
    },
    {
      id: 'pause',
      type: 'select',
      label: 'Sacar a la rata a mitad del ensayo',
      hint: 'Tras unas cuantas elecciones, la rata sale del laberinto un rato y luego sigue. Cuantos más lugares tenga en la memoria en ese momento, más errores comete después: los mínimos están al principio y al final (Cook et al., 1985).',
      show: (_d, p) => p.apparatus === 'radial',
      options: (p) => [['', 'no'], ...Array.from({ length: p.params.arms - 1 }, (_, i): [string, string] => [String(i + 1), `tras la elección ${i + 1}`])],
      get: (d) => (d.pauseAfter === undefined ? '' : String(d.pauseAfter)),
      set: (d, v) => {
        if (v === '') {
          delete d.pauseAfter;
          delete d.cueChange;
        } else {
          d.pauseAfter = Number(v);
          d.pauseS ??= 60;
        }
      },
    },
    {
      id: 'pauseMin',
      type: 'number',
      unit: 'min',
      label: 'Duración de la pausa',
      hint: 'Más tiempo fuera, más lugares olvidados.',
      show: (d) => d.pauseAfter !== undefined,
      min: 0,
      max: 240,
      step: 1,
      get: (d) => (d.pauseS ?? 60) / 60,
      set: (d, v) => (d.pauseS = v * 60),
    },
    {
      id: 'cueChange',
      type: 'select',
      label: 'Mientras, los objetos de fuera',
      hint: 'Si giran todos juntos, la rata sigue a los objetos y no a los brazos. Si se mezclan, ya no reconoce ningún lugar y elige al azar (Suzuki et al., 1980).',
      show: (d) => d.pauseAfter !== undefined,
      options: () => [
        ['none', 'no cambian'],
        ['rotate', 'giran 180° (rotación)'],
        ['transpose', 'se mezclan (transposición)'],
      ],
      get: (d) => d.cueChange ?? 'none',
      set: (d, v) => (d.cueChange = v as 'none' | 'rotate' | 'transpose'),
    },
    {
      id: 'food1',
      type: 'select',
      label: 'Comida en la meta 1',
      hint: 'Si la rata aprendió a esperar comida en la meta 1 y no la encuentra, corre más rápido por el segundo corredor: la frustración activa la respuesta siguiente (Amsel y Roussel, 1952).',
      show: (_d, p) => p.apparatus === 'runway',
      options: () => [
        ['1', 'sí'],
        ['0', 'no'],
        ['0.5', 'en la mitad de los ensayos, al azar'],
      ],
      get: (d) => String(d.reward1Prob ?? 0),
      set: (d, v) => (d.reward1Prob = Number(v)),
    },
    {
      id: 'food2',
      type: 'check',
      label: 'Comida en la meta 2',
      hint: 'La meta del segundo corredor. Sin comida ahí, la rata deja de correr rápido por él.',
      show: (_d, p) => p.apparatus === 'runway',
      get: (d) => d.reward2 ?? true,
      set: (d, v) => (d.reward2 = v),
    },
    {
      id: 'poolStart',
      type: 'select',
      label: 'La rata sale de',
      hint: 'Si aprendió el lugar con las claves de la sala, llega directo a la plataforma aunque salga de un punto nuevo (Morris, 1981).',
      show: (_d, p) => p.apparatus === 'pool',
      options: () => [
        ['W', 'el oeste'],
        ['N', 'el norte'],
        ['E', 'el este'],
        ['S', 'el sur'],
        ['random', 'un punto al azar'],
        ['novel', 'un punto donde nunca salió'],
      ],
      get: (d) => d.start ?? 'random',
      set: (d, v) => (d.start = v as NonNullable<MazePhaseDef['start']>),
    },
    {
      id: 'platform',
      type: 'select',
      label: 'Plataforma escondida',
      hint: 'Muévela y la rata buscará primero donde estaba. Sin plataforma (prueba), mide cuánto tiempo nada en el cuadrante donde la aprendió.',
      show: (_d, p) => p.apparatus === 'pool',
      options: () => [
        ['NE', 'al noreste'],
        ['NW', 'al noroeste'],
        ['SE', 'al sureste'],
        ['SW', 'al suroeste'],
        ['none', 'ninguna (prueba de 60 s)'],
      ],
      get: (d) => d.platform ?? 'NE',
      set: (d, v) => {
        d.platform = v as NonNullable<MazePhaseDef['platform']>;
        if (v === 'none') d.beacon = false;
      },
    },
    {
      id: 'beacon',
      type: 'check',
      label: 'Faro junto a la plataforma',
      hint: 'Un palo que sale del agua y marca la plataforma. Si la rata ya lo aprendió, casi no aprende las claves de la sala (bloqueo, Roberts y Pearce, 1999).',
      show: (d, p) => p.apparatus === 'pool' && d.platform !== 'none',
      get: (d) => d.beacon ?? false,
      set: (d, v) => (d.beacon = v),
    },
    {
      id: 'room',
      type: 'check',
      label: 'Sala a la vista (cortina abierta)',
      hint: 'Con la cortina cerrada, la rata no ve las claves de la sala y no puede aprender dónde está la plataforma respecto a ellas.',
      show: (_d, p) => p.apparatus === 'pool',
      get: (d) => d.room ?? true,
      set: (d, v) => (d.room = v),
    },
    {
      id: 'goal',
      type: 'select',
      label: 'Meta con comida',
      hint: 'Cambiar la meta a mitad del entrenamiento es una inversión: la rata tiene que desaprender el lugar anterior.',
      show: (d) => d.rule === 'place',
      options: () => [
        ['G1', 'G1 (oeste)'],
        ['G2', 'G2 (este)'],
      ],
      get: (d) => d.goal ?? 'G1',
      set: (d, v) => (d.goal = v as 'G1' | 'G2'),
    },
    {
      id: 'turn',
      type: 'select',
      label: 'Giro con comida',
      hint: 'La rata sale desde el sur y desde el norte en ensayos alternados.',
      show: (d) => d.rule === 'response',
      options: () => [
        ['left', 'a la izquierda'],
        ['right', 'a la derecha'],
      ],
      get: (d) => d.turn ?? 'left',
      set: (d, v) => (d.turn = v as 'left' | 'right'),
    },
  ],
  trials: (p) => [
    {
      id: 'run',
      label: p.apparatus === 'pool' ? 'Poner a la rata en el agua' : p.apparatus === 'runway' ? 'Poner a la rata en el corredor' : 'Poner a la rata en el laberinto',
      hint: p.apparatus === 'pool' ? 'Un ensayo: la rata nada hasta la plataforma (si en 60 s no la encuentra, se la lleva hasta ella). Entre un ensayo y otro está fuera de la piscina.' : 'Un ensayo: la rata sale y recorre el laberinto hasta la meta. Entre un ensayo y otro está fuera del laberinto.',
      build: (d, n) => [{ ...d, trials: n }],
    },
  ],
  merge: (last, next) => (JSON.stringify({ ...last, trials: 0 }) === JSON.stringify({ ...next, trials: 0 }) ? { ...last, trials: last.trials + next.trials } : null),
  count: (ph) => one(MAZE_TRIALS, ph.trials),
  remaining(step, done) {
    const trials = left(step.trials, done.get(MAZE_TRIALS) ?? 0);
    return trials > 0 ? { ...step, trials } : null;
  },
  how(step, p) {
    if (p.apparatus === 'runway') {
      const f1 = (step.reward1Prob ?? 0) >= 1 ? 'siempre' : (step.reward1Prob ?? 0) <= 0 ? 'nunca' : `en el ${Math.round(100 * (step.reward1Prob ?? 0))} % de los ensayos`;
      return `${step.trials} ${step.trials === 1 ? 'ensayo' : 'ensayos'} con comida en la meta 1 ${f1} y ${step.reward2 === false ? 'sin' : 'con'} comida en la meta 2.`;
    }
    if (p.apparatus === 'pool') {
      const from = { W: 'el oeste', N: 'el norte', E: 'el este', S: 'el sur', random: 'puntos al azar', novel: 'un punto nuevo' }[step.start ?? 'random'];
      const plat = step.platform === 'none' ? 'sin plataforma' : `con la plataforma al ${{ NE: 'noreste', NW: 'noroeste', SE: 'sureste', SW: 'suroeste' }[step.platform ?? 'NE']}`;
      return `${step.trials} ${step.trials === 1 ? 'ensayo' : 'ensayos'} desde ${from}, ${plat}${step.beacon ? ', con faro' : ''}${step.room === false ? ', con la cortina cerrada' : ''}.`;
    }
    if (p.apparatus === 'radial') {
      const change = step.cueChange === 'rotate' ? ', girando los objetos 180°' : step.cueChange === 'transpose' ? ', mezclando los objetos' : '';
      return `${step.trials} ensayos${step.pauseAfter !== undefined ? ` con una pausa de ${mins(step.pauseS ?? 0)} tras la elección ${step.pauseAfter}${change}` : ''}.`;
    }
    if (p.apparatus === 'plus') return `${step.trials} ensayos con la comida ${step.rule === 'response' ? `siempre tras girar a la ${step.turn === 'right' ? 'derecha' : 'izquierda'}` : `siempre en ${step.goal}`}.`;
    return `${step.trials} ensayos ${step.reward ? 'con comida' : 'sin comida'} en la meta.`;
  },
};

// --- Behavioral regulation (Premack, minimum distance) ---------------------------------

export interface RegulationDraft extends RegulationPhaseDef {
  /** '' = free access (baseline). */
  link: '' | 'access' | 'forced';
  instrumental: RegulationActivity;
  contingent: RegulationActivity;
  requirement: number;
  amount: number;
  minutes: number;
}

const regulationActs = (): [string, string][] => REGULATION_ACTIVITIES.map((a) => [a, REGULATION_LABEL[a]]);

/** The session a regulation draft describes. */
export function regulationPhaseOf(d: RegulationDraft): RegulationPhaseDef {
  const unit = (a: RegulationActivity, n: number) => `${n} ${REGULATION_UNIT_NAME[a][n === 1 ? 0 : 1]}`;
  if (d.link === '') return { name: 'Acceso libre a todo', durationS: d.minutes * 60 };
  const c: RegulationContingency = { instrumental: d.instrumental, contingent: d.contingent, requirement: d.requirement, amount: d.amount, mode: d.link };
  const what = d.link === 'forced' ? `ponen en marcha la rueda motorizada durante ${d.amount} s` : `dan ${unit(d.contingent, d.amount)}`;
  return { name: `Contingencia: ${unit(d.instrumental, d.requirement)} ${what}`, durationS: d.minutes * 60, contingency: c };
}

const regulation: Procedure<RegulationDraft, RegulationPhaseDef, RegulationProtocol> = {
  id: 'regulacion',
  title: 'Regulación conductual: palanca, comedero, bebedero y rueda',
  blurb: 'Primero deja que la rata haga lo que quiera para conocer su punto de felicidad. Luego ata una actividad a otra y mira cuánto cambia la instrumental: refuerzo, castigo o nada.',
  template: 'premack-castigo',
  matches: isRegulation,
  draft: (ph) => {
    const c = ph.contingency;
    return {
      ...ph,
      link: c ? c.mode : '',
      instrumental: c?.instrumental ?? 'press',
      contingent: c?.contingent ?? 'drink',
      requirement: c?.requirement ?? 1,
      amount: c?.amount ?? 5,
      minutes: ph.durationS / 60,
    };
  },
  controls: [
    {
      id: 'link',
      type: 'select',
      label: 'Contingencia',
      hint: 'Sin contingencia se mide la línea base. Con acceso, la actividad contingente solo está disponible cuando la rata la gana. Obligada, el motor hace girar la rueda y la rata tiene que correr.',
      options: () => [
        ['', 'ninguna (acceso libre)'],
        ['access', 'acceso: la gana con la instrumental'],
        ['forced', 'obligada: la rueda motorizada'],
      ],
      get: (d) => d.link,
      set: (d, v) => {
        d.link = v as RegulationDraft['link'];
        if (d.link === 'forced') d.contingent = 'wheel';
      },
    },
    {
      id: 'instrumental',
      type: 'select',
      label: 'Actividad instrumental',
      hint: 'La que la rata tiene que hacer. Sube si la contingencia la deja por debajo de su nivel base en la contingente (privación de respuesta) y baja si la obliga a hacer más de lo que quiere (castigo).',
      show: (d) => d.link !== '',
      options: regulationActs,
      get: (d) => d.instrumental,
      set: (d, v) => (d.instrumental = v as RegulationActivity),
    },
    {
      id: 'requirement',
      type: 'number',
      label: 'Requisito (presiones, bolitas o segundos)',
      hint: 'Cuánto de la instrumental pide cada vez.',
      show: (d) => d.link !== '',
      min: 1,
      max: 600,
      step: 1,
      get: (d) => d.requirement,
      set: (d, v) => (d.requirement = Math.max(1, Math.round(v))),
    },
    {
      id: 'contingent',
      type: 'select',
      label: 'Actividad contingente',
      hint: 'La que se gana (o la que se impone). Según Premack refuerza si es más probable que la instrumental; según la privación de respuesta, si la contingencia la deja por debajo de su nivel base.',
      show: (d) => d.link === 'access',
      options: regulationActs,
      get: (d) => d.contingent,
      set: (d, v) => (d.contingent = v as RegulationActivity),
    },
    {
      id: 'amount',
      type: 'number',
      label: 'Cantidad (bolitas o segundos)',
      hint: 'Cuánto de la contingente da cada requisito cumplido.',
      show: (d) => d.link !== '',
      min: 1,
      max: 600,
      step: 1,
      get: (d) => d.amount,
      set: (d, v) => (d.amount = Math.max(1, Math.round(v))),
    },
    {
      id: 'minutes',
      type: 'number',
      unit: 'min',
      label: 'Duración de la sesión',
      hint: 'La rata reparte su tiempo en la sesión. Al terminar se anota cuánto hizo de cada actividad.',
      min: 1,
      max: 120,
      step: 1,
      get: (d) => d.minutes,
      set: (d, v) => (d.minutes = v),
    },
  ],
  trials: () => [
    {
      id: 'session',
      label: 'Empezar una sesión',
      hint: 'La rata pasa la sesión en la caja con esas reglas. Después compara lo que hizo con la línea base.',
      build: (d, n) => Array.from({ length: n }, () => regulationPhaseOf(d)),
    },
  ],
  count: () => one('session', 1),
  remaining: (step, done) => (done.has('session') ? null : step),
  how: (step) => {
    const c = step.contingency;
    if (!c) return `Una sesión de ${mins(step.durationS)} con acceso libre a todo.`;
    const unit = (a: RegulationActivity, n: number) => `${n} ${REGULATION_UNIT_NAME[a][n === 1 ? 0 : 1]}`;
    return `Una sesión de ${mins(step.durationS)}: ${unit(c.instrumental, c.requirement)} ${c.mode === 'forced' ? `ponen en marcha la rueda motorizada durante ${c.amount} s` : `dan ${unit(c.contingent, c.amount)}`}.`;
  },
};

// --- Pavlovian-instrumental transfer ----------------------------------------------

export interface PitDraft extends PitPhaseDef {
  levers: 'none' | 'food' | 'test';
  gapS: number;
}

const pitLive = (d: PitDraft, durationS: number): PitPhaseDef => {
  const base = { name: d.name, durationS, drive: d.drive ?? 1 };
  return d.levers === 'food' ? { ...base, kind: 'instrumental' } : { ...base, kind: d.levers === 'test' ? 'test' : 'pavlovian', cue: null };
};

const pit: Procedure<PitDraft, PitPhaseDef, PitProtocol> = {
  id: 'transferencia',
  title: 'Transferencia: señales que mueven la palanca',
  blurb: 'Empareja señales con comidas, enseña a la rata a trabajar por ellas con dos palancas y, en extinción, enciende cada señal para ver qué palanca anima.',
  template: 'pit-especifico-general',
  matches: isPit,
  draft: (ph) => ({ ...ph, levers: ph.kind === 'instrumental' ? 'food' : ph.kind === 'test' ? 'test' : 'none', gapS: 60 }),
  live: (d) => pitLive(d, LIVE_PHASE_S),
  controls: [
    {
      id: 'levers',
      type: 'select',
      label: 'Palancas',
      hint: 'Retiradas: cada señal trae su comida y la rata las asocia. Con comida: cada palanca da su propio alimento. En extinción: es la prueba; nada da comida y se ve el efecto puro de las señales.',
      options: () => [
        ['none', 'retiradas (señal y comida)'],
        ['food', 'con comida'],
        ['test', 'en extinción (prueba)'],
      ],
      get: (d) => d.levers,
      set: (d, v) => (d.levers = v as PitDraft['levers']),
    },
    {
      id: 'drive',
      type: 'number',
      label: 'Hambre',
      hint: 'Al saciar a la rata desaparece la transferencia general (la señal que anima cualquier palanca), pero la específica se mantiene: la señal sigue recordando su comida concreta.',
      min: 0,
      max: 2,
      step: 0.1,
      get: (d) => d.drive ?? 1,
      set: (d, v) => (d.drive = v),
    },
    {
      id: 'gap',
      type: 'number',
      unit: 's',
      label: 'Intervalo, si das varias',
      hint: 'Tiempo sin señal entre una y otra. En la prueba conviene que sea largo: las presiones de ese tiempo son la comparación.',
      min: 30,
      max: 300,
      step: 10,
      get: (d) => d.gapS,
      set: (d, v) => (d.gapS = v),
    },
  ],
  trials: (p) =>
    p.cues.map((c) => {
      const name = (p.stimuli.find((s) => s.id === c.stimulus)?.label ?? c.stimulus).toLowerCase();
      const outcome = p.outcomes[c.outcome] ?? '';
      return {
        id: c.stimulus,
        label: `Encender ${name} (${outcome})`,
        hint: `Dura ${p.params.csDurationS} s. Con las palancas retiradas trae ${outcome}. En la prueba, ${c.outcome < 2 ? 'anima sobre todo la palanca que da esa misma comida (transferencia específica)' : 'anima las dos palancas (transferencia general)'}.`,
        show: (d: PitDraft) => d.levers !== 'food',
        build: (d: PitDraft, n: number) => {
          const cue: PitPhaseDef = { name: d.name, kind: d.levers === 'test' ? 'test' : 'pavlovian', drive: d.drive ?? 1, cue: c.stimulus };
          return Array.from({ length: n }, (_, i) => (i === 0 ? [cue] : [pitLive(d, d.gapS), cue])).flat();
        },
      };
    }),
  count(ph, p) {
    if (ph.kind === 'instrumental') return one(TIME, ph.durationS ?? 0);
    if (ph.cue !== undefined) return ph.cue === null ? new Map() : one(ph.cue, 1);
    return new Map(p.cues.map((c) => [c.stimulus, ph.presentationsPerCue ?? 0]));
  },
  remaining(step, done, p) {
    if (step.kind === 'instrumental') {
      const durationS = timed(step.durationS, done);
      return durationS > 0 ? { ...step, durationS } : null;
    }
    const n = Math.max(...p.cues.map((c) => left(step.presentationsPerCue ?? 0, done.get(c.stimulus) ?? 0)));
    return n > 0 ? { ...step, presentationsPerCue: n } : null;
  },
  how: (step) => (step.kind === 'instrumental' ? `Deja correr ${mins(step.durationS ?? 0)} con las dos palancas dando comida.` : `Enciende cada señal ${step.presentationsPerCue} veces, mezcladas, con un minuto entre una y otra${step.kind === 'test' ? ', sin comida' : ''}.`),
};

// --- Categories -------------------------------------------------------------------

export interface CategoryDraft extends CategoryPhaseDef {
  fresh: boolean;
  exam: boolean;
}

const NEW_PICTURES = 12;

const category: Procedure<CategoryDraft, CategoryPhaseDef, CategoryProtocol> = {
  id: 'categorias',
  title: 'Paloma y categorías: autos, sillas, flores y gatos',
  blurb: 'Muestra una imagen de la categoría que quieras y mira qué tecla elige la paloma. Después prueba con imágenes que nunca vio.',
  template: 'categorizacion-palomas',
  group: 2,
  matches: isCategory,
  draft: (ph) => ({ ...ph, exam: !!ph.test, fresh: !!ph.test }),
  controls: [
    {
      id: 'exam',
      type: 'check',
      label: 'Es una prueba (sin comida ni aprendizaje)',
      hint: 'Sin marcar, acertar da comida y la paloma aprende un poco en cada ensayo. Marcada, solo mides lo que ya sabe.',
      get: (d) => d.exam,
      set: (d, v) => {
        d.exam = v;
        if (!v) d.fresh = false;
      },
    },
    {
      id: 'fresh',
      type: 'check',
      label: 'Imágenes nuevas',
      hint: 'Fotos que la paloma no vio nunca. Acertar con ellas muestra que aprendió la categoría y no solo las fotos; cuantas más fotos distintas viera en el entrenamiento, mejor le va.',
      show: (d) => d.exam,
      get: (d) => d.fresh,
      set: (d, v) => (d.fresh = v),
    },
  ],
  trials: () =>
    CATEGORY_NAMES.map((name, i) => ({
      id: String(i),
      label: `Mostrar: ${name}`,
      hint: 'La paloma pica la imagen y luego una de las cuatro teclas. Al principio elige al azar (25 % de aciertos); necesita cientos de ensayos, así que combina ensayos sueltos con bloques grandes.',
      build: (d, n) => {
        const { exam, fresh, test: _t, ...ph } = d;
        // Each session shows every picture once: as many sessions as the trials need.
        return [{ ...ph, sessions: Math.max(1, n), trialsPerPicture: 1, ...(exam ? { test: { newPictures: fresh ? NEW_PICTURES : 0 } } : {}), show: { category: i, trials: 1 } }];
      },
    })),
  count(ph, p) {
    const pics = p.picturesPerCategory + (ph.test?.newPictures ?? 0);
    return one('trial', ph.show ? ph.sessions * ph.show.trials : ph.sessions * ph.trialsPerPicture * pics * CATEGORY_NAMES.length);
  },
  remaining(step, done, p) {
    const perSession = step.trialsPerPicture * (p.picturesPerCategory + (step.test?.newPictures ?? 0)) * CATEGORY_NAMES.length;
    const sessions = Math.ceil(left(step.sessions, (done.get('trial') ?? 0) / perSession));
    return sessions > 0 ? { ...step, sessions } : null;
  },
  how(step, p) {
    const n = step.sessions * step.trialsPerPicture * (p.picturesPerCategory + (step.test?.newPictures ?? 0)) * CATEGORY_NAMES.length;
    return `${n} ensayos, mezclando las cuatro categorías${step.test ? ', con imágenes conocidas y nuevas, sin comida' : ''}. Son muchos: da algunos a mano y deja que el simulador complete el resto.`;
  },
};

/** Every procedure bench, in the order of the menu. */
export const PROCEDURES = [operant, choice, delayChoice, aversive, periodic, drink, habituation, economy, regulation, maze, pit, generalization, dmts, peak, bisection, category] as unknown as readonly Procedure[];

export function procedureFor(p: AnyProtocol): Procedure | null {
  return PROCEDURES.find((b) => b.matches(p)) ?? null;
}

/** Equipment changes so that a trial given by hand starts at once. */
export function readyForHand<P extends AnyProtocol>(p: P): P {
  if (isGeneralization(p)) return { ...p, params: { ...p.params, gapS: 1 } };
  if (isCategory(p)) return { ...p, params: { ...p.params, itiS: 1 } };
  return p;
}
