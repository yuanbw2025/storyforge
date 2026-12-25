<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-playtest-and-export-your-first-text-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="crea-prueba-y-exporta-tu-primera-aventura-de-texto" class="project-doc-anchor" aria-hidden="true"></span>Crea, prueba y exporta tu primera aventura de texto {#制作、试玩并导出第一款文字冒险}

Las siguientes capturas se tomaron el 2 de diciembre de 2026 en la versión de desarrollo que se ejecutaba localmente, con un espacio de demostración ficticio y aislado y obras integradas. Haz clic en una imagen para ampliarla y consulta el pie de imagen para localizar el botón correspondiente. El plan del autor, las comprobaciones previas y las partidas con las obras integradas se indican por separado. Se han ocultado los nombres de dominio utilizados para la conexión.

Este tutorial está dirigido a autores: crea una aventura corta a partir de un mundo sellado, con un inicio, misiones, acciones y un desenlace, y luego verifica las partidas guardadas y los archivos de entrega. Las aventuras de texto están actualmente en vista previa; completar el proceso técnico no convierte automáticamente tu aventura en una obra recomendada por la comunidad.

Si quieres probar primero una historia ya hecha, consulta los [ejemplos que no requieren una API](/es/guides/examples). Uno de ellos, «Puerto Brumoso: la campana de la marea perdida», es un AVG. Para jugar a una aventura de texto, usa un paquete de juego de aventura de texto publicado que cumpla los requisitos. «Recuperar la llave del faro antes de la marea alta», más abajo, es solo un **ejemplo de objetivo de creación**. Tendrás que crear el juego tú; no confundas el registro local de desarrollo del proyecto insignia con un juego terminado que ya se incluye para descargar.

## <span id="_1-prepare-a-world-that-supports-a-short-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-prepara-un-mundo-que-pueda-servir-de-escenario-para-una-aventura-corta" class="project-doc-anchor" aria-hidden="true"></span>1. Prepara un mundo que pueda servir de escenario para una aventura corta {#_1-准备一个能支撑短冒险的世界}

Ve a «Motor de mundos → Mis mundos» y prepara unos pocos elementos relacionados: una persona que repara lámparas y busca una llave, un custodio, un muelle y un faro, la marea subiendo como telón de fondo y los hechos que la IA no puede reescribir. Después de comprobarlo todo, ve a «Versiones y archivado» para archivar el contenido.

El autor puede derivar explícitamente un borrador de mundo a partir de la novela y, después, revisarlo y sellarlo. Un borrador de novela no puede servir directamente como fuente formal del juego. La derivación no cambia la pertenencia de la novela original, y los cambios que se producen en el juego no se trasladan automáticamente al mundo.

Comprueba las llamadas a modelos de texto y el enrutamiento de tareas en los [Ajustes de modelos](/es/getting-started/model-config). Si decides usar ilustraciones, comprueba también el servicio de imágenes actual y el origen de los derechos de uso. Haz primero una [copia de seguridad completa](/es/guides/backup-restore) y reserva un presupuesto asumible para las llamadas. Consulta por separado las estimaciones de los modelos y las facturas de los proveedores.

[![En «Versiones y archivado», congela primero la revisión y publica una versión del mundo. Después, pásala a un producto concreto desde el lado derecho. En este paso aún no se crea ningún juego.](/images/tutorials/es/interactive/shared-world-release.png)](/images/tutorials/es/interactive/shared-world-release.png)

*Figura 1: En «Versiones y archivado», congela primero la revisión y publica una versión del mundo; después, transfiérela al producto concreto desde el panel derecho. En este punto aún no se ha creado el juego.*

## <span id="_2-save-the-brief-under-product-direction" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-abre-«orientacion-del-producto»-y-guarda-el-documento-de-produccion" class="project-doc-anchor" aria-hidden="true"></span>2. Abre «Orientación del producto» y guarda el documento de producción {#_2-进入-产品定向-保存制作简报}

En la página de versiones del mundo puedes hacer clic en «Enviar a aventura de texto» o ir a «Aventura de texto → Orientación del producto». Comprueba primero el «Espacio de creación». Si aparece «La producción automática de juegos requiere autorización para el proyecto», haz clic en «Activar explícitamente para el proyecto actual». Este interruptor abre el acceso a la producción para el proyecto actual; no sustituye la autorización de esta tarea. Al crear una nueva producción, selecciona la «WorldRelease congelada» correcta y después indica el objetivo de la obra, su alcance y los requisitos de recursos.

[![En «Orientación del producto», introduce el título, el protagonista y el objetivo inicial, y comprueba la calidad de producción, el alcance y los objetivos visuales.](/images/tutorials/es/interactive/adventure-direction.png)](/images/tutorials/es/interactive/adventure-direction.png)

*Figura 2: En «Orientación del producto», introduce el título, el protagonista y el objetivo inicial, y revisa la calidad de producción, el alcance y los objetivos visuales.*


La primera vez, puedes redactar las instrucciones creativas así:

> Crea una aventura portuaria de alcance limitado. El personaje del jugador se dedica a reparar luces y debe encontrar la llave antes de que suba la marea y decidir qué hacer con la luz apagada. Conserva la identidad del custodio y la disposición de los muelles. Incluso un fracaso debe dar paso a una situación nueva. Las decisiones deben tener condiciones que se puedan explicar, costes en recursos y resultados distintos, no solo cambiar la frase final.

En «Contrato de producto de la aventura de texto», usa el «Asistente rápido». Comprueba primero si el alcance predeterminado es adecuado y, a continuación, rellena lo siguiente:

| Ajuste | Cómo elegir |
| --- | --- |
| Tratamiento de las fuentes | Si tienes poco material, elige «Ampliar primero las fuentes escasas»; si ya tienes una ambientación detallada, elige «Conservar la profundidad de las fuentes abundantes». Si tienes un esquema de autor completo, elige la opción correspondiente. |
| Perspectiva narrativa | Elige la primera o la segunda persona y mantenla en todo el texto. |
| Visibilidad de las consecuencias | Para empezar, «Mostrar de forma explícita» facilita la comprensión de las condiciones, los costes y los resultados. |
| Experiencia emocional buscada | Por ejemplo: «Sentir urgencia al principio, ganarse la confianza al investigar y responder al final por las decisiones tomadas». |
| Requisitos de ilustración | Empieza por un nivel que puedas asumir. Debe ser posible terminar el juego solo con el texto. |

Cuando necesites cantidades exactas, cambia a «Controles avanzados» y comprueba cada ajuste: macrorregiones, regiones, lugares, escenas, misiones secundarias, eventos regionales, número mínimo de rutas viables y densidad de opciones. Cuanto mayores sean las cantidades, mayor suele ser el coste de producción y revisión; no lleves todos los ajustes al máximo solo por afán de «exhaustividad».

[![Desplázate hacia abajo hasta «Contrato de producto de la aventura de texto» para configurar el tratamiento de las fuentes, el punto de vista, la transparencia de las consecuencias y los objetivos emocionales.](/images/tutorials/es/interactive/adventure-wizard.png)](/images/tutorials/es/interactive/adventure-wizard.png)

*Figura 3: Desplázate hacia abajo hasta «Contrato de producto de la aventura de texto» para configurar el tratamiento de las fuentes, el punto de vista, la transparencia de las consecuencias y los objetivos emocionales.*


1. Lee y confirma los «Cuatro límites», comprueba las reglas, el estado de solo lectura de la fuente y los derechos sobre los materiales, y haz clic en «Analizar el punto de partida jugable». Esta operación lee el mundo sellado y ofrece sugerencias rastreables sin crear una compilación ni llamar a ningún modelo para producir contenido.

[![Una vez que hayas completado y confirmado los cuatro límites, haz clic primero en «Analizar el punto de partida jugable». Esto todavía no inicia la producción.](/images/tutorials/es/interactive/adventure-analysis-entry.png)](/images/tutorials/es/interactive/adventure-analysis-entry.png)

*Figura 4: Tras completar y confirmar los cuatro límites, haz clic primero en «Analizar puntos de partida jugables». Esto aún no inicia la producción.*


2. En «Punto de partida rastreable», elige un punto de partida adecuado para la obra: trama principal, subtrama, personaje o punto personalizado. Comprueba qué se leerá esta vez, qué debe conservarse y qué no puede modificarse.

[![Tras el análisis, consulta «Puntos de partida trazables» y elige la propuesta adecuada para esta obra. La opción seleccionada está resaltada.](/images/tutorials/es/interactive/adventure-starting-points.png)](/images/tutorials/es/interactive/adventure-starting-points.png)

*Figura 5: Tras el análisis, consulta «Puntos de partida rastreables» y selecciona la opción que mejor encaje con esta obra. La opción actual está resaltada.*


3. Haz clic en «Generar un informe de encargo estricto» y consulta el resumen de la revisión, la escala, los recursos multimedia y los asuntos pendientes. Resuelve los bloqueos y haz clic en «Guardar revisión del informe de encargo». Estos pasos preparan el informe de forma determinista; no producen contenido automáticamente. Antes de salir, comprueba que haya aparecido el registro de producción. Los datos del formulario que aún no se hayan guardado no cuentan como un informe guardado.

[![Tras el análisis, aparecen primero «Generar un brief estricto» y luego «Guardar la revisión del brief»; comprueba el resumen de la evaluación que aparece abajo antes de guardar.](/images/tutorials/es/interactive/adventure-brief-save.png)](/images/tutorials/es/interactive/adventure-brief-save.png)

*Figura 6: Tras el análisis, aparecen primero «Generar brief estricto» y luego «Guardar revisión del brief»; comprueba el resumen de la revisión que figura abajo antes de guardar.*

**Guardar el documento de requisitos aún no ha puesto en marcha la producción automática.**

## <span id="_3-authorize-separately-and-follow-production" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-autorizar-por-separado-y-dar-seguimiento-a-la-produccion-automatizada" class="project-doc-anchor" aria-hidden="true"></span>3. Autorizar por separado y dar seguimiento a la producción automatizada {#_3-单独授权-跟踪自动制作}

Ve a «Producción automática» y comprueba el registro de producción seleccionado, el resumen actual, el modelo y el presupuesto. Tras confirmarlos, pulsa «Autorizar como autor e iniciar la producción automática».

[![Tras guardar el documento de requisitos, aparece la acción independiente «El autor autoriza e inicia la producción automática». La captura se detiene antes del inicio y no muestra avances de producción inventados.](/images/tutorials/es/interactive/adventure-production-start.png)](/images/tutorials/es/interactive/adventure-production-start.png)

*Figura 7: Tras guardar el informe de producción, aparece la opción independiente «El autor autoriza e inicia la producción automatizada». La figura se detiene antes del inicio y no muestra avances de producción ficticios.*


La producción divide el trabajo en tareas para la historia, los personajes, las rutas y los finales, la trama principal y las secundarias, las misiones, el texto de las escenas, los diálogos, los recursos multimedia y más. Revisa las dependencias entre tareas, las respuestas originales y los materiales producidos. Una sola respuesta del modelo no significa que el juego entero esté terminado.

- **Pendiente de intervención del autor:** Abre la fuente, la propuesta o la referencia visual del personaje que corresponda y comprueba su contenido antes de enviar la confirmación.
- **Fallo:** Consulta el error de la tarea concreta y vuelve al punto de acceso original para revisarla, corregirla o continuar. La revisión avanzada en JSON solo se aplica a las tareas de texto fallidas que la página admite expresamente. Conserva su formato y sus identificadores estables.
- **Presupuesto insuficiente:** Conserva primero la ronda anterior y luego revisa el presupuesto o el documento de requisitos para crear una producción sucesora. No pulses Continuar repetidamente para probar suerte.
- **Resultado desconocido:** Consulta primero la tarea y la propuesta originales. No reenvíes una llamada de pago que quizá ya haya terminado.

Cuando vuelvas, selecciona el registro de producción original para continuar. No crees otro juego con el mismo nombre para reanudar la tarea.

## <span id="_4-check-playability-not-just-readable-prose" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-revisa-el-contenido-para-asegurarte-de-que-se-pueda-jugar-no-solo-leer" class="project-doc-anchor" aria-hidden="true"></span>4. Revisa el contenido para asegurarte de que se pueda jugar, no solo leer {#_4-审查内容-确保-能玩-而不只是-能读}

En el taller de revisión de artefactos de «Producción automática», abre uno por uno los elementos de la versión generada actual y compruébalos en relación con «Lugares y mapas», «Objetos, habilidades y acciones» y «Misiones y desenlaces»:

1. **Empieza con acción.** Los jugadores saben quiénes son, cuál es su objetivo actual, adónde pueden ir y qué hacer primero.
2. **Da a las misiones causas y consecuencias.** La misión principal, las secundarias y los eventos regionales no son simples repeticiones con otro nombre. Las misiones secundarias se aceptan antes de emprenderlas y completar una misión exige cumplir condiciones reales.
3. **Haz que las elecciones sean distintas.** Por ejemplo, negociar para conseguir una llave y buscar una alternativa deben tener requisitos o consecuencias diferentes. No basta con cambiar el texto de los botones.
4. **Mantén la coherencia del sistema de personajes.** Los atributos, habilidades, recursos, ranuras de equipo y objetos que exigen las reglas tienen datos correspondientes. Que se mencione un objeto en el texto no significa que ya esté en el inventario.
5. **Asegúrate de que las rutas puedan llegar a un desenlace.** Comprueba cómo se pasa del inicio a los finales, cómo se avanza tras un fallo y si el estado real determina a qué finales se puede acceder.

**Si la revisión indica que falta un lugar**, abre la escena indicada y comprueba el nombre exacto en el título, el resumen o los momentos narrativos. Si se llama «Puerto Viejo» y solo figura «el muelle», prueba con «el muelle de Puerto Viejo» y repite la revisión. Usa el nombre original para cada aviso incluso al cambiar el idioma de la interfaz.

Si hacen falta cambios, envíalos desde el punto de acceso a la revisión del artefacto actual y vuelve a comprobar las tareas y los resultados de ensamblaje que dependen de él. No modifiques directamente los paquetes de publicación congelados ni los archivos antiguos.

## <span id="_5-review-images-under-quality-and-assets" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-ve-a-«calidad-y-recursos»-y-revisa-las-imagenes-una-por-una" class="project-doc-anchor" aria-hidden="true"></span>5. Ve a «Calidad y recursos» y revisa las imágenes una por una {#_5-到-质量与素材-逐张审图}

Si hay imágenes, revisa primero la dirección visual y las referencias de los personajes. Después, examina cada imagen. Comprueba la identidad de los personajes, la ubicación, el contenido de la imagen, la legibilidad del texto, la fuente y los permisos de uso. Devuelve las imágenes que no cumplan los requisitos e indica claramente el problema. Acepta solo las que los cumplan.

Como autor, confirma cada imagen por separado y completa el acuse de revisión que exige la página. Superar la comprobación visual automática no significa que el autor haya visto la imagen. Subir, generar o aceptar una imagen tampoco significa que esté vinculada a la escena correcta; comprueba qué se muestra realmente durante la prueba de juego.

Revisa los bloqueos de la validación de calidad, aplica correcciones puntuales a las tareas que fallaron y vuelve a comprobar el trabajo posterior afectado. Si los personajes o los mapas han cambiado, no uses las conclusiones del control de calidad de la versión anterior para aprobar la nueva.

## <span id="_6-play-the-current-build-before-recording-real-acceptance" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-prueba-la-compilacion-actual-jugando-antes-de-introducir-los-resultados-reales-de-la-validacion" class="project-doc-anchor" aria-hidden="true"></span>6. Prueba la compilación actual jugando antes de introducir los resultados reales de la validación {#_6-先试玩当前-build-再填真实验收}

Usa la «versión de prueba sin publicar» del registro de producción actual y comprueba que aparezca identificada así en pantalla. Completa primero una de las rutas principales:

1. Lee la introducción, observa el lugar, habla con los personajes presentes y avanza con las acciones disponibles en ese momento.
2. Consulta el registro de misiones, acepta una misión secundaria y comprueba los cambios de etapa. Intenta realizar acciones cuyos requisitos no se cumplan y confirma que los avisos se entiendan.
3. Abre los paneles de personaje, inventario y equipo y comprueba qué ocurre al obtener, consumir y equipar objetos, así como al mejorar habilidades.
4. Guarda antes de una decisión clave, continúa hasta un final y luego comprueba una ruta distinta desde una rama o una partida guardada permitida.
5. Sal y vuelve a abrir la misma partida guardada. Comprueba la ubicación, las misiones, los objetos y la versión actual. Recargar la página no equivale a hacer una copia de seguridad completa.

En un reproductor que admita texto libre, describe qué quieres hacer, a quién y de qué manera. Revisa la acción a la que se ha asociado tu texto antes de confirmar. La narración de la IA no puede modificar directamente el estado que rigen las reglas. Tras cambiar de partida guardada, vuelve a la original para recuperar la propuesta inicial. No apliques resultados tardíos al nuevo progreso.

Vuelve a «Calidad y recursos» y completa las comprobaciones de aceptación reales que correspondan a este nivel de entrega. La prueba de juego de la ruta principal por parte del autor debe vincularse a una sesión real y a sus resultados. Para la «Aceptación de la cobertura de las pruebas con jugadores humanos», indica también la identidad de quienes hayan realizado las pruebas, sus sesiones y las declaraciones de independencia correspondientes. **No registres pruebas con jugadores humanos que no se hayan realizado.** Las entregas comerciales y los lanzamientos formales para la comunidad también deben cumplir los requisitos indicados en la página sobre rendimiento, ruta principal, pruebas de ambos roles con jugadores humanos y confirmación de cada imagen. El juego automatizado no sustituye estas comprobaciones.

## <span id="_7-publish-and-choose-the-right-export" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-publicacion-y-exportacion-elige-primero-el-entregable-adecuado" class="project-doc-anchor" aria-hidden="true"></span>7. Publicación y exportación: elige primero el entregable adecuado {#_7-发布和导出-先选对交付物}

Ve a «Publicación y exportación» y comprueba las evidencias relativas a esta versión, su calidad y sus recursos multimedia. Cuando se cumplan los requisitos, haz clic en «Volver a validar y publicar de forma atómica». Al congelar la versión se obtiene un ProductRelease que no cambia al editar el borrador. Elige el archivo según el uso previsto:

| Qué quieres hacer | Qué usar |
| --- | --- |
| Hacer una copia de seguridad de tu obra, de los datos de producción y del progreso local | Haz una copia de seguridad completa del proyecto y guárdala aparte en un lugar seguro |
| Permitir que otros usuarios de StoryForge instalen tu obra | Usa un paquete de juego para la comunidad o para la versión definitiva que pueda exportarse en las condiciones actuales; usa los paquetes de prototipo solo para los fines previstos |
| Permitir que los jugadores jueguen directamente en el navegador sin instalar StoryForge | Una vez que se cumplan los requisitos de exportación web independiente, usa «Exportar juego web independiente» |

El paquete completo del juego incluye las tramas, los personajes, las reglas y las imágenes que ya se han publicado. No incluye tus partidas guardadas, la configuración de la API ni el registro completo de producción. Las versiones no publicadas no se presentan como paquetes de lanzamiento oficiales. Si el botón de exportación no está disponible, lee primero los avisos sobre calidad, derechos y nivel de entrega.

**Tras exportar el paquete de la comunidad**, el panel muestra el resultado una sola vez. Comprueba el archivo y la versión en la carpeta de descargas antes de compartirlos. Exportar no publica la obra automáticamente. Si falla, revisa los requisitos de esa versión según el mensaje del panel antes de volver a intentarlo.

La exportación web independiente requiere una versión de lanzamiento real, recursos multimedia válidos y, según corresponda, la aprobación de una persona o la elegibilidad como candidato para la comunidad. Tras descargar el ZIP, **extrae el directorio completo y alójalo en un servidor HTTP/HTTPS**; no envíes solo un archivo HTML ni trates la apertura con doble clic mediante `file://` como el método habitual de ejecución. El reproductor utiliza contenido y reglas congelados, por lo que los jugadores no necesitan introducir tu clave del modelo. El reproductor no subirá el sitio automáticamente por ti.

Antes de la entrega, comprueba personalmente los archivos descargados. Importa el paquete del juego en un espacio de trabajo separado y autorizado o abre la versión web en la dirección donde está alojada, juega desde el inicio hasta el desenlace y prueba una vez a restaurar una partida guardada. Un cambio de dirección web, navegador o versión puede hacer que se utilice un espacio de almacenamiento distinto para las partidas guardadas. Conserva el paquete y la dirección anteriores.

[![Los botones del paquete del producto y de la página web independiente en «Publicar y exportar». En la captura aún no hay una versión publicada formalmente, por lo que los botones siguen desactivados. Antes de exportar, cumple los requisitos de publicación y entrega descritos arriba.](/images/tutorials/es/interactive/adventure-export-gates.png)](/images/tutorials/es/interactive/adventure-export-gates.png)

*Figura 8: botones del paquete del producto y de la página web independiente en «Publicación y exportación». En la imagen todavía no hay una Release oficial, por lo que los botones siguen deshabilitados. Antes de exportar, completa el control de publicación y entrega descrito arriba.*

## <span id="_8-revise-content-while-preserving-the-old-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-revisa-una-parte-y-conserva-la-version-anterior" class="project-doc-anchor" aria-hidden="true"></span>8. Revisa una parte y conserva la versión anterior {#_8-修订一处内容-保留旧版}

Inicia una revisión puntual a partir del contenido confirmado en el registro de producción original. Indica qué debe cambiar y cuál es el resultado esperado, y genera una nueva propuesta para su revisión. Una vez aprobada, rehace solo las partes afectadas, repite la validación de aceptación y vuelve a publicar. Se conservan las compilaciones, las versiones publicadas y las partidas guardadas anteriores. Las partidas antiguas no pasan automáticamente a la nueva versión.

Para hacer cambios precisos en el texto sin perder las ilustraciones existentes, despliega «Revisar la versión definitiva y conservar las ilustraciones (avanzado)». Selecciona primero «Descargar la versión definitiva actual en formato editable». Modifica solo los textos, las tareas o las opciones permitidos y conserva los ID estables y las versiones. Tras volver a importarla, compara los cambios y comprueba qué imágenes se conservan. Una vez confirmado, selecciona «Crear una revisión y volver a revisarla». Si la fuente ha cambiado, vuelve a descargar la versión definitiva actual. No cambies a mano el número de versión para forzar la importación.

## <span id="common-blockers" class="project-doc-anchor" aria-hidden="true"></span><span id="obstaculos-frecuentes" class="project-doc-anchor" aria-hidden="true"></span>Obstáculos frecuentes {#常见卡点}

| Síntoma | Qué hacer primero |
| --- | --- |
| No hay mundos para seleccionar | Sellar y seleccionar la versión exacta y comprobar a qué espacio de trabajo pertenece |
| Se puede guardar el documento de encargo, pero no iniciar la producción | Revisar los puntos pendientes, los cuatro límites, el modelo y el presupuesto |
| La producción se detiene antes de las imágenes | Comprobar la dirección visual y las referencias de los personajes pendientes de revisión, así como la tarea concreta |
| Hay texto, pero ninguna opción ejecutable | Revisar cómo se han ensamblado las misiones, las escenas y las reglas en la compilación actual y comprobar los bloqueos; no editar a mano los datos de ejecución |
| La prueba de juego tiene éxito, pero la exportación definitiva sigue sin estar disponible | Comprobar la publicación formal, la revisión humana, el rendimiento, los recursos multimedia y los requisitos de entrega; superar la vista previa no equivale a superar todos los controles |
| La exportación web indica que no se ha compilado la plantilla del reproductor | Usar la compilación o distribución correcta que incluya la plantilla. Conservar el proyecto sin modificar los datos para eludir el control |

**Comprobación final:** guarda la fuente correcta y el documento de requisitos; inicia el proceso de forma explícita; abre y revisa el resultado real; completa la ruta principal y la recuperación; cumple los requisitos del nivel de entrega elegido; comprueba que puedes encontrar la versión oficial y el archivo que realmente se puede descargar. Para más información sobre las limitaciones actuales y las mejoras anteriores, consulta la [descripción general de la aventura de texto](/es/features/interactive/text-adventure).
