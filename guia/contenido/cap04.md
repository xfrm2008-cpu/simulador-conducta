---
capitulo: 4
titulo_en: Theories of Conditioning
---
:::objetivos
- Usar la ecuación de Rescorla-Wagner para predecir la adquisición, la extinción, el bloqueo, el desbloqueo, la inhibición, la sobreexpectativa y los efectos de la contingencia.
- Reconocer los problemas del modelo: la extinción de la inhibición, la inhibición latente y el resultado de Mackintosh y Turner.
- Comparar los modelos de atención de Mackintosh y de Pearce-Hall.
- Explicar el papel de la memoria a corto plazo y la preparación (priming) del EC y del EI en el modelo de Wagner.
- Describir el modelo SOP (estados A1, A2 e inactivo), su extensión emocional AESOP y cómo explica los efectos del tiempo.
- Distinguir las teorías elementales de las configurales y usar el patrón negativo para compararlas.
:::

El capítulo 3 terminó con una conclusión importante: emparejar un EC y un EI no basta para que se asocien. Este capítulo presenta las teorías que intentan explicar **cuándo** y **por qué** ocurre el aprendizaje. Bouton advierte que es el capítulo más exigente del libro, pero también uno de los más gratificantes: estas teorías se usan hoy en neurociencia, en psicología clínica y en inteligencia artificial. El simulador está construido con varias de ellas, así que podrás ver sus predicciones en acción.

## El modelo de Rescorla-Wagner {pp. 114-128}

Robert Rescorla y Allan Wagner (1972) partieron de la idea de Kamin: se aprende cuando el EI es **sorprendente**. La sorpresa es la diferencia entre lo que ocurre y lo que se esperaba. Hoy se la llama **error de predicción**.

:::teoria La ecuación de Rescorla-Wagner
En cada ensayo, la fuerza asociativa V de cada EC presente cambia según:

**ΔV = αβ (λ − ΣV)**

- **ΔV** es el cambio en la fuerza asociativa en ese ensayo.
- **λ** (lambda) es la cantidad máxima de fuerza que puede sostener el EI de ese ensayo: depende de su magnitud, y vale 0 si no hay EI.
- **ΣV** es la suma de las fuerzas de todos los EC presentes: lo que el animal espera.
- **(λ − ΣV)** es la sorpresa o error de predicción. Si es positivo, los EC ganan fuerza; si es negativo, la pierden; si es 0, no se aprende nada.
- **α** y **β** son fracciones entre 0 y 1 que dependen de la saliencia del EC y del EI. Fijan la velocidad del aprendizaje.
:::

:::concepto Error de predicción o sorpresa (prediction error, surprisingness of the US) | p. 116
Diferencia entre la consecuencia que ocurre (λ) y la que predicen los estímulos presentes (ΣV). Según Rescorla-Wagner, solo hay aprendizaje cuando no es cero.
:::

### La curva de adquisición

Supongamos αβ = 0,2 y λ = 1. En el primer ensayo V = 0, así que ΔV = 0,2 × (1 − 0) = 0,2. En el segundo, ΔV = 0,2 × (1 − 0,2) = 0,16, y V = 0,36. En el tercero, ΔV = 0,2 × (1 − 0,36) = 0,128... Cada vez se aprende menos, porque queda menos sorpresa. El resultado es una curva **negativamente acelerada** que se acerca a λ. Un EI más intenso (λ mayor) eleva la asíntota; un EC más saliente (α mayor) la alcanza antes.

:::libro Fig. 4.1 y 4.2 (pp. 115-116)
muestran la curva de adquisición y el efecto de cambiar λ y α.
:::

:::revisita adquisicion-extincion
Ahora puedes calcular la curva tú mismo. Con los parámetros de la práctica, comprueba con la ecuación los primeros tres valores de V(T) y compáralos con la gráfica. En la extinción λ = 0: el error de predicción es negativo y V baja con la misma forma.
:::

### Bloqueo y desbloqueo

En la fase 1 del experimento de Kamin, el ruido llega a V = 1. En la fase 2 se presentan el ruido y la luz con el mismo choque: ΣV = 1 + 0 = 1, la sorpresa es 1 − 1 = 0 y la luz no aprende nada. En el desbloqueo el choque es mayor (λ = 2): la sorpresa es 2 − 1 = 1 y la luz sí aprende. Un detalle importante: en los ensayos de compuesto **todos** los EC presentes cambian con el mismo error de predicción. Así se explican también el ensombrecimiento (dos EC comparten un mismo λ) y la validez relativa.

:::revisita bloqueo-kamin
Haz la cuenta del texto con αβ = 0,2: en el grupo de bloqueo, ¿cuánto cambia V(L) en el primer ensayo de compuesto? ¿Y en el grupo control?
:::

:::solotutor
En el grupo de bloqueo, ΔV(L) = 0,2 × (1 − 1) = 0, porque el ruido ya está en la asíntota. En el control, ΔV(L) = 0,2 × (1 − 0) = 0,2 en el primer ensayo, y luego luz y ruido se reparten λ.
:::

:::revisita desbloqueo
Comprueba que en el grupo de desbloqueo la sorpresa del primer ensayo de compuesto es positiva, y explica por qué la luz gana fuerza.
:::

### Extinción e inhibición

En la extinción λ = 0, así que el error es negativo y V baja hacia 0. Para la inhibición condicionada (L+, LN−), en los ensayos LN el EI no llega y la luz predice algo: (0 − V(L)) es negativo y **ambos** pierden fuerza. La luz la recupera en sus ensayos reforzados, pero el ruido, que solo aparece en los no reforzados, se vuelve negativo, hasta que V(L) + V(N) = 0. Un inhibidor es un estímulo con V negativa: por eso resta en la prueba de sumación y tarda en volverse excitador en la de retardo.

:::libro Fig. 4.3 y 4.4 (pp. 119-121)
muestran la extinción y el desarrollo de la inhibición según el modelo.
:::

:::revisita inhibicion-condicionada
Mira cómo V(N) baja mientras V(L) se mantiene cerca de 1. Compruebe que al final V(L) + V(N) queda cerca de 0, como dice el modelo.
:::

### Otras predicciones nuevas

El modelo hizo predicciones que nadie esperaba. La más famosa es la **sobreexpectativa**. Kremer (1978) condicionó una luz y un ruido por separado hasta la asíntota, y luego los presentó juntos con el mismo choque. Intuitivamente, más emparejamientos deberían producir más miedo. Pero ΣV = 1 + 1 = 2 y λ = 1: el error es negativo, y **ambos pierden fuerza**. Kremer lo confirmó. Si además se añade un tercer EC nuevo (X) al compuesto, X empieza en 0 y baja, así que se vuelve un inhibidor, aunque siempre se empareje con el choque. El modelo predice también la **protección de la extinción**: si un EC se extingue junto con un inhibidor, pierde menos fuerza, porque el inhibidor reduce la expectativa y con ella el error.

:::concepto Sobreexpectativa (overexpectation effect) | p. 124
Si dos EC ya condicionados por separado se refuerzan juntos con el mismo EI, ambos pierden fuerza, porque juntos predicen más de lo que ocurre.
:::

:::concepto Protección de la extinción (protection from extinction) | p. 124
Un EC extinguido junto con un inhibidor pierde menos fuerza que extinguido solo.
:::

:::libro Fig. 4.5 (p. 123)
muestra los diseños y resultados de Kremer (1978).
:::

:::practica sobreexpectativa
Reproduce el primer diseño de Kremer (1978).
> antes: Bajará. Juntos predicen el doble de lo que llega, y ambos pierden fuerza aunque sigan emparejados con el choque.
> despues: Porque las teorías anteriores suponían que cada emparejamiento de un EC con el EI fortalece la asociación. Rescorla-Wagner, al basar el aprendizaje en el error de predicción de todos los estímulos juntos, predijo que más emparejamientos podían debilitarla, y el experimento lo confirmó.
> probar: Cada uno baja hasta que la suma de ambos iguala λ: con fuerzas iguales, cada uno queda cerca de 0,5.
:::

### Las contingencias

El modelo explica la contingencia de Rescorla usando el **contexto** (la caja, los olores, la luz ambiental) como un EC más, presente todo el tiempo. Cuando hay choques sin el tono, el contexto se condiciona, y en los ensayos con tono el compuesto «tono + contexto» predice el choque: el contexto bloquea al tono. Con contingencia negativa, el contexto excitador acompaña al tono en ensayos sin choque, y el tono se vuelve inhibidor, como el ruido en el procedimiento L+, LN−.

Una alternativa es la **teoría del comparador** (Miller): el animal aprende con cualquier emparejamiento, pero al responder compara lo que predice el EC con lo que predice el contexto. Lo que cambia es la ejecución, no el aprendizaje.

:::concepto Contexto (context, contextual stimuli) | p. 125
Estímulos de fondo presentes durante todo el experimento (la caja, sus olores, sus ruidos) que pueden asociarse con el EI como cualquier otro EC.
:::

:::concepto Teoría del comparador (comparator theory) | p. 127
Propuesta de que la respuesta a un EC depende de comparar su asociación con el EI con la del contexto, de modo que los efectos de contingencia ocurren al responder y no al aprender.
:::

:::revisita contingencia-rescorla
Ahora mira la fuerza del contexto en cada grupo: es alta cuando hay choques sin tono y explica por qué el tono no aprende.
:::

### ¿Qué significa todo esto?

El modelo de Rescorla-Wagner fue un gran éxito: explicó con una sola regla el bloqueo, el ensombrecimiento, la validez relativa, la contingencia y la inhibición, y predijo fenómenos nuevos. Su idea central, el error de predicción, se usa hoy para entender la actividad de las neuronas de dopamina y en algoritmos de aprendizaje automático. Pero no lo explica todo.

## Algunos problemas del modelo de Rescorla-Wagner {pp. 128-130}

- **La extinción de la inhibición.** Según el modelo, presentar un inhibidor solo (λ = 0, V negativa) debería eliminar su inhibición, porque el error (0 − (−1)) es positivo. Pero no ocurre: los inhibidores presentados solos conservan su inhibición (Zimmer-Hart y Rescorla, 1974). Quizás la inhibición no es simplemente lo opuesto de la excitación.
- **La inhibición latente.** Durante la preexposición al EC no hay EI ni expectativa: el modelo no predice ningún cambio, pero el condicionamiento posterior es más lento.
- **El experimento de Mackintosh y Turner (1971).** Dos grupos condicionaron un ruido. Luego el grupo 2 recibió además ensayos ruido + luz con el mismo choque; el grupo 1, nada. Finalmente ambos recibieron ruido + luz con un choque **mayor**, que debía desbloquear el aprendizaje sobre la luz. El grupo 1 aprendió sobre la luz, pero el grupo 2 no. Para Rescorla-Wagner los ensayos intermedios no cambian nada (la sorpresa es 0). Mackintosh propuso que el grupo 2 aprendió que la luz era redundante y **dejó de prestarle atención**.

:::libro Fig. 4.7 (p. 129)
muestra el diseño y los resultados de Mackintosh y Turner (1971).
:::

:::practica mackintosh-turner
Compara las predicciones de dos modelos sobre el mismo diseño.
> antes: Según los datos, depende de la historia: si la luz ya había sido redundante en ensayos previos, casi no se aprende sobre ella aunque el choque cambie. Si es la primera vez que aparece, sí se aprende (desbloqueo).
> despues: Porque un estímulo que no predice nada mejor que los otros presentes no es útil, y el sistema de aprendizaje dirige la atención a los buenos predictores. Cuando el choque cambia después, la atención a la luz ya está baja y el aprendizaje es pequeño.
> probar: Para Mackintosh el bloqueo se debe a que el animal deja de atender a la luz redundante (el EC se vuelve ineficaz). Para Rescorla-Wagner, a que el EI ya no es sorprendente (el EI se vuelve ineficaz). Mackintosh y Turner muestran que el primer mecanismo también existe.
:::

## El papel de la atención en el condicionamiento {pp. 130-136}

La idea común es que lo que se aprende sobre un EC en cada ensayo depende de cuánta **atención** recibe, y que la atención depende de cuánto predice el EC. En ambos modelos α deja de ser fija y cambia con la experiencia.

### El modelo de Mackintosh

Mackintosh (1975) propuso que la atención a un EC **aumenta** si es el mejor predictor del EI en ese ensayo y **disminuye** si no predice mejor que los otros estímulos presentes. Explica la inhibición latente (durante la preexposición el EC no predice nada mejor que el contexto y su α baja) y el resultado de Mackintosh y Turner. Su explicación del bloqueo es distinta: la luz aprende normalmente en el primer ensayo de compuesto, y a partir del segundo su atención baja.

### El modelo de Pearce-Hall

Hall y Pearce (1979) condicionaron un tono con un choque débil durante 66 ensayos y luego con un choque fuerte. Según Mackintosh, el tono era un buen predictor y debía recibir mucha atención y aprender rápido. Ocurrió lo contrario: aprendió **más lento** que un estímulo nuevo. Es la **transferencia negativa de Hall-Pearce**. Pearce y Hall (1980) propusieron que la atención se dirige a los estímulos cuyas consecuencias todavía son **inciertas**: cuando un EC ya predice bien su consecuencia, no hace falta atenderlo y la respuesta se vuelve automática. En su modelo, la atención a un EC en un ensayo depende de cuán sorprendente fue el EI la última vez que apareció ese EC.

:::teoria Dos ideas opuestas sobre la atención
- **Mackintosh:** se atiende a los estímulos que **mejor predicen** sus consecuencias. La atención a un buen predictor sube.
- **Pearce-Hall:** se atiende a los estímulos cuyas consecuencias son **inciertas**. La atención a un buen predictor baja, porque ya no hay nada que aprender sobre él.

Ambas explican la inhibición latente. Los datos apoyan a cada una en distintas situaciones, y los modelos actuales combinan ambas: un tipo de atención para elegir qué estímulos usan en la acción (Mackintosh) y otro para aprender sobre los inciertos (Pearce-Hall).
:::

:::concepto Transferencia negativa de Hall-Pearce (Hall-Pearce negative transfer) | p. 132
Un EC que ya predijo bien un EI débil se condiciona más lentamente con un EI fuerte que un EC nuevo.
:::

:::libro Fig. 4.8 y 4.9 (pp. 132-134)
muestran el experimento de Hall y Pearce (1979) y la orientación de las ratas hacia un EC según su predictibilidad (Kaye y Pearce, 1984).
:::

:::revisita inhibicion-latente
Vuelve a mirar la gráfica de atención: en Mackintosh la atención al tono preexpuesto se recupera en cuanto el tono predice el choque; en Pearce-Hall tarda más, porque depende de la sorpresa.
:::

:::practica hall-pearce
Compara Pearce-Hall y Mackintosh con el diseño de Hall y Pearce (1979).
> antes: No. Según los datos aprende más despacio que un estímulo nuevo (transferencia negativa).
> despues: Baja. Cuando el EC ya predice bien lo que viene, el EI deja de ser sorprendente y el animal le presta menos atención; responde a él de forma automática.
> probar: Mackintosh predice lo contrario: el tono fue el mejor predictor en la fase 1, su atención es alta y debería aprender más rápido que la luz nueva. Los datos favorecen a Pearce-Hall en este caso.
:::

## Memoria a corto plazo y aprendizaje {pp. 136-143}

Wagner (1976, 1978) reinterpretó la sorpresa en términos de memoria. Un evento es sorprendente si **no está ya en la memoria a corto plazo**. Hay dos maneras de que esté: la **preparación autogenerada** (el evento acaba de ocurrir) y la **preparación recuperada** (otro estímulo asociado lo trae desde la memoria a largo plazo, como un EC trae el recuerdo del EI). El aprendizaje requiere que el EC y el EI se procesen juntos en la memoria a corto plazo, y se procesan poco si no son sorprendentes.

- **Preparación del EI.** Terry (1976) presentó a conejos el EI unos segundos antes de cada ensayo A-EI: A aprendió menos que un estímulo sin preparación. Si se intercalaba un clic y una vibración que distraían, el efecto desaparecía.
- **Preparación del EC.** Si el mismo EC se presenta 60 s antes de cada emparejamiento, el condicionamiento es más lento (Sunsay, Stetson y Bouton, 2004). Y como el contexto puede recuperar al EC, la inhibición latente se explica con preparación recuperada: por eso desaparece si la preexposición y el condicionamiento ocurren en contextos distintos, algo que los modelos de atención no predicen.
- **Habituación.** Un estímulo que acaba de ocurrir es menos sorprendente y provoca menos respuesta (Whitlow, 1975). El modelo predecía que la habituación de largo plazo dependería del contexto, pero en general no es así: la habituación se transfiere bien a otros contextos, aunque la inhibición latente no.

:::concepto Preparación autogenerada y recuperada (self-generated priming, retrieval-generated priming) | p. 137
Dos formas en que un evento llega a la memoria a corto plazo y deja de ser sorprendente: porque acaba de ocurrir, o porque un estímulo asociado lo recupera de la memoria a largo plazo.
:::

:::concepto Memoria a corto y a largo plazo (short-term memory, long-term memory) | pp. 136-137
La memoria a corto plazo tiene capacidad limitada y mantiene lo que se está procesando; la de largo plazo guarda las asociaciones aprendidas.
:::

:::libro Fig. 4.10 a 4.12 (pp. 137-141)
muestran el experimento de preparación del EC y el efecto de la preparación en la habituación.
:::

:::practica autopreparacion-ec
Usa el modelo SOP con entradas al comedero. Entre ensayos pasan unos 18 minutos; los grupos con preparación ven un EC solo 60 s antes de cada ensayo con comida.
> antes: Más lento. La luz presentada 60 s antes sigue en la memoria a corto plazo cuando vuelve a aparecer con la comida, así que sorprende menos y se procesa menos.
> despues: En SOP, una parte de los elementos del EC preparado sigue en A2 y no puede volver a A1. El EC llega menos a A1, provoca menos el recuerdo de la comida (responde menos) y aprende menos, porque el aprendizaje excitatorio necesita al EC y al EI juntos en A1. La preparación con el otro EC no ocupa los elementos del EC que se condiciona; solo lo afecta un poco porque el otro EC, ya asociado, trae el recuerdo de la comida.
> probar: Con varios minutos entre la preparación y el ensayo, el EC preparado ya volvió casi entero al estado inactivo y el efecto desaparece: la preparación autogenerada dura poco, como la memoria a corto plazo.
:::

:::revisita habituacion-espaciamiento
Este experimento del capítulo 2 se explica con la preparación autogenerada: con estímulos cada 2 s el ruido siempre está en la memoria a corto plazo, sorprende poco y se responde poco, pero también se procesa poco y deja menos habituación a largo plazo.
:::

## Nodos, conexiones y condicionamiento {pp. 143-154}

Las asociaciones pueden pensarse como **conexiones** entre **nodos** (representaciones en la memoria) que forman una red. Cuando un estímulo aparece, su nodo se activa, y a través de las conexiones activa otros nodos.

### El modelo SOP de Wagner

En SOP (*sometimes opponent process*, Wagner, 1981) cada nodo tiene muchos elementos que pueden estar en tres estados: **A1** (actividad alta, como la atención focal), **A2** (actividad baja, como la atención periférica) e **inactivo**. Un estímulo presente pone sus elementos en A1; de ahí decaen a A2 y luego a inactivo, siempre en ese orden. Un nodo que es activado por otro (por ejemplo, el EI activado por el EC) pasa directamente a A2. Las reglas de aprendizaje son dos:

- Si el EC y el EI están en **A1 al mismo tiempo**, se forma una asociación **excitatoria**.
- Si el EC está en **A1** mientras el EI está en **A2**, se forma una asociación **inhibitoria**.

Con esto SOP explica el tiempo, algo que ningún modelo anterior podía. En la demora, el EC y el EI coinciden en A1. En la huella, cuanto más largo el intervalo, menos elementos del EC siguen en A1 cuando llega el EI. En el condicionamiento hacia atrás, el EC llega cuando el EI ya está en A2: se aprende inhibición. Pero si el EC llega justo después del EI, todavía en A1, se aprende excitación, y si llega mucho después, cuando el EI ya está inactivo, no se aprende nada. También explica la inhibición condicionada: en los ensayos LN, la luz activa el EI a A2 mientras el ruido está en A1. Y la sorpresa aparece de forma natural: un EI anunciado ya está en A2 y no puede volver a A1, así que se aprende poco.

:::teoria Los estados de SOP
- **A1:** el estímulo está presente; atención focal.
- **A2:** el recuerdo se desvanece, o fue evocado por otro estímulo; atención periférica.
- **Inactivo:** no se procesa.

Excitación: EC en A1 con EI en A1. Inhibición: EC en A1 con EI en A2. En SOP, el tiempo lo es (casi) todo.
:::

:::concepto SOP, A1, A2 e inactivo (SOP theory, A1, A2, inactive) | p. 144
Modelo de Wagner en que los elementos de cada nodo pasan de A1 a A2 y a inactivo. La coincidencia de estados del EC y del EI determina si se aprende excitación o inhibición.
:::

:::libro Fig. 4.14 y 4.15 (pp. 145-146)
muestran la dinámica de los estados y su aplicación a la demora, la huella y el hacia atrás.
:::

:::revisita intervalo-huella
Vuelve a mirar esta práctica del capítulo 2. La simulación usa SOP: con huellas largas, pocos elementos del tono siguen en A1 cuando llega el choque.
:::

:::revisita arreglos-temporales
Fíjate en el grupo hacia atrás: el tono entra en A1 cuando el choque está en A2, y por eso su fuerza termina negativa.
:::

:::practica sop-hacia-atras
Tres grupos de condicionamiento hacia atrás que solo difieren en cuánto tarda el tono después del choque.
> antes: Excitatorio. Si el tono sigue de inmediato al choque, el choque todavía está en A1 y ambos coinciden en A1.
> despues: Justo después: EC en A1 con EI en A1, excitación. Con 10 s: EC en A1 con EI en A2, inhibición. Con 5 minutos: el EI ya está inactivo y no se aprende nada.
> probar: La fuerza es positiva con separaciones muy cortas, se vuelve negativa con separaciones de algunos segundos, y se acerca a cero con separaciones largas.
:::

### Nodos sensoriales y emocionales del EI

Wagner y Brandon (1989) ampliaron SOP en **AESOP**: un EI activa dos nodos, uno **sensorial** (sus cualidades específicas, como que el soplo fue en el ojo izquierdo) y uno **emocional** (su valor afectivo, como el miedo). El EC se asocia con ambos y cada uno controla respuestas distintas: el parpadeo y el miedo. El nodo emocional decae más despacio. Por eso en el condicionamiento hacia atrás puede pasar que el nodo sensorial ya esté en A2 mientras el emocional sigue en A1: el EC inhibe el parpadeo y a la vez excita el miedo. Esto ayuda a entender el estrés postraumático: una persona que sobrevivió a un descarrilamiento con un destello azul vuelve a sentir el miedo y a ver imágenes del accidente ante cualquier luz azul intensa, y como la emoción dura más, muchos estímulos que ocurrieron antes y después del accidente pueden evocarla.

:::concepto AESOP (affective extension of SOP) | p. 148
Extensión de SOP en que el EI activa un nodo sensorial y uno emocional, que se asocian en paralelo con el EC y producen respuestas distintas.
:::

### Nodos del EC elementales o configurales

Pavlov descubrió la **inhibición externa**: si después de condicionar A se presenta A junto con un estímulo nuevo B, la respuesta baja, aunque B no tenga fuerza. Los modelos anteriores no lo predicen. Pearce (1987) propuso que el animal aprende sobre **la configuración completa** de estímulos presentes en cada ensayo, y responde a otras configuraciones según su parecido (el porcentaje de elementos compartidos). Es una teoría **configural**, frente a las teorías **elementales** (como Rescorla-Wagner), en que cada elemento se asocia por separado.

El modelo de Pearce explica bien el **patrón positivo** (AB+, A−, B−) y el **patrón negativo** (A+, B+, AB−). El patrón negativo es imposible para un modelo elemental simple: las fuerzas de A y B se sumarían en AB y el compuesto siempre provocaría más respuesta. Pearce y Redhead (1993) también confirmaron que discriminar AC de ABC es más difícil que A de AB, como predice el parecido.

Wagner y Brandon respondieron con una versión elemental de SOP con **elementos reemplazados**: cuando A aparece junto con B, algunos de sus elementos cambian, como una nota de piano suena distinta en un acorde. Brandon, Vogel y Wagner (2000) condicionaron un grupo de conejos con A y otro con ABC. Para Pearce, agregar o quitar estímulos debería tener el mismo efecto (A y ABC comparten un tercio). Pero quitar estímulos de ABC redujo mucho más la respuesta que agregarlos a A, como predice la versión de elementos reemplazados. Hoy, cuando se habla de SOP, se incluyen AESOP y los elementos reemplazados: es el marco más completo del condicionamiento pavloviano.

:::concepto Inhibición externa y decremento por generalización (external inhibition, generalization decrement) | p. 150
Disminución de la respuesta a un EC cuando se presenta junto con un estímulo nuevo, porque el compuesto se parece menos a lo entrenado.
:::

:::concepto Teoría configural y teoría elemental (configural theory, elemental theory) | pp. 150-151
Configural: se aprende sobre la configuración completa de estímulos de cada ensayo. Elemental: cada estímulo se asocia por separado y sus fuerzas se combinan.
:::

:::concepto Patrón positivo y negativo (positive patterning, negative patterning) | p. 151
Positivo: solo el compuesto se refuerza (AB+, A−, B−). Negativo: los elementos se refuerzan solos pero no juntos (A+, B+, AB−).
:::

:::libro Fig. 4.16 a 4.18 (pp. 148-152)
muestran AESOP, los nodos elementales y configurales y el experimento de Brandon, Vogel y Wagner (2000).
:::

:::practica patron-negativo
Compara tres modelos. La «clave única» es un estímulo extra que solo existe cuando A y B aparecen juntos.
> antes: Sí. Las ratas aprenden a responder a A y a B y no al compuesto, aunque lleva muchos ensayos.
> despues: Porque en un modelo elemental simple la respuesta a AB es la suma de V(A) y V(B). Si ambos son positivos, AB siempre provoca más que cada uno. No hay forma de que el compuesto quede por debajo.
> probar: Con Pearce, A y B ganan excitación y la configuración AB adquiere inhibición que compensa lo que generaliza desde A y B. Con la clave única, la clave del compuesto se vuelve inhibidora. Ambos resuelven el problema, por caminos distintos.
:::

:::practica patron-positivo
El problema inverso: solo el compuesto anuncia el choque.
> antes: Sí. Las respuestas a AB suben y las respuestas a A y B solos quedan bajas.
> despues: Que el compuesto puede tener propiedades propias, distintas de la suma de sus partes. Así se pueden aprender relaciones que dependen de la combinación de estímulos, como en el patrón negativo.
> probar: El patrón positivo se aprende más rápido que el negativo: en el positivo la suma de elementos ya va en la dirección correcta, mientras que en el negativo hay que superarla.
:::

:::practica agregar-quitar-estimulos
Compara las predicciones de Pearce y de los elementos reemplazados de Wagner en el diseño de Brandon, Vogel y Wagner (2000).
> antes: Quitar un estímulo entrenado afecta más que agregar uno nuevo, según los resultados de Brandon, Vogel y Wagner.
> despues: Pearce solo mira el parecido entre configuraciones, que es igual al agregar que al quitar. En los modelos elementales A, B y C se reparten la fuerza durante el entrenamiento con ABC, así que quitar elementos quita fuerza; en cambio, agregar elementos a A solo reemplaza algunos de sus elementos.
> probar: El de elementos reemplazados: el libro describe que agregar estímulos a A redujo poco la respuesta y quitar estímulos de ABC la redujo mucho.
:::

:::practica pearce-redhead
Dos discriminaciones del mismo tipo, una con un estímulo común añadido (C).
> antes: Es más fácil discriminar A de AB que AC de ABC, porque AC y ABC se parecen más.
> despues: Que la generalización entre compuestos depende de cuántos elementos comparten: cuanto más parecidos, más se generaliza la respuesta de uno al otro y más difícil es discriminarlos.
> probar: Pearce predice que la discriminación con C es más lenta; Rescorla-Wagner predice que C no estorba e incluso ayuda. Los datos de Pearce y Redhead apoyan a Pearce.
:::

:::repaso
? ¿Qué es el error de predicción y cómo produce el aprendizaje? ¿Qué papel tiene en Rescorla-Wagner, Mackintosh, Pearce-Hall y SOP?
= Es la diferencia entre la consecuencia que ocurre y la que se esperaba. En Rescorla-Wagner determina directamente cuánto cambia V: sin error no hay aprendizaje. En Mackintosh determina la atención según qué estímulo predice mejor (menor error). En Pearce-Hall la atención a un EC depende del error en su último ensayo: más error, más atención. En SOP aparece como la diferencia entre que el EI llegue a A1 (no anunciado, sorprendente) o ya esté en A2 porque el EC lo evocó (anunciado), de modo que un EI predicho produce menos aprendizaje excitatorio.
? ¿Cómo entienden la atención los modelos de Mackintosh y Pearce-Hall? ¿Cómo depende el aprendizaje de la atención y la atención del aprendizaje?
= En ambos la atención es α: cuanto mayor, más se aprende en cada ensayo. Para Mackintosh la atención crece hacia el mejor predictor del EI; para Pearce-Hall crece hacia los estímulos cuyas consecuencias son inciertas, es decir, con error de predicción grande, y baja cuando ya se predice bien. En los dos, lo que se aprende sobre la predicción cambia la atención, y la atención cambia lo que se aprende después.
? ¿Qué papel tiene la memoria a corto plazo en el condicionamiento? ¿Aparece en SOP?
= Según Wagner, el EC y el EI deben procesarse juntos en la memoria a corto plazo, y se procesan menos si ya están allí (preparación autogenerada o recuperada), porque no son sorprendentes. Eso explica la preparación del EI (Terry), la del EC, la inhibición latente dependiente del contexto y parte de la habituación. En SOP, A1 corresponde a la atención focal y A2 a la periférica: la memoria a corto plazo está representada por los estados de actividad de los nodos.
? Tu coche derrapa en una curva una noche de lluvia y cae a una zanja; tú no te lastimas. Usa SOP y AESOP para describir lo que aprende y cómo responderás la próxima vez que te acerques a esa curva.
= Los estímulos presentes (la curva, la lluvia, la oscuridad, el ruido de los neumáticos) están en A1 al mismo tiempo que los nodos sensorial (el golpe, el giro del coche) y emocional (el miedo) del accidente, y se forman asociaciones excitatorias con ambos. Como el nodo emocional decae más lento, también se asocian estímulos que ocurrieron poco después del accidente. La próxima vez, la curva activará esos nodos a A2: recordará imágenes y sensaciones del accidente (sensorial) y sentirá miedo, aumento del ritmo cardíaco y tensión (emocional), y probablemente reducirá la velocidad.
:::
