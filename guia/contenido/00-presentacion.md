---
titulo: Cómo usar esta guía
---
Esta guía acompaña la lectura de **Bouton, M. E. (2016). *Learning and Behavior: A Contemporary Synthesis* (2.ª ed.). Sinauer**, que llamaremos simplemente «el libro». Está pensada para que puedas seguir el curso completo aunque no leas inglés: cada capítulo resume en español todo el contenido del capítulo del libro, explica los conceptos y las teorías, e indica cuándo y cómo usar el simulador para ver los experimentos con tus propios ojos.

## Qué encontrarás en cada capítulo

- **Objetivos**: lo que deberías poder explicar al terminar.
- **Resumen por secciones**, en el mismo orden que el libro. Al lado de cada título aparecen las páginas del libro impreso (por ejemplo, *pp. 86-87*), para que puedas ir al original si lees inglés.
- **Conceptos clave** en recuadros, con el término original en inglés entre paréntesis y la página donde el libro lo define. Todos se reúnen al final en el **Glosario**.
- **Teorías** en recuadros naranjas: qué dicen, qué predicen y dónde fallan.
- **«En el libro»**: indica qué figura del libro conviene mirar. Las figuras del libro no se reproducen aquí; en su lugar, las prácticas muestran la misma figura recreada por el simulador.
- **Prácticas con el simulador**, en el punto de la lectura donde corresponden. Cada práctica tiene el procedimiento, los pasos a seguir, lo que deberías observar, una captura del resultado y tres preguntas. El título de cada práctica es un enlace que abre ese experimento en el simulador.
- **Preguntas de repaso** al final del capítulo.

## Cómo trabajar una práctica

Cada práctica sigue cuatro momentos; te conviene respetarlos:

1. **Lee** la sección del capítulo que la acompaña.
2. **Predice**: antes de pulsar «Iniciar», escribe lo que crees que va a pasar (pregunta *Antes de iniciar*). Una predicción concreta («la razón de supresión del grupo bloqueo quedará cerca de 0,5») enseña más que una vaga.
3. **Simula y observa**: sigue el paso a paso. A x1 o x10 ves con calma lo que hace el animal; con «Hasta el final» obtienes el resultado completo en un instante.
4. **Explica y varía**: responde la pregunta *Después de ver los resultados* con la teoría del capítulo y prueba la variación propuesta (*Para probar*).

## El simulador en cinco minutos

El simulador funciona en el navegador, sin instalar nada: abre **https://xfrm2008-cpu.github.io/simulador-conducta/** (te conviene guardarla en favoritos). A la izquierda está el **índice del libro**: los 10 capítulos, cada uno con sus experimentos en el orden en que el libro los presenta, con páginas y figuras. Los temas que no se pueden simular (porque se estudiaron con personas o con otros animales, o necesitan aparatos que el simulador no tiene) aparecen igual, marcados «para leer en el libro».

:::figura captura:tour-indice.jpg | El índice del libro a la izquierda y la ficha del experimento a la derecha.
:::

Al elegir un experimento aparece su **ficha**: la fuente en el libro, el procedimiento, «Qué debería observar», el botón «⚙ Ver parámetros en el laboratorio» (en los experimentos que se pueden editar) y las «Preguntas para pensar» (las mismas de esta guía). Debajo están los **controles**:

| Control | Para qué sirve |
| --- | --- |
| Semilla | Fija el azar. Con la misma semilla, el experimento da siempre el mismo resultado; con otra, cada rata se comporta un poco distinto, como los animales reales. |
| Sujetos en cada grupo | **Un solo sujeto** o **30 por grupo**, tanto en los grupos experimentales como en los de control. |
| ▶ Iniciar / Pausa | Corre o detiene la simulación. |
| x1, x10, x100 | Velocidad: tiempo real, 10 veces o 100 veces más rápido. |
| Siguiente fase | Avanza rápido hasta que empieza la fase siguiente; los datos de la fase actual quedan completos. |
| Hasta el final | Calcula el experimento completo en un instante. |
| ↺ Reiniciar | Vuelve al principio. |
| ⬇ Datos (CSV) | Descarga una tabla con los datos de todos los grupos para Excel, LibreOffice u hojas de cálculo de Google. |

Los resultados se ven en tres pestañas: **Caja** (el animal animado en su caja, con lo que hace en cada momento), **Gráficas de cada grupo** y, en muchos experimentos, **Comparación de grupos**, que reúne a todos los grupos en una figura como la del libro.

:::figura captura:tour-caja.jpg | La caja de Skinner con la rata: palanca, comedero, altavoz (tono), luz y rejilla.
:::

### Un sujeto o un grupo de 30

Con **Un solo sujeto** sigues de cerca lo que hace un animal. Con **30 por grupo** ves la tendencia del grupo, como en las figuras del libro: cada animal simulado aprende un poco más rápido o más lento y es más o menos activo que los otros.

- En la **Caja** ves un animal de cada grupo y eliges cuál con el selector. Lo reconoces por su número y por la marca de color en el lomo, como las que se usan en los laboratorios para distinguir a los animales. El animal 1 no lleva marca: es el mismo del modo de un solo sujeto.
- Las **gráficas** muestran la media del grupo. La banda o la barra que la rodea es el **error estándar**: cuanto más estrecha, más precisa es la media. Con el botón **Cada animal** ves además una línea fina por cada uno.
- El **registro acumulativo** es siempre el del animal elegido: un promedio borraría las pausas y los escalones.
- El archivo de **datos (CSV)** trae los resultados de cada animal, con su número en la columna «animal».

:::figura captura:tour-30-sujetos.jpg | Supresión condicionada con 30 ratas por grupo: la línea gruesa es la media, la banda es el error estándar y las líneas finas son cada animal («Cada animal»).
:::

Una buena costumbre: corre primero con un solo sujeto para entender el procedimiento y repite con 30 antes de sacar una conclusión. En las prácticas, los resultados descritos son los de un solo sujeto, salvo que se diga otra cosa.

Si cierras la página a medias, el experimento se guarda solo y lo retomas con «Continuar donde lo dejé».

## El Laboratorio libre, en breve

El **Laboratorio libre** (arriba del índice, con el icono 🧪) es el lugar para ver y cambiar los parámetros de un experimento, o para diseñar uno propio, con formularios y sin programar. Puedes llegar de dos maneras:

- Desde la ficha de un experimento, con el botón **⚙ Ver parámetros en el laboratorio**: se abre el laboratorio con ese mismo diseño ya cargado. Las prácticas que lo permiten lo indican en su paso a paso.
- Directamente, eligiendo en «Partir de» cualquier experimento del libro, o en «O empezar un diseño nuevo» un diseño en blanco (pavloviano, operante, elección entre dos palancas, autocontrol, evitación, bebedero, habituación y sensibilización, regulación conductual, laberintos y corredores, o palomas).

En el formulario cambias los **grupos** (agrégalos o quítalos para tener controles), las **fases** (entrenamiento, extinción, prueba) con su número de ensayos o su duración, los **estímulos** (tono, luz) y los **parámetros**: la saliencia del EC (α), la magnitud del EI (λ), el intervalo entre ensayos, el programa de reforzamiento, la privación, entre otros. Muchos campos muestran una breve explicación al dejar el cursor encima. Luego pulsas **▶ Ejecutar experimento** y los resultados aparecen en las mismas pestañas que en el resto del simulador.

El borrador se guarda solo en el navegador. Con **💾 Guardar en un archivo** obtienes un archivo que puedes abrir otro día con **📂 Abrir archivo** o compartir con tus compañeros. Una buena forma de usarlo es la pregunta *Para probar* de cada práctica: cambia un solo parámetro, predice qué pasará y compruébalo.

Algunos experimentos todavía no se editan en el laboratorio (el moldeamiento, que ya es interactivo; la «superstición» con comida periódica; la estimación del tiempo; la transferencia pavloviano-instrumental; los reforzadores sustitutos y complementos; y, con palomas, la categorización, los gradientes de generalización y la transposición); en ellos la ficha no muestra el botón de parámetros.

El capítulo **El Laboratorio libre**, al final de esta guía, explica cada botón y cada parámetro, qué pasa con la conducta si lo subes o lo bajas, y qué arreglo reproduce cada experimento del libro.


## Una advertencia sobre los modelos

El simulador no «reproduce una película» de los resultados: cada rata o paloma simulada aprende según modelos reconocidos (la ley del efecto, Rescorla-Wagner, Pearce-Hall, SOP, la ley de igualación, entre otros) y su conducta sale de ese aprendizaje. Por eso a veces una rata se desvía del promedio. Cuando eso ocurra, no es un error: es la oportunidad de pensar en la réplica y de por qué los experimentos reales usan grupos de varios animales. Compruébalo con la opción **30 por grupo**: los casos raros siguen ahí, pero la media muestra la tendencia.
