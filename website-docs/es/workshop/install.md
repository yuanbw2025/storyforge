---
title: Instalar y usar complementos
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="install-and-use-plugins" class="project-doc-anchor" aria-hidden="true"></span><span id="instalar-y-usar-complementos" class="project-doc-anchor" aria-hidden="true"></span>Instalar y usar complementos {#安装与使用插件}

Ámbito de aplicación: vista previa de desarrollo de complementos 1.0. Comprueba primero que la versión que usas incluye el Taller. Consulta el estado actual en la [página de inicio del Taller](/es/workshop/). Para el primer uso, se recomienda trabajar con una obra de prueba independiente y exportar antes una [copia de seguridad completa](/es/guides/backup-restore) de las obras importantes.

## <span id="open-workshop-and-try-the-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="abre-el-taller-y-pruebalo" class="project-doc-anchor" aria-hidden="true"></span>Abre el Taller y pruébalo {#打开工坊并体验}

1. Abre `workshop` añadiéndolo después de la ruta de la aplicación en tu dirección actual de StoryForge. Por ejemplo, si tu aplicación local está en `http://localhost:5173/storyforge/`, el Taller está en `http://localhost:5173/storyforge/workshop`. Conserva tu propio dominio, puerto y ruta de aplicación en lugar de copiar la dirección de otra persona.
2. Haz clic en **Activar la vista previa del Taller para desarrolladores**. Después podrás entrar en el Taller desde la página de inicio.
3. En **Descubrir complementos**, selecciona **Crear una obra de ejemplo** o **Crear un mundo de ejemplo**, lee el aviso de confirmación y procede con la creación. Se creará contenido de prueba independiente y se instalará un complemento de referencia, sin hacer llamadas a la IA.
4. En la obra puedes probar «Notas de escritura», y en el mundo, «Banco de trabajo de historia del mundo». Guarda una entrada, actualiza la página para comprobar que sigue ahí y luego prueba a desactivar el complemento.

**Resultado esperado**: la nota se guarda con la obra actual. El espacio de trabajo del historial muestra la línea temporal, y el servicio de calendario le proporciona el formato de fecha. Tras desactivar el complemento del historial, el contenido que ya se haya incorporado al historial oficial sigue disponible en el panel oficial.

## <span id="install-a-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="instalar-un-complemento" class="project-doc-anchor" aria-hidden="true"></span>Instalar un complemento {#安装一个插件}

### <span id="download-from-a-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="descargar-desde-el-catalogo" class="project-doc-anchor" aria-hidden="true"></span>Descargar desde el catálogo {#从目录下载}

1. En **Descubrir complementos**, busca el complemento por su nombre y revisa su autoría, finalidad, ámbito y dependencias.
2. Haz clic en **Descargar e instalar**. También se descargarán las dependencias en las versiones exactas indicadas en el catálogo. El código aún no se activa.
3. Ve a **Instalados**. En la parte superior, selecciona el espacio de trabajo y **Obra actual** o **Mundo actual**, según el ámbito del complemento.
4. Haz clic en **Activar**, lee el aviso de confianza y luego haz clic en **Confiar y activar**.
5. Abre el **Banco de trabajo de complementos** o ve a la página **Historia del mundo** o **Progreso de la historia** que sustituye el complemento.

### <span id="install-a-shared-file" class="project-doc-anchor" aria-hidden="true"></span><span id="instalar-desde-un-archivo-que-te-haya-enviado-otra-persona" class="project-doc-anchor" aria-hidden="true"></span>Instalar desde un archivo que te haya enviado otra persona {#从别人发来的文件安装}

Descarga el archivo `.sfplugin` original que proporciona el autor y haz clic en **Instalar desde un archivo** en el Taller. No lo descomprimas para arrastrarlo al Taller ni uses un ZIP del código fuente o un paquete de recursos de desarrollo como paquete del complemento. Si hay dependencias, consigue e instala primero las versiones exactas que indica el autor y luego sigue los pasos anteriores para activar el complemento.

### <span id="read-a-community-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="anadir-un-directorio-de-la-comunidad" class="project-doc-anchor" aria-hidden="true"></span>Añadir un directorio de la comunidad {#添加社区目录}

En **Descubrir complementos**, introduce la dirección HTTPS del archivo JSON que te ha facilitado el autor en el campo de dirección del catálogo de la comunidad y haz clic en **Cargar catálogo**. Es la dirección del archivo del catálogo, no la página principal del proyecto, la vista de un archivo en GitHub ni una página de descarga. Cargar el catálogo no instala ningún complemento, y mucho menos lo marca como de confianza o lo activa.

## <span id="update-disable-and-uninstall" class="project-doc-anchor" aria-hidden="true"></span><span id="actualizacion-y-desactivacion" class="project-doc-anchor" aria-hidden="true"></span>Actualización y desactivación {#更新与停用}

- **Desactivar**: en «Instalados», desactiva el complemento para la obra o el mundo actual. Esto no elimina registros ni afecta automáticamente a otras obras.
- **Actualizar**: haz primero una copia de seguridad, desactiva los complementos que dependen de este y luego desactiva el propio complemento. Tras instalar el nuevo paquete, haz clic en **Cambiar a esta versión**. Una vez completada la migración correctamente, vuelve a activar los complementos en el orden de sus dependencias. No sobrescribas los archivos que el autor ya haya publicado para la misma versión.
- **Desinstalar**: elimina del navegador el paquete instalado sin borrar los datos de creación. Si el paquete sigue activo en otras obras, desactívalo en los ámbitos correspondientes y vuelve a intentar desinstalarlo.
- **Restaurar**: consulta las generaciones anteriores de datos en «Recuperación de datos y registro de operaciones». Si necesitas un paquete anterior, instala la versión correspondiente. La restauración conserva las ediciones más recientes realizadas antes de restaurar. Para más detalles, consulta [Solución de problemas y recuperación](/es/workshop/troubleshooting).

## <span id="saving-and-moving-devices" class="project-doc-anchor" aria-hidden="true"></span><span id="guardar-y-cambiar-de-dispositivo" class="project-doc-anchor" aria-hidden="true"></span>Guardar y cambiar de dispositivo {#保存和换设备}

Los paquetes de complementos se guardan en la base de datos local asociada a la dirección actual en el navegador. Cada obra o mundo guarda sus propios ajustes de activación y registros. Al cambiar de navegador, puerto o dirección del sitio, estos datos no se migran automáticamente.

Una copia de seguridad completa de la obra conserva los datos de los complementos y los contratos de versión, pero **no incluye los paquetes ejecutables de los complementos**. Al cambiar de dispositivo, conserva la copia de seguridad y los paquetes de instalación originales. Tras la importación, los complementos están desactivados de forma predeterminada. Reinstala las versiones correspondientes y confirma que confías en ellas. Las propuestas anteriores de la IA y los resultados de las herramientas se conservan en modo de solo lectura. Las tareas externas antiguas no se reanudan automáticamente.

## <span id="ai-and-external-tools" class="project-doc-anchor" aria-hidden="true"></span><span id="uso-de-ia-o-herramientas-externas" class="project-doc-anchor" aria-hidden="true"></span>Uso de IA o herramientas externas {#使用-ai-或外部工具}

Las notas normales y las cronologías no requieren configurar un modelo. Para usar un complemento de IA, configura un modelo, inicia expresamente el complemento en el panel anfitrión y, después de revisar y editar las propuestas, confirma el guardado. Las propuestas sin confirmar no constituyen contenido oficial. El coste depende del servicio del modelo.

Las herramientas MCP muestran el destino, los parámetros y la pantalla de confirmación. Es posible que haya que iniciar o autenticar los servicios externos por separado. No incluyas los tokens del anfitrión en los manifiestos de los complementos ni en las copias de seguridad. Las funciones declaradas como consultas de red envían solicitudes a los sitios web correspondientes, así que lee primero las indicaciones del autor. Si se produce un error, no pulses repetidamente «Reintentar» sin comprobar la causa; consulta los [pasos para solucionar problemas](/es/workshop/troubleshooting).
