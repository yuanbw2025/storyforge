---
title: Haz que tu propia IA desarrolle complementos
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="develop-with-your-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="haz-que-tu-propia-ia-desarrolle-complementos" class="project-doc-anchor" aria-hidden="true"></span>Haz que tu propia IA desarrolle complementos {#让自己的-ai-开发插件}

Tú describes la experiencia que quieres y la IA convierte los requisitos en código, comprobaciones y paquetes de instalación. Empieza por elegir un asistente de programación que pueda leer y escribir archivos locales y ejecutar comandos en un terminal. Si solo puede conversar, pídele que entregue explícitamente el código fuente y los comandos. Tú o alguien que colabore contigo os encargaréis de ejecutarlos y validar el resultado.

## <span id="download-matching-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="descargar-el-mismo-conjunto-de-reglas" class="project-doc-anchor" aria-hidden="true"></span>Descargar el mismo conjunto de reglas {#下载同一套规则}

- [Descargar el kit de desarrollo con IA y el Skill](/downloads/workshop/es/storyforge-plugin-author.zip)
- [Descargar las instrucciones generales de desarrollo](/downloads/workshop/es/developer-prompt.txt)
- [Consultar la versión del kit y los resúmenes criptográficos de los archivos](/downloads/workshop/es/developer-kit.json)

El paquete de recursos contiene `SKILL.md`, las convenciones técnicas, los tipos de interfaz, seis guías prácticas, el código fuente del complemento de referencia y una lista de comprobación de la entrega. Es una referencia para el desarrollo, no un archivo `.sfplugin`. No lo instales en StoryForge. No incluye la aplicación anfitriona completa ni las dependencias de npm. Aún debes completar los [pasos para configurar el entorno de desarrollo y obtener el código](/es/workshop/develop).

## <span id="option-one-give-the-files-to-your-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="metodo-1-encargar-la-tarea-directamente-a-la-ia" class="project-doc-anchor" aria-hidden="true"></span>Método 1: encargar la tarea directamente a la IA {#方法一-直接交给-ai}

Descomprime el paquete de recursos y entrégale a la IA la carpeta `storyforge-plugin-author` completa. Abre `developer-prompt.txt`, añade tus requisitos y copia el prompt resultante en la IA. También puedes copiar las instrucciones directamente desde «Desarrollo y publicación» en el Taller. **Si solo proporcionas el prompt, sin los recursos ni el repositorio correspondiente, la IA aún puede equivocarse al deducir las interfaces.**

Puedes describir lo que necesitas así:

> Quiero un complemento de «Fichas de pistas» para la obra actual. Debe permitirme crear, editar y eliminar fichas, cada una con un nombre, una descripción y un estado que indique si la pista se ha resuelto. Quiero poder filtrar las fichas por estado y que sigan disponibles al recargar la página. Por ahora, no lo conectes a la IA ni a sitios web externos y no dejes que modifique automáticamente el texto de la novela. Usa el Skill de desarrollo de StoryForge y las interfaces del archivo adjunto, y entrega el paquete de instalación, el código fuente, las instrucciones de uso y los resultados de las pruebas prácticas.

No necesitas especificar una base de datos ni un framework. Es mejor aclarar en qué obra o mundo lo usarás, qué quieres ver, qué debe ocurrir al hacer clic, qué contenido hay que guardar, si hace falta IA o conexión a Internet y qué resultado se considera suficiente. Si tienes dudas, pide a la IA que te explique las opciones.

## <span id="option-two-load-it-as-a-skill" class="project-doc-anchor" aria-hidden="true"></span><span id="metodo-2-usar-como-skill" class="project-doc-anchor" aria-hidden="true"></span>Método 2: usar como Skill {#方法二-用作-skill}

Si tu asistente de programación admite `SKILL.md` en una carpeta, sigue el procedimiento de instalación de habilidades de esa herramienta para importar toda la carpeta descomprimida; no copies un solo archivo. Úsala como **storyforge-plugin-author**. La compatibilidad con una sintaxis de invocación como `$storyforge-plugin-author` depende de la herramienta; no des por hecho que todas las IA funcionan igual.

Si no hay compatibilidad con los Skills, no pasa nada: basta con pedirle explícitamente a la IA que lea `SKILL.md` y los materiales relacionados que hay en la carpeta. Este Skill está pensado para asistentes de programación externos. No es un Skill creativo que se instale en StoryForge ni obtiene automáticamente acceso a una cuenta de publicación o permisos de subida.

## <span id="expected-assistant-workflow" class="project-doc-anchor" aria-hidden="true"></span><span id="como-debe-trabajar-la-ia" class="project-doc-anchor" aria-hidden="true"></span>Cómo debe trabajar la IA {#ai-应怎样工作}

1. Comprobar la API y el SDK del paquete de documentación con respecto a la versión de destino de StoryForge y confirmar el entorno. Si hay alguna discrepancia, señalarla antes de continuar; no dar por hecho que «api=1» garantiza la compatibilidad con todas las versiones preliminares.
2. Relacionar tus requisitos con las capacidades disponibles públicamente y explicar qué se puede hacer, qué requiere ajustes y qué aún no se admite. Si no hay una interfaz, proponer una funcionalidad en lugar de modificar el código fuente privado de la aplicación anfitriona y hacer pasar el resultado por un complemento.
3. Elegir el ejemplo más parecido, leer solo la documentación pertinente e implementar el complemento en un directorio propio.
4. Ejecutar `check` y `pack`, e instalar el complemento y validar los datos en una obra de prueba independiente. Si no hay navegador o no se dispone de credenciales del modelo, indicar claramente qué quedó sin verificar.
5. Entregar el paquete de instalación, el código fuente, el README, la información de versión y dependencias, las indicaciones sobre la red y los costes, y los registros de aceptación. Si es necesario publicar, preparar los materiales según la [guía de publicación](/es/workshop/publish) y obtener tu autorización explícita antes de hacerlos públicos.

## <span id="recognize-a-finished-result" class="project-doc-anchor" aria-hidden="true"></span><span id="como-saber-si-esta-realmente-terminado" class="project-doc-anchor" aria-hidden="true"></span>Cómo saber si está realmente terminado {#怎么判断它真的做完了}

Debes recibir un archivo `.sfplugin` que se pueda importar, no solo fragmentos de código, capturas de pantalla o un mensaje de «compilación correcta». Tras instalarlo según las instrucciones de uso, debes poder utilizar la función prevista. Se debe comprobar que se puede guardar, actualizar, desactivar y reinstalar. Indica por separado los resultados del uso de modelos, una red real y servicios locales. Que la simulación funcione no significa que los servicios reales estén disponibles.

Por ejemplo, una vez terminada la función «Tarjetas de pistas», deberías poder crear dos tarjetas, cambiar su estado, filtrarlas y consultarlas después de actualizar la página. Esto no significa que ya pueda extraer pistas automáticamente de una novela entera: para eso hay que confirmar por separado el alcance de lectura y la compatibilidad con la interfaz de IA.
