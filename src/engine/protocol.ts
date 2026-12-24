/**
 * Pavlovian protocol description. Plain JSON-serializable data so protocols
 * can be saved, shared and reused (see docs/decisiones-de-diseno.md).
 * Times are in seconds of simulated time.
 */

export interface StimulusDef {
  /** Short id used in trial definitions, e.g. "T" for tone. */
  id: string;
  /** Spanish label shown in the UI, e.g. "Tono". */
  label: string;
  /** Kind of stimulus, used by the visualization of the box ('key': a lit pigeon key). */
  kind: 'tone' | 'light' | 'noise' | 'other' | 'key';
  /** Colour of a lit key (CSS colour), for pigeons. */
  color?: string;
  /** Salience α (0..1). */
  alpha: number;
}

export interface TrialTypeDef {
  /**
   * Cues presented together on this trial. Empty means a period in the
   * context alone: with a US it is an unsignalled US; without a US it is a
   * non-reinforced context exposure (only allowed when the context is a cue).
   */
  cues: string[];
  /** Whether the US is delivered. */
  us: boolean;
  /** λ when the US is delivered (US magnitude). Defaults to 1. */
  usMagnitude?: number;
  /** How many trials of this type the phase contains. */
  count: number;
  /**
   * Serial compound: these cues come on right after `cues` go off, for the
   * same CS duration (e.g. tone → light). Used for second-order conditioning
   * and sensory preconditioning (Bouton, 2016, pp. 82-84). No US allowed.
   */
  then?: string[];
  /**
   * Self-generated priming (Bouton, 2016, pp. 138-140, fig. 4.11; Sunsay,
   * Stetson & Bouton, 2004): before every trial of this type these cues are
   * presented alone (for the phase's CS duration, without the US), and the
   * trial follows `gapS` seconds after they go off. The ITI of the phase
   * goes before the prime.
   */
  prime?: { cues: string[]; gapS: number };
}

export type ItiDistribution = 'fixed' | 'uniform' | 'exponential';

export interface PhaseDef {
  /** Spanish name shown in the UI, e.g. "Fase 1: condicionamiento". */
  name: string;
  trials: TrialTypeDef[];
  /** 'random' shuffles all trials of the phase with the seeded RNG. */
  order: 'random' | 'sequential';
  /** If false, trials are presented but associative strengths are frozen (probe test). */
  learning?: boolean;
  csDurationS: number;
  /** Gap between CS offset and US onset. 0 = delay conditioning, > 0 = trace. */
  traceIntervalS?: number;
  /**
   * Backward conditioning: the US comes first and the CS starts this many
   * seconds after the US ends (overrides the trace interval). Absent = forward.
   */
  backwardGapS?: number;
  usDurationS: number;
  itiMeanS: number;
  itiDistribution: ItiDistribution;
  /** Box (physical context) where the phase runs: "A", "B" or "C". Defaults to "A". */
  box?: string;
  /** Days of rest in the home cage before this phase (retention interval). */
  restDaysBefore?: number;
  /**
   * US habituation: each US-alone trial of this phase lowers the value of
   * the US by this fraction (0..1), as in Rescorla (1973); Bouton, 2016, pp. 81-82.
   */
  usHabituationRate?: number;
  /**
   * Reminder (Bouton, 2016, pp. 162-163): the trials present part of the
   * training situation without learning, and reactivate the memory
   * (needs `retention`).
   */
  reminder?: boolean;
  /**
   * Reconsolidation (Bouton, 2016, pp. 173-176, fig. 5.8; Nader, Schafe &
   * LeDoux, 2000): right after this phase a protein-synthesis inhibitor
   * (anisomycin) is given. A memory retrieved in the phase (a CS presented
   * in it) is labile and has to be stored again; the drug prevents it, and
   * that CS loses this fraction (0..1) of its strength. A memory that was
   * not retrieved is not touched. Plain Rescorla-Wagner only.
   */
  reconsolidationBlock?: number;
}

/** Boxes available for phases; each one looks different in the UI. */
export const BOXES = ['A', 'B', 'C'] as const;

/**
 * Food-reinforced lever pressing that runs throughout the session, so that a
 * CS can suppress it (conditioned suppression; Bouton, 2016, pp. 86-87).
 */
export interface OperantBaselineDef {
  /** Lever presses per minute while the rat is not eating, freezing or shocked. */
  pressRatePerMin: number;
  /** Mean of the variable-interval food schedule (s). */
  viMeanS: number;
  /** Time spent at the food cup after each pellet (s). */
  eatDurationS: number;
  /** Converts ΣV of the cues present into fear (probability of freezing). */
  fearGain: number;
}

/** Food-cup entries: a Poisson rate that grows with the food the cues present predict. */
export interface GoalTrackingDef {
  /** Entries per minute when nothing predicts food. */
  baseEntriesPerMin: number;
  /** Extra entries per minute per unit of predicted food (ΣV). */
  gainEntriesPerMin: number;
  /** Seconds spent eating each pellet. */
  eatDurationS: number;
}

/**
 * Behavior systems (Bouton, 2016, pp. 193-197; Timberlake, 2001): what the
 * food CS evokes depends on how far away the food is. Near the expected
 * pellet the rat is in focal search (food-cup entries); far from it, in
 * general search (crossing the box). Needs goal tracking.
 */
export interface BehaviorSystemDef {
  /** Time constant (s) of the focal-search weight exp(−time to US / τ). */
  focalWindowS: number;
  /** Box crossings per minute when nothing predicts food. */
  baseCrossingsPerMin: number;
  /** Extra crossings per minute per unit of predicted food in general search. */
  gainCrossingsPerMin: number;
}

/**
 * Inhibition of delay (Bouton, 2016, pp. 98 and 338-339, fig. 8.29A; Rosas
 * and Alonso, 1996): with many trials of a long CS that ends in the US, the
 * rat learns when the US comes and responds only late in the CS. On each
 * trial the rat starts to respond at a remembered fraction of the CS-US
 * interval, with scalar noise; before that, the fear is reduced by a timing
 * weight that grows with the reinforced trials.
 */
export interface DelayTimingDef {
  /** Mean fraction of the CS-US interval at which responding starts. */
  startFraction: number;
  /** Coefficient of variation of that start (scalar property). */
  cv: number;
  /** Growth of the timing weight per reinforced trial (0..1). */
  learningRate: number;
}

/**
 * Sign tracking in pigeons (Bouton, 2016, pp. 63-64 and 87-89): a lit key
 * that predicts grain draws the bird near and makes it peck (autoshaping);
 * a key that predicts no grain pushes it away. The US is grain from a hopper.
 */
export interface SignTrackingDef {
  /** Share of the time the bird spends near the key when the key means nothing. */
  nearBase: number;
  /** Change in that share per unit of the key's associative strength. */
  approachGain: number;
  /** Pecks per minute near a key at full strength. */
  maxPecksPerMin: number;
  /** Strength below which the bird does not peck (pecking starts late, fig. 3.7). */
  peckThreshold: number;
}

/**
 * Drug tolerance as a conditioned compensatory response (Bouton, 2016,
 * pp. 60-63, fig. 2.12; Siegel, 1975). The US is a morphine injection and
 * the room (box) is the CS: the box learns to predict the drug as in
 * Rescorla-Wagner, and its V produces a response opposite to the drug.
 * On every trial the rat is tested on a hot plate: the paw-lick latency is
 * base · exp(analgesia · drug − compensation · V(box)), so the drug
 * lengthens it, the compensatory response shortens it, and with saline in
 * the drug room the rat is more sensitive to pain than at baseline.
 */
export interface DrugDef {
  /** Paw-lick latency (s) without the drug and without a compensatory response. */
  baseLatencyS: number;
  /** Log-effect of the drug on the latency. */
  analgesia: number;
  /** Log-effect of the compensatory response at V = 1. */
  compensation: number;
  /** Trial-to-trial noise, as a coefficient of variation of the latency. */
  cv: number;
}

export interface PavlovianProtocol {
  /** Format version, bumped on breaking changes to this schema. */
  version: 1;
  name: string;
  description?: string;
  stimuli: StimulusDef[];
  /** If enabled, the context acts as a cue present on every trial (Bouton, 2016, p. 125). */
  context: { enabled: boolean; alpha: number };
  rw: { betaReinforced: number; betaNonreinforced: number };
  phases: PhaseDef[];
  /** Optional lever-press baseline; enables the suppression ratio measure. */
  baseline?: OperantBaselineDef;
  /**
   * All-or-none conditioned response, scored as "percentage of trials with a
   * CR" (fig. 3.17): the CR appears when ΣV exceeds a momentary threshold with
   * mean `at` and standard deviation `sd`. Rescorla & Wagner (1972) only claim
   * that responding grows with V, not that it is proportional. Without this
   * field responding is proportional to ΣV. Not combined with `baseline`.
   */
  crThreshold?: { at: number; sd: number };
  /**
   * Appetitive conditioning with food-cup entries (goal tracking; Bouton,
   * 2016, p. 89, fig. 3.8). The US is a food pellet instead of a shock.
   */
  goalTracking?: GoalTrackingDef;
  /** Focal vs. general search during the CS (needs `goalTracking`). */
  behaviorSystem?: BehaviorSystemDef;
  /** Pigeons: approach to and pecking of a lit key; the US is grain. */
  signTracking?: SignTrackingDef;
  /** Inhibition of delay: responding moves to the end of a long CS (needs `baseline`). */
  delayTiming?: DelayTimingDef;
  /**
   * How extinction works. Absent = Rescorla-Wagner (extinction erases).
   * 'retrieval' = Bouton's context-dependent extinction (see associativeModel.ts).
   */
  extinction?: { model: 'retrieval'; contextSimilarity: number; forgettingDays: number };
  /**
   * Attention model: α changes with experience (Pearce-Hall or Mackintosh).
   * Absent = fixed α. Cannot be combined with `extinction`.
   */
  attention?: { model: 'pearce-hall' | 'mackintosh'; rate: number };
  /**
   * Real-time model. 'sop' = Wagner's SOP (ch. 4, pp. 144-148): learning
   * depends on when CS and US happen within and between trials. Cannot be
   * combined with `extinction` or `attention`; the context is not a cue.
   */
  timing?: { model: 'sop' };
  /**
   * Trial spacing (Bouton, 2016, pp. 92-93, fig. 3.10). 'ratio' = the
   * learning rate grows with C/T, the ratio of the time between USs to the
   * CS-US interval (Gibbon & Balsam, 1981): r / (r + TRIAL_SPACING_K).
   * Only with plain Rescorla-Wagner.
   */
  trialSpacing?: { model: 'ratio' };
  /**
   * How compounds are represented (Bouton, 2016, pp. 150-153): Pearce's
   * configural model, RW with a unique cue per compound, or RW with
   * replaced elements (Wagner). Absent = plain elemental RW. The context is
   * not a cue, and it cannot be combined with other models.
   */
  compound?: { model: 'pearce' | 'unique-cue' | 'replaced'; replacement?: number };
  /**
   * Occasion setting (Bouton, 2016, pp. 178-186): targets learn excitation and
   * inhibition and features learn to modulate the targets' inhibition
   * (Bouton & Nelson, 1998). Allows serial compounds with a US. The context
   * is not a cue, and it cannot be combined with other models.
   */
  occasionSetting?: { model: 'bouton-nelson' };
  /**
   * Retrieval of the memory at test (Bouton, 2016, pp. 160-165): the memory
   * is intact, but harder to retrieve as time passes and outside the training
   * box; a reminder reactivates it for a while. Only with plain RW.
   */
  retention?: RetentionDef;
  /** The US is a drug and the response a compensatory one, measured on a hot plate (needs the context as a cue). */
  drug?: DrugDef;
}

export interface RetentionDef {
  /** Time constant (days) of the loss of retrieval. */
  forgettingDays: number;
  /** Retrieval that is never lost (0..1). */
  floor: number;
  /** Retrieval in a box other than the training box (0..1). */
  contextSimilarity: number;
  /** A reminder keeps the memory retrievable for about this many days. */
  reminderDays: number;
}

/** Half-rate point of the trial-spacing rule: C/T = 5 halves the learning rate. */
export const TRIAL_SPACING_K = 5;

/** Learning-rate factor of a phase under the C/T ratio rule. */
export function spacingFactor(ph: Pick<PhaseDef, 'csDurationS' | 'traceIntervalS' | 'itiMeanS' | 'usDurationS'>): number {
  const t = ph.csDurationS + (ph.traceIntervalS ?? 0);
  const c = t + ph.usDurationS + ph.itiMeanS;
  const r = c / t;
  return r / (r + TRIAL_SPACING_K);
}

/** Reserved cue id for the experimental context. */
export const CONTEXT_CUE = 'CTX';

/** Throws a descriptive (Spanish) error if the protocol is not usable. */
export function validateProtocol(p: PavlovianProtocol): void {
  const fail = (msg: string): never => {
    throw new Error(`Protocolo no válido: ${msg}`);
  };
  if (p.version !== 1) fail(`versión ${String(p.version)} no soportada`);
  const ids = new Set<string>();
  for (const s of p.stimuli) {
    if (!s.id || s.id === CONTEXT_CUE) fail(`id de estímulo no permitido: "${s.id}"`);
    if (ids.has(s.id)) fail(`id de estímulo repetido: "${s.id}"`);
    if (!(s.alpha >= 0 && s.alpha <= 1)) fail(`α de "${s.id}" debe estar entre 0 y 1`);
    ids.add(s.id);
  }
  if (p.baseline) {
    const b = p.baseline;
    if (!(b.pressRatePerMin >= 0 && b.pressRatePerMin <= 300)) fail('la tasa de presiones debe estar entre 0 y 300 por minuto');
    if (!(b.viMeanS > 0)) fail('el programa IV debe tener una media mayor que 0');
    if (!(b.eatDurationS > 0)) fail('el tiempo de consumo del alimento debe ser mayor que 0');
    if (!(b.fearGain >= 0)) fail('la ganancia del miedo no puede ser negativa');
  }
  if (p.crThreshold) {
    if (!(p.crThreshold.sd > 0 && Number.isFinite(p.crThreshold.at))) fail('el umbral de la respuesta necesita una media y una variabilidad mayor que 0');
    if (p.baseline || p.goalTracking || p.signTracking) fail('el umbral de la respuesta no se combina con la palanca, el comedero ni la tecla');
  }
  if (p.goalTracking) {
    const g = p.goalTracking;
    if (!(g.baseEntriesPerMin >= 0 && g.baseEntriesPerMin <= 120)) fail('la tasa base de entradas al comedero debe estar entre 0 y 120 por minuto');
    if (!(g.gainEntriesPerMin >= 0 && g.gainEntriesPerMin <= 300)) fail('la ganancia de entradas al comedero debe estar entre 0 y 300 por minuto');
    if (!(g.eatDurationS > 0)) fail('el tiempo de consumo de la bolita debe ser mayor que 0');
    if (p.baseline) fail('no se puede combinar la entrada al comedero con la línea base de presiones');
  }
  if (p.behaviorSystem) {
    const b = p.behaviorSystem;
    if (!p.goalTracking) fail('los sistemas de conducta necesitan la entrada al comedero');
    if (!(b.focalWindowS > 0)) fail('la ventana de búsqueda focal debe ser mayor que 0 s');
    if (!(b.baseCrossingsPerMin >= 0 && b.baseCrossingsPerMin <= 60 && b.gainCrossingsPerMin >= 0 && b.gainCrossingsPerMin <= 120))
      fail('las tasas de recorridos deben estar entre 0 y 60 (base) y entre 0 y 120 (ganancia) por minuto');
  }
  if (p.signTracking) {
    const t = p.signTracking;
    if (p.baseline || p.goalTracking) fail('el seguimiento de señales de la paloma no se combina con la palanca ni con el comedero de la rata');
    if (!(t.nearBase >= 0 && t.nearBase <= 1)) fail('el tiempo cerca de la tecla debe estar entre 0 y 1');
    if (!(t.approachGain >= 0 && t.approachGain <= 2)) fail('la ganancia de acercamiento debe estar entre 0 y 2');
    if (!(t.maxPecksPerMin >= 0 && t.maxPecksPerMin <= 300)) fail('los picotazos por minuto deben estar entre 0 y 300');
    if (!(t.peckThreshold >= 0 && t.peckThreshold < 1)) fail('el umbral de picoteo debe estar entre 0 y 1');
  }
  if (p.delayTiming) {
    const d = p.delayTiming;
    if (!p.baseline) fail('la inhibición de la demora necesita la línea base de presiones');
    if (!(d.startFraction > 0 && d.startFraction < 1)) fail('la fracción del intervalo en que empieza la respuesta debe estar entre 0 y 1');
    if (!(d.cv >= 0 && d.cv <= 1)) fail('el coeficiente de variación debe estar entre 0 y 1');
    if (!(d.learningRate >= 0 && d.learningRate <= 1)) fail('la tasa de aprendizaje temporal debe estar entre 0 y 1');
  }
  if (p.extinction) {
    const x = p.extinction;
    if (x.model !== 'retrieval') fail('modelo de extinción desconocido');
    if (!(x.contextSimilarity >= 0 && x.contextSimilarity <= 1)) fail('la generalización de la extinción entre cajas debe estar entre 0 y 1');
    if (!(x.forgettingDays > 0)) fail('el tiempo de olvido de la extinción debe ser mayor que 0 días');
  }
  if (p.attention) {
    if (p.attention.model !== 'pearce-hall' && p.attention.model !== 'mackintosh') fail('modelo de atención desconocido');
    if (!(p.attention.rate > 0 && p.attention.rate <= 1)) fail('la tasa de cambio de la atención debe estar entre 0 y 1');
    if (p.extinction) fail('no se puede combinar un modelo de atención con el modelo de extinción de Bouton');
  }
  if (p.timing) {
    if (p.timing.model !== 'sop') fail('modelo temporal desconocido');
    if (p.extinction || p.attention) fail('el modelo SOP no se puede combinar con otros modelos de aprendizaje');
    if (p.context.enabled) fail('con el modelo SOP el contexto no actúa como estímulo');
  }
  if (p.trialSpacing) {
    if (p.trialSpacing.model !== 'ratio') fail('modelo de espaciamiento desconocido');
    if (p.timing || p.extinction || p.attention) fail('el espaciamiento de ensayos solo se combina con Rescorla-Wagner simple');
  }
  if (p.compound) {
    if (!['pearce', 'unique-cue', 'replaced'].includes(p.compound.model)) fail('modelo de compuestos desconocido');
    if (p.timing || p.extinction || p.attention || p.trialSpacing) fail('los modelos de compuestos no se combinan con otros modelos de aprendizaje');
    if (p.context.enabled) fail('en los modelos de compuestos el contexto no actúa como estímulo');
    const r = p.compound.replacement ?? 0.2;
    if (!(r >= 0 && r <= 1)) fail('la proporción de elementos reemplazados debe estar entre 0 y 1');
  }
  if (p.occasionSetting) {
    if (p.occasionSetting.model !== 'bouton-nelson') fail('modelo de establecimiento de la ocasión desconocido');
    if (p.timing || p.extinction || p.attention || p.trialSpacing || p.compound) fail('el establecimiento de la ocasión no se combina con otros modelos de aprendizaje');
    if (p.context.enabled) fail('con el establecimiento de la ocasión el contexto no actúa como estímulo');
  }
  if (p.retention) {
    const r = p.retention;
    if (!(r.forgettingDays > 0 && r.reminderDays > 0)) fail('los tiempos de olvido y del recordatorio deben ser mayores que 0');
    if (!(r.floor >= 0 && r.floor <= 1 && r.contextSimilarity >= 0 && r.contextSimilarity <= 1)) fail('el piso de recuperación y la similitud entre cajas deben estar entre 0 y 1');
    if (p.timing || p.extinction || p.attention || p.compound || p.occasionSetting) fail('la recuperación de la memoria solo se combina con Rescorla-Wagner');
  }
  if (p.drug) {
    const d = p.drug;
    if (!p.context.enabled) fail('la tolerancia a la droga necesita el contexto como estímulo: el cuarto es el que anuncia la droga');
    if (p.baseline || p.goalTracking || p.signTracking || p.crThreshold) fail('la tolerancia a la droga no se combina con la palanca, el comedero, la tecla ni el umbral de respuesta');
    if (p.timing || p.compound || p.occasionSetting) fail('la tolerancia a la droga se usa con Rescorla-Wagner o con el modelo de extinción de Bouton');
    if (!(d.baseLatencyS > 0 && d.baseLatencyS <= 60)) fail('la latencia base en la placa caliente debe estar entre 0 y 60 s');
    if (!(d.analgesia >= 0 && d.analgesia <= 3 && d.compensation >= 0 && d.compensation <= 3)) fail('el efecto de la droga y el de la respuesta compensatoria deben estar entre 0 y 3');
    if (!(d.cv >= 0 && d.cv <= 1)) fail('la variabilidad de la latencia debe estar entre 0 y 1');
  }
  if (p.phases.some((ph) => ph.reconsolidationBlock !== undefined)) {
    if (p.phases.some((ph) => !((ph.reconsolidationBlock ?? 0) >= 0 && (ph.reconsolidationBlock ?? 0) <= 1))) fail('el efecto de la anisomicina debe estar entre 0 y 1');
    if (p.timing || p.extinction || p.attention || p.compound || p.occasionSetting) fail('el bloqueo de la reconsolidación solo se combina con Rescorla-Wagner');
  }
  if (p.phases.some((ph) => ph.reminder) && !p.retention) fail('las fases de recordatorio necesitan el modelo de recuperación de la memoria');
  if (p.phases.some((ph) => ph.reminder && ph.learning !== false)) fail('en una fase de recordatorio no hay aprendizaje');
  if (p.phases.length === 0) fail('debe tener al menos una fase');
  for (const ph of p.phases) {
    if (!(ph.csDurationS > 0)) fail(`la duración del EC en "${ph.name}" debe ser mayor que 0`);
    if (!(ph.usDurationS > 0)) fail(`la duración del EI en "${ph.name}" debe ser mayor que 0`);
    if (!(ph.itiMeanS > 0)) fail(`el intervalo entre ensayos en "${ph.name}" debe ser mayor que 0`);
    if ((ph.traceIntervalS ?? 0) < 0) fail(`el intervalo de huella en "${ph.name}" no puede ser negativo`);
    if ((ph.backwardGapS ?? 0) < 0) fail(`el intervalo entre EI y EC en "${ph.name}" no puede ser negativo`);
    if (ph.box !== undefined && !(BOXES as readonly string[]).includes(ph.box)) fail(`caja desconocida "${ph.box}" en "${ph.name}"`);
    if (!((ph.restDaysBefore ?? 0) >= 0)) fail(`los días de descanso antes de "${ph.name}" no pueden ser negativos`);
    if (!((ph.usHabituationRate ?? 0) >= 0 && (ph.usHabituationRate ?? 0) <= 1)) fail(`la habituación al EI en "${ph.name}" debe estar entre 0 y 1`);
    for (const t of ph.trials) {
      if (!Number.isInteger(t.count) || t.count < 0) fail(`número de ensayos no válido en "${ph.name}"`);
      if (t.cues.length === 0 && !t.us && !p.context.enabled) {
        fail(`ensayo vacío (sin EC ni EI) en "${ph.name}"; active el contexto como estímulo`);
      }
      for (const c of t.cues) if (!ids.has(c)) fail(`estímulo desconocido "${c}" en "${ph.name}"`);
      if (t.prime) {
        if (t.prime.cues.length === 0) fail(`la preparación de "${ph.name}" necesita al menos un estímulo`);
        for (const c of t.prime.cues) if (!ids.has(c)) fail(`estímulo desconocido "${c}" en la preparación de "${ph.name}"`);
        if (!(t.prime.gapS >= 0)) fail(`el intervalo entre la preparación y el ensayo en "${ph.name}" no puede ser negativo`);
      }
      if ((t.usMagnitude ?? 1) < 0) fail(`magnitud del EI negativa en "${ph.name}"`);
      if (t.then !== undefined) {
        if (t.then.length === 0 || t.cues.length === 0) fail(`el compuesto serial de "${ph.name}" necesita un primer y un segundo EC`);
        if (t.us && !p.occasionSetting) fail(`los compuestos seriales (EC → EC) no llevan EI en "${ph.name}" (salvo con el modelo de establecimiento de la ocasión)`);
        if (p.timing) fail('el modelo SOP no admite compuestos seriales');
        if (ph.backwardGapS !== undefined) fail(`no se puede combinar un compuesto serial con el condicionamiento hacia atrás en "${ph.name}"`);
        for (const c of t.then) if (!ids.has(c)) fail(`estímulo desconocido "${c}" en "${ph.name}"`);
      }
    }
  }
}

/** Human-readable notation for a trial type, e.g. "LN+", "T−", "EI solo". */
export function trialLabel(t: Pick<TrialTypeDef, 'cues' | 'us' | 'then'>): string {
  if (t.cues.length === 0) return t.us ? 'EI solo' : 'Contexto solo';
  if (t.then?.length) return `${t.cues.join('')}→${t.then.join('')}`;
  return `${t.cues.join('')}${t.us ? '+' : '−'}`;
}
