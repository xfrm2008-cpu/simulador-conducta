# Guía para docentes

Esta guía propone cómo usar el simulador en clases de psicología del aprendizaje, a la par de Bouton (2016), *Learning and Behavior* (2.ª ed.). Complementa la [guía de usuario](guia-de-usuario.md), que explica los botones y las pantallas.

## Compartir el simulador

Envía a los estudiantes esta dirección: **https://xfrm2008-cpu.github.io/simulador-conducta/**. Funciona en cualquier navegador actual, sin instalar nada ni crear cuentas, y siempre muestra la versión más reciente. Lo que cada estudiante guarda (experimentos a medio hacer, borradores del laboratorio) queda en su propio navegador. Para entregar trabajos, usa el botón **Datos (CSV)** o **Guardar en un archivo** del laboratorio.

## Qué ofrece cada experimento

Al cargar un experimento aparece una ficha con:

- **La fuente**: capítulo, páginas y figura del libro que el experimento recrea.
- **Qué debería observar**: el resultado clásico que el libro describe.
- **Preguntas para pensar** (desplegable), en tres momentos:
  - *Antes de iniciar*: una predicción que el estudiante anota antes de pulsar "Iniciar".
  - *Después de ver los resultados*: una pregunta para interpretar lo que se vio con la teoría del capítulo.
  - *Para probar*: una variación (otra semilla, otro grupo, un cambio en el laboratorio libre) que pone a prueba la explicación.

Las preguntas están en `src/content/questions.ts`; hay una para cada uno de los 119 experimentos del recorrido.

## Una secuencia de clase en cuatro pasos

1. **Leer** la sección del libro indicada en la ficha (10 a 15 minutos, o como tarea previa).
2. **Predecir**: cada estudiante o grupo escribe su respuesta a "Antes de iniciar". Conviene que la predicción sea concreta: "la razón de supresión del grupo bloqueo quedará cerca de 0,5".
3. **Simular y observar**: correr el experimento a ×10 o ×100. A ×1 se ve con calma lo que hace el animal en la caja, lo que sirve para describir conductas (moldeamiento, automoldeamiento, superstición).
4. **Explicar y variar**: discutir "Después de ver los resultados" y luego probar la variación de "Para probar". La comparación entre lo predicho y lo obtenido es el centro de la actividad.

## Ideas para evaluar

- **Informe breve de laboratorio**: pregunta, predicción, método (grupos y fases tal como aparecen en el simulador), resultados (una gráfica exportada desde el CSV) y discusión con el capítulo.
- **Diseñar un control**: pedir que, en el laboratorio libre, agreguen el grupo control que falta para concluir algo (por ejemplo, un grupo de EC solo en la inhibición latente).
- **Variabilidad**: cada semilla es una "camada" distinta. Pedir que repitan un experimento con 5 semillas y comparen las curvas ayuda a hablar de réplica y de por qué los experimentos usan grupos.
- **Errores de interpretación**: presentar un resultado del simulador con una conclusión equivocada y pedir que la corrijan (por ejemplo, "la extinción borró el aprendizaje", frente a la recuperación espontánea y la renovación).

## Datos y gráficas

El botón **"⬇ Datos (CSV)"** entrega una tabla por ensayo o por bloque que se abre en Excel, LibreOffice u hojas de cálculo de Google. Los nombres de las columnas están en español. Con ella los estudiantes pueden hacer sus propias gráficas, calcular promedios por grupo o comparar semillas.

Con la misma semilla y los mismos parámetros, el simulador da siempre los mismos resultados. Así, el docente puede preparar una clase sabiendo qué verán los estudiantes, o asignar semillas distintas a cada grupo de trabajo.

Con **30 por grupo** (en «Sujetos en cada grupo»), cualquier experimento (también los del Laboratorio libre) se corre con 30 animales en cada grupo, experimentales y de control. Las gráficas muestran la media y el error estándar, y el CSV trae los datos de cada animal, con su número en la columna «animal». Ideas para clase:

- Correr primero con un animal, anotar la conclusión y repetir con 30: ¿se sostiene?
- Activar **Cada animal** para discutir la variabilidad y por qué se usan grupos.
- Calcular en Excel la media, la desviación típica y una prueba t entre el grupo experimental y el control. Las diferencias entre animales son un supuesto del simulador (ver [parametros.md](parametros.md)), así que el valor de p sirve para practicar, no como dato sobre ratas reales.

## Recorrido sugerido por capítulos

| Capítulo | Experimentos recomendados para empezar |
|---|---|
| 1 | Supresión condicionada |
| 2 | Habituación del sobresalto; sensibilización; moldeamiento; preparación (Garcia y Koelling) |
| 3 | Adquisición y extinción; arreglos temporales; inhibición latente; contingencia; bloqueo; inhibición condicionada |
| 4 | Sobreexpectativa; Mackintosh y Turner; Hall y Pearce; patrón negativo |
| 5 | Renovación ABA, AAB y ABC; recuperación espontánea; restablecimiento; rasgo positivo |
| 6 | Aversión al sabor en un ensayo; demoras de horas |
| 7 | Programas RF, RV, IF e IV; ley de igualación; autocontrol; curvas de demanda |
| 8 | Categorización (autos, sillas, flores y gatos); gradiente de generalización; transposición; desplazamiento del máximo; igualación a la muestra demorada; procedimiento de pico |
| 9 | Contraste sucesivo negativo; efecto del reforzamiento parcial; transferencia pavloviano-instrumental |
| 10 | Evitación de dos factores; desamparo aprendido; devaluación; del acto al hábito |

## Límites del modelo que conviene decir en clase

- El simulador usa modelos conocidos (Rescorla-Wagner, Mackintosh, Pearce, SOP, la ley de igualación, entre otros) para producir los resultados que el libro describe. No es una rata real: lo que no está en el modelo no ocurre.
- Los números absolutos (presiones por minuto, segundos) son plausibles, pero lo que se interpreta es el patrón: qué grupo responde más, cómo cambia la curva.
- Cada parámetro y su fuente están documentados en [parametros.md](parametros.md), y las decisiones de diseño en [decisiones-de-diseno.md](decisiones-de-diseno.md). Leerlos puede ser en sí una actividad avanzada: ¿qué supuestos tomó el modelo y qué pasaría si fueran otros?
