/**
 * Review questions and a teaching suggestion for every experiment
 * (Spanish texts, shown under the experiment's summary).
 * - predict: to answer before pressing "Iniciar".
 * - reflect: to answer after looking at the results.
 * - tryIt: a variation for the class (seed, free lab, another group).
 */
export interface ExperimentQuestions {
  predict: string;
  reflect: string;
  tryIt: string;
}

export const QUESTIONS: Record<string, ExperimentQuestions> = {
  "supresion-condicionada": {
    predict:
      "¿Qué valor de la razón de supresión esperas en el grupo control? ¿Y en el grupo tono-choque al final del condicionamiento?",
    reflect:
      "¿Por qué una razón cercana a 0 indica mucho miedo, si lo que se mide son presiones de palanca y no el miedo mismo?",
    tryIt:
      'Cambia la semilla varias veces: ¿cuánto varía la velocidad con que baja la razón entre "ratas"?',
  },
  "adquisicion-extincion": {
    predict:
      "¿La curva de adquisición será recta, acelerada o negativamente acelerada? ¿Por qué?",
    reflect:
      "Según Rescorla-Wagner, ¿por qué el aprendizaje es mayor en los primeros ensayos que en los últimos?",
    tryIt:
      "En el laboratorio libre, duplica la saliencia α del tono y compara la rapidez de la adquisición.",
  },
  "bloqueo-kamin": {
    predict:
      "Si el compuesto ruido + luz se empareja con el choque, ¿cuánto miedo crees que producirá la luz sola en cada grupo?",
    reflect:
      "¿Qué dice el bloqueo sobre la idea de que basta con que dos cosas ocurran juntas para que se asocien?",
    tryIt:
      "Acorta la fase 1 en el laboratorio libre: ¿qué pasa con el bloqueo si el ruido no llegó a predecir bien el choque?",
  },
  ensombrecimiento: {
    predict:
      "¿La luz entrenada en compuesto producirá tanto miedo como la luz entrenada sola?",
    reflect:
      "¿En qué se parece y en qué se diferencia el ensombrecimiento del bloqueo?",
    tryIt:
      "Haz más saliente el ruido que la luz: ¿cuál de los dos ensombrece al otro?",
  },
  "inhibicion-condicionada": {
    predict:
      "Si L va seguida de choque y LN no, ¿qué valor tendrá la fuerza asociativa de N al final?",
    reflect:
      "¿Por qué hace falta una prueba de sumación o de retardo para decir que N es un inhibidor?",
    tryIt:
      "Sigue con la prueba de sumación del mismo capítulo y compara los dos criterios de inhibición.",
  },
  sobreexpectativa: {
    predict:
      "Si dos estímulos ya predicen el choque por separado y luego se refuerzan juntos, ¿subirá o bajará la fuerza de cada uno?",
    reflect:
      "¿Por qué este resultado es una predicción sorprendente de Rescorla-Wagner y difícil para teorías anteriores?",
    tryIt: "Aumenta los ensayos de compuesto: ¿hasta dónde baja cada estímulo?",
  },
  "contingencia-rescorla": {
    predict:
      "Si el choque es igual de probable con y sin tono, ¿el tono producirá miedo aunque a veces vaya seguido de choque?",
    reflect:
      "¿Qué papel cumple el contexto en la explicación de Rescorla-Wagner de la contingencia?",
    tryIt:
      "Cambia en el laboratorio libre la proporción de choques sin tono y observa cómo cambia la fuerza del tono.",
  },
  "magnitud-ei": {
    predict:
      "¿Un choque más intenso cambia la rapidez del aprendizaje, su nivel final o ambos?",
    reflect:
      "¿Qué parámetro del modelo representa la magnitud del EI y qué efecto tiene en la curva?",
    tryIt: "Prueba un λ intermedio y ubica su curva entre las otras dos.",
  },
  "intensidad-ec": {
    predict:
      "¿Un tono más intenso cambia el nivel final de la respuesta o solo la rapidez con que se alcanza?",
    reflect:
      "Compara con la magnitud del EI: ¿por qué α y λ producen curvas distintas?",
    tryIt:
      "Pon α muy baja (0.05) y mira cuántos ensayos hacen falta para aprender.",
  },
  desbloqueo: {
    predict:
      "Si en la fase de compuesto el choque es más fuerte que antes, ¿aprenderá algo la luz?",
    reflect:
      '¿Por qué el cambio en el EI "desbloquea" el aprendizaje según Rescorla-Wagner?',
    tryIt:
      "Prueba un choque más débil en el compuesto: ¿qué le pasa entonces a la luz?",
  },
  "validez-relativa": {
    predict:
      "X se refuerza en la mitad de los ensayos en ambos grupos. ¿Producirá el mismo miedo en los dos?",
    reflect:
      "¿Qué indica este experimento sobre la importancia de que un estímulo sea el mejor predictor disponible?",
    tryIt:
      "Revisa la fuerza de A y B en cada grupo: ¿cuál de ellos le quita el aprendizaje a X?",
  },
  "prueba-sumacion": {
    predict:
      "Al presentar el inhibidor junto a otro excitador, ¿la respuesta será mayor, igual o menor que la del excitador solo?",
    reflect:
      "¿Por qué la sumación por sí sola no basta para distinguir inhibición de una simple distracción?",
    tryIt:
      "Compara con un estímulo neutro nuevo en el compuesto: ¿cuánto reduce la respuesta?",
  },
  "prueba-retardo": {
    predict:
      "Si el inhibidor se empareja ahora con el choque, ¿aprenderá más rápido o más lento que un estímulo nuevo?",
    reflect:
      "¿Por qué conviene usar juntas la prueba de sumación y la de retardo?",
    tryIt:
      "Aumenta los ensayos de entrenamiento inhibitorio y mira si el retardo es mayor.",
  },
  "preexposicion-ei": {
    predict:
      "Si los choques ya ocurrieron muchas veces solos en la caja, ¿el tono se condicionará igual de bien?",
    reflect:
      '¿Qué estímulo "bloquea" al tono en este caso, según Rescorla-Wagner?',
    tryIt: "Cambia la saliencia del contexto: ¿aumenta o disminuye el efecto?",
  },
  "controles-pseudocondicionamiento": {
    predict:
      "¿Responderá algo al tono el grupo que recibió choques sin emparejar con el tono?",
    reflect:
      "¿Por qué un buen experimento de condicionamiento necesita estos grupos control?",
    tryIt:
      "Compara la respuesta de cada control con la del grupo emparejado y describe qué descarta cada uno.",
  },
  "garcia-koelling": {
    predict:
      "¿Qué agua evitarán las ratas que sintieron malestar: la de sabor o la de luz y clic? ¿Y las que recibieron choques?",
    reflect:
      "¿Por qué este resultado contradice la idea de que cualquier estímulo se asocia igual con cualquier consecuencia?",
    tryIt:
      'Mira la fuerza asociativa de cada estímulo en los dos grupos y relaciónela con la "preparación".',
  },
  "aversion-un-ensayo": {
    predict:
      "¿Cuánto beberán al día siguiente de un solo emparejamiento? ¿Volverá la aversión a los 28 días?",
    reflect:
      "¿Qué indica la recuperación espontánea sobre lo que se aprende en la extinción?",
    tryIt:
      "Compara con la recuperación espontánea del capítulo 5: ¿qué tienen en común?",
  },
  "aversion-demora": {
    predict:
      "¿Hasta cuántas horas de demora crees que la rata todavía aprende a evitar el sabor?",
    reflect:
      "¿Por qué la aversión al sabor tolera demoras que en otros condicionamientos impedirían aprender?",
    tryIt:
      "Compara con el intervalo de huella del capítulo 2, que se mide en segundos.",
  },
  "premack-preferencia": {
    predict:
      "Si cada presión da 5 s de acceso al reforzador, ¿qué grupo presionará más: el que tiene una rueda pesada o el que tiene agua con sacarosa al 16 %? ¿Por qué?",
    reflect:
      "¿Por qué Premack decía que lo que define a un reforzador es la probabilidad de la conducta y no el estímulo? ¿Cómo evita eso la circularidad de la ley del efecto?",
    tryIt:
      "En Laboratorio libre, iguala la probabilidad base de la rueda y la de la sacarosa: ¿presionan lo mismo?",
  },
  "premack-castigo": {
    predict:
      "Si beber pone en marcha una rueda que obliga a correr, ¿la rata beberá más o menos? ¿Depende de si tiene sed?",
    reflect:
      "¿Qué muestra este experimento sobre la idea de que el castigo funciona porque el estímulo es aversivo?",
    tryIt:
      "En Laboratorio manual, prueba con 5 s de bebida y 2 s de rueda en el grupo con sed: ¿sigue habiendo castigo?",
  },
  "privacion-respuesta": {
    predict:
      "La rata prefiere beber a correr. Si para correr tiene que beber, ¿beberá más que en la línea base?",
    reflect:
      "¿Por qué este resultado contradice el principio de Premack? ¿Qué condición propone la hipótesis de privación de respuesta?",
    tryIt:
      "En Laboratorio libre, pon el peso de la rueda en 1: ¿cuánto cambia el efecto? ¿Qué significa ese peso?",
  },
  "distancia-minima": {
    predict:
      "Al pasar de RF 1 a RF 32, ¿las presiones subirán siempre, bajarán siempre o harán otra cosa? ¿Y la comida obtenida?",
    reflect:
      "¿Por qué los programas intermedios producen más trabajo que los más ricos y los más pobres? ¿Qué relación tiene esto con la curva de demanda?",
    tryIt:
      "En Laboratorio libre, sube el punto de felicidad de la comida: ¿en qué razón está ahora el máximo de presiones?",
  },
  "interferencia-sabor": {
    predict:
      "Si entre la sacarina y el malestar la rata bebe agua con vinagre, ¿la aversión a la sacarina será igual, mayor o menor?",
    reflect:
      "¿Por qué Revusky pensó que la falta de otros sabores en la demora explica que la aversión tolere horas de demora? ¿Pasaría lo mismo con un tono y comida?",
    tryIt:
      "En Laboratorio libre, cambia el vinagre por agua sola o por la luz y el clic: ¿cuál interfiere y cuál no?",
  },
  "seguridad-aprendida": {
    predict:
      "Si la rata prueba el vinagre 4 horas antes del emparejamiento con malestar, ¿la aversión será mayor o menor? ¿Y si después de esa preparación bebe vainilla?",
    reflect:
      "¿Por qué el resultado del grupo 3 va en contra de la idea de que la rata aprende que el vinagre es \"seguro\"? ¿Qué explica el modelo de memoria de corto plazo de Wagner?",
    tryIt:
      "En Laboratorio libre, deja 24 horas entre la preparación y el emparejamiento: ¿sigue debilitando la aversión?",
  },
  "potenciacion-olor": {
    predict:
      "Según Rescorla-Wagner, ¿el sabor debería ensombrecer al olor o reforzarlo? ¿Cuál grupo evitará más el olor?",
    reflect:
      "¿Por qué la potenciación es lo contrario del ensombrecimiento? ¿Qué papel tienen las asociaciones entre el olor y el sabor (dentro del compuesto)?",
    tryIt:
      "En Laboratorio libre, pon en 0 la asociación entre señales bebidas juntas y repite: ¿qué pasa con la potenciación?",
  },
  "autopreparacion-ec": {
    predict:
      "Si la luz se presenta sola 60 s antes de cada ensayo luz-comida, ¿la rata aprenderá más rápido, igual o más lento que sin esa presentación?",
    reflect:
      "¿Por qué preparar con el mismo EC frena el aprendizaje y preparar con el otro EC casi no lo cambia? ¿Qué dice Wagner sobre la sorpresa?",
    tryIt:
      "Abre los parámetros y alarga a varios minutos el tiempo entre la preparación y el ensayo: ¿desaparece el efecto?",
  },
  reconsolidacion: {
    predict:
      "Un día después de aprender, ¿puede una droga dada después de recordar el tono afectar ese recuerdo ya consolidado?",
    reflect:
      "¿Por qué la anisomicina solo funciona si antes se presenta el tono? ¿Qué significa que un recuerdo tenga que volver a guardarse cada vez que se recupera?",
    tryIt:
      "Piensa en cómo podría usarse esta idea para tratar recuerdos traumáticos y qué dudas plantea el libro (pp. 174-176).",
  },
  "tolerancia-morfina": {
    predict:
      "Los dos grupos recibieron la misma droga el mismo número de veces. ¿Por qué podría importar en qué cuarto la recibieron?",
    reflect:
      "¿Por qué la rata del cuarto distinto vuelve a sentir todo el efecto de la morfina? ¿Qué pasa en el cuarto de la droga cuando se inyecta solución salina?",
    tryIt:
      "Relaciona el resultado con las sobredosis en lugares nuevos que describe el libro (pp. 62-63).",
  },
  automoldeamiento: {
    predict:
      "¿Cuántos emparejamientos crees que hacen falta para que la paloma empiece a picotear la tecla?",
    reflect:
      "Si la comida llega haga lo que haga la paloma, ¿por qué picotea la tecla?",
    tryIt:
      "Observa el grupo control: ¿qué muestra sobre la necesidad de una relación entre tecla y grano?",
  },
  "seguimiento-senales": {
    predict: "¿Qué hará la paloma cuando la tecla anuncie que no habrá grano?",
    reflect:
      "¿Cómo se relacionan el acercamiento y el alejamiento con la fuerza asociativa positiva y negativa?",
    tryIt:
      "Piensa en un ejemplo humano de seguimiento de señales (por ejemplo, ante un logotipo o un sonido).",
  },
  "generalizacion-color": {
    predict: "¿La paloma picoteará colores que nunca vio? ¿Cuáles más?",
    reflect:
      "¿Qué indica la pendiente del gradiente sobre cuánto controla el color la conducta?",
    tryIt:
      "Compara el gradiente con los del experimento de Jenkins y Harrison.",
  },
  "gradiente-entrenamiento": {
    predict: "¿Qué grupo tendrá el gradiente más plano y cuál el más agudo?",
    reflect:
      "¿Por qué en el grupo control el tono casi no controla la conducta, si siempre estuvo presente al reforzar?",
    tryIt:
      "Relaciona el resultado con el bloqueo y la validez relativa del capítulo 3.",
  },
  "gradientes-excitatorio-inhibitorio": {
    predict:
      'En el grupo cuya línea vertical anuncia "no hay comida", ¿qué inclinación producirá más picotazos?',
    reflect:
      "¿Qué indica el gradiente inhibitorio sobre lo que aprende la paloma con el S−?",
    tryIt: "Compara con el patrón de rasgo negativo del capítulo 5.",
  },
  "desplazamiento-maximo": {
    predict:
      "¿A qué color responderá más el grupo con S− = 555 nm: al 550 reforzado o a otro?",
    reflect:
      "Explica con la teoría de Spence por qué el máximo se aleja del S−.",
    tryIt:
      "Compara los grupos 555 y 590 nm: ¿por qué el desplazamiento es mayor cuando el S− está más cerca?",
  },
  "igualacion-demorada": {
    predict: "¿Con qué demora crees que la paloma acertará solo por azar?",
    reflect: "¿Por qué más picotazos a la muestra mejoran el recuerdo?",
    tryIt:
      "Cambia la semilla y mira si la diferencia entre 1 y 15 picotazos se mantiene.",
  },
  "laberinto-radial": {
    predict: "Con ocho brazos y comida que no se repone, ¿cuántos brazos distintos crees que visitará la rata en sus ocho primeras elecciones?",
    reflect: "¿Por qué con 17 brazos la rata comete más repeticiones que con 8, aunque siga muy por encima del azar?",
    tryIt: "En Ver parámetros, sube el olvido de cada lugar por elección y mira cómo se acerca al azar.",
  },
  "radial-rotacion": {
    predict: "Si giras los objetos de fuera 180° durante la pausa, ¿la rata irá a los brazos que no recorrió o a los objetos que no visitó?",
    reflect: "¿Qué dice la transposición sobre cómo reconoce la rata cada lugar?",
    tryIt: "Alarga la pausa a 30 minutos en el grupo sin cambios y mira si las elecciones nuevas bajan.",
  },
  "radial-codigo": {
    predict: "¿En qué momento del ensayo crees que una pausa le hace más daño a la rata: al principio, a la mitad o al final?",
    reflect: "¿Por qué la curva baja después de la mitad si la rata ya visitó más brazos?",
    tryIt: "En Ver parámetros, desmarca «Cambia a recordar lo que falta a mitad del ensayo» y mira cómo cambia la curva.",
  },
  "piscina-morris": {
    predict: "Si la rata siempre salió del oeste y ahora sale del sur, ¿llegará directo a la plataforma o se perderá?",
    reflect: "¿Qué hace la rata del grupo lugar nuevo al principio de la prueba, y qué dice eso de lo que aprendió?",
    tryIt: "En Ver parámetros, cierra la cortina en el entrenamiento y mira si la rata aprende a encontrar la plataforma.",
  },
  "piscina-bloqueo": {
    predict: "Si la rata ya sabe que el faro marca la plataforma, ¿aprenderá también dónde está respecto a la sala?",
    reflect: "¿Por qué este resultado sugiere que el aprendizaje espacial sigue las mismas reglas que el condicionamiento?",
    tryIt: "En Ver parámetros, baja el aprendizaje del faro y mira si el bloqueo se debilita.",
  },
  "interferencia-proactiva": {
    predict:
      "¿Se equivocará más la paloma cuando la muestra anterior fue de otro color?",
    reflect:
      "¿Por qué un intervalo entre ensayos largo reduce la interferencia?",
    tryIt:
      "Piensa en un ejemplo de interferencia proactiva al estudiar dos idiomas o dos listas.",
  },
  "inhibicion-latente": {
    predict:
      "Si el tono se presentó muchas veces solo antes del condicionamiento, ¿se aprenderá más rápido o más lento?",
    reflect:
      "¿Por qué Rescorla-Wagner no predice la inhibición latente y los modelos de atención sí?",
    tryIt:
      "Compara las curvas de Rescorla-Wagner, Pearce-Hall y Mackintosh sobre el mismo protocolo.",
  },
  "hall-pearce": {
    predict:
      "Si el tono anunció primero un choque débil, ¿aprenderá más rápido a anunciar uno fuerte?",
    reflect:
      "¿Qué le pasa a la atención al tono cuando ya predice bien su consecuencia, según Pearce y Hall?",
    tryIt: "Compara este resultado con lo que predice Mackintosh.",
  },
  "mackintosh-turner": {
    predict:
      "Si el ruido ya predecía el choque, ¿se aprenderá algo sobre la luz añadida, incluso cuando el choque cambia?",
    reflect: "¿Por qué la atención a un estímulo redundante disminuye?",
    tryIt: "Relaciona este resultado con el bloqueo de Kamin.",
  },
  "retencion-miedo": {
    predict:
      "¿El miedo condicionado se olvida en semanas? ¿Depende de cuán fuerte fue el aprendizaje?",
    reflect: "¿Qué diferencia hay entre olvidar algo y no poder recuperarlo?",
    tryIt:
      "Compara los grupos con distinta intensidad de entrenamiento al final de la retención.",
  },
  "olvido-inhibicion": {
    predict:
      "Después de un tiempo, ¿qué se olvida antes: la excitación o la inhibición?",
    reflect:
      "¿Qué consecuencias podría tener esto en la recaída después de una terapia?",
    tryIt:
      "Relaciona el resultado con la recuperación espontánea del capítulo 5.",
  },
  "clave-recordatoria": {
    predict:
      "¿Ayudará a recordar volver a ver una parte del contexto de entrenamiento poco antes de la prueba?",
    reflect:
      "¿Por qué una clave recordatoria indica que el recuerdo no se había perdido?",
    tryIt:
      "Compara con la renovación de la extinción: ¿qué papel tiene el contexto en ambos casos?",
  },
  "olvido-contexto": {
    predict:
      "¿Se recordará igual en una caja diferente de la del entrenamiento?",
    reflect: '¿Qué parte del "olvido" se explica por el cambio de contexto?',
    tryIt:
      "Piensa en un ejemplo de estudiar en un lugar y rendir un examen en otro.",
  },
  "renovacion-aba": {
    predict:
      "Después de extinguir el miedo en la caja B, ¿volverá en la caja A?",
    reflect:
      "¿Qué indica la renovación sobre si la extinción borra o no el aprendizaje original?",
    tryIt: "Sigue con las variantes AAB y ABC para comparar.",
  },
  "renovacion-variantes": {
    predict: "¿En cuál de las tres variantes esperas más renovación?",
    reflect:
      "¿Por qué hay renovación incluso cuando la prueba ocurre en un contexto nuevo (ABC)?",
    tryIt:
      "Piensa qué implica esto para una terapia de exposición hecha siempre en el consultorio.",
  },
  "recuperacion-espontanea": {
    predict:
      "Tras la extinción, ¿volverá el miedo solo con el paso del tiempo?",
    reflect: "¿Por qué Bouton considera el tiempo como otro tipo de contexto?",
    tryIt:
      "Cambia el tiempo de descanso en el laboratorio libre y mira cuánto se recupera.",
  },
  restablecimiento: {
    predict:
      "Si después de la extinción llegan choques solos, ¿volverá el miedo al tono?",
    reflect:
      "¿Por qué el restablecimiento depende del contexto en que llegan esos choques?",
    tryIt:
      "Relaciona el resultado con las recaídas tras un estrés en personas con fobias.",
  },
  "readquisicion-rapida": {
    predict:
      "Después de la extinción, ¿la segunda adquisición será más rápida que la primera?",
    reflect: "¿Qué indica la readquisición rápida sobre lo que quedó guardado?",
    tryIt: "Compara en la razón de supresión qué tan rápido vuelve el miedo en cada adquisición.",
  },
  "espaciamiento-ensayos": {
    predict:
      "¿Se aprende mejor con ensayos seguidos o separados por más tiempo?",
    reflect: "¿Cómo explica el modelo el efecto del espaciamiento?",
    tryIt:
      "Piensa en la diferencia entre estudiar todo la noche anterior y estudiar un poco cada día.",
  },
  "bloqueo-supresion": {
    predict:
      "¿La razón de supresión de la luz será distinta en el grupo de bloqueo y en el control?",
    reflect:
      "¿Por qué conviene ver el bloqueo con una medida de conducta y no solo con V?",
    tryIt:
      "Compara con la plantilla de bloqueo basada solo en la fuerza asociativa.",
  },
  "entrada-comedero": {
    predict:
      "¿Entrará la rata al comedero también antes del EC? ¿Cómo se distingue la respuesta condicionada?",
    reflect: "¿Por qué hay que restar las entradas previas al EC?",
    tryIt:
      "Compara con el automoldeamiento de la paloma: seguimiento de la meta frente a seguimiento de la señal.",
  },
  "revaluacion-ei": {
    predict:
      "Si después del condicionamiento el ruido fuerte se habitúa, ¿cambiará la respuesta al tono?",
    reflect:
      "¿Qué indica este resultado sobre si se asocia el EC con la respuesta o con una representación del EI?",
    tryIt: "Relaciona con la devaluación del reforzador del capítulo 10.",
  },
  "segundo-orden": {
    predict:
      "Si el tono nunca se empareja con el choque, ¿puede llegar a producir miedo?",
    reflect: "¿Qué papel cumple la luz, que sí se emparejó con el choque?",
    tryIt:
      "Piensa en ejemplos de estímulos que generan emoción por su relación con otros estímulos.",
  },
  "precondicionamiento-sensorial": {
    predict:
      "Si tono y luz se presentaron juntos antes de condicionar la luz, ¿producirá miedo el tono?",
    reflect: "¿En qué se diferencia del condicionamiento de segundo orden?",
    tryIt: "Compara las dos plantillas y el orden de sus fases.",
  },
  "patron-negativo": {
    predict:
      "Si A y B por separado van seguidos de choque pero juntos no, ¿podrá la rata aprenderlo?",
    reflect:
      "¿Por qué Rescorla-Wagner con elementos simples no puede resolver este problema?",
    tryIt:
      "Compara los modelos de Pearce y de elementos reemplazados en la gráfica.",
  },
  "patron-positivo": {
    predict: "¿Podrá aprender que solo el compuesto AB anuncia el choque?",
    reflect:
      "¿Qué ventaja tiene representar el compuesto como un estímulo distinto?",
    tryIt: "Compara la velocidad de aprendizaje con el patrón negativo.",
  },
  "agregar-quitar-estimulos": {
    predict:
      "¿Qué afecta más la respuesta: agregar un estímulo nuevo o quitar uno entrenado?",
    reflect: "¿Por qué los dos modelos hacen predicciones diferentes?",
    tryIt: "Anota qué modelo se ajusta mejor a lo que describe el libro.",
  },
  "pearce-redhead": {
    predict: "¿Será más fácil discriminar A de AB o AB de ABC?",
    reflect:
      "¿Qué indica el resultado sobre cómo se generaliza entre compuestos que comparten elementos?",
    tryIt: "Compara las predicciones de Pearce y de Rescorla-Wagner.",
  },
  "ocasion-serial-simultaneo": {
    predict:
      "¿Cambia lo que se aprende si el rasgo va antes del objetivo o al mismo tiempo?",
    reflect:
      "¿Qué diferencia hay entre un estímulo que predice el EI y uno que establece la ocasión?",
    tryIt: "Observa la forma de la respuesta en cada grupo.",
  },
  "ocasion-extincion-rasgo": {
    predict:
      "Si se extingue el rasgo positivo solo, ¿dejará de funcionar como establecedor de la ocasión?",
    reflect:
      "¿Por qué este resultado separa el establecimiento de la ocasión de una simple asociación con el EI?",
    tryIt: "Compara con lo que pasaría con un excitador simple.",
  },
  "ocasion-rasgo-negativo": {
    predict:
      "¿Un rasgo negativo serial funciona igual que un inhibidor condicionado?",
    reflect: "¿Cómo se distinguen en una prueba de transferencia?",
    tryIt: "Relaciona con la inhibición condicionada del capítulo 3.",
  },
  "sistemas-conducta-duracion": {
    predict:
      "Con un EC largo, ¿la rata esperará en el comedero o hará otra cosa?",
    reflect:
      "¿Qué dice la teoría de los sistemas de conducta sobre la forma de la respuesta condicionada?",
    tryIt:
      "Compara la búsqueda focal y la general al comienzo y al final del EC largo.",
  },
  moldeamiento: {
    predict:
      "¿Qué conductas deberías reforzar primero para llegar a la presión de palanca?",
    reflect:
      "¿Qué pasa si refuerza demasiado tiempo una aproximación intermedia?",
    tryIt:
      "Compite con un compañero: ¿quién logra la primera presión con menos bolitas?",
  },
  "discriminacion-luz": {
    predict:
      "¿Presionará la rata igual con la luz encendida que apagada al final del entrenamiento?",
    reflect:
      "¿Qué es un estímulo discriminativo y en qué se diferencia de un EC pavloviano?",
    tryIt:
      "Mira el registro acumulativo: ¿cómo se ve la discriminación en la pendiente?",
  },
  "ley-del-efecto": {
    predict: "¿Cómo cambiará la tasa de presiones a lo largo de la sesión?",
    reflect: "¿Cómo describiría Thorndike lo que ocurre?",
    tryIt: "Cambia la semilla y compara la rapidez de adquisición.",
  },
  "programas-reforzamiento": {
    predict:
      "¿Qué programa producirá la tasa más alta? ¿Cuál mostrará festones?",
    reflect:
      "¿Por qué los programas de razón producen tasas más altas que los de intervalo?",
    tryIt:
      "Relaciona cada registro acumulativo con un ejemplo de la vida diaria.",
  },
  "extincion-operante": {
    predict:
      "Al retirar las bolitas, ¿la tasa bajará de inmediato o primero subirá?",
    reflect: "¿Qué es el estallido de extinción y por qué ocurre?",
    tryIt:
      "Piensa en un ejemplo de estallido de extinción en un niño o en una máquina expendedora.",
  },
  "magnitud-reforzador": {
    predict: "¿Más bolitas por reforzador producirán más presiones?",
    reflect: "¿Por qué el efecto de la magnitud no es ilimitado?",
    tryIt: "Compara las tasas al final de la sesión en cada grupo.",
  },
  "demora-reforzador": {
    predict:
      "¿Cuánta demora entre la presión y la bolita crees que impide aprender?",
    reflect: "¿Por qué la demora debilita el aprendizaje?",
    tryIt:
      'Sigue con "Un reforzador condicionado salva la demora" del capítulo 7.',
  },
  "frustracion-doble-corredor": {
    predict: "¿Correrá la rata más rápido o más despacio por el segundo corredor después de encontrar vacía la meta del primero?",
    reflect: "¿Por qué las ratas que nunca comieron en la meta 1 no corren tan rápido por el segundo corredor?",
    tryIt: "En Ver parámetros, pon en 0 el efecto de la frustración y mira si las dos líneas del grupo experimental se juntan.",
  },
  "contraste-negativo": {
    predict:
      "Si la rata pasa de recibir mucha comida a poca, ¿responderá como las que siempre recibieron poca?",
    reflect:
      "¿Qué dice el contraste negativo sobre las expectativas de la rata?",
    tryIt:
      "Piensa en un ejemplo humano de decepción por una recompensa menor que la esperada.",
  },
  "privacion-extincion": {
    predict: "¿Una rata más hambrienta resistirá más la extinción?",
    reflect: "¿Cómo explicaba Hull el efecto de la privación?",
    tryIt: "Compara con el aprendizaje de incentivo del capítulo 9.",
  },
  "reforzamiento-parcial": {
    predict:
      "¿Qué grupo dejará antes de presionar en la extinción: el de reforzamiento continuo o el parcial?",
    reflect:
      "¿Por qué el reforzamiento parcial aumenta la resistencia a la extinción?",
    tryIt:
      "Piensa en por qué las máquinas tragamonedas mantienen tanta conducta.",
  },
  "ley-de-igualacion": {
    predict:
      "Si una palanca da el doble de reforzadores que la otra, ¿qué proporción de presiones recibirá?",
    reflect:
      "¿Qué dice la ley de igualación y cuándo se desvía la conducta de ella?",
    tryIt:
      "Grafica con el CSV la proporción de presiones frente a la de reforzadores.",
  },
  "eleccion-razon": {
    predict:
      "Con dos programas de razón, ¿la rata repartirá sus presiones o elegirá uno solo?",
    reflect:
      "¿Por qué la igualación no implica repartir cuando los programas son de razón?",
    tryIt: "Compara con la ley de igualación con programas de intervalo.",
  },
  "hiperbola-herrnstein": {
    predict:
      "¿La tasa de presiones crecerá sin límite con más reforzadores por hora?",
    reflect: "¿Qué representan los parámetros k y r_e de la hipérbola?",
    tryIt: "Usa el CSV para ajustar tu propia curva.",
  },
  "reforzamiento-condicionado": {
    predict:
      "¿Presionará la rata una palanca que solo enciende una luz asociada con comida?",
    reflect: "¿Cómo se vuelve reforzador un estímulo neutro?",
    tryIt: "Piensa en el dinero como reforzador condicionado.",
  },
  "cadena-conducta": {
    predict: "¿Qué eslabón de la cadena se aprende primero?",
    reflect:
      "¿Qué papel cumple cada estímulo de la cadena: reforzador, discriminativo o ambos?",
    tryIt: "Describe una cadena de conducta de tu vida diaria.",
  },
  "clic-demora": {
    predict:
      "¿Un clic inmediato ayudará a aprender aunque la bolita llegue tarde?",
    reflect: "¿Por qué funciona el entrenamiento con clicker en perros?",
    tryIt: "Compara con la plantilla de demora del reforzador del capítulo 2.",
  },
  autocontrol: {
    predict:
      "¿Elegirá la rata la recompensa pequeña inmediata o la grande demorada?",
    reflect:
      "¿Por qué la preferencia se invierte cuando ambas opciones se alejan en el tiempo?",
    tryIt:
      "Relaciona con el compromiso previo (por ejemplo, ahorrar con débito automático).",
  },
  "curva-demanda": {
    predict:
      "Si el precio sube, ¿bajará igual el consumo de una necesidad que el de un lujo?",
    reflect: "¿Qué es la elasticidad de la demanda?",
    tryIt:
      "Grafica con el CSV el consumo frente al precio en escala logarítmica.",
  },
  "sustitutos-complementos": {
    predict:
      "Si sube el precio de A, ¿qué pasa con el consumo de B en cada caso?",
    reflect: "Da un ejemplo humano de sustitutos y otro de complementos.",
    tryIt:
      "Compara con la ley de igualación: ¿qué supone sobre los reforzadores?",
  },
  "aprendizaje-incentivo": {
    predict:
      "Si la rata nunca comió las bolitas con mucha hambre, ¿presionará más al tener más hambre?",
    reflect:
      "¿Por qué el hambre no actúa directamente sobre la conducta, según Balleine?",
    tryIt: "Compara con el efecto de la privación según Hull.",
  },
  "aprendizaje-incentivo-saciedad": {
    predict:
      "Si la rata está saciada pero no lo ha comprobado comiendo, ¿presionará menos?",
    reflect:
      "¿Qué tiene que ocurrir para que la saciedad afecte la conducta instrumental?",
    tryIt: "Compara con la plantilla de más hambre.",
  },
  "ondansetron-devaluacion": {
    predict:
      "Si el sabor se devalúa pero la rata no lo vuelve a probar, ¿dejará de presionar?",
    reflect: "¿Por qué hace falta probar el reforzador devaluado?",
    tryIt: "Relaciona con la devaluación del reforzador de Colwill y Rescorla.",
  },
  "pit-especifico-general": {
    predict:
      "¿Un EC de comida aumentará las presiones aunque no se haya entrenado con esa palanca?",
    reflect:
      "¿Qué diferencia hay entre la transferencia específica y la general?",
    tryIt: "Piensa en la publicidad de comida y la conducta de compra.",
  },
  "intervalo-huella": {
    predict: "¿Cuánto espacio entre el EC y el EI crees que impide aprender?",
    reflect:
      "¿Por qué el intervalo óptimo depende del tipo de condicionamiento?",
    tryIt: "Compara con la aversión al sabor con horas de demora.",
  },
  "arreglos-temporales": {
    predict:
      "¿Qué arreglo producirá más condicionamiento: demora, huella, simultáneo o hacia atrás?",
    reflect:
      "¿Por qué el condicionamiento hacia atrás puede producir inhibición?",
    tryIt:
      "Sigue con la plantilla de SOP sobre el condicionamiento hacia atrás.",
  },
  "sop-hacia-atras": {
    predict:
      "¿El EC presentado justo después del EI será excitatorio o inhibitorio?",
    reflect: "¿Qué estados de SOP explican el resultado?",
    tryIt:
      "Cambia la separación entre EI y EC y observa el signo de la fuerza.",
  },
  "procedimiento-pico": {
    predict: "¿En qué momento del ensayo vacío presionará más la rata?",
    reflect:
      "¿Por qué las curvas se superponen al dibujarlas en tiempo relativo?",
    tryIt: "Compara el ancho de las curvas de 20 y 40 s.",
  },
  "inhibicion-demora": {
    predict:
      "Con un tono largo, ¿la rata suprimirá las presiones desde el principio o hacia el final?",
    reflect: '¿Por qué se llama "inhibición" de la demora?',
    tryIt: "Compara con el procedimiento de pico: ¿qué tienen en común?",
  },
  "biseccion-temporal": {
    predict:
      '¿Qué duración juzgará la rata como "a medio camino" entre 2 y 8 s?',
    reflect:
      "¿Por qué el punto de bisección está en la media geométrica y no en la aritmética?",
    tryIt: "Compara los dos pares de duraciones en tiempo relativo.",
  },
  "demora-castigo": {
    predict: "¿Un choque demorado suprimirá tanto como uno inmediato?",
    reflect: "¿Qué implica esto para el castigo en la crianza o en la escuela?",
    tryIt: "Compara con la demora del reforzador.",
  },
  "intensidad-castigo": {
    predict: "¿Un castigo débil suprimirá la conducta de forma duradera?",
    reflect:
      "¿Por qué empezar con un castigo débil puede ser contraproducente?",
    tryIt: "Observa la recuperación de la tasa en cada grupo.",
  },
  "castigo-dos-palancas": {
    predict:
      "¿La rata aprenderá que el choque depende de la palanca o solo que la caja es peligrosa?",
    reflect: "¿Qué asociaciones intervienen en el castigo?",
    tryIt: "Compara las presiones en la palanca castigada y la otra.",
  },
  "evitacion-senalada": {
    predict:
      "¿Por qué la rata sigue evitando cuando ya casi no recibe choques?",
    reflect: "Explica la teoría de los dos factores con este experimento.",
    tryIt:
      "Relaciona con la persistencia de la evitación en los trastornos de ansiedad.",
  },
  "evitacion-sidman": {
    predict:
      "Sin señal de aviso, ¿podrá la rata aprender a evitar los choques?",
    reflect:
      '¿Qué estímulo podría funcionar como "señal" en la evitación de Sidman?',
    tryIt: "Cambia el intervalo respuesta-choque y mira el efecto en la tasa.",
  },
  "lugar-respuesta": {
    predict:
      "¿Qué será más fácil para la rata: ir siempre al mismo lugar, aunque tenga que girar distinto, o hacer siempre el mismo giro, aunque termine en otro lugar?",
    reflect:
      "¿Qué dice el resultado sobre lo que aprende la rata: una respuesta (E-R) o dónde está la comida?",
    tryIt:
      "En el laboratorio manual, entrena el lugar y después cambia la comida a la otra meta. ¿Cuántos ensayos tarda en cambiar?",
  },
  "aprendizaje-latente": {
    predict:
      "Si la rata recorre el laberinto 10 días sin encontrar comida, ¿habrá aprendido algo del camino?",
    reflect:
      "¿Por qué el grupo NR-R mejora tan de golpe? ¿Qué hace entonces el reforzador, si no es necesario para aprender?",
    tryIt:
      "En el laboratorio libre, baja «Motivación sin comida» a 0. ¿Qué pasa con los errores del grupo NR y con la caída del NR-R?",
  },
  "evitacion-transferencia": {
    predict:
      "El tono y la luz nunca aparecieron mientras la rata evitaba. ¿Cambiarán algo cuando se presenten durante la evitación?",
    reflect:
      "¿Qué dice el resultado sobre lo que motiva la evitación según la teoría de los dos factores?",
    tryIt:
      "En el laboratorio libre, quita los ensayos de tono y luz sin choque y deja solo tono y choque. ¿Qué pasa con la luz en la prueba?",
  },
  "evitacion-respuesta-bolles": {
    predict:
      "Si lo que refuerza la evitación es apagar el aviso, ¿debería importar que la respuesta sea cruzar o girar la rueda?",
    reflect:
      "¿Por qué en la rueda casi da igual que el aviso se apague, y en la caja no?",
    tryIt:
      "En el laboratorio manual, cambia la respuesta y la casilla «La respuesta evita el choque» y compara cuántos ensayos evita la rata.",
  },
  "congelamiento-evitacion": {
    predict:
      "Si castigas el congelamiento con choques, ¿dejará la rata de congelarse?",
    reflect:
      "¿Por qué el congelamiento castigado no baja de un 60 %? ¿Qué lo provoca, sus consecuencias o los choques?",
    tryIt:
      "En el laboratorio manual, pasa de «Congelarse evita el choque» a «Congelarse se castiga» y mira el porcentaje del tiempo congelada.",
  },
  "desamparo-aprendido": {
    predict:
      "¿Aprenderá a escapar la rata que antes recibió choques incontrolables?",
    reflect: "¿Por qué hace falta el grupo acoplado para hablar de desamparo?",
    tryIt: "Relaciona con modelos animales de la depresión.",
  },
  "devaluacion-reforzador": {
    predict:
      "Tras devaluar uno de los reforzadores, ¿qué palanca presionará menos la rata?",
    reflect:
      "¿Qué indica el resultado sobre lo que la rata sabe de cada respuesta?",
    tryIt: "Sigue con la plantilla de sobreentrenamiento y hábito.",
  },
  "senal-respuesta-resultado": {
    predict:
      "La luz y el ruido van igual de asociados con las dos palancas y las dos comidas. Tras devaluar el agua azucarada, ¿presionará la rata menos una palanca con la luz y otra con el ruido?",
    reflect:
      "¿Qué tuvo que aprender la rata para responder así? ¿Basta con asociaciones E-C o R-C sueltas?",
    tryIt:
      "En el laboratorio manual, devalúa las bolitas en lugar del agua azucarada y predice qué palanca bajará con cada estímulo.",
  },
  "sobreentrenamiento-habito": {
    predict:
      "Tras mucho entrenamiento, ¿la devaluación seguirá reduciendo la respuesta?",
    reflect:
      "¿Qué diferencia hay entre una acción dirigida a metas y un hábito?",
    tryIt:
      "Piensa en un hábito propio que persiste aunque ya no te interese el resultado.",
  },
  supersticion: {
    predict:
      "Si la comida llega cada 30 s haga lo que haga la rata, ¿qué conductas aparecerán?",
    reflect:
      '¿Por qué Staddon y Simmelhag reinterpretaron la "superstición" de Skinner?',
    tryIt: "Compara el programa fijo con el variable.",
  },
  "habituacion-sobresalto": {
    predict:
      "¿La respuesta de sobresalto se recuperará después de un descanso?",
    reflect: "¿Por qué la habituación no es simple fatiga?",
    tryIt: "Compara la recuperación tras descansos cortos y largos.",
  },
  "habituacion-orientacion": {
    predict: "¿La rata dejará de orientarse a la luz si siempre es igual?",
    reflect: "¿Qué función adaptativa tiene la habituación?",
    tryIt: "Piensa en un sonido que ya no notas en tu casa.",
  },
  "habituacion-especificidad": {
    predict:
      "Tras habituarse a un estímulo, ¿responderá igual a uno diferente?",
    reflect: "¿Qué es la deshabituación y qué demuestra?",
    tryIt: "Compara la respuesta al estímulo nuevo con la del primer ensayo.",
  },
  sensibilizacion: {
    predict:
      "¿Un estímulo intenso aumentará o disminuirá la respuesta con la repetición?",
    reflect: "Explica el resultado con la teoría de los dos procesos.",
    tryIt: "Compara las curvas de estímulos débiles e intensos.",
  },
  "habituacion-espaciamiento": {
    predict:
      "¿Qué produce habituación más duradera: estímulos seguidos o espaciados?",
    reflect:
      "¿Por qué la habituación de corto plazo y la de largo plazo pueden ir en direcciones opuestas?",
    tryIt: "Relaciona con el espaciamiento en el estudio.",
  },
  transposicion: {
    predict:
      "Si la paloma aprendió que la tecla de brillo 6 da comida y la de brillo 4 no, ¿cuál elegirá entre 6 y 8? ¿Y entre 8 y 10?",
    reflect:
      "La paloma con discriminación prefiere 8 a 6 sin haber aprendido ninguna relación. ¿Cómo lo explica Spence con los gradientes de excitación e inhibición de la fig. 8.13? ¿Por qué falla la preferencia entre 10 y 8?",
    tryIt:
      'Compara el gradiente de la prueba de generalización con las elecciones: ¿coincide el brillo con más picotazos con la tecla que más se elige? ¿Qué resultado te haría pensar que la paloma sí aprende la relación "más claro"?',
  },
  "categorizacion-palomas": {
    predict:
      "¿Qué grupo aprenderá más rápido, el de 1 imagen o el de 12 imágenes por categoría? ¿Y cuál acertará más con imágenes que nunca vio?",
    reflect:
      "Según la teoría de rasgos con Rescorla-Wagner, ¿por qué entrenar con muchos ejemplos hace más lento el aprendizaje pero mejora la transferencia a imágenes nuevas?",
    tryIt:
      "Piensa en tus estudiantes: si quieres que apliquen un concepto a casos nuevos, ¿conviene enseñarlo con un ejemplo muy bien aprendido o con muchos ejemplos variados? Relaciónalo con la fig. 8.5.",
  },
};
