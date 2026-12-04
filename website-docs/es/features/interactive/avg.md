---
productId: upper.avg
status: preview
lastVerified: 2026-11-25
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="avg-and-visual-novels" class="project-doc-anchor" aria-hidden="true"></span><span id="avg-y-novelas-visuales" class="project-doc-anchor" aria-hidden="true"></span>AVG y novelas visuales {#avg-与视觉小说}

## <span id="choose-an-available-path-first" class="project-doc-anchor" aria-hidden="true"></span><span id="elige-primero-una-via-disponible-ahora" class="project-doc-anchor" aria-hidden="true"></span>Elige primero una vía disponible ahora {#先选择现在可用的路径}

- ¿Quieres completar una vista previa con tus propios diálogos y recursos que ya tienes? Empieza por el [tutorial para montar tu primer juego](/es/guides/avg-first-game). Prueba primero las dos configuraciones predefinidas y después modifica el texto, las reglas y las vinculaciones del escenario.
- ¿Quieres que el modelo cree imágenes o doble los diálogos frase por frase? Consulta primero las condiciones de acceso en el [tutorial de recursos multimedia](/es/guides/avg-ai-media). La generación, la adopción o la validación de prototipos pueden estar desactivadas. Poder consultar registros anteriores o reproducir el audio existente no significa que se puedan ejecutar nuevas tareas.
- ¿Quieres continuar una historia existente? Busca el registro original en «Partidas guardadas y rutas» y comprueba primero la versión original del producto. Revisar una versión nueva no sobrescribe automáticamente las partidas guardadas anteriores.

Los pasos experimentales siguientes solo se aplican en entornos donde estén habilitadas las funciones de producción correspondientes. Si están desactivadas, conserva primero los borradores y los recursos multimedia existentes; no fuerces la ejecución modificando las copias de seguridad, las versiones de las reglas ni los registros de ejecución.


Si es tu primer proyecto, sigue primero [Crea tu primer AVG con tus propios textos y recursos](/es/guides/avg-first-game) para obtener una vista previa jugable. Después, sigue [Imágenes y sonido en un AVG](/es/guides/avg-ai-media) para añadir recursos multimedia. Esta página conserva la descripción general de las funciones y el historial de correcciones. Consulta las dos guías prácticas para saber qué botones usar, en qué orden aceptar las propuestas y en qué pasos podrías atascarte.


## <span id="recommended-workflow" class="project-doc-anchor" aria-hidden="true"></span><span id="flujo-de-trabajo-recomendado" class="project-doc-anchor" aria-hidden="true"></span>Flujo de trabajo recomendado {#推荐流程}

1. Fija los objetivos en «Mesa de producción → Historia y experiencia» y organiza las ramificaciones en «Rutas y objetivos de los finales».
2. Selecciona una versión del mundo y usa «Conversación sobre el plan» para confirmar las propuestas y el plan de producción.
3. Inicia el «Flujo de producción» y revisa «Grafo narrativo y diálogos» y «Variables y finales».
4. Revisa los recursos y las referencias de puesta en escena en «Fondos y sprites de personajes», «Audio y puesta en escena» y «Gestión de recursos».
5. Ejecuta «Comprobación y prueba de juego», corrige los problemas y conserva la versión de publicación.
6. Juega en «Jugar → Escenario del jugador» y gestiona tu progreso en «Partidas guardadas y rutas».

## <span id="text-and-presentation" class="project-doc-anchor" aria-hidden="true"></span><span id="como-se-relacionan-el-texto-y-la-puesta-en-escena" class="project-doc-anchor" aria-hidden="true"></span>Cómo se relacionan el texto y la puesta en escena {#文本与演出怎样关联}

Los momentos de la trama pueden vincularse a elementos de puesta en escena como fondos, personajes y audio. Los recursos que faltan o las referencias incorrectas afectan a la puesta en escena. Que el texto se genere correctamente no significa que la entrega audiovisual esté completa.

Comprueba que cada ruta clave permita llegar al final previsto y verifica el estado del escenario tras cargar una partida guardada.

## <span id="experimental-images-voice-and-local-prototypes" class="project-doc-anchor" aria-hidden="true"></span><span id="flujo-de-trabajo-experimental-para-imagenes-doblaje-y-prototipos-locales" class="project-doc-anchor" aria-hidden="true"></span>Flujo de trabajo experimental para imágenes, doblaje y prototipos locales {#图片、配音与本地原型的实验流程}

En una vista previa de desarrollo disponible, abre el panel de recursos multimedia correspondiente desde el espacio de trabajo del autor. Define primero la necesidad, el uso previsto, la fuente y los derechos de uso. Los servicios de imagen y audio se configuran por separado. Guardar un requisito no envía automáticamente una solicitud.

1. En «Producción de imágenes» puedes gestionar fondos, familias de personajes, imágenes de referencia y originales candidatos. Las imágenes que solo sirven como referencia para la generación no se añaden automáticamente a la puesta en escena. Después de generar las imágenes, revisa primero los originales, su procedencia exacta y el registro de costes. Luego comprueba el uso previsto y los derechos de uso, y selecciona expresamente las imágenes que vas a usar.
2. Si necesitas hacer retoques localizados, verifica las imágenes de entrada, la receta y la versión resultante. Las operaciones locales, como combinar regiones de dos imágenes o retocar el primer plano y las expresiones, conservan las fuentes y los comprobantes. No adoptes directamente los resultados si el procesamiento sigue pendiente, si la revisión ha detectado un problema que impide la aprobación o si la fuente ha caducado. Poder consultar las solicitudes existentes no significa que estén habilitadas nuevas llamadas de imágenes en el entorno actual.
3. En «Solicitudes de doblaje por línea», selecciona 1～8 líneas del diálogo guardado. Verifica quién habla, las capacidades del servicio, las voces permitidas y la interpretación, e inicia expresamente la producción. Espera a que termine todo el lote antes de escuchar cada línea, comparar los originales con los resultados procesados y confirmar cuáles adoptas. No des por terminada la producción solo porque ya han aparecido archivos de audio.
4. En la puesta en escena, comprueba cómo se vinculan y se reproducen de forma superpuesta el doblaje, la música de fondo, el sonido ambiental y los efectos sonoros. Adoptar un elemento de audio no significa que todo el diálogo esté doblado. Si hay un fallo o una interrupción, reanuda el trabajo en las posiciones originales; se conservan los originales y las versiones anteriores.
5. Después de la prueba de juego, selecciona una partida guardada de una prueba completada en «Validación de la versión del prototipo local», comprueba las rutas y los recursos multimedia congelados y guarda expresamente el prototipo local. Inicia una partida guardada independiente a partir de esa versión. Crea un nuevo Build para hacer cambios; la versión anterior no se sobrescribe.

Usa una [copia de seguridad completa](/es/guides/backup-restore) al migrar y, tras la restauración, comprueba los recursos multimedia, las fuentes y las versiones congeladas. Las combinaciones de los nueve tipos de recursos multimedia y las comprobaciones de restauración del proyecto no sustituyen la validación narrativa, visual, sonora o comercial de cada obra. Referencia: [PR #219](https://github.com/yuanbw2025/storyforge/pull/219).

## <span id="current-boundaries" class="project-doc-anchor" aria-hidden="true"></span><span id="limites-actuales" class="project-doc-anchor" aria-hidden="true"></span>Límites actuales {#当前边界}

Las obras incluidas muestran un resultado jugable con tramas y recursos preparados a mano. Esto no significa que se puedan generar automáticamente obras de la misma calidad a partir de cualquier mundo. Los recursos sonoros y visuales requieren fuentes legales y servicios que realmente los admitan.

Sigue leyendo: [Flujo de trabajo común a los productos interactivos](/es/features/interactive/) · [Copia de seguridad y restauración](/es/guides/backup-restore).

## <span id="november-25-compact-library-and-production-pages" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-de-noviembre-biblioteca-de-obras-y-pagina-de-produccion-compactas" class="project-doc-anchor" aria-hidden="true"></span>25 de noviembre: Biblioteca de obras y página de producción compactas {#_11月25日-紧凑作品库与制作页}

La biblioteca de obras ofrece una barra compacta para crear y buscar obras, un aviso cuando no hay resultados y una opción para borrar la búsqueda. Los títulos largos se muestran completos en varias líneas, las áreas de producción y montaje tienen menos espacios en blanco innecesarios y los ejemplos usan la interfaz compacta del producto. No cambian las dimensiones del espacio de juego y del texto principal, la gestión de conflictos de guardado, el inicio explícito, la confirmación de propuestas ni el flujo de publicación. Basado en #585.

## <span id="november-19-draft-deletion-and-libraries" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-de-noviembre-eliminacion-de-borradores-y-biblioteca-de-obras" class="project-doc-anchor" aria-hidden="true"></span>19 de noviembre: eliminación de borradores y biblioteca de obras {#_11月19日-草稿删除与作品库}

Las bibliotecas de obras de rol de mesa y de AVG ya incluyen una opción de eliminación con confirmación. En las aventuras de texto solo se pueden eliminar los borradores de producción que no se hayan ejecutado. Haz primero una copia de seguridad y verifica el elemento: una vez confirmada, la eliminación no se puede deshacer. No se eliminarán el mundo original, la novela original ni otras obras. La eliminación se rechaza si el elemento ya se ha ejecutado, si ha cambiado de versión o si no pertenece al registro previsto. Actualizar la página no elude estas comprobaciones. Según #466.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-de-noviembre-comprobacion-del-guardado-la-restauracion-y-el-uso" class="project-doc-anchor" aria-hidden="true"></span>13 de noviembre: comprobación del guardado, la restauración y el uso {#_11月13日-保存、恢复与使用核对}

El guardado rápido solo se notifica como completado una vez que se ha escrito el punto de control. Se puede seguir guardando mientras se actualiza el estado del sonido. Restaurar o reanudar la tarea original no vuelve a generar los resultados guardados. Tras modificar los recursos, vuelve a validarlos con respecto a la versión original. Para el procesamiento local en primer plano, comprueba las herramientas realmente instaladas y el resultado del procesamiento. Si no hay un resultado válido, no des el trabajo por terminado con una imagen anterior ni con contenido provisional. Según [#320](https://github.com/yuanbw2025/storyforge/pull/320), [#401](https://github.com/yuanbw2025/storyforge/pull/401) y [#429](https://github.com/yuanbw2025/storyforge/pull/429).


> Vista previa: ya se han integrado el espacio de trabajo del autor, las revisiones de producción, la publicación y las partidas guardadas de los jugadores. La calidad literaria y audiovisual de la generación de uso general aún debe validarse obra por obra.

Acceso: «AVG → Biblioteca de obras». Puedes empezar por las [obras integradas que no requieren una API](/es/guides/examples) para familiarizarte con la ambientación y las opciones disponibles.
