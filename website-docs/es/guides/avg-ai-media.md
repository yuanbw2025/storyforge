<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="avg-produce-images-and-voice-and-bind-them-to-staging" class="project-doc-anchor" aria-hidden="true"></span><span id="avg-producir-imagenes-y-doblaje-e-integrarlos-en-la-puesta-en-escena" class="project-doc-anchor" aria-hidden="true"></span>AVG: producir imágenes y doblaje e integrarlos en la puesta en escena {#avg-生产图片、配音并接入演出}

## <span id="route-failures-to-the-right-control" class="project-doc-anchor" aria-hidden="true"></span><span id="a-que-paso-volver-primero-segun-el-tipo-de-fallo" class="project-doc-anchor" aria-hidden="true"></span>A qué paso volver primero según el tipo de fallo {#哪种失败先回哪里处理}

| Síntoma | Comprobaciones y acciones |
| --- | --- |
| No aparece el botón Generar o un aviso indica que el experimento está desactivado | Este punto de acceso no está disponible por ahora. Conserva los resultados existentes y no cambies manualmente el interruptor para eludir la restricción |
| Una imagen importada no aparece en la prueba de juego | En la puesta en escena, vincula un recurso del tipo correcto en el punto adecuado del diálogo y con la sincronización adecuada. Después, genera una nueva vista previa |
| El botón de sprites de personaje no está disponible | Revisa tanto la lista de personajes como los recursos de tipo sprite de personaje. Una imagen de fondo normal no se puede vincular como sprite de personaje |
| El aspecto del personaje cambia de un plano a otro | Comprueba las referencias del personaje y del vestuario, la versión del recurso que se aceptó y los requisitos del plano |
| El doblaje de una intervención no coincide con el texto | Comprueba el texto asociado a line y la pista de audio aceptada. Editar el diálogo no vuelve a generar la pista existente |
| El servicio indica un error o no se conoce el resultado | Conserva la solicitud o el candidato original. Revisa primero el servicio y la ejecución original antes de decidir si envías una nueva solicitud |
| El audio existente se puede escuchar, pero no se puede aceptar ni publicar | La reproducción de solo lectura y la admisión en la producción actual son distintas. Sigue las condiciones de disponibilidad que muestra la interfaz actual |

En la escucha de prueba, comprueba al menos los nombres, las pausas, la expresión de las emociones y el final de las frases largas. No apruebes recursos en bloque tras escuchar solo el primer segundo. En las imágenes, comprueba los personajes, la utilería, el texto y que el sujeto principal esté intacto; no te limites a mirar las miniaturas. Registra qué recurso y qué vista previa superaron la revisión. Tras cada revisión, vuelve a comprobar los diálogos o planos asociados.


Termina primero de preparar el borrador, las fuentes y las reglas de [Tu primer AVG](/es/guides/avg-first-game). Este tutorial explica un flujo adicional para los recursos multimedia, no otro proceso de producción narrativa. Poder consultar los requisitos o ver archivos o un botón de generación no significa que el entorno actual permita iniciar la generación, adoptar el resultado o publicarlo. En las funciones experimentales, sigue las indicaciones que se muestren y no modifiques los indicadores locales para eludir las restricciones.

## <span id="prepare-three-things" class="project-doc-anchor" aria-hidden="true"></span><span id="prepara-primero-tres-cosas" class="project-doc-anchor" aria-hidden="true"></span>Prepara primero tres cosas {#先准备三件事}

- Guarda primero el texto y los diálogos. Luego determina qué escenas necesitan fondos, qué personajes necesitan sprites y qué líneas necesitan doblaje. Si modificas una línea más adelante, vuelve a revisar su doblaje original.
- Comprueba por separado los servicios de texto, imágenes y doblaje. Que la prueba de la API de texto funcione no significa que las API de imágenes o audio estén disponibles. Llama al servicio correspondiente solo después de iniciar explícitamente la generación; puede haber cargos.
- Documenta la procedencia, el uso previsto y los derechos de uso de los recursos. Las imágenes que solo sirven como referencia para la generación no se convierten automáticamente en sprites para la escena, y el autor debe revisar los resultados generados.

## <span id="a-images-from-requirements-to-stage" class="project-doc-anchor" aria-hidden="true"></span><span id="a-imagenes-de-los-requisitos-al-escenario" class="project-doc-anchor" aria-hidden="true"></span>A. Imágenes: de los requisitos al escenario {#a-图片从需求到舞台}

1. En el banco de montaje, entra en «Recursos» y busca «Producción de imágenes» o «Planificación visual profesional (experimental)», según cuál esté disponible. Si el panel no aparece, está desactivado o indica que no se puede ejecutar, guarda primero los requisitos y sigue el proceso de importación con tus propios recursos de uso legítimo. Pulsar Generar repetidamente no resolverá el problema.
2. Especifica el propósito, las referencias, los objetivos y los vínculos de imagen para cada personaje o escena. Si se trata de un plan profesional, comprueba primero el alcance visual y la versión actuales. Si una vista previa existente necesita retoques, vuelve a la página de producción, elige «Iniciar una revisión a partir de esta vista previa» y guarda.
3. Revisa los requisitos y los límites de recursos del lote y, a continuación, ejecuta explícitamente el plan o la tarea de imagen que se haya confirmado. No inicies otro lote para sobrescribir una solicitud en curso.
4. Espera a que lleguen los resultados y termine la producción. Después comprueba las imágenes originales, la versión exacta, la procedencia y el consumo. Trata por separado los fallos y los resultados desconocidos: si el resultado es desconocido, consulta primero la tarea original y los registros de recuperación, sin reenviar la solicitud automáticamente.
5. Abre la revisión visual y comprueba la composición, la coherencia de los personajes, el uso de transparencias y del primer plano, las dimensiones, los derechos y los elementos bloqueantes. Después, selecciona explícitamente la imagen que vas a usar. Que exista un archivo no significa que haya superado la revisión ni que se haya adoptado.
6. Si necesitas combinar zonas de dos imágenes, procesar un primer plano o retocar una expresión, comprueba las imágenes de entrada, la receta, el resultado y las pruebas del procesamiento. Si faltan herramientas locales o un resultado válido, detén ese procesamiento y conserva los originales. No presentes una imagen antigua como si fuera el resultado de un procesamiento nuevo.
7. Vuelve a «Puesta en escena y doblaje» para comprobar cómo se vinculan las escenas, los personajes y las líneas de diálogo a las imágenes reales. Después, abre «Producción y prueba de juego», vuelve a confirmar las propuestas afectadas y genera una nueva vista previa. La integración solo se completa cuando ves el escenario en pantalla.

## <span id="b-per-line-voice-from-requirements-to-listening" class="project-doc-anchor" aria-hidden="true"></span><span id="b-doblaje-linea-por-linea-de-los-requisitos-a-la-revision-del-audio" class="project-doc-anchor" aria-hidden="true"></span>B. Doblaje línea por línea: de los requisitos a la revisión del audio {#b-逐句配音从需求到审听}

1. Abre «Requisitos de doblaje por intervención» y selecciona entre 1 y 8 intervenciones de los diálogos guardados. Comprueba quién habla, el timbre de voz, lo que admite el servicio y la interpretación. Si hace falta, indica los parámetros de esta ejecución, como la velocidad del habla.
2. Guarda y revisa los requisitos del lote. Si aparece «La producción experimental de doblaje aún no está disponible» o «La validación y la publicación del prototipo de doblaje están desactivadas», puedes guardar los requisitos y consultar el historial, pero no des por hecho, al seguir el tutorial, que se puede generar audio nuevo o usar el prototipo local.
3. Cuando el entorno actual lo permita, ejecuta explícitamente las tareas de doblaje confirmadas y espera a que termine todo el lote. «Dejar de esperar» conserva los registros; no demuestra que el servidor haya cancelado el trabajo ni que no haya habido cargos.
4. Reproduce cada intervención por separado en el panel de revisión de audio. Compara el audio original con el procesado y comprueba si faltan intervenciones, si hay errores de lectura, cómo suenan las voces de los personajes, si se han cortado los principios o los finales y si el volumen es correcto. Después, adopta explícitamente los resultados que apruebes. Si aparecen archivos de audio mientras la producción sigue en curso, espera primero a que termine.
5. En la puesta en escena, comprueba a qué intervención está vinculado cada clip de doblaje. Revisa por separado cuándo suenan la música de fondo, el sonido ambiental y los efectos sonoros. Adoptar un clip de audio no dobla todos los diálogos. Tras modificar una intervención, vuelve a revisar su doblaje original; no lo reutilices solo porque el archivo conserve el mismo nombre.
6. Genera una nueva vista previa y pruébala jugando desde el principio. Comprueba qué ocurre realmente con el sonido al cambiar de intervención, al pausar y al reanudar una partida guardada.

## <span id="c-accept-and-revise" class="project-doc-anchor" aria-hidden="true"></span><span id="c-validar-el-resultado-y-seguir-editando" class="project-doc-anchor" aria-hidden="true"></span>C. Validar el resultado y seguir editando {#c-验收和继续修改}

Cuando exista y esté abierta la «Validación de la versión local del prototipo», selecciona la partida guardada de una prueba de juego que se haya completado en esta vista previa. Comprueba la ruta, los recursos multimedia congelados y las declaraciones, y guarda el prototipo. El cierre de los talleres de audio o de elementos visuales no debería impedir la reproducción en modo de solo lectura de una versión existente que cumpla los requisitos, pero esta vez sí puede impedir una nueva generación, la adopción o la validación del prototipo.

Una revisión crea una versión nueva sin modificar la anterior. Tras importar una copia de seguridad, si aparece «Volver a verificar las pruebas visuales importadas» o «Volver a verificar las pruebas de audio importadas», usa primero esa opción para revisar los resultados existentes. No se vuelven a generar ni se concede una nueva autorización. Antes de migrar, [exporta una copia de seguridad completa](/es/guides/backup-restore) y conserva las imágenes originales, el audio y las versiones.

## <span id="comprobar-una-grabacion-larga-tras-restaurar-una-copia" class="project-doc-anchor" aria-hidden="true"></span>Comprobar una grabación larga tras restaurar una copia {#恢复后怎样核对长音频}

Durante el montaje y la restauración, la verificación usa menos memoria temporal y sigue exigiendo que el audio original coincida byte a byte. Si se solicita, elige «Volver a verificar la prueba de audio importada» y revisa la línea vinculada en «Audio y puesta en escena». Escucha el inicio y el final y avanza una línea para detectar solapamientos. Si falla la verificación, conserva el original y la copia de seguridad. Revisa la versión sin sustituir el original por un archivo recomprimido.

## <span id="completion-checklist" class="project-doc-anchor" aria-hidden="true"></span><span id="lista-de-comprobacion-final" class="project-doc-anchor" aria-hidden="true"></span>Lista de comprobación final {#完成清单}

- Cada imagen aprobada tiene un uso concreto, una fuente y una versión exacta; se muestra realmente en el escenario.
- Cada clip de audio aprobado se ha escuchado y vinculado con la línea de diálogo correcta; la música de fondo y los efectos de sonido no se superponen por error.
- Se han jugado las rutas clave y se han cargado partidas guardadas; se ha comprobado la vista previa actual, no un ejemplo ni una versión anterior.
- Conserva una copia de seguridad; deja que los autores o los jugadores juzguen la calidad artística y no tomes las comprobaciones automáticas como una validación estética.
