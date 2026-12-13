# Guía de estudio

Genera la guía de estudio del libro *Learning and Behavior: A Contemporary Synthesis* (Bouton, 2016) en dos PDF:

- `guia-estudio-bouton-estudiante.pdf`: resúmenes, glosario, instrucciones de cada práctica y preguntas.
- `guia-estudio-bouton-tutor.pdf`: lo mismo, con las respuestas de todas las preguntas.

## Contenido

- `contenido/*.md`: el texto de cada capítulo, en Markdown con bloques propios (`:::concepto`, `:::practica id`, `:::revisita id`, `:::repaso`, `:::solotutor`, etc.). Ver `md.mjs`.
- Las fichas de las prácticas (procedimiento, qué esperar y preguntas) se toman de las plantillas del simulador (`src/engine/templates.ts` y `src/content/questions.ts`), así que la guía y el simulador no se desincronizan.
- `estilos.css`: estilo Samay (tipografías Krona One y Montserrat de `src/assets/fonts`).

## Cómo regenerarla

```bash
npm ci
npm run build                 # la app compilada se usa para las capturas
node guia/capturas.mjs        # capturas de cada experimento en guia/.capturas
node guia/construir.mjs       # PDF en guia/salida (o pasar otra carpeta como argumento)
```

Requiere Chromium de Playwright y `pdftotext` (poppler-utils) para numerar el índice. Para corregir los marcadores y comprimir el PDF usa `python3` con `pikepdf` (`pip install pikepdf`); sin él, el PDF sale igual pero más pesado.

El PDF tiene texto seleccionable y buscable, índice con enlaces a cada sección, marcadores (panel lateral del lector) y enlaces en las referencias cruzadas («capítulo 9», «práctica 1.1», «Vuelve a la práctica…»). Las capturas se toman a escala 0,7 y calidad JPEG 60 para que cada guía pese menos de 7 MB y pueda subirse a Google Drive. El generador avisa si alguna plantilla del simulador no aparece en la guía.
