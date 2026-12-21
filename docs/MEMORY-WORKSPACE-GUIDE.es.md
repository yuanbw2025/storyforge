# Espacio de trabajo de memoria local: uso, recuperación y privacidad

> Estado actual: ✅ Completado en las PR #66 y #71 e integrado en `main`. Esta guía describe las funciones que se admiten actualmente, no una propuesta de diseño futuro.

El espacio de trabajo de memoria local refleja el contenido establecido de IndexedDB del navegador en archivos legibles en el disco duro del usuario. Es un reflejo verificable de la base de datos, no una copia de seguridad pasiva: el autor puede hacer cambios en el proyecto o editar los archivos compatibles en el disco. En ambos sentidos, el autor debe volver a «Gestión de datos» para iniciar manualmente la comprobación y confirmar los cambios.

## Ubicación del proyecto

- Al crear un proyecto, puedes elegir directamente la «Ubicación de almacenamiento del proyecto». La carpeta seleccionada es el directorio raíz local del proyecto. Por ejemplo, si eliges
  `D:\StoryForge\我的小说\`, el contenido legible del proyecto, su memoria y las evidencias de recuperación se encuentran en esa carpeta.
- También puedes crear primero el proyecto y después ir a «Ajustes → Espacio de almacenamiento del proyecto» para elegir cualquier carpeta de una unidad local o cambiar a otra. La ubicación se gestiona únicamente desde Ajustes.
  «Gestión de datos» solo sirve para verificar, sincronizar y recuperar datos.
- Las reglas de seguridad del navegador exigen que el autor confirme el permiso al elegir una ubicación por primera vez, al cambiarla o cuando el permiso deja de ser válido. El navegador no muestra a la página web la ruta completa con la letra de la unidad.
  Por eso, Ajustes muestra el nombre de la carpeta y el selector del sistema indica la ubicación real.
- Elegir o cambiar la ubicación solo conserva la referencia de autorización. El número de escrituras de archivos sigue siendo 0. La carpeta anterior no se elimina. Revisa las diferencias en «Gestión de datos» y confirma.
  Solo entonces se crea una imagen del proyecto actual en la nueva ubicación.
- Si no eliges una carpeta, puedes seguir usando el proyecto, pero solo existe en la base de datos del navegador actual. En Ajustes se indica claramente «Aún no se ha definido una carpeta para el proyecto».

Un directorio raíz típico de un proyecto tiene este aspecto:

```text
我的小说/
├─ storyforge.workspace.json
├─ worlds/
├─ works/
│  └─ <WORK-CODE>/
│     ├─ chapters/
│     └─ memory/
│        ├─ story-core.yaml
│        └─ creative-rules.yaml
└─ .storyforge/
   ├─ manifest.json
   ├─ recovery/
   ├─ runs/
   ├─ history/
   └─ trash/
```

## Uso diario

1. Elige la carpeta del proyecto al crearlo o establece su ubicación en «Ajustes → Espacio de trabajo de almacenamiento de proyectos». Ni la vinculación ni la renovación de la autorización escriben archivos.
2. Haz clic en «Comprobar la memoria y los archivos locales». El sistema solo lee y analiza datos, calcula hashes y comprueba el ámbito y las dependencias, todo en local. No llama a ningún modelo ni modifica ninguna de las dos partes.
3. Revisa la clasificación y el impacto: cambios en el proyecto, cambios locales, cambios coincidentes en ambos lados, conflictos entre las dos partes y elementos ausentes, adicionales o dañados.
4. Para los cambios del proyecto, selecciona «Confirmar la escritura de los cambios del proyecto». Para los cambios locales, prepara primero las propuestas de cambios de campos y un plan de impacto, y después selecciona «Confirmar la adopción de los cambios locales».
5. Si hay conflictos, elige explícitamente la versión del proyecto o la versión local. Los archivos antiguos se colocan primero en `.storyforge/history`. Los capítulos ausentes solo se eliminan tras una confirmación explícita y se copian en `.storyforge/trash` antes de eliminarlos.

Se pueden editar directamente los archivos de espacios de trabajo, mundos y obras, los archivos Markdown de los capítulos y los dos archivos semánticos en chino de cada obra:

- `works/<WORK-CODE>/memory/story-core.yaml`: historia en una frase, concepto de la historia, temas, conflicto central, patrón argumental, trama principal y subtramas;
- `works/<WORK-CODE>/memory/creative-rules.yaml`: estilo de escritura, punto de vista narrativo, tono y atmósfera, prohibiciones, reglas de coherencia y requisitos especiales.

Estos archivos YAML no exponen identificadores numéricos locales, marcas de tiempo ni identificadores de referencia. Los cambios externos se convierten primero en propuestas para campos registrados; el autor solo puede aceptarlas tras las comprobaciones de CAS, del ámbito de la obra y del plan de impacto.
Si faltan el núcleo de la historia o las reglas creativas, los archivos solo se pueden restaurar desde el proyecto. La acción «Eliminar capítulo» no permite borrar el significado canónico.
Los demás datos confirmados del proyecto, junto con las ejecuciones del marco de ejecución, las propuestas, las decisiones del autor y las pruebas de aceptación y verificación, se reúnen en una cápsula de recuperación de solo lectura.
Los cambios en las pruebas de solo lectura se aíslan y no pueden escribirse de vuelta en el proyecto. Los bloques de recuperación reconstruibles, el estado temporal de importación, las estadísticas y los manejadores locales no se tratan como memoria a largo plazo.

## Marco de ejecución y coherencia a largo plazo

En los flujos de trabajo formales de IA, Harness sigue registrando las versiones de los datos de entrada, las propuestas, las decisiones del autor, las adopciones y las verificaciones. Cuando una ejecución termina con éxito, falla o se cancela,
Harness añade una entrada explícita de cierre de la memoria en la misma transacción de la base de datos del navegador: `settled` si la ejecución termina con éxito y se han realizado todas las adopciones requeridas, o `incomplete` si falla, se cancela o falta alguna adopción requerida.
Este paso solo escribe en el registro local de eventos y marca el espacio de trabajo como dirty; no escribe en el disco sin que intervenga el autor.
El índice de memoria solo conserva referencias al registro original y a los registros formales, sin copiar su contenido. Ninguna propuesta pasa a formar parte del canon sin la confirmación del autor.
Solo cuando el autor termina la sincronización manual, el índice del espacio de trabajo muestra como clean el estado actual en el disco.

El contexto de generación consulta primero los hechos confirmados, lo que saben los personajes, los estados, los objetos, las cronologías y las dependencias. La búsqueda local por palabras clave en el texto completo solo aporta pruebas con enlaces a sus fuentes. Por defecto, los embeddings no se usan en los registros de memoria y nunca pueden determinar qué se considera un hecho. La revisión semántica generativa requiere una autorización aparte del autor y debe hacerse en una ejecución facturable de Harness.

Fast Guard / Deep Audit, en la página de revisión de capítulos, también son ejecuciones estándar y persistentes del entorno de ejecución: cada clic realiza como máximo una llamada al modelo. Los informes solo sirven como posibles pruebas y no modifican automáticamente el texto del capítulo. Si cambia el texto, los informes anteriores y los eventos históricos siguen disponibles, pero la constancia actual del estado final se marca explícitamente como stale. Volver a auditar crea un registro distinto sin sobrescribir las pruebas anteriores.

## Recuperación

- Los datos del navegador siguen disponibles: vuelve a seleccionar la carpeta original, compruébala primero y después procesa los resultados por categorías.
- Se ha perdido la base de datos del navegador: selecciona «Restaurar los datos del navegador desde el espacio de trabajo». StoryForge verifica primero la identidad del espacio de trabajo, el manifiesto, la cápsula de recuperación y el hash de cada archivo. Después crea el proyecto y reasigna las referencias numéricas. Si la restauración falla, se revierte la creación del nuevo proyecto.
- Si durante la restauración un comprobante en estado completed de una ejecución anterior del entorno de ejecución está vinculado a una clave primaria numérica de la base de datos original del navegador, StoryForge conserva todos los eventos y propuestas, añade explícitamente el estado
  «Pendiente de revisión» y reconstruye la cápsula de recuperación y el índice de memoria. Los archivos antiguos se trasladan primero a `.storyforge/history` y la página muestra cuántos elementos se ven afectados.
- El navegador no es compatible con la File System Access API: exporta o importa un paquete del espacio de trabajo con verificación de integridad integrada.
- Se interrumpe la sincronización o se revoca la autorización: concede el acceso de nuevo y repite la comprobación. Una transacción en estado pending solo termina de escribir los archivos que faltan, sin repetir las llamadas al modelo ni volver a aplicar en la base de datos los elementos adoptados.
- Se sigue recomendando guardar una copia de seguridad completa en JSON por separado antes de una migración importante o una eliminación. JSON, las carpetas del espacio de trabajo y los paquetes del espacio de trabajo son vías de recuperación complementarias.

## Privacidad, costes y límites

- La lectura de carpetas, la comprobación de diferencias, la validación de la estructura, la planificación de los efectos, el cálculo de hashes y la sincronización se realizan íntegramente en local. No se sube contenido ni se llama al modelo, por lo que no se consumen tokens de IA del usuario.
- El contexto registrado solo se envía al servicio de modelo configurado por el usuario y cuenta para el consumo de tokens si el autor inicia por separado una generación con IA, el aprendizaje del estilo de escritura o una revisión semántica.
- Fast Guard / Deep Audit solo generan cargos cuando el autor hace clic para ejecutarlos, con un máximo de una llamada por ejecución. Si se detecta un problema, no se realizan más llamadas al modelo ni se modifica el borrador automáticamente.
- El análisis del espacio de trabajo tiene un límite de 64 MiB por archivo y de 256 MiB en total por análisis o paquete del espacio de trabajo. Los archivos que superan el límite se aíslan sin leer su contenido.
- Aunque el tamaño y la fecha de modificación no hayan cambiado, cada comprobación que pueda realizarse lee los bytes reales dentro del presupuesto. El sistema distingue semánticamente los cambios del proyecto de los cambios en los archivos y vincula esta confirmación al hash SHA-256 de los bytes originales. Antes de escribir, guarda una copia sin alterar en el historial (incluida la marca BOM de UTF-8) y vuelve a comprobar el contenido en disco antes y después de preparar la escritura. Si detecta que el autor ha vuelto a modificar el archivo, la escritura se cancela y hay que repetir la comprobación y la confirmación.
- No se incluyen la sincronización en la nube, la colaboración entre varios usuarios, los commits automáticos de Git ni el alojamiento en servidor.

## Desactivación y reversión

Puedes «Desactivar» el espacio de trabajo de memoria en cualquier momento desde la página de gestión de datos. Mientras esté desactivado, los directorios existentes no se leen, comprueban, restauran ni reescriben; IndexedDB, el JSON completo, la exportación del texto principal y las instantáneas manuales en JSON siguen disponibles. Reactivarlo no sincroniza nada automáticamente; el autor aún debe hacer una comprobación manual. Revertir una publicación solo cierra el nuevo punto de acceso; no elimina los directorios existentes, el registro de ejecuciones, el contenido oficial ni las pruebas de recuperación.
