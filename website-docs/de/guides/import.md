<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="import-existing-fiction-and-references" class="project-doc-anchor" aria-hidden="true"></span><span id="vorhandene-romane-und-referenzmaterialien-importieren" class="project-doc-anchor" aria-hidden="true"></span>Vorhandene Romane und Referenzmaterialien importieren {#导入已有小说与参考资料}

## <span id="mit-unterstutzung-eines-lokalen-agenten-importieren" class="project-doc-anchor" aria-hidden="true"></span>Mit Unterstützung eines lokalen Agenten importieren {#让本地agent协助导入}

Wählen Sie gemäß der [MCP-Anleitung](/de/guides/local-agent-mcp) die Berechtigung aus. Wählen Sie dann in StoryForge die Datei aus, prüfen Sie die Kapitelaufteilung und mögliche Duplikate und begutachten Sie die Vorschläge. Für die Erstellung eines Langwerks aus einem Originaltext, das Anlegen einer Adaption und das Wiederherstellen einer vollständigen Sicherung gibt es jeweils eigene Funktionen. Fragen Sie nach einer Unterbrechung zuerst den ursprünglichen Vorgang ab, bevor Sie über die Fortsetzung entscheiden. Prüfen Sie zum Abschluss das erste und das letzte Kapitel des Werks. Die unten im Verlauf erwähnte Weiterentwicklung des vollständigen Originaltextimports erfolgt separat und wurde noch nicht zusammengeführt.

## <span id="verarbeitung-des-großen-textes-des-aktuellen-hauptstamms" class="project-doc-anchor" aria-hidden="true"></span>Verarbeitung des großen Textes des aktuellen Hauptstamms {#当前主干的大文本处理}

Einfache Textimporte werden nicht mehr durch überholte Software-Quoten von 5 MiB, 512 MiB oder 5.000.000 Zeichen vorzeitig blockiert, und unbekannte Modellkapazitäten werden nicht mehr standardmäßig auf ein 4k-Fenster gesetzt. Der vollständige Ursprung wird über begrenzte Dateilesuren beibehalten. Automatisches Planen erzwingt nicht mehr allein anhand von Kapazitätsmetadaten das Aufteilen, wobei manuelles Chunking weiterhin explizit ausgewählt werden kann. Tatsächliche Grenzen von Gerätespeicher, Speicherung und Modellendiensten können weiterhin zu Fehlern führen.

Prüfen Sie zuerst den Anfang und das Ende des Originals, den Quellbereich und die ursprünglichen Lauffehler, und entscheiden Sie dann, ob die aktuelle Eingabe wiederhergestellt oder angepasst werden soll. Das Abbrechen der Vorbereitung startet keinen Modellaufruf; erfolgreich abgeschlossene Schritte werden bei der Wiederherstellung nicht erneut gesendet; ältere Aufgaben überprüfen weiterhin ihren eigenen eingefrorenen Bereich, und unbekannte Ergebnisse werden nicht automatisch nachgesendet. Die unten genannten Datums behalten das Verhalten von damals bei; die nicht fusionierten Entwicklungen der neuen Version wie 'das gesamte Original als Kandidat vorbereiten' finden Sie im [Entwicklungsprotokoll](/de/updates/development-status) und sollten nicht mit dem aktuellen Importeinstieg vermischt werden.

## <span id="choose-between-two-import-routes-first" class="project-doc-anchor" aria-hidden="true"></span><span id="zwei-importwege-wahle-vor-dem-start-den-passenden" class="project-doc-anchor" aria-hidden="true"></span>Zwei Importwege: Wähle vor dem Start den passenden {#两条导入路线-先选对再操作}

### <span id="bring-in-your-own-prose-without-ai-extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="ich-mochte-nur-meinen-eigenen-manuskripttext-einfugen" class="project-doc-anchor" aria-hidden="true"></span>Ich möchte nur meinen eigenen Manuskripttext einfügen {#只想把自己的正文放进来}

1. Öffne „Lange Erzählung → Dokumentimport“, wähle die Originaldatei aus oder füge den Originaltext ein und warte, bis die lokale Extraktion abgeschlossen ist. Prüfe zuerst Anfang und Ende, die Kapitelüberschriften und die Aufteilung. Wenn die Vorschau nur den Anfang zeigt, heißt das nicht, dass das Original abgeschnitten wurde.
2. Wähle „Haupttext unverändert als neue lange Erzählung importieren“, prüfe die Anzahl der Kapitel und Zeichen und bestätige den Import. Bei diesem Verfahren werden keine Angaben zur Erzählwelt per KI extrahiert. Fehlen Überschriften, werden keine Kapitel anhand einer willkürlichen Zeichenzahl erzeugt.
3. Wenn das Zielwerk bereits existiert und du es ergänzen möchtest, prüfe das Werk auf Richtigkeit und achte auf doppelte Kapitel, bevor du „Neue Bände und Haupttext anhängen“ bestätigst. Beim Anhängen bleiben bestehende Inhalte erhalten. Ein erneuter manueller Import kann Duplikate erzeugen.
4. Kehre zur Bibliothek der langen Erzählungen zurück und öffne das Ergebnis. Prüfe das erste und das letzte Kapitel sowie die Absatzabstände, speichere eine vollständige Sicherung und lege eine separate Kopie der Originaldatei ab.

### <span id="extract-characters-settings-or-analyze-a-reference-with-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="wenn-die-ki-figuren-weltdetails-oder-referenzanalysen-extrahieren-soll" class="project-doc-anchor" aria-hidden="true"></span>Wenn die KI Figuren, Weltdetails oder Referenzanalysen extrahieren soll {#需要-ai-提取人物、设定或参考分析}

1. Schließen Sie die Textextraktion ab und prüfen Sie den Umfang. Richten Sie erst ein verfügbares Modell ein und wählen Sie dann den passenden Analysezweck.
2. Prüfen Sie die automatische oder manuelle Aufteilung in Abschnitte. Verfolgen Sie nach dem Start den Fortschritt und die Ergebnisse je Abschnitt. Starten Sie nicht mehrere Analysen desselben Buchs gleichzeitig.
3. Prüfen Sie auf der Seite zur Vorschlagsprüfung die Identität der Figuren, die Kapitelzuordnung, die Enzyklopädiekategorien und gleichnamige Einträge. Treffen Sie vor dem Bestätigen eine ausdrückliche Auswahl; nicht jede Vermutung ist eine feststehende Tatsache im Werk.
4. Unterscheiden Sie bei einem Fehler anhand des Berichts zwischen unbearbeiteten Einträgen, bestätigten Fehlern und unbekanntem Ausgang. Setzen Sie den ursprünglichen Lauf über die dafür freigegebene Option fort. Die Originale bleiben in der Sitzung erhalten. Die JSON-Sicherung enthält keine Kopien davon; laden Sie sie gesondert herunter und bewahren Sie sie auf.

Prüfe bei gescannten PDFs, komplexen Tabellen und mehrspaltigen Layouts zuerst von Hand, was extrahiert wurde. Wenn kein verwendbarer Text vorliegt, ersetze die OCR nicht durch wiederholte Modellaufrufe.


## <span id="confirming-and-recovering-import-parsing" class="project-doc-anchor" aria-hidden="true"></span><span id="bestatigung-und-wiederherstellung-der-importanalyse" class="project-doc-anchor" aria-hidden="true"></span>Bestätigung und Wiederherstellung der Importanalyse {#导入解析的确认与恢复}

Die Dokumentanalyse erzeugt zunächst einen wiederherstellbaren Vorschlag. Prüfe das Zielwerk, die Originaldatei und den Inhalt, bevor du die Übernahme bestätigst. Beim Neuladen oder Öffnen einer fehlgeschlagenen Aufgabe wird der ursprüngliche Versuch wiederhergestellt; beim Fortfahren wird nicht automatisch eine neue kostenpflichtige Anfrage gesendet. Wurde die Datei ersetzt oder hat sich die Quelle geändert, prüfe dies zuerst erneut. Die Referenzanalyse führt vorhandene Figuren nicht automatisch zusammen, und der Originaltext der Referenz bleibt lokal und privat. Siehe [Referenzanalyse](/de/features/longform/references), basierend auf [#307](https://github.com/yuanbw2025/storyforge/pull/307) und [#386](https://github.com/yuanbw2025/storyforge/pull/386).


Entscheide zuerst, wofür du das Material verwenden möchtest, und wähle dann den passenden Einstieg. Ein Backup zu importieren und einen Roman von der KI analysieren zu lassen sind zwei verschiedene Dinge.

| Material und Ziel | Einstieg | Kann ein Modell aufgerufen werden? |
| --- | --- | --- |
| StoryForge-Projekt wiederherstellen | JSON-Import unter Datensicherung und Wiederherstellung | Der Datenimport selbst benötigt keine KI |
| Vorhandenen Text als Material für eine lange Erzählung aufbereiten | Lange Erzählung → Dokumentimport | Inhaltsanalyse und Extraktion können KI nutzen |
| Referenzwerke studieren | Arbeitsbereich Lange Erzählung → Projektreferenzen und Analyse | Die KI-Analyse ruft ein Modell auf |
| Einen Roman als Vorlage für ein Drehbuch, einen Comic oder einen Motion Comic aufbereiten | Bereich Vorlagenwerk im jeweiligen Produkt | Bei der anschließenden Adaptionserstellung wird ein Modell aufgerufen |

## <span id="before-import" class="project-doc-anchor" aria-hidden="true"></span><span id="vor-dem-import" class="project-doc-anchor" aria-hidden="true"></span>Vor dem Import {#导入前}

Speichern Sie eine vollständige Sicherung des aktuellen Projekts. Bestätigen Sie das Zielwerk und die Zielwelt und prüfen Sie, ob die Datei private Informationen, API-Schlüssel oder Inhalte enthält, für die Sie keine Nutzungsrechte haben.

Welche Dokumentformate unterstützt werden, steht im aktuellen Dateiauswahldialog. Beim Import von Ausgangsmaterial für ein Drehbuch werden TXT, Markdown, DOCX und PDF akzeptiert. Bei gescannten PDFs ist nicht wie bei Textdateien davon auszugehen, dass der Haupttext extrahiert werden kann.

## <span id="during-import" class="project-doc-anchor" aria-hidden="true"></span><span id="wahrend-des-imports" class="project-doc-anchor" aria-hidden="true"></span>Während des Imports {#导入过程中}

Prüfen Sie zuerst den extrahierten Text, die Kapitelaufteilung und den ausgewählten Quellbereich, bevor Sie die Schritte starten, die KI erfordern. Längeres Material wird möglicherweise in Etappen analysiert. Starten Sie nicht mehrere Importe gleichzeitig, nur weil die Wartezeit länger ausfällt.

Sieh dir den Importfortschritt, die Vorschläge und die Berichte an. Prüfe vor dem Zusammenführen gleichnamige Figuren, doppelte Kapitel und die Zuordnung der Inhalte. Setze Figuren mit ähnlichen Namen nicht gleich.

## <span id="after-import" class="project-doc-anchor" aria-hidden="true"></span><span id="nach-dem-import" class="project-doc-anchor" aria-hidden="true"></span>Nach dem Import {#导入后}

Prüfe Anfang und Ende des Haupttexts, die Reihenfolge der Kapitel, die zentralen Figuren und die erzeugten strukturierten Materialien. Auch von der KI extrahierte Fakten können fehlerhaft sein. Lies daher vor dem Bestätigen die zugehörigen Belege.

Behalte bei der Adaption eines bestehenden Romans die Quelle des Originaltexts bei. Ändere den Quelldatensatz nicht direkt, nur um die Abschlussprüfung für die Adaption zu bestehen.

## <span id="older-backups" class="project-doc-anchor" aria-hidden="true"></span><span id="hinweis-zu-alten-sicherungen" class="project-doc-anchor" aria-hidden="true"></span>Hinweis zu alten Sicherungen {#旧备份提示}

Beim aktuellen Import von Sicherungen wird die Version geprüft; beliebige ältere Formate werden nicht akzeptiert. Bewahre die ursprüngliche Sicherung und die ursprüngliche Laufzeitumgebung auf und lies die [Hinweise zu Upgrades und Kompatibilität](/de/updates/compatibility). Ändere die JSON-Versionsnummer nicht manuell, um die Prüfung zu umgehen.

## <span id="when-some-analysis-chunks-fail" class="project-doc-anchor" aria-hidden="true"></span><span id="wenn-einige-analyseblocke-fehlschlagen" class="project-doc-anchor" aria-hidden="true"></span>Wenn einige Analyseblöcke fehlschlagen {#某些分析块失败时}

„Fehlgeschlagene Blöcke erneut versuchen“ im Bericht versucht die fehlgeschlagenen Teile erneut und fährt mit den noch nicht verarbeiteten Blöcken fort. Bereits erfolgreiche Blöcke werden nicht erneut geschrieben. Beim ausdrücklichen Fortsetzen beginnt für fehlgeschlagene Blöcke, die ihre Versuche aufgebraucht haben, eine neue, begrenzte Reihe von Versuchen.

Automatische Wiederholungen erfolgen nur, wenn der Dienst mit 503 antwortet, ausgelastet ist und ausdrücklich einen erneuten Versuch erlaubt. Pro Block sind insgesamt höchstens 3 Versuche möglich. Bei unvollständigem JSON, Autorisierungsproblemen oder unbekanntem Ergebnis wird die Verarbeitung angehalten und der Fehlerstatus beibehalten. Prüfe zuerst die Modellprotokolle und die Konfiguration, bevor du über einen manuellen Neuversuch entscheidest. Werte ein teilweises Parsergebnis nicht als vollständigen Erfolg.

## <span id="november-29-large-files-tables-and-original-chapters" class="project-doc-anchor" aria-hidden="true"></span><span id="_29-november-große-dateien-tabellen-und-die-ubernahme-von-originaltext-in-kapitel" class="project-doc-anchor" aria-hidden="true"></span>29. November: Große Dateien, Tabellen und die Übernahme von Originaltext in Kapitel {#_11月29日-大文件、表格与原文落章}

Der Dokumentimport unterstützt jetzt TXT- und MD-Dateien bis 512 MiB. Der lokale Index wird in Fenstern begrenzter Größe erstellt, und die Oberfläche zeigt nur den Anfang in der Vorschau. Die automatische Aufteilung richtet sich nach der gesamten Anfragekapazität der aktuellen Verbindung. Du kannst auch ausdrücklich die manuelle Aufteilung wählen. Beim Abbrechen der Vorbereitung wird keine kostenpflichtige Anfrage gestartet. Wenn du die Datei wechselst oder stattdessen Text einfügst, können alte Extraktionsergebnisse die neue Eingabe nicht überschreiben. Beim Fortsetzen werden dieselbe Originaldatei, derselbe Bereich und derselbe Prüfwert geprüft. Dabei werden weder die Datei erneut aufgeteilt noch Aufgaben mit unbekanntem Status erneut gesendet (#721/#724/#737).

Bei XLSX-Dateien ohne Makros lassen sich über den bestehenden Importprüfablauf Arbeitsblätter, Koordinaten, der Ausblendstatus, verbundene Zellen, die ursprünglichen Formeln und ihre zwischengespeicherten Werte, das Datumssystem und Verweise auf Zahlenformate extrahieren. Formeln werden nicht ausgewertet und externe Links nicht aufgerufen. Beschädigte oder verschlüsselte Dateien sowie Dateien mit fehlenden zwischengespeicherten Formelergebnissen oder ungültigen Beziehungen werden vollständig abgelehnt. Für Word steht eine schreibgeschützte Strukturansicht zum Abgleich von Überschriften, Absätzen und Tabellen zur Verfügung. Beim Abbruch eines PDF-Imports wird die Aufgabe freigegeben, ohne unvollständigen Quelltext auszugeben. Mehrspaltigkeit, Lesereihenfolge, Bilder und komplexe Layouts müssen weiterhin manuell geprüft werden. OCR wird dadurch nicht freigeschaltet (#777/#800/#801).

Wählen Sie auf der Dokumentenseite „Text unverändert als neue lange Erzählung importieren“. Bestätigen Sie die Kapitel- und Zeichenzahl, um die Kapitel direkt anzulegen, ohne die KI zur Extraktion von Weltdetails aufzurufen. Für die aktuelle eigenständige lange Erzählung können Sie auch „Neuen Band und Text anhängen“ bestätigen; bestehende Kapitel und Weltdetails bleiben erhalten. Wiederholte manuelle Importe erzeugen zusätzliche Kopien. Enthält der Originaltext keine Überschriften, werden nicht nach einer festen Zeichenzahl künstliche Kapitel erzeugt. Zeichen auf Leerzeilen bleiben wie im Original erhalten (#802/#846/#848).

Im Bericht kannst du „Originaldatei herunterladen“ wählen. Wenn du den fertigen Bericht schließt oder neu beginnst, wird nur der Dekodierungscache geleert. Die Originale bleiben in der ursprünglichen Sitzung und werden gemäß den Lebenszyklusregeln erst gelöscht, wenn du die Sitzung oder den Arbeitsbereich ausdrücklich bereinigst. JSON-Sicherungen enthalten keine Kopien dieser Originale. Bewahre die Quelldateien daher separat auf. Wenn der Download fehlschlägt, behalte das Original und beachte den angezeigten Hinweis, statt es durch erneutes Importieren zu überschreiben (#854).


## <span id="november-27-follow-up-check-duplicate-project-references" class="project-doc-anchor" aria-hidden="true"></span><span id="erganzung-vom-27-november-vor-dem-import-von-projektreferenzen-auf-duplikate-prufen" class="project-doc-anchor" aria-hidden="true"></span>Ergänzung vom 27. November: Vor dem Import von Projektreferenzen auf Duplikate prüfen {#_11月27日追加-项目参考导入前核对重复}

Wenn du auf „Projektreferenz importieren“ klickst, weist das System vor der Bestätigung auf Referenzen im aktuellen Werk hin, die denselben Namen oder denselben Fingerabdruck der Originaldatei haben. Prüfe zunächst das vorhandene Material und entscheide dann, ob du den Import fortsetzen oder abbrechen möchtest. Der Hinweis führt nichts automatisch zusammen, löscht oder überschreibt nichts und ruft nicht allein für die Prüfung ein Modell auf. Wechselst du die Datei oder das Zielwerk, öffnet eine veraltete Vorschau nicht nachträglich das Bestätigungsfenster.

Wenn vorhandene Referenzen nicht gelesen werden können, erscheint möglicherweise kein Hinweis. Sie können dennoch bestätigen. Ein fehlender Hinweis beweist nicht, dass es keine Duplikate gibt. Neu ist nur der Referenzabgleich innerhalb des Werks, nicht die Unterstützung für OCR oder XLSX oder die Mitnahme von Originalen in portablen Sicherungen. Grundlage: #689. Prüfen Sie vollständige Unterlagen und Dienste mit unbekannter Kapazität wie unter [Modellkonfiguration](/de/getting-started/model-config) beschrieben.


## <span id="november-25-text-layers-csv-grids-and-same-name-hints" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-november-textebene-csv-tabellen-und-hinweise-auf-gleiche-namen" class="project-doc-anchor" aria-hidden="true"></span>25. November: Textebene, CSV-Tabellen und Hinweise auf gleiche Namen {#_11月25日-文本层、csv-表格与同名提示}

Prüfen Sie nach dem Hochladen zunächst den Extraktionsstatus. Wenn kein kopierbarer Text erkannt wird, bleiben das Original und die unvollständige Sitzung erhalten; keine Aufteilung/Modellanalyse erfolgt. Optional können Sie kopierbaren Text anhängen oder manuell eingeben. Die aktuelle Version führt keine automatische OCR durch, und diesaktiviert auch keine zusätzliche XLSX-Unterstützung. CSV bietet eine schreibgeschützte Tabellenübersicht sowie eine Vorschau der ersten zehn Zeilen basierend auf Komma/Anführungszeichen/Zeilenumbruch-Struktur; fehlende Ausrichtung von Zeilen/Spalten oder fehlerhafte Anführungszeichen lösen eine Warnung aus, werden jedoch nicht für Sie korrigiert. Basierend auf #617/#619/#624.

Vor Beginn der Bestätigung kann auf vorhandene Kapitel mit demselben Titel hingewiesen werden. Prüfe gleichnamige Figuren auf der Seite zur abschnittsweisen Überprüfung bereits analysierter Vorschläge. Bei Enzyklopädievorschlägen beziehen sich die Hinweise auf dieselbe Kategorie und Weltgruppe. Lege bei mehreren Welten zuerst die Zielgruppe fest. Wenn keine Gruppe ausgewählt wurde oder sie sich nicht bestimmen lässt, rate nicht, wohin ein Eintrag gehört. Die Hinweise dienen nur der Überprüfung. Die bisherigen Regeln für Bestätigung, Abbruch, Deduplizierung und Schreiben gelten weiter. Hinweise führen nicht dazu, dass Einträge stillschweigend überschrieben oder gelöscht werden. Grundlage: #628/#633/#637/#644/#648.

Die Eingabe für die Dokumentanalyse richtet sich nach der bestätigten Verbindungskapazität und der Vorprüfung der gesamten Anfrage. Bei unbekannter Kapazität dient der frühere Wert von 100.000 als Richtwert, nicht als allgemeine Obergrenze. Anfragen, die die tatsächliche Kapazität überschreiten, können weiterhin vor dem Versand abgelehnt werden; Originaltext und eingefrorener Bereich bleiben erhalten. Grundlage: #625/#629.

## <span id="november-23-full-source-entry-extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="_23-november-eintrage-aus-vollstandigen-quellen-extrahieren" class="project-doc-anchor" aria-hidden="true"></span>23. November: Einträge aus vollständigen Quellen extrahieren {#_11月23日-完整来源的词条提取}

Für die Aufteilung von Weltenbau-Material zu langen Erzählungen in Einträge werden fortsetzbare V2-Aufgaben verwendet: Sende zuerst den vollständigen Originaltext. Unterteile ihn nur dann entlang der festgeschriebenen Absatzgrenzen, wenn eine tatsächliche Kapazitätsgrenze oder eine unvollständige Ausgabe nachgewiesen ist. Ein und dieselbe Stammaufgabe führt nur Material zusammen, das tatsächlich gesendet wurde und dessen Herkunft überprüfbar ist. Feldkonflikte, Material aus anderen Aufgaben oder gefälschte Herkunftsangaben verhindern die Fortsetzung. Bereits etablierte Einträge werden nicht automatisch überschrieben.

Der Vorschlag, die Änderungen des Autors und die ursprüngliche Antwort bleiben in derselben Beweiskette. Beim Aktualisieren wird die bereits bezahlte Antwort ohne erneute Anfrage wiederhergestellt. Neue Aufgaben und noch nicht gesendete Anfragen aus alten Vorlagen werden getrennt geprüft. Alte Anfragen mit unbekanntem Ausgang werden nicht erneut gesendet, alte Originale nicht umgeschrieben. Schließen sich Aufgaben auf verschiedenen Seiten gegenseitig aus, bearbeiten Sie zuerst die ursprüngliche Aufgabe. Beginnen Sie erst dann eine neue, wenn Sie die ursprüngliche ausdrücklich aufgegeben haben. Grundlage: #567.

Der Hauptzweig behält bei gültigen langen Kandidaten sämtliche Abschnitte, Annahmen, Quellen und Prüffragen bei, ohne dass das Ende wegen der alten gemeinsamen Mengenobergrenze abgeschnitten wird. Identität, Verweise, blocking und die ausdrückliche Übernahme durch den Autor werden weiterhin streng geprüft. Diese Änderung bedeutet nicht, dass die Mengen- und Textgrenzen für alle eigenständigen Produkte aufgehoben wurden. Grundlage: #565/#573.

## <span id="november-21-complete-request-preflight" class="project-doc-anchor" aria-hidden="true"></span><span id="_21-november-vorabprufung-der-vollstandigen-anfrage" class="project-doc-anchor" aria-hidden="true"></span>21. November: Vorabprüfung der vollständigen Anfrage {#_11月21日-完整请求预检}

Die Dokumentanalyse prüft die benötigte Kapazität vorab anhand des vollständigen, tatsächlich gerenderten Prompts, des Kategorienkatalogs, des vorhandenen Kontexts und der Anbieteroptionen, statt nur die Länge des Quelltexts zu prüfen. Bei einer Ablehnung bleiben der Quelltext und der eingefrorene Wiederherstellungsumfang erhalten. Der neue Umfangsplaner und die reinen Verträge für das Wurzelverzeichnis der Arbeitsbereichssicherungen und die Importprüfung dienen nur als Grundlage: Sie sind nicht an die produktive Schreibkomponente für Importe angebunden und bieten keinen neuen Einstiegspunkt für den ausschließlichen Import von Welten. Grundlage: #538 und #562.

## <span id="november-19-original-chapters-and-extraction-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-november-originalwerk-in-kapitel-gliedern-und-parsing-wiederherstellen" class="project-doc-anchor" aria-hidden="true"></span>19. November: Originalwerk in Kapitel gliedern und Parsing wiederherstellen {#_11月19日-原作分章与解析恢复}

Beim Neuimport eines Originalwerks werden Überschriften Zeile für Zeile erkannt, um die tatsächlichen Kapitel zu ermitteln. Vorwort und ursprüngliche Zeichenbereiche bleiben erhalten. Gibt es keine Überschriften, wird der Text weiterhin in zusammenhängende Blöcke aufgeteilt, ohne bestehende Werke umzuschreiben. Die Obergrenzen bleiben bei 5 MiB für TXT/MD-Dateien und 5.000.000 UTF-16-Zeichen für das Originalwerk. Eine erfolgreiche Extraktion oder Kapitelaufteilung bedeutet nicht, dass das Modell das gesamte Werk Wort für Wort analysiert hat. Referenz: #479.

Die strukturierte Extraktion aus Quellmaterial ermittelt zuerst den tatsächlichen Aufgabenpfad und bindet dann Strukturparameter, Kapazität und Anfrage an dasselbe Modell. Bei ausdrücklicher Ablehnung stoppt sie. Bei unterbrochenem Datenstrom oder unbekanntem Ergebnis bleibt der Zustand erhalten; die ursprüngliche Aufgabe wird zuerst geprüft, ohne die Anfrage automatisch erneut zu senden. Das vorübergehende Parsen bei der Umwandlung von HTML in Klartext löst kein Laden von Bildern oder Videos mehr aus. Dies ist kein vollwertiger Markdown-Editor. Grundlage: #503/#496.
