/**
 * CSV export of session results, in the format Spanish-locale spreadsheets
 * (Excel, LibreOffice, Google Sheets) open directly: ';' as separator and a
 * decimal comma. Pure functions, so the export is tested like the engine.
 */
import { CONTEXT_CUE } from './protocol';
import type { TrialRecord } from './pavlovianSession';
import type { MinuteRecord } from './operantSession';
import type { ChoiceMinute } from './choiceSession';
import type { DelayChoiceTrial } from './delayChoiceSession';
import type { AversiveMinute, AversiveTrial } from './avoidanceSession';
import { PERIODIC_ACTIVITIES, type PeriodicMinute } from './periodicSession';
import { REGULATION_UNIT_S, type RegulationRecord } from './regulationSession';
import type { MazeTrial } from './mazeSession';
import type { TimingTrial } from './timingSession';
import type { PitTrial } from './pitSession';
import type { EconomyDay } from './economySession';
import type { DrinkRecord } from './drinkSession';
import type { KeyComponentRecord } from './generalizationSession';
import type { DmtsTrial } from './dmtsSession';
import { CATEGORY_NAMES, type CategoryTrial } from './categorySession';
import type { HabituationTrial } from './habituationSession';
import { SHAPING_CLASSES, type ShapingMinute } from './shapingSession';

export type Cell = string | number | boolean | null | undefined;

/** A table: column names and rows keyed by column name. */
export interface DataTable {
  columns: string[];
  rows: Record<string, Cell>[];
}

const round = (x: number, digits = 4) => Number(x.toFixed(digits));

function formatCell(v: Cell): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'sí' : 'no';
  if (typeof v === 'number') return Number.isFinite(v) ? String(round(v)).replace('.', ',') : '';
  // A text starting with = + - @ (or a tab/CR) would run as a formula in a
  // spreadsheet; names can come from a shared file, so neutralise it with a quote.
  const text = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(table: DataTable): string {
  const lines = [table.columns.map(formatCell).join(';')];
  for (const row of table.rows) lines.push(table.columns.map((c) => formatCell(row[c])).join(';'));
  // BOM so Excel recognises UTF-8 (accents, Greek letters).
  return `﻿${lines.join('\r\n')}\r\n`;
}

/**
 * Stack the tables of several groups into one, adding a "grupo" column and the
 * union of columns. With several subjects per group there is one table per
 * animal, and an "animal" column (1, 2, 3…) tells them apart.
 */
export function mergeGroupTables(groups: { name: string; animal?: number; table: DataTable }[]): DataTable {
  const several = groups.some((g) => g.animal !== undefined);
  const columns = several ? ['grupo', 'animal'] : ['grupo'];
  for (const g of groups) for (const c of g.table.columns) if (!columns.includes(c)) columns.push(c);
  const rows = groups.flatMap((g) => g.table.rows.map((r) => ({ grupo: g.name, ...(several ? { animal: g.animal } : {}), ...r })));
  return { columns, rows };
}

const cueName = (id: string) => (id === CONTEXT_CUE ? 'contexto' : id);

/** One row per Pavlovian trial: what was presented and the associative strengths after it. */
export function trialsTable(records: readonly TrialRecord[]): DataTable {
  const cueIds: string[] = [];
  for (const r of records) for (const id of Object.keys(r.strengths)) if (!cueIds.includes(id)) cueIds.push(id);
  const vCols = cueIds.map((id) => `V(${cueName(id)})`);
  const eCols = records.some((r) => r.excitation) ? cueIds.filter((id) => id !== CONTEXT_CUE).map((id) => `E(${id})`) : [];
  const severalBoxes = records.some((r) => r.box !== records[0]?.box);
  const columns = ['ensayo', 'fase', ...(severalBoxes ? ['caja'] : []), 'ensayo_en_fase', 'tipo', 'EI', 'tiempo_s', 'prediccion', ...vCols, ...eCols];
  const hasBehavior = records.some((r) => r.csFreezingPct !== undefined);
  const hasBaseline = records.some((r) => r.csPresses !== undefined);
  if (hasBehavior) columns.push('congelamiento_pct');
  if (hasBaseline) columns.push('presiones_pre_EC', 'presiones_EC', 'razon_supresion');
  if (records.some((r) => r.csEntries !== undefined)) columns.push('entradas_comedero_pre_EC', 'entradas_comedero_EC');
  if (records.some((r) => r.csCrossings !== undefined)) columns.push('duracion_EC_s', 'recorridos_pre_EC', 'recorridos_EC');
  if (records.some((r) => r.csPecks !== undefined)) columns.push('picotazos_pre_EC', 'picotazos_EC', 'junto_tecla_pre_EC_pct', 'junto_tecla_EC_pct');
  if (records.some((r) => r.pawLickLatencyS !== undefined)) columns.push('latencia_lamer_s');
  const parts = Math.max(0, ...records.map((r) => r.csPartRatios?.length ?? 0));
  const partCols = Array.from({ length: parts }, (_, k) => `supresion_quinto_${k + 1}`);
  columns.push(...partCols);
  const rows = records.map((r) => {
    const row: Record<string, Cell> = {
      ensayo: r.trial,
      fase: r.phaseName,
      caja: r.box,
      ensayo_en_fase: r.trialInPhase,
      tipo: r.label,
      EI: r.us,
      tiempo_s: r.timeS,
      prediccion: r.prediction,
      congelamiento_pct: r.csFreezingPct,
      presiones_pre_EC: r.preCsPresses,
      presiones_EC: r.csPresses,
      razon_supresion: r.suppressionRatio,
      entradas_comedero_pre_EC: r.preCsEntries,
      entradas_comedero_EC: r.csEntries,
      duracion_EC_s: r.csDurationS,
      recorridos_pre_EC: r.preCsCrossings,
      recorridos_EC: r.csCrossings,
      picotazos_pre_EC: r.preCsPecks,
      picotazos_EC: r.csPecks,
      junto_tecla_pre_EC_pct: r.preCsNearKeyPct,
      junto_tecla_EC_pct: r.csNearKeyPct,
      latencia_lamer_s: r.pawLickLatencyS,
    };
    cueIds.forEach((id, i) => (row[vCols[i] as string] = r.strengths[id]));
    partCols.forEach((c, k) => (row[c] = r.csPartRatios?.[k] ?? null));
    for (const c of eCols) row[c] = r.excitation?.[c.slice(2, -1)];
    return row;
  });
  return { columns, rows };
}

/** One row per minute of an operant session. */
export function operantMinutesTable(minutes: readonly MinuteRecord[]): DataTable {
  const multiple = minutes.some((m) => m.component !== undefined);
  const columns = ['minuto', 'fase', 'respuestas', 'reforzadores', 'fuerza'];
  if (multiple) columns.push('componente', 'estimulo');
  const punished = minutes.some((m) => m.shocks !== undefined);
  if (punished) columns.push('choques');
  const links = Math.max(0, ...minutes.map((m) => m.linkPresses?.length ?? 0));
  for (let i = 1; i <= links; i++) columns.push(`presiones_eslabon_${i}`, `segundos_eslabon_${i}`);
  const rows = minutes.map((m) => {
    const row: Record<string, string | number | undefined> = {
      minuto: m.minute,
      fase: m.phaseName,
      respuestas: m.presses,
      reforzadores: m.reinforcers,
      fuerza: m.strength,
      componente: m.component === undefined ? undefined : m.component + 1,
      estimulo: m.component === undefined ? undefined : (m.stimulus ?? 'ninguno'),
      choques: m.shocks,
    };
    for (let i = 0; i < links; i++) {
      row[`presiones_eslabon_${i + 1}`] = m.linkPresses?.[i];
      row[`segundos_eslabon_${i + 1}`] = m.linkSeconds?.[i];
    }
    return row;
  });
  return { columns, rows };
}

const SHAPING_COLUMN: Record<(typeof SHAPING_CLASSES)[number], string> = {
  far: 'lejos',
  near: 'cerca',
  sniff: 'olfatea',
  rear: 'erguida',
  touch: 'toca',
  press: 'presiona',
};

/** One row per minute of shaping, with the bouts of each response class. */
export function shapingMinutesTable(minutes: readonly ShapingMinute[]): DataTable {
  const classCols = SHAPING_CLASSES.map((c) => `episodios_${SHAPING_COLUMN[c]}`);
  const columns = ['minuto', 'presiones', 'reforzadores', ...classCols];
  const rows = minutes.map((m) => {
    const row: Record<string, Cell> = { minuto: m.minute, presiones: m.presses, reforzadores: m.reinforcers };
    classCols.forEach((c, i) => (row[c] = m.bouts[i] ?? 0));
    return row;
  });
  return { columns, rows };
}

/** One row per minute of a choice session, with presses and reinforcers on each lever. */
export function choiceMinutesTable(minutes: readonly ChoiceMinute[]): DataTable {
  const columns = ['minuto', 'fase', 'presiones_izq', 'presiones_der', 'reforzadores_izq', 'reforzadores_der'];
  if (minutes.some((m) => m.shocks !== undefined)) columns.push('choques');
  if (minutes.some((m) => m.stimulus !== undefined)) columns.push('estimulo');
  const rows = minutes.map((m) => ({
    estimulo: m.stimulus,
    minuto: m.minute,
    fase: m.phaseName,
    presiones_izq: m.pressesBySide[0],
    presiones_der: m.pressesBySide[1],
    reforzadores_izq: m.reinforcersBySide[0],
    reforzadores_der: m.reinforcersBySide[1],
    choques: m.shocks,
  }));
  return { columns, rows };
}

/** One row per self-control trial: which lever, forced or free, and the learned values. */
export function delayChoiceTrialsTable(trials: readonly DelayChoiceTrial[]): DataTable {
  const columns = ['ensayo', 'fase', 'forzado', 'eleccion', 'latencia_s', 'valor_izq', 'valor_der'];
  const rows = trials.map((t) => ({
    ensayo: t.trial,
    fase: t.phaseName,
    forzado: t.forced ? 'sí' : 'no',
    eleccion: t.choice === 0 ? 'izquierda' : 'derecha',
    latencia_s: t.latencyS,
    valor_izq: t.values[0],
    valor_der: t.values[1],
  }));
  return { columns, rows };
}

const OUTCOME_LABEL: Record<AversiveTrial['outcome'], string> = {
  avoid: 'evita',
  warned: 'responde durante el aviso (choque inevitable)',
  escape: 'escapa',
  fail: 'no responde',
  inescapable: 'inescapable',
  pavlovian: 'ensayo pavloviano',
  probe: 'prueba del estímulo',
};

/** One row per shock trial of an avoidance/escape session. */
export function aversiveTrialsTable(trials: readonly AversiveTrial[]): DataTable {
  // Transfer experiments (fig. 9.15) add the cues and the press rates around each of them.
  const transfer = trials.some((t) => t.cues);
  const columns = ['ensayo', 'fase', 'resultado', 'latencia_s', 'miedo_aviso', 'control', 'fuerza', ...(transfer ? ['estimulos', 'presiones_min_ec', 'presiones_min_antes'] : [])];
  const rows = trials.map((t) => ({
    ensayo: t.trial,
    fase: t.phaseName,
    resultado: OUTCOME_LABEL[t.outcome],
    latencia_s: t.latencyS ?? undefined,
    miedo_aviso: t.fearCs,
    control: t.control,
    fuerza: t.strength,
    ...(transfer ? { estimulos: (t.cues ?? []).map((c) => (c === 'T' ? 'tono' : 'luz')).join(' + '), presiones_min_ec: t.rateCs, presiones_min_antes: t.ratePre } : {}),
  }));
  return { columns, rows };
}

/** One row per minute of an avoidance session (presses and shocks). */
export function aversiveMinutesTable(minutes: readonly AversiveMinute[]): DataTable {
  const columns = ['minuto', 'fase', 'respuestas', 'choques', 'congelada_s'];
  const rows = minutes.map((m) => ({ minuto: m.minute, fase: m.phaseName, respuestas: m.presses, choques: m.shocks, congelada_s: m.freezeS }));
  return { columns, rows };
}

const PERIODIC_COLUMN: Record<(typeof PERIODIC_ACTIVITIES)[number], string> = {
  drink: 'segundos_bebiendo',
  wheel: 'segundos_rueda',
  feeder: 'segundos_comedero',
  explore: 'segundos_otras',
};

/** One row per minute of a periodic-food session: pellets and seconds in each activity. */
export function periodicMinutesTable(minutes: readonly PeriodicMinute[]): DataTable {
  const columns = ['minuto', 'fase', 'bolitas', ...PERIODIC_ACTIVITIES.map((a) => PERIODIC_COLUMN[a])];
  const rows = minutes.map((m) => {
    const row: Record<string, Cell> = { minuto: m.minute, fase: m.phaseName, bolitas: m.pellets };
    PERIODIC_ACTIVITIES.forEach((a, i) => (row[PERIODIC_COLUMN[a]] = m.seconds[i]));
    return row;
  });
  return { columns, rows };
}

/** One row per drink: what was in the water and how much the rat licked. */
export function drinkRecordsTable(records: readonly DrinkRecord[], label: (id: string) => string = (id) => id): DataTable {
  const columns = ['bebida', 'fase', 'ensayo_en_fase', 'agua', 'lametones', 'lametones_por_min', 'aversion_V', 'consecuencia', 'reloj_h'];
  const rows = records.map((r) => ({
    bebida: r.trial,
    fase: r.phaseName,
    ensayo_en_fase: r.trialInPhase,
    agua: r.cues.length ? r.cues.map(label).join(' + ') : 'agua sola',
    lametones: r.licks,
    lametones_por_min: r.licksPerMin,
    aversion_V: r.aversion,
    consecuencia: r.outcome === 'illness' ? 'malestar' : r.outcome === 'shock' ? 'choque' : '',
    reloj_h: r.clockS / 3600,
  }));
  return { columns, rows };
}

/** One row per delayed matching-to-sample trial. */
export function dmtsTrialsTable(records: readonly DmtsTrial[]): DataTable {
  const columns = ['ensayo', 'fase', 'muestra', 'igual_que_anterior', 'picotazos_muestra', 'demora_s', 'iee_s', 'p_acierto', 'acierto'];
  const rows = records.map((r) => ({
    ensayo: r.trial,
    fase: r.phaseName,
    muestra: r.sample === 'red' ? 'roja' : 'verde',
    igual_que_anterior: r.sameAsPrevious,
    picotazos_muestra: r.samplePecks,
    demora_s: r.delayS,
    iee_s: r.itiS,
    p_acierto: r.pCorrect,
    acierto: r.correct,
  }));
  return { columns, rows };
}

/** One row per categorization trial. */
export function categoryTrialsTable(records: readonly CategoryTrial[]): DataTable {
  const columns = ['ensayo', 'fase', 'sesion', 'categoria', 'imagen', 'imagen_nueva', 'prueba', 'tecla_elegida', 'acierto', 'p_acierto'];
  const rows = records.map((r) => ({
    ensayo: r.trial,
    fase: r.phaseName,
    sesion: r.session,
    categoria: CATEGORY_NAMES[r.category] ?? '',
    imagen: r.picture,
    imagen_nueva: r.isNew,
    prueba: r.test,
    tecla_elegida: CATEGORY_NAMES[r.chosen] ?? '',
    acierto: r.correct,
    p_acierto: r.pCorrect,
  }));
  return { columns, rows };
}

/** One row per key component of a pigeon generalization experiment. */
export function keyComponentsTable(records: readonly KeyComponentRecord[], unit: string): DataTable {
  const choice = records.some((r) => r.versus !== undefined);
  const columns = ['componente', 'fase', 'estimulo', `valor_${unit}`, 'reforzado', 'prueba', 'picotazos', 'duracion_s', 'picotazos_por_min', 'reforzadores', 'V', ...(choice ? ['frente_a', 'V_frente_a', 'eligio'] : [])];
  const rows = records.map((r) => ({
    componente: r.component,
    fase: r.phaseName,
    estimulo: r.label,
    [`valor_${unit}`]: r.value,
    reforzado: r.reinforced,
    prueba: r.test,
    picotazos: r.pecks,
    duracion_s: r.durationS,
    picotazos_por_min: (60 * r.pecks) / r.durationS,
    reforzadores: r.reinforcers,
    V: r.strength,
    ...(choice ? { frente_a: r.versusLabel ?? '', V_frente_a: r.versusStrength ?? null, eligio: r.chosenLabel ?? '' } : {}),
  }));
  return { columns, rows };
}

/** One row per day of a two-commodity economy. */
/** Behavioral regulation: one row per session, with what the rat did and the model's targets. */
export function regulationSessionsTable(records: readonly RegulationRecord[]): DataTable {
  const columns = ['sesion', 'fase', 'presiones', 'bolitas', 'bebiendo_s', 'rueda_s', 'objetivo_presiones', 'objetivo_bolitas', 'objetivo_bebiendo_s', 'objetivo_rueda_s'];
  const rows = records.map((r) => ({
    sesion: r.session,
    fase: r.phaseName,
    presiones: r.units[0] ?? 0,
    bolitas: r.units[1] ?? 0,
    bebiendo_s: r.seconds[2] ?? 0,
    rueda_s: r.seconds[3] ?? 0,
    objetivo_presiones: (r.target[0] ?? 0) / REGULATION_UNIT_S.press,
    objetivo_bolitas: (r.target[1] ?? 0) / REGULATION_UNIT_S.eat,
    objetivo_bebiendo_s: r.target[2] ?? 0,
    objetivo_rueda_s: r.target[3] ?? 0,
  }));
  return { columns, rows };
}

export function economyDaysTable(days: readonly EconomyDay[]): DataTable {
  const columns = ['dia', 'fase', 'precio_A', 'precio_B', 'consumo_A', 'consumo_B', 'presiones_A', 'presiones_B', 'objetivo_A', 'objetivo_B'];
  const rows = days.map((d) => ({
    dia: d.day,
    fase: d.phaseName,
    precio_A: d.prices[0],
    precio_B: d.prices[1],
    consumo_A: d.units[0],
    consumo_B: d.units[1],
    presiones_A: d.presses[0],
    presiones_B: d.presses[1],
    objetivo_A: d.target[0],
    objetivo_B: d.target[1],
  }));
  return { columns, rows };
}

const PIT_RELATION = { same: 'mismo_resultado', different: 'otro_resultado', general: 'general' } as const;

/** One row per cue presentation of a PIT test: presses on each lever before and during the cue. */
export function pitTrialsTable(trials: readonly PitTrial[]): DataTable {
  const columns = ['ensayo', 'fase', 'estimulo', 'relacion_izq', 'relacion_der', 'duracion_s', 'izq_pre_EC', 'der_pre_EC', 'izq_EC', 'der_EC', 'tiempo_s'];
  const rows = trials.map((t) => ({
    ensayo: t.trial,
    fase: t.phaseName,
    estimulo: t.cue,
    relacion_izq: PIT_RELATION[t.relation[0]],
    relacion_der: PIT_RELATION[t.relation[1]],
    duracion_s: t.durationS,
    izq_pre_EC: t.preCs[0],
    der_pre_EC: t.preCs[1],
    izq_EC: t.cs[0],
    der_EC: t.cs[1],
    tiempo_s: t.timeS,
  }));
  return { columns, rows };
}

/** One row per time bin of a peak trial, or per bisection trial. */
export function timingTrialsTable(trials: readonly TimingTrial[]): DataTable {
  const peak = trials.some((t) => t.task === 'peak');
  const bisection = trials.some((t) => t.task === 'bisection');
  const columns = ['ensayo', 'fase', 'tarea', 'reforzado'];
  if (peak) columns.push('intervalo_s', 'ensayo_vacio', 'tiempo_s', 'proporcion_intervalo', 'ancho_bin_s', 'respuestas');
  if (bisection) columns.push('duracion_s', 'eleccion', 'correcta', 'prueba');
  const rows: Record<string, Cell>[] = [];
  for (const t of trials) {
    const base: Record<string, Cell> = { ensayo: t.trial, fase: t.phaseName, tarea: t.task === 'peak' ? 'pico' : 'biseccion', reforzado: t.reinforced ? 1 : 0 };
    if (t.task === 'peak') {
      const binS = t.binS ?? 1;
      (t.bins ?? []).forEach((n, b) =>
        rows.push({
          ...base,
          intervalo_s: t.intervalS,
          ensayo_vacio: t.probe ? 1 : 0,
          tiempo_s: (b + 0.5) * binS,
          proporcion_intervalo: ((b + 0.5) * binS) / (t.intervalS ?? 1),
          ancho_bin_s: binS,
          respuestas: n,
        }),
      );
    } else {
      rows.push({ ...base, duracion_s: t.durationS, eleccion: t.choseLong ? 'larga' : 'corta', correcta: t.correct === undefined ? undefined : t.correct ? 1 : 0, prueba: t.test ? 1 : 0 });
    }
  }
  return { columns, rows };
}

/** One row per presentation of a habituation session. */
export function habituationTrialsTable(trials: readonly HabituationTrial[]): DataTable {
  const columns = ['ensayo', 'fase', 'ensayo_fase', 'bloque', 'estimulo', 'responde', 'probabilidad', 'habituacion_corto_plazo', 'habituacion_largo_plazo', 'sensibilizacion', 'tiempo_s'];
  const rows = trials.map((t) => ({
    ensayo: t.trial,
    fase: t.phaseName,
    ensayo_fase: t.trialInPhase,
    bloque: t.block,
    estimulo: t.stimulus,
    responde: t.responded ? 1 : 0,
    probabilidad: t.probability,
    habituacion_corto_plazo: t.shortTerm,
    habituacion_largo_plazo: t.longTerm,
    sensibilizacion: t.arousal,
    tiempo_s: t.timeS,
  }));
  return { columns, rows };
}

const GOAL_LABEL = { G1: 'G1 (oeste)', G2: 'G2 (este)' } as const;

/** Mazes: one row per trial. */
/** Radial maze: repeated arms after the first k choices of a trial. */
export function errorsAfter(arms: readonly number[], k: number): number {
  const seen = new Set(arms.slice(0, k));
  let e = 0;
  for (const a of arms.slice(k)) {
    if (seen.has(a)) e++;
    seen.add(a);
  }
  return e;
}

const CUE_CHANGE_LABEL = { none: 'ninguno', rotate: 'rotación', transpose: 'transposición' } as const;

export function mazeTrialsTable(trials: readonly MazeTrial[]): DataTable {
  if (trials.some((t) => t.speed2 !== undefined)) {
    const columns = ['ensayo', 'fase', 'comida_a1', 'comida_a2', 'velocidad_a1', 'velocidad_a2', 'frustracion', 'tiempo_s'];
    const rows = trials.map((t) => ({
      ensayo: t.trial,
      fase: t.phaseName,
      comida_a1: t.food1 ? 'sí' : 'no',
      comida_a2: t.food2 ? 'sí' : 'no',
      velocidad_a1: t.speed1,
      velocidad_a2: t.speed2,
      frustracion: t.frustration,
      tiempo_s: Math.round(t.timeS * 10) / 10,
    }));
    return { columns, rows };
  }
  if (trials.some((t) => t.latencyS !== undefined)) {
    const columns = ['ensayo', 'fase', 'salida', 'plataforma', 'faro', 'claves_sala', 'encontro', 'latencia_s', 'cuadrante_entrenado', 'tiempo_cuadrante_s', 'recorrido'];
    const rows = trials.map((t) => ({
      ensayo: t.trial,
      fase: t.phaseName,
      salida: t.poolStart,
      plataforma: t.platform === 'none' ? 'sin plataforma' : t.platform,
      faro: t.beacon ? 'sí' : 'no',
      claves_sala: t.room ? 'sí' : 'no',
      encontro: t.platform === 'none' ? undefined : t.found ? 1 : 0,
      latencia_s: t.latencyS,
      cuadrante_entrenado: t.trainedQuadrant,
      tiempo_cuadrante_s: t.quadrantS,
      recorrido: (t.path ?? []).map(([u, v]) => `${u}:${v}`).join(' '),
    }));
    return { columns, rows };
  }
  if (trials.some((t) => t.arms !== undefined)) {
    const n = Math.max(...trials.map((t) => new Set(t.arms).size));
    const columns = ['ensayo', 'fase', 'elecciones', 'errores', 'distintos_primeras', 'pausa_tras', 'cambio_objetos', 'errores_tras_pausa', 'objetos_nuevos_tras_pausa', 'brazos_nuevos_tras_pausa', 'brazos', 'objetos', 'tiempo_s'];
    const rows = trials.map((t) => {
      const arms = t.arms ?? [];
      const cues = t.cues ?? [];
      const k = t.pauseAfter;
      // The next four choices after the pause: to objects (places) or arms not visited before it.
      const next = k === undefined ? [] : arms.slice(k, k + 4).map((a, i) => ({ arm: a, cue: cues[k + i] as number }));
      const pct = (xs: boolean[]) => (xs.length ? (100 * xs.filter(Boolean).length) / xs.length : undefined);
      return {
        ensayo: t.trial,
        fase: t.phaseName,
        elecciones: arms.length,
        errores: t.errors,
        distintos_primeras: new Set(arms.slice(0, n)).size,
        pausa_tras: k,
        cambio_objetos: t.cueChange ? CUE_CHANGE_LABEL[t.cueChange] : undefined,
        errores_tras_pausa: k === undefined ? undefined : errorsAfter(arms, k),
        objetos_nuevos_tras_pausa: k === undefined ? undefined : pct(next.map((x) => !cues.slice(0, k).includes(x.cue))),
        brazos_nuevos_tras_pausa: k === undefined ? undefined : pct(next.map((x) => !arms.slice(0, k).includes(x.arm))),
        brazos: arms.map((a) => a + 1).join('-'),
        objetos: cues.map((c) => String.fromCharCode(65 + c)).join('-'),
        tiempo_s: Math.round(t.timeS * 10) / 10,
      };
    });
    return { columns, rows };
  }
  const plus = trials.some((t) => t.start !== undefined);
  const columns = plus ? ['ensayo', 'fase', 'salida', 'meta_elegida', 'correcto', 'comida', 'tiempo_s'] : ['ensayo', 'fase', 'errores', 'comida', 'tiempo_s'];
  const rows = trials.map((t) => ({
    ensayo: t.trial,
    fase: t.phaseName,
    errores: t.errors,
    salida: t.start,
    meta_elegida: t.goal ? GOAL_LABEL[t.goal] : undefined,
    correcto: t.correct === undefined ? undefined : t.correct ? 1 : 0,
    comida: t.reward ? 'sí' : 'no',
    tiempo_s: Math.round(t.timeS * 10) / 10,
  }));
  return { columns, rows };
}
