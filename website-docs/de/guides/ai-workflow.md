<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="ai-generation-candidate-confirmation-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="ki-generierung-bestatigung-von-vorschlagen-und-wiederherstellung-nach-fehlern" class="project-doc-anchor" aria-hidden="true"></span>KI-Generierung, Bestätigung von Vorschlägen und Wiederherstellung nach Fehlern {#ai-生成、候选确认与失败恢复}

## <span id="wenn-ein-lokaler-agent-eine-aufgabe-uber-mcp-startet" class="project-doc-anchor" aria-hidden="true"></span>Wenn ein lokaler Agent eine Aufgabe über MCP startet {#本地mcp-agent发起任务时}

Fordert der Client eine Aktion an, prüft StoryForge weiterhin die Identität des Werks, Quellen oder Revisionen und Berechtigungen. Die native Prüfung bleibt bei der Generierung, beim Teilen der ursprünglichen Antwort, beim Ändern und Übernehmen von Vorschlägen sowie bei der Veröffentlichung erhalten. Fragen Sie nach der Bestätigung im Fenster den Status derselben Aktion ab und öffnen Sie den gespeicherten Inhalt erneut. Ist das Ergebnis unbekannt, bewahren Sie die Aktions-ID auf und prüfen Sie zuerst den ursprünglichen Beleg. Starten Sie die Generierung nicht automatisch neu. Siehe [Schritt-für-Schritt-Anleitung](/de/guides/local-agent-mcp).

## <span id="fruhere-aufgaben-nach-einem-sprachwechsel-prufen" class="project-doc-anchor" aria-hidden="true"></span>Frühere Aufgaben nach einem Sprachwechsel prüfen {#切换语言后确认旧任务是否已保存}

Öffnen Sie das ursprüngliche Werk und die Aufgabe, prüfen Sie Kapitel oder Figurenname und lesen Sie den Übernahmebeleg. Standardmeldungen können der Oberflächensprache folgen. Eigene Texte, Originalantworten und frühere Diagnosen können in der ursprünglichen Sprache bleiben. Öffnen Sie nach einer Statusänderung die Figur erneut und prüfen Sie die Felder. Sehen Sie nur einen Vorschlag, prüfen Sie seinen Speicherstatus. Bei Abweichungen zwischen Beleg und gespeichertem Inhalt bewahren Sie beides auf und melden Sie den Unterschied, ohne erneut zu übernehmen.

## <span id="track-one-concrete-operation-through-its-states" class="project-doc-anchor" aria-hidden="true"></span><span id="prufe-anhand-eines-echten-vorgangs-bei-welchem-schritt-du-bist" class="project-doc-anchor" aria-hidden="true"></span>Prüfe anhand eines echten Vorgangs, bei welchem Schritt du bist {#对照一次真实操作检查自己走到了哪一步}

Wenn Sie beispielsweise „nur die Dialoge in Kapitel 1 überarbeiten, ohne die Ereignisse zu ändern“ möchten, speichern Sie zuerst die Originalfassung und wählen Sie das richtige Kapitel aus. Geben Sie die Figuren, die betreffenden Dialogpassagen und die unveränderlichen Fakten an. Starten Sie dann die Generierung. Das Ergebnis ist zunächst ein Vorschlag. Prüfen Sie im Vorschlagsbereich den Umfang der Änderungen, korrigieren Sie problematische Sätze und warten Sie auf „Vorschlag lokal gespeichert · Noch nicht angenommen“. Nehmen Sie den Vorschlag dann ausdrücklich an. Kehren Sie zum Manuskript zurück und prüfen Sie, ob tatsächlich Kapitel 1 geändert wurde. Behalten Sie die benötigten Sicherungskopien.

| Angezeigter Status | Was er bestätigt | Was jetzt zu tun ist |
| --- | --- | --- |
| Läuft oder empfängt Text | Die Anfrage wird noch verarbeitet | Warte oder halte den Vorgang ausdrücklich an; starte keine Kopie derselben Aufgabe |
| Vorschlag nicht gespeichert oder Speichern läuft | Die Wiederherstellung nach dem Neuladen ist noch nicht gewährleistet | Bleib auf der Seite, bis das tatsächliche Speicherergebnis angezeigt wird |
| Vorschlag gespeichert, aber noch nicht übernommen | Das Entwurfsergebnis kann wiederhergestellt werden | Prüfe, bearbeite oder verwerfe den Vorschlag |
| Wartet auf Bestätigung durch den Autor | Deine Entscheidung ist erforderlich | Prüfe vor dem Bestätigen, was davon betroffen ist |
| Übernommen | Die Entscheidung wurde umgesetzt | Kehre zum Zielfeld zurück und prüfe das endgültige Ergebnis |
| Fehlgeschlagen, Ergebnis unbekannt oder abgelaufen | Fahre nicht so fort, als wäre dieser Durchlauf erfolgreich gewesen | Prüfe Phase, ursprüngliche Antwort und Grund und wähle dann eine zulässige Wiederherstellungsaktion |

Die gespeicherte ursprüngliche Antwort wiederherzustellen ist nicht dasselbe wie sie neu zu generieren. „Fortfahren“ kann auch bedeuten, dass noch ausstehende Modellschritte ausgeführt werden. Lies deshalb vor dem Klicken die Aufgabenbeschreibung genau. Nur wenn eine vorhandene Antwort ausdrücklich wiederhergestellt wird, entsteht keine neue Anfrage. Wenn Authentifizierung, Guthaben, Berechtigungen oder Ergebnis unklar sind, kläre zuerst das ursprüngliche Problem, statt es immer wieder zu versuchen.


## <span id="a-normal-generation-cycle" class="project-doc-anchor" aria-hidden="true"></span><span id="normaler-ablauf-einer-generierung" class="project-doc-anchor" aria-hidden="true"></span>Normaler Ablauf einer Generierung {#一次生成的正常过程}

1. Wähle das richtige Werk, Kapitel oder die richtige Szene aus und kläre, was du diesmal tun möchtest.
2. Prüfe die Eingabe, die vorhandenen Materialien, das Modell und die Aufgabenparameter.
3. Starte die Generierung und warte auf ein Ergebnis oder eine eindeutige Fehlermeldung.
4. Lies den Vorschlag und prüfe Fakten und Umfang. Du kannst ihn bearbeiten, ablehnen oder auf eine zulässige Weise ausdrücklich annehmen.
5. Prüfe, ob der verbindliche Inhalt eingetragen wurde, und kümmere dich um die daraus folgenden Auswirkungen.

Der reguläre Ablauf speichert Ausführungsprotokolle und Versionsnachweise, damit sich Fehler und Wiederherstellung nachvollziehen lassen. Die Wiederherstellungsoptionen unterscheiden sich je nach Einstiegspunkt; maßgeblich sind die Hinweise auf der aktuellen Seite.

## <span id="candidate-states" class="project-doc-anchor" aria-hidden="true"></span><span id="was-die-status-von-vorschlagen-bedeuten" class="project-doc-anchor" aria-hidden="true"></span>Was die Status von Vorschlägen bedeuten {#候选状态怎样理解}

| Hinweis | Empfohlene Aktion |
| --- | --- |
| Übernahme möglich | Lies den Inhalt trotzdem und prüfe, ob er deiner Absicht entspricht |
| Mit Warnungen verwendbar | Prüfe die Warnungen und bearbeite oder akzeptiere den Inhalt, soweit die Oberfläche dies zulässt |
| Manuelle Korrektur erforderlich | Behalte den verwendbaren Text und behebe die konkreten Probleme |
| Blockiert oder veraltete Version | Kläre zuerst Probleme mit Quelle, Geltungsbereich, Berechtigungen oder Version |

Dass das Modell den vollständigen Text zurückgibt, bedeutet nicht, dass die Voraussetzungen zum Speichern erfüllt sind. Wurde der Ausgangstext geändert, während der Vorschlag noch ausstand, kann es sein, dass Sie diesen Vorschlag nicht mehr annehmen können.

## <span id="after-a-failure" class="project-doc-anchor" aria-hidden="true"></span><span id="was-bei-einem-fehlschlag-zuerst-zu-tun-ist" class="project-doc-anchor" aria-hidden="true"></span>Was bei einem Fehlschlag zuerst zu tun ist {#失败后先做什么}

Behalte zunächst das aktuelle Ergebnis. Prüfe, in welcher Phase der Fehler aufgetreten ist und was ihn verursacht hat. Entscheide dann, ob du fortfährst oder es erneut versuchst. Bei Problemen mit dem Guthaben, der Authentifizierung oder den Berechtigungen oder bei unklarem Ausgang der Netzwerkanfrage solltest du nicht wiederholt auf „Erneut senden“ klicken.

Wenn sich derselbe Lauf auf der Seite fortsetzen lässt, prüfe zuerst, ob bereits Ergebnisse vorliegen und ob etwas auf Bestätigung wartet. Geh nicht davon aus, dass der gesamte Ablauf zur Wiederaufnahme neu gestartet werden muss.

## <span id="wait-for-candidate-persistence-and-preserve-recovery-input" class="project-doc-anchor" aria-hidden="true"></span><span id="auf-das-speichern-des-vorschlags-warten-und-die-eingaben-zur-wiederaufnahme-verfugbar-halten" class="project-doc-anchor" aria-hidden="true"></span>Auf das Speichern des Vorschlags warten und die Eingaben zur Wiederaufnahme verfügbar halten {#等待候选保存与保留恢复输入}

Nach Abschluss der Ausgabe wird der detaillierte Szenenplan für eine lange Erzählung noch geprüft und als wiederherstellbarer Vorschlag gespeichert. Wenn angezeigt wird, dass noch gespeichert wird, warte, bis die Prüffunktionen verfügbar sind, bevor du den Vorschlag bearbeitest, annimmst oder ignorierst. Starte die Generierung nicht erneut.

Wenn die Produktion eines interaktiven Produkts fehlschlägt und die Seite ein Feld zur Überarbeitung der Aufgabe anbietet, kannst du zuerst den Fehlergrund lesen und dann deine Überarbeitung eingeben. Beim ersten asynchronen Laden des Fortschritts wird bereits eingegebener Text nicht mehr gelöscht. Wenn du die Produktionsaufgabe wechselst oder sich die Version der Ausführungssteuerung ändert, kann die Eingabe weiterhin zurückgesetzt werden. Dieser Schutz stellt nicht übermittelte Eingaben nach dem Neuladen der Seite nicht automatisch wieder her. Übermittle die Überarbeitung vor dem Verlassen über die vorgesehene Funktion oder bewahre selbst eine Kopie des Entwurfs auf.

## <span id="effective-instructions" class="project-doc-anchor" aria-hidden="true"></span><span id="so-formulierst-du-wirksame-anforderungen" class="project-doc-anchor" aria-hidden="true"></span>So formulierst du wirksame Anforderungen {#怎样写有效要求}

Gib das Ziel, den Umfang, die Inhalte, die erhalten bleiben müssen, die erlaubten Änderungen und das Ausgabeformat an. Zum Beispiel lässt sich „Überarbeite nur diese Dialogpassage sprachlich und behalte die Entscheidungen der Figuren und die Reihenfolge der Ereignisse bei“ leichter überprüfen als „Optimiere den gesamten Text“.

Die [Prompt-Bibliothek](/de/prompts/) bietet methodische Orientierung. Externe Prompts erhalten nicht automatisch die Berechtigung, das gesamte Projekt zu lesen oder Änderungen in die verbindlichen Inhalte zurückzuschreiben.

## <span id="literary-quality-still-needs-the-author" class="project-doc-anchor" aria-hidden="true"></span><span id="die-literarische-qualitat-muss-weiterhin-der-autor-beurteilen" class="project-doc-anchor" aria-hidden="true"></span>Die literarische Qualität muss weiterhin der Autor beurteilen {#文学质量仍需作者判断}

Regel- und Strukturprüfungen können manche Probleme aufdecken, aber keine stimmigen Figurenmotive, schlüssige Ursache-Wirkungs-Zusammenhänge, einen passenden Ton oder die gewünschte literarische Wirkung garantieren. Teste das Modell zuerst mit kleinen Aufgaben, bevor du den Arbeitsumfang erhöhst.

Weiterlesen: [Kostenkontrolle](/de/guides/token-cost) · [Fehlerbehebung](/de/guides/troubleshooting).

## <span id="november-29-distinguish-saved-candidates-from-formal-adoption" class="project-doc-anchor" aria-hidden="true"></span><span id="_29-november-getrennte-bestatigungen-fur-gespeicherten-vorschlag-und-formelle-ubernahme" class="project-doc-anchor" aria-hidden="true"></span>29. November: Getrennte Bestätigungen für gespeicherten Vorschlag und formelle Übernahme {#_11月29日-候选已保存与正式采纳分别确认}

Copilot, Weltgestaltung, Handlungskern, Figuren und spezialisierte Vorschläge zeigen jetzt den Status aus den tatsächlichen Datensätzen an: „Nicht gespeichert“, „Wird gespeichert“, „Fehlgeschlagen“ oder „Vorschlag lokal gespeichert · Noch nicht übernommen“. Der Lesemodus ist kein Nachweis für einen abgeschlossenen Schreibvorgang. Änderungen am Quellcode warten, bis der Vorschlag tatsächlich gespeichert ist; die Entscheidung folgt erst nach Abschluss der Eingabekomposition. Beim Klick auf Übernehmen oder Ablehnen bleibt das angeklickte Ziel erhalten, und der ursprüngliche Entscheidungsablauf wird ausgeführt. Die JSON-Reparatur für Weltvorschläge läuft weiterhin über die ursprüngliche Warteschlange und umgeht keine Feldprüfung (#702/#715/#730/#755/#764).

Wenn das Ergebnis unbekannt ist, stelle zuerst die ursprüngliche Aufgabe wieder her. Führe nicht allein zum Auslesen des Ergebnisses einen weiteren Aufruf aus. Prüfe die bekannte Dienstkapazität, die tatsächliche Nutzung und den eingefrorenen Beleg getrennt. Die Korrektur eines alten Testkontingents bedeutet nicht, dass sich die Modellqualität verbessert hat. Ändert sich die Quelle, der Geltungsbereich oder der vorherige Zustand eines Felds, behalte den Vorschlag bei und akzeptiere ihn erst nach erneuter Prüfung.


## <span id="november-25-complete-transport-and-bounded-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-november-vollstandige-ubertragung-und-begrenzte-wiederherstellung" class="project-doc-anchor" aria-hidden="true"></span>25. November: Vollständige Übertragung und begrenzte Wiederherstellung {#_11月25日-完整传输与有界恢复}

Desktop- und Android-Bridges, die die neue Funktionsprüfung unterstützen, können große Anfragen intern zusammensetzen. Beim Modell kommt dennoch nur ein vollständiger POST an. Ältere Bridges verwenden den ursprünglichen Pfad und behandeln die Aufteilung nicht als Berechtigung, mehrere Anfragen zu senden. Ein Abbruch, unvollständige Fragmente oder ein nicht übereinstimmender Hash verhindern den Versand. Tatsächliche Netzwerk-, Geräte- oder Dienstbeschränkungen können weiterhin zu Fehlern führen. Ist das Ergebnis unbekannt, prüfen Sie zuerst die Aufgabe und die ursprüngliche Antwort, statt erneut zu klicken. Hier wird die bereits integrierte Implementierung beschrieben. Die Leistung bei großen Anfragen auf physischen Geräten und mit realen Diensten muss noch gesondert abgenommen werden. Grundlage: #618.
