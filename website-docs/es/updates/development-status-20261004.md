---
search: false
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

> Versión histórica: se conserva el texto original del 4 de octubre de 2026. Para conocer el estado actual, consulta la [última revisión](/es/updates/development-status).

# <span id="pending-development-and-branch-review" class="project-doc-anchor" aria-hidden="true"></span><span id="registro-de-desarrollo-pendiente-de-fusion-y-verificacion-de-ramas" class="project-doc-anchor" aria-hidden="true"></span>Registro de desarrollo pendiente de fusión y verificación de ramas {#待合并开发记录与分支核对}

> Instantánea de verificación: 2026-10-04 · rama remota main `dd253f85`. Esta página documenta evidencias del desarrollo. No es una lista de funciones publicadas ni implica el compromiso de fusionar todas las alternativas anteriores.

Tras integrar la PR #100, se volvieron a revisar las 86 ramas locales. Si se excluye la rama usada para esta tarea de mantenimiento de la base de conocimientos, las puntas de 67 ramas ya son antecesoras de la rama principal, mientras que 18 ramas aún contienen commits que no están en la principal. En la tabla siguiente, «commits solo locales» se refiere a los commits que no están incluidos en ninguna rama obtenida de origin. Las operaciones de rebase, cherry-pick y merge pueden generar registros con contenido coincidente, pero con SHA distintos. Las cifras no indican cuántas funcionalidades faltan. En esta tarea no se enviaron al repositorio remoto ni se fusionaron otras ramas de desarrollo.

La [PR #100](https://github.com/yuanbw2025/storyforge/pull/100) se fusionó con la rama principal el 4 de octubre. Los últimos commits de la rama insignia y de la rama render-cost ya forman parte de la rama principal. También se han entregado parches equivalentes a los de varias ramas de revisión antiguas. Las funciones correspondientes se documentan ahora en la [guía de aventuras de texto](/es/features/interactive/text-adventure) y en el [registro de cambios](/es/updates/changelog). El Archipiélago de las Campanas de Marea sigue siendo una demo local sin publicar, no una obra oficial distribuida con la aplicación.

| Rama local | Commits fuera de la rama principal | Commits solo locales | Contenido y conclusión sobre cómo proceder |
| --- | ---: | ---: | --- |
| `codex/backup-text-open-world-before-main-sync-20260906-3f38495f` | 45 | 45 | Copia de seguridad del antiguo mundo abierto; 43 parches son equivalentes a los de la rama principal. Revisar los restantes uno por uno sin volver a fusionarlos. |
| `codex/backup-text-open-world-pre-main-rebase-20260906` | 38 | 38 | Copia de seguridad del antiguo mundo abierto anterior al rebase; tiene el mismo head que la rama homónima de arquitectura del producto. No dar por ausente una función basándose solo en los SHA antiguos. |
| `feat/application-dossier` | 1 | 1 | Reutilización de los recursos multimedia del mundo congelado en la aventura gráfica; es el mismo commit que en fix/avg-production-world-media-reuse. Queda por comprobar si una implementación posterior ya lo ha sustituido. |
| `feat/builtin-3d-adventure` | 9 | 9 | Obras integradas «Huellas de marea: la última lámpara» y «Afelio: el séptimo muelle», además de un relato breve de rescate, con partidas guardadas independientes y controles de visualización; los commits locales no se han enviado al remoto. |
| `feat/game-product-production-lanes` | 4 | 4 | Ciclo de vida del producto de juego, reparto de responsabilidades de producción y normas de enrutamiento de la base de conocimiento del plan maestro; todavía no se han enviado al remoto 4 commits de documentación. |
| `feat/independent-creation-integration` | 2 | 2 | Solo hay commits de fusión exclusivos de esta rama; no hay diferencias en los archivos respecto a la base de fusión, por lo que no cuentan como funciones nuevas. |
| `feat/mist-harbor-builtin` | 1 | 1 | Efectos de sonido, banda sonora y textos para grabar de la aventura gráfica Puerto de la Niebla; la rama local tiene 1 commit más que la remota. |
| `feat/public-product-presentation` | 53 | 53 | Antigua rama de producción del mundo abierto; 45 parches son equivalentes a los de la rama principal. Los demás afectan a las fuentes, las reglas, el protagonista y la arquitectura narrativa; hay que cotejarlos con las implementaciones posteriores. |
| `feat/text-adventure-content-revision` | 1 | 1 | El parche exclusivo de esta rama para revisar la historia y los personajes ya es equivalente al de la rama principal. Conservar la identidad del commit en la rama antigua sin volver a contabilizarlo como una función pendiente de entrega. |
| `feat/text-adventure-scene-plan-revision` | 12 | 12 | Los 12 parches exclusivos de la rama local ya son equivalentes a los de la rama principal. Las revisiones de escenas, rutas y elementos visuales se entregaron con la PR #100; los commits antiguos aún no se han retirado. |
| `feat/text-open-world-product-architecture` | 38 | 38 | Arquitectura e implementación de las mecánicas de juego del antiguo mundo abierto, con el mismo head que la copia de seguridad anterior al rebase; algunos cambios son equivalentes y otros requieren una revisión manual. |
| `fix/avg-production-world-media-reuse` | 1 | 1 | Es el mismo commit que en feat/application-dossier; mantener pendiente la revisión de la reutilización de los recursos multimedia congelados. |
| `fix/home-layout-font-preview` | 3 | 3 | Diseño de la página de inicio y textos de la barra lateral, con el sistema de poderes integrado en la sección Origen del mundo; los commits locales no se han enviado al remoto. No cambiar antes de tiempo el punto de acceso en la guía de la rama principal. |
| `fix/readme-community-links` | 1 | 1 | Commit de fusión exclusivo de esta rama; no usarlo para anunciar nuevas funciones para la comunidad. Las diferencias de la fusión anterior quedan pendientes de confirmación por parte de los responsables de mantenimiento. |
| `fix/text-adventure-repair-baseline` | 1 | 1 | El parche de corrección exclusivo de esta rama ya es equivalente al de la rama principal; el ajuste de la base de referencia para las correcciones tras los cambios en la rama de origen ya se entregó y no debe seguir considerándose una función ausente. |
| `fix/text-adventure-source-depth` | 1 | 1 | La rama principal ya incluye una implementación posterior para leer las fuentes dedicadas a las misiones, pero el patch-id del parche antiguo no es equivalente. Dejar pendiente solo la revisión de las diferencias, sin concluir por ello que la rama principal carece de esta capacidad. |
| `refactor/storyforge-bronze-ui` | 3 | 0 | La rama de la interfaz Bronce se ha enviado al remoto, pero no se ha fusionado; es una alternativa histórica que no sustituye las instrucciones de uso vigentes del sitio web oficial. |
| `refactor/storyforge-ui-rebuild` | 5 | 5 | Reconstrucción inicial de la interfaz y traspaso; los commits locales no se han enviado al remoto. Hay solapamientos con la interfaz incorporada posteriormente a la rama principal; hay que revisar las diferencias exclusivas de esta rama. |

## <span id="uncommitted-worktrees" class="project-doc-anchor" aria-hidden="true"></span><span id="espacio-de-trabajo-con-cambios-sin-confirmar" class="project-doc-anchor" aria-hidden="true"></span>Espacio de trabajo con cambios sin confirmar {#尚未提交的工作区}

- `feat/builtin-games-release`: Hay cambios preparados y no preparados en los juegos integrados, los puntos de entrada, los recursos, las dependencias y la documentación, con cierto solapamiento con `feat/builtin-3d-adventure`. Los archivos sin commit aún deben revisarse por separado y no pueden tratarse como una instantánea lista para publicar.
- `codex/wechat-articles-screenshots-20260922`: El CSS de la página de inicio y de la disposición del espacio de trabajo no se ha incluido en un commit. El autor debe decidir si son ajustes exclusivos para las capturas de pantalla o cambios destinados al producto.
- `feat/character-chat-recording`: Solo se encontró el directorio sin seguimiento `.vite-e2e-cache/`. Se clasifica como caché de pruebas, no como una función omitida.

En esta ronda no se modificaron el espacio de trabajo original del autor, los datos del navegador ni los recursos multimedia. Solo existen archivos locales y una rama; eso no demuestra que el desarrollo se haya completado ni que se haya aceptado.

## <span id="next-reconciliation" class="project-doc-anchor" aria-hidden="true"></span><span id="como-comprobarlo-la-proxima-vez" class="project-doc-anchor" aria-hidden="true"></span>Cómo comprobarlo la próxima vez {#下次如何核对}

Vuelve a enumerar cada rama local y su espacio de trabajo asociado, actualiza las referencias remotas y revisa en conjunto la ascendencia de las ramas, la equivalencia de los parches, la implementación real y el estado de las PR. Después contrasta lo anterior con las guías afectadas y el registro de cambios. Sigue registrando en esta página lo que se haya confirmado pero aún no se haya fusionado, sin incluirlo antes de tiempo en la descripción de las funciones entregadas. Mantén sincronizadas las versiones en chino e inglés, conserva en el registro de mantenimiento de la documentación el último commit de la rama principal procesado correctamente y comprueba por separado que el despliegue del sitio web oficial se haya completado con éxito.

Sigue leyendo: [Registro de cambios](/es/updates/changelog) · [Versiones y compatibilidad](/es/updates/compatibility).
