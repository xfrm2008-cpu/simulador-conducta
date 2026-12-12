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
    title: "Bienvenida al simulador",
    text: "Aquí puede repetir los experimentos clásicos del libro de Bouton (2016) con una rata o una paloma simuladas. En un minuto le mostramos cómo se usa. Puede salir de la guía cuando quiera.",
  },
  {
    target: "#toc",
    title: "Recorrido por el libro",
    text: 'Los experimentos están ordenados por capítulo, como en el libro. Abra un capítulo y pulse "Simular" o el nombre de un experimento para cargarlo. Al lado de cada uno aparecen las páginas y las figuras del libro.',
  },
  {
    target: ".toc-lab",
    title: "Laboratorio libre",
    text: "Aquí puede diseñar su propio experimento con formularios, sin programar: grupos, fases, estímulos y parámetros. También puede guardarlo en un archivo y abrirlo otro día.",
  },
  {
    target: "#info",
    title: "Qué se hace y qué esperar",
    text: "Esta ficha resume el procedimiento y lo que debería pasar. Léala antes de iniciar y compárela con lo que observe.",
  },
  {
    target: "#play",
    title: "Iniciar y pausar",
    text: "Pulse aquí para que empiece el experimento. Puede pausarlo en cualquier momento para mirar con calma.",
  },
  {
    target: ".speed",
    title: "Velocidad",
    text: "x1 es tiempo real. Con x10 y x100 el experimento avanza más rápido; las sesiones largas conviene verlas así.",
  },
  {
    target: "#end",
    title: "Hasta el final",
    text: "Calcula todo el experimento de una vez y muestra los resultados finales. Útil cuando solo quiere ver las gráficas.",
  },
  {
    target: "#seed",
    title: "La semilla",
    text: 'El animal tiene algo de azar, como uno real. Con la misma semilla el resultado es siempre el mismo; cambie el número para ver otro "animal" y comparar.',
  },
  {
    target: "#groups .group:not(.figure)",
    title: "Cada grupo, en su caja",
    text: "Cada grupo tiene su caja con el animal y las luces de los estímulos. Debajo, los contadores muestran lo que va ocurriendo.",
  },
  {
    target: "#view-tabs",
    title: "Caja, gráficas y comparación",
    text: "Con estas pestañas cambia lo que ve: la caja con el animal, las gráficas de cada grupo y, cuando el experimento la tiene, la gráfica que compara a todos los grupos, como la figura del libro. Las gráficas se siguen calculando aunque no estén a la vista.",
  },
  {
    target: "#csv",
    title: "Descargar los datos",
    text: "Descarga todos los resultados en un archivo CSV que se abre con Excel, LibreOffice o Google Sheets, para hacer sus propias gráficas o informes.",
  },
  {
    target: "#tour-open",
    title: "Listo",
    text: "Puede volver a ver esta guía cuando quiera con este botón. Le sugerimos empezar por el capítulo 2 o 3. ¡Buen experimento!",
  },
];
