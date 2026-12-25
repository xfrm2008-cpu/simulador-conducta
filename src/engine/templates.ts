/**
 * Classic Pavlovian experiments as ready-made templates.
 *
 * Each template follows the design described in Bouton (2016), Learning and
 * Behavior (2nd ed.), and cites the pages/figures it recreates. Group-based
 * designs (experimental vs. control) are expressed as several protocols that
 * the UI runs side by side with the same seed.
 *
 * Numbers of trials and parameter values are illustrative choices that make
 * the model's qualitative prediction visible; they are not fitted to data.
 * See docs/parametros.md for the rationale of every default.
 */
import {
  DEFAULT_OPERANT_PARAMS,
  validateOperantProtocol,
  type OperantParams,
  type OperantPhaseDef,
  type OperantProtocol,
  type ScheduleDef,
} from './operantSession';
import { DEFAULT_SHAPING_PARAMS, validateShapingProtocol, type ShapingProtocol } from './shapingSession';
import { DEFAULT_CHOICE_PARAMS, validateChoiceProtocol, type ChoiceProtocol, type ChoicePhaseDef, type ChoiceSignal } from './choiceSession';
import {
  DEFAULT_DELAY_CHOICE_PARAMS,
  validateDelayChoiceProtocol,
  type DelayChoicePhaseDef,
  type DelayChoiceProtocol,
} from './delayChoiceSession';
import { DEFAULT_ATTENTION_RATE, DEFAULT_RETRIEVAL_PARAMS } from './associativeModel';
import {
  DEFAULT_HABITUATION_PARAMS,
  validateHabituationProtocol,
  type HabituationParams,
  type HabituationPhaseDef,
  type HabituationProtocol,
  type HabituationStimulusDef,
} from './habituationSession';
import { DEFAULT_MAZE_PARAMS, validateMazeProtocol, type MazePhaseDef, type MazeProtocol } from './mazeSession';
import { DEFAULT_REGULATION_PARAMS, validateRegulationProtocol, type RegulationContingency, type RegulationPhaseDef, type RegulationProtocol } from './regulationSession';
import { DEFAULT_DRINK_PARAMS, validateDrinkProtocol, type DrinkCueDef, type DrinkPhaseDef, type DrinkParams, type DrinkProtocol, type FlavorMemoryDef } from './drinkSession';
import { DEFAULT_DMTS_PARAMS, validateDmtsProtocol, type DmtsProtocol } from './dmtsSession';
import { DEFAULT_CATEGORY_PARAMS, validateCategoryProtocol, type CategoryProtocol } from './categorySession';
import { DEFAULT_GENERALIZATION_PARAMS, validateGeneralizationProtocol, type DimensionDef, type GeneralizationParams, type GeneralizationProtocol, type KeyElementDef, type KeyPhaseDef, type KeyStimulusDef } from './generalizationSession';
import { DEFAULT_ECONOMY_PARAMS, validateEconomyProtocol, type CommodityRelation, type EconomyProtocol } from './economySession';
import { DEFAULT_PIT_PARAMS, validatePitProtocol, type PitProtocol } from './pitSession';
import { DEFAULT_TIMING_PARAMS, validateTimingProtocol, type TimingPhaseDef, type TimingProtocol } from './timingSession';
import { DEFAULT_PERIODIC_PARAMS, validatePeriodicProtocol, type PeriodicProtocol } from './periodicSession';
import { AVOIDANCE_RESPONSE_PARAMS, DEFAULT_AVERSIVE_PARAMS, validateAversiveProtocol, type AversivePhaseDef, type AversiveProtocol, type AvoidanceResponse } from './avoidanceSession';
import { validateProtocol, type BehaviorSystemDef, type DelayTimingDef, type DrugDef, type SignTrackingDef, type GoalTrackingDef, type OperantBaselineDef, type PavlovianProtocol, type PhaseDef, type RetentionDef, type StimulusDef, type TrialTypeDef } from './protocol';

/** Any protocol a template group can run: Pavlovian (trial-based), free-operant, shaping or choice. */
export type AnyProtocol =
  | MazeProtocol
  | RegulationProtocol
  | PavlovianProtocol
  | OperantProtocol
  | ShapingProtocol
  | ChoiceProtocol
  | DelayChoiceProtocol
  | AversiveProtocol
  | PeriodicProtocol
  | HabituationProtocol
  | TimingProtocol
  | PitProtocol
  | EconomyProtocol
  | GeneralizationProtocol
  | DmtsProtocol
  | CategoryProtocol
  | DrinkProtocol;

export function isOperant(p: AnyProtocol): p is OperantProtocol {
  return (p as OperantProtocol).kind === 'operant';
}

export function isShaping(p: AnyProtocol): p is ShapingProtocol {
  return (p as ShapingProtocol).kind === 'shaping';
}

export function isChoice(p: AnyProtocol): p is ChoiceProtocol {
  return (p as ChoiceProtocol).kind === 'choice';
}

export function isDelayChoice(p: AnyProtocol): p is DelayChoiceProtocol {
  return (p as DelayChoiceProtocol).kind === 'delay-choice';
}

export function isAversive(p: AnyProtocol): p is AversiveProtocol {
  return (p as AversiveProtocol).kind === 'aversive';
}

export function isPeriodic(p: AnyProtocol): p is PeriodicProtocol {
  return (p as PeriodicProtocol).kind === 'periodic';
}

export function isHabituation(p: AnyProtocol): p is HabituationProtocol {
  return (p as HabituationProtocol).kind === 'habituation';
}

export function isTiming(p: AnyProtocol): p is TimingProtocol {
  return (p as TimingProtocol).kind === 'timing';
}

export function isPit(p: AnyProtocol): p is PitProtocol {
  return (p as PitProtocol).kind === 'pit';
}

export function isDmts(p: AnyProtocol): p is DmtsProtocol {
  return (p as DmtsProtocol).kind === 'dmts';
}

export function isCategory(p: AnyProtocol): p is CategoryProtocol {
  return (p as CategoryProtocol).kind === 'category';
}

export function isGeneralization(p: AnyProtocol): p is GeneralizationProtocol {
  return (p as GeneralizationProtocol).kind === 'generalization';
}

export function isEconomy(p: AnyProtocol): p is EconomyProtocol {
  return (p as EconomyProtocol).kind === 'economy';
}

export function isRegulation(p: AnyProtocol): p is RegulationProtocol {
  return (p as RegulationProtocol).kind === 'regulation';
}

export function isMaze(p: AnyProtocol): p is MazeProtocol {
  return (p as MazeProtocol).kind === 'maze';
}

export function isDrink(p: AnyProtocol): p is DrinkProtocol {
  return (p as DrinkProtocol).kind === 'drink';
}

export function isPavlovian(p: AnyProtocol): p is PavlovianProtocol {
  return !isOperant(p) && !isShaping(p) && !isChoice(p) && !isDelayChoice(p) && !isAversive(p) && !isPeriodic(p) && !isHabituation(p) && !isTiming(p) && !isPit(p) && !isEconomy(p) && !isDrink(p) && !isGeneralization(p) && !isDmts(p) && !isCategory(p) && !isRegulation(p) && !isMaze(p);
}

export function validateAnyProtocol(p: AnyProtocol): void {
  if (isOperant(p)) validateOperantProtocol(p);
  else if (isShaping(p)) validateShapingProtocol(p);
  else if (isChoice(p)) validateChoiceProtocol(p);
  else if (isDelayChoice(p)) validateDelayChoiceProtocol(p);
  else if (isAversive(p)) validateAversiveProtocol(p);
  else if (isPeriodic(p)) validatePeriodicProtocol(p);
  else if (isHabituation(p)) validateHabituationProtocol(p);
  else if (isTiming(p)) validateTimingProtocol(p);
  else if (isPit(p)) validatePitProtocol(p);
  else if (isEconomy(p)) validateEconomyProtocol(p);
  else if (isRegulation(p)) validateRegulationProtocol(p);
  else if (isMaze(p)) validateMazeProtocol(p);
  else if (isGeneralization(p)) validateGeneralizationProtocol(p);
  else if (isDmts(p)) validateDmtsProtocol(p);
  else if (isCategory(p)) validateCategoryProtocol(p);
  else if (isDrink(p)) validateDrinkProtocol(p);
  else validateProtocol(p);
}

export interface ExperimentGroup {
  name: string;
  protocol: AnyProtocol;
}

export interface ExperimentTemplate {
  id: string;
  title: string;
  /** Short explanation in Spanish for students. */
  summary: string;
  /** What the Rescorla-Wagner model predicts, in Spanish. */
  expected: string;
  /** Bibliographic anchor in Bouton (2016). */
  source: { chapter: number; pages: string; figures?: string };
  groups: ExperimentGroup[];
  /** Extra figure drawn across all groups. */
  figure?: 'tolerance' | 'priming' | 'herrnstein' | 'demand' | 'suppression' | 'escape-test' | 'test-rate' | 'habituation' | 'behavior-system' | 'peak' | 'bisection' | 'pit' | 'drink-bars' | 'drink-lines' | 'drink-test-lines' | 'regulation-change' | 'regulation-schedules' | 'avoidance-transfer' | 'avoidance-factorial' | 'freezing-avoidance' | 'signal-outcome' | 'maze-errors' | 'plus-maze' | 'radial-distinct' | 'radial-cues' | 'radial-coding'
    | 'pool-morris'
    | 'pool-blocking'
    | 'runway-frustration' | 'delay-inhibition' | 'autoshaping' | 'sign-tracking' | 'generalization' | 'generalization-pct' | 'dmts-retention' | 'dmts-interference' | 'transposition' | 'categorization';
}

const TONE: StimulusDef = { id: 'T', label: 'Tono', kind: 'tone', alpha: 0.3 };
const LIGHT: StimulusDef = { id: 'L', label: 'Luz', kind: 'light', alpha: 0.3 };
const NOISE: StimulusDef = { id: 'N', label: 'Ruido', kind: 'noise', alpha: 0.3 };
/** Relative validity: A (light) and B (noise) are the alternative predictors, X (tone) the common cue. */
const RV_STIMULI: StimulusDef[] = [
  { id: 'A', label: 'Luz', kind: 'light', alpha: 0.2 },
  { id: 'B', label: 'Ruido', kind: 'noise', alpha: 0.2 },
  { id: 'X', label: 'Tono', kind: 'tone', alpha: 0.2 },
];

/** Typical rat fear-conditioning timing: 10 s CS, 0.5 s shock, ~2 min ITI. */
function phase(name: string, trials: TrialTypeDef[], extra: Partial<PhaseDef> = {}): PhaseDef {
  return {
    name,
    trials,
    order: 'random',
    csDurationS: 10,
    traceIntervalS: 0,
    usDurationS: 0.5,
    itiMeanS: 120,
    itiDistribution: 'uniform',
    ...extra,
  };
}

const plus = (cues: string[], count: number): TrialTypeDef => ({ cues, us: true, count });
const minus = (cues: string[], count: number): TrialTypeDef => ({ cues, us: false, count });

function protocol(
  name: string,
  stimuli: StimulusDef[],
  phases: PhaseDef[],
  context: PavlovianProtocol['context'] = { enabled: false, alpha: 0.1 },
): PavlovianProtocol {
  return { version: 1, name, stimuli, context, rw: { betaReinforced: 0.5, betaNonreinforced: 0.5 }, phases };
}

/**
 * Relative validity (Wagner et al., 1968). With equal saliences, RW predicts
 * V(X) = 1/3 in the correlated group whatever β is (ΔX = ΔA + ΔB on every
 * trial), while in the uncorrelated group V(X) = (2/3)·β+/(β+ + β−). The
 * effect therefore needs β+ > β− (reinforced trials teach more than
 * nonreinforced ones), the usual assumption of Rescorla and Wagner (1972).
 */
function relativeValidity(name: string, trials: TrialTypeDef[]): PavlovianProtocol {
  const p = protocol(name, RV_STIMULI, [phase('Entrenamiento', trials), test(['X'])]);
  p.rw = { betaReinforced: 0.5, betaNonreinforced: 0.1 };
  // Fits the 22 % and 81 % of trials with a CR of fig. 3.17B.
  p.crThreshold = { at: 0.46, sd: 0.11 };
  return p;
}

/**
 * Lever pressing on a VI 60 s food schedule, as in the conditioned suppression
 * procedure (Bouton, 2016, pp. 86-87). Values are illustrative; see
 * docs/parametros.md.
 */
export const CER_BASELINE: OperantBaselineDef = {
  pressRatePerMin: 15,
  viMeanS: 60,
  eatDurationS: 3,
  fearGain: 2,
};

/** Salience of a CS in conditioned suppression: one conditioning trial already suppresses (fig. 3.6). */
const CER_ALPHA = 0.4;

/**
 * The rat of every conditioned-suppression experiment: same baseline and
 * learning rates. With them suppression is nearly complete after 4-6 trials
 * (fig. 3.6) and extinction takes about 20 (fig. 5.5).
 */
const cer = (p: PavlovianProtocol): PavlovianProtocol => ({
  ...p,
  stimuli: p.stimuli.map((s) => ({ ...s, alpha: CER_ALPHA })),
  rw: { betaReinforced: 0.5, betaNonreinforced: 0.3 },
  baseline: CER_BASELINE,
});

/** CER timing: 60 s CS (the book gives 30 s to 3 min), 0.5 s shock, ~4 min ITI. */
const CER_TIMING: Partial<PhaseDef> = { csDurationS: 60, itiMeanS: 240, order: 'sequential' };
const cerPhase = (name: string, trials: TrialTypeDef[]) => phase(name, trials, CER_TIMING);

const test = (cues: string[]) => phase('Prueba', [minus(cues, 1)], { learning: false });

function operant(name: string, phases: OperantPhaseDef[], params: Partial<OperantParams> = {}): OperantProtocol {
  return { version: 1, kind: 'operant', name, params: { ...DEFAULT_OPERANT_PARAMS, ...params }, phases };
}

const shaping = (name: string, trainer: ShapingProtocol['trainer']): ShapingProtocol => ({
  version: 1,
  kind: 'shaping',
  name,
  durationS: 1200,
  trainer,
  params: DEFAULT_SHAPING_PARAMS,
});

/**
 * Chapter 5 protocols use Bouton's retrieval model of extinction: extinction
 * is new learning tied to its context (see associativeModel.ts).
 */
function retrieval(p: PavlovianProtocol): PavlovianProtocol {
  return {
    ...p,
    extinction: { model: 'retrieval', ...DEFAULT_RETRIEVAL_PARAMS },
  };
}

/** A phase in a given box, optionally after some days in the home cage. */
const inBox = (box: string, name: string, trials: TrialTypeDef[], extra: Partial<PhaseDef> = {}) =>
  phase(name, trials, { box, ...extra });

const testIn = (box: string, cues: string[], count = 4, extra: Partial<PhaseDef> = {}) =>
  phase('Prueba', [minus(cues, count)], {
    box,
    learning: false,
    order: 'sequential',
    ...extra,
  });

/**
 * Retrieval of a fear memory (Bouton, 2016, pp. 160-165): the memory is
 * intact but harder to retrieve as time passes or in another box, and a
 * reminder reactivates it for a while. Illustrative values chosen so the
 * no-reminder group forgets after 4 days, as in Gordon et al. (1979); see
 * docs/parametros.md.
 */
export const RETENTION: RetentionDef = { forgettingDays: 2.3, floor: 0.2, contextSimilarity: 0.25, reminderDays: 1.5 };

/** Reminder: 15 s of the warning light alone, as in Gordon et al. (1979). */
const reminderPhase = (box: string, restDaysBefore: number): PhaseDef =>
  phase('Recordatorio', [minus(['L'], 1)], { box, csDurationS: 15, learning: false, reminder: true, restDaysBefore, order: 'sequential' });

const MINUTE_DAYS = 1 / 1440;

/** Light-shock fear conditioning, rest, optional reminder and a test, with the retention model. */
function forgetting(name: string, trainBox: string, testBox: string, reminder: { box: string; daysBeforeTest: number } | null, testDay: number): PavlovianProtocol {
  const phases: PhaseDef[] = [inBox(trainBox, 'Condicionamiento', [plus(['L'], 8)], CER_TIMING)];
  let elapsed = 0;
  if (reminder) {
    const at = testDay - reminder.daysBeforeTest;
    phases.push(reminderPhase(reminder.box, at));
    elapsed = at;
  }
  phases.push(testIn(testBox, ['L'], 3, { ...CER_TIMING, restDaysBefore: testDay - elapsed }));
  return { ...cer(protocol(name, [{ ...LIGHT, label: 'Luz intermitente' }], phases)), retention: RETENTION };
}

/** Shock intensities of Hendersen (1985) and the λ that stands for each. */
const HENDERSEN_SHOCKS = [
  ['0.5 mA', 0.25],
  ['1 mA', 0.4],
  ['2 mA', 0.5],
] as const;

const RETENTION_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'retencion-miedo',
    title: 'Retención del miedo a largo plazo (Hendersen)',
    summary:
      'Mientras presionan la palanca por comida, las ratas reciben un tono emparejado con un choque débil, medio o fuerte. Después pasan 1 o 60 días en la jaula hogar y vuelven a la caja para una prueba del tono sin choque. La medida es la razón de supresión de las presiones durante el tono. En el original se medía la supresión de lamer agua.',
    expected:
      'Casi no hay olvido: a los 60 días la supresión es igual que al día siguiente (fig. 5.1). Además, las ratas "recuerdan" la intensidad del choque: cuanto más fuerte fue, más suprimen en la prueba, a 1 día y a 60 días.',
    source: { chapter: 5, pages: '160-161', figures: '5.1' },
    groups: HENDERSEN_SHOCKS.flatMap(([shock, lambda]) =>
      ([1, 60] as const).map((days) => ({
        name: `${shock} · prueba a ${days === 1 ? '1 día' : '60 días'}`,
        protocol: cer(
          protocol(`Retención del miedo: ${shock}, ${days} días`, [TONE], [
            cerPhase('Condicionamiento', [{ ...plus(['T'], 8), usMagnitude: lambda }]),
            { ...cerPhase('Prueba', [minus(['T'], 3)]), learning: false, restDaysBefore: days },
          ]),
        ),
      })),
    ),
  },
  {
    id: 'olvido-inhibicion',
    title: 'La inhibición se olvida antes que la excitación (Hendersen, 1978)',
    summary:
      'Un ruido (A) y un tono (B) se emparejan con el choque; el compuesto ruido + luz (AX) nunca va seguido de choque, así que la luz (X) se vuelve un inhibidor condicionado. Después de 1 o 35 días se prueba el tono solo (B) y el tono con la luz (BX). Si la luz todavía inhibe, BX suprime menos que B. Se usa el modelo de recuperación de Bouton: la inhibición, como la extinción, depende del contexto temporal.',
    expected:
      'El miedo al tono se conserva igual a 1 y a 35 días (la excitación no se olvida). A 1 día, la luz reduce mucho la supresión del tono; a 35 días casi no la reduce: la inhibición se olvidó (fig. 5.2).',
    source: { chapter: 5, pages: '161-162', figures: '5.2' },
    groups: ([1, 35] as const).map((days) => ({
      name: `Prueba a ${days === 1 ? '1 día' : '35 días'}`,
      protocol: retrieval(
        cer(protocol(
          `Olvido de la inhibición: ${days} días`,
          [
            NOISE,
            { ...TONE, id: 'B' },
            { ...LIGHT, id: 'X' },
          ],
          [
            phase('Entrenamiento', [plus(['N'], 12), minus(['N', 'X'], 12), plus(['B'], 12)], { ...CER_TIMING, order: 'random' }),
            { ...cerPhase('Prueba', [minus(['B'], 2), minus(['B', 'X'], 2)]), learning: false, restDaysBefore: days },
          ],
        )),
      ),
    })),
  },
  {
    id: 'clave-recordatoria',
    title: 'Una clave recordatoria reduce el olvido (Gordon, Smith y Katz, 1979)',
    summary:
      'Una luz intermitente se empareja con un choque mientras la rata presiona la palanca por comida. Todas las ratas se prueban 4 días después. Antes de la prueba, algunas reciben un recordatorio: 15 s en la caja con la luz encendida, sin choque y sin aprendizaje nuevo, 72 horas, 24 horas o 10 minutos antes. El original era una tarea de evitación y se medía la latencia; aquí se mide el miedo con la razón de supresión. Este modelo supone que, con el tiempo, el recuerdo se vuelve más difícil de recuperar aunque siga guardado.',
    expected:
      'Sin recordatorio hay bastante olvido: la luz suprime poco las presiones (razón alta). Un recordatorio 24 horas o 10 minutos antes de la prueba devuelve casi todo el miedo, mientras que uno 72 horas antes ya no sirve: la rata lo olvidó de nuevo (fig. 5.3). El recuerdo no se había borrado; solo no se recuperaba.',
    source: { chapter: 5, pages: '162-163', figures: '5.3' },
    groups: (
      [
        ['Sin recordatorio', null],
        ['Recordatorio 72 h antes', 3],
        ['Recordatorio 24 h antes', 1],
        ['Recordatorio 10 min antes', 10 * MINUTE_DAYS],
      ] as const
    ).map(([name, before]) => ({
      name,
      protocol: forgetting(`Clave recordatoria: ${name.toLowerCase()}`, 'A', 'A', before === null ? null : { box: 'A', daysBeforeTest: before }, 4),
    })),
  },
  {
    id: 'olvido-contexto',
    title: 'Olvido por cambio de contexto (Gordon et al., 1981)',
    summary:
      'Las ratas aprenden que una luz intermitente anuncia un choque en la caja A. Un día después se prueban en la misma caja A o en una caja distinta B. Un tercer grupo, probado en B, recibe antes un recordatorio: 15 s con la luz, sin choque, 10 minutos antes de la prueba. El original era una tarea de evitación en dos cuartos distintos y se medía la latencia; aquí se mide el miedo con la razón de supresión.',
    expected:
      'Probadas en la misma caja, las ratas recuerdan bien. En la caja B olvidan buena parte: el contexto ayuda a recuperar el recuerdo. El recordatorio antes de la prueba en B reduce este olvido, igual que reduce el olvido por el paso del tiempo (fig. 5.4).',
    source: { chapter: 5, pages: '164-165', figures: '5.4' },
    groups: (
      [
        ['Prueba en la misma caja (A)', 'A', false],
        ['Prueba en otra caja (B)', 'B', false],
        ['Otra caja (B) con recordatorio', 'B', true],
      ] as const
    ).map(([name, testBox, remind]) => ({
      name,
      protocol: forgetting(`Olvido por contexto: ${name.toLowerCase()}`, 'A', testBox, remind ? { box: testBox, daysBeforeTest: 10 * MINUTE_DAYS } : null, 1),
    })),
  },
];

/**
 * Reconsolidation (Nader et al., 2000): share of the strength of a
 * reactivated memory that anisomycin removes. Fig. 5.8: about 70 % freezing
 * after vehicle and 20 % after anisomycin. Illustrative; see docs/parametros.md.
 */
const RECONSOLIDATION_BLOCK = 0.75;

const CONTEXT_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'renovacion-aba',
    title: 'Renovación ABA (Bouton y King, 1983)',
    summary:
      'Todas las ratas aprenden tono-choque en la caja A mientras presionan la palanca por comida. Luego el tono se extingue en la misma caja A (Ext-A) o en otra caja B (Ext-B); un grupo no recibe extinción (NE). Al final, todas vuelven a la caja A para la prueba. La línea punteada muestra el aprendizaje original, que la extinción no borra.',
    expected:
      'Durante la extinción, Ext-A y Ext-B pierden la supresión al mismo ritmo (cambiar de caja no afecta lo ya aprendido). En la prueba en A, Ext-A sigue sin miedo, pero en Ext-B la supresión se "renueva": vuelve casi toda, aunque algo menos que en NE.',
    source: { chapter: 5, pages: '166-168', figures: '5.5' },
    groups: (
      [
        ['Ext-A', 'A'],
        ['Ext-B', 'B'],
        ['NE (sin extinción)', null],
      ] as const
    ).map(([name, extBox]) => ({
      name,
      protocol: retrieval(
        cer(protocol(
          `Renovación: ${name}`,
          [TONE],
          [
            inBox('A', 'Condicionamiento', [plus(['T'], 8)], CER_TIMING),
            ...(extBox ? [inBox(extBox, 'Extinción', [minus(['T'], 20)], CER_TIMING)] : []),
            testIn('A', ['T'], 4, CER_TIMING),
          ],
        )),
      ),
    })),
  },
  {
    id: 'renovacion-variantes',
    title: 'Renovación ABA, AAB y ABC',
    summary:
      'La renovación no exige volver a la caja del condicionamiento: basta con salir de la caja donde ocurrió la extinción. Los grupos se nombran por las cajas de cada fase: condicionamiento, extinción y prueba. AAA es el control sin cambio de caja. Aquí la caja también actúa como estímulo.',
    expected:
      'En la prueba, el miedo vuelve en ABA, AAB y ABC, y no en AAA. ABA muestra la renovación más fuerte porque la caja A, además, quedó asociada al choque.',
    source: { chapter: 5, pages: '166-168' },
    groups: (['AAA', 'ABA', 'AAB', 'ABC'] as const).map((design) => {
      const [acq, ext, tst] = design.split('') as [string, string, string];
      return {
        name: design,
        protocol: retrieval(
          protocol(
            `Renovación ${design}`,
            [TONE],
            [inBox(acq, 'Condicionamiento', [plus(['T'], 10)]), inBox(ext, 'Extinción', [minus(['T'], 20)]), testIn(tst, ['T'])],
            { enabled: true, alpha: 0.1 },
          ),
        ),
      };
    }),
  },
  {
    id: 'recuperacion-espontanea',
    title: 'Recuperación espontánea',
    summary:
      'Mientras presionan la palanca por comida, las ratas aprenden tono-choque y luego el tono se extingue. Después se prueba de inmediato o tras varios días en la jaula hogar. La medida es la razón de supresión, como en la supresión condicionada del capítulo 3; la gráfica de V muestra lo que la rata aprendió. Para Bouton, el paso del tiempo es otro cambio de contexto: la extinción se recupera peor cuanto más lejos queda en el tiempo. El último grupo usa el modelo de Rescorla-Wagner, en el que la extinción borra lo aprendido.',
    expected:
      'La prueba inmediata casi no muestra miedo: la razón de supresión queda cerca de 0.5. A los 2 días vuelve un poco y a los 8 días mucho más (la razón baja). Cada ensayo varía por azar: mira el promedio de la prueba. Con Rescorla-Wagner no hay recuperación, por largo que sea el descanso: es una de las razones por las que el libro dice que la extinción no es desaprender.',
    source: { chapter: 5, pages: '169-171', figures: '5.7' },
    groups: [
      ...([0, 2, 8] as const).map((days) => ({
        name: days === 0 ? 'Prueba inmediata' : `Prueba a los ${days} días`,
        protocol: retrieval(
          protocol(
            `Recuperación espontánea: ${days} días`,
            [TONE],
            [
              cerPhase('Condicionamiento', [plus(['T'], 10)]),
              cerPhase('Extinción', [minus(['T'], 20)]),
              testIn('A', ['T'], 8, { ...CER_TIMING, restDaysBefore: days }),
            ],
          ),
        ),
      })),
      {
        name: 'A los 8 días, según Rescorla-Wagner',
        protocol: protocol(
          'Recuperación espontánea según RW',
          [TONE],
          [
            cerPhase('Condicionamiento', [plus(['T'], 10)]),
            cerPhase('Extinción', [minus(['T'], 20)]),
            testIn('A', ['T'], 8, { ...CER_TIMING, restDaysBefore: 8 }),
          ],
        ),
      },
    ],
  },
  {
    id: 'restablecimiento',
    title: 'Restablecimiento (reinstatement)',
    summary:
      'Después de extinguir el tono, las ratas reciben algunos choques solos, sin tono, en la caja de la prueba (A) o en otra caja (B); el control solo pasa ese tiempo en la caja. Los choques condicionan la caja donde ocurren, y ese miedo a la caja se suma a la respuesta al tono.',
    expected:
      'El miedo al tono vuelve en la prueba solo cuando los choques se dieron en la misma caja de la prueba; en la otra caja casi no hay restablecimiento.',
    source: { chapter: 5, pages: '171-172' },
    groups: (
      [
        ['Choques en la caja A', 'A', true],
        ['Choques en la caja B', 'B', true],
        ['Sin choques', 'A', false],
      ] as const
    ).map(([name, box, shocks]) => ({
      name,
      protocol: retrieval(
        protocol(
          `Restablecimiento: ${name.toLowerCase()}`,
          [TONE],
          [
            phase('Condicionamiento', [plus(['T'], 10)]),
            phase('Extinción', [minus(['T'], 20)]),
            inBox(box, shocks ? 'Choques solos' : 'Tiempo en la caja', [shocks ? plus([], 4) : minus([], 4)]),
            testIn('A', ['T']),
          ],
          { enabled: true, alpha: 0.2 },
        ),
      ),
    })),
  },
  {
    id: 'readquisicion-rapida',
    title: 'Readquisición rápida',
    summary:
      'Mientras la rata presiona la palanca por comida, un tono se condiciona y se extingue; luego vuelve a emparejarse con el choque. La medida es la razón de supresión. Se compara con un grupo que, en esa última fase, aprende con una luz nueva. Como el aprendizaje original sigue ahí, volver a los emparejamientos "devuelve" a la rata al contexto del condicionamiento.',
    expected:
      'En la fase de readquisición, la supresión al tono vuelve mucho más rápido (la razón baja antes) que la supresión a la luz en el grupo control, que aprende desde cero. Lo mismo se ve en V(Tono) frente a V(Luz).',
    source: { chapter: 5, pages: '171-172' },
    groups: [
      {
        name: 'Readquisición del tono',
        protocol: retrieval(
          protocol(
            'Readquisición del tono',
            [TONE, LIGHT],
            [
              cerPhase('Condicionamiento', [plus(['T'], 10)]),
              cerPhase('Extinción', [minus(['T'], 20)]),
              cerPhase('Readquisición', [plus(['T'], 10)]),
            ],
          ),
        ),
      },
      {
        name: 'Control: luz nueva',
        protocol: retrieval(
          protocol(
            'Readquisición: control con luz nueva',
            [TONE, LIGHT],
            [
              cerPhase('Condicionamiento', [plus(['T'], 10)]),
              cerPhase('Extinción', [minus(['T'], 20)]),
              cerPhase('Readquisición', [plus(['L'], 10)]),
            ],
          ),
        ),
      },
    ],
  },
  {
    id: 'reconsolidacion',
    title: 'Reconsolidación de la memoria (Nader, Schafe y LeDoux, 2000)',
    summary:
      'El día 1, las ratas reciben un solo emparejamiento tono-choque en la caja A. El día 2, en otra caja (B), se reactiva el recuerdo con una presentación del tono, sin choque, e inmediatamente después reciben anisomicina, que impide fabricar proteínas en la amígdala, o solo el líquido en que se disuelve (vehículo). Un tercer grupo recibe la anisomicina sin la reactivación. El día 3 se mide el congelamiento ante el tono. El modelo es Rescorla-Wagner con una regla añadida, que no viene de un modelo del libro: un recuerdo reactivado queda frágil y tiene que volver a guardarse (reconsolidación); si la anisomicina lo impide, ese recuerdo pierde la mayor parte de su fuerza.',
    expected:
      'En la prueba, las ratas con anisomicina después de la reactivación se congelan mucho menos que las del vehículo (fig. 5.8): es como si el recuerdo se hubiera borrado. Sin reactivación, la anisomicina no hace nada, porque el recuerdo no estaba frágil. La regla de la simulación da el resultado por construcción: la práctica sirve para ver el diseño y sus controles, no para poner a prueba una teoría.',
    source: { chapter: 5, pages: '173-176', figures: '5.8' },
    groups: (
      [
        ['Reactivación + vehículo', true, 0],
        ['Reactivación + anisomicina', true, RECONSOLIDATION_BLOCK],
        ['Anisomicina sin reactivación', false, RECONSOLIDATION_BLOCK],
      ] as const
    ).map(([name, reactivate, block]) => ({
      name,
      protocol: {
        ...protocol(`Reconsolidación: ${name}`, [TONE], [
          inBox('A', 'Día 1: tono-choque', [plus(['T'], 1)], { csDurationS: 30, usDurationS: 1, itiMeanS: 120 }),
          inBox('B', reactivate ? 'Día 2: reactivación (tono solo)' : 'Día 2: sin reactivación', reactivate ? [minus(['T'], 1)] : [{ cues: [], us: false, count: 1 }], {
            csDurationS: 30,
            itiMeanS: 120,
            restDaysBefore: 1,
            ...(block ? { reconsolidationBlock: block } : {}),
          }),
          inBox('B', 'Día 3: prueba', [minus(['T'], 3)], { csDurationS: 30, itiMeanS: 120, restDaysBefore: 1, learning: false, order: 'sequential' }),
        ], { enabled: true, alpha: 0.05 }),
        stimuli: [{ ...TONE, alpha: 0.8 }],
        rw: { betaReinforced: 1, betaNonreinforced: 0.1 },
      },
    })),
  },
];

/**
 * Chapter 5 fear-extinction experiments run on the lever-press baseline of
 * conditioned suppression, so the observed measure is the suppression ratio
 * (as in the chapter 3 experiment) and V is shown as what the rat has learned.
 * Renewal variants and reinstatement are left out: there the box itself is
 * feared, which also lowers pressing before the tone, so the ratio would hide
 * the effect the experiment is about (their ΣV test bars show it instead).
 */
const LEVER_BASELINE_IDS = new Set(['recuperacion-espontanea', 'readquisicion-rapida']);

function withLeverBaseline(t: ExperimentTemplate): ExperimentTemplate {
  return {
    ...t,
    groups: t.groups.map((g) =>
      (isPavlovian(g.protocol) && !g.protocol.baseline ? { ...g, protocol: cer(g.protocol) } : g),
    ),
  };
}

type AttentionModelName = 'pearce-hall' | 'mackintosh' | 'rw';

/** The same protocol under an attention model (or plain RW, for comparison). */
function withModel(p: PavlovianProtocol, model: AttentionModelName): PavlovianProtocol {
  return model === 'rw' ? p : { ...p, attention: { model, rate: DEFAULT_ATTENTION_RATE[model] } };
}

const ATTENTION_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'inhibicion-latente',
    title: 'Inhibición latente',
    summary:
      'Un grupo recibe 20 tonos solos, sin consecuencias, antes de emparejar el tono con el choque; el control recibe esos 20 ensayos con una luz y conoce el tono recién en el condicionamiento. Se compara lo que predicen tres modelos sobre el mismo protocolo. La gráfica de abajo muestra la atención (α) a cada estímulo.',
    expected:
      'Con Pearce-Hall y con Mackintosh, la preexposición baja la atención al tono y su condicionamiento empieza más despacio que el de un estímulo nuevo (en Mackintosh la atención se recupera pronto, en cuanto el tono empieza a predecir el choque). Rescorla-Wagner no predice ninguna diferencia: el tono preexpuesto aprende igual que uno nuevo.',
    source: { chapter: 3, pages: '93-94 (modelos: 128-134)' },
    groups: (
      [
        ['Preexpuesto · Pearce-Hall', 'pearce-hall', 'T'],
        ['Control · Pearce-Hall', 'pearce-hall', 'L'],
        ['Preexpuesto · Mackintosh', 'mackintosh', 'T'],
        ['Preexpuesto · Rescorla-Wagner', 'rw', 'T'],
      ] as const
    ).map(([name, model, preexposed]) => ({
      name,
      protocol: withModel(
        protocol(`Inhibición latente: ${name}`, [TONE, LIGHT], [
          phase('Preexposición', [minus([preexposed], 20)]),
          phase('Condicionamiento', [plus(['T'], 15)]),
        ]),
        model,
      ),
    })),
  },
  {
    id: 'hall-pearce',
    title: 'Transferencia negativa de Hall y Pearce (1979)',
    summary:
      'El grupo 1 aprende primero que el tono anuncia un choque débil (66 ensayos) y después recibe tono con un choque fuerte. El grupo 2 recibe los choques débiles anunciados por una luz y conoce el tono recién en la fase 2. ¿Quién aprende más rápido el tono-choque fuerte? Se comparan Pearce-Hall y Mackintosh.',
    expected:
      'En los datos (fig. 4.8) el grupo 1 aprende más despacio: el tono ya era un buen predictor y por eso recibe poca atención. Pearce-Hall lo reproduce; Mackintosh predice lo contrario (más atención a un buen predictor).',
    source: { chapter: 4, pages: '132-133', figures: '4.8' },
    groups: (
      [
        ['Grupo 1 (tono) · Pearce-Hall', 'pearce-hall', 'T'],
        ['Grupo 2 (luz) · Pearce-Hall', 'pearce-hall', 'L'],
        ['Grupo 1 (tono) · Mackintosh', 'mackintosh', 'T'],
        ['Grupo 2 (luz) · Mackintosh', 'mackintosh', 'L'],
      ] as const
    ).map(([name, model, first]) => ({
      name,
      protocol: withModel(
        cer(protocol(`Hall y Pearce: ${name}`, [TONE, LIGHT], [
          cerPhase('Fase 1: choque débil', [{ cues: [first], us: true, count: 66, usMagnitude: 0.12 }]),
          cerPhase('Fase 2: choque fuerte', [plus(['T'], 10)]),
        ])),
        model,
      ),
    })),
  },
  {
    id: 'mackintosh-turner',
    title: 'Mackintosh y Turner (1971)',
    summary:
      'Ambos grupos condicionan el ruido y al final reciben ruido + luz con un choque más fuerte, que debería desbloquear la luz. Antes, el grupo 2 recibe algunos ensayos de ruido + luz con el choque de siempre, en los que la luz no añade nada. Se comparan Mackintosh y Rescorla-Wagner.',
    expected:
      'En los datos (fig. 4.7) el grupo 2 aprende menos sobre la luz: aprendió a ignorarla porque era redundante. Mackintosh lo reproduce. Para Rescorla-Wagner la fase 2 no cambia nada (el ruido ya predice el choque) y ambos grupos quedan iguales.',
    source: { chapter: 4, pages: '128-131', figures: '4.7' },
    groups: (
      [
        ['Grupo 1 · Mackintosh', 'mackintosh', false],
        ['Grupo 2 · Mackintosh', 'mackintosh', true],
        ['Grupo 1 · Rescorla-Wagner', 'rw', false],
        ['Grupo 2 · Rescorla-Wagner', 'rw', true],
      ] as const
    ).map(([name, model, redundant]) => ({
      name,
      protocol: withModel(
        cer(protocol(`Mackintosh y Turner: ${name}`, [LIGHT, NOISE], [
          cerPhase('Fase 1', [plus(['N'], 16)]),
          ...(redundant ? [cerPhase('Fase 2: luz redundante', [plus(['L', 'N'], 8)])] : []),
          cerPhase('Fase 3: choque fuerte', [{ cues: ['L', 'N'], us: true, count: 4, usMagnitude: 2.4 }]),
          { ...cerPhase('Prueba', [minus(['L'], 3)]), learning: false },
        ])),
        model,
      ),
    })),
  },
];

function choice(name: string, phases: ChoicePhaseDef[]): ChoiceProtocol {
  return { version: 1, kind: 'choice', name, params: { ...DEFAULT_OPERANT_PARAMS, ...DEFAULT_CHOICE_PARAMS }, phases };
}

const CHOICE_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'ley-de-igualacion',
    title: 'Ley de igualación (Herrnstein)',
    summary:
      'La rata tiene dos palancas, cada una con su propio programa de intervalo variable, y puede ir de una a otra cuando quiera (con una demora de cambio de 2 s). Cada grupo recibe una combinación distinta de programas. Lo que importa es qué proporción de sus presiones dedica a la palanca izquierda.',
    expected:
      'La proporción de presiones en la palanca izquierda se acerca a la proporción de reforzadores obtenidos en ella (B1/(B1+B2) = R1/(R1+R2), fig. 7.9), con una ligera subigualación: la preferencia es algo menos extrema que la proporción de reforzadores.',
    source: { chapter: 7, pages: '260-264', figures: '7.9' },
    groups: (
      [
        [20, 180],
        [30, 90],
        [60, 60],
        [90, 30],
      ] as const
    ).map(([left, right]) => ({
      name: `IV ${left} s (izq.) · IV ${right} s (der.)`,
      protocol: choice(`Igualación: IV ${left} / IV ${right}`, [
        {
          name: 'Concurrente IV IV',
          schedules: [
            { type: 'VI', value: left },
            { type: 'VI', value: right },
          ],
          durationS: 3600,
        },
      ]),
    })),
  },
  {
    id: 'eleccion-razon',
    title: 'Elección entre programas de razón',
    summary:
      'Con dos programas de razón variable, cada presión en la palanca más rica (RV 20) rinde el doble que en la otra (RV 40). A diferencia de los programas de intervalo, aquí los reforzadores no esperan: solo llegan presionando. Se compara con dos programas de intervalo con la misma proporción.',
    expected:
      'Con RV 20 / RV 40 la rata termina presionando casi solo la palanca rica: igualar los reforzadores obtenidos lleva aquí a la preferencia exclusiva, que además maximiza la comida (Herrnstein y Loveland, 1975; el libro discute igualación y maximización en pp. 263-264). Con IV 20 s / IV 40 s sigue repartiendo sus presiones, porque la palanca pobre también acumula reforzadores que esperan.',
    source: { chapter: 7, pages: '263-264' },
    groups: (
      [
        ['RV 20 (izq.) · RV 40 (der.)', { type: 'VR', value: 20 }, { type: 'VR', value: 40 }],
        ['IV 20 s (izq.) · IV 40 s (der.)', { type: 'VI', value: 20 }, { type: 'VI', value: 40 }],
      ] as const
    ).map(([name, left, right]) => ({
      name,
      protocol: choice(`Elección: ${name}`, [{ name: 'Concurrente', schedules: [{ ...left }, { ...right }], durationS: 7200 }]),
    })),
  },
];

const OPERANT_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'moldeamiento',
    title: 'Moldeamiento por aproximaciones sucesivas',
    summary:
      'Una rata que nunca ha presionado la palanca. En el primer panel tú eres quien entrena: pulsa "Dar bolita" cuando la rata haga algo un poco más parecido a presionar la palanca que antes (acercarse, olfatearla, erguirse frente a ella, tocarla). En el segundo, un ayudante automático hace lo mismo y sube la exigencia cada 4 bolitas. El tercero no recibe comida: muestra el nivel operante.',
    expected:
      'Reforzar aproximaciones cada vez más cercanas desplaza la distribución de conductas hacia la palanca (fig. 2.7) hasta que aparecen las presiones; desde ahí, cada presión se refuerza sola. Reforzar tarde, o reforzar conductas lejanas, retrasa el aprendizaje. Sin reforzamiento casi no hay presiones.',
    source: { chapter: 2, pages: '52-54', figures: '2.7' },
    groups: [
      { name: 'Tú entrenas (manual)', protocol: shaping('Moldeamiento manual', 'manual') },
      { name: 'Ayudante automático', protocol: shaping('Moldeamiento automático', 'auto') },
      { name: 'Sin reforzamiento (control)', protocol: shaping('Sin reforzamiento', 'none') },
    ],
  },
  {
    id: 'discriminacion-luz',
    title: 'Control de estímulos: la luz como estímulo discriminativo',
    summary:
      'Una rata entrenada a presionar la palanca (IV 30 s) pasa a un programa múltiple: cuando la luz está encendida las presiones se refuerzan (IV 30 s); cuando está apagada, no (extinción). Los períodos de luz y oscuridad se alternan cada minuto.',
    expected:
      'Al principio la rata presiona igual con y sin luz. Poco a poco limita sus presiones a los períodos con luz: la luz se convierte en un estímulo discriminativo (Ed) que señala la ocasión para responder. El índice de discriminación sube de 0.5 hacia 1.',
    source: { chapter: 7, pages: '252-254', figures: '7.5' },
    groups: [
      {
        name: 'Luz: IV 30 s · oscuridad: extinción',
        protocol: {
          ...operant('Discriminación luz/oscuridad', [
            { name: 'Entrenamiento (IV 30 s)', schedule: { type: 'VI', value: 30 }, durationS: 600 },
            {
              name: 'Discriminación',
              schedule: {
                type: 'MULT',
                componentS: 60,
                components: [
                  { stimulus: 'L', schedule: { type: 'VI', value: 30 } },
                  { stimulus: null, schedule: { type: 'EXT' } },
                ],
              },
              durationS: 5400,
            },
          ]),
          stimuli: [{ id: 'L', label: 'Luz', kind: 'light', alpha: 0.3 }],
        },
      },
    ],
  },
  {
    id: 'ley-del-efecto',
    title: 'Ley del efecto: adquisición de la presión de palanca',
    summary:
      'Una rata sin entrenamiento presiona la palanca muy de vez en cuando (nivel operante). Cada presión produce una bolita de comida (reforzamiento continuo, RFC). Por la ley del efecto, la respuesta reforzada se fortalece y se vuelve cada vez más frecuente.',
    expected:
      'La tasa de presiones sube desde casi 0 en los primeros minutos y se estabiliza; con RFC el techo lo pone el tiempo que la rata tarda en comer cada bolita. En el registro acumulativo la pendiente se hace más empinada.',
    source: { chapter: 2, pages: '51-52', figures: '2.6' },
    groups: [
      {
        name: 'Rata sin entrenamiento',
        protocol: operant('Ley del efecto', [{ name: 'Entrenamiento con RFC', schedule: { type: 'CRF' }, durationS: 1800 }], {
          initialStrength: DEFAULT_OPERANT_PARAMS.operantLevel,
        }),
      },
    ],
  },
  {
    id: 'programas-reforzamiento',
    title: 'Programas de reforzamiento: RF, RV, IF e IV',
    summary:
      'Cuatro ratas bien entrenadas presionan la palanca durante 30 minutos con distintos programas: razón fija (cada 30 presiones), razón variable (30 en promedio), intervalo fijo (la primera presión después de 60 s) e intervalo variable (60 s en promedio). Las marcas en el registro acumulativo indican cada bolita de comida.',
    expected:
      'RF: pausa después de cada bolita y luego carrera rápida ("pausa y carrera"). RV: tasa alta y constante. IF: pocas presiones al principio del intervalo que se aceleran al acercarse el final (festón). IV: tasa moderada y constante. Los programas de razón producen tasas más altas que los de intervalo.',
    source: { chapter: 7, pages: '257-260', figures: '7.7, 7.8' },
    groups: (
      [
        ['Razón fija (RF 30)', { type: 'FR', value: 30 }],
        ['Razón variable (RV 30)', { type: 'VR', value: 30 }],
        ['Intervalo fijo (IF 60 s)', { type: 'FI', value: 60 }],
        ['Intervalo variable (IV 60 s)', { type: 'VI', value: 60 }],
      ] as const
    ).map(([name, schedule]) => ({
      name,
      protocol: operant(name, [{ name: 'Sesión', schedule: { ...schedule }, durationS: 1800 }]),
    })),
  },
  {
    id: 'extincion-operante',
    title: 'Extinción operante',
    summary:
      'La rata presiona la palanca por comida en un programa de intervalo variable de 30 s. Después la comida deja de llegar (extinción). Al principio la rata presiona aún más (estallido de extinción, atribuido a la frustración) y luego la respuesta decae poco a poco.',
    expected:
      'Tasa estable en el entrenamiento, aumento breve al comenzar la extinción y luego una caída gradual hacia el nivel operante.',
    source: { chapter: 2, pages: '64-66', figures: '2.14' },
    groups: [
      {
        name: 'IV 30 s → extinción',
        protocol: operant('Extinción operante', [
          { name: 'Entrenamiento (IV 30 s)', schedule: { type: 'VI', value: 30 }, durationS: 1200 },
          { name: 'Extinción', schedule: { type: 'EXT' }, durationS: 2700 },
        ]),
      },
    ],
  },
  {
    id: 'magnitud-reforzador',
    title: 'Magnitud del reforzador',
    summary:
      'Dos ratas sin entrenar aprenden a presionar la palanca en un programa de intervalo variable de 15 s. Una recibe 1 bolita cada vez y la otra 4. El tamaño del reforzador cambia cuánto se aprende con cada uno y cuánto se esfuerza la rata por obtenerlo.',
    expected: 'Con 4 bolitas la respuesta se adquiere más rápido y la tasa final es más alta que con 1 bolita (fig. 2.17).',
    source: { chapter: 2, pages: '69-70', figures: '2.17' },
    groups: ([1, 4] as const).map((magnitude) => ({
      name: magnitude === 1 ? '1 bolita' : `${magnitude} bolitas`,
      protocol: operant(
        `Magnitud del reforzador: ${magnitude}`,
        [{ name: 'Adquisición (IV 15 s)', schedule: { type: 'VI', value: 15 }, durationS: 1800, magnitude }],
        { initialStrength: DEFAULT_OPERANT_PARAMS.operantLevel },
      ),
    })),
  },
  {
    id: 'demora-reforzador',
    title: 'Demora del reforzador',
    summary:
      'Tres ratas sin entrenar aprenden a presionar la palanca en un programa de intervalo variable de 15 s. La bolita cae enseguida, a los 4 s o a los 16 s de la presión que la produce. Mientras esperan, las ratas hacen otras cosas, y la comida queda menos ligada a la presión.',
    expected: 'Unos pocos segundos de demora bastan para que el aprendizaje sea mucho más lento (fig. 2.15A); con 16 s la rata apenas aprende en la sesión.',
    source: { chapter: 2, pages: '66-68', figures: '2.15' },
    groups: ([0, 4, 16] as const).map((delayS) => ({
      name: delayS === 0 ? 'Sin demora' : `Demora de ${delayS} s`,
      protocol: operant(
        `Demora del reforzador: ${delayS} s`,
        [{ name: 'Adquisición (IV 15 s)', schedule: { type: 'VI', value: 15 }, durationS: 2400, delayS }],
        { initialStrength: DEFAULT_OPERANT_PARAMS.operantLevel },
      ),
    })),
  },
  {
    id: 'contraste-negativo',
    title: 'Contraste sucesivo negativo (Crespi)',
    summary:
      'Dos ratas bien entrenadas presionan la palanca en un programa IV 30 s. Una siempre recibe 1 bolita; la otra recibe 4 bolitas y, a mitad de la sesión, pasa a recibir 1. Desde ese momento ambas reciben exactamente lo mismo.',
    expected:
      'Al bajar de 4 a 1 bolita, la tasa cae por debajo de la del grupo que siempre recibió 1 (fig. 9.8-9.9) y se recupera poco a poco: el valor de un reforzador depende de lo que se esperaba.',
    source: { chapter: 9, pages: '376-378', figures: '9.8, 9.9' },
    groups: (
      [
        ['Siempre 1 bolita', 1],
        ['4 bolitas → 1 bolita', 4],
      ] as const
    ).map(([name, before]) => ({
      name,
      protocol: operant(`Contraste negativo: ${name}`, [
        { name: `Antes del cambio (${before === 1 ? '1 bolita' : '4 bolitas'})`, schedule: { type: 'VI', value: 30 }, durationS: 1200, magnitude: before },
        { name: 'Después del cambio (1 bolita)', schedule: { type: 'VI', value: 30 }, durationS: 1800, magnitude: 1 },
      ]),
    })),
  },
  {
    id: 'privacion-extincion',
    title: 'Privación y resistencia a la extinción (Perin, 1942)',
    summary:
      'Dos ratas aprenden igual con la misma hambre. En la extinción, una lleva 3 horas sin comer y la otra 22 horas. Para Hull, la conducta es el producto del hábito (lo aprendido) por el impulso (el hambre): con el mismo hábito, más hambre significa más respuestas.',
    expected: 'Con 22 horas de privación la rata presiona más durante la extinción y tarda más en dejar de hacerlo que con 3 horas (fig. 9.1).',
    source: { chapter: 9, pages: '364-366', figures: '9.1' },
    groups: (
      [
        ['3 h sin comer', 0.4],
        ['22 h sin comer', 1],
      ] as const
    ).map(([name, drive]) => ({
      name,
      protocol: operant(`Privación: ${name}`, [
        { name: 'Entrenamiento (IV 30 s)', schedule: { type: 'VI', value: 30 }, durationS: 900 },
        { name: `Extinción (${name})`, schedule: { type: 'EXT' }, durationS: 2700, drive },
      ]),
    })),
  },
  {
    id: 'reforzamiento-parcial',
    title: 'Efecto del reforzamiento parcial en la extinción',
    summary:
      'Una rata recibe una bolita por cada presión (RFC); la otra, en promedio una de cada cinco (RV 5). Después, ambas pasan a extinción. Después del reforzamiento parcial, la falta de comida es una situación conocida.',
    expected:
      'La rata entrenada con RV 5 sigue presionando mucho más tiempo en la extinción que la entrenada con RFC, aunque recibió menos comida (fig. 9.13): es el efecto del reforzamiento parcial en la extinción.',
    source: { chapter: 9, pages: '384-387', figures: '9.13' },
    groups: (
      [
        ['Continuo (RFC)', { type: 'CRF' }],
        ['Parcial (RV 5)', { type: 'VR', value: 5 }],
      ] as const
    ).map(([name, schedule]) => ({
      name,
      protocol: operant(`Reforzamiento parcial: ${name}`, [
        { name: 'Entrenamiento', schedule: { ...schedule }, durationS: 900 },
        { name: 'Extinción', schedule: { type: 'EXT' }, durationS: 2700 },
      ]),
    })),
  },
];

/** Discrimination training shared by the conditioned-reinforcement groups (as in `discriminacion-luz`). */
const DISCRIMINATION: OperantPhaseDef[] = [
  { name: 'Entrenamiento (IV 30 s)', schedule: { type: 'VI', value: 30 }, durationS: 600 },
  {
    name: 'Discriminación (luz: IV 30 s · oscuridad: extinción)',
    schedule: {
      type: 'MULT',
      componentS: 60,
      components: [
        { stimulus: 'L', schedule: { type: 'VI', value: 30 } },
        { stimulus: null, schedule: { type: 'EXT' } },
      ],
    },
    durationS: 3600,
  },
];

const REINFORCEMENT_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'hiperbola-herrnstein',
    title: 'Hipérbola de Herrnstein',
    summary:
      'Cinco ratas bien entrenadas presionan una sola palanca, cada una con un programa de intervalo variable distinto, desde muy rico (IV 10 s) hasta muy pobre (IV 240 s). Al final se compara cuántas presiones por minuto da cada rata con cuántos reforzadores por hora obtiene. En la caja también hay otras cosas que hacer (asearse, explorar), que la rata encuentra reforzantes por sí mismas.',
    expected:
      'La tasa de respuesta crece con la tasa de reforzamiento, primero rápido y después cada vez menos, hasta estabilizarse: una hipérbola, B = k·R/(R + Re) (fig. 7.11). k es la tasa máxima y Re el reforzamiento que dan las demás conductas. Es la ley de igualación aplicada a una sola palanca: la rata reparte su tiempo entre presionar y "todo lo demás".',
    source: { chapter: 7, pages: '264-266', figures: '7.11' },
    figure: 'herrnstein',
    groups: ([10, 30, 60, 120, 240] as const).map((value) => ({
      name: `IV ${value} s`,
      protocol: operant(`Hipérbola de Herrnstein: IV ${value} s`, [
        { name: `IV ${value} s`, schedule: { type: 'VI', value }, durationS: 3600 },
      ]),
    })),
  },
  {
    id: 'reforzamiento-condicionado',
    title: 'Reforzamiento condicionado: la luz como reforzador',
    summary:
      'Dos ratas aprenden que con la luz encendida las presiones dan comida (IV 30 s) y a oscuras no (extinción); a oscuras casi no presionan. En la prueba cambia una regla para una de ellas: si presiona a oscuras, se enciende la luz. La luz nunca da comida por sí sola. La otra rata sigue igual que antes: la luz se enciende y se apaga cada minuto, haga lo que haga.',
    expected:
      'Cuando presionar a oscuras enciende la luz, las presiones a oscuras aumentan: la luz, que señalaba la comida, se ha vuelto un reforzador condicionado (secundario). Su valor es pavloviano: lo adquirió por su relación con la comida (pp. 254-255). En la rata de control, las presiones a oscuras siguen bajas.',
    source: { chapter: 7, pages: '254-255' },
    groups: [
      {
        name: 'Presionar a oscuras enciende la luz',
        protocol: {
          ...operant('Reforzamiento condicionado', [
            ...DISCRIMINATION,
            {
              name: 'Prueba: presionar a oscuras enciende la luz',
              schedule: {
                type: 'CHAIN',
                components: [
                  { stimulus: null, schedule: { type: 'FR', value: 1 } },
                  { stimulus: 'L', schedule: { type: 'VI', value: 30 } },
                ],
              },
              durationS: 1800,
            },
          ]),
          stimuli: [LIGHT],
        },
      },
      {
        name: 'Control: la luz no depende de la rata',
        protocol: {
          ...operant('Reforzamiento condicionado: control', [
            ...DISCRIMINATION,
            { ...(DISCRIMINATION[1] as OperantPhaseDef), name: 'Prueba: la luz sigue alternando cada minuto', durationS: 1800 },
          ]),
          stimuli: [LIGHT],
        },
      },
    ],
  },
  {
    id: 'cadena-conducta',
    title: 'Cadena de conducta',
    summary:
      'Para conseguir cada bolita la rata debe completar tres eslabones seguidos, cada uno con un programa IV 20 s. En la cadena, cada eslabón tiene su señal: primero la caja sin estímulos, al completarlo suena un tono y al completar el del tono se enciende la luz; completar el de la luz da la comida y la cadena vuelve a empezar. En el programa "tándem" los requisitos son los mismos, pero nada cambia en la caja entre un eslabón y otro.',
    expected:
      'En la cadena, cada señal refuerza la respuesta anterior y marca la ocasión para la siguiente (fig. 7.6). Su valor depende de lo cerca que está de la comida, de modo que la rata presiona cada vez más rápido a medida que avanza y muy poco en el primer eslabón, menos que en el tándem, donde nada le indica que está lejos de la comida.',
    source: { chapter: 7, pages: '255-256', figures: '7.6' },
    groups: (
      [
        ['Cadena: nada → tono → luz → comida', [null, 'T', 'L']],
        ['Tándem: sin señales', [null, null, null]],
      ] as const
    ).map(([name, links]) => ({
      name,
      protocol: {
        ...operant(`Cadena de conducta: ${name}`, [
          { name: 'Entrenamiento (IV 20 s)', schedule: { type: 'VI', value: 20 }, durationS: 300 },
          {
            name: links[1] === null ? 'Tándem IV 20 s · IV 20 s · IV 20 s' : 'Cadena IV 20 s → IV 20 s → IV 20 s',
            schedule: { type: 'CHAIN', components: links.map((stimulus) => ({ stimulus, schedule: { type: 'VI', value: 20 } })) },
            durationS: 3600,
          },
        ]),
        stimuli: links[1] === null ? [] : [TONE, LIGHT],
      },
    })),
  },
  {
    id: 'clic-demora',
    title: 'Un reforzador condicionado salva la demora',
    summary:
      'Tres ratas sin entrenar aprenden a presionar la palanca (IV 15 s). Para una la bolita cae enseguida; para las otras dos cae 8 s después de la presión. En una de ellas el comedero hace "clic" en el momento de la presión, como en el adiestramiento con clicker. El clic ya se había emparejado con la comida al enseñarle a comer del comedero.',
    expected:
      'Con 8 s de demora el aprendizaje es mucho más lento (fig. 2.15). El clic, un reforzador condicionado que llega sin demora, recupera gran parte de lo perdido: es una de las funciones más importantes del reforzamiento condicionado (p. 255).',
    source: { chapter: 7, pages: '255' },
    groups: (
      [
        ['Sin demora', 0, false],
        ['Demora de 8 s', 8, false],
        ['Demora de 8 s con clic', 8, true],
      ] as const
    ).map(([name, delayS, delayCue]) => ({
      name,
      protocol: operant(
        `Clic y demora: ${name}`,
        [{ name: 'Adquisición (IV 15 s)', schedule: { type: 'VI', value: 15 }, durationS: 2400, delayS, delayCue }],
        { initialStrength: DEFAULT_OPERANT_PARAMS.operantLevel },
      ),
    })),
  },
];

/** Green et al. (1981) design: the small reward comes `d` s after the choice, the large one 4 s later. */
function selfControl(name: string, small: number, large: number): DelayChoiceProtocol {
  const phases: DelayChoicePhaseDef[] = [0, 2, 4, 8, 16, 24].map((d) => ({
    name: `Elección ${d + 4} s antes de la recompensa grande`,
    trials: 30,
    options: [
      { magnitude: small, delayS: d },
      { magnitude: large, delayS: d + 4 },
    ],
  }));
  return { version: 1, kind: 'delay-choice', name, params: { ...DEFAULT_DELAY_CHOICE_PARAMS }, phases };
}

const SELF_CONTROL_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'autocontrol',
    title: 'Impulsividad y autocontrol (regla de Ainslie-Rachlin)',
    summary:
      'En cada ensayo la rata elige entre dos palancas. La izquierda da una recompensa pequeña antes (2 bolitas) y la derecha una más grande 4 s después (3 bolitas). De un bloque a otro, ambas recompensas se alejan del momento de la elección por igual: la diferencia de 4 s nunca cambia. Cada bloque empieza con 4 ensayos forzados (una sola palanca) para que la rata conozca ambas opciones. En el segundo grupo, la recompensa grande es de 5 bolitas.',
    expected:
      'Cuando la elección ocurre poco antes de las recompensas, la rata es impulsiva y elige la pequeña. Cuando la elección ocurre mucho antes, prefiere la grande: autocontrol (fig. 7.14, Green et al., 1981). El valor de cada recompensa cae con su demora de forma hiperbólica (fig. 7.12), así que las curvas se cruzan (fig. 7.13). Aumentar la recompensa demorada favorece el autocontrol a cualquier distancia (pp. 269-270).',
    source: { chapter: 7, pages: '266-271', figures: '7.12-7.14' },
    groups: [
      { name: '2 bolitas antes o 3 bolitas 4 s después', protocol: selfControl('Autocontrol: 2 vs 3 bolitas', 2, 3) },
      { name: '2 bolitas antes o 5 bolitas 4 s después', protocol: selfControl('Autocontrol: 2 vs 5 bolitas', 2, 5) },
    ],
  },
];

/** Prices (fixed ratios) of the demand curve, one daily session each. */
export const DEMAND_PRICES = [1, 3, 10, 30, 100, 300] as const;

const DEMAND_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'curva-demanda',
    title: 'Curvas de demanda: necesidades y lujos',
    summary:
      'Economía cerrada: la rata obtiene en la caja todo lo que consume en el día. Cada sesión de 60 min es un día con un "precio" distinto: el número de presiones que cuesta cada bolita (RF 1, 3, 10, 30, 100 y 300). La primera rata trabaja por comida y tiene hambre: es una necesidad. La segunda trabaja por agua azucarada sin tener hambre: es un lujo, como la estimulación cerebral en el estudio de Hursh y Natelson (1981). Ambas se sacian con unas 60 bolitas.',
    expected:
      'El consumo baja a medida que sube el precio (fig. 7.15). La demanda de comida es inelástica: la rata sigue comiendo casi lo mismo aunque el precio se multiplique por 30, y solo cae cuando ya no le alcanza el tiempo. La demanda del lujo es elástica: cae en cuanto el precio sube un poco.',
    source: { chapter: 7, pages: '272-274', figures: '7.15' },
    figure: 'demand',
    groups: (
      [
        ['Comida con hambre (necesidad)', 1],
        ['Agua azucarada sin hambre (lujo)', 0.3],
      ] as const
    ).map(([name, drive]) => ({
      name,
      protocol: operant(
        `Curva de demanda: ${name}`,
        DEMAND_PRICES.map((value) => ({ name: `Precio RF ${value}`, schedule: { type: 'FR', value }, durationS: 3600, drive, satiation: 60 })),
      ),
    })),
  },
];


/** Punishment sessions (15 min each) on a VI 60 s food baseline. */
const PUNISH_SESSIONS = 10;
const VI60 = { type: 'VI', value: 60 } as const;
const PUNISH_VR10 = { type: 'VR', value: 10 } as const;

function punishmentSessions(name: string, punishment: OperantPhaseDef['punishment']): OperantProtocol {
  return operant(name, [
    { name: 'Línea base (IV 60 s)', schedule: { ...VI60 }, durationS: 900 },
    ...Array.from({ length: PUNISH_SESSIONS }, (_, i) => ({
      name: punishment ? `Sesión ${i + 1} con castigo` : `Sesión ${i + 1} sin castigo`,
      schedule: { ...VI60 },
      durationS: 900,
      ...(punishment ? { punishment: { ...punishment, schedule: { ...punishment.schedule } } } : {}),
    })),
  ]);
}

const PUNISHMENT_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'demora-castigo',
    title: 'Demora del castigo (Church)',
    summary:
      'Tres ratas presionan la palanca por comida en un programa de intervalo variable de 60 s. Tras una sesión de línea base, en cada una de 10 sesiones de 15 min, alrededor de una de cada diez presiones (RV 10) recibe un choque en la rejilla: enseguida, o 5 s después. El control nunca recibe choques. La medida es la razón de supresión de cada sesión respecto de la línea base.',
    expected:
      'El castigo inmediato suprime mucho más las presiones que el demorado (fig. 2.15B): con 5 s de demora la rata asocia peor el choque con la presión que lo produjo. Aun así, el castigo demorado suprime algo, porque los choques ocurren en la caja y la caja misma da miedo. El control se mantiene cerca de 0.5.',
    source: { chapter: 2, pages: '66-68', figures: '2.15B' },
    figure: 'suppression',
    groups: (
      [
        ['Control (sin choques)', null],
        ['Castigo con 5 s de demora', 5],
        ['Castigo inmediato', 0],
      ] as const
    ).map(([name, delayS]) => ({
      name,
      protocol: punishmentSessions(
        `Demora del castigo: ${name}`,
        delayS === null ? undefined : { schedule: { ...PUNISH_VR10 }, intensity: 0.8, delayS },
      ),
    })),
  },
  {
    id: 'intensidad-castigo',
    title: 'Intensidad del castigo (Camp, Raymond y Church)',
    summary:
      'Cinco ratas presionan la palanca por comida (IV 60 s). Tras la línea base, durante 10 sesiones alrededor de una de cada diez presiones (RV 10) produce un choque de distinta intensidad en cada grupo: 0.1, 0.3, 0.5 o 2 miliamperios (mA). El control no recibe choques.',
    expected:
      'Cuanto más intenso el choque, más se suprimen las presiones (fig. 2.17B): con 0.1 mA casi nada, con 2 mA la rata casi deja de presionar. Es el equivalente aversivo de la magnitud del reforzador: un O más grande produce más aprendizaje.',
    source: { chapter: 2, pages: '69-70', figures: '2.17B' },
    figure: 'suppression',
    groups: (
      [
        ['Control (sin choques)', null],
        ['0.1 mA', 0.04],
        ['0.3 mA', 0.2],
        ['0.5 mA', 1],
        ['2 mA', 3],
      ] as const
    ).map(([name, intensity]) => ({
      name,
      protocol: punishmentSessions(
        `Intensidad del castigo: ${name}`,
        intensity === null ? undefined : { schedule: { ...PUNISH_VR10 }, intensity },
      ),
    })),
  },
  {
    id: 'castigo-dos-palancas',
    title: 'Castigo: lo que se aprende sobre la caja y sobre la respuesta (Bolles et al.)',
    summary:
      'La rata presiona dos palancas, cada una con un programa IV 60 s de comida, y las usa por igual. Luego, en dos sesiones de 45 min, una de cada diez presiones de la palanca izquierda (RV 10) produce un choque; la derecha nunca. En el original las dos respuestas eran empujar y tirar de la misma palanca (fig. 10.14) o presionar y levantar dos palancas (fig. 10.15); aquí son dos palancas. El modelo aprende dos cosas a la vez: que la caja anuncia choques (E-C, pavloviano, rápido) y que la presión izquierda los produce (R-C, instrumental, más lento).',
    expected:
      'Al principio bajan las dos palancas: la caja da miedo y la rata se congela (E-C). Con el tiempo, la rata aprende cuál respuesta trae el choque: la palanca derecha vuelve a su nivel, mientras que la izquierda queda baja (R-C). El aprendizaje sobre los estímulos aparece primero y el de la respuesta, después (pp. 443-444).',
    source: { chapter: 10, pages: '442-445', figures: '10.14-10.15' },
    groups: [
      {
        name: 'Castigo de la palanca izquierda',
        protocol: choice('Castigo de una de dos palancas', [
          { name: 'Línea base: concurrente IV 60 s IV 60 s', schedules: [{ ...VI60 }, { ...VI60 }], durationS: 1800 },
          ...[1, 2].map((n) => ({
            name: `Sesión ${n}: castigo de la izquierda`,
            schedules: [{ ...VI60 }, { ...VI60 }] as [ScheduleDef, ScheduleDef],
            durationS: 2700,
            punishment: { schedule: { ...PUNISH_VR10 }, intensity: 1, side: 0 as const },
          })),
        ]),
      },
    ],
  },
];

function aversive(name: string, phases: AversivePhaseDef[], response?: AvoidanceResponse): AversiveProtocol {
  return { version: 1, kind: 'aversive', name, params: { ...DEFAULT_AVERSIVE_PARAMS, ...(response ? { ...AVOIDANCE_RESPONSE_PARAMS[response], response } : {}) }, phases };
}

/** Learned helplessness test: escape/avoidance with a warning signal in a different box (Seligman & Maier, 1967). */
const HELPLESSNESS_TEST: AversivePhaseDef = {
  name: 'Fase 2: prueba de escape en la caja B',
  procedure: 'signaled',
  trials: 10,
  warningS: 10,
  maxShockS: 8,
  itiMeanS: 60,
  box: 'B',
  newResponse: true,
};
const HELPLESSNESS_SHOCKS = 64;

const AVOIDANCE_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'evitacion-senalada',
    title: 'Evitación señalada y teoría de los dos factores (Mowrer y Lamoureaux)',
    summary:
      'En cada ensayo suena un tono de aviso de 10 s. Si la rata presiona la palanca durante el tono, evita el choque; si no, el choque llega al final del tono y dura hasta que presiona (escape). En el primer grupo la presión apaga el tono; en el segundo, el tono sigue 10 s más, como en el experimento de Mowrer y Lamoureaux (1942), que se hizo en una caja de dos compartimentos. Son 100 ensayos.',
    expected:
      'Según la teoría de los dos factores (fig. 10.2), el tono se vuelve un estímulo de miedo (factor 1) y apagarlo refuerza la presión porque reduce el miedo (factor 2). Por eso el grupo que apaga el tono aprende a evitar mucho mejor. Aun así, presionar una palanca es una respuesta de evitación difícil para la rata: el miedo la hace congelarse, una reacción de defensa propia de la especie que compite con la presión (Bolles, p. 420). Cuando la rata ya evita casi siempre, el miedo al tono empieza a bajar (fig. 10.3).',
    source: { chapter: 10, pages: '412-420', figures: '10.1-10.3' },
    groups: (
      [
        ['La presión apaga el tono', true],
        ['El tono sigue 10 s tras la presión', false],
      ] as const
    ).map(([name, csTerminates]) => ({
      name,
      protocol: aversive(`Evitación señalada: ${name}`, [
        { name: 'Entrenamiento de evitación', procedure: 'signaled', trials: 100, warningS: 10, maxShockS: 30, itiMeanS: 60, csTerminates },
      ]),
    })),
  },
  {
    id: 'evitacion-sidman',
    title: 'Evitación de Sidman (sin señal)',
    summary:
      'No hay ningún aviso. Si la rata no presiona, recibe un choque breve cada 5 s (intervalo choque-choque). Cada presión aplaza el siguiente choque (intervalo respuesta-choque). En el primer grupo, la presión da 20 s sin choques; en el segundo, solo 2.5 s, menos que los 5 s del intervalo choque-choque. Dos sesiones de 60 min.',
    expected:
      'Con 20 s de respuesta-choque, la rata aprende a presionar y los choques por minuto bajan mucho (fig. 10.4), aunque no haya ninguna señal. Según Anger (1963), el tiempo que pasa desde la última presión hace de señal: el miedo crece mientras corre el reloj, y presionar lo reinicia. Herrnstein lo explica más simple: la presión reduce la tasa de choques. Con 2.5 s, presionar acerca el choque en vez de alejarlo, y la rata no aprende.',
    source: { chapter: 10, pages: '416-418', figures: '10.4' },
    groups: (
      [
        ['Respuesta-choque 20 s', 20],
        ['Respuesta-choque 2.5 s', 2.5],
      ] as const
    ).map(([name, rsS]) => ({
      name,
      protocol: aversive(`Evitación de Sidman: ${name}`, [
        { name: 'Sesión 1', procedure: 'sidman', durationS: 3600, ssS: 5, rsS },
        { name: 'Sesión 2', procedure: 'sidman', durationS: 3600, ssS: 5, rsS },
      ]),
    })),
  },
  {
    id: 'evitacion-transferencia',
    title: 'Transferencia pavloviana a la evitación: EC+ y EC− (Rescorla y LoLordo, 1965)',
    summary:
      'En el original eran perros que cruzaban la valla de una caja de dos compartimentos; aquí es una rata en una caja así. Primero aprende la evitación de Sidman: si no cruza, recibe un choque breve cada 5 s, y cada cruce lo aplaza 20 s (dos sesiones de 60 min). Después, encerrada en un lado, recibe condicionamiento pavloviano: un tono seguido de choque (EC+) y el tono junto con una luz sin choque, de modo que la luz se vuelve un inhibidor del miedo (EC−). En la prueba vuelve a la evitación de Sidman y, de vez en cuando, se presenta el tono o la luz durante 30 s.',
    expected:
      'Con el tono (EC+), la rata cruza mucho más que en los 30 s anteriores; con la luz (EC−), cruza menos que en la línea base (fig. 9.15). Los estímulos nunca se emparejaron con la respuesta, pero el miedo que excitan o inhiben cambia la motivación de la respuesta de evitación. Es una transferencia pavloviano-instrumental: un estado central de miedo, no una respuesta periférica, motiva la evitación (Rescorla y Solomon, 1967).',
    source: { chapter: 9, pages: '387-389', figures: '9.15' },
    figure: 'avoidance-transfer',
    groups: [
      {
        name: 'EC+ (tono) y EC− (luz)',
        protocol: aversive('Transferencia a la evitación: EC+ y EC−', [
          { name: 'Evitación de Sidman: sesión 1', procedure: 'sidman', durationS: 3600, ssS: 5, rsS: 20 },
          { name: 'Evitación de Sidman: sesión 2', procedure: 'sidman', durationS: 3600, ssS: 5, rsS: 20 },
          {
            name: 'Condicionamiento pavloviano sin palanca: tono → choque, tono + luz → nada',
            procedure: 'pavlovian',
            box: 'B',
            csS: 10,
            itiMeanS: 60,
            pavlovianTrials: [
              { cues: ['T'], shock: true, count: 20 },
              { cues: ['T', 'L'], shock: false, count: 20 },
            ],
          },
          {
            name: 'Prueba: tono y luz durante la evitación',
            procedure: 'transfer',
            durationS: 3600,
            ssS: 5,
            rsS: 20,
            csS: 30,
            probes: [
              { cues: ['T'], count: 8 },
              { cues: ['L'], count: 8 },
            ],
          },
        ], 'shuttle'),
      },
    ],
  },
  {
    id: 'evitacion-respuesta-bolles',
    title: 'La respuesta importa: apagar el aviso y evitar el choque (Bolles, Stokes y Younger, 1966)',
    summary:
      'Ocho grupos de ratas reciben 80 ensayos con un aviso de 10 s seguido de un choque, que dura hasta que la rata responde (escape). La mitad responde cruzando al otro lado de una caja de dos compartimentos y la otra mitad girando una rueda de actividad. En cada aparato hay cuatro grupos: la respuesta durante el aviso puede apagarlo o no, y puede evitar el choque o no.',
    expected:
      'En la caja de dos compartimentos, apagar el aviso pesa mucho: con las dos cosas las ratas responden en un 70 % de los ensayos, solo con evitar un 40 %, solo con apagar un 31 % y con ninguna un 9 %. En la rueda, lo que más pesa es evitar el choque: 85 % con las dos, 75 % solo con evitar, 38 % solo con apagar y 26 % con ninguna (fig. 10.5). Apagar el aviso no es un reforzador general, como suponía la teoría de los dos factores: su papel depende de la respuesta. Correr en la rueda se parece a huir, una reacción de defensa propia de la especie (Bolles).',
    source: { chapter: 10, pages: '418-421', figures: '10.5' },
    figure: 'avoidance-factorial',
    groups: (['shuttle', 'wheel'] as const).flatMap((response) =>
      (
        [
          [true, true],
          [false, true],
          [true, false],
          [false, false],
        ] as const
      ).map(([csTerminates, avoidable]) => {
        const place = response === 'shuttle' ? 'Caja' : 'Rueda';
        const name = `${place}: ${csTerminates ? 'apaga el aviso' : 'no apaga el aviso'}, ${avoidable ? 'evita el choque' : 'no evita el choque'}`;
        return {
          name,
          protocol: aversive(
            `Bolles et al.: ${name.toLowerCase()}`,
            [{ name: 'Entrenamiento: 80 ensayos', procedure: 'signaled', trials: 80, warningS: 10, maxShockS: 30, itiMeanS: 60, csTerminates, csAfterResponseS: 10, avoidable }],
            response,
          ),
        };
      }),
    ),
  },
  {
    id: 'congelamiento-evitacion',
    title: 'Congelarse para evitar el choque, y congelarse castigado (Bolles y Riley, 1973)',
    summary:
      'Las ratas están en una caja pequeña con evitación de Sidman, pero la respuesta que evita el choque es quedarse congeladas: si se mueven, reciben un choque breve cada 5 s, y mientras están congeladas el siguiente choque se aplaza 15 s. Tras 5 minutos, un grupo sigue igual 35 minutos más. En el otro, la contingencia se invierte: cuando la rata lleva 15 s congelada recibe un choque, y otro cada 5 s mientras siga congelada.',
    expected:
      'Las ratas que evitan con el congelamiento se congelan casi todo el tiempo desde el principio. Las castigadas bajan enseguida a un 60 % y se quedan ahí, sin bajar más (fig. 10.8A). Todo se explica por lo que pasa después de cada choque: una ráfaga de actividad de unos segundos y luego congelamiento por mucho tiempo (fig. 10.8B). El congelamiento lo provocan los choques, no lo controlan sus consecuencias: es una respuesta respondiente, no operante (p. 424).',
    source: { chapter: 10, pages: '422-424', figures: '10.8' },
    figure: 'freezing-avoidance',
    groups: ([false, true] as const).map((punish) => ({
      name: punish ? 'Congelarse se castiga' : 'Congelarse evita el choque',
      protocol: aversive(`Bolles y Riley: ${punish ? 'congelamiento castigado' : 'congelamiento como evitación'}`, [
        { name: 'Inicio: congelarse evita el choque (5 min)', procedure: 'freeze-avoid', durationS: 300, ssS: 5, rsS: 15 },
        punish
          ? { name: 'Congelarse se castiga (35 min)', procedure: 'freeze-punish', durationS: 35 * 60, ssS: 5, rsS: 15 }
          : { name: 'Congelarse evita el choque (35 min)', procedure: 'freeze-avoid', durationS: 35 * 60, ssS: 5, rsS: 15 },
      ]),
    })),
  },
  {
    id: 'desamparo-aprendido',
    title: 'Desamparo aprendido: diseño triádico (Seligman y Maier)',
    summary:
      'Fase 1, en la caja A: un grupo recibe 64 choques que puede apagar presionando la palanca (escapables). Otro recibe 64 choques que no puede controlar, de duración parecida a la de los escapes del primer grupo (inescapables). En el original cada animal de este grupo estaba acoplado a uno del primero; aquí se iguala la duración media de los choques. El tercer grupo pasa el mismo tiempo sin choques. Un cuarto grupo recibe primero choques escapables y después los inescapables (inmunización). Fase 2, en la caja B: la respuesta que funciona es otra, así que todos empiezan de cero. Pueden evitar el choque respondiendo durante un aviso de 10 s, o escapar de él; si no lo hacen, termina solo a los 8 s.',
    expected:
      'En la prueba, los grupos con choques escapables o sin choques evitan o cortan unas tres cuartas partes de los choques. El grupo con choques inescapables, cerca de una cuarta parte y a menudo ni siquiera responde (fig. 10.11): aprendió que sus acciones no cambian nada, y esa expectativa le quita motivación y le cuesta aprender. Haber tenido antes control sobre los choques protege de ese efecto (inmunización, p. 432).',
    source: { chapter: 10, pages: '431-436', figures: '10.11' },
    figure: 'escape-test',
    groups: [
      {
        name: 'Escapables',
        protocol: aversive('Desamparo: escapables', [
          { name: 'Fase 1: choques escapables', procedure: 'escape', trials: HELPLESSNESS_SHOCKS, maxShockS: 30, itiMeanS: 60 },
          HELPLESSNESS_TEST,
        ]),
      },
      {
        name: 'Inescapables',
        protocol: aversive('Desamparo: inescapables', [
          { name: 'Fase 1: choques inescapables', procedure: 'inescapable', trials: HELPLESSNESS_SHOCKS, shockS: 5, itiMeanS: 60 },
          HELPLESSNESS_TEST,
        ]),
      },
      {
        name: 'Sin choques',
        protocol: aversive('Desamparo: sin choques', [
          { name: 'Fase 1: tiempo en la caja, sin choques', procedure: 'rest', durationS: HELPLESSNESS_SHOCKS * 65 },
          HELPLESSNESS_TEST,
        ]),
      },
      {
        name: 'Inmunización (escapables y luego inescapables)',
        protocol: aversive('Desamparo: inmunización', [
          { name: 'Fase 0: choques escapables', procedure: 'escape', trials: HELPLESSNESS_SHOCKS, maxShockS: 30, itiMeanS: 60 },
          { name: 'Fase 1: choques inescapables', procedure: 'inescapable', trials: HELPLESSNESS_SHOCKS, shockS: 5, itiMeanS: 60 },
          HELPLESSNESS_TEST,
        ]),
      },
    ],
  },
];

/** Devalued reinforcer: after pairing with illness the rat rejects most of it (Colwill & Rescorla, 1985). */
const DEVALUED = 0.1;
/** Colwill and Rescorla (1990b): the light and the noise reverse which lever earns which outcome. */
const SRO_SIGNALS: ChoiceSignal[] = [
  { stimulus: 'L', outcomes: [0, 1] },
  { stimulus: 'N', outcomes: [1, 0] },
];
const HOLLAND_SESSIONS = [2, 5, 20] as const;

const HABIT_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'devaluacion-reforzador',
    title: 'Devaluación del reforzador (Colwill y Rescorla)',
    summary:
      'La rata tiene dos palancas con programas IV 60 s. La izquierda da bolitas y la derecha, agua azucarada (en el original eran una palanca y una cadena). Tras tres sesiones de entrenamiento, fuera de la caja las bolitas se emparejan con un malestar (cloruro de litio) hasta que la rata las rechaza. Al final vuelve a la caja para una prueba en extinción: ninguna palanca da nada.',
    expected:
      'En la prueba, la rata presiona menos la palanca cuyo resultado fue devaluado, aunque nunca la presionó después de la devaluación (fig. 10.17). Eso muestra que aprendió qué acción lleva a qué resultado (R-C) y que elige según lo que ese resultado vale ahora.',
    source: { chapter: 10, pages: '446-448', figures: '10.17' },
    groups: [
      {
        name: 'Bolitas devaluadas (palanca izquierda)',
        protocol: choice('Devaluación del reforzador', [
          ...[1, 2, 3].map((n) => ({
            name: `Entrenamiento ${n}: izq. → bolitas, der. → agua azucarada`,
            schedules: [{ ...VI60 }, { ...VI60 }] as [ScheduleDef, ScheduleDef],
            durationS: 1800,
          })),
          {
            name: 'Prueba en extinción (bolitas devaluadas)',
            schedules: [{ type: 'EXT' }, { type: 'EXT' }],
            durationS: 1200,
            outcomeValues: [DEVALUED, 1],
          },
        ]),
      },
    ],
  },
  {
    id: 'senal-respuesta-resultado',
    title: 'El estímulo discriminativo indica qué respuesta da qué consecuencia: E‑(R‑C) (Colwill y Rescorla, 1990b)',
    summary:
      'La rata tiene dos palancas, cada una con IV 60 s (en el original eran una palanca y una cadena). Una luz y un ruido se alternan cada 2 minutos. Con la luz, la palanca izquierda (R1) da bolitas y la derecha (R2), agua azucarada; con el ruido es al revés. Así, la luz y el ruido van igual de asociados con las dos respuestas y los dos resultados. Tras cuatro sesiones, fuera de la caja el agua azucarada se empareja con un malestar (cloruro de litio). Al final, una prueba en extinción con la luz y el ruido alternándose cada minuto.',
    expected:
      'Con la luz, la rata presiona menos la palanca derecha (R2), que con la luz daba el agua azucarada devaluada; con el ruido, presiona menos la izquierda (R1), que con el ruido la daba (fig. 10.22). Para hacerlo, tuvo que aprender que R2 lleva al agua azucarada con la luz y que R1 la da con el ruido: el estímulo discriminativo indica una relación respuesta-consecuencia concreta, E-(R-C), como un establecedor de la ocasión en el condicionamiento pavloviano (cap. 5). En el modelo, la rata conoce esas relaciones; lo que muestra la simulación es cómo se ve la prueba.',
    source: { chapter: 10, pages: '455-456', figures: '10.22' },
    figure: 'signal-outcome',
    groups: [
      {
        name: 'Agua azucarada devaluada',
        protocol: {
          ...choice('E-(R-C): luz y ruido', [
            ...[1, 2, 3, 4].map((n) => ({
              name: `Entrenamiento ${n}: luz (R1 → bolitas, R2 → agua azucarada) y ruido (al revés)`,
              schedules: [{ ...VI60 }, { ...VI60 }] as [ScheduleDef, ScheduleDef],
              durationS: 1920,
              signals: { componentS: 120, components: SRO_SIGNALS },
            })),
            {
              name: 'Prueba en extinción con la luz y el ruido (agua azucarada devaluada)',
              schedules: [{ type: 'EXT' }, { type: 'EXT' }],
              durationS: 960,
              outcomeValues: [1, DEVALUED],
              signals: { componentS: 60, components: SRO_SIGNALS },
            },
          ]),
          stimuli: [
            { id: 'L', label: 'Luz', kind: 'light', alpha: 0.3 },
            { id: 'N', label: 'Ruido', kind: 'noise', alpha: 0.3 },
          ],
        },
      },
    ],
  },
  {
    id: 'sobreentrenamiento-habito',
    title: 'Del acto al hábito: sobreentrenamiento y devaluación (Holland)',
    summary:
      'Seis ratas sin entrenar aprenden a presionar la palanca por bolitas (IV 30 s) durante 2, 5 o 20 sesiones de 15 min. Después, fuera de la caja, las bolitas se emparejan con malestar en la mitad de las ratas (devaluadas); en la otra mitad, bolitas y malestar van por separado. Al final, una prueba de 10 min en extinción.',
    expected:
      'Con 2 o 5 sesiones, las ratas devaluadas presionan mucho menos que las no devaluadas: la presión es todavía una acción dirigida a una meta. Con 20 sesiones casi no hay diferencia (fig. 10.23): la presión se volvió un hábito E-R que ya no consulta el valor de la comida.',
    source: { chapter: 10, pages: '456-461', figures: '10.23' },
    figure: 'test-rate',
    groups: HOLLAND_SESSIONS.flatMap((sessions) =>
      ([true, false] as const).map((devalued) => ({
        name: `${sessions} sesiones · ${devalued ? 'devaluada' : 'no devaluada'}`,
        protocol: operant(
          `Hábito: ${sessions} sesiones, ${devalued ? 'devaluada' : 'no devaluada'}`,
          [
            ...Array.from({ length: sessions }, (_, i) => ({ name: `Sesión ${i + 1} (IV 30 s)`, schedule: { type: 'VI' as const, value: 30 }, durationS: 900 })),
            {
              name: devalued ? 'Prueba en extinción (bolitas devaluadas)' : 'Prueba en extinción (bolitas no devaluadas)',
              schedule: { type: 'EXT' as const },
              durationS: 600,
              ...(devalued ? { outcomeValue: DEVALUED } : {}),
            },
          ],
          { initialStrength: DEFAULT_OPERANT_PARAMS.operantLevel },
        ),
      })),
    ),
  },
];

const periodic = (name: string, schedule: 'FT' | 'VT'): PeriodicProtocol => ({
  version: 1,
  kind: 'periodic',
  name,
  params: { ...DEFAULT_PERIODIC_PARAMS },
  phases: [1, 2, 3].map((n) => ({ name: `Sesión ${n}`, schedule, intervalS: 30, durationS: 1800 })),
});

const SUPERSTITION_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'supersticion',
    title: '"Superstición": conductas terminales e interinas (Staddon y Ayres)',
    summary:
      'Una bolita cae cada 30 s, haga lo que haga la rata (tiempo fijo, TF 30 s): nada de lo que hace la produce. La caja tiene un comedero, un bebedero y una rueda para correr. Se registra qué hace la rata según el tiempo transcurrido desde la última bolita, en tres sesiones de 30 min. El segundo grupo recibe la comida cada 30 s en promedio, en momentos impredecibles (tiempo variable, TV 30 s).',
    expected:
      'Skinner (1948) pensaba que la comida reforzaría por accidente cualquier conducta que coincidiera con ella. Con TF aparece, en cambio, un patrón ordenado (fig. 10.13B). Justo después de comer, la rata bebe y luego corre en la rueda (conductas interinas o adjuntivas). Al acercarse la siguiente bolita se queda en el comedero (conducta terminal, una búsqueda focal de comida). Con TV no hay momento previsible para la comida: la rata ya pasa tiempo en el comedero desde poco después de comer, y no hay un pico final tan marcado.',
    source: { chapter: 10, pages: '437-440', figures: '10.13' },
    groups: [
      { name: 'Tiempo fijo 30 s', protocol: periodic('Superstición: TF 30 s', 'FT') },
      { name: 'Tiempo variable 30 s', protocol: periodic('Superstición: TV 30 s', 'VT') },
    ],
  },
];

/**
 * Food-cup entries (goal tracking). Values are illustrative; see
 * docs/parametros.md ("Entrada al comedero").
 */
export const GOAL_TRACKING: GoalTrackingDef = { baseEntriesPerMin: 3, gainEntriesPerMin: 60, eatDurationS: 3 };

/** A protocol learned with Wagner's SOP model in real time. */
function sop(p: PavlovianProtocol): PavlovianProtocol {
  return { ...p, timing: { model: 'sop' } };
}

const TIMING_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'intervalo-huella',
    title: 'Intervalo de huella: cuanto más separados, menos condicionamiento',
    summary:
      'Tres grupos reciben un tono de 10 s y un choque breve. En el primero el choque llega al terminar el tono (demora). En los otros dos llega 10 s o 30 s después de que el tono se apaga (huella). El aprendizaje se simula con el modelo SOP de Wagner, que sigue en tiempo real cuánto del tono y del choque está activo en la memoria.',
    expected:
      'El condicionamiento es mejor cuanto menor es el intervalo entre el EC y el EI (fig. 2.16A). Con 10 s de huella hay menos aprendizaje, y con 30 s casi nada: la "huella" del tono en la memoria (A1) se ha desvanecido antes de que llegue el choque (fig. 4.15B).',
    source: { chapter: 2, pages: '68 (también cap. 3, pp. 91-92; modelo: cap. 4, pp. 144-147)', figures: '2.16, 4.15' },
    groups: ([0, 10, 30] as const).map((trace) => ({
      name: trace === 0 ? 'Demora (sin huella)' : `Huella de ${trace} s`,
      protocol: sop(protocol(`Intervalo de huella: ${trace} s`, [TONE], [phase('Condicionamiento', [plus(['T'], 20)], { traceIntervalS: trace })])),
    })),
  },
  {
    id: 'arreglos-temporales',
    title: 'Arreglos temporales: demora, huella y hacia atrás',
    summary:
      'Tres maneras de ordenar en el tiempo un tono de 10 s y un choque breve (fig. 3.9). Demora: el choque llega al final del tono. Huella: llega 10 s después de que el tono termina. Hacia atrás: el choque llega primero y el tono empieza 10 s después. Modelo SOP.',
    expected:
      'Regla práctica: el condicionamiento funciona mejor cuando el EC anuncia el EI (p. 91). La demora da el mejor condicionamiento y la huella, menos. Hacia atrás, el tono llega cuando el recuerdo del choque está en A2: se vuelve un inhibidor condicionado, con fuerza negativa (pp. 92 y 147).',
    source: { chapter: 3, pages: '91-92 (modelo: cap. 4, pp. 144-148)', figures: '3.9, 4.15' },
    groups: [
      { name: 'Demora', protocol: sop(protocol('Arreglo: demora', [TONE], [phase('Condicionamiento', [plus(['T'], 20)])])) },
      { name: 'Huella (10 s)', protocol: sop(protocol('Arreglo: huella', [TONE], [phase('Condicionamiento', [plus(['T'], 20)], { traceIntervalS: 10 })])) },
      { name: 'Hacia atrás (10 s)', protocol: sop(protocol('Arreglo: hacia atrás', [TONE], [phase('Condicionamiento', [plus(['T'], 20)], { backwardGapS: 10 })])) },
    ],
  },
  {
    id: 'sop-hacia-atras',
    title: 'SOP: en el condicionamiento hacia atrás, el tiempo lo es (casi) todo',
    summary:
      'Tres grupos de condicionamiento hacia atrás: primero el choque y después un tono de 10 s. Solo cambia el intervalo entre el final del choque y el comienzo del tono: 0 s, 10 s o 5 minutos.',
    expected:
      'Según SOP (p. 147): si el tono sigue de inmediato al choque, el recuerdo del choque aún está en A1 y se aprende excitación. Con 10 s, el choque está en A2 cuando el tono entra en A1, y el tono se vuelve inhibidor. Con 5 minutos, el choque ya está inactivo y no se aprende nada.',
    source: { chapter: 4, pages: '144-148', figures: '4.14, 4.15C' },
    groups: ([0, 10, 300] as const).map((gap) => ({
      name: gap === 0 ? 'Tono justo después del choque' : gap === 10 ? 'Tono 10 s después' : 'Tono 5 min después',
      protocol: sop(
        protocol(`SOP hacia atrás: ${gap} s`, [TONE], [phase('Condicionamiento hacia atrás', [plus(['T'], 20)], { backwardGapS: gap, itiMeanS: Math.max(120, gap + 120) })]),
      ),
    })),
  },  {
    id: 'autopreparacion-ec',
    title: 'Autopreparación del EC (Sunsay, Stetson y Bouton, 2004)',
    summary:
      'Las ratas aprenden que una luz y un tono, cada uno por separado, anuncian una bolita de comida; la medida son las entradas al comedero durante el EC, menos las del mismo tiempo antes. Entre un ensayo y otro pasan unos 18 minutos. El grupo control no recibe nada más. Los otros dos reciben, 60 s antes de cada ensayo, una presentación del mismo EC que se va a emparejar con la comida (preparación con el mismo EC) o del otro EC (preparación con otro EC). El modelo es SOP: un EC presentado hace poco sigue en la memoria a corto plazo (en A2) y no puede volver a A1.',
    expected:
      'El control aprende normalmente y la preparación con el otro EC cambia poco. La preparación con el mismo EC hace más lento el aprendizaje: ese grupo responde menos en todos los bloques (fig. 4.11B). Según Wagner, el EC preparado ya no es sorpresivo, porque una parte de sus elementos sigue en A2: llega menos a A1, provoca menos el recuerdo de la comida y aprende menos. Con un solo sujeto las entradas al comedero varían mucho de un bloque a otro: con 30 por grupo la diferencia se ve clara.',
    source: { chapter: 4, pages: '138-140', figures: '4.11' },
    figure: 'priming',
    groups: (
      [
        ['Control', null],
        ['Preparación con otro EC', 'other'],
        ['Preparación con el mismo EC', 'same'],
      ] as const
    ).map(([name, kind]) => {
      const trial = (cue: string, other: string): TrialTypeDef => ({ cues: [cue], us: true, count: 6, ...(kind ? { prime: { cues: [kind === 'same' ? cue : other], gapS: 60 } } : {}) });
      return {
        name,
        protocol: {
          ...sop(
            protocol(
              `Autopreparación: ${name}`,
              [LIGHT, TONE],
              [1, 2, 3].map((day) => phase(`Sesión ${day}`, [trial('L', 'T'), trial('T', 'L')], { usDurationS: 1, itiMeanS: 1080, ...(day > 1 ? { restDaysBefore: 1 } : {}) })),
            ),
          ),
          rw: { betaReinforced: 0.2, betaNonreinforced: 0.1 },
          goalTracking: GOAL_TRACKING,
        },
      };
    }),
  },
];

/** Serial compound X → Y without US (Bouton, 2016, pp. 83-84). */
const serial = (cues: string[], then: string[], count: number): TrialTypeDef => ({ cues, then, us: false, count });
const usAlone = (count: number): TrialTypeDef => ({ cues: [], us: true, count });

/** Test with several probe trials and no learning. */
const probe = (cues: string[], count = 4) => phase('Prueba', [minus(cues, count)], { learning: false, order: 'sequential' });

/** Second-order conditioning and sensory preconditioning share stimuli and timing. */
function linkGroups(
  kind: 'second' | 'spc',
): ExperimentGroup[] {
  const lPlus = phase('Luz-choque', [plus(['L'], 8)]);
  const lExt = phase('Extinción de la luz', [minus(['L'], 20)]);
  const pairing = phase(kind === 'second' ? 'Tono → luz' : 'Tono → luz (sin choque)', [serial(['T'], ['L'], kind === 'second' ? 6 : 8)]);
  const unpaired = phase('Tono y luz por separado', [minus(['T'], kind === 'second' ? 6 : 8), minus(['L'], kind === 'second' ? 6 : 8)]);
  const prefix = kind === 'second' ? 'Segundo orden' : 'Precondicionamiento sensorial';
  const orders: [string, PhaseDef[]][] =
    kind === 'second'
      ? [
          ['Segundo orden', [lPlus, pairing, probe(['T'])]],
          ['Segundo orden + extinción de la luz', [lPlus, pairing, lExt, probe(['T'])]],
          ['Control no emparejado', [lPlus, unpaired, probe(['T'])]],
        ]
      : [
          ['Precondicionamiento', [pairing, lPlus, probe(['T'])]],
          ['Precondicionamiento + extinción de la luz', [pairing, lPlus, lExt, probe(['T'])]],
          ['Control no emparejado', [unpaired, lPlus, probe(['T'])]],
        ];
  return orders.map(([name, phases]) => ({
    name,
    protocol: protocol(`${prefix}: ${name.toLowerCase()}`, [TONE, LIGHT], phases),
  }));
}


const ASSOCIATIVE_STRUCTURE_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'espaciamiento-ensayos',
    title: 'Espaciamiento de los ensayos: masivos y espaciados',
    summary:
      'Tres grupos reciben 12 emparejamientos de un tono con un choque. Masivo: tono de 10 s cada 30 s. Espaciado: tono de 10 s cada 2 minutos. "Masivo" lento: todo multiplicado por 6, tono de 60 s cada 3 minutos. La regla de Gibbon y Balsam dice que lo que importa es la razón entre el tiempo entre EI (C) y la duración del EC (T).',
    expected:
      'El grupo espaciado aprende más rápido que el masivo. El grupo "masivo lento" aprende tan despacio como el masivo, aunque sus ensayos estén más separados: su razón C/T es la misma (3), mientras que la del espaciado es 13. Con la idea del repaso (Wagner, Rudy y Whitlow) en cambio, el grupo lento debería aprender mejor que el masivo.',
    source: { chapter: 3, pages: '92-93', figures: '3.10' },
    groups: (
      [
        ['Masivo (EC 10 s, cada 30 s)', 10, 20],
        ['Espaciado (EC 10 s, cada 2 min)', 10, 110],
        ['Masivo lento (EC 60 s, cada 3 min)', 60, 120],
      ] as const
    ).map(([name, cs, iti]) => ({
      name,
      protocol: {
        ...protocol(`Espaciamiento: ${name.toLowerCase()}`, [TONE], [
          phase('Condicionamiento', [plus(['T'], 12)], { csDurationS: cs, itiMeanS: iti, itiDistribution: 'fixed', usDurationS: 0.5 }),
          test(['T']),
        ]),
        trialSpacing: { model: 'ratio' as const },
      },
    })),
  },
  {
    id: 'bloqueo-supresion',
    title: 'Bloqueo medido con la razón de supresión (Kamin, 1969)',
    summary:
      'El diseño original de Kamin, con ratas que presionan la palanca por comida. Grupo de bloqueo: primero un ruido se empareja con el choque; luego el ruido y una luz juntos se emparejan con el choque. Grupo control: solo los ensayos del compuesto. Al final se prueba la luz sola y se mide cuánto suprime las presiones.',
    expected:
      'En la prueba, la luz casi no suprime las presiones en el grupo de bloqueo (razón cerca de 0.5) y las suprime mucho en el control (razón cerca de 0). El ruido ya anunciaba el choque, así que la luz no añadía información.',
    source: { chapter: 3, pages: '103-105', figures: '3.15' },
    groups: (
      [
        ['Bloqueo', true],
        ['Control', false],
      ] as const
    ).map(([name, pretrain]) => ({
      name,
      protocol: cer(
        protocol(`Bloqueo con supresión: ${name.toLowerCase()}`, [LIGHT, NOISE], [
          ...(pretrain ? [cerPhase('Fase 1: ruido-choque', [plus(['N'], 16)])] : []),
          cerPhase('Fase 2: ruido + luz-choque', [plus(['L', 'N'], 8)]),
          { ...cerPhase('Prueba', [minus(['L'], 3)]), learning: false },
        ]),
      ),
    })),
  },
  {
    id: 'entrada-comedero',
    title: 'Entrada condicionada al comedero (seguimiento de la meta)',
    summary:
      'Un tono de 10 s termina con la entrega de una bolita de comida en el comedero. La rata mete el hocico en el comedero cada vez más durante el tono, antes de que llegue la comida. La medida es el número de entradas durante el tono comparado con el mismo tiempo justo antes del tono. Un grupo control recibe los tonos y las bolitas por separado.',
    expected:
      'Grupo emparejado: las entradas durante el tono crecen en unos 30 ensayos y quedan muy por encima de las de antes del tono; en la extinción vuelven a bajar. Grupo no emparejado: el tono no aumenta las entradas; incluso las reduce, porque anuncia que no viene comida (se vuelve inhibidor). En cambio, las entradas antes del tono suben mucho, porque la caja misma se asocia con las bolitas sueltas. Por eso la respuesta condicionada se mide como la diferencia entre el tono y el periodo previo.',
    source: { chapter: 3, pages: '89-90', figures: '3.8' },
    groups: (
      [
        ['Tono-comida', [plus(['T'], 100)]],
        ['No emparejado', [minus(['T'], 100), plus([], 100)]],
      ] as const
    ).map(([name, trials]) => {
      const timing: Partial<PhaseDef> = { itiMeanS: 60, csDurationS: 10 };
      const p = protocol(
        `Entrada al comedero: ${name.toLowerCase()}`,
        [TONE],
        [phase('Adquisición', [...trials], timing), phase('Extinción', [minus(['T'], 40)], timing)],
        { enabled: true, alpha: 0.05 },
      );
      return { name, protocol: { ...p, rw: { betaReinforced: 0.2, betaNonreinforced: 0.1 }, goalTracking: GOAL_TRACKING } };
    }),
  },
  {
    id: 'revaluacion-ei',
    title: 'Revaluación del EI por habituación (Rescorla, 1973)',
    summary:
      'Mientras la rata presiona la palanca por comida, una luz de 60 s se empareja con un EI aversivo hasta que la luz suprime las presiones. Luego un grupo recibe el EI solo muchas veces, sin la luz, y se habitúa a él; el otro grupo no. Al final se prueba la luz en ambos grupos. Si la luz evoca una representación del EI (aprendizaje E-E), al devaluar el EI también baja el miedo a la luz.',
    expected:
      'En la prueba, el grupo habituado suprime menos las presiones ante la luz (razón de supresión más alta, más cerca de 0.5) que el grupo control, aunque la luz nunca se volvió a presentar después del condicionamiento. En el modelo, la fuerza de la luz no cambia: lo que cambia es el valor del EI que la luz evoca.',
    source: { chapter: 3, pages: '81-83', figures: '3.3' },
    groups: (
      [
        ['Habituación al EI', true],
        ['Control sin habituación', false],
      ] as const
    ).map(([name, habituate]) => ({
      name,
      protocol: cer(
        protocol(`Revaluación del EI: ${name.toLowerCase()}`, [LIGHT], [
          cerPhase('Fase 1: luz-EI', [plus(['L'], 8)]),
          ...(habituate
            ? [phase('Fase 2: EI solo', [usAlone(20)], { itiMeanS: 60, order: 'sequential', usHabituationRate: 0.15 })]
            : []),
          { ...cerPhase('Prueba', [minus(['L'], 2)]), learning: false },
        ]),
      ),
    })),
  },
  {
    id: 'segundo-orden',
    title: 'Condicionamiento de segundo orden',
    summary:
      'Primero una luz se empareja con un choque hasta que provoca miedo. Después un tono se presenta justo antes de la luz, sin choque. El tono nunca se emparejó con el choque, pero llega a provocar miedo porque la luz actúa como un "EI". Un tercer grupo extingue la luz antes de la prueba, como en Rizley y Rescorla (1972).',
    expected:
      'El tono provoca miedo en los dos grupos de segundo orden y casi nada en el control no emparejado. Extinguir la luz apenas cambia el miedo al tono: en el segundo orden el tono se asocia sobre todo con la respuesta que evocaba la luz (aprendizaje E-R). Con muchos ensayos tono → luz el efecto se debilita, porque la luz se extingue al aparecer sin choque.',
    source: { chapter: 3, pages: '83-84', figures: '3.4' },
    groups: linkGroups('second'),
  },
  {
    id: 'precondicionamiento-sensorial',
    title: 'Precondicionamiento sensorial',
    summary:
      'Primero un tono y una luz se presentan juntos (el tono seguido de la luz), sin ningún EI. Después solo la luz se empareja con el choque. Al probar el tono, este provoca miedo aunque nunca se emparejó con el choque ni con el miedo. Un grupo extingue la luz antes de la prueba.',
    expected:
      'El tono provoca miedo en el grupo de precondicionamiento y casi nada en el control no emparejado. A diferencia del segundo orden, extinguir la luz elimina casi todo el miedo al tono: el tono solo responde a través de la luz que evoca (aprendizaje E-E puro).',
    source: { chapter: 3, pages: '83-84', figures: '3.4' },
    groups: linkGroups('spc'),
  },
];

const STARTLE_NOISE: HabituationStimulusDef = { id: 'N', label: 'Ruido', kind: 'noise', intensity: 1, response: 'startle' };
const habPhase = (name: string, stimulus: string, count: number, isiS: number, restBeforeS?: number): HabituationPhaseDef =>
  restBeforeS === undefined ? { name, stimulus, count, isiS } : { name, stimulus, count, isiS, restBeforeS };
const habituation = (
  name: string,
  stimuli: HabituationStimulusDef[],
  phases: HabituationPhaseDef[],
  blockSize = 10,
  params: Partial<HabituationParams> = {},
): HabituationProtocol => ({
  version: 1,
  kind: 'habituation',
  name,
  stimuli,
  params: { ...DEFAULT_HABITUATION_PARAMS, ...params },
  phases,
  blockSize,
});

const HABITUATION_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'habituacion-sobresalto',
    title: 'Habituación del sobresalto y recuperación espontánea',
    summary:
      'Un ruido breve y fuerte hace que la rata se sobresalte. Si el ruido se repite cada pocos segundos, el sobresalto se vuelve cada vez menos probable: es la habituación. Después de un descanso fuera de la caja, la respuesta vuelve en parte. Un grupo descansa una hora, como en Marlin y Miller (1981), y el otro un día. En cada sesión hay 800 ruidos, uno cada 5 s, y cada punto de la gráfica es el porcentaje de sobresaltos en 80 ruidos, como en la figura del libro.',
    expected:
      'El porcentaje de sobresaltos baja rápido al principio y luego más despacio. Al empezar la segunda sesión vuelve a subir, pero no hasta el nivel inicial (recuperación espontánea parcial), y vuelve a bajar más rápido que en la primera sesión. Tras un día se recupera algo más que tras una hora. En «Los dos procesos», la habituación a corto plazo sube rápido en cada sesión y cae casi a 0 con el descanso (de ahí la recuperación espontánea); la de largo plazo sube despacio y se conserva de una sesión a otra, algo menos tras un día que tras una hora; la sensibilización queda baja con este ruido moderado.',
    source: { chapter: 2, pages: '47-48', figures: '2.3C' },
    figure: 'habituation',
    groups: (
      [
        ['Descanso de 1 hora', 3600],
        ['Descanso de 1 día', 86400],
      ] as const
    ).map(([name, rest]) => ({
      name,
      protocol: habituation(
        `Habituación del sobresalto: ${name.toLowerCase()}`,
        [STARTLE_NOISE],
        [habPhase('Sesión 1', 'N', 800, 5), habPhase('Sesión 2', 'N', 800, 5, rest)],
        // Blocks of 80 bursts, as in fig. 2.3C; the slow short-term process is fitted to it.
        80,
        { baseResponse: 0.63, shortTermRate: 0.0047, shortTermDecayS: 900, longTermRate: 0.00062, longTermForgetDays: 10 },
      ),
    })),
  },
  {
    id: 'habituacion-orientacion',
    title: 'Habituación de la respuesta de orientación a una luz',
    summary:
      'La rata se yergue y mira hacia una luz nueva (respuesta de orientación). Cada día recibe 8 presentaciones de la luz, durante 20 días, como en Hall y Channell (1985). La medida es en cuántos de los 8 ensayos del día se orienta.',
    expected:
      'La orientación baja de un día a otro, primero rápido y luego más despacio, hasta quedar en uno de cada ocho ensayos más o menos. Lo que queda de un día para otro es la habituación a largo plazo. En «Los dos procesos», la habituación a corto plazo sube dentro de cada día y se borra antes del siguiente; la de largo plazo crece de un día a otro y es la que explica la bajada; la sensibilización queda baja.',
    source: { chapter: 2, pages: '47', figures: '2.3B' },
    groups: [
      {
        name: 'Luz, 8 presentaciones por día',
        protocol: habituation(
          'Habituación de la orientación',
          [{ id: 'L', label: 'Luz', kind: 'light', intensity: 1, response: 'orient' }],
          Array.from({ length: 20 }, (_, i) => habPhase(`Día ${i + 1}`, 'L', 8, 60, i === 0 ? undefined : 86400)),
          8,
          { baseResponse: 0.45, longTermRate: 0.015, longTermForgetDays: 30 },
        ),
      },
    ],
  },
  {
    id: 'habituacion-especificidad',
    title: 'Especificidad de estímulo y deshabituación',
    summary:
      'Primero la rata se habitúa a un ruido. Luego un grupo vuelve a oír el ruido, otro oye un tono nuevo y un tercero ve un destello fuerte justo antes del ruido. El experimento muestra lo que Bouton describe con la comida (fig. 2.5): la habituación es específica del estímulo y un estímulo nuevo e intenso devuelve la respuesta habituada.',
    expected:
      'Ruido de nuevo: el sobresalto sigue bajo. Tono nuevo: el sobresalto vuelve al nivel inicial, porque la habituación no se generaliza al estímulo nuevo. Destello y luego ruido: el sobresalto al ruido sube por un rato (deshabituación), porque el destello sensibiliza a la rata. En «Los dos procesos» (que muestran el estado para el estímulo presentado en cada momento), las dos habituaciones del ruido suben durante la habituación. Con el tono nuevo caen a 0, porque pertenecían al ruido. En el tercer grupo, el bloque 13 es el sobresalto al propio destello; la deshabituación se lee en el bloque 14, en las presentaciones del ruido que siguen: la sensibilización que dejó el destello se suma a la respuesta al ruido y se apaga en pocas presentaciones.',
    source: { chapter: 2, pages: '48-50', figures: '2.4-2.5' },
    figure: 'habituation',
    groups: (
      [
        ['Prueba con el mismo ruido', [habPhase('Prueba', 'N', 12, 10)]],
        ['Prueba con un tono nuevo', [habPhase('Prueba', 'T', 12, 10)]],
        ['Destello y luego ruido', [habPhase('Destello', 'F', 1, 10), habPhase('Prueba', 'N', 12, 10)]],
      ] as const
    ).map(([name, test]) => ({
      name,
      protocol: habituation(
        `Especificidad y deshabituación: ${name.toLowerCase()}`,
        [
          STARTLE_NOISE,
          { id: 'T', label: 'Tono', kind: 'tone', intensity: 1, response: 'startle' },
          { id: 'F', label: 'Destello', kind: 'light', intensity: 3, response: 'startle' },
        ],
        [habPhase('Habituación', 'N', 144, 10), ...test],
        12,
      ),
    })),
  },
  {
    id: 'sensibilizacion',
    title: 'Sensibilización: la intensidad del estímulo (teoría de los dos procesos)',
    summary:
      'Tres grupos oyen 120 veces un ruido débil, moderado o intenso. Según la teoría de los dos procesos de Groves y Thompson (1970), cada presentación activa un proceso de habituación, propio del estímulo, y uno de sensibilización, un estado general de activación. Lo que se observa depende del balance entre ambos.',
    expected:
      'Con el ruido débil y el moderado domina la habituación y el sobresalto baja. Con el ruido intenso la sensibilización mantiene la respuesta alta durante las primeras presentaciones y la habituación es mucho más lenta. En «Los dos procesos», con el ruido intenso la línea de sensibilización sube al principio y sostiene la respuesta mientras las habituaciones crecen; con los ruidos débil y moderado queda casi en 0.',
    source: { chapter: 2, pages: '49-50', figures: '2.5B' },
    figure: 'habituation',
    groups: (
      [
        ['Ruido débil', 0.7],
        ['Ruido moderado', 1],
        ['Ruido intenso', 1.6],
      ] as const
    ).map(([name, intensity]) => ({
      name,
      protocol: habituation(`Sensibilización: ${name.toLowerCase()}`, [{ ...STARTLE_NOISE, intensity }], [habPhase('Presentaciones', 'N', 120, 10)], 10),
    })),
  },
  {
    id: 'habituacion-espaciamiento',
    title: 'Habituación a corto y a largo plazo: estímulos masivos y espaciados (Davis, 1970)',
    summary:
      'Dos grupos oyen 200 ruidos: uno cada 2 s (masivo) y otro cada 16 s (espaciado). Cinco minutos después, ambos reciben una prueba con ruidos cada 16 s. La habituación a corto plazo se forma mejor con ensayos masivos; la de largo plazo, con ensayos espaciados. Wagner lo explica así: un estímulo que acaba de ocurrir sigue en la memoria a corto plazo, no sorprende y se procesa menos.',
    expected:
      'Durante el entrenamiento el grupo masivo responde mucho menos que el espaciado. En la prueba se invierte: el grupo masivo se sobresalta más que el espaciado, porque su habituación era sobre todo de corto plazo y se disipó en el descanso. En «Los dos procesos», el grupo masivo acumula sobre todo habituación a corto plazo, que se borra en el descanso; el espaciado acumula más habituación a largo plazo, que se conserva para la prueba.',
    source: { chapter: 9, pages: '403-404 (cap. 4, pp. 147-149)' },
    figure: 'habituation',
    groups: (
      [
        ['Masivo (cada 2 s)', 2],
        ['Espaciado (cada 16 s)', 16],
      ] as const
    ).map(([name, isi]) => ({
      name,
      protocol: habituation(
        `Masivo y espaciado: ${name.toLowerCase()}`,
        [STARTLE_NOISE],
        [habPhase('Entrenamiento', 'N', 200, isi), habPhase('Prueba (5 min después)', 'N', 40, 16, 300)],
        20,
      ),
    })),
  },
];

/** Stimuli for the compound experiments of ch. 4: A light, B noise, C tone. */
const CFG_STIMULI: StimulusDef[] = [
  { id: 'A', label: 'Luz', kind: 'light', alpha: 0.3 },
  { id: 'B', label: 'Ruido', kind: 'noise', alpha: 0.3 },
  { id: 'C', label: 'Tono', kind: 'tone', alpha: 0.3 },
];
type CompoundModel = NonNullable<PavlovianProtocol['compound']>['model'] | 'rw';
const COMPOUND_MODEL_NAME: Record<CompoundModel, string> = {
  rw: 'Rescorla-Wagner',
  'unique-cue': 'RW con clave única',
  pearce: 'Pearce (configural)',
  replaced: 'Elementos reemplazados (Wagner)',
};
/** Probe test with several stimulus sets, one trial each. */
const probes = (...sets: string[][]) => phase('Prueba', sets.map((c) => minus(c, 1)), { learning: false, order: 'sequential' });
function compoundProtocol(name: string, model: CompoundModel, phases: PhaseDef[]): PavlovianProtocol {
  const used = new Set(phases.flatMap((ph) => ph.trials.flatMap((t) => t.cues)));
  const p = protocol(
    name,
    CFG_STIMULI.filter((st) => used.has(st.id)),
    phases,
  );
  return model === 'rw' ? p : { ...p, compound: { model } };
}

const CONFIGURAL_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'patron-negativo',
    title: 'Patrón negativo: A+, B+, AB−',
    summary:
      'La luz sola y el ruido solo se emparejan con el choque, pero la luz y el ruido juntos no. Se compara lo que predicen tres modelos sobre el mismo protocolo: Rescorla-Wagner elemental, Rescorla-Wagner con una "clave única" propia del compuesto y el modelo configural de Pearce.',
    expected:
      'Con Rescorla-Wagner elemental la discriminación es imposible: las fuerzas de A y B se suman y el compuesto AB siempre provoca más miedo que A o B. Con la clave única, la clave del compuesto se vuelve inhibidora y AB queda por debajo de A y B. En el modelo de Pearce, A y B adquieren excitación y la configuración AB, inhibición: también se resuelve (p. 151).',
    source: { chapter: 4, pages: '150-151', figures: '4.17' },
    groups: (['rw', 'unique-cue', 'pearce'] as const).map((model) => ({
      name: COMPOUND_MODEL_NAME[model],
      protocol: compoundProtocol(`Patrón negativo: ${COMPOUND_MODEL_NAME[model]}`, model, [
        phase('Entrenamiento', [plus(['A'], 40), plus(['B'], 40), minus(['A', 'B'], 40)], { itiMeanS: 60 }),
        probes(['A'], ['B'], ['A', 'B']),
      ]),
    })),
  },
  {
    id: 'patron-positivo',
    title: 'Patrón positivo: AB+, A−, B−',
    summary:
      'Ahora el choque llega solo cuando la luz y el ruido aparecen juntos; cada uno por separado no anuncia nada. Los mismos tres modelos.',
    expected:
      'Los tres modelos responden más a AB que a A o B. Con Rescorla-Wagner elemental la discriminación es solo parcial: A y B conservan algo de fuerza. Con la clave única y con Pearce, A y B quedan cerca de 0 y AB cerca de 1.',
    source: { chapter: 4, pages: '150-151', figures: '4.17' },
    groups: (['rw', 'unique-cue', 'pearce'] as const).map((model) => ({
      name: COMPOUND_MODEL_NAME[model],
      protocol: compoundProtocol(`Patrón positivo: ${COMPOUND_MODEL_NAME[model]}`, model, [
        phase('Entrenamiento', [plus(['A', 'B'], 40), minus(['A'], 40), minus(['B'], 40)], { itiMeanS: 60 }),
        probes(['A'], ['B'], ['A', 'B']),
      ]),
    })),
  },
  {
    id: 'agregar-quitar-estimulos',
    title: 'Agregar o quitar estímulos: Pearce frente a elementos reemplazados',
    summary:
      'Como en Brandon, Vogel y Wagner (2000): un grupo se condiciona con la luz sola (A) y otro con el compuesto de luz, ruido y tono (ABC). Después todos se prueban con A, AB y ABC. Se comparan el modelo de Pearce y el de elementos reemplazados de Wagner. Agregar B a A después del condicionamiento es también la "inhibición externa" de Pavlov.',
    expected:
      'Pearce predice lo mismo al agregar que al quitar: A y ABC comparten un tercio, así que en ambos casos la respuesta cae a un tercio. Con elementos reemplazados, agregar estímulos a A baja poco la respuesta, pero quitarlos de ABC la baja mucho, porque A, B y C se repartieron la fuerza asociativa. Es lo que encontraron Brandon y colaboradores (fig. 4.18B).',
    source: { chapter: 4, pages: '150-153', figures: '4.18' },
    groups: (['pearce', 'replaced'] as const).flatMap((model) =>
      ([['A'], ['A', 'B', 'C']] as const).map((trained) => ({
        name: `${COMPOUND_MODEL_NAME[model]}: condicionado con ${trained.join('')}`,
        protocol: compoundProtocol(`Agregar o quitar: ${model}, ${trained.join('')}`, model, [
          // λ below 1: about 85 % of the trials with a CR to the trained stimulus (fig. 4.18B).
          phase('Condicionamiento', [{ ...plus([...trained], 30), usMagnitude: 0.85 }], { itiMeanS: 60 }),
          probes(['A'], ['A', 'B'], ['A', 'B', 'C']),
        ]),
      })),
    ),
  },
  {
    id: 'pearce-redhead',
    title: 'Discriminaciones con un estímulo en común (Pearce y Redhead, 1993)',
    summary:
      'Un grupo aprende A+ frente a AB−; el otro aprende AC+ frente a ABC−, con el tono C añadido a los dos tipos de ensayo. Intuitivamente, AC y ABC se parecen más y deberían ser más difíciles de distinguir. Se compara Rescorla-Wagner elemental con Pearce.',
    expected:
      'Con Pearce, la discriminación AC+/ABC− avanza más despacio: tras el mismo entrenamiento, la diferencia entre la respuesta a AC y a ABC es menor que entre A y AB. Rescorla-Wagner predice lo contrario: el elemento común C no estorba e incluso ayuda. Pearce y Redhead encontraron lo que predice Pearce (p. 151).',
    source: { chapter: 4, pages: '151' },
    groups: (['rw', 'pearce'] as const).flatMap((model) =>
      (
        [
          ['A+ frente a AB−', ['A'], ['A', 'B']],
          ['AC+ frente a ABC−', ['A', 'C'], ['A', 'B', 'C']],
        ] as const
      ).map(([label, pos, neg]) => ({
        name: `${COMPOUND_MODEL_NAME[model]}: ${label}`,
        protocol: compoundProtocol(`Pearce y Redhead: ${model}, ${label}`, model, [
          phase('Entrenamiento', [plus([...pos], 20), minus([...neg], 20)], { itiMeanS: 60 }),
          probes([...pos], [...neg]),
        ]),
      })),
    ),
  },
];

/** Serial compound followed (or not) by the US: feature, then target. */
const serialUs = (feature: string[], target: string[], us: boolean, count: number): TrialTypeDef => ({ cues: feature, then: target, us, count });
/** Occasion-setting protocols: appetitive (food-cup entries), as in Ross and Holland (1981). */
function occasion(name: string, stimuli: StimulusDef[], phases: PhaseDef[]): PavlovianProtocol {
  return {
    ...protocol(name, stimuli, phases),
    rw: { betaReinforced: 0.3, betaNonreinforced: 0.3 },
    goalTracking: GOAL_TRACKING,
    occasionSetting: { model: 'bouton-nelson' },
  };
}
const OS_STIMULI: StimulusDef[] = [
  { id: 'L', label: 'Luz', kind: 'light', alpha: 0.3 },
  { id: 'T', label: 'Tono', kind: 'tone', alpha: 0.3 },
  { id: 'X', label: 'Ruido', kind: 'noise', alpha: 0.3 },
];
const osTiming: Partial<PhaseDef> = { itiMeanS: 60, csDurationS: 5 };
const osPhase = (name: string, trials: TrialTypeDef[]) => phase(name, trials, osTiming);
const osTest = (trials: TrialTypeDef[]) => phase('Prueba', trials, { ...osTiming, learning: false, order: 'sequential' });
/** The stimuli a protocol uses, in the order of OS_STIMULI. */
const osStimuliFor = (phases: PhaseDef[]) => {
  const used = new Set(phases.flatMap((ph) => ph.trials.flatMap((t) => [...t.cues, ...(t.then ?? [])])));
  return OS_STIMULI.filter((s) => used.has(s.id));
};

const OCCASION_SETTING_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'ocasion-serial-simultaneo',
    title: 'Rasgo positivo serial y simultáneo (Ross y Holland, 1981)',
    summary:
      'Discriminación de rasgo positivo con comida: el tono se refuerza cuando lo acompaña la luz y no se refuerza cuando aparece solo. En el grupo serial la luz se enciende y se apaga antes del tono; en el simultáneo, luz y tono van juntos. Al final se mide de dónde viene la respuesta al compuesto: del propio tono (en las ratas, sacudir la cabeza) o de la asociación directa de la luz con la comida (erguirse).',
    expected:
      'Ambos grupos aprenden a responder en los ensayos con luz y no en los de tono solo (fig. 5.10A). Pero en el grupo serial la respuesta al compuesto viene casi toda del tono: la luz es un establecedor de la ocasión que activa la asociación del tono con la comida. En el simultáneo viene de la luz, que se asoció directamente con la comida, como dice Rescorla-Wagner (fig. 5.12).',
    source: { chapter: 5, pages: '178-182', figures: '5.10-5.12' },
    groups: (
      [
        ['Serial (luz → tono)', true],
        ['Simultáneo (luz + tono)', false],
      ] as const
    ).map(([name, serial]) => {
      const phases = [
        osPhase('Entrenamiento', [serial ? serialUs(['L'], ['T'], true, 40) : plus(['L', 'T'], 40), minus(['T'], 40)]),
        osTest([serial ? serialUs(['L'], ['T'], false, 1) : minus(['L', 'T'], 1), minus(['T'], 1)]),
      ];
      return { name, protocol: occasion(`Ocasión: ${name.toLowerCase()}`, osStimuliFor(phases), phases) };
    }),
  },
  {
    id: 'ocasion-extincion-rasgo',
    title: 'Extinguir el rasgo positivo no elimina el establecimiento de la ocasión (Rescorla, 1986)',
    summary:
      'Después de la discriminación de rasgo positivo, la luz se presenta 20 veces sola, sin comida. Si la luz solo fuera un EC asociado con la comida, la extinción debería quitarle su efecto. Se compara el grupo serial con el simultáneo.',
    expected:
      'Simultáneo: tras la extinción de la luz, el compuesto pierde gran parte de su respuesta, porque dependía de la asociación directa de la luz. Serial: el compuesto sigue provocando respuesta, porque la luz actúa sobre la inhibición del tono y la extinción no toca esa modulación.',
    source: { chapter: 5, pages: '183' },
    groups: (
      [
        ['Serial (luz → tono)', true],
        ['Simultáneo (luz + tono)', false],
      ] as const
    ).map(([name, serial]) => {
      const phases = [
        osPhase('Entrenamiento', [serial ? serialUs(['L'], ['T'], true, 40) : plus(['L', 'T'], 40), minus(['T'], 40)]),
        osPhase('Extinción de la luz', [minus(['L'], 20)]),
        osTest([serial ? serialUs(['L'], ['T'], false, 1) : minus(['L', 'T'], 1), minus(['T'], 1)]),
      ];
      return { name, protocol: occasion(`Ocasión con extinción: ${name.toLowerCase()}`, osStimuliFor(phases), phases) };
    }),
  },
  {
    id: 'ocasion-rasgo-negativo',
    title: 'Rasgo negativo: inhibidor simple frente a establecedor negativo de la ocasión',
    summary:
      'Discriminación de rasgo negativo: el tono solo se refuerza y el tono con la luz no. Serial o simultánea. Después hay dos pruebas por grupo. En una, la luz se empareja con la comida, como en Holland (1984). En la otra, la luz se prueba con un ruido que solo se reforzó por separado (transferencia).',
    expected:
      'Con el procedimiento simultáneo la luz es un inhibidor condicionado: al emparejarla con comida deja de suprimir la respuesta al tono, y también reduce la respuesta al ruido nuevo (sumación). Con el serial la luz es un establecedor negativo de la ocasión: sigue apagando la respuesta al tono aunque ya se haya emparejado con comida, y casi no afecta al ruido, que no tiene inhibición propia sobre la que actuar.',
    source: { chapter: 5, pages: '183-186', figures: '5.13' },
    groups: (['serial', 'simultaneous'] as const).flatMap((mode) =>
      (['counter', 'transfer'] as const).map((test) => {
        const serial = mode === 'serial';
        const fn = serial ? serialUs(['L'], ['T'], false, 40) : minus(['L', 'T'], 40);
        const phases =
          test === 'counter'
            ? [
                osPhase('Entrenamiento', [plus(['T'], 40), fn]),
                osPhase('Luz-comida', [plus(['L'], 20)]),
                osTest([serial ? serialUs(['L'], ['T'], false, 1) : minus(['L', 'T'], 1), minus(['T'], 1)]),
              ]
            : [
                osPhase('Entrenamiento', [plus(['T'], 40), fn, plus(['X'], 20)]),
                osTest([serial ? serialUs(['L'], ['X'], false, 1) : minus(['L', 'X'], 1), minus(['X'], 1)]),
              ];
        const name = `${serial ? 'Serial' : 'Simultáneo'}: ${test === 'counter' ? 'luz emparejada con comida' : 'luz con un ruido nuevo'}`;
        return { name, protocol: occasion(`Rasgo negativo: ${name.toLowerCase()}`, osStimuliFor(phases), phases) };
      }),
    ),
  },
];

/**
 * Behavior systems (Bouton, 2016, pp. 193-197). Illustrative values; see
 * docs/parametros.md.
 */
/** Inhibition of delay (fig. 8.29A): see docs/parametros.md. */
export const DELAY_TIMING: DelayTimingDef = { startFraction: 0.55, cv: 0.35, learningRate: 0.03 };
const DELAY_INHIBITION_TRIALS = 30;

export const BEHAVIOR_SYSTEM: BehaviorSystemDef = { focalWindowS: 15, baseCrossingsPerMin: 1, gainCrossingsPerMin: 12 };

const BEHAVIOR_SYSTEM_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'sistemas-conducta-duracion',
    title: 'Sistemas de conducta: la duración del EC cambia la forma de la respuesta',
    summary:
      'Un tono anuncia una bolita de comida. En un grupo el tono dura 10 s; en otro, 2 minutos. Un tercer grupo recibe el tono largo y las bolitas por separado. Se registran dos conductas durante el tono: meter el hocico en el comedero (búsqueda focal) y recorrer la caja de un lado a otro (búsqueda general). Según Timberlake, cuando la comida está cerca la rata entra en el modo de búsqueda focal; cuando todavía falta mucho, en el de búsqueda general. Es la versión con ratas del experimento de Akins, Domjan y Gutiérrez (1994) con codornices.',
    expected:
      'Con el tono corto, la rata mete mucho el hocico en el comedero y casi no recorre la caja. Con el tono largo pasa lo contrario: entra menos al comedero (salvo al final del tono), pero recorre mucho más la caja (fig. 5.19). Si solo se midiera el comedero, parecería que el tono largo condiciona menos; en realidad cambia la clase de respuesta. El grupo no emparejado no muestra ninguna de las dos.',
    source: { chapter: 5, pages: '193-197', figures: '5.17 y 5.19' },
    figure: 'behavior-system',
    groups: (
      [
        ['EC corto (10 s)', 10, true],
        ['EC largo (2 min)', 120, true],
        ['EC largo, no emparejado', 120, false],
      ] as const
    ).map(([name, csS, paired]) => {
      const timing: Partial<PhaseDef> = { csDurationS: csS, itiMeanS: 240 };
      const p = protocol(
        `Sistemas de conducta: ${name}`,
        [TONE],
        [phase('Adquisición', paired ? [plus(['T'], 40)] : [minus(['T'], 40), plus([], 40)], timing)],
      );
      return { name, protocol: { ...p, rw: { betaReinforced: 0.2, betaNonreinforced: 0.1 }, goalTracking: GOAL_TRACKING, behaviorSystem: BEHAVIOR_SYSTEM } };
    }),
  },
];

const timing = (name: string, phases: TimingPhaseDef[]): TimingProtocol => ({ version: 1, kind: 'timing', name, params: DEFAULT_TIMING_PARAMS, phases });

const INTERVAL_TIMING_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'procedimiento-pico',
    title: 'Procedimiento de pico (Roberts, 1981)',
    summary:
      'Se enciende una luz y la primera presión de la palanca después de 20 s (o de 40 s en el otro grupo) da una bolita. En uno de cada cuatro ensayos, el ensayo "vacío", la luz queda encendida cuatro veces más y no hay comida. En los ensayos vacíos se registra la tasa de presiones en cada momento desde que se encendió la luz.',
    expected:
      'La tasa de presiones sube, llega a un pico cerca de los 20 s o de los 40 s (cuando solía llegar la comida) y luego baja (fig. 8.28, arriba). El pico de 40 s es más ancho: los intervalos largos se estiman con menos precisión. Si el tiempo se expresa como proporción del intervalo, las dos curvas casi se superponen (fig. 8.28, abajo): es la propiedad escalar de la estimación temporal, un caso de la ley de Weber.',
    source: { chapter: 8, pages: '336-339', figures: '8.28 y 8.30' },
    figure: 'peak',
    groups: ([20, 40] as const).map((t) => ({
      name: `Intervalo de ${t} s`,
      protocol: timing(`Procedimiento de pico: ${t} s`, [
        { name: `Pico: IF ${t} s con ensayos vacíos`, task: 'peak', intervalS: t, trials: 160, probeFraction: 0.25, probeFactor: 4, itiMeanS: 40 },
      ]),
    })),
  },
  {
    id: 'inhibicion-demora',
    title: 'Inhibición de la demora: la supresión se concentra al final del EC (Rosas y Alonso, 1996)',
    summary:
      'La rata presiona la palanca por comida (intervalo variable). Un tono largo termina siempre en un choque breve; según el grupo, el tono dura 50, 100, 150 o 200 s. Tras muchos ensayos se mide la razón de supresión en cada quinto del tono.',
    expected:
      'Al principio el tono suprime las presiones de manera pareja durante todo el tono. Con el entrenamiento la rata aprende cuándo llega el choque: presiona casi normal al comienzo del tono y la supresión aumenta hacia el final. Si se dibuja la supresión según la proporción del tono transcurrida, las curvas de los cuatro grupos se superponen (fig. 8.29A): la propiedad escalar de la estimación del tiempo.',
    source: { chapter: 8, pages: '338-339 (también cap. 3, p. 98)', figures: '8.29A' },
    figure: 'delay-inhibition',
    groups: ([50, 100, 150, 200] as const).map((cs) => ({
      name: `Tono de ${cs} s`,
      protocol: {
        ...protocol(`Inhibición de la demora: tono de ${cs} s`, [{ ...TONE, alpha: 0.8 }], [
          phase(`Condicionamiento: tono de ${cs} s → choque`, [plus(['T'], DELAY_INHIBITION_TRIALS)], { csDurationS: cs, itiMeanS: 2.5 * cs, order: 'sequential' }),
        ]),
        baseline: CER_BASELINE,
        delayTiming: DELAY_TIMING,
      },
    })),
  },
  {
    id: 'biseccion-temporal',
    title: 'Bisección temporal (Church y Deluty, 1977)',
    summary:
      'Una luz se enciende durante 2 s o durante 8 s. Después, si la luz fue corta, presionar la palanca izquierda da una bolita; si fue larga, la derecha. Cuando la rata ya discrimina bien, algunos ensayos de prueba, sin comida, presentan duraciones intermedias. El segundo grupo hace lo mismo con 4 s y 16 s.',
    expected:
      'La proporción de elecciones de "larga" crece de forma gradual con la duración. El punto de indiferencia (50 %) no está en la media aritmética (5 s o 10 s) sino en la media geométrica: 4 s para 2 y 8 s, y 8 s para 4 y 16 s. La rata compara razones de tiempo (4:2 es igual que 8:4), y por eso las dos curvas se superponen cuando la duración se expresa como proporción de la señal corta.',
    source: { chapter: 8, pages: '339-340' },
    figure: 'bisection',
    groups: (
      [
        [2, 8],
        [4, 16],
      ] as const
    ).map(([short, long]) => ({
      name: `${short} s y ${long} s`,
      protocol: timing(`Bisección temporal: ${short} y ${long} s`, [
        { name: `Entrenamiento: ${short} s → izquierda, ${long} s → derecha`, task: 'bisection', shortS: short, longS: long, trials: 120, itiMeanS: 20 },
        {
          name: 'Prueba con duraciones intermedias',
          task: 'bisection',
          shortS: short,
          longS: long,
          trials: 420,
          testDurationsS: [0, 1, 2, 3, 4, 5, 6].map((i) => Math.round(short * 4 ** (i / 6) * 10) / 10),
          testFraction: 0.5,
          itiMeanS: 20,
        },
      ]),
    })),
  },
];

/** Hunger levels of the incentive-learning templates (drive; 1 = usual deprivation). */
const LOW_HUNGER = 0.4;
const HIGH_HUNGER = 1;

/**
 * Incentive learning (Balleine, 1992; fig. 9.4): the rat is trained in one
 * hunger state and tested in extinction in the other, with or without having
 * eaten the pellets in the test state beforehand.
 */
function incentiveGroups(trainDrive: number, testDrives: readonly number[], exposureDrive: number): ExperimentGroup[] {
  const hungerName = (d: number) => (d === HIGH_HUNGER ? 'hambre alta' : 'hambre baja');
  return ([false, true] as const).flatMap((exposed) =>
    testDrives.map((testDrive) => ({
      name: `${exposed ? `Comió bolitas con ${hungerName(exposureDrive)}` : 'Sin exposición previa'} · prueba con ${hungerName(testDrive)}`,
      protocol: {
        ...operant(
          `Aprendizaje de incentivo: ${exposed ? 'con' : 'sin'} exposición, prueba con ${hungerName(testDrive)}`,
          [
            ...(exposed
              ? [{ name: `Exposición: bolitas gratis con ${hungerName(exposureDrive)} (palanca retirada)`, schedule: { type: 'EXT' as const }, durationS: 900, drive: exposureDrive, freePellets: 30 }]
              : []),
            ...[1, 2, 3].map((n) => ({ name: `Entrenamiento ${n} con ${hungerName(trainDrive)} (IV 30 s)`, schedule: { type: 'VI' as const, value: 30 }, durationS: 1200, drive: trainDrive })),
            { name: `Prueba en extinción con ${hungerName(testDrive)}`, schedule: { type: 'EXT' as const }, durationS: 900, drive: testDrive },
          ],
          { initialStrength: DEFAULT_OPERANT_PARAMS.operantLevel },
        ),
        incentiveLearning: true,
      },
    })),
  );
}

/**
 * Values learned when retasting each reinforcer after a single aversion
 * trial (Balleine et al., 1995): with a placebo the rat feels the "yuck"
 * reaction and the value drops; ondansetron blocks most of it. Illustrative.
 */
const ONDANSETRON_VALUE = 0.9;
const PLACEBO_VALUE = 0.5;

const INCENTIVE_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'aprendizaje-incentivo',
    title: 'Aprendizaje de incentivo: más hambre (Balleine, 1992)',
    summary:
      'Las ratas aprenden a presionar la palanca por unas bolitas nuevas mientras tienen poca hambre. Después se prueban en extinción con poca o con mucha hambre. La mitad de las ratas, antes de todo, comió esas bolitas en la caja con mucha hambre (con la palanca retirada); la otra mitad nunca las comió hambrienta.',
    expected:
      'Sin la exposición previa, tener más hambre en la prueba no cambia nada: las ratas presionan igual con hambre baja o alta (fig. 9.4A, izquierda), en contra de lo que predecía Hull. Con la exposición previa, el hambre alta sí aumenta las presiones (fig. 9.4A, derecha): la rata sabe que las bolitas valen más cuando tiene hambre porque lo vivió.',
    source: { chapter: 9, pages: '367-370', figures: '9.4A' },
    figure: 'test-rate',
    groups: incentiveGroups(LOW_HUNGER, [LOW_HUNGER, HIGH_HUNGER], HIGH_HUNGER),
  },
  {
    id: 'aprendizaje-incentivo-saciedad',
    title: 'Aprendizaje de incentivo: menos hambre (Balleine, 1992)',
    summary:
      'Ahora las ratas aprenden a presionar la palanca con mucha hambre y se prueban en extinción con mucha o con poca. La mitad comió antes las bolitas estando casi saciada (con la palanca retirada).',
    expected:
      'Sin la exposición previa, la prueba con poca hambre no reduce las presiones. Solo las ratas que comieron las bolitas casi saciadas presionan menos con poca hambre (fig. 9.4B): para que bajar el hambre "desmotive", la rata tiene que haber aprendido que las bolitas valen poco cuando no tiene hambre.',
    source: { chapter: 9, pages: '367-370', figures: '9.4B' },
    figure: 'test-rate',
    groups: incentiveGroups(HIGH_HUNGER, [HIGH_HUNGER, LOW_HUNGER], LOW_HUNGER),
  },
  {
    id: 'ondansetron-devaluacion',
    title: 'La devaluación necesita volver a probar el reforzador (Balleine, Garner y Dickinson, 1995)',
    summary:
      'En una sola sesión, la palanca izquierda da agua azucarada y la derecha, agua salada (en el original eran una palanca y una cadena). Al terminar, la rata recibe una inyección que le produce malestar, capaz de crear aversión a los dos sabores. Después vuelve a probar cada líquido en sesiones separadas: antes de uno recibe ondansetrón, un fármaco contra la náusea, y antes del otro, un placebo. Al final, prueba en extinción con las dos palancas.',
    expected:
      'La rata presiona más la palanca del líquido que volvió a probar con ondansetrón (fig. 10.19B). Al probar el otro con placebo sintió el "¡puaj!" y aprendió que ya no le gusta; con ondansetrón no lo sintió, así que ese líquido conservó casi todo su valor. La devaluación ocurre por aprendizaje de incentivo: el valor se aprende al probar el resultado.',
    source: { chapter: 10, pages: '449-450', figures: '10.19' },
    groups: [
      {
        name: 'Ondansetrón con el agua azucarada (izq.), placebo con la salada (der.)',
        protocol: choice('Devaluación con ondansetrón', [
          { name: 'Sesión única: izq. → agua azucarada, der. → agua salada', schedules: [{ ...VI60 }, { ...VI60 }], durationS: 1800 },
          {
            name: 'Prueba en extinción',
            schedules: [{ type: 'EXT' }, { type: 'EXT' }],
            durationS: 720,
            outcomeValues: [ONDANSETRON_VALUE, PLACEBO_VALUE],
          },
        ]),
      },
    ],
  },
];

const PIT_STIMULI: StimulusDef[] = [
  { id: 'T', label: 'Tono (A)', kind: 'tone', alpha: 0.3 },
  { id: 'L', label: 'Luz (B)', kind: 'light', alpha: 0.3 },
  { id: 'N', label: 'Ruido (C)', kind: 'noise', alpha: 0.3 },
];

const PIT_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'pit-especifico-general',
    title: 'Transferencia pavloviano-instrumental específica y general (Corbit, Janak y Balleine, 2007)',
    summary:
      'Primero, con las palancas retiradas, un tono anuncia bolitas, una luz anuncia agua azucarada y un ruido anuncia polímero de almidón (polycose). Después la rata aprende que la palanca izquierda da bolitas y la derecha, agua azucarada; ninguna da polycose. En la prueba, en extinción, la rata presiona las dos palancas y de vez en cuando aparece uno de los tres estímulos. Un grupo se prueba con hambre y el otro después de comer libremente un día.',
    expected:
      'Con hambre, el tono y la luz aumentan solo las presiones de la palanca que da su mismo resultado (transferencia específica), no las de la otra. El ruido, cuyo resultado ninguna palanca da, aumenta las dos (transferencia general). Sin hambre desaparece la transferencia general pero queda la específica (fig. 9.16): las señales de una comida concreta nos impulsan a buscarla aunque no la "necesitemos".',
    source: { chapter: 9, pages: '389-394', figures: '9.16' },
    figure: 'pit',
    groups: (
      [
        ['Prueba con hambre', 1],
        ['Prueba sin hambre (saciada)', 0.2],
      ] as const
    ).map(([name, drive]) => ({
      name,
      protocol: {
        version: 1 as const,
        kind: 'pit' as const,
        name: `PIT: ${name.toLowerCase()}`,
        params: DEFAULT_PIT_PARAMS,
        stimuli: PIT_STIMULI,
        cues: [
          { stimulus: 'T', outcome: 0 },
          { stimulus: 'L', outcome: 1 },
          { stimulus: 'N', outcome: 2 },
        ],
        outcomes: ['bolitas', 'agua azucarada', 'polycose'],
        phases: [
          { name: 'Pavloviano: tono → bolitas, luz → agua azucarada, ruido → polycose', kind: 'pavlovian' as const, presentationsPerCue: 12 },
          { name: 'Instrumental: izq. → bolitas, der. → agua azucarada', kind: 'instrumental' as const, durationS: 3600 },
          { name: name === 'Prueba con hambre' ? 'Prueba en extinción con hambre' : 'Prueba en extinción sin hambre', kind: 'test' as const, presentationsPerCue: 12, drive },
        ],
      },
    })),
  },
];

/** Prices of commodity A (fixed ratio) in the two-commodity economy; B always costs FR 4. */
export const ECONOMY_PRICES_A = [1, 2, 4, 8, 16, 32] as const;
const ECONOMY_PRICE_B = 4;

const ECONOMY_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'sustitutos-complementos',
    title: 'Dos reforzadores: sustitutos, independientes y complementos',
    summary:
      'Economía cerrada con dos palancas: la izquierda da el reforzador A y la derecha el B. Cada sesión de 60 min es un día. El precio de A (presiones por unidad) se duplica cada día, de RF 1 a RF 32, mientras B cuesta siempre RF 4. Cada rata tiene un par distinto: dos sabores de bolitas (sustitutos), bolitas y agua azucarada sin hambre (independientes, ilustrativo) y bolitas secas y agua (complementos, Hursh, 1978).',
    expected:
      'En los tres casos, el consumo de A baja cuando sube su precio. Lo que cambia es B (fig. 7.16): con sustitutos, B sube y reemplaza a A; con independientes, B no cambia; con complementos, B baja junto con A, porque la rata no quiere comer bolitas secas sin beber. Los reforzadores no son todos iguales: para predecir el efecto de uno hay que saber qué alternativas tiene.',
    source: { chapter: 7, pages: '274-275', figures: '7.16' },
    groups: (
      [
        ['Sustitutos: dos sabores de bolitas', 'substitutes', ['bolitas de un sabor', 'bolitas de otro sabor']],
        ['Independientes: bolitas y agua azucarada', 'independents', ['bolitas', 'agua azucarada']],
        ['Complementos: bolitas secas y agua', 'complements', ['bolitas secas', 'agua']],
      ] as const
    ).map(([name, relation, commodities]) => ({
      name,
      protocol: {
        version: 1 as const,
        kind: 'economy' as const,
        name: `Dos reforzadores: ${name.toLowerCase()}`,
        commodities: [...commodities] as [string, string],
        params: { ...DEFAULT_ECONOMY_PARAMS, relation: relation as CommodityRelation },
        phases: ECONOMY_PRICES_A.map((price) => ({ name: `Día con A a RF ${price} (B a RF ${ECONOMY_PRICE_B})`, prices: [price, ECONOMY_PRICE_B] as [number, number], durationS: 3600 })),
      },
    })),
  },
];

const regulationProtocol = (name: string, baseline: [number, number, number, number], phases: RegulationPhaseDef[], weights?: [number, number, number, number]): RegulationProtocol => ({
  version: 1,
  kind: 'regulation',
  name,
  params: { ...DEFAULT_REGULATION_PARAMS, baseline, ...(weights ? { weights } : {}) },
  phases,
});
const REGULATION_BASELINE = (minutes: number): RegulationPhaseDef => ({ name: 'Línea base: acceso libre a todo', durationS: minutes * 60 });
/** Premack (1963a), fig. 7.18: each press gives 5 s with the reinforcer. */
const PREMACK_ACCESS = (contingent: 'drink' | 'wheel'): RegulationContingency => ({ instrumental: 'press', contingent, requirement: 1, amount: 5, mode: 'access' });
/** Bliss points of fig. 7.18 (share of the session with free access), from the least to the most preferred reinforcer. */
export const PREMACK_REINFORCERS: [string, 'drink' | 'wheel', number][] = [
  ['Rueda pesada', 'wheel', 0.12],
  ['Sacarosa al 64 %', 'drink', 0.2],
  ['Rueda liviana', 'wheel', 0.28],
  ['Sacarosa al 32 %', 'drink', 0.36],
  ['Sacarosa al 16 %', 'drink', 0.45],
];
/** Operant level of lever pressing with free access to everything: about 1 press a minute. */
const LEVER_LEVEL = 0.02;
/** Allison (1989), fig. 7.20: ratio schedules from rich to lean. */
export const MIN_DISTANCE_RATIOS = [1, 2, 4, 8, 16, 32];

const mazeProtocol = (name: string, apparatus: MazeProtocol['apparatus'], phases: MazePhaseDef[], params: Partial<MazeProtocol['params']> = {}): MazeProtocol => ({
  version: 1,
  kind: 'maze',
  name,
  apparatus,
  params: { ...DEFAULT_MAZE_PARAMS, ...params },
  phases,
});

/** Cook, Brown and Riley (1985): a 15-min stop after choice 2, 4, 6, 8 or 10 of 12. */
const COOK_POINTS = [2, 4, 6, 8, 10];

const MAZE_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'lugar-respuesta',
    title: 'Aprender lugares o respuestas en el laberinto en cruz (Tolman, Ritchie y Kalish, 1946b)',
    summary:
      'Un laberinto elevado en forma de cruz, con dos salidas (S1 al sur y S2 al norte) y dos metas (G1 al oeste y G2 al este). Las ratas salen desde S1 y S2 en ensayos alternados. En un grupo la comida está siempre en el mismo lugar (G1), así que unas veces hay que girar a la izquierda y otras a la derecha. En el otro grupo la comida está siempre al final del mismo giro (a la izquierda), así que unas veces está en G1 y otras en G2. Si la rata va al brazo equivocado, el ensayo termina sin comida.',
    expected:
      'Las ratas que buscan un lugar aprenden mucho más rápido que las que deben hacer siempre el mismo giro (p. 250). Para Tolman, a las ratas les resulta más fácil aprender sobre lugares que sobre respuestas: aprenden dónde está la comida, no solo qué movimiento hacer.',
    source: { chapter: 7, pages: '249-250', figures: '7.3' },
    figure: 'plus-maze',
    groups: [
      { name: 'Lugar: la comida siempre en G1', protocol: mazeProtocol('Lugar: siempre G1', 'plus', [{ name: 'Entrenamiento: 48 ensayos, comida siempre en G1', trials: 48, rule: 'place', goal: 'G1', itiS: 10 }]) },
      { name: 'Respuesta: la comida siempre a la izquierda', protocol: mazeProtocol('Respuesta: siempre a la izquierda', 'plus', [{ name: 'Entrenamiento: 48 ensayos, comida siempre tras girar a la izquierda', trials: 48, rule: 'response', turn: 'left', itiS: 10 }]) },
    ],
  },
  {
    id: 'aprendizaje-latente',
    title: 'Aprendizaje latente en el laberinto de 14 unidades (Tolman y Honzik, 1930)',
    summary:
      'Un laberinto con 14 puntos de elección en T: en cada uno, un camino sigue y el otro termina en un callejón sin salida; entrar en un callejón es un error. Hay un ensayo por día. El grupo R encuentra comida en la meta en todos los ensayos. El grupo NR nunca la encuentra: al llegar a la meta, se le saca del laberinto. El grupo NR-R no encuentra comida en los primeros 10 ensayos y sí desde el ensayo 11.',
    expected:
      'Los errores del grupo R bajan poco a poco; los del grupo NR casi no bajan. El grupo NR-R, tras la primera comida, comete muy pocos errores desde el ensayo siguiente, tan pocos como el grupo R o menos (fig. 7.4B). Había aprendido el laberinto sin comida, aunque no lo mostraba: el aprendizaje no es lo mismo que la ejecución, y el reforzador no "imprime" la respuesta, sino que da a la rata un motivo para usar lo que sabe.',
    source: { chapter: 7, pages: '250-252', figures: '7.4' },
    figure: 'maze-errors',
    groups: [
      { name: 'R: comida siempre', protocol: mazeProtocol('Aprendizaje latente: R', 'multiT', [{ name: 'Ensayos 1-17 con comida en la meta', trials: 17, reward: true }]) },
      { name: 'NR: nunca comida', protocol: mazeProtocol('Aprendizaje latente: NR', 'multiT', [{ name: 'Ensayos 1-17 sin comida', trials: 17, reward: false }]) },
      {
        name: 'NR-R: comida desde el ensayo 11',
        protocol: mazeProtocol('Aprendizaje latente: NR-R', 'multiT', [
          { name: 'Ensayos 1-10 sin comida', trials: 10, reward: false },
          { name: 'Ensayos 11-17 con comida en la meta', trials: 7, reward: true },
        ]),
      },
    ],
  },
];

const RADIAL_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'laberinto-radial',
    title: 'El laberinto radial: memoria de trabajo de los lugares (Olton)',
    summary:
      'Un laberinto con brazos que salen de una plataforma central, cada uno con un poco de comida al final; alrededor del laberinto hay objetos distintos frente a cada brazo. La rata recoge la comida libremente; un brazo ya vaciado queda vacío hasta el ensayo siguiente, así que volver a entrar en él es un error. Un grupo trabaja en un laberinto de 8 brazos y otro en uno de 17.',
    expected:
      'La rata se vuelve muy eficiente: en las primeras 8 elecciones entra en unos 7.5 brazos distintos (Olton, 1978); en el de 17 brazos, en más de 14 distintos de las primeras 17 (Olton, Collison y Werz, 1977). Al azar serían unos 5 y unos 11. No recorre los brazos en orden ni se guía por su olor: recuerda los lugares, definidos por los objetos de fuera del laberinto (p. 329).',
    source: { chapter: 8, pages: '328-329', figures: '8.23' },
    figure: 'radial-distinct',
    groups: [
      { name: '8 brazos', protocol: mazeProtocol('Laberinto radial de 8 brazos', 'radial', [{ name: '10 ensayos', trials: 10, itiS: 5 }], { arms: 8 }) },
      { name: '17 brazos', protocol: mazeProtocol('Laberinto radial de 17 brazos', 'radial', [{ name: '10 ensayos', trials: 10, itiS: 5 }], { arms: 17 }) },
    ],
  },
  {
    id: 'radial-rotacion',
    title: 'Rotar o transponer los objetos del laberinto radial (Suzuki, Augerinos y Black, 1980)',
    summary:
      'Una cortina negra rodea el laberinto de 8 brazos y frente a cada brazo cuelga un objeto distinto (un pájaro de juguete, una tarjeta amarilla, unas luces...). En cada ensayo, la rata hace 4 elecciones y queda encerrada un minuto en el centro. Mientras tanto, en un grupo no se cambia nada; en otro, la cortina gira 180° con todos los objetos (rotación); en el tercero, los objetos se mezclan entre sí (transposición). Después la rata sigue eligiendo.',
    expected:
      'Sin cambios, la rata va casi siempre a brazos nuevos. Con la rotación, sus elecciones también rotan: va a los objetos que todavía no visitó, aunque eso la lleve a brazos que ya recorrió. Con la transposición, sus elecciones caen al azar (fig. 8.23). La rata recuerda los lugares definidos por una configuración de varios objetos, no los brazos ni el olor que dejó en ellos.',
    source: { chapter: 8, pages: '329-330', figures: '8.23' },
    figure: 'radial-cues',
    groups: (
      [
        ['none', 'Sin cambios'],
        ['rotate', 'Rotación de 180°'],
        ['transpose', 'Transposición'],
      ] as const
    ).map(([cueChange, name]) => ({
      name,
      protocol: mazeProtocol(`Suzuki et al.: ${name.toLowerCase()}`, 'radial', [{ name: `8 ensayos: 4 elecciones, 1 min encerrada en el centro (${name.toLowerCase()}) y el resto`, trials: 8, itiS: 5, pauseAfter: 4, pauseS: 60, cueChange }], { arms: 8 }),
    })),
  },
  {
    id: 'radial-codigo',
    title: 'Recordar los lugares visitados o los que faltan (Cook, Brown y Riley, 1985)',
    summary:
      'Ratas ya entrenadas en un laberinto radial de 12 brazos. En los ensayos de prueba se saca a la rata del laberinto durante 15 minutos después de la elección 2, 4, 6, 8 o 10, y luego vuelve para hacer el resto; cada grupo recibe la pausa en un punto distinto. El grupo control hace los ensayos sin pausa. La medida es cuántos errores más que el control comete la rata después de la pausa. Son pocos errores por rata: con un solo sujeto la curva sale irregular, así que conviene ver 30 por grupo.',
    expected:
      'La pausa casi no estorba después de las primeras ni de las últimas elecciones; estorba más a mitad del ensayo, tras la sexta (fig. 8.24A). Al principio la rata recuerda los lugares que ya visitó (código retrospectivo) y a mitad del ensayo cambia a recordar los que le faltan (código prospectivo). Así nunca tiene que recordar más de 6 lugares a la vez.',
    source: { chapter: 8, pages: '330-331', figures: '8.24A' },
    figure: 'radial-coding',
    groups: [
      { name: 'Control: sin pausa', protocol: mazeProtocol('Cook et al.: control', 'radial', [{ name: '12 ensayos sin pausa', trials: 12, itiS: 5 }], { arms: 12 }) },
      ...COOK_POINTS.map((k) => ({
        name: `Pausa tras la elección ${k}`,
        protocol: mazeProtocol(`Cook et al.: pausa tras ${k}`, 'radial', [{ name: `12 ensayos con 15 min fuera tras la elección ${k}`, trials: 12, itiS: 5, pauseAfter: k, pauseS: 900 }], { arms: 12 }),
      })),
    ],
  },
];

const RUNWAY_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'frustracion-doble-corredor',
    title: 'Frustración en el corredor doble (Amsel y Roussel, 1952; Wagner, 1959)',
    summary:
      'Dos corredores seguidos: la meta del primero (A1) es la caja de salida del segundo (A2). Al final de A2 siempre hay comida. En el grupo experimental, la meta de A1 también tiene comida en los 80 ensayos de entrenamiento; en el control, nunca. Después vienen 32 ensayos de prueba en que la meta de A1 del grupo experimental tiene comida solo la mitad de las veces, al azar. Se mide la velocidad en el segundo corredor.',
    expected:
      'En el entrenamiento los dos grupos corren cada vez más rápido por A2, casi igual. En la prueba, cuando la rata experimental encuentra vacía la meta de A1, corre por A2 más rápido que cuando come ahí: la frustración de no recibir lo esperado activa la respuesta siguiente. Las ratas que nunca comieron en A1 no esperan nada ahí y no corren tan rápido (fig. 9.11).',
    source: { chapter: 9, pages: '380-382', figures: '9.11' },
    figure: 'runway-frustration',
    groups: (
      [
        ['Experimental: comida en A1 en el entrenamiento', true],
        ['Control: nunca comida en A1', false],
      ] as const
    ).map(([name, fed]) => ({
      name,
      protocol: mazeProtocol(`Corredor doble: ${name.toLowerCase()}`, 'runway', [
        { name: fed ? 'Entrenamiento: comida siempre en A1 y en A2' : 'Entrenamiento: comida solo en A2', trials: 80, itiS: 15, reward1Prob: fed ? 1 : 0, reward2: true },
        { name: fed ? 'Prueba: comida en A1 en la mitad de los ensayos' : 'Prueba: comida solo en A2', trials: 32, itiS: 15, reward1Prob: fed ? 0.5 : 0, reward2: true },
      ]),
    })),
  },
];

/** Roberts and Pearce (1999): sessions of 4 trials. */
const RP_SESSION = 4;
const POOL_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'piscina-morris',
    title: 'El laberinto de agua: la rata aprende un lugar, no un camino (Morris, 1981)',
    summary:
      'Una piscina redonda de agua lechosa con una plataforma escondida bajo la superficie, en el cuadrante noreste; la rata nada hasta encontrarla y subirse. No hay ninguna marca en el agua: solo se ven las cosas de la sala (una ventana, una puerta, un cartel, una lámpara). En 15 ensayos de entrenamiento la rata sale siempre del oeste. En la prueba, el grupo «mismo lugar» sale de un punto nuevo con la plataforma donde siempre; el grupo «lugar nuevo» sale de un punto nuevo y la plataforma se movió al noroeste; el control sale del oeste, como siempre.',
    expected:
      'Las ratas del mismo lugar llegan directo a la plataforma aunque salgan de un punto nuevo: aprendieron dónde está respecto a las claves de la sala, no una secuencia de movimientos. Las del lugar nuevo nadan primero al sitio de antes, buscan ahí un rato y luego encuentran la plataforma nueva. El control no tiene sorpresas (fig. 8.34).',
    source: { chapter: 8, pages: '347-349', figures: '8.34' },
    figure: 'pool-morris',
    groups: (
      [
        ['Mismo lugar', 'novel', 'NE'],
        ['Lugar nuevo', 'novel', 'NW'],
        ['Control', 'W', 'NE'],
      ] as const
    ).map(([name, start, platform]) => ({
      name,
      protocol: mazeProtocol(`Morris (1981): ${name.toLowerCase()}`, 'pool', [
        { name: 'Entrenamiento: sale del oeste, plataforma al noreste', trials: 15, itiS: 20, start: 'W', platform: 'NE' },
        { name: `Prueba: ${name === 'Control' ? 'sale del oeste' : 'sale de un punto nuevo'}, plataforma al ${platform === 'NE' ? 'noreste' : 'noroeste'}`, trials: 1, itiS: 5, start, platform },
      ]),
    })),
  },
  {
    id: 'piscina-bloqueo',
    title: 'Bloqueo en el laberinto de agua: el faro bloquea a las claves de la sala (Roberts y Pearce, 1999)',
    summary:
      'Fase 1: con una cortina alrededor de la piscina, que tapa la sala, la rata aprende a nadar a la plataforma escondida junto a un faro (un palo que sale del agua). El grupo de bloqueo recibe 8 sesiones de 4 ensayos; un control, 1 sola sesión; otro control, ninguna. Fase 2: se abre la cortina y todos reciben 4 sesiones con el faro y la sala a la vista. Prueba: se quitan el faro y la plataforma, y se mide cuánto tiempo nada la rata en el cuadrante donde estaba la plataforma (60 s; al azar serían 15).',
    expected:
      'El grupo de bloqueo nada casi sin rumbo en la prueba: pasa poco tiempo en el cuadrante correcto. Los controles buscan cerca de donde estaba la plataforma: aprendieron la ubicación con las claves de la sala. El faro aprendido en la fase 1 bloqueó el aprendizaje de las claves de la sala en la fase 2 (fig. 8.36). El aprendizaje espacial sigue las mismas reglas de competencia entre claves que el condicionamiento.',
    source: { chapter: 8, pages: '350-352', figures: '8.36' },
    figure: 'pool-blocking',
    groups: (
      [
        ['Bloqueo', 8],
        ['Control de 1 sesión', 1],
        ['Control sin entrenamiento', 0],
      ] as const
    ).map(([name, sessions]) => ({
      name,
      protocol: mazeProtocol(`Roberts y Pearce (1999): ${name.toLowerCase()}`, 'pool', [
        ...(sessions > 0 ? [{ name: `Fase 1: ${sessions} ${sessions === 1 ? 'sesión' : 'sesiones'} con faro y cortina cerrada`, trials: sessions * RP_SESSION, itiS: 10, start: 'random' as const, platform: 'NE' as const, beacon: true, room: false }] : []),
        { name: 'Fase 2: 4 sesiones con faro y la sala a la vista', trials: 4 * RP_SESSION, itiS: 10, start: 'random', platform: 'NE', beacon: true, room: true },
        { name: 'Prueba: sin faro ni plataforma, 60 s', trials: 1, itiS: 5, start: 'S', platform: 'none', beacon: false, room: true, swimS: 60 },
      ]),
    })),
  },
];

const REGULATION_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'premack-preferencia',
    title: 'Principio de Premack: la preferencia predice el reforzamiento (Premack, 1963)',
    summary:
      'Primero la rata tiene acceso libre a la palanca y a un reforzador durante 15 minutos, y se mide qué proporción del tiempo dedica al reforzador (su probabilidad base). Cada grupo tiene un reforzador distinto: agua con sacarosa al 16, 32 o 64 %, o una rueda liviana o pesada. Después, cada presión de palanca da 5 segundos de acceso al reforzador, que ya no está libre.',
    expected:
      'Cuanto más tiempo dedicaba la rata al reforzador en la línea base, más presiona la palanca para obtenerlo, sea agua dulce o correr en una rueda (fig. 7.18). Lo que define a un reforzador no es lo que es, sino que sea una conducta más probable que la instrumental. En el modelo, la rata busca volver a su "punto de felicidad" (cap. 7, regulación conductual), y más tiempo perdido de reforzador le pide más presiones.',
    source: { chapter: 7, pages: '277-280', figures: '7.18' },
    figure: 'regulation-change',
    groups: PREMACK_REINFORCERS.map(([name, kind, p]) => ({
      name: `${name} (probabilidad base ${p.toFixed(2)})`,
      protocol: regulationProtocol(
        `Premack: ${name.toLowerCase()}`,
        [LEVER_LEVEL, 0, kind === 'drink' ? p : 0, kind === 'wheel' ? p : 0],
        [REGULATION_BASELINE(15), { name: `Contingencia: cada presión da 5 s de ${kind === 'drink' ? 'sacarosa' : 'rueda'}`, durationS: 15 * 60, contingency: PREMACK_ACCESS(kind) }],
      ),
    })),
  },
  {
    id: 'premack-castigo',
    title: 'Castigo según Premack: la rueda motorizada (Weisman y Premack)',
    summary:
      'La rata está en una caja con un bebedero y una rueda que puede girar sola con un motor. Primero tiene acceso libre a beber y a correr. Después, cada vez que bebe 5 segundos, el motor hace girar la rueda 10 segundos y la rata tiene que correr; fuera de eso la rueda está trabada. Un grupo tiene sed y el otro no.',
    expected:
      'Con sed, la rata prefiere beber a correr: obligarla a correr después de beber castiga la bebida, y bebe mucho menos. Sin sed, prefiere correr: la misma contingencia refuerza la bebida, y bebe más que en la línea base. Correr no es aversivo en sí: castiga cuando es menos preferido que la conducta instrumental y refuerza cuando es más preferido (pp. 280-281).',
    source: { chapter: 7, pages: '280-281' },
    figure: 'regulation-change',
    groups: (
      [
        ['Con sed', [0.01, 0, 0.3, 0.05]],
        ['Sin sed', [0.01, 0, 0.04, 0.25]],
      ] as const
    ).map(([name, baseline]) => ({
      name,
      protocol: regulationProtocol(`Rueda motorizada: ${name.toLowerCase()}`, [...baseline], [
        REGULATION_BASELINE(15),
        { name: 'Contingencia: beber pone en marcha la rueda motorizada', durationS: 15 * 60, contingency: { instrumental: 'drink', contingent: 'wheel', requirement: 5, amount: 10, mode: 'forced' } },
      ]),
    })),
  },
  {
    id: 'privacion-respuesta',
    title: 'Privación de respuesta: una conducta menos preferida también refuerza (Timberlake y Allison, 1974)',
    summary:
      'La rata prefiere beber a correr: con acceso libre pasa el 30 % del tiempo bebiendo y el 10 % en la rueda. Después, correr solo es posible bebiendo antes. En un grupo, cada 10 s de bebida dan 2 s de rueda, menos de lo que la rata corre por su cuenta para lo que bebe. En el otro, cada 10 s de bebida dan 6 s de rueda, más que suficiente.',
    expected:
      'Según Premack, una conducta menos preferida (correr) no debería reforzar una más preferida (beber). Pero en el grupo al que la contingencia deja por debajo de su nivel base de carrera, la rata bebe más que en la línea base: correr refuerza la bebida. En el otro grupo no cambia nada, porque puede correr lo de siempre sin beber más (pp. 281-282). Lo que hace reforzador a una conducta es que la contingencia la prive por debajo de su nivel base.',
    source: { chapter: 7, pages: '281-282' },
    figure: 'regulation-change',
    groups: (
      [
        ['Rueda por debajo de su nivel base (10 s → 2 s)', 2],
        ['Rueda suficiente (10 s → 6 s)', 6],
      ] as const
    ).map(([name, amount]) => ({
      name,
      protocol: regulationProtocol(
        `Privación de respuesta: ${amount} s de rueda`,
        [0.01, 0, 0.3, 0.1],
        [REGULATION_BASELINE(15), { name: `Contingencia: cada 10 s de bebida dan ${amount} s de rueda`, durationS: 15 * 60, contingency: { instrumental: 'drink', contingent: 'wheel', requirement: 10, amount, mode: 'access' } }],
        // The rat minds losing its running more than drinking a little more (illustrative; see docs/parametros.md).
        [1, 1, 1, 8],
      ),
    })),
  },
  {
    id: 'distancia-minima',
    title: 'Modelo de distancia mínima: presiones y comida con razones crecientes (Staddon, 1979; Allison, 1989)',
    summary:
      'Primero la rata come libremente durante una hora (su punto de felicidad: unas 150 bolitas y casi ninguna presión). Después, cada grupo tiene que presionar la palanca en un programa de razón fija para obtener cada bolita: RF 1, 2, 4, 8, 16 o 32.',
    expected:
      'Con las razones bajas presiona más que en la línea base; las presiones crecen hasta una razón intermedia y luego bajan con las razones altas, mientras la comida obtenida baja siempre (fig. 7.20). Ni los programas más ricos ni los más pobres producen más trabajo, sino los intermedios. La bajada del consumo con el precio es la curva de demanda de la economía conductual.',
    source: { chapter: 7, pages: '282-284', figures: '7.19-7.20' },
    figure: 'regulation-schedules',
    groups: MIN_DISTANCE_RATIOS.map((n) => ({
      name: `RF ${n}`,
      protocol: regulationProtocol(`Distancia mínima: RF ${n}`, [0.01, 0.125, 0, 0], [
        { ...REGULATION_BASELINE(60), name: 'Línea base: comida libre' },
        { name: `RF ${n}: ${n === 1 ? 'una presión' : `${n} presiones`} por bolita`, durationS: 60 * 60, contingency: { instrumental: 'press', contingent: 'eat', requirement: n, amount: 1, mode: 'access' } },
      ]),
    })),
  },
];

const SACCHARIN: DrinkCueDef = { id: 'S', label: 'Sabor (sacarina)', kind: 'taste', alpha: 0.95 };
const BRIGHT_NOISY: DrinkCueDef = { id: 'AV', label: 'Luz y clic al lamer', kind: 'audiovisual', alpha: 0.9 };

const drinkProtocol = (
  name: string,
  cues: DrinkCueDef[],
  phases: DrinkPhaseDef[],
  extinction?: 'retrieval',
  params: Partial<DrinkParams> = {},
  extra: Pick<DrinkProtocol, 'memory' | 'withinCompound'> = {},
): DrinkProtocol => ({
  version: 1,
  kind: 'drink',
  name,
  cues,
  params: { ...DEFAULT_DRINK_PARAMS, ...params },
  ...(extinction ? { extinction } : {}),
  ...extra,
  phases,
});

const VINEGAR: DrinkCueDef = { id: 'V', label: 'Sabor (vinagre)', kind: 'taste', alpha: 0.95 };
const VANILLA: DrinkCueDef = { id: 'N', label: 'Sabor (vainilla)', kind: 'taste', alpha: 0.95 };
const ALMOND: DrinkCueDef = { id: 'O', label: 'Olor (almendra)', kind: 'odor', alpha: 0.9 };
/**
 * Flavors in short-term memory (figs. 6.2-6.3): illustrative half-lives that
 * keep a flavor in focal memory for about an hour and primed for several
 * hours, and a new flavor that pushes most of the others out. See
 * docs/parametros.md.
 */
export const FLAVOR_MEMORY: FlavorMemoryDef = { focalHalfH: 3, primedHalfH: 8, displacement: 0.65 };
/** Within-compound learning in one drink of odor and taste (fig. 6.5). Illustrative. */
export const WITHIN_COMPOUND = 0.7;

/** Pigeons (phase 2): see docs/parametros.md. */
export const SIGN_TRACKING: SignTrackingDef = { nearBase: 0.2, approachGain: 0.75, maxPecksPerMin: 60, peckThreshold: 0.45 };
const KEY: StimulusDef = { id: 'K', label: 'Tecla iluminada', kind: 'key', color: '#e9c46a', alpha: 0.15 };
const GRAIN = { usDurationS: 4 };
const pigeonProtocol = (name: string, phases: PhaseDef[], context = false): PavlovianProtocol => ({
  ...protocol(name, [KEY], phases, { enabled: context, alpha: 0.05 }),
  rw: { betaReinforced: 0.15, betaNonreinforced: 0.15 },
  signTracking: SIGN_TRACKING,
});

const nmStimuli = (values: number[]): KeyStimulusDef[] => values.map((v) => ({ id: `n${v}`, label: `${v} nm`, value: v, elements: [] }));
const range = (from: number, to: number, step: number): number[] => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
const keyTest = (ids: string[], count: number): KeyPhaseDef => ({ name: 'Prueba de generalización (extinción)', componentS: 30, learning: false, components: ids.map((id) => ({ stimulus: id, reinforced: false, count })) });
const keyTrain = (name: string, plusId: string, minusId: string | null, count: number): KeyPhaseDef => ({
  name,
  componentS: 30,
  learning: true,
  components: [{ stimulus: plusId, reinforced: true, count }, ...(minusId ? [{ stimulus: minusId, reinforced: false, count }] : [])],
});
/** Wavelength dimension for pigeons (see docs/parametros.md). */
export const WAVELENGTH: DimensionDef = { label: 'Longitud de onda', unit: 'nm', scale: 'linear', min: 460, max: 660, units: 81, sigma: 20, alpha: 0.5 };
/** Pecking on colored keys: broad similarity, steep responding (figs. 8.8 and 8.12). */
const COLOR_KEY: Partial<GeneralizationParams> = { contextAlpha: 0.2, responseExponent: 4 };
const generalization = (name: string, dimension: DimensionDef, elements: KeyElementDef[], stimuli: KeyStimulusDef[], phases: KeyPhaseDef[], params: Partial<GeneralizationParams> = {}): GeneralizationProtocol => ({
  version: 1,
  kind: 'generalization',
  name,
  dimension,
  elements,
  stimuli,
  params: { ...DEFAULT_GENERALIZATION_PARAMS, ...params },
  phases,
});
/** Brightness of the key in arbitrary levels, 0 = dark (see docs/parametros.md). */
const BRIGHTNESS: DimensionDef = { label: 'Brillo de la tecla', unit: 'nivel', scale: 'linear', min: 0, max: 12, units: 49, sigma: 2, alpha: 0.5 };
const brightStimuli: KeyStimulusDef[] = range(2, 11, 1).map((v) => ({ id: `b${v}`, label: `Brillo ${v}`, value: v, elements: [] }));
const TRANSPOSITION_PAIRS: [number, number][] = [
  [6, 4],
  [8, 6],
  [10, 8],
];
const choiceTest = (count: number): KeyPhaseDef => ({
  name: 'Prueba de elección con dos teclas (extinción)',
  componentS: 10,
  learning: false,
  components: TRANSPOSITION_PAIRS.map(([a, b]) => ({ stimulus: `b${a}`, versus: `b${b}`, reinforced: false, count })),
});
const GK_TESTS = range(530, 640, 10);
const HANSON_TESTS = range(480, 620, 10);
const JH_TESTS = [300, 450, 670, 1000, 1500, 2250, 3500];
const TONE_DIM: DimensionDef = { label: 'Frecuencia del tono', unit: 'Hz', scale: 'log2', min: 150, max: 6000, units: 81, sigma: 0.4, fineSigma: 0.04, fineAttention: 0.1, alpha: 0.08 };
const TILT_DIM: DimensionDef = { label: 'Inclinación de la línea', unit: '°', scale: 'circular180', min: 0, max: 180, units: 37, sigma: 22, alpha: 0.4 };
const WHITE_KEY: KeyElementDef = { id: 'W', label: 'Tecla blanca', alpha: 0.4 };
/** What every line has in common, whatever its tilt: it flattens the gradients, as in fig. 8.10. */
const LINE: KeyElementDef = { id: 'R', label: 'Línea (con cualquier inclinación)', alpha: 0.25 };
const toneStimuli: KeyStimulusDef[] = [{ id: 'silencio', label: 'Sin tono', value: null, elements: [] }, ...[950, ...JH_TESTS].map((v) => ({ id: `t${v}`, label: `${v} Hz`, value: v, elements: [] }))];
const tiltStimuli: KeyStimulusDef[] = [{ id: 'blanca', label: 'Tecla blanca sin línea', value: null, elements: ['W'] }, ...range(0, 180, 30).map((v) => ({ id: `l${v}`, label: `Línea a ${v}°`, value: v, elements: ['W', 'R'] }))];

const dmts = (name: string, samplePecks: number, delaysS: number[], itiS: number, trialsPerDelay: number): DmtsProtocol => ({
  version: 1,
  kind: 'dmts',
  name,
  params: DEFAULT_DMTS_PARAMS,
  phases: [{ name: `Prueba: muestra con ${samplePecks} picotazo${samplePecks > 1 ? 's' : ''}, demoras mezcladas`, trialsPerDelay, delaysS, samplePecks, itiS }],
});

const category = (name: string, picturesPerCategory: number): CategoryProtocol => ({
  version: 1,
  kind: 'category',
  name,
  picturesPerCategory,
  params: { ...DEFAULT_CATEGORY_PARAMS },
  phases: [
    // About 48 trials per session whatever the category size (12 per category).
    { name: 'Entrenamiento: cada imagen con su tecla', sessions: 30, trialsPerPicture: Math.max(1, Math.round(12 / picturesPerCategory)) },
    { name: 'Prueba de transferencia: imágenes viejas y nuevas', sessions: 1, trialsPerPicture: 2, test: { newPictures: 12 } },
  ],
});

export const CATEGORY_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'categorizacion-palomas',
    title: 'Categorización: autos, sillas, flores y gatos (Bhatt, 1988)',
    summary:
      'En la pantalla aparece una imagen y la paloma debe picotear una de cuatro teclas según lo que muestra: auto, silla, flor o gato. Solo la tecla correcta da grano. Tres grupos aprenden con 1, 4 o 12 imágenes distintas de cada categoría durante 30 sesiones. Al final se prueban las imágenes del entrenamiento y 12 imágenes nuevas de cada categoría, sin comida.',
    expected:
      'Con una sola imagen por categoría la tarea se aprende enseguida, pero con imágenes nuevas la paloma apenas supera el azar (25 %). Con 12 imágenes por categoría el aprendizaje es más lento y las imágenes viejas se aciertan un poco menos, pero las nuevas se aciertan mucho mejor (fig. 8.5). El modelo es la teoría de rasgos con Rescorla-Wagner: con pocas imágenes se aprenden también sus detalles particulares; con muchas, solo los rasgos típicos de cada categoría predicen la comida.',
    source: { chapter: 8, pages: '295-305', figures: '8.4-8.5' },
    figure: 'categorization',
    groups: [
      { name: '1 imagen por categoría', protocol: category('Categorización: 1 imagen', 1) },
      { name: '4 imágenes por categoría', protocol: category('Categorización: 4 imágenes', 4) },
      { name: '12 imágenes por categoría', protocol: category('Categorización: 12 imágenes', 12) },
    ],
  },
];

export const DMTS_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'igualacion-demorada',
    title: 'Igualación a la muestra demorada: la memoria de trabajo de la paloma (Roberts, 1972)',
    summary:
      'La paloma ya sabe la tarea: la tecla del centro se ilumina de rojo o de verde (la muestra) y, después de picotearla, se apaga. Tras una demora de 0 a 6 s se encienden dos teclas, una roja y una verde; picotear la del mismo color que la muestra da grano. Según el grupo, la paloma debe picotear la muestra 1, 5 o 15 veces antes de que se apague.',
    expected:
      'Sin demora la paloma acierta mucho, pero el acierto cae con la demora y a los 6 s se acerca al azar (50 %). Cuantos más picotazos a la muestra, mejor se recuerda (fig. 8.21). La memoria de trabajo de la paloma es breve y mejora cuanto más tiempo ve la muestra.',
    source: { chapter: 8, pages: '326-327', figures: '8.16 y 8.21' },
    figure: 'dmts-retention',
    groups: ([1, 5, 15] as const).map((n) => ({ name: `${n} picotazo${n > 1 ? 's' : ''} a la muestra`, protocol: dmts(`Igualación demorada: ${n} picotazos`, n, [0, 1, 3, 6], 20, 100) })),
  },
  {
    id: 'interferencia-proactiva',
    title: 'Interferencia proactiva en la igualación a la muestra demorada',
    summary:
      'La misma tarea, con 5 picotazos a la muestra y demoras de 0 a 4 s. Se compara el acierto cuando la muestra del ensayo anterior era del mismo color y cuando era del otro color, con un intervalo entre ensayos corto (4 s) o largo (40 s).',
    expected:
      'Si la muestra anterior fue de otro color, la paloma se equivoca más: el recuerdo del ensayo anterior interfiere con el actual (interferencia proactiva). Con un intervalo entre ensayos largo, el recuerdo anterior se desvanece y la diferencia se reduce (pp. 327-328).',
    source: { chapter: 8, pages: '327-328', figures: '' },
    figure: 'dmts-interference',
    groups: ([4, 40] as const).map((iti) => ({ name: `Intervalo entre ensayos de ${iti} s`, protocol: dmts(`Interferencia: IEE ${iti} s`, 5, [0, 2, 4], iti, 60) })),
  },
];

export const GENERALIZATION_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'generalizacion-color',
    title: 'Gradiente de generalización: colores de la tecla (Guttman y Kalish, 1956)',
    summary:
      'Las palomas aprenden a picotear una tecla amarilla-anaranjada (580 nm) con un programa de intervalo variable. Después, en extinción, se les presenta la tecla con otros colores, de verde (530 nm) a rojo (640 nm), y se cuentan los picotazos a cada uno.',
    expected:
      'La paloma picotea más el color entrenado y cada vez menos a medida que el color se aleja de 580 nm hacia ambos lados: un gradiente de generalización (fig. 8.8). Responde a colores nuevos según cuánto se parezcan al reforzado.',
    source: { chapter: 8, pages: '305-307', figures: '8.8' },
    figure: 'generalization',
    groups: [
      {
        name: 'S+ = 580 nm',
        protocol: generalization('Guttman y Kalish: 580 nm', WAVELENGTH, [], nmStimuli(GK_TESTS), [keyTrain('Entrenamiento: 580 nm reforzado (IV 30 s)', 'n580', null, 120), keyTest(GK_TESTS.map((v) => `n${v}`), 6)], COLOR_KEY),
      },
    ],
  },
  {
    id: 'gradiente-entrenamiento',
    title: 'El entrenamiento de discriminación afila el gradiente (Jenkins y Harrison, 1960, 1962)',
    summary:
      'Tres grupos de palomas picotean una tecla blanca. En el grupo control siempre suena un tono de 1000 Hz y siempre hay comida. En otro, hay comida con el tono y no sin él. En el tercero, hay comida con 1000 Hz y no con 950 Hz. Después se prueban tonos de 300 a 3500 Hz en extinción.',
    expected:
      'El control responde casi igual a todos los tonos: el tono no controla su conducta. Quien discriminó el tono del silencio muestra un gradiente con el máximo en 1000 Hz, y quien discriminó 1000 de 950 Hz, el gradiente más agudo (fig. 8.9). Aquí el contexto compite con el tono (Rescorla-Wagner): solo si el contexto solo no se refuerza, el tono gana el control.',
    source: { chapter: 8, pages: '307-308', figures: '8.9' },
    figure: 'generalization-pct',
    groups: (
      [
        ['Control: sin discriminación', null, 200],
        ['S+ 1000 Hz, S− sin tono', 'silencio', 200],
        ['S+ 1000 Hz, S− 950 Hz', 't950', 200],
      ] as const
    ).map(([name, minus, count]) => ({
      name,
      protocol: generalization(`Jenkins y Harrison: ${name}`, TONE_DIM, [], toneStimuli, [keyTrain(`Entrenamiento: ${name}`, 't1000', minus, count), keyTest(JH_TESTS.map((v) => `t${v}`), 6)], { contextAlpha: 0.3, attentionRate: 0.05 }),
    })),
  },
  {
    id: 'gradientes-excitatorio-inhibitorio',
    title: 'Gradientes excitatorio e inhibitorio con líneas inclinadas (Honig y colaboradores, 1963)',
    summary:
      'Un grupo de palomas recibe comida si la tecla blanca tiene una línea negra vertical (90°) y nada si está sola. El otro grupo, al revés: comida con la tecla blanca sola y nada con la línea vertical. Después se prueba la línea con distintas inclinaciones.',
    expected:
      'En el primer grupo el máximo está en la línea vertical y las respuestas bajan a medida que se inclina: un gradiente excitatorio. En el segundo, la línea vertical casi suprime el picoteo y las respuestas suben a medida que se inclina: un gradiente inhibitorio (fig. 8.10). La señal de "no hay comida" se vuelve inhibitoria, y la inhibición también se generaliza.',
    source: { chapter: 8, pages: '308-309', figures: '8.10' },
    figure: 'generalization',
    groups: (
      [
        ['S+ línea vertical, S− tecla blanca', 'l90', 'blanca'],
        ['S+ tecla blanca, S− línea vertical', 'blanca', 'l90'],
      ] as const
    ).map(([name, plusId, minusId]) => ({
      name,
      protocol: generalization(`Honig: ${name}`, TILT_DIM, [WHITE_KEY, LINE], tiltStimuli, [keyTrain(`Entrenamiento: ${name}`, plusId, minusId, 100), keyTest(range(0, 180, 30).map((v) => `l${v}`), 6)]),
    })),
  },
  {
    id: 'desplazamiento-maximo',
    title: 'Desplazamiento del máximo (Hanson, 1959)',
    summary:
      'Tres grupos de palomas reciben comida por picotear una tecla de 550 nm. Un grupo no recibe comida con 555 nm, otro no la recibe con 590 nm y el control no tiene ensayos sin comida. Después se prueban colores de 480 a 620 nm en extinción.',
    expected:
      'El control responde más a 550 nm. En el grupo con S− = 555 nm el máximo se desplaza lejos del S−: responde más a 530 y 540 nm, colores que nunca se reforzaron, y poco a 550 nm (fig. 8.12). Con S− = 590 nm, más lejano, el máximo también se desplaza a 540 nm, aunque la paloma sigue respondiendo mucho a 550 nm. Es lo que predice Spence: la inhibición alrededor del S− se resta de la excitación alrededor del S+ (fig. 8.11).',
    source: { chapter: 8, pages: '309-311', figures: '8.11-8.12' },
    figure: 'generalization',
    groups: (
      [
        ['Control (solo 550 nm)', null],
        ['S− = 590 nm', 590],
        ['S− = 555 nm', 555],
      ] as const
    ).map(([name, minus]) => ({
      name,
      protocol: generalization(`Hanson: ${name}`, WAVELENGTH, [], nmStimuli([...new Set([550, 555, 590, ...HANSON_TESTS])]), [keyTrain(`Entrenamiento: 550 nm reforzado${minus ? `, ${minus} nm sin comida` : ''}`, 'n550', minus ? `n${minus}` : null, minus === 555 ? 75 : 100), keyTest(HANSON_TESTS.map((v) => `n${v}`), 12)], COLOR_KEY),
    })),
  },
  {
    id: 'transposicion',
    title: 'Transposición: ¿elige la tecla "más clara"? (Spence)',
    summary:
      'Un grupo de palomas recibe comida por picotear una tecla de brillo 6 (S+) y no la recibe con una tecla más oscura, de brillo 4 (S−). El control solo ve la tecla de brillo 6. Después se prueban brillos de 2 a 11 en extinción y, por último, se encienden dos teclas a la vez para que la paloma elija: 6 frente a 4, 8 frente a 6 y 10 frente a 8.',
    expected:
      'Las palomas con discriminación eligen 6 frente a 4 casi siempre, y también prefieren la tecla 8 a la 6, aunque la 6 fue la reforzada: parecen haber aprendido "elegir la más clara" (transposición). Pero el modelo no aprende relaciones: solo suma la excitación generalizada alrededor de 6 y la inhibición alrededor de 4, y la diferencia es mayor en 8 (fig. 8.13). Por eso, lejos del entrenamiento (10 frente a 8) la preferencia se invierte. El control prefiere la tecla 6.',
    source: { chapter: 8, pages: '311-312', figures: '8.13' },
    figure: 'transposition',
    groups: [
      {
        name: 'Discriminación: 6 con comida, 4 sin comida',
        protocol: generalization('Transposición: discriminación', BRIGHTNESS, [], brightStimuli, [keyTrain('Entrenamiento: brillo 6 reforzado, brillo 4 sin comida', 'b6', 'b4', 100), keyTest(brightStimuli.map((s) => s.id), 4), choiceTest(30)]),
      },
      {
        name: 'Control: solo el brillo 6, con comida',
        protocol: generalization('Transposición: control', BRIGHTNESS, [], brightStimuli, [keyTrain('Entrenamiento: brillo 6 reforzado', 'b6', null, 100), keyTest(brightStimuli.map((s) => s.id), 4), choiceTest(30)]),
      },
    ],
  },
];

export const PIGEON_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'automoldeamiento',
    title: 'Automoldeamiento en palomas (Brown y Jenkins, 1968)',
    summary:
      'Una tecla de la pared se ilumina durante 8 s y enseguida se ofrece grano en el comedero durante 4 s, haga lo que haga la paloma. Nadie le enseña a picotear la tecla: el procedimiento es pavloviano. Se registran los picotazos a la tecla iluminada, en bloques de 20 ensayos.',
    expected:
      'En los primeros ensayos la paloma casi no picotea. Después de unos 40 emparejamientos empieza a acercarse a la tecla y a picotearla cuando se enciende, y la tasa sube hasta cerca de un picotazo por segundo (fig. 3.7B). El picoteo se "moldea solo": la paloma sigue la señal de la comida (seguimiento de señales).',
    source: { chapter: 3, pages: '87-89', figures: '3.7' },
    figure: 'autoshaping',
    groups: [
      { name: 'Tecla → grano', protocol: pigeonProtocol('Automoldeamiento', [phase('Tecla iluminada → grano', [plus(['K'], 400)], { csDurationS: 8, itiMeanS: 40, ...GRAIN })]) },
      { name: 'Control aleatorio: tecla y grano sin relación', protocol: pigeonProtocol('Automoldeamiento: control aleatorio', [phase('Tecla y grano al azar', [plus(['K'], 100), minus(['K'], 200), plus([], 100), minus([], 200)], { csDurationS: 8, itiMeanS: 20, ...GRAIN })], true) },
    ],
  },
  {
    id: 'seguimiento-senales',
    title: 'Seguimiento de señales: acercarse o alejarse de la tecla (Hearst y Franklin, 1977)',
    summary:
      'Tres grupos de palomas ven la misma tecla iluminada durante 8 s. En el grupo positivo la tecla anuncia el grano. En el negativo el grano llega solo cuando la tecla está apagada, así que la tecla anuncia que no habrá comida. En el aleatorio, tecla y grano no tienen relación. Se mide el tiempo que la paloma pasa junto a la tecla mientras está encendida, comparado con el mismo tiempo antes.',
    expected:
      'Las palomas del grupo positivo se acercan a la tecla y la picotean; las del negativo se alejan de ella; las del aleatorio no cambian (fig. 2.13). Los animales se acercan a las señales de algo bueno y se alejan de las señales de que algo bueno no llegará.',
    source: { chapter: 2, pages: '63-64 (también cap. 3, pp. 87-89)', figures: '2.13' },
    figure: 'sign-tracking',
    groups: [
      { name: 'Positivo: tecla → grano', protocol: pigeonProtocol('Seguimiento de señales: positivo', [phase('Tecla → grano', [plus(['K'], 120)], { csDurationS: 8, itiMeanS: 40, ...GRAIN })], true) },
      { name: 'Negativo: grano solo sin tecla', protocol: pigeonProtocol('Seguimiento de señales: negativo', [phase('Tecla sola; grano con la tecla apagada', [minus(['K'], 120), plus([], 120)], { csDurationS: 8, itiMeanS: 20, ...GRAIN })], true) },
      { name: 'Aleatorio', protocol: pigeonProtocol('Seguimiento de señales: aleatorio', [phase('Tecla y grano al azar', [plus(['K'], 40), minus(['K'], 80), plus([], 40), minus([], 80)], { csDurationS: 8, itiMeanS: 20, ...GRAIN })], true) },
    ],
  },
];

const HOUR_S = 3600;

/**
 * Siegel (1975), fig. 2.12: a first injection gives a paw-lick latency of
 * about 27 s (exp(1.1) · 9 s); with V(room) near 1 the compensatory response
 * brings it back to about 11 s, and saline in the drug room gives about 4 s
 * (Siegel measured 4.4 s, against 9.1 s without the drug expected). See
 * docs/parametros.md.
 */
export const DEFAULT_DRUG: DrugDef = { baseLatencyS: 9, analgesia: 1.1, compensation: 0.9, cv: 0.12 };
/** One injection a day: 30 s in the room before it, the hot-plate test while it acts, then the home cage. */
const TOLERANCE_TIMING: Partial<PhaseDef> = { csDurationS: 30, usDurationS: 20, itiMeanS: 60, itiDistribution: 'fixed', order: 'sequential' };

const DRINK_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'garcia-koelling',
    title: 'Preparación: sabor o luz y sonido, malestar o choque (Garcia y Koelling, 1966)',
    summary:
      'La rata bebe de un bebedero agua con sabor a sacarina que además es "luminosa y ruidosa": cada lametón enciende una luz y produce un clic. En un grupo, después de beber recibe una inyección que le produce malestar; en el otro, recibe un choque en las patas mientras bebe. Tras tres días de condicionamiento se prueban por separado el agua con sabor (sin luz ni clic) y el agua luminosa y ruidosa (sin sabor). Menos lametones por minuto indican más aversión.',
    expected:
      'Las ratas que sintieron malestar rechazan el agua con sabor pero beben casi normal el agua luminosa y ruidosa. Las que recibieron choques hacen lo contrario: evitan el agua luminosa y ruidosa, no la del sabor (fig. 2.19). La evolución "preparó" a la rata para asociar sabores con malestar, y luces y sonidos con dolor. En el modelo, la saliencia de cada estímulo depende de la consecuencia con la que se empareja.',
    source: { chapter: 2, pages: '70-73', figures: '2.19' },
    figure: 'drink-bars',
    groups: (
      [
        // Three mild X-ray sessions teach less per trial than lithium or a shock (fig. 2.19).
        ['Malestar', 'illness', 30 * 60, 0.25],
        ['Choque', 'shock', 0, 0.45],
      ] as const
    ).map(([name, outcome, delayS, beta]) => ({
      name,
      protocol: drinkProtocol(`Garcia y Koelling: ${name.toLowerCase()}`, [SACCHARIN, BRIGHT_NOISY], [
        { name: `Condicionamiento: agua con sabor, luz y clic → ${name.toLowerCase()}`, trials: 3, drinks: [{ cues: ['S', 'AV'], durationS: 600 }], outcome, delayS },
        { name: 'Prueba: sabor solo y luz y clic solos', trials: 1, drinks: [{ cues: ['S'], durationS: 300 }, { cues: ['AV'], durationS: 300 }], gapS: 3 * HOUR_S },
      ], undefined, { betaReinforced: beta }),
    })),
  },
  {
    id: 'aversion-un-ensayo',
    title: 'Aversión al sabor en un solo ensayo, extinción y recuperación espontánea (Rosas y Bouton, 1996)',
    summary:
      'Las ratas beben por primera vez agua con sacarina y enseguida reciben una inyección de cloruro de litio, que les produce malestar. Después, durante tres días, vuelven a recibir la sacarina sin malestar (extinción). Un grupo se prueba al día siguiente y el otro 28 días después.',
    expected:
      'Un solo emparejamiento basta: al día siguiente casi no beben sacarina. Con la extinción vuelven a beber poco a poco. A los 28 días la aversión se recupera en parte (recuperación espontánea), comparada con el grupo probado al día siguiente (fig. 6.1). La aversión al sabor se aprende rápido, pero se extingue y se recupera como cualquier otro condicionamiento.',
    source: { chapter: 6, pages: '208-209', figures: '6.1' },
    figure: 'drink-lines',
    groups: ([0, 27] as const).map((rest) => ({
      name: rest === 0 ? 'Prueba 1 día después' : 'Prueba 28 días después',
      protocol: drinkProtocol(
        `Aversión en un ensayo: prueba a ${rest + 1} días`,
        [SACCHARIN],
        [
          { name: 'Condicionamiento: sacarina → malestar', trials: 1, drinks: [{ cues: ['S'], durationS: 600 }], outcome: 'illness', delayS: 5 * 60 },
          { name: 'Extinción: sacarina sola', trials: 3, drinks: [{ cues: ['S'], durationS: 600 }] },
          { name: 'Prueba', trials: 3, drinks: [{ cues: ['S'], durationS: 600 }], restDaysBefore: rest },
        ],
        'retrieval',
      ),
    })),
  },
  {
    id: 'interferencia-sabor',
    title: 'Interferencia de un segundo sabor en la demora (Revusky, 1971)',
    summary:
      'Las ratas beben un poco de agua con sacarina y unos 75 minutos después reciben una inyección de cloruro de litio. A los 15 minutos de la demora, un grupo bebe agua con vinagre y el otro agua sola. Después se prueba la sacarina tres días seguidos, sin malestar.',
    expected:
      'El grupo sin vinagre casi no bebe sacarina en la prueba: un solo emparejamiento con una hora de demora basta. El grupo que probó el vinagre en la demora bebe bastante más (fig. 6.2). El segundo sabor interfiere con el aprendizaje sobre la sacarina: la saca de la memoria de corto plazo antes de que llegue el malestar. Que en la vida de una rata casi no haya otros sabores en la demora explica en parte por qué la aversión tolera demoras tan largas.',
    source: { chapter: 6, pages: '210-211', figures: '6.2' },
    figure: 'drink-test-lines',
    groups: ([false, true] as const).map((vinegar) => ({
      name: vinegar ? 'Vinagre en la demora' : 'Sin vinagre',
      protocol: drinkProtocol(
        `Interferencia: ${vinegar ? 'vinagre' : 'agua'} en la demora`,
        [SACCHARIN, VINEGAR],
        [
          {
            name: `Condicionamiento: sacarina, ${vinegar ? 'vinagre' : 'agua'} a los 15 min y malestar a los 75 min`,
            trials: 1,
            drinks: [
              { cues: ['S'], durationS: 120 },
              { cues: vinegar ? ['V'] : [], durationS: 300, gapBeforeS: 13 * 60 },
            ],
            outcome: 'illness',
            delayS: 55 * 60,
          },
          { name: 'Prueba: sacarina sola', trials: 3, drinks: [{ cues: ['S'], durationS: 600 }] },
        ],
        undefined,
        // In Revusky's tests the rat chose between saccharin and water and drank little saccharin: slower extinction.
        { betaNonreinforced: 0.2 },
        { memory: FLAVOR_MEMORY },
      ),
    })),
  },
  {
    id: 'seguridad-aprendida',
    title: 'Seguridad aprendida y memoria de corto plazo (Best, Gemberling y Johnson, 1979)',
    summary:
      'Las ratas beben agua con vinagre a las 4:00 y enseguida reciben una inyección que les produce malestar. El grupo 1 no prueba nada antes. El grupo 2 bebe un poco de vinagre a las 12:00 (una "preparación"). El grupo 3 recibe la misma preparación y poco después bebe agua con vainilla, un sabor que distrae. Al día siguiente se mide cuánto vinagre beben.',
    expected:
      'El grupo 2 bebe más vinagre que el grupo 1: haberlo probado 4 horas antes debilitó la aversión, como en la "seguridad aprendida" de Kalat y Rozin. El grupo 3 bebe menos que el grupo 2: la vainilla sacó al vinagre de la memoria de corto plazo y lo volvió sorpresivo otra vez (fig. 6.3). No hace falta suponer que la rata aprende que el vinagre es seguro; basta con el modelo de memoria de corto plazo de Wagner (cap. 4).',
    source: { chapter: 6, pages: '211-213', figures: '6.3' },
    figure: 'drink-bars',
    groups: ([1, 2, 3] as const).map((group) => ({
      name: group === 1 ? 'Grupo 1: sin preparación' : group === 2 ? 'Grupo 2: preparación' : 'Grupo 3: preparación y vainilla',
      protocol: drinkProtocol(
        `Seguridad aprendida: grupo ${group}`,
        [VINEGAR, VANILLA],
        [
          {
            name: group === 1 ? 'Condicionamiento: vinagre a las 4:00 → malestar' : group === 2 ? 'Condicionamiento: vinagre a las 12:00, vinagre a las 4:00 → malestar' : 'Condicionamiento: vinagre a las 12:00, vainilla, vinagre a las 4:00 → malestar',
            trials: 1,
            drinks: [
              ...(group > 1 ? [{ cues: ['V'], durationS: 300 }] : []),
              ...(group === 3 ? [{ cues: ['N'], durationS: 300, gapBeforeS: 10 * 60 }] : []),
              { cues: ['V'], durationS: 600, gapBeforeS: group === 1 ? 0 : group === 2 ? 4 * HOUR_S - 300 : 4 * HOUR_S - 15 * 60 - 300 },
            ],
            outcome: 'illness',
            delayS: 30 * 60,
          },
          { name: 'Prueba: vinagre solo', trials: 1, drinks: [{ cues: ['V'], durationS: 600 }] },
        ],
        undefined,
        {},
        { memory: FLAVOR_MEMORY },
      ),
    })),
  },
  {
    id: 'potenciacion-olor',
    title: 'Potenciación del olor por el sabor (Palmerino, Rusiniak y Garcia, 1980)',
    summary:
      'Las ratas beben agua con olor a almendra (un olor que llega por la parte de atrás de la boca) y después reciben una inyección que les produce malestar. En un grupo el agua solo tiene el olor (O-O); en el otro, el olor va junto con sacarina (OT-O). Al día siguiente ambos grupos reciben el agua con el olor solo.',
    expected:
      'El olor solo condiciona poco: el grupo O-O casi bebe normal. El grupo que bebió olor y sabor juntos evita mucho más el olor (fig. 6.5), aunque el sabor es el mejor predictor del malestar. Es lo contrario del ensombrecimiento que predicen Rescorla-Wagner y casi todas las teorías: el sabor potencia el olor en vez de competir con él. En el modelo, el olor y el sabor se asocian entre sí al beberlos juntos, y en la prueba el olor trae a la memoria el sabor y su aversión.',
    source: { chapter: 6, pages: '216-218', figures: '6.5' },
    figure: 'drink-bars',
    groups: ([false, true] as const).map((taste) => ({
      name: taste ? 'OT-O: olor y sabor juntos' : 'O-O: olor solo',
      protocol: drinkProtocol(
        `Potenciación: ${taste ? 'olor y sabor' : 'olor solo'}`,
        [ALMOND, SACCHARIN],
        [
          { name: `Condicionamiento: ${taste ? 'olor + sacarina' : 'olor'} → malestar`, trials: 1, drinks: [{ cues: taste ? ['O', 'S'] : ['O'], durationS: 600 }], outcome: 'illness', delayS: 30 * 60 },
          { name: 'Prueba: olor solo', trials: 1, drinks: [{ cues: ['O'], durationS: 600 }] },
        ],
        undefined,
        {},
        { withinCompound: WITHIN_COMPOUND },
      ),
    })),
  },
  {
    id: 'aversion-demora',
    title: 'Aversión al sabor con demoras de horas (Smith y Roll, 1967)',
    summary:
      'Las ratas beben agua con sacarina y, según el grupo, reciben radiación que las enferma entre 1 y 24 horas después. El grupo control bebe sacarina sin enfermar. Al día siguiente se mide cuánto beben de la sacarina.',
    expected:
      'La aversión es casi completa aunque el malestar llegue 3 o 6 horas después del sabor; todavía hay algo de aversión con 12 horas y casi nada con 24 (fig. 2.16C). En otros condicionamientos, unos segundos de demora ya impiden aprender: el intervalo que permite aprender depende de lo que se aprende.',
    source: { chapter: 2, pages: '68-69 (también cap. 6, pp. 209-211)', figures: '2.16C' },
    figure: 'drink-bars',
    groups: ([null, 1, 3, 6, 12, 24] as const).map((hours) => ({
      name: hours === null ? 'Control (sin malestar)' : `Malestar ${hours} h después`,
      protocol: drinkProtocol(`Demora de ${hours ?? 'sin'} h`, [SACCHARIN], [
        { name: hours === null ? 'Sacarina sin malestar' : `Sacarina → malestar ${hours} h después`, trials: 1, drinks: [{ cues: ['S'], durationS: 600 }], ...(hours === null ? {} : { outcome: 'illness' as const, delayS: hours * HOUR_S }) },
        { name: 'Prueba', trials: 1, drinks: [{ cues: ['S'], durationS: 600 }] },
      ]),
    })),
  },
  {
    id: 'tolerancia-morfina',
    title: 'Tolerancia a la morfina según el cuarto (Siegel, 1975)',
    summary:
      'Cada día, la rata recibe una inyección de morfina en un cuarto y después se la pone sobre una placa caliente: se mide cuánto tarda en levantar y lamerse una pata (latencia). Un grupo recibe la morfina siempre en el cuarto A y otro en el cuarto B. Al final, los dos grupos reciben la morfina en el cuarto A, y luego una inyección de solución salina, sin droga, también en A. El cuarto actúa como EC y la droga como EI: el cuarto llega a provocar una respuesta compensatoria, opuesta al efecto de la droga. Cada ensayo representa un día.',
    expected:
      'La primera inyección produce mucha analgesia (latencia larga, unos 27 s) y la latencia baja en los días siguientes: es la tolerancia. En la prueba con morfina en A, el grupo del mismo cuarto sigue tolerante (latencia corta), pero el del cuarto distinto responde como si recibiera la droga por primera vez (fig. 2.12). Con solución salina, el grupo que recibió la droga en A es más sensible al dolor que el otro (Siegel midió 4.4 s frente a 9.1 s): esa es la respuesta compensatoria, sin la droga que la tape.',
    source: { chapter: 2, pages: '60-63', figures: '2.12' },
    figure: 'tolerance',
    groups: (
      [
        ['Mismo cuarto (A)', 'A'],
        ['Cuarto distinto (B)', 'B'],
      ] as const
    ).map(([name, room]) => ({
      name,
      protocol: {
        ...protocol(
          `Tolerancia: morfina en ${room}`,
          [],
          [
            inBox(room, `Morfina en el cuarto ${room}`, [{ cues: [], us: true, count: 8 }], TOLERANCE_TIMING),
            inBox('A', 'Prueba: morfina en A', [{ cues: [], us: true, count: 2 }], { ...TOLERANCE_TIMING, learning: false }),
            inBox('A', 'Prueba: salina en A', [{ cues: [], us: false, count: 2 }], { ...TOLERANCE_TIMING, learning: false }),
          ],
          { enabled: true, alpha: 0.6 },
        ),
        drug: DEFAULT_DRUG,
      },
    })),
  },
];

export const TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'supresion-condicionada',
    title: 'Supresión condicionada (respuesta emocional condicionada)',
    summary:
      'La rata presiona la palanca para obtener comida en un programa de intervalo variable. Un tono de 60 s se empareja con un choque breve en la rejilla. El tono llega a suprimir las presiones porque provoca congelamiento. La medida es la razón de supresión: presiones durante el EC / (presiones antes del EC + presiones durante el EC).',
    expected:
      'Grupo emparejado: la razón baja de 0.5 hacia 0 en pocos ensayos y vuelve hacia 0.5 en la extinción. Grupo control (tono sin choque): la razón se mantiene cerca de 0.5.',
    source: { chapter: 3, pages: '86-87', figures: '3.6' },
    groups: [
      {
        name: 'Tono-choque',
        protocol: cer(
          protocol('Supresión condicionada: tono-choque', [TONE], [
            cerPhase('Condicionamiento', [plus(['T'], 12)]),
            cerPhase('Extinción', [minus(['T'], 20)]),
          ]),
        ),
      },
      {
        name: 'Control: tono solo',
        protocol: cer(
          protocol('Supresión condicionada: control', [TONE], [
            cerPhase('Condicionamiento', [minus(['T'], 12)]),
            cerPhase('Extinción', [minus(['T'], 20)]),
          ]),
        ),
      },
    ],
  },
  {
    id: 'adquisicion-extincion',
    title: 'Adquisición y extinción',
    summary:
      'Un tono se empareja con el EI y luego se presenta solo. La fuerza asociativa crece con rendimientos decrecientes hasta la asíntota λ y después decae hacia 0.',
    expected: 'V(T) se acerca a 1 en la adquisición y vuelve hacia 0 en la extinción.',
    source: { chapter: 4, pages: '114-119', figures: '4.1, 4.3' },
    groups: [
      {
        name: 'Grupo único',
        protocol: protocol('Adquisición y extinción', [TONE], [
          phase('Adquisición', [plus(['T'], 20)]),
          phase('Extinción', [minus(['T'], 20)]),
        ]),
      },
    ],
  },
  {
    id: 'bloqueo-kamin',
    title: 'Bloqueo (Kamin)',
    summary:
      'Si el ruido ya predice el EI, añadir una luz en compuesto apenas genera aprendizaje sobre la luz. El grupo control recibe solo los ensayos de compuesto.',
    expected: 'En la prueba, V(L) es casi 0 en el grupo de bloqueo y claramente positiva en el control.',
    source: { chapter: 3, pages: '103-106 (modelo: 117-119)', figures: '3.15' },
    groups: [
      {
        name: 'Bloqueo',
        protocol: protocol('Bloqueo: grupo experimental', [LIGHT, NOISE], [
          phase('Fase 1', [plus(['N'], 16)]),
          phase('Fase 2', [plus(['L', 'N'], 8)]),
          test(['L']),
        ]),
      },
      {
        name: 'Control',
        protocol: protocol('Bloqueo: grupo control', [LIGHT, NOISE], [
          phase('Fase 2', [plus(['L', 'N'], 8)]),
          test(['L']),
        ]),
      },
    ],
  },
  {
    id: 'ensombrecimiento',
    title: 'Ensombrecimiento',
    summary:
      'Una luz débil condicionada en compuesto con un ruido más saliente adquiere menos fuerza que si se condiciona sola.',
    expected: 'V(L) al final es menor en el grupo de compuesto que en el grupo de luz sola.',
    source: { chapter: 3, pages: '106', figures: undefined },
    groups: [
      {
        name: 'Compuesto',
        protocol: protocol('Ensombrecimiento: compuesto', [{ ...LIGHT, alpha: 0.2 }, { ...NOISE, alpha: 0.5 }], [
          phase('Condicionamiento', [plus(['L', 'N'], 20)]),
          test(['L']),
        ]),
      },
      {
        name: 'Luz sola',
        protocol: protocol('Ensombrecimiento: luz sola', [{ ...LIGHT, alpha: 0.2 }, { ...NOISE, alpha: 0.5 }], [
          phase('Condicionamiento', [plus(['L'], 20)]),
          test(['L']),
        ]),
      },
    ],
  },
  {
    id: 'inhibicion-condicionada',
    title: 'Inhibición condicionada',
    summary:
      'Procedimiento de Pavlov: la luz sola va seguida del EI, pero la luz junto con el ruido no. El ruido se vuelve un inhibidor (fuerza asociativa negativa).',
    expected: 'V(L) se mantiene cerca de 1 y V(N) se vuelve negativa, hasta que ΣV del compuesto se acerca a 0.',
    source: { chapter: 3, pages: '97-100 (modelo: 119-122)', figures: '3.12, 4.4' },
    groups: [
      {
        name: 'Grupo único',
        protocol: protocol('Inhibición condicionada', [LIGHT, NOISE], [
          phase('Fase 1', [plus(['L'], 10)]),
          phase('Fase 2', [plus(['L'], 15), minus(['L', 'N'], 15)]),
        ]),
      },
    ],
  },
  {
    id: 'sobreexpectativa',
    title: 'Sobreexpectativa (Kremer)',
    summary:
      'Luz y ruido se condicionan por separado y después se refuerzan juntos. El compuesto predice más EI del que llega, así que ambos pierden fuerza aunque sigan emparejados con el EI.',
    expected: 'En la prueba, V(L) y V(N) son menores en el grupo de sobreexpectativa que en el control.',
    source: { chapter: 4, pages: '122-124', figures: '4.5' },
    groups: [
      {
        name: 'Sobreexpectativa',
        protocol: protocol('Sobreexpectativa: grupo experimental', [LIGHT, NOISE], [
          phase('Fase 1', [plus(['L'], 20), plus(['N'], 20)]),
          phase('Fase 2', [plus(['L', 'N'], 12)]),
          test(['L']),
        ]),
      },
      {
        name: 'Control',
        protocol: protocol('Sobreexpectativa: grupo control', [LIGHT, NOISE], [
          phase('Fase 1', [plus(['L'], 20), plus(['N'], 20)]),
          test(['L']),
        ]),
      },
    ],
  },
  {
    id: 'contingencia-rescorla',
    title: 'Contingencia EC-EI (Rescorla)',
    summary:
      'Con el mismo número de emparejamientos tono-EI, lo que cambia es la probabilidad del EI sin el tono. El contexto actúa como un estímulo más que compite con el tono.',
    expected: 'Contingencia positiva: V(T) > 0. Contingencia cero: V(T) cerca de 0. Contingencia negativa: V(T) < 0.',
    source: { chapter: 3, pages: '101-103 (modelo: 125-127)', figures: '3.14, 4.6' },
    groups: (
      [
        ['Positiva', [plus(['T'], 40), minus(['T'], 40), minus([], 80)]],
        ['Cero', [plus(['T'], 40), minus(['T'], 40), plus([], 40), minus([], 40)]],
        ['Negativa', [minus(['T'], 80), plus([], 40), minus([], 40)]],
      ] as const
    ).map(([name, trials]) => ({
      name,
      // Low learning rates (α_T = 0.1, α_ctx = 0.2) average over the random
      // trial order; with faster rates the zero-contingency group fluctuates
      // visibly around 0 depending on which trials came last.
      protocol: protocol(
        `Contingencia ${name.toLowerCase()}`,
        [{ ...TONE, alpha: 0.1 }],
        [phase('Condicionamiento', [...trials], { itiMeanS: 60 })],
        { enabled: true, alpha: 0.2 },
      ),
    })),
  },
  {
    id: 'magnitud-ei',
    title: 'Magnitud del EI (λ)',
    summary:
      'Tres grupos reciben los mismos emparejamientos tono-choque; solo cambia la intensidad del choque. En el modelo de Rescorla-Wagner, la intensidad del EI fija λ: cuánta fuerza asociativa puede llegar a sostener.',
    expected: 'Las tres curvas suben con forma negativamente acelerada, pero cada una se estabiliza en su propio λ: el choque más fuerte produce más condicionamiento.',
    source: { chapter: 3, pages: '94-95 (también cap. 2, pp. 69-70; modelo: 114-117)', figures: '4.2' },
    groups: (
      [
        ['Choque débil (λ = 0,5)', 0.5],
        ['Choque moderado (λ = 1)', 1],
        ['Choque fuerte (λ = 1,5)', 1.5],
      ] as const
    ).map(([name, lambda]) => ({
      name,
      protocol: protocol(`Magnitud del EI: ${name}`, [TONE], [phase('Condicionamiento', [{ cues: ['T'], us: true, count: 30, usMagnitude: lambda }])]),
    })),
  },
  {
    id: 'intensidad-ec',
    title: 'Intensidad del EC (α)',
    summary:
      'Un tono suave y un tono fuerte se emparejan con el mismo choque. La intensidad (saliencia) del EC corresponde a α en el modelo de Rescorla-Wagner: cambia la velocidad del aprendizaje, no su límite.',
    expected: 'El tono fuerte se condiciona más rápido, pero con suficientes ensayos ambos llegan cerca del mismo nivel (λ = 1).',
    source: { chapter: 3, pages: '94-95 (modelo: 114-117)', figures: '4.2' },
    groups: (
      [
        ['Tono suave (α = 0,1)', 0.1],
        ['Tono fuerte (α = 0,5)', 0.5],
      ] as const
    ).map(([name, alpha]) => ({
      name,
      protocol: protocol(`Intensidad del EC: ${name}`, [{ ...TONE, alpha }], [phase('Condicionamiento', [plus(['T'], 30)])]),
    })),
  },
  {
    id: 'desbloqueo',
    title: 'Desbloqueo (Kamin)',
    summary:
      'Como en el bloqueo, el ruido se condiciona primero y luego la luz se añade al ruido. En el grupo de desbloqueo, al añadir la luz el choque se vuelve más intenso: el EI es sorprendente otra vez. Los otros dos grupos reciben el mismo choque en las dos fases, débil o fuerte. Al final se prueba la luz sola con la razón de supresión, mientras la rata presiona la palanca por comida.',
    expected: 'Solo el grupo que pasa del choque débil al fuerte suprime mucho ante la luz (razón baja). Los dos grupos en los que el choque no cambia casi no suprimen (razón cerca de 0.5), aunque uno de ellos siempre recibió el choque fuerte: lo que importa no es la intensidad sino que el choque sorprenda (fig. 3.16).',
    source: { chapter: 3, pages: '105-106 (modelo: 117-119)', figures: '3.16' },
    groups: (
      [
        ['Choque débil → choque débil (bloqueo)', 1, 1],
        ['Choque débil → choque fuerte (desbloqueo)', 1, 1.8],
        ['Choque fuerte → choque fuerte (control)', 1.8, 1.8],
      ] as const
    ).map(([name, first, second]) => ({
      name,
      protocol: cer(
        protocol(`Desbloqueo: ${name}`, [LIGHT, NOISE], [
          cerPhase('Fase 1: ruido', [{ ...plus(['N'], 16), usMagnitude: first }]),
          cerPhase('Fase 2: luz + ruido', [{ ...plus(['L', 'N'], 8), usMagnitude: second }]),
          { ...cerPhase('Prueba de la luz', [minus(['L'], 3)]), learning: false },
        ]),
      ),
    })),
  },
  {
    id: 'validez-relativa',
    title: 'Validez relativa (Wagner y colaboradores)',
    summary:
      'Ambos grupos reciben el estímulo X (un tono) emparejado con el EI en la mitad de los ensayos. En el grupo correlacionado, la luz (A) acompaña a X cuando hay EI y el ruido (B) cuando no lo hay: A es mejor predictor que X. En el grupo no correlacionado, A y B no predicen mejor que X.',
    expected: 'Con los mismos emparejamientos X-EI, V(X) queda baja en el grupo correlacionado (A se lleva la fuerza) y más alta en el no correlacionado. En la prueba, X provoca la respuesta cerca del 20 % del tiempo en el primero y del 80 % en el segundo (fig. 3.17).',
    source: { chapter: 3, pages: '106-108 (modelo: 119)', figures: '3.17' },
    groups: [
      {
        name: 'Correlacionado (AX+ / BX−)',
        protocol: relativeValidity('Validez relativa: correlacionado', [plus(['A', 'X'], 40), minus(['B', 'X'], 40)]),
      },
      {
        name: 'No correlacionado (AX± / BX±)',
        protocol: relativeValidity('Validez relativa: no correlacionado', [
          plus(['A', 'X'], 20),
          minus(['A', 'X'], 20),
          plus(['B', 'X'], 20),
          minus(['B', 'X'], 20),
        ]),
      },
    ],
  },
  {
    id: 'prueba-sumacion',
    title: 'Prueba de sumación',
    summary:
      'Primero la luz se vuelve excitadora (L+) y el ruido inhibidor (LN−); el tono solo se presenta sin choque. En la prueba, sin aprendizaje, se presenta la luz sola, la luz con el ruido y la luz con el tono. Un inhibidor resta miedo cuando se combina con un excitador; un estímulo neutro no.',
    expected: 'En la prueba, la respuesta predicha (ΣV) a LN es mucho menor que a L sola, mientras que LT queda casi igual que L: el ruido pasa la prueba de sumación y el tono no.',
    source: { chapter: 3, pages: '98-99 (modelo: 119-122)', figures: '3.12' },
    groups: [
      {
        name: 'Grupo único',
        protocol: protocol('Prueba de sumación', [LIGHT, NOISE, TONE], [
          phase('Excitación de la luz', [plus(['L'], 10)]),
          phase('Inhibición del ruido', [plus(['L'], 15), minus(['L', 'N'], 15), minus(['T'], 15)]),
          phase('Prueba', [minus(['L'], 1), minus(['L', 'N'], 1), minus(['L', 'T'], 1)], { learning: false, order: 'sequential' }),
        ]),
      },
    ],
  },
  {
    id: 'prueba-retardo',
    title: 'Prueba de retardo de la adquisición',
    summary:
      'Un grupo convierte el ruido en inhibidor (L+, LN−); el otro solo recibe la luz. Después, en ambos grupos, el ruido se empareja directamente con el choque. Un inhibidor tarda más en volverse excitador porque primero tiene que "remontar" su fuerza negativa.',
    expected: 'En la fase de retardo, V(N) parte de un valor negativo en el grupo inhibidor y tarda más en subir que en el control.',
    source: { chapter: 3, pages: '99-100 (modelo: 119-122)', figures: '3.13' },
    groups: [
      {
        name: 'Ruido inhibidor',
        protocol: protocol('Retardo: grupo inhibidor', [LIGHT, NOISE], [
          phase('Excitación de la luz', [plus(['L'], 10)]),
          phase('Inhibición del ruido', [plus(['L'], 15), minus(['L', 'N'], 15)]),
          phase('Retardo: N+', [plus(['N'], 12)]),
        ]),
      },
      {
        name: 'Control (ruido nuevo)',
        protocol: protocol('Retardo: grupo control', [LIGHT, NOISE], [
          phase('Excitación de la luz', [plus(['L'], 10)]),
          phase('Solo luz', [plus(['L'], 15)]),
          phase('Retardo: N+', [plus(['N'], 12)]),
        ]),
      },
    ],
  },
  {
    id: 'preexposicion-ei',
    title: 'Preexposición al EI',
    summary:
      'Un grupo recibe primero choques solos en la caja; el control pasa el mismo tiempo en la caja sin choques. Luego ambos reciben emparejamientos tono-choque. Según Rescorla-Wagner, el contexto se condiciona durante la preexposición y después bloquea al tono. Como la caja sola ya da miedo al grupo preexpuesto, la prueba del tono se hace en otra caja, donde solo se ve lo que aprendió el tono.',
    expected: 'V(contexto) sube en la fase 1 del grupo preexpuesto y V(T) crece más despacio y menos que en el control. Durante el condicionamiento el grupo preexpuesto se congela mucho desde el primer ensayo, pero por miedo a la caja; en la prueba en la otra caja se ve que el tono le da menos miedo que al control.',
    source: { chapter: 3, pages: '93-94 (modelo: 125-127)' },
    groups: [
      {
        name: 'Preexposición al EI',
        protocol: protocol(
          'Preexposición al EI: grupo experimental',
          [TONE],
          [phase('Choques solos', [plus([], 20)]), phase('Condicionamiento', [plus(['T'], 10)]), testIn('B', ['T'])],
          { enabled: true, alpha: 0.2 },
        ),
      },
      {
        name: 'Control (solo la caja)',
        protocol: protocol(
          'Preexposición al EI: grupo control',
          [TONE],
          [phase('Tiempo en la caja', [minus([], 20)]), phase('Condicionamiento', [plus(['T'], 10)]), testIn('B', ['T'])],
          { enabled: true, alpha: 0.2 },
        ),
      },
    ],
  },
  {
    id: 'controles-pseudocondicionamiento',
    title: 'Controles: pseudocondicionamiento y sensibilización',
    summary:
      'Para saber si la respuesta al tono se debe a la asociación tono-choque, se compara el grupo emparejado con grupos que reciben los mismos estímulos sin emparejar: tono y choque en momentos distintos (no emparejado explícito), solo tonos o solo choques. Todos terminan con una prueba del tono.',
    expected: 'Solo el grupo emparejado llega a una V(T) alta. Solo EC y solo EI quedan en 0; en el no emparejado explícito el tono predice la ausencia del choque y se vuelve algo inhibidor (V negativa). En la prueba, el grupo Solo EI también responde al tono, pero solo porque la caja (el contexto) quedó asociada al choque: así se ve en el modelo un miedo que parece pseudocondicionamiento sin que el tono haya aprendido nada.',
    source: { chapter: 3, pages: '95-97', figures: '3.11' },
    groups: (
      [
        ['Emparejado', [plus(['T'], 20), minus([], 20)]],
        ['No emparejado explícito', [minus(['T'], 20), plus([], 20)]],
        ['Solo EC', [minus(['T'], 20), minus([], 20)]],
        ['Solo EI', [plus([], 20), minus([], 20)]],
      ] as const
    ).map(([name, trials]) => ({
      name,
      protocol: protocol(
        `Controles: ${name.toLowerCase()}`,
        [TONE],
        [phase('Entrenamiento', [...trials], { itiMeanS: 60 }), test(['T'])],
        { enabled: true, alpha: 0.2 },
      ),
    })),
  },
  ...DRINK_TEMPLATES,
  ...PIGEON_TEMPLATES,
  ...GENERALIZATION_TEMPLATES,
  ...DMTS_TEMPLATES,
  ...CATEGORY_TEMPLATES,
  ...ATTENTION_TEMPLATES,
  ...RETENTION_TEMPLATES,
  ...CONTEXT_TEMPLATES.map((t) => (LEVER_BASELINE_IDS.has(t.id) ? withLeverBaseline(t) : t)),
  ...ASSOCIATIVE_STRUCTURE_TEMPLATES,
  ...CONFIGURAL_TEMPLATES,
  ...OCCASION_SETTING_TEMPLATES,
  ...BEHAVIOR_SYSTEM_TEMPLATES,
  ...OPERANT_TEMPLATES,
  ...CHOICE_TEMPLATES,
  ...REINFORCEMENT_TEMPLATES,
  ...SELF_CONTROL_TEMPLATES,
  ...DEMAND_TEMPLATES,
  ...ECONOMY_TEMPLATES,
  ...REGULATION_TEMPLATES,
  ...MAZE_TEMPLATES,
  ...RADIAL_TEMPLATES,
  ...POOL_TEMPLATES,
  ...RUNWAY_TEMPLATES,
  ...INCENTIVE_TEMPLATES,
  ...PIT_TEMPLATES,
  ...TIMING_TEMPLATES,
  ...INTERVAL_TIMING_TEMPLATES,
  ...PUNISHMENT_TEMPLATES,
  ...AVOIDANCE_TEMPLATES,
  ...HABIT_TEMPLATES,
  ...SUPERSTITION_TEMPLATES,
  ...HABITUATION_TEMPLATES,
];

export function findTemplate(id: string): ExperimentTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
