<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="built-in-works-and-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="obras-y-ejemplos-incluidos" class="project-doc-anchor" aria-hidden="true"></span>Obras y ejemplos incluidos {#内置作品与示例}

## <span id="try-an-example-step-by-step" class="project-doc-anchor" aria-hidden="true"></span><span id="sigue-estos-pasos-para-empezar" class="project-doc-anchor" aria-hidden="true"></span>Sigue estos pasos para empezar {#第一次体验按这几步操作}

1. Abre «Inicio → Obras de ejemplo», elige el tipo de producto y comprueba si la obra necesita un modelo. Los ejemplos sin API no requieren que introduzcas antes una clave del modelo. El primer inicio de sesión en el cliente por correo electrónico es independiente de la configuración de la API del modelo.
2. Para leer directamente, abre el ejemplo. Si la interfaz ofrece «Crear una copia de prueba» o «Confirmar el inicio», lee las indicaciones antes de continuar. No des por hecho que todos los ejemplos se copiarán a tu biblioteca.
3. En una obra interactiva, recorre un tramo corto, guarda la partida, sal y continúa desde esa misma partida. Comprueba las pistas que has conseguido y tu ubicación. Empezar otro viaje no es lo mismo que continuar una partida guardada.
4. Para modificar el contenido, utiliza una copia independiente cuando esté permitido o crea tu propia obra. El reproductor de ejemplos no es un editor de uso general. Para transferir el progreso, utiliza la opción de copia de seguridad completa.

Puedes empezar por Puerto Brumoso: Las campanas de la marea perdida, que no requiere API. La partida de rol de mesa Puerto Brumoso: La última luz cuenta con un Guardián de IA, por lo que necesitas tu propia conexión a un modelo. Si una imagen no se carga, comprueba primero la conexión de red y el mensaje de error que aparece, conserva las partidas guardadas y no borres los datos del sitio.


## <span id="movement-and-resources-in-bundled-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="comprobacion-de-movimientos-y-recursos-en-las-obras-integradas" class="project-doc-anchor" aria-hidden="true"></span>Comprobación de movimientos y recursos en las obras integradas {#内置作品的移动与资源核对}

El movimiento en «Huellas de marea» y «Afelio» se calcula según el tiempo real transcurrido, de modo que el límite por fotograma ya no lo ralentiza de forma perceptible a bajas tasas de fotogramas. El teclado, el joystick táctil y la búsqueda de rutas al pulsar en el suelo siguen usando las comprobaciones de colisión existentes. Los recursos publicados de «Cresta de sal» se verifican con el hash de cada archivo y los viajes existentes conservan su versión original. Si el juego va a tirones o se produce un error de recursos, conserva primero las partidas guardadas y los datos exactos del error. No borres los datos del navegador como solución. Según [#342](https://github.com/yuanbw2025/storyforge/pull/342) y [#375](https://github.com/yuanbw2025/storyforge/pull/375).


Accede desde «Inicio → Obras de ejemplo» o desde la biblioteca de obras del producto correspondiente. Los ejemplos muestran resultados reales y cómo leerlos e interactuar con ellos. No implican que todos los modelos puedan generar automáticamente los mismos resultados.

## <span id="fog-harbor-the-lost-tide-bells-雾港-失潮钟声" class="project-doc-anchor" aria-hidden="true"></span><span id="puerto-bruma-las-campanas-de-la-marea-perdida" class="project-doc-anchor" aria-hidden="true"></span>Puerto Bruma: Las campanas de la marea perdida {#《雾港-失潮钟声》}

Hay dos modos de juego: aventura de texto y AVG. Ambos son obras integradas, escritas de antemano, y no requieren configurar la API de un modelo. Al iniciar el modo de forma explícita desde la página, accedes a una experiencia independiente con sus propias partidas guardadas.

Durante la partida no hay diálogos generados por el modelo ni doblaje. Completar uno de los títulos incluidos no significa que el editor de juegos de texto de propósito general esté terminado.

## <span id="fog-harbor-the-last-lamp-雾港-最后一盏灯" class="project-doc-anchor" aria-hidden="true"></span><span id="«puerto-de-niebla-la-ultima-luz»" class="project-doc-anchor" aria-hidden="true"></span>«Puerto de Niebla: la última luz» {#《雾港-最后一盏灯》}

Un adelanto para la comunidad de rol de mesa, con una IA en el papel de Guardián, investigación, compañeros, secretos y decisiones sobre el desenlace. Las funciones de IA requieren un servicio de modelos disponible. Revisa la configuración y los costes antes de entrar.

El servicio público multijugador en línea aún no se ha desplegado. No trates la mesa de rol de la obra como si fuera una plataforma multijugador pública ya operativa.

## <span id="salt-ridge-night-of-the-cutoff-盐脊-断流之夜" class="project-doc-anchor" aria-hidden="true"></span><span id="«cresta-de-sal-la-noche-en-que-ceso-la-corriente»" class="project-doc-anchor" aria-hidden="true"></span>«Cresta de Sal: la noche en que cesó la corriente» {#《盐脊-断流之夜》}

Entra desde «Mundo abierto de texto → Probar primero Cresta de sal: La noche en que se detuvo la corriente». No hace falta elegir un espacio de trabajo ni configurar un modelo. Al empezar por primera vez se crean una publicación y una partida guardada independientes. Más adelante podrás retomar la partida donde la dejaste.

Esta obra de demostración de mundo abierto está integrada en la rama principal. Muestra la exploración, las misiones y los desenlaces mediante contenido preparado. Eso no significa que el flujo de producción general haya superado todas las comprobaciones de aceptación con modelos reales y revisores humanos. Para tu propia obra, sigue el [flujo de producción de mundos abiertos de texto](/es/features/interactive/open-world).

«Las islas de las campanas de marea: La última luz» es una demo inédita que el autor conserva en local. El código para mostrarla y restaurarla ya se ha integrado en la rama principal, pero la obra en sí, sus imágenes y sus partidas guardadas no se incluyen automáticamente en las instalaciones nuevas ni cuentan entre las obras integradas que se muestran aquí. Para consultar otras obras en desarrollo local, véase el [registro de desarrollo de fusiones pendientes](/es/updates/development-status).

## <span id="three-3d-narrative-games" class="project-doc-anchor" aria-hidden="true"></span><span id="tres-juegos-narrativos-en-3d" class="project-doc-anchor" aria-hidden="true"></span>Tres juegos narrativos en 3D {#三款-3d-叙事游戏}

Encontrarás «Juegos narrativos integrados» en la página para jugadores de «Mundo abierto de texto». No hace falta crear antes un espacio de trabajo, configurar una API ni instalar un motor de juego externo. Los tres juegos no se muestran en la página de inicio.

- **Huella de marea: Entre dos sonidos**: un relato breve independiente de unos 4–5 minutos. Examina la línea de agua, recoge las herramientas y abre las compuertas en el orden correcto para llevar a cabo por tu cuenta dos rutas de rescate.
- **Huella de marea: La última luz**: una historia de fantasía costera en diez capítulos, con una trama principal de al menos 30 000 caracteres chinos, al menos 500 líneas de diálogo distintas y cuatro finales.
- **Afelio: El muelle número siete**: una historia de ciencia ficción en el espacio profundo en diez capítulos, con una trama principal de al menos 30 000 caracteres chinos y al menos 500 líneas de diálogo distintas. Incluye acertijos relacionados con el equipo, rutas secundarias y cuatro finales.

Te recomendamos empezar por «Entre dos sonidos». En el ordenador, puedes moverte con WASD, las flechas o haciendo clic, y pulsar E para interactuar con algo cercano. En el móvil, toca los botones de la pantalla. En Ajustes encontrarás exploración textual, gráficos ligeros y opciones de lectura. El contenido independiente del juego solo se prepara cuando lo inicias explícitamente por primera vez. Puedes continuar después de recargar la página; iniciar otro viaje o crear una rama desde un punto de control conserva la partida guardada original. Usa una copia de seguridad completa del proyecto para transferir el progreso: los datos del navegador no se sincronizan automáticamente entre dispositivos.

La trama principal sigue la historia fija incluida en el repositorio. No hay diálogos de texto libre con un modelo ni voces para los personajes. La narrativa larga solo ofrece sonido ambiental procedimental opcional, y la narrativa breve aún no tiene sonido. Estas obras no significan que la generación de propósito general de mundos abiertos de texto esté terminada. Descarga `main` con esta actualización o una versión posterior; los archivos comprimidos de versiones antiguas no recibirán automáticamente el contenido nuevo.

## <span id="the-last-letter-末班来信" class="project-doc-anchor" aria-hidden="true"></span><span id="«la-carta-del-ultimo-tren»" class="project-doc-anchor" aria-hidden="true"></span>«La carta del último tren» {#《末班来信》}

Abre el cómic animado de 50 segundos desde «Cómic → Biblioteca de obras» o «Inicio → Obras de ejemplo → Cómic». Puedes reproducirlo a pantalla completa con sonido y comparar fotogramas fijos. No se necesita ninguna API y no se escribe nada en tus obras. Los cuatro cómics existentes en formato de páginas se pueden seguir leyendo página a página y descargando.

Este vídeo de demostración se preparó de antemano y no implica que el producto actual pueda generar automáticamente animaciones de calidad equivalente. Para saber cómo verlo y qué limitaciones tiene, consulta [De novela a cómic](/es/features/comic).

## <span id="creative-product-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="ejemplos-de-productos-de-creacion" class="project-doc-anchor" aria-hidden="true"></span>Ejemplos de productos de creación {#创作产品示例}

Las bibliotecas de narrativa breve, guiones, cómics y otras obras dan acceso a ejemplos. Al leerlos, fíjate en la estructura de la obra terminada, los criterios de revisión y el formato de entrega. Si quieres hacer cambios, usa la copia de prueba independiente que ofrece la interfaz o una obra propia y comprueba primero qué elemento está abierto.

Siguiente paso: [Elige un producto](/es/getting-started/choose-product) · [Empieza en cinco minutos](/es/getting-started/quick-start).
