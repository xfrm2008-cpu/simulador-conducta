/**
 * Laboratorio libre: a form-based editor where students build their own
 * experiments without programming. They start from a blank Pavlovian or
 * operant design or from any book template, edit stimuli, phases, trials,
 * schedules and parameters, add groups, run the experiment in the main view,
 * and save or open it as a JSON file. The current draft is kept in
 * localStorage so it survives a page reload.
 *
 * A draft opened from the book remembers its experiment (`basedOn`). While its
 * groups are still those of the book, it runs as the book's own template, so
 * its card, figure and questions stay; `modified` tells when they no longer are.
 */
import {
  BOXES,
  CER_BASELINE,
  DEFAULT_DRUG,
  RETENTION,
  DEFAULT_ATTENTION_RATE,
  DEFAULT_RETRIEVAL_PARAMS,
  DEFAULT_OPERANT_PARAMS,
  isOperant,
  isAversive,
  isPeriodic,
  isTiming,
  isPit,
  isEconomy,
  isRegulation,
  type RegulationProtocol,
  isMaze,
  type MazeProtocol,
  isDrink,
  isGeneralization,
  isDmts,
  isCategory,
  isHabituation,
  isChoice,
  isDelayChoice,
  isShaping,
  PUNISHABLE,
  TEMPLATES,
  validateAnyProtocol,
  type AversiveProtocol,
  type ChoiceProtocol,
  type DelayChoiceProtocol,
  type DmtsProtocol,
  type DrinkProtocol,
  type HabituationProtocol,
  type ExperimentTemplate,
  type OperantPhaseDef,
  type OperantProtocol,
  type PavlovianProtocol,
  type PhaseDef,
  type ScheduleDef,
  type ScheduleType,
  type StimulusDef,
} from '../engine';
import { CHAPTERS } from '../content/chapters';
import { subjectsSwitch } from './subjectsMode';
import { LAB_ID } from './toc';
import { button, check, el, num, select, text } from './labFields';
import { aversiveEditor, choiceEditor, delayChoiceEditor, dmtsEditor, drinkEditor, habituationEditor, mazeEditor, regulationEditor } from './labEditors';

const STORAGE_KEY = 'simulador-conducta/laboratorio-v1';
const OWN_KEY = 'simulador-conducta/laboratorio-propios-v1';
/** Own designs kept when another one is opened; the oldest is dropped beyond this. */
export const MAX_OWN = 8;
const OWN_SUFFIX = ' (versión propia)';
const FILE_FORMAT = 'simulador-conducta/experimento';

type EditableProtocol = PavlovianProtocol | OperantProtocol | ChoiceProtocol | DelayChoiceProtocol | AversiveProtocol | DrinkProtocol | DmtsProtocol | HabituationProtocol | RegulationProtocol | MazeProtocol;
type LearningModel = 'rw' | 'retrieval' | 'pearce-hall' | 'mackintosh' | 'sop' | 'pearce' | 'unique-cue' | 'replaced' | 'occasion';

export interface LabDraft {
  title: string;
  description: string;
  groups: { name: string; protocol: EditableProtocol }[];
  /** Id of the book experiment it was opened from. */
  basedOn?: string;
}

interface LabFile extends LabDraft {
  format: typeof FILE_FORMAT;
  version: 1;
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function blankPavlovian(): PavlovianProtocol {
  return {
    version: 1,
    name: 'Grupo 1',
    stimuli: [{ id: 'T', label: 'Tono', kind: 'tone', alpha: 0.3 }],
    context: { enabled: false, alpha: 0.1 },
    rw: { betaReinforced: 0.5, betaNonreinforced: 0.5 },
    phases: [
      {
        name: 'Adquisición',
        trials: [{ cues: ['T'], us: true, count: 10 }],
        order: 'random',
        csDurationS: 10,
        traceIntervalS: 0,
        usDurationS: 0.5,
        itiMeanS: 120,
        itiDistribution: 'uniform',
      },
    ],
  };
}

function blankOperant(): OperantProtocol {
  return {
    version: 1,
    kind: 'operant',
    name: 'Grupo 1',
    params: { ...DEFAULT_OPERANT_PARAMS },
    phases: [{ name: 'Sesión', schedule: { type: 'VI', value: 60 }, durationS: 1200 }],
  };
}

const OPERANT_STIMULI: StimulusDef[] = [
  { id: 'L', label: 'Luz', kind: 'light', alpha: 0.3 },
  { id: 'T', label: 'Tono', kind: 'tone', alpha: 0.3 },
];

/** Templates the lab can edit (shaping is interactive and has its own page). */
export const EDITABLE_TEMPLATES = TEMPLATES.filter((t) =>
  t.groups.every((g) => !isShaping(g.protocol) && !isPeriodic(g.protocol) && !isTiming(g.protocol) && !isPit(g.protocol) && !isEconomy(g.protocol) && !isGeneralization(g.protocol) && !isCategory(g.protocol)),
);

/** Blank starting designs ("montajes"): the first group of a calibrated book template. */
export const BLANK_DESIGNS: { label: string; template: string; title: string; pigeon?: true }[] = [
  { label: 'Pavloviano (rata)', template: '', title: 'Mi experimento pavloviano' },
  { label: 'Operante (rata)', template: '', title: 'Mi experimento operante' },
  { label: 'Elección entre dos palancas', template: 'ley-de-igualacion', title: 'Mi experimento de elección' },
  { label: 'Autocontrol: pequeña y pronta o grande y demorada', template: 'autocontrol', title: 'Mi experimento de autocontrol' },
  { label: 'Evitación y escape', template: 'evitacion-senalada', title: 'Mi experimento de evitación' },
  { label: 'Bebedero: aversión al sabor', template: 'garcia-koelling', title: 'Mi experimento de aversión al sabor' },
  { label: 'Habituación y sensibilización', template: 'habituacion-sobresalto', title: 'Mi experimento de habituación' },
  { label: 'Palanca, comedero, bebedero y rueda: regulación conductual', template: 'premack-castigo', title: 'Mi experimento de regulación conductual' },
  { label: 'Laberintos y corredores: en T, cruz, radial, piscina de Morris y corredor doble', template: 'aprendizaje-latente', title: 'Mi experimento en el laberinto' },
  { label: 'Paloma: automoldeamiento', template: 'automoldeamiento', title: 'Mi experimento con palomas', pigeon: true },
  { label: 'Paloma: igualación a la muestra demorada', template: 'igualacion-demorada', title: 'Mi experimento de memoria', pigeon: true },
];

/** Index in BLANK_DESIGNS of the apparatus a protocol runs on. */
export function benchOf(p: EditableProtocol): number {
  if (isOperant(p)) return 1;
  if (isChoice(p)) return 2;
  if (isDelayChoice(p)) return 3;
  if (isAversive(p)) return 4;
  if (isDrink(p)) return 5;
  if (isHabituation(p)) return 6;
  if (isRegulation(p)) return 7;
  if (isMaze(p)) return 8;
  if (isDmts(p)) return 10;
  return (p as PavlovianProtocol).signTracking ? 9 : 0;
}

export function blankDesign(i: number): LabDraft {
  const d = BLANK_DESIGNS[i] ?? BLANK_DESIGNS[0]!;
  const t = TEMPLATES.find((x) => x.id === d.template);
  const protocol: EditableProtocol = t ? (clone(t.groups[0]!.protocol) as EditableProtocol) : i === 1 ? blankOperant() : blankPavlovian();
  return { title: d.title, description: '', groups: [{ name: 'Grupo 1', protocol }] };
}

/** Spanish name of a group's kind, for the editor's legend. */
function kindLabel(p: EditableProtocol): string {
  if (isOperant(p)) return 'operante';
  if (isChoice(p)) return 'dos palancas';
  if (isDelayChoice(p)) return 'autocontrol';
  if (isAversive(p)) return 'evitación y escape';
  if (isDrink(p)) return 'bebedero';
  if (isHabituation(p)) return 'habituación y sensibilización';
  if (isRegulation(p)) return 'regulación conductual';
  if (isMaze(p)) return 'laberinto';
  if (isDmts(p)) return 'paloma · igualación a la muestra';
  return (p as PavlovianProtocol).signTracking ? 'paloma · pavloviano' : 'pavloviano';
}

export function draftFromTemplate(t: ExperimentTemplate): LabDraft {
  return {
    title: t.title,
    description: t.summary,
    basedOn: t.id,
    groups: t.groups.map((g) => ({ name: g.name, protocol: clone(g.protocol) as EditableProtocol })),
  };
}

/** JSON with sorted keys: switching an option off and on again leaves the same text. */
function canonical(x: unknown): string {
  return JSON.stringify(x, (_, v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
}

const sameGroups = (a: LabDraft['groups'], b: ExperimentTemplate['groups']) =>
  canonical(a.map((g) => [g.name, g.protocol])) === canonical(b.map((g) => [g.name, g.protocol]));

/** The book experiment a draft was opened from, whether or not it has been changed since. */
export function baseOf(d: LabDraft): ExperimentTemplate | null {
  return EDITABLE_TEMPLATES.find((t) => t.id === d.basedOn) ?? null;
}

/** True when the draft holds work of the student: it is neither a book experiment nor a blank design as they come. */
export function isModified(d: LabDraft): boolean {
  const from = baseOf(d) ?? blankDesign(d.groups[0] ? benchOf(d.groups[0].protocol) : 0);
  return !sameGroups(d.groups, from.groups);
}

/** Same groups and phases as the book experiment, so its comparison figure still fits. */
function sameShape(d: LabDraft, t: ExperimentTemplate): boolean {
  const shape = (groups: { protocol: unknown }[]) =>
    canonical(groups.map(({ protocol }) => [(protocol as { kind?: string }).kind, (protocol as { phases?: { name: string }[] }).phases?.map((p) => p.name)]));
  return shape(d.groups) === shape(t.groups);
}

function loadOwn(): LabDraft[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(OWN_KEY) ?? '[]');
    return Array.isArray(list) ? (list as LabDraft[]).filter((d) => Array.isArray(d?.groups) && d.groups.length > 0) : [];
  } catch {
    return [];
  }
}

function loadDraft(): LabDraft {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const d = JSON.parse(raw) as LabDraft;
      if (Array.isArray(d.groups) && d.groups.length > 0) {
        // Drafts saved before `basedOn` existed carry their experiment only in the title.
        const from = d.basedOn === undefined && EDITABLE_TEMPLATES.find((t) => d.title === t.title + OWN_SUFFIX);
        if (from) {
          d.basedOn = from.id;
          if (!isModified(d)) d.title = from.title;
        }
        return d;
      }
    }
  } catch {
    // Ignore unreadable drafts and start fresh.
  }
  return draftFromTemplate(EDITABLE_TEMPLATES[0] as ExperimentTemplate);
}

/** Validate a file opened by the student; throws a Spanish message if it is not usable. */
/** Limits for files opened in the lab, so a damaged or malicious file cannot freeze the browser. */
export const FILE_LIMITS = { bytes: 2_000_000, groups: 16, number: 1_000_000, trials: 5000 } as const;

/** Throws if any number is not finite or too large, or a trial count would make the run endless. */
function checkNumbers(x: unknown, key = ''): void {
  if (typeof x === 'number') {
    if (!Number.isFinite(x) || Math.abs(x) > FILE_LIMITS.number) throw new Error(`El archivo tiene un valor fuera de rango (${key || 'número'}).`);
    if ((key === 'trials' || key === 'count') && x > FILE_LIMITS.trials) throw new Error(`El archivo pide demasiados ensayos (${x}); el máximo es ${FILE_LIMITS.trials} por fase.`);
  } else if (Array.isArray(x)) {
    for (const v of x) checkNumbers(v, key);
  } else if (x !== null && typeof x === 'object') {
    for (const [k, v] of Object.entries(x)) checkNumbers(v, k);
  }
}

export function parseLabFile(text: string): LabDraft {
  if (text.length > FILE_LIMITS.bytes) throw new Error('El archivo es demasiado grande para ser un experimento de este simulador.');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  const f = data as Partial<LabFile>;
  if (f.format !== FILE_FORMAT || f.version !== 1 || !Array.isArray(f.groups) || f.groups.length === 0) {
    throw new Error('El archivo no es un experimento de este simulador.');
  }
  if (f.groups.length > FILE_LIMITS.groups) throw new Error(`El archivo tiene demasiados grupos (máximo ${FILE_LIMITS.groups}).`);
  for (const g of f.groups) {
    if (typeof g?.name !== 'string' || typeof g.protocol !== 'object' || g.protocol === null) throw new Error('Hay un grupo sin nombre o sin protocolo.');
    checkNumbers(g.protocol);
    if (isShaping(g.protocol)) throw new Error('El moldeamiento no se puede editar en el laboratorio.');
    if (isPeriodic(g.protocol)) throw new Error('Los experimentos de comida periódica aún no se pueden editar en el laboratorio.');
    if (isGeneralization(g.protocol)) throw new Error('Los experimentos de generalización con palomas aún no se pueden editar en el laboratorio.');
    if (isEconomy(g.protocol)) throw new Error('Los experimentos de economía con dos reforzadores aún no se pueden editar en el laboratorio.');
    if (isPit(g.protocol)) throw new Error('Los experimentos de transferencia pavloviano-instrumental aún no se pueden editar en el laboratorio.');
    if (isTiming(g.protocol)) throw new Error('Los experimentos de estimación temporal aún no se pueden editar en el laboratorio.');
    if (isCategory(g.protocol)) throw new Error('Los experimentos de categorización aún no se pueden editar en el laboratorio.');
    validateAnyProtocol(g.protocol);
  }
  return {
    title: String(f.title ?? 'Experimento'),
    description: String(f.description ?? ''),
    groups: f.groups,
    ...(EDITABLE_TEMPLATES.some((t) => t.id === f.basedOn) ? { basedOn: f.basedOn } : {}),
  };
}

export function serializeLabDraft(d: LabDraft): string {
  const file: LabFile = { format: FILE_FORMAT, version: 1, ...d };
  return JSON.stringify(file, null, 2);
}

/** Turn a draft into an experiment the main view can run; throws if a group is invalid. */
export function draftToExperiment(d: LabDraft): ExperimentTemplate {
  d.groups.forEach((g, i) => {
    try {
      validateAnyProtocol(g.protocol);
    } catch (err) {
      throw new Error(`Grupo ${i + 1} ("${g.name}"): ${err instanceof Error ? err.message : String(err)}`);
    }
  });
  const base = baseOf(d);
  if (base && !isModified(d)) return { ...base, title: d.title || base.title, summary: d.description || base.summary };
  return {
    id: LAB_ID,
    title: d.title || 'Experimento personalizado',
    summary: d.description || 'Experimento creado en el laboratorio libre.',
    expected: 'Tú definiste este experimento: compara los grupos y piensa qué predice el modelo antes de ejecutarlo.',
    source: { chapter: 0, pages: '' },
    groups: d.groups.map((g) => ({ name: g.name, protocol: clone({ ...g.protocol, name: g.name }) })),
    ...(base?.figure && sameShape(d, base) ? { figure: base.figure, source: { chapter: 0, pages: '', figures: base.source.figures } } : {}),
  };
}

const SCHEDULES: [ScheduleType, string][] = [
  ['CRF', 'RFC: reforzamiento continuo'],
  ['FR', 'RF: razón fija'],
  ['VR', 'RV: razón variable'],
  ['FI', 'IF: intervalo fijo'],
  ['VI', 'IV: intervalo variable'],
  ['EXT', 'Extinción'],
  ['MULT', 'Múltiple (con estímulo discriminativo)'],
  ['CHAIN', 'Encadenado (eslabones con señales)'],
];

function defaultValue(type: ScheduleType): number | undefined {
  return type === 'FR' || type === 'VR' ? 10 : type === 'FI' || type === 'VI' ? 30 : undefined;
}

// ---------------------------------------------------------------------------
// The editor
// ---------------------------------------------------------------------------

export interface LabCallbacks {
  /** Another experiment is on the form: show it. */
  opened(): void;
  /** The student changed something in the form. */
  edited(): void;
  /** "Ejecutar experimento", with a valid design. */
  run(): void;
}

export class Lab {
  private draft: LabDraft = loadDraft();
  private own: LabDraft[] = loadOwn();
  private wasModified = isModified(this.draft);
  private collapsed = false;
  private readonly benchSelect = el('select');
  private readonly experimentSelect = el('select');
  private readonly body = el('div', 'lab-body');
  private readonly state = el('span', 'lab-state');
  private readonly bookButton = button('↺ Volver a los parámetros del libro', () => this.useTemplate(this.draft.basedOn ?? ''), 'small');
  private readonly foldButton = button('', () => this.setCollapsed(!this.collapsed), 'small');
  private readonly notice = el('div', 'lab-notice');
  private readonly error = el('p', 'error');

  /** `root` holds the choice of experiment; `params`, the form (the experiment's card goes between them). */
  constructor(
    readonly root: HTMLElement,
    readonly params: HTMLElement,
    private readonly callbacks: LabCallbacks,
  ) {
    this.error.hidden = true;
    this.error.setAttribute('role', 'alert');
    this.notice.hidden = true;
    this.notice.setAttribute('role', 'status');
    this.buildChooser();
    const bar = el('div', 'lab-bar');
    bar.append(el('h2', undefined, 'Parámetros'), this.state, this.bookButton, this.foldButton, this.notice);
    this.body.id = 'lab-body';
    this.foldButton.setAttribute('aria-controls', this.body.id);
    params.append(bar, this.body, this.actions(), this.error);
    this.setCollapsed(false);
    this.render();
  }

  /** The book experiment on the form, even if the student changed it; null for a design of their own. */
  get base(): ExperimentTemplate | null {
    return baseOf(this.draft);
  }

  get modified(): boolean {
    return this.wasModified;
  }

  /** Open a book experiment as it comes. */
  useTemplate(id: string): void {
    const t = EDITABLE_TEMPLATES.find((x) => x.id === id);
    if (t) this.open(draftFromTemplate(t));
  }

  /** The experiment as currently drafted (throws if invalid). */
  experiment(): ExperimentTemplate {
    return draftToExperiment(this.draft);
  }

  setCollapsed(collapsed: boolean): void {
    this.collapsed = collapsed;
    this.body.hidden = collapsed;
    this.foldButton.textContent = collapsed ? '▼ Mostrar parámetros' : '▲ Ocultar parámetros';
    this.foldButton.setAttribute('aria-expanded', String(!collapsed));
    // The bar sticks to the top of a long form: after folding it, stay by the bar.
    if (collapsed && this.params.getBoundingClientRect().top < 0) this.params.scrollIntoView();
  }

  /** What the student should know about the simulation below; null = it matches the form. */
  setNotice(message: string | null, action?: { label: string; run: () => void }): void {
    this.notice.hidden = message === null;
    this.notice.replaceChildren(...(message === null ? [] : [el('span', undefined, message), ...(action ? [button(action.label, action.run, 'small primary')] : [])]));
  }

  /** Put another design on the form; the one that was there is kept if it is the student's work. */
  private open(next: LabDraft): void {
    const current = this.draft;
    this.own = this.own.filter((d) => d !== next);
    if (isModified(current) && !this.own.some((d) => canonical(d) === canonical(current))) this.own = [current, ...this.own].slice(0, MAX_OWN);
    this.draft = next;
    this.wasModified = isModified(next);
    this.save();
    this.showError(null);
    this.render();
    this.callbacks.opened();
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.draft));
      localStorage.setItem(OWN_KEY, JSON.stringify(this.own));
    } catch {
      // Private mode or full storage: the draft simply is not kept.
    }
  }

  /** Mutate the draft; re-render when the structure changed. */
  private change(fn: () => void, rerender = false): void {
    fn();
    const modified = isModified(this.draft);
    if (modified !== this.wasModified) {
      this.wasModified = modified;
      const { base } = this;
      const [from, to] = modified ? ['', OWN_SUFFIX] : [OWN_SUFFIX, ''];
      if (base && this.draft.title === base.title + from) {
        this.draft.title = base.title + to;
        const input = this.body.querySelector('input');
        if (input) input.value = this.draft.title;
      }
    }
    this.save();
    if (rerender) this.render();
    else this.showState();
    this.callbacks.edited();
  }

  private showState(): void {
    const { base, modified } = this;
    this.state.textContent = base ? (modified ? 'Cambiados por ti' : 'Los del libro') : 'Diseño tuyo';
    this.state.classList.toggle('changed', modified || !base);
    this.bookButton.hidden = !base || !modified;
  }

  // ----- Choosing the experiment -----

  private buildChooser(): void {
    const intro = el(
      'p',
      'lab-intro',
      'Elige un experimento del libro para ver y cambiar sus parámetros, o un montaje para empezar un diseño nuevo. La simulación de abajo se actualiza con lo que elijas y con lo que cambies.',
    );
    const field = (label: string, control: HTMLElement, hint: string) => {
      const f = el('label', 'field');
      f.title = hint;
      f.append(el('span', undefined, label), control);
      return f;
    };
    const group = (label: string, options: [string, string][]) => {
      const g = el('optgroup');
      g.label = label;
      for (const [value, name] of options) g.append(new Option(name, value));
      return g;
    };
    const benches = (pigeon: boolean) => BLANK_DESIGNS.flatMap((d, i): [string, string][] => (!!d.pigeon === pigeon ? [[String(i), d.label]] : []));
    this.benchSelect.append(group('Con la rata', benches(false)), group('Con la paloma', benches(true)));
    this.experimentSelect.append(new Option('Ninguno: mi propio diseño', ''));
    for (const ch of CHAPTERS) {
      const list = EDITABLE_TEMPLATES.filter((t) => t.source.chapter === ch.number);
      if (list.length > 0) this.experimentSelect.append(group(`Capítulo ${ch.number}. ${ch.title}`, list.map((t) => [t.id, t.title])));
    }
    const blank = () => this.open(blankDesign(Number(this.benchSelect.value)));
    this.benchSelect.addEventListener('change', blank);
    this.experimentSelect.addEventListener('change', () => {
      const { value } = this.experimentSelect;
      if (value.startsWith('own:')) this.open(this.own[Number(value.slice(4))] as LabDraft);
      else if (value) this.useTemplate(value);
      else blank();
    });
    const choose = el('div', 'lab-row lab-choose');
    choose.append(
      field('Montaje', this.benchSelect, 'La caja y los aparatos. Al elegir uno empiezas un diseño nuevo sobre él.'),
      field('Experimento', this.experimentSelect, 'Abre un experimento del libro con todos sus parámetros, o uno de tus diseños anteriores.'),
      button('✚ Nuevo diseño', blank),
    );
    const hint = el('p', 'hint', 'Si cambias un diseño y luego abres otro, el tuyo queda en la lista de experimentos, en «Mis diseños». Los experimentos que no están en la lista, como el moldeamiento, se abren desde su capítulo.');
    this.root.append(el('h2', undefined, 'Laboratorio libre'), intro, choose, hint);
  }

  private syncChooser(): void {
    const first = this.draft.groups[0];
    this.benchSelect.value = String(first ? benchOf(first.protocol) : 0);
    this.experimentSelect.querySelector('[data-own]')?.remove();
    if (this.own.length > 0) {
      const g = el('optgroup');
      g.label = 'Mis diseños';
      g.dataset.own = '';
      this.own.forEach((d, i) => g.append(new Option(d.title || 'Sin título', `own:${i}`)));
      this.experimentSelect.options[0]?.after(g);
    }
    this.experimentSelect.value = this.base?.id ?? '';
  }

  // ----- The form -----

  private render(): void {
    this.syncChooser();
    this.showState();
    const meta = el('div', 'lab-row');
    meta.append(
      text('Título', () => this.draft.title, (v) => this.change(() => (this.draft.title = v)), 40),
      text('Descripción (opcional)', () => this.draft.description, (v) => this.change(() => (this.draft.description = v)), 50),
    );
    this.body.replaceChildren(meta, ...this.draft.groups.map((g, gi) => this.groupEditor(g, gi)));
  }

  private actions(): HTMLElement {
    const actions = el('div', 'lab-row lab-actions');
    const fileInput = el('input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json';
    fileInput.hidden = true;
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        this.open(parseLabFile(await file.text()));
      } catch (err) {
        this.showError(err instanceof Error ? err.message : String(err));
      }
      fileInput.value = '';
    });
    actions.append(
      subjectsSwitch(),
      button('▶ Ejecutar experimento', () => this.runDraft(), 'primary'),
      button('💾 Guardar en un archivo', () => this.download()),
      button('📂 Abrir archivo', () => fileInput.click()),
      fileInput,
    );
    return actions;
  }

  private runDraft(): void {
    try {
      this.experiment();
      this.showError(null);
      this.callbacks.run();
    } catch (err) {
      this.showError(err instanceof Error ? err.message : String(err));
    }
  }

  private showError(msg: string | null): void {
    this.error.hidden = msg === null;
    this.error.textContent = msg ?? '';
  }

  private download(): void {
    const blob = new Blob([serializeLabDraft(this.draft)], { type: 'application/json' });
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(this.draft.title || 'experimento').replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  private groupEditor(g: LabDraft['groups'][number], gi: number): HTMLElement {
    const box = el('fieldset', 'lab-group');
    const legend = el('legend');
    legend.textContent = `Grupo ${gi + 1} · ${kindLabel(g.protocol)}`;
    box.append(legend);
    const head = el('div', 'lab-row');
    head.append(
      text('Nombre del grupo', () => g.name, (v) => this.change(() => (g.name = v)), 24),
      button('Duplicar grupo', () => this.change(() => this.draft.groups.splice(gi + 1, 0, { name: `${g.name} (copia)`, protocol: clone(g.protocol) }), true)),
    );
    if (this.draft.groups.length > 1) {
      head.append(button('Quitar grupo', () => this.change(() => this.draft.groups.splice(gi, 1), true), 'danger'));
    }
    box.append(head);
    const change = (fn: () => void, rerender = false) => this.change(fn, rerender);
    const p = g.protocol;
    if (isOperant(p)) this.operantEditor(box, p);
    else if (isChoice(p)) choiceEditor(box, p, change);
    else if (isDelayChoice(p)) delayChoiceEditor(box, p, change);
    else if (isAversive(p)) aversiveEditor(box, p, change);
    else if (isDrink(p)) drinkEditor(box, p, change);
    else if (isHabituation(p)) habituationEditor(box, p, change);
    else if (isDmts(p)) dmtsEditor(box, p, change);
    else if (isRegulation(p)) regulationEditor(box, p, change);
    else if (isMaze(p)) mazeEditor(box, p, change);
    else this.pavlovianEditor(box, p);
    return box;
  }

  // ----- Pavlovian -----

  private pavlovianEditor(box: HTMLElement, p: PavlovianProtocol): void {
    box.append(el('h4', undefined, 'Estímulos condicionados (EC)'));
    p.stimuli.forEach((s, si) => {
      const row = el('div', 'lab-row');
      row.append(
        text('Letra', () => s.id, (v) => this.change(() => this.renameStimulus(p, s, v.trim().toUpperCase())), 3),
        text('Nombre', () => s.label, (v) => this.change(() => (s.label = v)), 10),
        select<StimulusDef['kind']>(
          'Tipo',
          [
            ['tone', 'Tono'],
            ['light', 'Luz'],
            ['noise', 'Ruido'],
            ['key', 'Tecla iluminada (paloma)'],
            ['other', 'Otro'],
          ],
          () => s.kind,
          (v) => this.change(() => {
            s.kind = v;
            if (v === 'key') s.color ??= '#e9c46a';
          }, true),
        ),
        num('Saliencia α (0-1)', () => s.alpha, (v) => this.change(() => (s.alpha = v)), { min: 0, max: 1, step: 0.05, hint: 'Qué tan notorio es el estímulo: cambia la velocidad del aprendizaje.' }),
      );
      if (s.kind === 'key') {
        row.append(
          select<string>(
            'Color de la tecla',
            [
              ['#e9c46a', 'Amarillo'],
              ['#d9534f', 'Rojo'],
              ['#4caf50', 'Verde'],
              ['#4a7bd0', 'Azul'],
              ['#f4f4f4', 'Blanco'],
            ],
            () => s.color ?? '#e9c46a',
            (v) => this.change(() => (s.color = v)),
          ),
        );
      }
      if (p.stimuli.length > 1) {
        row.append(
          button('Quitar', () =>
            this.change(() => {
              p.stimuli.splice(si, 1);
              for (const ph of p.phases)
                for (const t of ph.trials) {
                  t.cues = t.cues.filter((c) => c !== s.id);
                  if (t.then) {
                    t.then = t.then.filter((c) => c !== s.id);
                    if (t.then.length === 0) delete t.then;
                  }
                }
            }, true),
          'danger small'),
        );
      }
      box.append(row);
    });
    box.append(
      button('+ Añadir estímulo', () =>
        this.change(() => {
          const id = ['L', 'N', 'T', 'A', 'B', 'C', 'D'].find((x) => !p.stimuli.some((s) => s.id === x)) ?? `E${p.stimuli.length}`;
          p.stimuli.push({ id, label: id === 'L' ? 'Luz' : id === 'N' ? 'Ruido' : id === 'T' ? 'Tono' : `Estímulo ${id}`, kind: id === 'L' ? 'light' : id === 'N' ? 'noise' : id === 'T' ? 'tone' : 'other', alpha: 0.3 });
        }, true),
      'small'),
    );

    box.append(el('h4', undefined, 'Modelo de Rescorla-Wagner y conducta'));
    const model = el('div', 'lab-row');
    model.append(
      num('β con EI', () => p.rw.betaReinforced, (v) => this.change(() => (p.rw.betaReinforced = v)), { min: 0, max: 1, step: 0.05 }),
      num('β sin EI', () => p.rw.betaNonreinforced, (v) => this.change(() => (p.rw.betaNonreinforced = v)), { min: 0, max: 1, step: 0.05 }),
      check('El contexto actúa como estímulo', () => p.context.enabled, (v) => this.change(() => (p.context.enabled = v), true)),
    );
    if (p.context.enabled) {
      model.append(num('α del contexto', () => p.context.alpha, (v) => this.change(() => (p.context.alpha = v)), { min: 0, max: 1, step: 0.05 }));
    }
    model.append(
      select<LearningModel>(
        'Modelo de aprendizaje',
        [
          ['rw', 'Rescorla-Wagner (la extinción borra)'],
          ['retrieval', 'Bouton: la extinción depende del contexto (cap. 5)'],
          ['pearce-hall', 'Pearce-Hall: atención variable (cap. 4)'],
          ['mackintosh', 'Mackintosh: atención variable (cap. 4)'],
          ['sop', 'SOP de Wagner: en tiempo real (cap. 4)'],
          ['pearce', 'Pearce: aprendizaje configural (cap. 4)'],
          ['unique-cue', 'Rescorla-Wagner con clave única del compuesto (cap. 4)'],
          ['replaced', 'Wagner: elementos reemplazados en los compuestos (cap. 4)'],
          ['occasion', 'Establecimiento de la ocasión, Bouton y Nelson (cap. 5)'],
        ],
        () => (p.occasionSetting ? 'occasion' : p.compound ? p.compound.model : p.timing ? 'sop' : p.extinction ? 'retrieval' : (p.attention?.model ?? 'rw')),
        (v) =>
          this.change(() => {
            delete p.extinction;
            delete p.attention;
            delete p.timing;
            delete p.compound;
            delete p.trialSpacing;
            delete p.occasionSetting;
            if (v !== 'rw') {
              delete p.retention;
              for (const ph of p.phases) delete ph.reminder;
            }
            if (v === 'occasion') {
              p.occasionSetting = { model: 'bouton-nelson' };
              p.context.enabled = false;
            } else if (v === 'pearce' || v === 'unique-cue' || v === 'replaced') {
              p.compound = { model: v };
              p.context.enabled = false;
            } else if (v === 'sop') {
              p.timing = { model: 'sop' };
              p.context.enabled = false;
            } else if (v === 'retrieval') p.extinction = { model: 'retrieval', ...DEFAULT_RETRIEVAL_PARAMS };
            else if (v !== 'rw') p.attention = { model: v, rate: DEFAULT_ATTENTION_RATE[v] };
          }, true),
      ),
    );
    if (p.attention) {
      const att = p.attention;
      model.append(
        num('Rapidez del cambio de atención (0-1)', () => att.rate, (v) => this.change(() => (att.rate = v)), { min: 0.01, max: 1, step: 0.05 }),
      );
    }
    if (p.extinction) {
      const x = p.extinction;
      model.append(
        num('Extinción que se generaliza a otra caja (0-1)', () => x.contextSimilarity, (v) => this.change(() => (x.contextSimilarity = v)), { min: 0, max: 1, step: 0.05, hint: '0 = la extinción solo funciona en su caja; 1 = funciona en todas (sin renovación).' }),
        num('Olvido de la extinción (días)', () => x.forgettingDays, (v) => this.change(() => (x.forgettingDays = v)), { min: 0.5, step: 1, hint: 'Cuanto menor, más recuperación espontánea tras unos días.' }),
      );
    }
    if (!p.extinction && !p.attention && !p.timing && !p.compound && !p.occasionSetting) {
      model.append(
        check('Olvido con el tiempo y al cambiar de caja (cap. 5)', () => !!p.retention, (v) =>
          this.change(() => {
            if (v) p.retention = { ...RETENTION };
            else {
              delete p.retention;
              for (const ph of p.phases) delete ph.reminder;
            }
          }, true),
        ),
      );
    }
    if (p.retention) {
      const r = p.retention;
      model.append(
        num('Rapidez del olvido (días)', () => r.forgettingDays, (v) => this.change(() => (r.forgettingDays = v)), { min: 0.1, step: 0.5, hint: 'Cuanto menor, antes cuesta recuperar el recuerdo.' }),
        num('Recuerdo que nunca se pierde (0-1)', () => r.floor, (v) => this.change(() => (r.floor = v)), { min: 0, max: 1, step: 0.05 }),
        num('Recuerdo en otra caja (0-1)', () => r.contextSimilarity, (v) => this.change(() => (r.contextSimilarity = v)), { min: 0, max: 1, step: 0.05, hint: '1 = cambiar de caja no hace olvidar.' }),
        num('Efecto de un recordatorio (días)', () => r.reminderDays, (v) => this.change(() => (r.reminderDays = v)), { min: 0.1, step: 0.5 }),
      );
    }
    model.append(
      check('La rata presiona la palanca por comida (mide la razón de supresión)', () => !!p.baseline, (v) =>
        this.change(() => {
          if (v) {
            p.baseline = { ...CER_BASELINE };
            delete p.drug;
          } else delete p.baseline;
        }, true),
      ),
    );
    if (p.context.enabled && !p.timing && !p.compound && !p.occasionSetting) {
      model.append(
        check('El EI es una droga (morfina) y se mide la tolerancia en la placa caliente (cap. 2)', () => !!p.drug, (v) =>
          this.change(() => {
            if (v) {
              p.drug = { ...DEFAULT_DRUG };
              delete p.baseline;
              delete p.goalTracking;
              delete p.crThreshold;
            } else delete p.drug;
          }, true),
        ),
      );
    }
    box.append(model);
    if (p.drug) {
      const d = p.drug;
      const row = el('div', 'lab-row');
      row.append(
        num('Latencia sin droga (s)', () => d.baseLatencyS, (v) => this.change(() => (d.baseLatencyS = v)), { min: 1, max: 60, hint: 'Lo que tarda la rata en lamerse una pata sobre la placa caliente sin droga y sin respuesta compensatoria.' }),
        num('Efecto de la droga', () => d.analgesia, (v) => this.change(() => (d.analgesia = v)), { min: 0, max: 3, step: 0.1, hint: 'Cuánto alarga la latencia la morfina: 1.1 (plantilla) la triplica, de 9 a unos 27 s.' }),
        num('Respuesta compensatoria', () => d.compensation, (v) => this.change(() => (d.compensation = v)), { min: 0, max: 3, step: 0.1, hint: 'Cuánto la acorta el cuarto cuando predice la droga del todo (V = 1). Con 0 no hay tolerancia; si es mayor que el efecto de la droga, la rata acaba con más dolor que sin droga.' }),
        num('Variabilidad', () => d.cv, (v) => this.change(() => (d.cv = v)), { min: 0, max: 1, step: 0.02 }),
      );
      box.append(row);
    }
    if (p.baseline) {
      const b = p.baseline;
      const row = el('div', 'lab-row');
      row.append(
        num('Presiones por minuto', () => b.pressRatePerMin, (v) => this.change(() => (b.pressRatePerMin = v)), { min: 0, max: 300 }),
        num('Programa IV de comida (s)', () => b.viMeanS, (v) => this.change(() => (b.viMeanS = v)), { min: 1 }),
        num('Ganancia del miedo', () => b.fearGain, (v) => this.change(() => (b.fearGain = v)), { min: 0, step: 0.1, hint: 'Cuánto congelamiento produce el miedo. 2 (plantillas) = la supresión es casi total cuando el EC va por la mitad de su asíntota; 1 = solo en la asíntota.' }),
      );
      box.append(row);
    }

    box.append(el('h4', undefined, 'Fases'));
    p.phases.forEach((ph, pi) => box.append(this.pavlovianPhase(p, ph, pi)));
    box.append(
      button('+ Añadir fase', () => this.change(() => p.phases.push({ ...clone(p.phases[p.phases.length - 1] as PhaseDef), name: `Fase ${p.phases.length + 1}` }), true), 'small'),
    );
  }

  private renameStimulus(p: PavlovianProtocol, s: StimulusDef, id: string): void {
    if (!id || p.stimuli.some((x) => x !== s && x.id === id)) return;
    for (const ph of p.phases)
      for (const t of ph.trials) {
        t.cues = t.cues.map((c) => (c === s.id ? id : c));
        if (t.then) t.then = t.then.map((c) => (c === s.id ? id : c));
      }
    s.id = id;
  }

  private pavlovianPhase(p: PavlovianProtocol, ph: PhaseDef, pi: number): HTMLElement {
    const box = el('div', 'lab-phase');
    const head = el('div', 'lab-row');
    head.append(
      text('Fase', () => ph.name, (v) => this.change(() => (ph.name = v)), 18),
      select<PhaseDef['order']>('Orden', [['random', 'Aleatorio'], ['sequential', 'En el orden escrito']], () => ph.order, (v) => this.change(() => (ph.order = v))),
      check('Hay aprendizaje (desmarque para una prueba)', () => ph.learning !== false, (v) => this.change(() => {
        ph.learning = v;
        if (v) delete ph.reminder;
      }, true)),
      select<string>('Caja (contexto)', BOXES.map((b): [string, string] => [b, `Caja ${b}`]), () => ph.box ?? 'A', (v) =>
        this.change(() => {
          if (v === 'A') delete ph.box;
          else ph.box = v;
        }),
      ),
      num('Días de descanso antes', () => ph.restDaysBefore ?? 0, (v) => this.change(() => (ph.restDaysBefore = Math.max(0, v))), {
        min: 0,
        step: 1,
        hint: 'Días en la jaula hogar antes de esta fase (recuperación espontánea).',
      }),
    );
    if (p.retention) {
      head.append(
        check('Es un recordatorio (sin aprendizaje)', () => !!ph.reminder, (v) =>
          this.change(() => {
            if (v) {
              ph.reminder = true;
              ph.learning = false;
            } else delete ph.reminder;
          }, true),
        ),
      );
    }
    if (!p.timing && !p.extinction && !p.attention && !p.compound && !p.occasionSetting) {
      head.append(
        check('Anisomicina al terminar la fase (bloquea la reconsolidación)', () => ph.reconsolidationBlock !== undefined, (v) =>
          this.change(() => {
            if (v) ph.reconsolidationBlock = 0.75;
            else delete ph.reconsolidationBlock;
          }, true),
        ),
      );
      if (ph.reconsolidationBlock !== undefined)
        head.append(num('Fuerza que pierde el EC reactivado (0-1)', () => ph.reconsolidationBlock ?? 0, (v) => this.change(() => (ph.reconsolidationBlock = Math.min(1, Math.max(0, v)))), { min: 0, max: 1, step: 0.05, hint: 'Solo pierden fuerza los EC presentados en esta fase (recuerdos reactivados). Regla añadida al modelo (cap. 5, fig. 5.8).' }));
    }
    if (pi > 0) head.append(button('↑', () => this.change(() => p.phases.splice(pi - 1, 2, ph, p.phases[pi - 1] as PhaseDef), true), 'small'));
    if (p.phases.length > 1) head.append(button('Quitar fase', () => this.change(() => p.phases.splice(pi, 1), true), 'danger small'));
    box.append(head);
    const times = el('div', 'lab-row');
    times.append(
      num('Duración del EC (s)', () => ph.csDurationS, (v) => this.change(() => (ph.csDurationS = v)), { min: 0.05 }),
      num('Huella (s)', () => ph.traceIntervalS ?? 0, (v) => this.change(() => (ph.traceIntervalS = v)), { min: 0, hint: '0 = condicionamiento de demora; > 0 = de huella.' }),
      check('EI antes del EC (hacia atrás)', () => ph.backwardGapS !== undefined, (v) => this.change(() => (ph.backwardGapS = v ? 10 : undefined), true)),
      num('Duración del EI (s)', () => ph.usDurationS, (v) => this.change(() => (ph.usDurationS = v)), { min: 0.05 }),
      num('Intervalo entre ensayos (s)', () => ph.itiMeanS, (v) => this.change(() => (ph.itiMeanS = v)), { min: 1 }),
      select<PhaseDef['itiDistribution']>(
        'Variabilidad del intervalo',
        [['fixed', 'Fijo'], ['uniform', 'Uniforme ±50 %'], ['exponential', 'Exponencial']],
        () => ph.itiDistribution,
        (v) => this.change(() => (ph.itiDistribution = v)),
      ),
    );
    if (ph.backwardGapS !== undefined) {
      times.append(
        num('Del fin del EI al EC (s)', () => ph.backwardGapS ?? 0, (v) => this.change(() => (ph.backwardGapS = v)), {
          min: 0,
          hint: 'Condicionamiento hacia atrás: el EC empieza este tiempo después de que termina el EI.',
        }),
      );
    }
    box.append(times);
    const table = el('div', 'lab-trials');
    ph.trials.forEach((t, ti) => {
      const row = el('div', 'lab-row trial');
      row.append(el('span', 'lab-label', 'Ensayos:'));
      for (const s of p.stimuli) {
        row.append(
          check(s.label, () => t.cues.includes(s.id), (v) =>
            this.change(() => {
              t.cues = v ? [...t.cues, s.id] : t.cues.filter((c) => c !== s.id);
            }),
          ),
        );
      }
      row.append(
        check('con EI', () => t.us, (v) => this.change(() => (t.us = v), true)),
      );
      if (t.us) row.append(num('Magnitud del EI (λ)', () => t.usMagnitude ?? 1, (v) => this.change(() => (t.usMagnitude = v)), { min: 0, step: 0.1 }));
      row.append(num('Cuántos', () => t.count, (v) => this.change(() => (t.count = Math.max(0, Math.round(v)))), { min: 0, step: 1 }));
      if (t.cues.length > 0 && !t.then) {
        row.append(
          select<string>(
            'Preparación antes de cada ensayo',
            [['', 'Ninguna'], ...p.stimuli.map((s): [string, string] => [s.id, `${s.label} sola`])],
            () => t.prime?.cues[0] ?? '',
            (v) =>
              this.change(() => {
                if (v) t.prime = { cues: [v], gapS: t.prime?.gapS ?? 60 };
                else delete t.prime;
              }, true),
          ),
        );
        if (t.prime) {
          const pr = t.prime;
          row.append(num('Segundos entre la preparación y el ensayo', () => pr.gapS, (v) => this.change(() => (pr.gapS = Math.max(0, v))), { min: 0, step: 10, hint: 'Con SOP, cuanto más cerca está la preparación, más elementos del EC siguen en A2 y menos sorprende el ensayo (cap. 4, fig. 4.11).' }));
        }
      }
      if (ph.trials.length > 1) row.append(button('Quitar', () => this.change(() => ph.trials.splice(ti, 1), true), 'danger small'));
      table.append(row);
    });
    table.append(
      button('+ Otro tipo de ensayo', () => this.change(() => ph.trials.push({ cues: [p.stimuli[0]?.id ?? 'T'], us: false, count: 5 }), true), 'small'),
    );
    box.append(table);
    return box;
  }

  // ----- Operant -----

  private operantEditor(box: HTMLElement, p: OperantProtocol): void {
    const k = p.params;
    box.append(el('h4', undefined, 'La rata'));
    const row = el('div', 'lab-row');
    row.append(
      num('Fuerza inicial de la respuesta (0-1)', () => k.initialStrength, (v) => this.change(() => (k.initialStrength = v)), { min: 0, max: 1, step: 0.05, hint: '1 = rata ya entrenada; 0.03 = rata sin entrenar (nivel operante).' }),
      num('Tasa en razón (presiones/min)', () => k.ratioRatePerMin, (v) => this.change(() => (k.ratioRatePerMin = v)), { min: 1, max: 300 }),
      num('Tasa en intervalo (presiones/min)', () => k.intervalRatePerMin, (v) => this.change(() => (k.intervalRatePerMin = v)), { min: 1, max: 300 }),
      num('Aprendizaje por bolita', () => k.reinforcedRate, (v) => this.change(() => (k.reinforcedRate = v)), { min: 0, max: 1, step: 0.01 }),
      num('Extinción por presión', () => k.extinctionRate, (v) => this.change(() => (k.extinctionRate = v)), { min: 0, max: 1, step: 0.001 }),
      num('Frustración (estallido)', () => k.frustrationGain, (v) => this.change(() => (k.frustrationGain = v)), { min: 0, step: 0.1 }),
      num('Tiempo comiendo (s)', () => k.eatDurationS, (v) => this.change(() => (k.eatDurationS = v)), { min: 0.5, step: 0.5 }),
    );
    box.append(row);
    box.append(el('h4', undefined, 'Fases'));
    p.phases.forEach((ph, pi) => box.append(this.operantPhase(p, ph, pi)));
    box.append(
      button('+ Añadir fase', () => this.change(() => p.phases.push({ name: `Fase ${p.phases.length + 1}`, schedule: { type: 'EXT' }, durationS: 1200 }), true), 'small'),
    );
  }

  private operantPhase(p: OperantProtocol, ph: OperantPhaseDef, pi: number): HTMLElement {
    const box = el('div', 'lab-phase');
    const row = el('div', 'lab-row');
    row.append(
      text('Fase', () => ph.name, (v) => this.change(() => (ph.name = v)), 18),
      num('Duración (min)', () => ph.durationS, (v) => this.change(() => (ph.durationS = v)), { min: 0.5, scale: 1 / 60 }),
      num('Hambre (1 = habitual)', () => ph.drive ?? 1, (v) => this.change(() => (ph.drive = v)), {
        min: 0,
        max: 2,
        step: 0.1,
        hint: 'Privación de comida: 1 ≈ 22 h sin comer; 0.4 ≈ 3 h; 0 = saciada.',
      }),
      num('Bolitas por reforzador', () => ph.magnitude ?? 1, (v) => this.change(() => (ph.magnitude = v)), { min: 0.25, step: 1 }),
      num('Demora del reforzador (s)', () => ph.delayS ?? 0, (v) => this.change(() => (ph.delayS = v)), { min: 0, step: 1 }),
      num('Saciedad (bolitas; 0 = sin límite)', () => ph.satiation ?? 0, (v) => this.change(() => (ph.satiation = v > 0 ? v : undefined)), {
        min: 0,
        step: 10,
        hint: 'Economía cerrada: el hambre baja a medida que la rata come en la fase, hasta saciarse con este número de bolitas.',
      }),
      check('Clic al presionar (salva la demora)', () => ph.delayCue ?? false, (v) => this.change(() => (ph.delayCue = v || undefined))),
      num('Valor del reforzador (1 = normal)', () => ph.outcomeValue ?? 1, (v) => this.change(() => (ph.outcomeValue = v < 1 ? v : undefined)), {
        min: 0,
        max: 1,
        step: 0.1,
        hint: 'Devaluación: 0.1 = la rata ya no quiere la comida (por ejemplo, tras emparejarla con malestar). Úsalo en una prueba en extinción.',
      }),
      check('Castigo con choque', () => ph.punishment !== undefined, (v) =>
        this.change(() => (ph.punishment = v ? { schedule: { type: 'VR', value: 10 }, intensity: 1 } : undefined), true),
      ),
    );
    this.scheduleFields(row, ph.schedule, (s) => this.change(() => {
      ph.schedule = s;
      if (s.type === 'MULT' || s.type === 'CHAIN') p.stimuli = clone(OPERANT_STIMULI);
    }, true), false);
    if (pi > 0) row.append(button('↑', () => this.change(() => p.phases.splice(pi - 1, 2, ph, p.phases[pi - 1] as OperantPhaseDef), true), 'small'));
    if (p.phases.length > 1) row.append(button('Quitar fase', () => this.change(() => p.phases.splice(pi, 1), true), 'danger small'));
    box.append(row);
    if (ph.punishment) {
      const pun = ph.punishment;
      const r = el('div', 'lab-row trial');
      r.append(
        el('span', 'lab-label', 'Castigo:'),
        select<ScheduleType>(
          'Presiones castigadas',
          SCHEDULES.filter(([t]) => PUNISHABLE.includes(t)),
          () => pun.schedule.type,
          (type) => this.change(() => (pun.schedule = { type, value: defaultValue(type) }), true),
        ),
      );
      if (pun.schedule.type === 'FR' || pun.schedule.type === 'VR') {
        const sch = pun.schedule;
        r.append(num('Respuestas', () => sch.value ?? 10, (v) => this.change(() => (sch.value = Math.max(1, Math.round(v)))), { min: 1, step: 1 }));
      } else if (pun.schedule.type === 'FI' || pun.schedule.type === 'VI') {
        const sch = pun.schedule;
        r.append(num('Segundos', () => sch.value ?? 30, (v) => this.change(() => (sch.value = v)), { min: 1 }));
      }
      r.append(
        num('Intensidad del choque', () => pun.intensity, (v) => this.change(() => (pun.intensity = v)), {
          min: 0.1,
          max: 3,
          step: 0.1,
          hint: '1 ≈ 0.5 mA (moderado); 0.1 = muy suave; 3 ≈ 2 mA (intenso).',
        }),
        num('Demora del choque (s)', () => pun.delayS ?? 0, (v) => this.change(() => (pun.delayS = v > 0 ? v : undefined)), { min: 0, step: 1 }),
      );
      box.append(r);
    }
    if (ph.schedule.type === 'MULT' || ph.schedule.type === 'CHAIN') {
      const sch = ph.schedule;
      const isChain = sch.type === 'CHAIN';
      const comps = el('div', 'lab-trials');
      if (!isChain) {
        comps.append(num('Duración de cada componente (s)', () => sch.componentS ?? 60, (v) => this.change(() => (sch.componentS = v)), { min: 5 }));
      }
      const list = sch.components ?? [];
      list.forEach((c, ci) => {
        const r = el('div', 'lab-row trial');
        r.append(
          el('span', 'lab-label', isChain ? `Eslabón ${ci + 1}${ci === list.length - 1 ? ' (da la comida)' : ''}:` : `Componente ${ci + 1}:`),
          select<string>(
            'Estímulo presente',
            [['', 'Ninguno'], ...OPERANT_STIMULI.map((s): [string, string] => [s.id, s.label])],
            () => c.stimulus ?? '',
            (v) => this.change(() => (c.stimulus = v === '' ? null : v)),
          ),
        );
        this.scheduleFields(r, c.schedule, (s) => this.change(() => (c.schedule = s), true), true);
        if (list.length > 2) r.append(button('Quitar', () => this.change(() => list.splice(ci, 1), true), 'danger small'));
        comps.append(r);
      });
      if (list.length < 5) {
        comps.append(
          button(
            isChain ? '+ Añadir eslabón' : '+ Añadir componente',
            () => this.change(() => list.push({ stimulus: null, schedule: { type: 'VI', value: 30 } }), true),
            'small',
          ),
        );
      }
      box.append(comps);
    }
    return box;
  }

  private scheduleFields(row: HTMLElement, s: ScheduleDef, replace: (s: ScheduleDef) => void, nested: boolean): void {
    row.append(
      select<ScheduleType>(
        'Programa',
        nested ? SCHEDULES.filter(([t]) => t !== 'MULT' && t !== 'CHAIN') : SCHEDULES,
        () => s.type,
        (type) =>
          replace(
            type === 'MULT'
              ? {
                  type,
                  componentS: 60,
                  components: [
                    { stimulus: 'L', schedule: { type: 'VI', value: 30 } },
                    { stimulus: null, schedule: { type: 'EXT' } },
                  ],
                }
              : type === 'CHAIN'
                ? {
                    type,
                    components: [
                      { stimulus: null, schedule: { type: 'VI', value: 20 } },
                      { stimulus: 'L', schedule: { type: 'VI', value: 20 } },
                    ],
                  }
                : { type, value: defaultValue(type) },
          ),
      ),
    );
    if (s.type === 'FR' || s.type === 'VR') {
      row.append(num('Respuestas', () => s.value ?? 10, (v) => this.change(() => (s.value = Math.max(1, Math.round(v)))), { min: 1, step: 1 }));
    } else if (s.type === 'FI' || s.type === 'VI') {
      row.append(num('Segundos', () => s.value ?? 30, (v) => this.change(() => (s.value = v)), { min: 1 }));
    }
  }
}
