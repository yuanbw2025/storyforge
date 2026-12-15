---
title: Fallos y recuperación de complementos
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugin-troubleshooting-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="fallos-y-recuperacion-de-complementos" class="project-doc-anchor" aria-hidden="true"></span>Fallos y recuperación de complementos {#插件故障与恢复}

Da prioridad a conservar la obra, el paquete de instalación original y el mensaje de error. No borres los datos del sitio ni elimines IndexedDB, y no pruebes una migración desconocida directamente en la obra real. Para hacer una copia de seguridad completa, consulta [Copia de seguridad y restauración](/es/guides/backup-restore).

| Síntoma | Qué comprobar primero | Siguiente paso |
| --- | --- | --- |
| No hay acceso al Taller | ¿La versión de la aplicación incluye la vista previa? ¿Se ha abierto la ruta correcta de la aplicación? | Abre `/workshop` en esa aplicación y activa la vista previa para desarrolladores. Para versiones anteriores, consulta el [estado actual](/es/workshop/). |
| No aparecen funciones tras la instalación | La instalación y la activación son independientes. ¿Está seleccionada la obra o el mundo correcto? | En «Instalados», confirma que confías en el complemento y actívalo. Después, ve al espacio de trabajo o a la página de historial correspondiente. |
| Un paquete de contenido no tiene botón propio | No tiene una interfaz para ejecutar código. | Consulta «Contenido guardado de complementos». Para disponer de una interfaz propia se necesita el complemento funcional correspondiente. |
| Falta una dependencia o la versión no coincide | El complemento necesita una versión exacta, no cualquier versión más reciente. | Instala las dependencias que indica el autor. No modifiques el manifiesto para aparentar compatibilidad. |
| Se indica que el destino ya se ha sustituido | Ya hay un complemento de sustitución activo para el mismo módulo en el mismo ámbito. | Desactiva primero el complemento de sustitución actual y después activa el nuevo. |
| Error al descargar el catálogo | ¿La dirección apunta a un JSON o al paquete en bruto? Comprueba HTTPS, CORS, las redirecciones y la huella digital. | Pide al autor que corrija la distribución, o consigue el archivo original de una fuente de confianza e instálalo desde el archivo. No desactives los ajustes de seguridad del navegador. |
| Conflicto entre archivos de la misma versión | El ID y la versión son iguales, pero los bytes de los archivos difieren. | El autor debe publicar una versión nueva. No sobrescribas la versión existente. |
| Conflicto al guardar | Otra pestaña u operación ya ha actualizado el registro. | Copia primero el texto sin guardar, vuelve a cargar el registro más reciente y combina los cambios de forma manual. No fuerces la sobrescritura. |
| Faltan datos tras cambiar de navegador | ¿Ha cambiado el dominio, el puerto, el navegador o la configuración? | Vuelve al entorno original, exporta una copia de seguridad completa e impórtala en el nuevo entorno. Los datos no se sincronizan automáticamente entre direcciones. |
| La IA no ha generado nada o no se puede confirmar el resultado | Comprueba la configuración del modelo, si el autor inició la tarea y si la propuesta ha caducado. | Consulta «Historial de tareas de IA». Si la propuesta ha caducado o el resultado es desconocido, comprueba qué ha ocurrido antes de reintentar. No reintentes repetidamente a ciegas. |
| Las herramientas MCP no están disponibles | ¿Está en marcha el servicio? Comprueba la dirección, el protocolo, el nombre de la herramienta, la autenticación y las restricciones de red del navegador. | Sigue las instrucciones del complemento para comprobar el puente local o el servicio externo. Modificar los prompts no permite activar funciones no admitidas, como Apps. |

## <span id="a-plugin-breaks-the-page" class="project-doc-anchor" aria-hidden="true"></span><span id="un-complemento-causa-un-error-en-la-pagina" class="project-doc-anchor" aria-hidden="true"></span>Un complemento causa un error en la página {#插件导致页面报错}

Usa primero el **modo seguro** del Taller. Si la página no se abre con normalidad, añade `?safe-plugins=1` a la dirección del Taller en la aplicación que estás usando. Si la dirección ya tiene parámetros de consulta, usa `&safe-plugins=1` en su lugar. Por ejemplo: `http://localhost:5173/storyforge/workshop/installed?safe-plugins=1`. Sustituye la dirección de ejemplo por la tuya.

El inicio seguro omite los complementos antes de evaluar los módulos. Tras desactivar el complemento defectuoso, sal del modo seguro y comprueba los complementos de confianza uno por uno. Si un complemento ya ha bloqueado la página con un bucle infinito, cierra primero esa pestaña y abre directamente la dirección de inicio seguro en otra. El inicio seguro no puede detener un hilo principal que ya está bloqueado.

## <span id="upgrade-failure-or-older-content" class="project-doc-anchor" aria-hidden="true"></span><span id="si-falla-la-actualizacion-o-necesitas-contenido-anterior" class="project-doc-anchor" aria-hidden="true"></span>Si falla la actualización o necesitas contenido anterior {#升级失败或需要旧内容}

1. Conserva una copia de seguridad completa, el paquete antiguo y el nuevo. Anota el ID del complemento, la versión y el mensaje de error.
2. Si falla la validación de la migración o la transacción, debe conservarse la generación de datos original. No eludas el error eliminando datos o cambiando la versión del esquema.
3. En «Instalados», selecciona una generación de datos anterior que esté disponible en **Recuperación de datos y registro de operaciones**. Si falta el paquete correspondiente, reinstala esa versión exacta.
4. La recuperación copia el contenido anterior a una nueva generación de datos y no elimina los cambios más recientes hechos antes de la recuperación. Después, revisa el contenido y decide si quieres activar el complemento.
5. Si el complemento está desactivado o falta su paquete, comprueba los registros originales en «Banco de trabajo de complementos → Contenido guardado de los complementos». Poder ver los registros no significa que siga disponible una interfaz de edición específica.

Las propuestas anteriores de IA y los resultados de herramientas importados siguen siendo un historial de solo lectura. Importarlos no restaura los permisos para escribir en las tareas antiguas, consultarlas o cancelarlas. Para seguir creando en la nueva obra, inicia explícitamente una tarea nueva.

## <span id="submit-useful-feedback" class="project-doc-anchor" aria-hidden="true"></span><span id="como-enviar-comentarios-utiles" class="project-doc-anchor" aria-hidden="true"></span>Cómo enviar comentarios útiles {#怎样提交有用的反馈}

Indica la versión o el commit de StoryForge, el ID, la versión y el resumen criptográfico del complemento, el navegador y el sistema operativo, la obra o el mundo al que pertenece, el paso en el que empieza el fallo, el resultado esperado y el real, y si se puede reproducir en una obra de prueba independiente. Adjunta una captura sin datos sensibles o un ejemplo mínimo.

No adjuntes borradores privados reales, la base de datos completa del navegador ni claves de API. Si hay un problema con el código, contacta primero con el autor del complemento. Los problemas con la interfaz de la aplicación anfitriona, la instalación o la recuperación de datos se pueden comunicar a través del [Centro de comentarios](/es/feedback/). Tras corregir el problema, el autor debe incrementar igualmente el número de versión para que los usuarios no tengan que instalar archivos de sustitución de origen desconocido.
