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

## Tiempos de sesión (`src/engine/templates.ts`)

| Parámetro | Por defecto en las plantillas | Justificación |
|---|---|---|
| Duración del EC | 10 s | Orden de magnitud habitual en supresión condicionada con ratas (Bouton, pp. 86-87). |
| Duración del EI | 0.5 s | Choque breve típico en condicionamiento de miedo. |
| Intervalo entre ensayos | 120 s de media, uniforme ±50 % (60 s en contingencia) | Intervalos de minutos son habituales con ratas; la variabilidad evita que el momento del ensayo sea predecible (Bouton, pp. 92-93). |
| Paso de simulación | 50 ms | Ver `docs/decisiones-de-diseno.md`. |
