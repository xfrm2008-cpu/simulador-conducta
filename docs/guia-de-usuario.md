# Guía de usuario

Esta guía es para estudiantes y docentes que usan el simulador por primera vez. No hace falta saber programar.

## 0. Instalar el simulador

El simulador se instala como cualquier programa, y luego funciona sin internet.

- **Windows 10 u 11**: abra el archivo `…x64-setup.exe` que le dio su docente. Si aparece *"Windows protegió su PC"*, pulse **Más información** y luego **Ejecutar de todas formas** (el aviso sale porque el programa no tiene una firma comercial). Siga el instalador; no pide contraseña de administrador. Después ábralo desde el menú Inicio: **Simulador de Conducta**.
- **Mac**: abra el archivo `.dmg` y arrastre *Simulador de Conducta* a **Aplicaciones**. La primera vez, haga clic derecho sobre la app, elija **Abrir** y confirme (o vaya a *Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente*).
- **Linux**: instale el `.deb` con el instalador de software.

Si su docente le da un enlace web en lugar de un instalador, el simulador funciona igual en el navegador.

La primera vez que abra el simulador aparecerá una **guía paso a paso** que señala cada parte de la pantalla. Puede volver a verla cuando quiera con el botón **"? Cómo se usa"**, arriba a la derecha.

## 1. Elegir un experimento

A la izquierda está el **recorrido por el libro**: los capítulos de Bouton (2016) en orden. Abra un capítulo para ver sus experimentos y pulse **"Simular"** o el nombre de uno para cargarlo. Junto a cada experimento aparecen las páginas y las figuras del libro, para leerlo a la par.

Algunos temas dicen *para leer en el libro*: son ideas que el libro explica pero que no son un experimento de caja.

## 2. Leer la ficha

Arriba aparece la ficha del experimento:

- **Qué se hace**: el procedimiento, grupo por grupo.
- **Qué esperar**: el resultado que describe el libro. Léalo antes de empezar y compruebe si la simulación lo reproduce.
- **Preguntas para pensar** (se despliega al pulsarla): una predicción para antes de iniciar, una pregunta para después de ver los resultados y una variación para probar.

## 3. Correr el experimento

| Botón | Para qué sirve |
|---|---|
| **▶ Iniciar / ⏸ Pausa** | Empieza o detiene la simulación. |
| **x1, x10, x100** | Velocidad: tiempo real, 10 o 100 veces más rápido. |
| **⏭ Hasta el final** | Calcula todo de una vez y muestra los resultados. |
| **↺ Reiniciar** | Vuelve a empezar desde cero. |
| **Semilla** | Fija el azar. Con la misma semilla el resultado se repite; con otra, es como probar con otro animal. |

### Dejarlo a medias y continuar otro día

El simulador guarda solo, en el equipo, el punto al que llegó cada experimento sin terminar (también los del laboratorio libre y el moldeamiento, con las bolitas que usted dio). Al volver a abrir ese experimento aparece el aviso **"Dejó este experimento a medio hacer"** con dos botones:

- **▶ Continuar donde lo dejé**: reconstruye el experimento exactamente como estaba, con sus gráficas, y queda en pausa para seguir.
- **Empezar de nuevo**: borra lo guardado.

Lo guardado queda en ese equipo (no hay cuentas): en el programa instalado, o en el navegador si usa la versión web. Se guardan hasta 12 experimentos a medio hacer, y se borran solos al terminar. Si inicia el experimento otra vez sin pulsar "Continuar", lo nuevo reemplaza a lo guardado.

## 4. Mirar los resultados

Debajo de los controles hay tres **pestañas**:

- **🐾 Caja**: cada grupo con su animal animado (la rata o la paloma), las luces que indican qué estímulo está encendido y los contadores. Es la vista inicial.
- **📈 Gráficas de cada grupo**: las gráficas que se dibujan mientras avanza el experimento: fuerza asociativa, razón de supresión, registro acumulativo, picotazos, etc., según el experimento.
- **📊 Comparación de grupos**: si hay varios grupos, una gráfica con todos juntos, parecida a la figura del libro.

Las gráficas se calculan aunque su pestaña esté cerrada. Al pulsar **"⏭ Hasta el final"** se abre sola la pestaña de resultados.

## 5. Descargar los datos

**⬇ Datos (CSV)** descarga los resultados de todos los grupos. El archivo se abre con Excel, LibreOffice o Google Sheets (usa punto y coma y coma decimal) y sirve para hacer gráficas propias o informes.

## 6. Diseñar un experimento propio

En **Laboratorio libre** se arma un experimento con formularios: grupos, fases, estímulos, número de ensayos y parámetros como la saliencia (α) o la magnitud del EI (λ). Puede empezar desde una plantilla del libro o desde cero, cambiarla y pulsar **Ejecutar**. Además de los diseños pavlovianos y operantes, puede empezar un diseño nuevo de **elección entre dos palancas** (ley de igualación, castigo de una palanca, devaluación), **autocontrol** (recompensa pequeña y pronta frente a grande y demorada), **evitación y escape** (señalada, de Sidman, choques inescapables), **bebedero** (aversión al sabor, con malestar o choque) y, con **palomas**, el automoldeamiento con teclas de colores y la igualación a la muestra demorada. Por ahora no se editan el moldeamiento (ya es interactivo), la habituación, la estimación del tiempo, la comida periódica, la transferencia pavloviano-instrumental, los dos reforzadores ni los gradientes de generalización.

El borrador se guarda solo en el equipo, y con **💾 Guardar en un archivo** obtiene un archivo para abrirlo otro día o compartirlo con la clase.

## Sugerencias para clase

- Empiece por el capítulo 3 (supresión condicionada, adquisición y extinción) y luego el capítulo 4 (bloqueo).
- Pida a los estudiantes que predigan el resultado antes de pulsar Iniciar y que luego lo comparen con la ficha.
- Cambie la semilla para mostrar que los animales individuales varían, pero que el patrón se mantiene.

## Si algo no funciona

- Si Windows no deja abrir el instalador, revise el paso 0: pulse **Más información → Ejecutar de todas formas**.
- Los archivos que descarga el simulador (datos CSV, experimentos guardados) quedan en la carpeta **Descargas**.
- En la versión web, use un navegador actual (Chrome, Edge, Firefox o Safari).
- Si la página va lenta, use **⏭ Hasta el final** en lugar de mirar todo el experimento en tiempo real.
