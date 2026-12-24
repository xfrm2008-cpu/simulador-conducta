/**
 * Steps of the first-visit guide (Spanish texts). Kept apart from the DOM
 * code so they can be checked by tests.
 */
export interface TourStep {
  /** CSS selector of the element to highlight; null = centred card. */
  target: string | null;
  title: string;
  text: string;
}

export const TOUR_STORAGE_KEY = "simulador-conducta/guia-vista";

export const TOUR_STEPS: TourStep[] = [
  {
    target: null,
    title: "Bienvenid@ al simulador",
    text: "Aquí puedes repetir los experimentos clásicos del libro de Bouton (2016) con una rata o una paloma simuladas. En un minuto te mostramos cómo se usa. Puedes salir de la guía cuando quieras.",
  },
  {
    target: "#toc",
    title: "Recorrido por el libro",
    text: 'Los experimentos están ordenados por capítulo, como en el libro. Abre un capítulo y pulsa "Simular" o el nombre de un experimento para cargarlo. Al lado de cada uno aparecen las páginas y las figuras del libro.',
  },
  {
    target: ".toc-lab",
    title: "Laboratorio libre",
    text: "Aquí puedes diseñar tu propio experimento con formularios, sin programar: grupos, fases, estímulos y parámetros. También puedes guardarlo en un archivo y abrirlo otro día.",
  },
  {
    target: ".toc-manual",
    title: "Laboratorio manual",
    text: "Aquí llevas tú el experimento, en tiempo real: enciendes el tono o la luz, das la comida o el choque y mides con el cronómetro. Sirve para los experimentos del libro y para los que tú inventes.",
  },
  {
    target: "#info",
    title: "Qué se hace y qué esperar",
    text: "Esta ficha resume el procedimiento y lo que debería pasar. Léela antes de iniciar y compárala con lo que observes.",
  },
  {
    target: "#play",
    title: "Iniciar y pausar",
    text: "Pulsa aquí para que empiece el experimento. Puedes pausarlo en cualquier momento para mirar con calma.",
  },
  {
    target: ".speed",
    title: "Velocidad",
    text: "x1 es tiempo real. Con x10 y x100 el experimento avanza más rápido; las sesiones largas conviene verlas así.",
  },
  {
    target: "#next-phase",
    title: "Siguiente fase",
    text: "Avanza rápido hasta que empieza la fase siguiente (por ejemplo, de la adquisición a la extinción). No se salta nada: los datos de la fase actual quedan completos. Solo aparece en experimentos con varias fases.",
  },
  {
    target: "#end",
    title: "Hasta el final",
    text: "Calcula todo el experimento de una vez y muestra los resultados finales. Útil cuando solo quieres ver las gráficas.",
  },
  {
    target: "#seed",
    title: "La semilla",
    text: 'El animal tiene algo de azar, como uno real. Con la misma semilla el resultado es siempre el mismo; cambia el número para ver otro "animal" y comparar.',
  },
  {
    target: "#subjects",
    title: "Un sujeto o un grupo",
    text: "Con un solo sujeto ves la conducta de un animal en detalle. Con 30 por grupo, cada grupo tiene 30 animales distintos y las gráficas muestran la media y el error estándar, para ver la tendencia con más datos.",
  },
  {
    target: "#groups .group:not(.figure)",
    title: "Cada grupo, en su caja",
    text: "Cada grupo tiene su caja con el animal y las luces de los estímulos. Debajo, los contadores muestran lo que va ocurriendo.",
  },
  {
    target: "#view-tabs",
    title: "Caja, gráficas y comparación",
    text: "Con estas pestañas cambias lo que ves: la caja con el animal, las gráficas de cada grupo y, cuando el experimento la tiene, la gráfica que compara a todos los grupos, como la figura del libro. Las gráficas se siguen calculando aunque no estén a la vista.",
  },
  {
    target: "#csv",
    title: "Descargar los datos",
    text: "Descarga todos los resultados en un archivo CSV que se abre con Excel, LibreOffice o Google Sheets, para hacer tus propias gráficas o informes.",
  },
  {
    target: "#tour-open",
    title: "Listo",
    text: "Puedes volver a ver esta guía cuando quieras con este botón. Te sugerimos empezar por el capítulo 2 o 3. ¡Buen experimento!",
  },
];
