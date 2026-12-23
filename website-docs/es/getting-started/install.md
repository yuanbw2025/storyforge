<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="install-and-launch" class="project-doc-anchor" aria-hidden="true"></span><span id="instalacion-e-inicio" class="project-doc-anchor" aria-hidden="true"></span>Instalación e inicio {#安装与启动}

## <span id="cambiar-el-idioma-de-la-aplicacion" class="project-doc-anchor" aria-hidden="true"></span>Cambiar el idioma de la aplicación {#切换应用语言}

La rama main actual ofrece 简体中文, English, Français, Deutsch, Italiano y Español. Elige el idioma al pie de la barra lateral de inicio o en Configuración general → Idioma → Idioma de la aplicación. En móvil, abre primero el menú de inicio. Comprueba los botones y mensajes; la elección se conserva al recargar. La primera visita usa el idioma del navegador o el inglés si no está disponible.

![Español seleccionado como idioma de la aplicación en los ajustes](/images/tutorials/es/settings/language-settings.png)

El cambio no traduce manuscritos, títulos, plantillas propias ni respuestas ya recibidas. Una tarea por segmentos en curso conserva el idioma fijado al comenzar. Para usar otro idioma, atiende primero la tarea original y después inicia explícitamente una nueva. Los juegos incluidos y sus páginas propias mantienen sus idiomas. El menú superior de la documentación permite cambiar entre las seis versiones.

## <span id="version-de-base-de-datos-incompatible-al-iniciar" class="project-doc-anchor" aria-hidden="true"></span>Versión de base de datos incompatible al iniciar {#启动时提示数据库版本不兼容}

Conserva el error y el entorno original. No borres la base de datos ni los datos de la aplicación, ni cambies de puerto repetidamente. Si los datos proceden de una versión más reciente, usa una versión compatible en la dirección o carpeta de usuario original; conserva los respaldos originales. Tras corregir el entorno, recarga desde la página de error. Si persiste, envía la versión y el diagnóstico. La corrección limita la versión de apertura sin añadir migraciones; consulta [compatibilidad](/es/updates/compatibility).

## <span id="conectar-un-agente-local-tras-iniciar-la-aplicacion-desde-el-codigo-fuente" class="project-doc-anchor" aria-hidden="true"></span>Conectar un agente local tras iniciar la aplicación desde el código fuente {#源码启动后连接本地agent}

La rama principal ya integra StoryForge MCP. Tras iniciar la aplicación, abre «Ajustes generales → StoryForge MCP», elige el alcance y copia la configuración del cliente. Mantén en línea la ventana de autorización. La conexión por sí sola no inicia tareas del modelo. Sigue la [guía práctica de MCP](/es/guides/local-agent-mcp) y consulta las [notas de compatibilidad](/es/updates/compatibility) para conocer las funciones que incluye el paquete de la versión publicada.

## <span id="choose-a-run-method-before-downloading" class="project-doc-anchor" aria-hidden="true"></span><span id="elige-un-modo-de-ejecucion-antes-de-descargar" class="project-doc-anchor" aria-hidden="true"></span>Elige un modo de ejecución antes de descargar {#下载前先选一种运行方式}

- **Solo quieres usar la aplicación:** Elige el instalador o el ZIP portátil para tu dispositivo. Extrae por completo el paquete portátil y ejecuta el archivo de inicio que contiene. No ejecutes los comandos de instalación desde el código fuente.
- **Quieres mantener la aplicación al día con Git o desarrollarla:** Sigue el procedimiento con código fuente que aparece más abajo y asegúrate de tener Node.js 24. El ZIP `Source code` también contiene código fuente: no es un paquete portátil con un entorno de ejecución incluido.
- **Solo quieres ver la interfaz:** Usa la página de demostración que aparece más abajo. Antes de empezar a crear en serio, comprueba qué funciones están disponibles y dónde se guardan los datos.

Después de descargar el archivo desde la página oficial de la versión, usa `SHA256SUMS.txt` para comprobar el nombre del archivo y su suma de verificación. En Windows puedes usar `Get-FileHash "archivo-descargado" -Algorithm SHA256`; en macOS, usa `shasum -a 256 "archivo-descargado"`; en Linux, usa `sha256sum "archivo-descargado"`. Compara solo archivos con el mismo nombre. Si las sumas de verificación no coinciden, conserva el registro de la descarga y vuelve a comprobar la procedencia del archivo. No continúes con la instalación.

**Inicio de la versión portátil.** Descomprime todo el archivo y abre `README.es.txt` en la carpeta principal. Los paquetes en seis idiomas incluyen también `README.txt` (chino), `README.en.txt`, `README.fr.txt`, `README.de.txt` y `README.it.txt`. Sigue las instrucciones en tu idioma y mantén abierta la ventana del servidor. Si solo ves un error de carga, consulta la [guía de solución de problemas](/es/guides/troubleshooting).

## <span id="update-an-existing-git-checkout" class="project-doc-anchor" aria-hidden="true"></span><span id="como-actualizar-el-codigo-fuente-existente-en-git" class="project-doc-anchor" aria-hidden="true"></span>Cómo actualizar el código fuente existente en Git {#已有-git-源码怎样更新}

Guarda primero tu obra y exporta una copia de seguridad completa. Después, ejecuta `git status --short --branch` en el directorio del código fuente. Si tienes cambios locales o ramas que has creado, consérvalos y pide a tu agente local que revise las diferencias, sin sobrescribirlos. Si el árbol de trabajo está limpio y sigue la rama remota correcta, ejecuta primero `git fetch --all --prune` y luego actualiza con `git pull --ff-only`. Si se rechaza el avance rápido, detente y revisa las diferencias entre las ramas; no uses un reset ni un push forzado para eliminar el aviso. Si han cambiado las dependencias, ejecuta `npm ci` y vuelve a iniciar la aplicación en la misma dirección.

Conserva los datos de la aplicación también al actualizar con el paquete de instalación. Al pasar del navegador a la aplicación cliente, exporta primero tus obras y luego impórtalas. Usar la misma cuenta no las transfiere automáticamente.


## <span id="email-login-in-new-clients" class="project-doc-anchor" aria-hidden="true"></span><span id="inicio-de-sesion-por-correo-electronico-en-el-nuevo-cliente" class="project-doc-anchor" aria-hidden="true"></span>Inicio de sesión por correo electrónico en el nuevo cliente {#新版客户端邮箱登录}

La primera vez que uses la nueva versión del código fuente o un paquete de instalación que incluya esta función, tendrás que iniciar sesión con un código de verificación enviado por correo electrónico. Puedes usar una cuenta de la comunidad existente; la primera verificación de una nueva dirección de correo completa el registro. Las descargas y la clonación con Git siguen siendo públicas, y los paquetes de instalación anteriores no cambian.

1. Abre la aplicación, introduce tu correo electrónico y haz clic en «Enviar código de verificación».
2. En la misma página, introduce el código del correo más reciente y haz clic en «Verificar y entrar». Si no recibes el correo, revisa la carpeta de spam y espera a que termine la cuenta atrás antes de reenviar el código.
3. La sesión se mantendrá abierta en este dispositivo y podrás seguir creando sin conexión. Tendrás que verificar tu identidad de nuevo si pasas mucho tiempo sin conectarte, cierras sesión o se revoca la sesión de tu cuenta.

En Ajustes, «Cuenta de StoryForge» te permite cambiar de cuenta y cerrar sesión. La cuenta no sincroniza automáticamente las obras locales con otros dispositivos. Cambiar de cuenta no aísla ni elimina las obras que ya están en este dispositivo. Si compartes el dispositivo, utiliza cuentas independientes del sistema operativo. Si no puedes iniciar sesión, elige «Abrir primero las obras locales existentes» para acceder a tu espacio de trabajo y seguir guardando y exportando. No borres los datos de la aplicación para solucionar problemas de inicio de sesión.


## <span id="compartir-el-inicio-de-sesion-local-entre-puertos-del-codigo-fuente-y-escritorio" class="project-doc-anchor" aria-hidden="true"></span>Compartir el inicio de sesión local entre puertos del código fuente y escritorio {#源码多端口与桌面共用本机登录}

El servicio de código fuente, el paquete portable y el servicio local de escritorio que incorporan esta corrección del tronco pueden compartir la caché de la cuenta del **usuario del SO actual**. Las sesiones de inicio existentes se restauran tras un reinicio normal del servicio; cambiar de rama o de puerto no requiere volver a autenticarse. Las páginas web alojadas normales y Android siguen usando el almacenamiento de inicio de sesión original.

- El uso compartido de cuenta no implica el uso compartido de obras: las bibliotecas de obras y la configuración del modelo en direcciones y puertos del navegador distintos siguen siendo independientes. Exportar antes de migrar; no depender de cambiar el puerto para recuperar obras.
- Salvar se guardará el estado de salida; las ventanas antiguas no pueden recuperar credenciales ya salidas; otras ventanas actualizan la identidad al volver al primer plano. En ordenadores compartidos, usar usuarios de sistema propios.
- El botón «Enviar código» de la página de inicio de sesión muestra indicaciones de envío, enfriamiento y validez proporcionadas por el servicio. Tras actualizar la misma pestaña, se puede continuar escribiendo el código de la solicitud original; el código en sí no se guarda. La velocidad de llegada del correo electrónico sigue dependiendo del servicio de correo real.
- Si falla la escritura de la caché de la cuenta, el error se mantiene. Comprobar primero el estado del almacenamiento local; no borrar obras ni solicitar repetidamente el código de verificación para la resolución de problemas.

Consulten las PR [#939](https://github.com/yuanbw2025/storyforge/pull/939), [#940](https://github.com/yuanbw2025/storyforge/pull/940) y [#956](https://github.com/yuanbw2025/storyforge/pull/956) para la implementación y las correcciones posteriores de recuperación.

## <span id="current-stable-version-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span><span id="version-estable-actual-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span>Versión estable actual: v4.0.12 {#当前稳定版-v4-0-12}

Descarga la [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) y verifícala con `SHA256SUMS.txt`. En Arch x86_64, usa `sudo pacman -U StoryForge-4.0.12-arch-x64.pkg.tar.zst`; en otras distribuciones de Linux, puedes usar el ZIP portátil. Antes de actualizar, guarda los cambios y exporta una copia de seguridad completa. Conserva el directorio de usuario al sustituir la aplicación. Consulta [Compatibilidad entre versiones](/es/updates/compatibility) para más detalles.

<details>
<summary>Primeras instrucciones de instalación (archivo histórico)</summary>

## <span id="november-21-released-v4-0-8-and-arch-desktop-package" class="project-doc-anchor" aria-hidden="true"></span><span id="_21-de-noviembre-version-estable-v4-0-8-y-paquete-de-escritorio-para-arch" class="project-doc-anchor" aria-hidden="true"></span>21 de noviembre: versión estable v4.0.8 y paquete de escritorio para Arch {#_11月21日-正式-v4-0-8-与-arch-桌面包}

[v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) se ha publicado oficialmente e incorpora el paquete de escritorio `StoryForge-4.0.8-arch-x64.pkg.tar.zst` para Arch Linux x86_64. Tras descargar y comprobar `SHA256SUMS.txt`, ejecuta `sudo pacman -U StoryForge-4.0.8-arch-x64.pkg.tar.zst` en Arch y confirma la instalación cuando el sistema lo solicite. En otras distribuciones de Linux puedes seguir usando el ZIP portátil. El lanzador y el icono incluidos en el paquete, así como la descarga de actualizaciones desde la aplicación, siguen disponibles por las vías habituales. Como es la primera versión para Arch, aún no hay conclusiones sobre la actualización encima de una versión anterior. No se han validado todas las configuraciones de Wayland o GPU.

La versión para Windows, las dos versiones para Mac, la de Android y los paquetes portátiles para las cuatro plataformas están en la misma página oficial. Antes de actualizar, guarda tu trabajo y exporta una copia de seguridad completa. Luego instala la nueva versión sobre la existente y conserva el directorio de usuario. v4.0.9 sigue siendo un borrador; las próximas funciones del cliente, como el seguimiento de comentarios, están pendientes de su publicación oficial. Consulta las fechas y el código fuente fijado en las [notas de compatibilidad](/es/updates/compatibility).

## <span id="november-19-mainline-startup-and-arch-preparation" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-de-noviembre-comportamiento-de-la-instalacion-desde-la-rama-principal-y-preparacion-para-arch" class="project-doc-anchor" aria-hidden="true"></span>19 de noviembre: comportamiento de la instalación desde la rama principal y preparación para Arch {#_11月19日-主干安装行为与-arch-准备}

En la rama principal, el acuerdo de usuario aparece al final de Ajustes, contraído de forma predeterminada y disponible para su lectura sin conexión. Ya no es obligatorio marcar una casilla en el primer inicio, y consultar el acuerdo no activa automáticamente el envío de informes. Las tarjetas de temas y los encabezados de Ajustes son más compactos. El primer inicio de la versión publicada v4.0.7 sigue el flujo de esa versión. Según #467/#468.

El paquete de escritorio `.pkg.tar.zst` para Arch Linux x86_64 y la verificación de la instalación y las actualizaciones con pacman se están preparando para la v4.0.8. El paquete aún no se ha publicado oficialmente; para la v4.0.7 en Linux, sigue eligiendo el ZIP portátil. No deduzcas qué paquetes se pueden descargar a partir de los borradores de versiones. Consulta [Compatibilidad de versiones](/es/updates/compatibility). Referencia: #476.


</details>

En la [página de descargas de la última versión](https://github.com/yuanbw2025/storyforge/releases/latest), elige un instalador del cliente o un ZIP portátil. En Windows y Mac puedes instalar el cliente de escritorio. En Android, usa el APK. Para Arch x86_64 hay un paquete de escritorio; para las demás distribuciones de Linux, usa el ZIP portátil. El paquete portátil incluye su propio entorno de ejecución y los recursos multimedia integrados, por lo que no hace falta instalar antes un entorno de desarrollo.

## <span id="windows-android-clients-in-development" class="project-doc-anchor" aria-hidden="true"></span>Clientes para Windows, macOS y Android {#开发中的-windows-android-客户端}

La versión [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) ya se ha publicado oficialmente. Incluye instaladores de escritorio, un paquete de escritorio para Arch, un APK para Android y archivos ZIP portátiles para cuatro plataformas. El lanzamiento para iOS se aplaza en esta ocasión. Antes de actualizar, guarda los cambios y exporta una copia de seguridad completa. Consulta [Compatibilidad entre versiones](/es/updates/compatibility) para más información.

| Dispositivo | Archivo de descarga | Instalación |
|---|---|---|
| Windows x64 | `StoryForge-4.0.12-windows-x64-setup.exe` | Ejecuta el instalador |
| Mac con chip de la serie M | `StoryForge-4.0.12-macos-arm64.dmg` | Arrastra StoryForge a «Aplicaciones» |
| Mac con chip Intel | `StoryForge-4.0.12-macos-x64.dmg` | Arrastra StoryForge a «Aplicaciones» |
| Android | `StoryForge-4.0.12-android.apk` | Permite la instalación de aplicaciones desde esta fuente de descarga y, a continuación, confirma la instalación |

El instalador de Windows aún no tiene un certificado de editor. La versión para macOS está firmada localmente y Apple aún no la ha notarizado. Es posible que el sistema te pida autorización explícita para abrirla. Verifica primero la fuente oficial de la versión y la suma de comprobación. No desactives las protecciones de seguridad de todo el sistema.

El acuerdo de usuario está al final de Ajustes. Puedes desplegarlo para leerlo sin conexión. Consultarlo no activa automáticamente el envío de informes. Para notificar un error o sugerir una función, ve a «Ajustes generales → Problemas y sugerencias».

El cliente busca actualizaciones después de iniciarse. En Ajustes también encontrarás «Buscar actualizaciones», «Descargar actualización» e «Instalar actualización». Guarda los cambios y termina las tareas de generación antes de instalar. En Windows, ejecuta el instalador. En Android, confirma la instalación cuando lo solicite el sistema. En macOS, abre el DMG descargado y verificado y sustituye la versión anterior en la carpeta Aplicaciones. Si falla la búsqueda o la descarga, puedes seguir usando la versión actual.

La primera vez que pases del navegador a la aplicación, exporta primero el JSON completo y luego impórtalo expresamente en la aplicación. El navegador y la aplicación guardan las obras por separado, y los dispositivos no se sincronizan automáticamente. Conserva una copia de seguridad antes de actualizar e instala la actualización sobre la versión existente, sin desinstalar la aplicación ni borrar sus datos. En Android, los servicios de modelos deben usar HTTPS y no se puede usar el inicio de sesión local de Codex del ordenador ni las copias de seguridad en carpetas. Mantén la aplicación en primer plano durante las generaciones prolongadas. El diseño para dispositivos móviles y el acceso específico a la exportación siguen sujetos a las limitaciones de compatibilidad actuales.

## <span id="portable-packages-no-node-js-installation" class="project-doc-anchor" aria-hidden="true"></span><span id="paquete-portatil-no-es-necesario-instalar-node-js" class="project-doc-anchor" aria-hidden="true"></span>Paquete portátil: no es necesario instalar Node.js {#便携包-无需安装-node-js}

| Ordenador | ZIP que debes elegir | Archivo de inicio tras la extracción |
|---|---|---|
| Windows de 64 bits | `StoryForge-vX.Y.Z-windows-x64.zip` | Haz doble clic en `Start-StoryForge.cmd` |
| Mac con chip de la serie M | `StoryForge-vX.Y.Z-macos-arm64.zip` | Haz doble clic en `Start-StoryForge.command` |
| Mac con chip Intel | `StoryForge-vX.Y.Z-macos-x64.zip` | Haz doble clic en `Start-StoryForge.command` |
| Linux x64 | `StoryForge-vX.Y.Z-linux-x64.zip` | Ejecuta `bash Start-StoryForge.sh` en la carpeta extraída |

1. Descarga el ZIP adecuado para tu equipo y **descomprime primero toda la carpeta**. No inicies la aplicación directamente desde el archivo comprimido.
2. Abre el archivo de inicio correspondiente. El paquete ya incluye Node.js y la interfaz compilada; no hace falta ejecutar `npm install`.
3. El navegador abrirá `http://localhost:1111/storyforge/`. Si no se abre automáticamente, visita esa dirección de forma manual.
4. Mantén la ventana de inicio en ejecución durante el uso; pulsa `Ctrl+C` para salir. Si el puerto está ocupado, detén primero el servicio anterior. El programa no cambia de puerto automáticamente.

Si macOS impide el inicio con un doble clic, ejecuta `bash Start-StoryForge.command` en un terminal abierto en la carpeta descomprimida. En macOS o Linux, si la herramienta de extracción no ha conservado los permisos de ejecución, ejecuta primero `chmod +x runtime/node`. El paquete portátil no es un instalador del sistema firmado.

En la página de inicio puedes probar obras incluidas, como «Puerto Brumoso: las campanas de la marea perdida», sin necesidad de una API de modelos. Para crear con IA, [configura tu propio servicio de modelos](/es/getting-started/model-config). El paquete local ofrece un proxy del mismo origen para los proveedores de modelos. Para conectar una suscripción de Codex, sigue siendo necesario instalar Codex CLI por separado e iniciar sesión. El empaquetado no cambia el grado de madurez del producto: las funciones en vista previa siguen marcadas como tales.

El archivo `SHA256SUMS.txt` de la página de la versión permite comprobar la integridad del ZIP descargado. Dentro del paquete, `release.json` indica la versión, el commit del código fuente, la plataforma y la suma de comprobación de Node.js.

## <span id="developers-or-other-architectures-run-the-source" class="project-doc-anchor" aria-hidden="true"></span><span id="para-desarrolladores-u-otras-arquitecturas-usar-el-codigo-fuente" class="project-doc-anchor" aria-hidden="true"></span>Para desarrolladores u otras arquitecturas: usar el código fuente {#开发者或其他架构-使用源码}

El tronco actual utiliza **Node.js 24.15.0 o una versión de parche posterior de 24.x** y npm. Primero, ejecute `node --version` para verificar; cumplir con la versión principal "24" pero con un parche desactualizado aún puede no cumplir con los requisitos de dependencias de compilación. Después de actualizar Node, vuelva a abrir la terminal y ejecute `npm ci` en el directorio de origen:

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

En Windows, usa Git for Windows y elige una ruta de directorio más corta. El comando de clonación anterior habilita las rutas largas para este repositorio antes del checkout. Si aparece `Filename too long` o un error fatal durante el checkout, detente y no ejecutes npm. Conserva el directorio incompleto y los cambios locales que contenga, y clona el repositorio en un directorio nuevo para no sobrescribir archivos. Ahora, `npm run dev` no inicia Vite si faltan archivos esenciales de código fuente o de configuración; esta comprobación no garantiza que todos los archivos estén intactos. Consulta la [documentación de configuración de la clonación con Git](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue).

También puedes descargar el [ZIP más reciente del código fuente de main](https://github.com/yuanbw2025/storyforge/archive/refs/heads/main.zip) sin usar Git. Descomprímelo y ejecuta los mismos comandos `npm ci` y `npm run dev`. Para obtener una versión concreta del código fuente, usa `Source code (zip)` en la página de versiones publicadas.

La dirección predeterminada también es `http://localhost:1111/storyforge/`. El ZIP del código fuente no incluye las dependencias; se necesita una conexión a Internet para instalarlas. Es un archivo distinto del ZIP portátil indicado arriba.

## <span id="online-use-and-work-data" class="project-doc-anchor" aria-hidden="true"></span><span id="version-en-linea-y-datos-de-las-obras" class="project-doc-anchor" aria-hidden="true"></span>Versión en línea y datos de las obras {#在线版与作品数据}

La [aplicación en línea](https://yuanbw.vercel.app/storyforge/) conserva por ahora una copia anterior. Antes de actualizar, consulta la [compatibilidad de versiones](/es/updates/compatibility) para conocer las compilaciones verificadas y los límites de la transferencia de datos que aún están por verificar. La [página de demostración del proyecto en el sitio oficial](https://storyforge-lab.com/storyforge/) tiene desactivados la IA y los servicios externos. Sirve para echar un primer vistazo a la interfaz, pero no sustituye a la versión local completa.

Antes de actualizar, exporta una [copia de seguridad completa en JSON](/es/guides/backup-restore) desde la versión anterior. Tus obras se guardan en el navegador actual. Los datos existentes siguen disponibles en el mismo navegador y en la misma dirección `http://localhost:1111`. Los datos no se transfieren automáticamente entre la versión en línea y la local ni entre distintas direcciones, puertos o navegadores. No borres los datos del sitio para actualizar. Exportar el texto principal no sustituye una copia de seguridad completa.

Al leer o escribir en carpetas locales, el funcionamiento de algunas funciones puede depender de la compatibilidad del navegador con la File System Access API. Siguiente paso: [Empieza en cinco minutos](/es/getting-started/quick-start).
