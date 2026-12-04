---
productId: upper.ttrpg
status: preview
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="ttrpgs-and-ai-game-mastering" class="project-doc-anchor" aria-hidden="true"></span><span id="rol-de-mesa-y-guardianes-de-ia" class="project-doc-anchor" aria-hidden="true"></span>Rol de mesa y Guardianes de IA {#跑团与-ai-kp}

Para crear tu primera campaña, empieza por el [tutorial práctico completo de rol de mesa](/es/guides/ttrpg-first-campaign). Sigue en orden los pasos de reglas y plazas en la mesa, revisión de la producción, publicación, acciones y continuación de la campaña.

## <span id="take-and-verify-the-first-turn" class="project-doc-anchor" aria-hidden="true"></span><span id="como-actuar-en-el-primer-turno-y-comprobar-los-resultados" class="project-doc-anchor" aria-hidden="true"></span>Cómo actuar en el primer turno y comprobar los resultados {#第一回合怎样行动-怎样核对结果}

Al preparar el plan, define primero las reglas, quién dirige la partida y los puestos en la mesa. Una vez iniciada la partida, confirma cuál es el personaje jugador actual y qué información puede conocer. Después, describe el **objetivo + método + objeto de la acción**. Por ejemplo: «Examinar la cerradura del almacén para averiguar si alguien acaba de forzarla. Primero observar, sin derribar la puerta». No escribas solo «La investigación tiene éxito» ni des por hecho que lo que pide el jugador ya ha ocurrido.

Cuando el sistema pida aclaraciones, añade los objetivos, recursos o supuestos que falten. Cuando haya una intención pendiente de confirmación, comprueba las acciones permitidas y sus costes y confirma según indique la interfaz. Revisa la narración de quien dirige la partida, las decisiones sobre las reglas y los efectos en el estado del juego. Si es necesario, ve a «Personajes, objetos y reglas» para comprobar qué ha cambiado realmente. Solo una ronda confirmada cuenta como progreso en la campaña en curso. No des por ocurridos los sucesos propuestos durante la conversación de planificación.

Para continuar la misma partida, selecciona su registro original en «Partidas y reanudación» y comprueba los personajes y las plazas. No crees otra campaña. Tras una interrupción o si se agota el tiempo de espera, lee primero el turno original y su comprobante. No reenvíes lo que ya se haya resuelto; si se desconoce el resultado, reanuda y compruébalo primero. Investiga por separado los problemas de timbre de la voz narradora y los de reproducción. No elimines la partida para arreglar el sonido.


## <span id="start-a-first-campaign-session" class="project-doc-anchor" aria-hidden="true"></span><span id="pasar-por-primera-vez-de-un-plan-de-campana-a-una-sesion-de-rol" class="project-doc-anchor" aria-hidden="true"></span>Pasar por primera vez de un plan de campaña a una sesión de rol {#第一次从战役方案进入团局}

1. Crea una obra en la biblioteca de juegos de rol de mesa y selecciona primero una versión fijada del mundo. Puedes empezar a planificar sin una fuente, pero no puedes usar un borrador del mundo como fuente definitiva.

2. En el banco de producción, rellena una a una las páginas «Visión de la campaña, Reglas y reglas de la casa, Dirección de la partida y plazas de jugadores, Estrategia de creación de personajes, Estructura de la trama, Información y consenso, Plan de recursos multimedia». Especifica quién conoce los secretos, quién dirige la partida y cómo se determinan los personajes jugadores. Después, comprueba estos puntos en la reunión de planificación.

3. Confirma el plan de producción e inicia expresamente la producción. Comprueba los resultados reales en «Campañas y escenas, fichas de personaje, mapas y manuales». Revisa las propuestas pendientes de confirmación, atiende los elementos que falten y completa «Comprobación y prueba de juego».

4. En «Publicación y versiones», conserva la versión que haya superado las comprobaciones y ve a «Jugar → Mesa de juego». Comprueba la partida y el asiento actuales, introduce la acción de este turno y revisa la resolución según las reglas y sus efectos. Describir libremente lo que hace un personaje no significa que la acción tenga éxito automáticamente.

5. Consulta el estado de la partida actual en «Personajes, objetos y reglas» y «Mesa y mapa». Usa «Sesiones y reanudación de partidas» para continuar donde lo dejaste. Si el servicio falla, comprueba primero el estado del turno original. Si se desconoce el resultado, no reenvíes la acción repetidamente.

6. La presencia de «Sala en línea» no significa que esté abierto un servicio multijugador público. El sonido y la generación local dependen del dispositivo y de las opciones activadas. Si falta alguna función, conserva la partida actual y continúa dentro de los límites que indique la interfaz.

Al final de cada paso, comprueba el resultado real y el estado de guardado. Las propuestas generadas, los cambios incorporados en firme, las versiones publicadas y las partidas guardadas se almacenan por separado. Más abajo se indican los métodos de recuperación tras un fallo y las limitaciones experimentales actuales.


## <span id="room-operations-and-timeout-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="operaciones-en-la-sala-y-recuperacion-tras-un-tiempo-de-espera-agotado" class="project-doc-anchor" aria-hidden="true"></span>Operaciones en la sala y recuperación tras un tiempo de espera agotado {#房间操作与超时恢复}

Si falla una operación en la sala, comprueba primero la operación original y el estado actual. La cancelación y el tiempo de espera siguen aplicándose durante la lectura del cuerpo de la respuesta. El rechazo explícito de un comando pone fin a la espera y se conserva el borrador del autor. Si el resultado es desconocido, conserva el comprobante de la operación y verifica el resultado antes de decidir cómo proceder. Al abrir la partida guardada original, comprueba las autorizaciones según los puestos y los jugadores originales. Los recursos multimedia de ejecución se muestran según el jugador y la instancia actuales. Consulta [PR #256](https://github.com/yuanbw2025/storyforge/pull/256).

## <span id="try-an-existing-campaign" class="project-doc-anchor" aria-hidden="true"></span><span id="prueba-primero-una-campana-existente" class="project-doc-anchor" aria-hidden="true"></span>Prueba primero una campaña existente {#先体验已有战役}

Ve a «Rol de mesa → Biblioteca y juego» y selecciona la aventura integrada «Puerto Niebla: La última luz». Las experiencias con un Guardián de IA requieren una configuración de modelo operativa. No confundas esta aventura con «Puerto Niebla: La campana de la marea perdida», que no requiere una API.

Consulta primero los requisitos de la obra. Cuando empiece la partida, sigue las indicaciones de quien dirige el juego. Después de una pausa, ve a «Partidas y reanudación» para consultar tu progreso hasta ese momento.

## <span id="create-a-campaign" class="project-doc-anchor" aria-hidden="true"></span><span id="crea-tu-propia-campana" class="project-doc-anchor" aria-hidden="true"></span>Crea tu propia campaña {#制作自己的战役}

1. Crea o selecciona una obra en la biblioteca y abre la «Mesa de producción».
2. Configura el mundo y las instrucciones, la visión de la campaña, las reglas y las reglas de la casa, la dirección de juego y las plazas, la estrategia de creación de personajes, la estructura de la trama, la información y los acuerdos del grupo, así como el plan de recursos multimedia.
3. Puedes organizar las propuestas en «Conversación sobre el plan», revisarlas y confirmar el plan de producción.
4. Inicia la producción en «Flujo de producción» y comprueba la campaña y las escenas, las fichas de personaje, los mapas y los manuales.
5. Resuelve los problemas bloqueantes en «Comprobaciones y pruebas de juego» y abre «Publicación y versiones».
6. Desde la versión confirmada del producto, abre «Jugar» para usar la mesa virtual, los objetos de los personajes y los registros de las sesiones.

## <span id="open-ttrpg-trial-and-narration" class="project-doc-anchor" aria-hidden="true"></span><span id="prueba-del-juego-de-rol-de-mesa-abierto-y-narracion" class="project-doc-anchor" aria-hidden="true"></span>Prueba del juego de rol de mesa abierto y narración {#开放跑团试用与旁白}

En la biblioteca de obras de la vista previa de desarrollo, marca «Activar la prueba del juego de rol de mesa abierto (experimental)» y luego selecciona «Nueva partida de rol de mesa abierto (vista previa)». La preferencia de la prueba solo se guarda en el navegador actual. Se conservan las obras con guion y las partidas guardadas existentes.

1. En la mesa de producción, comprueba el mundo congelado, los objetivos, las reglas y el presupuesto. Organiza los requisitos mediante el diseño de autor y las conversaciones sobre el plan. Guardar un borrador no inicia la generación; revisa el plan y, después, inicia la producción de forma explícita.
2. Revisa el contenido de la campaña, los personajes y las situaciones propuestas. Después, congela la versión de publicación e inicia la sesión. Gestiona los hechos compartidos, el intercambio de pistas, el Oráculo y las consecuencias de las acciones mediante sus respectivos controles de autorización y confirmación. La información a la que tienen acceso la dirección de juego, los compañeros de equipo y los jugadores sigue estando separada.
3. Tras una interrupción, revisa primero el registro de la sesión y los resultados pendientes de confirmación. Continúa desde la opción de reanudación de la ejecución original. No reenvíes repetidamente las llamadas de resultado desconocido ni modifiques la partida guardada para eludir la resolución.
4. Al inicio de la sesión, usa «Escuchar y elegir la voz narrativa» para probar las voces y ajustar la velocidad del habla. La narración que se genere a partir de entonces usará la voz seleccionada. El audio existente conservará su voz original y la velocidad de reproducción se puede ajustar por separado. Todavía hay que escuchar y confirmar las pistas generadas. Reproducir una pista no equivale a aceptarla.

La síntesis local con Qwen requiere un Mac con chip de Apple y las bibliotecas de ejecución configuradas. Esto no significa que todos los dispositivos admitan la generación local. Quedan por validar al menos 30 rondas válidas, una partida completa jugada de forma independiente por una persona y el resultado al escuchar el audio. Esta integración técnica no habilita el modo multijugador público en línea. Referencia: [PR #196](https://github.com/yuanbw2025/storyforge/pull/196).

## <span id="rules-secrets-and-saves" class="project-doc-anchor" aria-hidden="true"></span><span id="reglas-secretos-y-partidas-guardadas" class="project-doc-anchor" aria-hidden="true"></span>Reglas, secretos y partidas guardadas {#规则、秘密与存档}

El sistema distingue qué información pueden conocer quien dirige la partida, los jugadores y los PNJ. Las decisiones sobre las reglas y sus efectos se registran en los eventos y las partidas guardadas. El autor aún debe comprobar que los secretos estén bien asignados y que las decisiones respeten los acuerdos del grupo.

La existencia de la página «Salas en línea» no significa que los servicios multijugador públicos estén disponibles. La compatibilidad con todos los recursos multimedia, la edición de artefactos campo por campo y los servicios multijugador siguen teniendo limitaciones.

Sigue leyendo: [Archivo y publicación](/es/concepts/versions) · [Configuración de modelos](/es/getting-started/model-config).

## <span id="november-25-complete-semantic-intent-and-clarification" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-de-noviembre-intencion-semantica-completa-y-aclaracion" class="project-doc-anchor" aria-hidden="true"></span>25 de noviembre: intención semántica completa y aclaración {#_11月25日-完整语义意图与澄清}

En las partidas abiertas de rol de mesa, los objetivos, los métodos, los resultados esperados, las referencias a los blancos, los recursos y los supuestos ya no se recortan por los antiguos límites de longitud del texto y de cantidad de elementos. El texto de las aclaraciones tampoco está limitado ya a 2000 caracteres. Se siguen rechazando las referencias duplicadas, los campos desconocidos, los tipos incorrectos y las reglas no válidas. Una descripción completa no autoriza la ejecución por sí sola: revisa primero la propuesta y las acciones permitidas y, después, confirma de forma explícita. Las reglas sobre la respuesta original, la reanudación y el envío una sola vez se mantienen. Según #645. La PR #574 sigue abierta, pero otros commits ya cubren parte de sus cambios. Por tanto, no se debe volver a contabilizar todo el trabajo como pendiente solo porque la PR siga abierta.

## <span id="november-23-full-intent-candidate-responses" class="project-doc-anchor" aria-hidden="true"></span><span id="_23-de-noviembre-se-conservan-las-respuestas-originales-de-las-propuestas-de-intencion" class="project-doc-anchor" aria-hidden="true"></span>23 de noviembre: se conservan las respuestas originales de las propuestas de intención {#_11月23日-意图候选原答保留}

Las nuevas propuestas de intención en el juego de rol de mesa abierto conservan íntegramente la respuesta original que devolvió el modelo y el borrador editable, en lugar de conservar solo los primeros 120 000 caracteres. Las propuestas anteriores conservan sus bytes y su hash originales. Las respuestas largas no válidas siguen disponibles para su revisión. La restauración tras recargar la página no vuelve a enviar la solicitud, y las aclaraciones manuales no modifican el borrador original del modelo. Restaurar el contenido completo desde una copia de seguridad no concede autorización para ejecutarlo: aún debe superar el análisis semántico y las comprobaciones de las reglas, y recibir la confirmación del autor. El cambio se basa en #571. El seguimiento #574, relativo a la intención semántica completa, aún está pendiente de integración y no cuenta para dar por completado este punto.

## <span id="november-19-draft-deletion-and-libraries" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-de-noviembre-eliminacion-de-borradores-y-biblioteca-de-obras" class="project-doc-anchor" aria-hidden="true"></span>19 de noviembre: eliminación de borradores y biblioteca de obras {#_11月19日-草稿删除与作品库}

Las bibliotecas de obras de rol de mesa y de AVG ya incluyen una opción de eliminación con confirmación. En las aventuras de texto solo se pueden eliminar los borradores de producción que no se hayan ejecutado. Haz primero una copia de seguridad y verifica el elemento: una vez confirmada, la eliminación no se puede deshacer. No se eliminarán el mundo original, la novela original ni otras obras. La eliminación se rechaza si el elemento ya se ha ejecutado, si ha cambiado de versión o si no pertenece al registro previsto. Actualizar la página no elude estas comprobaciones. Según #466.

La biblioteca de rol de mesa agrupa en la zona de herramientas los controles de creación y búsqueda y las invitaciones de prueba, de modo que los ejemplos y las obras queden más a la vista. La ayuda se despliega cuando hace falta y los controles siguen siendo utilizables en pantallas estrechas. La producción, la congelación de versiones, las partidas guardadas y la confirmación antes de empezar a jugar no cambian. Según #475.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-de-noviembre-comprobacion-del-guardado-la-restauracion-y-el-uso" class="project-doc-anchor" aria-hidden="true"></span>13 de noviembre: comprobación del guardado, la restauración y el uso {#_11月13日-保存、恢复与使用核对}

Cuando creas una partida que continúa una anterior, la nueva partida hereda el espacio de trabajo y el grupo de mundos de la partida de origen. No se pueden mezclar grupos distintos. Las confirmaciones repetidas o simultáneas solo crean un archivo de guardado derivado válido. Si falla el guardado del evento inicial, se revierte toda la operación. Espera la confirmación de guardado antes de salir de la partida. El botón permanece deshabilitado mientras se guarda. Al reanudar la producción tras una pausa, se conservan los resultados que ya se habían completado; las solicitudes anteriores no se vuelven a enviar al reanudar. Según [#326](https://github.com/yuanbw2025/storyforge/pull/326), [#320](https://github.com/yuanbw2025/storyforge/pull/320) y [#429](https://github.com/yuanbw2025/storyforge/pull/429).


> Vista previa: ya se admiten la creación, el arbitraje de reglas, la dirección de juego por IA y el guardado de partidas. La experiencia multijugador completa aún no está finalizada y el multijugador público en línea no se ha desplegado.
