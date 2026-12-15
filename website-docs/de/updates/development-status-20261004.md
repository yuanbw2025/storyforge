---
search: false
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

> Archivstand: Der Originaltext vom 4. Oktober 2026 bleibt hier erhalten. Den aktuellen Stand findest du in der [neuesten Statusprüfung](/de/updates/development-status).

# <span id="pending-development-and-branch-review" class="project-doc-anchor" aria-hidden="true"></span><span id="entwicklungsprotokoll-zur-ausstehenden-zusammenfuhrung-und-branch-abgleich" class="project-doc-anchor" aria-hidden="true"></span>Entwicklungsprotokoll zur ausstehenden Zusammenführung und Branch-Abgleich {#待合并开发记录与分支核对}

> Stand der Überprüfung: 2026-10-04 · Remote-Branch main `dd253f85`. Diese Seite dokumentiert den Entwicklungsstand. Sie ist keine Liste veröffentlichter Funktionen und enthält keine Zusage, sämtliche früheren Alternativen zusammenzuführen.

Nach dem Merge von PR #100 wurden alle 86 lokalen Branches erneut geprüft. Ohne den Branch für diese Pflege der Wissensdatenbank sind 67 Branch-Spitzen bereits Vorfahren der Spitze des Hauptbranches; 18 Branches enthalten noch Commits außerhalb des Hauptbranches. „Nur lokale Commits“ bezeichnet in der folgenden Tabelle Commits, die in keinem von origin abgerufenen Branch enthalten sind. Rebase, Cherry-Pick und Merge können Einträge mit überlappendem Inhalt, aber unterschiedlichen SHAs erzeugen. Die Zahlen geben nicht an, wie viele Funktionen fehlen. Im Rahmen dieser Aufgabe wurden keine anderen Entwicklungsbranches gepusht oder gemergt.

[PR #100](https://github.com/yuanbw2025/storyforge/pull/100) wurde am 4. Oktober in den Hauptbranch übernommen. Die HEAD-Commits des Flaggschiff-Branches und des render-cost-Branches sind jetzt im Hauptbranch enthalten. Entsprechende Patches aus mehreren älteren Revisionsbranches wurden ebenfalls ausgeliefert. Die zugehörigen Funktionen werden nun im [Leitfaden für Textadventures](/de/features/interactive/text-adventure) und im [Änderungsprotokoll](/de/updates/changelog) beschrieben. Das Gezeitenglocken-Archipel selbst bleibt eine unveröffentlichte lokale Demo und ist kein offiziell mit der Anwendung ausgeliefertes Werk.

| Lokaler Branch | Commits außerhalb des Hauptbranches | Nur lokale Commits | Inhalt und weiteres Vorgehen |
| --- | ---: | ---: | --- |
| `codex/backup-text-open-world-before-main-sync-20260906-3f38495f` | 45 | 45 | Sicherung der alten offenen Welt. Zu 43 Patches gibt es gleichwertige Änderungen im Hauptbranch. Die übrigen einzeln prüfen und Änderungen nicht doppelt zusammenführen. |
| `codex/backup-text-open-world-pre-main-rebase-20260906` | 38 | 38 | Sicherung der alten offenen Welt vor dem Rebase. Sie zeigt auf denselben HEAD-Commit wie der entsprechende Branch für die Produktarchitektur. Alte SHAs allein sind kein Beleg für fehlende Funktionen. |
| `feat/application-dossier` | 1 | 1 | Wiederverwendung eingefrorener Medien der Welt im Adventurespiel (AVG). Derselbe Commit wie in fix/avg-production-world-media-reuse; noch prüfen, ob spätere Implementierungen dies bereits abdecken. |
| `feat/builtin-3d-adventure` | 9 | 9 | Die integrierten Werke „Gezeitenspuren: Das letzte Licht“ und „Aphel: Pier sieben“ sowie eine integrierte kurze Rettungsgeschichte, dazu getrennte Spielstände und Anzeigesteuerung. Die lokalen Commits wurden nicht gepusht. |
| `feat/game-product-production-lanes` | 4 | 4 | Vorgaben zum Produktlebenszyklus des Spiels, zur Aufgabenteilung in der Produktion und zum Routing in der Wissensbasis des Gesamtplans. Die 4 Dokumentationscommits wurden noch nicht gepusht. |
| `feat/independent-creation-integration` | 2 | 2 | Nur Merge-Commits sind branchespezifisch. Gegenüber der Merge-Basis gibt es keine Dateiänderungen; daher nicht als neue Funktionen zählen. |
| `feat/mist-harbor-builtin` | 1 | 1 | Soundeffekte, Musik und Aufnahmetexte für das Adventurespiel Nebelhafen. Der lokale Branch ist dem Remote-Branch um 1 Commit voraus. |
| `feat/public-product-presentation` | 53 | 53 | Alter Produktionsbranch für die offene Welt. Zu 45 Patches gibt es gleichwertige Änderungen im Hauptbranch. Die übrigen betreffen Quellen, Regeln, die Hauptfigur und die Erzählarchitektur; mit späteren Implementierungen abgleichen. |
| `feat/text-adventure-content-revision` | 1 | 1 | Der branchespezifische Patch zur Überarbeitung der Geschichte und der Figuren hat eine Entsprechung im Hauptbranch. Die Identität des Commits im alten Branch beibehalten, seine Änderungen aber nicht erneut als noch nicht ausgelieferte Funktionen aufführen. |
| `feat/text-adventure-scene-plan-revision` | 12 | 12 | Zu allen 12 nur lokal vorhandenen Patches gibt es Entsprechungen im Hauptbranch. Die Überarbeitungen an Szenen, Routen und visueller Gestaltung wurden mit PR #100 ausgeliefert; die alten Commits wurden noch nicht bereinigt. |
| `feat/text-open-world-product-architecture` | 38 | 38 | Alte Implementierung von Architektur und Spielmechanik der offenen Welt, mit demselben HEAD-Commit wie die Sicherung vor dem Rebase. Manche Änderungen haben Entsprechungen im Hauptbranch, andere müssen manuell geprüft werden. |
| `fix/avg-production-world-media-reuse` | 1 | 1 | Derselbe Commit wie in feat/application-dossier. Die Wiederverwendung eingefrorener Medien als offenen Prüfpunkt beibehalten. |
| `fix/home-layout-font-preview` | 3 | 3 | Layout der Startseite und Texte der Seitenleiste sowie Bündelung des Kräftesystems unter „Ursprung der Welt“. Die lokalen Commits wurden nicht gepusht; den aktuellen Leitfaden im Hauptbranch nicht vorzeitig auf den neuen Einstieg umstellen. |
| `fix/readme-community-links` | 1 | 1 | Branchespezifischer Merge-Commit. Daraus keine neuen Community-Funktionen ableiten; die Unterschiede aus dem früheren Merge müssen noch von den Verantwortlichen für die Wartung bestätigt werden. |
| `fix/text-adventure-repair-baseline` | 1 | 1 | Der branchespezifische Korrekturpatch hat eine Entsprechung im Hauptbranch. Die Behandlung der Reparaturbasis nach den Upstream-Änderungen wurde bereits ausgeliefert und gilt nicht mehr als fehlende Funktion. |
| `fix/text-adventure-source-depth` | 1 | 1 | Im Hauptbranch gibt es bereits eine spätere Implementierung zum Lesen von Quellen für eigens dafür vorgesehene Aufgaben, aber zum alten Patch gibt es keine gleichwertige patch-id. Nur als zu prüfenden Unterschied festhalten; daraus nicht ableiten, dass die Funktion im Hauptbranch fehlt. |
| `refactor/storyforge-bronze-ui` | 3 | 0 | Der Branch für die Bronze-Oberfläche wurde gepusht, aber nicht gemergt. Er ist eine frühere Alternative und ersetzt nicht die aktuelle Bedienungsanleitung auf der offiziellen Website. |
| `refactor/storyforge-ui-rebuild` | 5 | 5 | Früher Neuaufbau der Benutzeroberfläche samt Übergabe, nicht aus dem lokalen Branch gepusht. Es gibt Überschneidungen mit der späteren Oberfläche im Hauptbranch; die branchespezifischen Unterschiede prüfen. |

## <span id="uncommitted-worktrees" class="project-doc-anchor" aria-hidden="true"></span><span id="arbeitsbereich-mit-nicht-committeten-anderungen" class="project-doc-anchor" aria-hidden="true"></span>Arbeitsbereich mit nicht committeten Änderungen {#尚未提交的工作区}

- `feat/builtin-games-release`: Bei den integrierten Spielen, Einstiegspunkten, Assets, Abhängigkeiten und der Dokumentation gibt es vorgemerkte und nicht vorgemerkte Änderungen sowie Überschneidungen mit `feat/builtin-3d-adventure`. Dateien ohne Commit müssen noch separat geprüft werden und gelten nicht als veröffentlichungsreifer Snapshot.
- `codex/wechat-articles-screenshots-20260922`: Das CSS für die Startseite und das Layout des Arbeitsbereichs wurde nicht committet. Der Autor muss entscheiden, ob es sich um Anpassungen nur für Screenshots oder um Änderungen für das Produkt handelt.
- `feat/character-chat-recording`: Es wurde nur das nicht versionierte Verzeichnis `.vite-e2e-cache/` gefunden. Es wird als Testcache eingestuft, nicht als fehlende Funktion.

In dieser Runde wurden weder der ursprüngliche Arbeitsbereich des Autors noch Browserdaten oder Medienressourcen geändert. Es gibt lediglich lokale Dateien und einen Branch. Das belegt weder den Abschluss noch die Abnahme der Entwicklung.

## <span id="next-reconciliation" class="project-doc-anchor" aria-hidden="true"></span><span id="so-prufen-sie-es-beim-nachsten-mal" class="project-doc-anchor" aria-hidden="true"></span>So prüfen Sie es beim nächsten Mal {#下次如何核对}

Listen Sie alle lokalen Branches mit ihren zugehörigen Arbeitsbereichen erneut auf, aktualisieren Sie die Remote-Referenzen und betrachten Sie die Abstammung der Branches, die Gleichwertigkeit der Patches, die tatsächliche Implementierung und den PR-Status gemeinsam. Gleichen Sie dies anschließend mit den betroffenen Leitfäden und dem Änderungsprotokoll ab. Führen Sie bestätigte, aber noch nicht zusammengeführte Änderungen weiterhin auf dieser Seite auf, ohne sie vorzeitig in die Beschreibung der ausgelieferten Funktionen aufzunehmen. Halten Sie die chinesische und die englische Fassung synchron, vermerken Sie im Wartungsprotokoll der Dokumentation den zuletzt erfolgreich verarbeiteten Commit des Hauptbranches und prüfen Sie gesondert, ob die offizielle Website erfolgreich bereitgestellt wurde.

Weiterlesen: [Änderungsprotokoll](/de/updates/changelog) · [Versionen und Kompatibilität](/de/updates/compatibility).
