<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugins-and-workshop-1-0-trial-brief" class="project-doc-anchor" aria-hidden="true"></span><span id="kurzuberblick-zur-vorschauversion-1-0-von-plugins-und-werkstatt" class="project-doc-anchor" aria-hidden="true"></span>Kurzüberblick zur Vorschauversion 1.0 von Plugins und Werkstatt {#插件与创意工坊-1-0-体验版简报}

> Prüfdatum: 2026-10-08 · Entwicklungs-Commit `53c276f3` · API 1 / SDK 0.1 (Entwicklervorschau).

::: warning 2026-10-08 Historischer Abnahmestand
Diese Seite enthält das Prüfprotokoll vom 2026-10-08. Den aktuellen Ablauf beschreibt der [Werkstattleitfaden](/de/workshop/); der aktuelle Liefer- und Prüfstatus steht im PR.

Zum Zeitpunkt der Überprüfung war [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) noch ein nicht zusammengeführter Entwurf. Nachprüfung um 16:14 Uhr (Pekinger Zeit): Die [Remote-CI](https://github.com/yuanbw2025/storyforge/actions/runs/37734889246) war fehlgeschlagen. Bei den Browser-Regressionstests waren 229 Tests erfolgreich, 1 schlug fehl und 2 wurden übersprungen. Der vollständige Durchlauf durch die textbasierte offene Welt erhielt das erwartete Kampfergebnis nicht und schlug auch bei der Wiederholung fehl. Die Ursache muss noch ermittelt werden; der Fehler lässt sich daher nicht direkt dem Plugin zuschreiben. Im Folgenden werden die Implementierung und die lokale Überprüfung auf diesem Branch beschrieben. Das bedeutet nicht, dass diese Funktionen im aktuellen main-Branch, in einer offiziellen Veröffentlichung oder in der Online-App bereits verfügbar sind. „1.0“ kennzeichnet die Vorschauversion des Plugins und der Werkstatt, nicht eine neue offizielle Versionsnummer von StoryForge.
:::

Mit Plug-ins können Community-Autoren Oberflächen, Verarbeitungslogik, eigene Daten, KI-Aufgaben und externe Werkzeuge zu eigenständigen Funktionspaketen bündeln, die sich pro Werk oder Welt aktivieren lassen. In der Werkstatt lassen sich Plug-ins entdecken, suchen, aus Dateien installieren, als vertrauenswürdig bestätigen, aktivieren, deaktivieren und deinstallieren. Auch ihre Versionen lassen sich dort verwalten. Dadurch müssen weniger Community-Funktionen in das Kernprojekt aufgenommen werden. Diese Version nutzt die lokale Verwaltung und die Verteilung über einen statischen HTTPS-Katalog. Ein Online-Server für die Erstellung von Werken ist nicht erforderlich.

## <span id="implemented-trial-scope" class="project-doc-anchor" aria-hidden="true"></span><span id="umfang-des-umgesetzten-spielerlebnisses" class="project-doc-anchor" aria-hidden="true"></span>Umfang des umgesetzten Spielerlebnisses {#已实现的体验范围}

Das Plugin-Framework übernimmt die Integration von Funktionen, die genaue Zusammenstellung der Abhängigkeiten, die Datenspeicherung, Upgrades und die Wiederherstellung. Die Werkstatt dient zum Entdecken und Verwalten von Plugins. Die ersten austauschbaren Module sind **Weltgeschichte** und **Handlungsverlauf**. Der Arbeitsbereich für Weltgeschichte kann einen eigenständigen Kalenderdienst aufrufen, um das Zusammenspiel mehrerer Plugins zu prüfen. Andere Autorenprodukte bieten einen allgemeinen Plugin-Arbeitsbereich. Das bedeutet nicht, dass die spezialisierten Algorithmen jedes Produkts austauschbar sind.

Die Lieferung umfasst **12 Referenzpakete**, etwa für Kalenderdienste, Notizen, Zeitleisten, Handlungsabläufe, Inhaltskarten, Sammelpakete, KI-Inspiration, Weltfeste, Tischrollenspielregeln und MCP-Tools. Die Referenzpakete veranschaulichen Schnittstellen und validieren Erweiterungstypen. Sie beschränken die Community nicht auf die Entwicklung dieser Funktionen und stellen keine stabilen Drittanbieterabhängigkeiten dar.

## <span id="how-to-try-it" class="project-doc-anchor" aria-hidden="true"></span><span id="so-probieren-sie-es-aus" class="project-doc-anchor" aria-hidden="true"></span>So probieren Sie es aus {#如何试用}

Die folgenden Schritte gelten für Entwicklungsbuilds, die die oben genannten Commits enthalten.

1. Öffne `/workshop/discover` unter dem eigenen Basispfad der Entwicklungsanwendung. Wenn sie zum Beispiel unter `/storyforge/` bereitgestellt wird, verwende `/storyforge/workshop/discover`. Der Einstieg ist standardmäßig ausgeblendet. Klicke auf „Entwicklungsvorschau der Werkstatt aktivieren“, um ihn auf der Startseite anzuzeigen.
2. Wähle in der Werkstatt „Beispielwerk erstellen“ oder „Beispielwelt erstellen“. Nach der Bestätigung werden separate Testinhalte erstellt und das Referenz-Plugin wird aktiviert. Beim Erstellen dieses Beispiels wird keine KI aufgerufen und kein Modellkontingent verbraucht.
3. Füge probeweise einen Verlaufseintrag hinzu, bearbeite eine Notiz und lade die Seite neu. Probiere dann unter „Installiert“ aus, das Plugin zu deaktivieren, neu zu starten oder es zu deinstallieren und erneut zu installieren. Prüfe dabei, ob Oberfläche und Daten wiederhergestellt werden. Installiere das Plugin bei einer regulären Installation aus einer `.sfplugin`-Datei oder einem entsprechenden Verzeichnis, wähle ein Werk oder eine Welt und bestätige vor der Aktivierung ausdrücklich, dass du dem Plugin vertraust. Bei der Installation selbst wird kein Plugin-Code ausgeführt.
4. Konfiguriere vor der Nutzung der KI-Funktionen dein eigenes Modell. Der Autor muss den Vorgang ausdrücklich starten, die Vorschläge prüfen und anschließend den Schreibvorgang bestätigen. Externe Werkzeuge werden erst nach einer Bestätigung über die Host-Anwendung ausgeführt. Wenn ein lokales Programm benötigt wird, konfiguriere die optionale lokale Brücke separat.

Die Installationspakete für Plugins werden in den Websitedaten des aktuellen Browsers gespeichert. Bei einem Wechsel des Browsers, des Ports oder der Website-Adresse werden sie nicht automatisch übertragen. Für die normale Plugin-Nutzung musst du weder Node noch Python installieren. Die optionale lokale stdio-Brücke benötigt Node.js 22+, Listen zulässiger Ursprünge und Befehle sowie ein temporäres Kopplungstoken.

## <span id="how-developers-deliver-a-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="so-liefern-entwickler-aus" class="project-doc-anchor" aria-hidden="true"></span>So liefern Entwickler aus {#开发者如何交付}

Entwickler erstellen Plugins mit dem öffentlichen SDK, deklarieren Oberflächen, Datenstrukturen, Abhängigkeiten und benötigte Fähigkeiten und paketieren die Plugins nach der Prüfung als `.sfplugin`. Code und Abhängigkeiten werden im Paket mitgeliefert. Bei der Installation wird weder npm install ausgeführt noch werden Laufzeitabhängigkeiten von einem CDN abgerufen. Die Entwicklungsumgebung verwendet die im Repository vorgegebene Node-Version und die dort festgelegten Abhängigkeiten.

In diesem Repository der Entwicklungsversion sieht der grundlegende Ablauf so aus:

```sh
node tools/plugin-sdk/cli.mjs create ../my-plugin
node tools/plugin-sdk/cli.mjs check ../my-plugin
node tools/plugin-sdk/cli.mjs pack ../my-plugin ../my-plugin.sfplugin
```

Die Community kann Dateien verteilen oder ein statisches HTTPS-Verzeichnis pflegen. Einträge werden per PR in das offizielle Verzeichnis aufgenommen. Für den Austausch spezialisierter Module muss weiterhin für jedes Modul eine Schnittstelle entworfen werden. Plug-ins dürfen nicht direkt von privaten Komponenten, dem Store, der Datenbank oder internen KI-Modulen der Hostanwendung abhängen. Schnittstellendetails und vollständige Beispiele findest du in der am Ende des Dokuments angegebenen festen Version des Entwicklungsleitfadens.

## <span id="changes-to-the-existing-project" class="project-doc-anchor" aria-hidden="true"></span><span id="anderungen-am-bestehenden-projekt" class="project-doc-anchor" aria-hidden="true"></span>Änderungen am bestehenden Projekt {#对现有项目的改动}

Diese Erweiterung der gemeinsamen technischen Basis betrifft die Installation, die Daten, die Benutzeroberfläche und die Ausführungsabläufe, nicht nur die Downloadseite. Die bestehende Zuordnung der Daten zu Werken, Welten, Medienressourcen und Produktveröffentlichungen bleibt unverändert. Plug-ins umgehen die Abläufe zur Archivierung von Welten, zur Zielausrichtung von Produkten und zur Produktausführung nicht.

| Bereich | Änderungen und Auswirkungen im Entwicklungszweig |
| --- | --- |
| Datenbank und Sicherungen | 5 neue Tabellen für Plugins. Datenbankversion: 10 → 11; Sicherungsversion: 14 → 15. In der Datenbank werden nur Tabellen hinzugefügt. Für vollständige Sicherungen der Version 14 gibt es einen festgelegten Konvertierungsweg. Daraus lässt sich keine Kompatibilität für beschädigte Sicherungen oder andere ältere Formate ableiten. |
| Plugin-Infrastruktur | SDK, Laden von Paketen, Validierung von Deklarationen, Abhängigkeitsverwaltung, Versionsfixierung, Migration und Wiederherstellung. Plugin-eigene Daten sind nach Werk oder Welt getrennt. |
| Produktoberfläche | Eine standardmäßig ausgeblendete Werkstatt, ein deaktivierbarer Zugang zu Erweiterungen, erste Ablösungen für Verlauf und Storyfortschritt sowie ein gemeinsamer Arbeitsbereich für Autorenprodukte. |
| KI und Daten-Governance | Drei Register werden weiterverwendet: Kontext, beschreibbare Felder und Tabellenlebenszyklus. Die KI erstellt zuerst Vorschläge, die erst nach Bestätigung durch den Autor geschrieben werden. Für die Ausführung werden die vorhandenen Harness-Einträge weiterverwendet. |
| Welten und Produktveröffentlichungen | Die Semantik von Plugins wird nach Bestätigung durch den Autor in Welteinträge übernommen; spätere Änderungen werden nicht automatisch synchronisiert. Pen-&-Paper-Regeln werden über die bestehende RulePack-Schnittstelle zusammen mit der Produktversion eingefroren. Ältere Veröffentlichungen und Sitzungen behalten ihre ursprüngliche Version. |
| Externe Funktionen | MCP-Client, Abfrage und Abbruch von Aufgaben sowie eine optionale lokale stdio-Brücke. Es kommen keine Konten, Zahlungen oder Online-Dienste zum Schreiben hinzu. |

## <span id="data-retention-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="datenaufbewahrung-und-wiederherstellung" class="project-doc-anchor" aria-hidden="true"></span>Datenaufbewahrung und Wiederherstellung {#数据保留与恢复}

Beim Deaktivieren oder Deinstallieren eines Plugins bleiben die kreativen Daten erhalten. Sicherungen eines Werks enthalten Konfiguration, Daten, Verträge und Vorgangsprotokolle, aber **keine ausführbaren Installationspakete**. Nach dem Import sind Plugins standardmäßig deaktiviert und werden erst nach erneuter Installation der passenden Version und nach Bestätigung ausgeführt. Frühere KI-Vorschläge, Änderungen des Autors und Werkzeugergebnisse bleiben als schreibgeschützte Einträge erhalten. Schreibrechte für das ursprüngliche Werk und die Kontrolle über externe Aufgaben werden nicht automatisch wiederhergestellt.

Zur Installationsidentität gehören die genaue Version und der SHA-256-Hash. Abhängigkeiten sind auf feste Versionen festgelegt. Inhalte mit abweichenden Bytes dürfen eine Installation derselben Version nicht überschreiben. Bei der Migration wird in eine neue Datengeneration geschrieben. Erst nach erfolgreicher Prüfung wird auf sie umgeschaltet. Schlägt die Prüfung fehl, bleiben die alten Daten erhalten. Auch bei der Wiederherstellung bleiben neuere Änderungen erhalten, statt durch einen älteren Stand überschrieben zu werden. Fehlt ein Plugin, bleiben das Werk und seine Daten erhalten. Die pluginspezifischen Interaktionen können jedoch nur mit dem jeweiligen Plugin wiederhergestellt werden.

Beim sicheren Start wird das Laden von Plugins vor der Ausführung übersprungen. Wähle dazu in der Werkstatt „Abgesicherter Modus“ oder füge `?safe-plugins=1` zur App-URL hinzu und deaktiviere anschließend das fehlerhafte Plugin. Eine bereits laufende Endlosschleife im Hauptthread lässt sich damit nicht beenden.

## <span id="current-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="aktuelle-einschrankungen" class="project-doc-anchor" aria-hidden="true"></span>Aktuelle Einschränkungen {#当前限制}

- Native Oberflächen-Plug-ins werden mit demselben Ursprung wie die Hostanwendung ausgeführt und gelten als vertrauenswürdiger Code. Deklarierte Fähigkeiten sind ein Schnittstellenvertrag, **keine Sicherheits-Sandbox zum Schutz vor bösartigem Code**. Installiere nur Plug-ins aus vertrauenswürdigen Quellen.
- Das SDK ist noch eine Entwicklervorschau. Langfristige Kompatibilität über Hauptversionen hinweg ist noch nicht zugesagt. Ein universeller Arbeitsbereich bedeutet nicht, dass das Innenleben aller Fachmodule bereits ausgetauscht werden kann.
- Diese Version enthält keine MCP Apps, kein sampling, keine roots, kein Standardprotokoll für Worker-Plug-ins, keine automatischen Hintergrundupdates, keine Onlinekonten, keine Zahlungen, keine Bewertungen und keine Uploads auf einen Server.
- Die Regressionstests für KI und HTTP verwenden wiederholbare Simulationen und haben keine kostenpflichtigen Modelle des Autors aufgerufen. Bestandene Tests garantieren weder die Qualität realer Modelle noch die Verfügbarkeit externer Dienste.
- Die Dauerhaftigkeit des Langzeitgedächtnisses, die Leistung auf verschiedenen Geräten und die Bereitstellung unter Windows und Linux müssen noch überprüft werden.

## <span id="validation-and-evidence-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="prufergebnisse-und-grenzen-der-nachweislage" class="project-doc-anchor" aria-hidden="true"></span>Prüfergebnisse und Grenzen der Nachweislage {#验证结果与证据边界}

Im Folgenden stehen die im Übergabebericht und den zugehörigen Protokollen festgehaltenen **lokalen Ergebnisse für den Entwicklungs-Commit `53c276f3`**. Die Plugin-Tests wurden für diese Änderung an der Wissensdatenbank nicht erneut ausgeführt. Die Ergebnisse ersetzen nicht die abschließende Abnahme des PR in der Remote-Umgebung.

| Prüfung | Erfasste Ergebnisse |
| --- | --- |
| Vollständige lokale CI | 784 Testdateien und 4.252 Tests bestanden; auch die Prüfungen von Architektur, Registry, Dokumentation, Typen, Build und Größe waren erfolgreich. |
| Vollständige Browser-Regressionstests | 230 bestanden, 2 übersprungen; die Testfälle für CSP und Offline-PWA wurden separat im Produktionsbuild bestanden. |
| Abnahme des Produktionsplugins für den letzten Commit | 14 bestanden, 1 übersprungen; diese ausschließlich für die Entwicklung vorgesehene Produkt-Testfixture wurde mit der vollständigen Testsuite in der Entwicklungsumgebung geprüft. |
| Entwicklungs- und Datenabläufe | SDK-Erstellung, -Prüfung und -Paketierung sowie Zurückweisung von Importen außerhalb des zulässigen Bereichs; Regressionstests decken Plugin-Kombination, Wiederherstellung, Importisolation und Versionsmigration ab. |
| Externe Funktionen | KI und HTTP wurden simuliert; ein lokaler stdio-Unterprozess wurde unter macOS praktisch geprüft. |

Die Leistungswerte sind Stichproben von einem einzigen Entwicklungsrechner: abwechselnde Kaltstarts mit 2 Aufwärm- und 12 Messreihen. Ohne Plugins stieg die mediane Zeit bis zur DOM-Bereitschaft der Startseite von 463,7 auf 470,6 ms (+1,49 %), die Zeit bis zur ersten Inhaltsdarstellung von 176 auf 184 ms (+4,55 %); die Werkstatt-Laufzeitumgebung wurde bei deaktivierten Plugins nicht geladen. Mit der Standardkombination von Plugins umfasste die Stichprobe zur Fließtexteingabe 59 Ereignisse. Das 95. Perzentil der Antwortzeit lag bei etwa 16,3 ms; im Hauptthread wurde keine Aufgabe über 50 ms beobachtet. Daraus lässt sich keine Leistungsgarantie für alle Geräte ableiten.

Als Nächstes werden Installation, Nutzung, Deaktivierung, Upgrade und Wiederherstellung anhand unabhängiger Praxiserfahrungen geprüft. Auf Basis der Rückmeldungen werden anschließend die Werkstatt, die Schnittstellen der Fachmodule, der Dauerbetrieb und die plattformübergreifende Prüfung verbessert sowie die Kompatibilitätsrichtlinien präzisiert. Maßgeblich für den Stand der Zusammenführung mit dem Hauptzweig und der Veröffentlichung bleiben die PRs und die Deployment-Ergebnisse.

## <span id="pinned-references" class="project-doc-anchor" aria-hidden="true"></span><span id="materialien-mit-festgeschriebener-version" class="project-doc-anchor" aria-hidden="true"></span>Materialien mit festgeschriebener Version {#固定版本资料}

- [PR #113: Code und aktueller Prüfstatus](https://github.com/yuanbw2025/storyforge/pull/113)
- [Auslieferungs-Commit 53c276f3](https://github.com/yuanbw2025/storyforge/commit/53c276f350e66e58a9e83fc3a3f7b4826b5632d7)
- [Leitfaden zur Plugin-Entwicklung](https://github.com/yuanbw2025/storyforge/blob/53c276f350e66e58a9e83fc3a3f7b4826b5632d7/docs/guides/PLUGIN-DEVELOPMENT.md)
- [Plugins und Werkstatt: Fahrplan für Phase 1](https://github.com/yuanbw2025/storyforge/blob/53c276f350e66e58a9e83fc3a3f7b4826b5632d7/docs/roadmap/PLUGIN-WORKSHOP-V1.md)

Weiterlesen: [Noch nicht zusammengeführte Entwicklungsnotizen](/de/updates/development-status) · [Änderungsprotokoll](/de/updates/changelog) · [Sicherung und Wiederherstellung](/de/guides/backup-restore).
