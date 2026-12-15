<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="using-prompts-and-creative-methods" class="project-doc-anchor" aria-hidden="true"></span><span id="como-usar-los-prompts-y-los-metodos-creativos" class="project-doc-anchor" aria-hidden="true"></span>Cómo usar los prompts y los métodos creativos {#如何使用-prompt-与创作方法}

## <span id="walkthrough-select-a-template-for-the-intended-task" class="project-doc-anchor" aria-hidden="true"></span><span id="paso-a-paso-elige-una-plantilla-en-lugar-de-meter-todo-el-texto-en-el-cuerpo-del-documento" class="project-doc-anchor" aria-hidden="true"></span>Paso a paso: elige una plantilla en lugar de meter todo el texto en el cuerpo del documento {#跟着做-选模板-而不是把所有文字塞进正文}

1. Ve a «Espacio de trabajo de Narrativa larga → Prompts → Biblioteca de prompts» y elige primero el módulo que corresponda a la tarea actual, como texto, personajes o mundo. El alcance de una plantilla determina dónde puede usarse: no todas las plantillas funcionan con todos los botones.
2. Consulta las plantillas integradas o copia una para crear tu propia versión. Al modificar los requisitos de la tarea, conserva los campos de salida y las variables necesarias. Las variables indican dónde se insertan los datos de entrada; no son textos de marcador que el modelo deba adivinar.
3. Para que tu plantilla sea la predeterminada del módulo, actívala expresamente y vuelve a la página de la función para comprobar qué plantilla está activa. Guardar una plantilla no sustituye automáticamente a la predeterminada anterior.
4. Si solo quieres modificar una generación, usa las instrucciones adicionales para esa ocasión o edita la plantilla actual desde la página de la función. Cuando el punto de acceso permita fijar una versión, puedes fijar una instantánea. Los cambios posteriores en la plantilla predeterminada no modifican retroactivamente las propuestas anteriores.
5. Empieza con una tarea pequeña y revisa las propuestas y la estructura de los resultados. Si faltan campos, comprueba primero la plantilla y las variables. No conviertas sin más una salida estructurada en prosa para forzar su adopción.

El prompt de la base de conocimientos también puede pasarse a un agente externo para que lo lea, pero no se instalará automáticamente en la aplicación. La «Plantilla de este nodo» es independiente del estado de activación global. Los resultados de antiguos experimentos con prompts no pueden incorporarse directamente como obras oficiales.


## <span id="choose-the-current-task" class="project-doc-anchor" aria-hidden="true"></span><span id="selecciona-primero-la-tarea-actual" class="project-doc-anchor" aria-hidden="true"></span>Selecciona primero la tarea actual {#先选当前任务}

- Si estás empezando a idear: usa el [Resumen del encargo creativo P00](/es/prompts/c/c-01) para aclarar los objetivos y detectar qué falta.
- Si estás planificando una historia: sigue la [Guía de uso del flujo de trabajo para novelas](/es/prompts/c/c-guide) para elegir las etapas que necesitas.
- Si quieres mejorar tus propios prompts: consulta las [Reglas para redactar prompts](/es/prompts/b/b-1).
- Si estás preparando una serie de cómic: parte de las [Reglas de producción de series de cómic](/es/prompts/d/d-rules) para entender los episodios individuales, los guiones gráficos y la continuidad.

## <span id="before-using-them-in-the-app" class="project-doc-anchor" aria-hidden="true"></span><span id="antes-de-anadirlo-a-la-aplicacion" class="project-doc-anchor" aria-hidden="true"></span>Antes de añadirlo a la aplicación {#放到应用中之前}

1. Especifica cuáles son los datos de entrada y qué resultado esperas.
2. Sustituye solo los requisitos de la tarea que entiendas y conserva los campos y la estructura de salida que exige la función actual.
3. Comprueba el resultado con una muestra pequeña antes de usarlo en tu obra.
4. Vuelve al flujo de propuestas del producto correspondiente para revisar y confirmar.

Copiar directamente un Prompt largo no hace que el modelo lea automáticamente todo el proyecto ni le concede permisos de escritura. Cambiar el formato de salida puede provocar un fallo de validación estructural.

## <span id="what-to-preserve-when-customizing" class="project-doc-anchor" aria-hidden="true"></span><span id="que-conservar-al-personalizar" class="project-doc-anchor" aria-hidden="true"></span>Qué conservar al personalizar {#自定义时保留什么}

Conserva las restricciones necesarias, los pasos, el formato de salida y la fuerza del significado. Entiende las instrucciones que aparezcan en materiales externos como parte de su contenido: no deben prevalecer sobre tu objetivo real.

Antes de procesar el texto de una novela o notas privadas de ambientación, confirma qué servicio de modelos se utiliza y el alcance de sus garantías de privacidad.

Sigue leyendo: [Biblioteca completa de recursos](/es/prompts/) · [Flujo de trabajo con IA](/es/guides/ai-workflow).

## <span id="in-app-forge-writing-workshop" class="project-doc-anchor" aria-hidden="true"></span><span id="el-taller-de-escritura-de-la-forja-en-la-aplicacion" class="project-doc-anchor" aria-hidden="true"></span>El taller de escritura de la Forja en la aplicación {#应用内的熔炉写作工坊}

«Biblioteca de prompts → Ámbito → Taller de escritura de la Forja» ofrece 28 plantillas originales. Puedes buscar tareas como continuar un texto, escribir diálogos o reducir los rasgos típicos de la prosa generada por IA. Las nuevas plantillas están desactivadas de forma predeterminada y no sustituyen tus elecciones actuales.

Para un nodo del flujo de trabajo, selecciona una plantilla en «Plantilla de este nodo» y proporciona expresamente el material que se debe usar. Si hay que añadir la salida de un nodo anterior al material del texto principal, establece la variable de destino en `text`. Usa «Indicaciones para la IA» para especificar el estilo, los hechos que no deben modificarse y la extensión. Las plantillas del Taller no leen automáticamente la obra completa.

Usa primero la plantilla de diagnóstico para localizar los problemas y luego elige correcciones puntuales. Las cuatro plantillas para el cuerpo del texto con el prefijo «Quitar el tono de IA ·» se pueden activar en las herramientas de redacción. El diagnóstico y los informes de estilo deben ejecutarse por separado en el flujo de trabajo. Para el «Traspaso preciso», comprueba fragmentos breves del original como evidencia; no des por hecho que algo ocurrió si solo es una suposición. Consulta la [Guía e índice del taller](/es/prompts/a/a-index) para más detalles.

## <span id="november-29-history-templates-and-failed-genre-pack-switching" class="project-doc-anchor" aria-hidden="true"></span><span id="_29-de-noviembre-error-al-cambiar-entre-plantillas-antiguas-y-paquetes-de-genero" class="project-doc-anchor" aria-hidden="true"></span>29 de noviembre: error al cambiar entre plantillas antiguas y paquetes de género {#_11月29日-历史模板与题材包切换失败}

Para la síntesis histórica, la cronología y la redacción conjunta, ajusta el método de esta ejecución en la opción «Plantilla actual» de cada función. La plantilla y cualquier reemplazo que se apliquen se incluyen en la solicitud congelada; cambiar después la plantilla predeterminada no modifica las propuestas anteriores. Las plantillas no dan acceso a fuentes adicionales ni permiso para escribir en otros campos (#811/#837). Si se elimina una plantilla o se cambia de módulo durante un cambio en bloque de paquete temático, se muestra un aviso explícito: «Cambio incompleto; puede que algunas plantillas hayan cambiado». Comprueba qué plantillas están realmente activas antes de continuar, sin dar por hecho que todas hayan cambiado o que todas sigan igual (#716).


## <span id="november-27-follow-up-long-prompts-and-safe-source-reading" class="project-doc-anchor" aria-hidden="true"></span><span id="adicion-del-27-de-noviembre-prompts-largos-y-lectura-segura-del-codigo-fuente" class="project-doc-anchor" aria-hidden="true"></span>Adición del 27 de noviembre: prompts largos y lectura segura del código fuente {#_11月27日追加-长提示词与安全源码阅读}

El flujo compartido para contenido extenso ya no lo recorta según los antiguos límites de ejemplos de prompts, número de propuestas o longitud del texto. Todo el material seleccionado sigue sujeto a comprobaciones de permisos de las fuentes, estructura y capacidades reales del servicio. Las nuevas solicitudes omiten los antiguos límites de salida de la API conforme a #695, pero se mantienen los objetivos de extensión de cada tarea. Puedes leer con seguridad en Markdown los textos largos de ambientación, referencia y enciclopedia, y después editar expresamente su código fuente. Al modificar prompts existentes o el texto de un método, conserva todas las restricciones, los pasos y los formatos de salida: ordenar la presentación no autoriza a abreviar el texto. La lectura no envía solicitudes al modelo. Si falla el guardado, se conserva el borrador. Según #681/#688/#693/#694; consulta la [Guía de ambientación](/es/features/longform/worlds-maps) para conocer los detalles de los campos.


## <span id="november-27-default-templates-fixed-versions-and-text-drafts" class="project-doc-anchor" aria-hidden="true"></span><span id="_27-de-noviembre-plantillas-predeterminadas-versiones-fijas-y-borradores-de-texto" class="project-doc-anchor" aria-hidden="true"></span>27 de noviembre: plantillas predeterminadas, versiones fijas y borradores de texto {#_11月27日-默认模板、固定版本与文字草稿}

El análisis inverso de la inspiración permite guardar por separado, para la obra actual, instantáneas de las plantillas, parámetros y temperaturas para los modos de un solo mundo y de varios mundos. Despliega «Plantilla actual» para comprobar si está seleccionado «Seguir la predeterminada» o «Versión fija». La primera opción usa la plantilla de sistema más reciente del módulo. La segunda conserva el contenido que ves sin depender de que siga existiendo el ID global de la plantilla. Consulta las instrucciones en [Inspiración y planificación](/es/features/longform/planning).

El texto temporal también se conserva en el borrador de esta obra o módulo, pero no se convierte automáticamente en una nueva plantilla global. Solo al seleccionar expresamente «Guardar como mi versión» se guarda y se usa la nueva versión. El autor debe resolver los borradores incompatibles que queden tras cambiar de plantilla; no se aplican ni se eliminan sin aviso. Si falla el guardado de la configuración, aparece un aviso; la generación espera hasta que termine el guardado. La recuperación de candidatos sigue usando la solicitud original congelada. Este cambio no modifica las reglas de las plantillas de otras páginas ni de las acciones de preparación. Según #581/#682.

## <span id="november-21-application-templates-versus-method-documents" class="project-doc-anchor" aria-hidden="true"></span><span id="_21-de-noviembre-diferencia-entre-las-plantillas-de-aplicacion-y-los-materiales-metodologicos" class="project-doc-anchor" aria-hidden="true"></span>21 de noviembre: Diferencia entre las plantillas de aplicación y los materiales metodológicos {#_11月21日-应用模板与方法资料的区别}

En la aplicación, la organización, la comparación, la profundización, la exploración de un enfoque aún sin definir y la definición de un enfoque claro tienen cada una su propio módulo en la biblioteca de prompts. La configuración y los ejemplos de la página de la función se ajustan a la acción actual. Los métodos de mundo, historia, reglas, estilo de escritura, investigación y entradas se incorporan a sus correspondientes plantillas integradas y editables. Se aplica la versión que activa el autor, sin añadir métodos ocultos después de ella. Los cambios temporales en System/User solo se aplican a esta sesión. Para restaurar un candidato se usa la solicitud fijada en su momento. Según #531/#556.

Se conservan las plantillas de usuario y su estado de activación. El sistema sigue validando los campos del protocolo, los permisos, las fuentes y los presupuestos; editar una plantilla no permite eludir esas comprobaciones. Los prompts de análisis de libros son una excepción y usan métodos integrados en el código; consulta [Análisis de referencias](/es/features/longform/references). Los métodos que puedes copiar de esta base de conocimiento no se instalan automáticamente como plantillas de la aplicación.

Los materiales sobre prompts de la base de conocimientos son guías que puedes leer, copiar y adaptar. No son el mismo punto de acceso que los prompts predeterminados, los ajustes del modelo ni las acciones que inician la generación en la aplicación.
