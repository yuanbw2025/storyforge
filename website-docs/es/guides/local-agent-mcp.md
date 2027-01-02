<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="conectar-un-agente-local-a-storyforge-para-controlar-la-aplicacion" class="project-doc-anchor" aria-hidden="true"></span>Conectar un agente local a StoryForge para controlar la aplicación {#用本地agent连接并操作storyforge}

Esta guía explica cómo usar Codex, un IDE u otro cliente MCP para operar en la ventana de StoryForge que ya tienes abierta. Empieza con una consulta de solo lectura y concede después los permisos de edición, generación, importación y exportación de forma gradual. Si ejecutas StoryForge desde el código fuente, comprueba que incluya [#991](https://github.com/yuanbw2025/storyforge/pull/991) y [#994](https://github.com/yuanbw2025/storyforge/pull/994). Para saber qué funciones incluye cada paquete de instalación, consulta [Compatibilidad de versiones](/es/updates/compatibility).

## <span id="antes-de-empezar" class="project-doc-anchor" aria-hidden="true"></span>Antes de empezar {#开始前准备}

1. Inicia StoryForge en tu equipo siguiendo la [guía de instalación](/es/getting-started/install). Conserva la dirección habitual del navegador y la misma carpeta de datos. Si han cambiado las dependencias del código fuente, ejecuta primero `npm ci` y luego `npm run dev`.
2. Guarda los cambios en curso y exporta una [copia de seguridad completa](/es/guides/backup-restore). Prepara una obra de prueba propia para familiarizarte con las operaciones.
3. Configura en el mismo equipo un cliente compatible con MCP. El cliente interpreta tu objetivo e invoca las herramientas. Las obras se guardan en su espacio de trabajo original de StoryForge. Para crear contenido con IA se sigue usando la conexión al modelo configurada en StoryForge.
4. Abre «Ajustes generales → StoryForge MCP». En los ajustes de la página de inicio puedes autorizar la consulta de la lista de obras, la creación, la importación y la gestión de los ajustes locales. Para leer o modificar una obra existente, entra primero en su espacio de trabajo y abre los ajustes generales desde allí.

![Pantalla de ajustes de la aplicación. Selecciona primero los permisos necesarios para esta sesión.](/images/tutorials/es/mcp/authorization.png)

Las capturas muestran los botones de autorización de StoryForge en un navegador aislado. No se abrieron conexiones, no se llamó a ningún modelo y no se usaron datos de autor.

## <span id="primera-conexion-y-consulta-de-la-lista-de-obras" class="project-doc-anchor" aria-hidden="true"></span>Primera conexión y consulta de la lista de obras {#第一次连接-先列出作品}

1. Haz clic en **Autorizar la consulta de la lista de obras locales**. La interfaz indica que el acceso está autorizado y muestra los botones para copiar la configuración y la opción «Revocar conexión».
2. Elige el botón correspondiente a tu cliente.

| Cliente | Qué copiar y dónde pegarlo |
| --- | --- |
| Codex | Haz clic en «Copiar configuración de Codex» y añade la entrada generada a tu archivo `~/.codex/config.toml` sin borrar el contenido existente. Consulta el formato actual en la [documentación oficial de MCP para Codex](https://developers.openai.com/codex/mcp/). |
| Conexión MCP del editor de VS Code | Haz clic en «Copiar configuración de VS Code», abre `MCP: Open User Configuration` desde la paleta de comandos y añade la entrada a esa configuración de usuario. Consulta las [instrucciones de configuración](https://code.visualstudio.com/docs/agents/reference/mcp-configuration). |
| Copilot Global | Usa «Copiar configuración de Copilot Global» y en tu archivo personal `mcp-config.json` de Copilot, añade la entrada en `mcpServers.storyforge`. El archivo `mcp.json` de configuración de usuario del editor es independiente. |
| Otros clientes MCP locales | Usa «Copiar JSON de MCP» y guarda el comando stdio, los argumentos y las variables de entorno generados en el formato de configuración de usuario del cliente. |

3. La configuración contiene credenciales de acceso local. Guárdala solo en los ajustes de usuario de tu cliente. No la incluyas en repositorios Git, comentarios públicos ni capturas de pantalla. No sustituyas las direcciones, rutas y credenciales generadas en tu equipo por las de otra persona.
4. Vuelve a cargar la conexión según las instrucciones del cliente. En Codex CLI, usa `codex mcp list` para consultar los servidores registrados y `/mcp` en la sesión de terminal para comprobar el estado de la conexión. **Aunque el cliente ya muestre el servidor, realiza la consulta siguiente.**
5. Mantén abierta la ventana de StoryForge en la que concediste el acceso y envía la siguiente petición al agente.

> Usa StoryForge MCP para enumerar las obras locales a las que he autorizado el acceso. Indica el nombre, el tipo y el identificador de cada una. Por ahora, no leas el texto de las obras, no crees, modifiques ni elimines nada y no invoques ningún modelo.

6. Compara los resultados con la biblioteca de StoryForge. Distingue las obras con el mismo nombre por su identificador. Poder enumerarlas no implica tener permiso para leer o editar su texto.

## <span id="abrir-una-obra-y-autorizar-el-acceso" class="project-doc-anchor" aria-hidden="true"></span>Abrir una obra y autorizar el acceso {#进入具体作品并授权}

Entra en el espacio de trabajo correspondiente y elige los permisos adecuados en sus ajustes. Si cambias los permisos, usa la nueva configuración generada para el cliente. No deduzcas los permisos actuales a partir de los anteriores.

| Objetivo | Autorización que debes elegir y comprobaciones posteriores |
| --- | --- |
| Consultar obras existentes, capítulos o datos del mundo | «Autorizar la lectura del espacio de trabajo actual». Es posible que debas confirmar en la ventana cada solicitud para compartir textos originales, prompts, respuestas originales del modelo o archivos adjuntos. |
| Editar, generar, revisar o adoptar una propuesta | «Autorizar operaciones en el espacio de trabajo actual». Comprueba en cada diálogo de confirmación de la aplicación el destino, el valor original, la propuesta y la revisión. |
| Crear una copia a partir de un original o de una copia de seguridad | «Autorizar la importación en un nuevo espacio de trabajo». El autor selecciona el archivo o la carpeta en StoryForge y revisa la vista previa. |
| Crear un espacio de trabajo | «Autorizar la creación de un nuevo espacio de trabajo». Comprueba el producto, el nombre y el origen antes de confirmar. |
| Eliminar un espacio de trabajo o las obras que contiene | Selecciona por separado «Autorizar la eliminación del espacio de trabajo actual o de las obras que contiene». Revisa en la vista previa lo que se eliminará y conserva una copia de seguridad. |
| Cambiar los ajustes del modelo, la apariencia, los prompts, el taller, la cuenta, la comunidad o el uso | Selecciona el permiso local de esa categoría en la página correspondiente. El permiso de lectura del proyecto no da acceso a estos ajustes. |

Puedes trabajar en tus propias novelas, relatos cortos, proyectos por nodos, mundos independientes, guiones, cómics, cómics animados y obras interactivas. Las obras terminadas que se instalan con el programa se excluyen mediante los identificadores reservados de sus espacios de trabajo. Para las obras del mismo tipo que crees tú, sigue el proceso habitual de cada producto. La transferencia del mundo, la producción, la confirmación de cada imagen y la publicación mantienen sus respectivas fuentes, autorizaciones y comprobaciones de calidad.

## <span id="consultar-un-capitulo-y-su-texto-en-modo-de-solo-lectura" class="project-doc-anchor" aria-hidden="true"></span>Consultar un capítulo y su texto en modo de solo lectura {#一次只读操作-查某章与正文}

1. Abre tu obra de narrativa larga, entra en los ajustes del espacio de trabajo y autoriza la lectura. Actualiza la configuración del cliente.
2. Pide al agente que localice el ID de la obra y la lista de capítulos. Después, indica el capítulo exacto. Si hay títulos idénticos o varias ramas, no basta con decir «la primera obra» o «el capítulo más reciente».
3. Cuando solicites el texto del capítulo o la respuesta original del modelo, revisa en el cuadro de confirmación de StoryForge qué originales se compartirán y en qué medida. Puedes rechazar la solicitud si prefieres no compartirlos.
4. Comprueba el principio y el final del texto leído por el agente, así como el ID y la versión del capítulo. Si la herramienta solo devuelve un resumen, un estado o un archivo adjunto con fecha de caducidad, continúa la lectura como indique la herramienta. No des por hecho que ya tienes el texto original completo.

Ejemplo

> Lee el capítulo «Navegación nocturna» de la obra a la que te he dado acceso. Comprueba primero los ID de la obra y del capítulo. Después, pídeme en StoryForge que confirme que quiero compartir el texto. Analiza únicamente la cronología de este capítulo. Enumera los problemas y cita la frase original que corresponde a cada uno. No reescribas el texto, no adoptes propuestas ni crees tareas nuevas.

## <span id="crear-revisar-y-adoptar-una-propuesta-y-comprobar-el-resultado-guardado" class="project-doc-anchor" aria-hidden="true"></span>Crear, revisar y adoptar una propuesta y comprobar el resultado guardado {#一次创作操作-候选、修改、采纳和读回}

1. En el espacio de trabajo de destino, selecciona «Autorizar operaciones en el espacio de trabajo actual» y usa la configuración correspondiente.
2. Indica al agente el objetivo concreto, los materiales y las restricciones. Por ejemplo, puedes pedirle «Prepara dos posibles motivaciones para este personaje. Preséntalas primero como propuestas sin modificar directamente su ficha».
3. Cuando StoryForge te pida confirmación, revisa la obra, el mundo o el capítulo seleccionado, la conexión al modelo y las operaciones previstas antes de empezar. Las llamadas al modelo pueden generar costes. Abrir, consultar o seleccionar una conexión no inicia la generación.
4. Espera el resultado de la tarea en StoryForge. La respuesta original del modelo, la propuesta, la revisión y la versión aprobada de la obra son estados distintos. Para compartir la respuesta original hace falta otra confirmación.
5. Revisa y modifica la propuesta en la ventana y elige expresamente si quieres adoptarla o rechazarla. Si ha caducado o hay un conflicto entre las fuentes, comprueba primero las versiones y evita sobrescribir contenido más reciente.
6. Pide al agente que consulte el resultado con el ID de la operación original. Vuelve a abrir el contenido guardado desde la página de la obra y comprueba que la revisión adoptada sea la que aprobaste.

Ejemplo

> Prepara dos propuestas de motivación para el personaje actual con el modelo y los materiales que ya hay en StoryForge. Muéstrame las propuestas y espera a que las modifique y confirme. No las adoptes directamente. Al terminar, anota el ID de la operación y vuelve a leer los campos de la ficha del personaje cuyos valores adopté.

## <span id="comprobar-la-adopcion-si-la-revision-del-capitulo-sigue-en-curso" class="project-doc-anchor" aria-hidden="true"></span>Comprobar la adopción si la revisión del capítulo sigue en curso {#章后整理还显示运行中-怎样核对是否已采纳}

Pide al agente que conserve el `operationId` de la adopción y consulte `storyforge_operation_get` en el espacio original. Si la operación termina durante la consulta, aún puede aparecer `running`. Consulta de nuevo más tarde con el mismo ID y revisa el resultado en el capítulo. Si persiste la duda, conserva el comprobante y el mensaje de error sin repetir la adopción.

## <span id="pedir-al-agente-que-busque-instantaneas-antiguas-por-paginas" class="project-doc-anchor" aria-hidden="true"></span>Pedir al agente que busque instantáneas antiguas por páginas {#请-agent-逐页查找旧快照}

Para buscar instantáneas anteriores, pide al agente que use `storyforge_project_snapshot_list` con un máximo de 25 entradas por consulta. Pasa `nextBeforeSnapshotId` como `beforeSnapshotId` en la siguiente llamada hasta encontrar la entrada o recibir `null`. Comprueba la etiqueta y la hora antes de [restaurar](/es/guides/backup-restore).

## <span id="confirmar-la-cancelacion-de-una-grabacion-o-lectura-en-voz-alta" class="project-doc-anchor" aria-hidden="true"></span>Confirmar la cancelación de una grabación o lectura en voz alta {#怎样确认录音或朗读已经取消}

Pide al agente que conserve el ID de la operación. Para detener la grabación en el chat de personajes o la lectura de la novela, cancela la petición original con ese ID, incluso durante el inicio del dispositivo. Comprueba que el recibo indique `cancelled`. Si cambiaste de espacio o perdiste el permiso, comprueba la grabación o la reproducción en la ventana original antes de enviar otra tarea.

## <span id="revisar-una-solicitud-pendiente-tras-cambiar-de-idioma" class="project-doc-anchor" aria-hidden="true"></span>Revisar una solicitud pendiente tras cambiar de idioma {#切换语言后-怎样核对待确认的请求}

Los avisos de vinculación, desconexión y copia de la configuración siguen el idioma de la interfaz. Los datos de vinculación que escribiste y el manuscrito se conservan. Vuelve al mismo cuadro de diálogo e identifica la solicitud por la obra, la acción y el texto propuesto. Evita que el agente la reenvíe solo para traducir el aviso.

- **Cambiar el idioma mediante el agente**. Comprueba el permiso para modificar la apariencia. Revocar el acceso o cambiar los ajustes mientras se carga el idioma puede invalidar la solicitud. Pide al agente que lea los ajustes actuales y solicite el cambio solo si sigue haciendo falta.
- **Ejecutar nodos**. Revisa la obra, el grafo y el alcance de la ejecución. Si el plan no coincide al iniciar, consulta la operación original y abre la vista previa del grafo actual. Evita volver a ejecutar todo el grafo por defecto.
- **Adoptar texto**. Comprueba el capítulo y la última versión de la propuesta. Pulsa «Adoptar la propuesta». Si revocas el acceso o falta la confirmación, consulta el comprobante con el ID de la operación original y vuelve a abrir el capítulo. Ver la propuesta no basta para saber si se guardó el texto.

## <span id="como-retomar-cada-tarea-en-el-flujo-correspondiente-de-storyforge" class="project-doc-anchor" aria-hidden="true"></span>Cómo retomar cada tarea en el flujo correspondiente de StoryForge {#各类任务怎样接回原生流程}

| Tarea | Procedimiento y tutoriales detallados |
| --- | --- |
| Narrativa larga, nodos y herramientas de fin de capítulo | Selecciona la obra, el volumen o el capítulo → prepara o edita el contenido → revisa la respuesta original o la propuesta → adopta la propuesta → vuelve a leer el texto y comprueba los resultados del procesamiento de fin de capítulo. Consulta [Narrativa larga](/es/features/longform/), [Nodos](/es/features/nodes) y [Herramientas de fin de capítulo](/es/guides/longform-tools) |
| Sustitución de texto y cambio de nombre de entidades | Genera una vista previa de las coincidencias y de su impacto → comprueba los valores originales y los destinos → tras la confirmación, guarda una instantánea y aplica los cambios → consulta el historial o deshaz los cambios si se cumplen las condiciones. Consulta el comprobante y evita repetir el envío |
| Mundos independientes, materiales y mapas | Selecciona el mundo o el grupo → verifica las fuentes → edita el contenido o adopta una propuesta → guarda → vuelve a abrir el mapa o la versión guardada. Selecciona por separado la mejora de imágenes y la conexión al modelo. Consulta [Motor de mundos](/es/features/world-engine) y [Mapas](/es/features/longform/worlds-maps) |
| Narrativa breve, guiones, cómics y cómics animados | Fija las versiones de las fuentes → crea el contenido en el producto correspondiente → revisa el resultado → confirma expresamente la adopción o la publicación. Consulta las [guías de los productos](/es/features/), conserva los derechos de uso de los recursos multimedia y confirma cada imagen por separado |
| Juegos de rol de mesa, chats, pueblos, AVG y juegos de texto creados por el autor | Elige un mundo archivado o una obra → define la configuración o el plan → inicia expresamente la producción → revisa la vista previa → publica o guarda. En los juegos de rol de mesa, confirma por separado la habilitación de la producción, la selección del mundo, el plan y el inicio de la producción. Consulta los [tutoriales interactivos](/es/guides/tutorials) |
| Exportación, taller y comunidad | Comprueba el alcance y la vista previa en StoryForge antes de confirmar la exportación, la instalación o el envío. Para publicar en la comunidad, el propio autor también debe confirmar sus derechos y el envío a revisión |

## <span id="importar-originales-y-restaurar-una-copia-de-seguridad-completa" class="project-doc-anchor" aria-hidden="true"></span>Importar originales y restaurar una copia de seguridad completa {#原件导入与整份备份恢复}

- **Convertir un texto original en una obra de narrativa larga** — Autoriza la importación → el agente te pide que proporciones el original o pegues el texto → selecciona el archivo en StoryForge y comprueba la división en capítulos → confirma el nuevo espacio de trabajo → revisa el primer y el último capítulo. Para extraer referencias, revisar las propuestas de entradas y adoptarlas definitivamente, sigue el [tutorial de importación](/es/guides/import).
- **Adaptar un texto original a un guion o un cómic** — Autoriza la creación → el agente solicita una adaptación de la obra original → proporciona el texto o selecciona en la aplicación un archivo TXT, Markdown, DOCX o PDF → comprueba el origen y el destino → confirma. Si el original se ha guardado pero la adaptación se ha interrumpido, continúa la operación inicial con el valor de `resumeOperationId` que se devolvió. Si el original ha cambiado, vuelve a revisar la fuente.
- **Restaurar varias copias de seguridad JSON completas** — Autoriza la importación → solicita la ejecución de `storyforge_project_import_backup_folder` → el autor elige la carpeta y marca los archivos → revisa la vista previa → restaura cada copia en un espacio de trabajo independiente. Si se interrumpe el proceso, conserva `recoverOperationId` y vuelve a seleccionar los archivos pendientes cuyo contenido siga siendo idéntico. Evita volver a importar las copias ya restauradas.
- **Paquete del espacio de trabajo o carpeta local** — Elige en StoryForge la opción de restauración que indique la herramienta. Tras la restauración, comprueba la identidad del espacio de trabajo original y su vinculación con la carpeta. El texto sin formato, las copias de seguridad completas y los paquetes del espacio de trabajo tienen formatos distintos. Consulta [Copia de seguridad y recuperación](/es/guides/backup-restore).

## <span id="cuanto-dura-la-conexion-y-como-finalizarla" class="project-doc-anchor" aria-hidden="true"></span>Cuánto dura la conexión y cómo finalizarla {#连接多久有效-怎样停止}

En las versiones que incluyen #994, la conexión no tiene un límite fijo de una hora mientras la ventana en la que concediste el acceso se mantenga en línea. **El acceso termina si cierras esa ventana, si se pierde la conexión con ella, si haces clic en «Revocar conexión» o si cambias de cuenta.** Las solicitudes repetidas del cliente no mantienen el acceso si la ventana está desconectada. Si un servicio anterior indica un vencimiento explícito, ese plazo sigue vigente.

Al terminar la colaboración, guarda la obra, conserva los ID de operación que necesites y haz clic en «Revocar conexión». Cuando vuelvas a abrir la aplicación, autoriza el acceso de nuevo y actualiza la configuración del cliente. Los códigos de emparejamiento de un solo uso y las autorizaciones OAuth remotas tienen sus propios plazos de validez. Cambiar la autorización de la ventana no anula estas reglas.

## <span id="emparejamiento-desde-otro-dispositivo-o-una-pagina-web" class="project-doc-anchor" aria-hidden="true"></span>Emparejamiento desde otro dispositivo o una página web {#另一台设备或网页配对}

La configuración stdio local sirve para conexiones en el mismo equipo. Si la página solicita datos de emparejamiento, ten preparados un servicio de retransmisión configurado y los datos de emparejamiento correspondientes. No uses la dirección local como si fuera un servicio público de Internet. Para conectarte desde otro dispositivo necesitas la autorización de la ventana original en el equipo que almacena los datos, un servicio MCP por HTTPS y una identidad OAuth que coincida. El responsable del mantenimiento configura los parámetros de despliegue según las [instrucciones de conexión remota del repositorio](https://github.com/yuanbw2025/storyforge#从另一台设备连接). Cerrar la ventana original o revocar el acceso detiene la retransmisión. Completa primero la consulta local de solo lectura y después configura esta conexión.

## <span id="un-experimento-de-flujo-de-trabajo-devuelve-solo-parte-del-texto" class="project-doc-anchor" aria-hidden="true"></span>Un experimento de flujo de trabajo devuelve solo parte del texto {#工作流实验只返回了半段文字}

1. Pide al agente el comprobante original de `storyforge_node_workflow_experiment`. Si el estado es `needs_verification` y `truncated` vale `true`, revisa `finishReason`. Valores como `length` o `MAX_TOKENS` indican que el modelo alcanzó su límite de salida.
2. Si hay un archivo adjunto, pide al agente que lea el final con `storyforge_attachment_read`. Una respuesta vacía puede no tener adjunto. Un adjunto truncado no sirve como `previousAttachmentId` del paso siguiente.
3. Comprueba en StoryForge la actividad del modelo y el consumo de esta solicitud. Si necesitas repetir el paso, reduce su alcance y confirma la nueva ejecución. Cuando recibas el comprobante `completed`, continúa solo si `nextStepId` tiene un valor.

Aunque cambies de idioma, el mensaje `Check native model activity before requesting another experiment.` permanece en inglés tanto en el recibo original como al volver a consultarlo. Revisa primero la actividad del modelo. Compara el valor de `operationId` en ambos recibos para comprobar que corresponden a la misma operación. No la repitas solo porque no cambió el idioma.

## <span id="reanudar-la-operacion-original-tras-un-error" class="project-doc-anchor" aria-hidden="true"></span>Reanudar la operación original tras un error {#失败时按原操作恢复}

| Problema | Paso siguiente |
| --- | --- |
| StoryForge no aparece en la lista MCP | Comprueba el formato que copiaste para el cliente, la ruta del comando y la configuración de usuario. Vuelve a cargar la conexión según las instrucciones del cliente. No publiques la configuración completa con las credenciales. |
| Puedes enumerar las obras, pero no aparecen las herramientas para leer o editar el texto | Entra en el espacio de trabajo correspondiente, autoriza la lectura o las operaciones y actualiza la configuración. Comprueba que la obra sea tuya y que la página actual admita la operación. |
| Se espera la confirmación del autor | Vuelve a la ventana original de StoryForge, revisa la solicitud y confírmala o recházala. El agente no puede confirmar cada operación en tu nombre. |
| El acceso deja de funcionar tras desconectarse la ventana o cambiar de cuenta | Vuelve a abrir la ventana correcta y concede el acceso de nuevo. Aunque reanudes la misma operación, comprueba la obra original y los permisos. |
| No recibiste un ID de operación tras el envío | Usa `storyforge_operation_find` con el nombre de la herramienta original en `toolName` y la clave de la solicitud inicial en `originalRequestKey`. Consulta el comprobante original antes de decidir si vuelves a intentarlo. |
| Resultado desconocido, importación parcial o generación interrumpida | Guarda el ID de operación y el error original. Distingue entre operaciones ya registradas, pendientes de confirmación, fallos confirmados y resultados desconocidos. Continúa desde la opción de recuperación original sin repetir la generación ni la importación. |
| Conflicto de origen, revisión o permisos | No amplíes el alcance de la operación. Revisa la obra actual y la propuesta original. Conserva los originales, no borres datos ni modifiques los valores hash a mano. |

Al informar de un problema, indica la versión, la plataforma, la secuencia de pasos y el mensaje de error sin datos sensibles. No adjuntes manuscritos completos, claves de modelos ni credenciales MCP. Consulta [Informar de un error](/es/feedback/bug).
