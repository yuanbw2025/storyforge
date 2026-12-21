# Obras originales de rol de mesa de StoryForge

La primera obra, «Puerto de niebla: La última luz», usa las reglas narrativas 2d6 propias de StoryForge. Las indicaciones creativas están en [creative-brief.md](fog-harbor/creative-brief.md) y el registro de generación de la portada, en [cover-generation.md](fog-harbor/cover-generation.md). El paquete de distribución oficial se guarda en `public/games/fog-harbor/game.json` y el catálogo está vinculado al hash real.

Consulta [Estado de entrega de la obra](fog-harbor/production-status.md) para ver los resultados de validación actuales, la validación con API reales y las limitaciones conocidas.

## Iniciar el punto de entrada para los jugadores

Usa Node.js 24 y ejecuta lo siguiente desde el repositorio:

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Abre la dirección que muestra el servidor de desarrollo y ve a la página «Rol de mesa». En la sección «Aventuras de rol de mesa», más abajo, aparecen Puerto Niebla: La última luz y las partidas de aventura guardadas. Puedes jugar sin crear un mundo. La dirección independiente para jugadores `/storyforge/play` sigue disponible. Los jugadores eligen directamente una aventura, configuran su propia API de modelo, seleccionan un personaje y empiezan a jugar.

En el modo para un jugador, la IA interpreta al Guardián, a los demás personajes jugadores y a los PNJ. En el modo multijugador local, los jugadores se pasan los roles por turnos en un mismo dispositivo. La información privada está contraída de forma predeterminada. El propietario del dispositivo puede acceder a los datos locales sin procesar, por lo que el traspaso local de roles no ofrece confidencialidad criptográfica frente a él.

Los datos de juego se guardan en el navegador actual para la dirección actual del sitio. Al recargar la página, retomas el progreso actual. «Guardar partida» crea un punto de control, mientras que «Cargar partida» crea una rama nueva y conserva el progreso original. Antes de borrar los datos del navegador, exporta una copia de seguridad del espacio de trabajo con las funciones de gestión de datos de StoryForge. Las claves de API se gestionan en los ajustes locales y no deben incluirse en paquetes de juego, capturas de pantalla ni repositorios de Git.

## Acciones de los jugadores

1. Acepta el acuerdo de juego y elige tu personaje y cómo participar.
2. Describe tu acción y elige cómo aplicar las reglas. Si no las conoces, pulsa «Preguntar primero al Guardián», lee la recomendación y decide por tu cuenta.
3. El Guardián de IA responde a las acciones ya resueltas y revela las pistas según las condiciones reales. El diario de investigación conserva las pistas que conoce el grupo.
4. En «Mis secretos» puedes consultar tus objetivos personales o preguntar al Guardián en privado. Las preguntas privadas no aparecen en el registro público de la partida.
5. Los jugadores deciden adónde ir, cómo acaba la historia y cómo responder a los costes que requieren una respuesta personal. Puedes pausar la partida en cualquier momento. Si se produce un error de la API, corrige la configuración y después pulsa expresamente «Continuar».

## Producir y publicar obras

Sigue esta secuencia: «Edición del mundo → sellado de WorldRelease → documento base para el juego de rol de mesa, SourcePlan y autorización de inicio → producción de contenido y recursos multimedia → revisión → ProductRelease → paquete de distribución». No vuelvas a volcar en el motor del mundo el estado de ejecución, las conversaciones de prueba ni los chats privados de los personajes.

Las entradas de la comunidad deben apuntar al paquete de distribución original verificado mediante `verifyProductDistributionBundleV2` y registrar el `bundleHash` real. El código del juego no acepta JSON sin verificar para crear directamente instancias en tiempo de ejecución. Los datos de prueba existentes en el repositorio son solo para pruebas y no se permite cambiarles el nombre para usarlos como obras publicadas en la comunidad.

La entrega para el lanzamiento inicial debe incluir la fuente congelada del mundo, el paquete de distribución definitivo, la portada y los recursos multimedia necesarios, las notas de procedencia y licencias, un registro de pruebas de juego reales desde la producción hasta el desenlace, así como los problemas conocidos y las estadísticas de llamadas medidas durante las pruebas. Se ha utilizado un proveedor real para verificar el paso del mundo al producto y la experiencia de juego hasta el desenlace. Esta vista previa para la comunidad no basta para anunciar que la comercialización ha concluido.
