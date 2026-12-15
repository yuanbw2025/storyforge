<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="current-capabilities-and-maturity" class="project-doc-anchor" aria-hidden="true"></span><span id="capacidades-y-madurez-actuales-del-producto" class="project-doc-anchor" aria-hidden="true"></span>Capacidades y madurez actuales del producto {#当前产品能力与成熟度}

## <span id="choose-an-entry-using-current-status" class="project-doc-anchor" aria-hidden="true"></span><span id="como-elegir-por-donde-empezar-ahora" class="project-doc-anchor" aria-hidden="true"></span>Cómo elegir por dónde empezar ahora {#当前怎么选入口}

Referencia de verificación: 2026-12-02, rama principal `b3676f7b`; el estado se ha comprobado con el [catálogo actual de productos](https://github.com/yuanbw2025/storyforge/blob/b3676f7bcbf882d390f6813717a0c715484be677/src/lib/product/product-catalog.ts). Consulta primero la tabla de productos de abajo y luego sigue los [tutoriales por tarea](/es/guides/tutorials) para pasar a la práctica.

El catálogo marca como publicados Narrativa larga, Narrativa breve, Guion, Cómic, Cómic animado y el Motor de mundos. Los productos basados en nodos y los interactivos están en vista previa, y los experimentos del mercado están ocultos de forma predeterminada. En AVG, comprueba por separado si se pueden consultar los registros históricos de recursos multimedia, si está disponible el montaje manual y qué botones de producción están habilitados en ese momento. Ver un panel no significa que estén habilitados los experimentos de producción de imágenes, doblaje o sonido. El inicio de sesión con una cuenta de la comunidad y el envío de contribuciones también son independientes de los complementos experimentales y del mercado comercial.


## <span id="examples-are-not-general-purpose-capability" class="project-doc-anchor" aria-hidden="true"></span><span id="considerar-por-separado-los-ejemplos-y-las-capacidades-generales" class="project-doc-anchor" aria-hidden="true"></span>Considerar por separado los ejemplos y las capacidades generales {#示例与通用能力分开看}

[Puerto de la Niebla: Las campanas de la marea perdida](/es/guides/examples) es una obra lista para jugar que no necesita API y ofrece mecánicas de aventura de texto y de AVG. Se puede jugar de principio a fin, pero eso no significa que todas las funciones generales de creación de juegos estén completas.

| Producto | Estado | Resultados actuales y límites |
| --- | --- | --- |
| [Narrativa larga paso a paso](/es/features/longform/) | Publicado | Del planteamiento al manuscrito, con organización después de cada capítulo, memoria y seguimiento del impacto de las revisiones; la calidad literaria sigue dependiendo del criterio del autor |
| [Narrativa breve](/es/features/shortform) | Publicado | De la intención creativa a la revisión editorial, con reescritura dirigida, congelación de versiones y exportación |
| [De novela a guion](/es/features/screenplay) | Publicado | Congelación de la fuente, adaptación profesional, doble revisión y exportación en formato de guion |
| [De novela a cómic](/es/features/comic) | Publicado | Guion, diseño de páginas y viñetas, rotulación, recursos visuales y versiones; las funciones de imagen dependen del servicio utilizado |
| [Materiales para cómics animados](/es/features/motion-drama) | Publicado | División en episodios, guiones gráficos, materiales y herramientas para cada plano; no incluye generación de vídeo ni vídeos terminados |
| [Motor de mundos](/es/features/world-engine) | Publicado | Edición semántica independiente, derivación, archivado de versiones y acceso de lectura neutro |
| [Creación con nodos](/es/features/nodes) | Vista previa | Reutiliza las funciones de narrativa larga; se sigue verificando la interoperabilidad completa entre modos |
| [Juego de rol de mesa](/es/features/interactive/ttrpg) | Vista previa | Creación, pruebas abiertas, dirección de partidas con IA, reglas, partidas guardadas y narración; el multijugador público en línea no está desplegado |
| [Chat con personajes](/es/features/interactive/character-chat) | Vista previa | Vista previa técnica de texto e imágenes con un solo personaje, memoria de relaciones, paquetes de experiencia y ramificaciones; quedan por validar la estabilidad de las conversaciones de varios turnos y la coherencia del personaje entre imágenes |
| [Pueblo con IA](/es/features/interactive/ai-town) | Vista previa | Vida de los habitantes, horarios, relaciones y reproducción; quedan por verificar el comportamiento del modelo a largo plazo y la calidad de los materiales |
| [Aventura de texto](/es/features/interactive/text-adventure) | Vista previa / En desarrollo | La producción profesional, la revisión de materiales, la publicación y la ejecución están integradas de principio a fin; quedan por validar los modelos reales y la experiencia con jugadores humanos |
| [AVG](/es/features/interactive/avg) | Vista previa | Montaje manual, puesta en escena, pruebas de juego y reanudación; la producción de imágenes, doblaje y sonido está disponible mediante opciones experimentales y la calidad profesional debe validarse en cada obra |
| [Mundo abierto de texto](/es/features/interactive/open-world) | Vista previa / En desarrollo | Las herramientas de creación específicas, la interfaz de juego, la IA en tiempo de ejecución y la demostración de Cresta Salina están integradas; quedan pendientes la calibración con modelos reales y la validación de ambos finales con jugadores humanos |
| Mercado comunitario | Experimental | El mercado está oculto por defecto y es independiente del inicio de sesión y del envío de contribuciones de la comunidad. Su existencia no implica sincronización en la nube ni servicios comerciales |

## <span id="shared-boundaries" class="project-doc-anchor" aria-hidden="true"></span><span id="limites-comunes-a-todos-los-productos" class="project-doc-anchor" aria-hidden="true"></span>Límites comunes a todos los productos {#所有产品共同的边界}

- Los datos creativos principales se conservan sobre todo en el dispositivo. Haz una copia de seguridad antes de cambiar de entorno.
- La IA utiliza tu propio servicio de modelos, que puede generar cargos. El autor revisa y confirma los candidatos.
- Las referencias entre mundos y obras tienen versiones explícitas. Los cambios posteriores no se sincronizan automáticamente en todas partes.
- Actualmente no se garantiza que la IA nunca olvide nada, que las obras no tengan contradicciones ni que se complete automáticamente un producto final de calidad comercial.

Referencias para las comprobaciones iniciales: [Catálogo de productos](https://github.com/yuanbw2025/storyforge/blob/c101170c/src/lib/product/product-catalog.ts) · [Línea base de capacidades](https://github.com/yuanbw2025/storyforge/blob/c101170c/docs/roadmap/CAPABILITY-BASELINE.md).

En esta ronda también se revisaron todas las ramas locales. El trabajo aún no integrado, conservado solo en local o cuya equivalencia histórica está por comprobar figura en el [registro de desarrollo pendiente de integración](/es/updates/development-status). No se cuenta entre las funciones de la rama principal indicadas arriba.

## <span id="november-27-follow-up-covers-complete-materials-and-source-editing" class="project-doc-anchor" aria-hidden="true"></span><span id="adicion-del-27-de-noviembre-portada-materiales-completos-lectura-y-edicion" class="project-doc-anchor" aria-hidden="true"></span>Adición del 27 de noviembre: portada, materiales completos, lectura y edición {#_11月27日追加-封面、完整资料与阅读编辑}

Las tarjetas de obras de narrativa larga ya permiten generar una sola portada con IA, previsualizarla y adoptarla explícitamente, así como recuperarla a partir de una imagen devuelta o de la respuesta original guardada. Consulta [Portadas de obras](/es/features/longform/planning) para conocer las conexiones actuales a los servicios de imágenes y los límites de coste. Se han eliminado las antiguas cuotas de contenido largo compartido, nodos y revisión editorial. Para las salidas automáticas, la capacidad desconocida de los servicios y las tareas anteriores, sigue consultando [Configuración de modelos](/es/getting-started/model-config). Los campos largos de ambientación, referencias y enciclopedia amplían la compatibilidad con la visualización segura de Markdown y la edición del texto fuente. La importación de referencias del proyecto ahora avisa si hay duplicados dentro de la obra, y «Mis comentarios» actualiza enseguida su estado sin conexión. #695 elimina los antiguos ajustes de salida de la API y los límites de revisión restantes. En #696, la propuesta solo se puede consultar cuando el borrador se ha guardado de verdad (#681/#685/#688/#689/#691/#692/#693/#694/#695/#696).

La revisión abarcó hasta `27d3dffc`. No se ascendió ningún estado del catálogo de productos (publicado, en vista previa o experimental). Las pruebas de recuperación del proyecto de portada, la generación efectiva de imágenes en línea, la calidad artística, el 037 completo y la calidad en ejecuciones prolongadas se validan por separado. Consulta el [Registro de desarrollo](/es/updates/development-status) para ver las tareas de desarrollo local pendientes.


## <span id="november-13-current-capability-review" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-de-noviembre-revision-de-las-funciones-actuales" class="project-doc-anchor" aria-hidden="true"></span>13 de noviembre: revisión de las funciones actuales {#_11月13日-当前能力核对}

El acceso a las funciones experimentales de comunidad y comercio habilitadas explícitamente en local sigue sujeto a los controles existentes. Tras cambiar de cuenta o de servicio, primero se consulta la relación actual; un estado de favorito recibido con retraso no puede enviar un cambio en nombre de la cuenta nueva. Al reintentar el envío de formularios extensos en chino, se reutiliza el identificador del envío original. En una recompra posterior a un reembolso, se consulta el derecho vigente y se conserva el historial de reembolsos. Estas funciones experimentales están ocultas por defecto y su categoría en el catálogo de productos no ha subido. Referencias: [#313](https://github.com/yuanbw2025/storyforge/pull/313) y [#338](https://github.com/yuanbw2025/storyforge/pull/338).

Esta revisión llegó hasta `c101170c`: el lote de correcciones no elevó los niveles de madurez del catálogo de productos. Las guías correspondientes ya reflejan el guardado, la adopción y la recuperación para la narrativa larga y los nodos, la importación de referencias, las fuentes de los mundos, las copias de seguridad, los cómics y cómics animados, los productos interactivos y la configuración de modelos. La calidad del contenido generado por los modelos, el rendimiento en ejecuciones prolongadas y la aceptación manual de cada obra se siguen comprobando por separado. El acceso desde los puntos de entrada se rige por los canales actuales y los interruptores experimentales del catálogo de productos; acceder manualmente no permite eludir los requisitos de procedencia, confirmación del autor o presupuesto.


> Fecha de los registros de verificación anteriores que figuran a continuación: 13 de noviembre de 2026 · Referencia de main en ese momento: c101170c. La versión oficial, la rama main actual y la versión desplegada en línea pueden diferir; consulta las [notas de versión](/es/updates/compatibility).

«Publicado» mantiene el estado del catálogo de productos actual: se puede acceder al flujo principal declarado para el producto. No indica un nuevo número de versión semántica ni garantiza la calidad del modelo. «Vista previa» indica que hay una implementación utilizable, pero aún falta verificar la experiencia completa. «Experimental» no implica ningún compromiso para el uso cotidiano.
