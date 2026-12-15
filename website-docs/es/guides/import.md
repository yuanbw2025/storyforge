<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="import-existing-fiction-and-references" class="project-doc-anchor" aria-hidden="true"></span><span id="importar-novelas-existentes-y-materiales-de-referencia" class="project-doc-anchor" aria-hidden="true"></span>Importar novelas existentes y materiales de referencia {#导入已有小说与参考资料}

## <span id="importar-con-la-ayuda-de-un-agente-local" class="project-doc-anchor" aria-hidden="true"></span>Importar con la ayuda de un agente local {#让本地agent协助导入}

Elige la autorización según el [tutorial de MCP](/es/guides/local-agent-mcp). En StoryForge, selecciona el archivo, comprueba la división en capítulos y los posibles duplicados y revisa las propuestas. Para convertir el texto original en una obra larga, crear una adaptación o restaurar una copia de seguridad completa, usa la función específica de cada operación. Tras una interrupción, consulta primero la operación original y decide si quieres continuar. Al terminar, revisa el primer y el último capítulo de la obra. La ampliación de la importación de textos originales completos que figura en el historial siguiente sigue en desarrollo por separado y aún no se ha integrado.

## <span id="procesamiento-del-texto-voluminoso-de-la-rama-principal-actual" class="project-doc-anchor" aria-hidden="true"></span>Procesamiento del texto voluminoso de la rama principal actual {#当前主干的大文本处理}

Las importaciones de texto plano ya no se bloquean preventivamente por cuotas de software obsoletas de 5 MiB, 512 MiB o 5.000.000 caracteres, ni se establecen capacidades de modelo desconocidas en una ventana de 4k por defecto. La fuente completa se conserva mediante lecturas de archivos acotadas. La planificación automática ya no fuerza la división solo en función de los metadatos de capacidad, aunque aún se puede seleccionar explícitamente la división manual. Las limitaciones reales de la memoria del dispositivo, el almacenamiento y los servicios de modelo aún pueden causar fallos.

Verificar primero el principio y el final del original, el alcance de la fuente y los errores de ejecución originales, y luego decidir si se restaura o se ajusta la entrada actual. Cancelar la preparación no inicia la llamada al modelo; los pasos completados con éxito no se reenvían al restaurar; las tareas antiguas continúan verificando su propio alcance congelado, y los resultados desconocidos no se reenvían automáticamente. Las fechas de abajo conservan el comportamiento de entonces; los desarrollos no fusionados de la nueva versión, como 'preparar el original completo como candidato', están en el [Registro de desarrollo](/es/updates/development-status) y no deben mezclarse con la entrada de importación actual.

## <span id="choose-between-two-import-routes-first" class="project-doc-anchor" aria-hidden="true"></span><span id="dos-vias-de-importacion-elige-la-adecuada-antes-de-empezar" class="project-doc-anchor" aria-hidden="true"></span>Dos vías de importación: elige la adecuada antes de empezar {#两条导入路线-先选对再操作}

### <span id="bring-in-your-own-prose-without-ai-extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="solo-quiero-anadir-mi-propio-manuscrito" class="project-doc-anchor" aria-hidden="true"></span>Solo quiero añadir mi propio manuscrito {#只想把自己的正文放进来}

1. Ve a «Narrativa larga → Importación de documentos», selecciona el archivo original o pega el texto original y espera a que termine la extracción local. Revisa primero el principio y el final, los títulos de los capítulos y la división del texto. Si la vista previa solo muestra el principio, no des por hecho que se ha truncado el original.
2. Selecciona «Importar el cuerpo del texto sin cambios como nueva obra de narrativa larga» y confirma tras comprobar el número de capítulos y de caracteres. Esta opción no usa IA para extraer elementos de la ambientación. Si no hay títulos, no inventa capítulos a partir de un número arbitrario de caracteres.
3. Si la obra de destino ya existe y quieres ampliarla, comprueba que sea la obra correcta y revisa si hay capítulos duplicados antes de confirmar «Añadir nuevos volúmenes y el cuerpo del texto al final». Esta opción conserva el contenido anterior. Volver a importar manualmente puede crear duplicados.
4. Vuelve a la biblioteca de narrativa larga y abre el resultado. Revisa el primer y el último capítulo y el espaciado entre párrafos, guarda una copia de seguridad completa y conserva una copia por separado del archivo original.

### <span id="extract-characters-settings-or-analyze-a-reference-with-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="cuando-necesitas-que-la-ia-extraiga-personajes-elementos-de-ambientacion-o-analisis-de-referencias" class="project-doc-anchor" aria-hidden="true"></span>Cuando necesitas que la IA extraiga personajes, elementos de ambientación o análisis de referencias {#需要-ai-提取人物、设定或参考分析}

1. Termina de extraer el texto original y comprueba el alcance. Configura un modelo disponible antes de elegir la finalidad del análisis.
2. Revisa la división automática o manual en bloques. Una vez iniciado el análisis, consulta el progreso y los resultados de cada bloque. No inicies varios análisis del mismo libro a la vez.
3. En la página de revisión de propuestas, comprueba la identidad de los personajes, la asignación a capítulos, las categorías de la enciclopedia y las entradas homónimas. Haz una selección explícita antes de confirmar; no des por establecidas en la obra todas las conjeturas.
4. Si algo falla, consulta el informe para distinguir los elementos sin procesar, los fallos confirmados y los resultados desconocidos. Reanuda la ejecución original mediante la opción permitida. Los originales se conservan en la sesión; la copia de seguridad JSON no los incluye, así que descárgalos y guárdalos por separado.

En el caso de PDF escaneados, tablas complejas y diseños con varias columnas, comprueba primero a mano el resultado de la extracción. Si no hay texto utilizable, no sustituyas el OCR por llamadas repetidas al modelo.


## <span id="confirming-and-recovering-import-parsing" class="project-doc-anchor" aria-hidden="true"></span><span id="confirmacion-y-recuperacion-del-analisis-de-importacion" class="project-doc-anchor" aria-hidden="true"></span>Confirmación y recuperación del análisis de importación {#导入解析的确认与恢复}

El análisis del documento genera primero una propuesta recuperable. Comprueba la obra de destino, el archivo original y el contenido antes de confirmar la adopción. Actualizar la página o abrir una tarea fallida recupera el intento original; continuar no envía automáticamente una nueva solicitud de pago. Si el archivo se ha sustituido o la fuente ha cambiado, vuelve a comprobarlos antes de continuar. El análisis de referencias no fusiona automáticamente los personajes existentes, y el texto original de las referencias se mantiene local y privado. Consulta [Análisis de referencias](/es/features/longform/references), basado en [#307](https://github.com/yuanbw2025/storyforge/pull/307) y [#386](https://github.com/yuanbw2025/storyforge/pull/386).


Primero decide qué quieres hacer con el material y luego elige por dónde empezar. Importar una copia de seguridad y pedirle a la IA que analice una novela son dos cosas distintas.

| Materiales y objetivos | Dónde acceder | ¿Puede llamarse a un modelo? |
| --- | --- | --- |
| Restaurar un proyecto de StoryForge | Importación de JSON en Copia de seguridad y restauración de datos | La importación de datos en sí no necesita IA |
| Convertir un texto existente en material para narrativa larga | Narrativa larga → Importar documentos | El análisis y la extracción de contenido pueden usar IA |
| Estudiar obras de referencia | Espacio de trabajo de Narrativa larga → Referencias y análisis del proyecto | El análisis con IA llama a un modelo |
| Adaptar una novela como material para un guion, un cómic o un cómic animado | Sección Obra de origen del producto correspondiente | La generación posterior de la adaptación llamará a un modelo |

## <span id="before-import" class="project-doc-anchor" aria-hidden="true"></span><span id="antes-de-importar" class="project-doc-anchor" aria-hidden="true"></span>Antes de importar {#导入前}

Guarda una copia de seguridad completa del proyecto actual. Confirma la obra y el mundo de destino y comprueba si el archivo contiene información privada, claves de API o contenido que no tienes derecho a usar.

Consulta el selector de archivos actual para saber qué formatos de documento se admiten. La importación de material de origen para un guion admite TXT, Markdown, DOCX y PDF. No des por hecho que se puede extraer el texto principal de un PDF escaneado como si fuera un archivo de texto.

## <span id="during-import" class="project-doc-anchor" aria-hidden="true"></span><span id="durante-la-importacion" class="project-doc-anchor" aria-hidden="true"></span>Durante la importación {#导入过程中}

Comprueba el texto extraído, la división en capítulos y la parte de la fuente seleccionada antes de iniciar los pasos que requieren IA. El análisis de materiales extensos puede realizarse por etapas. No inicies varias importaciones a la vez solo porque la espera se alargue.

Consulta el progreso de la importación, las propuestas y los informes. Antes de fusionar, comprueba qué personajes tienen el mismo nombre, qué capítulos están duplicados y adónde pertenece cada elemento. No confundas personajes por tener nombres parecidos.

## <span id="after-import" class="project-doc-anchor" aria-hidden="true"></span><span id="despues-de-la-importacion" class="project-doc-anchor" aria-hidden="true"></span>Después de la importación {#导入后}

Comprueba el principio y el final del texto principal, el orden de los capítulos, los personajes clave y los materiales estructurados generados. Los hechos extraídos por la IA pueden contener errores: lee las pruebas que los respaldan antes de confirmarlos.

Al adaptar una novela existente, conserva la fuente del texto original. No modifiques directamente el registro de origen solo para superar la comprobación de finalización de la adaptación.

## <span id="older-backups" class="project-doc-anchor" aria-hidden="true"></span><span id="aviso-sobre-copias-de-seguridad-antiguas" class="project-doc-anchor" aria-hidden="true"></span>Aviso sobre copias de seguridad antiguas {#旧备份提示}

La importación de copias de seguridad comprueba la versión y no acepta cualquier formato antiguo. Conserva la copia de seguridad y el entorno de ejecución originales, y lee las [notas de actualización y compatibilidad](/es/updates/compatibility). No cambies manualmente el número de versión del JSON para eludir la comprobación.

## <span id="when-some-analysis-chunks-fail" class="project-doc-anchor" aria-hidden="true"></span><span id="cuando-fallan-algunos-bloques-de-analisis" class="project-doc-anchor" aria-hidden="true"></span>Cuando fallan algunos bloques de análisis {#某些分析块失败时}

La opción «Reintentar los bloques fallidos» del informe vuelve a intentar las partes fallidas y continúa con los bloques aún no procesados. Los bloques que ya se procesaron correctamente no se vuelven a escribir. La reanudación explícita inicia una nueva serie limitada de intentos para los bloques fallidos que agotaron los suyos.

Solo se reintenta automáticamente si el servicio devuelve una respuesta 503 por saturación que indica expresamente que se puede reintentar. Cada bloque admite un máximo de 3 intentos en total. Si el JSON está incompleto, hay un problema de autorización o se desconoce el resultado, el procesamiento se detiene y conserva el estado de error. Consulta los registros y la configuración del modelo antes de decidir si quieres reintentar manualmente. No des por correcto todo el proceso si el análisis sintáctico solo produjo un resultado parcial.

## <span id="november-29-large-files-tables-and-original-chapters" class="project-doc-anchor" aria-hidden="true"></span><span id="_29-de-noviembre-archivos-grandes-tablas-e-incorporacion-del-texto-original-a-los-capitulos" class="project-doc-anchor" aria-hidden="true"></span>29 de noviembre: archivos grandes, tablas e incorporación del texto original a los capítulos {#_11月29日-大文件、表格与原文落章}

La importación de documentos ya admite archivos TXT y MD de hasta 512 MiB. El índice local se construye mediante ventanas de tamaño limitado y la interfaz solo muestra una vista previa del principio. La segmentación automática tiene en cuenta toda la capacidad de solicitud de la conexión actual. También puedes elegir explícitamente la segmentación manual. Cancelar la preparación no inicia ninguna solicitud de pago. Si cambias de archivo o decides pegar texto, los resultados de la extracción anterior no pueden sobrescribir la nueva entrada. Al reanudar, se comprueba que el archivo original, el alcance y la huella digital coincidan, sin volver a segmentar ni reenviar tareas de estado desconocido (#721/#724/#737).

El flujo de revisión de importaciones existente permite extraer de archivos XLSX sin macros las hojas de cálculo, las coordenadas, el estado de ocultación, las celdas combinadas, el texto original de las fórmulas y sus valores en caché, el sistema de fechas y las referencias a formatos numéricos. No se evalúan las fórmulas ni se siguen los enlaces externos. Se rechaza el archivo completo si está dañado o cifrado, si faltan resultados de fórmulas en caché o si contiene relaciones no válidas. Word ofrece una referencia estructural de solo lectura para cotejar encabezados, párrafos y tablas. Al cancelar una importación de PDF se libera la tarea sin entregar una parte del texto original. Las columnas múltiples, el orden de lectura, las imágenes y las maquetaciones complejas aún requieren revisión manual. Esto no habilita el OCR (#777/#800/#801).

En la página de documentos, selecciona «Importar el texto sin cambios como nueva obra de narrativa larga». Confirma el número de capítulos y de caracteres para crear los capítulos directamente, sin recurrir a la IA para extraer detalles de la ambientación. En la obra independiente de narrativa larga actual también puedes confirmar «Añadir un nuevo volumen y su texto» para conservar los capítulos y la ambientación existentes. Repetir una importación manual añade copias. Si el original no tiene encabezados, no se inventan capítulos a intervalos fijos de caracteres. Los caracteres de las líneas en blanco se conservan tal como aparecen en el original (#802/#846/#848).

En el informe puedes seleccionar «Descargar el archivo original». Cerrar el informe completado o empezar de nuevo solo vacía la caché de decodificación. Los originales permanecen en la sesión de origen y solo se eliminan conforme a su ciclo de vida cuando limpias de forma explícita la sesión o el espacio de trabajo. Las copias de seguridad JSON no incluyen copias de estos originales, así que conserva los archivos de origen por separado. Si falla la descarga, conserva el original y consulta el aviso, sin volver a importarlo para sobrescribirlo (#854).


## <span id="november-27-follow-up-check-duplicate-project-references" class="project-doc-anchor" aria-hidden="true"></span><span id="adicion-del-27-de-noviembre-comprobar-si-hay-duplicados-antes-de-importar-las-referencias-del-proyecto" class="project-doc-anchor" aria-hidden="true"></span>Adición del 27 de noviembre: comprobar si hay duplicados antes de importar las referencias del proyecto {#_11月27日追加-项目参考导入前核对重复}

Al pulsar «Importar referencia del proyecto», el sistema señala, antes de confirmar, las referencias de la obra actual que tienen el mismo nombre o la misma huella del archivo original. Revisa primero el material existente y elige después si quieres continuar con la importación o cancelarla. El aviso no fusiona, elimina ni sobrescribe nada automáticamente y tampoco llama a un modelo solo para detectar coincidencias. Si cambias de archivo o de obra de destino, una vista previa obsoleta no abrirá con retraso la ventana de confirmación.

Si falla la lectura de las referencias existentes, es posible que no aparezca ningún aviso, pero podrás confirmar de todos modos. La ausencia de avisos no demuestra que no haya duplicados. Este cambio solo añade la comprobación de referencias dentro de la obra; no incorpora OCR, compatibilidad con XLSX ni la posibilidad de incluir los originales en copias de seguridad portátiles. Basado en #689. Para los materiales completos y los servicios de capacidad desconocida, sigue las comprobaciones de [Configuración del modelo](/es/getting-started/model-config).


## <span id="november-25-text-layers-csv-grids-and-same-name-hints" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-de-noviembre-capa-de-texto-tablas-csv-y-avisos-de-nombres-duplicados" class="project-doc-anchor" aria-hidden="true"></span>25 de noviembre: capa de texto, tablas CSV y avisos de nombres duplicados {#_11月25日-文本层、csv-表格与同名提示}

Compruebe primero el estado de extracción tras la carga. Si no se reconoce texto copiable, se conservan el original y la sesión incompleta; no se realiza segmentación ni análisis de modelo. Opcionalmente, adjunte texto copiable o ingréselo manualmente. La versión actual no realiza OCR automático, ni esto habilita soporte XLSX adicional. CSV proporciona un resumen de tabla de solo lectura y una vista previa de las primeras diez filas basada en estructura de comas / comillas / saltos de línea; filas / columnas desalineadas o comillas erróneas generarán una advertencia pero no se corregirán por usted. Basado en #617/#619/#624.

Antes de iniciar la confirmación, se puede avisar de que ya hay capítulos con el mismo título. Comprueba los personajes con el mismo nombre en la página de revisión por bloques de los candidatos ya analizados. Los avisos sobre candidatos de la enciclopedia se limitan a la misma categoría y al mismo grupo de mundos. Si hay varios mundos, determina primero el grupo de destino. Si no se ha seleccionado un grupo o no se puede determinar, no supongas a cuál pertenece un elemento. Los avisos solo sirven para la comprobación. Se siguen aplicando las reglas originales de confirmación, cancelación, deduplicación y escritura; los avisos no provocan sobrescrituras ni eliminaciones silenciosas. Según #628/#633/#637/#644/#648.

La entrada para el análisis de documentos se organiza según la capacidad verificada de la conexión y la comprobación previa de la solicitud completa. Si se desconoce la capacidad, el antiguo valor de 100 000 sirve de referencia, no de límite universal. Las solicitudes que superen la capacidad real aún pueden rechazarse antes del envío; se conservan el texto original y el intervalo congelado. Basado en #625/#629.

## <span id="november-23-full-source-entry-extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="_23-de-noviembre-extraccion-de-entradas-a-partir-de-fuentes-completas" class="project-doc-anchor" aria-hidden="true"></span>23 de noviembre: extracción de entradas a partir de fuentes completas {#_11月23日-完整来源的词条提取}

La división del material de ambientación de narrativa larga en entradas se integra en tareas V2 que pueden reanudarse: envía primero el texto original completo y subdivídelo siguiendo los párrafos congelados solo si hay pruebas de un límite real de capacidad o de una salida incompleta. Una misma tarea raíz solo reúne material que se haya enviado efectivamente y cuya procedencia sea verificable. Los conflictos entre campos, el material de otras tareas o las procedencias falsificadas impiden continuar. Las entradas ya formalizadas no se sobrescriben automáticamente.

La propuesta, las modificaciones del autor y la respuesta original permanecen en la misma cadena de pruebas. Al actualizar la página se recupera la respuesta original ya pagada sin enviar otra solicitud. Las tareas nuevas y las solicitudes de plantillas antiguas aún no enviadas se verifican por separado. No se reenvían solicitudes antiguas de resultado desconocido ni se reescriben los originales. Si dos tareas en páginas distintas son mutuamente excluyentes, atiende primero la original; empieza una nueva solo después de abandonar expresamente la original. Referencia: #567.

La rama principal conserva íntegros los fragmentos, supuestos, fuentes y preguntas de revisión de los candidatos largos válidos, sin recortar el final por el antiguo límite numérico compartido. Se siguen comprobando rigurosamente la identidad, las referencias, blocking y la adopción explícita por parte del autor. Este cambio no implica que se hayan retirado los límites de cantidad y de texto de todos los productos independientes. Según #565/#573.

## <span id="november-21-complete-request-preflight" class="project-doc-anchor" aria-hidden="true"></span><span id="_21-de-noviembre-comprobacion-previa-de-la-solicitud-completa" class="project-doc-anchor" aria-hidden="true"></span>21 de noviembre: comprobación previa de la solicitud completa {#_11月21日-完整请求预检}

El análisis de documentos comprueba de antemano la capacidad necesaria a partir del prompt completo tal como se renderiza, el catálogo de categorías, el contexto existente y las opciones del proveedor, en lugar de comprobar solo la longitud del texto original. Si se rechaza el análisis, se conservan el texto original y el alcance de recuperación congelado. El nuevo planificador de alcance y las definiciones puramente contractuales para la raíz de las copias de seguridad del espacio de trabajo y la revisión de importaciones solo sientan las bases: no están conectados al componente de escritura de importaciones en producción ni ofrecen un nuevo punto de entrada para importar únicamente mundos. Según #538 y #562.

## <span id="november-19-original-chapters-and-extraction-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-de-noviembre-division-de-la-obra-original-en-capitulos-y-recuperacion-del-analisis" class="project-doc-anchor" aria-hidden="true"></span>19 de noviembre: división de la obra original en capítulos y recuperación del análisis {#_11月19日-原作分章与解析恢复}

Las nuevas importaciones de obras originales identifican los capítulos reales buscando encabezados línea por línea y conservan el prólogo y los intervalos de caracteres originales. Si no hay encabezados, el texto se sigue dividiendo en bloques contiguos, sin reescribir las obras existentes. Los límites siguen siendo de 5 MiB para los archivos TXT/MD y de 5.000.000 de caracteres UTF-16 para la obra original. Que la extracción o la división en capítulos se complete correctamente no significa que el modelo haya analizado toda la obra palabra por palabra. Referencia: #479.

La extracción estructurada de materiales determina primero la ruta real de la tarea y luego vincula los parámetros de estructura, la capacidad y la solicitud al mismo modelo. Se detiene ante un rechazo explícito. Si se interrumpe el flujo o se desconoce el resultado, conserva el estado y comprueba primero la tarea original, sin reenviar automáticamente la solicitud. El análisis temporal al convertir HTML en texto sin formato ya no provoca la carga de imágenes ni vídeos. No es un editor Markdown completo. Basado en #503/#496.
