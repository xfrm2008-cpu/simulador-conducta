# Simulador de análisis experimental de la conducta

Simulador web educativo de condicionamiento pavloviano y operante, pensado como complemento de estudio de **Bouton (2016), *Learning and Behavior*** para estudiantes y docentes de psicología. Corre en el navegador, sin instalación ni servidor.

> Estado: publicado en la web, con ciento diecinueve experimentos de los capítulos 2 a 10, con la identidad visual de Samay, Psicología integral. Cada experimento se corre con un animal o con 30 por grupo, se puede llevar a mano en el Laboratorio manual y casi todos se pueden modificar en el Laboratorio libre. Los experimentos sin terminar se guardan solos en el navegador, y todos los resultados se descargan en CSV. Qué se añadió en cada entrega y qué falta está en la [hoja de ruta](docs/hoja-de-ruta-bouton.md).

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

| Experimento | Bouton (2016) |
|---|---|
| Habituación del sobresalto y recuperación espontánea | cap. 2, pp. 47-48, fig. 2.3C |
| Habituación de la respuesta de orientación a una luz | cap. 2, p. 47, fig. 2.3B |
| Especificidad de estímulo y deshabituación | cap. 2, pp. 48-50, fig. 2.4-2.5 |
| Sensibilización: la intensidad del estímulo (teoría de los dos procesos) | cap. 2, pp. 49-50, fig. 2.5B |
| Ley del efecto: adquisición de la presión de palanca | cap. 2, pp. 51-52, fig. 2.6 |
| Moldeamiento por aproximaciones sucesivas | cap. 2, pp. 52-54, fig. 2.7 |
| Tolerancia a la morfina según el cuarto (Siegel, 1975) | cap. 2, pp. 60-63, fig. 2.12 |
| Seguimiento de señales: acercarse o alejarse de la tecla (Hearst y Franklin, 1977) | cap. 2, pp. 63-64 (también cap. 3, pp. 87-89), fig. 2.13 |
| Extinción operante | cap. 2, pp. 64-66, fig. 2.14 |
| Demora del reforzador | cap. 2, pp. 66-68, fig. 2.15 |
| Demora del castigo (Church) | cap. 2, pp. 66-68, fig. 2.15B |
| Aversión al sabor con demoras de horas (Smith y Roll, 1967) | cap. 2, pp. 68-69 (también cap. 6, pp. 209-211), fig. 2.16C |
| Intervalo de huella: cuanto más separados, menos condicionamiento | cap. 2, pp. 68 (también cap. 3, pp. 91-92; modelo: cap. 4, pp. 144-147), fig. 2.16, 4.15 |
| Magnitud del reforzador | cap. 2, pp. 69-70, fig. 2.17 |
| Intensidad del castigo (Camp, Raymond y Church) | cap. 2, pp. 69-70, fig. 2.17B |
| Preparación: sabor o luz y sonido, malestar o choque (Garcia y Koelling, 1966) | cap. 2, pp. 70-73, fig. 2.19 |
| Revaluación del EI por habituación (Rescorla, 1973) | cap. 3, pp. 81-83, fig. 3.3 |
| Condicionamiento de segundo orden | cap. 3, pp. 83-84, fig. 3.4 |
| Precondicionamiento sensorial | cap. 3, pp. 83-84, fig. 3.4 |
| Supresión condicionada (respuesta emocional condicionada) | cap. 3, pp. 86-87, fig. 3.6 |
| Automoldeamiento en palomas (Brown y Jenkins, 1968) | cap. 3, pp. 87-89, fig. 3.7 |
| Entrada condicionada al comedero (seguimiento de la meta) | cap. 3, pp. 89-90, fig. 3.8 |
| Arreglos temporales: demora, huella y hacia atrás | cap. 3, pp. 91-92 (modelo: cap. 4, pp. 144-148), fig. 3.9, 4.15 |
| Espaciamiento de los ensayos: masivos y espaciados | cap. 3, pp. 92-93, fig. 3.10 |
| Preexposición al EI | cap. 3, pp. 93-94 (modelo: 125-127) |
| Inhibición latente | cap. 3, pp. 93-94 (modelos: 128-134) |
| Magnitud del EI (λ) | cap. 3, pp. 94-95 (también cap. 2, pp. 69-70; modelo: 114-117), fig. 4.2 |
| Intensidad del EC (α) | cap. 3, pp. 94-95 (modelo: 114-117), fig. 4.2 |
| Controles: pseudocondicionamiento y sensibilización | cap. 3, pp. 95-97, fig. 3.11 |
| Inhibición condicionada | cap. 3, pp. 97-100 (modelo: 119-122), fig. 3.12, 4.4 |
| Prueba de sumación | cap. 3, pp. 98-99 (modelo: 119-122), fig. 3.12 |
| Prueba de retardo de la adquisición | cap. 3, pp. 99-100 (modelo: 119-122), fig. 3.13 |
| Contingencia EC-EI (Rescorla) | cap. 3, pp. 101-103 (modelo: 125-127), fig. 3.14, 4.6 |
| Bloqueo (Kamin) | cap. 3, pp. 103-106 (modelo: 117-119), fig. 3.15 |
| Bloqueo medido con la razón de supresión (Kamin, 1969) | cap. 3, pp. 103-105, fig. 3.15 |
| Desbloqueo (Kamin) | cap. 3, pp. 105-106 (modelo: 117-119), fig. 3.16 |
| Ensombrecimiento | cap. 3, p. 106 |
| Validez relativa (Wagner y colaboradores) | cap. 3, pp. 106-108 (modelo: 119), fig. 3.17 |
| Adquisición y extinción | cap. 4, pp. 114-119, fig. 4.1, 4.3 |
| Sobreexpectativa (Kremer) | cap. 4, pp. 122-124, fig. 4.5 |
| Mackintosh y Turner (1971) | cap. 4, pp. 128-131, fig. 4.7 |
| Transferencia negativa de Hall y Pearce (1979) | cap. 4, pp. 132-133, fig. 4.8 |
| Autopreparación del EC (Sunsay, Stetson y Bouton, 2004) | cap. 4, pp. 138-140, fig. 4.11 |
| SOP: en el condicionamiento hacia atrás, el tiempo lo es (casi) todo | cap. 4, pp. 144-148, fig. 4.14, 4.15C |
| Patrón negativo: A+, B+, AB− | cap. 4, pp. 150-151, fig. 4.17 |
| Patrón positivo: AB+, A−, B− | cap. 4, pp. 150-151, fig. 4.17 |
| Agregar o quitar estímulos: Pearce frente a elementos reemplazados | cap. 4, pp. 150-153, fig. 4.18 |
| Discriminaciones con un estímulo en común (Pearce y Redhead, 1993) | cap. 4, p. 151 |
| Retención del miedo a largo plazo (Hendersen) | cap. 5, pp. 160-161, fig. 5.1 |
| La inhibición se olvida antes que la excitación (Hendersen, 1978) | cap. 5, pp. 161-162, fig. 5.2 |
| Una clave recordatoria reduce el olvido (Gordon, Smith y Katz, 1979) | cap. 5, pp. 162-163, fig. 5.3 |
| Olvido por cambio de contexto (Gordon et al., 1981) | cap. 5, pp. 164-165, fig. 5.4 |
| Renovación ABA (Bouton y King, 1983) | cap. 5, pp. 166-168, fig. 5.5 |
| Renovación ABA, AAB y ABC | cap. 5, pp. 166-168 |
| Recuperación espontánea | cap. 5, pp. 169-171, fig. 5.7 |
| Restablecimiento (reinstatement) | cap. 5, pp. 171-172 |
| Readquisición rápida | cap. 5, pp. 171-172 |
| Reconsolidación de la memoria (Nader, Schafe y LeDoux, 2000) | cap. 5, pp. 173-176, fig. 5.8 |
| Rasgo positivo serial y simultáneo (Ross y Holland, 1981) | cap. 5, pp. 178-182, fig. 5.10-5.12 |
| Extinguir el rasgo positivo no elimina el establecimiento de la ocasión (Rescorla, 1986) | cap. 5, p. 183 |
| Rasgo negativo: inhibidor simple frente a establecedor negativo de la ocasión | cap. 5, pp. 183-186, fig. 5.13 |
| Sistemas de conducta: la duración del EC cambia la forma de la respuesta | cap. 5, pp. 193-197, fig. 5.17 y 5.19 |
| Aversión al sabor en un solo ensayo, extinción y recuperación espontánea (Rosas y Bouton, 1996) | cap. 6, pp. 208-209, fig. 6.1 |
| Interferencia de un segundo sabor en la demora (Revusky, 1971) | cap. 6, pp. 210-211, fig. 6.2 |
| Seguridad aprendida y memoria de corto plazo (Best, Gemberling y Johnson, 1979) | cap. 6, pp. 211-213, fig. 6.3 |
| Potenciación del olor por el sabor (Palmerino, Rusiniak y Garcia, 1980) | cap. 6, pp. 216-218, fig. 6.5 |
| Aprender lugares o respuestas en el laberinto en cruz (Tolman, Ritchie y Kalish, 1946b) | cap. 7, pp. 249-250, fig. 7.3 |
| Aprendizaje latente en el laberinto de 14 unidades (Tolman y Honzik, 1930) | cap. 7, pp. 250-252, fig. 7.4 |
| Control de estímulos: la luz como estímulo discriminativo | cap. 7, pp. 252-254, fig. 7.5 |
| Reforzamiento condicionado: la luz como reforzador | cap. 7, pp. 254-255 |
| Cadena de conducta | cap. 7, pp. 255-256, fig. 7.6 |
| Un reforzador condicionado salva la demora | cap. 7, p. 255 |
| Programas de reforzamiento: RF, RV, IF e IV | cap. 7, pp. 257-260, fig. 7.7, 7.8 |
| Ley de igualación (Herrnstein) | cap. 7, pp. 260-264, fig. 7.9 |
| Elección entre programas de razón | cap. 7, pp. 263-264 |
| Hipérbola de Herrnstein | cap. 7, pp. 264-266, fig. 7.11 |
| Impulsividad y autocontrol (regla de Ainslie-Rachlin) | cap. 7, pp. 266-271, fig. 7.12-7.14 |
| Curvas de demanda: necesidades y lujos | cap. 7, pp. 272-274, fig. 7.15 |
| Dos reforzadores: sustitutos, independientes y complementos | cap. 7, pp. 274-275, fig. 7.16 |
| Principio de Premack: la preferencia predice el reforzamiento (Premack, 1963) | cap. 7, pp. 277-280, fig. 7.18 |
| Castigo según Premack: la rueda motorizada (Weisman y Premack) | cap. 7, pp. 280-281 |
| Privación de respuesta: una conducta menos preferida también refuerza (Timberlake y Allison, 1974) | cap. 7, pp. 281-282 |
| Modelo de distancia mínima: presiones y comida con razones crecientes (Staddon, 1979; Allison, 1989) | cap. 7, pp. 282-284, fig. 7.19-7.20 |
| Categorización: autos, sillas, flores y gatos (Bhatt, 1988) | cap. 8, pp. 295-305, fig. 8.4-8.5 |
| Gradiente de generalización: colores de la tecla (Guttman y Kalish, 1956) | cap. 8, pp. 305-307, fig. 8.8 |
| El entrenamiento de discriminación afila el gradiente (Jenkins y Harrison, 1960, 1962) | cap. 8, pp. 307-308, fig. 8.9 |
| Gradientes excitatorio e inhibitorio con líneas inclinadas (Honig y colaboradores, 1963) | cap. 8, pp. 308-309, fig. 8.10 |
| Desplazamiento del máximo (Hanson, 1959) | cap. 8, pp. 309-311, fig. 8.11-8.12 |
| Transposición: ¿elige la tecla "más clara"? (Spence) | cap. 8, pp. 311-312, fig. 8.13 |
| Igualación a la muestra demorada: la memoria de trabajo de la paloma (Roberts, 1972) | cap. 8, pp. 326-327, fig. 8.16 y 8.21 |
| Interferencia proactiva en la igualación a la muestra demorada | cap. 8, pp. 327-328 |
| El laberinto radial: memoria de trabajo de los lugares (Olton) | cap. 8, pp. 328-329, fig. 8.23 |
| Rotar o transponer los objetos del laberinto radial (Suzuki, Augerinos y Black, 1980) | cap. 8, pp. 329-330, fig. 8.23 |
| Recordar los lugares visitados o los que faltan (Cook, Brown y Riley, 1985) | cap. 8, pp. 330-331, fig. 8.24A |
| Procedimiento de pico (Roberts, 1981) | cap. 8, pp. 336-339, fig. 8.28 y 8.30 |
| Inhibición de la demora: la supresión se concentra al final del EC (Rosas y Alonso, 1996) | cap. 8, pp. 338-339 (también cap. 3, p. 98), fig. 8.29A |
| Bisección temporal (Church y Deluty, 1977) | cap. 8, pp. 339-340 |
| El laberinto de agua: la rata aprende un lugar, no un camino (Morris, 1981) | cap. 8, pp. 347-349, fig. 8.34 |
| Bloqueo en el laberinto de agua: el faro bloquea a las claves de la sala (Roberts y Pearce, 1999) | cap. 8, pp. 350-352, fig. 8.36 |
| Privación y resistencia a la extinción (Perin, 1942) | cap. 9, pp. 364-366, fig. 9.1 |
| Aprendizaje de incentivo: más hambre (Balleine, 1992) | cap. 9, pp. 367-370, fig. 9.4A |
| Aprendizaje de incentivo: menos hambre (Balleine, 1992) | cap. 9, pp. 367-370, fig. 9.4B |
| Contraste sucesivo negativo (Crespi) | cap. 9, pp. 376-378, fig. 9.8, 9.9 |
| Frustración en el corredor doble (Amsel y Roussel, 1952; Wagner, 1959) | cap. 9, pp. 380-382, fig. 9.11 |
| Efecto del reforzamiento parcial en la extinción | cap. 9, pp. 384-387, fig. 9.13 |
| Transferencia pavloviana a la evitación: EC+ y EC− (Rescorla y LoLordo, 1965) | cap. 9, pp. 387-389, fig. 9.15 |
| Transferencia pavloviano-instrumental específica y general (Corbit, Janak y Balleine, 2007) | cap. 9, pp. 389-394, fig. 9.16 |
| Habituación a corto y a largo plazo: estímulos masivos y espaciados (Davis, 1970) | cap. 9, pp. 403-404 (cap. 4, pp. 147-149) |
| Evitación señalada y teoría de los dos factores (Mowrer y Lamoureaux) | cap. 10, pp. 412-420, fig. 10.1-10.3 |
| Evitación de Sidman (sin señal) | cap. 10, pp. 416-418, fig. 10.4 |
| La respuesta importa: apagar el aviso y evitar el choque (Bolles, Stokes y Younger, 1966) | cap. 10, pp. 418-421, fig. 10.5 |
| Congelarse para evitar el choque, y congelarse castigado (Bolles y Riley, 1973) | cap. 10, pp. 422-424, fig. 10.8 |
| Desamparo aprendido: diseño triádico (Seligman y Maier) | cap. 10, pp. 431-436, fig. 10.11 |
| "Superstición": conductas terminales e interinas (Staddon y Ayres) | cap. 10, pp. 437-440, fig. 10.13 |
| Castigo: lo que se aprende sobre la caja y sobre la respuesta (Bolles et al.) | cap. 10, pp. 442-445, fig. 10.14-10.15 |
| Devaluación del reforzador (Colwill y Rescorla) | cap. 10, pp. 446-448, fig. 10.17 |
| La devaluación necesita volver a probar el reforzador (Balleine, Garner y Dickinson, 1995) | cap. 10, pp. 449-450, fig. 10.19 |
| El estímulo discriminativo indica qué respuesta da qué consecuencia: E‑(R‑C) (Colwill y Rescorla, 1990b) | cap. 10, pp. 455-456, fig. 10.22 |
| Del acto al hábito: sobreentrenamiento y devaluación (Holland) | cap. 10, pp. 456-461, fig. 10.23 |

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
