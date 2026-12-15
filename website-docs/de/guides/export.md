<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="export-delivery-and-sharing" class="project-doc-anchor" aria-hidden="true"></span><span id="exportieren-ausliefern-und-teilen" class="project-doc-anchor" aria-hidden="true"></span>Exportieren, Ausliefern und Teilen {#导出、交付与分享}

## <span id="choose-the-entry-and-file-for-your-delivery-goal" class="project-doc-anchor" aria-hidden="true"></span><span id="einstieg-und-dateien-nach-dem-gewunschten-lieferergebnis-auswahlen" class="project-doc-anchor" aria-hidden="true"></span>Einstieg und Dateien nach dem gewünschten Lieferergebnis auswählen {#按交付目标选择入口与文件}

| Was ich tun möchte | So geht’s | Nach dem Export prüfen |
| --- | --- | --- |
| Eine lange Erzählung zum Lesen weitergeben | Unter Lange Erzählung → Versionen und Export den Haupttext als Markdown oder TXT auswählen | Reihenfolge der Bände und Kapitel, Anfang und Ende, Absätze und Formatierung |
| Einen gesamten Arbeitsbereich wiederherstellen | Unter Startseite → Daten und Sicherungen den Arbeitsbereich auswählen und das vollständige Projekt als JSON exportieren | Die Datei wurde erfolgreich heruntergeladen; bei der Wiederherstellung entsteht eine unabhängige Kopie |
| Die Endfassung einer kurzen Erzählung teilen | Die kurze Erzählung nach Abschluss der Prüfungen veröffentlichen und die entsprechende Version für den Export auswählen | Versionsnummer, Haupttext, redaktionelle Prüfung und Übergabecheckliste |
| Ein Drehbuch an eine Drehbuchsoftware übergeben | Zuerst eine unveränderliche Drehbuchversion veröffentlichen, dann Fountain, FDX oder den PDF-Druck auswählen | Szenen, Figuren, Dialoge und Seitenumbrüche |
| Einen Comic abliefern | Zuerst zwischen Storyboard und visueller Fassung entscheiden, dann ein für diese Version unterstütztes Format auswählen | Seitenreihenfolge, fehlende Bilder, Dialoge und Schriftarten |
| Einen Motion Comic in einem externen Tool erstellen | Im Tool-Integrationspaket die Prompts für jede Einstellung kopieren und das Referenzmaterial organisieren | Slots, Versionen der Materialien, Dauer sowie Anfangs- und Endzustand |
| Ein interaktives Werk teilen oder probespielen | Auf der Veröffentlichungsseite des jeweiligen Produkts eine Version auswählen, die die Prüfungen bestanden hat | Prüfen, ob ein spielbares Paket oder ein eigenständiger Export tatsächlich unterstützt wird; Spielstände separat prüfen |

Prüfe jedes Mal zuerst das aktuelle Werk und die Versionsauswahl, bevor du auf die Schaltfläche für das Format klickst. Ist die Schaltfläche nicht verfügbar, prüfe, ob etwas fehlt oder die Veröffentlichung noch aussteht. Ändere nicht die Dateiendung einer Sicherung, um sie als spielbares Paket auszugeben. Öffne vor der ersten Übergabe eine Kopie in einem anderen Leseprogramm oder einem zugelassenen Zielwerkzeug, damit du sicher bist, dass andere die erhaltene Datei lesen können.

**Sende deine einzige Sicherung nicht an eine öffentliche Gruppe.** Lesefassung, Veröffentlichungs-JSON, Paket zum Teilen der Welt, Arbeitsbereichspaket und vollständiges JSON haben unterschiedliche Inhalte. Wenn du deine Arbeit wiederherstellen können musst, bewahre zusätzlich eine [vollständige Sicherung](/de/guides/backup-restore) auf.


## <span id="recommended-delivery-sequence" class="project-doc-anchor" aria-hidden="true"></span><span id="empfohlene-lieferreihenfolge" class="project-doc-anchor" aria-hidden="true"></span>Empfohlene Lieferreihenfolge {#推荐交付顺序}

1. Prüfe das aktuell ausgewählte Werk und die Version.
2. Kümmere dich um unbestätigte Vorschläge, fehlende Inhalte und blockierende Probleme.
3. Speichere die benötigten Veröffentlichungsversionen oder Verlaufseinträge.
4. Öffne nach dem Export die Datei und prüfe Anfang, Ende und wichtige Inhalte stichprobenartig.
5. Bewahre eine separate vollständige Sicherung auf.

„Veröffentlichen“ bedeutet in der Regel, eine unveränderliche lokale Version beizubehalten. Das Werk erscheint dadurch nicht automatisch auf einer öffentlichen Website.

Die Veröffentlichungs-JSON einer kurzen Erzählung enthält das eingefrorene Auslieferungsmanifest. Sie ist weder mit der vollständigen Projekt-JSON aus dem Export der Datenverwaltung noch mit dem Arbeitsbereichspaket `.storyforge.json` gleichzusetzen. Informationen zu Dateiformaten, enthaltenen Medien und dazu, wo Sie die Wiederherstellung starten, finden Sie unter [Speichern, Sichern und Wiederherstellen](/de/guides/backup-restore).

## <span id="before-sharing" class="project-doc-anchor" aria-hidden="true"></span><span id="vor-dem-teilen" class="project-doc-anchor" aria-hidden="true"></span>Vor dem Teilen {#分享之前}

Prüfe die Nutzungsrechte für Originaltexte, Bilder, Ton und Referenzmaterial. Eine vollständige Sicherung kann private Entwürfe, Vorschläge und Ausführungsprotokolle enthalten. Dateien, die sich zur Wiederherstellung eignen, sind nicht unbedingt für die öffentliche Weitergabe geeignet.

Das Adaptionspaket für den animierten Comic muss noch in ein externes Videotool importiert werden. Ein fertiges Comic-Storyboard bedeutet nicht, dass bereits alle Bilder für die visuelle Fassung vorliegen.

Weiterlesen: [Bedeutung der Versionen](/de/concepts/versions) · [Datenschutz](/de/guides/privacy).

## <span id="november-25-actual-markdown-export" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-november-tatsachlicher-markdown-export" class="project-doc-anchor" aria-hidden="true"></span>25. November: Tatsächlicher Markdown-Export {#_11月25日-实际-markdown-导出}

Der Markdown-Export für lange Erzählungen serialisiert den tatsächlichen Kapitelinhalt und erhält Überschriften, Listen und Fließtext. Sichere Formatierungen ohne Markdown-Entsprechung können als HTML-Fragmente erhalten bleiben. Die Datei enthält dann den Hinweis: „Verwenden Sie zur Wiederherstellung der gesamten Formatierung eine vollständige Projektsicherung.“ Bei unsicherem oder nicht sicher darstellbarem Alt-HTML wird der Export ausdrücklich abgelehnt. Das Manuskript bleibt unverändert; alternativ können Sie eine TXT-Lesekopie oder eine vollständige Projektsicherung verwenden. Öffnen Sie nach dem Export die Datei und prüfen Sie Anfang, Ende, Listen und wichtige Formatierungen. Die Markdown-Datei ersetzt kein vollständiges Wiederherstellungspaket. Grundlage: #593.

Entscheide zuerst, ob du es „anderen zum Lesen geben“, „mit anderen Werkzeugen weiterbearbeiten“ oder „das gesamte Projekt später wiederherstellen“ möchtest.

| Produkt | Wichtigste Bereitstellungsformen | Prüfung vor der Bereitstellung |
| --- | --- | --- |
| Lange Erzählung | Haupttext als Markdown oder TXT, JSON-Sicherung | Kapitelreihenfolge und tatsächlicher Text |
| Kurze Erzählung | Markdown, TXT oder JSON | Vollständigkeitsprüfung, Haupttext, redaktionelle Prüfung und Versionen |
| Drehbuch | Fountain, FDX oder Ausdruck | Szenen, Formatierung, Quellen und doppelte Prüfung |
| Comic | PNG, WebP, CBZ oder PDF, je nach Version | Storyboard- oder Bildfassung, Bilder und Lettering |
| Material für Motion Comics | An die Werkzeuge angepasste Pakete mit Prompts und Referenzmaterial | Einstellungen, Materialversionen und Einschränkungen der Zielwerkzeuge |
| Welt | Paket zum Teilen der Welt | Semantischer Umfang, Quellen, Namensnennung und Lizenz |
| Interaktives Werk | In der Anwendung veröffentlichte Versionen und Spielstände | Bedingungen für den Produktionsabschluss und tatsächlicher Spielstand |