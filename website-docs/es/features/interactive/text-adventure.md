---
productId: upper.text-adventure
status: preview
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="text-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="aventura-de-texto" class="project-doc-anchor" aria-hidden="true"></span>Aventura de texto {#文字冒险}

Para tu primer juego, empieza por el [tutorial práctico completo de aventuras de texto](/es/guides/text-adventure-first-game) y completa paso a paso las etapas de fuentes, resumen del proyecto, producción, revisión de imágenes, pruebas de juego, publicación y los dos tipos de exportación del juego.

## <span id="distinguish-four-objects-before-starting" class="project-doc-anchor" aria-hidden="true"></span><span id="si-estas-empezando-comprueba-primero-estos-cuatro-objetos" class="project-doc-anchor" aria-hidden="true"></span>Si estás empezando, comprueba primero estos cuatro objetos {#新手先核对这四个对象}

| Objeto | Cómo usarlo |
| --- | --- |
| Borrador de producción | Guardar la fuente del mundo, la orientación, las reglas y el contenido aún no entregado |
| Propuesta de producción | Revisar los textos, las reglas y las ilustraciones; solo se incorporan al resultado de producción correspondiente tras la confirmación |
| Versión del producto | Congelar la versión una vez superadas las comprobaciones; cotejar las pruebas de juego y las exportaciones con esa versión |
| Partida guardada | Registrar las elecciones, el estado y el progreso en esa versión y continuar desde la partida guardada original |

Crea primero un objetivo breve, como «Encontrar la llave del faro antes de que suba la marea». Planifica los lugares accesibles, los personajes clave, las acciones y las condiciones de finalización. En la prueba de juego, completa una ruta desde el inicio y comprueba que se rechacen las acciones no permitidas y que las válidas cambien el estado según lo previsto. Guarda a mitad del recorrido, sal y continúa desde esa misma partida guardada. Comprueba el inventario y las pistas conocidas.

Para revisar contenido publicado, selecciona la versión correcta en la biblioteca de obras, abre la revisión localizada y comprueba el contenido afectado. No vuelvas a generar sin motivo las ilustraciones ya aceptadas. Para exportar una página web autónoma, utiliza el punto de acceso indicado más adelante en esta página. Tras exportar, verifica el inicio del juego y comprueba que puedes guardar y cargar partidas en un entorno nuevo. Un paquete de copia de seguridad no es un juego web autónomo.


## <span id="choose-play-or-production" class="project-doc-anchor" aria-hidden="true"></span><span id="elige-si-quieres-jugar-o-crear" class="project-doc-anchor" aria-hidden="true"></span>Elige si quieres jugar o crear {#选择体验或制作}

Para probar primero una obra incluida, abre el [catálogo de ejemplos](/es/guides/examples) desde «Inicio → Obras de ejemplo». Allí encontrarás *Puerto Niebla: las campanas de la marea perdida*, un juego de aventuras que no necesita una API de modelos. Las aventuras de texto utilizan su paquete de juego publicado y un reproductor específico.

Accede a la producción desde «Aventura de texto». Incluye «Obras y pruebas de juego», «Orientación del producto», «Producción automatizada», «Calidad y recursos», «Publicación y exportación» e «Iniciar aventura». Selecciona primero el espacio de trabajo y la obra correctos. La producción propiamente dicha requiere autorización explícita y una fuente del mundo válida. Si una edición anterior solo ofrece acceso a una vista previa de desarrollo, comprueba primero la [versión](/es/updates/compatibility).

## <span id="from-sources-to-a-playable-version" class="project-doc-anchor" aria-hidden="true"></span><span id="de-la-fuente-a-la-version-jugable" class="project-doc-anchor" aria-hidden="true"></span>De la fuente a la versión jugable {#从来源到可玩版本}

1. En Orientación del producto, selecciona una versión del mundo y describe la experiencia que quieres ofrecer, el alcance de la trama, la escala y el presupuesto.
2. Comprueba que las fuentes sean suficientes. Si hay carencias, añade material o toma una decisión explícita de la forma permitida antes de iniciar la producción.
3. En Producción automática, revisa los resultados, como los planes de la historia y los personajes, las misiones, las escenas y los diálogos, y resuelve los asuntos pendientes de confirmación.
4. En Calidad y recursos, revisa la dirección visual y las imágenes de personajes y escenas. El autor confirma los requisitos visuales y las imágenes. Estas solo pueden incorporarse a la entrega tras superar una revisión independiente.
5. Comprueba las rutas de las misiones, las consecuencias de las decisiones y los finales, y completa tanto la partida automatizada como la prueba de juego real. Al hacer correcciones, da prioridad a los elementos que hayan fallado y a las dependencias afectadas. Si se agota el presupuesto, sigue las indicaciones para conceder una autorización adicional.
6. En Publicación y exportación, comprueba la versión congelada y el paquete del producto, y luego inicia la aventura desde la versión correspondiente. Después de importar el paquete del producto, comprueba las fuentes, los recursos y la nueva partida guardada. El paquete tiene una finalidad distinta de la copia de seguridad en JSON de todo el proyecto.

## <span id="workspace-library-and-save-navigation" class="project-doc-anchor" aria-hidden="true"></span><span id="navegacion-por-el-espacio-de-trabajo-la-biblioteca-de-obras-y-los-archivos" class="project-doc-anchor" aria-hidden="true"></span>Navegación por el espacio de trabajo, la biblioteca de obras y los archivos {#工作区、作品库与存档导航}

Cuando usas la pestaña «Aventura de texto» de la parte superior para alternar entre la biblioteca de obras, la mesa de producción y el modo de juego, se conserva el espacio de trabajo actual y se vuelve a validar. Si un Work no es válido o no pertenece a la obra actual, no se carga el reproductor. Si el destino no existe, vuelve a la biblioteca de obras y selecciona de nuevo. No hace falta borrar los datos del navegador.

Al cambiar de partida guardada o crear una rama dentro de la misma obra, la ruta sigue la partida que realmente has seleccionado y el panel del jugador se mantiene. Tras un cambio rápido o al salir de la página, las lecturas asíncronas anteriores ya no sobrescriben la nueva lista. Si parte de los datos no se carga, usa la opción de recuperación de la zona de error y comprueba los nombres de la obra y de la partida antes de continuar. Esta corrección no confirma la causa de que a veces se cierre la ventana entera. Referencia: [PR #208](https://github.com/yuanbw2025/storyforge/pull/208).

## <span id="play-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="jugar-y-reanudar-la-partida" class="project-doc-anchor" aria-hidden="true"></span>Jugar y reanudar la partida {#游玩与恢复}

La finalización de las misiones y la entrega de recompensas se resuelven de forma explícita conforme a las reglas congeladas. Cada rama continúa únicamente a partir de sus propias acciones y de su propio texto narrativo ya confirmados, y los prompts de acción no deben presentar como concluido un desenlace pendiente. El panel de partidas guardadas muestra la versión verificada de la obra y no cambia de versión sin avisar al actualizar la página o reanudar la partida.

El diario de misiones muestra los objetivos por categoría. El inventario, el equipo, los puntos de habilidad y las sugerencias de acción te ayudan a decidir qué hacer a continuación. Las opciones dependen de los requisitos previos y de los recursos disponibles. El desenlace lo determina lo que ocurre realmente en la partida: el texto generado por sí solo no basta para dar un objetivo por cumplido.

El progreso de la partida está vinculado a la versión congelada. Al actualizar o restaurar, comprueba la versión actual y la partida guardada. Si aparece un aviso de corrupción, usa un procedimiento de recuperación compatible y no modifiques a mano los datos congelados. Si la producción falla o se pausa, revisa primero la ejecución actual y los resultados conservados, en lugar de rehacer directamente toda la obra.

La entrada de revisión de la tarea está ahora protegida durante la carga inicial del progreso, de modo que la primera carga en segundo plano no borre la revisión que el autor está escribiendo. Cambiar de tarea de producción o de versión del control de ejecución sigue restableciendo la entrada correspondiente. No se garantiza que los borradores no enviados se conserven al recargar la página. Consulta [Candidatos y entradas de recuperación](/es/guides/ai-workflow) para más información.

## <span id="library-playtests-and-local-revisions" class="project-doc-anchor" aria-hidden="true"></span><span id="biblioteca-de-obras-pruebas-de-juego-y-revisiones-puntuales" class="project-doc-anchor" aria-hidden="true"></span>Biblioteca de obras, pruebas de juego y revisiones puntuales {#作品库、试玩与局部修订}

«Obras y pruebas de juego» muestra ahora una portada por obra. Abre su ficha para empezar, continuar o elegir una partida guardada. Las versiones anteriores con el mismo nombre se agrupan en la ficha. Una compilación con una fuente válida que no se haya publicado oficialmente se marca como «Prueba de juego no publicada» y no debe considerarse un lanzamiento autorizado del producto. Si la compilación seleccionada cambia antes de empezar, actualiza la biblioteca y vuelve a confirmar tu selección.

Durante la lectura puedes usar el modo inmersivo y ajustar la fuente, el contraste y la reducción de movimiento. El inicio, la continuación, la ramificación y la recuperación tras recargar usan cada uno su guardado correspondiente. Los personajes aparecen en las escenas según la lista de apariciones fijada. Las opciones restringidas indican qué objetivos, objetos o recursos faltan, y las acciones completadas también ofrecen una respuesta clara.

Durante la producción puedes hacer revisiones puntuales, sujetas a las restricciones de versión, en la historia, los personajes, los planes de escenas, el texto principal, los diálogos y las rutas ya confirmados. Tras comprobar el impacto, vuelve a ejecutar solo las dependencias que necesiten actualizarse. La pausa y la reanudación, la carga de imágenes de reemplazo y la revisión visual siguen el flujo de producción existente, que conserva las compilaciones anteriores y las partidas guardadas. Si cambias el tiempo asignado, solo puedes aumentar el límite, sin reducir el tiempo disponible en versiones anteriores.

Las funciones anteriores se incorporaron a la rama principal con la [PR #100](https://github.com/yuanbw2025/storyforge/pull/100) el 4 de octubre de 2026. *El archipiélago de las campanas de marea: La última luz* sigue siendo una demo local sin publicar. Fusionar el código del proyecto no significa que se haya autorizado el lanzamiento oficial de la obra ni que esta esté disponible directamente en una instalación nueva. Las imágenes locales y las partidas guardadas en el navegador del autor tampoco se sincronizan mediante Git. Para consultar las demás ramas pendientes, véase el [registro de desarrollos pendientes de integración](/es/updates/development-status).

## <span id="revise-final-text-while-retaining-illustrations" class="project-doc-anchor" aria-hidden="true"></span><span id="revisar-la-version-definitiva-conservando-las-ilustraciones" class="project-doc-anchor" aria-hidden="true"></span>Revisar la versión definitiva conservando las ilustraciones {#保留插图的定稿修订}

Las operaciones siguientes se incorporaron a main con la [PR #119](https://github.com/yuanbw2025/storyforge/pull/119), después de la publicación del paquete v4.0.0. Comprueba primero la compilación que estás usando con las [notas de compatibilidad](/es/updates/compatibility).

1. En la producción de la aventura de texto en curso, despliega «Revisar la versión definitiva y conservar las ilustraciones (avanzado)» y haz clic en «Descargar la versión definitiva actual para editarla».
2. Conserva en el JSON los identificadores de la versión y del texto original. Modifica únicamente los textos, las tareas o las opciones permitidos. Esto no es una copia de seguridad de todo el proyecto ni una forma de cambiar los personajes, los lugares o el diseño artístico.
3. Importa el archivo de revisión, comprueba qué elementos se han modificado y cuántas imágenes se conservarán, y marca las casillas para confirmar que se mantendrán las imágenes originales y que todavía se requieren una revisión independiente de las imágenes y una validación humana.
4. Haz clic en «Crear versión revisada y volver a revisar». El sistema genera una nueva compilación y vuelve a comprobar el texto principal, los diálogos, la continuidad, las referencias visuales y la partida automatizada. La versión anterior y sus partidas guardadas se conservan y no se migran automáticamente a la nueva versión.

Si el manuscrito original ha cambiado, vuelve a descargar la versión actual antes de modificarla. No cambies a mano el número de versión para eludir la validación. Si repites la revisión o restauras una copia de seguridad, sigue comprobando los permisos de uso de las imágenes, su contenido y sus fuentes congeladas. Si faltan pruebas o no son válidas, el proceso se bloquea: conservar las imágenes no permite publicar sin revisión. Una vez terminadas las correcciones, sigue siendo necesaria la correspondiente aprobación por parte de una persona.

## <span id="export-a-standalone-web-game" class="project-doc-anchor" aria-hidden="true"></span><span id="exportar-un-juego-web-independiente" class="project-doc-anchor" aria-hidden="true"></span>Exportar un juego web independiente {#导出独立网页游戏}

La misma actualización de la rama principal añade «Exportar juego web independiente» a la sección de paquetes de producto de «Publicación y exportación». La opción aparece junto al paquete de producto completo existente y requiere un ProductRelease aprobado, recursos válidos, una validación humana ya completada y cumplir los requisitos para ser candidato de la comunidad. Un Build de prueba que no se haya autorizado no puede exportarse directamente como obra web lista para publicar.

1. Selecciona una versión de lanzamiento que haya superado la revisión de requisitos y haz clic en «Exportar juego web independiente».
2. Descarga el archivo ZIP y descomprímelo. Coloca el directorio completo en un sitio HTTPS que sirva archivos estáticos o ábrelo mediante un servidor HTTP local. No abras `index.html` directamente con un doble clic. Puedes publicar el juego en un subdirectorio del sitio.
3. Los jugadores pueden abrir la página de entrada del directorio para jugar a la obra con su trama y sus reglas congeladas. No necesitan instalar StoryForge y el juego no se conecta a servicios de IA. El paquete incluye los recursos y las licencias necesarios para la ejecución, pero no el espacio de creación completo, la configuración privada ni el historial de producción.
4. La exportación no sube la obra ni la hace pública. Antes de publicarla, comprueba por separado los derechos sobre el contenido y los recursos. Si la obra va a hacerse pública, el autor elige cómo alojarla.

Las partidas guardadas en la web permanecen en el espacio de almacenamiento del sitio en el navegador actual y se mantienen separadas según la identidad del paquete de la obra. Cambiar de dirección o navegador, o volver a exportar una versión nueva, no migra automáticamente las partidas guardadas anteriores. Conserva el paquete anterior para seguir usando la versión anterior. Si aparece un aviso de que la plantilla del reproductor no se ha compilado, usa la compilación actual que incluye la plantilla, en lugar de modificar el paquete para eludir la comprobación. La entrega técnica de esta función no demuestra que ninguna obra concreta haya superado las comprobaciones de calidad con un modelo real ni las pruebas de aceptación con jugadores reales.

Referencias de verificación: [flujo de producción](https://github.com/yuanbw2025/storyforge/commit/237f1912) · [paquete del producto](https://github.com/yuanbw2025/storyforge/commit/ecc178b8) · [ruta de producción en la rama principal](https://github.com/yuanbw2025/storyforge/commit/fdc5b87c).

## <span id="november-25-search-layout-and-runtime-input" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-de-noviembre-busqueda-diseno-y-entradas-de-ejecucion" class="project-doc-anchor" aria-hidden="true"></span>25 de noviembre: búsqueda, diseño y entradas de ejecución {#_11月25日-搜索、布局与运行输入}

La biblioteca de aventuras de texto se puede filtrar localmente por título. Puedes consultar el número de coincidencias, ver un aviso si no hay resultados y borrar la búsqueda. La configuración, la barra de herramientas, las vistas de portada y detalles y los resúmenes de las partidas guardadas son más compactos, pero los títulos largos y las descripciones se conservan íntegros. El filtro no modifica las obras, las versiones ni las sesiones. Se mantienen las acciones existentes para iniciar, ver detalles y acceder a las partidas guardadas. Según #588.

Las entradas de las tareas en tiempo de ejecución relacionadas con la intención, el diálogo y otros contenidos se dimensionan según la capacidad verificada de la conexión. Si se desconoce la capacidad, se mantiene la referencia de 16 k. Se siguen comprobando la admisión de solicitudes, los permisos de los roles, el estado de solo lectura del mundo y las reglas de recuperación. No se ejecutan automáticamente acciones nuevas en nombre del jugador. Según #641.

## <span id="november-19-draft-deletion-and-libraries" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-de-noviembre-eliminacion-de-borradores-y-biblioteca-de-obras" class="project-doc-anchor" aria-hidden="true"></span>19 de noviembre: eliminación de borradores y biblioteca de obras {#_11月19日-草稿删除与作品库}

Las bibliotecas de obras de rol de mesa y de AVG ya incluyen una opción de eliminación con confirmación. En las aventuras de texto solo se pueden eliminar los borradores de producción que no se hayan ejecutado. Haz primero una copia de seguridad y verifica el elemento: una vez confirmada, la eliminación no se puede deshacer. No se eliminarán el mundo original, la novela original ni otras obras. La eliminación se rechaza si el elemento ya se ha ejecutado, si ha cambiado de versión o si no pertenece al registro previsto. Actualizar la página no elude estas comprobaciones. Según #466.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-de-noviembre-comprobacion-del-guardado-la-restauracion-y-el-uso" class="project-doc-anchor" aria-hidden="true"></span>13 de noviembre: comprobación del guardado, la restauración y el uso {#_11月13日-保存、恢复与使用核对}

Si inicias una operación en la partida guardada A y luego cambias a B, cualquier intención de A que llegue tarde sigue asociada a A. La interfaz no vuelve a A ni se borra lo que hayas introducido en B. Resuelve los conflictos de ubicación de la trama principal según la tarea original y en el ámbito correcto. Comprueba los personajes y lugares ya guardados antes de continuar. Tras detener la producción o cambiar de turno, el consumo ya observado sigue contabilizándose en la tarea original. Si se desconoce el resultado, déjalo pendiente de confirmación y no vuelvas a enviarlo automáticamente. Si no se pueden guardar las preferencias, se conserva la selección actual. Según [#315](https://github.com/yuanbw2025/storyforge/pull/315), [#320](https://github.com/yuanbw2025/storyforge/pull/320), [#362](https://github.com/yuanbw2025/storyforge/pull/362) y [#384](https://github.com/yuanbw2025/storyforge/pull/384).


> Esta es por ahora una versión preliminar. La producción profesional, la revisión de recursos, la publicación y la ejecución determinista ya están implementadas. La calidad del contenido generado con modelos reales, las pruebas de juego con personas y la primera obra terminada que recomiende la comunidad aún requieren verificaciones de aceptación específicas.

Las aventuras de texto giran en torno a la elección de acciones, los recursos del inventario, el estado de las habilidades, las misiones y los desenlaces. Cada obra hace referencia a una versión congelada del mundo y guarda sus propios materiales de producción, imágenes, versiones publicadas y progreso de juego.
