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
import { DEFAULT_OPERANT_PARAMS, validateOperantProtocol, type OperantParams, type OperantPhaseDef, type OperantProtocol } from './operantSession';
import { DEFAULT_SHAPING_PARAMS, validateShapingProtocol, type ShapingProtocol } from './shapingSession';
import { validateProtocol, type OperantBaselineDef, type PavlovianProtocol, type PhaseDef, type StimulusDef, type TrialTypeDef } from './protocol';

/** Any protocol a template group can run: Pavlovian (trial-based), free-operant or shaping. */
export type AnyProtocol = PavlovianProtocol | OperantProtocol | ShapingProtocol;

export function isOperant(p: AnyProtocol): p is OperantProtocol {
  return (p as OperantProtocol).kind === 'operant';
}

export function isShaping(p: AnyProtocol): p is ShapingProtocol {
  return (p as ShapingProtocol).kind === 'shaping';
}

export function isPavlovian(p: AnyProtocol): p is PavlovianProtocol {
  return !isOperant(p) && !isShaping(p);
}

export function validateAnyProtocol(p: AnyProtocol): void {
  if (isOperant(p)) validateOperantProtocol(p);
  else if (isShaping(p)) validateShapingProtocol(p);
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
}

const TONE: StimulusDef = { id: 'T', label: 'Tono', kind: 'tone', alpha: 0.3 };
const LIGHT: StimulusDef = { id: 'L', label: 'Luz', kind: 'light', alpha: 0.3 };
const NOISE: StimulusDef = { id: 'N', label: 'Ruido', kind: 'noise', alpha: 0.3 };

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
 * Lever pressing on a VI 60 s food schedule, as in the conditioned suppression
 * procedure (Bouton, 2016, pp. 86-87). Values are illustrative; see
 * docs/parametros.md.
 */
export const CER_BASELINE: OperantBaselineDef = {
  pressRatePerMin: 15,
  viMeanS: 60,
  eatDurationS: 3,
  fearGain: 1,
};

/** CER timing: 60 s CS (the book gives 30 s to 3 min), 0.5 s shock, ~4 min ITI. */
const cerPhase = (name: string, trials: TrialTypeDef[]) =>
  phase(name, trials, { csDurationS: 60, itiMeanS: 240, order: 'sequential' });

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

const OPERANT_TEMPLATES: ExperimentTemplate[] = [
  {
    id: 'moldeamiento',
    title: 'Moldeamiento por aproximaciones sucesivas',
    summary:
      'Una rata que nunca ha presionado la palanca. En el primer panel usted es quien entrena: pulse "Dar bolita" cuando la rata haga algo un poco más parecido a presionar la palanca que antes (acercarse, olfatearla, erguirse frente a ella, tocarla). En el segundo, un ayudante automático hace lo mismo y sube la exigencia cada 4 bolitas. El tercero no recibe comida: muestra el nivel operante.',
    expected:
      'Reforzar aproximaciones cada vez más cercanas desplaza la distribución de conductas hacia la palanca (fig. 2.7) hasta que aparecen las presiones; desde ahí, cada presión se refuerza sola. Reforzar tarde, o reforzar conductas lejanas, retrasa el aprendizaje. Sin reforzamiento casi no hay presiones.',
    source: { chapter: 2, pages: '52-54', figures: '2.7' },
    groups: [
      { name: 'Usted entrena (manual)', protocol: shaping('Moldeamiento manual', 'manual') },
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
        protocol: {
          ...protocol('Supresión condicionada: tono-choque', [{ ...TONE, alpha: 0.5 }], [
            cerPhase('Condicionamiento', [plus(['T'], 12)]),
            cerPhase('Extinción', [minus(['T'], 12)]),
          ]),
          baseline: CER_BASELINE,
        },
      },
      {
        name: 'Control: tono solo',
        protocol: {
          ...protocol('Supresión condicionada: control', [{ ...TONE, alpha: 0.5 }], [
            cerPhase('Condicionamiento', [minus(['T'], 12)]),
            cerPhase('Extinción', [minus(['T'], 12)]),
          ]),
          baseline: CER_BASELINE,
        },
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
  ...OPERANT_TEMPLATES,
];

export function findTemplate(id: string): ExperimentTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
