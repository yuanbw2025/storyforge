<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="motion-comic-prompt-engineering-and-quality-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="metodologia-ingenieria-de-prompts-y-reglas-de-calidad-para-comics-animados" class="project-doc-anchor" aria-hidden="true"></span>Metodología: ingeniería de prompts y reglas de calidad para cómics animados {#方法论-漫剧prompt工程与质量规则}
::: tip Origen de la migración
Esta página se convirtió a Markdown a partir de los materiales de prompts originales en Word, conservando en lo posible la estructura, la terminología, las tablas y los ejemplos originales. Los prompts de esta página son recursos creativos y referencias metodológicas; no constituyen la única plantilla de ejecución del código actual de StoryForge. Para conocer el comportamiento real del producto, consulta el repositorio y la interfaz actuales.
:::




## <span id="proposito-del-documento" class="project-doc-anchor" aria-hidden="true"></span>Propósito del documento {#文档定位}

Esta metodología se centra en el diseño por etapas de prompts para series de cómic, la fidelidad a los hechos, la viabilidad audiovisual, la revisión de calidad y la conexión entre flujos de trabajo. Su objetivo principal es establecer un método de ingeniería de prompts que permita generar, revisar e iterar y que pueda integrarse en el proceso creativo.

## <span id="five-core-conclusions" class="project-doc-anchor" aria-hidden="true"></span><span id="i-la-conclusion-mas-importante" class="project-doc-anchor" aria-hidden="true"></span>I. La conclusión más importante {#一、最重要的结论}

1.  El guion y el guion gráfico deben elaborarse en fases separadas. El flujo recomendado es: historia o novela original → puntos clave de la trama y decisiones de adaptación → guion estándar para cómic animado → paquete de producción del guion gráfico → generación de imágenes y vídeo, doblaje y montaje. Meter la escritura del guion, el guion gráfico, la dirección, los prompts de ilustración y la revisión en un solo prompt aumenta considerablemente el riesgo de asignar mal los personajes, calcular mal la duración y omitir elementos del formato.

2.  Los ganchos no deben prevalecer sobre el texto original. Extrae los ganchos de apertura y cierre de los peligros, las diferencias de identidad o estatus, las acciones inconclusas, las revelaciones o las rupturas emocionales del material de origen. No inventes hechos, no adelantes revelaciones ni añadas una continuación de baja calidad solo para que resulte «más atrayente».

3.  Un ritmo rápido no significa eliminar las relaciones de causa y efecto. Al condensar el relato, el riesgo más común es suprimir la preparación necesaria: las réplicas quedan fuera de lugar, los personajes saben de repente cosas que no deberían saber y las acciones dejan de enlazar entre sí. Elimina las repeticiones, pero conserva las razones necesarias para entender lo que hacen después los personajes.

4.  Narrar con imágenes no consiste en acumular jerga de cámara. Una visualización eficaz traduce los estados internos abstractos en acciones, microexpresiones, espacios, objetos de atrezo y consecuencias. No funciona meter en una sola toma cambios de escala de plano incompatibles, usar términos abstractos imposibles de mostrar o encajar varias líneas de diálogo y acciones complejas en una toma brevísima.

5.  El prompt debe incorporar su propio control de validación. Un punto débil habitual es detallar la representación visual y el formato de salida sin fijar requisitos suficientemente claros de autoverificación y coherencia de los personajes. Los errores de alto riesgo suelen afectar a la duración, los personajes, la atribución de los diálogos, la fidelidad al material de origen y la continuidad lógica.

## <span id="failure-classes-and-review-order" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-fallos-habituales" class="project-doc-anchor" aria-hidden="true"></span>2. Fallos habituales {#二、常见失败模式}

Entre los fallos que conviene prevenir con especial atención se incluyen:

- La imagen o la acción no se puede completar en el plano indicado.

- Desigualdad del ritmo, el gancho y la densidad de información.

- Faltan campos de salida o no se han seguido por completo las instrucciones.

- Errores en los diálogos, la narración y la atribución de las intervenciones.

- Se omiten, reescriben o amplían sin fundamento hechos del material de origen.

- La información sobre los personajes, su aspecto, su estado y sus relaciones no son coherentes.

- Ruptura de la causalidad, la cronología, la continuidad espacial o el contexto.

- La redacción suena forzada, no transmite el sentido con precisión o no encaja con el personaje.

- La duración de un plano, la línea de tiempo o la duración total se ha calculado mal.

- Ignora los requisitos de cumplimiento de los canales de distribución y las restricciones de producción.

Comprueba la calidad en este orden: hechos y quién habla → causalidad y continuidad → duración y carga de cada plano → coherencia de los personajes y de la imagen → ritmo y ganchos narrativos → formato y lenguaje → cumplimiento y producción. No juzgues primero la intensidad para añadir después la base factual.

## <span id="separate-the-work-into-stages" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-flujo-de-trabajo-estandar-en-cinco-fases" class="project-doc-anchor" aria-hidden="true"></span>3. Flujo de trabajo estándar en cinco fases {#三、标准五阶段工作流}

### <span id="fase-1-registrar-las-pruebas-del-material-de-partida" class="project-doc-anchor" aria-hidden="true"></span>Fase 1: Registrar las pruebas del material de partida {#阶段1-素材证据登记}

Extrae los personajes, las identidades, las relaciones, la cronología, los lugares, los objetos de atrezo, la información conocida, los diálogos originales, las acciones clave, las cadenas de causa y efecto, los indicios de acontecimientos futuros y el punto en que termina el contenido de entrada. Todos los cambios posteriores deben poder vincularse con evidencias del material de origen.

### <span id="fase-2-decisiones-de-adaptacion-y-condensacion-de-la-trama" class="project-doc-anchor" aria-hidden="true"></span>Fase 2: decisiones de adaptación y condensación de la trama {#阶段2-改编决策与情节压缩}

Marca el contenido para conservarlo, condensarlo, fusionarlo, reordenarlo o plasmarlo visualmente, o indica si se permite completarlo o se prohíbe añadir material. Completa solo las acciones y transiciones necesarias para que se entiendan los planos. No escribas nuevos desarrollos de la trama más allá del punto en que termina el material proporcionado.

### <span id="fase-3-guion-estandar-de-comic-animado" class="project-doc-anchor" aria-hidden="true"></span>Fase 3: guion estándar de cómic animado {#阶段3-标准漫剧剧本}

Para cada escena de cada episodio, incluye el encabezado de escena, los personajes que aparecen, la acción en pantalla, los diálogos, las indicaciones OS/VO necesarias y las indicaciones sonoras. En esta fase, define la trama, los personajes, las emociones y las escenas. No generes prompts para crear imágenes con IA plano por plano.

### <span id="fase-4-paquete-de-produccion-del-guion-grafico" class="project-doc-anchor" aria-hidden="true"></span>Fase 4: Paquete de producción del guion gráfico {#阶段4-分镜生产包}

Divide el guion aprobado en planos y crea una tabla de continuidad de personajes y escenas. Define para cada plano la duración, el tamaño de plano, el punto de vista, la composición, la acción, los diálogos, los efectos de sonido, los fotogramas inicial y final y un prompt distinto para generar la imagen.

### <span id="fase-5-revision-independiente-y-correcciones-especificas" class="project-doc-anchor" aria-hidden="true"></span>Fase 5: revisión independiente y correcciones específicas {#阶段5-独立审查与定向修订}

Primero evalúa y después revisa. La evaluación señala errores de hecho, desajustes de personajes, errores de duración y problemas de carga de los planos, continuidad, ganchos narrativos y formato. En la revisión, corrige solo los problemas señalados en el diagnóstico.

## <span id="quality-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-reglas-estables-para-las-revisiones-de-calidad" class="project-doc-anchor" aria-hidden="true"></span>4. Reglas estables para las revisiones de calidad {#四、稳定的质量修订规则}

- Reduce la necesidad de explicaciones. En los formatos breves, prioriza las mecánicas que se entienden de un vistazo, sin sobrecargar el contenido con largas explicaciones sobre un mundo complejo.

- Pon el conflicto al servicio del género y del público. En un romance dulce, debe hacer avanzar la relación y favorecer el crecimiento de los personajes. En un relato de misterio, debe cambiar lo que el público entiende de los hechos. En un drama catártico, debe acumular tensión para luego liberarla, no limitarse a añadir acción dramática.

- El arco de un personaje necesita una cadena de acciones. El punto de partida, el detonante, la decisión, el coste y el punto de llegada deben corresponder cada uno a un suceso de la trama. No se pueden sustituir por una sola conclusión abstracta.

- Reorganiza los episodios en vez de dividir la historia en partes iguales. Fusiona los episodios más flojos y da más espacio a los clímax y a las resoluciones narrativas para que cada episodio cumpla una función propia y transmita su estado a los episodios posteriores.

- Convierte el lenguaje literario abstracto en indicaciones de interpretación. Desglosa las emociones expresadas en sentido figurado en posturas, miradas, expresiones faciales, acciones y resultados observables.

- Las intervenciones deben sonar coloquiales sin perder la lógica. Al reformularlas en un lenguaje cotidiano, conserva los puntos de vista y la identidad de los personajes. No elimines el contexto previo necesario para que el diálogo tenga sentido solo por acortar las frases.

- Da prioridad a la lógica del mundo real. El comportamiento de los adultos, los procedimientos profesionales, las distancias físicas, las fuentes de información y el uso de la utilería deben ser verosímiles. No sustituyas el conflicto por comportamientos infantiles ni secuencias exageradas.

- El formato de salida forma parte de la calidad del contenido. Los campos que faltan, la atribución a un hablante incorrecto, las indicaciones VO u OS erróneas y una duración total incorrecta no son simples problemas de formato, sino incidentes de producción.

## <span id="timing-model" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-reglas-de-duracion-y-carga-por-plano" class="project-doc-anchor" aria-hidden="true"></span>5. Reglas de duración y carga por plano {#五、时长与镜头负载规则}

1.  Duración de las réplicas: para una locución clara en chino, calcula por defecto entre 3,5 y 4 caracteres chinos por segundo. Si hay estallidos emocionales, llanto en la voz o pausas frecuentes, calcula entre 3 y 3,5 caracteres chinos por segundo. Incluye las pausas necesarias en la duración; no te limites a contar caracteres.

2.  Momento de la acción

- Un solo cambio de expresión o de mirada: aproximadamente 1–2 segundos.

- Una sola acción sencilla: unos 2–3 segundos.

- Acción compuesta con un punto de partida y un resultado: unos 4–6 segundos.

- Desplazamientos en escena, interacciones, acciones de recoger o dejar elementos de atrezo o reacciones de varias personas: suelen requerir más de 5 segundos. Divide la acción en varios planos si hace falta.

1.  Duración de un plano. Si el diálogo y la acción pueden ocurrir al mismo tiempo, el plano debe durar al menos tanto como el más largo de los dos. Si las acciones deben suceder una tras otra, suma sus duraciones. Reserva 0.5—1 segundos adicionales para la transición. Si un plano no cabe en el tiempo asignado, hay que dividirlo, recortar contenido o alargarlo. No falsees la duración total.

2.  Comprobación acumulativa: indica el tiempo de inicio, el tiempo de fin y la duración de cada plano. Suma las duraciones línea por línea y después comprueba la duración total. Si no coincide con el objetivo, modifica el contenido de los planos o el tiempo asignado a cada uno; no te limites a cambiar el texto «Duración total estimada».

## <span id="visual-continuity" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-reglas-de-continuidad-para-los-personajes-y-el-contenido-generado-por-ia" class="project-doc-anchor" aria-hidden="true"></span>6. Reglas de continuidad para los personajes y el contenido generado por IA {#六、角色与-aigc-连续性规则}

- Establece referencias visuales fijas para cada personaje: franja de edad, complexión, rasgos faciales, peinado, vestuario base, elementos distintivos y colores.

- En cada escena, registra los estados que pueden cambiar: heridas, manchas, grado de humedad, objetos de atrezzo en posesión, emociones, posiciones y orientación.

- Mantén la coherencia de la iluminación, el clima, el momento, la disposición espacial y la dirección en pantalla a lo largo de una misma escena continua.

- Asigna a cada plano una sola función visual principal. Pasa a otro plano si cambia notablemente la escala del encuadre, si un personaje cambia de posición o si la acción pasa a otra fase.

- Usa «constantes visuales globales + variables propias del plano» en los prompts de generación de imágenes para no repetir exactamente las mismas palabras clave en todos los planos y evitar que el estilo se desvíe.

- Describe por completo el aspecto de cada personaje en su primera aparición. En los planos posteriores, indica su ID y los cambios de estado de ese plano, sin volver a generar el personaje.

## <span id="reverse-engineering-a-prompt-from-samples" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-principios-para-construir-prompts-a-la-inversa" class="project-doc-anchor" aria-hidden="true"></span>7. Principios para construir prompts a la inversa {#七、反向-prompt-构建原则}

1.  Evalúa primero si vale la pena aprender del ejemplo en sí. No deduzcas reglas de un resultado que contenga errores evidentes.

2.  Clasifica los rasgos como observaciones directas, inferencias razonables, elecciones fortuitas de la muestra, posibles errores o elementos indeterminados.

3.  Cada regla deducida mediante análisis inverso incluye ejemplos que la respaldan y un nivel de confianza.

4.  Que una técnica no aparezca en la muestra no significa que deba prohibirse.  Solo una regla explícita, un patrón reiterado y constante de evitación o pruebas comparativas pueden dar lugar a una restricción negativa.

5.  El número de episodios, escenas y personajes y la longitud de los parlamentos de una sola muestra no pueden generalizarse directamente; las cifras específicas del proyecto deben sustituirse por variables.

6.  El prompt reconstruido por ingeniería inversa debe conservar la estructura y las capacidades, sin convertir la trama concreta del ejemplo en una regla general.

7.  Es obligatorio realizar una prueba de reproducibilidad: genera un resultado con entradas del mismo tipo que no se hayan visto antes y después compara la estructura, el estilo, los hechos, el ritmo y el formato, en lugar de exigir una reproducción palabra por palabra.

8.  La revisión humana es un paso formal, no un arreglo opcional.

## <span id="acceptance-checklist" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-lista-de-comprobacion-para-la-aceptacion-de-prompts" class="project-doc-anchor" aria-hidden="true"></span>8. Lista de comprobación para la aceptación de prompts {#八、prompt-验收清单}

- Los materiales de entrada y los marcadores de posición están completos; los hechos fijos se mantienen separados de los parámetros variables.

- La tarea abarca una sola etapa: no se ocupa a la vez de escribir el guion, preparar el guion gráfico, revisar y corregir.

- Está claro qué se puede condensar, reordenar o completar.

- Se puede rastrear qué sabe cada personaje y a quién corresponde cada intervención.

- El gancho nace de la trama suministrada, sin alterar los hechos ni ir más allá de su punto final.

- La duración se puede calcular plano por plano, y la cantidad de acción y diálogo se ajusta a los segundos asignados.

- Los componentes posteriores pueden leer directamente los campos de salida sin depender de un preámbulo explicativo.

- Incluye una autocomprobación independiente y especifica que, si falla, se devuelva un diagnóstico en lugar de inventar un resultado válido.

- Los ejemplos few-shot solo muestran el formato y las transformaciones clave, sin contaminar la generación con largos pasajes de respuestas concretas.

- Las afirmaciones fácticas de alto riesgo, los derechos de autor, el cumplimiento de las normas de las plataformas y las restricciones de producción de contenido generado por IA se comprueban por separado.

## <span id="asset-record" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-recomendaciones-para-la-integracion-en-el-proyecto" class="project-doc-anchor" aria-hidden="true"></span>9. Recomendaciones para la integración en el proyecto {#九、项目集成建议}

Para cada recurso de tipo prompt, se recomienda registrar el ID del prompt, la versión, la fase creativa, las entradas que lee, los campos que escribe, los hechos fijos, los parámetros variables, las prohibiciones, el esquema de salida, las reglas de aceptación, las categorías de fallos, los casos de prueba y el historial de cambios entre versiones. Así, el prompt se puede tratar como un componente del flujo de trabajo que se puede mantener, en lugar de un texto largo imposible de rastrear.
