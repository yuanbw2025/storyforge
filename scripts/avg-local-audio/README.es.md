# Fundamentos de la instalación local de modelos de audio

Solo para la instalación explícita en el entorno de ejecución experimental local. No ejecuta inferencias, no lee credenciales ni obras en el navegador y no ofrece opciones para adoptar candidatos ni para publicar. El doblaje sigue a cargo del flujo de trabajo original de producción réplica por réplica, pruebas HTTP, revisión auditiva y selección de audio, y vinculación para su uso.

`pinned_model_install.py` usa, para cada flujo de trabajo, la revisión completa de su repositorio y su propio manifiesto con los tamaños de los archivos y los hashes SHA-256 o los identificadores de blobs de Git. Los límites son de 256 archivos y 32 GiB en total, y de 16 GiB por archivo; tras la instalación quedan 8 GiB libres. Dos procesos de descarga realizan una sola invocación acotada de curl por archivo; para reanudar la descarga es necesario ejecutar el script de nuevo de forma explícita. El servidor espejo debe seleccionarse expresamente mediante un parámetro, y los bytes recibidos deben seguir coincidiendo con el hash fijado originalmente. Se verifican la ruta del modelo, los archivos existentes y su identidad, las descargas parciales y las instalaciones simultáneas. Si se produce un fallo, se conservan los bytes originales y los archivos parciales; el script no vuelve a intentarlo automáticamente ni sobrescribe los archivos dañados.

Al finalizar la instalación, vuelve a verificar cada archivo y genera un `storyforge-model-lock.json` compatible con los lectores de Qwen existentes. Primero escribe por completo un archivo de sellado temporal independiente y sincronízalo con fsync; después sustituye el original de forma atómica. Si se interrumpe el proceso, conserva el archivo de sellado original y el archivo temporal pendiente de revisión. Esto no sustituye las comprobaciones en tiempo de ejecución de la licencia del modelo, el código y las dependencias, ni convierte la licencia del modelo en derechos sobre las obras, los personajes o los recursos multimedia de referencia.

La prueba solo simula la transferencia de archivos públicos, sin descargar los pesos del modelo ni invocarlo:

```sh
python3 -m unittest discover -s scripts/avg-local-audio -p 'test_*.py' -v
python3 -m unittest discover -s scripts/avg-local-voice -p 'test_*.py' -v
```

El entorno de validación actual es el equipo local con macOS. Los bloqueos y los entornos de ejecución de otros sistemas aún deben validarse por separado. La caché de compilación puede reconstruirse. Este instalador no elimina los pesos de los modelos, las imágenes y el audio originales, los resultados fallidos ni las copias de seguridad de los usuarios.
