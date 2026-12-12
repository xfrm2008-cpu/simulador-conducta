# Parámetros del modelo y sus fuentes

Cada parámetro del motor se documenta aquí con su significado, su valor por defecto y la fuente que lo justifica. Referencia principal: Bouton, M. E. (2016). *Learning and Behavior* (2.ª ed.). Sinauer.

## Rescorla-Wagner (`src/engine/rescorlaWagner.ts`)

Ecuación (Bouton, 2016, pp. 115-117; Rescorla y Wagner, 1972):

```
ΔV_X = α_X · β · (λ − ΣV)
```

| Parámetro | Significado | Rango | Por defecto | Fuente y justificación |
|---|---|---|---|---|
| `V` | Fuerza asociativa de un estímulo con el EI | sin límite (negativa = inhibidor) | 0 al inicio | Bouton, pp. 115, 119-122. V < 0 representa inhibición condicionada. |
| `α` (alpha) | Saliencia del EC; controla la velocidad de aprendizaje, no la asíntota | 0-1 | 0.3 | Bouton, pp. 116-117, fig. 4.2B. El valor 0.3 es ilustrativo: da curvas que se acercan a la asíntota en unos 15-20 ensayos, como las figuras 4.1 y 4.3. |
| `β` reforzado | Tasa de aprendizaje asociada al EI en ensayos con EI | 0-1 | 0.5 | Bouton, p. 116. Rescorla y Wagner permitieron un β distinto para ensayos reforzados y no reforzados; se exponen ambos. |
| `β` no reforzado | Tasa de aprendizaje en ensayos sin EI (extinción) | 0-1 | 0.5 | Igual que arriba. Por defecto se usa el mismo valor para que la extinción sea simétrica a la adquisición, como en la fig. 4.3. |
| `λ` (lambda) | Asíntota fijada por la magnitud del EI; 0 si no hay EI | ≥ 0 | 1 con EI, 0 sin EI | Bouton, pp. 115-116, fig. 4.2A. |
| `ΣV` | Suma de V de todos los estímulos presentes | — | — | Bouton, p. 117. Es la clave del bloqueo, la inhibición y la sobreexpectativa. |
| `α` del contexto | Saliencia del contexto como estímulo siempre presente | 0-1 | 0.1 | Bouton, p. 125. Se elige menor que la de un EC discreto porque el contexto es un fondo poco saliente. En la plantilla de contingencia se usa 0.2 con α del tono = 0.1 (ver abajo). |

### Notas de calibración

- Todos los estímulos presentes en un ensayo se actualizan a partir del **mismo** ΣV calculado antes del ensayo (actualización simultánea), como en la formulación original.
- En la plantilla de **contingencia** se usan tasas bajas (α tono = 0.1, α contexto = 0.2). Con tasas altas, el grupo de contingencia cero oscila visiblemente alrededor de 0 según qué ensayos tocaron al final de la secuencia aleatoria; con tasas bajas el modelo promedia la contingencia, que es lo que ilustran las figuras 3.14 y 4.6.
- **Limitaciones conocidas** (Bouton, pp. 128-129): RW predice que presentar solo un inhibidor lo extingue (no ocurre en los datos), no predice la inhibición latente y no explica todos los resultados de bloqueo de Mackintosh y Turner (1971). Hay una prueba automatizada que documenta la primera limitación. Los modelos de atención (Mackintosh, Pearce-Hall) se añadirán en una entrega posterior.
- RW es un modelo **por ensayo**: el motor presenta los estímulos en tiempo real, pero la actualización ocurre al final de cada ensayo. La duración del EC, el intervalo de huella y el intervalo entre ensayos todavía **no** cambian el aprendizaje; eso requiere un modelo temporal (Bouton, pp. 144-148, SOP).

## Conducta de la rata y supresión condicionada (`src/engine/ratBehavior.ts`)

Procedimiento de supresión condicionada o respuesta emocional condicionada (Bouton, 2016, pp. 86-87, fig. 3.6; Estes y Skinner, 1941): la rata presiona una palanca por comida a una tasa estable y un EC emparejado con choque llega a suprimir las presiones porque provoca congelamiento.

```
miedo f = min(1, max(0, ganancia · ΣV))        ΣV de los estímulos presentes (incluye el contexto si es estímulo)
P(congelarse en cada tramo de 1 s) = f
tasa de presiones = tasa base · (1 − f)        (en promedio)
razón de supresión = EC / (pre-EC + EC)        esperada: (1 − f) / (2 − f)
```

| Parámetro | Significado | Por defecto (plantilla) | Fuente y justificación |
|---|---|---|---|
| `pressRatePerMin` | Presiones por minuto cuando la rata no come, no está congelada ni recibe el choque | 15 | Valor ilustrativo del orden de las tasas de presión en programas de intervalo con ratas. Con un EC de 60 s da unas 15 presiones por período, suficientes para que la razón no sea puro ruido. |
| `viMeanS` | Media del programa de intervalo variable (IV) que mantiene la línea base | 60 s | Bouton (p. 86) solo dice que la rata presiona "a una tasa regular" por comida. Un programa IV da una tasa estable sin pausas posrefuerzo, que es lo que se busca en la línea base. |
| `eatDurationS` | Tiempo en el comedero tras cada bolita | 3 s | Valor ilustrativo; reduce la tasa global en torno a un 5 %. |
| `fearGain` | Convierte ΣV en probabilidad de congelarse | 1 | Con λ = 1, un EC en su asíntota produce supresión casi total (razón ≈ 0), como al final de la fig. 3.6B. |
| Tramo de congelamiento | Cada cuánto se vuelve a sortear si la rata está congelada | 1 s | El congelamiento se observa en episodios; Bouton (p. 87) señala que la rata deja de presionar porque el EC provoca congelamiento (Bouton y Bolles, 1980). El sorteo se repite también al encenderse o apagarse un estímulo. |
| Duración del EC | — | 60 s | El libro da 30 s a 3 min (p. 87). |
| Intervalo entre ensayos | — | 240 s de media, uniforme ±50 % | Siempre mayor que el EC, de modo que el período pre-EC (de igual duración que el EC) cae dentro del intervalo. |
| `α` del tono | — | 0.5 | Con β = 0.5, la razón pasa de 0.5 a cerca de 0.1 hacia el ensayo 8, como en la fig. 3.6B ("fuerte tras 4 a 8 ensayos", p. 87). |

### Notas

- La razón de supresión del ensayo *n* refleja lo aprendido hasta el ensayo *n − 1*, porque Rescorla-Wagner actualiza V al final del ensayo. Por eso el primer ensayo siempre da ≈ 0.5.
- Si la rata no presionó ni antes ni durante el EC, la razón no está definida y se registra como vacía (no como 0).
- Durante el choque la rata no presiona y, si estaba comiendo, pierde la bolita. No se modela todavía el congelamiento posterior al choque ni la supresión de la línea base por el contexto salvo cuando el contexto está activo como estímulo.
- Cada ensayo con EC registra además el porcentaje del EC que la rata pasó congelada, una medida alternativa útil en las plantillas sin línea base.
- La conducta usa un generador aleatorio propio (semilla derivada de la de la sesión). Así, añadir la línea base no cambia el orden de los ensayos ni los valores de V; hay una prueba que lo verifica.

## Conducta operante y programas de reforzamiento (`src/engine/operantSession.ts`)

Modelo descriptivo de la presión de palanca en operante libre. No es un modelo cuantitativo ajustado a datos: combina principios reconocidos para que los registros acumulativos típicos (Bouton, 2016, fig. 7.8) y la curva de extinción (fig. 2.14) salgan de la simulación.

```
tasa = tasa de la clase de programa · S · (1 + frustración) · factor temporal
S (fuerza de la respuesta):  reforzada  → S += aR · (1 − S)              ley del efecto
                             sin reforzar y con el reforzador "atrasado" → S −= aN · (S − S0)
frustración = ganancia · S · min(1, max(0, (t − 1.5·IRI) / IRI))       t = tiempo desde el último reforzador
```

| Parámetro | Significado | Por defecto | Fuente y justificación |
|---|---|---|---|
| `initialStrength` | Fuerza de la respuesta al empezar | 1 (rata entrenada) | Las plantillas de programas parten de ratas ya entrenadas, como los registros de la fig. 7.8. En la plantilla de ley del efecto se usa el nivel operante. |
| `operantLevel` (S0) | Fuerza de una respuesta no entrenada o extinguida | 0.03 | Da una o dos presiones por minuto: el "nivel operante" previo al reforzamiento. |
| `ratioRatePerMin` | Tasa de carrera en programas de razón con S = 1 | 80 | Bouton (p. 259; Catania et al., 1977): las tasas en programas de razón son mayores que en los de intervalo. Valor ilustrativo. |
| `intervalRatePerMin` | Tasa en programas de intervalo y RFC con S = 1 | 40 | Del orden de la fig. 2.14A (unas 40 presiones por minuto al final de la adquisición). |
| `reinforcedRate` (aR) | Aprendizaje por cada respuesta reforzada | 0.03 | Ley del efecto (pp. 51-52). Con RFC, la rata ingenua alcanza su tasa estable en pocos minutos. |
| `extinctionRate` (aN) | Debilitamiento por cada respuesta no reforzada cuando el reforzador ya está atrasado | 0.004 | Con 40 presiones por minuto, la tasa cae a menos de un tercio en unos 40 minutos de extinción (fig. 2.14A muestra la caída a lo largo de sesiones). |
| Criterio de "atrasado" | El reforzador cuenta como omitido tras 3 veces el intervalo esperado (IRI) | 3 × IRI | En un IV, un intervalo supera 3 veces su media solo el 5 % de las veces, así que el entrenamiento casi no extingue; en extinción real el atraso se detecta pronto. |
| IRI esperado | Intervalo entre reforzadores que la rata espera | Se aprende: media móvil (peso 0.2) de los intervalos observados | Al empezar se usa el intervalo nominal del primer programa. |
| `frustrationGain` | Aumento máximo de la tasa cuando falta el reforzador esperado | 0.6 (+60 %) | Frustración de Amsel (Bouton, pp. 380-382): la omisión de una recompensa esperada activa la conducta. Produce el estallido inicial de la extinción, que se apaga a medida que baja S. |
| `pausePerResponseS` | Pausa posrefuerzo en RF por cada respuesta exigida | 0.25 s | Bouton (p. 258): las pausas aparecen y crecen a medida que el programa se hace más exigente. Variabilidad lognormal (σ = 0.4). En RV la pausa es breve (exponencial de 1 s de media). |
| `timingCv` | Variabilidad de la estimación del intervalo en IF | 0.2 | Temporización escalar (cap. 8, pp. 336-340): el error es proporcional al intervalo. |
| Festón en IF | Factor temporal = min(1.5, 1.5 · (t / T̂)²) | — | Bouton (p. 259): pocas respuestas tras el reforzador y aceleración al acercarse el final del intervalo. |
| `eatDurationS` | Tiempo comiendo cada bolita | 3 s | Valor ilustrativo; limita la tasa máxima en RFC. |

### Notas

- En IV, el programa de reforzamiento usa intervalos exponenciales. En IF y RF el temporizador o el contador empiezan cuando la rata termina de comer (en IF, desde la entrega del reforzador).
- La extinción mantiene la clase de tasa (razón o intervalo) del último programa reforzado.
- Cada minuto se registra el número de presiones, de reforzadores y la fuerza S; son los datos de la gráfica de tasa y los que se exportarán a CSV.
- Limitaciones: el modelo no produce todavía el efecto del reforzamiento parcial en la extinción (PREE) con su tamaño real, la recuperación espontánea ni la renovación; están previstos en las entregas de extinción y motivación.

## Tiempos de sesión (`src/engine/templates.ts`)

| Parámetro | Por defecto en las plantillas | Justificación |
|---|---|---|
| Duración del EC | 10 s | Orden de magnitud habitual en supresión condicionada con ratas (Bouton, pp. 86-87). |
| Duración del EI | 0.5 s | Choque breve típico en condicionamiento de miedo. |
| Intervalo entre ensayos | 120 s de media, uniforme ±50 % (60 s en contingencia) | Intervalos de minutos son habituales con ratas; la variabilidad evita que el momento del ensayo sea predecible (Bouton, pp. 92-93). |
| Paso de simulación | 50 ms | Ver `docs/decisiones-de-diseno.md`. |
