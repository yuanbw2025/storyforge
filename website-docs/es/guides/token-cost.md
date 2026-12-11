<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="costs-tokens-and-saving-money" class="project-doc-anchor" aria-hidden="true"></span><span id="costes-tokens-y-formas-de-ahorrar" class="project-doc-anchor" aria-hidden="true"></span>Costes, tokens y formas de ahorrar {#费用、token-与省钱方法}

## <span id="inspect-an-actual-usage-record" class="project-doc-anchor" aria-hidden="true"></span><span id="consulta-el-registro-de-consumo-en-la-practica" class="project-doc-anchor" aria-hidden="true"></span>Consulta el registro de consumo en la práctica {#实际查一次消耗记录}

Abre «Narrativa larga → Ajustes generales → Estadísticas de uso» (título de la página: «Estadísticas de consumo»). Elige si quieres ver solo el proyecto actual o todos los registros y localiza la tarea reciente por la hora. Comprueba el tipo de tarea, los tokens de entrada y salida, el modelo y el coste registrado. Si no encuentras la tarea, verifica primero el alcance del filtro y si realmente se llamó al modelo. Consultar una propuesta, copiar texto o recuperar una respuesta original existente no genera una segunda llamada idéntica.

La interfaz convierte entre dólares estadounidenses y yuanes chinos al tipo de cambio configurado. La conversión solo afecta a lo que se muestra, no al cargo real del proveedor. Si falta el precio o el consumo exacto, un valor de cero no significa que el servicio sea gratuito. Conserva las horas, los datos del modelo y los registros de ejecución hasta cotejarlos con la factura del proveedor. Para investigar un cargo, no empieces por «Borrar el historial de consumo»: el borrado es irreversible, no genera reembolsos ni cancela solicitudes remotas.

Para reducir los costes, limita primero la tarea a un párrafo, un capítulo o un plano. Revisa el resultado de la etapa anterior antes de producir contenido en la siguiente. Si la tarea se detiene, supera el tiempo límite o tiene un estado desconocido, comprueba primero la tarea original. Enviar una nueva solicitud aún puede generar un cargo aparte.


## <span id="verificar-primero-las-cantidades-de-llamadas-para-la-tarea-de-todo-el-libro" class="project-doc-anchor" aria-hidden="true"></span>Verificar primero las cantidades de llamadas para la tarea de todo el libro {#全书任务先核对调用数}

La función "Narrativa larga en un clic" de Lu Nüang está establecida por defecto en 1.000.000 de caracteres de texto principal, 21 volúmenes y 334 capítulos. La interfaz prevé 691 llamadas al modelo; la configuración, la planificación de volúmenes y capítulos, el texto principal y la memoria de transferencia invocan el modelo, y la corrección del formato o la escritura suplementaria pueden aumentar el recuento. Reduce primero tu objetivo en "Ajustes de longitud" y usa muestras cortas para decidir si continuar. Ver [Operación del borrador completo del libro](/es/guides/assistant#one-click-book).

Tras la cancelación de la interceptación de capacidad de Tokens en el lado del software, los materiales completos pueden provocar mayores costos de entrada. Las reservas de medición no son límites rígidos de salida y las llamadas estimadas no son facturas finales; las autorizaciones de costos y número de llamadas, las restricciones de consumo explícitas del autor y los límites reales del servicio siguen vigentes. La restauración de respuestas originales existentes no se reenvía; si el resultado es desconocido, se retiene la tarea original.

## <span id="which-operations-may-cost-money" class="project-doc-anchor" aria-hidden="true"></span><span id="que-acciones-pueden-generar-cargos" class="project-doc-anchor" aria-hidden="true"></span>Qué acciones pueden generar cargos {#哪些操作可能产生费用}

| Operación | Coste del modelo |
| --- | --- |
| Edición manual y consulta del texto principal existente | No requieren llamar al modelo |
| Comprobación de diferencias entre archivos, sincronización, validación de la estructura y restauración | Se ejecutan localmente y no consumen tokens de IA |
| Generación con IA, continuación de textos, extracción, aprendizaje del estilo de escritura y revisión semántica | Requieren llamar al modelo; el proveedor aplica sus tarifas |
| Generación de imágenes, audio y contenidos similares | Se cobra según el servicio correspondiente; los tokens de texto por sí solos no determinan el coste |
| Conversión determinista de formatos y empaquetado de materiales existentes | El procesamiento local en sí no requiere un modelo |

## <span id="understanding-tokens" class="project-doc-anchor" aria-hidden="true"></span><span id="como-interpretar-los-tokens" class="project-doc-anchor" aria-hidden="true"></span>Cómo interpretar los tokens {#token-应该怎样看}

La entrada incluye los requisitos de la tarea y el material pertinente que realmente se ha leído. La salida es el contenido generado por el modelo. No existe una conversión fija entre el número de caracteres chinos y el de tokens que se aplique a todos los modelos.

Consulta en la aplicación las estadísticas de uso y el registro de los modelos que se utilizaron realmente, y compáralos con la factura del proveedor. Si faltan datos exactos de uso o precios, no tomes la estimación como el importe que se debe pagar. No calcules el gasto actual a partir de una lista de precios antigua.

## <span id="control-costs-in-this-order" class="project-doc-anchor" aria-hidden="true"></span><span id="orden-de-los-pasos-para-controlar-los-costes" class="project-doc-anchor" aria-hidden="true"></span>Orden de los pasos para controlar los costes {#控制费用的顺序}

1. Prueba el modelo con una tarea pequeña antes de abordar un capítulo o una obra entera.
2. Delimita los cambios: corregir un fragmento de diálogo no requiere volver a generar todo el capítulo.
3. Comprueba que las fuentes sean correctas y que haya material suficiente para evitar reintentos innecesarios.
4. Confirma las propuestas de las etapas anteriores antes de generar los resultados que dependen de ellas, para no seguir gastando en un enfoque equivocado.
5. Fija presupuestos separados para texto, imágenes y audio, y confirma el guion gráfico antes de producir el cómic.
6. Si se produce un error, comprueba primero la autenticación, el saldo, los límites de frecuencia y el estado de la red.

El flujo de trabajo creativo formal pone límites a las correcciones y a los reintentos, pero un flujo de producción completo puede incluir varias tareas. Esto no significa que solo se pueda llamar al modelo una o dos veces para toda la obra.

## <span id="models-and-context" class="project-doc-anchor" aria-hidden="true"></span><span id="modelos-y-contexto" class="project-doc-anchor" aria-hidden="true"></span>Modelos y contexto {#模型与上下文}

Una ventana de contexto más grande no significa que todo el material deba enviarse. Seleccione un modelo adecuado para la tarea, utilice asignaciones de capítulos precisas y materiales verificados; la recuperación ayuda a localizar referencias pero no reemplaza la verificación del autor.

Puede que los modelos locales no generen cargos externos por token, pero siguen teniendo costes de equipo, memoria, tiempo y electricidad.

Los precios de los modelos y las notas sobre la experiencia de uso del antiguo WPS se conservan en la [guía histórica de costes](/es/archive/token-cost-2026-07-06) y no constituyen recomendaciones de compra actuales.

Más información: [Configuración del modelo](/es/getting-started/model-config) · [Solución de problemas](/es/guides/troubleshooting).

## <span id="november-27-follow-up-automatic-output-and-image-recovery-charges" class="project-doc-anchor" aria-hidden="true"></span><span id="anexo-del-27-de-noviembre-salida-automatica-y-costes-de-recuperacion-de-imagenes" class="project-doc-anchor" aria-hidden="true"></span>Anexo del 27 de noviembre: salida automática y costes de recuperación de imágenes {#_11月27日追加-自动输出与图片恢复费用}

Con #681 se eliminaron del flujo compartido de contenido largo las antiguas cuotas de texto y cantidad y el límite fijo adicional de salida. De acuerdo con #695, las nuevas solicitudes también ignoran los antiguos límites de salida de la API globales, por preajuste y por solicitud. Siguen aplicándose la capacidad real del servicio, la autorización explícita de gasto, el saldo y los permisos. La longitud de contenido prevista para una tarea y el límite de salida de la API son ajustes distintos. Una capacidad desconocida no es ilimitada: el servicio aún puede rechazar la solicitud completa. El uso se registra según la respuesta efectiva. Al recuperar una respuesta de chat ya devuelta, se reutilizan los datos contables originales sin reenviar la solicitud.

Cada vez que pulsas «Generar» para la portada de una obra se envía como máximo una solicitud POST de imagen. «Recuperar la imagen devuelta» y «Recuperar la imagen desde la respuesta original guardada» solo procesan resultados existentes. Dejar de esperar o desconocer el resultado no demuestra que no se haya cobrado. «Generar una imagen nueva» envía otra solicitud cuyo coste se desconoce. Comprueba la tarea y la propuesta originales antes de decidir si envías otra solicitud. Según #681/#685.


## <span id="november-25-forecasts-limits-and-actual-usage" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-de-noviembre-prevision-limite-maximo-y-uso-real" class="project-doc-anchor" aria-hidden="true"></span>25 de noviembre: previsión, límite máximo y uso real {#_11月25日-预测、上限与实际用量}

Las reservas del equipo y las estimaciones de la interfaz sirven para la contabilidad y la comprobación previa de las autorizaciones. Ya no se convierten automáticamente en límites de contenido para cada envío. Las solicitudes siguen sujetas a los límites explícitos del autor o la plantilla, a las restricciones de la habilidad o el protocolo, al saldo disponible y a la capacidad del servicio. Las tareas largas pueden consumir más tokens; las compresiones, revisiones y solicitudes por etapas que sean necesarias también generan consumo real. Las reservas para las revisiones del alcance se asignan conforme al contrato congelado. Los presupuestos no válidos provocan un fallo explícito. No interpretes «automático» ni la eliminación de los antiguos valores fijos como algo gratuito o ilimitado. Según #604/#607/#614/#615.

La IA de StoryForge usa el servicio de modelos que tú configures. El coste depende del proveedor, del modelo que se utilice y de la solicitud. El proyecto no ofrece una cuota gratuita común de uso de los modelos.
