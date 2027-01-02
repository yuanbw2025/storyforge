<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="storyforge-mit-einem-lokalen-agenten-verbinden-und-bedienen" class="project-doc-anchor" aria-hidden="true"></span>StoryForge mit einem lokalen Agenten verbinden und bedienen {#用本地agent连接并操作storyforge}

In dieser Anleitung erfährst du, wie Codex, eine IDE oder ein anderer MCP-Client dein bereits geöffnetes StoryForge-Fenster bedienen kann. Beginne mit einer reinen Leseabfrage. Erteile dann schrittweise Berechtigungen zum Bearbeiten, Generieren, Importieren und Exportieren. Wenn du StoryForge aus dem Quellcode startest, muss dieser [#991](https://github.com/yuanbw2025/storyforge/pull/991) und [#994](https://github.com/yuanbw2025/storyforge/pull/994) enthalten. Welche Funktionen die jeweiligen Installationspakete unterstützen, steht unter [Versionskompatibilität](/de/updates/compatibility).

## <span id="vorbereitungen" class="project-doc-anchor" aria-hidden="true"></span>Vorbereitungen {#开始前准备}

1. Starte StoryForge auf deinem Computer wie in der [Installationsanleitung](/de/getting-started/install) beschrieben. Behalte die bisherige Browseradresse und das Datenverzeichnis bei. Haben sich die Abhängigkeiten im Quellcode geändert, führe erst `npm ci` und dann `npm run dev` aus.
2. Speichere deine Änderungen und exportiere eine [vollständige Sicherung](/de/guides/backup-restore). Lege zum Ausprobieren ein eigenes Testwerk an.
3. Richte auf demselben Computer einen MCP-fähigen Client ein. Er erfasst dein Ziel und ruft die Werkzeuge auf. Deine Werke bleiben im ursprünglichen StoryForge-Arbeitsbereich gespeichert. Für die Erstellung von Inhalten mit KI wird weiterhin die in StoryForge konfigurierte Modellverbindung verwendet.
4. Öffne „Allgemeine Einstellungen → StoryForge MCP“. In den Einstellungen der Startseite kannst du das Auflisten der Werke, das Erstellen und Importieren sowie die Verwaltung lokaler Einstellungen erlauben. Um ein vorhandenes Werk zu lesen oder zu bearbeiten, wechsle zuerst in dessen Arbeitsbereich und öffne dort die allgemeinen Einstellungen.

![Einstellungen in der App. Wähle zuerst die für diese Sitzung benötigten Berechtigungen aus.](/images/tutorials/de/mcp/authorization.png)

Die Screenshots zeigen die StoryForge-Berechtigungen in einem isolierten Browser. Es wurden keine Verbindungen hergestellt, keine Modelle aufgerufen und keine Autorendaten verwendet.

## <span id="bei-der-ersten-verbindung-die-werke-auflisten" class="project-doc-anchor" aria-hidden="true"></span>Bei der ersten Verbindung die Werke auflisten {#第一次连接-先列出作品}

1. Klicke auf **Zugriff auf die lokale Werkliste erlauben**. Die Oberfläche zeigt die erteilte Berechtigung, Schaltflächen zum Kopieren der Konfiguration und „Verbindung widerrufen“ an.
2. Wähle die Schaltfläche für deinen Client.

| Client | Konfiguration kopieren und einfügen |
| --- | --- |
| Codex | Klicke auf „Codex-Konfiguration kopieren“ und ergänze deine Datei `~/.codex/config.toml` um den erzeugten Eintrag. Behalte die vorhandenen Einträge bei. Das aktuelle Format findest du in der [offiziellen MCP-Dokumentation zu Codex](https://developers.openai.com/codex/mcp/). |
| MCP-Verbindung im VS Code-Editor | Klicke auf „VS Code-Konfiguration kopieren“, öffne über die Befehlspalette `MCP: Open User Configuration` und ergänze diese Benutzerkonfiguration um den Eintrag. Siehe [Konfigurationsanleitung](https://code.visualstudio.com/docs/agents/reference/mcp-configuration). |
| Copilot Global | Wähle „Copilot Global-Konfiguration kopieren“ und füge den Eintrag in deiner persönlichen Copilot-Datei `mcp-config.json` unter `mcpServers.storyforge` ein. Die Benutzerkonfiguration `mcp.json` des Editors ist davon getrennt. |
| Andere lokale MCP-Clients | Wähle „MCP-JSON kopieren“ und speichere den erzeugten stdio-Befehl, seine Argumente und die Umgebungsvariablen im Format der Benutzerkonfiguration deines Clients. |

3. Die Konfiguration enthält lokale Zugangsdaten. Speichere sie nur in den Benutzereinstellungen deines Clients. Sie gehört weder in ein Git-Repository noch in öffentliche Rückmeldungen oder Screenshots. Ersetze die lokal erzeugten Adressen, Pfade und Zugangsdaten nicht durch die einer anderen Person.
4. Lade die Verbindung nach den Anweisungen deines Clients neu. In der Codex CLI zeigt `codex mcp list` die registrierten Server an. Mit `/mcp` prüfst du in der Terminalsitzung den Verbindungsstatus. **Führe die folgende Abfrage auch dann aus, wenn der Client den Server bereits auflistet.**
5. Lass das StoryForge-Fenster offen, in dem du den Zugriff erlaubt hast, und sende dem Agenten die folgende Anfrage.

> Liste über StoryForge MCP die lokalen Werke auf, für die ich den Zugriff erlaubt habe. Nenne jeweils Name, Typ und Kennung. Lies vorerst keinen Werktext, erstelle, ändere oder lösche nichts und rufe kein Modell auf.

6. Vergleiche die Ergebnisse mit deiner StoryForge-Bibliothek. Unterscheide gleichnamige Werke anhand der Kennung. Eine erfolgreiche Abfrage der Werkliste erteilt noch keine Berechtigung zum Lesen oder Bearbeiten der Texte.

## <span id="ein-bestimmtes-werk-offnen-und-zugriff-erlauben" class="project-doc-anchor" aria-hidden="true"></span>Ein bestimmtes Werk öffnen und Zugriff erlauben {#进入具体作品并授权}

Öffne den gewünschten Arbeitsbereich und wähle in seinen Einstellungen die passenden Berechtigungen aus. Verwende nach einem Wechsel die neu erzeugte Clientkonfiguration. Aus den früheren Berechtigungen lassen sich die aktuellen Zugriffsrechte nicht ableiten.

| Vorhaben | Berechtigung und anschließende Prüfung |
| --- | --- |
| Vorhandene Werke, Kapitel oder Weltdaten ansehen | „Lesen im aktuellen Arbeitsbereich erlauben“. Für die Freigabe einzelner Originaltexte, Prompts, unveränderter Modellantworten oder Anhänge kann bei jeder Anfrage eine Bestätigung im Fenster erforderlich sein. |
| Bearbeiten, generieren, überarbeiten oder Vorschläge übernehmen | „Aktionen im aktuellen Arbeitsbereich erlauben“. Prüfe bei jeder Anfrage im Bestätigungsdialog der App das Ziel, den ursprünglichen Wert, den Vorschlag und den Revisionsstand. |
| Aus einem Original oder einer Sicherung eine Kopie erstellen | „Import in einen neuen Arbeitsbereich erlauben“. Als Autor wählst du in StoryForge die Datei oder den Ordner aus und prüfst die Vorschau. |
| Einen Arbeitsbereich erstellen | „Erstellen eines neuen Arbeitsbereichs erlauben“. Prüfe vor der Bestätigung das Produkt, den Namen und die Quelle. |
| Einen Arbeitsbereich oder darin enthaltene Werke löschen | Wähle gesondert „Löschen des aktuellen Arbeitsbereichs oder darin enthaltener Werke erlauben“. Prüfe in der Vorschau, was gelöscht wird, und bewahre eine Sicherung auf. |
| Einstellungen zu Modell, Darstellung, Prompts, Werkstatt, Konto, Community oder Nutzung ändern | Wähle auf der jeweiligen Seite die passende lokale Berechtigung. Der Lesezugriff auf das Projekt gewährt keinen Zugriff auf diese Einstellungen. |

Du kannst an deinen eigenen Romanen, Kurzgeschichten, Knotenprojekten, eigenständigen Welten, Drehbüchern, Comics, animierten Comics und interaktiven Werken arbeiten. Die mit der Software installierten fertigen Werke sind anhand ihrer reservierten Arbeitsbereichskennungen ausgeschlossen. Für eigene Werke derselben Art gilt weiterhin der übliche Ablauf des jeweiligen Produkts. Die Übergabe einer Welt, die Produktion, die Bestätigung einzelner Bilder und die Veröffentlichung behalten jeweils ihre eigenen Herkunftsnachweise, Berechtigungen und Qualitätsprüfungen.

## <span id="ein-kapitel-und-seinen-text-mit-lesezugriff-abrufen" class="project-doc-anchor" aria-hidden="true"></span>Ein Kapitel und seinen Text mit Lesezugriff abrufen {#一次只读操作-查某章与正文}

1. Öffne deine lange Erzählung und rufe die Einstellungen des Arbeitsbereichs auf. Erteile Lesezugriff und aktualisiere die Clientkonfiguration.
2. Lass den Agenten die Werk-ID und die Kapitelliste ermitteln. Gib dann das gewünschte Kapitel genau an. Bei gleichen Titeln oder mehreren Zweigen reichen Angaben wie „das erste Werk“ oder „das neueste Kapitel“ nicht aus.
3. Wenn du den Kapiteltext oder die ursprüngliche Modellantwort anforderst, prüfe im Bestätigungsfenster von StoryForge, welche Originale in welchem Umfang freigegeben werden. Du kannst die Freigabe ablehnen.
4. Prüfe Anfang und Ende des vom Agenten gelesenen Textes sowie die ID und Version des Kapitels. Liefert das Werkzeug nur eine Zusammenfassung, einen Status oder einen zeitlich begrenzt verfügbaren Anhang, folge seinen Hinweisen zum weiteren Abruf. Gehe in diesem Fall noch nicht davon aus, dass der Originaltext vollständig vorliegt.

Beispiel

> Lies das Kapitel „Nachtfahrt“ in dem Werk, für das ich dir Zugriff erteilt habe. Prüfe zuerst die Werk- und Kapitel-ID. Bitte mich dann in StoryForge um Bestätigung, bevor der Text freigegeben wird. Analysiere nur den zeitlichen Ablauf in diesem Kapitel. Liste die Probleme mit den jeweiligen Originalsätzen auf. Schreibe nichts um, übernimm keine Vorschläge und erstelle keine neuen Aufgaben.

## <span id="vorschlage-erstellen-bearbeiten-ubernehmen-und-das-gespeicherte-ergebnis-prufen" class="project-doc-anchor" aria-hidden="true"></span>Vorschläge erstellen, bearbeiten, übernehmen und das gespeicherte Ergebnis prüfen {#一次创作操作-候选、修改、采纳和读回}

1. Wähle im gewünschten Arbeitsbereich „Aktionen im aktuellen Arbeitsbereich zulassen“ und verwende die zugehörige Konfiguration.
2. Nenne dem Agenten dein konkretes Ziel, die Materialien und die Vorgaben. Eine mögliche Anweisung lautet „Entwirf zwei mögliche Motive für diese Figur. Zeige sie mir zunächst als Vorschläge, ohne das Figurenprofil zu ändern.“
3. Wenn StoryForge um Bestätigung bittet, prüfe vor dem Start das Werk, die Auswahl von Welt oder Kapitel, die Modellverbindung und die vorgesehenen Aktionen. Modellaufrufe können Kosten verursachen. Das Öffnen, Anzeigen oder Auswählen einer Verbindung startet keine Generierung.
4. Warte auf das Ergebnis der Aufgabe in StoryForge. Die ursprüngliche Modellantwort, der Vorschlag, die Überarbeitung und die verbindliche Werkfassung sind unterschiedliche Bearbeitungsstände. Bestätige die Freigabe der ursprünglichen Antwort bei Bedarf gesondert.
5. Prüfe und bearbeite den Vorschlag im Fenster. Entscheide ausdrücklich, ob du ihn übernimmst oder ablehnst. Ist der Vorschlag veraltet oder stehen die Quellen im Konflikt, prüfe zuerst die Versionen und überschreibe keine neueren Inhalte.
6. Lass den Agenten das Ergebnis mit der ursprünglichen Vorgangs-ID abrufen. Öffne den gespeicherten Inhalt erneut auf der Werkseite und prüfe, ob genau die von dir freigegebene Überarbeitung übernommen wurde.

Beispiel

> Erarbeite zwei Vorschläge für die Motivation der aktuellen Figur. Verwende das vorhandene Modell und die Materialien in StoryForge. Zeige mir zuerst die Vorschläge und warte, bis ich sie bearbeitet und bestätigt habe. Übernimm nichts direkt. Notiere zum Schluss die Vorgangs-ID und rufe die Felder des Figurenprofils erneut ab, deren Werte ich übernommen habe.

## <span id="ubernahme-bei-noch-laufender-kapitelnachbereitung-prufen" class="project-doc-anchor" aria-hidden="true"></span>Übernahme bei noch laufender Kapitelnachbereitung prüfen {#章后整理还显示运行中-怎样核对是否已采纳}

Lassen Sie den Agenten die `operationId` der Übernahme aufbewahren und im ursprünglichen Arbeitsbereich `storyforge_operation_get` aufrufen. Endet der Vorgang während der Abfrage, kann zunächst noch `running` erscheinen. Fragen Sie später mit derselben ID erneut ab und prüfen Sie das Ergebnis im Kapitel. Bleibt es unklar, bewahren Sie Beleg und Fehlermeldung auf und fordern Sie die Übernahme nicht erneut an.

## <span id="altere-sicherungen-vom-agenten-seitenweise-abrufen-lassen" class="project-doc-anchor" aria-hidden="true"></span>Ältere Sicherungen vom Agenten seitenweise abrufen lassen {#请-agent-逐页查找旧快照}

Für ältere Sicherungen ruft der Agent mit `storyforge_project_snapshot_list` bis zu 25 Einträge ab. Nutzen Sie `nextBeforeSnapshotId` beim nächsten Aufruf als `beforeSnapshotId`, bis Sie den Eintrag finden oder `null` erhalten. Prüfen Sie vor der [Wiederherstellung](/de/guides/backup-restore) Bezeichnung und Uhrzeit.

## <span id="abbruch-von-aufnahme-oder-vorlesen-prufen" class="project-doc-anchor" aria-hidden="true"></span>Abbruch von Aufnahme oder Vorlesen prüfen {#怎样确认录音或朗读已经取消}

Lassen Sie den Agenten die Vorgangs-ID aufbewahren. Brechen Sie damit die ursprüngliche Anfrage für eine Aufnahme im Figurenchat oder das Vorlesen des Romans ab. Das geht bereits beim Start des Geräts. Prüfen Sie, ob der Beleg für diese ID `cancelled` anzeigt. Haben sich Arbeitsbereich oder Berechtigung geändert, prüfen Sie die Wiedergabe oder Aufnahme im ursprünglichen Fenster, bevor Sie einen neuen Auftrag senden.

## <span id="offene-anfragen-nach-einem-sprachwechsel-prufen" class="project-doc-anchor" aria-hidden="true"></span>Offene Anfragen nach einem Sprachwechsel prüfen {#切换语言后-怎样核对待确认的请求}

Hinweise zu Kopplung, Trennung und Kopieren der Konfiguration folgen der Sprache der Oberfläche. Eingegebene Kopplungsdaten und Manuskript bleiben unverändert. Prüfe im selben Dialog das Werk, die Aktion und den vorgeschlagenen Text. Lass den Agenten die Anfrage nicht noch einmal senden, nur um den Hinweis zu übersetzen.

- **Sprache über den Agenten ändern**. Prüfe die Berechtigung für die Darstellung. Entziehst du den Zugriff oder änderst du Einstellungen während des Ladens, kann die Anfrage ungültig werden. Lass den Agenten die aktuellen Einstellungen lesen und nur bei Bedarf eine neue Änderung anfordern.
- **Knoten ausführen**. Prüfe Werk, Graph und Ausführungsumfang. Stimmt der Plan beim Start nicht überein, sieh dir den ursprünglichen Vorgang und die Vorschau des aktuellen Graphen an. Starte nicht pauschal den gesamten Graphen neu.
- **Text übernehmen**. Prüfe Kapitel und letzte Fassung des Vorschlags. Klicke auf „Vorschlag übernehmen“. Hast du den Zugriff entzogen oder fehlt die Bestätigung, rufe den Beleg mit der ursprünglichen Vorgangs-ID ab und öffne das Kapitel erneut. Ein sichtbarer Vorschlag allein belegt keine Speicherung.

## <span id="aufgaben-in-den-jeweiligen-ablaufen-von-storyforge-fortsetzen" class="project-doc-anchor" aria-hidden="true"></span>Aufgaben in den jeweiligen Abläufen von StoryForge fortsetzen {#各类任务怎样接回原生流程}

| Aufgabe | Ablauf und ausführliche Anleitungen |
| --- | --- |
| Lange Erzählung, Knoten und Werkzeuge für den Kapitelabschluss | Werk, Band oder Kapitel auswählen → Inhalt vorbereiten oder bearbeiten → Originalantwort oder Vorschlag prüfen → Vorschlag übernehmen → Kapiteltext und Ergebnisse der Nachbearbeitung erneut abrufen. Siehe [Lange Erzählung](/de/features/longform/), [Knoten](/de/features/nodes) und [Werkzeuge für den Kapitelabschluss](/de/guides/longform-tools) |
| Text ersetzen und Entitäten umbenennen | Treffer und Auswirkungen in der Vorschau prüfen → Ausgangswerte und Ziele abgleichen → nach der Bestätigung einen Schnappschuss speichern und Änderungen anwenden → Verlauf prüfen oder Änderungen unter den zulässigen Bedingungen rückgängig machen. Rufe den Beleg ab und vermeide wiederholtes Senden |
| Eigenständige Welten, Materialien und Karten | Welt oder Gruppe auswählen → Quellen prüfen → Inhalte bearbeiten oder Vorschläge übernehmen → speichern → Karte oder Version erneut abrufen. Wähle Bildverbesserung und Modellverbindung getrennt aus. Siehe [Welten-Engine](/de/features/world-engine) und [Karten](/de/features/longform/worlds-maps) |
| Kurze Erzählungen, Drehbücher, Comics und animierte Comics | Quellen festschreiben → im jeweiligen Produkt Inhalte erstellen → Ergebnis prüfen → Übernahme oder Veröffentlichung ausdrücklich bestätigen. Beachte die [Produktanleitungen](/de/features/), sichere die Nutzungsrechte an den Medien und bestätige jedes Bild einzeln |
| Selbst erstellte Pen-&-Paper-Rollenspiele, Chats, Kleinstädte, AVG und Textspiele | Archivierte Welt oder Werk auswählen → Konfiguration oder Plan festlegen → Produktion ausdrücklich starten → Vorschau prüfen → veröffentlichen oder speichern. Bestätige bei einem Pen-&-Paper-Rollenspiel die Freischaltung der Produktion, die Weltwahl, den Plan und den Produktionsstart jeweils einzeln. Siehe [Interaktive Anleitungen](/de/guides/tutorials) |
| Export, Werkstatt und Community | Prüfe zuerst den Umfang und die Vorschau in StoryForge. Bestätige dann den Export, die Installation oder die Einreichung. Bei Community-Beiträgen muss der Autor außerdem die Rechte und die Einreichung zur Prüfung persönlich bestätigen |

## <span id="originale-importieren-und-vollstandige-sicherungen-wiederherstellen" class="project-doc-anchor" aria-hidden="true"></span>Originale importieren und vollständige Sicherungen wiederherstellen {#原件导入与整份备份恢复}

- **Originaltext in eine lange Erzählung umwandeln** — Import erlauben → der Agent fordert das Original oder das Einfügen des Textes an → Datei in StoryForge auswählen und Kapitelaufteilung prüfen → neuen Arbeitsbereich bestätigen → erstes und letztes Kapitel prüfen. Für die Extraktion von Referenzen, die Prüfung vorgeschlagener Einträge und deren endgültige Übernahme folge der [Importanleitung](/de/guides/import).
- **Originaltext als Drehbuch oder Comic adaptieren** — Erstellen erlauben → der Agent fordert eine Adaption des Originalwerks an → Text bereitstellen oder in der App eine Datei im Format TXT, Markdown, DOCX oder PDF auswählen → Quelle und Ziel prüfen → bestätigen. Wenn das Original gespeichert wurde und die Adaption abbricht, setze den ursprünglichen Vorgang mit der zurückgegebenen `resumeOperationId` fort. Wurde das Original geändert, prüfe die Quelle erneut.
- **Mehrere vollständige JSON-Sicherungen wiederherstellen** — Import erlauben → `storyforge_project_import_backup_folder` anfordern → der Autor wählt das Verzeichnis aus und markiert die Dateien → Vorschau prüfen → jede Sicherung in einem eigenen Arbeitsbereich wiederherstellen. Bewahre bei einer Unterbrechung die `recoverOperationId` auf und wähle die verbleibenden Dateien mit unverändertem Inhalt erneut aus. Importiere bereits wiederhergestellte Kopien kein zweites Mal.
- **Arbeitsbereichspaket oder lokaler Ordner** — Wähle in StoryForge die vom Werkzeug angegebene Wiederherstellungsoption. Prüfe anschließend die Identität des ursprünglichen Arbeitsbereichs und die Zuordnung zum Verzeichnis. Reiner Text, vollständige Sicherungen und Arbeitsbereichspakete sind unterschiedliche Formate. Siehe [Sicherung und Wiederherstellung](/de/guides/backup-restore).

## <span id="wie-lange-die-verbindung-gilt-und-wie-du-sie-beendest" class="project-doc-anchor" aria-hidden="true"></span>Wie lange die Verbindung gilt und wie du sie beendest {#连接多久有效-怎样停止}

In Versionen mit #994 gibt es keine feste Begrenzung auf eine Stunde, solange das Fenster, in dem du den Zugriff erlaubt hast, online bleibt. **Der Zugriff endet, wenn du dieses Fenster schließt, die Verbindung zu ihm abbricht, du auf „Verbindung widerrufen“ klickst oder das Konto wechselst.** Wiederholte Clientanfragen können ein getrenntes Fenster nicht ersetzen. Gibt ein älterer Dienst eine konkrete Ablaufzeit zurück, gilt diese weiterhin.

Speichere am Ende der Zusammenarbeit zuerst dein Werk, notiere die benötigten Vorgangs-IDs und klicke dann auf „Verbindung widerrufen“. Erteile nach dem erneuten Öffnen der App die Berechtigungen neu und aktualisiere die Clientkonfiguration. Einmalige Kopplungscodes und OAuth für Fernzugriffe haben jeweils eigene Gültigkeitsfristen. Änderungen an der Fensterfreigabe heben diese Regeln nicht auf.

## <span id="kopplung-uber-ein-anderes-gerat-oder-eine-webseite" class="project-doc-anchor" aria-hidden="true"></span>Kopplung über ein anderes Gerät oder eine Webseite {#另一台设备或网页配对}

Die lokale stdio-Konfiguration ist für Verbindungen auf demselben Computer vorgesehen. Wenn die Seite Kopplungsdaten anfordert, halte einen eingerichteten Vermittlungsdienst und die passenden Kopplungsdaten bereit. Verwende die lokale Adresse nicht als öffentlich erreichbaren Dienst. Für die Verbindung von einem anderen Gerät brauchst du die Freigabe im ursprünglichen Fenster auf dem Gerät mit den Daten, einen MCP-Dienst über HTTPS und die passende OAuth-Identität. Die für die Wartung zuständige Person konfiguriert die Bereitstellung nach der [Anleitung zur Remoteverbindung im Repository](https://github.com/yuanbw2025/storyforge#从另一台设备连接). Wenn du das ursprüngliche Fenster schließt oder den Zugriff widerrufst, endet die Weiterleitung. Schließe zuerst die lokale Leseabfrage ab, bevor du diese Verbindung einrichtest.

## <span id="ein-workflow-experiment-liefert-nur-einen-teil-des-textes" class="project-doc-anchor" aria-hidden="true"></span>Ein Workflow-Experiment liefert nur einen Teil des Textes {#工作流实验只返回了半段文字}

1. Bitten Sie den Agenten um den ursprünglichen Beleg von `storyforge_node_workflow_experiment`. Lautet der Status `needs_verification` und ist `truncated` auf `true` gesetzt, prüfen Sie `finishReason`. Werte wie `length` oder `MAX_TOKENS` zeigen an, dass das Modell die Ausgabegrenze erreicht hat.
2. Falls es einen Anhang gibt, lassen Sie den Agenten das Ende mit `storyforge_attachment_read` lesen. Bei leerer Antwort kann der Anhang fehlen. Ein abgeschnittener Anhang ist als `previousAttachmentId` für den nächsten Schritt ungültig.
3. Prüfen Sie in StoryForge die Modellaktivität und den Verbrauch dieser Anfrage. Grenzen Sie bei Bedarf die Aufgabe für diesen Schritt ein und bestätigen Sie den erneuten Start. Fahren Sie nach einem Beleg mit `completed` nur fort, wenn `nextStepId` einen Wert enthält.

Auch nach einem Sprachwechsel bleibt `Check native model activity before requesting another experiment.` im ursprünglichen Beleg und beim erneuten Abruf auf Englisch. Prüfe zuerst die Modellaktivität. Vergleiche die `operationId` beider Belege, um denselben Vorgang zu erkennen. Wiederhole ihn nicht allein wegen der Sprache.

## <span id="nach-einem-fehler-den-ursprunglichen-vorgang-fortsetzen" class="project-doc-anchor" aria-hidden="true"></span>Nach einem Fehler den ursprünglichen Vorgang fortsetzen {#失败时按原操作恢复}

| Problem | Nächster Schritt |
| --- | --- |
| StoryForge fehlt in der MCP-Liste | Prüfe, ob du das richtige Format für deinen Client kopiert hast, und kontrolliere den Befehlspfad und die Benutzerkonfiguration. Lade die Verbindung nach den Anweisungen des Clients neu. Veröffentliche niemals die vollständige Konfiguration mit den Zugangsdaten. |
| Du kannst Werke auflisten, siehst aber keine Werkzeuge zum Lesen oder Bearbeiten der Texte | Öffne den gewünschten Arbeitsbereich, erlaube Lesezugriff oder Aktionen und aktualisiere die Konfiguration. Prüfe, ob es dein eigenes Werk ist und ob die aktuelle Seite die Aktion unterstützt. |
| Die Bestätigung durch den Autor steht aus | Kehre zum ursprünglichen StoryForge-Fenster zurück. Prüfe die Anfrage und bestätige sie oder lehne sie ab. Der Agent kann die einzelnen Bestätigungen nicht für dich übernehmen. |
| Nach einer Verbindungsunterbrechung des Fensters oder einem Kontowechsel ist der Zugriff abgelaufen | Öffne das richtige Fenster erneut und erteile die Berechtigung neu. Prüfe auch beim Fortsetzen desselben Vorgangs das ursprüngliche Werk und die Berechtigungen. |
| Nach dem Absenden fehlt die Vorgangs-ID | Gib bei `storyforge_operation_find` den ursprünglichen Werkzeugnamen als `toolName` und den ursprünglichen Anfrageschlüssel als `originalRequestKey` an. Prüfe den ursprünglichen Beleg, bevor du über einen erneuten Versuch entscheidest. |
| Ergebnis unbekannt, Import unvollständig oder Generierung unterbrochen | Sichere die Vorgangs-ID und die ursprüngliche Fehlermeldung. Unterscheide zwischen bereits übernommenen Vorgängen, ausstehenden Bestätigungen, bestätigten Fehlern und unbekannten Ergebnissen. Nutze die ursprüngliche Wiederherstellungsfunktion, ohne die Generierung oder den Import erneut zu starten. |
| Konflikt bei Quelle, Revision oder Berechtigungen | Weite den Vorgang nicht aus. Prüfe das aktuelle Werk und den ursprünglichen Vorschlag. Bewahre die Originale auf, lösche keine Daten und ändere Hashwerte nicht von Hand. |

Gib bei einer Fehlermeldung die Version, die Plattform, die Reihenfolge der Schritte und den um sensible Daten bereinigten Fehlertext an. Füge keine vollständigen Manuskripte, Modellschlüssel oder MCP-Zugangsdaten bei. Siehe [Fehler melden](/de/feedback/bug).
