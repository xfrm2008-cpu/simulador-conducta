/**
 * Table of contents of Bouton (2016), Learning and Behavior (2nd ed.), with
 * every experiment the simulator should let students recreate, in the order
 * the book presents them. Mirrors docs/hoja-de-ruta-bouton.md (pages are the
 * printed book's). Keep both in sync when a template is added.
 *
 * status:
 * - available: runs in the simulator (`templates` lists the template ids)
 * - planned:   scheduled for a later delivery with rats
 * - pigeon:    scheduled for phase 2 (pigeons)
 * - reading:   needs other apparatus or species; shown as reading only
 */

export type ExperimentStatus = 'available' | 'planned' | 'pigeon' | 'reading';

export interface BookExperiment {
  title: string;
  pages: string;
  figures?: string;
  status: ExperimentStatus;
  templates?: string[];
}

export interface BookChapter {
  number: number;
  title: string;
  pages: string;
  summary: string;
  experiments: BookExperiment[];
}

export const CHAPTERS: BookChapter[] = [
  {
    number: 1,
    title: 'Teoría del aprendizaje: qué es y cómo llegó a ser así',
    pages: '3-39',
    experiments: [
      {
        title: 'El experimento de condicionamiento (Pavlov, Thorndike y la caja problema)',
        pages: '12-14',
        status: 'reading',
      },
      {
        title: 'Skinner y la caja operante',
        pages: '17-20',
        status: 'available',
        templates: ['supresion-condicionada'],
      },
      {
        title: 'Relaciones E-R-C (S, R, O)',
        pages: '33-35',
        status: 'reading',
      },
    ],
    summary: 'Historia y conceptos: Pavlov, Thorndike, Skinner y el vocabulario del condicionamiento.',
  },
  {
    number: 2,
    title: 'Aprendizaje y adaptación',
    pages: '41-77',
    experiments: [
      {
        title: 'Habituación (y su especificidad de estímulo)',
        pages: '47-50',
        status: 'available',
        figures: '2.3-2.5',
        templates: ['habituacion-sobresalto', 'habituacion-orientacion', 'habituacion-especificidad', 'sensibilizacion', 'habituacion-espaciamiento'],
      },
      {
        title: 'Ley del efecto y reforzamiento',
        pages: '51-52',
        status: 'available',
        figures: '2.6',
        templates: ['ley-del-efecto'],
      },
      {
        title: 'Moldeamiento por aproximaciones sucesivas (fuerza de presión de palanca)',
        pages: '52-54',
        status: 'available',
        figures: '2.7',
        templates: ['moldeamiento'],
      },
      {
        title: 'Extinción instrumental y pavloviana',
        pages: '64-66',
        status: 'available',
        figures: '2.14',
        templates: ['adquisicion-extincion', 'extincion-operante'],
      },
      {
        title: 'Demora del reforzador y del castigo',
        pages: '66-68',
        status: 'available',
        figures: '2.15',
        templates: ['demora-reforzador', 'demora-castigo'],
      },
      {
        title: 'Intervalo EC-EI (contigüidad temporal)',
        pages: '68',
        status: 'available',
        figures: '2.16',
        templates: ['intervalo-huella'],
      },
      {
        title: 'Magnitud del EI / reforzador (λ)',
        pages: '69-70',
        status: 'available',
        figures: '2.17-2.18',
        templates: ['magnitud-ei', 'magnitud-reforzador', 'intensidad-castigo'],
      },
      {
        title: 'Preparación (Garcia y Koelling: sabor vs. luz-ruido con malestar o choque)',
        pages: '70-73',
        status: 'available',
        figures: '2.19',
        templates: ['garcia-koelling', 'aversion-demora'],
      },
      {
        title: 'Respuesta compensatoria condicionada y tolerancia a drogas',
        pages: '60-63',
        status: 'available',
        figures: '2.11-2.12',
        templates: ['tolerancia-morfina'],
      },
      {
        title: 'Seguimiento de señales (sign tracking)',
        pages: '63-64',
        status: 'available',
        figures: '2.13',
        templates: ['seguimiento-senales'],
      },
    ],
    summary:
      'El condicionamiento instrumental y el clásico, lado a lado: habituación, ley del efecto, moldeamiento y extinción.',
  },
  {
    number: 3,
    title: 'Los fundamentos del condicionamiento clásico',
    pages: '79-111',
    experiments: [
      {
        title: 'Experimento de Pavlov y terminología EC/EI/RC/RI',
        pages: '80-81',
        status: 'available',
        figures: '3.1',
        templates: ['adquisicion-extincion', 'magnitud-ei', 'intensidad-ec'],
      },
      {
        title: 'Revaluación del EI (Rescorla, 1973)',
        pages: '81-83',
        status: 'available',
        figures: '3.3',
        templates: ['revaluacion-ei'],
      },
      {
        title: 'Condicionamiento de segundo orden y precondicionamiento sensorial',
        pages: '83-84',
        status: 'available',
        figures: '3.4',
        templates: ['segundo-orden', 'precondicionamiento-sensorial'],
      },
      {
        title: 'Supresión condicionada en ratas (razón de supresión)',
        pages: '86-87',
        status: 'available',
        figures: '3.6',
        templates: ['supresion-condicionada'],
      },
      {
        title: 'Automoldeamiento en palomas',
        pages: '87-89',
        status: 'available',
        figures: '3.7',
        templates: ['automoldeamiento'],
      },
      {
        title: 'Entrada condicionada al comedero en ratas',
        pages: '89',
        status: 'available',
        figures: '3.8',
        templates: ['entrada-comedero'],
      },
      {
        title: 'Aversión condicionada al sabor',
        pages: '90',
        status: 'available',
        templates: ['aversion-demora', 'garcia-koelling'],
      },
      {
        title: 'Arreglos temporales: demora, huella, simultáneo, hacia atrás',
        pages: '91-92',
        status: 'available',
        figures: '3.9',
        templates: ['arreglos-temporales'],
      },
      {
        title: 'Espaciamiento de ensayos (IEE)',
        pages: '92-93',
        status: 'available',
        figures: '3.10',
        templates: ['espaciamiento-ensayos'],
      },
      {
        title: 'Novedad del EC: inhibición latente',
        pages: '93-94',
        status: 'available',
        templates: ['inhibicion-latente'],
      },
      {
        title: 'Novedad del EI (preexposición al EI)',
        pages: '93-94',
        status: 'available',
        templates: ['preexposicion-ei'],
      },
      {
        title: 'Intensidad del EC y del EI',
        pages: '94-95',
        status: 'available',
        templates: ['intensidad-ec', 'magnitud-ei'],
      },
      {
        title: 'Pseudocondicionamiento y sensibilización (controles)',
        pages: '95-97',
        status: 'available',
        templates: ['controles-pseudocondicionamiento'],
      },
      {
        title: 'Inhibición condicionada (procedimiento de Pavlov L+/LN−)',
        pages: '97-98',
        status: 'available',
        templates: ['inhibicion-condicionada', 'inhibicion-demora'],
      },
      {
        title: 'Pruebas de sumación y de retardo',
        pages: '98-100',
        status: 'available',
        figures: '3.12-3.13',
        templates: ['prueba-sumacion', 'prueba-retardo'],
      },
      {
        title: 'Contingencia EC-EI (Rescorla)',
        pages: '101-103',
        status: 'available',
        figures: '3.14',
        templates: ['contingencia-rescorla'],
      },
      {
        title: 'Bloqueo (Kamin)',
        pages: '103-105',
        status: 'available',
        figures: '3.15',
        templates: ['bloqueo-kamin', 'bloqueo-supresion'],
      },
      {
        title: 'Desbloqueo',
        pages: '105-106',
        status: 'available',
        figures: '3.16',
        templates: ['desbloqueo'],
      },
      {
        title: 'Ensombrecimiento',
        pages: '106',
        status: 'available',
        templates: ['ensombrecimiento'],
      },
      {
        title: 'Validez relativa (Wagner et al.)',
        pages: '106-108',
        status: 'available',
        figures: '3.17',
        templates: ['validez-relativa'],
      },
    ],
    summary: 'El núcleo del condicionamiento pavloviano: cómo se mide y qué variables lo afectan.',
  },
  {
    number: 4,
    title: 'Teorías del condicionamiento',
    pages: '113-157',
    experiments: [
      {
        title: 'Curva de adquisición, efecto de λ y de α',
        pages: '114-117',
        status: 'available',
        figures: '4.1-4.2',
        templates: ['adquisicion-extincion'],
      },
      {
        title: 'Bloqueo y desbloqueo según RW',
        pages: '117-119',
        status: 'available',
        templates: ['bloqueo-kamin', 'desbloqueo'],
      },
      {
        title: 'Extinción e inhibición según RW',
        pages: '119-122',
        status: 'available',
        figures: '4.3-4.4',
        templates: ['adquisicion-extincion', 'inhibicion-condicionada'],
      },
      {
        title: 'Sobreexpectativa (Kremer, 1978)',
        pages: '122-124',
        status: 'available',
        figures: '4.5',
        templates: ['sobreexpectativa'],
      },
      {
        title: 'Contingencias explicadas con el contexto',
        pages: '125-127',
        status: 'available',
        figures: '4.6',
        templates: ['contingencia-rescorla'],
      },
      {
        title: 'Problemas de RW: extinción de la inhibición, inhibición latente, Mackintosh y Turner (1971)',
        pages: '128-129',
        status: 'available',
        figures: '4.7',
        templates: ['inhibicion-latente', 'mackintosh-turner'],
      },
      {
        title: 'Modelo de Mackintosh',
        pages: '130-132',
        status: 'available',
        templates: ['mackintosh-turner', 'inhibicion-latente'],
      },
      {
        title: 'Modelo de Pearce-Hall; Hall y Pearce (1979)',
        pages: '132-134',
        status: 'available',
        figures: '4.8-4.9',
        templates: ['hall-pearce'],
      },
      {
        title: 'Memoria a corto plazo y preparación (priming) del EC y del EI',
        pages: '136-142',
        status: 'available',
        figures: '4.10-4.12',
        templates: ['autopreparacion-ec'],
      },
      {
        title: 'SOP de Wagner: demora, huella y condicionamiento hacia atrás',
        pages: '144-148',
        status: 'available',
        figures: '4.14-4.15',
        templates: ['sop-hacia-atras', 'intervalo-huella'],
      },
      {
        title: 'Configural vs. elemental; patrón negativo',
        pages: '150-153',
        status: 'available',
        figures: '4.17-4.18',
        templates: ['patron-negativo', 'patron-positivo', 'agregar-quitar-estimulos', 'pearce-redhead'],
      },
    ],
    summary: 'Modelos del condicionamiento: Rescorla-Wagner, atención (Mackintosh, Pearce-Hall) y SOP.',
  },
  {
    number: 5,
    title: '¿Y qué pasó con la conducta?',
    pages: '159-203',
    experiments: [
      {
        title: 'Olvido del miedo y de la inhibición con el tiempo',
        pages: '160-163',
        status: 'available',
        figures: '5.1-5.2',
        templates: ['retencion-miedo', 'olvido-inhibicion'],
      },
      {
        title: 'Olvido por cambio de contexto; claves recordatorias',
        pages: '163-165',
        status: 'available',
        figures: '5.3-5.4',
        templates: ['clave-recordatoria', 'olvido-contexto'],
      },
      {
        title: 'Renovación ABA (Bouton y King, 1983)',
        pages: '166-168',
        status: 'available',
        figures: '5.5',
        templates: ['renovacion-aba', 'renovacion-variantes'],
      },
      {
        title: 'Recuperación espontánea',
        pages: '169-171',
        status: 'available',
        figures: '5.7',
        templates: ['recuperacion-espontanea'],
      },
      {
        title: 'Restablecimiento (reinstatement) y readquisición rápida',
        pages: '171-172',
        status: 'available',
        templates: ['restablecimiento', 'readquisicion-rapida'],
      },
      {
        title: 'Reconsolidación',
        pages: '173-176',
        status: 'available',
        figures: '5.8-5.9',
        templates: ['reconsolidacion'],
      },
      {
        title: 'Establecimiento de la ocasión: rasgo positivo y negativo, serial vs. simultáneo',
        pages: '178-186',
        status: 'available',
        figures: '5.10-5.12',
        templates: ['ocasion-serial-simultaneo', 'ocasion-extincion-rasgo', 'ocasion-rasgo-negativo'],
      },
      {
        title: 'Sistemas de conducta: forma de la RC según la duración del EC',
        pages: '193-197',
        status: 'available',
        figures: '5.17-5.19',
        templates: ['sistemas-conducta-duracion'],
      },
    ],
    summary: 'Memoria y extinción: renovación, recuperación espontánea, restablecimiento y modulación.',
  },
  {
    number: 6,
    title: '¿Son generales las leyes del condicionamiento?',
    pages: '205-243',
    experiments: [
      {
        title: 'Aprendizaje de un ensayo y con demoras largas (aversión al sabor)',
        pages: '208-211',
        status: 'available',
        figures: '6.1-6.2',
        templates: ['aversion-un-ensayo', 'aversion-demora', 'interferencia-sabor'],
      },
      {
        title: 'Seguridad aprendida, potenciación por sabor',
        pages: '211-220',
        status: 'available',
        figures: '6.3-6.5',
        templates: ['seguridad-aprendida', 'potenciacion-olor'],
      },
      {
        title: 'Validez relativa en conejos, humanos y abejas',
        pages: '222-223',
        status: 'planned',
        figures: '6.6',
      },
      {
        title: 'Bloqueo hacia atrás',
        pages: '233-235',
        status: 'reading',
        figures: '6.12-6.13',
      },
    ],
    summary: 'Límites de las leyes generales: aversión al sabor, preparación y aprendizaje en otras especies.',
  },
  {
    number: 7,
    title: 'La conducta y sus consecuencias',
    pages: '245-291',
    experiments: [
      {
        title: 'Control de estímulos: luz como E discriminativo',
        pages: '252-254',
        status: 'available',
        figures: '7.5',
        templates: ['discriminacion-luz'],
      },
      {
        title: 'Reforzamiento condicionado; cadenas de conducta',
        pages: '254-257',
        status: 'available',
        figures: '7.6',
        templates: ['reforzamiento-condicionado', 'cadena-conducta', 'clic-demora'],
      },
      {
        title: 'Registro acumulativo',
        pages: '257-258',
        status: 'available',
        figures: '7.7',
        templates: ['programas-reforzamiento'],
      },
      {
        title: 'Programas RF, RV, IF, IV y sus registros típicos (pausa posrefuerzo, festón)',
        pages: '257-260',
        status: 'available',
        figures: '7.8',
        templates: ['programas-reforzamiento'],
      },
      {
        title: 'Ley de igualación con programas concurrentes IV IV',
        pages: '260-264',
        status: 'available',
        figures: '7.9-7.10',
        templates: ['ley-de-igualacion', 'eleccion-razon'],
      },
      {
        title: 'Hipérbola de Herrnstein (tasa de respuesta vs. tasa de reforzamiento)',
        pages: '264-266',
        status: 'available',
        figures: '7.11',
        templates: ['hiperbola-herrnstein'],
      },
      {
        title: 'Impulsividad y autocontrol; descuento por demora (Ainslie-Rachlin)',
        pages: '266-271',
        status: 'available',
        figures: '7.12-7.14',
        templates: ['autocontrol'],
      },
      {
        title: 'Economía conductual: curvas de demanda',
        pages: '272-276',
        status: 'available',
        figures: '7.15-7.16',
        templates: ['curva-demanda', 'sustitutos-complementos'],
      },
      {
        title: 'Principio de Premack y regulación conductual',
        pages: '277-284',
        status: 'available',
        figures: '7.18-7.20',
        templates: ['premack-preferencia', 'premack-castigo', 'privacion-respuesta', 'distancia-minima'],
      },
    ],
    summary: 'La caja operante: control de estímulos, programas de reforzamiento, elección e igualación.',
  },
  {
    number: 8,
    title: 'Cómo guían los estímulos la acción instrumental',
    pages: '293-361',
    experiments: [
      {
        title: 'Categorización en palomas',
        pages: '295-305',
        status: 'available',
        figures: '8.2-8.7',
        templates: ['categorizacion-palomas'],
      },
      {
        title: 'Gradiente de generalización (longitud de onda)',
        pages: '305-308',
        status: 'available',
        figures: '8.8-8.9',
        templates: ['generalizacion-color', 'gradiente-entrenamiento'],
      },
      {
        title: 'Gradientes excitatorios e inhibitorios',
        pages: '308-309',
        status: 'available',
        figures: '8.10',
        templates: ['gradientes-excitatorio-inhibitorio'],
      },
      {
        title: 'Desplazamiento del máximo (peak shift) y transposición',
        pages: '309-313',
        status: 'available',
        figures: '8.11-8.13',
        templates: ['desplazamiento-maximo', 'transposicion'],
      },
      {
        title: 'Igualación a la muestra demorada (memoria de trabajo)',
        pages: '326-328',
        status: 'available',
        figures: '8.21',
        templates: ['igualacion-demorada', 'interferencia-proactiva'],
      },
      {
        title: 'Laberinto radial, laberinto de agua',
        pages: '328-355',
        status: 'reading',
      },
      {
        title: 'Temporización de intervalos: procedimiento de pico y bisección temporal',
        pages: '336-340',
        status: 'available',
        figures: '8.28',
        templates: ['procedimiento-pico', 'biseccion-temporal'],
      },
      {
        title: 'Inhibición de la demora (superposición en la supresión condicionada)',
        pages: '338-339',
        status: 'available',
        figures: '8.29A',
        templates: ['inhibicion-demora'],
      },
    ],
    summary: 'Control de estímulos y cognición animal: generalización, memoria y temporización.',
  },
  {
    number: 9,
    title: 'La motivación de la acción instrumental',
    pages: '363-409',
    experiments: [
      {
        title: 'Privación (impulso) y número de reforzamientos sobre la resistencia a la extinción',
        pages: '364-366',
        status: 'available',
        figures: '9.1',
        templates: ['privacion-extincion'],
      },
      {
        title: 'Aprendizaje de incentivo',
        pages: '368-371',
        status: 'available',
        figures: '9.4',
        templates: ['aprendizaje-incentivo', 'aprendizaje-incentivo-saciedad'],
      },
      {
        title: 'Contraste sucesivo negativo (Crespi; Flaherty)',
        pages: '376-378',
        status: 'available',
        figures: '9.8-9.9',
        templates: ['contraste-negativo'],
      },
      {
        title: 'Frustración (doble corredor)',
        pages: '380-382',
        status: 'reading',
        figures: '9.11',
      },
      {
        title: 'Efecto del reforzamiento parcial en la extinción (PREE)',
        pages: '384-387',
        status: 'available',
        figures: '9.13-9.14',
        templates: ['reforzamiento-parcial'],
      },
      {
        title: 'Transferencia pavloviana a la evitación: EC+ y EC− (Rescorla y LoLordo)',
        pages: '387-389',
        status: 'available',
        figures: '9.15',
        templates: ['evitacion-transferencia'],
      },
      {
        title: 'Transferencia pavloviano-instrumental (PIT), general y específica',
        pages: '387-394',
        status: 'available',
        figures: '9.16',
        templates: ['pit-especifico-general'],
      },
      {
        title: 'Teoría del proceso oponente',
        pages: '396-399',
        status: 'reading',
        figures: '9.18-9.19',
      },
    ],
    summary:
      'Motivación: privación, incentivo, frustración, reforzamiento parcial y transferencia pavloviano-instrumental.',
  },
  {
    number: 10,
    title: 'Una perspectiva sintética de la acción instrumental',
    pages: '411-464',
    experiments: [
      {
        title: 'Evitación señalada; teoría de los dos factores',
        pages: '412-415',
        status: 'available',
        figures: '10.1-10.3',
        templates: ['evitacion-senalada'],
      },
      {
        title: 'Evitación de Sidman (sin señal)',
        pages: '416-417',
        status: 'available',
        figures: '10.4',
        templates: ['evitacion-sidman'],
      },
      {
        title: 'La respuesta importa: caja de dos compartimentos contra rueda (Bolles, Stokes y Younger)',
        pages: '418-421',
        status: 'available',
        figures: '10.5',
        templates: ['evitacion-respuesta-bolles'],
      },
      {
        title: 'Reacciones de defensa: congelarse para evitar o castigado (Bolles y Riley)',
        pages: '422-424',
        status: 'available',
        figures: '10.8',
        templates: ['congelamiento-evitacion'],
      },
      {
        title: 'Desamparo aprendido (diseño triádico)',
        pages: '431-436',
        status: 'available',
        figures: '10.11',
        templates: ['desamparo-aprendido'],
      },
      {
        title: '"Superstición" de Skinner y conductas terminales/interinas',
        pages: '437-440',
        status: 'available',
        figures: '10.13',
        templates: ['supersticion'],
      },
      {
        title: 'Castigo',
        pages: '442-445',
        status: 'available',
        figures: '10.14-10.15',
        templates: ['castigo-dos-palancas', 'intensidad-castigo', 'demora-castigo'],
      },
      {
        title: 'Devaluación del reforzador',
        pages: '446-452',
        status: 'available',
        templates: ['devaluacion-reforzador', 'ondansetron-devaluacion'],
        figures: '10.17, 10.19',
      },
      {
        title: 'Establecimiento de ocasión E-(R-C): luz y ruido indican qué consecuencia da cada respuesta',
        pages: '455-456',
        status: 'available',
        figures: '10.22',
        templates: ['senal-respuesta-resultado'],
      },
      {
        title: 'Formación de hábitos con el sobreentrenamiento',
        pages: '456-461',
        status: 'available',
        figures: '10.23',
        templates: ['sobreentrenamiento-habito'],
      },
    ],
    summary: 'Evitación, castigo, desamparo, superstición y la distinción entre acciones y hábitos.',
  },
];
