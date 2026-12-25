# Parámetros del modelo y sus fuentes

Cada parámetro del motor se documenta aquí con su significado, su valor por defecto y la fuente que lo justifica. Referencia principal: Bouton, M. E. (2016). *Learning and Behavior* (2.ª ed.). Sinauer.

## Variabilidad de la respuesta (`src/engine/steady.ts`)

Es la misma rata y la misma paloma en todos los experimentos. Los modelos de aprendizaje dan una probabilidad o una tasa, y esta capa la convierte en respuestas. Antes cada respuesta era un sorteo independiente, y un solo animal variaba mucho más que las curvas del libro, que son medias de grupo. Ahora el promedio es el mismo, pero la dispersión es moderada: ni datos perfectos ni datos erráticos.

| Parámetro | Valor | Efecto | Justificación |
|---|---|---|---|
| `PACE_SHAPE` | 4 | presiones, picotazos y lametones llevan un ritmo; el conteo varía la mitad que con sorteos independientes | Una respuesta ocupa tiempo y no puede seguir de inmediato a otra. Ilustrativo. |
| `THRESHOLD_CYCLE` | 8 ensayos | el umbral para responder recorre todo su rango cada 8 ensayos | Evita rachas largas por azar. El inicio del ciclo es aleatorio para que no coincida con los bloques. Ilustrativo. |
| `REACTIVITY_SD` | 0.12 | la reactividad del animal sube y baja alrededor de su media | Mantiene diferencias entre ratas y entre momentos. Solo en habituación. Ilustrativo. |
| `REACTIVITY_TRIALS` | 10 ensayos | duración de esas subidas y bajadas | Ilustrativo. |

`test/steady.test.ts` comprueba que la media no cambia y que la dispersión baja sin desaparecer. `test/bookFigures.test.ts` compara los resultados con los valores leídos en las figuras.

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
- **Validez relativa** (Wagner et al., 1968; Bouton, pp. 106-108): con saliencias iguales, RW da V(X) = 1/3 en el grupo correlacionado sea cual sea β, porque X cambia en cada ensayo lo mismo que A y B juntos. En el no correlacionado, V(X) = (2/3)·β+/(β+ + β−). El efecto aparece solo si los ensayos reforzados enseñan más que los no reforzados (β+ = 0.5 > β− = 0.1), el supuesto habitual de Rescorla y Wagner (1972); por eso la plantilla usa esos valores (y α = 0.2 para los tres estímulos).
- **Umbral de la respuesta** (`crThreshold`): en validez relativa la respuesta aparece con probabilidad Φ((ΣV − 0.46)/0.11), ajustada al 22 y 81 % de ensayos con respuesta de la fig. 3.17B. Rescorla y Wagner (1972) solo suponen que la respuesta crece con V, no que sea proporcional.
- **Preexposición al EI y controles** usan el contexto como estímulo (α = 0.2): los choques solos condicionan la caja, que después bloquea al tono o lo vuelve inhibidor si el tono anuncia la ausencia del choque. El modelo no tiene sensibilización no asociativa.
- **Desbloqueo**: el choque débil (1 mA) se representa con λ = 1 y el fuerte (4 mA) con λ = 1.8. Se mide con la razón de supresión, con los tres grupos de la fig. 3.16.
- **Limitaciones conocidas** (Bouton, pp. 128-129): RW predice que presentar solo un inhibidor lo extingue (no ocurre en los datos), no predice la inhibición latente y no explica todos los resultados de bloqueo de Mackintosh y Turner (1971). Hay una prueba automatizada que documenta la primera limitación. Los modelos de atención (Mackintosh, Pearce-Hall) se añadirán en una entrega posterior.
- RW es un modelo **por ensayo**: el motor presenta los estímulos en tiempo real, pero la actualización ocurre al final de cada ensayo. La duración del EC, el intervalo de huella y el intervalo entre ensayos todavía **no** cambian el aprendizaje; eso requiere un modelo temporal (Bouton, pp. 144-148, SOP).

## Extinción dependiente del contexto (`src/engine/associativeModel.ts`)

Modelo de recuperación (*retrieval*) de Bouton (2016, cap. 5, pp. 166-172, fig. 5.6). Se activa por protocolo con `extinction: { model: 'retrieval', ... }`; sin ese campo se usa Rescorla-Wagner, donde la extinción borra.

| Parámetro | Valor | Significado | Fuente / justificación |
|---|---|---|---|
| Excitación E | aprende con el error de RW solo en ensayos con EI | aprendizaje original; vale en cualquier caja | p. 167: la excitación se transfiere entre contextos |
| Inhibición I | aprende con el error negativo, ligada a la caja y al día | memoria de extinción | p. 168 y fig. 5.6 |
| `contextSimilarity` | 0.5 | parte de I que se recupera en otra caja | ajustado a la fig. 5.5B: la supresión vuelve en la caja A (razón cerca de 0.1 a 0.2), pero menos que en el grupo sin extinción (0.05) |
| `forgettingDays` | 14 días | constante de tiempo de la pérdida de recuperación de I: exp(−días/14) | ilustrativo: recuperación parcial a la semana (pp. 169-171) |
| Contexto (caja) | RW, con piso en 0 | la caja se condiciona con choques pero no se vuelve inhibidora | p. 168 (la caja de extinción no pasa las pruebas de inhibición) |

- Respuesta = E − I recuperada + V(caja). En ensayos con EI y error positivo, E sube y la I que se está recuperando baja (readquisición rápida). Un inhibidor presentado solo no cambia (a diferencia de RW, p. 128).
- Durante la adquisición y la extinción en una misma caja, el modelo da los mismos valores que RW (hay una prueba automática que lo comprueba).

## Modelos de atención (`AttentionModel` en `src/engine/associativeModel.ts`)

Se activan por protocolo con `attention: { model, rate }` (Bouton, 2016, cap. 4, pp. 128-134).

| Modelo | Regla | Parámetro | Valor | Notas |
|---|---|---|---|---|
| Pearce-Hall | ΔV = S·α·β·(λ − ΣV); después α ← γ·\|λ − ΣV\| + (1 − γ)·α | γ (`rate`) | 0.2 | forma híbrida de Pearce, Kaye y Hall (1982). S = saliencia fija del estímulo (su α en el protocolo); α empieza en 1 para un estímulo nuevo. Con γ = 0.2, los choques débiles de la fig. 4.8 dejan α lo bastante baja para que el condicionamiento con el choque fuerte se retrase varios ensayos. |
| Mackintosh | ΔV = α·β·(λ − ΣV); α sube hacia 1 si el estímulo predice mejor que los demás presentes (\|λ − V_A\| < \|λ − V_resto\|) y baja hacia 0.05 si no (empates incluidos) | θ (`rate`) | 0.2 | Mackintosh (1975) usaba el error de cada estímulo (λ − V_A); aquí se usa el error común de RW, como los modelos híbridos posteriores, para que la única diferencia entre los modelos comparados sea la atención. Con el error individual, la luz redundante de Mackintosh y Turner aprende mucho en sus primeros ensayos y el efecto casi desaparece. |

- Los valores son ilustrativos: reproducen la dirección de los resultados de las figuras 4.7 y 4.8, no su escala.
- No se combinan con el modelo de extinción de Bouton (el protocolo elige uno).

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
| `fearGain` | Convierte ΣV en probabilidad de congelarse | 2 | Con 2, la razón baja de 0.43 a 0.13 entre los dos primeros bloques de 2 ensayos y llega casi a 0 después, como en la fig. 3.6B. Con 1 la caída era demasiado lenta. |
| Tramo de congelamiento | Cada cuánto se vuelve a sortear si la rata está congelada | 1 s | El congelamiento se observa en episodios; Bouton (p. 87) señala que la rata deja de presionar porque el EC provoca congelamiento (Bouton y Bolles, 1980). El sorteo se repite también al encenderse o apagarse un estímulo. |
| Duración del EC | — | 60 s | El libro da 30 s a 3 min (p. 87). |
| Intervalo entre ensayos | — | 240 s de media, uniforme ±50 % | Siempre mayor que el EC, de modo que el período pre-EC (de igual duración que el EC) cae dentro del intervalo. |
| `α` del EC (`CER_ALPHA`) | — | 0.4 | Es la misma rata en todos los experimentos de supresión: α = 0.4, β con choque 0.5 y β sin choque 0.3 (la extinción es más lenta que la adquisición, fig. 5.5). |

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
| `extinctionRate` (aN) | Debilitamiento por cada respuesta no reforzada cuando el reforzador ya está atrasado | 0.007 | Con 40 presiones por minuto, la tasa cae a menos de un tercio en unos 30-40 minutos de extinción (fig. 2.14A muestra la caída a lo largo de sesiones) y permite que la discriminación luz/oscuridad supere 0.8 en una sesión. |
| Criterio de "atrasado" | El reforzador cuenta como omitido tras 3 veces el intervalo esperado (IRI); 5 veces en programas variables (IV, RV). En IV el IRI esperado nunca baja de la media programada | 3 × IRI; 5 × máx(IRI, media) en IV; 5 × IRI en RV | Con 3 ×, en un IV 30 s una rata bien entrenada veía un intervalo "atrasado" cada pocos minutos y perdía fuerza sin motivo: en el contraste de Crespi, el grupo que siempre recibía 1 bolita bajaba su tasa sin ningún cambio. Con 5 ×, intervalos de Fleshler-Hoffman (como máximo 3.5 × la media) y la media programada como piso del IRI esperado (que baja tras varios intervalos cortos seguidos), eso ya no ocurre con ninguna semilla. En extinción real (programa EXT) se sigue usando 3 ×, así que el atraso se detecta pronto (auditoría de diciembre de 2026). |
| IRI esperado | Intervalo entre reforzadores que la rata espera | Se aprende: media móvil (peso 0.2) de los intervalos observados | Al empezar se usa el intervalo nominal del primer programa. |
| `frustrationGain` | Aumento máximo de la tasa cuando falta el reforzador esperado | 0.9 (+90 %) | Frustración de Amsel (Bouton, pp. 380-382): la omisión de una recompensa esperada activa la conducta. Produce el estallido inicial de la extinción, que se apaga a medida que baja S. Empieza a la mitad del criterio de atraso (1.5 × IRI, o 2.5 × en IV y RV). Con 0.6 el estallido apenas superaba la tasa del entrenamiento una vez corregido el criterio de atraso. |
| `pausePerResponseS` | Pausa posrefuerzo en RF por cada respuesta exigida | 0.25 s | Bouton (p. 258): las pausas aparecen y crecen a medida que el programa se hace más exigente. Variabilidad lognormal (σ = 0.4). En RV la pausa es breve (exponencial de 1 s de media). |
| `timingCv` | Variabilidad de la estimación del intervalo en IF | 0.2 | Temporización escalar (cap. 8, pp. 336-340): el error es proporcional al intervalo. |
| Festón en IF | Factor temporal = min(1.5, 1.5 · (t / T̂)²) | — | Bouton (p. 259): pocas respuestas tras el reforzador y aceleración al acercarse el final del intervalo. |
| `eatDurationS` | Tiempo comiendo cada bolita | 3 s | Valor ilustrativo; limita la tasa máxima en RFC. |
| `stimulusGeneralization` | En programas múltiples, fracción de cada cambio de fuerza en un estímulo que se generaliza a los demás | 0.1 | Generalización de estímulos (cap. 8, pp. 305-309). Con 0 la discriminación sería inmediata; con 1, imposible. |

### Programas múltiples y estímulos discriminativos

Cada condición de estímulo (por ejemplo, luz encendida y luz apagada) tiene su propia fuerza S, su intervalo esperado y su tiempo acumulado sin reforzamiento. El tiempo sin reforzamiento solo corre mientras está presente esa condición, de modo que en la oscuridad (extinción) el reforzador se vuelve "atrasado" y las presiones allí se extinguen, mientras que con la luz siguen reforzadas. Parte de cada cambio se generaliza a la otra condición. Resultado: la rata limita las presiones a los períodos con luz (Bouton, pp. 252-254, fig. 7.5). El índice de discriminación es presiones con luz / (con luz + sin luz).

### Notas

- En IV, los intervalos siguen la progresión de Fleshler y Hoffman (1962) con 12 intervalos, la forma estándar de programar un IV en el laboratorio: la probabilidad de reforzamiento es casi constante en el tiempo, como con intervalos exponenciales, pero el intervalo más largo es 3.5 veces la media (las ratas de la sesión de elección concurrente siguen con intervalos exponenciales). En IF y RF el temporizador o el contador empiezan cuando la rata termina de comer (en IF, desde la entrega del reforzador).
- La extinción mantiene la clase de tasa (razón o intervalo) del último programa reforzado.
- Cada minuto se registra el número de presiones, de reforzadores y la fuerza S; son los datos de la gráfica de tasa y los que se exportarán a CSV.
- Limitaciones: el modelo no produce todavía el efecto del reforzamiento parcial en la extinción (PREE) con su tamaño real, la recuperación espontánea ni la renovación; están previstos en las entregas de extinción y motivación.

## Motivación (`src/engine/operantSession.ts`, entrega 10)

Por fase: `drive` (hambre, 1 = privación habitual), `magnitude` (bolitas por reforzador, 1 por defecto) y `delayS` (demora en segundos, 0 por defecto). Parámetros globales nuevos, con valores por defecto para los protocolos guardados antes:

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| Hambre (`drive`) | 1; 0.4 ≈ 3 h sin comer | multiplica la tasa (D × H) y divide la tasa de extinción | Hull; Perin (1942), fig. 9.1 (pp. 364-366). El efecto sobre la extinción es ilustrativo: reproduce la dirección de la figura. |
| Magnitud | 1 bolita | el aprendizaje por reforzador se multiplica por √magnitud | fig. 2.17 (pp. 69-70): reforzadores mayores, aprendizaje más rápido |
| `incentiveRate` | 0.1 | la expectativa de incentivo I sigue al tamaño recibido: I += 0.1·(m − I); la tasa se multiplica por 2I/(I + 1) | Crespi (1942), fig. 9.8 |
| `contrastGain` | 1 | si m < I, la tasa se multiplica por 1 − (I − m)/I hasta el siguiente reforzador | contraste sucesivo negativo (pp. 376-378, fig. 9.8-9.9). Con estos valores, tras pasar de 4 a 1 bolita la tasa queda debajo del grupo de 1 bolita unos 10 minutos con IV 30 s. |
| `delayDiscount` | 0.3 por s | el aprendizaje por reforzador se multiplica por 1/(1 + 0.3·demora) | descuento hiperbólico (Mazur); fig. 2.15A (pp. 66-68): unos segundos de demora ya dañan mucho el aprendizaje |
| Extinción tras reforzamiento continuo | × (1 + 3·p) | p = proporción de respuestas reforzadas en el entrenamiento (1 en RFC, 1/n en RV n, ≈ 0.05 en IV 30 s) | efecto del reforzamiento parcial (pp. 384-387, fig. 9.13): tras RFC, la falta de comida es nueva y la extinción es rápida (idea de Amsel y Capaldi). `extinctionRate` queda calibrada para el reforzamiento intermitente, como antes. |

## Elección entre dos palancas (`src/engine/choiceSession.ts`, entrega 11)

Cada palanca tiene su propio programa, que avanza por separado (un IV sigue armándose aunque la rata esté en la otra palanca). La tasa total de presiones sigue la ley del efecto como en una sola palanca; lo nuevo es a qué palanca va cada presión.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `sensitivity` (s) | 0.85 | P(izq.) = Rᵢ^s / (Rᵢ^s + R_d^s), con R los reforzadores obtenidos en cada palanca | ley de igualación generalizada (Baum, 1974); s < 1 da la ligera subigualación típica de las ratas (pp. 262-263). Con s = 1 es la igualación estricta de Herrnstein (1961), fig. 7.9. |
| `memoryS` | 600 s | los reforzadores obtenidos se olvidan con exp(−t/600 s) | la preferencia sigue a los reforzadores de los últimos ~10 min; ajustado para que se estabilice en unos 20 min de sesión |
| Ráfagas (`BOUT_STAY`) | 0.8 | cada presión sigue en la misma palanca con probabilidad 0.8 (ráfagas de 5 presiones en promedio) | las ratas alternan en visitas, no presión por presión; sin ráfagas la demora de cambio impedía cobrar en la palanca pobre y la preferencia se volvía exclusiva |
| Mínimo por lado (`MIN_SIDE_P`) | 0.05 | la rata nunca deja de probar una palanca | muestreo; evita que una palanca con poca historia quede sin presiones para siempre |
| Demora de cambio (COD) | 2 s | tras cambiar de palanca, la primera presión que llega antes de 2 s no se refuerza | Herrnstein (1961) usó una COD de 1.5 s; impide que alternar por alternar se refuerce. En este modelo su efecto sobre la preferencia es pequeño. |

Resultados de calibración (varias semillas, minutos 20-60): IV 20/180 s, presiones 0.86-0.96 en la izquierda frente a reforzadores 0.94-0.98; IV 60/60 s, 0.52-0.65 frente a 0.43-0.63; RV 20/40, 0.81-0.88 (la preferencia por la razón más rica es más extrema que con IV 20/40 s, 0.64-0.77). Con RV 20/40 la preferencia sigue creciendo pasada la primera hora, así que la plantilla `eleccion-razon` dura 2 h: en los últimos 30 min la rata presiona la izquierda un 93 % en promedio (mínimo 78 % en 40 semillas), frente a un 68 % con IV 20/40 s (auditoría de diciembre de 2026).

## Moldeamiento por aproximaciones sucesivas (`src/engine/shapingSession.ts`)

La conducta de la rata es una sucesión de episodios breves (media 2 s + 0.5 s). Cada episodio pertenece a una clase de una escala de aproximaciones a la presión de palanca: lejos · cerca · olfatea la palanca · se yergue frente a ella · está sobre la palanca y la toca · la presiona (Bouton, pp. 52-53: primero "cerca de la palanca", luego "sobre la palanca", y la presión aparece "accidentalmente").

| Parámetro | Significado | Por defecto | Fuente y justificación |
|---|---|---|---|
| `initialWeights` | Fuerza inicial de cada clase (nivel operante) | 6, 3, 1.5, 0.6, 0.2, 0.05 | Al empezar, la rata pasa la mayor parte del tiempo lejos de la palanca y casi nunca la presiona (curva 1 de la fig. 2.7). |
| `learningRate` | Fuerza que gana la clase reforzada | 1.2 | Ley del efecto. Con el ayudante automático, la rata presiona con regularidad en 5-10 minutos, como en una práctica de laboratorio. |
| `inductionUp` / `inductionDown` | Fracción de esa ganancia que pasa a la clase siguiente / anterior | 0.5 / 0.3 | "Inducción": la respuesta reforzada se generaliza a valores vecinos (p. 53). Más hacia adelante que hacia atrás, para que el reforzamiento de una aproximación haga más probable la siguiente. |
| `extinctionRate` | Retorno de cada clase hacia su fuerza inicial en cada episodio | 0.01 | Las conductas que dejan de reforzarse se "extinguen" (p. 53). |
| `graceS` | Una bolita dada hasta 1 s después de que termina una conducta más cercana aún la refuerza | 1 s | La demora del reforzador debilita el aprendizaje (cap. 2, pp. 66-68); más allá de 1 s se refuerza lo que la rata esté haciendo en ese momento. |
| `autoCrfShare` | Cuando las presiones llegan a esta proporción de la conducta, la palanca entrega comida sola (RFC) | 15 % | En el libro, cuando la rata empieza a presionar, "las bolitas se entregan automáticamente" (p. 53). |
| Ayudante automático | Refuerza la clase exigida o una más cercana y sube la exigencia cada 4 bolitas | 4 | Criterio cambiante típico del moldeamiento: se exige una aproximación nueva cuando la anterior ya es frecuente. |

## Hipérbola de Herrnstein y reforzamiento condicionado (`src/engine/operantSession.ts`, entrega 12)

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `extraneousReinforcersPerMin` (Re) | 0.5 por min (30 por hora) | en programas de intervalo, la tasa se multiplica por (1 + Re)·R/(R + Re), donde R son los reforzadores por minuto que la rata espera en esa condición. Vale 1 con R = 1 por min (IV 60 s), donde se calibró `intervalRatePerMin`, así que k = 40 × 1.5 = 60 presiones/min | Herrnstein (1970), fig. 7.11 (pp. 264-266). Los valores de Re en ratas varían mucho entre estudios (de Villiers y Herrnstein, 1976). Con 30/h, una rata en IV 240 s presiona a la mitad de la tasa que una en IV 10 s. No se aplica a los programas de razón, cuya tasa ya depende de la propia respuesta. |
| Valor condicionado de un estímulo | aprendizaje 0.2 | con cada bolita, el valor del estímulo presente sube hacia 1. Al pasar al siguiente eslabón de una cadena, el valor del estímulo del eslabón anterior se acerca a 0.7 × el valor del nuevo. Un componente de un programa múltiple que termina sin comida pierde un 20 % de su valor. | El valor de un reforzador condicionado viene de su relación pavloviana con la comida (Williams, 1994; pp. 254-255). La regla es la de diferencias temporales: cada señal toma el valor de la que le sigue. |
| Descuento por eslabón | 0.7 | cuanto más lejos de la comida está una señal, menos vale | Ajustado para que, en una cadena de tres eslabones IV 20 s, el primer eslabón quede claramente por debajo del de un tándem equivalente, como en los datos de cadenas (Gollub, 1977). |
| Efecto del valor en una cadena | × valor del estímulo presente | en un programa encadenado, la tasa se multiplica por el valor condicionado de la señal que la rata ve. Completar un eslabón refuerza su respuesta (ley del efecto) en proporción al valor de la señal siguiente. | Doble función de la señal: refuerza la respuesta anterior y marca la ocasión para la siguiente (fig. 7.6). En un tándem nada distingue los eslabones, así que todos comparten un mismo valor. |
| Valor del clic del comedero | 0.8 | con `delayCue`, el aprendizaje por una bolita demorada vale max(1/(1 + 0.3·demora), 0.8) en vez de solo el término con demora | El clic se emparejó con la comida al enseñar a la rata a comer del comedero (p. 255). Los reforzadores condicionados salvan las demoras (Spence, 1947; Williams, 1994). Con 8 s de demora, la rata con clic aprende casi como la que no tiene demora. |

Desde esta entrega, la fuerza de la respuesta, el intervalo esperado entre reforzadores y el valor condicionado se guardan **por estímulo** (luz, tono o ninguno) y no por la posición del componente. Así, lo aprendido con la luz en un programa múltiple sigue con la luz en una cadena posterior.

## Impulsividad y autocontrol (`src/engine/delayChoiceSession.ts`, entrega 13)

Ensayos discretos: intervalo entre ensayos de 20 s, salen las palancas, la rata elige (latencia media de 2 s), espera la demora de la opción elegida y come (1.5 s por bolita). Cada bloque empieza con 4 ensayos forzados que alternan las palancas, como en Green et al. (1981).

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `delayDiscount` (k) | 1 por s | valor de una recompensa de m bolitas a D s de la elección: V = m/(1 + k·D) | descuento hiperbólico (Mazur, 1987; fig. 7.12, pp. 266-267). Los valores de k para comida en ratas y palomas son del orden de 0.1 a 1 por s. Con 2 bolitas frente a 3 bolitas 4 s después, el cruce de preferencias está a unos 7 s de la recompensa pequeña. |
| `sensitivity` (s) | 4 | P(grande) = V_g^s/(V_p^s + V_g^s) | regla de igualación afinada: con s = 1 las preferencias quedarían cerca del 50 %. Con 4, la rata pasa de casi nunca elegir la grande a elegirla en unos dos tercios de los ensayos, el rango de la fig. 7.14. |
| `valueLearningRate` | 0.3 | Q ← Q + 0.3·(V − Q); la primera recompensa de cada bloque fija Q directamente | la rata aprende el valor de cada palanca por experiencia, no por cálculo |

## Economía cerrada y curvas de demanda (`src/engine/operantSession.ts`, entrega 14)

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `satiation` (por fase) | 60 bolitas en la plantilla | hambre efectiva = hambre de la fase × max(0.005, 1 − bolitas comidas en la fase / saciedad). Cada fase es un día: al empezar la siguiente, la rata vuelve a tener hambre. | En una economía cerrada, el consumo a precio bajo queda limitado por la saciedad (Q0 de la demanda; Hursh, 1980). El valor es ilustrativo, unas 60 bolitas de 45 mg en una sesión. |
| Pausa en RF según el deseo | pausa ÷ hambre efectiva | con poca hambre (saciada, o un reforzador de lujo), la pausa posrefuerzo crece y el consumo cae antes al subir el precio | Elasticidad de la demanda (fig. 7.15): las necesidades son inelásticas y los lujos elásticos (Hursh y Natelson, 1981). Con hambre 1 frente a 0.3, el consumo de RF 1 a RF 30 conserva más del 60 % en la comida y menos del 50 % en el lujo, con varias semillas. |

## Modelo SOP de Wagner (`src/engine/sopModel.ts`, entrega 15)

Versión determinista de campo medio: para cada estímulo se sigue la proporción de elementos en A1 y en A2 con pasos de 0.05 s. El paso por el ensayo usa los tiempos reales de EC y EI. Entre ensayos, los primeros 30 s se integran (las huellas siguen aprendiendo mientras decaen) y el resto se calcula con la solución exacta del decaimiento.

| Parámetro | Valor | Fuente / justificación |
|---|---|---|
| EC: I → A1 | 1 × α por s | La saliencia α del estímulo fija la rapidez con que entra en A1. |
| EC: A1 → A2, A2 → I | 0.1 y 0.02 por s | A1 dura unos 10 s y A2 unos 50 s. Con esto, una huella de 10 s deja parte del EC en A1 y una de 30 s poco (fig. 2.16A y 4.15B). |
| EI: I → A1 | 6 por s | Un choque intenso entra en A1 casi de inmediato. |
| EI: A1 → A2, A2 → I | 1 y 0.05 por s | El EI es breve: su A1 dura cerca de 1 s y su A2 unos 20 s. Eso permite la inhibición en el condicionamiento hacia atrás con 10 s de separación (p. 147). |
| Recuperación del EI | 3 × Σ max(0, V)·A1(EC) por s | Un EC asociado lleva el EI a A2. Un EI esperado no puede llegar a A1, lo que da la asíntota y el bloqueo (p. 145). |
| Aprendizaje L+ y L− | 1.5 y 0.003 por s de activación conjunta (con β = 0.5) | ΔV+ = L+·A1(EC)·A1(EI)·(1 − V+) y ΔV− = L−·A1(EC)·A2(EI)·(1 − V−). Wagner (1981) también usa L− mucho menor que L+. Con una L− mayor, la inhibición posterior a cada EI borraba el aprendizaje excitatorio. El tope (1 − V) es una simplificación para que V quede entre −1 y 1. |
| Respuesta al EC | V × proporción de elementos del EC inactivos (I) al empezar el EC | Solo los elementos inactivos pueden pasar a A1 y traer el recuerdo del EI. Un EC presentado poco antes sigue en parte en A2 y provoca menos respuesta: es la preparación autogenerada (pp. 138-140, fig. 4.11). Con intervalos de 2 minutos o más el efecto es de menos del 5 %. |
| Preparación (`prime`) | el EC de preparación, solo, 60 s antes de cada ensayo; 18 min entre ensayos | Sunsay, Stetson y Bouton (2004), fig. 4.11. |

Limitaciones conocidas, por eso esas filas siguen pendientes en la hoja de ruta:
- Con estos parámetros, SOP da un condicionamiento simultáneo más fuerte que el de demora.
- No reproduce de forma fiable la ventaja de los ensayos espaciados.
- No incluye el contexto como estímulo.

## Castigo (`src/engine/punishment.ts`, entrega 16)

Un choque en la rejilla sigue a algunas presiones (programa de castigo RFC, RF, RV, IF o IV, aparte del programa de comida). Se aprenden dos cosas a la vez, como mostraron Bolles et al. (1980; Bouton, pp. 442-445):
- **E-C (pavloviano)**: la caja anuncia choques. El miedo a la caja F crece con cada choque como una asociación de Rescorla-Wagner y se apaga con el tiempo sin choques. El miedo hace que la rata se congele, y congelada no presiona ninguna palanca.
- **R-C (instrumental)**: la respuesta castigada se asocia con el choque. P crece con cada choque, más despacio y solo para esa respuesta. Multiplica su tasa por exp(−gP·P).

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `CONTEXT_FEAR_RATE` (aF) | 0.05 por choque | F += aF·(λ − F − d·P), con F ≥ 0 | Lo E-C aparece primero en la conducta (Bolles et al., 1980, figs. 10.14-10.15). El término d·P (`RESPONSE_COMPETITION` = 1) es competencia: cuando la propia respuesta ya anuncia el choque, la caja deja de sorprender y pierde miedo. Por eso la palanca no castigada se recupera y un castigo demorado (d pequeña) da más miedo general. |
| `CONTEXT_FEAR_DECAY_S` | 600 s | F se extingue con constante de 10 min mientras no hay choques | Extinción del miedo al contexto. Permite que la palanca no castigada se recupere cuando los choques se vuelven raros. |
| `FEAR_FREEZE_GAIN` (gF) | 1.5 | fracción de tiempo congelada = 1 − exp(−gF·F), en episodios de 2 s de media | Supresión condicionada por congelamiento (cap. 3, pp. 86-87). |
| `PUNISH_RATE` (aP) | 0.03 por choque | P += aP·d·(λ − P) | Más lento que E-C, como en Bolles et al. (1980). |
| `PUNISH_EXTINCTION` | 0.004 por presión no castigada | P × (1 − 0.004) | La conducta se recupera cuando el castigo termina. Con RV 10, el equilibrio de P depende del cociente entre aprendizaje y extinción y no de la tasa de presiones. |
| `PUNISH_DELAY_DISCOUNT` (k) | 1 por s | d = 1/(1 + k·demora) | Un choque demorado suprime menos (Church, 1969; fig. 2.15B). El miedo a la caja no se descuenta, porque el choque ocurre en la caja de todos modos. |
| `PUNISH_GAIN` (gP) | 3 | tasa de la respuesta × exp(−gP·P) | Con λ = 1 y castigo inmediato en RV 10, la razón de supresión baja a cerca de 0.15 (fig. 2.15B y 2.17B, valores aproximados). |
| Intensidad (λ del choque) | 0.04, 0.2, 1 y 3 para 0.1, 0.3, 0.5 y 2 mA; 0.8 en la plantilla de demora | λ de E-C y R-C | Correspondencia ilustrativa con Camp, Raymond y Church (1967; fig. 2.17B): a más intensidad, más supresión. |
| `SHOCK_S` | 0.5 s | duración del choque | Choque breve típico. |

Notas:
- El castigo usa su propia secuencia aleatoria, derivada de la semilla. Así, los protocolos sin castigo producen exactamente los mismos resultados que antes.
- En las plantillas, el programa de castigo es RV 10, como el "uno de cada diez" de Bolles et al. (1980). Church (1969) y Camp et al. (1967) usaron otros programas; las curvas se comparan solo en su forma.
- En la sesión de elección, el valor de cada palanca (los reforzadores obtenidos elevados a la sensibilidad s) se multiplica por exp(−gP·P) de esa palanca. En Bolles et al. (1980, fig. 10.14) las dos respuestas eran empujar y tirar de la misma palanca; aquí son dos palancas, más parecido a la fig. 10.15.
- No se modela la adaptación a un choque suave, que puede recuperar la conducta mientras el castigo sigue (Azrin, 1960). Tampoco se modela la renovación del castigo en otro contexto (Bouton y Schepers, 2015).

## Evitación, escape y desamparo aprendido (`src/engine/avoidanceSession.ts`, entrega 17)

Un tipo de sesión propio (`kind: "aversive"`) con cinco procedimientos por fase: evitación señalada, evitación de Sidman, choques escapables, choques inescapables y tiempo sin choques. El modelo sigue la teoría de los dos factores de Mowrer (Bouton, pp. 412-418) y añade la controlabilidad (pp. 431-436).

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `fearLearningRate` | 0.25 por choque | el aviso (y el reloj de Sidman) gana miedo: V += 0.25·(1 − V) | Factor 1: condicionamiento pavloviano del aviso (fig. 10.2). |
| `fearExtinctionRate` | 0.05 por evitación | el aviso que termina sin choque pierde miedo | Con la evitación ya establecida, el miedo al aviso baja (Kamin et al., 1963; fig. 10.3). |
| `avoidanceLearningRate` | 0.15 × miedo eliminado | la presión que apaga el aviso o reinicia el reloj se refuerza en proporción al miedo que quita | Factor 2: refuerzo por reducción del miedo (pp. 413-414). |
| Descuento del fin demorado del aviso | 1/(1 + 0.6·s) | si el tono sigue 10 s tras la presión, el refuerzo es 7 veces menor | Mowrer y Lamoureaux (1942): apagar el aviso enseguida produce mejor evitación. |
| `escapeLearningRate` | 0.004 por escape | apagar el choque refuerza poco | Ilustrativo. Con un valor mayor, el escape por sí solo llevaba a evitar, y la diferencia de Mowrer y Lamoureaux desaparecía. |
| `freezeGain` | 1.6 | fracción de tiempo congelada = 1 − exp(−1.6·miedo) | El congelamiento es una reacción de defensa propia de la especie (Bolles, 1970) que compite con la presión. Por eso la evitación con palanca es lenta e incompleta (p. 420). |
| `pressRatePerMin`, `shockActivity` | 40 por min; 0.1 | durante el choque, la rata presiona por azar a 4 por min, y más a medida que aprende | Una rata ingenua suele escapar en los 30 s que dura el choque como máximo. |
| Miedo al reloj de Sidman | V·exp(−s hasta el choque / 5 s) | el miedo crece a medida que se acerca el siguiente choque. Presionar refuerza si aleja el choque y castiga si lo acerca (R-C < C-C) | Anger (1963): el tiempo desde la última respuesta funciona como señal (p. 417). |
| Control percibido C | (escapes + 2) / (escapes + finales sin respuesta + 4) | multiplica la actividad y el aprendizaje durante el choque por max(0.3, min(1, 2C)) | Desamparo aprendido: déficit motivacional y cognitivo (Seligman y Maier, 1967). Los conteos no se olvidan, y por eso el control previo protege (inmunización, p. 432). |
| Miedo a la caja | 0.1 por choque; se apaga en 10 min sin choques | se suma al miedo del aviso; empieza en 0 al cambiar de caja | Condicionamiento del contexto. |
| Duración de los choques inescapables | 5 s de media (exponencial) | iguala aproximadamente la latencia media de escape de la rata escapable | Simplificación del acoplamiento: en el original, cada animal acoplado recibía exactamente los choques de su pareja. |

### Respuestas, estímulos pavlovianos y congelamiento (caps. 9 y 10)

La respuesta de evitación puede ser presionar la palanca, cruzar la valla de una caja de dos compartimentos o girar una rueda de actividad (`params.response`). Cada respuesta trae sus propios parámetros (`AVOIDANCE_RESPONSE_PARAMS`), ajustados para reproducir la forma de la fig. 10.5 (Bolles, Stokes y Younger, 1966; Bolles, 1972a).

| Parámetro | Palanca | Caja | Rueda | Efecto | Fuente / justificación |
|---|---|---|---|---|---|
| `initialStrength` | 0.02 | 0.05 | 0.25 | probabilidad inicial de responder durante el aviso | Correr en la rueda se parece a huir, una RDPE; cruzar cuesta más (p. 420). |
| `freezeGain` | 1.6 | 0.8 | 0.4 | congelamiento por el miedo, que compite con la respuesta | La rueda no compite con huir; la palanca sí compite con congelarse. |
| `avoidanceLearningRate` | 0.15 | 0.12 | 0.04 | refuerzo por apagar el aviso | En la caja, apagar el aviso importa mucho; en la rueda, poco (fig. 10.5). |
| `omissionRate` | — | 0.03 | 0.3 | refuerzo por evitar el choque, aparte del aviso | En la rueda, evitar el choque pesa mucho aunque el aviso siga (85 y 75 %). |
| `unavoidablePunishRate` | — | 0.3 | 0.3 | si la respuesta no evita, el choque que llega igual castiga la respuesta en proporción al miedo | Sin esto, los grupos que no evitan responderían casi tanto como los que sí. |
| Aviso que sigue y choque inevitable | | | | apagar el choque no refuerza la respuesta del aviso | Ilustrativo: así los grupos que ni apagan ni evitan quedan en 9 y 26 %. |

Con 5-6 semillas: caja 71, 50, 31 y 12 % (libro 70, 40, 31 y 9); rueda 84, 85, 37 y 23 % (libro 85, 75, 38 y 26). La mayor diferencia es la rueda con solo evitar: 85 % frente a 75 %.

Para la transferencia de Rescorla y LoLordo (1965; fig. 9.15) hay dos procedimientos de fase más: `pavlovian` (sin respuesta posible: tono y luz, solos o juntos, con choque o sin él) y `transfer` (evitación de Sidman con pruebas de 30 s de tono o luz). Cada estímulo tiene su miedo según Rescorla-Wagner, con la misma `fearLearningRate`, y el miedo del compuesto es la suma, de modo que la luz del compuesto sin choque se vuelve negativa (inhibidor). Ese miedo se suma al del reloj de Sidman y aumenta o reduce la tasa de respuesta. Con 3 semillas: línea base 5.6, EC+ 10.3 y EC− 2.1 cruces por minuto (libro, perros: 15, 26 y 4). Sin los ensayos del compuesto, la luz queda en 5.8, como la línea base.

Para Bolles y Riley (1973; fig. 10.8) hay `freeze-avoid` (congelarse aplaza el choque `rsS` y moverse lo trae cada `ssS`) y `freeze-punish` (tras `rsS` congelada llega un choque, y otro cada `ssS` mientras siga quieta). Cada choque provoca una ráfaga de actividad (exponencial, media `FREEZE_BURST_S` = 10 s) y después congelamiento de 0.6 a 1.4 × `FREEZE_ELICITED_S` = 15 min (fig. 10.8B). El congelamiento no depende de sus consecuencias. Resultado: el grupo que evita queda cerca del 95-100 % y el castigado, cerca del 60 %, como en la fig. 10.8A.

Notas:
- En los demás experimentos, las cajas de dos compartimentos, la rueda y los perros de los originales se reemplazan por la palanca y la rata. Las comparaciones son de forma, no de valores.
- Por simplicidad, no se modelan el sistema de conducta defensiva completo (Bolles y Fanselow), las señales de seguridad ni la teoría cognitiva de la evitación.

## Acciones y hábitos (`src/engine/habit.ts`, entrega 18)

La respuesta operante tiene dos fuentes (Bouton, pp. 446-461). Una es la **acción dirigida a una meta**, que depende de la asociación R-C y de lo que el resultado vale ahora para la rata. La otra es el **hábito E-R**, que no consulta ese valor. La parte de hábito crece con los reforzadores obtenidos.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `HABIT_MAX` | 0.9 | parte máxima de la respuesta que puede volverse hábito | Aun muy entrenada, la rata conserva algo de sensibilidad a la devaluación. Ilustrativo. |
| `HABIT_SCALE` | 300 reforzadores | h = 0.9·(1 − exp(−n/300)) | Con IV 30 s y sesiones de 15 min: unas 50 bolitas en 2 sesiones (h ≈ 0.14), 130 en 5 (h ≈ 0.32) y 530 en 20 (h ≈ 0.75). Así la devaluación suprime con 2 y 5 sesiones y casi no con 20, como en Holland (2004; fig. 10.23). |
| `outcomeValue` (por fase) | 0.1 si está devaluado | la respuesta conserva (1 − h)·valor + h de su fuerza | Tras emparejar el reforzador con cloruro de litio, la rata lo rechaza (Colwill y Rescorla, 1985; fig. 10.17). |

Notas:
- La devaluación ocurre fuera de la caja, así que no es una fase de la sesión: la prueba en extinción declara el nuevo valor del reforzador.
- En la sesión de dos palancas, cada palanca da un resultado distinto con su propio valor (`outcomeValues`) y su propio hábito. Esa sesión no tiene extinción de la fuerza de respuesta, así que en la prueba la tasa total no baja con los minutos como en la fig. 10.17B; solo cambia el reparto entre palancas.
- No se modela el aprendizaje de incentivo (Balleine; fig. 10.19): la rata conoce el nuevo valor sin volver a probar el reforzador.


### Estímulos que indican qué consecuencia da cada respuesta: E-(R-C)

En la sesión de dos palancas, una fase puede tener `signals`: una luz y un ruido que se alternan en componentes de minutos enteros, y cada uno dice qué consecuencia da cada palanca (Colwill y Rescorla, 1990b; fig. 10.22). Entonces `outcomeValues` se indexa por consecuencia (0 = bolitas, 1 = agua azucarada), no por palanca, y el factor de devaluación de cada palanca usa la consecuencia que da con el estímulo presente. Al cambiar el estímulo, la rata vuelve a elegir palanca (la racha no sigue de un componente al otro).

El modelo supone que la rata ya aprendió esas relaciones jerárquicas; no simula cómo las aprende. Con 3 semillas, en la prueba: luz 10.6 (R1) y 2.7 (R2) presiones por minuto; ruido 2.2 (R1) y 11.3 (R2). El libro muestra el mismo patrón cruzado.

## Comida periódica y "superstición" (`src/engine/periodicSession.ts`, entrega 19)

Las bolitas caen en tiempo fijo (TF) o variable (TV), haga lo que haga la rata. La caja tiene un comedero, un bebedero y una rueda. El modelo sigue la idea de sistemas de conducta (Timberlake; Bouton, pp. 437-440): cada actividad tiene un peso que depende de x = tiempo desde la comida / intervalo esperado. La rata elige una actividad en episodios de 1.5 s de media, con probabilidades proporcionales a los pesos.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| Comedero (terminal) en TF | T·(0.1 + 2.4·x³) | sube al acercarse la comida | Búsqueda focal: la conducta terminal llega al máximo al final del intervalo (Staddon y Ayres, 1975; fig. 10.13B). |
| Comedero en TV | T·0.6, constante | sin pico terminal | Con tiempos impredecibles, la comida es igual de probable en cualquier momento. |
| Beber (interina) | I·2.2·gauss(x; 0.22, 0.12) | justo después de comer | Polidipsia inducida por el programa (Falk, 1961); en la fig. 10.13B beber es lo primero tras la bolita. |
| Rueda (interina) | I·1.4·gauss(x; 0.5, 0.16) | a mitad del intervalo | En la fig. 10.13B, correr ocupa la parte media del intervalo. |
| Otras conductas | 0.3 | peso constante | Ilustrativo. |
| `terminalRate`, `interimRate` | 0.05 y 0.03 por bolita | T e I crecen desde 0.15 hacia 1 | El patrón aparece con la experiencia (Staddon y Simmelhag, 1971). |
| Intervalo esperado | media móvil (0.2) del intervalo observado, con ruido escalar CV 0.15 | ubica a la rata dentro del intervalo | Temporización escalar (cap. 8). Al principio la rata espera el doble del intervalo. |
| `eatDurationS` | 3 s | tiempo comiendo cada bolita | Igual que en las sesiones operantes. |

Notas:
- La fig. 10.13A (palomas, TF 12 s) queda para la fase 2. La explicación de Skinner por reforzamiento accidental no se simula como mecanismo: la plantilla muestra que el patrón ordenado se explica mejor por la anticipación de la comida.

## Estructuras asociativas: segundo orden, precondicionamiento y revaluación (`src/engine/pavlovianSession.ts`, entrega 20)

Rescorla-Wagner solo aprende relaciones EC-EI. Para los experimentos de las pp. 81-84 se añaden dos cosas a la sesión pavloviana, que solo se activan cuando el protocolo las usa (los protocolos anteriores dan exactamente los mismos números):

- **Compuestos seriales** (`then` en un tipo de ensayo): el primer EC se apaga y enseguida se enciende el segundo, sin EI.
- **Valor del EI** (`usHabituationRate` en una fase): cada ensayo de EI solo lo habitúa.

La respuesta a un EC X es (V(X) + Σ enlace(X, Y)·V(Y)) × valor del EI.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `SECOND_ORDER_GAIN` | 1 | en X → Y, X aprende con λ = 1·V(Y) | El EC de primer orden actúa como "EI" (pp. 83-84). Ese aprendizaje es directo (E-R): extinguir Y después no lo toca (Rizley y Rescorla, 1972). |
| Extinción de Y en X → Y | ensayo de RW con λ = 0 | Y pierde fuerza en cada ensayo serial | Por eso el segundo orden se debilita con muchos ensayos (Rescorla, 1980). |
| `SS_LINK_RATE` | 0.1 por ensayo, × (1 − V(Y)) | enlace E-E de X a Y | El enlace se forma sobre todo cuando Y todavía no significa nada, como en el precondicionamiento sensorial ("aprendizaje E-E puro", p. 84). Con 8 ensayos el enlace llega a 0.57. |
| `US_VALUE_FLOOR` | 0.2 | piso del valor del EI | Rescorla (1973a): la habituación al claxon reduce el miedo a la luz, pero no lo elimina (fig. 3.3B: razones ≈ 0.25 frente a ≈ 0.05). |
| `usHabituationRate` | 0.15 por ensayo de EI solo | valor ← 0.2 + (valor − 0.2)·0.85 | Con 20 exposiciones el valor queda en 0.23. Ilustrativo. |

Notas:
- El valor del EI multiplica toda la respuesta, también la que viene del segundo orden. Holland y Rescorla (1975) encontraron que el segundo orden resiste la devaluación del EI; esa diferencia no se modela todavía.
- Rescorla usó un claxon como EI; en la caja el EI se dibuja como el choque de la rejilla.
- La revaluación usa la línea base de presiones de la supresión condicionada, así que la medida de la prueba es la razón de supresión, como en la fig. 3.3B.

## Bebedero y aversión al sabor (`src/engine/drinkSession.ts`, entrega 31)

La rata lame un bebedero; la medida son los lametones por minuto = base × máx(piso, 1 − V), donde V es la suma de las fuerzas asociativas de lo que tiene el agua (Bouton, 2016, pp. 68-73 y 208-211). El aprendizaje es Rescorla-Wagner con el modelo de recuperación del recuerdo (entrega 8), y la α efectiva de cada estímulo en cada ensayo es α × relevancia × huella.

- Huella = 1 / (1 + (demora / semivida)³).
- Relevancia = 1 si sabor con malestar o luz y clic con choque; si no, `mismatchRelevance`.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `baseLicksPerMin` | 300 | lametones por minuto sin aversión | Del orden de los registros de lametones en la rata (unos 6 por segundo mientras bebe, con pausas). Ilustrativo. |
| `lickFloor` | 0.03 | tasa mínima (la rata siempre prueba un poco) | Ilustrativo. |
| α del sabor y de la luz y clic | 0.9 | aprendizaje en un solo ensayo | El libro destaca que basta un emparejamiento (p. 208). |
| `betaReinforced` / `betaNonreinforced` | 1 / 0.44 (en la plantilla de Garcia y Koelling, 0.25 con malestar y 0.45 con choque) | rapidez de la adquisición y de la extinción | Ajustado a la fig. 6.1: consumo de 0.1, 0.42 y 0.67 de la línea base en los primeros días de extinción. En Garcia y Koelling la aversión es parcial, no total (fig. 2.19). |
| `mismatchRelevance` | 0.1 | saliencia de un par que "no corresponde" | Garcia y Koelling (1966), fig. 2.19. |
| `illnessHalfDelayS` | 12 h | demora a la que queda la mitad de la huella del sabor | Smith y Roll (1967), fig. 2.16C: preferencia por la sacarina de 4, 6, 10, 54 y 74 % al aumentar la demora. |
| `shockHalfDelayS` | 10 s | lo mismo para el choque | Ilustrativo: en el condicionamiento con choques unos segundos de demora ya impiden aprender. |
| Olvido de la extinción | 70 días | recuperación espontánea parcial a los 28 días | Rosas y Bouton (1996), fig. 6.1. Ilustrativo. |
| Bebidas | 10 min (5 min por botella en la prueba de Garcia y Koelling) | | Ilustrativo. |
| Demoras de las plantillas | malestar 30 min después (Garcia y Koelling), 5 min (un ensayo), 1-24 h (demoras) | | Según los procedimientos citados en el libro. |

Notas:
- En la prueba de Garcia y Koelling las dos botellas se ofrecen por separado, con 3 h entre ellas, para que una no afecte a la otra.
- Entre ensayos pasa un día; `restDaysBefore` añade días en la jaula antes de una fase.

### Memoria de corto plazo de los sabores (`memory`, figs. 6.2 y 6.3)

Bouton (2016, pp. 209-213); Revusky (1971); Best, Gemberling y Johnson (1979). Sigue la idea de la memoria de corto plazo de Wagner (cap. 4) aplicada a los sabores. Cada sabor que se bebe entra a la memoria focal (A1), pasa a la periférica (A2) y se olvida. Al volver a probarlo, solo entra a A1 la parte que no estaba ya en la memoria (la preparación lo hace menos sorpresivo). Un sabor nuevo desplaza de la memoria a los anteriores. Cuando llega el malestar, cada sabor se condiciona con su parte en A1 en ese momento, en lugar de la huella. La luz y el clic conservan su huella y no desplazan a los sabores.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `focalHalfH` | 3 h | vida media en A1 | Con 75 min de demora queda el 75 % (Revusky dejó 75 min entre la sacarina y el litio). Ilustrativo. |
| `primedHalfH` | 8 h | vida media en A2 | A las 4 h la preparación sigue en la memoria (Best et al., 4 h entre la preparación y el condicionamiento). Ilustrativo. |
| `displacement` | 0.65 | parte de la memoria de los otros sabores que saca un sabor nuevo | Ajustado para que en la fig. 6.3 el grupo 3 quede entre los grupos 1 y 2, y en la fig. 6.2 el vinagre reduzca mucho la aversión. Ilustrativo. |
| β− en la plantilla de Revusky | 0.2 | extinción más lenta en las tres pruebas | En la fig. 6.2 la aversión del grupo sin vinagre casi no se extingue en tres pruebas: la rata elegía entre sacarina y agua y bebía poca sacarina. |

Resultado (10 semillas): Revusky, sacarina en la prueba 80, 124 y 160 lametones por minuto sin vinagre contra 224, 240 y 247 con vinagre; Best et al., vinagre en la prueba 47 (grupo 1), 173 (grupo 2) y 88 (grupo 3).

### Olores y asociación dentro del compuesto (`withinCompound`, fig. 6.5)

Bouton (2016, pp. 216-218); Palmerino, Rusiniak y Garcia (1980); Durlach y Rescorla (1980). Un olor (tipo `odor`) se asocia poco con el malestar: su relevancia es `odorIllnessRelevance`. Con `withinCompound` > 0, las señales bebidas juntas aprenden una sobre la otra (w ← w + tasa × (1 − w)), y la aversión a una bebida es su propia V más w × V de cada compañera ausente. Así el olor bebido con sacarina trae a la memoria la sacarina y su aversión: potenciación en vez de ensombrecimiento. Sin esa asociación, Rescorla-Wagner da ensombrecimiento.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `odorIllnessRelevance` | 0.3 | el olor solo condiciona poco | Fig. 6.5: el grupo O-O casi bebe normal. Ilustrativo. |
| `withinCompound` | 0.7 | fuerza de la asociación olor-sabor tras un ensayo | Fig. 6.5: el grupo OT-O lame unas cuatro veces menos que el O-O (unos 300 contra 1300 lametones). En el modelo, unos 20 contra 220 por minuto. Ilustrativo. |

## Laberintos (`src/engine/mazeSession.ts`)

Un tipo de sesión propio (`kind: "maze"`) con ensayos discretos y dos laberintos: el de 14 unidades en T de Tolman y Honzik (1930) y la cruz elevada de Tolman, Ritchie y Kalish (1946b). La rata se ve desde arriba; el motor calcula su recorrido y la vista solo lo sigue.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `units` | 14 | puntos de elección; en cada uno, el camino equivocado es un callejón sin salida (un error) | Fig. 7.4A. |
| `chance` | 0.5 | probabilidad del camino correcto en un punto que la rata no conoce | Dos caminos posibles. |
| `returnCorrect` | 0.8 | tras salir de un callejón, probabilidad de tomar el otro camino | Así una rata ingenua comete unos 9 errores por ensayo, como en el primer ensayo de la fig. 7.4B. |
| `mapRate` | 0.07 por recorrido | conocimiento k de cada punto: k += 0.07·(1 − k), con comida o sin ella | Aprendizaje latente: se aprende el laberinto sin reforzamiento (pp. 251-252). Ajustado para que el grupo R llegue a unos 3 errores en el ensayo 17. |
| `incentiveRate` | 0.7 | expectativa E de comida en la meta, Rescorla-Wagner | La comida motiva: el grupo NR-R cambia tras una sola comida. |
| `baseMotivation` | 0.25 | motivación sin comida: m = 0.25 + 0.75·E | Sin comida, los errores bajan un poco (NR, de unos 9 a unos 7). |
| Elección en un punto | p = chance + (1 − chance)·k·m | | El conocimiento solo se muestra con motivación: aprendizaje frente a ejecución. |
| `placeRate`, `responseRate` | 0.12 y 0.025 | aprendizaje del valor de cada meta y de cada giro, regla delta | "Es más fácil para las ratas aprender sobre lugares que sobre respuestas" (p. 250). |
| `choiceBeta` | 6 | p(oeste) = logística(6·(diferencia de lugares + diferencia de giros)) | Ilustrativo. |
| `speed` | 0.1 laberintos/s | velocidad de la carrera | Solo para la animación. |

Con 30 ratas: R 8.7 → 3.1 errores; NR 8.7 → 7.4; NR-R 7 errores en el ensayo 11 y 3-4 desde el 13 (fig. 7.4B: el mismo patrón). En la cruz, el grupo de lugar acierta casi siempre desde el segundo bloque de 8 ensayos y el de respuesta llega al 90 % hacia el cuarto bloque.

Notas:
- El laberinto de 14 unidades se dibuja como un pasillo recto con los callejones arriba o abajo (un esquema; el original tenía giros).
- En el original de la cruz, varias ratas de respuesta no aprendieron nunca; en el modelo todas aprenden, más despacio.
- El tiempo entre ensayos (un día en el original) se acorta a 20 s (10 s en la cruz); el modelo no olvida entre ensayos.

### Laberinto radial (`apparatus: "radial"`)

Olton (1978): brazos con comida que no se repone; un error es volver a un brazo ya vaciado. La rata lleva en la memoria de trabajo una **lista de lugares**, definidos por los objetos de fuera del laberinto, no por los brazos.

| Parámetro | Valor | Qué hace | Fuente |
|---|---|---|---|
| `arms` | 8 | Brazos (3-24). | Olton (1978): 8 y 17 |
| `slipRate` | 0,05 | Probabilidad de elegir un brazo al azar en cada elección. | Calibrado: 7,6 distintos en 8 elecciones (libro: 7,5) |
| `itemLoss` | 0,02 | Probabilidad de que cada lugar de la lista se olvide en cada elección. | Calibrado: >14 distintos en 17 elecciones |
| `memoryHalfLifeS` | 2400 | En una pausa fuera del laberinto, cada lugar de la lista se pierde con probabilidad 1 − 2^(−pausa/vida media). Cada lugar perdido cuesta un error después. | Calibrado con Cook et al. (1985) |
| `dualCode` | sí | A mitad del ensayo la lista pasa de los lugares visitados (retrospectiva) a los que faltan (prospectiva), así que nunca pasa de n/2. | Cook, Brown y Riley (1985), fig. 8.24A |

Fases: `pauseAfter` (elección tras la que la rata sale), `pauseS` y `cueChange`: `rotate` gira los objetos 180° (la rata sigue a los objetos), `transpose` los mezcla (ningún lugar se reconoce y elige al azar), como Suzuki, Augerinos y Black (1980), fig. 8.23.

Resultados de calibración (30 ratas): 8 brazos 7,6 distintos y 17 brazos 15,7. Tras la pausa: sin cambios 92 % a objetos nuevos y 92 % a brazos nuevos; rotación 92 % y 45 %; transposición alrededor del 50 % en ambas. Errores de más según la elección de la pausa (2, 4, 6, 8, 10): 0,6, 0,9, 1,4, 1,3, 0,7. **Diferencia con el libro:** Cook et al. midieron los errores con otra escala; aquí la forma de U invertida es la misma, pero los valores absolutos no se comparan.

### Piscina de Morris (`apparatus: "pool"`)

Morris (1981) y Roberts y Pearce (1999). La rata nada en una piscina redonda hasta una plataforma escondida. Las claves de la sala y el faro ganan fuerza con Rescorla-Wagner en cada ensayo que termina en la plataforma (comparten λ = 1, así que compiten). La sala además guarda dónde estaba la plataforma. El nado es un paseo aleatorio orientado: cada 0,25 s gira hacia el faro (peso V_faro) y hacia el lugar recordado (peso V_sala), con un ruido que baja cuanto más tira; sin nada que la guíe da vueltas pegada a la pared y cambia de sentido cada 30 s en promedio; cuanto más aprendió, más lejos de la pared busca.

| Parámetro | Valor | Qué hace | Fuente |
|---|---|---|---|
| `roomRate` | 0,12 | Aprendizaje de las claves de la sala por ensayo. | Calibrado: de 59 s a unos 5 s en 15 ensayos |
| `beaconRate` | 0,035 | Aprendizaje del faro por ensayo. Bajo, para que 1 sesión (4 ensayos) deje casi todo por aprender, como suponen Roberts y Pearce. | Calibrado con la fig. 8.36B |
| `swimSpeed` | 0,27 | Radios de la piscina por segundo (unos 20 cm/s en una piscina de 1,5 m). | Morris (1981) |
| `giveUpS` | 8 | Segundos sin encontrar nada en el lugar recordado antes de buscar más lejos. | Calibrado: el grupo lugar nuevo encuentra la plataforma nueva |

Fases: `start` (N, E, S, O, al azar o un punto nuevo), `platform` (cuadrante o ninguna, para la prueba), `beacon`, `room` (cortina abierta) y `swimS` (60 s; si no la encuentra, se la guía).

Resultados de calibración (30 ratas): Morris, prueba: mismo lugar 3 s, lugar nuevo 28 s (17 s en el cuadrante de antes; el 87 % encuentra la plataforma nueva en 60 s), control 5 s. Roberts y Pearce, segundos en el cuadrante correcto: bloqueo 15, control de 1 sesión 23, sin entrenamiento 26 (azar 15; en el libro, unos 14, 24 y 26). **Diferencias con el libro:** el número de ensayos de entrenamiento de Morris no está en el libro (aquí 15). La piscina se dibuja con cuatro claves de sala genéricas.

### Corredor doble (`apparatus: "runway"`)

Amsel y Roussel (1952) y Wagner (1959), fig. 9.11. La meta del primer corredor (A1) es la salida del segundo (A2). La expectativa de comida en cada meta (E1, E2) se aprende con la regla delta y el hábito de correr H crece con cada carrera. Velocidad en un corredor: mín + (máx − mín) · H · (0,4 + 0,6 · E). Si la meta 1 está vacía cuando se esperaba comida, la frustración primaria F = máx(0, E1 − comida) suma `frustrationGain` · F a la velocidad en A2.

| Parámetro | Valor | Qué hace | Fuente |
|---|---|---|---|
| `runwayRate` | 0,08 | Aprendizaje de la expectativa de comida en cada meta. | Calibrado con la fig. 9.11 |
| `habitRate` | 0,04 | Crecimiento del hábito de correr por ensayo. | Calibrado: la velocidad se estabiliza hacia el ensayo 60 |
| `frustrationGain` | 0,7 | Pies/s de más en A2 por unidad de frustración. | Calibrado: tras A1 vacía unos 3 pies/s, como en la fig. 9.11 |
| `minSpeed`, `maxSpeed` | 0,5 y 2,5 | Velocidades mínima y máxima sin frustración (pies/s). | Fig. 9.11 |

Fases: `reward1Prob` (probabilidad de comida en la meta 1) y `reward2`. Diseño de la fig. 9.11: 80 ensayos de entrenamiento (el grupo experimental come siempre en A1; el control, nunca) y 32 de prueba, en los que el experimental come en A1 la mitad de las veces. Resultados en la prueba (30 ratas): experimental tras comida 2,5 pies/s, tras la meta 1 vacía 3,1 a 2,9; control 2,5.



## Regulación conductual (`src/engine/regulationSession.ts`)

Bouton (2016, pp. 277-284, figs. 7.18-7.20); Premack (1963a, 1971a); Timberlake y Allison (1974); Staddon (1979); Allison (1989). La caja tiene palanca, comedero, bebedero y rueda. Con acceso libre, la rata reparte la sesión entre las actividades según su **punto de felicidad** (`baseline`, proporción del tiempo). Una contingencia ata una actividad instrumental I a una contingente C: cada requisito de I da (acceso) u obliga a hacer (rueda motorizada) una cantidad de C. En segundos, r = segundos de C por segundo de I.

Modelo de distancia mínima con pesos: la rata elige I* = (wI · I0 + wC · r · C0) / (wI + wC · r²), con C = r · I*, dentro del tiempo de la sesión. Con acceso, si C0 ≤ r · I0 la contingencia no obliga a nada y todo queda igual (no hay privación de respuesta). Las demás actividades se quedan en su punto de felicidad. En tiempo real, la rata elige cada episodio entre lo que todavía quiere hacer, en proporción a lo que le falta.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| Unidades | presión 1 s, bolita 3 s, bebida y rueda en segundos | convierten unidades en tiempo | Ilustrativo. |
| `boutS` | 4 s | duración media de un episodio | Ilustrativo. |
| Variación individual | ±8 % en el punto de felicidad | ratas distintas con 30 sujetos | Ilustrativo. |
| Nivel operante de la palanca | 2 % (Premack), 1 % (otros) | presiones sin contingencia | Del orden de una presión por minuto. Ilustrativo. |
| Premack (fig. 7.18) | probabilidades base 0.12, 0.20, 0.28, 0.36 y 0.45; 5 s de acceso por presión; 15 min | | Probabilidades leídas de la fig. 7.18 en el orden del libro (rueda pesada, sacarosa al 64 %, rueda liviana, sacarosa al 32 % y al 16 %). |
| Rueda motorizada | con sed: beber 30 %, rueda 5 %; sin sed: beber 4 %, rueda 25 %; 5 s de bebida → 10 s de rueda | | El libro no da números (pp. 280-281). Ilustrativo. |
| Privación de respuesta | beber 30 %, rueda 10 %; 10 s de bebida → 2 s o 6 s de rueda; peso de la rueda 8 | | Con todos los pesos en 1 el efecto es de solo un 3 %; el peso dice que a la rata le cuesta más perder carrera que beber algo más. Ilustrativo. |
| Distancia mínima (fig. 7.20) | punto de felicidad: 150 bolitas y 36 presiones por hora; RF 1 a 32 | | Allison (1989), fig. 7.20, en el orden de magnitud del libro. |

Resultado (semilla 1): Premack, presiones con la contingencia 23, 36, 51, 65 y 81 (el libro, de 21 a 38: el orden es el mismo, el rango del modelo es mayor). Rueda motorizada: con sed la bebida baja de 275 a 70 s; sin sed sube de 37 a 95 s. Privación: la bebida sube de 275 a 322 s solo en el grupo privado. Distancia mínima: presiones 131, 206, 225, 171, 113 y 75 de RF 1 a RF 32; bolitas 130, 103, 56, 21, 7 y 2.

## Dos reforzadores: sustitutos, independientes y complementos (`src/engine/economySession.ts`, entrega 30)

Economía conductual (Rachlin et al., 1976; Hursh, 1980; Bouton, 2016, pp. 274-275). Cada día la rata elige el paquete (qA, qB) que maximiza U(qA, qB) − c · (pA · qA + pB · qB) con el tiempo de la sesión, y luego trabaja por él en tiempo real.

- Sustitutos: U = h(qA + qB) + w · (h(qA) + h(qB)).
- Independientes: U = h(qA) + h(qB).
- Complementos: U = h(mín(qA, qB / r)) + w · (h(qA) + h(qB)), donde r es cuánto B quiere la rata con cada unidad de A.
- h(q) = 1 − e^(−q/K).

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `valueScale` (K) | 30 unidades | rapidez de la saciedad | Ilustrativo. |
| `variety` (w) | 0.15 | preferencia por variar | Evita que con sustitutos la rata use solo el más barato. Ilustrativo. |
| `pressCost` (c) | 0.0005 por presión | esfuerzo de cada presión | Da una demanda que cae a la cuarta parte entre RF 1 y RF 32. Ilustrativo. |
| `workRatePerMin` | 40 | presiones por minuto mientras trabaja | Ilustrativo. |
| `complementRatio` (r) | 0.6 | unidades de agua por bolita seca | Ilustrativo. |
| `maxUnits` | 100 | consumo máximo diario de cada reforzador | Ilustrativo. |
| Margen de planificación | 80 % de la sesión | la rata no cuenta con todo el tiempo | Presionar es irregular. |
| `DAILY_VARIATION` | ±10 % | la rata no trabaja lo mismo todos los días | Evita consumos idénticos entre días y entre ratas. Ilustrativo. |
| Precios | A: RF 1 a 32 (se duplica cada día); B: RF 4 | | Ilustrativo. |
| Día | 60 min | | Largo para que el tiempo no limite y los independientes lo sean de verdad. |

Notas:
- Bolitas secas y agua son complementos en la rata (Hursh, 1978). El par de independientes es ilustrativo.
- Si la sesión fuera corta, el tiempo disponible haría que dos reforzadores independientes compitieran (un efecto de "ingreso").

## Aprendizaje de incentivo y transferencia pavloviano-instrumental (entrega 29)

**Aprendizaje de incentivo** (`incentiveLearning` en `src/engine/operantSession.ts`; Balleine, 1992; Bouton, 2016, pp. 367-370). Con esta opción, el hambre ya no multiplica directamente la tasa (el impulso de Hull): multiplica el valor que la rata conoce para las bolitas en el estado actual. Si nunca las comió en un estado de hambre parecido (diferencia ≤ 0.15), usa el valor del último estado en que las comió. En una fase con `freePellets` la palanca está retirada y caen bolitas gratis, para que la rata las pruebe en ese estado.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| Hambre baja / alta | 0.4 / 1 | estados de las plantillas | Ilustrativo. |
| Tolerancia entre estados | 0.15 | niveles de hambre que cuentan como el mismo estado | Ilustrativo. |
| Exposición | 30 bolitas en 15 min | | Balleine (1992) dio las bolitas en la jaula hogar; aquí, en la caja con la palanca retirada. |
| Valor tras volver a probar con placebo / con ondansetrón | 0.4 / 0.9 | valor aprendido del líquido después de una aversión | Balleine, Garner y Dickinson (1995), fig. 10.19. Ilustrativo. |

**Transferencia pavloviano-instrumental** (`src/engine/pitSession.ts`; Corbit, Janak y Balleine, 2007; Bouton, 2016, pp. 389-394). Durante un estímulo, la tasa de cada palanca se multiplica por 1 + g_e · V si el estímulo anuncia el mismo resultado que da la palanca (transferencia específica), por 1 + g_g · V · hambre si anuncia un resultado que ninguna palanca da (transferencia general), y por 1 si anuncia el resultado de la otra palanca.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `specificGain` (g_e), `generalGain` (g_g) | 0.8 | tamaño de cada transferencia | En la fig. 9.16B ambas casi duplican la línea base. Ilustrativo. |
| `pavlovianRate` | 0.15 | aprendizaje de cada estímulo (Rescorla-Wagner) | Ilustrativo. |
| `instrumentalRate` | 0.03 | aprendizaje de cada palanca por bolita | Ilustrativo. |
| `leverRatePerMin` | 8 | presiones por minuto en cada palanca con fuerza 1 | Del orden de la fig. 9.16. |
| Duración del estímulo / intervalo | 30 s / 60 s de media | | Ilustrativo (Corbit et al. usaron estímulos de 2 min). |
| Hambre sin privación | 0.2 | | Un día de comida libre. |
| Piso de la línea base saciada | 0.5 | la tasa base baja como máximo a la mitad sin hambre | Las presiones no desaparecen en la fig. 9.16C. Ilustrativo. |

Notas:
- La transferencia específica no depende del hambre porque actúa a través de la representación sensorial del resultado; la general, a través del sistema motivacional (Konorski, 1967; Wagner y Brandon, 1989).
- Que el estímulo de la otra palanca no transfiera se debe a que la rata aprendió que esa palanca no da ese resultado (Laurent y Balleine, 2015).
- La PIT aversiva con perros (Rescorla y LoLordo, 1965; fig. 9.15) queda para leer.

## Transposición (`choiceTemperature` y `versus` en `src/engine/generalizationSession.ts`, entrega 42)

| Parámetro | Valor | Fuente o justificación |
|---|---|---|
| Dimensión "brillo de la tecla" | niveles 0 a 12, 49 unidades, σ = 2 niveles, α = 0.5 | Escala arbitraria; σ elegida para que el gradiente tras la discriminación muestre el desplazamiento del máximo de la fig. 8.12 (máximo entre 7 y 8). |
| S+, S−, S′ | 6, 4 y 8 (y la pareja lejana 10 frente a 8) | Diseño de la fig. 8.13: S′ está tan lejos de S+ como S− pero del otro lado. |
| Regla de elección | P(A) = 1 / (1 + e^(−(V_A − V_B)/0.15)) | Spence: gana la tecla con más fuerza neta. La temperatura 0.15 es un supuesto, elegido para que S+ frente a S− se elija casi siempre tras 100 componentes de cada uno. |
| Ensayos de elección | 30 por pareja, 10 s cada uno, en extinción | Supuesto práctico. |

Resultado con las semillas 1 a 4: tras la discriminación se elige 6 frente a 4 en más del 95 % de los ensayos y 8 frente a 6 en más del 70 %, y 10 frente a 8 en menos del 30 %. El control prefiere 6 a 8 (`test/transposition.test.ts`).

## Categorización (`src/engine/categorySession.ts`, entrega 42)

| Parámetro | Valor | Fuente o justificación |
|---|---|---|
| Categorías | autos, sillas, flores, gatos (4 teclas; azar = 25 %) | Bhatt et al. (1988), figs. 8.3-8.4. |
| Imágenes por categoría | 1, 4 o 12 | Bhatt (1988), en Wasserman y Bhatt (1992), fig. 8.5. |
| Rasgos | 8 típicos por categoría y 40 detalles | Supuesto. Una imagen lleva cada rasgo típico de su categoría con p = 0.5, cada rasgo típico de otra con p = 0.1 y cada detalle con p = 0.25: categorías "polimorfas" (p. 298). |
| Aprendizaje | Rescorla-Wagner, α·β = 0.0015, una salida por tecla (λ = 1 la correcta, 0 las demás) | Teoría de rasgos (pp. 302-303). Calibrado para que el grupo de 12 imágenes pase de cerca del 35 % al 80 % en 6 bloques de 5 sesiones (fig. 8.4A). |
| Elección | softmax sobre la fuerza sumada de cada tecla, temperatura 0.25 | Supuesto; limita el acierto máximo cerca del 95 %. |
| Sesiones | 30, con unos 48 ensayos cada una; 5 picotazos a la imagen antes de elegir; grano 3 s; intervalo 6 s | Supuesto práctico (seis bloques de cinco sesiones, como la fig. 8.4A). |
| Prueba de transferencia | imágenes del entrenamiento y 12 nuevas por categoría, 2 veces cada una, en extinción | Fig. 8.5. |

Resultado con las semillas 1 a 6: imágenes del entrenamiento 98 %, 94 % y 86 % y nuevas 37 %, 53 % y 60 % con 1, 4 y 12 imágenes por categoría, el patrón de la fig. 8.5 (`test/categorization.test.ts`).

## Igualación a la muestra demorada (`src/engine/dmtsSession.ts`, entrega 35)

Bouton (2016, pp. 326-328, fig. 8.21); Roberts (1972); Grant (1975); Roberts (1980). Recuerdo inicial d0 = `memoryBase` + `memoryGain` · ln(picotazos a la muestra); tras la demora, d = d0 · e^(−demora/`decayS`). La huella de la muestra anterior, q = d0 · e^(−tiempo desde que se apagó/`interferenceDecayS`), se suma si era del mismo color y se resta si era del otro. P(acierto) = Φ((d ± q)/√2).

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `memoryBase` | 1.09 | recuerdo con 1 picotazo | Fig. 8.21: cerca de 78 % de aciertos sin demora con 1 picotazo. |
| `memoryGain` | 0.34 | mejora con más picotazos | Fig. 8.21: cerca de 92 % con 15 picotazos. |
| `decayS` | 3.9 s | olvido | Fig. 8.21: cerca del azar a los 6 s. |
| `interferenceDecayS` | 15 s | cuánto dura la interferencia de la muestra anterior | Ilustrativo; la interferencia se debilita con IEE largos (Roberts, 1980). |
| `pecksPerS` | 2 | ritmo de picoteo a la muestra | Ilustrativo. |
| Elección, comedero | 1 s, 3 s | | Ilustrativo. |
| Plantillas | demoras 0, 1, 3 y 6 s (100 ensayos cada una), IEE 20 s; interferencia: 5 picotazos, demoras 0, 2 y 4 s, IEE 4 o 40 s | | Roberts (1972); ilustrativo. |

## Generalización y discriminación con palomas (`src/engine/generalizationSession.ts`, entrega 34)

Bouton (2016, pp. 305-313); Spence (1937); Guttman y Kalish (1956); Jenkins y Harrison (1960, 1962); Honig et al. (1963); Hanson (1959). La paloma picotea en componentes de 30 s separados por 5 s de tecla apagada; en el S+ rige un intervalo variable de 30 s. V = Σ atención · activación · peso, sobre el contexto, los elementos (tecla blanca) y las unidades de la dimensión (activaciones gaussianas normalizadas a suma 1). Tras cada componente de entrenamiento, regla delta hacia λ = 1 (S+) o 0 (S−). Picotazos por minuto = 60 · V · (1 + 1) / (V + 1). En Jenkins y Harrison (`gradiente-entrenamiento`) los grupos con discriminación reciben 200 componentes de S+ y 200 de S−: con 100, la discriminación 1000/950 Hz no se había aprendido del todo en una de cada cuatro palomas y su gradiente no salía más agudo que el del grupo con silencio (con 200, en 40 de 40 semillas sí).

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| Longitud de onda: unidades, σ, α | 81 unidades de 460 a 660 nm, σ = 20 nm, α = 0.5 | ancho del gradiente de color | Da gradientes como los de las figs. 8.8 y 8.12. Ilustrativo. |
| Tono: σ, σ fina, α | 0.4 y 0.04 octavas, α = 0.08 | el tono es poco saliente; las unidades finas permiten separar 950 de 1000 Hz | Fig. 8.9. Ilustrativo. |
| Atención (solo fig. 8.9) | tasa 0.05, mínimo 0.05; las unidades finas empiezan con 0.1 | la atención se va al grupo que mejor predice | Mackintosh (1975), que el libro propone para este resultado (p. 308). |
| Inclinación: σ, α | 22°, α = 0.4 (circular, 180° = 0°) | | Fig. 8.10. Ilustrativo. |
| Tecla blanca, α | 0.4 | | Ilustrativo. |
| `responseExponent` | 4 en los experimentos de color (1 en los demás) | el picoteo crece con V⁴ | Ajustado a las figs. 8.8 y 8.12: la tasa cae más rápido que el parecido entre colores. |
| α del contexto | 0.03 (0.2 con colores, 0.3 en la fig. 8.9) | competencia del contexto | Ilustrativo. |
| β | 0.5 | | Ilustrativo. |
| IV, picoteo máximo | 30 s, 60 picotazos por minuto | | Ilustrativo. |
| Entrenamiento y prueba | 100-200 componentes de cada tipo; 6 componentes de 30 s por estímulo de prueba, en extinción y sin aprendizaje | | Ilustrativo. |

## Tolerancia a la droga (`drug` en `src/engine/pavlovianSession.ts`)

Bouton (2016, pp. 60-63, figs. 2.11-2.12); Siegel (1975). El cuarto (la caja) es el EC y la inyección de morfina el EI. El cuarto aprende a predecir la droga con Rescorla-Wagner y su V provoca una respuesta compensatoria, opuesta a la droga. Tras cada inyección (o salina) la rata se prueba en la placa caliente: latencia = `baseLatencyS` · exp(`analgesia` · droga − `compensation` · V(cuarto)), con ruido normal de coeficiente de variación `cv`. La escala logarítmica hace que la respuesta compensatoria cancele casi toda la analgesia con droga, pero que con salina solo acorte la latencia a la mitad, como en los datos de Siegel. El Laboratorio manual usa la misma regla.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `baseLatencyS` | 9 s | latencia sin droga ni respuesta compensatoria | Siegel (1975): 9.1 s con salina en el cuarto donde no se esperaba la droga (p. 62). |
| `analgesia` | 1.1 | la primera inyección triplica la latencia (unos 27 s) | Fig. 2.12, primer ensayo, cerca del tope del eje (30 s). |
| `compensation` | 0.9 | con V ≈ 0.94 la latencia con morfina baja a unos 12 s, y con salina a unos 4 s | Siegel (1975): 4.4 s con salina en el cuarto de la droga (p. 62); fig. 2.12, grupo del mismo cuarto. |
| `cv` | 0.12 | variación de un día a otro | Ilustrativo. |
| α del contexto, β | 0.6, 0.5 | V del cuarto ≈ 0.94 tras 8 inyecciones | La tolerancia aparece "en pocos ensayos" (fig. 2.12). Ilustrativo. |
| Tiempos | 30 s en el cuarto antes de la inyección, 20 s de prueba, 60 s entre ensayos | cada ensayo representa un día | Los días se comprimen para que la sesión dure poco; el modelo no depende del intervalo. |

## Palomas: automoldeamiento y seguimiento de señales (`signTracking` en `src/engine/pavlovianSession.ts`, entrega 33)

Bouton (2016, pp. 63-64 y 87-89); Brown y Jenkins (1968); Hearst y Franklin (1977). Cada segundo, con probabilidad 0.5, la paloma vuelve a decidir si está junto a la tecla: P(junto) = `nearBase` + `approachGain` · V (V de la tecla si está encendida; 0 si está apagada), limitada a [0, 1]. Junto a la tecla encendida picotea a `maxPecksPerMin` · (V − umbral) / (1 − umbral) si V supera el umbral.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `nearBase` | 0.2 | tiempo junto a la tecla cuando no significa nada | Ilustrativo. |
| `approachGain` | 0.75 | acercamiento (V > 0) o alejamiento (V < 0) | Fig. 2.13: acercarse a señales de comida y alejarse de señales de su ausencia. Ilustrativo. |
| `maxPecksPerMin` | 60 | tasa máxima de picoteo | Fig. 3.7B: cerca de 1 picotazo por segundo al final. |
| `peckThreshold` | 0.45 | el picoteo aparece tarde | El automoldeamiento aparece tras unos 40 emparejamientos (p. 89). |
| α de la tecla, β | 0.15, 0.15 | adquisición lenta | Junto con el umbral, da el inicio del picoteo hacia el bloque 2-3 de 20 ensayos. Ilustrativo. |
| α del contexto | 0.05 | permite que la tecla negativa se vuelva inhibitoria | Ilustrativo. |
| EC, EI e IEE | tecla 8 s, grano 4 s, IEE 40 s (20 s en los grupos con grano suelto) | | Brown y Jenkins (1968): tecla de 8 s seguida de comida. |
| Grupos aleatorio y negativo | aleatorio: la probabilidad de grano es la misma con la tecla encendida y apagada (1/3); negativo: el grano llega solo con la tecla apagada | | Hearst y Franklin (1977); Rescorla (1968). |

## Inhibición de la demora (`delayTiming` en `src/engine/pavlovianSession.ts`, entrega 32)

Bouton (2016, p. 98 y pp. 338-339, fig. 8.29A); Rosas y Alonso (1996). En cada ensayo con EC, la rata empieza a temer en el instante f · T del EC (T = duración del EC), con f = `startFraction` · (1 + `cv` · z) y z normal estándar. Antes de ese instante el miedo se multiplica por 1 − w, con w = 1 − (1 − `learningRate`)^n y n = ensayos reforzados previos. La razón de supresión se calcula en cada quinto del EC contra un quinto de las presiones previas al EC.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `startFraction` | 0.55 | proporción del EC en que empieza el miedo | En la fig. 8.29A la supresión aumenta sobre todo en la segunda mitad del EC. Ilustrativo. |
| `cv` | 0.35 | variabilidad del inicio, proporcional a T | Propiedad escalar (Gibbon y Church, 1984); da curvas suaves que se superponen. Ilustrativo. |
| `learningRate` | 0.03 por ensayo reforzado | rapidez con que aparece la inhibición de la demora | El libro dice que requiere muchos ensayos (p. 98). Ilustrativo. |
| α del tono | 0.8 | el miedo se adquiere en pocos ensayos, antes que el control temporal | Ilustrativo. |
| Ensayos | 30, tonos de 50, 100, 150 y 200 s; IEE uniforme alrededor de 2.5 × T | | Ilustrativo; el IEE deja una ventana previa al EC del mismo largo que el EC. |

## Estimación temporal (`src/engine/timingSession.ts`, entrega 28)

Teoría de la expectativa escalar en su versión de procesamiento de información (Gibbon y Church, 1984; Church, Meck y Gibbon, 1994; Bouton, 2016, fig. 8.30). En el procedimiento de pico, en cada ensayo la rata recupera un intervalo recordado T* = T_mem · (1 + cv · z) y presiona a tasa alta entre un punto de inicio y uno de parada, fracciones fijas de T* con su propio ruido. Como todo el ruido es proporcional a T*, las curvas se superponen en tiempo relativo. En la bisección, la rata dice "larga" si d*² > S* · L*, es decir, compara razones.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `memoryCv` | 0.15 | variabilidad del intervalo recordado | Coeficientes de variación de 0.1 a 0.3 son habituales en ratas (Gibbon, 1991). Ilustrativo. |
| `startFraction`, `stopFraction` | 0.6 y 1.45 | inicio y fin de la tasa alta, en proporción de T* | Church, Meck y Gibbon (1994) hallaron inicios cerca de la mitad del intervalo y paradas después de él. Ilustrativo. |
| `thresholdCv` | 0.15 | ruido propio de inicio y parada | Ilustrativo. |
| `highRatePerMin`, `lowRatePerMin` | 60 y 3 | tasas de los dos estados | La fig. 8.28 llega a unas 60 respuestas por minuto. |
| `learningRate` | 0.05 | crecimiento de la tasa alta (pico) o de la precisión (bisección) por ensayo reforzado | Ilustrativo. |
| `bisectionCv` | 0.25 | ruido escalar de las duraciones en la bisección | Da una curva gradual, como en Church y Deluty (1977). Ilustrativo. |
| Memoria del intervalo | promedio móvil (0.2) de los tiempos reforzados; empieza en 2T | | Como en la comida periódica (entrega 19). |
| Ensayos vacíos | 25 % de los ensayos, 4 veces el intervalo | | Roberts (1981). |
| Duraciones de prueba de la bisección | 7, espaciadas geométricamente entre la corta y la larga | | Church y Deluty (1977). |

Notas:
- La curva del pico se calcula con los ensayos vacíos de la segunda mitad de la sesión, cuando la rata ya aprendió el intervalo.
- La propiedad escalar sale de que todo el ruido es proporcional al intervalo: no se ajusta para cada grupo.

## Sistemas de conducta (`behaviorSystem` en `src/engine/pavlovianSession.ts`, entrega 27)

Basado en Bouton (2016, pp. 193-197), Timberlake (2001) y Akins, Domjan y Gutiérrez (1994). Con la entrada al comedero activada, la comida que predice el EC (ΣV) se reparte en cada instante del EC entre dos modos: la búsqueda focal, con peso f = e^(−t/τ), donde t es el tiempo que falta para el EI esperado (el final del EC más la huella), y la búsqueda general, con peso 1 − f.

entradas por minuto = base + ganancia · ΣV · f; recorridos por minuto = base_r + ganancia_r · ΣV · (1 − f)

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `focalWindowS` (τ) | 15 s | hasta qué distancia de la comida domina la búsqueda focal | Con un EC de 10 s domina la búsqueda focal y con uno de 2 min la general, como con 1 y 20 min en las codornices (fig. 5.19). Ilustrativo. |
| `baseCrossingsPerMin` | 1 | recorridos de la caja sin predicción de comida | Ilustrativo. |
| `gainCrossingsPerMin` | 12 | recorridos extra por unidad de ΣV en búsqueda general | Ilustrativo. |
| Duración de un recorrido | 2 s | no hay otro recorrido ni entrada mientras dura | Ilustrativo. |

Notas:
- Los recorridos usan un generador aleatorio propio: los protocolos sin `behaviorSystem` dan exactamente los mismos resultados que antes.
- La fuerza asociativa no depende de la duración del EC (Rescorla-Wagner); lo que cambia es la forma de la respuesta. El libro subraya que medir solo el acercamiento haría creer que el EC largo condiciona menos.
- En los ensayos sin EI se supone que la rata espera la comida al final del EC, como en el entrenamiento.

## Reconsolidación (`reconsolidationBlock` en `src/engine/pavlovianSession.ts`)

Bouton (2016, pp. 173-176, fig. 5.8); Nader, Schafe y LeDoux (2000). No hay un modelo del libro que dé este resultado, así que es una regla añadida a Rescorla-Wagner: al terminar una fase marcada con anisomicina, cada EC presentado en esa fase (recuerdo reactivado, frágil) multiplica su V por 1 − `reconsolidationBlock`. Los EC que no se presentaron no cambian. El resultado sale por construcción; la plantilla muestra el diseño y sus controles.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `reconsolidationBlock` | 0.75 | el tono reactivado pierde el 75 % de su fuerza | Fig. 5.8: cerca del 70 % de congelamiento con vehículo y del 20 % con anisomicina. |
| α del tono, β+ y β− | 0.8, 1 y 0.1 | un solo emparejamiento deja V ≈ 0.8; la reactivación (un tono sin choque) apenas extingue | Nader et al. dieron un solo ensayo de condicionamiento. Ilustrativo. |
| Cajas | condicionamiento en A; reactivación y prueba en B | | Como en el experimento original. |

## Olvido y claves recordatorias (`retention` en `src/engine/pavlovianSession.ts`, entrega 26)

Basado en Bouton (2016, pp. 160-165). El recuerdo del condicionamiento no se borra: se vuelve más difícil de recuperar con el tiempo y fuera de la caja del entrenamiento, y un recordatorio lo reactiva durante un tiempo. La respuesta del modelo de Rescorla-Wagner se multiplica por la recuperación:

recuperación = máx(s · (piso + (1 − piso) · e^(−(t / τ)²)), 1 / (1 + (t_r / d)^4))

donde t son los días desde el último ensayo de aprendizaje, s vale 1 en la caja del entrenamiento y `contextSimilarity` en otra, y t_r son los días desde el último recordatorio.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `forgettingDays` (τ) | 2.3 días | rapidez con que cuesta más recuperar | Gordon, Smith y Katz (1979) hallaron olvido a los 4 días (fig. 5.3). Ilustrativo. |
| `floor` | 0.2 | parte del recuerdo que nunca se pierde | Ilustrativo. |
| `contextSimilarity` (s) | 0.25 | recuperación en otra caja | Gordon et al. (1981): el cambio de cuarto produjo olvido (fig. 5.4). Ilustrativo. |
| `reminderDays` (d) | 1.5 días | cuánto dura el efecto del recordatorio | Un recordatorio 24 h o 10 min antes de la prueba sirvió; 72 h antes ya no (fig. 5.3). |
| Recordatorio | 15 s de la luz sola, sin aprendizaje | | Gordon et al. (1979): 15 s en el compartimento blanco con la luz intermitente. |
| λ por intensidad del choque | 0.25 (0.5 mA), 0.4 (1 mA), 0.5 (2 mA) | | Hendersen (1985), fig. 5.1. Ilustrativo. |

Notas:
- La retención del miedo (fig. 5.1) usa Rescorla-Wagner sin `retention`: el miedo excitatorio se conserva casi intacto durante 60 días. El olvido de las plantillas de las figs. 5.3 y 5.4 corresponde a una tarea de evitación, que en el simulador se representa con supresión condicionada.
- El olvido de la inhibición (fig. 5.2) usa el modelo de recuperación de la extinción (entrega 8): la inhibición, como la extinción, se liga al momento en que se aprendió y se olvida con `forgettingDays` = 14 días, mientras que la excitación no se olvida.
- Las fases con `reminder` no producen aprendizaje y solo se permiten con `retention`.

## Establecimiento de la ocasión (`src/engine/occasionSetting.ts`, entrega 25)

Modelo inspirado en Bouton y Nelson (1998) y Swartzentruber y Rescorla (1994), fig. 5.13. Cada estímulo aprende una excitación E en los ensayos reforzados y una inhibición I en los no reforzados, como en la extinción. Un rasgo F puede aprender a modular la inhibición de un objetivo T (M[F][T]):

respuesta = Σ objetivos (E_T − I_T · g_T) + w · Σ rasgos (E_F − I_F), con g_T = 1 + Σ M[F][T], acotado entre 0 y 3.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `SERIAL_FEATURE_WEIGHT` (w) | 0.2 en compuestos seriales, 1 en simultáneos | peso de la asociación directa del rasgo | En el procedimiento serial el rasgo termina antes del objetivo y del EI, así que es un predictor directo débil; el establecimiento de la ocasión aparece cuando un rasgo débil anuncia si el objetivo será reforzado (Holland, 1989; Rescorla, 1988; p. 185). |
| `MODULATION_RATE` | 0.4 | ΔM = 0.4 · (−δ) · I_T | La modulación compite por el mismo error que las asociaciones directas. Ilustrativo. |
| `GATE_MAX` | 3 | límite de la compuerta sobre la inhibición | Ilustrativo. |
| E e I | máximo 2 | evita que crezcan sin límite | Ilustrativo. |
| β | 0.3 | | Ilustrativo. |
| Respuesta | entradas al comedero (EI de comida) | | Ross y Holland (1981) usaron comida. |

Notas:
- En un compuesto simultáneo cada estímulo es a la vez rasgo y objetivo de los demás. Para repartir la respuesta (fig. 5.12), los objetivos son los estímulos que en la primera fase aparecen solos o en segundo lugar de un compuesto serial.
- La "forma" de la respuesta se representa como la parte que viene del objetivo (sacudir la cabeza ante el tono) y la que viene de la asociación directa del rasgo (erguirse ante la luz).
- El modelo no incluye el papel del contexto en el rasgo negativo que proponen Bouton y Nelson (1998).

## Compuestos: modelos configural y de elementos (`src/engine/configuralModel.ts`, entrega 24)

Tres maneras de representar un compuesto de estímulos (Bouton, pp. 150-153, fig. 4.17-4.18), que se eligen con `compound` en el protocolo:

| Modelo | Qué aprende | Respuesta a un conjunto S | Fuente |
|---|---|---|---|
| `pearce` | una unidad configural por cada patrón de estímulos; solo aprende la unidad presente: ΔV = ᾱ·β·(λ − respuesta) | Σ sim(S, J)·V(J), con sim = (comunes/|S|)·(comunes/|J|) | Pearce (1987, 1994). A y AB comparten 50 % (p. 150). |
| `unique-cue` | RW; cada compuesto añade un elemento propio ("clave única") con la saliencia media de sus estímulos | Σ V de los elementos | Rescorla (1973); Whitlow y Wagner (1972). |
| `replaced` | RW sobre elementos: por cada estímulo que lo acompaña, un EC reemplaza una parte r de sus elementos por otros propios de esa compañía. Los elementos se definen frente a todos los estímulos del experimento, presentes o ausentes | Σ x·V | Wagner (2003); Wagner y Brandon (2001). |

| Parámetro | Valor | Fuente / justificación |
|---|---|---|
| `replacement` (r) | 0.2 | Ilustrativo. Con r = 0.2, un A condicionado pasa de 84 a 67 y 54 % al agregar uno y dos estímulos (80, 67 y 53 % en el libro), y un ABC condicionado pasa de 85 a 45 y 18 % al quitar uno y dos (88, 47 y 17 %). Quitar perjudica más que agregar, como en la fig. 4.18B (Brandon, Vogel y Wagner, 2000). |
| λ en `agregar-quitar-estimulos` | 0.85 | Cerca del 85 % de respuestas al estímulo entrenado (fig. 4.18B). |
| α de A, B y C | 0.3 | Igual que en el resto de las plantillas pavlovianas. |

Notas:
- En estos modelos el contexto no actúa como estímulo, y no se combinan con la extinción de Bouton, la atención, SOP ni el espaciamiento.
- La gráfica de fuerza asociativa muestra la respuesta a cada estímulo presentado solo. Las barras de la prueba muestran la respuesta a cada conjunto presentado.

## Espaciamiento de los ensayos (`trialSpacing` en `src/engine/protocol.ts`, entrega 23)

El condicionamiento es mejor con ensayos espaciados que con ensayos masivos, pero si la duración del EC y el tiempo entre ensayos se multiplican por el mismo factor, no hay beneficio (Bouton, pp. 92-93, fig. 3.10). La regla de Gibbon y Balsam (1981) dice que lo que importa es la razón C/T: C es el tiempo entre EI (ciclo completo) y T es el intervalo EC-EI.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| Factor de aprendizaje | r / (r + 5), con r = C/T | multiplica β en cada ensayo de la fase | Con C/T = 3 (masivo) el factor es 0.375; con C/T = 13 (espaciado), 0.72. Ilustrativo: solo importa que crezca con C/T. |
| `TRIAL_SPACING_K` | 5 | C/T en el que el factor vale 0.5 | Ilustrativo. |

Notas:
- Solo funciona con Rescorla-Wagner simple. El modelo SOP tiene su propio efecto del espaciamiento por el cebado autogenerado, pero con los parámetros actuales no lo produce de forma clara, así que la plantilla usa la regla de la razón.
- La explicación del repaso (Wagner, Rudy y Whitlow, 1973) predice otra cosa para el grupo "masivo lento"; la plantilla lo dice en el texto.

## Entrada al comedero (`goalTracking` en `src/engine/pavlovianSession.ts`, entrega 22)

En el condicionamiento apetitivo con ratas, la medida es cuántas veces la rata mete el hocico en el comedero (seguimiento de la meta; Bouton, p. 89, fig. 3.8). El EI es una bolita de comida en vez de un choque, y el EC no produce miedo sino entradas al comedero. Las entradas siguen un proceso de Poisson cuya tasa depende de la comida que anuncian los estímulos presentes (ΣV, contexto incluido):

tasa = base + ganancia · max(0, ΣV) entradas por minuto.

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `baseEntriesPerMin` | 3 | entradas cuando nada anuncia comida | La rata también entra un poco entre ensayos (respuesta "pre-EC" de la fig. 3.8B). |
| `gainEntriesPerMin` | 60 | entradas extra por unidad de ΣV | Con V ≈ 0.85 da unas 10 entradas en un EC de 10 s, del orden de la fig. 3.8B (Harris, 2011). |
| `eatDurationS` | 3 s | la rata come y no cuenta entradas | Igual que en las sesiones operantes. |
| β+ / β− | 0.2 / 0.1 | aprendizaje más lento que en el miedo | "La respuesta condicionada se desarrolla en unos 30 ensayos" (p. 89). |
| EC | 10 s, intervalo entre ensayos de 60 s ± 50 % | | "La duración típica del EC es de 10 o 30 segundos" (p. 89). |

Notas:
- La medida se toma como en el libro: entradas durante el EC frente a entradas en un periodo igual justo antes del EC.
- En el grupo no emparejado la caja se asocia con las bolitas sueltas y el tono se vuelve inhibidor, así que hay más entradas antes del tono que durante el tono.
- Las entradas usan su propio generador aleatorio, así que los protocolos sin entrada al comedero dan exactamente los mismos números que antes.

## Habituación y sensibilización (`src/engine/habituationSession.ts`, entrega 21)

Un estímulo que provoca una respuesta incondicionada (un ruido que sobresalta a la rata, una luz a la que se orienta) se presenta muchas veces. El modelo sigue la teoría de los dos procesos de Groves y Thompson (1970; Bouton, pp. 49-50), con la habituación a corto y largo plazo de Davis (1970; pp. 403-404) y la explicación de Wagner por la memoria a corto plazo (pp. 147-149):

P(respuesta) = R0 · (1 − corto) · (1 − largo) + ganancia · sensibilización, con R0 = respuesta base × intensidad (máximo 1).

| Parámetro | Valor | Efecto | Fuente / justificación |
|---|---|---|---|
| `baseResponse` | 0.5 (0.63 en la 2.1 y 0.45 en la 2.2) | P de sobresalto ante un ruido moderado en una rata sin experiencia | Fig. 2.3C: cerca de 45 % al empezar (Marlin y Miller, 1981). El valor de la 2.1 es más alto porque el primer bloque promedia 80 ruidos durante los cuales ya hay habituación. |
| `shortTermRate` | 0.3 por presentación (0.0047 en la 2.1) | corto ← corto + 0.3·(1 − corto) | Habituación a corto plazo: se forma mejor con ensayos masivos (Davis, 1970). |
| `shortTermDecayS` | 15 s (900 s en la 2.1) | se disipa en segundos o minutos | Con estímulos cada 2 s queda alta (≈ 0.7); cada 16 s queda baja (≈ 0.15). Ilustrativo. |
| `longTermRate` | 0.008 por presentación (0.00062 en la 2.1, 0.015 en la 2.2) | largo ← largo + tasa·(1 − corto)·(1 − largo) | Un estímulo que sigue en la memoria a corto plazo sorprende menos y se procesa menos (Wagner; pp. 147-149): por eso los ensayos espaciados producen más habituación duradera (Davis, 1970). |
| `longTermForgetDays` | 3 días (10 en la 2.1, 30 en la 2.2) | la habituación a largo plazo se olvida despacio | Recuperación espontánea parcial tras el descanso (fig. 2.3C). |
| `sensitizationRate` | 0.25 × (intensidad − 1) | solo los estímulos intensos activan | Teoría de los dos procesos: la sensibilización es un estado general de activación (p. 50). |
| `sensitizationDecayS` | 120 s | la activación dura poco | Ilustrativo. |
| `sensitizationGain` | 0.6 | suma la activación a la respuesta a cualquier estímulo | Explica el aumento inicial con estímulos intensos (fig. 2.5B) y la deshabituación. |
| Intensidad | las tasas de habituación se dividen por la intensidad (si es mayor que 1) | los estímulos intensos se habitúan más despacio | Thompson y Spencer (1966); Groves y Thompson (1970). |
| `STIMULUS_S` | 1 s | duración visible del estímulo | En los experimentos de sobresalto el ruido dura milisegundos; se alarga para que se vea en la caja. |

La práctica 2.1 sigue el procedimiento de Marlin y Miller (1981): dos sesiones de 800 ruidos, uno cada 5 s, en bloques de 80. Con 15 veces más ensayos, sus tasas por ensayo son mucho menores que las de las otras plantillas. Resultado medio: de 54 a 26 % en la sesión 1 y de 39 a 19 % en la 2; en la fig. 2.3C, de 48 a 27 % y de 45 a 12 %.

Notas:
- La habituación es específica del estímulo: cada estímulo tiene su propia habituación y no se generaliza a otros. La deshabituación viene de la sensibilización que produce un estímulo nuevo e intenso.
- Los descansos entre sesiones (`restBeforeS`) no se simulan instante a instante: los procesos decaen de una vez según el tiempo que pasó.
- Bouton ilustra la especificidad con la comida en personas (figs. 2.4-2.5). Aquí el mismo principio se muestra con el sobresalto en la rata.

## Grupos de sujetos (`src/engine/population.ts`)

Con la opción **30 por grupo**, cada grupo del experimento se corre con 30 animales independientes. El procedimiento es el mismo para todos; cambian la semilla y dos rasgos de cada animal.

| Parámetro | Valor | Qué hace | Justificación |
|---|---|---|---|
| `GROUP_SIZE` | 30 por grupo | Animales de cada grupo | Decisión de diseño: con 30, el error estándar es un 18 % de la desviación típica (1/√30) y las curvas medias salen suaves; con 8 a 12, lo habitual en experimentos con animales, sería de 29 a 35 %. Más animales mejoran poco (100: 10 %) y triplican el cálculo. |
| `TRAIT_CV` | 0.15 | Coeficiente de variación de cada rasgo | Ilustrativo: diferencias visibles entre animales sin que cambie el resultado del grupo. No sale de un dato publicado. |
| Rasgo «aprendizaje» (L) | log-normal, media 1, limitado a ±2.5 DE (de 0.68 a 1.44) | Saliencia (α) de los EC y del contexto; tasas de aprendizaje y de extinción | Ilustrativo |
| Rasgo «actividad» (A) | igual | Presiones, picotazos, lengüetazos, entradas al comedero, cruces y sobresalto base | Ilustrativo |

Detalles:
- Las proporciones (α, tasas) cambian como 1 − (1 − tasa)^L: para tasas pequeñas equivale a tasa × L y nunca pasa de 1. Así, lo que se aprende en un solo ensayo (tasa 1) se aprende en un ensayo en todos los animales. Las respuestas por minuto se multiplican por A.
- Casos particulares: en la economía conductual, L multiplica el valor de los bienes (`valueScale`) y A el ritmo de trabajo; en la igualación a la muestra demorada, L multiplica la duración de la memoria (`decayS`).
- **El animal 1 no tiene rasgos propios**: usa la semilla del grupo y los parámetros tal como están en el protocolo, así que es exactamente el animal del modo de un solo sujeto.
- La semilla de los demás sale de la del grupo (`subjectSeed`), de modo que todo el grupo se repite con la misma semilla.
- La dispersión que se ve es la suma de los rasgos y del azar de cada sesión. En los experimentos cuyo modelo es casi determinista (p. ej. la fuerza asociativa V), casi toda viene de los rasgos.
- Resumen: media y error estándar de la media (EEM = DE/√n, con n − 1 en la DE).

## Tiempos de sesión (`src/engine/templates.ts`)

| Parámetro | Por defecto en las plantillas | Justificación |
|---|---|---|
| Duración del EC | 10 s | Orden de magnitud habitual en supresión condicionada con ratas (Bouton, pp. 86-87). |
| Duración del EI | 0.5 s | Choque breve típico en condicionamiento de miedo. |
| Intervalo entre ensayos | 120 s de media, uniforme ±50 % (60 s en contingencia) | Intervalos de minutos son habituales con ratas; la variabilidad evita que el momento del ensayo sea predecible (Bouton, pp. 92-93). |
| Paso de simulación | 50 ms | Ver `docs/decisiones-de-diseno.md`. |

## Laboratorio manual (`src/engine/manualSession.ts`)

Cuando se reproduce un experimento del libro, los parámetros de aprendizaje y de conducta son los de su protocolo. Los de esta tabla rigen la caja libre y la manera de leer lo que el estudiante hizo a mano. "Diseño" indica un valor elegido para el simulador, no medido.

| Parámetro | Valor | Fuente o motivo |
|---|---|---|
| α de tono, luz y ruido | 0,4 | El de los experimentos de supresión condicionada (`templates.ts`); editable. |
| α de las teclas | 0,3 | El del automoldeamiento; editable. |
| β con EI / sin EI | 0,5 / 0,3 | Extinguir es más lento que adquirir, como en las plantillas de supresión condicionada. |
| α del contexto | 0,1 | Contexto poco saliente (Bouton, 2016, cap. 3-4). |
| Decaimiento de la huella | 0,1 por segundo | El mismo de A1 en el modelo SOP del simulador. |
| Procesamiento inicial del EC | 1 s | Un EI que llega junto con el EC enseña poco (condicionamiento simultáneo, cap. 3). Diseño. |
| Crédito mínimo de una huella | 0,05 | Por debajo se considera que el EC ya no está activo. Diseño. |
| Ventana tras apagar el EC | 10 s, o más si el montaje usa huellas más largas | Un EI posterior ya no pertenece a ese ensayo. Diseño. |
| Unión de estímulos sucesivos | 3 s | Dos estímulos separados por menos forman un solo ensayo. Diseño. |
| EC encendido sin EI | un ensayo de extinción cada 30 s | Dejarlo encendido también extingue. Diseño. |
| Caja vacía | un ensayo no reforzado del contexto cada 10 s | Extinción del contexto entre ensayos (cap. 3, espaciamiento). Diseño. |
| Duración del choque | 0,5 s | Valor habitual en supresión condicionada. |
| Grano de la paloma | 4 s por unidad | El del automoldeamiento. |
| Asociabilidad en la caja libre | regla de Pearce-Hall, tasa 0,1 | Permite ver la inhibición latente (cap. 4). |
| Ganancia de miedo en la caja libre | 2 × ΣV | La de los experimentos de supresión condicionada. |
| Duración máxima | 24 h simuladas | Memoria acotada: la conducta se guarda en un búfer circular de unas 1,8 h. |
