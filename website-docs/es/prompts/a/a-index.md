<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="fiction-prompt-system-index-and-invocation-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="sistema-de-prompts-para-novelas-indice-general-y-flujo-de-invocacion" class="project-doc-anchor" aria-hidden="true"></span>Sistema de prompts para novelas: índice general y flujo de invocación {#小说-prompt-体系总目录与调用路线}
::: tip Origen de la migración
Esta página se migró de los recursos originales de prompts en Word a Markdown, conservando en lo posible la estructura, la terminología, las tablas y los ejemplos del original. Estos prompts son recursos creativos y metodológicos, no las únicas plantillas de ejecución del código actual de StoryForge. Para conocer el comportamiento real del producto, consulta el repositorio y la interfaz actuales.
:::




Este directorio reúne prompts listos para usar en cada fase de la escritura de ficción y ofrece itinerarios para aplicarlos a la narrativa larga, la narrativa breve, la ficción por entregas y las obras de distintos géneros. La colección principal incluye 3 documentos metodológicos, 30 documentos de prompts organizados por fase y género y 118 unidades de prompts listas para usar.

## <span id="forge-writing-workshop-start-with-one-concrete-problem" class="project-doc-anchor" aria-hidden="true"></span><span id="taller-de-escritura-de-storyforge-empieza-con-un-problema-concreto" class="project-doc-anchor" aria-hidden="true"></span>Taller de escritura de StoryForge: empieza con un problema concreto {#熔炉写作工坊-从一个具体问题开始}

Existen 28 plantillas originales de taller adicionales en la aplicación para complementar el borrador del texto principal, revisiones parciales y reducir el sabor IA. Abra 'Biblioteca de prompts', seleccione 'Taller de escritura del Horno' en el ámbito, o busque 'continuar', 'diálogo', 'quitar-sabor-IA'. Las nuevas plantillas están desactivadas por defecto y no afectan a las selecciones existentes.

- Solo tienes una idea: elige «Empieza con una frase». No hace falta rellenar fichas completas de personajes ni todos los detalles del mundo.
- Vas a empezar a redactar: elige «Ficha de escena» o «Redactar escena por escena» e indica el objetivo y el punto donde dejar de escribir.
- El estilo suena mecánico: elige primero «Diagnóstico de rasgos de IA» para localizar los problemas y, según lo necesites, opta por un retoque ligero fiel al original o trabaja los bloques de frases, los detalles o los diálogos. No hace falta ejecutar todas las opciones.
- Has terminado un capítulo: elige «Traspaso preciso», comprueba qué saben los personajes y qué ocurrió realmente, y continúa con el capítulo siguiente.
- Vas a publicar: utiliza la comprobación de lectura a ciegas y las herramientas de título y sinopsis para verificar que no prometes más de lo que la historia ofrece.

En el nodo del flujo de trabajo, selecciona el módulo de prompts correspondiente, indica el nombre en «Plantilla de este nodo» e introduce el material. Al conectar la salida de un nodo anterior, establece `text` como variable de destino. Estas plantillas del Taller procesan el material que proporcionas explícitamente; no leen automáticamente la obra entera. En las «Instrucciones para la IA» del nodo puedes precisar el estilo, los hechos que no se deben modificar y el número de caracteres.

Una vez activadas en la biblioteca, las cuatro plantillas «Haz que el texto suene menos a IA ·» también se pueden usar con la herramienta que hace que el texto suene menos a IA. Solo devuelven el texto revisado. Las plantillas de diagnóstico, análisis de estilo y otras tareas similares devuelven informes y deben ejecutarse por separado en el flujo de trabajo. Puedes clonar las plantillas en «Mis plantillas» y luego reescribir sus requisitos. Hacer que el texto suene menos a IA significa mejorar la expresión, no eludir la detección de IA ni sustituir el estilo propio del autor.

## <span id="_1-read-first" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-lee-esto-antes-de-empezar" class="project-doc-anchor" aria-hidden="true"></span>1. Lee esto antes de empezar {#一、使用前先读}

1.  [Plan maestro: etapas de escritura de una novela y sistema de prompts](https://www.kdocs.cn/wiki/l/0lcaOQZ5TDCnm7)

2.  [Fundamentos metodológicos: principios de diseño de prompts para escribir novelas](https://www.kdocs.cn/wiki/l/0lcnWdWlcvxF0Y)

3.  [Normas de calidad: estructura de los recursos de prompts, controles de calidad y pruebas](https://www.kdocs.cn/wiki/l/0lcjNuozzqZhuT)

4.  [Guía de uso: cómo ejecutar prompts para escribir novelas en StoryForge](https://www.kdocs.cn/wiki/l/0lci69zHlY9GkZ)

## <span id="_2-project-definition-and-story-core" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-inicio-del-proyecto-y-nucleo-de-la-historia" class="project-doc-anchor" aria-hidden="true"></span>2. Inicio del proyecto y núcleo de la historia {#二、立项与故事核心}

|          |                                                                        |                                   |                                |
|----------|------------------------------------------------------------------------|-----------------------------------|--------------------------------|
| **Fase** | **Documento** | **Cuándo usarlo** | **Resultados principales** |
| P00 | [Resumen del encargo creativo y diagnóstico de carencias](https://www.kdocs.cn/wiki/l/0lcvKwfPJwKHzX) | Solo tienes ideas dispersas o los requisitos se contradicen | Resumen creativo, restricciones clave y decisiones pendientes |
| P01 | [Depuración de materiales diversos y fichas de inspiración original](https://www.kdocs.cn/wiki/l/0lce4t4aMBDEXR) | Has reunido mucha inspiración, material de referencia o prompts sin depurar | Unidades elementales de inspiración original, agrupaciones y vías de combinación |
| P02 | [Tema, promesa al lector y diferenciación](https://www.kdocs.cn/wiki/l/0lckAt1Kt5Lcju) | Necesitas determinar a quién se dirige la obra y qué experiencia ofrece | Promesa principal, límites del género y mecanismos de diferenciación |
| P03 | [Selección de conceptos y prueba de resistencia de la premisa](https://www.kdocs.cn/wiki/l/0lcv5vujtgLxtN) | Tienes varias ideas para una historia o su núcleo aún no está consolidado | Comparación de opciones, prueba de resistencia y núcleo de la historia |
| P08 | [Elección del modelo estructural y puntos de giro de todo el libro](https://www.kdocs.cn/wiki/l/0lcgOj5DpfxyOR) | El núcleo de la historia ya está definido y te dispones a planificar el libro completo | Elección de la estructura, giros principales y comprobación retrospectiva del final |

Secuencia de llamadas recomendada: P00 → P01 (si hay material disponible) → P02 → P03 → P08. Si en cualquier fase detectas que ha cambiado una premisa, puedes volver atrás para hacer cambios. No es necesario dejarlo todo cerrado en una sola pasada.

## <span id="_3-research-world-character-and-plot-engine" class="project-doc-anchor" aria-hidden="true"></span><span id="iii-investigacion-mundo-personajes-y-motor-de-la-trama" class="project-doc-anchor" aria-hidden="true"></span>III. Investigación, mundo, personajes y motor de la trama {#三、研究、世界、人物与剧情发动机}

| | | | |
|---|---|---|---|
| **Fase** | **Documento** | **Número de prompts** | **Usos principales** |
| P04 | [Kit sobre límites de los hechos e investigación para la ficción](https://www.kdocs.cn/wiki/l/0lcsPjwj2jXbUp) | 3 | Preguntas de investigación, determinación de los hechos, transformación de hechos en trama |
| P05 | [Kit de construcción causal y coherencia del mundo](https://www.kdocs.cn/wiki/l/0lciJZgiDGrjSI) | 4 | Mundo mínimo, cadenas causales, detalles de la vida cotidiana, revisión de lagunas |
| P06 | [Kit de motivaciones, relaciones y arcos de personajes](https://www.kdocs.cn/wiki/l/0lcnVCh5mVZq2l) | 4 | Motivaciones de los personajes, relaciones de oposición, red de personajes secundarios, estado en cada fase |
| P07 | [Kit de escalada de conflictos, revelación de información y entrecruzamiento de tramas](https://www.kdocs.cn/wiki/l/0lchvAc71vXh2t) | 4 | Motor de la trama, escalada, matriz de información, choques entre líneas argumentales |

El mundo, los personajes y la trama pueden influirse en un ciclo: las condiciones del mundo cambian las decisiones de los personajes, esas decisiones cambian las consecuencias de los acontecimientos y las nuevas consecuencias llevan, a su vez, a revisar el mundo y el plan.

## <span id="_4-length-and-delivery-branches" class="project-doc-anchor" aria-hidden="true"></span><span id="iv-extension-y-ramas-de-entrega" class="project-doc-anchor" aria-hidden="true"></span>IV. Extensión y ramas de entrega {#四、篇幅与交付分支}

- Narrativa larga: [Promesas narrativas a escala del tomo, varias tramas y parte central](https://www.kdocs.cn/wiki/l/0lclzQxBupSgH2), 4 prompts.

- Narrativa breve: [Unidad de efecto, condensación y desenlace](https://www.kdocs.cn/wiki/l/0lcaficbEhnJ0q), 4 prompts.

- Capa adicional para la narrativa por entregas: [Recompensa para el lector, puntos de corte y producción](https://www.kdocs.cn/wiki/l/0lcuWWvLPvKY5r), 4 prompts, habilitados solo para la narrativa por entregas.

Elige entre narrativa larga y narrativa breve como estructura principal; la serialización es una capa adicional de producción, no una tercera estructura narrativa.

## <span id="_5-chapters-prose-and-continuity" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-capitulos-escenas-texto-principal-y-continuidad" class="project-doc-anchor" aria-hidden="true"></span>5. Capítulos, escenas, texto principal y continuidad {#五、章场、正文与连续性}

1.  [P10 Función de los capítulos, giros de escena y emociones](https://www.kdocs.cn/wiki/l/0lco2UQN2VkW8B): 5 prompts, incluida la creación de títulos de capítulo.

2.  [P11 Primer capítulo, continuación, diálogo, acción y narración](https://www.kdocs.cn/wiki/l/0lcowtLGm5Uaiw): 6 prompts.

3.  [P12 Memoria de capítulos, hechos, estado, cronología y pistas anticipatorias](https://www.kdocs.cn/wiki/l/0lcb9Pb2ZYmLZG): 6 prompts.

Ciclo recomendado: tarea del capítulo → fichas de escena → texto del manuscrito → memoria del capítulo y cambios de estado → cotejo con el plan → capítulo siguiente. Actualiza la información de continuidad tras confirmar cada capítulo, sin esperar a terminar todo el libro para ponerte al día.

## <span id="_6-revision-and-reader-validation" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-revision-y-validacion-con-lectores" class="project-doc-anchor" aria-hidden="true"></span>6. Revisión y validación con lectores {#六、修订与读者验证}

|          |                                                                                |               |                                      |
|----------|--------------------------------------------------------------------------------|---------------|--------------------------------------|
| **Etapa** | **Documento** | **Número de prompts** | **Criterios de uso** |
| P13 | [Edición de desarrollo, causalidad, personajes y finales](https://www.kdocs.cn/wiki/l/0lcrcINW2KGfVl) | 5 | Abordar primero los problemas de la historia; diagnosticar antes de reescribir |
| P14 | [Escenas, diálogos, punto de vista, ritmo y reescritura selectiva](https://www.kdocs.cn/wiki/l/0lcoTlvRqcNpQc) | 6 | Precisar qué se permite modificar |
| P15 | [Lectura a ciegas del primer capítulo, cumplimiento de expectativas y simulación de lectura beta](https://www.kdocs.cn/wiki/l/0lcn1jW5gNO3Zj) | 5 | Detectar posibles dificultades de lectura, sin sustituir las opiniones de lectores reales |

Orden recomendado: P13 → reestructurar según la vía elegida → P14 → P15 → realizar revisiones específicas para corregir los problemas confirmados.

## <span id="_7-packaging-and-prompt-management" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-empaquetado-y-gestion-de-prompts" class="project-doc-anchor" aria-hidden="true"></span>7. Empaquetado y gestión de prompts {#七、包装与-prompt-管理}

- [P16 Títulos de libros, textos de presentación, sinopsis, etiquetas y envíos editoriales](https://www.kdocs.cn/wiki/l/0lcoiRJH3ih5wT): 5 prompts.

- [Revisión de ejecución P17, evaluación de versión y generación de prompts](https://www.kdocs.cn/wiki/l/0lchNxFtsnUcEG): 5 prompts.

Una introducción sin spoilers y una sinopsis completa de la trama cumplen funciones distintas y no pueden sustituirse entre sí. Las nuevas versiones de los prompts deben validarse con varios tipos de ejemplos.

## <span id="_8-genre-specialties" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-aspectos-especificos-de-cada-tipo" class="project-doc-anchor" aria-hidden="true"></span>8. Aspectos específicos de cada tipo {#八、类型专项}

| | | | |
|---|---|---|---|
| **Tipo** | **Documento** | **Número de prompts** | **Claves de uso** |
| Misterio de juego limpio | [Solución, pistas, despistes y revelación](https://www.kdocs.cn/wiki/l/0lcnEVcYBznb7n) | 5 | Quien lee tiene acceso a las pruebas decisivas |
| Romance | [Relaciones, atracción, obstáculos, intimidad y desenlace](https://www.kdocs.cn/wiki/l/0lcfRKxjIgrIrX) | 5 | Distinguir el romance como género, el amor como tema y las subtramas románticas |
| Progresión | [Capacidades, recursos, retos y costes](https://www.kdocs.cn/wiki/l/0lcv0YybfYKSHC) | 5 | Hacer perceptible el progreso, mostrar cómo se consiguen los avances e introducir nuevas limitaciones |
| Ficción histórica | [Referentes históricos, ambientación de época e historia inventada](https://www.kdocs.cn/wiki/l/0lccHlCMH3NYnz) | 4 | Distinguir hechos comprobados, cuestiones debatidas, lagunas y ficción |
| Ciencia ficción | [Nuevas premisas, restricciones tecnológicas y consecuencias humanas](https://www.kdocs.cn/wiki/l/0lcm1MJQ5bLb8g) | 4 | Derivar de la premisa las instituciones y las decisiones de los personajes |
| Fantasía | [Reglas de la magia, mitos y culturas, y elementos espectaculares](https://www.kdocs.cn/wiki/l/0lchpKyA82DFlc) | 4 | La sensación de misterio no permite cambiar las consecuencias arbitrariamente |
| Narrativa coral | [Perspectivas múltiples, peso de los personajes y rompecabezas de información](https://www.kdocs.cn/wiki/l/0lcn9SOEsHgbLD) | 4 | Las perspectivas centrales son insustituibles; no repartir el protagonismo por igual |
| Ficción realista y literaria | [Presiones cotidianas, trama tenue y significado abierto](https://www.kdocs.cn/wiki/l/0lcvFd9VoYW491) | 4 | Hasta una trama tenue requiere cambios; los personajes no son meros vehículos para un tema |
| Terror | [Amenaza, lo desconocido, escalada y miedo persistente](https://www.kdocs.cn/wiki/l/0lcsscDZtivhaA) | 4 | Lo desconocido tiene límites; intensificar el terror no consiste solo en añadir escenas sangrientas |
| Comedia | [Contrastes, malentendidos, ritmo y dignidad de los personajes](https://www.kdocs.cn/wiki/l/0lcosuQedGg5Ew) | 4 | Los personajes actúan según su propia lógica; no hacerlos menos inteligentes para provocar una risa |

Las pautas específicas de género solo abarcan las reglas de escritura del género correspondiente. Las reglas del proyecto del autor siempre tienen prioridad. Para una obra que combine varios géneros, define una promesa principal y carga unos pocos géneros complementarios según sea necesario.

## <span id="_9-shortest-usable-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-ruta-viable-mas-corta" class="project-doc-anchor" aria-hidden="true"></span>9. Ruta viable más corta {#九、最短可用路线}

- Borrador completo de narrativa larga: P00 → P02 → P03 → P05/P06/P07 → P08 → P09L → ciclo P10/P11/P12 → P13/P14/P15 → P16.

- Narrativa larga por entregas: sigue el recorrido anterior más P09R. Organiza y valora los comentarios de los lectores antes de decidir si modificas el esquema.

- Narrativa breve: P00 → P01/P03 → P09S → P10 (simplificado) → P11 → P14/P15 → P16.

- Revisión existente del manuscrito completo: P13 → auditoría de continuidad P12 → P14 → P15 → P16.

## <span id="_10-usage-principles" class="project-doc-anchor" aria-hidden="true"></span><span id="_10-principios-de-uso" class="project-doc-anchor" aria-hidden="true"></span>10. Principios de uso {#十、使用原则}

1.  No ejecutes a la vez varios prompts de generación que vayan a modificar el mismo hecho objetivo.

2.  El autor debe confirmar el resultado del diagnóstico antes de que se incorpore al prompt de revisión.

3.  Las reglas del género y las estrategias de publicación por entregas no deben imponerse a los hechos ya escritos ni a las decisiones explícitas del autor.

4.  Usa el material de referencia solo para identificar técnicas creativas. No traslades nombres propios ni giros expresivos distintivos a la obra final.

5.  Antes de cada escritura, conserva el borrador original, la versión del prompt, una instantánea de los datos de entrada y el registro de adopción.
