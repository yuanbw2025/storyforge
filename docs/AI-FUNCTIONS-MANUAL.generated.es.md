# Manual de comportamiento de la IA (generado automáticamente · no editar a mano)

> Generado por `scripts/generate-ai-manual.mjs` a partir de un análisis del código.
> Tras modificar el comportamiento de la IA, ejecuta `npm run gen:ai-manual` para volver a generar el documento. La CI comprueba su coherencia con `npm run check:ai-manual`.
> Las anotaciones semánticas (la finalidad funcional y los posibles escollos de cada acción) se recogen en `AI-FUNCTIONS-MANUAL.semantic.md` (actualizado manualmente).

---

## 1. Lista de plantillas de prompts (fuente de verdad: PromptModuleKey)

Valores únicos de moduleKey: 78. Definiciones de plantillas integradas: 223.

| moduleKey | Número de plantillas | Nombre representativo | Descripción | Variables leídas |
|---|---:|---|---|---|
| `worldview.dimension` | 6 | Integrado \| Dimensión del mundo | Genera una dimensión del mundo: geografía, historia, sociedad, cultura, economía, reglas o resumen. | `projectName` `genres` `dimension` `worldContext` `worldRulesContext` `userHint` `isSummary` `field_worldOrigin` `field_powerHierarchy` `field_divineDesign` `field_worldStructure` `field_worldDimensions` `field_continentLayout` `field_mountainsRivers` `field_climateByRegion` `field_naturalResourceOverview` `field_naturalResources` `field_races` `field_factionLayout` `field_regionDimensions` `field_politicsOverview` `field_economyOverview` `field_cultureOverview` `field_internalConflicts` `field_itemDesign` |
| `history.overview` | 1 | Integrado — Redactar un panorama histórico | Redactar un candidato editable para el campo histórico actual. Solo se incorpora a la ambientación adoptada tras la confirmación del autor. | `dimension` `generationMode` `currentValue` `worldContext` `userHint` |
| `history.calendar` | 1 | Integrado — Diseñar un sistema de calendario | Redactar un candidato editable para el campo histórico actual. Solo se incorpora a la ambientación adoptada tras la confirmación del autor. | `dimension` `generationMode` `currentValue` `worldContext` `userHint` |
| `history.timeline` | 1 | Integrado — Redactar borradores de acontecimientos históricos | Redactar candidatos de acontecimientos históricos desde cero o como añadidos. El autor elige cada incorporación; la cronología existente permanece intacta. | `generationMode` `userHint` `worldContext` |
| `history.event-refine` | 1 | Integrado — Afinar un acontecimiento histórico existente | Afinar solo el acontecimiento original fijado y los campos elegidos expresamente por el autor. Devolver candidatos para confirmarlos después. | `userHint` `worldContext` |
| `history.overview-calendar` | 1 | Integrado — Redactar juntos el panorama histórico y el calendario | Usar los mismos datos para redactar un panorama histórico y un calendario coherentes entre sí. El autor decide por separado cuáles adoptar. | `generationMode` `currentValue` `worldContext` `userHint` |
| `history.keyword-content` | 1 | Integrado — Desarrollar borradores de palabras clave históricas | Generar candidatos editables solo para los borradores de palabras clave y los campos seleccionados por el autor. Añadirlos a los borradores después de confirmar cada campo. | `userHint` `worldContext` |
| `history.keyword-refine` | 1 | Integrado — Afinar una palabra clave histórica adoptada | Generar candidatos solo para los campos seleccionados de la palabra clave adoptada original. Actualizar esa entrada después de confirmar cada campo. | `userHint` `worldContext` |
| `history.keyword-suggestions` | 1 | Integrado — Sugerir palabras clave históricas | Sugerir palabras clave históricas en distintas dimensiones. Las selecciones del autor pasan a borradores independientes y no cambian directamente la ambientación adoptada. | `userHint` `worldContext` |
| `character.generate` | 6 | Integrado · Diseño completo de un personaje | Diseñar el perfil completo de un personaje nuevo a partir del mundo y de los personajes existentes. | `projectName` `genres` `worldContext` `existingCharacters` `userHint` |
| `character.dimension` | 1 | Integrado - Complemento de dimensiones de personaje | Añade detalles de aproximadamente 200 a 400 caracteres a una dimensión específica de un personaje designado (antecedentes, personalidad, habilidades, etc.). | `characterName` `characterInfo` `worldContext` `dimension` |
| `outline.volume` | 8 | Integrado · Esquema por volúmenes | Generar el esquema de volúmenes de todo el libro a partir del mundo y del núcleo narrativo. | `projectName` `genres` `targetWordCount` `worldContext` `storyCore` `characterContext` `worldRulesContext` `existingVolumesContext` `userHint` |
| `outline.chapter` | 1 | Integrado · Esquema por capítulos | Desarrollar un volumen en un esquema de 15-25 capítulos. | `volumeTitle` `volumeSummary` `worldContext` `prevVolumeSummary` `characterContext` `worldRulesContext` `userHint` |
| `chapter.content` | 22 | Integrado \| Ficción larga por entregas (predeterminado) | Generación de capítulos con un estilo general de ficción web dirigida a un público masculino, con tono, ritmo y extensión ajustables. | `chapterTitle` `chapterSummary` `worldContext` `characters` `previousChapterEnding` `worldRulesContext` `userHint` |
| `chapter.continue` | 6 | Integrado \| Continuar un capítulo | Continúa desde el final del texto existente, respetando la extensión y el punto de parada pedidos por el autor. | `chapterSummary` `worldContext` `existingContent` `userHint` |
| `chapter.memory` | 1 | Integrado · Memoria de continuidad del capítulo | Extraer en una llamada el resumen, el traspaso al siguiente capítulo y la comparación entre plan y texto. El sistema determina las posiciones de las citas sin confiar en las del modelo. | `chapterTitle` `chapterPlan` `nextChapterPlan` `chapterText` |
| `chapter.polish` | 1 | Integrada · Pulir el texto | Pule el texto según las instrucciones del autor, conservando su significado original. | `instruction` `text` |
| `chapter.expand` | 1 | Integrada · Ampliar el texto | Enriquece el texto con detalles, vida interior y ambientación sin cambiar la dirección de la trama. | `userHint` `text` |
| `chapter.condense` | 1 | Integrada · Acortar el texto | Acorta un pasaje conservando los hechos, la causalidad y las posturas de los personajes. | `text` |
| `chapter.rewrite` | 1 | Integrada · Reescritura fiel | Reescribe un pasaje con expresiones distintas, conservando los hechos de la historia y los límites de la información. | `text` |
| `chapter.check` | 1 | Integrada · Revisar un pasaje | Busca problemas verificables en un pasaje. Devuelve solo un informe, sin un texto de reemplazo. | `text` |
| `chapter.de-ai` | 1 | Integrado - Reescritura sin estilo de IA | Reescribe el texto con un fuerte aroma de IA para que se asemeje más a un escrito por una persona real. | `text` |
| `foreshadow.generate` | 2 | Integrado · Sugerencias de anticipación | Sugerir 3-5 nuevos elementos de preparación a partir del mundo, los personajes y las anticipaciones existentes. | `projectName` `genres` `worldContext` `characters` `existingForeshadows` `hasNoForeshadows` |
| `geography.concept-map` | 1 | Integrado - Mapa conceptual SVG | Genera un mapa conceptual SVG de estilo fantástico basado en la lista de ubicaciones. | `overview` `locationList` |
| `geography.image-map-prompt` | 1 | Integrado - Prompt de imagen de mapa | Genera un prompt para un mapa del mundo en Midjourney/DALL-E/SD. | `imageStyle` `projectName` `locationNames` `locationTypes` |
| `worldview.generate` | 0 | — | — | — |
| `worldview.worldbuilding` | 12 | Contenido de novela-P05-A-Especificación mínima del mundo narrativo | Mundo · Creación de mundo · Especificación del mundo mínimo narrativo. Ejecutar usando plantillas o flujos de trabajo existentes. | `story_core` `characters` `genre_promise` `research_boundary` `existing_world` `userHint` |
| `story.generate` | 6 | Integrado · Generación del núcleo narrativo | A partir del mundo ya definido y del prompt del usuario, genera un aspecto de la historia (resumen en una frase, concepto, tema, conflicto central, etc.). | `projectName` `genres` `dimension` `worldContext` `userHint` |
| `story.brief` | 1 | Contenido de la novela - P00-A - Novela (Iniciación): Briefing de tareas de escritura y diagnóstico de vacíos | Iniciación · Iniciación · Novela: Briefing de tareas de escritura y diagnóstico de vacíos. Utiliza plantillas o flujos de trabajo existentes para ejecutar. | `raw_intent` `existing_materials` `explicit_constraints` `length_mode` `serialization_mode` `genre_candidates` `target_readers` `delivery_form` `userHint` |
| `story.ideation` | 1 | Contenido de novela-P01-A-Fase de inspiración: purificación de material mixto y tarjetas de inspiración originales | Inspiración · Inspiración · Fase de inspiración: purificación de material mixto y tarjetas de inspiración originales. Ejecutar utilizando una plantilla o flujo de trabajo existente. | `materials` `author_direction` `userHint` |
| `story.positioning` | 1 | Contenido de la novela-P02-A-Fase de posicionamiento: género, compromiso con el lector y diferenciación | Posicionamiento · Posicionamiento · Fase de posicionamiento: género, compromiso con el lector y diferenciación. Ejecuta con una plantilla o flujo de trabajo existente. | `story_direction` `length_mode` `delivery_mode` `author_preferences` `candidate_genres` `userHint` |
| `story.core` | 5 | Contenido de la novela-P03-A-Núcleo de la historia: selección de conceptos y prueba de resistencia de la premisa | Núcleo de la historia · Núcleo de la historia · Núcleo de la historia: selección de conceptos y prueba de resistencia de la premisa. Ejecución con la plantilla o el flujo de trabajo existentes. | `creative_brief` `genre_promise` `candidate_ideas` `author_nonnegotiables` `userHint` |
| `story.packaging` | 5 | Novela - P16-A - Divergencia y Selección de Títulos | Empaque · Empaque · Divergencia y Selección de Títulos. Ejecutar con plantilla o flujo de trabajo existente. | `core` `genre` `tone` `avoid` `userHint` |
| `rules.generate` | 1 | Integrado \| Sugerencias de reglas creativas | Sugiere reglas creativas adecuadas al tipo de obra y a su mundo: estilo, punto de vista, tono, prohibiciones y otras dimensiones. | `projectName` `genres` `dimension` `worldContext` `storyCore` `userHint` |
| `research.method` | 7 | Contenido de la novela - P04-A - Árbol de preguntas de investigación y plan de investigación mínima | Investigación · Investigación · Árbol de preguntas de investigación y plan de investigación mínima. Ejecutar utilizando una plantilla o flujo de trabajo existentes. | `story_core` `time_place` `key_scenes` `domains` `fictionalization` `existing_sources` `userHint` |
| `prompt.operations` | 5 | Contenido de la novela-P17-A-Repaso de la ejecución del prompt y atribución de diferencias | Gestión de prompts · Gestión de prompts · Repaso de la ejecución del prompt y atribución de diferencias. Se ejecuta con plantillas o flujos de trabajo existentes. | `metadata` `input` `output` `accepted` `feedback` `userHint` |
| `detail.scene` | 1 | Integrado · Esquema de escenas | Desarrollar el esquema de un capítulo en escenas con personajes, lugar, conflicto y ritmo. | `chapterTitle` `chapterSummary` `worldContext` `characters` `previousChapterEnding` `userHint` |
| `detail.chapter-planning` | 5 | Narrativa-P10-A-Ficha de trabajo del capítulo | Planificación de capítulos y escenas · Planificación de capítulos y escenas · Ficha de trabajo del capítulo. Ejecuta con una plantilla o un flujo de trabajo existente. | `volume_goal` `chapter_outline` `previous_actual` `next_plan` `states` `userHint` |
| `character.design` | 13 | Contenido de la novela-P06-A-Modelo de presión de personaje principal | Personajes · Personajes · Modelo de presión de personaje principal. Ejecutar con una plantilla o flujo de trabajo existente. | `story_core` `world_pressure` `character` `story_role` `userHint` |
| `outline.plot` | 22 | Contenido de la novela - P07-A - Motor de objetivo-motivación-conflicto | Trama · Trama · Motor de objetivo-motivación-conflicto. Ejecutar usando la plantilla o flujo de trabajo existente. | `story_core` `characters` `world_constraints` `length_mode` `userHint` |
| `outline.structure` | 1 | Contenido de la novela-P08-A-Fase estructural: Selección del modelo y virajes de la obra completa | Estructura · Estructura · Fase estructural: Selección del modelo y virajes de la obra completa. Ejecutar mediante la plantilla o el flujo de trabajo existentes. | `story_core` `character_arcs` `world_and_constraints` `genre_promise` `length_mode` `delivery_mode` `target_words` `known_ending` `userHint` |
| `outline.long-form` | 4 | Contenido de la novela-P09L-A-Arquitectura por fases y tomo de la obra completa | Arquitectura extensa · Arquitectura extensa · Arquitectura por fases y tomo de la obra completa. Ejecútese usando plantillas o flujos de trabajo existentes. | `story_core` `major_turns` `character_arcs` `plot_lines` `target_length` `written_progress` `userHint` |
| `outline.short-story` | 4 | Contenido de la novela - P09S-A - Diseño del cambio central para cuentos cortos | Arquitectura de cuentos cortos · Arquitectura de cuentos cortos · Diseño del cambio central para cuentos cortos. Ejecutar usando plantillas o flujos de trabajo existentes. | `idea` `target_words` `emotion_or_insight` `rules` `userHint` |
| `outline.serialization` | 4 | Narrativa-P09R-A-Plan de gratificaciones de lectura por etapas | Estructura por entregas · Estructura por entregas · Plan de gratificaciones de lectura por etapas. Ejecuta con una plantilla o un flujo de trabajo existente. | `outline` `genre_promise` `range` `parameters` `userHint` |
| `chapter.drafting` | 6 | Contenido de la novela - P11-A - Borrador del primer capítulo | Texto principal · Texto principal · Borrador del primer capítulo. Ejecuta utilizando una plantilla o flujo de trabajo existente. | `brief` `core` `plan` `characters` `world` `style` `words` `userHint` |
| `chapter.continuity` | 6 | Contenido de novela-P12-A-Memoria del capítulo y entrega del cierre | Continuidad · Continuidad · Memoria de capítulos y transición de finales. Ejecutar usando una plantilla o flujo de trabajo existente. | `title` `text` `previous` `userHint` |
| `chapter.line-editing` | 0 | — | — | — |
| `review.developmental` | 5 | Contenido de la novela-P13-A-Diagnóstico desarrollista de la obra completa | Revisión macro · Revisión macro · Diagnóstico desarrollista de la obra completa. Ejecutar usando una plantilla o flujo de trabajo existente. | `brief` `promise` `outline` `manuscript` `questions` `userHint` |
| `review.line-editing` | 6 | Contenido de la novela - P14-A - Diagnóstico y edición dirigida a nivel de escena | Revisión lingüística · Revisión lingüística · Diagnóstico y edición dirigida a nivel de escena. Ejecutar usando plantillas o flujos de trabajo existentes. | `scene` `context` `goal` `allowed` `userHint` |
| `review.reader-validation` | 5 | Contenido de la novela - P15-A - Huella de lectura a ciegas del primer capítulo | Validación del lector · Validación del lector · Huella de lectura a ciegas del primer capítulo. Ejecutar usando una plantilla o flujo de trabajo existente. | `reader` `chapter` `userHint` |
| `import.parse-character` | 1 | Integrado - Análisis de documento de personaje | Extrae datos estructurados de personajes (JSON) de los documentos de diseño de personaje cargados por el usuario. | `rawDocument` |
| `import.parse-worldview` | 1 | Integrado - Análisis de documento de mundo | Extrae campos estructurados (JSON) de documentos de diseño de mundo. | `rawDocument` |
| `import.parse-outline` | 1 | Integrado - Análisis de documentos de esbozo | Extrae el árbol estructurado de volúmenes / capítulos (array JSON) del documento de esbozo. | `rawDocument` |
| `import.parse-all` | 1 | Integrado - Análisis unificado inteligente | Extrae de un solo paso las bases del mundo, geografía, historia, personajes, capítulos del esbozo y técnicas de escritura de cualquier documento. | `rawDocument` |
| `import.parse-chunk` | 1 | Integrado: Análisis por Bloques (Flujo de Documentos Grandes) | Para novelas de la escala de un millón de caracteres, divide el texto original en múltiples bloques y extrae por cada uno la base del mundo, geografía, historia, personajes, sinopsis y candidatos a términos. | `chunkIndex` `totalChunks` `knownContext` `codexCategoryCatalog` `rawDocument` |
| `import.merge-characters` | 1 | Integración de personajes entre fragmentos integrada | Revise la lista de personajes exportada por fragmentos y determine qué personas son la misma (alias / títulos honoríficos / apodos) y deben ser integradas. | `characterList` |
| `relation.extract` | 1 | Integrado - Extracción de relaciones entre personajes | Extrae automáticamente las relaciones entre personajes a partir del resumen del argumento y del cuerpo de los capítulos. | `projectName` `characterList` `outlineSummary` `chapterContent` |
| `plot.character-driven` | 1 | Integrado \| Trama guiada por los personajes | Desarrolla los acontecimientos entre el estado inicial y el estado deseado de los personajes en una estructura de volúmenes y capítulos. | `projectName` `genres` `worldContext` `storyCore` `existingOutline` `characterArcs` `userHint` `worldRulesContext` |
| `plot.character-revision` | 1 | Integrado \| Análisis del impacto de un cambio de personaje | Analiza cambios de personajes durante la escritura, distingue las partes escritas, de transición y no escritas, y propone modificaciones revisables del esquema. | `revisionContext` |
| `inspiration.reverse` | 1 | Integrado · Reconstrucción desde la inspiración | Transformar los fragmentos de ideas del usuario en un borrador del mundo, un núcleo narrativo y personajes iniciales. | `projectName` `genres` `inspiration` `userHint` |
| `inspiration.reverse.multiworld` | 1 | Integrado · Reconstrucción de inspiración en varios mundos | Para relatos con varios mundos: seguir las ideas explícitas del usuario para desarrollar trama principal, mundos y personajes. | `projectName` `genres` `inspiration` `userHint` |
| `inspiration.prepare.organize` | 1 | Integrado · Preparación de la inspiración · Organización ligera | Crear un borrador preparatorio editable para la obra actual: Organización ligera, sujeto a confirmación del autor. | `inspiration` `userHint` |
| `inspiration.prepare.compare` | 1 | Integrado · Preparación de la inspiración · Comparar direcciones | Crear un borrador preparatorio editable para la obra actual: Comparar direcciones, sujeto a confirmación del autor. | `inspiration` `userHint` |
| `inspiration.prepare.deepen` | 1 | Integrado · Preparación de la inspiración · Profundizar en un aspecto | Crear un borrador preparatorio editable para la obra actual: Profundizar en un aspecto, sujeto a confirmación del autor. | `inspiration` `userHint` |
| `inspiration.prepare.position-open` | 1 | Integrado · Preparación de la inspiración · Posicionamiento creativo · dirección abierta | Crear un borrador preparatorio editable para la obra actual: Posicionamiento creativo · dirección abierta, sujeto a confirmación del autor. | `inspiration` `userHint` |
| `inspiration.prepare.position-defined` | 1 | Integrado · Preparación de la inspiración · Posicionamiento creativo · dirección definida | Crear un borrador preparatorio editable para la obra actual: Posicionamiento creativo · dirección definida, sujeto a confirmación del autor. | `inspiration` `userHint` |
| `world-group.suggest` | 1 | Integrado — Sugerir mundos | Sugiere nuevos grupos de mundos a partir del concepto narrativo y los mundos existentes para historias entre varios reinos, instancias con reglas propias o mundos paralelos. | `projectName` `genres` `concept` `existingWorlds` `userHint` |
| `world-group.expand` | 1 | Integrado — Desarrollar un mundo | Desarrolla la descripción provisional de un mundo hasta obtener una ambientación completa. | `worldName` `worldType` `draft` `otherWorlds` `storyCore` `userHint` |
| `inventory.extract` | 1 | Extracción de inventario integrada | Extraer de la prosa del capítulo eventos de obtención / consumo de objetos de cada personaje y construir un inventario asignado por personaje. | `knownItemNames` `characterNames` `chapterTitle` `chapterText` |
| `codex.extract` | 1 | Integrado — Extraer entradas del mundo | Divide un texto completo de ambientación en entradas estructuradas de la categoría actual para que el autor las confirme. | `categoryName` `fieldSchema` `existingEntries` `supplementTags` `sourceText` `codex_mineral` `codex_herb` `codex_beast` `codex_race` `codex_faction` `codex_city` `codex_artifact` `codex_natStructure` `codex_natDimension` `codex_natTerrain` `codex_natWater` `codex_natClimate` `codex_humSociety` `codex_humPolitics` `codex_humEconomy` `codex_humCulture` `codex_humConflict` `codex_originPower` `codex_originDeity` `codex_custom` |
| `codex.enrich` | 1 | Integrado — Sugerir entradas nuevas del mundo | Propón entradas nuevas de la categoría actual a partir del Canon registrado del mundo. | `baselineContext` `worldContext` `authorRequest` `supplementTags` `codex_mineral` `codex_herb` `codex_beast` `codex_race` `codex_faction` `codex_city` `codex_artifact` `codex_natStructure` `codex_natDimension` `codex_natTerrain` `codex_natWater` `codex_natClimate` `codex_humSociety` `codex_humPolitics` `codex_humEconomy` `codex_humCulture` `codex_humConflict` `codex_originPower` `codex_originDeity` `codex_custom` |
| `location.extract` | 1 | Extracción de lugares importantes integrada | Extraer de la prosa escrita candidatos a lugares importantes que aparecen repetidamente o impulsan la trama. | `existingEntries` `allowedTags` `sourceText` |
| `story-timeline.extract` | 1 | Integrado-Extracción de cronología de la historia | Extraer eventos clave de la trama del cuerpo del capítulo para construir una cronología del progreso de la historia (distinta de la historia de fondo del mundo). | `chapterTitle` `chapterText` |
| `scene.verify` | 1 | Integrado-Verificación de escena | El usuario describe la escena actual y la IA combina el mundo / la cronología histórica / las reglas del mundo para ofrecer detalles coherentes con el contexto, advertencias sobre anacronismos e ideas para la trama. | `worldContext` `historyContext` `worldRulesContext` `scene` `sceneEra` `sceneLocation` `research_scene_empty` `research_scene_sources` `research_plan_empty` `research_plan_sources` `research_sources_empty` `research_sources_sources` |
| `history.consult` | 1 | Integrado — Agente de investigación histórica | Agente de investigación crítico y colaborativo para entradas históricas. Nunca inventa detalles para respaldar una hipótesis errónea; respeta los cambios artísticos y la historia alternativa declarados por el autor. | `itemMeta` `finalText` `conceptNote` `consultPrompt` `worldContext` |
| `history.storm` | 1 | Integrado — Agente de lluvia de ideas | Desarrolla material aprovechable para escribir a partir de una entrada histórica y de la dirección del autor, respetando los cambios artísticos declarados. | `itemMeta` `finalText` `conceptNote` `stormPrompt` `worldContext` |
| `style.learn` | 1 | Integrado-Aprendizaje de estilo literario | Resumir el perfil del estilo de escritura personal del autor a partir de capítulos finalizados / revisados, para usarlo como referencia en la generación de capítulos posteriores. | `sampleCount` `sampleWords` `samples` `revisionPairs` `calibrationFeedback` `userHint` |
| `style.calibrate` | 1 | Integrado-Calibración interactiva de estilo literario | Reescribir un corto fragmento basándose en el perfil de estilo literario existente y la comparación de revisiones aprobada por el autor, para que el autor compare, dé retroalimentación y consolide nuevas muestras. | `profile` `revisionPairs` `calibrationFeedback` `sourceText` |

## 2. Lista de fuentes de contexto (CONTEXT_SOURCES · Qué lee la IA)

Fuentes de contexto: 182. assembleContext({ sourceKeys }) las ensambla por clave.

| key | Etiqueta | Alcance | Nivel | Presupuesto (tokens) |
|---|---|---|---|---|
| `workCoverMetadataV1` | Metadatos de la obra de portada | project | L0 | 4000 |
| `workCoverBriefV1` | Brief de portada | project | L0 | 12000 |
| `workCoverSelectedTextV1` | Fragmento del cuerpo de portada seleccionado por el autor | project | L0 | 12000 |
| `extensionRecords` | Tareas de plugin congeladas y registros propios | project | L0 | 24000 |
| `shortNovel.production` | Contrato de producción de novela corta confirmado | project | L0 | 8000 |
| `shortNovel.manuscript` | Estructura y texto actual de la novela corta | project | L0 | 64000 |
| `worldRelease` | Recursos de versión de mundo congelados | manual | L0 | 100000 |
| `ttrpgRuntime` | Perspectiva oficial del runtime TTRPG Keeper | runtime | L0 | 10000 |
| `ttrpgOpenVoiceText` | Líneas exactas reservadas para la voz en off TTRPG abierta | runtime | L0 | 8000 |
| `ttrpgOpenAuthority` | Permisos de personajes y estado mecánico del TTRPG abierto | runtime | L0 | 10000 |
| `ttrpgOpenKnowledge` | Conocimiento actual del personaje TTRPG abierto | runtime | L0 | 10000 |
| `ttrpgOpenCommonIdentities` | Identidades de grupo actuales compartidas en TTRPG abierto y fiabilidad original | runtime | L0 | 6000 |
| `ttrpgOpenLearnedIdentities` | Identidades identificadas por el personaje TTRPG abierto y fiabilidad original | runtime | L0 | 6000 |
| `ttrpgOpenOracleHistory` | Historia de Oracle legible en TTRPG abierto para el personaje | runtime | L0 | 6000 |
| `ttrpgOpenFacts` | Hechos narrativos de sesión legibles en TTRPG abierto para el personaje | runtime | L0 | 10000 |
| `ttrpgOpenKpInput` | Abrir entrada de narración compartida del asentamiento TTRPG | runtime | L0 | 16000 |
| `ttrpgOpenGmOracleInput` | Abrir entrada de interpretación del Oráculo restringido del DM TTRPG | runtime | L0 | 16000 |
| `ttrpgOpenActorContext` | Abrir orientación de contexto y narrativas guardadas de personaje TTRPG | runtime | L0 | 16000 |
| `ttrpgOpenPartyContext` | Abrir orientación de contexto narrativo compartido y narrativas guardadas TTRPG | runtime | L0 | 16000 |
| `ttrpgOpenGmContext` | Abrir orientación de contexto y narrativas guardadas del asistente del DM TTRPG | runtime | L0 | 16000 |
| `ttrpgOpenMemory` | Memoria autorizada para que los personajes TTRPG activos abiertos la reciban | runtime | L0 | 8000 |
| `ttrpgOpenPartyMemory` | Memoria TTRPG abierta visible para todo el grupo | runtime | L0 | 8000 |
| `ttrpgOpenBriefInput` | Briefing compartido del grupo para revisiones de fase TTRPG abiertas | runtime | L0 | 16000 |
| `ttrpgOpenSituationInput` | Materiales del DM del modelo para generación de situaciones TTRPG abiertas independientes | runtime | L0 | 16000 |
| `ttrpgOpenPublicSituationInput` | Intersección de datos de todos los jugadores para situaciones TTRPG abiertas compartidas | runtime | L0 | 16000 |
| `ttrpgOpenEntityInput` | Materiales de propuestas de entidades con alcance bajo la consulta TTRPG abierta original | runtime | L0 | 16000 |
| `ttrpgOpenCommonOracleInput` | Intersección de datos de todos los jugadores para hechos compartidos del Oráculo TTRPG abierto | runtime | L0 | 16000 |
| `ttrpgPrivateGuidance` | Orientación privada oficial de personaje único TTRPG | runtime | L0 | 8000 |
| `ttrpgDirector` | Decisiones del Mantenedor de IA oficial TTRPG y condiciones de revelación congeladas | runtime | L0 | 12000 |
| `ttrpgPublicNarration` | Materiales de narración pública autorizada oficial TTRPG | runtime | L0 | 10000 |
| `ttrpgNpcRuntime` | Perspectiva independiente de conocimiento de PNJ oficial TTRPG | runtime | L0 | 10000 |
| `ttrpgPlayerRuntime` | Perspectiva de tiempo de ejecución del jugador de personaje único oficial TTRPG | runtime | L0 | 10000 |
| `ttrpg.open.authoring-design` | Borrador de autoría TTRPG abierta exacto y fuentes congeladas | project | L0 | 24000 |
| `ai-town.authoring` | Plan de autoría y consulta de AI Town | project | L0 | 16000 |
| `avg.authoring` | Plan de autoría y consulta de AVG | project | L0 | 16000 |
| `chat.runtime-visuals` | Base visual para eventos enviados en chat de personaje | project | L0 | 12000 |
| `chat.authoring` | Plan de autoría y consulta de chat de personaje | project | L0 | 16000 |
| `chat.consultation` | Plan actual y evidencia seleccionada de chat de personaje | project | L0 | 20000 |
| `chat.source-review` | Material de fuente original seleccionado por el autor de chat de personaje | project | L0 | 20000 |
| `chat.source-units` | Texto original completo para hechos de chat de personaje pendientes de organización | project | L0 | 20000 |
| `chat.source-units-review` | Revisión de candidatos a hecho y texto original completo de chat de personaje | project | L0 | 20000 |
| `chat.source-unit-confirmation` | Revisión de confirmación de hecho y autoridad de chat de personaje | project | L0 | 20000 |
| `product-production.brief` | Brief de producción de producto upstream autorizado | project | L0 | 8000 |
| `product-production.avg-task-inputs` | Requisitos exactos de tareas y credenciales de dependencia de AVG | project | L0 | 20000 |
| `product-production.avg-sound-planning-inputs` | Uso de sonido y conjunto cerrado de fuentes congeladas de AVG | project | L0 | 24000 |
| `product-production.avg-visual-planning-inputs` | Uso profesional visual y dirección confirmada de AVG | project | L0 | 24000 |
| `product-production.avg-visual-planning-inputs-v5` | Nueva estrategia de referencia, uso público y dirección confirmada de AVG | project | L0 | 24000 |
| `product-production.ttrpg-open-task-brief` | Proyección del plan de tareas original autorizado TTRPG abierto V3 | project | L0 | 100000 |
| `product-production.ttrpg-open-media-inputs` | Slots multimedia TTRPG abiertos adoptados y anclas de identidad | project | L0 | 16000 |
| `product-production.artifact-inputs` | Dependencias de tareas de producción de producto upstream | project | L1 | 24000 |
| `product-production.chat-opening-review-inputs` | Fuentes y directorio de citas para revisión de apertura de chat de personaje | project | L1 | 24000 |
| `product-production.adventure-scene-script-inputs` | Proyección de escritura de escena de acto único de aventura de texto | project | L0 | 15100 |
| `product-production.adventure-dialogue-inputs` | Proyección de revisión independiente de diálogo de aventura de texto | project | L0 | 12500 |
| `product-production.adventure-visual-direction-inputs` | Proyección de dirección de arte y texto corporal completo de aventura de texto | project | L0 | 52000 |
| `product-production.adventure-visual-quality-inputs` | Proyección de revisión independiente de imagen de aventura de texto | project | L0 | 12500 |
| `product-production.adventure-quality-inputs` | Proyección de revisión de calidad narrativa zoned de aventura de texto | project | L0 | 40000 |
| `product-production.adventure-playtest-inputs` | Proyección de evidencia de aceptación del director de prueba de aventura de texto | project | L0 | 8500 |
| `product-production.adventure-repair-feedback` | Retroalimentación de reparación de calidad de la ronda anterior de aventura de texto | project | L0 | 6000 |
| `text-open-world.source-pin` | Fuentes congeladas y unidades de lectura del lote actual de mundo abierto de texto | project | L0 | 100000 |
| `text-open-world.creator-edit-target` | Objetivo de edición de Artefacto del Creador de mundo abierto de texto | project | L0 | 100000 |
| `text-open-world.experience-input` | Entrada de diseño de experiencia autorizada por el autor de mundo abierto de texto | project | L0 | 100000 |
| `text-open-world.gameplay-ruleset-input` | Entrada de conjunto de reglas de experiencia y juego confirmados de mundo abierto de texto | project | L0 | 40000 |
| `text-open-world.presentation-profile-input` | Entrada de presentación de interfaz y respaldo de texto de mundo abierto de texto | project | L0 | 40000 |
| `text-open-world.player-build-input` | Entrada de protagonista y configuración de juego confirmados de mundo abierto de texto | project | L0 | 40000 |
| `text-open-world.story-architecture-input` | Entrada de Arquitectura Global de Historia de Mundo Abierto de Texto | project | L0 | 100000 |
| `text-open-world.region-skeleton-input` | Entrada de Esqueleto de Fuentes y Espacio de Historia de Mundo Abierto de Texto | project | L0 | 100000 |
| `text-open-world.mainline-input` | Entrada de Producción de Línea Principal Secuencial Estricta de Mundo Abierto de Texto | project | L0 | 100000 |
| `text-open-world.significant-threads-input` | Entrada de Producción de Hilos de Historia Significativos de Mundo Abierto de Texto | project | L0 | 100000 |
| `text-open-world.region-narrative-packs-input` | Entrada de Producción de Ecosistema de Narrativas Regionales de Mundo Abierto de Texto | project | L0 | 100000 |
| `text-open-world.quest-skeletons-input` | Entrada de Producción de Esqueletos de Misiones y Requisitos de Contenido de Mundo Abierto de Texto | project | L0 | 100000 |
| `text-open-world.progression-catalogs-input` | Entrada de Producción de Catálogos de Progresión y Habilidades de Mundo Abierto de Texto | project | L0 | 80000 |
| `text-open-world.encounter-catalog-input` | Entrada de Producción de Catálogo de Enemigos y Encuentros de Mundo Abierto de Texto | project | L0 | 100000 |
| `text-open-world.item-reward-catalog-input` | Entrada de Producción de Catálogo de Objetos y Recompensas de Mundo Abierto de Texto | project | L0 | 100000 |
| `text-open-world.crafting-economy-input` | Entrada de Producción de Catálogo de Creación y Economía de Mundo Abierto de Texto | project | L0 | 100000 |
| `text-open-world.npc-runtime-input` | Entrada de Producción de Catálogo de Reglas de Tiempo de Ejecución de PNJ de Mundo Abierto de Texto | project | L0 | 100000 |
| `text-open-world.map-interaction-input` | Entrada de Producción de Catálogo de Interacción del Mapa de Mundo Abierto de Texto | project | L0 | 100000 |
| `text-open-world.quest-finalize-input` | Entrada de Producción de Finalización de Misiones y Dirección Regional de Mundo Abierto de Texto | project | L0 | 180000 |
| `text-open-world.scene-scripts-input` | Entrada de Producción de Guiones de Escenas y Tres Enlaces de Interacción de Mundo Abierto de Texto | project | L0 | 220000 |
| `text-open-world.system-finalize-input` | Entrada de Finalización de Configuración del Sistema, Slots Multimedia y Presupuesto de Contenido de Mundo Abierto de Texto | project | L0 | 180000 |
| `text-open-world.balance-review-input` | Entrada de Revisión de Equilibrio del Mundo Abierto de Texto | project | L0 | 120000 |
| `text-open-world.semantic-review-input` | Entrada de Revisión Semántica Narrativa del Mundo Abierto de Texto | project | L0 | 220000 |
| `product-production.quality-feedback` | Retroalimentación de Calidad de Producción de Producto Aguas Arriba | project | L1 | 6000 |
| `product-production.repair-feedback` | Borradores Fallidos y Notas de Validación de la Tarea de Producción Actual | project | L1 | 12000 |
| `product-production.evolution-base` | Línea Base de Evolución Continua del Juego | project | L0 | 12000 |
| `adaptation.sourceManifest` | Manifiesto de Fuente de Adaptación | project | L0 | 6000 |
| `adaptation.sourceContent` | Texto de Fuente de Adaptación | project | L0 | 24000 |
| `adaptation.currentBrief` | Brief de Adaptación Confirmado | project | L0 | 4000 |
| `adaptation.currentPlan` | Plan de Adaptación Confirmado | project | L0 | 6000 |
| `adaptation.sourceFacts` | Hechos de Fuente de Adaptación y Gráfico de Causalidad Confirmados | project | L0 | 10000 |
| `adaptation.decisions` | Decisiones de Adaptación Confirmadas | project | L0 | 8000 |
| `screenplay.currentScenes` | Escenas Actuales del Guion | project | L0 | 16000 |
| `screenplay.beats` | Hoja de Beats de Guion Confirmada | project | L0 | 12000 |
| `screenplay.sceneCards` | Tarjetas de Escena de Guion Confirmadas | project | L0 | 16000 |
| `screenplay.reviewIssues` | Problemas de Revisión de Guion Pendientes | project | L0 | 10000 |
| `comic.visualBible` | Biblia Visual de Cómic y Entradas Visuales | project | L0 | 12000 |
| `comic.scriptBeats` | Beats de Guion de Cómic Confirmados | project | L0 | 12000 |
| `comic.pagePlans` | Distribución y Ritmo de Páginas de Cómic Confirmados | project | L0 | 14000 |
| `comic.selectedMedia` | Evidencia de Medios de Cómic Seleccionados | project | L0 | 12000 |
| `comic.reviewIssues` | Problemas de Revisión de Cómic Pendientes | project | L0 | 10000 |
| `comic.currentPages` | Viñetas de Cómic Actuales | project | L0 | 20000 |
| `motionDrama.production` | Materiales de Serie de Drama en Movimiento y Estado Actual de Producción del Episodio | project | L0 | 32000 |
| `adventureRuntime` | Perspectiva de Jugador de Aventura de Texto | runtime | L0 | 8000 |
| `textOpenWorldEvolutionRuntime` | Perspectiva de Jugador de Evolución Interna de Estado del Mundo Abierto de Texto | runtime | L0 | 8000 |
| `openWorldRuntime` | Perspectiva de Jugador del Mundo Abierto de Texto | runtime | L0 | 8000 |
| `chatActionRevision` | Fuente de Revisión Restricta para Respuestas Fallidas | runtime | L0 | 6000 |
| `chatMemoryReview` | Texto de Memoria y Fuentes Compartidas Reales | runtime | L0 | 20000 |
| `chatActionCandidate` | Candidato de Acción Persistente Pendiente de Revisión | runtime | L0 | 8000 |
| `chatSituationCandidate` | Candidato de Situación Persistente Pendiente de Revisión | runtime | L0 | 8000 |
| `chatSituationRuntime` | Perspectiva de Coordinación de Situación de Chat de Personaje | runtime | L0 | 12000 |
| `interactionRuntime` | Perspectiva Individual de Interacción de Personaje | runtime | L0 | 8000 |
| `aiTownRuntime` | Perspectiva Individual de Residente de Ciudad de IA del Epílogo | runtime | L0 | 8000 |
| `aiTownDirectorRuntime` | Perspectiva de Ejecución Pública del Director de Ciudad de IA del Epílogo | runtime | L0 | 10000 |
| `productRuntime` | Estado de Ejecución Congelado | runtime | L0 | 8000 |
| `workStatus` | Panorama de la obra | project | L2 | 1200 |
| `worldGroups` | Directorio de grupos de mundos | project | L2 | 1500 |
| `outlineTree` | Árbol de Esquema | world | L2 | 6000 |
| `searchResults` | Resultados de Búsqueda en el Proyecto | world | L2 | 2200 |
| `workAuthoringIntent` | Intención y estilo de la obra confirmados por el autor | project | L0 | 6000 |
| `ragSelection` | Campos de materiales seleccionados por el autor | manual | L0 | 100000 |
| `manualText` | Contenido indicado por el autor | manual | L0 | Entregar el texto completo según el presupuesto de la solicitud (referencia del ensamblaje anterior; la captura completa V2 no lo usa para truncar el original). |
| `longformDraftPredecessors` | Esquema de capítulos del primer borrador de narrativa larga de esta ronda y capítulo anterior | manual | L0 | Línea de base completa de la tarea |
| `documentImportCodexCategories` | Catálogo de Categorías de Entrada Registrada de Importación de Documentos | world | L0 | 8000 |
| `codexExtractionProgressV2` | Progreso de Borrador Verificado de la Misma Ejecución de Extracción (No Canon) | project | L0 | 8000 (referencia de ensamblaje heredado; la captura completa V2 no trunca el texto original en función de esto) |
| `codexExtractionBaseline` | Categorias de Objetivo del Códex y Conjunto Cerrado de Entradas Existentes | world | L0 | 8000 (referencia de ensamblaje heredado; la captura completa V2 no trunca el texto original en función de esto) |
| `historyAgentBaseline` | Base formal de entrada del Agente histórico | world | L0 | 12000 |
| `referenceAnalysisPrivateChunk` | Fragmento de Fuente de Análisis de Referencia Local Confirmado | project | L0 | Línea de base completa de la tarea |
| `referenceDerivedBaseline` | Línea Base de Entrada Formal del Agente Derivado de Análisis de Referencia | project | L0 | Línea de base completa de la tarea |
| `styleLearningBaseline` | Línea Base de Entrada Formal de Aprendizaje de Estilo | project | L0 | 28000 |
| `priorOutlineCandidate` | Candidato de Esquema de Capítulos del Volumen Anterior en el Mismo Lote | runtime | L1 | 2400 |
| `chapterContent` | Texto del capítulo | chapter | L0 | 100000 |
| `cultivationProgressExtractionBaseline` | Caracteres de Progreso de Cultivo, Sistema DAG y Conjunto Cerrado de Eventos Existentes | chapter | L0 | 30000 |
| `contextMemo` | Instantánea de Contexto | project | L3 | 1500 |
| `chapterOutline` | Esquema del capítulo actual | node | L1 | 800 |
| `adjacentChapterOutlines` | Esquemas de los capítulos adyacentes | node | L1 | 1000 |
| `existingVolumeOutlines` | Esquemas de los volúmenes existentes | project | L1 | 2400 |
| `outlineSummaries` | Títulos y resúmenes del plan (análisis) | project | L2 | 6000 |
| `writtenChapters` | Texto de Capítulos Escritos (Extratos de Análisis) | project | L2 | 8000 |
| `writtenChapterProgress` | Avance de la prosa escrita en este volumen | node | L1 | 3000 |
| `currentFacts` | Hechos actualmente válidos (proyección del registro) | chapter | L1 | 2000 |
| `canonAssertions` | Constitución del mundo (afirmaciones confirmadas sobre la ambientación) | world | L1 | 8000 |
| `constitutionScanSources` | Conjunto Cerrado de Fuentes de Escaneo de Constitución Mundial | project | L0 | 30000 |
| `characterKnowledge` | Límites del conocimiento de los personajes (proyección del registro de conocimientos) | chapter | L1 | 1600 |
| `retrievedPassages` | Pasajes anteriores relevantes | chapter | L2 | 2500 |
| `consistencyReport` | Informe de coherencia | chapter | L1 | 1800 |
| `consistencyDossier` | Expediente de coherencia a largo plazo | chapter | L1 | 6000 |
| `detailedOutline` | Esquema detallado del capítulo (desglose por escenas) | node | L1 | 1500 |
| `previousChapterEnding` | Final del texto original del predecesor narrativo directo | manual | L1 | 1800 |
| `chapterContinuityHandoff` | Traspaso de continuidad del predecesor narrativo directo | chapter | L1 | 1600 |
| `previousPlanReconciliation` | Conciliación entre plan y texto del capítulo anterior | chapter | L1 | 1400 |
| `recentChapterSummaries` | Resúmenes recientes verificados del mundo actual | chapter | L1 | 2200 |
| `worldviewFieldBaselineV2` | Línea Base Completa de Mundo por Campo Único V2 | world | L0 | Línea base completa de la tarea (referencia de ensamblaje legacy; la captura completa V2 no trunca el origen basándose en esto) (solo selección de tarea explícita) |
| `worldviewFieldContextV2` | Fuentes Completas de Restricción Formal por Campo Único V2 | project | L0 | Línea base completa de la tarea (referencia de ensamblaje legacy; la captura completa V2 no trunca el origen basándose en esto) (solo selección de tarea explícita) |
| `worldview` | Cosmovisión | world | L2 | 8000 |
| `geography` | Geografía | world | L2 | 3000 |
| `storyCore` | Núcleo de la Historia | project | L1 | 4000 |
| `activeNarrativeBlueprint` | Plan narrativo seleccionado actualmente | project | L1 | 5000 |
| `characterDrivenPlan` | Plan Dirigido por Personajes | project | L1 | 5000 |
| `powerSystem` | Reglas de poder y sendas de progresión | world | L2 | 4000 |
| `codex` | Códex | world | L2 | 6000 |
| `characters` | Fichas de Personaje | world | L2 | 8000 |
| `targetCharacter` | Ficha completa del personaje seleccionado | world | L0 | 8000 |
| `creativeRules` | Reglas Creativas | project | L1 | 1000 |
| `worldRules` | Reglas de las referencias reales y la ambientación ficticia | world | L1 | 1200 |
| `historical` | Cronología histórica | world | L2 | 1800 |
| `locations` | Ubicaciones Clave | project | L2 | 1200 |
| `foreshadows` | Estado de los indicios narrativos | chapter | L2 | 1200 |
| `foreshadowSuggestionBaseline` | Línea Base de Sugerencias de Foreshadowing | project | L0 | 8000 |
| `storyArcs` | Arcos de la Historia | project | L2 | 1500 |
| `storylineProgress` | Avance y cruces de tramas confirmados por el autor | project | L1 | 1400 |
| `cultivationProgress` | Progreso de cultivo en la prosa confirmado por el autor | world | L1 | 1000 |
| `emotionBeats` | Momento emocional | chapter | L1 | 1000 |
| `stateCards` | Ficha de estado | project | L2 | 1800 |
| `itemLedger` | Registro de objetos | project | L2 | 2400 |
| `heldItems` | Objetos actualmente poseídos | chapter | L1 | 1000 |
| `storyTimeline` | Línea Temporal de la Historia | project | L2 | 2600 |
| `storyTimelineTarget` | Evento objetivo de la cronología | project | L1 | 600 |
| `characterRelations` | Relaciones entre Personajes | project | L2 | 2200 |
| `references` | Técnicas de Referencia | project | L3 | Seleccionar qué leer según la capacidad de la solicitud |
| `userStyleProfile` | Mi estilo de escritura | project | L2 | 1800 |
| `inspirationWorkspace` | Espacio de inspiración incremental | project | L0 | 11000 |
| `characterFacts` | Hechos confirmados sobre este personaje | project | L1 | 1500 |
| `characterPassages` | El personaje en la prosa | project | L1 | 2500 |

> El proceso de ensamblaje existente distribuye el presupuesto según el grado de completitud y el nivel de las fuentes. Un host V2 que declara fullCapture captura y conserva íntegramente el texto original y luego selecciona qué enviar según la solicitud real y completa. Esta declaración no amplía los permisos de lectura de owner, de las fuentes ni del texto original. Las fuentes completas del producto marcadas como «Solo para selección explícita por una tarea» quedan fuera de la selección predeterminada y deben ser seleccionadas explícitamente por una tarea registrada.

## 3. Campos en los que puede escribir la IA (FIELD_REGISTRY · Qué escribe adopt)

La salida de la IA solo puede proponer los campos normativos registrados aquí. Las operaciones ordinarias de escritura se realizan mediante `adopt({ target, data })`; los campos marcados con una política de dominio deben pasar las comprobaciones de confirmación, referencias y CAS de la fuente de la extensión correspondiente. La credencial de confirmación narrativa es un campo del sistema; el modelo no debe emitirla ni incluirla en datos anidados.

| Tabla de destino | Campos editables |
|---|---|
| `adaptationCausalEdges` | `fromFactKey` `rationale` `relation` `sourceUnitKeys` `toFactKey` |
| `adaptationDecisions` | `action` `rationale` `sourceFactKeys` `targetKeys` |
| `adaptationProjects` | `brief` `plan` `visualBible` |
| `adaptationSourceFacts` | `confidence` `kind` `sourceUnitKeys` `statement` `subjectKeys` |
| `chapters` | `content` `continuityHandoff` `narrativeDependenciesV1` `narrativeDisclosuresV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `notes` `order` `outlineNodeId` `perspectiveCharacterId` `planReconciliation` `status` `summary` `summarySourceTextHash` `summaryTextNormalizationVersion` `title` `wordCount` |
| `characterDrivenPlans` | `generatedVolumes` `status` |
| `characterRelations` | `description` `fromCharacterId` `isBidirectional` `label` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeRelationV1` `narrativeTimeV1` `narrativeVisibilityV1` `relationType` `toCharacterId` |
| `characters` | `abilities` `activeChapterRange` `appearance` `arc` `background` `cultivationStageId` `cultivationSystemId` `ending` `exitChapterId` `fears` `firstAppearChapterId` `firstAppearance` `goals` `habits` `homeWorldGroupId` `identity` `importantLocationId` `innerConflict` `isCrossWorld` `keyEvents` `location` `moralAxis` `motivation` `name` `narrativeAliasesV1` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeStatus` `narrativeTimeV1` `narrativeVisibilityV1` `orderAxis` `personality` `powerLevel` `powerSystemId` `profile` `raceEntryId` `relationships` `roleWeight` `shortDescription` `signatureItem` `speechStyle` `statusEvidenceChapterId` `statusEvidenceStoryArcId` `statusProducerCandidateHash` `statusProducerContractHash` `statusReason` `storyRole` `strengths` `values` `weaknesses` |
| `chatAuthoringDrafts` | `roleProfilesJson` `settingsJson` `sourceUnitsJson` |
| `codexCategories` | `builtInKey` `domain` `fieldSchema` `hidden` `icon` `name` `order` `parentId` |
| `codexEntries` | `categoryId` `cultivationStageId` `cultivationSystemId` `description` `fields` `icon` `importance` `importantLocationId` `name` `narrativeAliasesV1` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `order` `origin` `producerCandidateHash` `producerRunId` `refs` `sourceContentHash` `sourceEvidenceQuotes` `summary` `tags` `worldGroupId` |
| `comicPagePlans` | `beatKeys` `endReveal` `goal` `pageTurn` |
| `comicPages` | `pagePlanKey` `summary` |
| `comicPanels` | `action` `continuityRefs` `frame` `lettering` `moment` `narrativeFunction` `negativePrompt` `nextPanelKey` `protectedAreas` `shot` `sourceUnitIds` `subjectStates` `visualPrompt` |
| `comicReviewIssues` | `assetKey` `category` `evidence` `pageKey` `panelKey` `problem` `severity` `sourceUnitKeys` `subjectKey` `suggestion` |
| `comicScriptBeats` | `causalFactKeys` `decisionKeys` `dialogueIntent` `emotion` `narrativeFunction` `sectionKey` `sourceUnitKeys` `visualAction` |
| `comicVisualSubjects` | `design` `label` `sourceUnitIds` |
| `creativeRules` | `atmosphere` `citedInsightIds` `citedReferenceIds` `consistencyRules` `narrativePOV` `prohibitions` `specialRequirements` `systemFictionElements` `writingStyle` |
| `cultivationProgress` | `characterId` `characterName` `cultivationSystemId` `cultivationSystemName` `sourceChapterId` `sourceChapterTitle` `sourceOffset` `sourceQuote` `stageId` `stageName` `status` `transition` `trigger` `worldGroupId` |
| `cultivationSystems` | `description` `name` `stages` `worldGroupId` |
| `detailedOutlines` | `appearingCharacterIds` `emotionArc` `endingCliffhanger` `foreshadowIds` `lastUsedSummary` `openingHook` `outlineNodeId` `prohibitions` `sceneLocation` `scenes` |
| `emotionBeatCards` | `beats` `chapterId` `chapterTitle` `overallArc` `source` |
| `extensionRecords` | `payload` |
| `foreshadows` | `description` `echoChapterIds` `expectedResolveChapterId` `importance` `name` `narrativeDependenciesV1` `narrativeDevelopmentsV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `notes` `plantChapterId` `resolveChapterId` `status` `timelinePosition` `type` `urgency` |
| `geographies` | `locations` `overview` `worldMapData` |
| `historicalKeywords` | `aiBrainstorm` `aiConsult` `conceptNote` `customTimeRange` `description` `location` |
| `historicalTimelineEvents` | `aiBrainstorm` `aiConsult` `date` `description` `era` `impact` `narrativeDependenciesV1` `narrativeEventV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `title` |
| `histories` | `eraSystem` `events` `overview` |
| `importantLocations` | `description` `name` `narrativeAliasesV1` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `parentId` `significance` `sortOrder` `tags` |
| `inspirationWorkspaces` | `fragments` `versions` |
| `itemLedger` | `action` `chapterId` `chapterTitle` `characterId` `heldByName` `itemName` `note` `quantity` |
| `knowledgeLedger` | `action` `belief` `characterId` `characterName` `factId` `knowledgeKey` `narrativeDependenciesV1` `narrativeEpistemicV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `sourceChapterId` `sourceQuote` `sourceType` `statement` `status` `worldGroupId` |
| `motionDramaAssetSubjects` | `appearance` `basePrompt` `continuityLocks` `identity` `kind` `label` `materials` `negativePrompt` `palette` `prohibitedChanges` `referenceBrief` `sourceUnitKeys` |
| `motionDramaEpisodes` | `beats` `continuityIn` `continuityOut` `endHook` `logline` `openingHook` `sourceUnitKeys` `synopsis` `title` |
| `motionDramaReviewIssues` | `category` `evidence` `problem` `sceneKey` `severity` `shotKey` `subjectKey` `suggestion` |
| `motionDramaScriptScenes` | `characterKeys` `dialogue` `dramaticPurpose` `emotionalTurn` `entryState` `estimatedSeconds` `exitState` `heading` `location` `narration` `soundCues` `sourceUnitKeys` `timeOfDay` `visibleAction` |
| `motionDramaSeriesBibles` | `bible` |
| `motionDramaShots` | `cameraAngle` `cameraMovement` `composition` `dialogue` `firstFramePrompt` `imagePrompt` `keyFramePrompt` `lastFramePrompt` `lighting` `narration` `narrativeFunction` `negativeImagePrompt` `negativeVideoPrompt` `performance` `shotSize` `soundPlan` `sourceUnitKeys` `subjectKeys` `targetSeconds` `transitionIn` `transitionOut` `videoPrompt` `visibleAction` |
| `outlineNodes` | `order` `parentId` `summary` `title` `type` `worldGroupId` |
| `powerSystems` | `description` `levels` `name` `rules` |
| `productBuildArtifacts` | `metadataJson` `payloadJson` `qualityJson` `rightsJson` |
| `productBuilds` | `compatibilityJson` `manifestJson` `planJson` `previewManifestJson` `qualityReportJson` |
| `productProductionBriefs` | `briefJson` `userIntentSummary` |
| `projects` | `enableMultiWorld` `name` |
| `referenceAnalysisRuns` | `activatedAt` `analysisSummary` `completedAt` `completedChunks` `depth` `error` `expectedChunks` `fileHash` `mergedCharacters` `progress` `referenceId` `rightsConfirmed` `rightsDeclaredAt` `rightsNote` `sourceFilename` `sourceKind` `status` `totalChars` `usageScope` `version` |
| `referenceChunkAnalysis` | `analysisRunId` `characterCraft` `chunkIndex` `climaxDesign` `conflictEscalation` `dailyLife` `dialogueTechnique` `emotionalBeats` `endOffset` `foreshadowing` `historicalContext` `label` `languageCustoms` `materialCulture` `narrativeStyle` `openingTechnique` `otherTechniques` `pacingControl` `plotStructure` `proseStyle` `rawExcerpt` `referenceId` `socialInstitutions` `startOffset` `worldBuilding` |
| `references` | `analysisDepth` `analysisError` `analysisProgress` `analysisStatus` `analysisSummary` `fileHash` `genre` `importSessionId` `mergedCharacters` `note` `totalChars` |
| `screenplayBeats` | `causalFactKeys` `conflict` `decisionKeys` `episodeNumber` `estimatedSeconds` `objective` `order` `outcome` `scope` `sectionKey` `sectionTitle` `sourceUnitKeys` `turn` |
| `screenplayReviewIssues` | `blockId` `category` `evidence` `problem` `sceneKey` `severity` `sourceUnitKeys` `suggestion` |
| `screenplaySceneCards` | `beatKey` `conflict` `entryState` `episodeNumber` `estimatedSeconds` `exitState` `informationReveal` `order` `purpose` `sceneNumber` `sourceUnitKeys` `visibleAction` |
| `screenplayScenes` | `blocks` `estimatedSeconds` `intExt` `location` `planSectionKey` `sourceUnitIds` `summary` `timeOfDay` |
| `shortNovelProductions` | `brief` `latestReview` `storyDesign` |
| `stateCards` | `category` `entityName` `fields` `lastChapterId` |
| `storyArcs` | `description` `lastAlignedHash` `name` `narrativeDependenciesV1` `narrativeDevelopmentsV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `origin` `producerCandidateHash` `producerRunId` `sourceStoryCoreHash` `sourceStoryCoreId` `sourceStoryCoreRevision` `stages` `status` `type` |
| `storyTimelineEvents` | `chapterId` `chapterTitle` `description` `importance` `narrativeDependenciesV1` `narrativeEventV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `order` `storyTime` `title` |
| `storylineCrossings` | `arcIdA` `arcIdB` `chapterId` `chapterTitle` `evidenceQuote` `note` |
| `storylineProgress` | `arcId` `currentStageId` `evidenceQuote` `involvedEntities` `lastActiveChapterId` `lastActiveChapterTitle` `narrativeDependenciesV1` `narrativeDevelopmentsV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `progressNote` `status` |
| `temporalFacts` | `narrativeAssertionV1` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeRuleV1` `narrativeTimeV1` `narrativeVisibilityV1` |
| `ttrpgAuthoringDrafts` | `settingsJson` |
| `ttrpgRulePacks` | `contentHash` `rulePackJson` `ruleSystemId` `ruleSystemVersion` `status` `title` |
| `userStyleProfiles` | `enabled` `profile` `sampleCount` `sampleWords` `sourceChapterIds` |
| `works` | `customGenre` `description` `genres` `includeCultivationProgressInAI` `methodologyId` `status` `targetWordCount` `title` `writingStyleId` |
| `worldGroups` | `description` `entryCondition` `exitCondition` `icon` `name` `narrativeAliasesV1` `narrativeChronologyV1` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `order` `plannedChapterCount` `powerRestriction` `takeawayRules` `type` |
| `worldNodes` | `mapConfigJSON` |
| `worldRulesProfiles` | `customNodes` `entries` `globalNote` |
| `worlds` | `description` `name` |

### Extensiones de escritura de vuelta específicas del dominio (no son un segundo mecanismo genérico adopt)

| ID | Tabla de destino | Registro de políticas del dominio | Punto de entrada único | Fecha de revisión |
|---|---|---|---|---|
| `inspiration-author-prompt-config` | `inspirationWorkspaces` | `PROJECT_TABLES + WorkspaceScope + inspiration/prompt-config V1 codec/hash + exact row/raw-config/revision CAS` | `src/stores/inspiration-workspace.ts` | 2027-02-20 |
| `chat-authoring-draft-lifecycle` | `chatAuthoringDrafts` | `PROJECT_TABLES + WorkspaceScope + draft revision CAS + FIELD_REGISTRY roleProfilesJson/settingsJson/sourceUnitsJson + immutable identity/source/permission guard` | `src/lib/character-interaction/draft-service.ts`<br/>`src/lib/character-interaction/role-profile-store.ts`<br/>`src/lib/character-interaction/consultation-store.ts`<br/>`src/lib/character-interaction/source-unit-store.ts` | 2027-10-01 |
| `ttrpg-authoring-draft-lifecycle` | `ttrpgAuthoringDrafts` | `parseTtrpgSettings + revision CAS + PROJECT_TABLES + ttrpg-open-authoring-design-v1 adopt writePolicy` | `src/lib/ttrpg/authoring-service.ts` | 2027-04-19 |
| `ttrpg-human-memory-lifecycle` | `ttrpgNarrativeMemories` | `parseTtrpgOpenMemoryReceipt + verifyTtrpgOpenBriefCandidateProofV1 + verifyTtrpgOpenMemoryReceiptsV1 + E15 + PROJECT_TABLES` | `src/lib/ttrpg/runtime-commands.ts`<br/>`src/lib/ttrpg/runtime-branch.ts` | 2027-08-21 |
| `extension-record-lifecycle` | `extensionRecords` | `ExtensionRegistrySnapshot + PROJECT_TABLES + bounded DataSchema` | `src/lib/extensions/store.ts` | 2027-01-01 |
| `reference-analysis-run-lifecycle` | `referenceAnalysisRuns` | `REFERENCE_ANALYSIS_RUN_POLICY + ADOPTION_SCHEMAS + PROJECT_TABLES` | `src/lib/reference-analysis/lifecycle.ts` | 2027-01-01 |
| `reference-analysis-source-lifecycle` | `referenceAnalysisSources` | `REFERENCE_ANALYSIS_RUN_POLICY + PROJECT_TABLES` | `src/lib/reference-analysis/lifecycle.ts` | 2027-01-01 |
| `reference-analysis-chunk-lifecycle` | `referenceChunkAnalysis` | `REFERENCE_ANALYSIS_RUN_POLICY + ADOPTION_SCHEMAS + PROJECT_TABLES` | `src/lib/reference-analysis/lifecycle.ts` | 2027-01-01 |
| `reference-analysis-reference-lifecycle` | `references` | `REFERENCE_ANALYSIS_RUN_POLICY + PROJECT_TABLES refs` | `src/lib/reference-analysis/lifecycle.ts` | 2027-01-01 |
| `reference-analysis-citation-lifecycle` | `creativeRules` | `PROJECT_TABLES references refs` | `src/lib/reference-analysis/lifecycle.ts` | 2027-01-01 |
| `fact-ledger` | `temporalFacts` | `FACT_PREDICATE_REGISTRY + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/fact-ledger/fact-ledger.ts`<br/>`src/lib/fact-ledger/human-readable-io.ts`<br/>`src/lib/fact-ledger/lifecycle.ts`<br/>`src/lib/fact-ledger/setting-assertions.ts`<br/>`src/lib/consistency/impact-analysis.ts`<br/>`src/lib/cultivation/lifecycle.ts`<br/>`src/lib/editor/entity-rename.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `character-merge-lifecycle` | `characters` | `PROJECT_TABLES refs + remapCharacterReferences + cultivation DAG validator + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/import/character-merge.ts`<br/>`src/lib/codex/references.ts`<br/>`src/lib/cultivation/lifecycle.ts`<br/>`src/lib/cultivation/progress-lifecycle.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `knowledge-ledger` | `knowledgeLedger` | `KNOWLEDGE_ACTIONS + ADOPTION_SCHEMAS + PROJECT_TABLES + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/knowledge-ledger/knowledge-ledger.ts`<br/>`src/lib/knowledge-ledger/lifecycle.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `storyline-progress-lifecycle` | `storylineProgress` | `ADOPTION_SCHEMAS + PROJECT_TABLES refs + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/storyline/lifecycle.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `storyline-crossing-lifecycle` | `storylineCrossings` | `ADOPTION_SCHEMAS + PROJECT_TABLES refs` | `src/lib/storyline/lifecycle.ts` | 2027-01-01 |
| `world-rules-author-edit` | `worldRulesProfiles` | `PROJECT_TABLES + WorldRulesChangeV1 + world owner and group + portable identity + original content CAS` | `src/lib/world-rules/authoring.ts` | 2027-08-01 |
| `story-arc-dynamic-lifecycle` | `storyArcs` | `PROJECT_TABLES refs + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/storyline/lifecycle.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `cultivation-codex-reference-lifecycle` | `codexEntries` | `PROJECT_TABLES refs + cultivation DAG validator + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/codex/references.ts`<br/>`src/lib/cultivation/lifecycle.ts`<br/>`src/lib/location/lifecycle.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `cultivation-progress-lifecycle` | `cultivationProgress` | `ADOPTION_SCHEMAS + PROJECT_TABLES + cultivation DAG validator + canonical chapter sequence` | `src/lib/cultivation/progress.ts`<br/>`src/lib/cultivation/progress-lifecycle.ts` | 2027-01-01 |
| `workspace-root-lifecycle` | `projects` | `PROJECT_TABLES + workspace purpose + import trust + world lifecycle` | `src/lib/export/registry-import.ts`<br/>`src/lib/memory/workspace-projection.ts`<br/>`src/lib/world-engine/world-package.ts`<br/>`src/lib/workspace/lifecycle.ts`<br/>`src/lib/workspace/ownership.ts`<br/>`src/lib/world-engine/releases.ts`<br/>`src/lib/workspace/works.ts`<br/>`src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/world-engine/derivation.ts`<br/>`src/lib/world-engine/promotion.ts`<br/>`src/lib/adaptation/source-manifest.ts` | 2027-08-01 |
| `world-root-lifecycle` | `worlds` | `PROJECT_TABLES refs + world package trust + world release lifecycle` | `src/lib/world-engine/world-package.ts`<br/>`src/lib/workspace/lifecycle.ts`<br/>`src/lib/workspace/ownership.ts`<br/>`src/lib/world-engine/releases.ts`<br/>`src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/world-engine/derivation.ts`<br/>`src/lib/world-engine/promotion.ts`<br/>`src/lib/world-engine/draft.ts`<br/>`src/lib/world-engine/narrative-derivation.ts` | 2027-08-01 |
| `work-root-lifecycle` | `works` | `PROJECT_TABLES refs + WorkspaceScope + stable work code + narrative lifecycle + FIELD_REGISTRY works.coverImage/work-cover-v1 candidate CAS` | `src/lib/work-cover/adoption.ts`<br/>`src/lib/memory/workspace-projection.ts`<br/>`src/lib/workspace/lifecycle.ts`<br/>`src/lib/workspace/ownership.ts`<br/>`src/lib/workspace/works.ts`<br/>`src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/world-engine/derivation.ts`<br/>`src/lib/adaptation/source-manifest.ts`<br/>`src/lib/adaptation/completion.ts`<br/>`src/lib/short-novel/service.ts`<br/>`src/lib/screenplay/release.ts`<br/>`src/lib/comic/release.ts` | 2027-08-01 |
| `adaptation-root-lifecycle` | `adaptationProjects` | `PROJECT_TABLES + ADOPTION_SCHEMAS + adaptation state machine + source manifest CAS` | `src/lib/adaptation/source-manifest.ts`<br/>`src/lib/adaptation/completion.ts`<br/>`src/lib/adaptation/analysis.ts`<br/>`src/lib/screenplay/production.ts`<br/>`src/lib/screenplay/release.ts`<br/>`src/lib/comic/production.ts`<br/>`src/lib/comic/release.ts`<br/>`src/lib/comic/authoring.ts`<br/>`src/lib/motion-drama/service.ts`<br/>`src/lib/motion-drama/release.ts`<br/>`src/lib/comic/service.ts` | 2027-08-01 |
| `adaptation-source-manifest-lifecycle` | `adaptationSourceUnits` | `PROJECT_TABLES + immutable source manifest policy + canonical chapter sequence` | `src/lib/adaptation/source-manifest.ts` | 2027-08-01 |
| `adaptation-source-fact-lifecycle` | `adaptationSourceFacts` | `PROJECT_TABLES + FIELD_REGISTRY + closed source-fact contract + adaptation manifest CAS` | `src/lib/adaptation/analysis.ts` | 2027-09-01 |
| `adaptation-causal-edge-lifecycle` | `adaptationCausalEdges` | `PROJECT_TABLES + FIELD_REGISTRY + closed causal-edge contract + same-manifest fact graph validator` | `src/lib/adaptation/analysis.ts` | 2027-09-01 |
| `adaptation-decision-lifecycle` | `adaptationDecisions` | `PROJECT_TABLES + FIELD_REGISTRY + closed adaptation-decision contract + adaptation manifest CAS` | `src/lib/adaptation/analysis.ts` | 2027-09-01 |
| `screenplay-scene-lifecycle` | `screenplayScenes` | `PROJECT_TABLES + FIELD_REGISTRY + ADOPTION_SCHEMAS + screenplay block validator + adaptation freshness CAS` | `src/lib/screenplay/service.ts`<br/>`src/lib/screenplay/adoption.ts`<br/>`src/lib/screenplay/production.ts` | 2027-08-01 |
| `screenplay-beat-lifecycle` | `screenplayBeats` | `PROJECT_TABLES + FIELD_REGISTRY + closed Beat contract + adaptation/source/decision CAS` | `src/lib/screenplay/production.ts` | 2027-09-01 |
| `screenplay-scene-card-lifecycle` | `screenplaySceneCards` | `PROJECT_TABLES + FIELD_REGISTRY + closed Scene Card contract + Beat/source CAS` | `src/lib/screenplay/production.ts`<br/>`src/lib/screenplay/service.ts` | 2027-09-01 |
| `screenplay-review-issue-lifecycle` | `screenplayReviewIssues` | `PROJECT_TABLES + FIELD_REGISTRY + scene/block/revision evidence validator` | `src/lib/screenplay/production.ts`<br/>`src/lib/screenplay/service.ts` | 2027-09-01 |
| `comic-page-panel-lifecycle` | `comicPages` | `PROJECT_TABLES + FIELD_REGISTRY + ADOPTION_SCHEMAS + comic geometry/lettering validator + adaptation freshness CAS` | `src/lib/comic/service.ts`<br/>`src/lib/comic/production.ts` | 2027-08-01 |
| `comic-script-beat-lifecycle` | `comicScriptBeats` | `PROJECT_TABLES + FIELD_REGISTRY + closed comic beat contract + source/decision CAS` | `src/lib/comic/production.ts` | 2027-09-01 |
| `comic-page-plan-lifecycle` | `comicPagePlans` | `PROJECT_TABLES + FIELD_REGISTRY + closed page rhythm contract + script beat CAS` | `src/lib/comic/production.ts` | 2027-09-01 |
| `comic-review-issue-lifecycle` | `comicReviewIssues` | `PROJECT_TABLES + FIELD_REGISTRY + page/panel/subject/asset/revision validator` | `src/lib/comic/production.ts` | 2027-09-01 |
| `creation-release-asset-lifecycle` | `creationReleaseAssets` | `PROJECT_TABLES + immutable release manifest + content hash + registered media strong reference` | `src/lib/comic/release.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-01 |
| `comic-panel-lifecycle` | `comicPanels` | `PROJECT_TABLES + FIELD_REGISTRY + ADOPTION_SCHEMAS + comic panel validator` | `src/lib/comic/service.ts`<br/>`src/lib/comic/media-service.ts`<br/>`src/lib/comic/media-lifecycle.ts`<br/>`src/lib/comic/production.ts`<br/>`src/lib/comic/authoring.ts` | 2027-08-01 |
| `comic-visual-subject-lifecycle` | `comicVisualSubjects` | `PROJECT_TABLES + FIELD_REGISTRY + ADOPTION_SCHEMAS + Work cast/source/asset stable-key validator` | `src/lib/comic/service.ts`<br/>`src/lib/comic/media-service.ts`<br/>`src/lib/comic/media-lifecycle.ts`<br/>`src/lib/comic/production.ts` | 2027-08-01 |
| `comic-media-asset-lifecycle` | `comicMediaAssets` | `PROJECT_TABLES + media capability registry + hash/rights/provider receipt + stable-key reference checks` | `src/lib/comic/media-service.ts`<br/>`src/lib/comic/media-lifecycle.ts`<br/>`src/lib/comic/service.ts`<br/>`src/lib/comic/production.ts` | 2027-08-01 |
| `motion-drama-production-lifecycle` | `motionDramaProductions` | `PROJECT_TABLES + motion-drama state machine + adaptation source manifest CAS` | `src/lib/adaptation/source-manifest.ts`<br/>`src/lib/motion-drama/service.ts`<br/>`src/lib/motion-drama/prompts.ts`<br/>`src/lib/motion-drama/prompt-pack.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-09 |
| `motion-drama-series-bible-lifecycle` | `motionDramaSeriesBibles` | `PROJECT_TABLES + FIELD_REGISTRY + append-only bible version + adaptation CAS` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-episode-lifecycle` | `motionDramaEpisodes` | `PROJECT_TABLES + FIELD_REGISTRY + episode contract + source manifest CAS` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-script-scene-lifecycle` | `motionDramaScriptScenes` | `PROJECT_TABLES + FIELD_REGISTRY + scene/dialogue/sound closed contract + episode CAS` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-asset-subject-lifecycle` | `motionDramaAssetSubjects` | `PROJECT_TABLES + FIELD_REGISTRY + stable subject key + versioned media evidence` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-shot-lifecycle` | `motionDramaShots` | `PROJECT_TABLES + FIELD_REGISTRY + shot duration/subject/source validation + dual prompt IR` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-review-issue-lifecycle` | `motionDramaReviewIssues` | `PROJECT_TABLES + FIELD_REGISTRY + current episode revision evidence` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-media-lifecycle` | `motionDramaAssetVersions` | `PROJECT_TABLES + shared media blob + content hash + rights + explicit author selection` | `src/lib/motion-drama/service.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-09 |
| `motion-drama-prompt-pack-lifecycle` | `motionDramaPromptPacks` | `provider-neutral Image/Video Prompt IR + deterministic provider adapters + content hash` | `src/lib/motion-drama/service.ts`<br/>`src/lib/motion-drama/prompts.ts`<br/>`src/lib/motion-drama/prompt-pack.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-09 |
| `motion-drama-asset-binding-lifecycle` | `motionDramaAssetBindings` | `PROJECT_TABLES + stable subject/version/shot keys + per-episode usage contract` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-shot-reference-lifecycle` | `motionDramaShotReferences` | `PROJECT_TABLES + shared media blob + rights + one selected reference per shot role` | `src/lib/motion-drama/service.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-09 |
| `motion-drama-prompt-override-lifecycle` | `motionDramaPromptOverrides` | `PROJECT_TABLES + work/episode override precedence + registered stage keys` | `src/lib/motion-drama/prompts.ts` | 2027-09-09 |
| `media-blob-object-lifecycle` | `mediaBlobObjects` | `PROJECT_TABLES portable binary + PRODUCT_PRODUCTION_MEDIA_OBJECT_POLICY + SHA-256/MIME/dimension checks + lease/reference-aware GC` | `src/lib/media/blob-store.ts`<br/>`src/lib/comic/media-service.ts`<br/>`src/lib/product-production/media-blob-store.ts`<br/>`src/lib/product-production/artifact-store.ts` | 2027-08-21 |
| `short-novel-outline-skeleton-lifecycle` | `outlineNodes` | `PROJECT_TABLES tree refs + WorkspaceScope + SHORT_NOVEL_WORKFLOW_OVERRIDES` | `src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/short-novel/service.ts`<br/>`src/lib/agent/run/short-novel-durable.ts` | 2027-08-01 |
| `short-novel-production-lifecycle` | `shortNovelProductions` | `SHORT_NOVEL_PRODUCTION_V1 + PROJECT_TABLES + FIELD_REGISTRY + durable Harness` | `src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/workspace/works.ts`<br/>`src/lib/short-novel/service.ts`<br/>`src/lib/agent/run/short-novel-durable.ts` | 2027-09-06 |
| `independent-creation-release-lifecycle` | `creationReleases` | `SHORT_NOVEL_RELEASE_V1 + SCREENPLAY_RELEASE_V1 + COMIC_RELEASE_V1 + MOTION_DRAMA_RELEASE_V1 + PROJECT_TABLES + completion gates + immutable hash` | `src/lib/short-novel/service.ts`<br/>`src/lib/screenplay/release.ts`<br/>`src/lib/comic/release.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-06 |
| `chapter-delete-lifecycle` | `chapters` | `PROJECT_TABLES refs + WorkspaceScope + chapter deletion impact policy + SHORT_NOVEL_PRODUCTION_V1 + durable Harness + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/chapters/lifecycle.ts`<br/>`src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/short-novel/service.ts`<br/>`src/lib/agent/run/short-novel-durable.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-08-01 |
| `chapter-emotion-delete-lifecycle` | `emotionBeatCards` | `PROJECT_TABLES chapter refs` | `src/lib/chapters/lifecycle.ts` | 2027-08-01 |
| `product-production-roots` | `productProductions` | `PRODUCT_PRODUCTION_COMMAND_POLICY + PRODUCT_PRODUCTION_ARTIFACT_POLICY + PROJECT_TABLES` | `src/lib/product-production/commands.ts`<br/>`src/lib/product-production/delete-draft.ts`<br/>`src/lib/product-production/artifact-store.ts`<br/>`src/lib/product-production/media-blob-store.ts`<br/>`src/lib/product-production/adoption.ts`<br/>`src/lib/product-production/scheduler.ts`<br/>`src/lib/avg/author-artifacts.ts` | 2027-08-21 |
| `product-production-briefs` | `productProductionBriefs` | `PRODUCT_PRODUCTION_COMMAND_POLICY + PROJECT_TABLES` | `src/lib/product-production/commands.ts`<br/>`src/lib/product-production/adoption.ts` | 2027-08-21 |
| `product-production-commands` | `productProductionCommands` | `PRODUCT_PRODUCTION_COMMAND_POLICY + PROJECT_TABLES` | `src/lib/product-production/commands.ts`<br/>`src/lib/product-production/adoption.ts` | 2027-08-21 |
| `product-production-builds` | `productBuilds` | `PRODUCT_PRODUCTION_COMMAND_POLICY + PRODUCT_PRODUCTION_ARTIFACT_POLICY + PRODUCT_QUALITY_GATE_RECEIPT_V1 + PROJECT_TABLES` | `src/lib/product-production/commands.ts`<br/>`src/lib/product-production/artifact-store.ts`<br/>`src/lib/product-production/adoption.ts`<br/>`src/lib/product-production/scheduler.ts`<br/>`src/lib/product-production/quality-receipts.ts`<br/>`src/lib/avg/author-artifacts.ts` | 2027-08-21 |
| `product-production-artifacts` | `productBuildArtifacts` | `PRODUCT_PRODUCTION_ARTIFACT_POLICY + AVG_PROFESSIONAL_OUTPUTS_V1 + assertAvgMediaRawProducerAdmissionV2 + PROJECT_TABLES` | `src/lib/product-production/commands.ts`<br/>`src/lib/product-production/artifact-store.ts`<br/>`src/lib/product-production/text-adventure-artifact-store.ts`<br/>`src/lib/avg/author-artifacts.ts`<br/>`src/lib/product-production/adoption.ts`<br/>`src/lib/product-production/scheduler.ts` | 2027-08-21 |
| `product-production-release-adoption` | `productReleases` | `PRODUCT_PRODUCTION_PACKAGE_ADOPTION_V1 + PRODUCT_DISTRIBUTION_BUNDLE_V2 + PROJECT_TABLES + product validators` | `src/lib/product/releases.ts`<br/>`src/lib/product-production/adoption.ts`<br/>`src/lib/product-platform/distribution-bundle.ts` | 2027-08-21 |
| `ttrpg-rule-pack-library` | `ttrpgRulePacks` | `RULE_PACK_V1 parser + fixture verifier + immutable version identity + PROJECT_TABLES` | `src/lib/ttrpg/rule-pack-library.ts` | 2027-08-21 |
| `history-keyword-refine-v1` | `historicalKeywords` | `HistoryKeywordRefineSnapshotV1 + exact existing keyword/field request + complete original row CAS + original Master confirmation transaction/receipt` | `src/lib/history/keyword-refine.ts` | 2027-02-28 |
| `history-keyword-suggestions-v1` | `agentEvents` | `HistoryKeywordSuggestionsSnapshotV1 / HistoryKeywordContentSnapshotV1 + exact request/selection + original author-draft message CAS + original Master confirmation and atomic receipt` | `src/lib/history/keyword-suggestions.ts`<br/>`src/lib/history/keyword-content.ts` | 2027-02-28 |
| `narrative-annotation-historicalTimelineEvents` | `historicalTimelineEvents` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `narrative-annotation-importantLocations` | `importantLocations` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `narrative-annotation-characterRelations` | `characterRelations` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `narrative-annotation-foreshadows` | `foreshadows` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `narrative-annotation-storyTimelineEvents` | `storyTimelineEvents` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `narrative-annotation-worldGroups` | `worldGroups` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |

## IV. Puntos de llamada a la IA (category de las estadísticas de consumo · dónde se activa)

Valores de category: 26.
Llamadas sin categoría: 1. Llamadas con categoría dinámica: 52.

| categoría | Archivo activador |
|---|---|
| `agent.orchestrator` | `src/lib/agent/orchestrator.ts:1074` |
| `agent.orchestrator.replan` | `src/lib/agent/orchestrator.ts:1193` |
| `agent.readonly` | `src/lib/agent/client-adapter.ts:124` |
| `authoring.ttrpg-campaign` | `src/lib/ttrpg/campaign-proposal-harness.ts:450` |
| `canon.narrative.extract` | `src/lib/agent/run/narrative-annotation-durable.ts:238` |
| `canon.setting.extract` | `src/lib/agent/run/constitution-extraction-durable.ts:558` |
| `chapter.content` | `src/lib/generation/chapter-generation-node.ts:44`<br/>`src/lib/generation/chapter-generation-node.ts:47` |
| `chapter.continue` | `src/lib/generation/chapter-generation-node.ts:45`<br/>`src/lib/generation/chapter-generation-node.ts:48` |
| `chapter.deai` | `src/components/editor/ChapterEditor.tsx:2007` |
| `chapter.expand` | `src/components/editor/ChapterEditor.tsx:1983` |
| `chapter.polish` | `src/components/editor/ChapterEditor.tsx:1972` |
| `detail.scene` | `src/components/outline/useDetailedOutlineGenerationController.ts:181` |
| `location.extract` | `src/lib/agent/run/location-extraction-durable.ts:666` |
| `outline.chapter` | `src/lib/ai/batch-outline-runner.ts:270`<br/>`src/lib/outline/generation-node.ts:64` |
| `outline.impact-regenerate` | `src/lib/agent/run/impact-outline-regeneration-durable.ts:701` |
| `outline.volume` | `src/lib/outline/generation-node.ts:63` |
| `outline.workshop.collision` | `src/lib/outline/workshop.ts:350` |
| `outline.workshop.motivation` | `src/lib/outline/workshop.ts:348` |
| `outline.workshop.scan` | `src/lib/outline/workshop.ts:346` |
| `outline.workshop.scenes` | `src/lib/outline/workshop.ts:354` |
| `prompt.examples` | `src/components/settings/prompt/PromptExamplesEditor.tsx:103` |
| `review.outline-workshop` | `src/lib/outline/workshop.ts:352` |
| `runtime.character.chat-narrative-action` | `src/lib/character-interaction/action-choice-harness.ts:153` |
| `runtime.ttrpg-player` | `src/lib/ttrpg/player-harness.ts:328` |
| `story.timeline` | `src/lib/agent/run/impact-story-timeline-regeneration-durable.ts:724` |
| `style.learn` | `src/lib/agent/run/style-learning-durable.ts:537` |

### Llamadas dinámicas a category

- `src/lib/adventure/harness.ts:483 · chat`
- `src/lib/agent/character-copilot.ts:529 · chat`
- `src/lib/agent/character-copilot.ts:531 · chat`
- `src/lib/agent/character-driven-copilot.ts:519 · chat`
- `src/lib/agent/character-supplement-copilot.ts:622 · chat`
- `src/lib/agent/character-supplement-copilot.ts:624 · chat`
- `src/lib/agent/context-compression.ts:388 · chat`
- `src/lib/agent/inspiration-copilot.ts:413 · chat`
- `src/lib/agent/master-candidate-semantic-review.ts:613 · chat`
- `src/lib/agent/outline-copilot.ts:641 · chat`
- `src/lib/agent/outline-copilot.ts:872 · chat`
- `src/lib/agent/prose-copilot.ts:1117 · chat`
- `src/lib/agent/prose-copilot.ts:851 · chat`
- `src/lib/agent/run/character-relationship-durable.ts:368 · chat`
- `src/lib/agent/run/codex-extraction-durable.ts:873 · chat`
- `src/lib/agent/run/cultivation-progress-extraction-durable.ts:639 · chat`
- `src/lib/agent/run/emotion-beat-durable.ts:513 · chat`
- `src/lib/agent/run/foreshadow-suggestions-durable.ts:623 · chat`
- `src/lib/agent/run/history-agent-durable.ts:690 · chat`
- `src/lib/agent/run/inventory-extraction-durable.ts:1023 · chat`
- `src/lib/agent/run/reference-derived-durable.ts:724 · chat`
- `src/lib/agent/run/short-novel-durable.ts:312 · chat`
- `src/lib/agent/run/story-timeline-extraction-durable.ts:831 · chat`
- `src/lib/agent/run/world-group-authority.ts:42 · chat`
- `src/lib/agent/run/world-map-config-durable.ts:533 · chat`
- `src/lib/agent/story-arc-copilot.ts:1744 · chat`
- `src/lib/agent/story-core-copilot.ts:627 · chat`
- `src/lib/agent/worldview-field-copilot.ts:1029 · chat`
- `src/lib/ai-town/director-harness.ts:327 · chat`
- `src/lib/character-interaction/harness.ts:920 · chat`
- `src/lib/character-interaction/memory-review-harness.ts:89 · chat`
- `src/lib/character-interaction/situation-harness.ts:178 · chat`
- `src/lib/comic/durable-production.ts:579 · chat`
- `src/lib/evals/agent-harness/story-arc-main-path-browser.ts:102 · chat`
- `src/lib/evals/creative-reliability/browser.ts:91 · chat`
- `src/lib/generation/workflow-generation-node.ts:25 · ai.start`
- `src/lib/motion-drama/durable-production.ts:425 · chat`
- `src/lib/node-authoring/domain-execution.ts:784 · chat`
- `src/lib/node-authoring/domain-execution.ts:933 · chat`
- `src/lib/node-authoring/domain-execution.ts:934 · chat`
- `src/lib/node-authoring/domain-execution.ts:934 · chat`
- `src/lib/node-authoring/executor.ts:393 · chat`
- `src/lib/node-authoring/executor.ts:394 · chat`
- `src/lib/node-authoring/executor.ts:394 · chat`
- `src/lib/open-world/evolution-harness.ts:289 · chat`
- `src/lib/open-world/harness.ts:186 · chat`
- `src/lib/product-production/authoring-consultation.ts:196 · chat`
- `src/lib/product-production/capabilities.ts:331 · chat`
- `src/lib/screenplay/durable-production.ts:550 · chat`
- `src/lib/ttrpg/decision-harness.ts:162 · chat`
- `src/lib/ttrpg/gm-actor-harness.ts:499 · chat`
- `src/lib/ttrpg/gm-harness.ts:565 · chat`

### Llamadas sin clasificar (deben corregirse)

- `src/lib/agent/story-arc-copilot.ts:1699 · chat`

## 5. Punto de entrada formal de la IA (FormalAIEntryBindingV1)

Vinculaciones a nivel de operación: 91. En tiempo de ejecución, se comprueban category y Skill a partir de entryId. El contrato determina los permisos de adopción. El valor explícito outputModality=audio/image selecciona, respectivamente, el ejecutor de audio congelado o el ejecutor temporal de vista previa de imágenes. Los puntos de entrada de texto dejan el campo sin valor predeterminado.

| entryId | Habilidad | category | Ámbito | Candidato | Destino de adopción | Invocador |
|---|---|---|---|---|---|---|
| `world.power-authoring` | `world-origin.power-authoring` | `agent.world-foundation.power-authoring` | formal / durable-run | `power-authoring-candidate-v1` | `worldviews`<br/>`powerSystems`<br/>`cultivationSystems` | `src/lib/agent/power-authoring-copilot.ts` |
| `world.history-text` | `world-origin.history-text` | `agent.world-foundation.history-text` | formal / durable-run | `history-text-candidate-v1` | `histories` | `src/lib/agent/history-text-copilot.ts` |
| `world.history-events` | `world-origin.history-events` | `agent.world-foundation.history-events` | formal / durable-run | `history-event-candidates-v1` | `historicalTimelineEvents` | `src/lib/agent/history-events-copilot.ts` |
| `world.history-event-refine` | `world-origin.history-event-refine` | `agent.world-foundation.history-event-refine` | formal / durable-run | `history-event-refine-v1` | `historicalTimelineEvents` | `src/lib/agent/history-events-copilot.ts` |
| `world.history-keyword-suggestions` | `world-origin.history-keyword-suggestions` | `agent.world-foundation.history-keyword-suggestions` | formal / durable-run | `history-keyword-suggestions-v1` | `agentEvents` | `src/lib/agent/history-keyword-suggestions-copilot.ts` |
| `world.history-keyword-content` | `world-origin.history-keyword-content` | `agent.world-foundation.history-keyword-content` | formal / durable-run | `history-keyword-content-v1` | `agentEvents` | `src/lib/agent/history-keyword-content-copilot.ts` |
| `world.history-keyword-refine` | `world-origin.history-keyword-refine` | `agent.world-foundation.history-keyword-refine` | formal / durable-run | `history-keyword-refine-v1` | `historicalKeywords` | `src/lib/agent/history-keyword-refine-copilot.ts` |
| `world.worldview-field.v2` | `world-origin.worldview-field.v2` | `agent.world-origin.worldview-field.v2` | formal / durable-run | `worldview-field-candidate-v2` | `worldviews` | `src/lib/agent/run/worldview-field-v2-durable.ts` |
| `world.codex.extract.v2` | `world-origin.codex-extract.v2` | `codex.extract` | formal / durable-run | `codex-extraction-candidate-v2` | `codexEntries` | `src/lib/agent/run/codex-extraction-v2-runtime.ts` |
| `world.map.paint-preview` | `world-origin.map-config` | `geography.world-map-paint` | auxiliary / authoring-draft / image | `map-paint-image-preview` | Prohibido | `src/lib/world-map/atlas/paint-preview.ts` |
| `work-cover.image.generate` | `inspiration.work-cover-image-v1` | `work-cover.image.generate` | formal / durable-run / image | `storyforge.work-cover.image-candidate@1` | `works` | `src/lib/work-cover/run.ts` |
| `node.worldview.field` | `world-origin.worldview-field` | `worldview.dimension` | formal / durable-run | `node-worldview-field-candidate` | `worldviews` | `src/lib/node-authoring/field-producer.ts` |
| `node.story-core.field` | `world-origin.story-core` | `story.core` | formal / durable-run | `node-story-core-field-candidate` | `storyCores` | `src/lib/node-authoring/field-producer.ts` |
| `chat.source-unit-confirmation` | `chat.source-unit-confirmation.v1` | `authoring.chat-source-unit-confirmation` | formal / durable-run | `chat-source-unit-confirmation` | `chatAuthoringDrafts` | `src/lib/character-interaction/source-unit-confirmation-harness.ts` |
| `chat.source-units` | `chat.source-units.v1` | `authoring.chat-source-units` | formal / durable-run | `chat-source-units` | Prohibido | `src/lib/character-interaction/source-units-harness.ts` |
| `chat.source-units-review` | `chat.source-units-review.v1` | `authoring.chat-source-units-review` | formal / durable-run | `chat-source-units-review` | Prohibido | `src/lib/character-interaction/source-units-harness.ts` |
| `chat.consultation` | `chat.consult.v2` | `authoring.chat-consultation` | formal / durable-run | `chat-plan` | `chatAuthoringDrafts` | `src/lib/character-interaction/consultation-harness.ts` |
| `chat.role-profile` | `chat.role-profile.v1` | `authoring.chat-role-profile` | formal / durable-run | `chat-role-profile` | `chatAuthoringDrafts` | `src/lib/character-interaction/role-profile-harness.ts` |
| `chat.source-review` | `chat.source-review.v1` | `authoring.chat-source-review` | formal / durable-run | `chat-source-review-suggestions` | Prohibido | `src/lib/character-interaction/source-review-harness.ts` |
| `ttrpg.open.authoring-design` | `ttrpg.open.authoring-design.v1` | `authoring.ttrpg-open-design` | formal / durable-run | `ttrpg-open-authoring-design-creative-artifact` | `ttrpgAuthoringDrafts` | `src/lib/ttrpg/open-authoring-design-harness.ts` |
| `ttrpg.open.authoring-design.full` | `ttrpg.open.authoring-design.full.v1` | `authoring.ttrpg-open-design` | formal / durable-run | `ttrpg-open-authoring-design-creative-artifact` | `ttrpgAuthoringDrafts` | `src/lib/ttrpg/open-authoring-design-harness.ts` |
| `ttrpg.open.common-oracle-interpret` | `prose.ttrpg-open-common-oracle-interpret` | `runtime.ttrpg-open.common-oracle-interpret` | formal / product-runtime | `storyforge.ttrpg-open-common-oracle-candidate` | Prohibido | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.oracle-interpret` | `prose.ttrpg-open-oracle-interpret` | `runtime.ttrpg-open.oracle-interpret` | formal / product-runtime | `storyforge.ttrpg-open-oracle-candidate` | Prohibido | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.fact-normalize` | `prose.ttrpg-open-fact-normalize` | `runtime.ttrpg-open.fact-normalize` | formal / product-runtime | `storyforge.ttrpg-open-oracle-candidate` | Prohibido | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.intent` | `prose.ttrpg-open-intent` | `runtime.ttrpg-open.intent` | formal / product-runtime | `storyforge.ttrpg-open-intent-candidate` | Prohibido | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.companion` | `prose.ttrpg-open-companion` | `runtime.ttrpg-open.companion` | formal / product-runtime | `storyforge.ttrpg-open-intent-candidate` | Prohibido | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.kp` | `prose.ttrpg-open-kp` | `runtime.ttrpg-open.kp` | formal / product-runtime | `storyforge.ttrpg-open-kp-candidate` | Prohibido | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.local-voice` | `prose.ttrpg-open-local-voice` | `runtime.ttrpg-open.local-voice` | formal / product-runtime / audio | `storyforge.ttrpg-open-voice-candidate` | Prohibido | `src/lib/ttrpg/open-voice-execution.ts` |
| `ttrpg.open.situation-propose` | `prose.ttrpg-open-situation-propose` | `runtime.ttrpg-open.situation-propose` | formal / product-runtime | `storyforge.ttrpg-open-situation-candidate` | Prohibido | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.entity-propose` | `prose.ttrpg-open-entity-propose` | `runtime.ttrpg-open.entity-propose` | formal / product-runtime | `storyforge.ttrpg-open-entity-candidate` | Prohibido | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.public-situation-propose` | `prose.ttrpg-open-public-situation-propose` | `runtime.ttrpg-open.public-situation-propose` | formal / product-runtime | `storyforge.ttrpg-open-public-situation-candidate` | Prohibido | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.brief` | `prose.ttrpg-open-brief` | `runtime.ttrpg-open.brief` | formal / product-runtime | `storyforge.ttrpg-open-brief-candidate` | Prohibido | `src/lib/ttrpg/open-intent-harness.ts` |
| `extensions.generate` | `extensions.generate` | `extension.generate` | formal / durable-run | `extension-record-candidate` | `extensionRecords` | `src/lib/extensions/ai-run.ts` |
| `ai-town.authoring.consult` | `ai-town.consult.v1` | `authoring.ai-town-consult` | auxiliary / durable-run | `ai-town-settings-preview` | Prohibido | `src/lib/ai-town/consultation.ts` |
| `longform.book.design` | `outline.longform-book-design` | `story.generate`<br/>`outline.volume`<br/>`outline.chapter` | formal / durable-run | `longform-book-design` | `works`<br/>`worldviews`<br/>`histories`<br/>`storyCores`<br/>`characters`<br/>`storyArcs`<br/>`outlineNodes`<br/>`detailedOutlines` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.book.prose` | `prose.longform-book` | `chapter.content`<br/>`chapter.memory` | formal / durable-run | `longform-book-chapter` | `chapters` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.draft.plan` | `outline.longform-draft-plan` | `outline.chapter` | formal / durable-run | `longform-draft-plan` | `outlineNodes` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.draft.chapter` | `prose.longform-draft` | `chapter.content` | formal / durable-run | `longform-draft-chapter` | `chapters` | `src/lib/agent/run/longform-draft-writing.ts` |
| `prose.chapter.generate.v2` | `prose.generate.v2` | `chapter.content` | formal / durable-run | `chapter-task-draft-v2` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.continue.v2` | `prose.continue.v2` | `chapter.continue` | formal / durable-run | `chapter-task-continuation-v2` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.generate` | `prose.generate` | `chapter.content` | formal / durable-run | `chapter-draft` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.continue` | `prose.continue` | `chapter.continue` | formal / durable-run | `chapter-continuation-draft` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `reference.analysis.private-chunk` | `inspiration.reference-analysis-private-chunk` | `reference.analysis` | auxiliary / authoring-draft | `private-reference-chunk-report` | Prohibido | `src/lib/reference-analysis/pipeline.ts` |
| `prose.selection.execute` | `prose.selection-edit` | `chapter.toolbar`<br/>`chapter.deai` | formal / durable-run | `selection-edit-candidate` | `chapters` | `src/lib/agent/run/selection-edit-durable.ts` |
| `prose.selection.audit` | `prose.selection-check` | `chapter.toolbar` | auxiliary / durable-run | `selection-check-report` | Prohibido | `src/lib/agent/run/selection-edit-durable.ts` |
| `prose.selection.polish` | `prose.selection-edit` | `chapter.polish` | auxiliary / authoring-draft | `selection-polish-preview` | Prohibido | `src/components/editor/ChapterEditor.tsx` |
| `prose.selection.expand` | `prose.selection-edit` | `chapter.expand` | auxiliary / authoring-draft | `selection-expand-preview` | Prohibido | `src/components/editor/ChapterEditor.tsx` |
| `prose.selection.deai` | `prose.selection-edit` | `chapter.deai` | auxiliary / authoring-draft | `selection-rewrite-preview` | Prohibido | `src/components/editor/ChapterEditor.tsx` |
| `prose.chapter.memory.v2` | `prose.memory.v2` | `chapter.memory` | formal / durable-run | `chapter-memory-candidate-v2` | `chapters` | `src/lib/prose/post-adoption-runner.ts`<br/>`src/components/editor/ChapterEditor.tsx` |
| `prose.chapter.memory.manual.v2` | `prose.memory.v2` | `chapter.memory` | formal / durable-run | `chapter-memory-candidate-v2` | `chapters` | `src/lib/agent/run/chapter-memory-durable.ts` |
| `prose.chapter.organize.v2` | `prose.organize.v2` | `chapter.organize` | formal / durable-run | `chapter-organization-candidate-v2` | `stateCards`<br/>`temporalFacts`<br/>`itemLedger`<br/>`storyTimelineEvents`<br/>`characterRelations`<br/>`foreshadows`<br/>`storylineProgress`<br/>`storylineCrossings`<br/>`storyArcs` | `src/lib/prose/post-adoption-runner.ts`<br/>`src/components/editor/ChapterEditor.tsx` |
| `prose.review.quality` | `prose.quality-review` | `review.quality` | auxiliary / durable-run | `quality-review-report` | Prohibido | `src/lib/prose/quality-transport.ts` |
| `prose.review.anti-ai` | `prose.quality-review` | `review.anti-ai` | auxiliary / durable-run | `anti-ai-review-report` | Prohibido | `src/lib/prose/quality-transport.ts` |
| `prose.review.readability` | `prose.quality-review` | `review.readability` | auxiliary / durable-run | `readability-review-report` | Prohibido | `src/lib/prose/quality-transport.ts` |
| `prose.chapter.quality-revise` | `prose.quality-revise` | `review.revise` | formal / durable-run | `prose-generation-candidate` | `chapters` | `src/lib/prose/quality-transport.ts` |
| `prose.review.recheck` | `prose.quality-recheck` | `review.quality` | auxiliary / durable-run | `quality-revision-recheck` | Prohibido | `src/lib/prose/quality-transport.ts` |
| `prose.review.consistency` | `prose.review` | `review.consistency.fast`<br/>`review.consistency.deep` | auxiliary / durable-run | `consistency-audit-report` | Prohibido | `src/lib/agent/run/consistency-audit-model.ts` |
| `world.map.concept` | `world-origin.map-config` | `geography.concept-map` | auxiliary / authoring-draft | `concept-map-svg` | Prohibido | `src/lib/agent/geography-concept-preview.ts` |
| `outline.workshop.scan` | `outline.chapters` | `outline.workshop.scan` | formal / generation-node | `outline-workshop-scan` | Prohibido | `src/lib/outline/workshop.ts` |
| `outline.workshop.motivation` | `outline.chapters` | `outline.workshop.motivation` | formal / generation-node | `outline-workshop-motivation` | Prohibido | `src/lib/outline/workshop.ts` |
| `outline.workshop.collision` | `outline.chapters` | `outline.workshop.collision` | formal / generation-node | `outline-workshop-collision` | Prohibido | `src/lib/outline/workshop.ts` |
| `outline.workshop.quality` | `prose.review` | `review.outline-workshop` | auxiliary / read-only | `outline-workshop-quality-report` | Prohibido | `src/lib/outline/workshop.ts` |
| `outline.workshop.scenes` | `outline.chapters` | `outline.workshop.scenes` | formal / generation-node | `outline-workshop-scenes` | `outlineNodes` | `src/lib/outline/workshop.ts` |
| `outline.volume.generate` | `outline.volumes` | `outline.volume` | formal / durable-run | `volume-outline-candidate` | `outlineNodes` | `src/lib/outline/generation-node.ts` |
| `outline.chapter.generate` | `outline.chapters` | `outline.chapter` | formal / durable-run | `chapter-outline-candidate` | `outlineNodes` | `src/lib/outline/generation-node.ts`<br/>`src/lib/outline/chunked-session.ts` |
| `outline.chapter.review` | `outline.chapters` | `outline.review` | auxiliary / read-only | `outline-review-report` | Prohibido | `src/lib/outline/chapter-reviewer.ts` |
| `outline.chapter.rewrite` | `outline.chapters` | `outline.rewrite` | formal / authoring-draft | `outline-rewrite-candidate` | `outlineNodes` | `src/lib/outline/chapter-reviewer.ts` |
| `outline.chunked.generate` | `outline.chapters` | `outline.chunked-direction`<br/>`outline.chunked-chapters` | formal / authoring-draft | `chunked-outline-candidate` | `outlineNodes` | `src/lib/outline/chunked-generator.ts` |
| `outline.detail.scene` | `outline.details` | `detail.scene` | formal / durable-run | `detailed-outline-candidate` | `detailedOutlines` | `src/components/outline/useDetailedOutlineGenerationController.ts`<br/>`src/lib/outline/detail-generation.ts` |
| `outline.detail.enhance` | `outline.details` | `detail.enhance` | formal / durable-run | `detailed-outline-enhancement` | `detailedOutlines` | `src/components/outline/useDetailedOutlineGenerationController.ts`<br/>`src/lib/outline/detail-generation.ts`<br/>`src/lib/agent/detailed-outline-authoring.ts` |
| `outline.detail.batch` | `outline.details` | `detail.enhance` | formal / durable-run | `detailed-outline-batch-candidate` | `detailedOutlines` | `src/lib/ai/batch-detail-runner.ts` |
| `world.scene.verify` | `world-origin.review` | `scene.verify` | auxiliary / read-only | `scene-verification-report` | Prohibido | `src/lib/scene-verification.ts` |
| `eval.context-compression` | `prose.review` | `eval.h17.compression`<br/>`eval.h17.generation` | evaluation / eval-only | `context-compression-eval-artifact` | Prohibido | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.long-consistency.verifier` | `prose.review` | `eval.h4.verifier` | evaluation / eval-only | `long-consistency-verdict` | Prohibido | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.long-consistency.adjudicator` | `prose.review` | `eval.h4.verifier` | evaluation / eval-only | `consistency-subtype-adjudication` | Prohibido | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.races-gateway.grader` | `prose.review` | `eval.race6.blind-grader` | evaluation / eval-only | `races-gateway-blind-grade` | Prohibido | `src/components/settings/RacesGatewayEvalPanel.tsx` |
| `eval.text-open-world.runtime-ai-grader` | `prose.review` | `eval.text-open-world.runtime-ai-grader` | evaluation / eval-only | `text-open-world-runtime-ai-semantic-grade` | Prohibido | `src/lib/evals/open-world-runtime/judge.ts` |
| `eval.text-open-world.release-calibration-grader` | `prose.review` | `review.text-open-world.release-calibration-grader` | evaluation / eval-only | `text-open-world-release-calibration-grade` | Prohibido | `src/lib/open-world/creator-quality-calibration.ts` |
| `prompt.examples.generate` | `inspiration.review` | `prompt.examples` | auxiliary / authoring-draft | `prompt-example-draft` | Prohibido | `src/components/settings/prompt/PromptExamplesEditor.tsx` |
| `prompt.workflow.step` | `inspiration.review` | `*` | experimental / experimental | `prompt-workflow-step-draft` | Prohibido | `src/lib/generation/workflow-generation-node.ts` |
| `style.calibration.preview` | `prose.style-learn` | `style.calibrate` | auxiliary / authoring-draft | `style-calibration-preview` | Prohibido | `src/lib/style/calibration-preview.ts` |
| `text-open-world.creator-brief.consult` | `text-open-world.creator-brief-consult.v1` | `authoring.text-open-world-creator-brief` | formal / durable-run | `text-open-world-creator-brief-synthesis` | Prohibido | `src/lib/open-world/creator-brief.ts` |
| `text-open-world.creator-artifact.modify` | `text-open-world.creator-artifact-edit.v1` | `authoring.text-open-world-creator-artifact-edit` | formal / durable-run | `text-open-world-creator-edit-patch` | Prohibido | `src/lib/open-world/creator-artifact-edit.ts` |
| `text-open-world.runtime.intent` | `prose.text-open-world-runtime-intent` | `runtime.text-open-world.intent` | formal / product-runtime | `storyforge.text-open-world.runtime-intent-candidate` | Prohibido | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.dialogue` | `prose.text-open-world-runtime-dialogue` | `runtime.text-open-world.dialogue` | formal / product-runtime | `storyforge.text-open-world.runtime-dialogue-candidate` | Prohibido | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.expression` | `prose.text-open-world-runtime-expression` | `runtime.text-open-world.expression` | formal / product-runtime | `storyforge.text-open-world.runtime-expression-candidate` | Prohibido | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.quest-packaging` | `prose.text-open-world-runtime-quest-packaging` | `runtime.text-open-world.quest-packaging` | formal / product-runtime | `storyforge.text-open-world.runtime-quest-packaging-candidate` | Prohibido | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.direction` | `prose.text-open-world-runtime-direction` | `runtime.text-open-world.direction` | formal / product-runtime | `storyforge.text-open-world.runtime-direction-candidate` | Prohibido | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.memory` | `prose.text-open-world-runtime-memory` | `runtime.text-open-world.memory` | formal / product-runtime | `storyforge.text-open-world.runtime-memory-candidate` | Prohibido | `src/lib/open-world/runtime-ai-execution.ts` |
| `import.document-chunk.parse` | `inspiration.document-import-parse` | `import.parse-chunk` | formal / durable-run | `document-import-chunk-candidate` | Prohibido | `src/lib/import/document-parse-durable.ts` |
| `import.reference-chunk.parse.private` | `inspiration.document-import-parse` | `import.parse-chunk` | formal / durable-run | `document-import-chunk-candidate` | Prohibido | `src/lib/import/document-parse-durable.ts` |

### Mundo abierto de texto: responsabilidades de las tres líneas de trabajo y límites de la intervención humana

Las responsabilidades principales de las tareas se generan a partir de `src/lib/open-world/responsibility-contract.ts`. La matriz de ese archivo determina el único propietario y los consumidores de cada artefacto compartido entre ámbitos de responsabilidad. Estos ámbitos no añaden agentes ni modifican los seis tipos originales de vías de planificación, los planes congelados o los permisos de los modelos.

| Área de responsabilidad | Tareas bajo responsabilidad principal (las tareas multimedia opcionales solo se ejecutan si se seleccionan en el plan congelado) |
|---|---|
| Producción de contenido del juego / `game-content` | `p0.source-lock`, `p1.source-curation`, `p2.experience-design`, `p3.story-architecture`, `p4.region-skeleton`, `p5.mainline`, `p6.significant-threads`, `p7.region-narrative-packs`, `p8.quest-skeletons`, `p8f.quest-finalize`, `p9.scene-scripts`, `v2.semantic-review` |
| Configuración del sistema del producto / `product-system` | `p2.gameplay-ruleset`, `p2.presentation-profile`, `p4.player-build`, `p8.catalog.progression`, `p8.catalog.encounters`, `p8.catalog.items-rewards`, `p8.catalog.crafting-economy`, `p8.catalog.npc-runtime`, `p8.catalog.map-interactions`, `p10.system-finalize`, `v1.deterministic-preflight`, `v2.balance-review`, `v3.runtime-package`, `qa.release` |
| Producción de recursos multimedia / `media` | `media.visual`, `media.audio` |

El estado de las tres líneas solo lee las evidencias formales del planificador y de los artefactos. V3 congela el hash de origen tras las comprobaciones existentes. El autor debe confirmar cada imagen de forma explícita; ni el modelo ni las estadísticas pueden firmar en su nombre. Las estadísticas de experiencia local solo leen los eventos de la rama actual y las intenciones candidatas verificadas, sin añadir llamadas al modelo, escrituras en tiempo de ejecución ni escrituras de vuelta en el mundo. Consulta el [plan de implementación para la conversión en producto](roadmap/TEXT-OPEN-WORLD-IMPLEMENTATION-PLAN.md).

---

Generado a partir del commit `ab41623f1`
