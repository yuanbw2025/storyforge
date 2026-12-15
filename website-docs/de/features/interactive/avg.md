---
productId: upper.avg
status: preview
lastVerified: 2026-11-25
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="avg-and-visual-novels" class="project-doc-anchor" aria-hidden="true"></span><span id="avg-und-visuelle-romane" class="project-doc-anchor" aria-hidden="true"></span>AVG und visuelle Romane {#avg-与视觉小说}

## <span id="choose-an-available-path-first" class="project-doc-anchor" aria-hidden="true"></span><span id="wahlen-sie-zuerst-einen-derzeit-verfugbaren-weg" class="project-doc-anchor" aria-hidden="true"></span>Wählen Sie zuerst einen derzeit verfügbaren Weg {#先选择现在可用的路径}

- Du möchtest eine Vorschau mit eigenen Dialogen und vorhandenen Medien fertigstellen? Beginne mit der [Anleitung zum Zusammenstellen deines ersten Spiels](/de/guides/avg-first-game). Spiele zuerst beide Voreinstellungen durch und bearbeite dann den Text, die Regeln und die Bühnenzuordnungen.
- Du möchtest Bilder vom Modell erstellen oder Dialoge Satz für Satz vertonen lassen? Prüfe zuerst die Voraussetzungen im [Tutorial zu Medienressourcen](/de/guides/avg-ai-media). Generierung, Übernahme oder Prototypabnahme können deaktiviert sein. Dass alte Einträge lesbar und vorhandene Audiodateien abspielbar sind, bedeutet nicht, dass neue Aufgaben ausgeführt werden können.
- Du möchtest eine bestehende Geschichte fortsetzen? Suche unter „Spielstände und Routen“ nach dem ursprünglichen Eintrag und prüfe zuerst die ursprüngliche Produktversion. Die Überarbeitung einer neuen Version überschreibt alte Spielstände nicht automatisch.

Die folgenden experimentellen Schritte gelten nur in Umgebungen, in denen die entsprechenden Produktionsfunktionen freigeschaltet sind. Sind sie deaktiviert, behalte zunächst die Entwürfe und vorhandenen Medienressourcen. Erzwinge keine Ausführung, indem du Sicherungen, Regelversionen oder Ausführungsaufzeichnungen änderst.


Wenn du zum ersten Mal ein AVG erstellst, folge zunächst [Dein erstes AVG mit eigenen Texten und Materialien erstellen](/de/guides/avg-first-game), um eine spielbare Vorschau zu erstellen. Füge dann mit [Bilder und Ton im AVG](/de/guides/avg-ai-media) Medien hinzu. Auf dieser Seite bleiben die Funktionsübersicht und die bisherigen Fehlerbehebungen dokumentiert. Welche Schaltflächen du verwendest, in welcher Reihenfolge du Vorschläge annimmst und wo du auf Schwierigkeiten stoßen kannst, erfährst du in den beiden Praxisanleitungen.


## <span id="recommended-workflow" class="project-doc-anchor" aria-hidden="true"></span><span id="empfohlener-ablauf" class="project-doc-anchor" aria-hidden="true"></span>Empfohlener Ablauf {#推荐流程}

1. Lege unter „Produktionsbereich → Handlung und Spielerlebnis“ die Ziele fest und plane die Verzweigungen unter „Pfade und Ziele für die Enden“.
2. Wähle eine Weltversion aus und bestätige die Vorschläge und den Produktionsplan im „Plangespräch“.
3. Starte den „Produktionsablauf“ und überprüfe „Erzählgraph und Dialoge“ sowie „Variablen und Enden“.
4. Prüfe die Medien und die Verweise für die Inszenierung unter „Hintergründe und Figuren-Sprites“, „Audio und Inszenierung“ und „Medienverwaltung“.
5. Führe „Prüfung und Spieltest“ aus, behebe die Probleme und behalte dann die Veröffentlichungsversion.
6. Spiele unter „Spielen → Spielerbühne“ und verwalte deinen Fortschritt unter „Spielstände und Pfade“.

## <span id="text-and-presentation" class="project-doc-anchor" aria-hidden="true"></span><span id="wie-text-und-inszenierung-zusammenhangen" class="project-doc-anchor" aria-hidden="true"></span>Wie Text und Inszenierung zusammenhängen {#文本与演出怎样关联}

Handlungsmomente lassen sich mit Inszenierungsdetails wie Hintergründen, Figuren und Audio verknüpfen. Fehlende Assets oder falsche Verweise beeinträchtigen die Inszenierung. Eine erfolgreiche Textgenerierung bedeutet nicht, dass die audiovisuelle Fassung fertiggestellt ist.

Prüfen Sie, ob jeder wichtige Handlungsweg zum vorgesehenen Ende führen kann, und kontrollieren Sie den Bühnenzustand nach dem Laden eines Spielstands.

## <span id="experimental-images-voice-and-local-prototypes" class="project-doc-anchor" aria-hidden="true"></span><span id="experimenteller-ablauf-fur-bilder-sprachaufnahmen-und-lokale-prototypen" class="project-doc-anchor" aria-hidden="true"></span>Experimenteller Ablauf für Bilder, Sprachaufnahmen und lokale Prototypen {#图片、配音与本地原型的实验流程}

Öffnen Sie in einer verfügbaren Entwicklungsvorschau das entsprechende Medienpanel im Autorenarbeitsbereich. Klären Sie zuerst den Bedarf, den Verwendungszweck, die Quelle und die Nutzungsrechte. Bild- und Audiodienste werden getrennt konfiguriert. Beim Speichern des Bedarfs wird nicht automatisch eine Anfrage gesendet.

1. Unter „Bildproduktion“ kannst du Hintergründe, Figurenfamilien, Referenzbilder und Originalbilder zur Auswahl verwalten. Bilder, die nur als Vorlage für die Generierung dienen, werden nicht automatisch in die Inszenierung übernommen. Prüfe nach der Generierung zuerst die Originale, ihre genaue Herkunft und die Kostenaufzeichnungen. Prüfe dann den vorgesehenen Einsatz und die Nutzungsrechte und wähle ausdrücklich aus, welche Bilder du verwenden möchtest.
2. Wenn einzelne Bereiche bearbeitet werden müssen, prüfe die Eingabebilder, das Rezept und die Ausgabeversion. Bei lokalen Bearbeitungen, etwa beim Kombinieren von Bereichen aus zwei Bildern oder beim Anpassen von Vordergrund und Mimik, bleiben Herkunftsnachweise und Belege erhalten. Übernimm die Ergebnisse nicht direkt, wenn die Bearbeitung noch läuft, ein Prüfproblem die Freigabe blockiert oder die Quelle abgelaufen ist. Dass du vorhandene Anfragen einsehen kannst, heißt nicht, dass in der aktuellen Umgebung neue Bildaufrufe freigeschaltet sind.
3. Wähle unter „Vertonungsanfragen pro Dialogzeile“ 1～8 Zeilen aus gespeicherten Dialogen aus. Prüfe, wer spricht, welche Funktionen der Dienst unterstützt, welche Stimmen zulässig sind und wie die Zeilen gesprochen werden sollen. Starte die Produktion dann ausdrücklich. Warte, bis die ganze Charge fertig ist. Höre dann jede Zeile an, vergleiche die Originale mit den bearbeiteten Ergebnissen und bestätige, welche du übernimmst. Dass Audiodateien bereits angezeigt werden, heißt nicht, dass die Produktion abgeschlossen ist.
4. Prüfe in der Inszenierung, wie Vertonung, Hintergrundmusik, Umgebungsgeräusche und Soundeffekte zugeordnet und gleichzeitig abgespielt werden. Die Übernahme eines Audioelements bedeutet nicht, dass alle Dialoge vertont sind. Setze die Arbeit nach einem Fehlschlag oder einer Unterbrechung an den ursprünglichen Plätzen fort; Originale und frühere Versionen bleiben erhalten.
5. Wähle nach dem Spieltest unter „Abnahme der lokalen Prototypversion“ einen Spielstand aus einem abgeschlossenen Test aus, prüfe die Routen und die eingefrorenen Medienressourcen und speichere den lokalen Prototyp ausdrücklich. Beginne mit dieser Version einen separaten Spielstand. Erstelle für Änderungen einen neuen Build; die alte Version wird nicht überschrieben.

Nutze bei der Migration eine [vollständige Sicherung](/de/guides/backup-restore) und prüfe nach der Wiederherstellung Medienressourcen, Quellen und eingefrorene Versionen. Die Kombinationen der neun Arten von Medienressourcen und die Wiederherstellungsprüfungen im Projekt ersetzen nicht die erzählerische, visuelle, klangliche oder kommerzielle Abnahme des jeweiligen Werks. Referenz: [PR #219](https://github.com/yuanbw2025/storyforge/pull/219).

## <span id="current-boundaries" class="project-doc-anchor" aria-hidden="true"></span><span id="aktuelle-grenzen" class="project-doc-anchor" aria-hidden="true"></span>Aktuelle Grenzen {#当前边界}

Die mitgelieferten Werke zeigen anhand von Hand vorbereiteter Handlungen und Materialien ein spielbares Ergebnis. Das bedeutet nicht, dass sich aus jeder Welt automatisch Werke gleicher Qualität erzeugen lassen. Ton- und Bildmaterial benötigt rechtmäßige Quellen und tatsächliche Unterstützung durch entsprechende Dienste.

Weiterlesen: [Gemeinsamer Ablauf für interaktive Produkte](/de/features/interactive/) · [Sicherung und Wiederherstellung](/de/guides/backup-restore).

## <span id="november-25-compact-library-and-production-pages" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-november-kompakte-werkbibliothek-und-produktionsseite" class="project-doc-anchor" aria-hidden="true"></span>25. November: Kompakte Werkbibliothek und Produktionsseite {#_11月25日-紧凑作品库与制作页}

Die Werkbibliothek bietet eine kompakte Werkzeugleiste zum Anlegen und Suchen von Werken, einen Hinweis bei fehlenden Treffern und eine Option zum Zurücksetzen der Suche. Lange Titel werden vollständig mit Zeilenumbrüchen angezeigt. In den Produktions- und Montagebereichen gibt es weniger überflüssigen Leerraum, und die Beispiele nutzen die kompakte Oberfläche des Produkts. Die Abmessungen der Spielbühne und des Haupttexts, der Umgang mit Speicherkonflikten, der ausdrückliche Start, die Bestätigung von Vorschlägen und der Veröffentlichungsablauf bleiben unverändert. Grundlage: #585.

## <span id="november-19-draft-deletion-and-libraries" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-november-entwurfe-loschen-und-werkbibliothek" class="project-doc-anchor" aria-hidden="true"></span>19. November: Entwürfe löschen und Werkbibliothek {#_11月19日-草稿删除与作品库}

In den Bibliotheken für Tischrollenspiele und AVG gibt es jetzt eine Löschoption mit Bestätigung. Bei Textabenteuern lassen sich nur Produktionsentwürfe löschen, die noch nicht ausgeführt wurden. Erstelle zuerst eine Sicherung und prüfe das Löschziel. Nach der Bestätigung lässt sich die Löschung nicht rückgängig machen. Die ursprüngliche Welt, der ursprüngliche Roman und andere Werke werden nicht gelöscht. Die Löschung wird verweigert, wenn das Ziel bereits ausgeführt wurde, sich seine Version geändert hat oder es nicht dem erwarteten Datensatz zugeordnet ist. Diese Prüfungen lassen sich nicht durch Aktualisieren umgehen. Grundlage: #466.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-november-speichern-wiederherstellen-und-verwenden-prufen" class="project-doc-anchor" aria-hidden="true"></span>13. November: Speichern, Wiederherstellen und Verwenden prüfen {#_11月13日-保存、恢复与使用核对}

Beim Schnellspeichern wird der Abschluss erst gemeldet, wenn der Checkpoint tatsächlich geschrieben wurde. Während der Audiostatus aktualisiert wird, kann weiterhin gespeichert werden. Beim Wiederherstellen oder Fortsetzen der ursprünglichen Aufgabe werden gespeicherte Ergebnisse nicht neu erzeugt. Prüfe nach Änderungen am Material erneut anhand der ursprünglichen Version. Überprüfe bei der lokalen Verarbeitung im Vordergrund die tatsächlich installierten Werkzeuge und das Verarbeitungsergebnis. Ohne gültiges Ergebnis darf weder ein altes Bild noch Platzhalterinhalt als fertige Arbeit gelten. Grundlage: [#320](https://github.com/yuanbw2025/storyforge/pull/320), [#401](https://github.com/yuanbw2025/storyforge/pull/401) und [#429](https://github.com/yuanbw2025/storyforge/pull/429).


> Vorschau: Der Arbeitsbereich für Autoren, Produktionsrevisionen, Veröffentlichung und Spielstände sind jetzt integriert. Die literarische und audiovisuelle Qualität der allgemeinen Generierung muss weiterhin für jedes Werk einzeln geprüft und abgenommen werden.

Einstieg: „AVG → Werkbibliothek“. Mit den [integrierten Werken, die keine API benötigen](/de/guides/examples), kannst du zunächst die Spielwelt und die Auswahlmöglichkeiten kennenlernen.
