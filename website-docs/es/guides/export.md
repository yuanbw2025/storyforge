<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="export-delivery-and-sharing" class="project-doc-anchor" aria-hidden="true"></span><span id="exportacion-entrega-y-uso-compartido" class="project-doc-anchor" aria-hidden="true"></span>Exportación, entrega y uso compartido {#导出、交付与分享}

## <span id="choose-the-entry-and-file-for-your-delivery-goal" class="project-doc-anchor" aria-hidden="true"></span><span id="elegir-el-punto-de-acceso-y-los-archivos-segun-lo-que-se-deba-entregar" class="project-doc-anchor" aria-hidden="true"></span>Elegir el punto de acceso y los archivos según lo que se deba entregar {#按交付目标选择入口与文件}

| Qué quiero hacer | Cómo hacerlo | Qué comprobar tras la exportación |
| --- | --- | --- |
| Dar a alguien una obra de narrativa larga para que la lea | Ve a Narrativa larga → Versiones y exportación y elige el texto principal en Markdown o TXT | Orden de los volúmenes y capítulos, inicio y final, párrafos y formato |
| Restaurar un espacio de trabajo completo | Ve a Inicio → Datos y copias de seguridad, selecciona el espacio de trabajo y exporta el proyecto completo en JSON | El archivo se descarga correctamente; al restaurarlo se crea una copia independiente |
| Compartir la versión definitiva de una obra de narrativa breve | Publica la obra tras completar las comprobaciones y selecciona la versión correspondiente para exportarla | Número de versión, texto principal, revisión editorial y lista de comprobación de entrega |
| Pasar un guion a un programa de escritura de guiones | Publica primero una versión inmutable del guion y después elige Fountain, FDX o la impresión en PDF | Escenas, personajes, diálogos y saltos de página |
| Entregar un cómic | Decide primero si vas a entregar la versión de guion gráfico o la versión visual y luego elige un formato compatible con esa versión | Orden de las páginas, imágenes que faltan, diálogos y fuentes |
| Crear un cómic animado con una herramienta externa | Usa el paquete de adaptación a la herramienta para copiar los prompts plano por plano y organizar los materiales de referencia | Ranuras, versiones de los materiales, duración y estados inicial y final |
| Compartir o probar una obra interactiva | En la página de publicación del producto correspondiente, selecciona una versión que haya superado las comprobaciones | Confirma que realmente se admite un paquete jugable o una exportación independiente; comprueba las partidas guardadas por separado |

Comprueba siempre la obra actual y el selector de versión antes de pulsar el botón de formato. Si el botón no está disponible, comprueba si faltan elementos o si la publicación sigue pendiente. No cambies la extensión de una copia de seguridad para hacerla pasar por un paquete jugable. Antes de la primera entrega, abre una copia en otro lector o en una herramienta de destino permitida para comprobar que quien reciba el archivo podrá leerlo.

**No envíes tu única copia de seguridad a un grupo público.** La copia de lectura, el JSON de publicación, el paquete para compartir el mundo, el paquete del espacio de trabajo y el JSON completo tienen contenidos distintos. Si necesitas poder restaurar tu trabajo, conserva también una [copia de seguridad completa](/es/guides/backup-restore).


## <span id="recommended-delivery-sequence" class="project-doc-anchor" aria-hidden="true"></span><span id="orden-de-entrega-recomendado" class="project-doc-anchor" aria-hidden="true"></span>Orden de entrega recomendado {#推荐交付顺序}

1. Comprueba la obra y la versión seleccionadas.
2. Atiende las propuestas sin confirmar, el contenido que falta y los problemas que impiden continuar.
3. Guarda las versiones de publicación o los registros del historial que necesites.
4. Tras exportar, abre el archivo y comprueba por muestreo el principio, el final y el contenido clave.
5. Conserva por separado una copia de seguridad completa.

«Publicar» suele significar conservar una versión local inmutable. No implica que la obra aparezca automáticamente en un sitio web público.

El JSON de publicación de una obra de narrativa breve guarda el manifiesto de entrega congelado. No equivale al JSON completo del proyecto que se exporta desde la gestión de datos ni al paquete del espacio de trabajo `.storyforge.json`. Para consultar los formatos de archivo, qué recursos multimedia se incluyen y desde dónde iniciar la restauración, véase [Guardado, copias de seguridad y restauración](/es/guides/backup-restore).

## <span id="before-sharing" class="project-doc-anchor" aria-hidden="true"></span><span id="antes-de-compartir" class="project-doc-anchor" aria-hidden="true"></span>Antes de compartir {#分享之前}

Comprueba los derechos de uso de los textos originales, las imágenes, el audio y los materiales de referencia. Una copia de seguridad completa puede incluir borradores privados, propuestas y registros de ejecución. Los archivos aptos para la restauración no siempre son adecuados para compartirlos públicamente.

El paquete de adaptación a cómic animado aún debe importarse en una herramienta de vídeo externa; terminar el guion gráfico del cómic no significa que la versión visual ya tenga todas sus imágenes.

Sigue leyendo: [Qué significan las versiones](/es/concepts/versions) · [Privacidad](/es/guides/privacy).

## <span id="november-25-actual-markdown-export" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-de-noviembre-exportacion-efectiva-a-markdown" class="project-doc-anchor" aria-hidden="true"></span>25 de noviembre: exportación efectiva a Markdown {#_11月25日-实际-markdown-导出}

La exportación a Markdown de narrativa larga serializa el contenido real de los capítulos y conserva los títulos, las listas y el cuerpo del texto. El formato seguro sin equivalente en Markdown puede conservarse mediante fragmentos HTML, con esta nota en el archivo: «Para recuperar todo el formato, utiliza una copia de seguridad completa del proyecto». La exportación se rechaza expresamente si el HTML antiguo no es seguro o no se puede representar de forma segura. El manuscrito queda intacto; como alternativa, puedes usar una copia de lectura en TXT o una copia de seguridad completa del proyecto. Tras la exportación, abre el archivo y comprueba el principio, el final, las listas y los elementos de formato importantes. El archivo Markdown no sustituye a un paquete de recuperación completo. Basado en #593.

Primero decide si quieres «dárselo a otras personas para que lo lean», «seguir trabajando en él con otras herramientas» o «restaurar todo el proyecto más adelante».

| Producto | Principales formas de entrega | Comprobaciones antes de la entrega |
| --- | --- | --- |
| Narrativa larga | Texto principal en Markdown o TXT, copia de seguridad en JSON | Orden de los capítulos y texto efectivo |
| Narrativa breve | Markdown, TXT o JSON | Comprobación de finalización, texto principal, revisión editorial y versiones |
| Guion | Fountain, FDX o impresión | Escenas, formato, fuentes y doble revisión |
| Cómic | PNG, WebP, CBZ o PDF, según la versión | Versión de guion gráfico o versión visual, imágenes y rotulación |
| Recursos para cómics animados | Paquetes de prompts y materiales de referencia adaptados a las herramientas | Planos, versiones de los materiales y restricciones de las herramientas de destino |
| Mundo | Paquete para compartir el mundo | Alcance semántico, fuentes, atribución y licencia |
| Obra interactiva | Versiones publicadas en la aplicación y partidas guardadas | Condiciones para completar la producción y estado real de la partida |