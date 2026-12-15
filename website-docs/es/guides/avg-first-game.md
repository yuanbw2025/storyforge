<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-your-first-avg-from-your-own-text-and-assets" class="project-doc-anchor" aria-hidden="true"></span><span id="crea-tu-primer-avg-con-tus-propios-textos-y-recursos" class="project-doc-anchor" aria-hidden="true"></span>Crea tu primer AVG con tus propios textos y recursos {#用自己的文本和素材做第一个-avg}

## <span id="first-play-both-preset-paths-before-changing-them" class="project-doc-anchor" aria-hidden="true"></span><span id="antes-de-modificar-un-ajuste-preestablecido-por-primera-vez-juega-estas-dos-rutas-hasta-el-final" class="project-doc-anchor" aria-hidden="true"></span>Antes de modificar un ajuste preestablecido por primera vez, juega estas dos rutas hasta el final {#第一次改预设-先把这两条路线试玩通}

**«Lectura lineal y escenario»:** Conserva las reglas predeterminadas para el primer montaje. El estado inicial es «Luces apagadas». Selecciona «Encender las luces» para pasar a «Luces encendidas». La variable booleana `lit` pasa de falso a verdadero y el escenario cambia de una paleta nocturna a una diurna. Comprueba este recorrido antes de modificar los diálogos, el título y el fondo. Así podrás distinguir si los problemas se deben a las reglas o al material nuevo.

**«Decisiones, conocimientos y objetos»:** Delante del escritorio, abre la mochila. Elige primero «Examinar el sobre», luego «Mostrárselo al custodio» y por último «Confirmar la entrega». No puedes completar la entrega sin examinar el sobre. Al examinarlo, el jugador descubre el sello; al mostrarlo, el custodio también se entera. Solo entonces se cumplen las condiciones para la entrega. También existe el final «Seguir custodiándolo». Recorre ambas rutas por separado y comprueba los cambios en los objetos, los conocimientos y las relaciones.

### <span id="change-rules-not-only-choice-labels" class="project-doc-anchor" aria-hidden="true"></span><span id="cambiar-la-regla-no-solo-el-texto-del-boton" class="project-doc-anchor" aria-hidden="true"></span>Cambiar la regla, no solo el texto del botón {#修改规则而不是只改按钮文字}

En «Reglas del sistema» puedes cambiar los valores iniciales de las variables, los límites numéricos inferiores y superiores y los títulos de las escenas. Los valores iniciales se aplican a las partidas nuevas y no modifican automáticamente las partidas guardadas. Editar el texto de una opción solo cambia lo que se muestra; las transiciones, las condiciones y los efectos siguen rigiéndose por las reglas.

Para añadir o eliminar escenas o cambiar condiciones, despliega «Configuración avanzada: reglas completas, scripts y puesta en escena». Modifica la configuración válida existente elemento por elemento y conserva schema, version y los identificadores utilizados en las referencias cruzadas. Si cambias el campo key de una escena, actualiza también las referencias a esa escena en los scripts, los puntos de entrada o las acciones. Tras aplicar la configuración avanzada, guárdala antes de continuar. Si la validación falla, sigue trabajando en el borrador para corregir los errores sin iniciar el ensamblaje.

### <span id="make-media-actually-appear-on-stage" class="project-doc-anchor" aria-hidden="true"></span><span id="haz-que-las-imagenes-se-vean-y-los-sonidos-se-oigan-en-escena" class="project-doc-anchor" aria-hidden="true"></span>Haz que las imágenes se vean y los sonidos se oigan en escena {#让图片和声音真的出现在舞台上}

Primero importa los recursos en «Recursos» e indica su nombre, uso, fuente y licencia. Después, en «Puesta en escena y doblaje», añade fondos, imágenes de personajes, ilustraciones CG o sonidos. Para cada intervención, elige **el punto del diálogo, el momento (antes, durante o después de la frase), el recurso y la duración**. Las imágenes de personajes también requieren indicar el personaje y su posición horizontal. Si no hay recursos del tipo correspondiente, el botón está deshabilitado. Subir un recurso no hace que aparezca automáticamente.

Empieza por asignar un fondo a la primera línea de diálogo. Monta el conjunto, compruébalo con una prueba de juego y después añade los elementos de puesta en escena uno a uno. Si necesitas generar voces, consulta los requisitos reales de acceso en la [Guía de imagen y sonido](/es/guides/avg-ai-media). No modifiques datos para habilitar un botón ni eludas las restricciones de un experimento que aún no esté disponible.


Este tutorial sigue el recorrido «Ensamblaje de sistemas y efectos (experimental)» para crear una versión que puedas probar, guardar y restaurar en StoryForge. Empieza con el texto del autor y recursos importados legalmente. No hace falta activar las fábricas experimentales de imágenes y sonido. AVG sigue en fase de vista previa. Este tutorial no promete generar con un solo clic un juego comercial ni un paquete de instalación independiente.

## <span id="expected-results" class="project-doc-anchor" aria-hidden="true"></span><span id="que-deberias-obtener-al-terminar" class="project-doc-anchor" aria-hidden="true"></span>Qué deberías obtener al terminar {#做完后应当得到什么}

Tendrás un borrador editable, un registro de producción confirmado elemento por elemento, una vista previa jugable y tu propia partida guardada. Son registros distintos: cambiar el borrador no actualiza automáticamente una vista previa anterior, y guardar el progreso de la partida no guarda los cambios de autor que aún no se han enviado.

## <span id="_1-prepare-and-select-a-world-version" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-prepara-y-selecciona-una-version-del-mundo" class="project-doc-anchor" aria-hidden="true"></span>1. Prepara y selecciona una versión del mundo {#_1-准备并选择世界版本}

1. Ve a «Motor de mundos → Mis mundos», elige o crea un mundo y completa los personajes, los lugares y el trasfondo necesarios para esta escena. No hace falta escribir primero una enciclopedia entera.
2. En «Versiones y archivado», comprueba la versión y archívala. No basta con guardar un borrador del mundo para usarlo como fuente en la producción formal de un AVG. Consulta los pasos detallados en [Motor de mundos](/es/features/world-engine).
3. Abre «AVG → Biblioteca de obras → Nuevo AVG». En la página «Motor de mundos», elige la versión exacta que acabas de archivar y haz clic en «Seleccionar esta versión». Si no hay opciones, vuelve a la página del mundo y termina de archivarla en vez de crear nuevos AVG repetidamente.

## <span id="_2-save-the-creative-direction" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-guardar-la-orientacion-de-la-produccion" class="project-doc-anchor" aria-hidden="true"></span>2. Guardar la orientación de la producción {#_2-保存制作方向}

Ve a «Mesa de producción → Historia y experiencia» e indica el título de la obra, el papel del jugador o el protagonista, el inicio y el objetivo principal, el aspecto de la experiencia que quieres destacar, la relación de aspecto y la duración prevista. Para empezar, puedes crear una escena breve: por ejemplo, el protagonista decide si entrega el sobre a la persona encargada de custodiarlo o si se lo queda.

Abre «Rutas y objetivos de los finales» y define los límites de las decisiones y los objetivos de los finales. Haz clic en «Guardar plan de producción» o «Guardar y continuar». El resultado esperado es que se haya guardado el registro del plan; en este punto no se generan automáticamente todos los diálogos, imágenes ni sonidos. Usa «Conversación sobre el plan» solo cuando necesites ayuda del modelo para debatir el plan y revisa las propuestas antes de confirmar. El resultado de la conversación tampoco es la versión oficial del juego.

## <span id="_3-open-assembly-and-choose-a-preset" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-abre-el-banco-de-montaje-y-selecciona-un-ajuste-preestablecido" class="project-doc-anchor" aria-hidden="true"></span>3. Abre el banco de montaje y selecciona un ajuste preestablecido {#_3-打开组装工作台并选预设}

En «Flujo de producción», ve a «Ensamblaje de sistemas y efectos (experimental)» y haz clic en «Abrir el banco de trabajo de sistemas y efectos». Para ensamblarlos como autor no es necesario seleccionar la opción contigua «Activar la producción automática para esta obra».

En «Configuración del proyecto», selecciona «Lectura lineal y escenario» o «Opciones, conocimientos y objetos». La primera opción sirve para probar primero que los diálogos funcionen; la segunda permite ver cómo los objetos y las condiciones afectan a las opciones disponibles. Un ajuste preestablecido es un punto de partida para el proyecto, no tu obra original terminada. Decide cuál usar antes de revisar el borrador: si cambias de ajuste varias veces, se sustituirá el modelo que estás editando.

Haz clic en «Guardar borrador de edición» y espera el mensaje «Borrador guardado». «Cargar versión guardada» sirve para volver a abrir un borrador existente, no para conservar datos introducidos que aún no se han guardado.

## <span id="_4-edit-dialogue-choices-and-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-editar-los-dialogos-las-opciones-y-las-reglas" class="project-doc-anchor" aria-hidden="true"></span>4. Editar los diálogos, las opciones y las reglas {#_4-修改对白、选项和规则}

1. Entra en «Diálogos y opciones», selecciona una escena y edita el texto y el hablante de cada intervención. Para la narración, selecciona «Narrador». Usa «Añadir intervención» para añadir diálogo y «Eliminar esta intervención» para quitar una intervención que no necesites.
2. Edita el texto visible de las opciones existentes. Para cambiar el destino de una rama, una condición o un efecto, modifica la estructura correspondiente en «Configuración avanzada: reglas completas, scripts y puesta en escena» y haz clic en «Aplicar la configuración avanzada al borrador de edición». Este campo no admite código ejecutable; las estructuras no válidas se rechazarán.
3. Entra en «Reglas del sistema» y comprueba los valores iniciales y los intervalos numéricos de las variables. Si una opción requiere cierta información, un objeto o una condición, asegúrate de que el jugador pueda conseguir la información o el objeto, o cumplir la condición, antes de llegar a esa opción. Cambiar solo el texto de la opción no modifica automáticamente sus condiciones.
4. Guarda el borrador. Para empezar, conserva los identificadores estables de las escenas, los personajes y las intervenciones del ajuste preestablecido para evitar que queden destinos sin resolver por cambiar solo los nombres de las referencias. Después de cambiar la estructura, sigue las indicaciones de la comprobación completa en la interfaz. No modifiques las credenciales manualmente para eludir los errores.

## <span id="_5-import-assets-and-configure-staging" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-importar-recursos-y-configurar-la-puesta-en-escena" class="project-doc-anchor" aria-hidden="true"></span>5. Importar recursos y configurar la puesta en escena {#_5-导入素材并配置演出}

Abre «Recursos», selecciona un archivo, indica el nombre del recurso, su uso previsto, los detalles de procedencia y autorización y el texto alternativo, y luego usa la opción de importación del panel. Puedes seleccionar explícitamente un recurso existente para sustituirlo. Subir un archivo no basta para vincularlo al escenario.

Abre «Puesta en escena y doblaje» y comprueba las relaciones y la sincronización de la escena y los diálogos actuales con fondos, personajes y audio. Las imágenes usadas solo como referencias y las empleadas en la puesta en escena tienen usos distintos; revisa las posiciones de reproducción y las superposiciones de audio. Para una primera prueba puedes completar una configuración predefinida sin recursos generados y luego añadir tus propios recursos uno a uno para localizar los problemas con mayor facilidad. Consulta [Imágenes y sonido para AVG](/es/guides/avg-ai-media) para conocer los pasos de producción con IA.

## <span id="_6-prepare-start-and-adopt-individually" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-preparar-iniciar-y-aceptar-los-elementos-uno-por-uno" class="project-doc-anchor" aria-hidden="true"></span>6. Preparar, iniciar y aceptar los elementos uno por uno {#_6-准备、开始并逐项采用}

1. En «Producción y pruebas de juego», guarda todos los cambios y confirma la fuente del mundo y la lista de escenas y recursos. Rellena la «Declaración sobre los datos aportados por el autor».
2. Haz clic en «Preparar el plan de producción» y revisa «Plan de producción actual y límites de los recursos que se van a emplear». Si el botón no está disponible, atiende primero cualquier dato sin guardar, la falta de un mundo o el registro de producción que siga abierto.
3. Haz clic en «Confirmar el plan e iniciar el ensamblaje». Solo este paso autoriza esta producción. No significa que se haya aceptado todo el contenido.
4. Revisa primero las «Reglas del sistema», luego el guion de cada escena y, por último, «Puesta en escena y recursos multimedia». Para cada elemento, haz clic en «Guardar propuesta», despliégala para ver su contenido exacto, compruébalo, marca la casilla de la declaración y haz clic en «Confirmar la aceptación». Si un botón posterior no está disponible porque falta una confirmación previa, vuelve atrás y resuelve esa dependencia sin volver a iniciar la producción.
5. Una vez aceptados todos los elementos obligatorios, haz clic en «Ejecutar el ensamblaje y generar una nueva vista previa». No continúes hasta que aparezca «La nueva vista previa está congelada. Ya puedes empezar la prueba de juego». Si la operación falla, los datos originales siguen disponibles. Usa el mensaje de error para subsanar lo que falta.

## <span id="_7-play-save-and-revise" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-pruebas-de-juego-partidas-guardadas-y-correcciones" class="project-doc-anchor" aria-hidden="true"></span>7. Pruebas de juego, partidas guardadas y correcciones {#_7-试玩、存档和返修}

Haz clic en «Jugar a esta vista previa». Comprueba el orden del texto, los personajes y fondos, las condiciones de cada opción, las escenas de destino y los finales. Guarda el progreso en «Jugar → Partidas guardadas y rutas» y luego carga la partida para comprobar que se restaura la misma versión.

Para cambiar los diálogos o los recursos, vuelve a la página de producción y selecciona «Empezar la revisión desde esta vista previa». Guarda los cambios y prepara una nueva versión. Se conservan la vista previa y la partida guardada anteriores. Si ya has empezado pero necesitas cambiar de plan, usa «Detener, conservar el ensamblaje actual y preparar una nueva versión». No manipules directamente los registros de ejecución.

## <span id="_8-preserve-results-and-understand-release-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-conservacion-de-resultados-y-limites-de-publicacion" class="project-doc-anchor" aria-hidden="true"></span>8. Conservación de resultados y límites de publicación {#_8-保留成果与发布边界}

Haz clic en «Exportar copia de seguridad completa» y guarda el archivo fuera del navegador. Una copia de seguridad no es un reproductor independiente. Cuando se cumplan los requisitos, continúa con «Publicación y versiones» o «Validación de la versión del prototipo local». Algunos flujos de trabajo visuales o sonoros profesionales aún no permiten publicar prototipos locales: solo puedes probarlos y hacer copias de seguridad. Sigue las indicaciones que se muestran.

## <span id="troubleshoot-by-symptom" class="project-doc-anchor" aria-hidden="true"></span><span id="si-te-atascas-busca-la-causa-segun-el-sintoma" class="project-doc-anchor" aria-hidden="true"></span>Si te atascas, busca la causa según el síntoma {#卡住时按现象查}

| Síntoma | Qué comprobar primero | Siguiente paso |
| --- | --- | --- |
| No hay ninguna versión del mundo | ¿Solo guardaste un borrador? | Vuelve al motor de mundos, sella el mundo y elige una versión |
| Botón de inicio desactivado | Borrador, mundo, registro de producción actual y avisos de funciones experimentales | Guarda y atiende cada aviso sin crear registros duplicados |
| Botón de confirmación de la propuesta desactivado | Aceptación en la etapa anterior y declaración de verificación del autor | Revisa la propuesta exacta y acéptala expresamente |
| Hay una imagen pero no aparece en el escenario | Uso previsto en la representación, vínculos con escenas y personajes y versión de la vista previa actual | Corrige los vínculos y genera una nueva vista previa |
| Sigue apareciendo el contenido anterior tras actualizar | ¿Guardaste un borrador, una propuesta o una versión congelada? | Continúa desde el registro correcto sin sobrescribir el archivo anterior |
| No hay botón para exportar un juego independiente | ¿El flujo actual solo admite la vista previa local? | Conserva una copia de seguridad completa; el paquete del proyecto no es un instalador |
