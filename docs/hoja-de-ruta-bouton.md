# Hoja de ruta: el simulador como complemento de Bouton (2016)

Este documento relaciona cada capítulo de **Bouton, M. E. (2016). *Learning and Behavior: A Contemporary Synthesis* (2.ª ed.). Sinauer** con los experimentos clásicos que el simulador debería permitir recrear. La idea es que un estudiante pueda leer un capítulo y, a continuación, reproducir en el simulador los experimentos que el capítulo discute, en el mismo orden.

Las páginas son las del libro impreso (no las del PDF; en el PDF del proyecto, página del libro = página del PDF − 19). Las figuras se citan con la numeración del libro.

## Cómo leer las tablas

- **Estado**: ✅ disponible en esta versión · 🟡 previsto para la fase 1 (ratas) · 🐦 fase 2 (palomas) · ⛔ fuera del alcance actual (otros aparatos o especies, humanos).
- **Modelo**: qué parte del motor hace falta para que el resultado salga de la simulación y no esté "programado a mano".
  - **RW**: Rescorla-Wagner (implementado).
  - **RW+ctx**: Rescorla-Wagner con el contexto como estímulo (implementado).
  - **Atención**: Mackintosh o Pearce-Hall (α variable).
  - **Temporal**: un modelo en tiempo real (p. ej. SOP de Wagner o un modelo de diferencias temporales) para efectos de intervalo EC-EI, huella, ensayos espaciados y momento de la respuesta.
  - **Recuperación**: extinción dependiente del contexto (Bouton) para renovación, recuperación espontánea y restablecimiento.
  - **Operante**: generador de respuestas (ley del efecto, programas de reforzamiento, ley de igualación).
  - **Línea base**: presiones de palanca mantenidas por un programa IV de comida, que el miedo suprime (implementado; ver `docs/parametros.md`).
- **Plantilla**: identificador de la plantilla en el simulador cuando ya existe.

---

## Capítulo 1. Learning Theory: What It Is and How It Got This Way (pp. 3-39)

Capítulo histórico y conceptual. No exige simulaciones propias, pero introduce los dos aparatos que el simulador reproduce.

| Tema | Páginas | Uso en el simulador | Estado |
|---|---|---|---|
| El experimento de condicionamiento (Pavlov, Thorndike y la caja problema) | 12-14 | Texto de introducción; la caja de Thorndike como antecedente de la caja operante | 🟡 (texto) |
| Skinner y la caja operante | 17-20 | Escena principal de la caja de Skinner | ✅ caja 2D con la rata (palanca, comedero, luz, altavoz, rejilla) |
| Relaciones E-R-C (S, R, O) | 33-35 | Vocabulario común de la interfaz (EC, EI, R, reforzador) | 🟡 (texto) |

## Capítulo 2. Learning and Adaptation (pp. 41-77)

Presenta en paralelo el condicionamiento instrumental y el clásico. Muy adecuado para las primeras prácticas con la rata.

| Experimento | Páginas / figura | Modelo | Estado |
|---|---|---|---|
| Habituación (y su especificidad de estímulo) | 47-50, fig. 2.3-2.5 | Dos procesos (habituación a corto y largo plazo, sensibilización) | ✅ |
| Ley del efecto y reforzamiento | 51-52, fig. 2.6 | Operante | ✅ `ley-del-efecto` |
| Moldeamiento por aproximaciones sucesivas (fuerza de presión de palanca) | 52-54, fig. 2.7 | Operante (moldeamiento manual) | ✅ `moldeamiento` (manual con el botón "Dar bolita", ayudante automático y control) |
| Extinción instrumental y pavloviana | 64-66, fig. 2.14 | RW / Operante | ✅ pavloviana (`adquisicion-extincion`) · ✅ operante (`extincion-operante`, con estallido inicial) |
| Demora del reforzador y del castigo | 66-68, fig. 2.15 | Operante | ✅ reforzador y castigo |
| Intervalo EC-EI (contigüidad temporal) | 68, fig. 2.16 | Temporal | ✅ (SOP) |
| Magnitud del EI / reforzador (λ) | 69-70, fig. 2.17-2.18 | RW (λ) / Operante | ✅ pavloviano, operante e intensidad del castigo (fig. 2.17B) |
| Preparación (Garcia y Koelling: sabor vs. luz-ruido con malestar o choque) | 70-73, fig. 2.19 | RW con α dependiente del par EC-EI | ✅ entrega 31 (`garcia-koelling`) |
| Respuesta compensatoria condicionada y tolerancia a drogas | 60-63, fig. 2.11-2.12 | RW con el cuarto como EC y una respuesta compensatoria medida en la placa caliente | ✅ `tolerancia-morfina` (fig. 2.12) |
| Seguimiento de señales (sign tracking) | 63-64, fig. 2.13 | RW + acercamiento a la tecla | ✅ entrega 33 (`seguimiento-senales`) |

## Capítulo 3. The Nuts and Bolts of Classical Conditioning (pp. 79-111)

El núcleo del módulo pavloviano. Casi todos sus experimentos son reproducibles con ratas en la caja (supresión condicionada sobre la palanca o aproximación al comedero).

| Experimento | Páginas / figura | Modelo | Estado |
|---|---|---|---|
| Experimento de Pavlov y terminología EC/EI/RC/RI | 80-81, fig. 3.1 | — | ✅ (vocabulario de la interfaz) |
| Revaluación del EI (Rescorla, 1973) | 81-83, fig. 3.3 | RW + valor del EI habituable | ✅ |
| Condicionamiento de segundo orden y precondicionamiento sensorial | 83-84, fig. 3.4 | RW + compuestos seriales y enlaces E-E | ✅ |
| **Supresión condicionada en ratas** (razón de supresión) | 86-87, fig. 3.6 | RW + línea base | ✅ `supresion-condicionada` (grupo tono-choque y control tono solo, con extinción) |
| Automoldeamiento en palomas | 87-89, fig. 3.7 | RW + teclas con umbral de picoteo | ✅ entrega 33 (`automoldeamiento`) |
| Entrada condicionada al comedero en ratas | 89, fig. 3.8 | RW + entradas al comedero (Poisson) | ✅ |
| Aversión condicionada al sabor | 90 | Bebedero, malestar con demora de horas | ✅ entrega 31 (`aversion-demora`) |
| Arreglos temporales: demora, huella, simultáneo, hacia atrás | 91-92, fig. 3.9 | Temporal | ✅ demora, huella y hacia atrás (SOP) · 🟡 simultáneo |
| Espaciamiento de ensayos (IEE) | 92-93, fig. 3.10 | RW con la regla de la razón C/T (Gibbon y Balsam) | ✅ (SOP no da un efecto de espaciamiento fiable; ver parametros.md) |
| Novedad del EC: inhibición latente | 93-94 | Atención (Pearce-Hall, Mackintosh) | ✅ |
| Novedad del EI (preexposición al EI) | 93-94 | RW+ctx | ✅ |
| Intensidad del EC y del EI | 94-95 | RW (α, λ) | ✅ plantillas |
| Pseudocondicionamiento y sensibilización (controles) | 95-97 | RW+ctx | ✅ (sin sensibilización no asociativa) |
| **Inhibición condicionada** (procedimiento de Pavlov L+/LN−) | 97-98 | RW | ✅ `inhibicion-condicionada` |
| Pruebas de sumación y de retardo | 98-100, fig. 3.12-3.13 | RW | ✅ dos plantillas |
| **Contingencia EC-EI** (Rescorla) | 101-103, fig. 3.14 | RW+ctx | ✅ `contingencia-rescorla` |
| **Bloqueo** (Kamin) | 103-105, fig. 3.15 | RW | ✅ `bloqueo-kamin` · ✅ `bloqueo-supresion` con razón de supresión (EC de 60 s) |
| Desbloqueo | 105-106, fig. 3.16 | RW (aumento de λ) | ✅ |
| **Ensombrecimiento** | 106 | RW (α) | ✅ `ensombrecimiento` |
| Validez relativa (Wagner et al.) | 106-108, fig. 3.17 | RW (β+ > β−) | ✅ |

## Capítulo 4. Theories of Conditioning (pp. 113-157)

Capítulo de modelos. El simulador debe permitir ver las curvas teóricas al lado de la conducta simulada, y comparar modelos con el mismo protocolo.

| Experimento / predicción | Páginas / figura | Modelo | Estado |
|---|---|---|---|
| Curva de adquisición, efecto de λ y de α | 114-117, fig. 4.1-4.2 | RW | ✅ (pruebas automáticas reproducen la fórmula) |
| Bloqueo y desbloqueo según RW | 117-119 | RW | ✅ |
| Extinción e inhibición según RW | 119-122, fig. 4.3-4.4 | RW | ✅ |
| Sobreexpectativa (Kremer, 1978) | 122-124, fig. 4.5 | RW | ✅ `sobreexpectativa` |
| Contingencias explicadas con el contexto | 125-127, fig. 4.6 | RW+ctx | ✅ |
| Problemas de RW: extinción de la inhibición, inhibición latente, Mackintosh y Turner (1971) | 128-129, fig. 4.7 | RW frente a Atención | ✅ (inhibición latente y Mackintosh y Turner, comparando modelos) |
| Modelo de Mackintosh | 130-132 | Atención | ✅ |
| Modelo de Pearce-Hall; Hall y Pearce (1979) | 132-134, fig. 4.8-4.9 | Atención | ✅ |
| Memoria a corto plazo y preparación (priming) del EC y del EI | 136-142, fig. 4.10-4.12 | Temporal (SOP) | ✅ `autopreparacion-ec` (fig. 4.11) |
| SOP de Wagner: demora, huella y condicionamiento hacia atrás | 144-148, fig. 4.14-4.15 | Temporal (SOP) | ✅ |
| Configural vs. elemental; patrón negativo | 150-153, fig. 4.17-4.18 | Pearce, clave única y elementos reemplazados | ✅ |

## Capítulo 5. Whatever Happened to Behavior Anyway? (pp. 159-203)

Memoria, extinción y modulación. Son los fenómenos de extinción que el proyecto exige (recuperación espontánea, renovación) y que RW por sí solo no predice.

| Experimento | Páginas / figura | Modelo | Estado |
|---|---|---|---|
| Olvido del miedo y de la inhibición con el tiempo | 160-163, fig. 5.1-5.2 | RW y recuperación | ✅ |
| Olvido por cambio de contexto; claves recordatorias | 163-165, fig. 5.3-5.4 | RW con recuperación de la memoria | ✅ |
| **Renovación ABA** (Bouton y King, 1983) | 166-168, fig. 5.5 | Recuperación (contexto A/B) | ✅ ABA, AAB, ABC |
| **Recuperación espontánea** | 169-171, fig. 5.7 | Recuperación (el tiempo como contexto) | ✅ |
| Restablecimiento (reinstatement) y readquisición rápida | 171-172 | Recuperación + RW+ctx | ✅ |
| Reconsolidación | 173-176, fig. 5.8-5.9 | RW con una regla añadida: el recuerdo reactivado queda frágil y la anisomicina le quita fuerza | ✅ `reconsolidacion` (fig. 5.8) |
| Establecimiento de la ocasión: rasgo positivo y negativo, serial vs. simultáneo | 178-186, fig. 5.10-5.13 | Modulación de la inhibición del objetivo (Bouton y Nelson) | ✅ |
| Sistemas de conducta: forma de la RC según la duración del EC | 193-197, fig. 5.17-5.19 | Sistemas de conducta (búsqueda focal y general) | ✅ rata |

## Capítulo 6. Are the Laws of Conditioning General? (pp. 205-243)

Mayormente aversión al sabor, abejas y humanos. Interesa sobre todo para mostrar los límites del modelo.

| Experimento | Páginas / figura | Modelo | Estado |
|---|---|---|---|
| Aprendizaje de un ensayo y con demoras largas (aversión al sabor) | 208-211, fig. 6.1-6.2 | Bebedero, recuperación del recuerdo, memoria de corto plazo de los sabores | ✅ entrega 31 (`aversion-un-ensayo`, `aversion-demora`) e `interferencia-sabor` (fig. 6.2) |
| Seguridad aprendida, potenciación por sabor | 211-220, fig. 6.3-6.5 | Memoria de corto plazo de los sabores (Wagner) y asociación dentro del compuesto | ✅ `seguridad-aprendida` (fig. 6.3) y `potenciacion-olor` (fig. 6.5) |
| Validez relativa en conejos, humanos y abejas | 222-223, fig. 6.6 | RW | 🟡 (la versión con ratas del cap. 3 basta) |
| Bloqueo hacia atrás | 233-235, fig. 6.12-6.13 | RW modificado (Van Hamme y Wasserman) | ⛔ por ahora |

## Capítulo 7. Behavior and Its Consequences (pp. 245-291)

El núcleo del módulo operante con la rata y la palanca.

| Experimento | Páginas / figura | Modelo | Estado |
|---|---|---|---|
| Laberintos de Tolman: lugar o respuesta | 249-250, fig. 7.3 | Laberinto en cruz elevado; aprendizaje de lugares y de giros con la regla delta | ✅ `lugar-respuesta` |
| Aprendizaje latente (Tolman y Honzik) | 250-252, fig. 7.4 | Laberinto de 14 unidades en T; mapa aprendido sin comida y motivación por la comida | ✅ `aprendizaje-latente` |
| Control de estímulos: luz como E discriminativo | 252-254, fig. 7.5 | Operante + Ed | ✅ `discriminacion-luz` (programa múltiple IV / extinción) |
| Reforzamiento condicionado; cadenas de conducta | 254-257, fig. 7.6 | Operante | ✅ |
| **Registro acumulativo** | 257-258, fig. 7.7 | Visualización | ✅ en todas las plantillas operantes (`programas-reforzamiento`) |
| **Programas RF, RV, IF, IV** y sus registros típicos (pausa posrefuerzo, festón) | 257-260, fig. 7.8 | Operante | ✅ `programas-reforzamiento` |
| Ley de igualación con programas concurrentes IV IV | 260-264, fig. 7.9-7.10 | Operante (igualación) | ✅ |
| Hipérbola de Herrnstein (tasa de respuesta vs. tasa de reforzamiento) | 264-266, fig. 7.11 | Operante | ✅ |
| Impulsividad y autocontrol; descuento por demora (Ainslie-Rachlin) | 266-271, fig. 7.12-7.14 | Operante + descuento hiperbólico | ✅ |
| Economía conductual: curvas de demanda | 272-276, fig. 7.15-7.16 | Operante; economía con dos reforzadores | ✅ fig. 7.15 y fig. 7.16 (`sustitutos-complementos`) |
| Principio de Premack y regulación conductual | 277-284, fig. 7.18-7.20 | Regulación conductual: modelo de distancia mínima (Staddon, 1979) en una caja con palanca, comedero, bebedero y rueda | ✅ `premack-preferencia` (fig. 7.18), `premack-castigo`, `privacion-respuesta` y `distancia-minima` (figs. 7.19-7.20) |

## Capítulo 8. How Stimuli Guide Instrumental Action (pp. 293-361)

Muchos experimentos son con palomas; quedan para la fase 2.

| Experimento | Páginas / figura | Modelo | Estado |
|---|---|---|---|
| Categorización en palomas | 295-305, fig. 8.2-8.7 | Teoría de rasgos (RW) | ✅ entrega 42 (`categorizacion-palomas`, figs. 8.4-8.5) |
| Gradiente de generalización (longitud de onda) | 305-308, fig. 8.8-8.9 | Unidades con sintonía gaussiana + RW; atención de Mackintosh en la fig. 8.9 | ✅ entrega 34 (`generalizacion-color`, `gradiente-entrenamiento`) |
| Gradientes excitatorios e inhibitorios | 308-309, fig. 8.10 | Generalización de la excitación y de la inhibición | ✅ entrega 34 (`gradientes-excitatorio-inhibitorio`) |
| Desplazamiento del máximo (peak shift) y transposición | 309-313, fig. 8.11-8.13 | Generalización (Spence) | ✅ desplazamiento del máximo, entrega 34 (`desplazamiento-maximo`); transposición, entrega 42 (`transposicion`) |
| Igualación a la muestra demorada (memoria de trabajo) | 326-328, fig. 8.21 | Huella que se desvanece + detección de señales; interferencia proactiva | ✅ entrega 35 (`igualacion-demorada`, `interferencia-proactiva`) |
| Laberinto radial (Olton; Suzuki et al.; Cook, Brown y Riley) | 328-331, fig. 8.23-8.24A | Lista de lugares en la memoria de trabajo, con cambio de código retrospectivo a prospectivo | ✅ entrega 92 (`laberinto-radial`, `radial-rotacion`, `radial-codigo`) |
| Laberinto de agua de Morris (Morris; Roberts y Pearce) | 347-352, fig. 8.34 y 8.36 | Paseo aleatorio orientado por el faro y por el lugar recordado; Rescorla-Wagner entre faro y sala | ✅ entrega 93 (`piscina-morris`, `piscina-bloqueo`) |
| **Temporización de intervalos: procedimiento de pico** y bisección temporal | 336-340, fig. 8.28 | Expectativa escalar (reloj, memoria y comparación, fig. 8.30) | ✅ `procedimiento-pico`, `biseccion-temporal` · ✅ inhibición de la demora (fig. 8.29A, `inhibicion-demora`, entrega 32) |

## Capítulo 9. The Motivation of Instrumental Action (pp. 363-409)

Motivación: corresponde a los parámetros de privación, magnitud y demora del proyecto.

| Experimento | Páginas / figura | Modelo | Estado |
|---|---|---|---|
| Privación (impulso) y número de reforzamientos sobre la resistencia a la extinción | 364-366, fig. 9.1 | Operante + motivación | ✅ privación (Perin) |
| Aprendizaje de incentivo | 368-371, fig. 9.4 | Operante + valor del reforzador aprendido en cada estado de hambre | ✅ `aprendizaje-incentivo`, `aprendizaje-incentivo-saciedad` |
| Contraste sucesivo negativo (Crespi; Flaherty) | 376-378, fig. 9.8-9.9 | Operante + expectativa | ✅ |
| Frustración (corredor doble) | 380-382, fig. 9.11 | Expectativa de comida en cada meta (regla delta) + hábito; la frustración primaria max(0, E1 − comida) acelera la carrera siguiente | ✅ entrega 94 (`frustracion-doble-corredor`) |
| **Efecto del reforzamiento parcial en la extinción (PREE)** | 384-387, fig. 9.13-9.14 | Operante + generalización de la extinción | ✅ |
| Transferencia pavloviana a la evitación (Rescorla y LoLordo) | 387-389, fig. 9.15 | Evitación de Sidman en una caja de dos compartimentos + miedo pavloviano por estímulo (Rescorla-Wagner) | ✅ `evitacion-transferencia` (rata en lugar de perros) |
| Transferencia pavloviano-instrumental (PIT), general y específica | 389-394, fig. 9.16 | Pavloviano + operante (sesión PIT) | ✅ `pit-especifico-general` |
| Teoría del proceso oponente | 396-399, fig. 9.18-9.19 | — | ⛔ por ahora |

## Capítulo 10. A Synthetic Perspective on Instrumental Action (pp. 411-464)

Evitación, castigo y análisis cognitivo de la acción. Usa la rejilla electrificada.

| Experimento | Páginas / figura | Modelo | Estado |
|---|---|---|---|
| Evitación señalada; teoría de los dos factores | 412-415, fig. 10.1-10.3 | Pavloviano (miedo) + operante | ✅ con palanca (la caja de dos compartimentos queda fuera) |
| Evitación de Sidman (sin señal) | 416-417, fig. 10.4 | Operante + choque | ✅ |
| Apagar el aviso y evitar el choque según la respuesta (Bolles, Stokes y Younger) | 418-421, fig. 10.5 | Evitación señalada con caja de dos compartimentos o rueda; cada respuesta con sus parámetros | ✅ `evitacion-respuesta-bolles` |
| Congelarse para evitar o castigado (Bolles y Riley) | 422-424, fig. 10.8 | Ráfaga de actividad y congelamiento provocados por cada choque | ✅ `congelamiento-evitacion` |
| Desamparo aprendido (diseño triádico) | 431-436, fig. 10.11 | Operante + controlabilidad | ✅ con inmunización |
| "Superstición" de Skinner y conductas terminales/interinas | 437-440, fig. 10.13 | Operante (tiempo fijo) + sistemas de conducta | ✅ rata (fig. 10.13B) · 🐦 paloma (fig. 10.13A) |
| Castigo | 442-445, fig. 10.14-10.15 | Operante + choque | ✅ E-C y R-C con dos palancas |
| Devaluación del reforzador | 446-452, fig. 10.17, 10.19 | Operante con representación R-O | ✅ fig. 10.17 y fig. 10.19 (`ondansetron-devaluacion`) |
| Establecimiento de ocasión E-(R-C) (Colwill y Rescorla, 1990b) | 455-456, fig. 10.22 | Dos palancas con luz y ruido que indican qué consecuencia da cada una | ✅ `senal-respuesta-resultado` |
| Formación de hábitos con el sobreentrenamiento | 456-461, fig. 10.23 | Operante R-O vs. E-R | ✅ |

---

## Orden de entregas propuesto

Cada entrega es un PR pequeño con pruebas del motor.

1. ✅ **Entrega 1**: andamiaje, motor determinista con paso fijo y Web Worker, Rescorla-Wagner, plantillas de los caps. 3-4 (adquisición/extinción, bloqueo, ensombrecimiento, inhibición condicionada, sobreexpectativa, contingencia).
2. ✅ **Entrega 2**: **caja de Skinner 2D y rata animada** + línea base de presiones de palanca (IV 60 s) + **supresión condicionada** (cap. 3, pp. 86-87): convierte V en congelamiento, en supresión de las presiones y en razón de supresión. La rata aparece en todos los experimentos; en los que no tienen línea base solo se observa el congelamiento.
3. ✅ **Entrega 3**: **estilo visual "naturaleza"** y recorrido por capítulos: paleta cálida (verdes de hoja, tierra, crema, madera), esquinas redondeadas, tipografía amable e ilustraciones simples; la caja deja de parecer un laboratorio frío (madera clara, viruta, una rata más expresiva). La página se organiza como un índice del libro: capítulo → experimentos → "leer en el libro" (páginas y figura) → simular. El índice está en `src/content/chapters.ts` y repite las tablas de este documento; al añadir una plantilla hay que actualizar ambos (una prueba comprueba que toda plantilla aparece en el índice).
4. ✅ **Entrega 4**: **programas de reforzamiento** RFC, RF, RV, IF, IV, extinción operante con estallido inicial, ley del efecto y **registro acumulativo** (cap. 7, pp. 257-260; cap. 2, pp. 51-52 y 64-66). Queda para más adelante la "superstición" con tiempo fijo (cap. 10, pp. 437-440).
5. ✅ **Entrega 5**: **moldeamiento** por aproximaciones sucesivas, manual y con ayudante automático (cap. 2, pp. 52-54) y **estímulo discriminativo** con programa múltiple (cap. 7, pp. 252-254). El reforzamiento condicionado y las cadenas (cap. 7, pp. 254-257) pasan a la entrega 11, junto con la elección.
6. ✅ **Entrega 6**: **laboratorio libre**: editor por formularios, sin programar, donde el estudiante parte de cualquier plantilla (salvo el moldeamiento, que ya es interactivo) o de un diseño pavloviano u operante en blanco; cambia estímulos, saliencias, β, contexto, línea base de presiones, magnitud del EI, número y tipo de ensayos, fases (con o sin aprendizaje, para las pruebas), demora y huella, intervalo entre ensayos, programas de reforzamiento (incluido el múltiple con estímulo discriminativo) y parámetros de la rata; añade, duplica y quita grupos; guarda y abre el experimento en un archivo JSON. Todos los experimentos, del libro o propios, exportan sus datos a **CSV**. Los parámetros de motivación (privación, magnitud y demora del reforzador) se añadirán al editor en la entrega 10, cuando el motor los modele.
7. ✅ **Entrega 7**: **más experimentos pavlovianos de los caps. 2-4** que el modelo de Rescorla-Wagner explica: magnitud del EI (λ), intensidad del EC (α), desbloqueo, validez relativa, pruebas de sumación y de retardo, preexposición al EI y controles de pseudocondicionamiento. Las fases de prueba (sin aprendizaje) muestran ahora la respuesta predicha ΣV de cada compuesto.
7b. **Pendientes del cap. 2-3 que necesitan otro modelo**: el segundo orden, el precondicionamiento sensorial y la revaluación del EI llegaron en la entrega 20, la habituación en la 21 y la entrada al comedero en la 22; los arreglos temporales van con el modelo temporal (entrega 15), el espaciamiento de ensayos con la regla C/T (entrega 23) y la inhibición latente con los modelos de atención (entrega 9).
8. ✅ **Entrega 8**: **extinción como aprendizaje dependiente del contexto** (cap. 5, pp. 166-172): modelo de recuperación de Bouton (la extinción crea una asociación inhibitoria ligada a la caja y al momento; el aprendizaje original queda intacto y se dibuja como línea punteada), cajas A, B y C con aspecto distinto, días de descanso entre fases, y plantillas de renovación (ABA de Bouton y King, y ABA/AAB/ABC), recuperación espontánea (con un grupo de comparación según RW), restablecimiento y readquisición rápida. El laboratorio libre permite elegir caja, días de descanso y el modelo de extinción. Quedan para después el olvido del miedo y las claves recordatorias (cap. 5, pp. 160-165).
9. ✅ **Entrega 9**: **modelos de atención** (Pearce-Hall y Mackintosh, cap. 4, pp. 128-134): la atención α cambia con la experiencia y se dibuja en su propia gráfica. Plantillas que comparan modelos sobre el mismo protocolo: inhibición latente (Pearce-Hall, Mackintosh y RW), transferencia negativa de Hall y Pearce (1979) y Mackintosh y Turner (1971). El laboratorio libre permite elegir el modelo de aprendizaje.
10. ✅ **Entrega 10**: **motivación** en el motor operante (caps. 2 y 9): hambre por fase (impulso de Hull, D × H), magnitud y demora del reforzador, expectativa de incentivo con contraste negativo, y extinción más lenta tras reforzamiento parcial. Plantillas: magnitud del reforzador, demora del reforzador, contraste sucesivo negativo, privación y resistencia a la extinción (Perin, 1942) y efecto del reforzamiento parcial en la extinción. El laboratorio libre permite fijar hambre, bolitas y demora en cada fase. Quedan para después el aprendizaje de incentivo (Balleine), la transferencia pavloviano-instrumental y la demora del castigo.
11. ✅ **Entrega 11**: **elección entre dos palancas** (cap. 7, pp. 260-264): caja con palanca izquierda y derecha, cada una con su programa (RF, RV, IF, IV o extinción) y demora de cambio. La rata reparte sus presiones según la ley de igualación generalizada, con los reforzadores obtenidos recientemente en cada palanca. Plantillas: ley de igualación con cuatro pares de IV concurrentes (fig. 7.9) y elección entre programas de razón frente a intervalo (igualación y maximización). Los experimentos de elección aún no se editan en el laboratorio libre.
12. ✅ **Entrega 12**: **hipérbola de Herrnstein y reforzamiento condicionado** (cap. 7, pp. 254-256 y 264-266). En los programas de intervalo, la tasa de respuesta sigue ahora B = k·R/(R + Re). Hay programas encadenados (eslabones con señales) y valor condicionado de los estímulos, que se aprende por su cercanía a la comida. Un clic puede salvar la demora del reforzador. Plantillas: hipérbola de Herrnstein (con una figura que reúne a todas las ratas y ajusta k y Re), la luz como reforzador condicionado, cadena frente a tándem y el clic con demora. El laboratorio libre permite programas encadenados y el clic.
13. ✅ **Entrega 13**: **impulsividad y autocontrol** (cap. 7, pp. 266-271). Un nuevo tipo de sesión con ensayos discretos de elección entre una recompensa pequeña y pronta y otra grande y demorada. El valor de cada palanca se descuenta de forma hiperbólica (V = m/(1 + k·D)) y se aprende con la experiencia. Plantilla: diseño de Green et al. (1981), con la inversión de preferencias de Ainslie-Rachlin; un segundo grupo con una recompensa demorada mayor.
14. ✅ **Entrega 14**: **curvas de demanda** (cap. 7, pp. 272-274). Economía cerrada: el hambre baja a medida que la rata come en la sesión (`satiation`), y la pausa posrefuerzo en RF crece cuando la rata desea menos la siguiente bolita. Plantilla: demanda inelástica de comida con hambre y demanda elástica de un lujo, a seis precios, con una figura común. El laboratorio libre permite fijar la saciedad.
14b. **Pendiente del cap. 7**: sustitutos, independientes y complementos (fig. 7.16), que necesitan dos reforzadores distintos.
15. ✅ **Entrega 15**: **modelo temporal SOP de Wagner** (caps. 2-4). Es una versión determinista de campo medio, con nodos I/A1/A2 que se integran en tiempo real dentro de cada ensayo y entre ensayos. Hay condicionamiento hacia atrás en el protocolo (`backwardGapS`). Plantillas: intervalo de huella (fig. 2.16), arreglos temporales (fig. 3.9) y el tiempo en el condicionamiento hacia atrás según SOP (p. 147). El laboratorio libre permite elegir SOP y el orden hacia atrás.
15b. **Pendientes temporales**: condicionamiento simultáneo, espaciamiento de ensayos (fig. 3.10, la razón entre intervalo entre ensayos y duración del EC de Gibbon y Balsam) y procedimiento de pico (cap. 8), que piden un modelo de temporización (p. ej., SET o diferencias temporales).
16. ✅ **Entrega 16**: **castigo** (caps. 2 y 10). Un choque en la rejilla puede seguir a algunas presiones, con su propio programa, intensidad y demora, en la caja de una palanca y en la de dos. El modelo aprende a la vez que la caja anuncia choques (E-C, rápido, produce congelamiento y suprime todo) y que la respuesta castigada los produce (R-C, más lento y específico). Plantillas: demora del castigo (Church, fig. 2.15B), intensidad del castigo (Camp et al., fig. 2.17B) y castigo de una de dos palancas (Bolles et al., figs. 10.14-10.15), con una figura común de razón de supresión. El laboratorio libre permite añadir castigo a cualquier fase operante.
17. ✅ **Entrega 17**: **evitación y desamparo aprendido** (cap. 10). Es un nuevo tipo de sesión con aviso, choque y escape, o con el reloj de Sidman. El modelo usa los dos factores de Mowrer: el miedo al aviso y el refuerzo por reducción del miedo. El congelamiento compite con la presión, y el control percibido sobre el choque produce el desamparo. Plantillas: evitación señalada con el aviso que se apaga o sigue (Mowrer y Lamoureaux), evitación de Sidman con intervalos respuesta-choque de 20 s y de 2.5 s, y desamparo aprendido en diseño triádico con inmunización, con una figura común.
18. ✅ **Entrega 18**: **devaluación del reforzador y hábitos** (cap. 10). La respuesta operante combina una acción dirigida a una meta, que sigue el valor actual del resultado, y un hábito E-R, que crece con los reforzadores obtenidos. Plantillas: devaluación con dos palancas y dos resultados (Colwill y Rescorla, fig. 10.17) y sobreentrenamiento con 2, 5 o 20 sesiones (Holland, fig. 10.23), con una figura común de la prueba. El laboratorio libre permite fijar el valor del reforzador en cada fase.
19. ✅ **Entrega 19**: **superstición y conductas terminales e interinas** (cap. 10). Es un nuevo tipo de sesión con comida gratis en tiempo fijo o variable, en una caja con comedero, bebedero y rueda. Un sistema de conducta ubica a la rata dentro del intervalo y reparte su tiempo entre beber y correr (conductas interinas) y esperar en el comedero (conducta terminal). Plantilla: Staddon y Ayres (TF 30 s, fig. 10.13B) frente a TV 30 s.
20. ✅ **Entrega 20**: **estructuras asociativas** (cap. 3, pp. 81-84). La sesión pavloviana admite compuestos seriales (tono → luz) y un valor del EI que se habitúa. El segundo orden forma un vínculo directo con la respuesta y el precondicionamiento un enlace E-E entre estímulos. Plantillas: revaluación del EI por habituación (Rescorla, 1973, fig. 3.3, con razón de supresión), condicionamiento de segundo orden y precondicionamiento sensorial (fig. 3.4), cada uno con un grupo que extingue la luz antes de la prueba (Rizley y Rescorla, 1972).
21. ✅ **Entrega 21**: **habituación y sensibilización** (cap. 2; cap. 9, pp. 403-404). Es un nuevo tipo de sesión con un estímulo que se repite y una respuesta incondicionada: sobresalto ante un ruido u orientación hacia una luz. El modelo de los dos procesos combina la habituación a corto plazo, la de largo plazo y la sensibilización. Plantillas: habituación del sobresalto con recuperación espontánea (fig. 2.3C), orientación a la luz durante 20 días (fig. 2.3B), especificidad de estímulo y deshabituación, sensibilización según la intensidad y estímulos masivos frente a espaciados (Davis, 1970), con una figura común.
22. ✅ **Entrega 22**: **entrada condicionada al comedero** (cap. 3, p. 89). La sesión pavloviana admite un EI de comida: la rata entra al comedero según la comida que anuncian los estímulos y nunca se congela. Plantilla: tono-comida frente a no emparejado, con extinción y la gráfica de entradas durante el EC y antes del EC (fig. 3.8B).
23. ✅ **Entrega 23**: **espaciamiento de los ensayos y bloqueo con razón de supresión** (cap. 3). Regla de la razón C/T de Gibbon y Balsam como factor del aprendizaje en RW (fig. 3.10), con tres grupos: masivo, espaciado y masivo lento. Bloqueo de Kamin con ratas que presionan la palanca y la razón de supresión como medida (fig. 3.15).
24. ✅ **Entrega 24**: **aprendizaje configural** (cap. 4, pp. 150-153). Tres modelos de compuestos: Pearce (configural), RW con clave única y elementos reemplazados de Wagner. Plantillas: patrón negativo y patrón positivo con tres modelos, agregar o quitar estímulos (Brandon, Vogel y Wagner, fig. 4.18, que incluye la inhibición externa) y discriminaciones con un elemento común (Pearce y Redhead). El laboratorio libre ofrece los tres modelos.
25. ✅ **Entrega 25**: **establecimiento de la ocasión** (cap. 5, pp. 178-186). El objetivo aprende excitación e inhibición, y el rasgo aprende a modular esa inhibición (Bouton y Nelson, fig. 5.13). Plantillas: rasgo positivo serial y simultáneo, con la forma de la respuesta (Ross y Holland, figs. 5.10 y 5.12); extinción del rasgo positivo (Rescorla, 1986); rasgo negativo emparejado con comida (Holland, 1984) y transferencia a un EC nuevo.
26. ✅ **Entrega 26**: **olvido y claves recordatorias** (cap. 5, pp. 160-165). El recuerdo no se borra: cuesta más recuperarlo con el tiempo y en otra caja, y un recordatorio lo reactiva. Plantillas: retención del miedo durante 60 días según la intensidad del choque (Hendersen, fig. 5.1), olvido de la inhibición (Hendersen, 1978, fig. 5.2), clave recordatoria (Gordon, Smith y Katz, fig. 5.3) y olvido por cambio de contexto (Gordon et al., fig. 5.4).
26c. ✅ **Entrega 27**: **sistemas de conducta** (cap. 5, pp. 193-197). Un EC de comida reparte la respuesta entre la búsqueda focal (entradas al comedero), cuando la comida está cerca, y la búsqueda general (recorrer la caja), cuando todavía falta. Plantilla: EC de 10 s frente a EC de 2 min y un control no emparejado, versión con ratas de Akins et al. (1994), fig. 5.19.
26d. ✅ **Entrega 28**: **estimación temporal** (cap. 8, pp. 336-340), con la teoría de la expectativa escalar. Plantillas: procedimiento de pico con 20 y 40 s y la superposición en tiempo relativo (Roberts, fig. 8.28), y bisección temporal con 2/8 s y 4/16 s (Church y Deluty, 1977).
26e. ✅ **Entrega 29**: **aprendizaje de incentivo y transferencia pavloviano-instrumental** (caps. 9 y 10). El hambre motiva solo a través del valor que la rata aprendió para las bolitas en ese estado (Balleine, 1992, fig. 9.4A y B); la devaluación con ondansetrón (fig. 10.19); y la PIT específica y general con tres estímulos y dos palancas, con y sin hambre (Corbit, Janak y Balleine, 2007, fig. 9.16).
26b. **Otros pendientes con la caja de ratas**: ninguno. Lo que queda del libro necesita palomas (fase 2) o no es un experimento de laboratorio.
26f. ✅ **Entrega 30**: **sustitutos, independientes y complementos** (cap. 7, pp. 274-275). Economía cerrada con dos palancas y dos reforzadores; el precio de A sube y se observa qué pasa con B (fig. 7.16).
26g. ✅ **Entrega 31**: **bebedero y aversión al sabor** (caps. 2 y 6). Nuevo tipo de sesión en que la rata lame un bebedero; el agua puede tener sabor o encender una luz y un clic, y después llega malestar (con horas de demora) o un choque. Plantillas: preparación de Garcia y Koelling (fig. 2.19), aversión en un ensayo con extinción y recuperación espontánea (fig. 6.1) y demoras de 1 a 24 h (fig. 2.16C).
26h. ✅ **Entrega 32**: **inhibición de la demora** (cap. 8, fig. 8.29A; cap. 3, p. 98). Supresión condicionada con tonos de 50 a 200 s que terminan en choque; con el entrenamiento la supresión se concentra al final del tono y las curvas en tiempo relativo se superponen.
27a. ✅ **Entrega 33** (primera de la fase 2): **caja de palomas** con teclas iluminadas y comedero de grano. Automoldeamiento (fig. 3.7) y seguimiento de señales positivo, negativo y aleatorio (fig. 2.13).
27b. ✅ **Entrega 34**: **generalización y discriminación con palomas** (cap. 8). Nuevo tipo de sesión con una tecla cuyo color, tono o línea varía en una dimensión, con intervalo variable y prueba en extinción. Plantillas: Guttman y Kalish (fig. 8.8), Jenkins y Harrison (fig. 8.9), Honig y colaboradores (fig. 8.10) y Hanson (fig. 8.12).
27c. ✅ **Entrega 35**: **igualación a la muestra demorada** (cap. 8). Memoria de trabajo de la paloma según la demora y los picotazos a la muestra (fig. 8.21) e interferencia proactiva con intervalos entre ensayos cortos y largos.
28. ✅ **Entrega 36**: **guía de primera vez**: un recorrido paso a paso que señala cada parte de la página, el botón "? Cómo se usa" para repetirlo y la [guía de usuario](guia-de-usuario.md).
29. ✅ **Entrega 37**: **preguntas para pensar** en cada experimento (antes de iniciar, después de ver los resultados y una variación para la clase) y la [guía para docentes](guia-docente.md).
30. ✅ **Entrega 38**: **pestañas** (caja, gráficas de cada grupo y comparación de grupos) para que el animal animado sea el protagonista.
31. ✅ **Entrega 39**: **identidad de Samay**: colores, tipografía e ícono de la guía de marca de Samay, Psicología integral.
32. ✅ **Entrega 40**: **guardar y continuar**: los experimentos sin terminar se guardan solos en el navegador y se retoman con "Continuar donde lo dejé".
33. ✅ **Entrega 41**: **laboratorio libre ampliado**: elección entre dos palancas, autocontrol, evitación y escape, bebedero y palomas (automoldeamiento e igualación a la muestra demorada).
34. ✅ **Entrega 42**: **transposición** (fig. 8.13, prueba de elección con dos teclas) y **categorización en palomas** (autos, sillas, flores y gatos; figs. 8.4-8.5).
35. ✅ **Entrega 43**: **rendimiento en equipos modestos** (sin diseños forzados, gráficas a 10 por segundo, cajas a la mitad de cuadros si hace falta) y **publicación en GitHub Pages**.
27. **Fase 2, palomas**: automoldeamiento, seguimiento de señales, generalización, desplazamiento del máximo, igualación a la muestra demorada (caps. 2, 3 y 8).

El orden prioriza lo que el estudiante encontrará primero al leer el libro (caps. 2-4) y lo que más falta hace para que la rata "se comporte" en la caja. Con estas entregas, todas las filas 🟡 y 🐦 de las tablas quedan asignadas a una entrega. Las filas ⛔ (aversión al sabor con malestar, laberintos, categorización, reconsolidación, Premack, proceso oponente, bloqueo hacia atrás en humanos, corredor) necesitan otros aparatos o especies y se explicarán con texto y enlaces al libro dentro del recorrido por capítulos, sin simulación.

## Criterios generales del producto

- **Recorrer el libro a la par**: cada capítulo tiene su lista de experimentos en el orden en que aparecen, con páginas y figura, una explicación breve y la predicción del modelo.
- **Estilo**: simple y amigable, con los colores y la tipografía de Samay, Psicología integral; nada de estética de laboratorio frío. Debe seguir siendo liviano para equipos de gama media-baja.
- **Experimentos personalizados**: todo lo que hace una plantilla debe poder construirse y modificarse desde el laboratorio libre.
