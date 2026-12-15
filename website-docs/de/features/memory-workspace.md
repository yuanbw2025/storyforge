<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="local-memory-workspace" class="project-doc-anchor" aria-hidden="true"></span><span id="arbeitsbereich-fur-das-lokale-gedachtnis" class="project-doc-anchor" aria-hidden="true"></span>Arbeitsbereich für das lokale Gedächtnis {#本地记忆工作区}

## <span id="dem-agenten-native-projektaktionen-erlauben" class="project-doc-anchor" aria-hidden="true"></span>Dem Agenten native Projektaktionen erlauben {#让agent使用原生项目操作}

Erteilen Sie für das Lesen von Kapiteln, die native Bearbeitung, die Verarbeitung von Vorschlägen oder die Wiederherstellung aus einem Ordner die entsprechenden Rechte für den aktuellen Arbeitsbereich gemäß der [MCP-Anleitung](/de/guides/local-agent-mcp). Das geöffnete StoryForge-Fenster führt die Aktionen aus. Um synchronisierte Markdown-Dateien direkt zu ändern, folgen Sie dem unten beschriebenen Dateiablauf. Lassen Sie die beiden Verfahren nicht gleichzeitig dasselbe Kapitel überschreiben und prüfen Sie anschließend das gespeicherte Ergebnis.

## <span id="a-safe-external-edit-example" class="project-doc-anchor" aria-hidden="true"></span><span id="beispiel-fur-eine-sichere-externe-anderung" class="project-doc-anchor" aria-hidden="true"></span>Beispiel für eine sichere externe Änderung {#一次安全的外部修改示例}

Bevor du einen lokalen Agenten bittest, dir bei der Überarbeitung eines Kapitels zu helfen, exportiere eine vollständige Sicherung, führe „Gedächtnis und lokale Dateien prüfen“ einmal aus und vergewissere dich, dass die Projektinhalte in das ausgewählte Verzeichnis geschrieben wurden. Lass den Agenten **nur die Markdown-Dateien der Kapitel dieses Werks bearbeiten**. Dateinamen, Arbeitsbereichsidentität, Manifest und Wiederherstellungsnachweise müssen erhalten bleiben. Lass ihn keine Massenänderungen an `.storyforge`, am Ausführungsprotokoll oder an Hashwerten vornehmen.

Kehre nach der Bearbeitung zur App zurück und prüfe alles erneut. Wenn lokale Änderungen angezeigt werden, öffne den Vergleich und vergewissere dich, dass es sich um das ursprüngliche Kapitel und das richtige Werk handelt. Prüfe danach die vorgeschlagene Fassung und den Plan zu den Auswirkungen, bevor du die Fassung übernimmst. Öffne den Kapiteltext erneut, um ihn zu überprüfen. Wenn dasselbe Kapitel sowohl in der App als auch auf der Festplatte geändert wurde, stehen die beiden Fassungen im Konflikt. Behalte zuerst beide Entwürfe und entscheide dann bewusst, welche Inhalte du übernimmst oder zusammenführst. „Die Datei auf der Festplatte ist neuer“ ist kein Grund, sie mit einem Klick über die andere Fassung zu schreiben.

| Prüfergebnis | Nächster Schritt |
| --- | --- |
| Änderungen nur im Projekt | Änderungen prüfen und dann das Schreiben auf den Datenträger bestätigen |
| Nur lokale Änderungen | Vorschlag und Plan zu den Auswirkungen prüfen, dann den Vorschlag ins Projekt übernehmen |
| Änderungen auf beiden Seiten stehen im Konflikt | Beide Kopien behalten und ausdrücklich entscheiden, wie sie abgeglichen werden oder welche Seite übernommen wird |
| Datei fehlt oder ist beschädigt | Ursprünglichen Ordner und Wiederherstellungsverlauf prüfen; die Löschung nicht zuerst synchronisieren |
| Kein Zugriff auf den Ordner | Zugriff auf den ursprünglichen Ordner erneut gewähren und dann die Unterschiede prüfen |

Eine abgeschlossene Prüfung bedeutet nicht, dass die Synchronisierung abgeschlossen ist. Diese Runde ist erst abgeschlossen, wenn **sich die in dieser Runde festgelegten Inhalte sowohl im Haupttext der Anwendung als auch in der Datei auf dem Datenträger wieder auslesen lassen**.


## <span id="identify-the-changed-side-before-synchronizing" class="project-doc-anchor" aria-hidden="true"></span><span id="vor-dem-synchronisieren-feststellen-auf-welcher-seite-sich-etwas-geandert-hat" class="project-doc-anchor" aria-hidden="true"></span>Vor dem Synchronisieren feststellen, auf welcher Seite sich etwas geändert hat {#同步前先分清哪一边发生变化}

1. Exportieren Sie zunächst eine vollständige Sicherung und verknüpfen Sie dann den lokalen Projektordner. Wählen Sie bei der Berechtigungsanfrage des Browsers das Verzeichnis, das tatsächlich zum aktuellen Werk gehört. Überschreiben Sie es nicht mit dem Ordner eines anderen Werks.

2. Klicke auf „Speicher und lokale Dateien prüfen“. Dabei wird nur geprüft und das Modell nicht automatisch aufgerufen. Sieh dir Projektänderungen, lokale Änderungen, Konflikte zwischen beiden sowie fehlende und beschädigte Elemente getrennt an.

3. Änderungen innerhalb des Projekts werden erst nach Ihrer Bestätigung auf die Festplatte geschrieben. Änderungen an lokalen Dateien werden zunächst als Änderungsvorschläge mit Plänen zu ihren Auswirkungen aufbereitet. Prüfen Sie deren Geltungsbereich, bevor Sie sie ausdrücklich in das Werk übernehmen. Entscheiden Sie bei Konflikten ausdrücklich, welche Seite Vorrang hat.

4. Prüfe nach Abschluss des Vorgangs erneut und öffne das ursprüngliche Werk, um den Inhalt zu überprüfen. Ist die Autorisierung abgelaufen, erneuere sie zuerst. Wurde der Speichervorgang unterbrochen, nutze zuerst die Wiederherstellungsoption. Ändere zur Fehlerbehebung weder die Version noch den Hash manuell und leere auch nicht das Verzeichnis.


## <span id="external-edits-and-interrupted-writes" class="project-doc-anchor" aria-hidden="true"></span><span id="externe-anderungen-und-unterbrochene-schreibvorgange" class="project-doc-anchor" aria-hidden="true"></span>Externe Änderungen und unterbrochene Schreibvorgänge {#外部编辑与中断写入}

In der Datenverwaltung wird der tatsächliche Dateiinhalt überprüft, bevor eine externe Datei geprüft oder übernommen oder das Zurückschreiben bestätigt wird. Eine unveränderte Dateigröße und Änderungszeit bedeuten nicht, dass der Inhalt unverändert ist. Wenn sich die Projektversion durchsetzt, werden zuerst die Originalbytes des Entwurfs auf dem Datenträger erhalten. Danach wird die Projektversion geschrieben und zur Kontrolle erneut eingelesen. Wenn ein anderer Editor die Datei gleichzeitig ändert oder nach einer Unterbrechung ein nicht leerer Teilentwurf zurückbleibt, bleiben die Datei und ihre ursprüngliche Verknüpfung erhalten. Kläre zuerst die Unterschiede, statt ein Überschreiben zu erzwingen. Vorgänge, die das Lesebudget von 64 MiB pro Datei oder 256 MiB pro Durchlauf überschreiten, werden weiterhin ausdrücklich abgelehnt. Grundlage: [#330](https://github.com/yuanbw2025/storyforge/pull/330).


Der Arbeitsbereich für den lokalen Speicher bildet bestimmte Inhalte aus der IndexedDB des Browsers als lesbare Dateien auf der Festplatte des Benutzers ab. Das Abbild lässt sich mit der Quelle abgleichen. Innerhalb der Sicherheitsgrenzen kann der Autor unterstützte Inhalte sowohl im Projekt als auch auf der Festplatte bearbeiten.

## <span id="project-location" class="project-doc-anchor" aria-hidden="true"></span><span id="speicherort-des-projekts" class="project-doc-anchor" aria-hidden="true"></span>Speicherort des Projekts {#项目位置}

- Beim Anlegen eines Projekts kannst du den Speicherort auswählen. Später kannst du unter „Einstellungen → Arbeitsbereich für Projektspeicher“ einen Ordner verknüpfen oder wechseln oder den Zugriff erneut gewähren.
- Durch die Auswahl eines Ordners werden nicht sofort Dateien geschrieben. Der Autor prüft und bestätigt die Synchronisierung selbst.
- Wenn kein Ordner verknüpft ist, kann das Projekt weiterhin in der Browser-Datenbank verwendet werden.

Typisches Verzeichnis:

```text
Mein Roman/
├─ storyforge.workspace.json
├─ worlds/
├─ works/
│  └─ <WORK-CODE>/
│     ├─ chapters/
│     └─ memory/
│        ├─ story-core.yaml
│        └─ creative-rules.yaml
└─ .storyforge/
   ├─ manifest.json
   ├─ recovery/
   ├─ runs/
   ├─ history/
   └─ trash/
```

## <span id="routine-synchronization" class="project-doc-anchor" aria-hidden="true"></span><span id="regelmaßige-synchronisierung" class="project-doc-anchor" aria-hidden="true"></span>Regelmäßige Synchronisierung {#日常同步}

1. Verknüpfen Sie den Projektordner oder erteilen Sie erneut die Zugriffsberechtigung.
2. Klicken Sie auf „Gedächtnis und lokale Dateien prüfen“. Bei der Prüfung werden lediglich Daten lokal gelesen und geparst, Hashwerte berechnet sowie Geltungsbereich und Abhängigkeiten überprüft. Das Modell wird nicht aufgerufen.
3. Prüfen Sie Projektänderungen, lokale Änderungen, Konflikte zwischen beiden Seiten sowie fehlende, zusätzliche oder beschädigte Einträge.
4. Änderungen im Projekt werden erst nach Bestätigung durch den Autor auf die Festplatte geschrieben. Aus lokalen Änderungen werden zunächst Vorschläge und ein Plan zu ihren Auswirkungen erstellt. Anschließend bestätigt der Autor ihre Übernahme.
5. Bei Konflikten muss der Autor ausdrücklich entscheiden, welche Seite maßgeblich ist. Bewahren Sie vor dem Überschreiben oder Löschen Nachweise für die Wiederherstellung auf.

## <span id="editable-and-read-only-scope" class="project-doc-anchor" aria-hidden="true"></span><span id="bearbeitbare-und-schreibgeschutzte-bereiche" class="project-doc-anchor" aria-hidden="true"></span>Bearbeitbare und schreibgeschützte Bereiche {#可编辑与只读范围}

Du kannst derzeit Arbeitsbereiche, Welten, Werke und den Markdown-Text der Kapitel direkt bearbeiten, ebenso wie `story-core.yaml` und `creative-rules.yaml` in jedem Werk. Die Wiederherstellungskapsel enthält unter anderem Laufprotokolle des Ausführungsframeworks, Vorschläge, Autorenentscheidungen, ausdrückliche Annahmen und Prüfnachweise. Risikoreiche Buchungsprotokolle und Belege bleiben darin schreibgeschützt.

## <span id="recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="wiederherstellung" class="project-doc-anchor" aria-hidden="true"></span>Wiederherstellung {#恢复}

- Sind die Browserdaten noch vorhanden, erteilen Sie erneut Zugriff auf das ursprüngliche Verzeichnis. Prüfen Sie vor der Synchronisierung die Unterschiede.
- Ist die Browserdatenbank verloren gegangen, können Sie identity, manifest, die Wiederherstellungskapsel und die Datei-Hashes anhand des Arbeitsbereichs prüfen und anschließend die maßgeblichen Inhalte und Verweise wiederherstellen.
- In Umgebungen ohne Unterstützung für die File System Access API verwenden Sie den Export und Import von Arbeitsbereichspaketen.
- Vor einer größeren Migration oder Löschung empfiehlt sich weiterhin eine vollständige JSON-Sicherung.

## <span id="privacy-and-cost" class="project-doc-anchor" aria-hidden="true"></span><span id="datenschutz-und-kosten" class="project-doc-anchor" aria-hidden="true"></span>Datenschutz und Kosten {#隐私与费用}

Dateiscan, Differenzprüfung, Strukturvalidierung, Planung der Auswirkungen, Hash-Berechnung, Synchronisierung und Wiederherstellung erfolgen vollständig lokal. Dafür sind keine Modellaufrufe erforderlich, daher werden keine KI-Token verbraucht. Der vom Nutzer konfigurierte Modelldienst wird nur aufgerufen, wenn der Autor eigens eine KI-Generierung, das Erlernen des Schreibstils oder eine semantische Prüfung startet.

Cloud-Synchronisierung, Zusammenarbeit mit mehreren Personen, automatische Git-Commits und Hosting auf StoryForge-Servern sind derzeit nicht enthalten.

## <span id="november-25-chapter-diverse-recall-and-source-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-november-kapitelubergreifender-abruf-und-quellenprufung" class="project-doc-anchor" aria-hidden="true"></span>25. November: Kapitelübergreifender Abruf und Quellenprüfung {#_11月25日-跨章召回与来源校验}

Bei langen Erzählungen werden zunächst abwechselnd die besten Textausschnitte aus den Kapiteln mit Treffern ausgewählt. Danach werden die übrigen Plätze mit weiteren Ausschnitten aus diesen Kapiteln gefüllt. So kann ein Kapitel mit vielen Treffern nicht alle Plätze belegen. Bei gleichem tatsächlichem Wert haben spätere Kapitel Vorrang; der Bonus darf keinen tatsächlichen Wertungsunterschied ausgleichen. Inhalte ohne Treffer erscheinen nicht allein aufgrund ihrer zeitlichen Nähe in den Ergebnissen. Die Prüfungen auf aktuelle und zukünftige Kapitel, die Trennung der Welten und abgelaufene Quellen bleiben wirksam. Die Suche wählt nur eine begrenzte Menge an Belegstellen aus; daraus folgt nicht, dass dem Modell jedes Mal der gesamte Originaltext übergeben wird. Grundlage: #600/#601.

## <span id="november-19-automatic-local-retrieval-maintenance" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-november-automatische-wartung-der-lokalen-suche" class="project-doc-anchor" aria-hidden="true"></span>19. November: Automatische Wartung der lokalen Suche {#_11月19日-自动维护本机检索}

Beim Einlesen des Kontexts einer langen Erzählung ergänzt und prüft das System anhand des aktuellen Werks die Stichwortblöcke sowie die Kapitel- und Bandzusammenfassungen. Sie müssen keinen Index von Hand erstellen. Der separate Vektordienst befindet sich in den standardmäßig eingeklappten erweiterten Optionen. Erst wenn Sie ihn aktivieren, werden die aktuelle Anfrage und die ausgewählten früheren Textabschnitte gesendet. Änderungen am Text, an der Quelle oder an den Zugangsdaten machen die alten Vektoren ungültig. Dabei wird weder der Text des Autors automatisch umgeschrieben noch werden fehlende Quellen einer eingefrorenen Welt oder eines Spiellaufs aus dem aktuellen Werk rekonstruiert. Grundlage: [#478](https://github.com/yuanbw2025/storyforge/pull/478).
