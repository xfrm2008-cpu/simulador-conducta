# Simulador de análisis experimental de la conducta

Simulador web educativo de condicionamiento pavloviano y operante, pensado como complemento de estudio de **Bouton (2016), *Learning and Behavior*** para estudiantes y docentes de psicología. Corre en el navegador, sin instalación ni servidor.

> Estado: cuadragésima cuarta entrega (publicado en la web; más fluido en equipos modestos y listo para GitHub Pages; con transposición y categorización en palomas; el laboratorio libre ya incluye elección, autocontrol, evitación, bebedero y palomas), con la identidad visual de Samay, Psicología integral. Los experimentos sin terminar se guardan solos y se pueden continuar otro día. La caja con el animal es la vista principal, y las gráficas se abren en pestañas. La primera visita muestra una guía paso a paso (y hay una [guía de usuario](docs/guia-de-usuario.md)); cada experimento trae preguntas para pensar, y hay una [guía para docentes](docs/guia-docente.md). La página es un recorrido por los 10 capítulos del libro, con la identidad visual de Samay. Incluye el motor de simulación, el modelo de Rescorla-Wagner, la caja de Skinner 2D con la rata animada y noventa y siete experimentos clásicos de los capítulos 2 a 10: supresión condicionada, bloqueo y desbloqueo, validez relativa, pruebas de sumación y de retardo, preexposición al EI, controles de pseudocondicionamiento, programas de reforzamiento con registro acumulativo, ley del efecto, extinción operante, moldeamiento (el estudiante entrena a la rata con el botón "Dar bolita") y control de estímulos con una luz. Con el **laboratorio libre** el estudiante diseña sus propios experimentos por formularios y los guarda en un archivo, y todos los resultados se pueden descargar en CSV. Desde la octava entrega, la extinción del capítulo 5 se simula como aprendizaje dependiente del contexto: renovación, recuperación espontánea, restablecimiento y readquisición rápida. La novena añade los modelos de atención de Pearce-Hall y Mackintosh (inhibición latente, Hall y Pearce, Mackintosh y Turner), comparados con Rescorla-Wagner sobre el mismo protocolo. La décima añade la motivación: hambre, magnitud y demora del reforzador, contraste negativo y el efecto del reforzamiento parcial en la extinción. La undécima añade una segunda palanca para estudiar la elección: la ley de igualación con programas concurrentes y la elección entre programas de razón. La duodécima completa la hipérbola de Herrnstein, el reforzamiento condicionado, las cadenas de conducta y el clic que salva la demora. La decimotercera añade la elección entre una recompensa pequeña y pronta y otra grande y demorada: impulsividad y autocontrol según la regla de Ainslie-Rachlin. La decimocuarta añade las curvas de demanda: cuánto consume la rata según el precio, para una necesidad y para un lujo. La decimoquinta añade el primer modelo en tiempo real, SOP de Wagner: intervalo de huella, arreglos temporales y condicionamiento hacia atrás. La decimosexta añade el castigo con la rejilla: demora e intensidad del choque, y lo que la rata aprende sobre la caja y sobre la respuesta. La decimoséptima añade la evitación (señalada y de Sidman) y el desamparo aprendido. La decimoctava añade la devaluación del reforzador y el paso de la acción al hábito con el sobreentrenamiento. La decimonovena añade la "superstición" con comida periódica: conductas interinas (beber, correr en la rueda) y terminales (esperar en el comedero). La vigésima añade el condicionamiento de segundo orden, el precondicionamiento sensorial y la revaluación del EI por habituación. La vigesimoprimera añade la habituación y la sensibilización del sobresalto y de la orientación. La vigesimosegunda añade la entrada condicionada al comedero con un EI de comida. La vigesimotercera añade el espaciamiento de los ensayos y el bloqueo medido con la razón de supresión. La vigesimocuarta añade el aprendizaje configural: patrón negativo y positivo, el modelo de Pearce y los elementos reemplazados de Wagner. La vigesimoquinta añade el establecimiento de la ocasión con rasgos positivos y negativos, seriales y simultáneos. La vigesimosexta añade el olvido y las claves recordatorias: el recuerdo sigue guardado aunque cueste recuperarlo. La vigesimoséptima añade los sistemas de conducta: con un EC corto la rata busca en el comedero y con uno largo recorre la caja. La vigesimoctava añade la estimación del tiempo: el procedimiento de pico y la bisección temporal, con la propiedad escalar. La vigesimonovena añade el aprendizaje de incentivo (Balleine) y la transferencia pavloviano-instrumental específica y general. La trigésima añade dos reforzadores que son sustitutos, independientes o complementos. La trigesimoprimera añade el bebedero y la aversión al sabor: la preparación de Garcia y Koelling, el aprendizaje en un ensayo y con horas de demora. La trigesimosegunda añade la inhibición de la demora en la supresión condicionada. La trigesimotercera abre la fase 2 con la caja de palomas: automoldeamiento y seguimiento de señales. La trigesimocuarta añade los gradientes de generalización, el efecto del entrenamiento de discriminación y el desplazamiento del máximo. La trigesimoquinta añade la igualación a la muestra demorada: memoria de trabajo e interferencia proactiva. Lo que sigue está en la [hoja de ruta](docs/hoja-de-ruta-bouton.md).

## Uso

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev      # servidor de desarrollo en http://localhost:5173
npm test         # pruebas del motor
npm run build    # versión estática en dist/
```

**Versión web (recomendada):** https://xfrm2008-cpu.github.io/simulador-conducta/

**Versión de escritorio (Windows, macOS, Linux; en pausa porque Windows 11 bloquea instaladores sin firma):** el flujo `.github/workflows/desktop.yml` compila con [Tauri](https://tauri.app) un instalador liviano para cada sistema y lo publica en *Releases* (se lanza a mano desde *Actions* o con una etiqueta `v…`). El repositorio puede seguir siendo privado. Instrucciones de instalación y de publicación en [docs/escritorio.md](docs/escritorio.md). Para compilarlo en un equipo propio hace falta Rust: `npm run desktop:dev` o `npm run desktop:build`.

**Publicar en internet (GitHub Pages, gratis):** el flujo `.github/workflows/pages.yml` compila y publica la página en cada cambio de `main`, pero solo si el repositorio es público (en un repositorio privado GitHub Pages exige un plan de pago). Para activarlo: en GitHub, *Settings → General → Change visibility* a público, y luego *Settings → Pages → Source: GitHub Actions*. La dirección será `https://xfrm2008-cpu.github.io/simulador-conducta/`.

En la página: abre un capítulo en el **Recorrido por el libro**, pulsa **Simular** en un experimento, fija una semilla, pulsa **Iniciar** y cambia la velocidad (x1, x10, x100) o ve **hasta el final**. Con **Sujetos en cada grupo** eliges entre un animal o 30 por grupo; con 30, las gráficas muestran la media y el error estándar. Cada grupo muestra la caja de Skinner con la rata (palanca, comedero, luz, altavoz y rejilla), qué está haciendo la rata, los estímulos encendidos y la fuerza asociativa (V) de cada estímulo ensayo a ensayo. En la supresión condicionada se ven además las presiones de palanca y la razón de supresión de cada ensayo.

**Laboratorio libre** (arriba del índice, o la dirección `#laboratorio`): elige un experimento del libro, ordenados por capítulo, o un montaje para empezar un diseño nuevo, y cambia lo que quiera (estímulos, fases, ensayos, programas, parámetros, grupos). La simulación de abajo sigue al formulario, y **Ejecutar experimento** la pone en marcha. El borrador se conserva en el navegador, y los diseños propios anteriores quedan en «Mis diseños»; con **Guardar en un archivo** y **Abrir archivo** puede compartirlo con la clase. El botón **Datos (CSV)** descarga los resultados de todos los grupos (separador `;` y coma decimal, se abren directamente en Excel, LibreOffice o Google Sheets).

**Laboratorio manual** (`#laboratorio-manual`, o `#laboratorio-manual/<plantilla>`): cualquiera de los experimentos, llevado a mano y en tiempo real, con cronómetro: encender y apagar estímulos, dar comida o choque, cambiar programas y dar ensayos sueltos, siguiendo los pasos del libro o con un arreglo propio.

## Experimentos disponibles

| Plantilla | Bouton (2016) |
|---|---|
| Ley del efecto: adquisición de la presión de palanca | cap. 2, pp. 51-52 |
| Moldeamiento por aproximaciones sucesivas | cap. 2, pp. 52-54, fig. 2.7 |
| Extinción operante | cap. 2, pp. 64-66, fig. 2.14 |
| Supresión condicionada (respuesta emocional condicionada) | cap. 3, pp. 86-87, fig. 3.6 |
| Adquisición y extinción | cap. 4, pp. 114-119, fig. 4.1 y 4.3 |
| Bloqueo (Kamin) | cap. 3, pp. 103-106, fig. 3.15 |
| Desbloqueo (Kamin) | cap. 3, pp. 105-106, fig. 3.16 |
| Validez relativa (Wagner y colaboradores) | cap. 3, pp. 106-108, fig. 3.17 |
| Prueba de sumación | cap. 3, pp. 98-99, fig. 3.12 |
| Prueba de retardo de la adquisición | cap. 3, pp. 99-100, fig. 3.13 |
| Preexposición al EI | cap. 3, pp. 93-94 |
| Intensidad del EC (α) | cap. 3, pp. 94-95 |
| Magnitud del EI (λ) | cap. 3, pp. 94-95; cap. 2, pp. 69-70 |
| Controles: pseudocondicionamiento y sensibilización | cap. 3, pp. 95-97, fig. 3.11 |
| Ensombrecimiento | cap. 3, p. 106 |
| Inhibición condicionada | cap. 3, pp. 97-100; cap. 4, fig. 4.4 |
| Sobreexpectativa (Kremer) | cap. 4, pp. 122-124, fig. 4.5 |
| Contingencia EC-EI (Rescorla) | cap. 3, pp. 101-103; cap. 4, pp. 125-127 |
| Inhibición latente (tres modelos) | cap. 3, pp. 93-94; cap. 4, pp. 128-134 |
| Transferencia negativa de Hall y Pearce (1979) | cap. 4, pp. 132-133, fig. 4.8 |
| Mackintosh y Turner (1971) | cap. 4, pp. 128-131, fig. 4.7 |
| Renovación ABA (Bouton y King, 1983) | cap. 5, pp. 166-168, fig. 5.5 |
| Renovación ABA, AAB y ABC | cap. 5, pp. 166-168 |
| Recuperación espontánea | cap. 5, pp. 169-171, fig. 5.7 |
| Restablecimiento (reinstatement) | cap. 5, pp. 171-172 |
| Readquisición rápida | cap. 5, pp. 171-172 |
| Magnitud del reforzador | cap. 2, pp. 69-70, fig. 2.17 |
| Demora del reforzador | cap. 2, pp. 66-68, fig. 2.15 |
| Contraste sucesivo negativo (Crespi) | cap. 9, pp. 376-378, fig. 9.8-9.9 |
| Privación y resistencia a la extinción (Perin, 1942) | cap. 9, pp. 364-366, fig. 9.1 |
| Efecto del reforzamiento parcial en la extinción | cap. 9, pp. 384-387, fig. 9.13 |
| Control de estímulos: la luz como estímulo discriminativo | cap. 7, pp. 252-254, fig. 7.5 |
| Programas de reforzamiento: RF, RV, IF e IV | cap. 7, pp. 257-260, fig. 7.7-7.8 |

## Documentación

- [Guía de usuario (primera vez)](docs/guia-de-usuario.md)
- [Guía para docentes](docs/guia-docente.md)
- [Versión de escritorio: instalar y publicar](docs/escritorio.md)
- [Hoja de ruta por capítulos del libro](docs/hoja-de-ruta-bouton.md)
- [Parámetros del modelo y sus fuentes](docs/parametros.md)
- [Decisiones de diseño](docs/decisiones-de-diseno.md)

## Estructura

```
src/engine/   motor de simulación (sin DOM): RNG con semilla, paso fijo, Rescorla-Wagner, conducta de la rata, sesiones, plantillas
src/manual/   laboratorio manual (sin DOM): qué se puede hacer a mano en cada procedimiento y qué efecto tiene
src/worker/   Web Worker que ejecuta el motor fuera del hilo de la interfaz
src/content/  índice del libro: capítulos y experimentos con sus páginas
src/ui/       estilos, índice, caja de Skinner y gráficas en Canvas 2D
test/         pruebas del motor (Vitest)
src-tauri/    envoltorio de escritorio (Tauri, Rust): abre la ventana y guarda las descargas
docs/         documentación en español
```

## Derechos

© 2026 Samay · Psicología integral. Todos los derechos reservados. El repositorio es público solo para poder publicar el simulador; ver [LICENSE](LICENSE) para lo que se permite (uso en clase y estudio personal) y las licencias de las tipografías.
