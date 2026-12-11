<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="costs-tokens-and-saving-money" class="project-doc-anchor" aria-hidden="true"></span><span id="kosten-tokens-und-spartipps" class="project-doc-anchor" aria-hidden="true"></span>Kosten, Tokens und Spartipps {#费用、token-与省钱方法}

## <span id="inspect-an-actual-usage-record" class="project-doc-anchor" aria-hidden="true"></span><span id="das-verbrauchsprotokoll-selbst-prufen" class="project-doc-anchor" aria-hidden="true"></span>Das Verbrauchsprotokoll selbst prüfen {#实际查一次消耗记录}

Öffnen Sie „Lange Erzählung → Allgemeine Einstellungen → Nutzungsstatistik“ (Seitentitel: „Verbrauchsstatistik“). Wählen Sie zuerst zwischen dem aktuellen Projekt und allen Einträgen. Suchen Sie dann die letzte Aufgabe anhand der Uhrzeit. Prüfen Sie Aufgabentyp, Eingabe- und Ausgabetoken, Modell und erfasste Kosten. Finden Sie die Aufgabe nicht, prüfen Sie zuerst den Filterbereich und ob tatsächlich ein Modell aufgerufen wurde. Einen Vorschlag anzusehen, Text zu kopieren oder eine vorhandene Originalantwort wiederherzustellen löst keinen zweiten identischen Aufruf aus.

Die Oberfläche rechnet US-Dollar und chinesische Yuan zum eingestellten Wechselkurs um. Das betrifft nur die Anzeige, nicht den tatsächlich vom Anbieter abgebuchten Betrag. Fehlt der Preis oder der genaue Verbrauch, bedeutet ein Nullwert nicht, dass die Nutzung kostenlos war. Bewahren Sie Zeitangaben, Modellangaben und Ausführungsprotokolle bis zum Abgleich mit der Anbieterrechnung auf. Wählen Sie zur Prüfung der Kosten nicht als Erstes „Verbrauchsverlauf löschen“. Das Löschen ist unwiderruflich, erstattet keine Kosten und storniert keine Anfragen beim Anbieter.

Um Kosten zu senken, beschränke die Aufgabe zunächst auf einen Absatz, ein Kapitel oder eine Einstellung. Prüfe das Ergebnis des vorherigen Schritts, bevor du im nächsten etwas produzierst. Wenn die Aufgabe stoppt, das Zeitlimit überschreitet oder einen unbekannten Status hat, prüfe zuerst die ursprüngliche Aufgabe. Eine neue Anfrage kann trotzdem separat berechnet werden.


## <span id="zuerst-aufrufzahlen-fur-die-gesamte-buchaufgabe-uberprufen" class="project-doc-anchor" aria-hidden="true"></span>Zuerst Aufrufzahlen für die gesamte Buchaufgabe überprüfen {#全书任务先核对调用数}

Die Funktion "Lange Erzählung auf einen Klick" von Lu Nüang ist standardmäßig auf 1.000.000 Zeichen Haupttext, 21 Bände und 334 Kapitel eingestellt. Die Oberfläche schätzt 691 Modellaufrufe; Einstellungen, Band-/Kapitelplanung, Haupttext und Übergabedaten rufen das Modell ab, und Formatkorrekturen oder ergänzende Schreibungen können die Anzahl erhöhen. Reduzieren Sie zuerst Ihr Ziel in "Längeneinstellungen" und nutzen Sie kurze Probebeispiele, um zu entscheiden, ob Sie fortfahren möchten. Siehe [Vollständiger erster Buchentwurf – Bedienung](/de/guides/assistant#one-click-book).

Nach der Aufhebung der Token-Kapazitätsabfangung auf der Softwareseite können vollständige Materialien zu höheren Eingabekosten führen. Messreserven sind keine harten Ausgangsgrenzen und geschätzte Aufrufe sind keine endgültigen Rechnungen; Genehmigungen für Kosten und Aufrufanzahl, explizite Konsumtionsbeschränkungen des Autors und tatsächliche Diensteinstellungen bleiben in Kraft. Die Wiederherstellung bestehender ursprünglicher Antworten sendet nicht erneut; wenn das Ergebnis unbekannt ist, wird die ursprüngliche Aufgabe beibehalten.

## <span id="which-operations-may-cost-money" class="project-doc-anchor" aria-hidden="true"></span><span id="welche-aktionen-konnen-kosten-verursachen" class="project-doc-anchor" aria-hidden="true"></span>Welche Aktionen können Kosten verursachen? {#哪些操作可能产生费用}

| Vorgang | Modellkosten |
| --- | --- |
| Vorhandenen Haupttext manuell bearbeiten oder ansehen | Kein Modellaufruf erforderlich |
| Dateiunterschiede prüfen, synchronisieren, Strukturen validieren und wiederherstellen | Wird lokal ausgeführt und verbraucht keine KI-Token |
| KI-Generierung, Weiterschreiben, Extraktion, Erlernen des Schreibstils und semantische Prüfung | Modellaufruf; Abrechnung durch den Anbieter |
| Bilder, Audio und ähnliche Medien generieren | Abrechnung durch den jeweiligen Dienst; Text-Token allein geben keinen Aufschluss über die Kosten |
| Deterministische Formatkonvertierung und Bündeln vorhandener Materialien | Die lokale Verarbeitung selbst erfordert kein Modell |

## <span id="understanding-tokens" class="project-doc-anchor" aria-hidden="true"></span><span id="wie-sind-tokens-zu-verstehen" class="project-doc-anchor" aria-hidden="true"></span>Wie sind Tokens zu verstehen? {#token-应该怎样看}

Die Eingabe umfasst die Anforderungen dieser Aufgabe und das tatsächlich gelesene relevante Material. Die Ausgabe ist der vom Modell erzeugte Inhalt. Für chinesische Schriftzeichen und Tokens gibt es keinen festen Umrechnungsfaktor, der für alle Modelle gilt.

Sieh dir die Nutzungsstatistiken und die Aufzeichnungen zu den tatsächlich verwendeten Modellen in der App an und gleiche sie dann mit der Rechnung des Anbieters ab. Fehlen genaue Nutzungs- oder Preisangaben, darf eine Schätzung nicht als Abrechnungsbetrag gelten. Berechne die aktuellen Kosten nicht anhand alter Preislisten.

## <span id="control-costs-in-this-order" class="project-doc-anchor" aria-hidden="true"></span><span id="reihenfolge-der-schritte-zur-kostenkontrolle" class="project-doc-anchor" aria-hidden="true"></span>Reihenfolge der Schritte zur Kostenkontrolle {#控制费用的顺序}

1. Teste das Modell an einer kleinen Aufgabe, bevor du ein ganzes Kapitel oder Werk bearbeitest.
2. Lege den Umfang der Änderungen fest. Für die Korrektur einer Dialogpassage musst du nicht das ganze Kapitel neu generieren.
3. Prüfe, ob die Quellen stimmen und genügend Material vorliegt, um unnötige Wiederholungsversuche zu vermeiden.
4. Bestätige zuerst die vorgelagerten Vorschläge und generiere erst dann die darauf aufbauenden Ergebnisse, damit du nicht weiter Geld für den falschen Ansatz ausgibst.
5. Lege getrennte Budgets für Text, Bilder und Audio fest und bestätige das Storyboard, bevor du den Comic produzierst.
6. Prüfe bei einem Fehler zuerst die Authentifizierung, das Guthaben, die Anfragelimits und den Netzwerkstatus.

Der formale Kreativworkflow setzt Grenzen für Korrekturen und Wiederholungsversuche. Ein vollständiger Produktworkflow kann jedoch mehrere Aufgaben umfassen. Das bedeutet nicht, dass das Modell für das gesamte Werk höchstens ein- oder zweimal aufgerufen werden darf.

## <span id="models-and-context" class="project-doc-anchor" aria-hidden="true"></span><span id="modelle-und-kontext" class="project-doc-anchor" aria-hidden="true"></span>Modelle und Kontext {#模型与上下文}

Ein größerer Kontext-Window bedeutet nicht, dass jedes Material gesendet werden sollte. Wählen Sie ein passendes Modell, verwenden Sie präzise Kapitelzuweisungen und bestätigtes Material; Retrieval hilft beim Auffinden von Referenzen, ersetzt aber nicht die Autorenprüfung.

Bei lokalen Modellen fallen möglicherweise keine externen Gebühren pro Token an. Kosten für Hardware, Speicher, Zeit und Strom entstehen trotzdem.

Die Modellpreise und Erfahrungsberichte aus dem alten WPS sind im [Leitfaden zu früheren Kosten](/de/archive/token-cost-2026-07-06) festgehalten und dienen nicht als aktuelle Kaufempfehlung.

Weiterlesen: [Modellkonfiguration](/de/getting-started/model-config) · [Fehlerbehebung](/de/guides/troubleshooting).

## <span id="november-27-follow-up-automatic-output-and-image-recovery-charges" class="project-doc-anchor" aria-hidden="true"></span><span id="nachtrag-vom-27-november-automatische-ausgabe-und-kosten-der-bildwiederherstellung" class="project-doc-anchor" aria-hidden="true"></span>Nachtrag vom 27. November: Automatische Ausgabe und Kosten der Bildwiederherstellung {#_11月27日追加-自动输出与图片恢复费用}

Mit #681 wurden die alten Text- und Mengenquoten sowie die zusätzliche feste Ausgabegrenze aus dem gemeinsamen Verarbeitungspfad für Langinhalte entfernt. Gemäß #695 ignorieren neue Anfragen auch die alten globalen, voreinstellungsbezogenen und anfragespezifischen API-Ausgabegrenzen. Die tatsächliche Dienstkapazität, die ausdrückliche Ausgabenfreigabe, das Guthaben und die Berechtigungen gelten weiterhin. Die angestrebte Inhaltslänge einer Aufgabe und die API-Ausgabegrenze sind separate Einstellungen. Unbekannte Kapazität bedeutet nicht unbegrenzte Kapazität: Der Dienst kann die vollständige Anfrage weiterhin ablehnen. Die Nutzung wird anhand der tatsächlichen Antwort erfasst. Beim Wiederherstellen einer bereits zurückgegebenen Chatantwort werden die ursprünglichen Abrechnungsdaten wiederverwendet, ohne die Anfrage erneut zu senden.

Bei jedem Klick auf „Generieren“ für das Cover eines Werks wird höchstens eine POST-Anfrage für ein Bild gesendet. „Zurückgegebenes Bild wiederherstellen“ und „Bild aus gespeicherter Originalantwort wiederherstellen“ verarbeiten nur vorhandene Ergebnisse. Wenn du nicht weiter wartest oder das Ergebnis unbekannt ist, heißt das nicht, dass keine Kosten angefallen sind. „Neues Bild generieren“ sendet eine weitere Anfrage, deren Kosten unbekannt sind. Prüfe erst die ursprüngliche Aufgabe und den Vorschlag, bevor du entscheidest, ob du eine weitere Anfrage sendest. Grundlage: #681/#685.


## <span id="november-25-forecasts-limits-and-actual-usage" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-november-prognose-obergrenze-und-tatsachlicher-verbrauch" class="project-doc-anchor" aria-hidden="true"></span>25. November: Prognose, Obergrenze und tatsächlicher Verbrauch {#_11月25日-预测、上限与实际用量}

Teamreserven und Schätzwerte in der Oberfläche dienen der Abrechnung und der Vorabprüfung der Berechtigung. Sie werden nicht mehr automatisch zur Inhaltsobergrenze für jede Weiterleitung. Für tatsächliche Anfragen gelten weiterhin die ausdrücklich vom Autor oder von der Vorlage gesetzten Obergrenzen, die Einschränkungen des Skills oder Protokolls, das verfügbare Guthaben und die Dienstkapazität. Längere Aufgaben können mehr Tokens verbrauchen. Notwendige Komprimierungen, Überarbeitungen und in Schritte aufgeteilte Anfragen verursachen ebenfalls tatsächlichen Verbrauch. Reserven für Änderungen des Umfangs richten sich nach dem eingefrorenen Vertrag. Ungültige Budgets führen ausdrücklich zu einem Fehler. Weder „automatisch“ noch das Entfernen alter Festwerte bedeutet kostenlos oder unbegrenzt. Grundlage: #604/#607/#614/#615.

Die KI von StoryForge nutzt den Modelldienst, den du selbst konfigurierst. Die Kosten hängen vom Anbieter, vom tatsächlich verwendeten Modell und von der Anfrage ab. Das Projekt bietet kein einheitliches kostenloses Kontingent für die Modellnutzung an.
