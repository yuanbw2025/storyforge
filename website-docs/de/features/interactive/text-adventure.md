---
productId: upper.text-adventure
status: preview
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="text-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="textadventure" class="project-doc-anchor" aria-hidden="true"></span>Textadventure {#文字冒险}

Beginne für dein erstes Spiel mit der [vollständigen Praxisanleitung für Textadventures](/de/guides/text-adventure-first-game). Gehe Schritt für Schritt die Quellen, das Briefing, die Produktion, die Bildprüfung, das Testspielen, die Veröffentlichung und beide Arten des Spielexports durch.

## <span id="distinguish-four-objects-before-starting" class="project-doc-anchor" aria-hidden="true"></span><span id="fur-den-einstieg-zuerst-diese-vier-objekte-prufen" class="project-doc-anchor" aria-hidden="true"></span>Für den Einstieg: zuerst diese vier Objekte prüfen {#新手先核对这四个对象}

| Objekt | Verwendung |
| --- | --- |
| Produktionsentwurf | Die Weltquelle, die Ausrichtung, die Regeln und noch nicht ausgelieferte Inhalte speichern |
| Produktionsvorschlag | Texte, Regeln und Illustrationen prüfen; erst nach Bestätigung fließen sie in das entsprechende Produktionsergebnis ein |
| Produktversion | Die Version nach bestandener Prüfung einfrieren; Spieltests und Exporte mit dieser Version abgleichen |
| Spielstand | Entscheidungen, Zustand und Fortschritt für diese Version festhalten und vom ursprünglichen Spielstand aus weiterspielen |

Erstellen Sie zunächst ein kurzes Ziel, etwa „Vor der Flut den Leuchtturmschlüssel finden“. Planen Sie erreichbare Orte, Schlüsselfiguren, Aktionen und Endbedingungen. Spielen Sie einen Weg von der Eröffnung bis zum Ende durch. Prüfen Sie, ob unzulässige Aktionen tatsächlich abgelehnt werden und erlaubte Aktionen den Zustand wie erwartet ändern. Speichern Sie zwischendurch, verlassen Sie das Spiel und setzen Sie es mit demselben Spielstand fort. Prüfen Sie Inventar und bekannte Hinweise.

Wenn du veröffentlichte Inhalte überarbeiten willst, wähle in der Werkbibliothek die richtige Version aus, öffne die gezielte Überarbeitung und prüfe die betroffenen Inhalte. Erzeuge bereits übernommene Illustrationen nicht ohne Grund neu. Nutze für den Export als eigenständige Webseite den Einstieg, der weiter unten auf dieser Seite beschrieben ist. Prüfe nach dem Export in einer neuen Umgebung den Spielauftakt sowie das Speichern und Laden von Spielständen. Ein Sicherungspaket ist kein eigenständiges Webspiel.


## <span id="choose-play-or-production" class="project-doc-anchor" aria-hidden="true"></span><span id="zwischen-spielen-und-erstellen-wahlen" class="project-doc-anchor" aria-hidden="true"></span>Zwischen Spielen und Erstellen wählen {#选择体验或制作}

Um zunächst ein integriertes Werk auszuprobieren, öffnen Sie den [Beispielkatalog](/de/guides/examples) über „Startseite → Beispielwerke“. Dort finden Sie *Nebelhafen: Glocken der verlorenen Flut*, ein Adventure ohne Modell-API. Textabenteuer nutzen ihr veröffentlichtes Spielpaket und einen eigenen Player.

Über „Textabenteuer“ gelangst du zur Produktion. Dort findest du „Werke und Probespiel“, „Produktausrichtung“, „Automatische Produktion“, „Qualität und Materialien“, „Veröffentlichen und Exportieren“ und „Abenteuer starten“. Wähle zuerst den richtigen Arbeitsbereich und das richtige Werk aus. Für die eigentliche Produktion sind eine ausdrückliche Freigabe und eine gültige Weltquelle erforderlich. Wenn eine ältere Ausgabe nur eine Entwicklungsvorschau bietet, prüfe zuerst die [Version](/de/updates/compatibility).

## <span id="from-sources-to-a-playable-version" class="project-doc-anchor" aria-hidden="true"></span><span id="von-der-quelle-zur-spielbaren-version" class="project-doc-anchor" aria-hidden="true"></span>Von der Quelle zur spielbaren Version {#从来源到可玩版本}

1. Wählen Sie unter Produktausrichtung eine Weltversion aus und beschreiben Sie das angestrebte Spielerlebnis, den Umfang der Handlung, die Größenordnung und das Budget.
2. Prüfen Sie, ob die Quellen ausreichen. Schließen Sie etwaige Lücken mit zusätzlichem Material oder treffen Sie auf zulässige Weise eine ausdrückliche Entscheidung, bevor Sie mit der Produktion beginnen.
3. Prüfen Sie unter Automatische Produktion die Ergebnisse, etwa Pläne für Handlung und Figuren, Quests, Szenen und Dialoge, und klären Sie alles, was noch bestätigt werden muss.
4. Prüfen Sie unter Qualität und Ressourcen die visuelle Ausrichtung sowie die Figuren- und Szenenbilder. Der Autor bestätigt die visuellen Anforderungen und die Bilder. Die Bilder dürfen erst nach bestandener unabhängiger Prüfung in die Lieferung aufgenommen werden.
5. Prüfen Sie die möglichen Questverläufe, die Folgen von Entscheidungen und die Enden. Schließen Sie sowohl den automatisierten Spieldurchlauf als auch einen praktischen Spieltest ab. Beheben Sie zuerst fehlgeschlagene Punkte und betroffene Abhängigkeiten. Ist das Budget aufgebraucht, folgen Sie den Hinweisen, um eine zusätzliche Autorisierung zu erteilen.
6. Prüfen Sie unter Veröffentlichung und Export die eingefrorene Version und das Produktpaket und starten Sie das Abenteuer dann mit der entsprechenden Version. Prüfen Sie nach dem Import des Produktpakets die Quellen, die Ressourcen und den neuen Spielstand. Das Paket dient einem anderen Zweck als die JSON-Sicherung des gesamten Projekts.

## <span id="workspace-library-and-save-navigation" class="project-doc-anchor" aria-hidden="true"></span><span id="navigation-in-arbeitsbereich-werkbibliothek-und-archiv" class="project-doc-anchor" aria-hidden="true"></span>Navigation in Arbeitsbereich, Werkbibliothek und Archiv {#工作区、作品库与存档导航}

Wenn du oben über den Tab „Textabenteuer“ zwischen der Werkbibliothek, dem Produktionsbereich und dem Spielmodus wechselst, bleibt der aktuelle Arbeitsbereich erhalten und wird erneut geprüft. Ist ein Work ungültig oder gehört es nicht zum aktuellen Werk, wird der Player nicht geladen. Falls das Ziel nicht existiert, gehe zurück zur Werkbibliothek und wähle erneut aus. Du musst keine Browserdaten löschen.

Wenn du innerhalb desselben Werks den Spielstand wechselst oder eine Verzweigung erstellst, folgt die Navigation dem tatsächlich ausgewählten Spielstand. Das Spielerpanel bleibt erhalten. Nach einem schnellen Wechsel oder dem Verlassen der Seite überschreiben frühere asynchrone Lesevorgänge die neue Liste nicht mehr. Wenn ein Teil der Daten nicht geladen wird, nutze die Wiederherstellungsoption im Fehlerbereich und prüfe vor dem Fortfahren die Namen von Werk und Spielstand. Diese Korrektur bestätigt nicht die Ursache dafür, dass sich gelegentlich das gesamte Fenster schließt. Quelle: [PR #208](https://github.com/yuanbw2025/storyforge/pull/208).

## <span id="play-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="spielen-und-weiterspielen" class="project-doc-anchor" aria-hidden="true"></span>Spielen und weiterspielen {#游玩与恢复}

Questabschlüsse und Belohnungen werden ausdrücklich nach den eingefrorenen Regeln abgewickelt. Jeder Zweig knüpft nur an seine eigenen bereits festgeschriebenen Aktionen und Erzähltexte an. Handlungshinweise dürfen ein noch nicht erreichtes Ende nicht als abgeschlossen darstellen. Die Spielstandübersicht zeigt die überprüfte Version des Werks an und wechselt beim Aktualisieren oder Weiterspielen nicht stillschweigend die Version.

Das Questlog zeigt Ziele nach Kategorien an. Inventar, Ausrüstung, Fertigkeitspunkte und Handlungshinweise helfen dir bei der Entscheidung, was du als Nächstes tust. Welche Optionen du hast, hängt von den Voraussetzungen und verfügbaren Ressourcen ab. Der Ausgang richtet sich nach dem tatsächlichen Spielverlauf. Generierter Text allein reicht nicht aus, um ein Ziel als erreicht zu werten.

Der Spielfortschritt ist an die eingefrorene Version gebunden. Prüfe beim Aktualisieren oder Wiederherstellen die aktuelle Version und den Spielstand. Wenn eine Beschädigung gemeldet wird, nutze einen unterstützten Wiederherstellungsweg und ändere die eingefrorenen Daten nicht von Hand. Wenn die Produktion fehlschlägt oder pausiert wird, prüfe ebenfalls zuerst den aktuellen Lauf und die aufbewahrten Ergebnisse, statt gleich das gesamte Werk neu zu erstellen.

Die Eingabe für Aufgabenrevisionen ist jetzt beim ersten Laden des Fortschritts geschützt. So löscht der erste Ladevorgang im Hintergrund keine Überarbeitung, an der der Autor gerade schreibt. Beim Wechsel der Produktionsaufgabe oder bei einer Änderung der Version der Ausführungssteuerung werden die betreffenden Eingaben weiterhin zurückgesetzt. Nicht eingereichte Entwürfe bleiben nach dem Neuladen nicht garantiert erhalten. Einzelheiten findest du unter [Kandidaten und Wiederherstellungseingaben](/de/guides/ai-workflow).

## <span id="library-playtests-and-local-revisions" class="project-doc-anchor" aria-hidden="true"></span><span id="werkbibliothek-probespiele-und-gezielte-uberarbeitungen" class="project-doc-anchor" aria-hidden="true"></span>Werkbibliothek, Probespiele und gezielte Überarbeitungen {#作品库、试玩与局部修订}

„Werke und Probespiele“ zeigt jetzt ein Cover je Werk. Öffne die Detailansicht, um zu starten, weiterzuspielen oder einen Spielstand auszuwählen. Frühere gleichnamige Versionen sind dort zusammengefasst. Ein Build mit gültiger Quelle, der nicht offiziell veröffentlicht wurde, ist ausdrücklich als „Unveröffentlichtes Probespiel“ gekennzeichnet und gilt nicht als freigegebene Produktveröffentlichung. Ändert sich der gewählte Build vor dem Start, aktualisiere die Bibliothek und bestätige die Auswahl erneut.

Beim Lesen kannst du den immersiven Modus nutzen und Schrift, Kontrast und reduzierte Bewegung einstellen. Starten, Fortsetzen, Verzweigen und Wiederherstellen nach dem Neuladen greifen jeweils auf den zugehörigen Spielstand zu. Welche Figuren in einer Szene erscheinen, richtet sich nach der eingefrorenen Auftrittsliste. Bei eingeschränkten Auswahlmöglichkeiten wird angezeigt, welche Ziele, Gegenstände oder Ressourcen fehlen. Auch abgeschlossene Aktionen werden klar rückgemeldet.

Während der Produktion kannst du die bestätigte Handlung, die Figuren, die Szenenpläne, den Haupttext, die Dialoge und die Routen gezielt und unter Einhaltung der Versionsvorgaben überarbeiten. Prüfe die Auswirkungen und führe nur die Abhängigkeiten erneut aus, die aktualisiert werden müssen. Pausieren und Fortsetzen, das Hochladen von Ersatzbildern und die visuelle Prüfung laufen weiterhin über den bisherigen Produktionsablauf. Frühere Builds und Spielstände bleiben erhalten. Wenn du das Zeitbudget änderst, darfst du die Obergrenze nur anheben und die in früheren Versionen verfügbare Zeit nicht verkürzen.

Die oben genannten Funktionen wurden am 4. Oktober 2026 mit [PR #100](https://github.com/yuanbw2025/storyforge/pull/100) in den Hauptbranch übernommen. *Das Gezeitenglocken-Archipel: Das letzte Licht* ist weiterhin eine unveröffentlichte lokale Demo. Die Zusammenführung des Projektcodes bedeutet nicht, dass das Werk offiziell zur Veröffentlichung freigegeben wurde oder direkt in einer Neuinstallation verfügbar ist. Die lokalen Bilder und Browser-Spielstände des Autors werden ebenfalls nicht über Git synchronisiert. Weitere ausstehende Branches stehen im [Entwicklungsprotokoll für ausstehende Zusammenführungen](/de/updates/development-status).

## <span id="revise-final-text-while-retaining-illustrations" class="project-doc-anchor" aria-hidden="true"></span><span id="die-endfassung-uberarbeiten-und-die-illustrationen-beibehalten" class="project-doc-anchor" aria-hidden="true"></span>Die Endfassung überarbeiten und die Illustrationen beibehalten {#保留插图的定稿修订}

Die folgenden Funktionen wurden mit [PR #119](https://github.com/yuanbw2025/storyforge/pull/119) nach Veröffentlichung des Pakets v4.0.0 in main übernommen. Prüfe zuerst anhand der [Kompatibilitätshinweise](/de/updates/compatibility), welchen Build du verwendest.

1. Klappen Sie in der laufenden Produktion des Textadventures „Endfassung überarbeiten und Illustrationen beibehalten (erweitert)“ auf und klicken Sie auf „Aktuelle Endfassung zur Bearbeitung herunterladen“.
2. Lassen Sie die Kennungen für Version und Originalfassung in der JSON-Datei unverändert. Bearbeiten Sie nur die dafür freigegebenen Texte, Aufgaben oder Auswahlmöglichkeiten. Dies ist weder eine Sicherung des gesamten Projekts noch eine Möglichkeit, Figuren, Schauplätze oder die künstlerische Gestaltung zu ändern.
3. Importieren Sie die überarbeitete Datei, prüfen Sie die Änderungen und die Anzahl der beibehaltenen Bilder und bestätigen Sie per Kontrollkästchen, dass die Originalbilder beibehalten werden und weiterhin eine unabhängige Bildprüfung sowie eine menschliche Abnahme erforderlich sind.
4. Klicken Sie auf „Überarbeitete Version erstellen und erneut prüfen“. Das System erstellt einen neuen Build und prüft Haupttext, Dialoge, Kontinuität, visuelle Grundlagen und den automatisierten Spieldurchlauf erneut. Die alte Version und ihre Spielstände bleiben erhalten und werden nicht automatisch in die neue Version übernommen.

Wenn sich das Originalmanuskript geändert hat, lade vor der Bearbeitung die aktuelle Version erneut herunter. Ändere die Versionsnummer nicht von Hand, um die Validierung zu umgehen. Prüfe bei einer erneuten redaktionellen Prüfung oder einer Wiederherstellung aus einer Sicherung weiterhin die Bildrechte, die Bildinhalte und die eingefrorenen Quellen. Fehlende oder ungültige Nachweise blockieren den Vorgang. Das Beibehalten der Bilder erlaubt keine Veröffentlichung ohne Prüfung. Nach Abschluss der Überarbeitung ist weiterhin die entsprechende Abnahme durch einen Menschen erforderlich.

## <span id="export-a-standalone-web-game" class="project-doc-anchor" aria-hidden="true"></span><span id="eigenstandiges-webspiel-exportieren" class="project-doc-anchor" aria-hidden="true"></span>Eigenständiges Webspiel exportieren {#导出独立网页游戏}

Dasselbe Update des Hauptzweigs fügt im Bereich für Produktpakete unter „Veröffentlichen und exportieren“ die Option „Eigenständiges Webspiel exportieren“ hinzu. Die Option steht neben dem bestehenden vollständigen Produktpaket und erfordert ein freigegebenes ProductRelease, gültige Ressourcen, eine bereits erfolgte menschliche Abnahme und die Eignung als Community-Kandidat. Ein nicht freigegebener Test-Build kann nicht direkt als veröffentlichungsreifes Webwerk exportiert werden.

1. Wähle eine Veröffentlichungsversion, die die Eignungsprüfung bestanden hat, und klicke auf „Eigenständiges Webspiel exportieren“.
2. Lade die ZIP-Datei herunter und entpacke sie. Lege das vollständige Verzeichnis auf einer HTTPS-Website ab, die statische Dateien bereitstellt, oder öffne es über einen lokalen HTTP-Server. Öffne `index.html` nicht direkt per Doppelklick. Die Bereitstellung in einem Unterverzeichnis der Website wird unterstützt.
3. Spieler können die Einstiegsseite des Verzeichnisses öffnen und das Werk mit seiner festgeschriebenen Handlung und seinen festgeschriebenen Regeln spielen. StoryForge muss dazu nicht installiert sein, und das Spiel stellt keine Verbindung zu KI-Diensten her. Das Paket enthält die zur Ausführung benötigten Materialien und Lizenzen, aber nicht den vollständigen Arbeitsbereich für die Erstellung, private Einstellungen oder den Produktionsverlauf.
4. Der Export lädt das Werk nicht hoch und macht es nicht öffentlich. Prüfe vor der Veröffentlichung gesondert die Rechte an den Inhalten und Materialien. Soll das Werk öffentlich zugänglich sein, entscheidet der Autor selbst, wie es gehostet wird.

Web-Spielstände bleiben im Speicherbereich der Website im aktuellen Browser und werden nach der Identität des Werkpakets getrennt. Beim Wechsel der Adresse oder des Browsers oder beim erneuten Export als neue Version werden alte Spielstände nicht automatisch übertragen. Bewahren Sie das alte Paket auf, um die vorherige Version weiterzuspielen. Wenn eine Meldung darauf hinweist, dass die Player-Vorlage nicht gebaut wurde, verwenden Sie den aktuellen Build, der die Vorlage enthält, statt das Paket zu verändern, um die Prüfung zu umgehen. Die technische Bereitstellung dieser Funktion ist kein Nachweis dafür, dass ein bestimmtes Werk die Qualitätsprüfung mit einem echten Modell oder die Abnahme durch menschliche Testspieler bestanden hat.

Grundlagen der Überprüfung: [Produktionsablauf](https://github.com/yuanbw2025/storyforge/commit/237f1912) · [Produktpaket](https://github.com/yuanbw2025/storyforge/commit/ecc178b8) · [Produktionspfad im Hauptzweig](https://github.com/yuanbw2025/storyforge/commit/fdc5b87c).

## <span id="november-25-search-layout-and-runtime-input" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-november-suche-layout-und-laufzeiteingaben" class="project-doc-anchor" aria-hidden="true"></span>25. November: Suche, Layout und Laufzeiteingaben {#_11月25日-搜索、布局与运行输入}

Die Bibliothek für Textadventures lässt sich lokal nach Titel filtern. Sie zeigt die Trefferzahl und einen Hinweis an, wenn es keine Treffer gibt; die Suche lässt sich zurücksetzen. Konfiguration, Werkzeugleiste, Cover- und Detailansichten sowie Spielstandübersichten sind kompakter, lange Titel und Beschreibungen bleiben aber vollständig erhalten. Der Filter ändert keine Werke, Versionen oder Sitzungen. Die bisherigen Aktionen zum Starten, Anzeigen von Details und Aufrufen von Spielständen bleiben erhalten. Grundlage: #588.

Die Eingaben für Laufzeitaufgaben rund um Absichten, Dialoge und Ähnliches richten sich nach der bestätigten Verbindungskapazität. Bei unbekannter Kapazität bleiben 16k der Referenzwert. Die Zulassung von Anfragen, Rollenberechtigungen, der Schreibschutz der Welt und die Wiederherstellungsregeln werden weiterhin geprüft. Neue Aktionen werden nicht automatisch für den Spieler ausgeführt. Grundlage: #641.

## <span id="november-19-draft-deletion-and-libraries" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-november-entwurfe-loschen-und-werkbibliothek" class="project-doc-anchor" aria-hidden="true"></span>19. November: Entwürfe löschen und Werkbibliothek {#_11月19日-草稿删除与作品库}

In den Bibliotheken für Tischrollenspiele und AVG gibt es jetzt eine Löschoption mit Bestätigung. Bei Textabenteuern lassen sich nur Produktionsentwürfe löschen, die noch nicht ausgeführt wurden. Erstelle zuerst eine Sicherung und prüfe das Löschziel. Nach der Bestätigung lässt sich die Löschung nicht rückgängig machen. Die ursprüngliche Welt, der ursprüngliche Roman und andere Werke werden nicht gelöscht. Die Löschung wird verweigert, wenn das Ziel bereits ausgeführt wurde, sich seine Version geändert hat oder es nicht dem erwarteten Datensatz zugeordnet ist. Diese Prüfungen lassen sich nicht durch Aktualisieren umgehen. Grundlage: #466.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-november-speichern-wiederherstellen-und-verwenden-prufen" class="project-doc-anchor" aria-hidden="true"></span>13. November: Speichern, Wiederherstellen und Verwenden prüfen {#_11月13日-保存、恢复与使用核对}

Wenn du in Spielstand A einen Vorgang auslöst und dann zu B wechselst, bleibt eine verspätet eintreffende Absicht aus A weiterhin A zugeordnet. Die Oberfläche wechselt nicht zurück, und die Eingaben in B werden nicht gelöscht. Löse Ortskonflikte in der Haupthandlung anhand der ursprünglichen Aufgabe und im richtigen Geltungsbereich. Prüfe vor dem Fortfahren die bereits gespeicherten Figuren und Orte. Nach einem Produktionsstopp oder Rundenwechsel wird der bereits erfasste Verbrauch weiterhin der ursprünglichen Aufgabe zugerechnet. Ist das Ergebnis unbekannt, bleibt die Bestätigung ausstehend; es wird nichts automatisch erneut gesendet. Schlägt das Speichern der Einstellungen fehl, bleibt die aktuelle Auswahl erhalten. Grundlage: [#315](https://github.com/yuanbw2025/storyforge/pull/315), [#320](https://github.com/yuanbw2025/storyforge/pull/320), [#362](https://github.com/yuanbw2025/storyforge/pull/362) und [#384](https://github.com/yuanbw2025/storyforge/pull/384).


> Dies ist derzeit eine Vorschau. Professionelle Produktion, Materialprüfung, Veröffentlichung und deterministische Ausführung sind bereits implementiert. Die Inhaltsqualität bei Einsatz echter Modelle, Spieltests mit Menschen und das erste von der Community empfohlene fertige Werk müssen noch gesondert abgenommen werden.

Textadventures drehen sich um die Wahl von Handlungen, Ressourcen im Inventar, den Zustand von Fähigkeiten, Quests und Spielausgänge. Jedes Werk verweist auf eine eingefrorene Version der Welt und speichert seine eigenen Produktionsmaterialien, Bilder, veröffentlichten Versionen und Spielfortschritte.
