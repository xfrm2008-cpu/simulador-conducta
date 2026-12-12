# Simulador de análisis experimental de la conducta

Simulador web educativo de condicionamiento pavloviano y operante, pensado como complemento de estudio de **Bouton (2016), *Learning and Behavior*** para estudiantes y docentes de psicología. Corre en el navegador, sin instalación ni servidor.

> Estado: primera entrega. Incluye el motor de simulación, el modelo de Rescorla-Wagner y seis experimentos clásicos de los capítulos 3 y 4. La caja de Skinner animada, los programas de reforzamiento y el editor de protocolos llegan en las próximas entregas (ver la [hoja de ruta](docs/hoja-de-ruta-bouton.md)).

## Uso

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev      # servidor de desarrollo en http://localhost:5173
npm test         # pruebas del motor
npm run build    # versión estática en dist/
```

En la página: elija un experimento, fije una semilla, pulse **Iniciar** y cambie la velocidad (x1, x10, x100) o vaya **hasta el final**. Cada grupo muestra los estímulos encendidos en ese momento y la fuerza asociativa (V) de cada estímulo ensayo a ensayo.

## Experimentos disponibles

| Plantilla | Bouton (2016) |
|---|---|
| Adquisición y extinción | cap. 4, pp. 114-119, fig. 4.1 y 4.3 |
| Bloqueo (Kamin) | cap. 3, pp. 103-106, fig. 3.15 |
| Ensombrecimiento | cap. 3, p. 106 |
| Inhibición condicionada | cap. 3, pp. 97-100; cap. 4, fig. 4.4 |
| Sobreexpectativa (Kremer) | cap. 4, pp. 122-124, fig. 4.5 |
| Contingencia EC-EI (Rescorla) | cap. 3, pp. 101-103; cap. 4, pp. 125-127 |

## Documentación

- [Hoja de ruta por capítulos del libro](docs/hoja-de-ruta-bouton.md)
- [Parámetros del modelo y sus fuentes](docs/parametros.md)
- [Decisiones de diseño](docs/decisiones-de-diseno.md)

## Estructura

```
src/engine/   motor de simulación (sin DOM): RNG con semilla, paso fijo, Rescorla-Wagner, sesiones, plantillas
src/worker/   Web Worker que ejecuta el motor fuera del hilo de la interfaz
src/ui/       estilos y gráfica en Canvas 2D
test/         pruebas del motor (Vitest)
docs/         documentación en español
```
