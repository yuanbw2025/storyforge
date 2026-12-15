<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="using-fiction-prompts-in-storyforge" class="project-doc-anchor" aria-hidden="true"></span><span id="como-se-usan-los-prompts-para-novelas-en-storyforge" class="project-doc-anchor" aria-hidden="true"></span>Cómo se usan los prompts para novelas en StoryForge {#小说-prompt-在-storyforge-中的调用方式}
::: tip Origen de la migración
Esta página se convirtió a Markdown a partir de los prompts originales en formato Word, conservando en lo posible la estructura, la terminología, las tablas y los ejemplos. Estos prompts son recursos creativos y material de consulta sobre métodos de escritura, no las únicas plantillas que ejecuta el código actual de StoryForge. Para conocer el comportamiento real del producto, consulta el repositorio y la interfaz actuales.
:::




Esta guía explica cómo usar el sistema de prompts para novelas en el flujo de trabajo creativo de StoryForge. Cada etapa sigue el proceso «preparar el material → ejecutar el prompt → revisar los resultados → elegir qué incorporar», para evitar que una sola generación anule todas las decisiones creativas.

## <span id="_1-three-project-parameters" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-definir-tres-parametros-del-proyecto-antes-de-empezar" class="project-doc-anchor" aria-hidden="true"></span>1. Definir tres parámetros del proyecto antes de empezar {#一、开始前确定三个项目参数}

1.  **Modalidad de extensión**: narrativa larga, narrativa breve o narrativa de extensión breve a media.

2.  **Modalidad de entrega**: manuscrito completo, escritura por volúmenes o publicación continuada por entregas.

3.  **Compromiso con un género principal**: Elige un género principal y usa los demás como apoyo, sin cargar todas las reglas a la vez.

Estos tres parámetros determinan qué prompts se deben invocar después, cuánto contexto hay que preparar y qué reglas no deben incorporarse a la obra actual.

## <span id="_2-stages-and-workspaces" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-correspondencia-entre-etapas-y-espacios-de-trabajo" class="project-doc-anchor" aria-hidden="true"></span>2. Correspondencia entre etapas y espacios de trabajo {#二、阶段与工作区对应}

|                 |                                |                                |                                |
|-----------------|--------------------------------|--------------------------------|--------------------------------|
| **Etapa** | **Preparar en StoryForge** | **Resultados principales del prompt** | **Comprobar antes de adoptar** |
| P00 Encargo creativo | Idea del proyecto, extensión, género, temas excluidos | Documento del encargo creativo, cuestiones por decidir | ¿Expresa con precisión los objetivos del autor? |
| P01 Organización de la inspiración | Notas de inspiración, materiales de referencia, imágenes y fragmentos | Fichas de ideas originales, vías para combinar las ideas | ¿Se conservan los mecanismos y se eliminan los rasgos distintivos de las fuentes? |
| P02 Posicionamiento de la obra | Género, público objetivo, experiencia deseada | Promesa al lector, mecanismos de diferenciación | ¿La promesa es concreta y puede cumplirse? |
| P03 Núcleo de la historia | Conceptos candidatos, ideas de personajes y del mundo | Conflicto central, premisa narrativa, pregunta temática | ¿Puede seguir generando decisiones y consecuencias? |
| P04 Documentación para la escritura | Preguntas de investigación, reglas del mundo, requisitos factuales | Límites factuales, condiciones aprovechables, efectos en la trama | ¿Se distinguen los hechos establecidos de las hipótesis creativas? |
| P05 Construcción del mundo | Núcleo de la historia, geografía, instituciones, reglas de las capacidades | Cadenas de causa y efecto en el mundo, detalles de la vida cotidiana, restricciones | ¿La ambientación influye realmente en las decisiones de los personajes? |
| P06 Sistema de personajes | Núcleo de la historia, presiones del mundo, borradores de personajes | Motivaciones, relaciones, arcos y estados de los personajes en cada etapa | ¿La conducta de los personajes respalda su caracterización? |
| P07 Motor de la trama | Objetivos de los personajes, condiciones del conflicto, líneas argumentales | Escalera de escalada, matriz de información, choques entre líneas argumentales | ¿La escalada surge de las decisiones y no de las coincidencias? |
| P08 Estructura del libro completo | Núcleo de la historia, arcos de los personajes, orientación del desenlace | Giros a lo largo del libro, clímax y recorrido hacia el cumplimiento de las expectativas | ¿La estructura está al servicio de esta historia concreta? |
| P09 Planificación por extensión | Estructura del libro completo, modalidad de entrega | Esquemas por volumen para narrativa larga, condensación para narrativa breve o plan de publicación por entregas | ¿Se activan solo las reglas de la extensión correspondiente? |
| P10 Planificación de capítulos y escenas | Función del capítulo, estados de los personajes, anticipaciones y emociones | Objetivos de los capítulos, fichas de escena, títulos de capítulos | ¿Cada escena produce un cambio claro? |
| P11 Redacción del texto | Esquema del capítulo, esquema detallado, información de continuidad y estilo | Primer capítulo, continuación, diálogos, acciones y narración | ¿La redacción respeta los hechos establecidos en el texto y los estados de los personajes? |
| P12 Mantenimiento de la continuidad | Texto del capítulo y hechos ya establecidos | Resumen, traspaso, cambios de estado, cronología | ¿Cada cambio está respaldado por el texto? |
| P13 Revisión estructural | Esquema de todo el libro, resúmenes, texto y hechos | Diagnóstico estructural, prioridades y plan de reestructuración | ¿Se confirman los problemas antes de reescribir? |
| P14 Revisión del lenguaje | Texto seleccionado, objetivos de revisión, reglas de estilo | Reescritura de escenas, diálogos, punto de vista y ritmo | ¿Los cambios exceden el alcance permitido? |
| P15 Validación con lectores | Primer capítulo, fragmentos, promesa de género | Evolución de la comprensión, diferencias respecto a las expectativas y riesgos de lectura | ¿Las valoraciones simuladas se tratan como riesgos y no como hechos? |
| P16 Presentación y entrega | Núcleo de la historia, esquema y resúmenes de capítulos | Título del libro, descripción breve, sinopsis, etiquetas | ¿La presentación hace una promesa fiel a la obra y limita las revelaciones? |
| P17 Gestión de prompts | Prompts, entradas y salidas, borradores adoptados y comentarios | Análisis de ejecuciones, comparación de versiones y pruebas | ¿La actualización de versión está respaldada por varios tipos de ejemplos? |

## <span id="_3-minimum-prose-context" class="project-doc-anchor" aria-hidden="true"></span><span id="iii-paquete-minimo-de-informacion-para-redactar-el-texto-principal" class="project-doc-anchor" aria-hidden="true"></span>III. Paquete mínimo de información para redactar el texto principal {#三、正文写作需要的最小信息包}

Al generar el texto del capítulo, prepara primero el contenido directamente relacionado con este capítulo:

1.  Objetivos y esquema detallado de este capítulo.

2.  Contrasta el final del capítulo anterior y la transición entre capítulos con el plan del capítulo anterior.

3.  Resúmenes de los capítulos recientes y fragmentos de partes distantes del manuscrito relacionados con este capítulo.

4.  Personajes que aparecen, relaciones, estado actual y hechos confirmados.

5.  Reglas del mundo, lugares, objetos y límites de las capacidades pertinentes para este capítulo.

6.  Pistas anticipatorias e hilos narrativos que deben desarrollarse o que no conviene resolver antes de tiempo.

7.  Ubicación temporal, orden de las acciones y posesión de los objetos importantes.

8.  Los requisitos de estilo de escritura del autor y los ejemplos necesarios de cómo hablan los personajes.

Si hay demasiada información, ordénala según su relevancia para el capítulo actual, el grado de certeza de los hechos y las consecuencias de equivocarse. No te limites a conservar el texto más reciente ni incluyas toda la obra indiscriminadamente en una sola llamada.

## <span id="_4-four-prompt-types" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-como-tratar-los-cuatro-tipos-de-prompts" class="project-doc-anchor" aria-hidden="true"></span>4. Cómo tratar los cuatro tipos de prompts {#四、四类-prompt-的处理方式}

### <span id="generation" class="project-doc-anchor" aria-hidden="true"></span><span id="tipo-generativo" class="project-doc-anchor" aria-hidden="true"></span>Tipo generativo {#生成型}

Primero se generan propuestas y luego se comprueban su estructura, los hechos y el formato. El autor decide cuáles aceptar. Se aplica al núcleo de la historia, la construcción del mundo, los personajes, el esquema y el texto narrativo.

### <span id="extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="tipo-extractivo" class="project-doc-anchor" aria-hidden="true"></span>Tipo extractivo {#抽取型}

Exige que cada resultado pueda cotejarse con pruebas en el texto principal y enumera las contradicciones por separado. Se aplica a resúmenes de capítulos, estados de personajes, objetos, cronologías e indicios que anticipan sucesos.

### <span id="diagnosis" class="project-doc-anchor" aria-hidden="true"></span><span id="tipo-diagnostico" class="project-doc-anchor" aria-hidden="true"></span>Tipo diagnóstico {#诊断型}

De forma predeterminada, el resultado solo recoge los problemas, las pruebas, su impacto y las posibles correcciones. No modifica directamente los hechos de la historia. Es adecuado para la revisión estructural, las comprobaciones de continuidad y la validación por parte de los lectores.

### <span id="revision" class="project-doc-anchor" aria-hidden="true"></span><span id="tipo-de-revision" class="project-doc-anchor" aria-hidden="true"></span>Tipo de revisión {#修订型}

Conserva el borrador original, define los objetivos de la revisión y el alcance de los cambios permitidos, y compara las versiones anterior y posterior antes de confirmar que los cambios se incorporen al texto. Adecuado para reestructuraciones generales, reescritura de escenas y revisiones de estilo y lenguaje.

## <span id="_5-recommended-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-secuencia-de-llamadas-recomendada" class="project-doc-anchor" aria-hidden="true"></span>5. Secuencia de llamadas recomendada {#五、推荐调用路线}

### <span id="new-longform" class="project-doc-anchor" aria-hidden="true"></span><span id="crear-un-proyecto-de-narrativa-larga" class="project-doc-anchor" aria-hidden="true"></span>Crear un proyecto de narrativa larga {#新建长篇}

P00 → P02 → P03 → P05/P06/P07 en bucle → P08 → P09L → P10/P11/P12 en bucle → P13/P14/P15 → P16

### <span id="serial-longform" class="project-doc-anchor" aria-hidden="true"></span><span id="narrativa-larga-por-entregas" class="project-doc-anchor" aria-hidden="true"></span>Narrativa larga por entregas {#连载长篇}

Activa P09R en el flujo de narrativa larga. Los parámetros de publicación por entregas solo afectan a las recompensas para el lector, los puntos de corte y el ritmo de producción. No prevalecen sobre la lógica de los personajes, las reglas del mundo ni los hechos establecidos en el texto principal.

### <span id="short-fiction" class="project-doc-anchor" aria-hidden="true"></span><span id="narrativa-breve" class="project-doc-anchor" aria-hidden="true"></span>Narrativa breve {#短篇}

P00 → P01/P03 → P09S → P10 (versión reducida) → P11 → P14/P15 → P16

### <span id="existing-prose-revision" class="project-doc-anchor" aria-hidden="true"></span><span id="revision-del-texto-existente" class="project-doc-anchor" aria-hidden="true"></span>Revisión del texto existente {#已有正文修订}

P13 Diagnóstico global → P12 Auditoría de continuidad → P14 Revisión selectiva → P15 Validación mediante lectura → P16 Preparación del paquete final

## <span id="_6-adoption-principles" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-principios-para-la-aceptacion-de-resultados" class="project-doc-anchor" aria-hidden="true"></span>6. Principios para la aceptación de resultados {#六、结果采纳原则}

1.  Los hechos confirmados en el texto principal tienen prioridad sobre los planes anteriores y las convenciones del género.

2.  Las decisiones explícitas del autor tienen prioridad sobre las propuestas de la IA.

3.  Confirma los resultados estructurados por separado para cada objetivo, como los personajes, las relaciones, las pistas anticipatorias o la cronología, en vez de usar un único bloque de texto libre para modificar varias áreas a la vez.

4.  Los elementos contradictorios, ausentes o inciertos se revisan primero; no se completan automáticamente como si fueran hechos.

5.  Conserva las versiones originales del texto principal y de los elementos clave de la ambientación antes de incorporar los cambios, para poder comparar las versiones y revertirlos.

6.  En las obras con varios mundos, líneas temporales o puntos de vista, debes comprobar que el resultado corresponda al mundo, al periodo y al conjunto de personajes correctos.

## <span id="_7-common-mistakes" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-errores-comunes" class="project-doc-anchor" aria-hidden="true"></span>7. Errores comunes {#七、常见错误}

- Generar directamente capítulos por lotes antes de que se estabilice el núcleo de la historia.

- Meter indiscriminadamente todo el material sobre el mundo, los personajes y la historia en cada llamada para generar el texto del manuscrito.

- Ejecutar simultáneamente varias tareas que modifiquen el mismo personaje o capítulo.

- Incorpora directamente al proyecto las recomendaciones del diagnóstico como si fueran hechos.

- Las reglas de narrativa larga, narrativa breve y narrativa por entregas están activadas al mismo tiempo.

- Comprobar únicamente si el texto está bien redactado, sin revisar la causalidad, la continuidad ni a qué registros pertenecen los campos.

- No actualizar el estado de los personajes, la cronología y los planes posteriores tras revisar el texto principal.

## <span id="_8-completion-standard" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-criterios-de-finalizacion" class="project-doc-anchor" aria-hidden="true"></span>8. Criterios de finalización {#八、完成标准}

Una llamada a un prompt solo se considera completa cuando el alcance de la entrada está claro, el formato de salida está completo, no se han modificado hechos sin autorización, los conflictos están señalados, el resultado pertenece al ámbito correcto del proyecto, el autor ha decidido si aceptarlo o descartarlo y se ha actualizado en consonancia la información de la que depende el trabajo posterior.
