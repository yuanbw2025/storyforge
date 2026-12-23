<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="ai-generation-candidate-confirmation-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="generacion-con-ia-confirmacion-de-propuestas-y-recuperacion-tras-fallos" class="project-doc-anchor" aria-hidden="true"></span>Generación con IA, confirmación de propuestas y recuperación tras fallos {#ai-生成、候选确认与失败恢复}

## <span id="cuando-un-agente-local-inicia-una-tarea-mediante-mcp" class="project-doc-anchor" aria-hidden="true"></span>Cuando un agente local inicia una tarea mediante MCP {#本地mcp-agent发起任务时}

Cuando el cliente solicita una operación, StoryForge sigue comprobando la identidad de la obra, las fuentes o revisiones y los permisos. La generación, el uso compartido de la respuesta original, la modificación y aceptación de propuestas y la publicación conservan la revisión en la interfaz nativa. Tras confirmar en la ventana, consulta el estado de la misma operación y vuelve a abrir el contenido guardado. Si desconoces el resultado, conserva el ID de la operación y comprueba primero el recibo original. No vuelvas a generar automáticamente. Consulta la [guía paso a paso](/es/guides/local-agent-mcp).

## <span id="revisar-una-tarea-anterior-al-cambiar-de-idioma" class="project-doc-anchor" aria-hidden="true"></span>Revisar una tarea anterior al cambiar de idioma {#切换语言后确认旧任务是否已保存}

Abre la obra y la tarea originales, comprueba el capítulo o el nombre del personaje y lee el comprobante de aceptación. Los avisos estándar pueden seguir el idioma de la interfaz. Los textos del autor, las respuestas originales y los diagnósticos antiguos pueden conservar su idioma. Tras aplicar un cambio de estado, abre de nuevo el personaje y comprueba sus campos. Si solo ves una propuesta, revisa si se ha guardado. Si el comprobante y el contenido guardado difieren, conserva ambos e informa de la discrepancia sin repetir la operación.

## <span id="track-one-concrete-operation-through-its-states" class="project-doc-anchor" aria-hidden="true"></span><span id="comprueba-en-que-paso-estas-realizando-una-operacion-real" class="project-doc-anchor" aria-hidden="true"></span>Comprueba en qué paso estás realizando una operación real {#对照一次真实操作检查自己走到了哪一步}

Por ejemplo, para «modificar solo los diálogos del capítulo 1 sin cambiar los acontecimientos», guarda primero el borrador original y selecciona el capítulo correcto. Especifica los personajes, los pasajes de diálogo afectados y los hechos que no deben cambiar; después inicia la generación. El resultado es inicialmente una propuesta. En el panel de propuestas, comprueba el alcance de los cambios, corrige las frases problemáticas y espera al mensaje «Propuesta guardada localmente · Aún no aceptada». Después, acepta expresamente la propuesta. Por último, vuelve al manuscrito y comprueba que el capítulo modificado sea efectivamente el primero. Conserva las copias de seguridad que necesites.

| Estado mostrado | Qué confirma | Qué hacer ahora |
| --- | --- | --- |
| En ejecución o recibiendo texto | La solicitud se está procesando y aún no ha terminado | Espera o detén la operación de forma explícita; no inicies una copia de la misma tarea |
| Candidato sin guardar o guardado en curso | Todavía no se garantiza la recuperación después de actualizar | Permanece en la página hasta que se indique el resultado efectivo del guardado |
| Candidato guardado pero aún no adoptado | El resultado provisional se puede recuperar | Revísalo, modifícalo o recházalo |
| A la espera de confirmación del autor | Hace falta tu decisión | Comprueba el alcance de los cambios antes de confirmar |
| Adoptado | La decisión ya se ha aplicado | Vuelve al campo de destino para comprobar el resultado definitivo |
| Fallo, resultado desconocido o caducidad | No sigas como si la ejecución hubiera tenido éxito | Consulta la fase, la respuesta original y el motivo, y elige una acción de recuperación permitida |

Restaurar la respuesta original guardada no equivale a generarla de nuevo. «Continuar» también puede significar que se ejecutarán pasos posteriores del modelo que aún están pendientes. Lee bien la descripción de la tarea antes de hacer clic. Solo una acción que restaure explícitamente una respuesta existente evita generar una nueva solicitud. Si hay dudas sobre la autenticación, el saldo, los permisos o el resultado, resuelve primero el problema original en vez de insistir con más intentos.


## <span id="a-normal-generation-cycle" class="project-doc-anchor" aria-hidden="true"></span><span id="como-transcurre-normalmente-una-generacion" class="project-doc-anchor" aria-hidden="true"></span>Cómo transcurre normalmente una generación {#一次生成的正常过程}

1. Selecciona la obra, el capítulo o la escena correspondiente y aclara qué quieres hacer esta vez.
2. Revisa los datos de entrada, los materiales existentes, el modelo y los parámetros de la tarea.
3. Inicia la generación y espera un resultado o un mensaje de error claro.
4. Lee la propuesta y comprueba los hechos y el alcance. Puedes editarla, rechazarla o aceptarla explícitamente de una forma permitida.
5. Comprueba si se ha incorporado el contenido definitivo y atiende las consecuencias.

El flujo estándar conserva registros de ejecución y referencias de versión para ayudar a explicar los fallos y la recuperación. Las opciones de recuperación varían según el punto de entrada; sigue las indicaciones de la página actual.

## <span id="candidate-states" class="project-doc-anchor" aria-hidden="true"></span><span id="como-interpretar-los-estados-de-las-propuestas" class="project-doc-anchor" aria-hidden="true"></span>Cómo interpretar los estados de las propuestas {#候选状态怎样理解}

| Indicación | Acción recomendada |
| --- | --- |
| Se puede adoptar | Lee el contenido de todos modos para comprobar que coincide con tu intención |
| Utilizable con advertencias | Revisa las advertencias y edita o acepta el contenido según lo permita la interfaz |
| Requiere corrección manual | Conserva el texto utilizable y corrige los problemas concretos |
| Bloqueado o con versión obsoleta | Resuelve primero los problemas de origen, alcance, permisos o versión |

Que el modelo devuelva el texto completo no significa que se cumplan las condiciones de guardado. Si se modificó el texto original mientras la propuesta estaba pendiente, es posible que ya no puedas aceptarla.

## <span id="after-a-failure" class="project-doc-anchor" aria-hidden="true"></span><span id="que-hacer-primero-si-falla" class="project-doc-anchor" aria-hidden="true"></span>Qué hacer primero si falla {#失败后先做什么}

Conserva el resultado actual y comprueba en qué fase se produjo el fallo y cuál fue su causa antes de decidir si reanudar o volver a intentarlo. Evita pulsar repetidamente para reenviar la solicitud si hay problemas de saldo, autenticación o permisos, o si se desconoce el resultado de la solicitud de red.

Si la página permite reanudar la misma ejecución, comprueba primero si ya hay resultados y elementos pendientes de confirmación. No des por hecho que volver a ejecutar todo el flujo equivale a reanudarlo.

## <span id="wait-for-candidate-persistence-and-preserve-recovery-input" class="project-doc-anchor" aria-hidden="true"></span><span id="esperar-a-que-se-guarde-la-propuesta-y-mantener-disponibles-los-datos-para-reanudar" class="project-doc-anchor" aria-hidden="true"></span>Esperar a que se guarde la propuesta y mantener disponibles los datos para reanudar {#等待候选保存与保留恢复输入}

Cuando termine de mostrarse el resultado, aún se validará el esquema detallado de la escena de narrativa larga y se guardará como propuesta recuperable. Si aparece un aviso de que se está guardando, espera a que estén disponibles las acciones de revisión antes de editar, aceptar o ignorar la propuesta. No vuelvas a iniciar la generación.

Si falla la producción de un producto interactivo y la página ofrece un campo para revisar la tarea, puedes leer el motivo del fallo antes de introducir la revisión. La primera carga asíncrona del progreso ya no borra la revisión que hayas introducido. El texto aún puede restablecerse si cambias de tarea de producción o si cambia la versión del control de ejecución. Esta protección no restaura automáticamente el texto sin enviar al recargar la página. Antes de salir, envía la revisión mediante la opción de la interfaz o guarda una copia del borrador por tu cuenta.

## <span id="effective-instructions" class="project-doc-anchor" aria-hidden="true"></span><span id="como-redactar-requisitos-eficaces" class="project-doc-anchor" aria-hidden="true"></span>Cómo redactar requisitos eficaces {#怎样写有效要求}

Indica el objetivo, el alcance, lo que debe conservarse, lo que puede cambiarse y el formato del resultado. Por ejemplo, «Pule solo este fragmento de diálogo y conserva las decisiones de los personajes y el orden de los acontecimientos» es más fácil de comprobar que «Optimiza todo el texto».

La [biblioteca de prompts](/es/prompts/) ofrece métodos de referencia. Los prompts externos no reciben automáticamente permiso para leer todo el proyecto ni para guardar cambios en su contenido canónico.

## <span id="literary-quality-still-needs-the-author" class="project-doc-anchor" aria-hidden="true"></span><span id="la-calidad-literaria-sigue-dependiendo-del-criterio-del-autor" class="project-doc-anchor" aria-hidden="true"></span>La calidad literaria sigue dependiendo del criterio del autor {#文学质量仍需作者判断}

Las comprobaciones de reglas y estructura pueden detectar algunos problemas, pero no garantizan que las motivaciones de los personajes, las relaciones de causa y efecto, el tono o el efecto literario sean los adecuados. Prueba primero el modelo con tareas pequeñas antes de ampliar la carga de trabajo.

Sigue leyendo: [Control de costes](/es/guides/token-cost) · [Solución de problemas](/es/guides/troubleshooting).

## <span id="november-29-distinguish-saved-candidates-from-formal-adoption" class="project-doc-anchor" aria-hidden="true"></span><span id="_29-de-noviembre-confirmaciones-separadas-para-el-guardado-de-la-propuesta-y-su-adopcion-formal" class="project-doc-anchor" aria-hidden="true"></span>29 de noviembre: confirmaciones separadas para el guardado de la propuesta y su adopción formal {#_11月29日-候选已保存与正式采纳分别确认}

El copiloto, la ambientación del mundo, el núcleo de la historia, los personajes y las propuestas especializadas muestran ahora el estado según los registros reales: «Sin guardar», «Guardando», «Error» o «Propuesta guardada en el dispositivo · Aún sin adoptar». El modo de lectura no acredita que se haya confirmado una escritura. Los cambios en el código fuente esperan a que se guarde realmente la propuesta; la decisión se toma una vez terminada la composición con el método de entrada. Al pulsar Adoptar o Rechazar, se conserva el elemento sobre el que se hizo clic y se sigue el flujo de decisión original. La reparación del JSON de las propuestas de mundo sigue pasando por la cola original y no omite la validación de campos (#702/#715/#730/#755/#764).

Si el resultado es desconocido, recupera primero la tarea original. No hagas otra llamada solo para volver a leer el resultado. Comprueba por separado la capacidad conocida del servicio, el uso real y el comprobante congelado. Corregir una cuota de pruebas anterior no significa que haya mejorado la calidad del modelo. Si cambia la fuente, el ámbito o el estado anterior de un campo, conserva la propuesta y acéptala solo después de volver a comprobarla.


## <span id="november-25-complete-transport-and-bounded-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-de-noviembre-transferencia-completa-y-recuperacion-acotada" class="project-doc-anchor" aria-hidden="true"></span>25 de noviembre: transferencia completa y recuperación acotada {#_11月25日-完整传输与有界恢复}

Los puentes para escritorio y Android que admiten la nueva comprobación de capacidades pueden ensamblar internamente las solicitudes grandes, pero el modelo sigue recibiendo un único POST completo. Los puentes antiguos usan la ruta original y no tratan la segmentación como autorización para enviar varias solicitudes. La cancelación, los fragmentos incompletos o un hash que no coincide impiden el envío. Los límites reales de la red, el dispositivo o el servicio aún pueden causar fallos. Si se desconoce el resultado, comprueba primero la tarea y la respuesta original en lugar de volver a hacer clic. Aquí se describe la implementación que ya se ha integrado. El rendimiento de las solicitudes grandes en dispositivos físicos y servicios reales aún requiere pruebas de aceptación específicas. Según #618.
