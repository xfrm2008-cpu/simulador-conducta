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

Requiere Chromium de Playwright y `pdftotext` (poppler-utils) para numerar el índice. El generador avisa si alguna plantilla del simulador no aparece en la guía.
