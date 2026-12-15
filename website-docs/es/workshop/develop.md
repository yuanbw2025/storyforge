---
title: Desarrolla tu primer complemento
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="build-your-first-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="desarrolla-tu-primer-complemento" class="project-doc-anchor" aria-hidden="true"></span>Desarrolla tu primer complemento {#开发第一个插件}

Objetivo: crea una «Nota de revisión de capítulos» independiente que guarde la lista de cambios de la obra actual para que siga siendo consultable tras recargar o reinstalar. Este ejemplo te enseña el proceso completo de entrega; después puedes sustituirlo por cualquier necesidad tuya que sea compatible.

Versiones actuales: API 1 y SDK 0.1. Lee primero el [alcance de las funcionalidades](/es/workshop/). Para la definición completa de los campos y el ciclo de vida, las referencias normativas son el [contrato técnico](https://github.com/yuanbw2025/storyforge/blob/main/docs/guides/PLUGIN-DEVELOPMENT.md) y el archivo local `tools/plugin-sdk/index.d.ts`. El SDK aún no se ha publicado en npm; no ejecutes `npm install @storyforge/plugin-sdk` esperando encontrar un paquete oficial.

## <span id="_1-prepare-the-environment" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-preparar-el-entorno-de-desarrollo" class="project-doc-anchor" aria-hidden="true"></span>1 Preparar el entorno de desarrollo {#_1-准备开发环境}

Necesitas Git, Node.js 24 y npm, además de un editor de código o una IA de programación que pueda editar archivos. Una IA que solo pueda chatear y no pueda ejecutar comandos puede ayudarte a escribir código, pero no puede empaquetar el producto ni verificar la instalación por ti.

Obtén el estado actual de la rama principal en un directorio nuevo. En un repositorio existente, no sobrescribas los cambios sin guardar ni fuerces un cambio de rama que los descarte:

```sh
git clone --branch main --single-branch https://github.com/yuanbw2025/storyforge.git storyforge-plugin-dev
cd storyforge-plugin-dev
npm ci
```

Aquí se clona la rama principal. Las funciones del Taller aún están en vista previa para desarrolladores. Después de obtener el código, anota el resultado de `git rev-parse HEAD` para que la aplicación anfitriona, el SDK y el paquete de documentación coincidan. No mezcles tipos e implementaciones de versiones diferentes.

## <span id="_2-create-independent-source" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-crear-tu-propio-directorio-de-codigo-fuente" class="project-doc-anchor" aria-hidden="true"></span>2 Crear tu propio directorio de código fuente {#_2-创建自己的源码目录}

Ejecuta el comando desde la raíz del repositorio de StoryForge:

```sh
node tools/plugin-sdk/cli.mjs create ../chapter-checklist
```

El nuevo directorio no debe existir todavía. Contiene `manifest.json`, `src/index.tsx` y `package.json` para el desarrollo. La CLI usará los tipos y las herramientas de compilación ya instalados en el repositorio de StoryForge; el ejemplo mínimo no requiere volver a instalar las dependencias en el directorio del complemento. El código fuente del complemento se conserva por separado del repositorio anfitrión y puede tener su propio repositorio Git.

## <span id="_3-change-identity-and-ui" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-modificar-la-identidad-y-la-interfaz" class="project-doc-anchor" aria-hidden="true"></span>3 Modificar la identidad y la interfaz {#_3-修改身份和界面}

Abre el archivo `manifest.json` del nuevo complemento, **deja intactos los demás campos de la plantilla** y modifica estos valores:

```json
{
  "id": "yourname.chapter-checklist",
  "version": "0.1.0",
  "name": "Nota de verificación de capítulos",
  "description": "Guarda una lista de comprobación para revisar los capítulos de la obra actual",
  "author": "Tu firma",
  "license": "MIT"
}
```

El fragmento anterior muestra los campos que debes modificar, no el manifiesto completo. Sustituye `yourname` por tu propio espacio de nombres en letras inglesas minúsculas. Para `license`, elige una licencia que tengas derecho a usar y con la que quieras publicar. Tras la primera publicación, mantén estable el ID del complemento y cambia el número de versión al actualizarlo.

Cambia `views[0].title` a «Nota de revisión del capítulo». En `src/index.tsx`, modifica el título del panel, la descripción y el texto del marcador de posición. Conserva la lectura, el guardado, los avisos de error y el tratamiento de `expectedRevision` de la plantilla, y termina primero una versión instalable. El campo que se guarda sigue siendo `text` en el esquema `note`; no es necesario cambiar la estructura de datos para modificar los textos.

**Efecto**: En el espacio de trabajo del complemento, el usuario ve tu título y un campo para introducir la lista de comprobación, que guarda en la obra actual. El complemento no examina ni modifica automáticamente el texto de los capítulos. Si quieres leer más contenido definitivo, comprueba primero si el SDK ofrece una interfaz para ello. No consultes la base de datos interna sin autorización.

## <span id="_4-check-and-package" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-comprobacion-y-empaquetado" class="project-doc-anchor" aria-hidden="true"></span>4 Comprobación y empaquetado {#_4-检查与打包}

Vuelve a la raíz del repositorio de StoryForge:

```sh
node tools/plugin-sdk/cli.mjs check ../chapter-checklist
node tools/plugin-sdk/cli.mjs pack ../chapter-checklist ../yourname.chapter-checklist-0.1.0.sfplugin
```

`check` valida el manifiesto, el tipado estricto y el paquete final; `pack` repite las comprobaciones y genera el paquete de instalación junto con su suma de comprobación SHA-256. Un resultado satisfactorio significa que se han superado las comprobaciones estáticas; aún hay que verificar las interacciones y la corrección de los datos en el paso siguiente. No comprimas manualmente los archivos TypeScript para luego cambiar la extensión del archivo comprimido.

El paquete contiene una fábrica de JavaScript independiente y sus recursos, y comparte la instancia de React de la aplicación anfitriona. Importa solo tipos desde `@storyforge/plugin-sdk`; no importes directamente componentes, almacenes de estado, la base de datos ni la IA interna de la aplicación anfitriona. Se prohíben las importaciones desde una CDN en tiempo de ejecución. Coloca los recursos en `assets/` y accede a ellos mediante `ctx.resources.url()`. Si necesitas una biblioteca de terceros escrita exclusivamente en JavaScript, instala la dependencia en el directorio del complemento, fija su versión y comprueba que se pueda empaquetar y ejecutar en el navegador. Cuando el usuario instala el complemento, no se ejecuta npm ni Python.

## <span id="_5-verify-in-an-isolated-work" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-instalacion-y-validacion-en-una-obra-independiente" class="project-doc-anchor" aria-hidden="true"></span>5 Instalación y validación en una obra independiente {#_5-在独立作品安装验收}

Ejecuta `npm run dev -- --host 127.0.0.1` en el repositorio y abre el Taller en la dirección que se muestra en el terminal. Crea una obra de prueba en un perfil nuevo del navegador dedicado a pruebas, en lugar de usar el proyecto real en el que trabaja actualmente el autor.

Sigue la [guía de instalación](/es/workshop/install) para importar el archivo `.sfplugin` generado, selecciona la obra actual y activa el complemento. Comprueba al menos lo siguiente:

- Introduce «Desarrollar la motivación en el capítulo 3», guarda y actualiza la página. El contenido sigue ahí y la entrada no es visible en otra obra.
- Desactiva y vuelve a activar. El contenido sigue ahí. Desinstala, vuelve a instalar desde el archivo original y activa. El contenido se puede leer.
- Exporta una copia de seguridad completa e impórtala en un entorno de pruebas independiente. Confirma que esté desactivado de forma predeterminada y que el contenido se pueda leer tras la reinstalación.
- Si se edita en dos pestañas a la vez, al guardar una versión desactualizada se debe notificar un conflicto en lugar de sobrescribir el contenido sin aviso.
- Se puede usar en una pantalla estrecha; los errores se muestran; el inicio seguro permite omitir la carga.

Tras modificar el código, incrementa la versión del paquete y vuelve a empaquetarlo; después, pruébalo cambiando de versión de forma explícita. Si cambias el esquema, debes implementar y verificar una migración; no borres los datos del navegador para sortear un fallo de actualización. Registra qué pasó las pruebas, qué falló y qué quedó sin verificar, y luego [publica](/es/workshop/publish).

## <span id="_6-extend-the-feature" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-amplia-tus-funcionalidades" class="project-doc-anchor" aria-hidden="true"></span>6 Amplía tus funcionalidades {#_6-扩展你的功能}

| Necesidad | Interfaces y reglas |
| --- | --- |
| Datos propios e interfaces complejas | `ui` + `data`: el manifiesto declara las vistas y los esquemas; las actualizaciones incluyen la revisión que se leyó |
| Cronología del mundo o avance de la historia | `domain.history`, ranuras `history` o `story-timeline`; un solo sustituto por objetivo |
| Propuestas estructuradas de IA | `aiTasks` + `ai.propose`: solo se admite el contexto registrado; el autor inicia y confirma |
| Reutilización de capacidades entre complementos | `provides` o `consumes` + `services`: versiones exactas de las dependencias y el mismo registro titular |
| Entradas del mundo y reglas de rol de mesa | `worldSemantics` o `rulePacks`: adopción explícita para las entradas y congelación al publicar para las reglas |
| Servicios externos | `network` o `connectors`: declarar los orígenes y las herramientas y explicar el uso de la red, los costes y el entorno de ejecución |

La versión del formato del manifiesto, la del SDK, la del complemento y la del esquema de los registros tienen funciones distintas y no deben confundirse. Los paquetes tienen un límite de 16 MiB comprimidos, 32 MiB descomprimidos y 256 archivos; los datos estructurados usan un subconjunto acotado del esquema. Consulta las convenciones técnicas y los archivos de tipos cuando necesites conocer las reglas exactas y las firmas de las interfaces. No dejes que la IA suponga que existen métodos que no existen.
