/**
 * Free-lab editors for the session kinds beyond the basic Pavlovian and
 * operant designs: two levers (choice), self-control, avoidance and escape,
 * the water bottle (taste aversion), habituation and sensitization, and the
 * pigeon's delayed matching to sample. Each edits the same protocol JSON that the book templates use.
 */
import type {
  MazePhaseDef,
  MazeProtocol,
  AversiveCue,
  AvoidanceResponse,
  RegulationActivity,
  RegulationContingency,
  RegulationPhaseDef,
  RegulationProtocol,
  AversivePhaseDef,
  AversiveProcedure,
  AversiveProtocol,
  ChoicePhaseDef,
  ChoiceProtocol,
  DelayChoicePhaseDef,
  DelayChoiceProtocol,
  DmtsPhaseDef,
  DmtsProtocol,
  DrinkCueDef,
  DrinkPhaseDef,
  DrinkProtocol,
  HabituationPhaseDef,
  HabituationProtocol,
  HabituationStimulusDef,
  ScheduleDef,
  ScheduleType,
} from "../engine";
import { AVOIDANCE_RESPONSE_LABEL, AVOIDANCE_RESPONSE_PARAMS, DEFAULT_AVERSIVE_PARAMS, DEFAULT_ODOR_RELEVANCE, FLAVOR_MEMORY, REGULATION_ACTIVITIES, REGULATION_LABEL, REGULATION_UNIT_NAME } from "../engine";
import { button, check, el, num, select, text, type Change } from "./labFields";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Simple schedules a single lever can run (no multiple or chained schedules). */
const SIMPLE_SCHEDULES: [ScheduleType, string][] = [
  ["CRF", "RFC: continuo"],
  ["FR", "RF: razón fija"],
  ["VR", "RV: razón variable"],
  ["FI", "IF: intervalo fijo"],
  ["VI", "IV: intervalo variable"],
  ["EXT", "Extinción"],
];

function simpleSchedule(
  change: Change,
  label: string,
  get: () => ScheduleDef,
  set: (s: ScheduleDef) => void,
): HTMLElement[] {
  const s = get();
  const out: HTMLElement[] = [
    select<ScheduleType>(
      label,
      SIMPLE_SCHEDULES,
      () => s.type,
      (type) =>
        change(
          () =>
            set({
              type,
              value:
                type === "FR" || type === "VR"
                  ? 10
                  : type === "FI" || type === "VI"
                    ? 30
                    : undefined,
            }),
          true,
        ),
    ),
  ];
  if (s.type === "FR" || s.type === "VR")
    out.push(
      num(
        "Respuestas",
        () => s.value ?? 10,
        (v) => change(() => (s.value = Math.max(1, Math.round(v)))),
        { min: 1, step: 1 },
      ),
    );
  else if (s.type === "FI" || s.type === "VI")
    out.push(
      num(
        "Segundos",
        () => s.value ?? 30,
        (v) => change(() => (s.value = v)),
        { min: 1 },
      ),
    );
  return out;
}

function row(...children: HTMLElement[]): HTMLDivElement {
  const r = el("div", "lab-row");
  r.append(...children);
  return r;
}

/** Up / remove buttons shared by every phase list. */
function phaseButtons<T>(
  change: Change,
  phases: T[],
  pi: number,
): HTMLElement[] {
  const out: HTMLElement[] = [];
  if (pi > 0)
    out.push(
      button(
        "↑",
        () =>
          change(
            () => phases.splice(pi - 1, 2, phases[pi]!, phases[pi - 1]!),
            true,
          ),
        "small",
      ),
    );
  if (phases.length > 1)
    out.push(
      button(
        "Quitar fase",
        () => change(() => phases.splice(pi, 1), true),
        "danger small",
      ),
    );
  return out;
}

function phaseList<T>(
  box: HTMLElement,
  change: Change,
  phases: T[],
  edit: (ph: T, pi: number) => HTMLElement,
  add: () => T,
): void {
  box.append(el("h4", undefined, "Fases"));
  phases.forEach((ph, pi) => {
    const wrap = el("div", "lab-phase");
    wrap.append(edit(ph, pi));
    box.append(wrap);
  });
  box.append(
    button(
      "+ Añadir fase",
      () => change(() => phases.push(add()), true),
      "small",
    ),
  );
}

// ----- Two levers: matching law, punishment, devaluation -----

export function choiceEditor(
  box: HTMLElement,
  p: ChoiceProtocol,
  change: Change,
): void {
  const k = p.params;
  box.append(
    el("h4", undefined, "La rata"),
    row(
      num(
        "Sensibilidad (ley de igualación)",
        () => k.sensitivity,
        (v) => change(() => (k.sensitivity = v)),
        {
          min: 0,
          max: 2,
          step: 0.05,
          hint: "1 = igualación perfecta; menos de 1 = subigualación (lo habitual, cerca de 0.8).",
        },
      ),
      num(
        "Memoria de los reforzadores (min)",
        () => k.memoryS,
        (v) => change(() => (k.memoryS = v)),
        { min: 0.5, scale: 1 / 60 },
      ),
      num(
        "Tasa en intervalo (presiones/min)",
        () => k.intervalRatePerMin,
        (v) => change(() => (k.intervalRatePerMin = v)),
        { min: 1, max: 300 },
      ),
      num(
        "Tasa en razón (presiones/min)",
        () => k.ratioRatePerMin,
        (v) => change(() => (k.ratioRatePerMin = v)),
        { min: 1, max: 300 },
      ),
    ),
  );
  phaseList(
    box,
    change,
    p.phases,
    (ph: ChoicePhaseDef, pi) => {
      const wrap = el("div");
      wrap.append(
        row(
          text(
            "Fase",
            () => ph.name,
            (v) => change(() => (ph.name = v)),
            18,
          ),
          num(
            "Duración (min)",
            () => ph.durationS,
            (v) => change(() => (ph.durationS = v)),
            { min: 0.5, scale: 1 / 60 },
          ),
          num(
            "Demora de cambio (s)",
            () => ph.changeoverDelayS ?? 2,
            (v) => change(() => (ph.changeoverDelayS = v)),
            {
              min: 0,
              hint: "Tras cambiar de palanca, la primera presión no se refuerza hasta que pasa este tiempo: evita alternar por alternar.",
            },
          ),
          ...phaseButtons(change, p.phases, pi),
        ),
        row(
          el("span", "lab-label", "Izquierda:"),
          ...simpleSchedule(
            change,
            "Programa",
            () => ph.schedules[0],
            (s) => (ph.schedules[0] = s),
          ),
          num(
            "Valor del reforzador",
            () => ph.outcomeValues?.[0] ?? 1,
            (v) =>
              change(
                () => (ph.outcomeValues = [v, ph.outcomeValues?.[1] ?? 1]),
              ),
            {
              min: 0,
              max: 1,
              step: 0.1,
              hint: "1 = como en el entrenamiento; cerca de 0 = devaluado.",
            },
          ),
        ),
        row(
          el("span", "lab-label", "Derecha:"),
          ...simpleSchedule(
            change,
            "Programa",
            () => ph.schedules[1],
            (s) => (ph.schedules[1] = s),
          ),
          num(
            "Valor del reforzador",
            () => ph.outcomeValues?.[1] ?? 1,
            (v) =>
              change(
                () => (ph.outcomeValues = [ph.outcomeValues?.[0] ?? 1, v]),
              ),
            {
              min: 0,
              max: 1,
              step: 0.1,
            },
          ),
        ),
      );
      const sigRow = row(
        check(
          "La luz y el ruido indican qué resultado da cada palanca",
          () => ph.signals !== undefined,
          (v) =>
            change(() => {
              if (!v) {
                delete ph.signals;
                return;
              }
              ph.signals = { componentS: 120, components: [{ stimulus: "L", outcomes: [0, 1] }, { stimulus: "N", outcomes: [1, 0] }] };
              p.stimuli ??= [];
              for (const [id, label, kind] of [["L", "Luz", "light"], ["N", "Ruido", "noise"]] as const)
                if (!p.stimuli.some((x) => x.id === id)) p.stimuli.push({ id, label, kind, alpha: 0.3 });
            }, true),
          ),
      );
      if (ph.signals) {
        const sg = ph.signals;
        sigRow.append(
          num(
            "Cada estímulo dura (min)",
            () => sg.componentS,
            (v) => change(() => (sg.componentS = Math.max(60, Math.round(v / 60) * 60))),
            { min: 1, step: 1, scale: 1 / 60 },
          ),
          select<"0" | "1">(
            "Con la luz, la izquierda da",
            [
              ["0", "bolitas (y la derecha, agua azucarada)"],
              ["1", "agua azucarada (y la derecha, bolitas)"],
            ],
            () => String(sg.components[0]?.outcomes[0] ?? 0) as "0" | "1",
            (v) =>
              change(() => {
                const o = Number(v) as 0 | 1;
                sg.components = [
                  { stimulus: "L", outcomes: [o, (1 - o) as 0 | 1] },
                  { stimulus: "N", outcomes: [(1 - o) as 0 | 1, o] },
                ];
              }),
          ),
          el("span", "muted", "Con señales, «Valor del reforzador» de la izquierda es el de las bolitas y el de la derecha, el del agua azucarada."),
        );
      }
      wrap.append(sigRow);
      const pun = ph.punishment;
      const punRow = row(
        check(
          "Castigo con choque",
          () => pun !== undefined,
          (v) =>
            change(
              () =>
                (ph.punishment = v
                  ? {
                      side: 0,
                      schedule: { type: "VR", value: 10 },
                      intensity: 1,
                    }
                  : undefined),
              true,
            ),
        ),
      );
      if (pun) {
        punRow.append(
          select<"0" | "1">(
            "Palanca castigada",
            [
              ["0", "Izquierda"],
              ["1", "Derecha"],
            ],
            () => String(pun.side) as "0" | "1",
            (v) => change(() => (pun.side = v === "1" ? 1 : 0)),
          ),
          ...simpleSchedule(
            change,
            "Presiones castigadas",
            () => pun.schedule,
            (s) => (pun.schedule = s),
          ),
          num(
            "Intensidad del choque",
            () => pun.intensity,
            (v) => change(() => (pun.intensity = v)),
            { min: 0.1, max: 3, step: 0.1 },
          ),
        );
      }
      wrap.append(punRow);
      return wrap;
    },
    () => clone(p.phases.at(-1)!),
  );
}

// ----- Self-control: small-soon vs large-later -----

export function delayChoiceEditor(
  box: HTMLElement,
  p: DelayChoiceProtocol,
  change: Change,
): void {
  const k = p.params;
  box.append(
    el("h4", undefined, "La rata"),
    row(
      num(
        "Descuento por demora k (por s)",
        () => k.delayDiscount,
        (v) => change(() => (k.delayDiscount = v)),
        {
          min: 0,
          step: 0.1,
          hint: "Valor = magnitud / (1 + k · demora). Un k alto es una rata más impulsiva.",
        },
      ),
      num(
        "Nitidez de la elección",
        () => k.sensitivity,
        (v) => change(() => (k.sensitivity = v)),
        { min: 0, step: 0.5 },
      ),
      num(
        "Aprendizaje de los valores",
        () => k.valueLearningRate,
        (v) => change(() => (k.valueLearningRate = v)),
        { min: 0, max: 1, step: 0.05 },
      ),
      num(
        "Tiempo comiendo cada bolita (s)",
        () => k.eatPerPelletS,
        (v) => change(() => (k.eatPerPelletS = v)),
        { min: 0.1, step: 0.5 },
      ),
    ),
  );
  phaseList(
    box,
    change,
    p.phases,
    (ph: DelayChoicePhaseDef, pi) => {
      const wrap = el("div");
      const option = (i: 0 | 1, label: string) =>
        row(
          el("span", "lab-label", label),
          num(
            "Bolitas",
            () => ph.options[i].magnitude,
            (v) => change(() => (ph.options[i].magnitude = v)),
            { min: 1, step: 1 },
          ),
          num(
            "Demora (s)",
            () => ph.options[i].delayS,
            (v) => change(() => (ph.options[i].delayS = v)),
            { min: 0, step: 1 },
          ),
        );
      wrap.append(
        row(
          text(
            "Fase",
            () => ph.name,
            (v) => change(() => (ph.name = v)),
            18,
          ),
          num(
            "Ensayos de libre elección",
            () => ph.trials,
            (v) => change(() => (ph.trials = Math.max(1, Math.round(v)))),
            { min: 1, step: 1 },
          ),
          num(
            "Ensayos forzados al inicio",
            () => ph.forcedTrials ?? 4,
            (v) => change(() => (ph.forcedTrials = Math.max(0, Math.round(v)))),
            { min: 0, step: 1 },
          ),
          num(
            "Intervalo entre ensayos (s)",
            () => ph.itiS ?? 20,
            (v) => change(() => (ph.itiS = v)),
            { min: 0 },
          ),
          ...phaseButtons(change, p.phases, pi),
        ),
        option(0, "Palanca izquierda (pequeña y pronta):"),
        option(1, "Palanca derecha (grande y demorada):"),
      );
      return wrap;
    },
    () => clone(p.phases.at(-1)!),
  );
}

// ----- Avoidance, escape and learned helplessness -----

const PROCEDURES: [AversiveProcedure, string][] = [
  ["signaled", "Evitación señalada"],
  ["sidman", "Evitación de Sidman (sin señal)"],
  ["escape", "Escape (la presión apaga el choque)"],
  ["inescapable", "Choques inescapables"],
  ["rest", "Descanso"],
  ["pavlovian", "Condicionamiento pavloviano sin palanca (tono y luz)"],
  ["transfer", "Prueba de transferencia: tono y luz durante la evitación de Sidman"],
  ["freeze-avoid", "Congelarse evita el choque"],
  ["freeze-punish", "Congelarse se castiga"],
];

const CUE_SETS: [string, string][] = [
  ["T", "Tono"],
  ["L", "Luz"],
  ["T+L", "Tono + luz"],
];
const cuesOf = (v: string) => v.split("+") as AversiveCue[];

export function aversiveEditor(
  box: HTMLElement,
  p: AversiveProtocol,
  change: Change,
): void {
  const k = p.params;
  box.append(
    el("h4", undefined, "La rata"),
    row(
      select<AvoidanceResponse>(
        "Respuesta de evitación",
        (Object.keys(AVOIDANCE_RESPONSE_LABEL) as AvoidanceResponse[]).map((r) => [r, AVOIDANCE_RESPONSE_LABEL[r]]),
        () => k.response ?? "lever",
        (v) =>
          change(() => {
            // Each response brings its own parameters (Bolles, 1972a; see docs/parametros.md).
            Object.assign(k, DEFAULT_AVERSIVE_PARAMS, AVOIDANCE_RESPONSE_PARAMS[v], { response: v });
            if (v === "lever") {
              delete k.response;
              delete k.omissionRate;
              delete k.unavoidablePunishRate;
            }
          }, true),
      ),
      num(
        "Congelamiento por el miedo",
        () => k.freezeGain,
        (v) => change(() => (k.freezeGain = v)),
        { min: 0, step: 0.1, hint: "Cuánto se congela la rata con miedo, lo que compite con la respuesta. Bajo en la rueda, alto con la palanca." },
      ),
      num(
        "Reforzamiento por evitar el choque",
        () => k.omissionRate ?? 0,
        (v) => change(() => (k.omissionRate = v)),
        { min: 0, max: 1, step: 0.01, hint: "Cuánto fortalece la respuesta que el choque no llegue, aparte de apagar el aviso. Alto en la rueda (fig. 10.5)." },
      ),
    ),
    row(
      num(
        "Fuerza inicial de la respuesta (0-1)",
        () => k.initialStrength,
        (v) => change(() => (k.initialStrength = v)),
        { min: 0, max: 1, step: 0.01 },
      ),
      num(
        "Tasa máxima (presiones/min)",
        () => k.pressRatePerMin,
        (v) => change(() => (k.pressRatePerMin = v)),
        { min: 1, max: 300 },
      ),
      num(
        "Aprendizaje de evitación",
        () => k.avoidanceLearningRate,
        (v) => change(() => (k.avoidanceLearningRate = v)),
        { min: 0, max: 1, step: 0.01 },
      ),
      num(
        "Aprendizaje del miedo",
        () => k.fearLearningRate,
        (v) => change(() => (k.fearLearningRate = v)),
        { min: 0, max: 1, step: 0.01 },
      ),
      num(
        "Extinción del miedo",
        () => k.fearExtinctionRate,
        (v) => change(() => (k.fearExtinctionRate = v)),
        { min: 0, max: 1, step: 0.01 },
      ),
    ),
  );
  phaseList(
    box,
    change,
    p.phases,
    (ph: AversivePhaseDef, pi) => {
      const wrap = el("div");
      const head = row(
        text(
          "Fase",
          () => ph.name,
          (v) => change(() => (ph.name = v)),
          18,
        ),
        select<AversiveProcedure>(
          "Procedimiento",
          PROCEDURES,
          () => ph.procedure,
          (v) =>
            change(
              () =>
                (p.phases[pi] = {
                  ...aversivePhase(v, ph.name),
                  ...(ph.box ? { box: ph.box } : {}),
                }),
              true,
            ),
        ),
        text(
          "Caja",
          () => ph.box ?? "A",
          (v) => change(() => (ph.box = v.trim() || undefined)),
          3,
        ),
        ...phaseButtons(change, p.phases, pi),
      );
      const r = row();
      const timed = ph.procedure === "sidman" || ph.procedure === "rest" || ph.procedure === "transfer" || ph.procedure === "freeze-avoid" || ph.procedure === "freeze-punish";
      if (timed)
        r.append(
          num(
            "Duración (min)",
            () => ph.durationS ?? 600,
            (v) => change(() => (ph.durationS = v)),
            { min: 0.5, scale: 1 / 60 },
          ),
        );
      else if (ph.procedure === "pavlovian") {
        r.append(
          num("Duración de cada estímulo (s)", () => ph.csS ?? 10, (v) => change(() => (ph.csS = v)), { min: 1 }),
          num("Intervalo entre ensayos (s)", () => ph.itiMeanS ?? 60, (v) => change(() => (ph.itiMeanS = v)), { min: 1 }),
        );
      } else {
        r.append(
          num(
            "Ensayos",
            () => ph.trials ?? 20,
            (v) => change(() => (ph.trials = Math.max(1, Math.round(v)))),
            { min: 1, step: 1 },
          ),
          num(
            "Intervalo entre ensayos (s)",
            () => ph.itiMeanS ?? 60,
            (v) => change(() => (ph.itiMeanS = v)),
            { min: 1 },
          ),
        );
      }
      if (ph.procedure === "signaled") {
        r.append(
          num(
            "Señal antes del choque (s)",
            () => ph.warningS ?? 10,
            (v) => change(() => (ph.warningS = v)),
            { min: 0.5 },
          ),
          check(
            "La respuesta apaga la señal",
            () => ph.csTerminates ?? true,
            (v) => change(() => (ph.csTerminates = v)),
          ),
          check(
            "La respuesta evita el choque",
            () => ph.avoidable ?? true,
            (v) => change(() => (ph.avoidable = v ? undefined : false)),
          ),
        );
      }
      if (ph.procedure === "freeze-avoid" || ph.procedure === "freeze-punish") {
        r.append(
          num("Choque-choque (s)", () => ph.ssS ?? 5, (v) => change(() => (ph.ssS = v)), { min: 0.5, hint: ph.procedure === "freeze-avoid" ? "Cada cuánto llega un choque si la rata se mueve." : "Cada cuánto llega un choque mientras siga congelada." }),
          num(ph.procedure === "freeze-avoid" ? "Congelada-choque (s)" : "Congelada antes del choque (s)", () => ph.rsS ?? 15, (v) => change(() => (ph.rsS = v)), { min: 0.5, hint: ph.procedure === "freeze-avoid" ? "Cuánto aplaza el choque estar congelada." : "Cuánto tiempo congelada hasta el primer choque." }),
        );
      }
      if (ph.procedure === "pavlovian") {
        (ph.pavlovianTrials ?? []).forEach((t, ti) => {
          const tr = row(
            select<string>("Estímulos", CUE_SETS, () => t.cues.join("+"), (v) => change(() => (t.cues = cuesOf(v)))),
            check("Con choque", () => t.shock, (v) => change(() => (t.shock = v))),
            num("Ensayos", () => t.count, (v) => change(() => (t.count = Math.max(1, Math.round(v)))), { min: 1, step: 1 }),
          );
          if ((ph.pavlovianTrials ?? []).length > 1) tr.append(button("Quitar", () => change(() => ph.pavlovianTrials!.splice(ti, 1), true), "danger small"));
          wrap.append(tr);
        });
        wrap.append(button("+ Añadir tipo de ensayo", () => change(() => (ph.pavlovianTrials ??= []).push({ cues: ["L"], shock: false, count: 10 }), true), "small"));
      }
      if (ph.procedure === "transfer") {
        r.append(
          num("Choque-choque (s)", () => ph.ssS ?? 5, (v) => change(() => (ph.ssS = v)), { min: 0.5 }),
          num("Respuesta-choque (s)", () => ph.rsS ?? 20, (v) => change(() => (ph.rsS = v)), { min: 0.5 }),
          num("Duración de cada estímulo (s)", () => ph.csS ?? 30, (v) => change(() => (ph.csS = v)), { min: 1 }),
        );
        (ph.probes ?? []).forEach((t, ti) => {
          const tr = row(
            select<string>("Estímulo de prueba", CUE_SETS, () => t.cues.join("+"), (v) => change(() => (t.cues = cuesOf(v)))),
            num("Veces", () => t.count, (v) => change(() => (t.count = Math.max(1, Math.round(v)))), { min: 1, step: 1 }),
          );
          if ((ph.probes ?? []).length > 1) tr.append(button("Quitar", () => change(() => ph.probes!.splice(ti, 1), true), "danger small"));
          wrap.append(tr);
        });
        wrap.append(button("+ Añadir estímulo de prueba", () => change(() => (ph.probes ??= []).push({ cues: ["T"], count: 4 }), true), "small"));
      }
      if (ph.procedure === "sidman") {
        r.append(
          num(
            "Choque-choque (s)",
            () => ph.ssS ?? 5,
            (v) => change(() => (ph.ssS = v)),
            {
              min: 0.5,
              hint: "Cada cuánto llega un choque si la rata no presiona.",
            },
          ),
          num(
            "Respuesta-choque (s)",
            () => ph.rsS ?? 20,
            (v) => change(() => (ph.rsS = v)),
            { min: 0.5, hint: "Cuánto aplaza cada presión el próximo choque." },
          ),
        );
      }
      if (ph.procedure === "inescapable")
        r.append(
          num(
            "Duración media del choque (s)",
            () => ph.shockS ?? 5,
            (v) => change(() => (ph.shockS = v)),
            { min: 0.5 },
          ),
        );
      wrap.prepend(head, r);
      return wrap;
    },
    () => aversivePhase("signaled", `Fase ${p.phases.length + 1}`),
  );
}

function aversivePhase(
  procedure: AversiveProcedure,
  name: string,
): AversivePhaseDef {
  if (procedure === "sidman")
    return { name, procedure, durationS: 1800, ssS: 5, rsS: 20 };
  if (procedure === "rest") return { name, procedure, durationS: 600 };
  if (procedure === "pavlovian")
    return { name, procedure, csS: 10, itiMeanS: 60, pavlovianTrials: [{ cues: ["T"], shock: true, count: 20 }, { cues: ["T", "L"], shock: false, count: 20 }] };
  if (procedure === "transfer")
    return { name, procedure, durationS: 3600, ssS: 5, rsS: 20, csS: 30, probes: [{ cues: ["T"], count: 8 }, { cues: ["L"], count: 8 }] };
  if (procedure === "freeze-avoid" || procedure === "freeze-punish") return { name, procedure, durationS: 1800, ssS: 5, rsS: 15 };
  if (procedure === "inescapable")
    return { name, procedure, trials: 64, itiMeanS: 60, shockS: 5 };
  if (procedure === "escape")
    return { name, procedure, trials: 30, itiMeanS: 60 };
  return {
    name,
    procedure,
    trials: 40,
    itiMeanS: 60,
    warningS: 10,
    csTerminates: true,
  };
}

// ----- Water bottle: taste aversion -----

export function drinkEditor(
  box: HTMLElement,
  p: DrinkProtocol,
  change: Change,
): void {
  box.append(el("h4", undefined, "Señales del agua"));
  p.cues.forEach((c: DrinkCueDef, ci) => {
    const r = row(
      text(
        "Letra",
        () => c.id,
        (v) => change(() => renameCue(p, c, v.trim().toUpperCase())),
        3,
      ),
      text(
        "Nombre",
        () => c.label,
        (v) => change(() => (c.label = v)),
        12,
      ),
      select<DrinkCueDef["kind"]>(
        "Tipo",
        [
          ["taste", "Sabor"],
          ["odor", "Olor"],
          ["audiovisual", "Luz y sonido"],
        ],
        () => c.kind,
        (v) => change(() => (c.kind = v)),
      ),
      num(
        "Saliencia α (0-1)",
        () => c.alpha,
        (v) => change(() => (c.alpha = v)),
        { min: 0.01, max: 1, step: 0.05 },
      ),
    );
    if (p.cues.length > 1)
      r.append(
        button(
          "Quitar",
          () =>
            change(() => {
              p.cues.splice(ci, 1);
              for (const ph of p.phases)
                for (const d of ph.drinks)
                  d.cues = d.cues.filter((x) => x !== c.id);
            }, true),
          "danger small",
        ),
      );
    box.append(r);
  });
  box.append(
    button(
      "+ Añadir señal",
      () =>
        change(() => {
          const id =
            ["S", "A", "B", "C", "D"].find(
              (x) => !p.cues.some((c) => c.id === x),
            ) ?? `E${p.cues.length}`;
          p.cues.push({ id, label: "Sabor nuevo", kind: "taste", alpha: 0.5 });
        }, true),
      "small",
    ),
  );
  box.append(
    el("h4", undefined, "La rata"),
    row(
      check(
        "Extinción dependiente del contexto (recuperación espontánea)",
        () => p.extinction === "retrieval",
        (v) => change(() => (p.extinction = v ? "retrieval" : undefined)),
      ),
      num(
        "Relevancia de la señal que no corresponde",
        () => p.params.mismatchRelevance,
        (v) => change(() => (p.params.mismatchRelevance = v)),
        {
          min: 0,
          max: 1,
          step: 0.05,
          hint: "Preparación: un sabor se asocia mal con un choque y una luz con sonido se asocia mal con el malestar (1 = sin preparación).",
        },
      ),
    ),
    row(
      check(
        "Memoria de corto plazo de los sabores (preparación e interferencia, figs. 6.2 y 6.3)",
        () => p.memory !== undefined,
        (v) => change(() => (p.memory = v ? { ...FLAVOR_MEMORY } : undefined), true),
      ),
      ...(p.memory
        ? [
            num(
              "Horas en la memoria focal (vida media)",
              () => p.memory!.focalHalfH,
              (v) => change(() => (p.memory!.focalHalfH = v)),
              { min: 0.1, step: 0.5, hint: "Cuánto tarda un sabor en salir de la memoria activa. El malestar condiciona lo que siga ahí cuando llega." },
            ),
            num(
              "Horas como sabor ya visto (vida media)",
              () => p.memory!.primedHalfH,
              (v) => change(() => (p.memory!.primedHalfH = v)),
              { min: 0.1, step: 0.5, hint: "Mientras dura, el sabor es menos sorpresivo si vuelve y se aprende menos sobre él." },
            ),
            num(
              "Desplazamiento por un sabor nuevo (0-1)",
              () => p.memory!.displacement,
              (v) => change(() => (p.memory!.displacement = v)),
              { min: 0, max: 1, step: 0.05, hint: "Cuánto saca de la memoria un sabor nuevo a los anteriores (interferencia de Revusky)." },
            ),
          ]
        : []),
    ),
    row(
      num(
        "Asociación entre señales bebidas juntas (0-1)",
        () => p.withinCompound ?? 0,
        (v) => change(() => (p.withinCompound = v > 0 ? v : undefined)),
        { min: 0, max: 1, step: 0.05, hint: "Con más de 0, un olor bebido con un sabor trae a la memoria la aversión del sabor (potenciación, fig. 6.5)." },
      ),
      num(
        "Relevancia de un olor con el malestar",
        () => p.params.odorIllnessRelevance ?? DEFAULT_ODOR_RELEVANCE,
        (v) => change(() => (p.params.odorIllnessRelevance = v)),
        { min: 0, max: 1, step: 0.05, hint: "Un olor solo se asocia poco con el malestar; un sabor vale 1." },
      ),
    ),
  );
  phaseList(
    box,
    change,
    p.phases,
    (ph: DrinkPhaseDef, pi) => {
      const wrap = el("div");
      wrap.append(
        row(
          text(
            "Fase",
            () => ph.name,
            (v) => change(() => (ph.name = v)),
            18,
          ),
          num(
            "Ensayos (uno por día)",
            () => ph.trials,
            (v) => change(() => (ph.trials = Math.max(1, Math.round(v)))),
            { min: 1, step: 1 },
          ),
          num(
            "Días de descanso antes",
            () => ph.restDaysBefore ?? 0,
            (v) => change(() => (ph.restDaysBefore = v > 0 ? v : undefined)),
            { min: 0, step: 1 },
          ),
          select<"none" | "illness" | "shock">(
            "Consecuencia",
            [
              ["none", "Ninguna"],
              ["illness", "Malestar (inyección)"],
              ["shock", "Choque al beber"],
            ],
            () => ph.outcome ?? "none",
            (v) =>
              change(() => {
                ph.outcome = v === "none" ? undefined : v;
                ph.delayS = v === "illness" ? (ph.delayS ?? 1800) : undefined;
              }, true),
          ),
          ...(ph.outcome === "illness"
            ? [
                num(
                  "Demora del malestar (min)",
                  () => ph.delayS ?? 0,
                  (v) => change(() => (ph.delayS = v)),
                  { min: 0, scale: 1 / 60 },
                ),
              ]
            : []),
          ...phaseButtons(change, p.phases, pi),
        ),
      );
      ph.drinks.forEach((d, di) => {
        const r = row(el("span", "lab-label", `Bebida ${di + 1}:`));
        for (const c of p.cues)
          r.append(
            check(
              c.label,
              () => d.cues.includes(c.id),
              (v) =>
                change(
                  () =>
                    (d.cues = v
                      ? [...d.cues, c.id]
                      : d.cues.filter((x) => x !== c.id)),
                ),
            ),
          );
        r.append(
          num(
            "Duración (min)",
            () => d.durationS,
            (v) => change(() => (d.durationS = v)),
            { min: 0.1, scale: 1 / 60 },
          ),
          ...(di > 0
            ? [
                num(
                  "Espera antes (min)",
                  () => d.gapBeforeS ?? ph.gapS ?? 0,
                  (v) => change(() => (d.gapBeforeS = v)),
                  { min: 0, scale: 1 / 60, hint: "Tiempo en la jaula entre la bebida anterior y esta." },
                ),
              ]
            : []),
        );
        if (ph.drinks.length > 1)
          r.append(
            button(
              "Quitar",
              () => change(() => ph.drinks.splice(di, 1), true),
              "danger small",
            ),
          );
        wrap.append(r);
      });
      wrap.append(
        button(
          "+ Añadir bebida",
          () =>
            change(() => ph.drinks.push({ cues: [], durationS: 600 }), true),
          "small",
        ),
      );
      return wrap;
    },
    () => clone(p.phases.at(-1)!),
  );
}

function renameCue(p: DrinkProtocol, c: DrinkCueDef, id: string): void {
  if (!id || p.cues.some((x) => x !== c && x.id === id)) return;
  for (const ph of p.phases)
    for (const d of ph.drinks)
      d.cues = d.cues.map((x) => (x === c.id ? id : x));
  c.id = id;
}

// ----- Pigeon: delayed matching to sample -----

export function dmtsEditor(
  box: HTMLElement,
  p: DmtsProtocol,
  change: Change,
): void {
  const k = p.params;
  box.append(
    el("h4", undefined, "La paloma"),
    row(
      num(
        "Memoria inicial",
        () => k.memoryBase,
        (v) => change(() => (k.memoryBase = v)),
        {
          min: 0,
          step: 0.1,
          hint: "Qué tan bien recuerda la muestra justo al apagarse (d′ con un picotazo).",
        },
      ),
      num(
        "Ganancia por picotazo",
        () => k.memoryGain,
        (v) => change(() => (k.memoryGain = v)),
        {
          min: 0,
          step: 0.05,
          hint: "Más picotazos a la muestra, mejor recuerdo.",
        },
      ),
      num(
        "Olvido: constante de tiempo (s)",
        () => k.decayS,
        (v) => change(() => (k.decayS = v)),
        { min: 0.1, step: 0.5 },
      ),
      num(
        "Interferencia del ensayo anterior (s)",
        () => k.interferenceDecayS,
        (v) => change(() => (k.interferenceDecayS = v)),
        { min: 0.1, step: 1 },
      ),
    ),
  );
  phaseList(
    box,
    change,
    p.phases,
    (ph: DmtsPhaseDef, pi) =>
      row(
        text(
          "Fase",
          () => ph.name,
          (v) => change(() => (ph.name = v)),
          18,
        ),
        text(
          "Demoras (s, separadas por comas)",
          () => ph.delaysS.join(", "),
          (v) =>
            change(() => {
              const list = v
                .split(/[,;\s]+/)
                .map((x) => Number.parseFloat(x.replace(",", ".")))
                .filter((x) => Number.isFinite(x) && x >= 0);
              if (list.length > 0) ph.delaysS = list;
            }),
          16,
        ),
        num(
          "Ensayos por demora",
          () => ph.trialsPerDelay,
          (v) => change(() => (ph.trialsPerDelay = Math.max(1, Math.round(v)))),
          { min: 1, step: 1 },
        ),
        num(
          "Picotazos a la muestra",
          () => ph.samplePecks,
          (v) => change(() => (ph.samplePecks = Math.max(1, Math.round(v)))),
          { min: 1, step: 1 },
        ),
        num(
          "Intervalo entre ensayos (s)",
          () => ph.itiS,
          (v) => change(() => (ph.itiS = v)),
          { min: 0 },
        ),
        ...phaseButtons(change, p.phases, pi),
      ),
    () => clone(p.phases.at(-1)!),
  );
}

// ----- Habituation and sensitization (dual-process theory) -----

export function habituationEditor(
  box: HTMLElement,
  p: HabituationProtocol,
  change: Change,
): void {
  box.append(el("h4", undefined, "Estímulos"));
  p.stimuli.forEach((st: HabituationStimulusDef, si) => {
    const r = row(
      text(
        "Letra",
        () => st.id,
        (v) => change(() => renameHabStimulus(p, st, v.trim().toUpperCase())),
        3,
      ),
      text(
        "Nombre",
        () => st.label,
        (v) => change(() => (st.label = v)),
        12,
      ),
      select<HabituationStimulusDef["kind"]>(
        "Tipo",
        [
          ["noise", "Ruido"],
          ["tone", "Tono"],
          ["light", "Luz"],
        ],
        () => st.kind,
        (v) => change(() => (st.kind = v)),
      ),
      num(
        "Intensidad (1 = moderada)",
        () => st.intensity,
        (v) => change(() => (st.intensity = v)),
        {
          min: 0.1,
          max: 3,
          step: 0.1,
          hint: "Por encima de 1 el estímulo también sensibiliza (activa a la rata) y la habituación es más lenta.",
        },
      ),
      select<HabituationStimulusDef["response"]>(
        "Respuesta",
        [
          ["startle", "Sobresalto"],
          ["orient", "Orientación"],
        ],
        () => st.response,
        (v) => change(() => (st.response = v)),
      ),
    );
    if (p.stimuli.length > 1)
      r.append(
        button(
          "Quitar",
          () =>
            change(() => {
              p.stimuli.splice(si, 1);
              const first = p.stimuli[0]!.id;
              for (const ph of p.phases) if (ph.stimulus === st.id) ph.stimulus = first;
            }, true),
          "danger small",
        ),
      );
    box.append(r);
  });
  box.append(
    button(
      "+ Añadir estímulo",
      () =>
        change(() => {
          const id =
            ["N", "T", "L", "F", "A", "B"].find(
              (x) => !p.stimuli.some((st) => st.id === x),
            ) ?? `E${p.stimuli.length}`;
          p.stimuli.push({ id, label: "Tono", kind: "tone", intensity: 1, response: "startle" });
        }, true),
      "small",
    ),
  );
  const k = p.params;
  box.append(
    el("h4", undefined, "La rata (teoría de los dos procesos)"),
    row(
      num(
        "Respuesta inicial (0-1)",
        () => k.baseResponse,
        (v) => change(() => (k.baseResponse = v)),
        { min: 0, max: 1, step: 0.05, hint: "Probabilidad de responder a un estímulo moderado la primera vez." },
      ),
      num(
        "Habituación a corto plazo: tasa",
        () => k.shortTermRate,
        (v) => change(() => (k.shortTermRate = v)),
        { min: 0, max: 1, step: 0.05, hint: "Cuánto baja la respuesta con cada presentación seguida." },
      ),
      num(
        "Corto plazo: se borra en (s)",
        () => k.shortTermDecayS,
        (v) => change(() => (k.shortTermDecayS = v)),
        { min: 1, step: 1, hint: "Tiempo que tarda en desvanecerse la habituación a corto plazo: con descansos más largos que esto hay recuperación espontánea." },
      ),
    ),
    row(
      num(
        "Habituación a largo plazo: tasa",
        () => k.longTermRate,
        (v) => change(() => (k.longTermRate = v)),
        { min: 0, max: 1, step: 0.005, hint: "Cuánto se acumula, en cada presentación, la habituación que dura de un día a otro." },
      ),
      num(
        "Largo plazo: se olvida en (días)",
        () => k.longTermForgetDays,
        (v) => change(() => (k.longTermForgetDays = v)),
        { min: 0.1, step: 0.5 },
      ),
    ),
    row(
      num(
        "Sensibilización: tasa",
        () => k.sensitizationRate,
        (v) => change(() => (k.sensitizationRate = v)),
        { min: 0, max: 1, step: 0.05, hint: "Cuánto activa a la rata un estímulo intenso." },
      ),
      num(
        "Sensibilización: se apaga en (s)",
        () => k.sensitizationDecayS,
        (v) => change(() => (k.sensitizationDecayS = v)),
        { min: 1, step: 5 },
      ),
      num(
        "Sensibilización: peso en la respuesta",
        () => k.sensitizationGain,
        (v) => change(() => (k.sensitizationGain = v)),
        { min: 0, max: 2, step: 0.05 },
      ),
      num(
        "Presentaciones por bloque (gráfica)",
        () => p.blockSize,
        (v) => change(() => (p.blockSize = Math.max(1, Math.round(v)))),
        { min: 1, step: 1 },
      ),
    ),
  );
  phaseList(
    box,
    change,
    p.phases,
    (ph: HabituationPhaseDef, pi) =>
      row(
        text(
          "Fase",
          () => ph.name,
          (v) => change(() => (ph.name = v)),
          14,
        ),
        select<string>(
          "Estímulo",
          p.stimuli.map((st) => [st.id, st.label] as [string, string]),
          () => ph.stimulus,
          (v) => change(() => (ph.stimulus = v)),
        ),
        num(
          "Presentaciones",
          () => ph.count,
          (v) => change(() => (ph.count = Math.max(1, Math.round(v)))),
          { min: 1, step: 1 },
        ),
        num(
          "Intervalo entre presentaciones (s)",
          () => ph.isiS,
          (v) => change(() => (ph.isiS = v)),
          { min: 1, step: 1, hint: "Con intervalos cortos domina la habituación a corto plazo; con intervalos largos, la de largo plazo." },
        ),
        num(
          "Descanso antes (horas)",
          () => ph.restBeforeS ?? 0,
          (v) => change(() => (ph.restBeforeS = v > 0 ? v : undefined)),
          { min: 0, step: 1, scale: 1 / 3600, hint: "Tiempo fuera de la caja antes de esta fase: 1 = una hora, 24 = un día." },
        ),
        ...phaseButtons(change, p.phases, pi),
      ),
    () => clone(p.phases.at(-1)!),
  );
}

function renameHabStimulus(p: HabituationProtocol, st: HabituationStimulusDef, id: string): void {
  if (!id || p.stimuli.some((x) => x !== st && x.id === id)) return;
  for (const ph of p.phases) if (ph.stimulus === st.id) ph.stimulus = id;
  st.id = id;
}

// ----- Behavioral regulation: lever, feeder, bottle and wheel -----

export function regulationEditor(
  box: HTMLElement,
  p: RegulationProtocol,
  change: Change,
): void {
  const k = p.params;
  box.append(
    el("h4", undefined, "Punto de felicidad: % del tiempo en cada actividad con acceso libre"),
    row(
      ...REGULATION_ACTIVITIES.map((a, i) =>
        num(
          REGULATION_LABEL[a],
          () => (k.baseline[i] ?? 0) * 100,
          (v) => change(() => (k.baseline[i] = Math.max(0, v) / 100)),
          { min: 0, max: 100, step: 1, hint: a === "eat" ? "Con 0, el comedero queda vacío salvo que la comida sea la consecuencia de una contingencia." : "Lo que hace la rata cuando todo está libre (la línea base)." },
        ),
      ),
    ),
    row(
      ...REGULATION_ACTIVITIES.map((a, i) =>
        num(
          `Peso: ${REGULATION_LABEL[a].toLowerCase()}`,
          () => k.weights[i] ?? 1,
          (v) => change(() => (k.weights[i] = v)),
          { min: 0.1, step: 0.5, hint: "Cuánto le importa a la rata alejarse de su nivel en esta actividad (modelo de distancia mínima con pesos; 1 = todas iguales)." },
        ),
      ),
    ),
  );
  const acts = REGULATION_ACTIVITIES.map((a): [RegulationActivity, string] => [a, REGULATION_LABEL[a]]);
  phaseList(
    box,
    change,
    p.phases,
    (ph: RegulationPhaseDef, pi) => {
      const wrap = el("div");
      const c = ph.contingency;
      wrap.append(
        row(
          text("Sesión", () => ph.name, (v) => change(() => (ph.name = v)), 22),
          num("Duración (min)", () => ph.durationS, (v) => change(() => (ph.durationS = v)), { min: 1, scale: 1 / 60 }),
          check(
            "Con contingencia",
            () => c !== undefined,
            (v) => change(() => (ph.contingency = v ? { instrumental: "press", contingent: "drink", requirement: 1, amount: 5, mode: "access" } : undefined), true),
          ),
          ...phaseButtons(change, p.phases, pi),
        ),
      );
      if (c)
        wrap.append(
          row(
            select<RegulationActivity>("Actividad instrumental", acts, () => c.instrumental, (v) => change(() => (c.instrumental = v), true)),
            num(`Requisito (${REGULATION_UNIT_NAME[c.instrumental][1]})`, () => c.requirement, (v) => change(() => (c.requirement = v)), { min: 1, step: 1 }),
            select<RegulationActivity>("Actividad contingente", acts, () => c.contingent, (v) => change(() => {
              c.contingent = v;
              if (v !== "wheel") c.mode = "access";
            }, true)),
            num(`Cantidad (${REGULATION_UNIT_NAME[c.contingent][1]})`, () => c.amount, (v) => change(() => (c.amount = v)), { min: 1, step: 1 }),
            select<RegulationContingency["mode"]>(
              "Modo",
              c.contingent === "wheel"
                ? [["access", "Acceso: solo si la gana"], ["forced", "Obligada: la rueda motorizada la hace correr"]]
                : [["access", "Acceso: solo si la gana"]],
              () => c.mode,
              (v) => change(() => (c.mode = v)),
            ),
          ),
        );
      return wrap;
    },
    () => clone(p.phases.at(-1)!),
  );
}

// ----- Mazes: Tolman's multiple-T maze and plus maze -----

export function mazeEditor(box: HTMLElement, p: MazeProtocol, change: Change): void {
  const k = p.params;
  const plus = p.apparatus === "plus";
  box.append(
    el("h4", undefined, "Laberinto y rata"),
    row(
      select<MazeProtocol["apparatus"]>(
        "Laberinto",
        [
          ["multiT", "14 unidades en T (Tolman y Honzik)"],
          ["plus", "Cruz elevada (Tolman, Ritchie y Kalish)"],
          ["radial", "Radial (Olton)"],
          ["pool", "Piscina de Morris (laberinto de agua)"],
          ["runway", "Corredor doble (Amsel)"],
        ],
        () => p.apparatus,
        (v) =>
          change(() => {
            p.apparatus = v;
            const first: MazePhaseDef = v === "plus" ? { name: "Entrenamiento", trials: 48, rule: "place", goal: "G1", itiS: 10 } : v === "radial" ? { name: "Ensayos", trials: 10, itiS: 5 } : v === "pool" ? { name: "Entrenamiento", trials: 15, itiS: 20, start: "W", platform: "NE" } : v === "runway" ? { name: "Entrenamiento", trials: 96, itiS: 15, reward1Prob: 0.5, reward2: true } : { name: "Ensayos con comida", trials: 17, reward: true };
            p.phases = [first];
          }, true),
      ),
      num("Velocidad (laberintos/s)", () => k.speed, (v) => change(() => (k.speed = v)), { min: 0.01, max: 1, step: 0.01 }),
    ),
    p.apparatus === "runway"
      ? row(
          num("Aprendizaje de la comida", () => k.runwayRate, (v) => change(() => (k.runwayRate = v)), { min: 0, max: 1, step: 0.01, hint: "Qué tan rápido aprende a esperar comida en cada meta." }),
          num("Crecimiento del hábito de correr", () => k.habitRate, (v) => change(() => (k.habitRate = v)), { min: 0, max: 1, step: 0.01 }),
          num("Efecto de la frustración (pies/s)", () => k.frustrationGain, (v) => change(() => (k.frustrationGain = v)), { min: 0, step: 0.1, hint: "Cuánto más rápido corre por A2 si esperaba comida en la meta 1 y no la hubo. Con 0 no hay efecto de frustración." }),
          num("Velocidad mínima (pies/s)", () => k.minSpeed, (v) => change(() => (k.minSpeed = v)), { min: 0.1, step: 0.1 }),
          num("Velocidad máxima sin frustración (pies/s)", () => k.maxSpeed, (v) => change(() => (k.maxSpeed = v)), { min: 0.2, step: 0.1 }),
        )
      : p.apparatus === "pool"
      ? row(
          num("Aprendizaje de las claves de la sala", () => k.roomRate, (v) => change(() => (k.roomRate = v)), { min: 0, max: 1, step: 0.01, hint: "Cuánto aprende por ensayo dónde está la plataforma respecto a la sala." }),
          num("Aprendizaje del faro", () => k.beaconRate, (v) => change(() => (k.beaconRate = v)), { min: 0, max: 1, step: 0.01, hint: "Cuánto aprende por ensayo que el faro marca la plataforma. El faro y la sala comparten lo que hay que aprender: si uno ya lo sabe todo, el otro no aprende (bloqueo)." }),
          num("Velocidad de nado (radios de la piscina/s)", () => k.swimSpeed, (v) => change(() => (k.swimSpeed = v)), { min: 0.05, max: 1, step: 0.01 }),
          num("Deja de buscar un lugar vacío tras (s)", () => k.giveUpS, (v) => change(() => (k.giveUpS = v)), { min: 1, step: 1, hint: "Si llega a donde cree que está la plataforma y no la encuentra, busca ahí unos segundos y luego más lejos." }),
        )
      : p.apparatus === "radial"
      ? row(
          num("Brazos", () => k.arms, (v) => change(() => (k.arms = Math.max(3, Math.min(24, Math.round(v)))), true), { min: 3, max: 24, step: 1 }),
          num("Despistes (elecciones al azar)", () => k.slipRate, (v) => change(() => (k.slipRate = v)), { min: 0, max: 1, step: 0.01 }),
          num("Olvido de cada lugar por elección", () => k.itemLoss, (v) => change(() => (k.itemLoss = v)), { min: 0, max: 1, step: 0.01 }),
          num("Vida media de la memoria fuera del laberinto (min)", () => k.memoryHalfLifeS, (v) => change(() => (k.memoryHalfLifeS = v)), { min: 0.5, scale: 1 / 60, hint: "Con una pausa así de larga, la rata pierde la mitad de los lugares que tenía en la lista." }),
          check("Cambia a recordar lo que falta a mitad del ensayo", () => k.dualCode, (v) => change(() => (k.dualCode = v))),
        )
      : plus
      ? row(
          num("Aprendizaje de lugares", () => k.placeRate, (v) => change(() => (k.placeRate = v)), { min: 0, max: 1, step: 0.01, hint: "Cuánto aprende por ensayo sobre dónde estuvo la comida." }),
          num("Aprendizaje de giros", () => k.responseRate, (v) => change(() => (k.responseRate = v)), { min: 0, max: 1, step: 0.01, hint: "Cuánto aprende por ensayo sobre qué giro dio comida. Más bajo que el de lugares: según Tolman, a la rata le cuesta más aprender respuestas." }),
          num("Precisión de la elección", () => k.choiceBeta, (v) => change(() => (k.choiceBeta = v)), { min: 0.1, step: 0.5 }),
        )
      : row(
          num("Puntos de elección", () => k.units, (v) => change(() => (k.units = Math.max(2, Math.min(30, Math.round(v)))), true), { min: 2, max: 30, step: 1 }),
          num("Aprendizaje del laberinto", () => k.mapRate, (v) => change(() => (k.mapRate = v)), { min: 0, max: 1, step: 0.01, hint: "Cuánto aprende del camino correcto en cada recorrido, haya comida o no." }),
          num("Aprendizaje de la comida", () => k.incentiveRate, (v) => change(() => (k.incentiveRate = v)), { min: 0, max: 1, step: 0.05, hint: "Qué tan rápido aprende que hay comida en la meta (o que ya no la hay)." }),
          num("Motivación sin comida", () => k.baseMotivation, (v) => change(() => (k.baseMotivation = v)), { min: 0, max: 1, step: 0.05, hint: "Cuánto le importa llegar a la meta si no espera comida: con 0 recorre el laberinto al azar." }),
        ),
  );
  phaseList(
    box,
    change,
    p.phases,
    (ph: MazePhaseDef, pi) => {
      const wrap = el("div");
      const r = row(
        text("Fase", () => ph.name, (v) => change(() => (ph.name = v)), 18),
        num("Ensayos", () => ph.trials, (v) => change(() => (ph.trials = Math.max(1, Math.round(v)))), { min: 1, step: 1 }),
        num(p.apparatus === "pool" ? "Fuera de la piscina entre ensayos (s)" : p.apparatus === "runway" ? "Fuera del corredor entre ensayos (s)" : "Fuera del laberinto entre ensayos (s)", () => ph.itiS ?? 20, (v) => change(() => (ph.itiS = v)), { min: 0 }),
        ...phaseButtons(change, p.phases, pi),
      );
      wrap.append(r);
      if (plus) {
        const rr = row(
          select<"place" | "response">(
            "La comida sigue a",
            [
              ["place", "un lugar (siempre la misma meta)"],
              ["response", "una respuesta (siempre el mismo giro)"],
            ],
            () => ph.rule ?? "place",
            (v) =>
              change(() => {
                ph.rule = v;
                if (v === "place") ph.goal ??= "G1";
                else ph.turn ??= "left";
              }, true),
          ),
        );
        if ((ph.rule ?? "place") === "place")
          rr.append(select<"G1" | "G2">("Meta con comida", [["G1", "G1 (oeste)"], ["G2", "G2 (este)"]], () => ph.goal ?? "G1", (v) => change(() => (ph.goal = v))));
        else rr.append(select<"left" | "right">("Giro con comida", [["left", "a la izquierda"], ["right", "a la derecha"]], () => ph.turn ?? "left", (v) => change(() => (ph.turn = v))));
        wrap.append(rr);
      } else if (p.apparatus === "runway") {
        wrap.append(
          row(
            num("Comida en la meta 1 (% de ensayos)", () => (ph.reward1Prob ?? 0) * 100, (v) => change(() => (ph.reward1Prob = Math.max(0, Math.min(100, v)) / 100)), { min: 0, max: 100, step: 5 }),
            check("Comida en la meta 2", () => ph.reward2 ?? true, (v) => change(() => (ph.reward2 = v))),
          ),
        );
      } else if (p.apparatus === "pool") {
        wrap.append(
          row(
            select<NonNullable<MazePhaseDef["start"]>>(
              "Sale de",
              [
                ["W", "el oeste"],
                ["N", "el norte"],
                ["E", "el este"],
                ["S", "el sur"],
                ["random", "un punto al azar"],
                ["novel", "un punto donde nunca salió"],
              ],
              () => ph.start ?? "random",
              (v) => change(() => (ph.start = v)),
            ),
            select<NonNullable<MazePhaseDef["platform"]>>(
              "Plataforma",
              [
                ["NE", "noreste"],
                ["NW", "noroeste"],
                ["SE", "sureste"],
                ["SW", "suroeste"],
                ["none", "ninguna (prueba)"],
              ],
              () => ph.platform ?? "NE",
              (v) =>
                change(() => {
                  ph.platform = v;
                  if (v === "none") ph.beacon = false;
                }, true),
            ),
            check("Faro junto a la plataforma", () => ph.beacon ?? false, (v) => change(() => (ph.beacon = v && ph.platform !== "none"))),
            check("Sala a la vista (sin cortina)", () => ph.room ?? true, (v) => change(() => (ph.room = v))),
            num("Nado máximo (s)", () => ph.swimS ?? 60, (v) => change(() => (ph.swimS = Math.max(5, v))), { min: 5, step: 5 }),
          ),
        );
      } else if (p.apparatus === "radial") {
        const rr = row(
          check("Pausa a mitad del ensayo", () => ph.pauseAfter !== undefined, (v) => change(() => {
            if (v) {
              ph.pauseAfter = Math.min(4, k.arms - 1);
              ph.pauseS ??= 60;
            } else {
              delete ph.pauseAfter;
              delete ph.pauseS;
              delete ph.cueChange;
            }
          }, true)),
        );
        if (ph.pauseAfter !== undefined)
          rr.append(
            num("Tras la elección", () => ph.pauseAfter ?? 4, (v) => change(() => (ph.pauseAfter = Math.max(1, Math.min(k.arms - 1, Math.round(v))))), { min: 1, step: 1 }),
            num("Duración de la pausa (min)", () => ph.pauseS ?? 60, (v) => change(() => (ph.pauseS = v)), { min: 0, scale: 1 / 60 }),
            select<"none" | "rotate" | "transpose">(
              "Mientras, los objetos de fuera",
              [
                ["none", "no cambian"],
                ["rotate", "giran 180° (rotación)"],
                ["transpose", "se mezclan (transposición)"],
              ],
              () => ph.cueChange ?? "none",
              (v) => change(() => (ph.cueChange = v)),
            ),
          );
        wrap.append(rr);
      } else wrap.append(row(check("Comida en la meta", () => ph.reward ?? false, (v) => change(() => (ph.reward = v)))));
      return wrap;
    },
    (): MazePhaseDef => (p.apparatus === "runway" ? { name: `Fase ${p.phases.length + 1}`, trials: 8, itiS: 15, reward1Prob: 0, reward2: true } : p.apparatus === "pool" ? { name: `Fase ${p.phases.length + 1}`, trials: 1, itiS: 5, start: "novel", platform: "NE" } : p.apparatus === "radial" ? { name: `Fase ${p.phases.length + 1}`, trials: 5, itiS: 5 } : plus ? { name: `Fase ${p.phases.length + 1}`, trials: 24, rule: "place", goal: "G1", itiS: 10 } : { name: `Fase ${p.phases.length + 1}`, trials: 7, reward: true }),
  );
}
