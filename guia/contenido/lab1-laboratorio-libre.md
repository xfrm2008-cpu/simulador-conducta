---
titulo: El Laboratorio libre
---
El **Laboratorio libre** (🧪, arriba del índice) es el lugar para ver y cambiar todos los parámetros de un experimento, o para diseñar uno propio, sin programar. Este capítulo explica cada botón, cada opción y cada parámetro, qué ocurre en la conducta del animal si lo subes o lo bajas, y qué arreglos reproducen cada uno de los experimentos del libro.

Una advertencia antes de empezar: los parámetros del simulador son los de modelos teóricos (Rescorla-Wagner, Bouton, Pearce-Hall, Groves y Thompson, Herrnstein…). Sus valores por defecto están calibrados para que los resultados tengan la forma de las figuras del libro, no para reproducir los números exactos de un laboratorio real. Úsalos para ver **qué predice cada teoría** cuando cambias una condición.

## Cómo se trabaja en el laboratorio

### Los dos caminos para llegar

- **Desde la ficha de un experimento**, con el botón **⚙ Ver parámetros en el laboratorio**: el laboratorio se abre con ese mismo diseño cargado, con todos sus grupos y fases. Es la forma más rápida de responder una pregunta *Para probar*.
- **Directamente**, con 🧪 Laboratorio libre en el índice. Ahí eliges cómo empezar:
  - **Partir de**: elige cualquier experimento del libro y pulsa **Usar esta plantilla**.
  - **O empezar un diseño nuevo**: elige un tipo de diseño en blanco y pulsa **Nuevo diseño**.

### El ciclo de trabajo

1. Escribe un **Título** y, si quieres, una **Descripción**: aparecen en la ficha del experimento.
2. Ajusta los **grupos**, los **estímulos**, los **parámetros del animal** y las **fases**.
3. Elige cuántos **sujetos en cada grupo** quieres (**Un solo sujeto** o **30 por grupo**) y pulsa **▶ Ejecutar experimento**. El diseño se abre como cualquier experimento del simulador, con la caja, las gráficas de cada grupo y, si hay dos grupos o más, la comparación de grupos.
4. Mira el resultado, vuelve al laboratorio (tu borrador sigue ahí) y cambia **una sola cosa** cada vez. Si cambias dos parámetros a la vez, no sabrás cuál produjo el efecto.

El borrador se guarda solo en el navegador. **💾 Guardar en un archivo** descarga tu diseño en un archivo `.json` que puedes guardar, enviar a tus compañeros o entregar a tu docente. **📂 Abrir archivo** carga un diseño guardado. Con la misma semilla, el mismo archivo da siempre el mismo resultado, en cualquier computadora.

### Grupos

Cada grupo es una rata (o paloma), o 30 si eliges esa opción en **Sujetos en cada grupo**, con su propio protocolo. Un experimento necesita casi siempre un **grupo control**: el que recibe todo igual salvo lo que quieres estudiar.

| Botón | Qué hace |
|---|---|
| **Nombre del grupo** | Aparece en la caja, en las gráficas y en el archivo de datos. Usa nombres que digan qué tiene de especial, como «Bloqueo» o «Control sin fase 1». |
| **Duplicar grupo** | Crea una copia exacta. Es la manera más segura de hacer un control: duplica el grupo experimental y cambia solo la condición que quieres comparar. |
| **Quitar grupo** | Elimina el grupo. Siempre queda al menos uno. |

Cada grupo usa una semilla derivada de la semilla del experimento: dos grupos idénticos no dan exactamente los mismos números, como dos ratas reales.

### Uno o 30 sujetos en cada grupo

La opción **Sujetos en cada grupo** está junto al botón **▶ Ejecutar experimento** y vale para todos los grupos del diseño, experimentales y de control.

| Opción | Cuándo conviene |
|---|---|
| **Un solo sujeto** | Para ver el procedimiento paso a paso y ajustar los parámetros. |
| **30 por grupo** | Para saber si el efecto se sostiene: las gráficas muestran la media de cada grupo y su error estándar, y el botón **Cada animal** añade la curva de cada uno. |

Los 30 animales siguen el mismo protocolo, pero no son idénticos: los parámetros que escribes son los del animal típico, y cada animal aprende algo más rápido o más lento y es más o menos activo. Si las bandas de error de dos grupos quedan bien separadas, la diferencia difícilmente se debe al azar; si se superponen mucho, no puedes concluir que los grupos difieran.

### Fases

Las fases son los pasos del procedimiento, en orden: entrenamiento, extinción, prueba, etc. Cada fase tiene un nombre (aparece en las gráficas) y su propia configuración.

| Botón | Qué hace |
|---|---|
| **+ Añadir fase** | Añade una fase al final. En el diseño pavloviano copia la fase anterior, para que solo cambies lo necesario; en el operante empieza como una fase de extinción de 20 minutos. |
| **↑** | Sube la fase un lugar. |
| **Quitar fase** | Elimina la fase. |

Mientras el experimento corre, el botón **⏩ Siguiente fase** avanza rápido hasta el comienzo de la fase siguiente sin perder datos.

## Qué diseño elegir para cada experimento

Un mismo tipo de diseño reproduce muchos experimentos del libro: lo que cambia son los grupos, los estímulos y las fases. Esta tabla te dice qué diseño en blanco elegir y en qué experimentos del simulador puedes inspirarte (todos ellos se pueden abrir con **Partir de**).

| Si quieres estudiar… | Diseño en blanco | Experimentos que usan ese arreglo |
|---|---|---|
| Miedo condicionado, bloqueo, inhibición, extinción, renovación, olvido, compuestos | **Pavloviano (rata)** | Supresión condicionada, Adquisición y extinción, Bloqueo, Ensombrecimiento, Sobreexpectativa, Inhibición condicionada, Pruebas de sumación y de retardo, Contingencia, Preexposición al EI, Inhibición latente, Hall y Pearce, Mackintosh y Turner, Renovación, Recuperación espontánea, Restablecimiento, Readquisición, Olvido y claves recordatorias, Segundo orden, Precondicionamiento sensorial, Revaluación del EI, Patrones positivo y negativo, Agregar y quitar estímulos, Establecimiento de la ocasión, Arreglos temporales e intervalo de huella (SOP), Inhibición de la demora |
| Condicionamiento apetitivo con ratas (entradas al comedero) | **Pavloviano (rata)**, partiendo de Entrada al comedero | Entrada al comedero, Establecimiento de la ocasión, Sistemas de conducta |
| Automoldeamiento y seguimiento de señales | **Paloma: automoldeamiento** | Automoldeamiento, Seguimiento de señales |
| Ley del efecto, programas de reforzamiento, extinción operante, motivación, castigo, reforzamiento condicionado, hábitos | **Operante (rata)** | Ley del efecto, Programas de reforzamiento, Extinción operante, Magnitud y demora del reforzador, Contraste de Crespi, Privación y extinción, Reforzamiento parcial, Hipérbola de Herrnstein, Control de estímulos, Reforzamiento condicionado, Cadena de conducta, Clic y demora, Curvas de demanda, Aprendizaje de incentivo, Demora e intensidad del castigo, Sobreentrenamiento y hábito |
| Elección entre dos respuestas, ley de igualación, devaluación, relaciones E-(R-C) | **Elección entre dos palancas** | Ley de igualación, Elección entre programas de razón, Castigo con dos palancas, Devaluación del reforzador, Ondansetrón y devaluación, E-(R-C) de Colwill y Rescorla |
| Impulsividad y autocontrol | **Autocontrol** | Impulsividad y autocontrol (Ainslie-Rachlin) |
| Evitación, escape, desamparo aprendido y reacciones de defensa | **Evitación y escape** | Evitación señalada, Evitación de Sidman, Transferencia del miedo pavloviano a la evitación, La respuesta de evitación importa (Bolles), Congelarse para evitar o ser castigado por congelarse, Desamparo aprendido |
| Aversión al sabor y preparación | **Bebedero: aversión al sabor** | Garcia y Koelling, Aversión en un ensayo, Aversión con demoras de horas |
| Habituación y sensibilización | **Habituación y sensibilización** | Habituación del sobresalto y de la orientación, Especificidad y deshabituación, Sensibilización, Estímulos masivos y espaciados |
| Principio de Premack, privación de respuesta, distancia mínima | **Palanca, comedero, bebedero y rueda: regulación conductual** | Premack: la preferencia predice el reforzamiento, Premack y el castigo, Privación de respuesta, Distancia mínima |
| Aprendizaje de lugares, aprendizaje latente, memoria espacial, puntos de referencia, frustración | **Laberintos y corredores** | Lugar o respuesta, Aprendizaje latente, Laberinto radial, Rotar o transponer los objetos, Códigos retrospectivo y prospectivo, Laberinto de agua de Morris, Bloqueo en el laberinto de agua, Frustración en el corredor doble |
| Memoria de trabajo de la paloma | **Paloma: igualación a la muestra demorada** | Igualación a la muestra demorada, Interferencia proactiva |

Algunos experimentos no se pueden editar en el laboratorio porque tienen una interfaz propia: el moldeamiento (lo haces tú a mano), la generalización y la discriminación con palomas, la transposición, la categorización, la estimación temporal (pico y bisección), los dos reforzadores de la economía conductual, la transferencia pavloviano-instrumental y la superstición.

## Diseño pavloviano

Es el diseño más flexible. Una rata recibe estímulos condicionados (EC) y, a veces, el estímulo incondicionado (EI): un choque en el miedo o una bolita de comida en el condicionamiento apetitivo.

### Estímulos condicionados (EC)

| Opción | Qué es | Si la subes o la cambias |
|---|---|---|
| **Letra** | Nombre corto del estímulo (T, L, N…). Se usa en los tipos de ensayo: «TL» es el compuesto tono más luz. | Cambiarla renombra el estímulo en todas las fases. |
| **Nombre** | Lo que aparece en las gráficas («Tono», «Luz»). | Solo cambia la etiqueta. |
| **Tipo** | Tono, luz, ruido, tecla iluminada (paloma) u otro. Decide cómo se dibuja y suena en la caja. | No cambia el aprendizaje: para eso está la saliencia. |
| **Saliencia α (0-1)** | Qué tan notorio es el estímulo. | **Más α**: el estímulo aprende más rápido, pero llega a la misma asíntota (fig. 4.2B). En un compuesto, el estímulo más saliente se lleva casi toda la fuerza asociativa y **ensombrece** al otro. **Menos α**: aprendizaje lento. Con α = 0 el estímulo nunca aprende. |
| **+ Añadir estímulo / Quitar** | Agrega o elimina un EC. | Para un bloqueo o un ensombrecimiento necesitas al menos dos. |

### Modelo de aprendizaje

El menú **Modelo de aprendizaje** decide qué teoría usa la rata para aprender. Es la decisión más importante del diseño: el mismo procedimiento da resultados distintos según el modelo, y comparar modelos es una de las mejores formas de entender el capítulo 4.

| Modelo | Qué explica bien | Qué no explica |
|---|---|---|
| **Rescorla-Wagner (la extinción borra)** | Adquisición, bloqueo, desbloqueo, ensombrecimiento, sobreexpectativa, inhibición condicionada, contingencia, validez relativa. | La extinción borra lo aprendido: no hay renovación ni recuperación espontánea. No predice la inhibición latente. |
| **Bouton: la extinción depende del contexto** | Renovación ABA, AAB y ABC, recuperación espontánea, restablecimiento, readquisición rápida (cap. 5). | En una sola caja y sin días de descanso da lo mismo que Rescorla-Wagner; con días de descanso aparece la recuperación espontánea. |
| **Pearce-Hall: atención variable** | Inhibición latente, transferencia negativa de Hall y Pearce: un estímulo que ya predice bien recibe menos atención. | |
| **Mackintosh: atención variable** | Mackintosh y Turner: el estímulo que predice mejor gana atención; el redundante la pierde. | |
| **SOP de Wagner: en tiempo real** | Lo que depende del tiempo: duración del EC, condicionamiento de huella, condicionamiento hacia atrás. | Con estos parámetros, el condicionamiento simultáneo sale más fuerte que el de demora. No incluye el contexto. |
| **Pearce: aprendizaje configural** | Patrones positivo y negativo, agregar y quitar estímulos: el compuesto AB es un estímulo distinto de A y de B. | |
| **Rescorla-Wagner con clave única** | Patrones: cada compuesto añade un elemento propio. | |
| **Wagner: elementos reemplazados** | Agregar y quitar estímulos: quitar un estímulo perjudica más que agregarlo. | |
| **Establecimiento de la ocasión (Bouton y Nelson)** | Rasgos positivos y negativos que modulan a otro estímulo (cap. 5). | |

Según el modelo aparecen parámetros propios:

| Parámetro | Qué es | Si lo subes | Si lo bajas |
|---|---|---|---|
| **β con EI** | Rapidez del aprendizaje en los ensayos con EI. | Adquisición más rápida (misma asíntota). | Adquisición más lenta. |
| **β sin EI** | Rapidez del aprendizaje en los ensayos sin EI. | Extinción más rápida; los inhibidores se forman antes. | Extinción más lenta que la adquisición, como en los datos (fig. 5.5). Con β sin EI menor que β con EI aparece la validez relativa. |
| **El contexto actúa como estímulo** y **α del contexto** | La caja también puede asociarse con el EI. | Con el contexto activo, los EI sueltos condicionan la caja: aparecen el efecto de la contingencia, la preexposición al EI y el restablecimiento. Más α del contexto: la caja aprende más y compite más con el EC. | Sin contexto, los choques sueltos no tienen efecto: la contingencia cero produce condicionamiento. |
| **Rapidez del cambio de atención (0-1)** (Pearce-Hall, Mackintosh) | Cuánto cambia la atención en cada ensayo. | La atención se ajusta enseguida: la inhibición latente y la transferencia negativa son más fuertes. | La atención cambia despacio: los modelos se parecen a Rescorla-Wagner. |
| **Extinción que se generaliza a otra caja (0-1)** (Bouton) | Parte de la extinción que funciona fuera de su caja. | Con 1 no hay renovación: la extinción vale en todas partes. | Con 0 la extinción solo funciona en su caja: renovación máxima. |
| **Olvido de la extinción (días)** (Bouton) | Cuánto tarda en olvidarse la memoria de extinción. | La extinción dura más: menos recuperación espontánea. | Más recuperación espontánea tras unos días de descanso. |

### Olvido y recordatorios (cap. 5)

Marca **Olvido con el tiempo y al cambiar de caja** para que el recuerdo del condicionamiento sea más difícil de recuperar con el tiempo o en otra caja.

| Parámetro | Si lo subes | Si lo bajas |
|---|---|---|
| **Rapidez del olvido (días)** | El recuerdo se conserva más días. | Se olvida antes: la prueba tardía muestra menos miedo. |
| **Recuerdo que nunca se pierde (0-1)** | Aun tras mucho tiempo queda bastante respuesta. | El olvido puede ser casi total. |
| **Recuerdo en otra caja (0-1)** | Con 1, cambiar de caja no hace olvidar. | Probar en otra caja produce olvido (fig. 5.4). |
| **Efecto de un recordatorio (días)** | Un recordatorio sigue ayudando muchos días después. | El recordatorio solo sirve si se da poco antes de la prueba (fig. 5.3). |

Para dar un recordatorio, añade una fase corta con **Es un recordatorio (sin aprendizaje)**.

### La medida del miedo: razón de supresión

Marca **La rata presiona la palanca por comida** para medir el miedo como en el libro: la rata trabaja por comida y deja de presionar cuando el EC le da miedo. La gráfica muestra entonces la **razón de supresión**: presiones durante el EC / (presiones antes del EC + presiones durante el EC). Vale 0.5 cuando el EC no cambia nada y 0 cuando la rata deja de presionar por completo.

| Parámetro | Si lo subes | Si lo bajas |
|---|---|---|
| **Presiones por minuto** | Más presiones por período: la razón de supresión es más estable, con menos saltos. | Pocas presiones: la razón salta mucho de un ensayo a otro. |
| **Programa IV de comida (s)** | Menos comida: la línea base baja un poco. | Más comida y más tiempo comiendo. |
| **Ganancia del miedo** | El mismo aprendizaje produce más supresión. Con 2, un EC bien condicionado suprime casi del todo. | La supresión es parcial aunque el EC esté bien condicionado. |

Sin esta opción, la gráfica muestra la **fuerza asociativa V** (de 0 a 1; bajo 0, un inhibidor), que es lo que dibujan las figuras teóricas del capítulo 4.

### Las fases pavlovianas

| Opción | Qué es | Efecto |
|---|---|---|
| **Orden** | Aleatorio o en el orden escrito. | Aleatorio evita que la rata prediga qué ensayo viene. En el orden escrito sirve para secuencias como la de un compuesto serial. |
| **Hay aprendizaje** | Desmárcalo para una **prueba**: la rata responde pero no aprende. | Las pruebas no cambian lo aprendido, así que puedes medir sin contaminar el resultado. |
| **Caja (contexto)** | Caja A, B o C. | Cambiar de caja produce renovación (con el modelo de Bouton) y olvido por contexto (con olvido activado). Con el contexto activo, cada caja aprende por separado. |
| **Días de descanso antes** | Días en la jaula hogar antes de la fase. | Más días: más recuperación espontánea (Bouton) y más olvido (si el olvido está activado). |
| **Duración del EC (s)** | Cuánto dura el estímulo. | Con SOP, un EC más largo condiciona menos (V de 0,79 con 2 s, 0,45 con 10 s y 0,30 con 40 s). Con Rescorla-Wagner no cambia V, pero sí la cantidad de presiones medidas. |
| **Huella (s)** | Tiempo vacío entre el fin del EC y el EI. | 0 = condicionamiento de demora. Con SOP, cuanto más larga la huella, menos condicionamiento: V de 0,45, 0,39, 0,34 y 0,12 con 0, 5, 10 y 30 s (fig. 2.16A). |
| **EI antes del EC (hacia atrás)** y **Del fin del EI al EC (s)** | El EI llega primero. | Con SOP, un EC justo después del EI se vuelve excitador; a unos 10 s, un inhibidor débil; a 5 minutos no se aprende nada (fig. 4.15). |
| **Duración del EI (s)** | Duración del choque o de la entrega. | Con SOP, un EI más largo aumenta un poco el aprendizaje (V de 0,45 a 0,59 al pasar de 0,5 a 5 s). |
| **Intervalo entre ensayos (s)** y **Variabilidad del intervalo** | Tiempo entre ensayos: fijo, uniforme ±50 % o exponencial. | Con Rescorla-Wagner no cambia nada, y con SOP un intervalo largo no mejora el aprendizaje (V de 0,58 con 20 s y 0,45 con 120 s). La ventaja de los ensayos espaciados (fig. 3.10) solo la reproduce la plantilla *Espaciamiento de los ensayos*, que tiene su propio mecanismo. |

### Tipos de ensayo

Dentro de cada fase escribes qué ensayos ocurren. Cada fila es un tipo de ensayo:

| Opción | Qué es |
|---|---|
| Casillas de los estímulos | Qué EC se presentan juntos. Ninguno marcado = un EI solo (o un ensayo vacío). |
| **con EI** | Si el ensayo termina con el EI. |
| **Magnitud del EI (λ)** | Asíntota del aprendizaje. **Más λ** (choque más fuerte, más comida): más respuesta al final. Un λ mayor en la fase 2 de un bloqueo produce **desbloqueo**. Con λ = 0 el ensayo es de extinción. |
| **Cuántos** | Número de ensayos de ese tipo en la fase. |
| **+ Otro tipo de ensayo** | Agrega otra fila, por ejemplo «A+» y «AX−» en una inhibición condicionada. |

### Recetas pavlovianas

- **Bloqueo**: grupo 1 con fase 1 «N+» y fase 2 «NL+»; grupo control solo con la fase 2; prueba de L sin aprendizaje. Si en la fase 2 subes λ, obtienes desbloqueo.
- **Inhibición condicionada**: en una fase, «A+» y «AX−» mezclados. X aprende V negativa. Prueba de sumación: X junto a otro excitador; prueba de retardo: X+ en una fase nueva.
- **Renovación ABA**: modelo de Bouton, adquisición en caja A, extinción en caja B, prueba en caja A.
- **Recuperación espontánea**: modelo de Bouton, adquisición y extinción, luego una prueba con **Días de descanso antes**.
- **Contingencia**: contexto activo, tono con choques y choques sueltos entre ensayos con la misma probabilidad. Sin el contexto activo, no verás el efecto.
- **Validez relativa**: β sin EI menor que β con EI; en un grupo los compuestos AX y BX se refuerzan la mitad de las veces, y en el otro AX siempre y BX nunca. Luego se prueba X sola. Con un diseño en blanco la gráfica muestra la fuerza asociativa V del elemento común (unos 0,38 y 0,56), no el porcentaje de respuestas de la figura 3.17: la plantilla añade un umbral de respuesta que el laboratorio no muestra.

## Diseño operante

La rata presiona una palanca y la comida depende de lo que hace. Los parámetros de **La rata** valen para toda la sesión; los de cada **fase** definen el programa y la motivación.

### La rata

| Parámetro | Qué es | Si lo subes | Si lo bajas |
|---|---|---|---|
| **Fuerza inicial de la respuesta (0-1)** | Cuánto presiona la rata al empezar. | 1 = rata ya entrenada, como en los registros de los programas. | 0.03 = rata sin entrenar: verás la adquisición desde el nivel operante (ley del efecto). |
| **Tasa en razón (presiones/min)** | Tasa máxima en programas de razón. | Registros acumulativos más empinados en RF y RV. | |
| **Tasa en intervalo (presiones/min)** | Tasa máxima en programas de intervalo. | Más presiones en IF e IV. Siempre conviene que sea menor que la de razón, como en las ratas reales. | |
| **Aprendizaje por bolita** | Cuánto se fortalece la respuesta con cada reforzador. | Adquisición más rápida. | Adquisición lenta. |
| **Extinción por presión** | Cuánto se debilita cada presión sin comida cuando el reforzador ya está atrasado. | Extinción más rápida. | La rata persiste mucho en extinción. |
| **Frustración (estallido)** | Aumento de la tasa al faltar el reforzador esperado. | Estallido de extinción más alto. | Con 0 no hay estallido. |
| **Tiempo comiendo (s)** | Segundos en el comedero tras cada bolita. | Menos tiempo para presionar: baja la tasa máxima en RFC. | |

### Las fases operantes

| Parámetro | Qué es | Si lo subes | Si lo bajas |
|---|---|---|---|
| **Programa** | RFC, RF, RV, IF, IV, Extinción, Múltiple o Encadenado, con su número de **Respuestas** o **Segundos**. | Programas más exigentes (más respuestas, más segundos): menos reforzadores por minuto y pausas más largas en RF. | |
| **Duración (min)** | Duración de la fase. | Más datos y más aprendizaje. | |
| **Hambre (1 = habitual)** | Privación de comida: 1 ≈ 22 h sin comer, 0.4 ≈ 3 h, 0 = saciada. | Más presiones y más resistencia a la extinción (fig. 9.1). | Menos presiones y extinción más rápida. |
| **Bolitas por reforzador** | Magnitud del reforzador. | Aprendizaje más rápido y tasas más altas (fig. 2.17). Pasar de 4 bolitas a 1 produce **contraste negativo** (fig. 9.8). | |
| **Demora del reforzador (s)** | Tiempo entre la presión y la comida. | Unos pocos segundos ya dañan mucho el aprendizaje (fig. 2.15A). | |
| **Clic al presionar (salva la demora)** | Un reforzador condicionado inmediato. | Con el clic, la rata aprende con demora casi como sin ella. | |
| **Saciedad (bolitas; 0 = sin límite)** | Economía cerrada: el hambre baja a medida que come. | La rata se sacia antes y el consumo queda limitado (curvas de demanda). | |
| **Valor del reforzador (1 = normal)** | Devaluación: 0.1 = la rata ya no quiere la comida. | | En una prueba en extinción, la rata poco entrenada presiona menos (acción); la sobreentrenada sigue presionando (hábito, fig. 10.23). |
| **Castigo con choque** | Un choque sigue a algunas presiones, con su propio programa, **Intensidad del choque** y **Demora del choque (s)**. | Más intensidad: más supresión (fig. 2.17B). Menos demora: más supresión (fig. 2.15B). | |

Un programa **Múltiple** alterna componentes con un estímulo (luz o tono) y su propio programa, cada uno de **Duración de cada componente (s)**: así se estudia el control de estímulos. Un programa **Encadenado** exige completar eslabones señalados para llegar a la comida: así se estudian las cadenas y el reforzamiento condicionado.

## Elección entre dos palancas

Cada palanca tiene su propio programa, que avanza aunque la rata esté en la otra.

| Parámetro | Si lo subes | Si lo bajas |
|---|---|---|
| **Sensibilidad (ley de igualación)** | Con 1, igualación perfecta: el % de presiones iguala el % de reforzadores. Por encima de 1, sobreigualación. | Por debajo de 1, subigualación: la rata prefiere la palanca rica menos de lo que «debería» (lo habitual, cerca de 0.8). |
| **Memoria de los reforzadores (min)** | La preferencia cambia despacio y es más estable. | La preferencia sigue a los últimos reforzadores y oscila más. |
| **Tasa en intervalo / en razón (presiones/min)** | Más presiones totales. | |
| **Demora de cambio (s)** | Alternar entre palancas se vuelve menos rentable. | Con 0, alternar por alternar puede reforzarse. |
| **Valor del reforzador** (por palanca) | | Devaluar el resultado de una palanca hace que la rata presione menos esa palanca en la prueba. |
| **Castigo con choque** (por palanca) | La palanca castigada pierde presiones; la otra se recupera después (fig. 10.15). | |

Con **La luz y el ruido indican qué resultado da cada palanca** se arma un experimento E-(R-C): una luz y un ruido se alternan, y cada uno dice qué palanca da bolitas y cuál da sacarosa. Si después devalúas una de las consecuencias, la rata deja de presionar la palanca que la da solo cuando está la señal correspondiente (Colwill y Rescorla, fig. 10.22).

## Autocontrol

La rata elige en cada ensayo entre una recompensa pequeña y pronta y otra grande y demorada.

| Parámetro | Si lo subes | Si lo bajas |
|---|---|---|
| **Descuento por demora k (por s)** | Rata más impulsiva: prefiere la recompensa pequeña. | Rata más paciente. |
| **Nitidez de la elección** | Las preferencias se acercan a todo o nada. | Las elecciones se acercan al azar. |
| **Aprendizaje de los valores** | La rata ajusta rápido su preferencia a cada bloque. | Ajuste lento. |
| **Tiempo comiendo cada bolita (s)** | Cada ensayo dura más; la preferencia casi no cambia. | |
| **Bolitas** y **Demora (s)** de cada opción | Más bolitas o menos demora hacen más atractiva esa opción. Añadir la misma demora a las dos opciones invierte la preferencia hacia la grande (regla de Ainslie-Rachlin, fig. 7.14). | |
| **Ensayos de libre elección** y **Ensayos forzados al inicio** | Los forzados le muestran a la rata cada opción antes de elegir. | |

## Evitación y escape

| Parámetro | Si lo subes | Si lo bajas |
|---|---|---|
| **Fuerza inicial de la respuesta**, **Tasa máxima** | La rata presiona más desde el principio. | |
| **Aprendizaje de evitación** | Refuerzo por reducción del miedo más fuerte: la evitación se aprende antes. | |
| **Aprendizaje del miedo** | La señal se vuelve temible más rápido (factor pavloviano de Mowrer). | |
| **Extinción del miedo** | El miedo a la señal baja antes cuando la rata evita (fig. 10.3). | |

Cada fase elige un procedimiento: evitación señalada (**Señal antes del choque (s)**, **La presión apaga la señal**), evitación de Sidman (**Choque-choque (s)**: cada cuánto llega un choque si la rata no presiona; **Respuesta-choque (s)**: cuánto aplaza cada presión el próximo choque), choques escapables, choques inescapables (**Duración media del choque (s)**) o tiempo sin choques. Para el **desamparo aprendido**, conviene partir de la plantilla con **⚙ Ver parámetros en el laboratorio**: tiene tres grupos (choques escapables, inescapables y sin choques) y en la prueba, en otra caja, la rata debe aprender una respuesta nueva y el choque termina solo a los 8 s si no la da.

Si la señal no se apaga al presionar, el refuerzo por reducción del miedo se demora y la evitación es peor (Mowrer y Lamoureaux).

La **Respuesta de evitación** puede ser presionar la palanca, cruzar la caja de vaivén o correr en la rueda. Cada una trae su propia facilidad de aprendizaje: según Bolles, las respuestas que se parecen a las reacciones de defensa de la especie (huir) se aprenden mucho antes que presionar una palanca. **Congelamiento por el miedo** dice cuánto se congela la rata, lo que compite con la respuesta, y **Reforzamiento por evitar el choque**, cuánto fortalece la respuesta que el choque no llegue. Con los procedimientos **Congelarse evita el choque** y **Congelarse se castiga** se reproduce a Bolles y Riley. Hay también fases de **condicionamiento pavloviano** (tono con choque, tono y luz sin choque) y de **transferencia**, en las que el tono o la luz aparecen mientras la rata hace evitación de Sidman (Rescorla y LoLordo).

## Bebedero: aversión al sabor

La rata lame un bebedero cuya agua puede tener sabor, luz y sonido. La medida son los lametones por minuto.

| Parámetro | Qué es | Efecto |
|---|---|---|
| **Señales del agua** (Letra, Nombre, Saliencia α) | Sabores y señales audiovisuales. | Más α: se aprende en menos ensayos. |
| **Extinción dependiente del contexto** | Modelo de Bouton para la extinción. | Permite la recuperación espontánea de la aversión tras días (fig. 6.1). |
| **Relevancia de la señal que no corresponde** | Preparación: cuánto se asocia un sabor con el choque, o la luz y el sonido con el malestar. | Con 1 no hay preparación: todo se asocia con todo. Con valores bajos aparece el resultado de Garcia y Koelling. |
| **Ensayos (uno por día)**, **Días de descanso antes** | Cada ensayo es una bebida en un día. | Más días de descanso: más recuperación espontánea. |
| **Demora del malestar (min)** | Tiempo entre la bebida y el malestar. | La aversión se aprende con horas de demora, pero es menor cuanto más larga (fig. 2.16C). |

## Habituación y sensibilización

| Parámetro | Si lo subes | Si lo bajas |
|---|---|---|
| **Intensidad** del estímulo (1 = moderada) | Por encima de 1 el estímulo también sensibiliza y se habitúa más despacio: con un ruido intenso la respuesta puede subir al principio (fig. 2.5B). | Estímulo suave: respuesta más baja, pero la habituación no se acelera. |
| **Respuesta inicial (0-1)** | La rata responde más la primera vez. | |
| **Habituación a corto plazo: tasa** | La respuesta cae más rápido con presentaciones seguidas. | |
| **Corto plazo: se borra en (s)** | La habituación a corto plazo dura más: menos recuperación espontánea tras un descanso corto. | Con descansos más largos que este tiempo hay recuperación espontánea. |
| **Habituación a largo plazo: tasa** | La habituación que dura de un día a otro se acumula más rápido: la segunda sesión baja antes. | |
| **Largo plazo: se olvida en (días)** | Lo habituado se conserva más días. | Al día siguiente la respuesta vuelve casi entera. |
| **Sensibilización: tasa** | Los estímulos intensos activan más a la rata. | Sin sensibilización no hay deshabituación. |
| **Sensibilización: se apaga en (s)** | La activación dura más. | |
| **Sensibilización: peso en la respuesta** | La activación aumenta más la respuesta a cualquier estímulo. | |
| **Presentaciones por bloque (gráfica)** | Curvas más suaves (cada punto promedia más presentaciones). | Más detalle, pero más saltos. |

En cada fase eliges el **Estímulo**, cuántas **Presentaciones**, el **Intervalo entre presentaciones (s)** y el **Descanso antes (horas)**: 1 = una hora, 24 = un día. Con intervalos cortos domina la habituación a corto plazo; con intervalos largos, la de largo plazo (Davis, 1970). Para la **deshabituación**, pon una fase de una sola presentación de un estímulo distinto e intenso entre la habituación y la prueba.

## Regulación conductual

La rata tiene a mano una palanca, un comedero, un bebedero y una rueda. Primero se mide su **punto de felicidad**: el porcentaje del tiempo que dedica a cada actividad cuando todo está libre. Después, una **contingencia** liga dos actividades.

| Opción | Qué es | Efecto |
|---|---|---|
| **Punto de felicidad** (% del tiempo en cada actividad) | La línea base con acceso libre. | Una actividad es reforzador de otra si la rata la hace más en la línea base (Premack). |
| **Peso** de cada actividad | Cuánto le importa a la rata alejarse de su nivel en esa actividad. | Con pesos distintos, la rata reparte de otro modo el costo de cumplir la contingencia (modelo de distancia mínima). |
| **Con contingencia**, **Actividad instrumental**, **Requisito**, **Actividad contingente**, **Cantidad** | Por ejemplo, 1 presión da 5 s de agua. | Si la contingencia priva a la rata de la contingente por debajo de su línea base, la instrumental sube aunque sea la menos preferida (privación de respuesta). |
| **Modo** de la rueda | Acceso (solo si la gana) u obligada (la rueda motorizada la hace correr). | Correr obligada después de beber castiga la bebida (Premack y el castigo). |

## Laberintos y corredores

Un solo diseño reúne cinco aparatos que se eligen en **Laberinto**. La rata hace ensayos discretos y se ve desde arriba.

| Aparato | Parámetros de la rata | Qué tiene cada fase |
|---|---|---|
| **14 unidades en T** (Tolman y Honzik) | **Puntos de elección**, **Aprendizaje del laberinto** (aprende el camino en cada recorrido, haya comida o no), **Aprendizaje de la comida**, **Motivación sin comida** | **Comida en la meta**. Sin comida, la rata aprende el camino pero no lo muestra; cuando aparece la comida, sus errores caen de golpe (aprendizaje latente). |
| **Cruz elevada** (Tolman, Ritchie y Kalish) | **Aprendizaje de lugares**, **Aprendizaje de giros**, **Precisión de la elección** | **La comida sigue a** un lugar o a una respuesta (giro), con la meta o el giro correspondiente. |
| **Radial** (Olton) | **Brazos**, **Despistes**, **Olvido de cada lugar por elección**, **Vida media de la memoria fuera del laberinto**, **Cambia a recordar lo que falta a mitad del ensayo** | **Pausa a mitad del ensayo**: tras qué elección, cuánto dura y si mientras tanto los objetos de fuera giran 180° o se mezclan. |
| **Piscina de Morris** | **Aprendizaje de las claves de la sala**, **Aprendizaje del faro**, **Velocidad de nado**, **Deja de buscar un lugar vacío tras** | **Sale de** (un punto fijo, al azar o uno nuevo), **Plataforma** (un cuadrante o ninguna, para la prueba), **Faro junto a la plataforma**, **Sala a la vista** y **Nado máximo**. |
| **Corredor doble** (Amsel) | **Aprendizaje de la comida**, **Crecimiento del hábito de correr**, **Efecto de la frustración**, velocidades mínima y máxima | **Comida en la meta 1** (% de ensayos) y **Comida en la meta 2**. |

Algunas recetas: para el **bloqueo espacial**, entrena con el faro y la cortina cerrada, luego con el faro y la sala, y prueba sin faro ni plataforma. Si bajas el aprendizaje del faro, el bloqueo se debilita. En el **corredor doble**, con el efecto de la frustración en 0 la rata corre igual por el segundo corredor haya comido o no en la meta 1. En el **radial**, si desmarcas el cambio de código, la pausa estorba cada vez más cuanto más tarde llega.

## Palomas

**Automoldeamiento** usa el diseño pavloviano con una tecla iluminada (Tipo: tecla, con su **Color de la tecla**) y grano como EI: la paloma picotea la tecla que anuncia el grano aunque el grano llegue igual. Para el seguimiento de señales, añade un grupo en el que la tecla anuncia que no habrá grano.

**Igualación a la muestra demorada** tiene sus propios parámetros:

| Parámetro | Si lo subes | Si lo bajas |
|---|---|---|
| **Memoria inicial** | Más aciertos con demora 0. | |
| **Ganancia por picotazo** | Más picotazos a la muestra mejoran más el recuerdo (fig. 8.21). | |
| **Olvido: constante de tiempo (s)** | El recuerdo dura más: aciertos altos con demoras largas. | Cae al azar con pocos segundos de demora. |
| **Interferencia del ensayo anterior (s)** | La muestra anterior interfiere más tiempo (interferencia proactiva). | |
| **Demoras (s, separadas por comas)**, **Ensayos por demora**, **Picotazos a la muestra**, **Intervalo entre ensayos (s)** | Definen el procedimiento. Intervalos entre ensayos cortos aumentan la interferencia. | |

## Buenas prácticas

- **Cambia una sola cosa a la vez** y compárala con un grupo control idéntico (usa **Duplicar grupo**).
- **Predice antes de ejecutar**: escribe qué esperas y por qué, según la teoría del modelo elegido.
- **Repite con otras semillas** (2 y 3). Si el efecto aparece con todas, es del diseño y no del azar.
- **Confirma con 30 sujetos en cada grupo** antes de sacar una conclusión: un solo animal puede ser un caso raro.
- **Guarda tus diseños** con 💾 y anota en la descripción qué querías probar.
- Si un resultado te sorprende, piensa primero **qué modelo** está usando la rata: muchas «fallas» del simulador son las mismas limitaciones que el libro señala en esas teorías.
