<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="local-memory-workspace" class="project-doc-anchor" aria-hidden="true"></span><span id="espacio-de-trabajo-de-memoria-local" class="project-doc-anchor" aria-hidden="true"></span>Espacio de trabajo de memoria local {#本地记忆工作区}

## <span id="permitir-que-el-agente-use-las-operaciones-nativas-del-proyecto" class="project-doc-anchor" aria-hidden="true"></span>Permitir que el agente use las operaciones nativas del proyecto {#让agent使用原生项目操作}

Para leer capítulos, realizar ediciones nativas, gestionar propuestas o restaurar datos desde una carpeta, autoriza el acceso al espacio de trabajo actual según el [tutorial de MCP](/es/guides/local-agent-mcp). La ventana de StoryForge que ya tienes abierta ejecutará las operaciones. Para editar directamente el archivo Markdown sincronizado, sigue el procedimiento con archivos que se indica más abajo. Evita que ambos métodos sobrescriban el mismo capítulo a la vez y comprueba el resultado guardado.

## <span id="a-safe-external-edit-example" class="project-doc-anchor" aria-hidden="true"></span><span id="ejemplo-de-una-modificacion-externa-segura" class="project-doc-anchor" aria-hidden="true"></span>Ejemplo de una modificación externa segura {#一次安全的外部修改示例}

Antes de pedir a un agente local que te ayude a modificar un capítulo, exporta una copia de seguridad completa, ejecuta una vez «Comprobar la memoria y los archivos locales» y confirma que el contenido del proyecto se ha escrito en el directorio seleccionado. Pide al agente que **edite solo los archivos Markdown de los capítulos de esa obra**, conservando los nombres de archivo, la identidad del espacio de trabajo, el manifiesto y las pruebas de recuperación. No permitas que haga cambios masivos en `.storyforge`, el registro de ejecuciones ni los valores hash.

Cuando termines de editar, vuelve a la aplicación y comprueba el resultado de nuevo. Si ves cambios locales, abre la comparación y confirma que se trata del capítulo original y de la obra correcta. Después, revisa la versión propuesta y el plan de impacto antes de aceptar la propuesta. Vuelve a abrir el cuerpo del capítulo para verificar el texto. Si se ha modificado el mismo capítulo tanto en la aplicación como en el disco, las dos versiones están en conflicto. Conserva primero ambos borradores y luego decide de forma explícita qué contenido elegir o cómo conciliarlo. Que «el archivo del disco sea más reciente» no justifica sobrescribir con un solo clic.

| Resultado de la comprobación | Paso siguiente |
| --- | --- |
| Solo hay cambios en el proyecto | Revisa los cambios y confirma su escritura en el disco |
| Solo hay cambios locales | Revisa la propuesta y el plan de impacto antes de adoptar la propuesta en el proyecto |
| Los cambios de ambos lados entran en conflicto | Conserva ambas copias y decide explícitamente cómo conciliarlas o qué versión mantener |
| Falta el archivo o está dañado | Consulta la carpeta original y el historial de recuperación; no empieces por sincronizar la eliminación |
| No hay acceso a la carpeta | Vuelve a autorizar el acceso a la carpeta original y comprueba después las diferencias |

Terminar la comprobación no significa que haya terminado la sincronización. Esta ronda solo se completa cuando **se puede volver a leer el contenido decidido en esta ronda tanto en el texto principal de la aplicación como en el archivo del disco**.


## <span id="identify-the-changed-side-before-synchronizing" class="project-doc-anchor" aria-hidden="true"></span><span id="antes-de-sincronizar-identifica-en-que-lado-se-produjo-el-cambio" class="project-doc-anchor" aria-hidden="true"></span>Antes de sincronizar, identifica en qué lado se produjo el cambio {#同步前先分清哪一边发生变化}

1. Exporta primero una copia de seguridad completa y luego vincula la carpeta local del proyecto. Cuando el navegador solicite permiso, selecciona el directorio que realmente corresponda a la obra actual. No lo sobrescribas con la carpeta de otra obra.

2. Haz clic en «Comprobar la memoria y los archivos locales». Solo se realizará una comprobación; no se invocará automáticamente al modelo. Revisa por separado los cambios del proyecto, los cambios locales, los conflictos entre ambos, los elementos que faltan y los dañados.

3. Los cambios hechos dentro del proyecto solo se escriben en el disco después de que los confirmes. Los cambios en archivos locales se convierten primero en propuestas con planes de impacto; comprueba su alcance antes de adoptarlos en la obra. Si hay un conflicto, decide explícitamente qué versión prevalece.

4. Cuando termine la operación, vuelve a comprobarla y abre la obra original para verificar su contenido. Si la autorización ha caducado, renuévala primero. Si se interrumpió el guardado, usa primero la opción de recuperación. No intentes resolver el problema editando a mano la versión o el hash ni vaciando el directorio.


## <span id="external-edits-and-interrupted-writes" class="project-doc-anchor" aria-hidden="true"></span><span id="ediciones-externas-y-escrituras-interrumpidas" class="project-doc-anchor" aria-hidden="true"></span>Ediciones externas y escrituras interrumpidas {#外部编辑与中断写入}

En Gestión de datos, se comprueba el contenido real del archivo antes de inspeccionar o adoptar un archivo externo o de confirmar que se escriba de nuevo en el disco. Que no hayan cambiado el tamaño ni la fecha de modificación no significa que el contenido siga intacto. Cuando prevalece la versión del proyecto, primero se conservan los bytes originales del borrador en el disco. Después se escribe la versión del proyecto y se vuelve a leer para verificarla. Si otro editor modifica el archivo al mismo tiempo o una interrupción deja un borrador parcial no vacío, se conservan el archivo y su vínculo original. Primero se resuelven las diferencias, sin forzar la sobrescritura. Las operaciones que superan el límite de lectura de 64 MiB por archivo o 256 MiB por ciclo siguen rechazándose explícitamente. Según [#330](https://github.com/yuanbw2025/storyforge/pull/330).


El espacio de trabajo de la memoria local refleja determinados contenidos de la IndexedDB del navegador en archivos legibles en el disco duro del usuario. La copia puede cotejarse con el original y, dentro de los límites de seguridad, el autor puede modificar el contenido compatible desde el proyecto o desde el disco duro.

## <span id="project-location" class="project-doc-anchor" aria-hidden="true"></span><span id="ubicacion-del-proyecto" class="project-doc-anchor" aria-hidden="true"></span>Ubicación del proyecto {#项目位置}

- Al crear un proyecto, puedes elegir dónde almacenarlo. También puedes vincular o cambiar su carpeta, o volver a autorizar el acceso más adelante en «Ajustes → Espacio de trabajo de almacenamiento de proyectos».
- Seleccionar una carpeta no escribe archivos de inmediato; es el autor quien revisa y confirma la sincronización.
- Si no hay ninguna carpeta vinculada, el proyecto se puede seguir utilizando en la base de datos del navegador.

Directorio típico:

```text
Mi novela/
├─ storyforge.workspace.json
├─ worlds/
├─ works/
│  └─ <WORK-CODE>/
│     ├─ chapters/
│     └─ memory/
│        ├─ story-core.yaml
│        └─ creative-rules.yaml
└─ .storyforge/
   ├─ manifest.json
   ├─ recovery/
   ├─ runs/
   ├─ history/
   └─ trash/
```

## <span id="routine-synchronization" class="project-doc-anchor" aria-hidden="true"></span><span id="sincronizacion-habitual" class="project-doc-anchor" aria-hidden="true"></span>Sincronización habitual {#日常同步}

1. Vincula la carpeta del proyecto o vuelve a autorizar el acceso.
2. Haz clic en «Comprobar la memoria y los archivos locales». La comprobación solo lee y analiza datos, calcula sus hashes y verifica el ámbito y las dependencias de forma local. No llama al modelo.
3. Revisa los cambios del proyecto, los cambios locales, los conflictos entre ambos y los elementos ausentes, adicionales o dañados.
4. El autor confirma que los cambios realizados en el proyecto se escriban en el disco. Los cambios locales generan primero propuestas y un plan de impacto; después, el autor confirma su adopción.
5. Si hay un conflicto, el autor debe elegir explícitamente qué lado prevalece. Conserva las evidencias necesarias para la recuperación antes de sobrescribir o eliminar elementos.

## <span id="editable-and-read-only-scope" class="project-doc-anchor" aria-hidden="true"></span><span id="que-se-puede-editar-y-que-es-de-solo-lectura" class="project-doc-anchor" aria-hidden="true"></span>Qué se puede editar y qué es de solo lectura {#可编辑与只读范围}

Actualmente puedes editar directamente los espacios de trabajo, los mundos, las obras, el Markdown de los capítulos y los archivos `story-core.yaml` y `creative-rules.yaml` de cada obra. La cápsula de recuperación incluye los registros de las ejecuciones del entorno, las propuestas, las decisiones del autor, sus aceptaciones y las pruebas de verificación. Los libros de registro y los recibos de alto riesgo permanecen en modo de solo lectura.

## <span id="recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="recuperacion" class="project-doc-anchor" aria-hidden="true"></span>Recuperación {#恢复}

- Si aún se conservan los datos del navegador, vuelve a autorizar el acceso al directorio original. Revisa las diferencias antes de sincronizar.
- Si se ha perdido la base de datos del navegador, puedes verificar identity, manifest, la cápsula de recuperación y los hashes de los archivos desde el espacio de trabajo, y después reconstruir el contenido canónico y las referencias.
- En entornos que no admitan File System Access API, utiliza la exportación e importación de paquetes del espacio de trabajo.
- Antes de una migración o eliminación importante, sigue siendo recomendable conservar una copia de seguridad JSON completa.

## <span id="privacy-and-cost" class="project-doc-anchor" aria-hidden="true"></span><span id="privacidad-y-costes" class="project-doc-anchor" aria-hidden="true"></span>Privacidad y costes {#隐私与费用}

El escaneo de archivos, la comprobación de diferencias, la validación de la estructura, la planificación del impacto, el cálculo de hashes, la sincronización y la recuperación se realizan en local. No requieren llamadas a ningún modelo y, por tanto, no consumen tokens de IA. Solo se llama al servicio de modelos configurado por el usuario cuando el autor inicia por separado la generación con IA, el aprendizaje del estilo de escritura o la revisión semántica.

Por ahora no se incluyen la sincronización en la nube, la colaboración entre varias personas, los commits automáticos de Git ni el alojamiento en servidores de StoryForge.

## <span id="november-25-chapter-diverse-recall-and-source-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-de-noviembre-recuperacion-de-informacion-entre-capitulos-y-verificacion-de-fuentes" class="project-doc-anchor" aria-hidden="true"></span>25 de noviembre: recuperación de información entre capítulos y verificación de fuentes {#_11月25日-跨章召回与来源校验}

En la narrativa larga, la recuperación intercala primero los mejores fragmentos de los capítulos con coincidencias y después completa los puestos restantes con otros fragmentos de esos mismos capítulos. Así se evita que un capítulo con muchas coincidencias ocupe todos los puestos. Si la puntuación real es la misma, tienen prioridad los capítulos posteriores; la bonificación por recencia no puede imponerse a una diferencia real de puntuación. El contenido sin coincidencias no entra en los resultados solo por ser más reciente. Siguen vigentes las comprobaciones de los capítulos actuales y futuros, del aislamiento entre mundos y de la caducidad de las fuentes. La recuperación selecciona un conjunto limitado de evidencias; esto no significa que se envíe al modelo todo el texto original cada vez. Según #600/#601.

## <span id="november-19-automatic-local-retrieval-maintenance" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-de-noviembre-mantenimiento-automatico-de-la-busqueda-local" class="project-doc-anchor" aria-hidden="true"></span>19 de noviembre: mantenimiento automático de la búsqueda local {#_11月19日-自动维护本机检索}

Al leer el contexto de narrativa larga, el sistema completa y valida los bloques de palabras clave y los resúmenes de capítulos y volúmenes a partir de la obra actual. No hace falta crear un índice a mano. El servicio vectorial independiente se encuentra en las opciones avanzadas, contraídas por defecto. La consulta actual y los fragmentos seleccionados del historial solo se envían si lo activas. Si cambian el texto, la fuente o las credenciales de conexión, los vectores anteriores dejan de ser válidos. Esto no reescribe automáticamente el texto del autor ni reconstruye a partir de la obra actual las fuentes que falten para un mundo congelado o una sesión de juego. Basado en [#478](https://github.com/yuanbw2025/storyforge/pull/478).
