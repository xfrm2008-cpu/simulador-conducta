# Guía de usuario

Esta guía es para estudiantes y docentes que usan el simulador por primera vez. No hace falta saber programar.

## 0. Abrir el simulador

Abre esta dirección en el navegador (Chrome, Edge, Firefox o Safari), en computadora o tableta: **https://xfrm2008-cpu.github.io/simulador-conducta/**

No hay que instalar nada ni crear una cuenta. Te conviene guardarla en favoritos.

La primera vez que abras el simulador aparecerá una **guía paso a paso** que señala cada parte de la pantalla. Puedes volver a verla cuando quieras con el botón **"? Cómo se usa"**, arriba a la derecha. A su lado, **"📘 Guía de estudio (PDF)"** abre la guía de estudio del libro en Google Drive, donde puedes leerla o descargarla.

## 1. Elegir un experimento

A la izquierda está el **recorrido por el libro**: los capítulos de Bouton (2016) en orden. Abre un capítulo para ver sus experimentos y pulsa **"Simular"** o el nombre de uno para cargarlo. Junto a cada experimento aparecen las páginas y las figuras del libro, para leerlo a la par.

Algunos temas dicen *para leer en el libro*: son ideas que el libro explica pero que no son un experimento de caja.

## 2. Leer la ficha

Arriba aparece la ficha del experimento:

- **Qué se hace**: el procedimiento, grupo por grupo.
- **Qué debería observar**: el resultado que describe el libro. Léelo antes de empezar y comprueba si la simulación lo reproduce.
- **Preguntas para pensar** (se despliega al pulsarla): una predicción para antes de iniciar, una pregunta para después de ver los resultados y una variación para probar.

## 3. Correr el experimento

| Botón | Para qué sirve |
|---|---|
| **▶ Iniciar / ⏸ Pausa** | Empieza o detiene la simulación. |
| **x1, x10, x100** | Velocidad: tiempo real, 10 o 100 veces más rápido. |
| **🔊 Sonido** | Activa o silencia los sonidos de la caja. Suenan mientras corre el experimento, a cualquier velocidad. |
| **⏩ Siguiente fase** | Avanza rápido hasta el comienzo de la fase siguiente, sin perder datos. Solo en experimentos con varias fases. |
| **⏭ Hasta el final** | Calcula todo de una vez y muestra los resultados. |
| **↺ Reiniciar** | Vuelve a empezar desde cero. |
| **Semilla** | Fija el azar. Con la misma semilla el resultado se repite; con otra, es como probar con otro animal. |
| **Sujetos en cada grupo** | **Un solo sujeto** o **30 por grupo** (en los grupos experimentales y en los de control). Al cambiarlo, el experimento vuelve a empezar. |

### Un sujeto o un grupo de 30

Con **Un solo sujeto** sigues de cerca a un animal. Con **30 por grupo** ves la tendencia: cada animal del grupo aprende un poco más rápido o más lento y es más o menos activo, como en un grupo real.

- **Caja**: se ve un animal por grupo. Con el selector de animal pasas de uno a otro; el animal 1 es el mismo del modo de un solo sujeto. Cada animal lleva su número debajo y una marca de color propia en el lomo (el 1 no lleva marca), y su tamaño varía un poco. Las marcas solo sirven para reconocerlo: no cambian su conducta.
- **Gráficas**: muestran la media del grupo y, como banda o barra, el error estándar (± 1). El botón **Cada animal** añade una línea fina por cada uno. El registro acumulativo es siempre el del animal elegido, porque un promedio borraría sus pausas.
- **Moldeamiento a mano**: tú moldeas al animal 1; a los demás los moldea el entrenador automático.

«Hasta el final» tarda unos segundos más con 30 animales: una barra indica cuánto falta.

### Sonidos y señales de la caja

Cada suceso de la caja tiene su sonido, para seguir el experimento sin perder detalle (a x10 y x100 los sonidos se suceden más rápido):

| Suceso | Sonido |
|---|---|
| Tono o ruido (EC) | Suena mientras el estímulo está encendido (dos tonos distintos suenan con distinta altura). |
| Luz o tecla que se enciende / se apaga | Un "bip" que sube / un "bip" que baja. |
| Presión de la palanca | Un clic mecánico. |
| Cae una bolita al comedero, o la rata come en la meta de un laberinto | El clic del dispensador y la bolita al caer. |
| Clic del comedero (adiestramiento con clicker) | Un clic agudo, justo al presionar. |
| Choque en la rejilla | Un zumbido eléctrico mientras dura. La rejilla brilla y la rata da un salto y se sobresalta (con un "!"), sin nada explícito. |
| La rata bebe / corre en la rueda | Lengüeteos rápidos / el traqueteo de la rueda. |
| Paloma: picotazo / sube el comedero de grano | Un golpecito / el motor del comedero. |
| La rata nada en la piscina / llega a la plataforma | Un chapoteo suave / una gota y una nota que sube. |
| Empieza una fase nueva / termina el experimento | Dos notas que suben / tres notas que bajan. |

### Dejarlo a medias y continuar otro día

El simulador guarda solo, en el navegador, el punto al que llegó cada experimento sin terminar (también los del laboratorio libre y el moldeamiento, con las bolitas que diste). Al volver a abrir ese experimento aparece el aviso **"Dejaste este experimento a medio hacer"** con dos botones:

- **▶ Continuar donde lo dejé**: reconstruye el experimento exactamente como estaba, con sus gráficas, y queda en pausa para seguir.
- **Empezar de nuevo**: borra lo guardado.

Lo guardado queda en ese navegador y en ese equipo (no hay cuentas). Si abres el simulador en otra computadora o en otro navegador, no verás lo guardado. Se guardan hasta 12 experimentos a medio hacer, y se borran solos al terminar. Si inicia el experimento otra vez sin pulsar "Continuar", lo nuevo reemplaza a lo guardado.

## 4. Mirar los resultados

Debajo de los controles hay tres **pestañas**:

- **🐾 Caja**: cada grupo con su animal animado (la rata o la paloma), las luces que indican qué estímulo está encendido y los contadores. Es la vista inicial.
- **📈 Gráficas de cada grupo**: las gráficas que se dibujan mientras avanza el experimento: fuerza asociativa, razón de supresión, registro acumulativo, picotazos, etc., según el experimento.
- **📊 Comparación de grupos**: si hay varios grupos, una gráfica con todos juntos, parecida a la figura del libro.

Las gráficas se calculan aunque su pestaña esté cerrada. Al pulsar **"⏭ Hasta el final"** se abre sola la pestaña de resultados.

## 5. Descargar los datos

**⬇ Datos (CSV)** descarga los resultados de todos los grupos. El archivo se abre con Excel, LibreOffice o Google Sheets (usa punto y coma y coma decimal) y sirve para hacer gráficas propias o informes. Con 30 sujetos por grupo trae los datos de cada animal, con su número en la columna «animal».

## 6. Diseñar un experimento propio

En **Laboratorio libre** se arma un experimento con formularios: grupos, fases, estímulos, número de ensayos y parámetros como la saliencia (α) o la magnitud del EI (λ). Arriba hay dos listas: **Montaje**, con las cajas y aparatos, para empezar un diseño nuevo; y **Experimento**, con los del libro por capítulos y, si ya cambiaste alguno, **Mis diseños**. Lo que eliges se abre al momento, con su ficha, sus parámetros y la simulación debajo.

- **Ver sin cambiar.** Desde la ficha de un experimento, **⚙ Ver parámetros en el laboratorio** lo abre con sus parámetros. Mientras no cambies ninguno, sigue siendo el experimento del libro, con «Qué debería observar», «Cómo leer las gráficas» y las preguntas.
- **Cambiar.** Al cambiar un parámetro pasa a ser tu versión. Los textos siguen ahí, marcados como los del experimento del libro, para que compares. **↺ Volver a los parámetros del libro** deshace los cambios, y tu versión queda en «Mis diseños».
- **La simulación sigue al formulario.** Si ya la habías iniciado, no se borra: un aviso te ofrece **Actualizar la simulación**.
- **▲ Ocultar parámetros** pliega el formulario y deja la simulación a la vista.

Pulsa **▶ Ejecutar experimento** para poner en marcha el diseño. Junto a ese botón está la opción **Sujetos en cada grupo**, la misma de los demás experimentos. Además de los diseños pavlovianos y operantes, puedes empezar un diseño nuevo de **elección entre dos palancas** (ley de igualación, castigo de una palanca, devaluación), **autocontrol** (recompensa pequeña y pronta frente a grande y demorada), **evitación y escape** (señalada, de Sidman, choques inescapables), **bebedero** (aversión al sabor, con malestar o choque) y, con **palomas**, el automoldeamiento con teclas de colores y la igualación a la muestra demorada. Por ahora no se editan el moldeamiento (ya es interactivo), la habituación, la estimación del tiempo, la comida periódica, la transferencia pavloviano-instrumental, los dos reforzadores ni los gradientes de generalización.

El borrador se guarda solo en el navegador, y con **💾 Guardar en un archivo** obtienes un archivo para abrirlo otro día o compartirlo con la clase.

## 7. Llevar el experimento con tus manos

En **✋ Laboratorio manual** (arriba del índice, o con el botón **"✋ Hacerlo a mano"** de cualquier ficha) tú enciendes y apagas los estímulos, das la comida o el choque y decides cuándo, mientras corre el cronómetro. No hay nada programado: el animal aprende de lo que de verdad pasó en la caja y en el momento en que pasó.

1. **Montaje**: qué caja y qué aparato usarás (rata o paloma en caja libre, palanca, dos palancas, evitación, bebedero, tecla de colores, etc.).
2. **Reproducir un experimento del libro**: pone el aparato, los estímulos y los valores de ese experimento, y muestra sus **pasos**, fase por fase, con la cuenta de los ensayos que llevas. Con "Ninguno: mi propio arreglo" armas el tuyo. Si el experimento tiene varios grupos, elige cuál vas a hacer.
3. **Cronómetro**: el tiempo de la sesión y, al lado, cuánto lleva encendido el estímulo o cuánto hace que no pasa nada.
4. **Controles**: pasa el puntero sobre cada uno para leer qué cambia en la conducta, o abre **"Qué hace cada control y qué esperar al cambiarlo"**, al final de la página.

| En los pasos | Para qué sirve |
|---|---|
| **Dar uno** | Da un ensayo con las duraciones exactas del experimento. |
| **⏩ Completar la fase por mí** | Da de una vez los ensayos que faltan. Útil cuando son decenas o cientos: haz unos cuantos a mano y completa el resto. |
| **Pasar a esta fase / Preparar esta fase** | Deja el aparato como lo pide esa fase (caja, programa, días de descanso). |

En la caja libre y en los experimentos pavlovianos puedes usar el teclado: **1, 2, 3** encienden y apagan los estímulos, **C** da comida, **X** da choque y **P** pausa. A x10 y x100 pasan rápido los intervalos; al encender un estímulo la velocidad vuelve sola a x1.

Debajo quedan el registro de los últimos dos minutos, la tabla de ensayos (cuánto duró cada estímulo, cuándo llegó la consecuencia, qué hizo el animal antes y durante) y las gráficas. **⬇ Datos (CSV)** descarga todo.

**Un solo sujeto o 30.** El interruptor **Sujetos** es el mismo de los experimentos y del Laboratorio libre. Con **30 por grupo**, cada cosa que haces les llega en el mismo instante a 30 animales distintos, y las gráficas y la tabla muestran la media, con el error estándar en las gráficas. En la caja y en el registro acumulativo ves al animal 1, que es el mismo del modo de un solo sujeto. El CSV trae a los 30, con una columna "animal". Cambiar el interruptor empieza una sesión nueva.

**Los 119 experimentos se pueden hacer a mano.** Hay tres diferencias con la versión programada:

- El **moldeamiento** se hace en la caja libre, con la rata nueva: tú decides qué acercamiento premiar. Hazlo con un solo sujeto: con 30, la comida cae para todos a la vez aunque cada uno esté haciendo algo distinto.
- Se lleva **un grupo a la vez**. La gráfica que compara los grupos está en la versión programada.
- En los procedimientos por ensayos (autocontrol, evitación con aviso, igualación a la muestra, tiempo) tú das cada ensayo, pero el aparato lleva los segundos de cada parte, como en un laboratorio real.

La sesión manual no se guarda al cerrar la página: descarga los datos antes de salir.

## Sugerencias para clase

- Empieza por el capítulo 3 (supresión condicionada, adquisición y extinción) y luego el capítulo 4 (bloqueo).
- Pide a los estudiantes que predigan el resultado antes de pulsar Iniciar y que luego lo comparen con la ficha.
- Cambia la semilla para mostrar que los animales individuales varían, pero que el patrón se mantiene.

## Si algo no funciona

- Usa un navegador actual (Chrome, Edge, Firefox o Safari).
- Los archivos que descarga el simulador (datos CSV, experimentos guardados) quedan en la carpeta **Descargas**.
- Si borras los datos de navegación, se borran también los experimentos a medio hacer.
- Si la página va lenta, usa **⏭ Hasta el final** en lugar de mirar todo el experimento en tiempo real.
