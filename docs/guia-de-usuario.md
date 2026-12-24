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

- **Caja**: se ve un animal por grupo. Con el selector de animal pasas de uno a otro; el animal 1 es el mismo del modo de un solo sujeto.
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
| Cae una bolita al comedero | El clic del dispensador y la bolita al caer. |
| Clic del comedero (adiestramiento con clicker) | Un clic agudo, justo al presionar. |
| Choque en la rejilla | Un zumbido eléctrico mientras dura. La rejilla brilla y la rata da un salto y se sobresalta (con un "!"), sin nada explícito. |
| La rata bebe / corre en la rueda | Lengüeteos rápidos / el traqueteo de la rueda. |
| Paloma: picotazo / sube el comedero de grano | Un golpecito / el motor del comedero. |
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

En **Laboratorio libre** se arma un experimento con formularios: grupos, fases, estímulos, número de ensayos y parámetros como la saliencia (α) o la magnitud del EI (λ). Puedes empezar desde una plantilla del libro o desde cero, cambiarla y pulsar **Ejecutar**. Junto a ese botón está la opción **Sujetos en cada grupo**, la misma de los demás experimentos. Además de los diseños pavlovianos y operantes, puedes empezar un diseño nuevo de **elección entre dos palancas** (ley de igualación, castigo de una palanca, devaluación), **autocontrol** (recompensa pequeña y pronta frente a grande y demorada), **evitación y escape** (señalada, de Sidman, choques inescapables), **bebedero** (aversión al sabor, con malestar o choque) y, con **palomas**, el automoldeamiento con teclas de colores y la igualación a la muestra demorada. Por ahora no se editan el moldeamiento (ya es interactivo), la habituación, la estimación del tiempo, la comida periódica, la transferencia pavloviano-instrumental, los dos reforzadores ni los gradientes de generalización.

El borrador se guarda solo en el navegador, y con **💾 Guardar en un archivo** obtienes un archivo para abrirlo otro día o compartirlo con la clase.

## Sugerencias para clase

- Empieza por el capítulo 3 (supresión condicionada, adquisición y extinción) y luego el capítulo 4 (bloqueo).
- Pide a los estudiantes que predigan el resultado antes de pulsar Iniciar y que luego lo comparen con la ficha.
- Cambia la semilla para mostrar que los animales individuales varían, pero que el patrón se mantiene.

## Si algo no funciona

- Usa un navegador actual (Chrome, Edge, Firefox o Safari).
- Los archivos que descarga el simulador (datos CSV, experimentos guardados) quedan en la carpeta **Descargas**.
- Si borras los datos de navegación, se borran también los experimentos a medio hacer.
- Si la página va lenta, usa **⏭ Hasta el final** en lugar de mirar todo el experimento en tiempo real.
