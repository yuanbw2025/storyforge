---
title: Guía de uso del bot de StoryForge
description: Registro histórico del uso del bot para grupos de QQ, ya desactivado
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="storyforge-qq-bot-guide" class="project-doc-anchor" aria-hidden="true"></span><span id="guia-de-uso-del-bot-de-storyforge" class="project-doc-anchor" aria-hidden="true"></span>Guía de uso del bot de StoryForge {#故事熔炉-bot-使用说明}

::: warning Servicio desactivado: la información siguiente se conserva solo como referencia histórica
El bot del grupo de QQ se retiró el 28 de noviembre de 2026 por decisión del equipo de mantenimiento. Ya no responde preguntas, genera imágenes ni envía avisos de actualizaciones. No sigas las instrucciones de abajo para buscar el bot ni esperes en la cola. Para asuntos relacionados con el proyecto, usa el [canal oficial de comentarios](/es/feedback/). Para las actualizaciones, consulta el [registro de cambios](/es/updates/changelog). Las instrucciones del 12 de octubre se conservan a continuación para facilitar la identificación de registros antiguos.
:::


A continuación se describe una función que ya no está activa. El bot de StoryForge era el asistente del proyecto StoryForge en los grupos de QQ y ofrecía **respuestas a preguntas sobre el proyecto, avisos de actualizaciones y generación de imágenes a partir de texto**. Este artículo se aplica a los grupos en los que se había añadido el bot y los responsables de mantenimiento lo habían configurado. El contenido se cotejó con las funciones operativas el **12 de octubre de 2026**.

Este asistente de grupo funciona de manera independiente. Los miembros del grupo no tienen que introducir una clave de API del modelo, y el asistente no puede leer ni operar sobre las obras que has guardado en la aplicación StoryForge. Para ver los ajustes de los modelos en la aplicación, consulta [Configuración de modelos y API](/es/getting-started/model-config).

## <span id="_1-mention-the-bot" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-como-llamar-al-bot" class="project-doc-anchor" aria-hidden="true"></span>1. Cómo llamar al bot {#_1-怎么叫机器人}

Escribe `@` en el cuadro de mensajes de QQ y selecciona **«故事熔炉bot»** en la lista de miembros. También puedes buscar el bot con palabras clave como «故事» o «熔炉» y luego seleccionarlo. A continuación, escribe una pregunta o un comando.

**Debes seleccionar el bot.** Copiar sin más el texto `@故事熔炉bot` de los ejemplos de abajo puede no activarlo. El bot no interviene por iniciativa propia en un chat normal. Menciónalo con @ antes de hacer una pregunta o usar un comando.

## <span id="_2-project-q-a" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-preguntas-y-respuestas-sobre-el-proyecto" class="project-doc-anchor" aria-hidden="true"></span>2. Preguntas y respuestas sobre el proyecto {#_2-项目答疑}

Haz tu pregunta mencionando directamente al bot con @. No hacen falta comandos adicionales. Por ejemplo:

```text
@故事熔炉bot ¿Qué es StoryForge? ¿Cómo empiezo si soy principiante?
@故事熔炉bot ¿Cómo configuro un modelo?
@故事熔炉bot ¿Cómo hago copias de seguridad de mis obras y las exporto?
@故事熔炉bot ¿Qué funciones se han actualizado recientemente?
```

Respondemos preguntas sobre el proyecto, sus funciones y limitaciones, los primeros pasos, la instalación, la configuración de modelos, las copias de seguridad y la exportación, los problemas habituales y el progreso del desarrollo. Si surge un problema, indica **la función concreta, los pasos que seguiste y el texto del mensaje de error**.

Por ahora, las consultas generales solo procesan los primeros **1000 caracteres** de cada pregunta. Si el registro de errores es largo, resume primero el problema y luego aporta la información necesaria en varios mensajes. Este límite no se aplica a las descripciones para generar imágenes.

El bot puede usar **los mensajes pertinentes del chat de grupo de los últimos 10 minutos** para entender el contexto, pero no recuerda toda la conversación ni tiene memoria de chat a largo plazo. Sus respuestas se basan en la base de conocimiento pública y en los materiales de GitHub. Las afirmaciones de los miembros del grupo no sustituyen a los hechos verificados sobre el proyecto.

La sincronización de la información puede tardar y las respuestas pueden contener errores. La actualización de la rama principal del código, la publicación de una nueva versión y el despliegue en el sitio web oficial son estados distintos. Una respuesta no garantiza que una función ya esté disponible.

## <span id="_3-public-commands" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-instrucciones-publicas" class="project-doc-anchor" aria-hidden="true"></span>3. Instrucciones públicas {#_3-公开指令}

Empieza cada comando con una @mención al bot.

| Comando | Función |
| --- | --- |
| `/帮助` | Consultar las instrucciones y los comandos para miembros normales |
| `/状态` | Comprobar si las preguntas y respuestas están activadas y consultar el estado de las suscripciones a actualizaciones y de la sincronización de la base de conocimientos |
| `/最新` | Consultar las últimas actualizaciones sincronizadas de la rama principal de GitHub, los paquetes de lanzamiento y el sitio web oficial |
| `/生图` descripción | Generar una imagen a partir de una descripción de texto completa |

Por ejemplo: `@故事熔炉bot /最新`.

## <span id="_4-text-to-image-generation" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-generacion-de-imagenes-a-partir-de-texto" class="project-doc-anchor" aria-hidden="true"></span>4. Generación de imágenes a partir de texto {#_4-文字生图}

### <span id="basic-use-and-resolution" class="project-doc-anchor" aria-hidden="true"></span><span id="uso-basico-y-dimensiones" class="project-doc-anchor" aria-hidden="true"></span>Uso básico y dimensiones {#基本用法与尺寸}

```text
@故事熔炉bot /生图 Un gato naranja está sentado junto a una ventana mirando el cielo estrellado, estilo de álbum ilustrado, sin texto
@故事熔炉bot /生图 16:9 Una ciudad flotante sobre un mar de nubes, luz de la mañana, estética cinematográfica
@故事熔炉bot /生图 4K 2:3 Una persona adulta con una gabardina azul oscuro, plano de cuerpo entero, ambos pies y zapatos completamente dentro del encuadre, fotografía realista
```

- Genera **una sola imagen** cada vez y envía directamente la imagen, no un enlace.
- Si no se indica lo contrario, **la relación de aspecto se elige automáticamente a partir de la descripción y el tamaño predeterminado es 2K**. Puedes especificar `1K、2K、3K、4K`; el tamaño y la relación de aspecto pueden indicarse en cualquier orden.
- Relaciones de aspecto compatibles: `1:1、16:9、9:16、3:4、4:3、2:3、3:2、21:9`. Estas son las relaciones de aspecto y las opciones de tamaño que admite el modelo; no se garantizan dimensiones exactas en píxeles elegidas libremente.
- **El bot no impone un límite de caracteres a los prompts ni recorta por su cuenta las descripciones de las imágenes**. Siguen aplicándose el límite por mensaje de QQ y los límites del servicio del modelo. Si la descripción resulta demasiado larga, prioriza los requisitos esenciales y evita repeticiones o contradicciones.
- Se admiten `/生图，` descripción y `/生图：` descripción. Sigue siendo necesario usar el comando `/生图`: decir solo «Dibújame una imagen» no inicia la generación.
- Por ahora solo se admite **la generación de imágenes a partir de texto**. No se puede subir una imagen de referencia para editarla, y el contexto del chat de grupo y sus imágenes no se añaden automáticamente a la descripción. Especifica todos los requisitos en cada comando.

### <span id="automatic-prompt-refinement" class="project-doc-anchor" aria-hidden="true"></span><span id="refinamiento-automatico-de-prompts" class="project-doc-anchor" aria-hidden="true"></span>Refinamiento automático de prompts {#自动细化提示词}

Antes de generar la imagen, el bot completa los requisitos no especificados de composición, proporciones, estilo, fondo, iluminación y calidad de imagen, conservando íntegra la descripción original. **Los requisitos explícitos del usuario tienen prioridad**.

Por ejemplo, si la descripción de un personaje menciona tacones altos, zapatos y calcetines o piernas a la vista sin especificar el encuadre, se dará preferencia a una composición de cuerpo entero. Si escribes expresamente «retrato de medio cuerpo», se mantendrá ese encuadre. Si es imprescindible que se vean los zapatos, escribe «cuerpo entero, con ambos pies y los zapatos completamente dentro del encuadre», sin añadir «retrato de medio cuerpo».

Si falla el servicio de refinamiento, la generación continúa con la plantilla básica y se indica en la descripción del resultado. Tanto el refinamiento como la generación de imágenes se procesan en el servicio de modelos Agnes; no se garantiza que cada imagen reproduzca con precisión todos los detalles.

### <span id="queue-and-result-attribution" class="project-doc-anchor" aria-hidden="true"></span><span id="gestion-de-la-cola-y-asignacion-de-resultados" class="project-doc-anchor" aria-hidden="true"></span>Gestión de la cola y asignación de resultados {#排队与结果归属}

La tarea solo se ha aceptado cuando recibes «**Añadida a la cola de generación de imágenes**» junto con un número de tarea. El aviso indica cuántas tareas hay por delante de la tuya.

- Una misma persona puede enviar varias **descripciones distintas** seguidas, por ejemplo, una para un gato naranja, otra para un gato amarillo y otra para un gato negro, sin esperar a que se termine la imagen anterior.
- Se genera una sola imagen a la vez en total, y las solicitudes se procesan por orden de llegada. **El máximo de tareas sin terminar es de 5 por persona en un mismo grupo, 10 en este grupo y 20 en total**.
- No se vuelve a aceptar una descripción idéntica del mismo miembro si ya está en cola o en proceso de generación, ni durante los 60 segundos posteriores a su aceptación. Este intervalo no se aplica a descripciones distintas, y distintos miembros pueden enviar por separado la misma descripción.
- Si la solicitud está duplicada o la cola está llena, el bot explicará el motivo e indicará: «**Esta solicitud no se ha añadido a la cola**». Estas solicitudes no se añadirán automáticamente más tarde. Vuelve a enviarlas cuando se cumplan las condiciones. Cada persona puede recibir como máximo un aviso con el motivo cada 30 segundos; enviar repetidamente la misma solicitud no generará un aviso cada vez.
- Al terminar, **la imagen, el número de tarea, el resumen de la descripción y el apodo de quien envió la solicitud (si QQ lo proporciona) se combinan en un único resultado con imagen y texto**. Por ahora, se usa un apodo sin mención para indicar a quién corresponde el resultado. No hay una notificación fiable mediante la mención @ nativa de QQ ni una cita fiable del mensaje original. Comprueba el número de tarea y la descripción para identificar la imagen.

El tiempo en cola se suma al de procesamiento. El refinamiento y la generación pueden tardar decenas de segundos o más; el resultado no es inmediato. No vuelvas a enviar la misma tarea solo porque la imagen aún no está lista. Una espera prolongada también puede superar el plazo que permite QQ para responder a la instrucción original. En última instancia, la entrega del resultado depende de los permisos y las restricciones de la plataforma.

### <span id="upload-and-delivery-failures" class="project-doc-anchor" aria-hidden="true"></span><span id="¿que-hacer-si-falla-la-subida-o-el-envio" class="project-doc-anchor" aria-hidden="true"></span>¿Qué hacer si falla la subida o el envío? {#上传与发送失败怎么办}

| Mensaje o situación | Significado y qué hacer |
| --- | --- |
| Reintentando la carga una vez | La imagen se ha generado, pero se produjo un error temporal de red al subirla a QQ. El bot intentará subir la misma imagen una vez más. Espera un momento. |
| Imagen generada, pero falló la carga en QQ | La carga sigue sin completarse. La imagen no se ha enviado al grupo y la tarea ha terminado. Puedes volver a enviar la solicitud más tarde. |
| QQ rechazó el envío, con código de error | La generación y la carga se completaron, pero la plataforma rechazó el envío final al grupo. La tarea ha terminado. Modifica la descripción y vuelve a enviar la solicitud, o facilita al responsable de mantenimiento el número de tarea y el código de error. |
| Resultado incierto de la generación de la imagen | Algún paso, como la llamada a la API de generación de imágenes, no devolvió un resultado verificable. La imagen no se volverá a generar automáticamente. Revisa más tarde los mensajes del grupo antes de decidir si vuelves a enviar la solicitud. |
| No hubo respuesta | Comprueba que realmente mencionaste al bot con @ y usaste `/生图`. Revisa los avisos de cola o rechazo, espera un poco y consulta `/状态`. Evita repetir el envío varias veces seguidas. |

Si se produce un fallo temporal de subida, se permite como máximo un reintento, con una espera máxima de 60 segundos por intento. El reintento solo reutiliza la imagen ya generada y **no genera otra**. No se reintenta automáticamente si hay problemas de permisos, límites de cuota o un rechazo explícito. Si no se sabe con certeza si el envío final al grupo se completó, no se volverá a enviar sin confirmación. Una vez confirmado el fallo, se levanta el bloqueo contra duplicados para esta descripción y se sigue procesando el resto de la cola. Si la persona encargada del mantenimiento pausa el servicio o si este se reinicia durante la generación, algunas tareas pueden detenerse y no se volverán a ejecutar automáticamente.

## <span id="_5-updates-and-knowledge-synchronization" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-avisos-de-actualizacion-y-sincronizacion-de-materiales" class="project-doc-anchor" aria-hidden="true"></span>5. Avisos de actualización y sincronización de materiales {#_5-更新通知与资料同步}

Una vez que el responsable de mantenimiento active la suscripción a las actualizaciones para este grupo:

- El registro de cambios de la base de conocimientos se comprueba todos los días a las **20:00, hora de Pekín**. Solo se envían notificaciones cuando hay entradas nuevas.
- Las actualizaciones de la rama principal de GitHub y de los paquetes de publicación se comprueban por separado, normalmente cada **5 minutos** aproximadamente.
- No se envían retroactivamente las actualizaciones anteriores a la suscripción. Modificar solo el texto de una entrada antigua no activa una notificación de entrada nueva.
- En QQ, el bot debe tener permiso para enviar mensajes por iniciativa propia. La entrega de notificaciones también depende de los permisos y límites de envío de la plataforma. Si no recibes una notificación, menciona al bot con @ y usa `/最新` para consultar las novedades.

Los materiales de ayuda se sincronizan por completo aproximadamente cada **30 minutos**, y la página del registro de cambios se actualiza normalmente cada **5 minutos** aproximadamente. Si falla la red, los materiales anteriores siguen disponibles. Si el retraso es considerable, se muestra un aviso de que podrían estar desactualizados. La documentación recién subida a la base de conocimiento puede tardar en aparecer en el índice de ayuda.

## <span id="_6-flood-protection-and-privacy" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-prevencion-de-la-saturacion-por-mensajes-y-privacidad" class="project-doc-anchor" aria-hidden="true"></span>6. Prevención de la saturación por mensajes y privacidad {#_6-防刷屏与隐私}

- No hay un límite diario de consultas. Para las consultas ordinarias, **deben transcurrir al menos 10 segundos en el mismo grupo y 15 segundos para el mismo miembro**. También hay una cola y límites en la frecuencia de envío como medidas de protección. Las solicitudes demasiado seguidas pueden ignorarse sin más.
- La generación de imágenes sigue las reglas independientes de puesta en cola y protección contra duplicados descritas arriba. Reintentar una subida no vuelve a llamar al modelo de generación de imágenes.
- Ningún mensaje de texto del bot en los grupos incluye enlaces. De las fuentes solo se muestra el nombre del documento. Los enlaces web de esta página están pensados para usarse al consultar la base de conocimientos.
- Los mensajes ordinarios de los chats de grupo de los últimos 10 minutos se conservan temporalmente en la memoria del servidor. Se eliminan al caducar y se borran al reiniciar. No se conserva un historial de los chats de grupo a largo plazo. Las preguntas pendientes que mencionen al bot con @ y las descripciones de imágenes se colocan brevemente en la cola privada de tareas del servidor. El texto original se elimina cuando la tarea se completa o termina por otro motivo. Se conservan los registros operativos, como los identificadores de las tareas, sus estados, los registros de envío y, en algunas tareas, los nombres para mostrar de quienes las enviaron.
- Para responder a las consultas, **se envían a Agnes la pregunta actual, los fragmentos pertinentes del chat de grupo y los materiales públicos**. Para generar imágenes, se envía la descripción textual a Agnes para que la refine y genere la imagen. Las imágenes generadas se gestionan en memoria y se suben a QQ para publicarlas en el grupo. No se guardan en el sitio web oficial ni en la base de conocimientos del proyecto. Si necesitas conservar una imagen a largo plazo, guarda tú mismo la que recibiste en QQ.

**No envíes claves de API, contraseñas, manuscritos privados ni otra información sensible.** El bot no puede operar servidores, modificar proyectos ni realizar tareas administrativas en nombre de nadie, ni acceder directamente a obras personales o archivos locales. Que el asistente del grupo pueda generar imágenes no significa que la aplicación web de StoryForge disponga automáticamente del mismo servicio.
