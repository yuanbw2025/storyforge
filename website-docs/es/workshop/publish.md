---
title: Publicar y mantener complementos
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="publish-and-maintain-plugins" class="project-doc-anchor" aria-hidden="true"></span><span id="publicar-y-mantener-complementos" class="project-doc-anchor" aria-hidden="true"></span>Publicar y mantener complementos {#发布与维护插件}

El Taller no ofrece actualmente servicios de subida de archivos con inicio de sesión, pago, valoración ni revisión automática. Puedes compartir los archivos de instalación, mantener tu propio catálogo estático o solicitar la inclusión oficial. El repositorio de código fuente, el paquete de instalación y el catálogo del Taller son tres cosas distintas: el código fuente sirve para el mantenimiento, `.sfplugin` para la instalación y el JSON del catálogo para encontrar y descargar los paquetes.

## <span id="prepare-a-release" class="project-doc-anchor" aria-hidden="true"></span><span id="preparativos-para-la-publicacion" class="project-doc-anchor" aria-hidden="true"></span>Preparativos para la publicación {#发布前准备}

Prepara el paquete de instalación y su suma de comprobación SHA-256, el ID y la versión del complemento, las API y los SDK compatibles y el commit de la aplicación anfitriona que se usó en las pruebas, el autor y la licencia, la lista exacta de dependencias, las instrucciones de uso y capturas de pantalla, la ubicación del código fuente, las notas de actualización y una forma de comunicar problemas. Indica si se necesita un modelo, acceso a la red, una clave o un programa local, dónde se guardan los datos y qué queda tras la desinstalación.

Verifica la instalación independiente, la recarga, el aislamiento entre obras, la desactivación y posterior reactivación, la desinstalación y reinstalación, la copia de seguridad y su restauración, la actualización de versión y la recuperación tras fallos. Verifica por separado los casos que impliquen dependencias, sustituciones, IA o servicios externos. Los materiales de publicación no deben contener manuscritos, claves de API, rutas absolutas locales ni copias de seguridad privadas de pruebas.

## <span id="route-one-share-the-package" class="project-doc-anchor" aria-hidden="true"></span><span id="opcion-1-compartir-el-archivo-de-instalacion" class="project-doc-anchor" aria-hidden="true"></span>Opción 1: compartir el archivo de instalación {#路径一-分享安装文件}

1. Sigue el [tutorial de desarrollo](/es/workshop/develop) para generar un archivo `.sfplugin` y conserva el resumen criptográfico que devuelve `pack`.
2. Aloja el paquete de instalación en tu propia ubicación de descarga o envíaselo a los usuarios por el canal que elijas, junto con las instrucciones y el resumen criptográfico.
3. Los usuarios descargan el archivo original, eligen **Instalar desde archivo** en el Taller, seleccionan una obra o un mundo y activan el complemento. Si hay dependencias, proporciona también sus versiones exactas.

Este método no depende de un servidor de directorio. Se puede adjuntar un ZIP con el código fuente, pero debe llevar la indicación «Para desarrollo; no se puede instalar directamente». SHA-256 se usa para verificar la integridad de los archivos; no es una firma que acredite la identidad del autor ni una prueba de una revisión de seguridad.

## <span id="route-two-maintain-a-community-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="opcion-2-mantener-el-directorio-de-la-comunidad" class="project-doc-anchor" aria-hidden="true"></span>Opción 2: mantener el directorio de la comunidad {#路径二-维护社区目录}

Coloca `catalog.json` y los archivos de los paquetes en una dirección HTTPS estática que controles, por ejemplo:

```text
catalog.json
packages/yourname.chapter-checklist-0.1.0.sfplugin
```

A continuación se muestra la plantilla del catálogo. Sustituye el ID, la versión y los demás valores por los valores reales del manifiesto del paquete de instalación, y sustituye `digest` por el resumen de 64 dígitos hexadecimales en minúsculas generado al crear el paquete. Las cadenas de marcador de posición no se pueden usar para la instalación.

```json
{
  "format": 1,
  "name": "Mi catálogo de complementos",
  "entries": [{
    "id": "yourname.chapter-checklist",
    "version": "0.1.0",
    "name": "Nota de revisión de capítulos",
    "description": "Guarda una lista de comprobación de las revisiones de capítulos de la obra actual",
    "author": "Tu firma",
    "kind": "feature",
    "owner": "work",
    "url": "packages/yourname.chapter-checklist-0.1.0.sfplugin",
    "digest": "Sustituye por el hash SHA256 real de 64 caracteres",
    "dependencies": {}
  }]
}
```

Todas las dependencias deben figurar con sus versiones exactas en el mismo catálogo. Las URL de los paquetes pueden ser relativas a la dirección del catálogo. Deben devolver directamente los bytes del archivo, no una página de inicio de sesión ni una redirección a la descarga. Tanto los servidores del catálogo como los de los paquetes de instalación deben permitir lecturas de origen cruzado desde el sitio de StoryForge (CORS). Un catálogo del mismo origen que la aplicación local puede usar la dirección HTTP actual; los catálogos externos requieren HTTPS.

En el navegador, abre «Añadir catálogo de la comunidad» en el Taller, introduce la URL completa del JSON del catálogo y haz clic en **Leer catálogo**. Completa la descarga, instala las dependencias y verifica la activación. Que la página se abra en una pestaña nueva no significa que funcione la lectura desde otro origen. El catálogo completo no debe superar 1 MB ni 1000 entradas. Consulta las normas de desarrollo para ver los límites de tamaño de los paquetes.

## <span id="route-three-request-official-listing" class="project-doc-anchor" aria-hidden="true"></span><span id="ruta-3-solicitar-inclusion-oficial" class="project-doc-anchor" aria-hidden="true"></span>Ruta 3: Solicitar inclusión oficial {#路径三-申请官方收录}

Abre una PR en el [repositorio de StoryForge](https://github.com/yuanbw2025/storyforge) con `main` como rama de destino. Confirma primero que la aplicación anfitriona incluye la [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) e indica el commit de la aplicación anfitriona y las versiones de la API y del SDK que se probaron.

Añade metadatos precisos a `entries` en `public/workshop/catalog.json` sin modificar las entradas existentes. Se recomienda enlazar a un archivo inmutable bajo tu control y accesible por HTTPS, y adjuntar el código fuente, la licencia, capturas de pantalla, la versión que se ha probado, las dependencias, las capacidades de red y los registros de migración y aceptación. Una PR es solo una solicitud de inclusión. El equipo de mantenimiento decide si la acepta tras comprobar la autorización del autor, las funciones, los datos y las condiciones de distribución. No se garantiza la publicación automática.

Al regenerar los ejemplos oficiales se conservan las entradas del catálogo de la comunidad. El equipo de mantenimiento aún debe comprobar las diferencias en el catálogo, la disponibilidad de las dependencias y las direcciones inmutables de los paquetes. El generador no sustituye la evaluación de la confianza ni la revisión del contenido.

Si no sabes cómo abrir una PR, puedes empezar por [Sugerencias de funciones](/es/feedback/feature): explica para qué sirve el complemento, comparte su código fuente y el enlace de descarga, y pide ayuda al equipo de mantenimiento. No envíes claves ni borradores privados en comentarios públicos.

## <span id="release-an-update" class="project-doc-anchor" aria-hidden="true"></span><span id="publicar-una-nueva-version" class="project-doc-anchor" aria-hidden="true"></span>Publicar una nueva versión {#发布新版本}

Mantén el ID estable e incrementa la versión `x.y.z`. Los bytes de los archivos de una versión ya publicada deben permanecer intactos. Aunque solo cambie el texto, publica una nueva versión con una nueva huella digital y conserva el paquete anterior para poder restaurar las obras más antiguas.

Los cambios en la estructura de datos requieren incrementar la versión del esquema e implementar una migración exclusivamente de datos. Proporciona registros de éxito, fallo y recuperación al migrar de los datos antiguos a los nuevos. La definición no puede cambiar sin aviso en la misma versión del esquema. Al actualizar las dependencias, fija las versiones exactas y verifica que los paquetes del conjunto funcionen juntos. El Taller no actualiza en segundo plano, ejecuta migraciones ni habilita nuevas versiones de forma automática.

Explica el orden: desactivar el componente consumidor, cambiar la versión del proveedor y reinstalar el consumidor compatible. No pidas a los usuarios que eliminen la base de datos del navegador para actualizar. Si se detecta una publicación defectuosa, anuncia las versiones afectadas y los pasos de recuperación, conserva los datos de los autores y no ocultes el problema sustituyendo archivos bajo el mismo número de versión.
