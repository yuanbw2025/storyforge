---
title: Complementos y Taller
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugins-and-workshop" class="project-doc-anchor" aria-hidden="true"></span><span id="complementos-y-taller" class="project-doc-anchor" aria-hidden="true"></span>Complementos y Taller {#插件与创意工坊}

**Añade a tu propia forja las funciones que quieras.** Un plugin puede ser una nueva cronología histórica, un tablero de escritura, un conjunto de tarjetas de contenido o una herramienta completa con interfaz, datos y funciones de IA. Cada obra puede usar plugins distintos.

::: warning Vista previa para desarrolladores
Este documento corresponde a la versión preliminar 1.0 del complemento, la API 1 y el SDK 0.1. La [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) se fusionó el 2026-10-09. Para acceder, aún es necesario activar explícitamente en la aplicación la vista previa para desarrolladores del Taller. La inclusión en el catálogo y la activación del código se confirman por separado. Todavía no se garantiza la compatibilidad a largo plazo entre versiones de la API ni del SDK.
:::

## <span id="start-here" class="project-doc-anchor" aria-hidden="true"></span><span id="empieza-aqui" class="project-doc-anchor" aria-hidden="true"></span>Empieza aquí {#从这里开始}

| Tu objetivo | Siguiente paso | Qué conseguirás |
| --- | --- | --- |
| Probar primero una función creada por otra persona | [Instalación y uso](/es/workshop/install) | Un complemento que podrás usar en una obra o un mundo de prueba |
| Tienes una idea, pero no sabes programar | [Deja que tu propia IA lo desarrolle](/es/workshop/ai) | Instrucciones, un paquete de recursos y un Skill que puedes proporcionar a una IA de programación |
| Escribir el código por tu cuenta | [Desarrolla tu primer complemento](/es/workshop/develop) | Una función independiente que puede guardar datos, empaquetarse e instalarse |
| Compartir tu complemento con otras personas | [Publicación y mantenimiento](/es/workshop/publish) | La posibilidad de compartir un archivo o de figurar en el directorio de la comunidad |
| Se produce un error, no encuentras los datos o falla una actualización | [Solución de problemas y recuperación](/es/workshop/troubleshooting) | Pasos para conservar los datos y localizar el problema |

## <span id="what-can-you-build-today" class="project-doc-anchor" aria-hidden="true"></span><span id="que-puedes-hacer-ahora" class="project-doc-anchor" aria-hidden="true"></span>Qué puedes hacer ahora {#现在能做什么}

Los ejemplos siguientes ilustran lo que pueden hacer los complementos, no limitan los temas que pueden abarcar. La posibilidad de implementar un requisito concreto depende de las interfaces públicas necesarias.

| Qué quieres conseguir | Cómo hacerlo ahora | Directorios de código fuente de los complementos de referencia |
| --- | --- | --- |
| Añadir notas independientes, fichas de inspiración para personajes o un tablero de tareas | Crear una interfaz y registros propios del complemento e integrarlos en el espacio de trabajo del autor | `writing-notes`, `idea-cards` |
| Dar más flexibilidad a la cronología y al avance de la historia | Añadir o sustituir los paneles de historia del mundo y de avance narrativo de la obra, reutilizando los datos históricos de referencia | `world-timeline`, `story-board` |
| Usar el calendario de otro complemento en la cronología | Exponer un servicio, declarar una dependencia de una versión exacta y combinar los complementos | `calendar`, `world-timeline` |
| Compartir fichas de ambientación o un conjunto completo de herramientas de escritura | Usar un paquete de contenido sin código o un paquete combinado con dependencias fijadas | `prompt-cards`, `writer-bundle` |
| Personalizar la generación de ideas con IA y los resultados estructurados | Declarar la tarea, el contexto y el formato de los resultados; el autor inicia la tarea, edita los resultados y los confirma | `idea-cards` |
| Compartir un flujo editable de generación de tramas | Copiar el flujo declarado al espacio de trabajo con nodos de Narrativa larga para que el autor lo ejecute allí | `plot-flow` |
| Usar las festividades definidas en un complemento en un mundo y sus productos derivados | Revisar explícitamente la vista previa, confirmar la incorporación a las entradas del mundo y seguir el flujo de archivado del mundo ya existente | `world-festivals` |
| Personalizar las reglas de resolución de juegos de rol de mesa | Usar el formato RulePack existente y congelar las reglas al publicar el producto | `harbor-rules` |
| Conectar fuentes de consulta o herramientas externas | Declarar fuentes de red o usar una conexión a una herramienta MCP aprobada por la aplicación anfitriona | `research-desk`, `tool-desk` |

El código fuente se encuentra en `examples/plugins/` dentro del repositorio y también se incluye en el [kit de desarrollo para IA](/es/workshop/ai). Aunque no sepas programar, puedes describirle a tu propia IA los efectos de la tabla anterior.

## <span id="choose-a-package-type" class="project-doc-anchor" aria-hidden="true"></span><span id="como-elegir-entre-los-tres-paquetes" class="project-doc-anchor" aria-hidden="true"></span>Cómo elegir entre los tres paquetes {#三种包怎么选}

- **Complementos funcionales**: contienen código y pueden ofrecer interfaces interactivas, procesamiento de datos, funciones de IA o acceso a herramientas externas.
- **Paquetes de contenido**: no tienen punto de entrada de ejecución y proporcionan registros de contenido estructurados. No esperes que un paquete de contenido cualquiera se convierta automáticamente en una interfaz propia ni escriba directamente en el canon oficial.
- **Paquetes combinados**: no tienen punto de entrada de ejecución y fijan las versiones de un conjunto de complementos. Las dependencias deben poder descargarse al mismo tiempo y la atribución de los datos debe ser coherente.

## <span id="set-realistic-expectations" class="project-doc-anchor" aria-hidden="true"></span><span id="¿que-expectativas-hay-que-ajustar" class="project-doc-anchor" aria-hidden="true"></span>¿Qué expectativas hay que ajustar? {#哪些预期需要调整}

Los complementos no son parches que permitan modificar a voluntad el código fuente de StoryForge. Las interfaces específicas de sustitución abarcan actualmente la historia del mundo y la progresión de la trama. Los demás productos ofrecen un espacio de trabajo de propósito general para autores, pero eso no significa que se puedan sustituir todos los editores, botones, algoritmos de generación y elementos de la lógica de ejecución del juego. Puedes proponer nuevas interfaces en [Sugerencias de funciones](/es/feedback/feature).

Los complementos estándar no necesitan que se instale Node ni Python para funcionar. Para desarrollar complementos se necesita un entorno de desarrollo. Los complementos que llaman a programas locales pueden requerir que se inicie un servicio puente aparte. La IA y los servicios externos pueden generar costes. Instalar un complemento no inicia automáticamente llamadas a modelos.

Los complementos nativos de la interfaz se ejecutan en el mismo origen que StoryForge. Usa solo complementos cuyos autores y fuentes de código sean de confianza. Las declaraciones de capacidades ayudan a entender para qué sirve un complemento, pero no aíslan el código malicioso en un entorno seguro. Al desactivar o desinstalar un complemento, se conservan sus datos. Si falta el complemento, puedes consultar los registros sin procesar, pero para usar sus interacciones específicas es necesario reinstalar la versión correspondiente.
