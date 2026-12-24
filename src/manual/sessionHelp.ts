/**
 * Controls of the live session (free box and Pavlovian experiments): label and
 * what each one does to the behaviour. Shown as tooltips and in the help of
 * the page; the study guide uses the same texts.
 */
export interface HelpEntry {
  label: string;
  hint: string;
}

export const SESSION_HELP = {
  cue: {
    label: 'Estímulos (tono, luz, ruido o teclas)',
    hint: 'Cada botón enciende y apaga su estímulo, y muestra cuántos segundos lleva encendido. Por sí solo un estímulo nuevo no produce casi nada: adquiere fuerza si anuncia comida o choque y la pierde si aparece sin ellos. Encendido mucho tiempo sin consecuencia, cuenta como extinción. Presentarlo muchas veces solo, antes de emparejarlo, retrasa el aprendizaje (inhibición latente).',
  },
  autoOff: {
    label: 'Apagar solo a los … s',
    hint: 'Con 0 lo apagas tú. Con un número, cada estímulo se apaga al cumplirse el tiempo, para que todos los ensayos duren lo mismo.',
  },
  food: {
    label: 'Dar comida',
    hint: 'Una bolita para la rata o grano para la paloma. Si cae mientras hay un estímulo encendido, o poco después de apagarse, ese estímulo pasa a anunciar comida. Además refuerza lo que el animal estaba haciendo en ese instante: es la herramienta del moldeamiento.',
  },
  foodSize: {
    label: 'Cantidad de comida',
    hint: 'Más comida hace que se aprenda más rápido y hasta un nivel más alto. También tarda más en comerla.',
  },
  shock: {
    label: 'Dar choque',
    hint: 'Un choque breve. Lo que esté encendido en ese momento pasa a dar miedo, y la rata se queda inmóvil y deja de presionar cuando vuelve a aparecer. Si no hay nada encendido, lo que da miedo es la caja, y eso resta valor a los estímulos (contingencia).',
  },
  shockSize: {
    label: 'Intensidad del choque',
    hint: '1 es moderada. Más intensidad produce más miedo en menos ensayos y un tope más alto. Subirla de golpe con un estímulo ya entrenado permite aprender sobre otro añadido (desbloqueo).',
  },
  timing: {
    label: 'El momento de la consecuencia',
    hint: 'Lo decide tu mano. Al final del estímulo es condicionamiento de demora, el más fuerte. Unos segundos después de apagarlo es de huella, y cada segundo de espera lo debilita. Justo al encenderlo o antes de encenderlo enseña muy poco. El reloj indica cuánto tiempo queda para que la consecuencia todavía cuente.',
  },
  contingency: {
    label: 'La palanca (o la tecla) da comida',
    hint: 'Nada: presionar no sirve y la respuesta se extingue. Siempre: aprende rápido, pero también se extingue rápido. 1 de cada 5 en promedio (RV 5): presiona más deprisa. Cada 30 s en promedio (IV 30 s): tasa constante, buena línea base para medir el miedo.',
  },
  box: {
    label: 'Caja A, B o C',
    hint: 'Cambia el contexto. Lo aprendido al principio pasa casi entero a otra caja, pero la extinción no: si extingues en B y vuelves a A, la respuesta reaparece (renovación).',
  },
  rest: {
    label: 'Llevarla a la jaula hogar',
    hint: 'Pasan días sin experimento. El miedo y el apetito condicionados se conservan, pero la extinción se debilita y la respuesta reaparece en parte (recuperación espontánea). Cuantos más días, más vuelve.',
  },
  learning: {
    label: 'El animal aprende',
    hint: 'Sin marcar es una prueba: el animal responde como siempre, pero nada de lo que pase cambia lo que sabe. Sirve para medir sin alterar.',
  },
  foodValue: {
    label: 'Valor actual de la comida',
    hint: '1 es el de siempre y 0 es comida devaluada, por saciedad o malestar. Al bajarlo, disminuyen enseguida la búsqueda en el comedero y el picoteo ante las señales de comida, sin necesidad de nuevos ensayos.',
  },
  repeat: {
    label: 'Repetir los últimos ensayos',
    hint: 'Repite lo que hiciste, con las mismas duraciones e intervalos. Da un ensayo a mano y deja que se repita: así obtienes muchos ensayos iguales sin perder el control del diseño.',
  },
  experience: {
    label: 'Animal nuevo o entrenado',
    hint: 'Nuevo: nunca estuvo en la caja; sirve para moldear. Entrenado: ya presiona la palanca (o pica la tecla roja) por comida; sirve para ver cómo el miedo suprime esa conducta.',
  },
  alpha: {
    label: 'Intensidad de cada estímulo (α)',
    hint: 'De 0 a 1. Un estímulo más intenso o llamativo se aprende más rápido y, presentado junto a otro débil, se queda con casi todo el aprendizaje (ensombrecimiento). Cambiarla empieza una sesión nueva.',
  },
  speed: {
    label: 'Velocidad',
    hint: 'x1 es tiempo real. Usa x10 o x100 para que pasen los intervalos; al encender un estímulo vuelve a x1, para que no se te escape el ensayo.',
  },
  seed: {
    label: 'Semilla',
    hint: 'Cambia el animal. Con la misma semilla y las mismas acciones en los mismos momentos, el resultado es idéntico.',
  },
} as const satisfies Record<string, HelpEntry>;
