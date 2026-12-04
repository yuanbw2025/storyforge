<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="companion-discussion-and-voice-controls" class="project-doc-anchor" aria-hidden="true"></span><span id="luniang-conversacion-libre-y-controles-de-voz" class="project-doc-anchor" aria-hidden="true"></span>Luniang, conversación libre y controles de voz {#炉娘、自由讨论与语音操作}

## <span id="discuss-first-then-decide-whether-to-write" class="project-doc-anchor" aria-hidden="true"></span><span id="comentalo-primero-y-luego-decide-si-incorporarlo" class="project-doc-anchor" aria-hidden="true"></span>Coméntalo primero y luego decide si incorporarlo {#先讨论-再决定是否写入}

Abre el asistente de escritura en el espacio de trabajo de Narrativa larga y confirma primero la obra y la tarea actuales. Puedes pedirle que analice preguntas como «¿Por qué el protagonista no llama directamente a la policía?» o «¿En qué partes resulta repetitivo este diálogo?». Sus respuestas no se incorporan automáticamente al manuscrito ni establecen hechos sobre los personajes o el mundo narrativo.

1. Define la pregunta y sus límites, por ejemplo: «Compara solo los dos finales, sin modificar aún el texto principal». No dejes que una petición vaga como «mejora todo el libro» cambie varios niveles a la vez.
2. Lee las sugerencias. Si quieres continuar, comprueba qué elementos se van a tratar, las fuentes y el alcance del plan. Después, inicia la tarea expresamente como se indica en la página.
3. Tras la generación, revisa la propuesta y las pruebas que la respaldan. Si haces cambios, espera a que se guarden antes de decidir si aceptas o rechazas la propuesta. Aunque el asistente diga «Terminado», vuelve al campo de destino para comprobar el contenido efectivo.
4. Tras una interrupción, retoma la tarea original sin reenviar todas las instrucciones. Si no la encuentras, consulta primero el [centro de tareas de la página de inicio](/es/guides/workspace) y conserva los resultados existentes.

El asistente creativo es distinto del [producto de chat con personajes](/es/features/interactive/character-chat): el primero ayuda a los autores con su obra actual, mientras que el segundo sirve para crear obras jugables centradas en la interacción con personajes, con partidas guardadas independientes.

## <span id="appearance" class="project-doc-anchor" aria-hidden="true"></span><span id="ajustar-la-apariencia" class="project-doc-anchor" aria-hidden="true"></span>Ajustar la apariencia {#调整形象}

Abre «Luniang · Ajustes de la asistente». «Mostrar la ilustración original de la asistente» controla su visibilidad. Con «Cambiar retrato» puedes elegir una imagen PNG, JPG o WebP; «Restaurar la ilustración original de Luniang» recupera la imagen integrada. El retrato y las preferencias solo se guardan en el navegador actual; no cambian las fichas de personajes de la obra ni sustituyen los recursos de los personajes del juego.

## <span id="voice-input-inspect-the-transcription-before-sending" class="project-doc-anchor" aria-hidden="true"></span><span id="entrada-de-voz-revisa-el-texto-tras-el-reconocimiento" class="project-doc-anchor" aria-hidden="true"></span>Entrada de voz: revisa el texto tras el reconocimiento {#语音输入-识别后仍要检查文字}

1. En «Te escucho», elige el reconocimiento de voz del navegador o configura un servicio de reconocimiento de voz. La opción del navegador depende de la compatibilidad del dispositivo, y es posible que el proveedor del navegador procese el audio en línea.
2. Si usas un servicio, introduce la dirección del servicio, el modelo y las credenciales necesarias, y selecciona un micrófono. Haz clic en «Autorizar y actualizar la lista de micrófonos» y concede el permiso del sistema. El servicio debe ofrecer una interfaz de reconocimiento compatible; no basta con introducir el nombre de un modelo de escritura de textos.
3. Inicia la grabación y, cuando la detengas, espera a que termine el reconocimiento. Con el servicio, cada grabación dura como máximo 60 segundos. El audio se envía al servicio que configuraste y no se guarda en la obra.
4. El texto reconocido aparece primero en el campo de entrada. Revisa los nombres, los números y las negaciones antes de enviarlo. La entrada de voz no confirma planes ni adopta propuestas por ti.

## <span id="reading-aloud" class="project-doc-anchor" aria-hidden="true"></span><span id="lectura-en-voz-alta-elige-primero-la-voz-y-luego-decide-si-activar-la-reproduccion-automatica" class="project-doc-anchor" aria-hidden="true"></span>Lectura en voz alta: elige primero la voz y luego decide si activar la reproducción automática {#朗读-先选声音-再决定是否自动播放}

En «Escúchala», elige una voz disponible a través del navegador y del sistema, o configura un servicio de síntesis de voz. Si usas un servicio, introduce también un ID de voz válido. Si necesitas una locución en chino, comprueba que tanto el modelo del servidor como la voz admitan el chino.

Selecciona un dispositivo de reproducción y concede el permiso. Si el dispositivo no es compatible, se usa la salida predeterminada del sistema. Puedes iniciar la lectura en voz alta manualmente y detenerla en cualquier momento. La lectura automática del inicio de las nuevas respuestas está desactivada de forma predeterminada. Si la activas, se leen hasta 400 caracteres; la lectura manual se limita a 2000 caracteres cada vez. La reproducción se detiene cuando empiezas a hablar. Las voces del navegador las proporciona el dispositivo, por lo que no se garantiza que la misma voz femenina en chino esté disponible en todos los dispositivos.

## <span id="troubleshooting" class="project-doc-anchor" aria-hidden="true"></span><span id="en-que-orden-hacer-las-comprobaciones-si-algo-falla" class="project-doc-anchor" aria-hidden="true"></span>En qué orden hacer las comprobaciones si algo falla {#出错时检查顺序}

| Síntoma | Qué comprobar primero |
| --- | --- |
| No hay lista de micrófonos | Comprueba los permisos del navegador y los dispositivos de entrada del sistema; después, actualiza la página |
| La grabación funciona pero el reconocimiento falla | Comprueba la dirección del servicio, el modelo, las credenciales, la configuración de acceso entre orígenes y el estado del servicio |
| Hay texto pero no sonido | Comprueba el modo de salida, la voz, el volumen del sistema y el dispositivo de salida |
| La voz desaparece al cambiar de dispositivo | Vuelve a seleccionar una voz disponible localmente o la predeterminada del sistema |
| El asistente ha respondido pero la obra no ha cambiado | Comprueba si solo hubo una conversación y si la propuesta se guardó y se aceptó explícitamente |

El audio que se va a reconocer y el texto que se va a leer en voz alta se envían al servicio seleccionado. Estas funciones no reutilizan automáticamente la clave API del modelo de creación. No borres los datos de la obra para solucionar problemas de sonido. Consulta los modelos y los costes en [Configuración](/es/getting-started/model-config) y [Historial de consumo](/es/guides/token-cost).
