<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-and-verify-your-first-text-open-world" class="project-doc-anchor" aria-hidden="true"></span><span id="crea-y-valida-tu-primer-mundo-abierto-basado-en-texto" class="project-doc-anchor" aria-hidden="true"></span>Crea y valida tu primer mundo abierto basado en texto {#制作并验证第一个文字开放世界}

Las siguientes capturas se tomaron el 2 de diciembre de 2026 en la versión de desarrollo que se ejecutaba localmente, con un espacio de demostración ficticio y aislado y obras integradas. Haz clic en una imagen para ampliarla y consulta el pie de imagen para localizar el botón correspondiente. El plan del autor, las comprobaciones previas y las partidas con las obras integradas se indican por separado. Se han ocultado los nombres de dominio utilizados para la conexión.

Este tutorial parte de un mundo y unos objetivos de alcance limitado y recorre la producción, las comprobaciones, la publicación, las partidas guardadas de los jugadores y la aprobación por parte de una persona tras la publicación. Los mundos abiertos de texto están actualmente en fase de vista previa. «Abierto» no significa que la generación sea ilimitada ni que la IA pueda eludir las reglas para cambiar el estado del jugador.

Si solo quieres familiarizarte con la interfaz de juego, ve a la página del jugador en «Mundo abierto de texto» y elige «Probar Cresta de Sal: La noche en que dejó de correr el agua» o «Juegos narrativos integrados». Estas obras listas para jugar no requieren configurar antes un modelo y su progreso se guarda por separado. Esto no significa que tu propia obra esté terminada o haya sido aprobada.

## <span id="_1-limit-the-goal-to-one-checkable-region" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-primero-acota-el-objetivo-a-un-ambito-verificable" class="project-doc-anchor" aria-hidden="true"></span>1. Primero, acota el objetivo a un ámbito verificable {#_1-先把目标缩到一个可检查的区域}

Lo siguiente es un **ejemplo de entrada**, no un producto acabado integrado: «El jugador repara las lámparas del puerto y debe volver a poner en funcionamiento el faro antes de que suba la marea. Puede investigar los muelles, negociar con el encargado o buscar materiales de sustitución. Sus decisiones reales determinan el desenlace: mantener abierto el canal de navegación o evacuar primero a los residentes».

Empieza con unos pocos lugares y personajes y un bucle de juego principal completo. Necesitas saber por qué actúan los jugadores, qué pueden hacer primero, cómo cambian la misión la exploración y la negociación, qué hacer tras un fracaso y cómo llegar a distintos finales. Una gran cantidad de información enciclopédica irrelevante no sustituye estos datos.

Primero descarga una [copia de seguridad completa](/es/guides/backup-restore), prepara el modelo de texto y el servicio de imágenes y lee la [guía de costes](/es/guides/token-cost). Comprueba por separado las llamadas a la IA para la producción, para los recursos multimedia y durante la ejecución. Una estimación no equivale a la factura real.

## <span id="_2-select-a-sealed-world-derive-novels-first" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-selecciona-un-mundo-sellado-si-partes-de-una-novela-deriva-primero-el-mundo" class="project-doc-anchor" aria-hidden="true"></span>2. Selecciona un mundo sellado; si partes de una novela, deriva primero el mundo {#_2-选择封存世界-小说先派生}

### <span id="existing-world" class="project-doc-anchor" aria-hidden="true"></span><span id="mundos-existentes" class="project-doc-anchor" aria-hidden="true"></span>Mundos existentes {#已有世界}

Ve a «Motor de mundos → Mis mundos» para revisar los personajes, los lugares, el trasfondo y las reglas, y completa «Versiones y archivado». Ve a «Mundo abierto de texto → Producción», selecciona el espacio de trabajo actual y esta WorldRelease, y revisa la vista previa de las fuentes y las posibles carencias.

### <span id="starting-with-a-novel" class="project-doc-anchor" aria-hidden="true"></span><span id="primero-la-novela" class="project-doc-anchor" aria-hidden="true"></span>Primero, la novela {#先有小说}

Abre una obra independiente de narrativa larga o breve y selecciona «Derivar primero un borrador de mundo a partir de la novela». Revisa el alcance de la derivación, que abarca todo el contenido semántico confirmado hasta el momento, y confírmalo explícitamente. En la página del mundo, revisa el borrador generado, séllalo y selecciona una versión. A partir de entonces, la novela original y el mundo se mantienen por separado y no se sincronizan automáticamente.

Seleccionar una fuente no inicia la producción. Los registros antiguos que usan directamente una novela como fuente pueden conservarse para su revisión y seguimiento. No los uses para iniciar una producción nueva eludiendo el requisito actual de contar con un mundo sellado.

[![En «Versiones y archivado», congela primero la revisión y publica una versión del mundo. Después, pásala a un producto concreto desde el lado derecho. En este paso aún no se crea ningún juego.](/images/tutorials/es/interactive/shared-world-release.png)](/images/tutorials/es/interactive/shared-world-release.png)

*Figura 1: En «Versiones y archivado», congela primero la revisión y publica una versión del mundo; después, transfiérela al producto concreto desde el panel derecho. En este punto aún no se ha creado el juego.*


[![Comprueba la versión y las carencias en la página de confirmación de fuentes. Al pie de la página, «Continuar a la conversación con el agente principal» abre el informe sin iniciar la producción.](/images/tutorials/es/interactive/openworld-source.png)](/images/tutorials/es/interactive/openworld-source.png)

*Figura 2: Comprueba la versión y lo que falta en la página de confirmación de fuentes. Al pie de la página, «Continuar a la conversación con el agente principal» abre la sesión informativa, no inicia la producción.*

## <span id="_3-complete-and-confirm-the-brief" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-completa-el-brief-punto-por-punto-y-confirmalo" class="project-doc-anchor" aria-hidden="true"></span>3. Completa el brief punto por punto y confírmalo {#_3-逐项填写并确认-brief}

Abre la página de conversación y brief del agente principal. Incluso sin clave, puedes rellenar, guardar y confirmar el brief manualmente. Pedir sugerencias al agente implica una llamada adicional; las sugerencias se pueden seguir editando una vez incorporadas al formulario.

1. **Experiencia central y protagonista:** El jugador encarna a una persona que repara luces de navegación. El objetivo principal es restablecer el canal navegable y la primera tarea es inspeccionar el lugar donde se apagó la luz. Evita ofrecer solo trasfondo, sin una primera tarea que se pueda realizar.

2. **Uso de la fuente y límites creativos:** Conserva la identidad del custodio y la geografía. Puedes desarrollar a los personajes menores, pero no reescribir los hechos esenciales ya confirmados. Evita que la IA presente las conjeturas como hechos ya establecidos en la fuente.

3. **Escala, recursos multimedia y condiciones de finalización:** Fija objetivos modestos para las regiones, los lugares y la trama principal. Define finales distintos y una duración de juego efectiva a la que aspirar. Evita inflar las cantidades o usar el número total de caracteres como sustituto del contenido jugable.

4. **Comprensión del agente principal y cuestiones pendientes:** Comprueba cómo entiende el objetivo y responde a las preguntas pendientes o acepta explícitamente sus supuestos. Evita iniciar una producción prolongada sin haber atendido antes las preguntas pendientes.

5. **Límites estrictos actuales del producto:** verifica las declaraciones sobre la identidad de la fuente, los derechos y el proceso de publicación. No des por completada una prueba de juego solo porque se haya marcado una casilla de declaración.

Si eliges un personaje de un mundo archivado como fuente del protagonista, selecciona explícitamente su ficha. Si no hay personajes disponibles en la fuente, opta por un protagonista original o cambia de fuente. No adivines por coincidencia de nombre. El «Número de finales principales» debe estar actualmente entre **2 y 12**. Los registros antiguos con un solo final se pueden consultar, pero revísalos y vuelve a confirmarlos antes de iniciar cualquier operación nueva relacionada.

Según las opciones disponibles, «Audio de la primera versión» puede configurarse como no requerido u opcional. El mínimo fijo de recursos multimedia incluye mapas procedurales, retratos de personajes y fondos de escena. No des por hecho que elegir la opción sin audio evita tener que revisar las imágenes.

Primero selecciona «Guardar borrador», vuelve a abrirlo para comprobar que sigue ahí y completa «Confirmar el encargo». Si la confirmación se realiza correctamente, solo se pasa al estado pendiente de autorización; **aún no se ha creado una nueva compilación ni se ha iniciado automáticamente el ciclo completo de producción facturable**.

[![Sección del resumen dedicada a la experiencia central: introduce el protagonista, el objetivo, el conflicto y la misión inicial, y guarda el borrador abajo a la derecha.](/images/tutorials/es/interactive/openworld-brief.png)](/images/tutorials/es/interactive/openworld-brief.png)

*Figura 3: Zona central de experiencia del briefing: complete el protagonista, el objetivo, el conflicto y la tarea de apertura, luego guarde el borrador en la esquina inferior derecha.*


[![«Escala, recursos multimedia y condiciones de finalización» reúne los ajustes de las regiones, los lugares, la trama principal y los finales; la imagen muestra 2 finales clave.](/images/tutorials/es/interactive/openworld-scale.png)](/images/tutorials/es/interactive/openworld-scale.png)

*Figura 4: «Escala, recursos multimedia y condiciones de finalización» reúne los ajustes de regiones, lugares, tramas principales y finales. En la figura se han establecido 2 finales principales.*


[![Los límites estrictos actuales del producto y la confirmación del autor figuran al final del informe. Tras la confirmación aparece «Comprobar el modelo y el presupuesto». La producción aún no ha comenzado.](/images/tutorials/es/interactive/openworld-confirmation.png)](/images/tutorials/es/interactive/openworld-confirmation.png)

*Figura 5: Los límites estrictos actuales del producto y la confirmación del autor están al final del informe. Tras confirmar, aparece «Comprobar el modelo y el presupuesto». La producción aún no ha comenzado.*


## <span id="_4-review-model-prices-and-budget-then-start" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-comprueba-el-modelo-los-precios-y-el-presupuesto-antes-de-autorizar-el-inicio" class="project-doc-anchor" aria-hidden="true"></span>4. Comprueba el modelo, los precios y el presupuesto antes de autorizar el inicio {#_4-核对模型、价格与预算-再授权开始}

1. En «Revisar modelos, credenciales y presupuesto de producción», comprueba el proveedor y el modelo efectivos, las asignaciones de tareas y las configuraciones disponibles. Si necesitas hacer cambios, abre los ajustes y, al volver, verifica de nuevo que todo esté listo para esta ejecución.
2. Revisa la instantánea de precios y el presupuesto. Si no hay una tarifa coincidente, sigue las indicaciones de la página; no apliques el precio de un modelo homónimo ni el de otra plataforma.
3. Comprueba el número de llamadas, las cuotas de entrada y salida, el coste estimado y la reserva para correcciones. Son límites máximos autorizados, no una garantía de consumo total ni una factura real.
4. Continúa a «Fijar las fuentes, el plan de producción y la autorización del autor» y revisa qué se leerá en esta ejecución, las dependencias entre tareas y la información sobre los derechos.
5. Confirma el inicio de esta ejecución con el botón de inicio previsto en la página. Solo después de volver a validar las fuentes, el resumen del encargo, el modelo y el presupuesto, el sistema fija los elementos y crea las tareas de producción.

Si falta una fuente, la configuración está desactualizada o el presupuesto no es válido, sigue las indicaciones del mensaje correspondiente y repite la preparación. No modifiques directamente la base de datos ni hagas clic repetidamente en Iniciar.

[![Página de comprobación previa del modelo y el presupuesto. El dominio de conexión está oculto y las credenciales que se muestran aún están incompletas. Atiende primero los avisos de configuración y precio y después confirma el presupuesto.](/images/tutorials/es/interactive/openworld-model-budget.png)](/images/tutorials/es/interactive/openworld-model-budget.png)

*Figura 6: página de comprobación previa del modelo y el presupuesto. El dominio de conexión está oculto y en la imagen todavía faltan algunas credenciales. Atiende primero los avisos de configuración y precios y, después, confirma el presupuesto.*

## <span id="_5-review-all-three-production-lines" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-revisar-la-produccion-actual-desde-tres-perspectivas" class="project-doc-anchor" aria-hidden="true"></span>5. Revisar la producción actual desde tres perspectivas {#_5-按三条线审查当前制作}

El espacio de trabajo se divide en «Contenido del juego», «Configuración de los sistemas del producto» y «Producción de recursos multimedia». En conjunto, forman una sola obra:

- **Contenido del juego:** revisa la historia, el protagonista, los personajes, las misiones, los diálogos y los desenlaces. En el ejemplo, explica cómo se descubre por qué se apagaron las luces y cómo se avanza si fracasa la negociación.
- **Configuración de los sistemas del producto:** revisa los mapas, las acciones, el combate, la progresión, la fabricación y el comercio, así como las condiciones. Escribir un pasaje en el que se recibe una recompensa no significa que las reglas ya la hayan concedido.
- **Producción de recursos multimedia:** comprueba los retratos de los personajes, los fondos de las escenas, los mapas y sus vinculaciones efectivas. Abre cada imagen por separado, acéptala o devuélvela y confirma explícitamente que la has revisado. Ni agrupar personajes ni realizar comprobaciones automáticas sustituye la evaluación visual.

Despliega una tarea para ver sus dependencias, bloqueos, costes y opciones para iniciar una corrección. Si una línea de trabajo sigue incompleta, no tomes prestados resultados de otra compilación ni de una obra integrada. Una revisión o corrección crea una compilación hija y vuelve a ensamblar y comprobar los elementos posteriores afectados. Se conservan la versión original y las partidas guardadas.

Tras una interrupción, vuelve primero a la tarea original y comprueba su estado. Si el sistema ya tiene un resultado finalizado, reanuda el flujo original. Si no se conoce el resultado, compruébalo siguiendo las indicaciones iniciales. No vuelvas a enviar la solicitud sin indicarlo ni crees de nuevo una obra con el mismo nombre para borrar cargos anteriores.

## <span id="_6-complete-quality-gates-and-graybox-play-before-publication" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-completar-el-control-de-calidad-y-la-prueba-de-juego-de-caja-gris-antes-de-publicar" class="project-doc-anchor" aria-hidden="true"></span>6. Completar el control de calidad y la prueba de juego de caja gris antes de publicar {#_6-发布前完成质量门和灰盒试玩}

Abra “Calidad, prueba en vivo, problemas y validación de actualizaciones” y siga el flujo real de la página:

1. **Controles obligatorios sin excepción:** resuelve primero los bloqueos reales, como los relacionados con las fuentes, el ensamblaje, las reglas y los recursos multimedia necesarios.
2. **Doble evaluación del equilibrio y la narrativa:** consulta las observaciones del modelo actual. Justifica por separado cada recomendación que decidas no aplicar cuando se admita una excepción. Los controles obligatorios no admiten excepciones.
3. **Calibración independiente del modelo y los datos:** en «Verificación de revisiones», dentro de Ajustes, selecciona una **combinación de proveedor y modelo** distinta de la que se usa para generar el contenido. Cambiar solo la clave no garantiza la independencia. Tras confirmar la autorización del gasto, haz clic en «Ejecutar una calibración independiente y congelar el comprobante» y comprueba los resultados reales. El texto original que no se pudo analizar no constituye un comprobante de aprobación.
4. **Prueba de juego en graybox aislada:** haz clic en «Probar la compilación actual» y recorre desde la interfaz de jugador los ciclos principales que exige esta obra, como la exploración, las misiones, el combate, la progresión y la recuperación. Puedes combinar hasta 6 sesiones de la compilación actual según se indica en la página, pero al menos una debe llegar efectivamente a un final.
5. **Comprobantes de incidencias:** registra los problemas detectados, corrige los bloqueos y vuelve a probar el contenido afectado.
6. **Congelar el dictamen de calidad de la publicación:** comprueba personalmente una muestra de la narrativa y la orientación al jugador, las diferencias entre misiones regionales, los límites de lo que saben los personajes en los diálogos, los recursos multimedia y la accesibilidad. Confirma la lista de problemas y selecciona «Volver a verificar todas las evidencias y congelar el dictamen de calidad».

La prueba de juego con prototipo en gris de esta fase no equivale a la posterior validación de ambos finales con jugadores reales. Antes de publicar, necesitas pruebas reales de calibración, de juego con prototipo en gris y de calidad para la compilación actual. No registres afirmaciones sobre experiencias de juego con personas que aún no hayan tenido lugar.

## <span id="_7-publish-an-immutable-version-then-start-a-formal-save" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-publica-una-version-inmutable-y-despues-inicia-una-partida-guardada-oficial" class="project-doc-anchor" aria-hidden="true"></span>7. Publica una versión inmutable y después inicia una partida guardada oficial {#_7-发布不可变版本-再开正式存档}

Abre «Publicar oficialmente ProductRelease», introduce el nombre de la publicación, revisa las fuentes y los derechos, el Build y las pruebas de calidad, las reglas de inmutabilidad de las versiones y la autorización para publicar de inmediato. Después, haz clic en «Volver a validar y publicar v… de forma atómica». Una vez completada la publicación, registra la versión que se publicó realmente.

Entra en «Jugador» y selecciona tu propia versión publicada. Después, elige explícitamente si quieres iniciar una partida nueva o continuar desde una partida guardada. La vista previa de producción, el ejemplo integrado y la versión oficial tienen cada uno su propia identidad. No presentes el progreso de uno para obtener la aceptación de otro.

Los cambios normales en el borrador no modifican el contenido publicado, y las partidas ya guardadas no se actualizan automáticamente. Las correcciones posteriores requieren una nueva compilación y una nueva publicación.

## <span id="_8-play-and-resume" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-como-jugar-y-continuar-la-partida" class="project-doc-anchor" aria-hidden="true"></span>8. Cómo jugar y continuar la partida {#_8-玩家怎样操作和继续}

1. **Escena y mapa:** Consulta primero el objetivo actual, tu ubicación y las acciones disponibles. Comprueba los requisitos y el coste del desplazamiento antes de moverte.
2. **Personajes y entrada libre:** Elige primero un objetivo y luego describe qué quieres hacer. Lee la información sobre la intención, el riesgo o la confirmación y, tras enviar la acción, comprueba el estado real. La IA presta asistencia limitada durante la partida y no tiene permiso para cambiar el estado a su antojo.
3. **Misiones, personaje e inventario:** Después de cada paso, revisa la fase de la misión, los recursos, el equipo y la progresión. Que el texto diga que has tenido éxito no sustituye el resultado real de aplicar las reglas.
4. **Combate, fabricación y comercio:** Consulta los materiales, los requisitos de la acción, los costes y la resolución. Si no cumples los requisitos, sigue las indicaciones para cumplirlos; no modifiques la partida guardada para desbloquear nada.
5. **Registro del mundo:** Comprueba los acontecimientos que realmente ocurrieron en esta línea temporal. No los mezcles con otras partidas guardadas ni con verdades que conoce el autor.
6. **Ajustes de guardado:** Conserva tu progreso actual y, tras salir, elige la misma partida guardada para continuar. Comprueba la ubicación, las misiones y los objetos. Asegúrate de que has seleccionado la partida correcta antes de eliminarla o crear una rama. Descarga por separado una copia de seguridad completa.

**Encontrar una partida tras cambiar de idioma.** En Más → Partidas guardadas, ramas y ajustes, busca la versión publicada y el nombre elegido. Comprueba la partida de origen, las misiones y la disponibilidad. Los textos de estado y parentesco pueden cambiar de idioma. Si dos nombres coinciden, compara la ubicación y los eventos completados antes de continuar. Conserva el original.

Si falla el servicio del modelo, conserva el turno y la tarea actuales y comprueba primero si el resultado ya se ha enviado. Una respuesta que llegue después de cambiar de partida guardada no debe tratarse como un resultado de la nueva partida. Vuelve a la partida guardada original y utiliza su opción de recuperación original.

[![Selecciona «Probar primero Cresta de Sal: la noche en que cesó el caudal» para abrir la presentación de la obra integrada y pulsa «Instalar y empezar». Todas las imágenes de la vista del jugador que aparecen a continuación proceden de esta obra de muestra lista para jugar.](/images/tutorials/es/interactive/openworld-showcase-start.png)](/images/tutorials/es/interactive/openworld-showcase-start.png)

*Figura 7: selecciona «Prueba primero Cresta de Sal: La noche en que el agua dejó de correr» para abrir la presentación de la obra integrada y, después, pulsa «Instalar y empezar». Todas las imágenes de la vista del jugador que aparecen a continuación proceden de esta obra de demostración lista para jugar.*


[![Vista real del jugador: la versión publicada está fijada arriba. Usa el panel izquierdo para alternar entre escenas, mapas, misiones y personajes. Lee primero qué acciones puedes realizar en ese momento.](/images/tutorials/es/interactive/openworld-player-scene.png)](/images/tutorials/es/interactive/openworld-player-scene.png)

*Figura 8: Vista real del jugador. La versión publicada está fijada en la parte superior; a la izquierda puedes cambiar entre escena, mapa, misiones y personajes. Lee primero las acciones disponibles en ese momento.*


[![Selecciona «Mapa» para ver tu ubicación, los lugares conectados y las opciones de viaje. Comprueba primero los requisitos y los costes.](/images/tutorials/es/interactive/openworld-player-map.png)](/images/tutorials/es/interactive/openworld-player-map.png)

*Figura 9: haz clic en «Mapa» para ver tu ubicación actual, los lugares conectados y las acciones de viaje. Comprueba primero las condiciones y los costes.*


[![En «Más», baja hasta «Partidas guardadas, ramas y ajustes», rellena «Pon un nombre al progreso actual» y guarda. La captura muestra la partida que se guardó realmente: «Demostración del tutorial: antes de partir».](/images/tutorials/es/interactive/openworld-player-saves.png)](/images/tutorials/es/interactive/openworld-player-saves.png)

*Figura 10: En «Más», desplázate hacia abajo hasta «Partidas guardadas, ramas y ajustes», rellena «Pon nombre al progreso actual» y guarda. En este ejemplo se ha guardado realmente la partida «Demostración del tutorial: antes de partir».*

## <span id="_9-complete-human-dual-ending-acceptance-after-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-completar-las-pruebas-de-aceptacion-de-ambos-finales-con-personas-tras-la-publicacion" class="project-doc-anchor" aria-hidden="true"></span>9. Completar las pruebas de aceptación de ambos finales con personas tras la publicación {#_9-发布后完成真人双结局验收}

Tras la primera publicación oficial, utiliza sesiones reales de jugadores de esa versión para validar la experiencia de juego:

1. Completa personalmente **entre 2 y 6 rutas y al menos dos finales distintos**, abarcando el bucle principal de la obra y la recuperación. Al menos una entrada libre debe recibir una respuesta real de la IA durante la ejecución; una obra de demostración sin API no puede sustituir esta prueba.
2. Vuelve a «Prueba de juego humana completa con dos finales» y selecciona la partida guardada correspondiente. Se requiere un comprobante de calibración independiente con resultado satisfactorio.
3. Indica el tiempo efectivo de juego, descontando los periodos de inactividad, las puntuaciones y observaciones de los diez criterios, los costes y los tiempos de espera. Si no puedes obtener los costes del proveedor, selecciona «El proveedor no ha facilitado costes atribuibles». No presentes las estimaciones como importes facturados.
4. La persona que realmente jugó debe confirmar una por una las cuatro declaraciones y luego seleccionar «Volver a verificar las dos rutas y congelar el comprobante de la prueba de juego humana completa». Si hay problemas, regístralos tal como son para que puedan corregirse. No permitas que un modelo ni un script automatizado firme en nombre de quien hizo la prueba.

Este paso tiene lugar después de la publicación. **Los usuarios no tienen que rellenar una constancia humana para poder crear la primera versión publicada**. Las pruebas técnicas, completar los ejemplos integrados y el juego automatizado no pueden sustituir este paso.

## <span id="_10-repair-and-verify-the-new-version-and-old-save" class="project-doc-anchor" aria-hidden="true"></span><span id="_10-corrige-los-problemas-y-despues-verifica-la-nueva-version-y-los-guardados-antiguos" class="project-doc-anchor" aria-hidden="true"></span>10. Corrige los problemas y después verifica la nueva versión y los guardados antiguos {#_10-修复问题-再验证新版本和旧档}

Registra un problema real en la versión publicada, vincula el registro completo de la prueba de juego y crea una producción sucesora desde el punto de acceso a la reparación puntual. Revisa los cambios, vuelve a ejecutar los pasos de control de calidad afectados y publica después la versión que sucede directamente a la versión de origen.

Vuelve a jugar hasta alcanzar ambos finales en la versión corregida. Comprueba uno por uno los problemas originales y los puntos con puntuaciones bajas, anota tus observaciones en «Verificación de la versión corregida con jugadores reales» y vincula las rutas que se siguieron de verdad. Abre la partida guardada antigua: debe seguir ejecutándose con la versión anterior. Verifica una partida guardada derivada y migrada que se haya creado explícitamente solo si el sistema determina que es compatible. Cuando hayas completado la declaración de la actualización real, congela el comprobante y conserva la versión anterior y la partida guardada antigua.

Los jugadores pueden usar «Más → Leer el registro local de juego» para consultar estadísticas sobre misiones, viajes, combates y contenido repetido. El tiempo entre el primer registro y el último incluye periodos de inactividad y sin conexión, por lo que no puede considerarse tiempo de juego activo. La coincidencia de huellas no implica necesariamente que el contenido se repita en significado. Los archivos de comentarios que decidas exportar se guardan en este dispositivo. No se suben automáticamente ni se genera de forma automática ningún comprobante de aceptación por parte de una persona.

## <span id="common-blockers" class="project-doc-anchor" aria-hidden="true"></span><span id="obstaculos-frecuentes" class="project-doc-anchor" aria-hidden="true"></span>Obstáculos frecuentes {#常见卡点}

| Síntoma | Qué hacer primero |
| --- | --- |
| La novela está terminada, pero no se puede pasar directamente a producción | Deriva primero un mundo de forma explícita, comprueba que esté sellado y selecciona esa versión |
| El documento de orientación está confirmado, pero la producción no avanza | Sigue comprobando el modelo y el presupuesto, y autoriza por separado el inicio formal de la producción |
| No se puede iniciar la calibración | Comprueba las rutas de validación de la revisión, las distintas combinaciones de proveedor y modelo, y la autorización para esta ejecución |
| Están todas las imágenes, pero el control de calidad sigue bloqueando el avance | Revisa y confirma las imágenes una por una, y comprueba sus vinculaciones y el comprobante de la compilación actual |
| La primera versión aún no se ha publicado, por lo que no se pueden emitir comprobantes de validación humana para ambos finales | Completa primero los controles obligatorios previos a la publicación, la calibración, las pruebas de caja gris y el dictamen final de calidad. Realiza la aceptación con personas después de la publicación |
| La nueva versión está terminada, pero la partida guardada anterior no cambia | Es el comportamiento normal de la vinculación a una versión. Usa una migración explícita de compatibilidad que esté permitida, sin sobrescribir la partida guardada anterior |

**Comprobación final:** Seleccionar la fuente sellada; confirmar el documento de requisitos y la autorización para empezar; revisar las entregas de las tres líneas de trabajo y las imágenes; superar el control de calidad vigente y las pruebas del prototipo gris; publicar la versión efectiva; comprobar que se pueden reanudar las partidas guardadas en el modo formal; completar la prueba de juego con personas reales tras la publicación y verificar las correcciones necesarias, dejando constancia fiel de los resultados. Para consultar las funciones actuales y el historial, véase la [descripción general del mundo abierto textual](/es/features/interactive/open-world).
