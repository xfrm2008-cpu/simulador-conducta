# Decisiones de diseño

## 1. Motor separado de la interfaz

`src/engine/` no importa nada del DOM. Se puede ejecutar en el hilo principal, en un Web Worker o en Node (las pruebas lo hacen así). La interfaz solo envía mensajes (`src/worker/messages.ts`) y recibe instantáneas del estado.

## 2. Determinismo con semilla

- Todo el azar pasa por `Rng` (`src/engine/rng.ts`, generador sfc32 sembrado con splitmix32). El motor nunca llama a `Math.random()`.
- El orden de los ensayos y los intervalos entre ensayos se sortean al crear la sesión. La misma semilla y el mismo protocolo producen exactamente los mismos eventos y los mismos valores, y hay pruebas que lo verifican.
- En los experimentos con varios grupos, cada grupo recibe una semilla derivada de la semilla principal (`groupSeed`), de modo que los grupos no comparten el mismo orden de ensayos pero el experimento completo es reproducible.

## 3. Paso de tiempo fijo

- La simulación avanza en pasos de **50 ms de tiempo simulado** (`TICK_MS`). Es lo bastante fino para la temporización de estímulos y respuestas de una rata y lo bastante grueso para simular horas de sesión en poco tiempo de cálculo.
- `FixedStepRunner` convierte el tiempo real transcurrido × velocidad (x1, x10, x100) en un número entero de pasos. Como el paso no cambia, **los resultados son idénticos a cualquier velocidad**; hay una prueba que compara x1 con x100.
- Hay un tope de pasos por llamada para que un equipo lento no se bloquee intentando recuperar tiempo atrasado.

## 4. Web Worker

- La simulación corre en `src/worker/simulation.worker.ts`. El worker envía actualizaciones a ~30 Hz, sin importar la velocidad: a x100 se agrupan muchos ensayos en un solo mensaje, en lugar de dibujar cada paso.
- La lógica del worker está en `SimulationHost`, sin dependencias de `self`, para poder probarla en Node.
- La interfaz dibuja con `requestAnimationFrame` solo cuando llegó información nueva.

## 5. Protocolos como datos JSON

`PavlovianProtocol` (`src/engine/protocol.ts`) es JSON puro: estímulos, contexto, parámetros del modelo y fases con sus tipos de ensayo. Tiene un campo `version` para poder migrar protocolos guardados si el formato cambia. Las plantillas de experimentos clásicos (`src/engine/templates.ts`) son protocolos con referencia a la página del libro.

- Los diseños con grupo control se expresan como varios protocolos (uno por grupo) que se ejecutan lado a lado.
- Una fase con `learning: false` presenta ensayos de prueba sin modificar las fuerzas asociativas.
- Un ensayo sin estímulos con EI es un EI no señalado; sin EI, es una exposición al contexto solo (solo válido si el contexto está activo como estímulo).

## 6. La conducta la decide el motor; la interfaz solo la anima

- `RatBehavior` (`src/engine/ratBehavior.ts`) decide en cada paso qué hace la rata: explorar, presionar, comer, congelarse o sobresaltarse con el choque. Esas son las respuestas que se miden (presiones, congelamiento, razón de supresión) y deben ser reproducibles.
- La caja 2D (`src/ui/skinnerBox.ts`) solo traduce ese estado a una escena: dónde está la rata, su postura y el estado de la palanca, el comedero, las luces, el altavoz y la rejilla. El vagabundeo de la rata por la caja usa `Math.random()` porque es decorativo y no afecta a ningún dato.
- A x10 y x100 la escena muestra el estado más reciente en cada actualización; los contadores y las gráficas muestran todos los datos.
- La caja se dibuja con Canvas 2D, con figuras simples (elipses y rectángulos) y sin imágenes, para que la carga siga siendo liviana y el dibujo barato en gráficos integrados.

## 6b. Tipos de sesión

- `PavlovianSession` (por ensayos), `OperantSession` (operante libre, por fases con un programa de reforzamiento, incluidos los programas múltiples con estímulos discriminativos) y `ShapingSession` (moldeamiento) comparten el paso fijo, la semilla y la forma de la instantánea que necesita la caja (`activeCues`, `usOn`, `rat`).
- Las plantillas aceptan cualquiera de los dos protocolos (`AnyProtocol`; los operantes llevan `kind: 'operant'`). El worker crea la sesión adecuada y envía, además de los ensayos, las presiones, los reforzadores y los registros por minuto nuevos, para que la interfaz dibuje el registro acumulativo sin recibir todo el historial en cada mensaje.
- En el moldeamiento, el botón "Dar bolita" envía al worker un mensaje `reinforce`; si la simulación está en pausa, la bolita se aplica al instante. Una sesión manual es reproducible solo con los mismos clics, porque son una entrada externa; el ayudante automático es determinista con la semilla.
- El registro acumulativo muestra por defecto una tira de 5 minutos que avanza como el papel de un registrador (así se ven las pausas y el festón) y la sesión completa al terminar; el estudiante puede cambiarlo.

## 7. Estilo y recorrido por el libro

- Estilo con la identidad de **Samay, Psicología integral** (desde la entrega 39; antes era una paleta de verdes y tierra): azul marino #251777 para títulos y botones principales, naranja #FA7F00 como acento, azul #7184F4 y celeste #A6B2F6 de apoyo y gris neutro #E8E9EE de fondo, con esquinas redondeadas. Los textos pequeños de color usan un azul más oscuro (#4A5BD0) para cumplir el contraste mínimo de lectura. Tipografía: Montserrat Medium para el texto (la de la marca) y Krona One para los títulos, como sustituto libre de Benzin Semibold, que es de pago (al principio era Unbounded, pero sus muescas en la d, la a o la u se veían como letras recortadas); las dos van incluidas en el sitio (unos 58 kB) para no depender de servicios externos. La caja de la rata es de madera clara con viruta bajo la rejilla, en lugar de acero y gris de laboratorio.
- Solo fuentes del sistema (títulos con Georgia o similar) y CSS; sin imágenes ni fuentes web, para no aumentar la carga inicial.
- La barra lateral es el índice del libro (`src/content/chapters.ts`): cada capítulo lista todos sus experimentos en el orden del libro, con páginas y figura. Los disponibles tienen un botón **Simular**; los demás se marcan como "próximamente", "con palomas, más adelante" o "para leer en el libro".
- Cada experimento tiene su dirección propia (`#supresion-condicionada`, `#bloqueo-kamin`…), para que un docente pueda compartir el enlace directo.

## 6c. Dos modelos asociativos detrás de una interfaz

`PavlovianSession` no usa Rescorla-Wagner directamente sino `AssociativeModel` (`src/engine/associativeModel.ts`), con tres implementaciones: `RWModel` (la de siempre), `RetrievalModel` (extinción dependiente del contexto, cap. 5) y `AttentionModel` (Pearce-Hall o Mackintosh, cap. 4). Así las plantillas de los caps. 3-4 siguen dando exactamente los mismos números, cada protocolo elige su modelo y el modelo temporal podrá añadirse igual. Las plantillas de atención usan esto para comparar modelos sobre el mismo protocolo, un grupo por modelo. Las cajas (A, B, C) y los días de descanso son datos de cada fase.

## 6c-bis. Un modelo en tiempo real dentro de la sesión por ensayos

SOP necesita saber cuándo ocurre cada cosa, no solo qué ocurre en el ensayo. `PavlovianSession` ya construye cada ensayo como una secuencia de segmentos (intervalo entre ensayos, EC, huella, EI). Con `timing: {model: 'sop'}`, al terminar cada ensayo se pasa esa línea de tiempo a `SOPModel.trialTimed`, que integra la activación de los nodos. Así no hace falta una segunda sesión y la rata, la caja y las gráficas funcionan igual.

## 6d. Sesiones de elección

La elección entre dos palancas es un tipo de sesión propio (`ChoiceSession`, protocolo `kind: "choice"`) en lugar de una opción de `OperantSession`: tiene dos programas a la vez, demora de cambio y otra tabla de datos (presiones y reforzadores por palanca y minuto). Comparte con la sesión operante los parámetros de la rata (`DEFAULT_OPERANT_PARAMS`) y la ley del efecto para la tasa total. La caja dibuja una segunda palanca en la pared derecha solo en estos experimentos.

## 6d-bis. Ensayos discretos de elección

El autocontrol se estudia con ensayos discretos (las palancas salen, la rata elige una vez y espera), no con programas libres. Por eso es otro tipo de sesión (`DelayChoiceSession`, `kind: "delay-choice"`) con su propio registro por ensayo, en vez de forzar la sesión de elección concurrente.

## 6e. Figuras entre grupos

Algunas leyes solo se ven comparando grupos: la hipérbola de Herrnstein es un punto por rata. Una plantilla puede pedir una figura común (`figure: 'herrnstein'`), que se dibuja sobre los paneles de los grupos con los mismos datos que exporta el CSV. El ajuste de la curva (`fitHyperbola` en `src/engine/analysis.ts`) es una función pura y probada.

## 6f. El castigo dentro de las sesiones operantes

El castigo no es un tipo de sesión aparte: es una contingencia más de cada fase (`punishment`), en la sesión de una palanca y en la de dos. Así, cualquier programa de comida se puede combinar con choques, y el laboratorio libre lo ofrece con una casilla. El aprendizaje vive en `PunishmentLearner` (`src/engine/punishment.ts`), que comparten ambas sesiones. Separa lo que se aprende sobre la caja (E-C) de lo que se aprende sobre la respuesta (R-C), porque esa distinción es el punto central del capítulo 10 (pp. 442-445). La figura común de razón de supresión (`figure: 'suppression'`) compara cada sesión con la línea base.

## 6g. Evitación como sesión propia

La evitación y el desamparo se organizan por ensayos de choque (aviso, choque, escape) o por relojes de choque (Sidman), y no por programas de comida. Por eso tienen su propio tipo de sesión (`AversiveSession`, `kind: "aversive"`), con registro por ensayo y por minuto, en vez de forzar la sesión operante. Su figura común (`figure: 'escape-test'`) compara los choques escapados en la última fase. Por ahora no se editan en el laboratorio libre.

## 6h. Devaluación sin fase de devaluación

La devaluación del reforzador (emparejarlo con malestar en la jaula hogar) no ocurre en la caja de Skinner. En vez de inventar una fase que la rata pasaría en la caja, cada fase operante declara el valor actual del reforzador (`outcomeValue`, o `outcomeValues` con dos palancas). La parte de hábito se calcula con los reforzadores ya obtenidos (`src/engine/habit.ts`). Cuando el valor es 1 no se toca la tasa, así que los protocolos anteriores no cambian.

## 6i. Asociaciones E-E dentro de la sesión pavloviana

El segundo orden, el precondicionamiento sensorial y la revaluación del EI no se explican con la fuerza asociativa de Rescorla-Wagner sola. En vez de cambiar los cuatro modelos asociativos (RW, recuperación, atención, SOP), la sesión pavloviana guarda aparte los enlaces E-E entre estímulos y el valor actual del EI, y los combina con la fuerza del modelo para producir la respuesta (miedo y congelamiento). Así funcionan con RW, con el modelo de recuperación y con los modelos de atención. SOP no admite compuestos seriales. Si un protocolo no usa compuestos seriales ni habituación al EI, el resultado es idéntico al de antes.

## 6j. Habituación como sesión propia

La habituación no tiene EC ni EI ni reforzadores: solo un estímulo que se repite y una respuesta incondicionada que cambia. Por eso tiene su propio tipo de sesión (`HabituationSession`, `kind: "habituation"`), con un registro por presentación, en vez de forzar la sesión pavloviana. Los descansos entre sesiones, de una hora o de un día, se aplican de una vez, sin simular el tiempo en la jaula hogar. La figura común (`figure: 'habituation'`) compara la probabilidad de respuesta por bloque en todos los grupos. Por ahora no se edita en el laboratorio libre.

## 6k. Modelos de compuestos detrás de la misma interfaz

El modelo configural de Pearce, la clave única y los elementos reemplazados de Wagner se implementan como modelos asociativos más (`PearceModel`, `ElementModel`), con la misma interfaz que Rescorla-Wagner. Así cada plantilla compara modelos sobre el mismo protocolo, como se hizo con la atención, y el laboratorio libre los ofrece en el selector de modelo. La gráfica de fuerza muestra la respuesta a cada estímulo solo, porque en Pearce no hay una fuerza por estímulo.

## 6l. Compuestos seriales con EI solo con el modelo de ocasión

Los compuestos seriales (rasgo → objetivo) llevan EI solo con el modelo de establecimiento de la ocasión, que sabe qué estímulo modula a cuál. Con los demás modelos, el compuesto serial sigue siendo el del segundo orden y el precondicionamiento (entrega 20), sin EI. Así no hay que decidir cómo trataría Rescorla-Wagner un rasgo que se apagó antes del objetivo.

## 6m. El olvido como falla de la recuperación, aparte del aprendizaje

El olvido y las claves recordatorias (entrega 26) se modelan como una compuerta sobre la respuesta, no como un cambio de las fuerzas asociativas: V queda intacta y lo que baja es la recuperación. Así un recordatorio puede devolver el recuerdo sin aprendizaje nuevo, como insiste el libro (pp. 162-165). La compuerta es opcional (`retention`) y solo se combina con Rescorla-Wagner simple, para no mezclarla con el modelo de recuperación de la extinción, que ya tiene su propio olvido de la inhibición. Sin `retention` los resultados de las demás plantillas no cambian.

## 6n. Sistemas de conducta como reparto de la respuesta, no como aprendizaje distinto

Para los sistemas de conducta (entrega 27) no se añadió un modelo de aprendizaje nuevo: la fuerza asociativa sigue siendo la de Rescorla-Wagner, y lo que depende del tiempo que falta para la comida es qué conducta expresa esa fuerza (búsqueda focal o general). Es la idea del libro de que la duración del EC cambia la forma de la RC y no solo su fuerza (p. 197), con el menor número de supuestos. La plantilla adapta el experimento de las codornices de Akins et al. (1994) a la rata, con el comedero (búsqueda focal) y los recorridos de la caja (búsqueda general).

## 6o. La estimación temporal como sesión propia

El procedimiento de pico y la bisección (entrega 28) son ensayos operantes con una señal cuya duración importa, y se simulan en una sesión propia (`kind: 'timing'`) en vez de dentro de la sesión pavloviana o de la operante. Se eligió la versión de procesamiento de información de la teoría de la expectativa escalar porque es la que presenta el libro (fig. 8.30) y porque explica la superposición sin parámetros distintos para cada intervalo. Los modelos de aprendizaje asociativo del simulador no estiman el tiempo; integrar ambos queda para más adelante.

## 6p. El hambre a través del valor aprendido, como opción

El aprendizaje de incentivo (entrega 29) es una opción del protocolo operante (`incentiveLearning`) y no un cambio del modelo por defecto. Las plantillas anteriores de motivación (cap. 9, entrega 10) reproducen resultados en los que el hambre sí cambia la conducta, porque la rata ya conocía la comida en ese estado; con la opción activada, el mismo modelo explica por qué no la cambia cuando no la conocía. La PIT tiene su propia sesión porque combina una fase pavloviana sin palancas, una instrumental con dos resultados distintos y una prueba con estímulos sobre las presiones; meterla en la sesión de elección habría mezclado demasiadas cosas.

## 6q. Economía con dos reforzadores: se planifica el paquete y luego se trabaja

Para la fig. 7.16 (entrega 30) la rata elige cada día el paquete de dos reforzadores que más le conviene según sus precios, con una función de utilidad que cambia según la relación (sustitutos, independientes o complementos), y después trabaja por él presión a presión. Así la relación entre reforzadores es un parámetro explícito que el estudiante puede leer, y no un resultado oculto de la elección. La ley de igualación (entrega 11) supone reforzadores sustituibles; este modelo cubre los otros casos que menciona el libro.

## 6r. Bebedero: la preparación como saliencia que depende de la consecuencia

Para la aversión al sabor (entrega 31) se añadió un tipo de sesión aparte en que la medida es la tasa de lametones, como en los experimentos originales, en lugar de la palanca. La preparación (Garcia y Koelling) se modela como en el libro: la α de cada estímulo se multiplica por su "relevancia" con la consecuencia (1 si sabor-malestar o luz y sonido-choque, 0.1 si no), y por lo que queda de su huella cuando llega la consecuencia, que dura horas para el malestar y segundos para el choque. Las esperas de horas o días se comprimen en la animación (unos segundos), pero el reloj muestra el tiempo real que representan. La extinción usa el modelo de recuperación del recuerdo de la entrega 8, con un olvido más lento que en el miedo, para que la recuperación espontánea a los 28 días sea parcial.

## 6s. Inhibición de la demora dentro de la sesión pavloviana

La inhibición de la demora (entrega 32) es una opción del protocolo pavloviano (`delayTiming`) y no un tipo de sesión nuevo, porque usa la misma supresión condicionada de la entrega 1. Rescorla-Wagner aprende cuánto miedo produce el tono; la estimación del tiempo decide cuándo aparece dentro del tono. En cada ensayo la rata empieza a temer en una fracción recordada del intervalo EC-EI, con ruido proporcional (propiedad escalar, como en la entrega 28); antes de ese momento el miedo se reduce según un peso temporal que crece con los ensayos reforzados. Así se reproduce que al comienzo del entrenamiento la supresión es pareja y que solo después se concentra al final. El azar de esta opción usa una semilla aparte, de modo que los demás experimentos dan los mismos resultados que antes.

## 6t. Palomas dentro de la sesión pavloviana

La fase 2 empieza con una opción del protocolo pavloviano (`signTracking`) en lugar de un tipo de sesión nuevo: el aprendizaje es el mismo Rescorla-Wagner (con contexto, para que la tecla negativa sea inhibitoria) y solo cambian el animal y la respuesta. La paloma decide cada segundo si se queda junto a la tecla, con una probabilidad que sube con la fuerza asociativa de la tecla encendida y baja si es negativa (acercamiento y alejamiento, fig. 2.13). Solo picotea si está junto a la tecla y la fuerza supera un umbral, lo que reproduce que el picoteo aparece tarde, tras unos 40 emparejamientos (fig. 3.7). La caja de palomas se dibuja en un módulo aparte (`src/ui/pigeonBox.ts`). Estas plantillas no se ofrecen todavía en el laboratorio libre.

## 6u. Generalización: la teoría de Spence con unidades sintonizadas

Para el capítulo 8 (entrega 34) cada dimensión (color, tono, inclinación) se representa con una fila de unidades con sintonía gaussiana, y los pesos se aprenden con la regla delta de Rescorla-Wagner. Así la excitación alrededor del S+ y la inhibición alrededor del S− se generalizan y se suman, que es la teoría de Spence (fig. 8.11), y el desplazamiento del máximo aparece sin programarlo. El contexto compite como un estímulo más; por eso, sin discriminación, el tono casi no controla la conducta (fig. 8.9). Para que discriminar 1000 de 950 Hz dé el gradiente más agudo, la dimensión del tono tiene además una fila de unidades estrechas y la atención de Mackintosh se reparte entre el contexto y las dos filas; esa atención solo se usa en esa plantilla, para que las demás sigan siendo Rescorla-Wagner puro. Las pruebas son en extinción sin aprendizaje, como sustituto de las pruebas cortas de los estudios originales.

## 6v. Igualación a la muestra demorada: una paloma ya entrenada

La memoria de trabajo (entrega 35) se simula con una paloma que ya domina la tarea, como en las sesiones de prueba de Roberts (1972); no se simula el largo entrenamiento previo. El recuerdo de la muestra es una huella que crece con los picotazos a la muestra y se desvanece con la demora, y la elección sigue la teoría de detección de señales. La huella de la muestra anterior ayuda o estorba según su color, y se desvanece con el tiempo entre ensayos (interferencia proactiva). Las curvas se calibraron con la fig. 8.21.

## 6w. Transposición sin aprendizaje relacional

La prueba de elección con dos teclas (entrega 42) usa el mismo modelo de gradientes de la generalización: la paloma compara la fuerza neta de las dos teclas (excitación generalizada menos inhibición) y elige con una regla logística. No hay ningún mecanismo que aprenda la relación "más claro". Así se ve el argumento de Spence (fig. 8.13): la transposición aparece cerca del entrenamiento y se invierte lejos de él. Las pruebas de elección solo se permiten en extinción, para que no cambien lo aprendido.

## 6x. Categorización: teoría de rasgos con Rescorla-Wagner

La categorización (entrega 42) se simula como el libro propone en las pp. 302-303: cada imagen es un compuesto de muchos rasgos y una red de Rescorla-Wagner con una salida por tecla aprende qué rasgos predicen cada categoría. Las imágenes no son fotos: son conjuntos de rasgos generados al azar, con rasgos típicos de cada categoría (presentes a menudo, no siempre) y detalles propios de cada imagen. En la caja la pantalla muestra un ícono de la categoría solo como referencia visual. No se simulan las teorías de prototipos ni de ejemplares; la guía docente puede usarlas para discutir.

## 7b. Laboratorio libre y exportación

- Desde la entrega 41, el laboratorio edita también la elección entre dos palancas, el autocontrol, la evitación y el escape, el bebedero, la paloma pavloviana (estímulo "tecla iluminada" con color) y la igualación a la muestra demorada (`src/ui/labEditors.ts`). Cada "diseño nuevo" de estos tipos parte del primer grupo de una plantilla del libro ya calibrada, para que funcione de entrada; luego el estudiante cambia lo que quiera. Las ayudas de formulario están en `src/ui/labFields.ts`.

- El editor (`src/ui/lab.ts`) trabaja directamente sobre los mismos protocolos JSON que las plantillas: no hay un segundo formato. Un archivo guardado es `{format: "simulador-conducta/experimento", version: 1, title, description, groups}`; al abrirlo se valida cada protocolo con los mismos validadores del motor y los errores se muestran en español indicando el grupo.
- El borrador se guarda en `localStorage` en cada cambio para no perder el trabajo al recargar; no hay cuentas ni servidor.
- El moldeamiento no se edita en el laboratorio porque es interactivo (el estudiante ya decide cuándo reforzar).
- La exportación CSV (`src/engine/csv.ts`) es una función pura y probada: una fila por ensayo (pavloviano) o por minuto (operante y moldeamiento), con una columna `grupo`. Usa `;` y coma decimal, más una marca BOM, porque así la abren sin configuración las hojas de cálculo en español.

## 8. Pocas dependencias

Solo dependencias de desarrollo: Vite, TypeScript y Vitest. La gráfica usa Canvas 2D directamente, sin librerías. La compilación actual pesa menos de 10 kB de JavaScript comprimido con gzip.

## 9. Idiomas

Código, comentarios y nombres en inglés; textos de la interfaz, mensajes de error para el usuario y documentación en español.

## 10. Pestañas: la caja como protagonista

- Debajo de los controles hay tres pestañas: **Caja** (vista inicial), **Gráficas de cada grupo** y **Comparación de grupos** (solo si el experimento tiene una figura que compara grupos). Así el animal animado ocupa el espacio principal y las gráficas se abren cuando se necesitan.
- Las vistas de cada grupo no cambiaron: `splitGroupCard` (`src/ui/viewTabs.ts`) mueve a un contenedor `.charts` todo lo que viene desde el primer título de gráfica (`h3`). Lo que queda arriba (luces, caja, estado, contadores, botones) es el "escenario". Una prueba con Playwright sobre los 95 experimentos confirmó que ninguna gráfica queda fuera de ese contenedor.
- Rendimiento: la caja solo se anima si su pestaña está abierta, y la figura de comparación solo se dibuja en la suya. Al cambiar de pestaña se redibuja todo, porque un lienzo oculto se dibuja con ancho cero.
- "Hasta el final" abre la pestaña de resultados (comparación si existe; si no, las gráficas de cada grupo).

## 11. Guardar y continuar un experimento sin terminar

- No se guarda el estado interno del motor (sería grande y frágil ante cambios de versión). Se guarda solo la semilla, los pasos de simulación que llevó cada grupo y, en el moldeamiento, el paso en que el estudiante dio cada bolita (`src/ui/progressStore.ts`, en `localStorage`).
- Al continuar, el worker vuelve a simular esos pasos con la misma semilla y entrega las bolitas en los mismos pasos (`replay` en `simulationHost.ts`). Como el motor es determinista, el resultado es idéntico al de no haber parado; `test/resume.test.ts` lo comprueba con el bloqueo y con el moldeamiento. Rehacer los pasos cuesta lo mismo que "Hasta el final" hasta ese punto.
- Se guarda cada 4 segundos mientras corre, al pausar y al cerrar u ocultar la página. Un experimento terminado se borra. Hay una entrada por experimento, con un máximo de 12. Las del laboratorio libre guardan además el diseño y solo se ofrecen si el laboratorio tiene el mismo experimento.
- Cada carga lleva un número (`loadId`) que el worker repite en sus mensajes, para no guardar por error datos de un experimento anterior.

## 12. Rendimiento en equipos modestos (entrega 43)

Medición (varía unos cuadros entre repeticiones) con Chromium sin GPU y la CPU frenada 4 veces (`Emulation.setCPUThrottlingRate`), una aproximación pesimista a un equipo de 2 núcleos con gráficos integrados. Cuadros por segundo con la simulación a ×100:

| Caso | Antes | Después |
|---|---|---|
| Supresión condicionada, pestaña Gráficas | 27 | 38-46 |
| Aversión con demoras (6 cajas), pestaña Caja | 31 | 47 |
| Categorización (3 palomas), pestaña Caja | 26 | 43-58 |
| Retención del miedo (6 grupos), Gráficas | 37 | 54-56 |
| Resto de los casos medidos (×1 y ×100) | 58-60 | 60 |

Cambios:

- **Sin diseños forzados**: leer `clientWidth` después de cambiar textos obligaba al navegador a recalcular toda la página en cada gráfica y cada caja. Ahora un `ResizeObserver` guarda el tamaño de cada lienzo (`src/ui/canvasSize.ts`), y un lienzo oculto (pestaña cerrada) mide 0 y no se dibuja. Al abrirse, el observador avisa y se redibuja.
- **Textos y gráficas a 10 por segundo** mientras corre la simulación (en pausa, al instante). Los datos siguen llegando unas 30 veces por segundo y nada se pierde: solo se dibuja menos a menudo.
- **Cajas a la mitad de cuadros** cuando hay más de dos y el equipo no llega a unos 45 cuadros por segundo; la animación usa el tiempo acumulado, así que no se ralentiza.

**Altura estable en las gráficas.** El fondo de la página es un degradado que ocupa toda su altura. Cuando un texto de estado pasaba a otra línea, la página cambiaba de alto y el navegador repintaba el fondo entero (unos 0.3 s sin GPU). Mientras corre la simulación, la pestaña Gráficas conserva ahora la altura mayor de cada texto, como ya hacía la pestaña Caja (`src/ui/holdHeights.ts`). «Intensidad del castigo» a ×100, con la CPU frenada 4 veces, pasó de 18-28 a 45-53 cuadros por segundo. En los 97 experimentos con un sujeto, medidos al comienzo y en fases posteriores, el mínimo fue de 31.

Otros datos: la memoria de JavaScript queda entre 3 y 6 MB; la carga inicial es de unos 250 kB comprimidos (código, estilos, fuentes e ícono); "Hasta el final" del experimento más largo tarda 0.4 s en un equipo actual (unos 2 s en uno lento), en el worker, sin congelar la página.

## Validez frente al azar: barrido de semillas (auditoría de diciembre de 2026)

Cada prueba del motor usa semillas fijas. Para saber si un resultado del libro aparece de forma fiable, y no solo con esas semillas, `npm run barrido -- 20` corre todas las pruebas 20 veces, cada vez con todas las semillas desplazadas (`test/setup/seedOffset.ts`, que solo actúa cuando existe la variable `SEED_OFFSET`), y cuenta cuántas veces falla cada prueba.

Criterio: el sentido del efecto (qué grupo responde más, hacia dónde va la curva) debe verse en al menos 9 de cada 10 corridas con una sola rata o paloma por grupo. Los umbrales de tamaño ("el triple", "menos de la mitad") se comprueban con varias semillas o con promedios, porque un solo animal simulado varía como uno real.

Cambios tras el primer barrido:

- `gradiente-entrenamiento` (Jenkins y Harrison): 200 componentes de entrenamiento en vez de 100 (ver parametros.md).
- `eleccion-razon`: sesión de 2 h para que la preferencia exclusiva con RV 20/RV 40 llegue a verse.
- Pruebas que exigían más que lo que promete el texto de la plantilla: superstición con TV ("no hay un pico final tan marcado", no "plano"), entrada al comedero (2 veces la línea base, no 3), contraste negativo (desde el minuto 2, cuando la rata ya probó la recompensa pequeña) y Jenkins y Harrison (promedio de tres palomas).

Resultados que siguen variando de una corrida a otra (el efecto aparece en la mayoría, no en todas): devaluación con dos palancas (en unas 3 de cada 100 corridas la palanca devaluada no queda por debajo), castigo de una de dos palancas (en unas 7 de cada 100 la palanca castigada no queda claramente más baja al final) y devaluación con ondansetrón (unas 3 de cada 100). En la devaluación con ondansetrón, después de la segunda auditoría, son unas 10 de cada 100; en el libro el efecto también es pequeño (fig. 10.19). Para clase conviene correr esas plantillas con dos o tres semillas.

## Segunda auditoría: comparación cuantitativa con las figuras (24 de diciembre de 2026)

Se corrieron las 97 plantillas con 20 a 30 semillas y se compararon con las figuras de Bouton (2016). Decisiones:

- **Un solo animal estable.** La dispersión se corrige en una capa común (`src/engine/steady.ts`) y no plantilla por plantilla, para que cada mejora llegue a todos los experimentos.
- **Una sola rata de supresión condicionada** (`cer()` en `templates.ts`): mismo α, mismas β y misma ganancia del miedo en los capítulos 3 a 5.
- **Desbloqueo con los tres grupos de la fig. 3.16** y con la medida del libro, la razón de supresión.
- **Elementos reemplazados** definidos frente a todos los estímulos del experimento, para reproducir la fig. 4.18B.
- **La caja y la respuesta compiten como señales del choque** en el castigo (figs. 10.14 y 10.15).

- **Validez relativa** (fig. 3.17): Rescorla-Wagner da V(X) = 0.38 y 0.56, una diferencia menor que la de la conducta (22 y 81 %). El libro mide ensayos con respuesta, que es una medida de todo o nada, así que la respuesta aparece cuando ΣV supera un umbral que varía de un momento a otro (`crThreshold`). El aprendizaje no cambia. Solo se usa en esta plantilla: en las demás, la respuesta sigue siendo proporcional a ΣV.
- **Desplazamiento del máximo** (fig. 8.12): los colores se parecen más entre sí (σ = 20 nm) y el picoteo cae más rápido que el parecido (exponente 4). Con S− = 590 nm el máximo pasa a 540 nm, y con S− = 555 nm a 530 nm, en todas las palomas simuladas. El grupo de 555 nm tiene 75 componentes de cada tipo y no 100, porque con más el máximo se alejaba demasiado.
- **Desamparo aprendido** (fig. 10.11): en la prueba la respuesta es nueva, como en el original (panel en la fase 1, saltar la barrera en la 2), y el choque termina solo a los 8 s. Resultado: 73, 27 y 72 % frente a 74, 28 y 78 %.

Diferencias con el libro que siguen, porque vienen del modelo y no de sus valores:

- Contraste negativo (fig. 9.9): la rata simulada se recupera en unos 20 minutos; en el libro el contraste con sacarosa dura varios días.
- Desplazamiento del máximo: el aumento general del picoteo con la discriminación (contraste conductual) es menor que en la fig. 8.12 con S− = 590 nm.
- Condicionamiento simultáneo y ensayos espaciados con SOP: ver parametros.md.

## 13. Versión de escritorio con Tauri (entrega 44)

El docente prefirió no hacer público el código, y GitHub Pages en un repositorio privado requiere un plan de pago. Se añade una versión de escritorio que se reparte como archivo.

- **Tauri 2 en lugar de Electron.** Tauri usa el motor web que ya trae el sistema (WebView2 en Windows, WebKit en macOS y Linux), así que el instalador pesa unos pocos MB en vez de ~100 MB y el programa consume mucha menos memoria, algo importante en equipos de 4 GB. Electron incluye su propio Chromium y daría el mismo comportamiento en todos los sistemas, pero el simulador solo usa Canvas 2D, Web Workers módulo y `localStorage`, que funcionan igual en los tres motores (se probó en WebKitGTK: guía, worker, caja animada y descarga de CSV).
- **La aplicación web no cambia.** `src-tauri/` solo abre la ventana con la compilación estática de `dist/` (que ya usaba rutas relativas) y no expone ninguna API nativa a la página (permisos `core:default`).
- **Descargas.** Los visores web integrados no guardan por sí solos los archivos de `<a download>`. El envoltorio intercepta la descarga y la guarda en la carpeta Descargas con el nombre propuesto, sin sobrescribir archivos existentes. Es lo más parecido a lo que hace un navegador y no requiere cambiar la interfaz.
- **Sin firma de código.** Firmar para Windows y macOS cuesta dinero cada año. Sin firma, el sistema muestra un aviso la primera vez. [escritorio.md](escritorio.md) explica cómo continuar.
- **Compilación en GitHub Actions** solo con etiquetas `v…` o a mano, porque los minutos de macOS en repositorios privados cuentan diez veces. En macOS se compila un binario universal (Intel y Apple Silicon).
- **Perfil de compilación** orientado a tamaño (`opt-level = "s"`, LTO, `strip`): el código Rust es solo el envoltorio, así que su velocidad no influye en la simulación.

## 14. Sonidos de la caja y reacción al choque (entrega 45)

- **Para seguir el experimento, no para adornar.** Cada suceso que el estudiante debe registrar tiene un sonido propio: EC auditivos (suenan mientras duran, como en la caja real), luces que se encienden o apagan, presiones, bolitas, clic del comedero, choque, lengüeteo, rueda, picotazos, comedero de grano, cambio de fase y fin. Así puede mirar las gráficas y seguir oyendo lo que pasa en la caja.
- **Mientras corre, a cualquier velocidad** (al principio solo a x1; a pedido del docente, desde la entrega 46 también a x10 y x100). Con varios grupos o a velocidades altas, un mismo sonido no se repite en menos de 60 ms, y los sonidos continuos (tono, ruido, choque) suenan una vez aunque estén encendidos en varias cajas.
- **Sintetizados con Web Audio**: no hay archivos de audio que descargar (nada de peso extra para equipos modestos), y el navegador solo permite sonar después de un clic, por eso se activan al pulsar "Iniciar". El botón 🔊 recuerda la elección en el navegador.
- **El motor no cambia**: los sonidos salen de comparar dos estados seguidos de cada caja (`src/ui/sound.ts`, con pruebas). Lo único nuevo en el motor es el contador `clicks` del programa operante, que no usa el azar y no altera ningún resultado.
- **Choque sin crueldad**: la rejilla brilla y chispea, y la rata salta, tiembla un instante y muestra líneas de sobresalto y un "!", como en una ilustración. Basta para ver la reacción incondicionada y, después, el congelamiento.

## 15. Laboratorio manual en tiempo real

El estudiante lleva el experimento: no hay un protocolo que avance solo. Hay dos mecanismos, según el procedimiento, detrás de una sola página (`src/ui/manualLab.ts`).

- **Sesión viva** (`src/engine/manualSession.ts`): la caja libre de la rata y de la paloma, y todos los experimentos pavlovianos. No conoce ensayos de antemano: los reconoce por lo que pasó. Un episodio empieza al encender un estímulo y se cierra al agotarse su huella; el crédito que recibe el EC depende del momento en que llegó el EI. Usa las mismas clases de modelo que la sesión programada (Rescorla-Wagner, atención, configural, SOP, ocasión), con los parámetros del protocolo.
- **Protocolo que crece** (`src/manual/procedureRun.ts`): los demás procedimientos (palancas, evitación, bebedero, habituación, tecla de colores, memoria, tiempo, etc.). Cada acto del estudiante añade o corta una fase del protocolo, y el mismo worker de siempre lo vuelve a correr hasta el instante actual. Como el motor es determinista, el pasado sale idéntico, y no hizo falta un segundo motor para cada procedimiento. Para que un cambio no altere el orden al azar de lo ya ocurrido, los ensayos dados a mano llevan su propia semilla de orden (`scheduleSeed`).
- **Qué se puede hacer a mano está escrito como datos** (`src/manual/procedures.ts`, `pavlovianPlan.ts`, `sessionHelp.ts`): controles, ensayos, pasos y el efecto esperado de cada control. La página, la ayuda y la guía de estudio salen de los mismos textos.
- **Comprobación**: `test/manualSession.test.ts` hace a mano todos los grupos pavlovianos del libro y exige que la predicción de los últimos ensayos difiera menos de 0,12 de la programada (las duraciones a mano no son idénticas al milisegundo, y la sesión viva mide el tiempo real de cada estímulo). `test/procedureReplay.test.ts` y `test/procedureRun.test.ts` comprueban que cortar y prolongar un protocolo no cambia lo ya ocurrido.
- **Varios sujetos**: el animal de la caja es el 1 de `src/engine/population.ts` y responde sin demora. En la sesión viva, los otros 29 son sesiones que avanzan tick a tick con él y reciben las mismas acciones. En los protocolos que crecen los lleva un segundo worker, que los pone en la misma fase y a la misma distancia de su comienzo (`skipTo` con `ticks`): así un cambio les llega en el mismo punto del procedimiento, aunque sus ensayos hayan durado distinto. Las medias salen de `src/ui/crowd.ts`, igual que en los experimentos programados.
- **Límites**: un grupo a la vez, sesiones de hasta 24 horas simuladas, y la sesión no se guarda al cerrar la página.

## 16. Grupos de sujetos

Pedido del docente: poder correr cualquier experimento con muchos animales por grupo para ver las tendencias. La opción **Sujetos en cada grupo** («Un solo sujeto» / «30 por grupo») está en los controles de todos los experimentos y en el Laboratorio libre.

- **30 animales, sin campo para elegir el número.** Es un punto medio entre curvas medias estables y tiempo de cálculo (ver [parametros.md](parametros.md), «Grupos de sujetos»). Un número fijo evita otra decisión al estudiante y hace comparables los resultados de la clase.
- **Un animal sigue siendo el valor por defecto**, y el animal 1 del grupo es ese mismo animal. Ningún resultado de las guías con un solo sujeto cambia.
- **Animales con diferencias individuales.** Con los mismos parámetros, todos aprenderían la misma V y el error estándar sería 0. Por eso cada animal tiene dos rasgos, aprendizaje y actividad, con media 1. Al comparar 30 animales con y sin rasgos en los 97 experimentos, la única diferencia notable apareció en la aversión con demoras; se corrigió con la fórmula 1 − (1 − tasa)^L y no reapareció.
- **Se promedian las gráficas, no los modelos.** Cada gráfica se dibuja en memoria para cada animal (`record`, en `src/ui/plots.ts`) y se combinan las series punto a punto (`averagePlots`, en `crowd.ts`). Así, cualquier gráfica, también las nuevas, sirve para grupos sin escribirla dos veces. Se ve la media con una banda o barra de ± 1 error estándar; el botón «Cada animal» añade una línea fina por animal.
- **El registro acumulativo no se promedia.** El promedio borraría las pausas y los escalones, que son lo que se lee en él; se muestra el del animal elegido.
- **Una caja por grupo.** Se ve al animal elegido (1 a 30), no 30 cajas. Cada animal tiene su número, una marca de color en el lomo y un tamaño un poco distinto (`src/ui/animalLook.ts`; solo es dibujo, el motor no lo conoce). Al cambiar de animal, el nuevo aparece en su lugar y sus datos se toman como punto de partida: sin eso, la diferencia entre las presiones de uno y otro se animaba como una presión nueva. El worker envía su estado unas 30 veces por segundo y el de los demás cada 0.6 s.
- **El trabajo largo va por partes.** «Hasta el final», «Siguiente fase» y «Continuar» avanzan en tramos de 100 ms con una barra de progreso, así que la página responde. El experimento más lento tardó 6 s con 30 animales por grupo en el equipo de prueba.
- **Moldeamiento manual**: el estudiante moldea al animal 1. Una bolita tiene que seguir a lo que hace cada rata, de modo que los mismos clics no sirven para las demás; a esas las moldea el entrenador automático.
- **CSV**: las filas de cada animal, con su número en la columna «animal», para que los estudiantes calculen medias y pruebas estadísticas por su cuenta.

## 17. Laboratorio libre: ver no es cambiar

- El borrador recuerda de qué experimento salió (`basedOn`, también en el archivo JSON). Mientras sus grupos sean iguales a los del libro, se ejecuta la propia plantilla, con su ficha, sus preguntas y su figura. La comparación ignora el orden de las claves, así que deshacer un cambio a mano devuelve el experimento del libro.
- Con cambios, los textos del libro se conservan pero dicen que describen el experimento original. Quitarlos dejaba al estudiante sin con qué comparar; dejarlos sin aviso le haría esperar un resultado que su versión quizá no da.
- La simulación se vuelve a cargar con cada cambio solo si no se ha iniciado. Si ya hay datos, decide el estudiante.
- Elegir otro diseño es inmediato, sin confirmación, porque el que estaba se guarda en «Mis diseños» (los 8 últimos) si tenía cambios.
- Las listas «Montaje» y «Experimento» son las del Laboratorio manual. Los capítulos salen de `source.chapter`, así que una plantilla nueva de un tipo editable aparece sola. La figura de comparación se conserva solo si los grupos y las fases son los del libro.

## 18. Revisión antes del lanzamiento

- **Corredor doble (fig. 9.11).** El diseño sigue el del libro: 80 ensayos de entrenamiento con comida siempre en la primera meta (grupo experimental) o nunca (control), y 32 de prueba con comida en la mitad de los ensayos del grupo experimental.
- **Piscina.** Una rata sin saber dónde buscar da la vuelta a toda la piscina junto a la pared. Antes podía quedarse en un tramo, y el grupo de bloqueo caía por debajo del azar.
- **Ejes.** Cada línea de la cuadrícula cae en un número redondo, el mismo que muestra su etiqueta. En los diagramas de puntos, la etiqueta busca una esquina libre dentro de la gráfica.
- **Capturas de la guía.** Ninguna se corta: si las gráficas de un experimento no caben, se deja la que corresponde a la figura del libro. La del laberinto radial de Cook usa 30 ratas, porque con una la curva sale irregular.
- **Transferencia a la evitación.** Los estímulos de prueba dejan sitio para los que faltan; antes, con algunas semillas, el último no llegaba a presentarse.
