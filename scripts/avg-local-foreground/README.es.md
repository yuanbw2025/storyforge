# Procesador local de primer plano para AVG

Este servicio local opcional genera un resultado candidato de segmentación y recorte con máscara alfa para una imagen AVG ya producida. Utiliza Meta SAM 2.1 Hiera Tiny y la estimación alfa en forma cerrada de PyMatting. No dispone de una base de datos de StoryForge ni de credenciales de proveedores, no realiza inferencia por red y no tiene autoridad para adoptar ni publicar resultados. Solo escucha en la interfaz de bucle local, solo acepta los orígenes locales de StoryForge configurados, mantiene una única imagen en memoria durante una solicitud y no guarda ni registra los bytes de la imagen.

El modelo y el entorno de Python se encuentran fuera del repositorio, en `~/.local/share/storyforge/avg-local-foreground`. El código del modelo, el punto de control, los paquetes de Python y las entradas y salidas del modelo no se incluyen en los commits. La referencia fija de la fuente y los datos de la licencia constan en `model-source.json`. Al iniciar, se comprueba el SHA-256 del punto de control.

## Setup

Usa Python 3.12 en Apple Silicon o en otro equipo compatible con CPU o MPS. El servicio no obtiene código ni pesos al iniciarse.

```sh
BASE="$HOME/.local/share/storyforge/avg-local-foreground"
mkdir -p "$BASE/models"
python3.12 -m venv "$BASE/venv"
"$BASE/venv/bin/python" -m pip install -r scripts/avg-local-foreground/requirements.txt
git clone https://github.com/facebookresearch/sam2.git "$BASE/sam2-source"
git -C "$BASE/sam2-source" fetch --depth 1 origin 2b90b9f5ceec907a1c18123530e92e794ad901a4
git -C "$BASE/sam2-source" checkout --detach 2b90b9f5ceec907a1c18123530e92e794ad901a4
SAM2_BUILD_CUDA=0 "$BASE/venv/bin/python" -m pip install -e "$BASE/sam2-source" --no-deps
curl --fail --location --output "$BASE/models/sam2.1_hiera_tiny.pt" \
  https://dl.fbaipublicfiles.com/segment_anything_2/092824/sam2.1_hiera_tiny.pt
shasum -a 256 "$BASE/models/sam2.1_hiera_tiny.pt"
```

Antes de importar SAM o PyTorch, el servicio comprueba el commit fijado de Git, los bytes del paquete `sam2/` y de la configuración bajo control de versiones, y el hash SHA-256 del punto de control. Usa una copia de trabajo limpia de ese commit y haz que la instalación en modo editable apunte a esa misma copia. Si Python resuelve SAM desde otra instalación, si SAM ya está cargado en el proceso o si el paquete comprobado contiene archivos modificados, adicionales o de caché, el servicio no se inicia. Los archivos `__pycache__` existentes se dejan intactos; si es necesario, usa otra copia de trabajo limpia. El servicio copia los bytes verificados del paquete a un directorio temporal privado del proceso y lee los módulos de Python y la configuración de esa instantánea durante toda su ejecución. No se leen ni se generan cachés de bytecode de SAM. Las respuestas a las solicitudes de capacidades y de segmentación indican la revisión verificada del código. El hash esperado del punto de control está registrado en `model-source.json`.

El procedimiento fijo de extracción del primer plano usa un recuadro centrado para la persona, del 75 % del ancho de la imagen, y una franja de cuatro píxeles sin clasificar alrededor de la máscara SAM para PyMatting. Está pensado para un sujeto centrado y no garantiza la calidad; se rechazan los resultados con baja confianza o una cobertura inverosímil. Cada máscara alfa sigue siendo una propuesta aún no aceptada que debe revisarse frente al original.

V4 conserva en `/v1` su método original, que usa solo el cuadro delimitador. V5 usa `/v2` y compara el resultado del cuadro solo con el de un segundo prompt que añade puntos de primer plano centrados horizontalmente al 16 %, 40 % y 72 % de la altura de la imagen. Registra las seis máscaras, descarta las que tienen una puntuación inferior a 0,75 o un área fuera del intervalo del 10 % al 90 % de la imagen y selecciona la máscara válida de mayor área (en caso de empate, decide la puntuación y después el orden original). En el resultado del recorte, la zona con alfa ≥ 128 también debe cubrir entre el 10 % y el 90 % de la imagen. Estas comprobaciones reducen los casos de máscaras claramente incompletas; los fondos complejos, los sujetos descentrados y los primeros planos aún pueden no superar la revisión visual. Las láminas con varias personas deben separarse primero en imágenes individuales. Antes de la inferencia del modelo, V5 rechaza las imágenes cuyo canal alfa ya contiene píxeles que no son completamente opacos; usa en su lugar el procesamiento en el lienzo para conservar ese contorno sin segmentar los datos RGB ocultos.

V6 es un procedimiento independiente, seleccionado explícitamente en `/v3`, para una sola persona opaca y centrada sobre un fondo neutro, claro y estable. Conserva las identidades de V4/V5 y utiliza los mismos seis candidatos SAM y las mismas versiones fijadas de los modelos. Las medianas del borde de la imagen de origen deben ser de al menos 180 en cada canal, con una diferencia máxima de 8 entre canales. El P99 de las desviaciones en norma L∞ en el borde, calculado con el método del rango más próximo, debe ser como máximo de 10; el radio permitido es `max(8, 2*P99+4)`. El relleno se propaga desde el borde con conectividad de cuatro vecinos y alcanza los píxeles dentro de ese radio cuya diferencia entre canales no supera 8. Al menos el 95 % de las muestras del borde debe cumplir los criterios; se rechaza una imagen de origen compuesta solo por fondo. Las zonas encerradas de la camiseta no se rellenan solo porque su color se parezca al del fondo.

La región conexa del fondo se elimina de la máscara seleccionada y se marca como fondo conocido en el mapa de tres zonas de recorte, limitado a 640 píxeles. Si se elimina más del 15 % de la máscara seleccionada, se rechaza la operación. El valor alfa final, a la resolución de la imagen de origen, se fuerza a cero en esa misma región conexa. El navegador calcula de forma independiente el hash RGB de la imagen de origen, las estadísticas y el hash exacto de la máscara binaria 0/1 obtenida por inundación. Los coteja con los del servicio y comprueba el valor alfa decodificado de cada píxel de la zona inundada. Las discrepancias entre decodificadores, los fondos inestables y los cambios excesivos hacen fallar la operación, sin recurrir a un modelo de reemplazo ni reintentarla automáticamente. Aunque se supere la comprobación numérica, es necesario revisar el pelo, la piel, la ropa, los huecos y la continuidad antes de que el autor adopte el resultado.

## Run

Tras la configuración, desde la raíz del repositorio:

```sh
bash scripts/avg-local-foreground/start.sh
```

El servidor usa `127.0.0.1:5278`. De forma predeterminada, acepta solicitudes de `localhost` o `127.0.0.1` en los puertos locales 5196 y 1111 de StoryForge. Para usar otro puerto de desarrollo local, añade explícitamente su origen de bucle local; el script de inicio pasa estas opciones al servicio:

```sh
bash scripts/avg-local-foreground/start.sh --origin http://127.0.0.1:5206
```

Repite `--origin` por cada origen adicional. Solo se aceptan orígenes con la forma canónica `http://localhost:PORT` o `http://127.0.0.1:PORT`; se rechazan los hosts remotos, los orígenes HTTPS, las rutas y las credenciales. Configura `AVG_SAM2_DEVICE=cpu` para seleccionar explícitamente la CPU; de forma predeterminada se usa MPS si está disponible y, si no, se usa la CPU. Con MPS, se activa el uso de la CPU como alternativa para los operadores no compatibles, tal como documenta PyTorch, y el comprobante indica `mps+cpu-fallback`. Si no se puede cargar el dispositivo o el modelo, se informa del error y no se cambia de modelo sin aviso.

`GET /v1/capabilities` indica la identidad congelada de V4; `/v2/capabilities` fija además la estrategia de prompts y el filtro de aceptación de V5; `/v3/capabilities` fija la regla de fondo y el método de matting de V6. Los endpoints correspondientes `POST /v1/segment`, `/v2/segment` y `/v3/segment` reciben los bytes exactos de la imagen, su hash, el tipo MIME, las dimensiones y un ID de operación de un solo uso. A continuación devuelven una imagen candidata en formato PNG RGBA, con los hashes del modelo, el código, el punto de control, la fuente, el prompt, el plano alfa, los píxeles y la salida codificada en las cabeceras de respuesta. V5 y V6 registran las seis observaciones sobre los candidatos y el resultado de la selección determinista. V6 añade `X-SF-Neutral-Background`. Si la comprobación de plausibilidad rechaza un candidato en V5 o V6, se devuelve HTTP 422. Los ID de operación reutilizados se rechazan en todas las versiones; las inferencias simultáneas se rechazan en lugar de ponerse en cola o repetirse.

Las pruebas del protocolo y de la identidad de origen usan modelos sintéticos y copias de trabajo desechables de Git. Ejecútalas con:

```sh
python3.12 -m unittest discover -s scripts/avg-local-foreground -p 'test_*.py'
```

Las pruebas del protocolo no permiten sacar conclusiones sobre la calidad visual o comercial. Evalúa el arte aceptado en la vista previa de AVG y revisa juntos el original y la versión candidata.
