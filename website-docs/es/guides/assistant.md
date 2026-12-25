<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="companion-discussion-and-voice-controls" class="project-doc-anchor" aria-hidden="true"></span><span id="luniang-conversacion-libre-y-controles-de-voz" class="project-doc-anchor" aria-hidden="true"></span>Luniang, conversación libre y controles de voz {#炉娘、自由讨论与语音操作}

## <span id="discuss-first-then-decide-whether-to-write" class="project-doc-anchor" aria-hidden="true"></span><span id="comentalo-primero-y-luego-decide-si-incorporarlo" class="project-doc-anchor" aria-hidden="true"></span>Coméntalo primero y luego decide si incorporarlo {#先讨论-再决定是否写入}

Abre el asistente de escritura en el espacio de trabajo de Narrativa larga y confirma primero la obra y la tarea actuales. Puedes pedirle que analice preguntas como «¿Por qué el protagonista no llama directamente a la policía?» o «¿En qué partes resulta repetitivo este diálogo?». Sus respuestas no se incorporan automáticamente al manuscrito ni establecen hechos sobre los personajes o el mundo narrativo.

1. Define la pregunta y sus límites, por ejemplo: «Compara solo los dos finales, sin modificar aún el texto principal». No dejes que una petición vaga como «mejora todo el libro» cambie varios niveles a la vez.
2. Lee las sugerencias. Si quieres continuar, comprueba qué elementos se van a tratar, las fuentes y el alcance del plan. Después, inicia la tarea expresamente como se indica en la página.
3. Tras la generación, revisa la propuesta y las pruebas que la respaldan. Si haces cambios, espera a que se guarden antes de decidir si aceptas o rechazas la propuesta. Aunque el asistente diga «Terminado», vuelve al campo de destino para comprobar el contenido efectivo.
4. Tras una interrupción, retoma la tarea original sin reenviar todas las instrucciones. Si no la encuentras, consulta primero el [centro de tareas de la página de inicio](/es/guides/workspace) y conserva los resultados existentes.

El asistente creativo es distinto del [producto de chat con personajes](/es/features/interactive/character-chat): el primero ayuda a los autores con su obra actual, mientras que el segundo sirve para crear obras jugables centradas en la interacción con personajes, con partidas guardadas independientes.

## <span id="reanudar-una-tarea-en-su-conversacion-original" class="project-doc-anchor" aria-hidden="true"></span>Reanudar una tarea en su conversación original {#在原会谈恢复中断的任务}

1. Abre el asistente de escritura de la obra original y vuelve a la conversación interrumpida. Revisa primero las propuestas pendientes. Si aparece el aviso de tarea incompleta, pulsa una vez «Reanudar desde la interrupción» y espera a que se comprueben los resultados guardados.
2. Si elegiste otra tarea por error, pulsa «Detener» o cambia de conversación durante la comprobación. Una respuesta tardía no iniciará la tarea anterior. Si la solicitud ya se envió, revisa primero la actividad del modelo y el consumo.
3. Si falla la comprobación, conserva el mensaje de error y comprueba si aún puedes reanudar la tarea en la conversación original. Revisa las propuestas existentes antes de repetir la instrucción.

## Genera un primer borrador completo del libro a partir de una idea {#one-click-book}

Este punto de entrada se encuentra en **Taller de narrativa larga independiente → Agente → Diálogo con la Hija del Horno**. Prepara secuencialmente las configuraciones, los personajes, las tramas principales y secundarias, los esquemas de volúmenes, los esquemas de capítulos, los esquemas detallados de escenas, el texto principal y la memoria de transición entre capítulos; el contenido generado permanece inicialmente en el borrador, y tú decides si adoptarlo al final. Si solo deseas revisar y avanzar capítulo a capítulo, continúa usando el proceso [Narrativa larga paso a paso](/es/features/longform/).

Las nuevas tareas interactivas de libro usan la extensión como orientación: un capítulo completo pero corto puede revisarse. Seleccionar expresamente «Ampliar automáticamente los capítulos demasiado breves en esta generación» debajo del botón de inicio permite como máximo 2 llamadas adicionales por capítulo, compartidas con la continuación de salidas truncadas. Se prefiere un borrador corto completo a uno más largo incompleto. Los capítulos sin terminar o sin memoria de enlace válida no forman un candidato de libro completo. Las tareas históricas y autorizadas externamente mantienen su autorización original al reanudarse; cambiar ajustes no la reescribe.

### <span id="realiza-primero-un-ejercicio-a-pequena-escala" class="project-doc-anchor" aria-hidden="true"></span>Realiza primero un ejercicio a pequeña escala {#先做一次小规模练习}

1. En la biblioteca de narrativa larga, seleccione "Nueva narrativa larga", ingrese el título del libro y haga clic en "Crear y abrir el taller". Para la primera práctica, se recomienda crear una obra vacía para evitar confusión entre los ajustes existentes y el nuevo borrador.
2. Cambie a la modalidad de creación **Agent** en el taller, escriba una idea breve en el cuadro de entrada "Indique al Agent principal su objetivo" o discuta primero con la asistente y luego agregue los requisitos para esta sesión. Por ejemplo:

   > Un puerto que retrocede un minuto cada día. Un aprendiz de relojero descubre que la desaparición de su madre está relacionada con el último barco. Escríbalo como una aventura de suspenso con un final definido; el protagonista debe pagar un precio activamente y el final debe resolver las pistas de la desaparición.

3. En "Borrador inicial de narrativa larga", haga clic en "Ajustes de longitud" y complete "Objetivo total de caracteres" y "Objetivo de caracteres por capítulo". El valor predeterminado actual es **1.000.000 caracteres, 3.000 caracteres por capítulo, planificado en 21 volúmenes y 334 capítulos** ; para la primera ejecución, cámbielo a **12.000 caracteres, 2.000 caracteres por capítulo** para verificar el flujo de 6 capítulos.
4. Compruebe el número de volúmenes y capítulos y la cantidad estimada de llamadas al modelo debajo del botón y prepare la conexión real según [Configuración del modelo](/es/getting-started/model-config). El objetivo predeterminado de un millón de caracteres muestra una estimación de 691 llamadas; las correcciones de formato o la complementariedad del contenido pueden aumentar la cantidad; la estimación no es un límite de costo ni una garantía de tiempo.
5. Haga clic en "Narrativa larga con un clic" para comenzar a llamar al modelo. Mantenga la página abierta para ver la etapa "Generando", el número de capítulos generados y el número de caracteres "Validadas". No modifique las configuraciones, plantillas ni conexiones de las que depende esta ejecución mientras escribe.

![Botón de escritura de narrativa larga en un clic, planificación de volúmenes y capítulos predeterminada, número estimado de llamadas y ajustes de longitud](/images/tutorials/es/longform/one-click-book.png)

La captura muestra una obra de ejemplo vacía en la interfaz local real. Solo presenta los ajustes de extensión; no se inició ninguna generación del modelo.

### <span id="pausa-reanudacion-y-manejo-de-fallos" class="project-doc-anchor" aria-hidden="true"></span>Pausa, reanudación y manejo de fallos {#暂停、继续与失败处理}

| Operación o estado | Cómo manejar |
| --- | --- |
| "Pausar después de completar esta etapa" | Esperar a que termine la etapa actual antes de detenerse; adecuado para continuar más tarde |
| "Detener solicitud actual" | Detiene la espera local; no significa necesariamente que el servidor se haya detenido o que no haya facturación; primero verifique el estado de la tarea original |
| Actualizar o cerrar la página | La escritura no continuará en segundo plano tras el cierre; regrese a la obra y sesión originales, verifique el borrador y luego haga clic en "Continuar escritura" |
| Error de servicio explícito o pausa recuperable | Verifique el error original; cuando la interfaz lo permita, continúe la misma ronda sin iniciar una nueva tarea de libro completo |
| "Esta ronda fue interrumpida" / Resultado desconocido | Conserve la evidencia; primero vista previa y exporte el contenido generado; no reenvíe solicitudes con finalización incierta |
| "Borradores históricos" | Cambie entre borradores antiguos en la misma sesión; el antiguo "Adoptar como nuevo volumen" y el nuevo "Adoptar libro completo" se gestionan en sus puntos de entrada respectivos |
| Borrador restaurado desde copia de seguridad | Puede leerse y exportarse; la copia de seguridad no lleva la autorización de generación y adopción de la máquina original |

### <span id="revisar-el-borrador-luego-adoptarlo-en-el-taller" class="project-doc-anchor" aria-hidden="true"></span>Revisar el borrador, luego adoptarlo en el taller {#检查初稿-再采纳到工作台}

1. Expanda “Ver ajustes y esquema del libro completo” y revise la creación del mundo y la historia, los personajes, el núcleo de la trama y los hilos principales/secundarios. Cambie a “Esquema por volumen” y lea los esquemas de capítulos y las escenas volumen a volumen.
2. Expanda “Vista previa del borrador” y use el menú desplegable de capítulos para revisar el texto principal, especialmente el inicio, las transiciones entre volúmenes y el final. Puede usar “Exportar borrador” en cualquier momento para guardar el texto principal disponible actualmente en TXT; esto no es una copia de seguridad completa del proyecto.
3. Una vez que todo esté completado y se muestre el botón de adopción, verifique la obra actual y luego haga clic en “Adoptar libro completo”. Esto agrega nuevos volúmenes, capítulos y texto principal en una sola transacción y completa las configuraciones permitidas para escribir. Las configuraciones existentes no vacías y los personajes con el mismo nombre no se sobrescriben directamente por el candidato.
4. Tras mostrar “Libro completo adoptado”, haga clic en “Abrir texto principal”, revise los esquemas de capítulos, escenas y texto principal volumen a volumen, y luego exporte una copia de seguridad completa del proyecto. Los fallos de escritura se revertirán; una adopción parcial no se trata como un éxito del libro completo.
5. Use “Finalizar tarea” cuando no desee continuar con esta ejecución; primero exporte el borrador que desee conservar, en lugar de depender de la creación repetida de tareas para eliminar interrupciones.

Un millón de caracteres es un objetivo creativo; las comprobaciones completas de estructura y recuento de caracteres no garantizan la calidad literaria. Primero compruebe muestras breves para personajes, causalidad, repeticiones y finales, luego decida si invertir en tareas largas. Consulte [Notas de compatibilidad](/es/updates/compatibility) para el alcance de versión.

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
