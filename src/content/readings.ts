/**
 * How to read each experiment's result charts (Spanish texts, shown in the
 * experiment card and in the study guide next to the screenshot).
 * - read: what the axes, lines and bars of the simulator's chart mean.
 * - book: what to look for in the book's figure, and how the simulator's
 *   measure maps onto the book's when they differ.
 */
export interface ChartReading {
  read: string;
  book: string;
}

// Chart types shared by many experiments.
const SR_BLOCKS =
  'Eje horizontal: bloques de 2 ensayos; eje vertical: razón de supresión (0,5 = la rata presiona igual que sin el EC, sin miedo; 0 = deja de presionar, miedo máximo). Cada línea es un grupo y las líneas verticales separan las fases.';
const SR_TEST =
  'Cada barra es la razón de supresión media de un grupo en la prueba. Cuanto más corta la barra, más miedo: 0 es supresión total y 0,5, ninguna.';
const SIGMA_TEST =
  'Cada barra es la respuesta condicionada que predice el modelo en la prueba: la suma de las fuerzas asociativas (ΣV) de los estímulos presentes. Cuanto más larga la barra, más respuesta.';
const V_CURVE =
  'Eje horizontal: ensayos de la fase indicada en el título; eje vertical: fuerza asociativa V del estímulo entrenado (1 = el máximo que permite el EI; por debajo de 0 = inhibidor). Cada línea es un grupo.';
const V_SINGLE =
  'En las gráficas del grupo, cada línea es la fuerza asociativa V de un estímulo, ensayo por ensayo (por debajo de 0 = inhibidor); las franjas marcan las fases.';
const RATE_BLOCKS =
  'Eje horizontal: minutos de la sesión, en bloques de 5; eje vertical: presiones por minuto. Cada línea es un grupo; la línea vertical marca el cambio de fase.';
const CUMULATIVE =
  'En las gráficas del grupo, el registro acumulativo sube un paso con cada presión: cuanto más empinada la línea, más rápido presiona la rata; las marcas son bolitas de comida. Debajo, la tasa de presiones por minuto.';
const PUNISH =
  'Eje horizontal: sesiones; eje vertical: razón de supresión de las presiones, comparadas con la línea base (0,5 = el castigo no cambió nada; 0 = la rata dejó de presionar). Cada línea es un grupo.';
const SR_BOOK = 'El libro usa la misma razón de supresión: compara directamente la altura de las barras o de las curvas.';
const SIGMA_BOOK =
  'El libro mide el miedo con la razón de supresión, donde una barra más baja significa más miedo. Aquí es al revés: barra más larga = más respuesta. Compara el orden de los grupos, no la altura.';
const GEN =
  'Eje horizontal: el estímulo de prueba; eje vertical: picotazos en la prueba de generalización. Cada línea es un grupo y el estímulo reforzado está marcado.';
const HAB =
  'Eje horizontal: bloques de presentaciones; eje vertical: probabilidad de responder (o porcentaje de presentaciones con respuesta, cuando los bloques son grandes). Cada línea es un grupo y las marcas separan sesiones o fases. En las gráficas de cada grupo, «Los dos procesos» muestra la habituación a corto y largo plazo y la sensibilización.';
const DRINK =
  'Cada barra son los lametones por minuto a un tipo de agua en la prueba, por grupo. Cuanto más corta, más rechazo.';
const TWO_LEVERS =
  'En las gráficas del grupo, las barras muestran la proporción de presiones y de reforzadores en la palanca izquierda en toda la sesión, y la línea, la proporción de presiones minuto a minuto (50 % = la rata no prefiere ninguna).';

export const READINGS: Record<string, ChartReading> = {
  // ---- Capítulo 3-4: condicionamiento pavloviano y Rescorla-Wagner
  'supresion-condicionada': {
    read: SR_BLOCKS,
    book: 'Fig. 3.6: busca la curva del grupo emparejado bajando de 0,5 hacia 0 en los primeros bloques mientras el control se queda cerca de 0,5. En la extinción la curva vuelve a subir.',
  },
  'adquisicion-extincion': {
    read: `${V_SINGLE} Aquí hay un solo estímulo: V sube en la adquisición y baja en la extinción.`,
    book: 'Fig. 4.1 y 4.3: compara la forma, no los números. La curva sube rápido al principio y cada vez menos (negativamente acelerada) y la extinción tiene la misma forma, hacia abajo.',
  },
  'bloqueo-kamin': {
    read: SIGMA_TEST,
    book: `Fig. 3.15: en el libro el grupo de bloqueo casi no suprime ante la luz (razón alta) y el control sí. ${SIGMA_BOOK}`,
  },
  ensombrecimiento: {
    read: SIGMA_TEST,
    book: 'El libro lo describe sin figura: la luz entrenada en compuesto produce menos respuesta que la entrenada sola. Busca la barra del compuesto más corta.',
  },
  'inhibicion-condicionada': {
    read: V_SINGLE,
    book: 'Fig. 3.12 y 4.4: la luz queda cerca de 1, el ruido baja por debajo de 0 (inhibidor) y su suma se acerca a 0. Es la misma predicción de Rescorla-Wagner que dibuja la fig. 4.4.',
  },
  sobreexpectativa: {
    read: SIGMA_TEST,
    book: `Fig. 4.5: tras reforzar el compuesto, la respuesta a cada estímulo baja en el grupo de sobreexpectativa. ${SIGMA_BOOK}`,
  },
  'contingencia-rescorla': {
    read: V_CURVE,
    book: 'Fig. 3.14 y 4.6: con la misma cantidad de emparejamientos, positiva queda arriba, cero cerca de 0 y negativa por debajo de 0. El libro mide supresión; aquí se ve la V que la produce.',
  },
  'magnitud-ei': {
    read: V_CURVE,
    book: 'Fig. 4.2 (izquierda): cada curva se estabiliza en su propio λ. Mira dónde termina cada línea, no lo rápido que sube.',
  },
  'intensidad-ec': {
    read: V_CURVE,
    book: 'Fig. 4.2 (derecha): el tono fuerte sube más rápido, pero las dos curvas terminan en el mismo nivel. Mira la pendiente al principio.',
  },
  desbloqueo: {
    read: SIGMA_TEST,
    book: `Fig. 3.16: solo el grupo que pasa del choque débil al fuerte aprende sobre la luz. ${SIGMA_BOOK}`,
  },
  'validez-relativa': {
    read: 'Cada barra es el porcentaje del tiempo que el estímulo X provoca la respuesta en la prueba, como en el libro.',
    book: 'Fig. 3.17: la misma medida y la misma escala. El grupo correlacionado responde poco a X (cerca del 25 %) y el no correlacionado mucho (cerca del 80 %).',
  },
  'prueba-sumacion': {
    read: `${V_SINGLE} Las barras de la prueba muestran la respuesta predicha (ΣV) a la luz sola y a la luz con el ruido o con el tono.`,
    book: 'Fig. 3.12: el inhibidor (ruido) reduce la respuesta a la luz y el estímulo neutro (tono) no. Compara LN con L y LT con L.',
  },
  'prueba-retardo': {
    read: V_CURVE,
    book: 'Fig. 3.13: el inhibidor tarda más en volverse excitador que un estímulo nuevo. Busca la línea del ruido inhibidor partiendo por debajo de 0 y quedando debajo del control.',
  },
  'preexposicion-ei': {
    read: V_CURVE,
    book: 'Sin figura en el libro: el tono del grupo preexpuesto gana fuerza más despacio. En las gráficas de cada grupo mira también V(contexto), que sube en la fase 1.',
  },
  'controles-pseudocondicionamiento': {
    read: SIGMA_TEST,
    book: 'Fig. 3.11: el libro muestra los diseños de control, no resultados. Solo el grupo emparejado debería quedar alto; el grupo Solo EI responde algo por el miedo a la caja.',
  },
  // ---- Capítulo 2 y 6: bebedero y palomas
  'garcia-koelling': {
    read: DRINK,
    book: 'Fig. 2.19: las mismas barras. Con malestar, el sabor baja y el agua luminosa y ruidosa no; con choque, al revés. Busca la «X» que forman las barras.',
  },
  'aversion-un-ensayo': {
    read: 'Eje horizontal: bebidas de la extinción; eje vertical: consumo como proporción de la primera bebida, igual que el libro. Cada línea es un grupo.',
    book: 'Fig. 6.1: las dos curvas suben con la extinción; la del grupo probado a los 28 días empieza más baja que la del grupo probado al día siguiente (recuperación espontánea).',
  },
  'aversion-demora': {
    read: DRINK,
    book: 'Fig. 2.16C: el libro dibuja la aversión según la demora del malestar. Ordena las barras de 1 a 24 h: el consumo casi no cambia hasta 6 h y vuelve al nivel del control hacia 24 h.',
  },
  'premack-preferencia': {
    read: 'Cada recuadro es un grupo, ordenado de menor a mayor probabilidad base del reforzador. La barra clara son las presiones en la línea base y la oscura, con la contingencia; todas con la misma escala.',
    book: 'Fig. 7.18: el libro pone la probabilidad base en el eje horizontal y las presiones en el vertical. Los puntos suben de la rueda pesada a la sacarosa al 16 %, igual que las barras oscuras de arriba abajo.',
  },
  'premack-castigo': {
    read: 'La barra clara es el tiempo bebiendo en la línea base y la oscura, con la rueda motorizada. Si la oscura es más corta, correr castigó la bebida; si es más larga, la reforzó.',
    book: 'El libro lo describe sin figura (pp. 280-281): con sed, la bebida baja (castigo); sin sed, la bebida sube (reforzamiento) con la misma contingencia.',
  },
  'privacion-respuesta': {
    read: 'La barra clara es el tiempo bebiendo en la línea base y la oscura, con la contingencia. Solo sube en el grupo al que la contingencia deja con menos rueda que su nivel base.',
    book: 'El libro lo describe sin figura (pp. 281-282): una conducta menos preferida refuerza a una más preferida si la contingencia la priva por debajo de su nivel base.',
  },
  'distancia-minima': {
    read: 'Eje horizontal: la razón de cada grupo, de la más rica a la más pobre. Eje vertical: presiones (una línea) y bolitas obtenidas (la otra) en la sesión con la contingencia.',
    book: 'Fig. 7.20: el libro dibuja los mismos programas como rectas desde el origen y marca el punto más cercano al punto de felicidad. Las presiones de esos puntos suben y luego bajan, y la comida baja siempre, como las dos líneas de aquí.',
  },
  'interferencia-sabor': {
    read: 'Eje horizontal: las tres pruebas de sacarina; eje vertical: lametones por minuto como proporción de la primera bebida del experimento (antes del malestar). Cada línea es un grupo; más abajo, más aversión.',
    book: 'Fig. 6.2: el libro mide la preferencia por la sacarina, pero el orden es el mismo: la línea del grupo sin vinagre queda muy por debajo de la del grupo que probó vinagre en la demora, en las tres pruebas.',
  },
  'seguridad-aprendida': {
    read: DRINK,
    book: 'Fig. 6.3B: el libro mide mililitros de vinagre. El grupo 2 (preparación) bebe más que el grupo 1; el grupo 3 (preparación y vainilla) vuelve a beber menos que el grupo 2.',
  },
  'potenciacion-olor': {
    read: DRINK,
    book: 'Fig. 6.5B: el libro cuenta lametones al agua con olor (× 100). La barra O-O queda alta y la barra OT-O muy baja: el sabor potenció el olor.',
  },
  'autopreparacion-ec': {
    read: 'Eje horizontal: bloques de 4 ensayos con comida (las presentaciones de preparación no cuentan); eje vertical: entradas al comedero durante el EC menos las del mismo tiempo antes, como la fig. 4.11B. Cada línea es un grupo.',
    book: 'Fig. 4.11B: las tres curvas suben, pero la del grupo preparado con el mismo EC queda por debajo en todos los bloques; la del grupo preparado con otro EC queda cerca del control.',
  },
  reconsolidacion: {
    read: 'Comparación de grupos: una barra por grupo con el porcentaje del tono que la rata pasa congelada en la prueba del día 3. En cada grupo, la gráfica de V muestra cuánto pierde el tono justo después de la reactivación.',
    book: 'Fig. 5.8: el libro dibuja los tres ensayos de la prueba; el grupo del vehículo se congela cerca del 70 % y el de la anisomicina cerca del 20 %. Compara esas dos barras; la del grupo sin reactivación es el control que el libro menciona en el texto.',
  },
  'tolerancia-morfina': {
    read: 'Arriba, eje horizontal: inyecciones, una por día; eje vertical: segundos que tarda la rata en lamerse una pata sobre la placa caliente. Una latencia larga significa que la morfina le quita el dolor. Abajo, la latencia media de cada grupo en las dos pruebas en el cuarto A.',
    book: 'Fig. 2.12: a la izquierda, la latencia baja con las inyecciones (tolerancia); a la derecha, en la prueba el grupo del mismo cuarto tiene una latencia corta y el del cuarto distinto, una larga. La prueba con salina no está en la figura: el texto da 4.4 s en el cuarto de la droga y 9.1 s en el otro.',
  },
  automoldeamiento: {
    read: 'Eje horizontal: bloques de 20 ensayos; eje vertical: picotazos por segundo a la tecla iluminada, como la fig. 3.7B.',
    book: 'Fig. 3.7B: la curva del grupo emparejado sube después de unos 40 ensayos hasta cerca de 1 picotazo por segundo; el control aleatorio se queda abajo.',
  },
  'seguimiento-senales': {
    read: 'Cada par de barras es el porcentaje de tiempo junto a la tecla cuando está encendida y en el mismo tiempo antes, en los últimos ensayos.',
    book: 'Fig. 2.13: compara cada grupo con su propio «antes». El positivo se acerca a la tecla, el negativo se aleja y el aleatorio queda igual.',
  },
  'generalizacion-color': {
    read: GEN,
    book: 'Fig. 8.8: un gradiente con el máximo en 580 nm que baja hacia los dos lados. Compara la forma de campana.',
  },
  'gradiente-entrenamiento': {
    read: 'Eje horizontal: frecuencia del tono de prueba; eje vertical: porcentaje del total de picotazos, como la fig. 8.9. Cada línea es un grupo.',
    book: 'Fig. 8.9: el control queda casi plano, el grupo tono/silencio forma una campana en 1000 Hz y el grupo 1000/950 Hz la campana más aguda.',
  },
  'gradientes-excitatorio-inhibitorio': {
    read: GEN,
    book: 'Fig. 8.10: un grupo forma una campana con el máximo en la línea vertical y el otro una «V» con el mínimo en la vertical: la inhibición también se generaliza.',
  },
  'desplazamiento-maximo': {
    read: GEN,
    book: 'Fig. 8.12: el control tiene su máximo en 550 nm. En los grupos con S− el máximo se corre lejos del S−, a 530-540 nm, más con S− = 555 nm.',
  },
  transposicion: {
    read: 'Cada barra es el porcentaje de veces que la paloma eligió la primera tecla de cada par de brillos.',
    book: 'Fig. 8.13: el libro explica la transposición sumando los gradientes de excitación e inhibición. Busca la preferencia por 8 sobre 6 y cómo se invierte con 10 frente a 8.',
  },
  'igualacion-demorada': {
    read: 'Eje horizontal: demora entre la muestra y la elección (s); eje vertical: porcentaje de aciertos (50 % = azar). Cada línea es un grupo.',
    book: 'Fig. 8.21: las curvas bajan con la demora, y la de 15 picotazos a la muestra queda por encima de la de 1.',
  },
  'laberinto-radial': {
    read: 'Cada par de barras compara cuántos brazos distintos visitó la rata en sus primeras elecciones (tantas como brazos tiene el laberinto) con lo que haría eligiendo al azar.',
    book: 'Sin figura (pp. 328-329): con 8 brazos, las ratas visitan unos 7,5 distintos en las 8 primeras elecciones; con 17 brazos, más de 14 en las 17 primeras. Al azar serían unos 5,3 y 10,9.',
  },
  'radial-rotacion': {
    read: 'Para cada grupo, la barra oscura es el porcentaje de elecciones tras la pausa que fueron a objetos aún no visitados, y la clara, a brazos aún no recorridos.',
    book: 'Fig. 8.23: sin cambios, ambas barras están altas. Con la rotación, la rata sigue a los objetos (barra oscura alta) y los brazos quedan al azar. Con la transposición, ambas caen al azar.',
  },
  'radial-codigo': {
    read: 'Eje horizontal: elección tras la que llegó la pausa; eje vertical: errores después de la pausa, por encima de los del control en el mismo punto.',
    book: 'Fig. 8.24A: la curva sube hasta la mitad del ensayo y baja después. La pausa estorba más cuando la lista que hay que recordar es más larga: los brazos visitados al principio, los que faltan al final.',
  },
  'piscina-morris': {
    read: 'Para cada grupo, la barra oscura son los segundos que tardó en llegar a la plataforma en el ensayo de prueba, y la clara, los segundos que nadó en el cuadrante noreste, donde estaba la plataforma en el entrenamiento. En la pestaña Caja, la línea azul es el recorrido de la rata.',
    book: 'Fig. 8.34: el libro dibuja los recorridos. El mismo lugar y el control van casi en línea recta a la plataforma; el lugar nuevo da vueltas primero donde estaba antes.',
  },
  'piscina-bloqueo': {
    read: 'Cada barra son los segundos, de 60, que la rata nadó en el cuadrante donde estaba la plataforma, en la prueba sin faro ni plataforma. La barra gris es el azar: un cuarto del tiempo.',
    book: 'Fig. 8.36B: el grupo de bloqueo queda cerca del azar y los dos controles muy por encima, con unos 24 a 26 s.',
  },
  'interferencia-proactiva': {
    read: 'Cada par de barras es el porcentaje de aciertos cuando la muestra anterior fue igual o distinta.',
    book: 'Sin figura (pp. 327-328): con intervalos cortos se acierta menos cuando la muestra anterior fue distinta; con intervalos largos la diferencia desaparece.',
  },
  'categorizacion-palomas': {
    read: 'Eje horizontal: imágenes por categoría en el entrenamiento; eje vertical: aciertos en la prueba, con imágenes viejas y nuevas (25 % = azar).',
    book: 'Fig. 8.5: las imágenes nuevas se aciertan más cuanto más grande fue la categoría, y las viejas, un poco menos.',
  },
  // ---- Capítulo 4: atención
  'inhibicion-latente': {
    read: V_CURVE,
    book: 'Sin figura: con Pearce-Hall y Mackintosh, la línea del preexpuesto sube más despacio que la del control; con Rescorla-Wagner no hay diferencia.',
  },
  'hall-pearce': {
    read: 'Eje horizontal: bloques de 2 ensayos de la fase 2; eje vertical: razón de supresión (0,5 = sin miedo; 0 = miedo máximo). Cada línea es un grupo con un modelo.',
    book: 'Fig. 4.8: el grupo 1 (tono ya entrenado) suprime más despacio que el grupo 2. Pearce-Hall reproduce ese orden y Mackintosh lo invierte.',
  },
  'mackintosh-turner': {
    read: `${SR_TEST} Cada grupo aparece con dos modelos.`,
    book: 'Fig. 4.7: el grupo 2 suprime menos ante la luz que el grupo 1. Mackintosh lo reproduce y Rescorla-Wagner deja a los dos grupos iguales.',
  },
  // ---- Capítulo 5: memoria, extinción y ocasión
  'retencion-miedo': {
    read: SR_TEST,
    book: `Fig. 5.1: compara cada par 1 día / 60 días: casi iguales. Y compara las intensidades: más choque, barras más cortas. ${SR_BOOK}`,
  },
  'olvido-inhibicion': {
    read: `${SR_TEST} Cada grupo tiene dos barras: el tono solo (B) y el tono con el inhibidor (BX).`,
    book: 'Fig. 5.2: a 1 día la barra BX es mucho más alta que la B (el inhibidor funciona); a 35 días las dos quedan iguales (la inhibición se olvidó).',
  },
  'clave-recordatoria': {
    read: SR_TEST,
    book: `Fig. 5.3: sin recordatorio y con el recordatorio de 72 h las barras son altas; con 24 h y 10 min, cortas. ${SR_BOOK}`,
  },
  'olvido-contexto': {
    read: SR_TEST,
    book: `Fig. 5.4: la barra de la caja B es más alta (olvido) que la de A, y el recordatorio la vuelve corta. ${SR_BOOK}`,
  },
  'renovacion-aba': {
    read: SR_TEST,
    book: `Fig. 5.5: Ext-A queda alta (sin miedo), Ext-B baja y NE más baja aún. ${SR_BOOK}`,
  },
  'renovacion-variantes': {
    read: SIGMA_TEST,
    book: 'Sin figura: el miedo vuelve en ABA, AAB y ABC, y no en AAA. ABA es el más fuerte.',
  },
  'recuperacion-espontanea': {
    read: SR_TEST,
    book: `Fig. 5.7: las barras se acortan cuanto más tiempo pasó desde la extinción; con Rescorla-Wagner no hay recuperación. ${SR_BOOK}`,
  },
  restablecimiento: {
    read: SIGMA_TEST,
    book: 'Sin figura: el miedo vuelve solo cuando los choques sueltos se dieron en la misma caja de la prueba.',
  },
  'readquisicion-rapida': {
    read: SR_BLOCKS,
    book: 'Sin figura: la curva del tono ya extinguido baja hacia 0 antes que la de la luz nueva.',
  },
  'espaciamiento-ensayos': {
    read: SIGMA_TEST,
    book: 'Fig. 3.10: el libro muestra que lo que importa es la razón entre el intervalo entre ensayos y la duración del EC. El espaciado aprende más; el masivo y el masivo lento, igual.',
  },
  'bloqueo-supresion': {
    read: SR_TEST,
    book: `Fig. 3.15: la barra del bloqueo queda alta (sin miedo a la luz) y la del control, cerca de 0. ${SR_BOOK}`,
  },
  'entrada-comedero': {
    read: `${V_CURVE} En las gráficas de cada grupo, las entradas al comedero durante el tono y antes del tono.`,
    book: 'Fig. 3.8: el libro mide entradas durante el tono menos las de antes. El grupo emparejado sube y el no emparejado no; en la extinción la respuesta baja.',
  },
  'revaluacion-ei': {
    read: SR_TEST,
    book: `Fig. 3.3: el libro muestra el diseño de Rescorla. El grupo habituado al EI tiene la barra más alta (menos miedo) que el control. ${SR_BOOK}`,
  },
  'segundo-orden': {
    read: SIGMA_TEST,
    book: 'Fig. 3.4 (diseño): los dos grupos de segundo orden responden y el control no; extinguir la luz casi no cambia la respuesta al tono.',
  },
  'precondicionamiento-sensorial': {
    read: SIGMA_TEST,
    book: 'Fig. 3.4 (diseño): el grupo de precondicionamiento responde, pero extinguir la luz le quita casi toda la respuesta al tono. Compáralo con el segundo orden.',
  },
  'patron-negativo': {
    read: `${SIGMA_TEST} Cada modelo tiene tres barras: A, B y el compuesto AB.`,
    book: 'Fig. 4.17: con Rescorla-Wagner AB queda por encima de A y B (no resuelve la tarea); con la clave única y con Pearce, AB queda por debajo.',
  },
  'patron-positivo': {
    read: `${SIGMA_TEST} Cada modelo tiene tres barras: A, B y el compuesto AB.`,
    book: 'Fig. 4.17: los tres modelos responden más a AB; con la clave única y con Pearce, A y B quedan casi en 0.',
  },
  'agregar-quitar-estimulos': {
    read: 'Cada barra es el porcentaje de respuesta condicionada en la prueba con A, AB y ABC, por modelo y por estímulo entrenado.',
    book: 'Fig. 4.18B: la misma medida. Con elementos reemplazados, agregar estímulos baja poco la respuesta y quitarlos la baja mucho, como en los datos; Pearce predice lo mismo en los dos casos.',
  },
  'pearce-redhead': {
    read: `${SIGMA_TEST} Cada grupo tiene la barra del compuesto reforzado y la del no reforzado.`,
    book: 'Sin figura (p. 151): compara la distancia entre las dos barras de cada grupo. Con Pearce la diferencia AC/ABC es menor que A/AB.',
  },
  'ocasion-serial-simultaneo': {
    read: `${SIGMA_TEST} Cada grupo tiene la barra del compuesto y la del tono solo.`,
    book: 'Fig. 5.10-5.12: los dos grupos responden al compuesto y no al tono solo. En las gráficas de cada grupo verás de dónde sale la respuesta: del tono en el serial y de la luz en el simultáneo.',
  },
  'ocasion-extincion-rasgo': {
    read: SIGMA_TEST,
    book: 'Sin figura: tras extinguir la luz, el serial conserva la respuesta al compuesto y el simultáneo la pierde.',
  },
  'ocasion-rasgo-negativo': {
    read: SIGMA_TEST,
    book: 'Fig. 5.13: con el procedimiento serial la luz sigue apagando la respuesta al tono aunque se haya emparejado con comida; con el simultáneo, no.',
  },
  'sistemas-conducta-duracion': {
    read: 'Dos paneles de barras, últimos 10 ensayos: A, entradas al comedero por minuto de EC (búsqueda focal); B, recorridos de la caja por minuto de EC (búsqueda general), ambas menos las de antes del EC.',
    book: 'Fig. 5.19: el EC corto produce sobre todo búsqueda focal y el largo, búsqueda general. Compara los dos paneles a la vez.',
  },
  // ---- Capítulos 2, 7 y 9: operante
  moldeamiento: {
    read: 'En cada grupo, las barras muestran qué hace la rata ahora y el contorno, qué hacía al empezar. Debajo, presiones por minuto y el registro acumulativo.',
    book: 'Fig. 2.7: la distribución de conductas se corre hacia la palanca con el moldeamiento. Compara el contorno (inicio) con las barras (ahora).',
  },
  'discriminacion-luz': {
    read: `${CUMULATIVE} La última gráfica separa las presiones por minuto con la luz encendida y apagada, como la fig. 7.5.`,
    book: 'Fig. 7.5: las dos curvas empiezan juntas y se separan: con luz suben y sin luz bajan.',
  },
  'ley-del-efecto': {
    read: CUMULATIVE,
    book: 'Fig. 2.6: el libro muestra la curva de aprendizaje de Thorndike. Aquí la tasa sube desde casi 0 y se estabiliza, y el registro acumulativo se hace más empinado.',
  },
  'programas-reforzamiento': {
    read: `${RATE_BLOCKS} En las gráficas de cada grupo, el registro acumulativo muestra el patrón de cada programa.`,
    book: 'Fig. 7.7 y 7.8: compara el registro acumulativo de cada grupo: escalones con pausa en RF, línea recta empinada en RV, festón en IF y recta moderada en IV.',
  },
  'extincion-operante': {
    read: CUMULATIVE,
    book: 'Fig. 2.14: busca el aumento breve de la tasa al empezar la extinción (estallido) y la caída gradual después; en el registro acumulativo la línea se aplana.',
  },
  'magnitud-reforzador': {
    read: RATE_BLOCKS,
    book: 'Fig. 2.17: la línea de 4 bolitas sube antes y queda más alta.',
  },
  'demora-reforzador': {
    read: RATE_BLOCKS,
    book: 'Fig. 2.15A: el libro dibuja el aprendizaje según la demora. Aquí, la línea sin demora sube primero, la de 4 s más tarde y la de 16 s apenas despega.',
  },
  'frustracion-doble-corredor': {
    read: 'Eje horizontal: bloques de 8 ensayos (los cuatro últimos son la prueba); eje vertical: velocidad en el segundo corredor, en pies por segundo. En la prueba, el grupo experimental tiene dos líneas, según haya comido o no en la meta 1; el control, una.',
    book: 'Fig. 9.11: tras la meta 1 vacía, el grupo experimental llega a unos 3 pies/s; tras comer ahí, y en el control que nunca comió en A1, se queda en unos 2,5.',
  },
  'contraste-negativo': {
    read: RATE_BLOCKS,
    book: 'Fig. 9.8 y 9.9: tras el cambio de fase la línea del grupo 4 → 1 cae por debajo de la del grupo que siempre tuvo 1 bolita y luego se recupera (en el simulador, en minutos; en el libro, en días).',
  },
  'privacion-extincion': {
    read: RATE_BLOCKS,
    book: 'Fig. 9.1: después del cambio a extinción, la línea de 22 h queda por encima de la de 3 h y tarda más en bajar.',
  },
  'reforzamiento-parcial': {
    read: RATE_BLOCKS,
    book: 'Fig. 9.13: en la extinción la línea del parcial baja mucho más despacio que la del continuo.',
  },
  'ley-de-igualacion': {
    read: 'Cada punto es una rata: eje horizontal, porcentaje de reforzadores obtenidos en la palanca izquierda; eje vertical, porcentaje de presiones en ella. La diagonal punteada es la igualación perfecta.',
    book: 'Fig. 7.9: los mismos ejes. Los puntos caen cerca de la diagonal; si quedan algo más cerca del 50 % que la diagonal, es subigualación.',
  },
  'eleccion-razon': {
    read: TWO_LEVERS,
    book: 'Sin figura (pp. 263-264): con RV/RV la proporción de presiones se va casi al 100 % en la palanca rica; con IV/IV se queda repartida.',
  },
  'hiperbola-herrnstein': {
    read: 'Cada punto es una rata: eje horizontal, reforzadores por hora; eje vertical, presiones por minuto. La curva punteada es la hipérbola de Herrnstein ajustada.',
    book: 'Fig. 7.11: la misma curva. La tasa sube rápido con poco reforzamiento y se aplana con mucho.',
  },
  'reforzamiento-condicionado': {
    read: RATE_BLOCKS,
    book: 'Sin figura (pp. 254-255): en la última fase, la línea del grupo cuya presión enciende la luz sube y la del control no.',
  },
  'cadena-conducta': {
    read: RATE_BLOCKS,
    book: 'Fig. 7.6 (diagrama): en las gráficas de cada grupo compara la tasa en cada eslabón: en la cadena, más rápida cerca de la comida.',
  },
  'clic-demora': {
    read: RATE_BLOCKS,
    book: 'Sin figura (p. 255): la línea con clic queda entre la de sin demora y la de 8 s sin clic, más cerca de la primera.',
  },
  autocontrol: {
    read: 'En las gráficas de cada grupo, cada barra es el porcentaje de elecciones de la recompensa grande según cuánto antes de ella se elige.',
    book: 'Fig. 7.14: el porcentaje sube cuanto más lejos de las recompensas se elige (autocontrol) y es más alto cuando la recompensa grande es de 5 bolitas.',
  },
  'curva-demanda': {
    read: 'Eje horizontal: precio (presiones por bolita, en escala logarítmica); eje vertical: bolitas consumidas por sesión. Cada línea es un reforzador.',
    book: 'Fig. 7.15: la curva de la comida queda casi plana (inelástica) y la del lujo cae enseguida (elástica).',
  },
  'sustitutos-complementos': {
    read: 'En las gráficas de cada grupo, eje horizontal: precio de A; eje vertical: unidades consumidas por día de A y de B.',
    book: 'Fig. 7.16: A baja en los tres casos; mira B: sube con sustitutos, queda plana con independientes y baja con complementos.',
  },
  'aprendizaje-incentivo': {
    read: 'Cada barra son las presiones por minuto en la prueba de extinción, por grupo.',
    book: 'Fig. 9.4A: el hambre alta solo aumenta las presiones en el grupo que antes comió bolitas con hambre alta.',
  },
  'aprendizaje-incentivo-saciedad': {
    read: 'Cada barra son las presiones por minuto en la prueba de extinción, por grupo.',
    book: 'Fig. 9.4B: la poca hambre solo reduce las presiones en el grupo que antes comió bolitas casi saciado.',
  },
  'ondansetron-devaluacion': {
    read: TWO_LEVERS,
    book: 'Fig. 10.19B: en la prueba la rata presiona más la palanca del líquido probado con ondansetrón (izquierda): la proporción de presiones queda por encima del 50 %.',
  },
  'pit-especifico-general': {
    read: 'Cada barra son las presiones por minuto en la prueba: sin señal (línea base), con la señal del mismo resultado, del otro resultado y de un alimento distinto.',
    book: 'Fig. 9.16B y C: con hambre suben «mismo resultado» y «general»; sin hambre solo queda «mismo resultado».',
  },
  // ---- Tiempo y SOP
  'intervalo-huella': {
    read: V_CURVE,
    book: 'Fig. 2.16A y 4.15B: cuanto más larga la huella, más baja la curva. Compara dónde termina cada línea.',
  },
  'arreglos-temporales': {
    read: V_CURVE,
    book: 'Fig. 3.9 (diagrama) y 4.15: la demora queda arriba, la huella más abajo y el hacia atrás por debajo de 0 (inhibidor).',
  },
  'sop-hacia-atras': {
    read: V_CURVE,
    book: 'Fig. 4.15C: el tono justo después del choque queda por encima de 0; a 10 s, por debajo (inhibidor); a 5 min, en 0.',
  },
  'procedimiento-pico': {
    read: 'Arriba, eje horizontal: segundos desde que se enciende la luz; eje vertical: presiones por minuto en los ensayos sin comida. Abajo, las mismas curvas con el tiempo como proporción del intervalo.',
    book: 'Fig. 8.28: arriba, picos en 20 y 40 s, el de 40 más ancho; abajo, las dos curvas se superponen (propiedad escalar).',
  },
  'inhibicion-demora': {
    read: 'Eje horizontal: proporción del tono transcurrida; eje vertical: razón de supresión en los últimos 10 ensayos. Cada línea es una duración del tono.',
    book: 'Fig. 8.29A: la supresión crece hacia el final del tono y las cuatro curvas se superponen.',
  },
  'biseccion-temporal': {
    read: 'Eje horizontal: duración de prueba como múltiplo de la señal corta; eje vertical: porcentaje de elecciones de «larga». La marca ×2 es la media geométrica.',
    book: 'Sin figura: las dos curvas cruzan el 50 % cerca de ×2 y se superponen.',
  },
  // ---- Capítulo 10: castigo, evitación y acción
  'demora-castigo': {
    read: PUNISH,
    book: 'Fig. 2.15B: la línea del castigo inmediato baja más que la del demorado; el control se queda cerca de 0,5.',
  },
  'intensidad-castigo': {
    read: PUNISH,
    book: 'Fig. 2.17B: las líneas se ordenan por intensidad: 0,1 mA casi en 0,5 y 2 mA cerca de 0.',
  },
  'castigo-dos-palancas': {
    read: `${TWO_LEVERS} El estado del grupo muestra el miedo a la caja (E-C) y la asociación presión-choque (R-C) de cada palanca.`,
    book: 'Fig. 10.14-10.15: la proporción de presiones en la palanca castigada (izquierda) baja por debajo del 50 %. Primero bajan las dos palancas y luego se recupera la derecha.',
  },
  'evitacion-senalada': {
    read: 'En las gráficas de cada grupo, eje horizontal: bloques de 10 ensayos; eje vertical: ensayos con evitación (presiona durante el aviso) y con escape (presiona durante el choque).',
    book: 'Fig. 10.1-10.3: la evitación sube con el entrenamiento, más en el grupo cuya presión apaga el tono.',
  },
  'evitacion-sidman': {
    read: 'En las gráficas de cada grupo, eje horizontal: minutos en bloques de 5; las líneas son presiones por minuto y choques por minuto.',
    book: 'Fig. 10.4: con respuesta-choque de 20 s las presiones suben y los choques bajan; con 2,5 s no.',
  },
  'lugar-respuesta': {
    read: 'En la comparación y en las gráficas de cada grupo, eje horizontal: bloques de 8 ensayos; eje vertical: porcentaje de ensayos en que la rata fue al brazo con comida. 50 % es el azar.',
    book: 'Fig. 7.3 muestra el laberinto; el texto (p. 250) dice que el grupo de lugar aprendió claramente mejor que el de respuesta. En el original, todas las ratas de lugar aprendieron en unos 8 ensayos y varias de respuesta no llegaron a aprender.',
  },
  'aprendizaje-latente': {
    read: 'En la comparación, eje horizontal: ensayos (uno por día); eje vertical: errores, es decir, callejones sin salida en que entró la rata. Arriba, el laberinto visto desde arriba; los puntos bajo el pasillo muestran cuánto sabe la rata de cada punto de elección.',
    book: 'Fig. 7.4B: NR baja poco (de unos 9 a unos 7 errores), R baja poco a poco hasta unos 3, y NR-R cae de golpe tras la primera comida (ensayo 11) hasta el nivel de R o por debajo.',
  },
  'evitacion-transferencia': {
    read: 'En la comparación, cada barra son los cruces por minuto: en los 30 s antes de cada estímulo (línea base), durante el tono (EC+) y durante la luz (EC−). En las gráficas del grupo, la línea de cruces y choques por minuto y, al final, las mismas barras.',
    book: 'Fig. 9.15 (perros): línea base 15, EC+ 26 y EC− 4 respuestas por minuto. Lo que importa es el orden: el EC+ sube la evitación por encima de la línea base y el EC− la baja por debajo.',
  },
  'evitacion-respuesta-bolles': {
    read: 'En la comparación, un panel por aparato; cada barra es el porcentaje de ensayos en que la rata respondió durante el aviso, antes del choque (la medida de la fig. 10.5). En las gráficas de cada grupo, eje horizontal: bloques de 10 ensayos.',
    book: 'Fig. 10.5: caja de dos compartimentos 70, 40, 31 y 9 %; rueda 85, 75, 38 y 26 % (apaga y evita, solo evita, solo apaga, ninguna).',
  },
  'congelamiento-evitacion': {
    read: 'En la comparación, eje horizontal: bloques de 5 minutos (el primero es el inicio, igual para los dos grupos); eje vertical: porcentaje del tiempo que la rata pasó congelada.',
    book: 'Fig. 10.8A: el grupo que evita congelándose queda cerca del 100 %; el castigado baja en pocos minutos a un 60 % y se queda ahí.',
  },
  'desamparo-aprendido': {
    read: 'Cada barra es el porcentaje de choques escapados o evitados en la prueba, como la fig. 10.11.',
    book: 'Fig. 10.11: la misma medida. Escapables y sin choques cerca del 75 %; inescapables cerca del 25 %. La inmunización protege.',
  },
  'devaluacion-reforzador': {
    read: TWO_LEVERS,
    book: 'Fig. 10.17: en la prueba la rata presiona menos la palanca de la comida devaluada (izquierda): la proporción de presiones queda por debajo del 50 %.',
  },
  'senal-respuesta-resultado': {
    read: 'En la comparación, cada barra son las presiones por minuto en la prueba en extinción: palanca izquierda (R1) y derecha (R2), con la luz y con el ruido. En las gráficas del grupo, la proporción de presiones en la izquierda y las presiones por minuto de cada palanca.',
    book: 'Fig. 10.22B: con la luz, R2 (que con la luz daba la consecuencia devaluada) queda más baja que R1; con el ruido, R1 más baja que R2.',
  },
  'sobreentrenamiento-habito': {
    read: 'Cada barra son las presiones por minuto en la prueba de extinción, por cantidad de entrenamiento y devaluación.',
    book: 'Fig. 10.23: con 2 y 5 sesiones la barra devaluada es mucho más corta; con 20 sesiones casi igual (hábito).',
  },
  supersticion: {
    read: 'En las gráficas de cada grupo, eje horizontal: segundos desde la última bolita; eje vertical: probabilidad de cada conducta (bebedero, rueda, comedero, otras).',
    book: 'Fig. 10.13B: con TF, beber y la rueda aparecen después de comer y el comedero sube al final del intervalo; con TV no hay pico final.',
  },
  // ---- Habituación
  'habituacion-sobresalto': {
    read: HAB,
    book: 'Fig. 2.3C: la respuesta baja en la sesión 1, sube algo al empezar la 2 (recuperación espontánea parcial, más con 1 día) y vuelve a bajar más rápido.',
  },
  'habituacion-orientacion': {
    read: HAB,
    book: 'Fig. 2.3B: el porcentaje de orientación baja de un día a otro, primero rápido y luego despacio.',
  },
  'habituacion-especificidad': {
    read: HAB,
    book: 'Fig. 2.4-2.5: en el último bloque, el tono nuevo responde alto (especificidad) y el ruido tras el destello sube (deshabituación).',
  },
  sensibilizacion: {
    read: HAB,
    book: 'Fig. 2.5B: el ruido débil y el moderado bajan; el intenso se mantiene alto al principio y baja muy despacio.',
  },
  'habituacion-espaciamiento': {
    read: HAB,
    book: 'Sin figura: durante el entrenamiento el masivo queda más bajo; en la prueba se invierte y el masivo responde más.',
  },
};
