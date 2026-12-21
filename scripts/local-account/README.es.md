# Persistencia de la cuenta local

Los checkouts de código fuente, los paquetes portátiles y el runtime de escritorio comparten **solo** la identidad de cliente del usuario del sistema operativo actual. Los puertos de ramas, los perfiles de navegador, las obras de IndexedDB, los ajustes de IA y los manuscritos permanecen independientes. No se escribe ninguna credencial dentro de un repositorio, una salida de compilación, un paquete o una obra exportada.

El runtime loopback restaura la cuenta antes de cargar la entrada de la aplicación. La prueba de correo electrónico existente y el token opaco del cliente emitido por el servidor siguen siendo autoritativos; esto no añade ningún bypass anónimo ni credencial de proveedor/rol de servicio. Los sitios alojados ordinarios y Android conservan su almacenamiento de origen/aplicación existente. Las compilaciones Showcase y los fixtures de Playwright aislados no utilizan este puente.

La caché privada se encuentra en `StoryForgeAccount` dentro de Application Support de macOS, LocalAppData de Windows o `~/.local/share` en Linux. Está delimitada por el origen del servicio de cuenta, con un directorio `0700` y archivos JSON atómicos `0600` en POSIX. Windows utiliza los permisos LocalAppData privados del usuario actual. Es una caché de credenciales del cliente local, no un almacén de llaves cifrado; proteja la cuenta del sistema operativo en consecuencia.
`STORYFORGE_ACCOUNT_STATE_DIR` selecciona una caché separada para pruebas aisladas, y `STORYFORGE_TEST_USER_DATA` de escritorio siempre obtiene su propia caché de prueba.

Un inicio de sesión de navegador existente solo se adopta en una caché nunca utilizada. Cerrar sesión escribe una revisión vacía en lugar de eliminar la caché; las ramas obsoletas no pueden revivir la antigua credencial. Las escrituras de comparación e intercambio serializan los inicios de sesión/cierres de sesión y los cambios de cuenta. Otras ventanas actualizan la identidad al ganar el foco o en las comprobaciones de primer plano visibles. Los editores activos retienen el acceso al trabajo local cuando la identidad se vuelve no disponible. La revocación/vencimiento del lado del servidor aún se aplica; la ruta de actividad del cliente existente renueva las sesiones válidas. Los errores locales/de red no eliminan un inicio de sesión del origen actual.

El punto final solo acepta solicitudes JSON de bucle local y de mismo origen con un encabezado explícito; no tiene permiso CORS, no hay redirecciones y no hay ruta de archivo público o estático. Las solicitudes y los errores nunca registran credenciales o rutas privadas. El bootstrap no contiene datos de usuario integrados y se sirve con `no-store` y la política de recursos de mismo origen. Los marcos y orígenes de terceros, los clientes de LAN y las cabeceras Host maliciosas se rechazan.

Checks:

```sh
node --test scripts/local-account/store.test.mjs scripts/local-account/bridge.test.mjs scripts/distribution/server.test.mjs
node --test scripts/local-account/browser-smoke.mjs
npx playwright test --config playwright.account.config.ts
```

La prueba de humo del navegador usa perfiles de prueba nuevos, dos orígenes de loopback independientes, tiempos de ejecución reiniciados y un directorio privado desechable. No envía ningún correo electrónico real y nunca accede al perfil del navegador del usuario. La creación de paquetes de producción solo incluye el código del tiempo de ejecución. Los servidores de desarrollo en ejecución necesitan un reinicio normal para cargar un puente recién instalado; ningún servicio se reinicia con fuerza por este módulo.

Las pruebas de regresión de la tienda inyectan fallos solo en los accesorios desechables. Comprueban los tipos estrictos de los campos de identidad, la liberación de un bloqueo de propiedad después de un sello del propietario fallido y la preservación de tanto los errores de escritura como los de limpieza. Un fallo de limpieza después de un cambio de nombre atómico sigue siendo una confirmación desconocida, nunca un éxito o un reintento oculto.