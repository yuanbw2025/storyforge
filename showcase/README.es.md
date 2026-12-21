# Obras de ejemplo incluidas

Los ejemplos están disponibles en «Obras de ejemplo», en la nueva página de inicio, y en la biblioteca de obras de cada producto. No hace falta que los usuarios creen primero una obra o un mundo.

| Categoría | Contenido disponible | Experiencia actual |
| --- | --- | --- |
| Narrativa breve | La sal brota de la memoria, Llueve en el muelle siete, La oficina de objetos perdidos a las cuatro de la madrugada, Radio Marea | Leer el texto completo, descargarlo en Markdown o crear una copia independiente para disfrutar de la experiencia de narrativa breve |
| Guion | Última parada del turno de noche, Reembolso en siete minutos, Un asesinato por un tael de plata, La mesa cero de la boda | Leer los guiones completos o descargarlos en formato Fountain |
| Cómic | Antes de que escampe, ¿Tienes fuego?, Antes de los disparos, A las cuatro de la madrugada la luna viene a comprar pan | Leer las páginas del cómic o descargarlas en PDF o CBZ |
| Cómic animado | Ecos del último autobús | Guiones gráficos de preproducción y paquetes de producción plano a plano; aún no hay un vídeo terminado |
| Espacio de trabajo de narrativa larga | Las 8 obras originales en las que se basan los guiones y cómics anteriores | Leer las obras originales o crear copias editables; las originales son de narrativa breve y no se etiquetan como obras completas de narrativa larga |
| AVG | Puerto Bruma: La campana de la marea perdida | Historia integrada con rutas ramificadas, sin necesidad de API |
| Rol de mesa | Puerto Bruma: La última luz | Crear una partida guardada independiente con el paquete de publicación de `public/games`; la persona que dirige la partida debe configurar un modelo |
| Pueblo de IA | Después del faro de la línea de marea: Villa de la Marea de Retorno | Usar el prototipo de la comunidad en `public/prototypes`; una vez instalado, se puede jugar y guardar la partida. Los diálogos con IA requieren configurar un modelo |

Consultar un ejemplo estático no escribe nada en la base de datos del usuario. Los servicios existentes de importación al espacio de trabajo o al producto solo se invocan cuando el usuario hace clic expresamente para crear una copia de prueba, instalar el juego o iniciarlo. No se sobrescribe ni el ejemplo original ni la obra original del usuario. El texto íntegro de la obra de narrativa breve se guarda como cuerpo de texto importado en un borrador editable. No se inventan registros de producción con IA ni de publicación.

Los juegos derivados de mundos usan paquetes de lanzamiento del producto congelados. Cada juego tiene sus propias partidas guardadas y recursos multimedia, y no escribe datos de vuelta en el mundo. Se conservan las licencias y los avisos de procedencia existentes de los prototipos de la comunidad. El contenido de ejemplo se carga bajo demanda. La presentación muestra las portadas y el contenido reales de las obras, no capturas del editor anterior.

El punto de entrada de la implementación es `src/components/examples/ExampleLibrary.tsx`; las fuentes siguen siendo este directorio y `public/games`, `public/prototypes` y `public/demo-assets`. Las nuevas copias de juegos de rol de mesa de la comunidad usan el tipo de obra Juego de rol de mesa. Los paquetes de publicación importados anteriormente también se pueden encontrar en la biblioteca de juegos de rol de mesa. Al jugar, se reutiliza la lógica original de la mesa de juego y de los puntos de control dentro de la nueva interfaz. No se añaden tablas ni esquemas, ni se incorporan nuevas llamadas a modelos. Las pruebas de regresión de `tests/e2e/example-library.spec.ts` cubren la vista de la biblioteca vacía, el texto completo y la descarga, los cómics en dispositivos móviles, el aislamiento de las copias importadas, la restauración de copias de seguridad, los paquetes de publicación dañados y el punto de acceso para jugar de verdad.
