---
productId: authoring.nodes
status: preview
lastVerified: 2026-12-27
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="node-authoring" class="project-doc-anchor" aria-hidden="true"></span><span id="creacion-mediante-nodos" class="project-doc-anchor" aria-hidden="true"></span>Creación mediante nodos {#节点创作}

## <span id="revisar-un-solo-parrafo-y-comprobar-el-original" class="project-doc-anchor" aria-hidden="true"></span>Revisar un solo párrafo y comprobar el original {#只修一段-如何确认原稿有没有变}

1. Selecciona el nodo de revisión completa del capítulo y pulsa «Ejecutar hasta este nodo». Cuando aparezca el informe de solo lectura en la salida de la propuesta, pulsa «Ver problemas y revisar este capítulo». Si el botón está desactivado, comprueba que el informe de ese capítulo esté listo.
2. Marca solo los párrafos que quieras corregir. En «Requisitos de revisión», indica qué se debe conservar. Por ejemplo, «Elimina solo la instrucción de escritura al final del segundo párrafo. Conserva el nombre del firmante y el importe». Pulsa «Generar revisión y recomprobar».
3. Compara la vista previa con el original. El capítulo sigue intacto. Si todo está bien, pulsa «Confirmar adopción de la revisión». Cuando aparezca el registro de aceptación de solo lectura, abre el mismo capítulo en el modo paso a paso y comprueba el nombre y el importe.

El panel de revisión permanece abierto si el grafo guardado se vuelve a leer sin cambios. Si cambiaron las entradas o las fuentes, revisa el capítulo y las conexiones entre nodos antes de decidir si quieres repetir la ejecución.

## <span id="si-se-elimino-el-destino-de-una-ejecucion-pausada" class="project-doc-anchor" aria-hidden="true"></span>Si se eliminó el destino de una ejecución pausada {#断点目标被删除时}

Si se eliminó el nodo de destino original tras una pausa o un fallo, Continuar ejecución queda desactivado con una explicación y los resultados previos siguen disponibles. Revisa el grafo y la ejecución guardada. Para empezar de nuevo con el grafo actual, elige expresamente Ejecutar todo: crea una nueva ejecución y puede volver a llamar al modelo. La recuperación no se convierte en una repetición completa sin avisar ni borra ejecuciones antiguas. Atiende los conflictos de fuentes, identidad del grafo y guardado indicados.

## <span id="walkthrough-generate-one-field-and-verify-it-in-step-mode" class="project-doc-anchor" aria-hidden="true"></span><span id="sigue-el-ejemplo-genera-un-solo-campo-y-luego-vuelve-para-comprobarlo-paso-a-paso" class="project-doc-anchor" aria-hidden="true"></span>Sigue el ejemplo: genera un solo campo y luego vuelve para comprobarlo paso a paso {#跟着做-只生成一个字段-再回分步骤核对}

1. Abre «Creación con nodos» en la misma obra de narrativa larga. Empieza con un nodo de campo integrado de alcance reducido, como un solo campo del núcleo de la historia. Comprueba la obra y el campo de destino en lugar de construir todo el libro en un lienzo vacío.
2. Selecciona el nodo para ver sus ajustes. Si falta material, conecta un nodo de origen registrado a un puerto de entrada compatible. Comprueba que la entrada provenga realmente de esta obra; no te fíes solo del color de la conexión.
3. En «Requisitos de generación», indica qué conservar y qué vacío cubrir esta vez. Si necesitas una plantilla propia, conecta un nodo «Plantilla de prompt» a la entrada del prompt, selecciona la plantilla, completa las variables obligatorias y guarda el grafo actual. Cambiar la plantilla aquí no modifica la predeterminada global.
4. Usa «Ejecutar hasta este nodo» y examina primero las entradas y salidas reales. Las conexiones completas solo indican que la estructura es ejecutable; no demuestran que represente correctamente el mundo, los personajes y el sentido narrativo.
5. Lee y edita la propuesta en el área de propuestas y pruebas, espera a que termine de guardarse y acéptala expresamente. Vuelve al mismo campo en el flujo paso a paso para comprobar el contenido definitivo. Que haya una salida en el lienzo no demuestra que se haya incorporado al campo.
6. Si ha cambiado la fuente o el campo, deja de aceptar la propuesta anterior y consulta el aviso de que ha quedado obsoleta. Los cambios que no afectan a la entrada, como modificar solo las coordenadas o el título visible, no son motivo para reescribir el manuscrito.

**Bloqueos frecuentes:** Si no hay ningún puerto disponible, comprueba primero la semántica del nodo. Si faltan variables de plantilla, añádelas primero. Si ya hay una tarea de recuperación, abre primero el resultado original. Si encuentras un manifiesto incompatible al importar un flujo de trabajo de prompts antiguo, conserva el flujo original y vuelve a crearlo manualmente. Las partes no compatibles no se omiten automáticamente.


## <span id="field-versions-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="versiones-y-recuperacion-de-campos" class="project-doc-anchor" aria-hidden="true"></span>Versiones y recuperación de campos {#字段版本与恢复}

La generación formal de los campos del mundo narrativo y del núcleo de la historia conserva las versiones candidatas, los borradores del autor y los registros de aceptación. Comprueba la versión candidata y sus fuentes reales antes de aceptarla explícitamente. Si solo cambias propiedades de visualización, como la posición o el título de los nodos, comprueba igualmente la reanudación con los datos de entrada de la ejecución original. Si cambias el grafo de ejecución, la configuración o las fuentes, vuelve a comprobar si el resultado ha quedado obsoleto. Si vuelves a confirmar un resultado ya confirmado, se reutiliza el comprobante original. Para las demás familias de nodos, sigue las indicaciones de reanudación que aparecen en sus respectivos puntos de acceso. Consulta [PR #255](https://github.com/yuanbw2025/storyforge/pull/255).

## <span id="when-to-use-it" class="project-doc-anchor" aria-hidden="true"></span><span id="cuando-usarlo" class="project-doc-anchor" aria-hidden="true"></span>Cuándo usarlo {#适合什么时候使用}

Si ya conoces la narrativa larga por etapas y quieres desglosar una generación, reutilizar materiales intermedios o revisar las entradas de los pasos anteriores y posteriores, prueba un flujo de trabajo de alcance reducido.

Para escribir a diario, puedes seguir usando [Narrativa larga paso a paso](/es/features/longform/).

## <span id="recommended-trial" class="project-doc-anchor" aria-hidden="true"></span><span id="formas-recomendadas-de-probarlo" class="project-doc-anchor" aria-hidden="true"></span>Formas recomendadas de probarlo {#推荐试用方式}

1. Guarda primero una copia de seguridad completa y luego elige una tarea pequeña.
2. Comprueba qué entradas requiere el nodo o la plantilla oficial y conecta los materiales necesarios.
3. Ejecuta la tarea paso a paso y verifica las entradas y salidas reales de cada paso.
4. Si necesitas escribir en la obra oficial, usa una opción autorizada para confirmar la propuesta.
5. Vuelve a la vista paso a paso para comprobar el resultado oficial.

Los nodos oficiales reutilizan las capacidades, las obras y la memoria del ámbito de la narrativa larga. Los borradores de los nodos experimentales no pueden pasar directamente al canon.

## <span id="current-limitations" class="project-doc-anchor" aria-hidden="true"></span><span id="limitaciones-actuales" class="project-doc-anchor" aria-hidden="true"></span>Limitaciones actuales {#当前限制}

Conectar dos nodos cualesquiera no hace que la conexión sea semánticamente válida, y el lienzo de vista previa no es una segunda base de datos independiente para la obra. Si una conexión no es válida, un dato de entrada está desactualizado o faltan permisos, sigue las indicaciones para corregir el problema antes de volver a ejecutar.

Sigue leyendo: [Propuestas de IA y recuperación](/es/guides/ai-workflow).

## <span id="continuing-with-old-prompt-workflows" class="project-doc-anchor" aria-hidden="true"></span><span id="como-seguir-usando-el-flujo-de-trabajo-anterior-con-prompts" class="project-doc-anchor" aria-hidden="true"></span>Cómo seguir usando el flujo de trabajo anterior con prompts {#旧提示词工作流怎样继续使用}

Todos los nodos de producción de narrativa larga se encuentran en «Espacio de trabajo de narrativa larga → Creación de nodos». Los flujos antiguos de la biblioteca de prompts se conservan en «Experimentos con prompts», donde todavía se pueden editar, copiar, importar y exportar. La ejecución de experimentos está desactivada de forma predeterminada; si se activa manualmente, solo se mantiene hasta que se cierre la vista actual. Los resultados se pueden copiar o exportar, pero no incorporar directamente a la obra en producción. Para aprovechar el contenido útil, extrae elementos de ambientación para generar propuestas y luego confirma que quieres guardarlas.

Selecciona «Convertir en nodos formales» en el flujo de trabajo anterior para ver primero cómo se asignarán los pasos y las conexiones. Si es compatible, haz clic en «Confirmar copia como nodos formales» para crear una copia en la obra actual. Se conservan el flujo original y su configuración. Las plantillas fijas, las variables personalizadas y los destinos o conexiones no compatibles se señalan uno por uno e impiden la conversión. Conserva el flujo original y configura estas partes manualmente en el lienzo formal. Una conversión parcial no se dará por exitosa.

## <span id="node-maintenance-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="mantenimiento-y-recuperacion-de-nodos" class="project-doc-anchor" aria-hidden="true"></span>Mantenimiento y recuperación de nodos {#节点维护与恢复}

Las siguientes mejoras se entregaron mediante la [PR #115](https://github.com/yuanbw2025/storyforge/pull/115). La PR es la referencia para todas las comprobaciones y el estado de la fusión; el despliegue en línea se verifica por separado:

- En los nodos de un solo campo puedes indicar los «Requisitos de generación». La biblioteca de nodos permite realizar búsquedas y los borradores experimentales se ocultan de forma predeterminada.
- «Ejecutar hasta este nodo» solo procesa ese nodo y los nodos previos necesarios. Las demás ramas incompletas pueden quedar como borradores.
- Los cambios en las propuestas y la selección de versión se guardan automáticamente. La aplicación espera a que termine el guardado antes de cambiar de modo y conserva lo que hayas introducido si falla el guardado. Rechazar una propuesta no la incorpora a la obra. Los resultados aceptados y rechazados siguen siendo de solo lectura.
- En un nodo con un personaje de destino fijo puedes confirmar la aceptación de una propuesta y volver a la página paso a paso para revisar ese mismo personaje. Si cambia el borrador original o el destino, se impide que una propuesta obsoleta lo sobrescriba.
- Si una recarga interrumpe el trabajo, primero se restauran los resultados guardados. La restauración en sí no llama al modelo. Para reanudar la producción hace falta una acción aparte.
- En el móvil, la biblioteca de nodos, el lienzo, los ajustes del nodo y las propuestas con sus evidencias se muestran en vistas separadas. Los cambios se conservan al cambiar de vista.

Esta ronda de pruebas automatizadas utilizó respuestas aisladas del modelo y no refleja la calidad literaria real. Sigue pendiente completar las pruebas de aceptación de todas las plantillas oficiales de narrativa larga en todos los modos. Consulta qué hay [en desarrollo](/es/updates/development-status).

## <span id="free-graph-editing-and-prompt-selection" class="project-doc-anchor" aria-hidden="true"></span><span id="organizacion-libre-y-seleccion-de-prompts" class="project-doc-anchor" aria-hidden="true"></span>Organización libre y selección de prompts {#自由编排与提示词选择}

Las siguientes acciones forman parte de las mejoras de la vista previa de nodos de la PR #115. Para la versión en línea, consulta el despliegue correspondiente.

1. Haz clic en un nodo de la biblioteca o arrástralo al lienzo. También puedes hacer clic con el botón derecho o doble clic en una zona vacía del lienzo y buscar el nodo que quieras crear.
2. Arrastra hacia atrás desde un puerto de entrada o hacia delante desde un puerto de salida. Suelta en una zona vacía, busca un nodo compatible y selecciónalo. El sistema crea el nodo y conecta el puerto seleccionado. También puedes arrastrar directamente hasta un puerto compatible de un nodo existente.
3. Selecciona un nodo y desconéctalo y vuelve a conectarlo en «Conexiones activas». Pulsa Escape para cerrar el selector. La barra de herramientas del lienzo permite ampliar, reducir o restablecer el zoom al 100 %.
4. Arrastra desde la entrada Prompt del nodo de generación para abrir «Plantilla de prompt» y busca una plantilla integrada o una de las tuyas. Una vez seleccionada, puedes ajustar sus parámetros, rellenar las variables obligatorias y las «Instrucciones adicionales para esta ejecución» o desplegar el prompt de este nodo para editarlo.
5. La versión de la plantilla y tus ajustes se guardan con el grafo actual sin modificar la plantilla global. Haz clic en «Guardar» y comprueba que aparezca «Guardado» antes de recargar. Completa primero las entradas obligatorias que falten: el modelo no las adivinará por ti.
6. Los nodos de control de la temperatura, los tokens de salida, el número de propuestas y otros ajustes similares surten efecto al conectarse a los puertos correspondientes. Vuelve a ejecutar el grafo después de cambiar los ajustes anteriores en el flujo. No puedes adoptar una propuesta anterior para sobrescribir el nuevo borrador.

Las selecciones de conexión solo muestran nodos de registro semanticamente compatibles; los borradores experimentales aún necesitan habilitarse explícitamente y no pueden escribirse directamente en obras formales.

## <span id="november-27-follow-up-automatic-node-output-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="adicion-del-27-de-noviembre-salida-automatica-y-recuperacion-de-nodos" class="project-doc-anchor" aria-hidden="true"></span>Adición del 27 de noviembre: salida automática y recuperación de nodos {#_11月27日追加-节点自动输出与恢复}

La salida del nodo puede mantenerse en «Automática»; un valor fijo de salida adicional heredado de versiones anteriores ya no provoca su rechazo. La propuesta completa aún debe superar las comprobaciones de campos, ámbito de la obra, fuentes y versión, y el autor debe aceptarla expresamente. Si las fuentes verificadas y los permisos no cambian, una variación en la cantidad de material ya no basta para marcar erróneamente como obsoleto el informe de la pasarela. Los cambios reales en las fuentes, los hashes o los permisos siguen requiriendo una nueva comprobación. La recuperación utiliza la solicitud original y las evidencias de la propuesta, sin repetir la generación. Según #681; para consultar la capacidad y los costes, véase [Configuración del modelo](/es/getting-started/model-config).


## <span id="november-25-open-a-chapter-from-a-prose-node" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-de-noviembre-abrir-un-capitulo-desde-un-nodo-del-texto-principal" class="project-doc-anchor" aria-hidden="true"></span>25 de noviembre: abrir un capítulo desde un nodo del texto principal {#_11月25日-从正文节点打开章节}

En una obra independiente de narrativa larga, los nodos adoptados como texto oficial del manuscrito o que tengan un único vínculo válido con un capítulo pueden usar «Abrir en el editor del manuscrito» para acceder al editor de la misma obra. Primero se guarda la entrada actual y luego se comprueba el capítulo de destino. Los vínculos sin destino, con otra obra o no únicos impiden el salto: no se adivina el destino ni se regenera o adopta nada. Consulta la [guía del manuscrito](/es/features/longform/writing) para conocer los requisitos de acceso al modo Markdown y cómo utilizarlo. Los nodos y los subpasos siguen compartiendo el texto oficial del manuscrito, las propuestas y las evidencias de recuperación. Según #599.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-de-noviembre-comprobacion-del-guardado-la-restauracion-y-el-uso" class="project-doc-anchor" aria-hidden="true"></span>13 de noviembre: comprobación del guardado, la restauración y el uso {#_11月13日-保存、恢复与使用核对}

Las propuestas de dominio de los nodos se siguen adoptando solo tras la confirmación explícita del autor. Ni actualizar ni reanudar tras una interrupción sustituye esa confirmación. Los hechos, la organización posterior al capítulo y la comprobación de fuentes de los capítulos comparten la huella de la fuente real. Si cambia el texto original o la versión de la fuente, pausa la operación anterior y revisa primero el contenido nuevo; no omitas la validación para reanudar desde el punto de control anterior. Los nodos y los pasos individuales siguen compartiendo los datos de la obra. Basado en [#355](https://github.com/yuanbw2025/storyforge/pull/355), [#369](https://github.com/yuanbw2025/storyforge/pull/369) y [#307](https://github.com/yuanbw2025/storyforge/pull/307).


> Esta es una vista previa. Aún se están validando la interoperabilidad completa entre modos y los recorridos reales de los usuarios.

Consulta la [guía del manuscrito](/es/features/longform/writing) para saber cómo revisar el texto completo, revisar un ámbito por separado y continuar con las etapas siguientes tras la confirmación. Consulta el [registro de desarrollo](/es/updates/development-status) para ver qué queda por entregar.

Acceso: «Narrativa larga → Espacio de trabajo de narrativa larga → Escritura por nodos». Los nodos organizan en el lienzo las entradas, los pasos de generación y los resultados intermedios para que los autores puedan consultarlos y combinarlos.
