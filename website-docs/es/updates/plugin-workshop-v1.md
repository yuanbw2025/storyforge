<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugins-and-workshop-1-0-trial-brief" class="project-doc-anchor" aria-hidden="true"></span><span id="resumen-de-la-version-preliminar-1-0-de-los-complementos-y-el-taller" class="project-doc-anchor" aria-hidden="true"></span>Resumen de la versión preliminar 1.0 de los complementos y el Taller {#插件与创意工坊-1-0-体验版简报}

> Fecha de verificación: 2026-10-08 · Commit de desarrollo `53c276f3` · API 1 / SDK 0.1 (vista previa para desarrolladores).

::: warning 2026-10-08 Instantánea histórica de aceptación
Esta página conserva el registro de comprobación del 2026-10-08. Consulta la [guía del taller](/es/workshop/) para el procedimiento actual y la PR para el estado más reciente de la entrega y las comprobaciones.

En el momento de la comprobación, la [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) seguía siendo un borrador sin fusionar. Comprobación adicional a las 16:14 (hora de Pekín): la [CI remota](https://github.com/yuanbw2025/storyforge/actions/runs/37734889246) había fallado. De las pruebas de regresión en el navegador, 229 se superaron, 1 falló y 2 se omitieron. El recorrido completo por el mundo abierto de texto no recibió el resultado de combate esperado y volvió a fallar al reintentarlo. La causa aún está por determinar, así que no se puede atribuir el fallo directamente al complemento. Lo que sigue describe la implementación y la verificación local en esta rama; no significa que estas funciones ya estén disponibles en la rama main actual, en una versión oficial o en la aplicación en línea. «1.0» identifica la edición preliminar del complemento y del Taller, no un nuevo número de versión oficial de StoryForge.
:::

Los complementos permiten a los autores de la comunidad reunir interfaces, lógica de procesamiento, datos propios, tareas de IA y herramientas externas en paquetes funcionales independientes que los usuarios pueden activar por obra o por mundo. El Taller permite descubrir y buscar complementos, instalarlos desde archivos, confirmar que se confía en ellos, activarlos y desactivarlos, desinstalarlos y gestionar sus versiones. Así se reduce la necesidad de incorporar todas las funciones de la comunidad al proyecto principal. Esta versión utiliza la gestión local y la distribución mediante un catálogo HTTPS estático, sin necesidad de un servidor de creación en línea.

## <span id="implemented-trial-scope" class="project-doc-anchor" aria-hidden="true"></span><span id="alcance-de-la-experiencia-implementada" class="project-doc-anchor" aria-hidden="true"></span>Alcance de la experiencia implementada {#已实现的体验范围}

El marco de plugins gestiona la integración de funciones, las combinaciones exactas de dependencias, el almacenamiento de datos, las actualizaciones y la recuperación. El Taller permite descubrir y gestionar los plugins. Los primeros módulos que se pueden sustituir son **Historia del mundo** y **Progresión narrativa**. El espacio de trabajo de historia puede recurrir a un servicio de calendario independiente para comprobar que varios plugins funcionan juntos. Otros productos de creación ofrecen un espacio de trabajo genérico para plugins; esto no significa que se puedan sustituir los algoritmos especializados de cada producto.

La entrega incluye **12 paquetes de referencia** para usos como servicios de calendario, notas, líneas temporales, flujos argumentales, tarjetas de contenido, paquetes combinados, inspiración con IA, festividades del mundo, reglas de rol de mesa y herramientas MCP. Los paquetes de referencia sirven para mostrar las interfaces y validar los tipos de extensiones. No limitan a la comunidad al desarrollo de estas funciones ni constituyen dependencias estables de terceros.

## <span id="how-to-try-it" class="project-doc-anchor" aria-hidden="true"></span><span id="como-probarlo" class="project-doc-anchor" aria-hidden="true"></span>Cómo probarlo {#如何试用}

Los siguientes pasos se aplican a las compilaciones de desarrollo que incluyen los commits anteriores.

1. Abre `/workshop/discover` bajo la ruta base de la aplicación de desarrollo. Por ejemplo, si está desplegada bajo `/storyforge/`, usa `/storyforge/workshop/discover`. El acceso está oculto de forma predeterminada. Haz clic en «Activar la vista previa de desarrollo del Taller» para mostrarlo en la página de inicio.
2. En el Taller, selecciona «Crear una obra de prueba» o «Crear un mundo de prueba». Tras confirmar, se crean contenidos de prueba independientes y se activa el complemento de referencia. La creación de esta muestra no llama a la IA ni consume la cuota del modelo.
3. Prueba a añadir una entrada al historial, editar una nota y recargar la página. Después, en «Instalados», prueba a desactivar el complemento, reiniciar o desinstalarlo y volverlo a instalar, y comprueba que se recuperan la interfaz y los datos. Para una instalación normal, instala el complemento desde un archivo o directorio `.sfplugin`, elige una obra o un mundo y confirma explícitamente que confías en el complemento antes de activarlo. La instalación por sí sola no ejecuta el código del complemento.
4. Antes de usar las funciones de IA, configura tu propio modelo. El autor debe iniciar la operación de forma explícita, revisar las propuestas y después confirmar la escritura. Las herramientas externas solo se ejecutan tras la confirmación a través de la aplicación anfitriona. Si necesitas un programa local, configura por separado el puente local opcional.

Los paquetes de instalación de complementos se guardan en los datos del sitio del navegador actual. No se transfieren automáticamente al cambiar de navegador, puerto o dirección del sitio. Para el uso habitual de los complementos no hace falta instalar Node ni Python. El puente stdio local opcional requiere Node.js 22+, listas de orígenes y comandos permitidos y un token de emparejamiento temporal.

## <span id="how-developers-deliver-a-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="como-realizan-la-entrega-los-desarrolladores" class="project-doc-anchor" aria-hidden="true"></span>Cómo realizan la entrega los desarrolladores {#开发者如何交付}

Los desarrolladores crean complementos con el SDK público, declaran sus interfaces, estructuras de datos, dependencias y capacidades necesarias y, tras la verificación, los empaquetan como archivos `.sfplugin`. El código y las dependencias se incluyen en el paquete. La instalación no ejecuta npm install ni descarga dependencias de ejecución desde una CDN. El entorno de desarrollo usa la versión de Node y las dependencias especificadas en el repositorio.

En este repositorio de la versión de desarrollo, el flujo básico es el siguiente:

```sh
node tools/plugin-sdk/cli.mjs create ../my-plugin
node tools/plugin-sdk/cli.mjs check ../my-plugin
node tools/plugin-sdk/cli.mjs pack ../my-plugin ../my-plugin.sfplugin
```

La comunidad puede distribuir archivos o mantener un directorio HTTPS estático. Las incorporaciones al directorio oficial se realizan mediante PR. Para sustituir módulos especializados sigue siendo necesario diseñar una interfaz para cada módulo. Los complementos no deben depender directamente de los componentes privados, el Store, la base de datos ni los módulos internos de IA de la aplicación anfitriona. Consulta la versión concreta de la guía de desarrollo indicada al final del documento para ver los detalles de las interfaces y ejemplos completos.

## <span id="changes-to-the-existing-project" class="project-doc-anchor" aria-hidden="true"></span><span id="cambios-en-el-proyecto-existente" class="project-doc-anchor" aria-hidden="true"></span>Cambios en el proyecto existente {#对现有项目的改动}

Esta extensión de la base técnica compartida abarca la instalación, los datos, la interfaz y los flujos de ejecución, no solo la página de descarga. Se mantienen los límites existentes de pertenencia de los datos de obras, mundos, recursos multimedia y publicaciones de productos. Los complementos no se saltan los flujos de archivado de mundos, de definición del destino de los productos ni de ejecución de los productos.

| Área | Cambios e impacto en la rama de desarrollo |
| --- | --- |
| Base de datos y copias de seguridad | Se añaden 5 tablas relacionadas con los complementos. Versión de la base de datos: 10 → 11; versión de las copias de seguridad: 14 → 15. En la base de datos solo se añaden tablas y hay una vía de conversión definida para las copias completas de la versión 14. Esto no permite considerar compatibles las copias dañadas ni otros formatos antiguos. |
| Infraestructura de complementos | SDK, carga de paquetes, validación de declaraciones, gestión de dependencias, fijación de versiones, migración y recuperación. Los datos propios de los complementos se aíslan por obra o mundo. |
| Interfaz de producto | Un taller oculto por defecto, un acceso a las extensiones que se puede desactivar, las primeras sustituciones para el historial y la progresión de la historia, y un espacio de trabajo común para los productos de autoría. |
| IA y gobernanza de datos | Se reutilizan tres registros: contexto, campos modificables y ciclo de vida de las tablas. La IA genera primero propuestas, que solo se escriben tras la confirmación del autor. La ejecución sigue utilizando los registros existentes de Harness. |
| Mundos y publicaciones de productos | La semántica de los complementos se incorpora a las entradas del mundo tras la confirmación del autor; los cambios posteriores no se sincronizan automáticamente. Las reglas de rol de mesa se congelan con la versión del producto mediante la interfaz RulePack existente. Las publicaciones y sesiones anteriores conservan su versión original. |
| Funciones externas | Cliente MCP, consulta y cancelación de tareas y puente stdio local opcional. No se añaden cuentas, pagos ni servicios de creación en línea. |

## <span id="data-retention-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="conservacion-y-recuperacion-de-datos" class="project-doc-anchor" aria-hidden="true"></span>Conservación y recuperación de datos {#数据保留与恢复}

Desactivar o desinstalar un complemento conserva los datos creativos. Las copias de seguridad de una obra incluyen la configuración, los datos, los contratos y los registros de operaciones, pero **no incluyen paquetes de instalación ejecutables**. Tras la importación, los complementos están desactivados de forma predeterminada y solo se ejecutan después de reinstalar la versión correspondiente y confirmarla. Las propuestas anteriores de la IA, los cambios del autor y los resultados de las herramientas se conservan como registros de solo lectura. No se restauran automáticamente los permisos de escritura en la obra original ni el control de tareas externas.

La identidad de la instalación incluye la versión exacta y el hash SHA-256. Las dependencias quedan fijadas a versiones concretas y un contenido con bytes distintos no puede sobrescribir una instalación de la misma versión. La migración escribe los datos en una nueva generación y solo cambia a ella si se valida correctamente. Si la validación falla, se conservan los datos anteriores. La restauración también conserva los cambios más recientes en lugar de sobrescribirlos con un estado anterior. Si falta un complemento, se conservan la obra y sus datos, pero las interacciones propias de ese complemento solo se pueden restaurar con el complemento correspondiente.

El inicio seguro omite la carga de complementos antes de la ejecución. Para activarlo, usa el «Modo seguro» del Taller o añade `?safe-plugins=1` a la URL de la aplicación y, a continuación, desactiva el complemento defectuoso. No puede detener un bucle infinito que ya se esté ejecutando en el hilo principal.

## <span id="current-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="limitaciones-actuales" class="project-doc-anchor" aria-hidden="true"></span>Limitaciones actuales {#当前限制}

- Los complementos nativos de la interfaz se ejecutan con el mismo origen que la aplicación anfitriona y se consideran código de confianza. Las declaraciones de capacidades constituyen un contrato de interfaz, **no un entorno aislado de seguridad que proteja frente a código malicioso**. Instala solo complementos de fuentes fiables.
- El SDK sigue siendo una vista previa para desarrolladores y aún no hay un compromiso de compatibilidad a largo plazo entre versiones principales. Un espacio de trabajo de propósito general no implica que los componentes internos de todos los módulos especializados ya puedan sustituirse.
- Esta versión no incluye MCP Apps, sampling, roots, un protocolo estándar para complementos Worker, actualizaciones automáticas en segundo plano, cuentas en línea, pagos, valoraciones ni subidas a un servidor.
- Las pruebas de regresión de IA y HTTP usan simulaciones reproducibles y no han realizado llamadas a los modelos de pago del autor. Superar las pruebas no garantiza la calidad de los modelos reales ni la disponibilidad de los servicios externos.
- Aún quedan por verificar la durabilidad de la memoria a largo plazo, el rendimiento en distintos dispositivos y la distribución en Windows y Linux.

## <span id="validation-and-evidence-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="resultados-de-la-verificacion-y-limites-de-las-evidencias" class="project-doc-anchor" aria-hidden="true"></span>Resultados de la verificación y límites de las evidencias {#验证结果与证据边界}

A continuación se muestran los **resultados locales del commit de desarrollo `53c276f3`**, recogidos en el informe de entrega y en los registros correspondientes. No proceden de pruebas del complemento repetidas con motivo de esta edición de la base de conocimientos ni pueden sustituir la validación final de la PR en el entorno remoto.

| Verificación | Resultados registrados |
| --- | --- |
| CI local completa | Se superaron 784 archivos de prueba y 4252 pruebas, así como las comprobaciones de arquitectura, registro, documentación, tipos, compilación y tamaño. |
| Suite completa de regresión en el navegador | 230 pruebas superadas y 2 omitidas; los casos de CSP y PWA sin conexión se superaron por separado en la compilación de producción. |
| Pruebas de aceptación del complemento de producción para el commit final | 14 pruebas superadas y 1 omitida; esta configuración de prueba del producto, exclusiva para desarrollo, se verificó con la suite completa en el entorno de desarrollo. |
| Flujos de desarrollo y datos | Creación, comprobación y empaquetado del SDK, así como rechazo de importaciones fuera del ámbito permitido; las pruebas de regresión cubren la composición de complementos, la recuperación, el aislamiento de importaciones y la migración de versiones. |
| Capacidades externas | Se simularon la IA y HTTP; se verificó en macOS un subproceso local con stdio. |

Las cifras de rendimiento son muestras de una sola máquina de desarrollo: arranques en frío alternos, con 2 series de calentamiento y 12 de medición. Sin complementos, la mediana del tiempo hasta que el DOM de la página de inicio estuvo listo pasó de 463,7 a 470,6 ms (+1,49 %), y el primer renderizado de contenido pasó de 176 a 184 ms (+4,55 %); con los complementos desactivados no se cargó el entorno de ejecución del Taller. Con la combinación estándar de complementos, la muestra de introducción de texto principal abarcó 59 eventos, con un tiempo de respuesta en el percentil 95 de unos 16,3 ms. No se observaron tareas de más de 50 ms en el hilo principal. Estos resultados no garantizan el rendimiento en todos los dispositivos.

El siguiente paso es comprobar la instalación, el uso, la desactivación, la actualización y la recuperación con datos de pruebas independientes. Después, los comentarios servirán para mejorar el taller, las interfaces de los módulos especializados, el funcionamiento prolongado y la validación multiplataforma, y para aclarar la política de compatibilidad. Las PR y los resultados del despliegue siguen siendo la referencia para conocer el estado de la integración en la rama principal y de la puesta en línea.

## <span id="pinned-references" class="project-doc-anchor" aria-hidden="true"></span><span id="materiales-de-version-fija" class="project-doc-anchor" aria-hidden="true"></span>Materiales de versión fija {#固定版本资料}

- [PR #113: código y estado actual de las comprobaciones](https://github.com/yuanbw2025/storyforge/pull/113)
- [Commit de entrega 53c276f3](https://github.com/yuanbw2025/storyforge/commit/53c276f350e66e58a9e83fc3a3f7b4826b5632d7)
- [Guía de desarrollo de complementos](https://github.com/yuanbw2025/storyforge/blob/53c276f350e66e58a9e83fc3a3f7b4826b5632d7/docs/guides/PLUGIN-DEVELOPMENT.md)
- [Complementos y Taller: hoja de ruta de la fase 1](https://github.com/yuanbw2025/storyforge/blob/53c276f350e66e58a9e83fc3a3f7b4826b5632d7/docs/roadmap/PLUGIN-WORKSHOP-V1.md)

Sigue leyendo: [Notas de desarrollo pendientes de integración](/es/updates/development-status) · [Registro de cambios](/es/updates/changelog) · [Copias de seguridad y restauración](/es/guides/backup-restore).
