---
title: Informe de errores
description: Envía un informe de errores de StoryForge
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="bug-report" class="project-doc-anchor" aria-hidden="true"></span><span id="informe-de-error" class="project-doc-anchor" aria-hidden="true"></span>Informe de error {#bug-报告}

## <span id="provide-reproducible-information-not-only-it-does-not-work" class="project-doc-anchor" aria-hidden="true"></span><span id="da-suficientes-detalles-para-reproducir-el-problema-en-vez-de-escribir-solo-«no-funciona»" class="project-doc-anchor" aria-hidden="true"></span>Da suficientes detalles para reproducir el problema en vez de escribir solo «no funciona» {#填写到可以复现-而不是只写-不能用}

1. Busca primero el mismo problema. Si coinciden el síntoma, la versión y las condiciones en las que aparece, puedes añadir información al ticket original. Si no tienes claro que la causa sea la misma, explica las diferencias.
2. Indica en el título el punto de acceso y el síntoma, por ejemplo, «Mensaje de error al guardar tras la adopción en el capítulo 2 de Narrativa larga». Indica la versión, el sistema, el modo de ejecución y los módulos relacionados. Para problemas con el modelo, indica el tipo de servicio y el nombre del modelo, pero no la clave.
3. Escribe los pasos para reproducir el problema en el orden de los clics: qué obra de prueba abres, a qué página vas, qué acción realizas y cuándo aparece el error. Indica por separado el resultado esperado y el real, sin presentar suposiciones sobre la causa como hechos.
4. En las capturas de pantalla o los registros, conserva el mensaje de error y el contexto necesario, pero elimina los datos de cuentas, las claves, los manuscritos privados y cualquier material que no quieras hacer público. No subas tu única copia de seguridad.
5. Revisa el contenido del formulario de abajo antes de enviarlo y conserva el enlace al ticket que se devuelve si el envío se completa correctamente. Si se agota el tiempo de espera o no sabes cuál fue el resultado, comprueba primero el acuse de recibo y el ticket original. Después, vuelve a intentarlo con el mismo borrador para evitar envíos duplicados.

Esta página web crea una **incidencia pública en GitHub**. En la aplicación, «Problemas y sugerencias» envía los comentarios al buzón privado del equipo de mantenimiento, por lo que la visibilidad es distinta. Si recurres a un agente local, puedes pedirle que compruebe si hay duplicados, elimine los datos sensibles, envíe tus comentarios directamente por el canal oficial y te dé el número o el enlace. No hace falta repetir el mensaje en el chat de grupo.


## <span id="consultar-el-progreso-tras-una-desconexion-y-entender-los-avisos-sin-leer" class="project-doc-anchor" aria-hidden="true"></span>Consultar el progreso tras una desconexión y entender los avisos sin leer {#断网后怎样查看进展-为什么标为已读后还有未读}

1. Al enviar desde la aplicación, marca «Recibir novedades sobre estos comentarios». En el navegador o cliente original abre «Ajustes generales → Problemas y sugerencias → Mis comentarios». Busca el título y el número de recibo. También puedes pulsar «Ver mis comentarios» en el aviso.
2. Sin conexión puedes leer las entradas guardadas. Al volver a conectarte, espera a que «Comprobar novedades» esté disponible y pulsa si lo necesitas. La ventana abierta desde el aviso sigue visible aunque falle la carga de una página en segundo plano. No hace falta volver a enviar el informe.
3. «Más tarde» solo oculta el aviso. «Marcar como leído» confirma la actualización que viste de esa entrada. Si estabas leyendo que se investigaba el problema mientras otra ventana recibía el resultado, el nuevo mensaje sigue sin leer. Léelo y vuelve a marcarlo.
4. Si ya no quieres recibir novedades sobre ese informe, pulsa «Detener seguimiento y eliminar» en su entrada. Sin conexión, la acción se completará al reconectar. Ambas acciones consultan solo la entrada seleccionada. Las demás se gestionan por separado.

## <span id="por-que-puede-tardar-la-consulta-de-novedades" class="project-doc-anchor" aria-hidden="true"></span>Por qué puede tardar la consulta de novedades {#点了检查进展-为什么还要等}

En «Mis comentarios», pulsa una vez «Comprobar novedades». Si ya hay una consulta en otra ventana o en segundo plano, la comprobación manual espera y después consulta las entradas pendientes, incluidas las que tienen pausada la comprobación automática. Busca la última respuesta por número de comprobante para evitar duplicados.

Tras pulsar «Detener seguimiento y eliminar», la entrada puede seguir visible hasta que el servidor confirme la solicitud. Mantén la conexión para el siguiente intento. Puedes consultar los demás informes. Un fallo no confirma el fin del seguimiento.

## <span id="november-27-follow-up-my-feedback-network-state" class="project-doc-anchor" aria-hidden="true"></span><span id="actualizacion-del-27-de-noviembre-estado-de-conexion-de-«mis-comentarios»" class="project-doc-anchor" aria-hidden="true"></span>Actualización del 27 de noviembre: estado de conexión de «Mis comentarios» {#_11月27日追加-我的反馈-联网状态}

En «Mis comentarios», el botón «Comprobar el progreso» y el aviso de desconexión se actualizan en cuanto se pierde o se recupera la conexión. Sin conexión, los registros existentes siguen disponibles y no se envían solicitudes de comprobación. Cuando se recupera la conexión, se reanuda el proceso de recuperación existente dentro de los límites previstos. No cambian el estado de lectura, la eliminación de recordatorios duplicados, la opción de dejar de hacer seguimiento ni los plazos de conservación. Si aparece un aviso de desconexión, comprueba primero la red en lugar de enviar varias veces el mismo informe de error. Basado en #691.


Siempre que sea posible, describe el problema de forma que se pueda reproducir, indica los pasos para reproducirlo y especifica el resultado esperado. Antes de enviar capturas de pantalla o registros, elimina la información confidencial, como claves de API, tokens y contraseñas.

En la v4.0.2, puedes rellenar el formulario y confirmar su envío en «Ajustes generales → Problemas y sugerencias → Informar de un problema». Los comentarios enviados desde la aplicación llegan a la bandeja de entrada privada de la persona responsable del mantenimiento. También puedes enviar directamente una propuesta en «Sugerir una función», aunque la aplicación no se haya cerrado de forma inesperada. Puedes revisar el resumen del fallo antes de decidir si lo adjuntas. Consulta las [instrucciones](/es/guides/troubleshooting#下载版的问题与故障反馈).

Seguimiento de comentarios: al enviar cada comentario, puedes seleccionar «Recibir actualizaciones sobre la gestión de este comentario». Después, en «Mis comentarios», puedes consultar cuáles se han aceptado, cuáles se están investigando y cuáles se han integrado y están pendientes de publicación, así como las versiones verificadas que incluyen correcciones. La aplicación realiza una comprobación acotada al iniciarse, volver al primer plano o conectarse a Internet. «Ver más tarde» evita que vuelva a aparecer el mismo aviso; «Marcar como leído» se registra por separado. No se garantiza la entrega inmediata cuando la aplicación está cerrada. Accede desde «Ajustes generales → Problemas y sugerencias → Mis comentarios». Para consultar las versiones disponibles y los pasos para actualizar de forma segura, ve a [Compatibilidad de versiones](/es/updates/compatibility).

Los registros de seguimiento solo se guardan en el navegador o cliente actual durante un máximo de 90 días. Si borras los datos del navegador, perderás las credenciales. Puedes dejar de hacer el seguimiento; si no tienes conexión, la retirada quedará pendiente. Que el seguimiento caduque o deje de estar disponible no significa que el problema se haya resuelto. Los comentarios para los que antes no elegiste el seguimiento no se asociarán automáticamente a ti.

**El formulario web que aparece a continuación crea una incidencia pública en GitHub.** Si usas «Abrir el formulario oficial de comentarios con el resumen», revisa «Información adicional» antes de enviarlo y elimina lo que no quieras hacer público. Para más detalles sobre privacidad, consulta el [acuerdo de usuario del cliente](/es/guides/privacy#开发中的应用内反馈与使用统计).

<FeedbackForm type="bug" />
