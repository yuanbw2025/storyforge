---
productId: authoring.nodes
status: preview
lastVerified: 2026-12-27
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="node-authoring" class="project-doc-anchor" aria-hidden="true"></span><span id="kreatives-arbeiten-mit-knoten" class="project-doc-anchor" aria-hidden="true"></span>Kreatives Arbeiten mit Knoten {#节点创作}

## <span id="einen-absatz-uberarbeiten-und-das-original-prufen" class="project-doc-anchor" aria-hidden="true"></span>Einen Absatz überarbeiten und das Original prüfen {#只修一段-如何确认原稿有没有变}

1. Wähle den Knoten für die Prüfung des gesamten Kapitels und klicke auf „Bis zu diesem Knoten ausführen“. Sobald der schreibgeschützte Bericht in der Kandidatenausgabe erscheint, klicke auf „Probleme anzeigen und dieses Kapitel überarbeiten“. Ist die Schaltfläche deaktiviert, prüfe, ob der Bericht für dieses Kapitel vorliegt.
2. Markiere nur die betroffenen Absätze. Gib unter „Überarbeitungsanforderungen“ an, was bleiben muss. Beispiel „Entferne nur die Schreibanweisung am Ende des zweiten Absatzes. Behalte den Namen der unterzeichnenden Person und den Betrag bei.“ Klicke auf „Überarbeitung erstellen und nachprüfen“.
3. Vergleiche die Vorschau mit dem Original. Der Kapiteltext ist noch unverändert. Wenn alles stimmt, klicke auf „Übernahme bestätigen“. Sobald der schreibgeschützte Eintrag erscheint, öffne dasselbe Kapitel im Schritt-für-Schritt-Modus und prüfe Namen und Betrag.

Das Prüffenster bleibt geöffnet, wenn der gespeicherte Graph unverändert eingelesen wird. Haben sich Eingaben oder Quellen geändert, prüfe das Kapitel und die Verbindungen, bevor du über einen neuen Lauf entscheidest.

## <span id="wenn-das-ziel-eines-pausierten-laufs-geloscht-wurde" class="project-doc-anchor" aria-hidden="true"></span>Wenn das Ziel eines pausierten Laufs gelöscht wurde {#断点目标被删除时}

Wurde der ursprüngliche Zielknoten nach einer Pause oder einem Fehler gelöscht, ist Lauf fortsetzen mit Begründung deaktiviert; vorhandene Ergebnisse bleiben lesbar. Prüfen Sie zuerst den aktuellen Graphen und den gespeicherten Lauf. Wählen Sie für einen bewussten Neustart Alle ausführen: Das erzeugt einen neuen Lauf und kann das Modell erneut aufrufen. Die Wiederaufnahme wird nicht stillschweigend zum vollständigen Neustart; alte Läufe bleiben erhalten. Behandeln Sie gemeldete Quellen-, Graphidentitäts- und Speicherkonflikte.

## <span id="walkthrough-generate-one-field-and-verify-it-in-step-mode" class="project-doc-anchor" aria-hidden="true"></span><span id="zum-mitmachen-nur-ein-feld-generieren-dann-zuruckgehen-und-es-schritt-fur-schritt-prufen" class="project-doc-anchor" aria-hidden="true"></span>Zum Mitmachen: Nur ein Feld generieren, dann zurückgehen und es Schritt für Schritt prüfen {#跟着做-只生成一个字段-再回分步骤核对}

1. Öffne für dieselbe lange Erzählung „Schreiben mit Knoten“. Wähle zunächst einen integrierten Feldknoten mit engem Umfang, etwa für ein einzelnes Feld des Erzählkerns. Prüfe Zielwerk und Feld, statt auf einer leeren Arbeitsfläche gleich das ganze Buch aufzubauen.
2. Wähle den Knoten aus, um seine Einstellungen zu sehen. Fehlt Material, verbinde einen registrierten Quellknoten mit einem kompatiblen Eingang. Prüfe, ob die Eingabe tatsächlich aus diesem Werk stammt; die Farbe der Verbindung reicht dazu nicht aus.
3. Gib unter „Generierungsanforderungen“ an, was erhalten bleiben soll und welche Lücke diesmal zu schließen ist. Für eine eigene Vorlage verbindest du eine „Prompt-Vorlage“ mit dem Prompt-Eingang, wählst die Vorlage aus, füllst die Pflichtvariablen aus und speicherst den aktuellen Graphen. Ein Vorlagenwechsel an dieser Stelle ändert nicht die globale Standardvorlage.
4. Nutze „Bis zu diesem Knoten ausführen“ und prüfe zuerst die tatsächlichen Ein- und Ausgaben. Vollständige Verbindungen bedeuten nur, dass die Struktur ausführbar ist; sie belegen nicht, dass Welt, Figuren und erzählerische Bedeutung richtig wiedergegeben werden.
5. Lies und bearbeite den Vorschlag im Bereich für Vorschläge und Belege. Warte, bis er gespeichert ist, und nimm ihn dann ausdrücklich an. Kehre im schrittweisen Ablauf zum selben Feld zurück und prüfe den verbindlichen Inhalt. Eine Ausgabe auf der Arbeitsfläche belegt nicht, dass der Inhalt verbindlich eingetragen wurde.
6. Hat sich die Quelle oder das Feld geändert, nimm den alten Vorschlag nicht mehr an und lies den Hinweis zur veralteten Fassung. Änderungen ohne Einfluss auf die Eingabe, etwa nur an Koordinaten oder Anzeigetiteln, sind kein Grund, das Manuskript umzuschreiben.

**Häufige Blockaden:** Wenn kein Port verfügbar ist, prüfe zuerst die Semantik des Knotens. Wenn Vorlagenvariablen fehlen, ergänze sie zuerst. Wenn bereits ein Wiederherstellungsauftrag vorliegt, öffne zuerst das ursprüngliche Ergebnis. Wenn beim Import eines alten Prompt-Workflows ein inkompatibles Manifest auftaucht, behalte den ursprünglichen Workflow bei und baue ihn manuell neu auf. Nicht unterstützte Teile werden nicht automatisch übersprungen.


## <span id="field-versions-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="feldversionen-und-wiederherstellung" class="project-doc-anchor" aria-hidden="true"></span>Feldversionen und Wiederherstellung {#字段版本与恢复}

Bei der formalen Erstellung der Felder für die Weltgestaltung und den Kern der Geschichte bleiben Kandidatenversionen, Autorenentwürfe und Aufzeichnungen über die Annahme erhalten. Prüfe zuerst die Kandidatenversion und ihre tatsächlichen Quellen, bevor du sie ausdrücklich annimmst. Wenn du nur Anzeigeeigenschaften wie die Position oder den Titel eines Knotens änderst, prüfe die Wiederaufnahme weiterhin anhand der ursprünglichen Ausführungseingaben. Wenn du den Ausführungsgraphen, die Konfiguration oder die Quellen änderst, prüfe erneut, ob das Ergebnis veraltet ist. Wird ein bereits bestätigtes Ergebnis erneut bestätigt, wird der ursprüngliche Bestätigungsbeleg wiederverwendet. Folge bei anderen Knotengruppen den Wiederaufnahmehinweisen am jeweiligen Einstiegspunkt. Siehe [PR #255](https://github.com/yuanbw2025/storyforge/pull/255).

## <span id="when-to-use-it" class="project-doc-anchor" aria-hidden="true"></span><span id="wann-ist-der-einsatz-sinnvoll" class="project-doc-anchor" aria-hidden="true"></span>Wann ist der Einsatz sinnvoll? {#适合什么时候使用}

Wenn du mit der schrittweisen langen Erzählung bereits vertraut bist und einen Generierungslauf aufschlüsseln, Zwischenmaterial wiederverwenden oder die Eingaben vor- und nachgelagerter Schritte prüfen möchtest, probiere einen Workflow mit kleinerem Umfang aus.

Für das tägliche Schreiben kannst du weiterhin [Lange Erzählung Schritt für Schritt](/de/features/longform/) nutzen.

## <span id="recommended-trial" class="project-doc-anchor" aria-hidden="true"></span><span id="empfehlungen-zum-ausprobieren" class="project-doc-anchor" aria-hidden="true"></span>Empfehlungen zum Ausprobieren {#推荐试用方式}

1. Speichere zuerst eine vollständige Sicherung und wähle dann eine kleine Aufgabe.
2. Prüfe, welche Eingaben der offizielle Knoten oder die offizielle Vorlage benötigt, und verknüpfe das erforderliche Material.
3. Führe die Aufgabe Schritt für Schritt aus und prüfe dabei die tatsächlichen Eingaben und Ausgaben jedes Schritts.
4. Wenn du in das offizielle Werk schreiben musst, bestätige den Vorschlag über eine dafür zugelassene Funktion.
5. Kehre zur Schrittansicht zurück und prüfe das offizielle Ergebnis.

Offizielle Knoten nutzen die Funktionen, Werke und den Gedächtnisbestand aus dem Bereich der langen Erzählung mit. Entwürfe experimenteller Knoten können nicht direkt zum Kanon werden.

## <span id="current-limitations" class="project-doc-anchor" aria-hidden="true"></span><span id="aktuelle-einschrankungen" class="project-doc-anchor" aria-hidden="true"></span>Aktuelle Einschränkungen {#当前限制}

Eine Verbindung zwischen beliebigen Knoten ist nicht automatisch semantisch korrekt, und die Vorschaufläche ist keine zweite, unabhängige Datenbank für das Werk. Wenn eine Verbindung ungültig ist, Eingaben veraltet sind oder Berechtigungen fehlen, behebe das Problem gemäß den Hinweisen, bevor du den Vorgang erneut ausführst.

Weiterlesen: [KI-Vorschläge und Wiederherstellung](/de/guides/ai-workflow).

## <span id="continuing-with-old-prompt-workflows" class="project-doc-anchor" aria-hidden="true"></span><span id="so-verwendest-du-den-bisherigen-prompt-workflow-weiter" class="project-doc-anchor" aria-hidden="true"></span>So verwendest du den bisherigen Prompt-Workflow weiter {#旧提示词工作流怎样继续使用}

Alle produktiven Knoten für lange Erzählungen liegen unter „Arbeitsbereich für lange Erzählungen → Knoten erstellen“. Die alten Abläufe der Prompt-Bibliothek bleiben unter „Prompt-Experimente“ erhalten und können weiterhin bearbeitet, kopiert, importiert und exportiert werden. Experimente sind standardmäßig deaktiviert. Eine manuelle Aktivierung gilt nur, bis die aktuelle Ansicht geschlossen wird. Ergebnisse lassen sich kopieren oder exportieren, aber nicht direkt in das produktive Werk übernehmen. Aus nützlichen Inhalten lassen sich über die Extraktion von Welt- und Hintergrunddetails Vorschläge erzeugen und nach Bestätigung speichern.

Wähle beim alten Workflow „In formale Knoten umwandeln“, um zunächst die Zuordnung der Schritte und Verbindungen anzusehen. Wenn der Workflow kompatibel ist, klicke auf „Kopie als formale Knoten bestätigen“, um eine Kopie für das aktuelle Werk zu erstellen. Der ursprüngliche Workflow und seine Konfiguration bleiben erhalten. Feste Vorlagen, benutzerdefinierte Variablen sowie nicht unterstützte Ziele oder Verbindungen werden einzeln gemeldet und blockieren die Umwandlung. Behalte den ursprünglichen Workflow und richte diese Teile manuell auf der formalen Arbeitsfläche ein. Eine nur teilweise Umwandlung wird nicht als Erfolg gemeldet.

## <span id="node-maintenance-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="wartung-und-wiederherstellung-von-knoten" class="project-doc-anchor" aria-hidden="true"></span>Wartung und Wiederherstellung von Knoten {#节点维护与恢复}

Die folgenden Verbesserungen wurden über [PR #115](https://github.com/yuanbw2025/storyforge/pull/115) ausgeliefert. Maßgeblich für die vollständigen Prüfergebnisse und den Merge-Status ist der PR; das Live-Deployment wird separat überprüft:

- Bei Knoten mit einem einzelnen Feld lassen sich „Generierungsanforderungen“ eingeben. Die Knotenbibliothek ist durchsuchbar. Experimentelle Entwürfe sind standardmäßig ausgeblendet.
- „Bis zu diesem Knoten ausführen“ verarbeitet nur diesen Knoten und die erforderlichen vorgelagerten Knoten. Andere unfertige Zweige können als Entwürfe bestehen bleiben.
- Änderungen an Vorschlägen und die Versionsauswahl werden automatisch gespeichert. Vor einem Moduswechsel wartet die Anwendung, bis der Speichervorgang abgeschlossen ist. Schlägt er fehl, bleiben Ihre Eingaben erhalten. Abgelehnte Vorschläge werden nicht ins Werk übernommen. Angenommene und abgelehnte Ergebnisse bleiben schreibgeschützt.
- Bei einem Knoten mit festgelegter Zielfigur können Sie die Annahme eines Vorschlags bestätigen und anschließend zur Schritt-für-Schritt-Seite zurückkehren, um dieselbe Figur zu prüfen. Ändern sich der ursprüngliche Entwurf oder das Ziel, kann ein veralteter Vorschlag sie nicht überschreiben.
- Nach einer Unterbrechung durch Neuladen werden zuerst die gespeicherten Ergebnisse wiederhergestellt. Die Wiederherstellung selbst ruft das Modell nicht auf. Um die Produktion fortzusetzen, ist eine separate Aktion erforderlich.
- Auf Smartphones werden die Knotenbibliothek, die Arbeitsfläche, die Knoteneinstellungen sowie Vorschläge und Nachweise in getrennten Ansichten angezeigt. Beim Wechsel der Ansicht bleiben Änderungen erhalten.

In diesem automatisierten Testlauf wurden isolierte Modellantworten verwendet. Er gibt keinen Aufschluss über die tatsächliche literarische Qualität. Die vollständige Abnahme aller offiziellen Vorlagen für lange Erzählungen über alle Modi hinweg steht noch aus. Mehr dazu unter [In Entwicklung](/de/updates/development-status).

## <span id="free-graph-editing-and-prompt-selection" class="project-doc-anchor" aria-hidden="true"></span><span id="freie-anordnung-und-auswahl-der-prompts" class="project-doc-anchor" aria-hidden="true"></span>Freie Anordnung und Auswahl der Prompts {#自由编排与提示词选择}

Die folgenden Aktionen gehören zu den Verbesserungen der Knotenvorschau in PR #115. Für die Onlineversion ist der Stand der entsprechenden Bereitstellung maßgeblich.

1. Klicke auf einen Knoten in der Knotenbibliothek oder ziehe ihn auf die Arbeitsfläche. Alternativ kannst du auf eine freie Stelle der Arbeitsfläche rechts- oder doppelklicken und nach einem Knoten suchen, den du erstellen möchtest.
2. Ziehe von einem Eingangsport flussaufwärts oder von einem Ausgangsport flussabwärts. Lasse auf einer freien Stelle los, suche nach einem kompatiblen Knoten und wähle ihn aus. Das System erstellt den Knoten und verbindet den ausgewählten Port. Du kannst auch direkt zu einem kompatiblen Port an einem vorhandenen Knoten ziehen.
3. Wähle einen Knoten aus und trenne und erneuere die Verbindung unter „Verbundene Leitungen“. Mit Escape kannst du den Auswahldialog schließen. Über die Symbolleiste der Arbeitsfläche kannst du hinein- oder herauszoomen oder wieder auf 100 % zurückstellen.
4. Ziehe vom Prompt-Eingang des Generierungsknotens, um „Prompt-Vorlage“ aufzurufen. Suche dann nach einer integrierten oder einer eigenen Vorlage. Nach der Auswahl kannst du die Vorlagenparameter anpassen, die Pflichtvariablen und „Ergänzungen für diesen Durchlauf“ ausfüllen oder den Prompt dieses Knotens aufklappen und bearbeiten.
5. Die Vorlagenversion und deine Anpassungen werden mit dem aktuellen Graphen gespeichert. Die globale Vorlage bleibt unverändert. Klicke auf „Speichern“ und warte, bis „Gespeichert“ angezeigt wird, bevor du die Seite neu lädst. Ergänze zuerst fehlende Pflichteingaben. Das Modell errät sie nicht für dich.
6. Steuerknoten für Temperatur, Ausgabe-Tokens, Anzahl der Vorschläge und ähnliche Einstellungen werden wirksam, sobald sie mit den entsprechenden Ports verbunden sind. Führe den Graphen nach Änderungen an vorgelagerten Einstellungen erneut aus. Du kannst keinen alten Vorschlag übernehmen, um den neuen Entwurf zu überschreiben.

Verbindungsselektionen zeigen nur semantisch kompatible Registrierungsknoten an; experimentelle Entwürfe müssen weiterhin explizit aktiviert werden und können nicht direkt in offizielle Werke geschrieben werden.

## <span id="november-27-follow-up-automatic-node-output-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="nachtrag-vom-27-november-automatische-knotenausgabe-und-wiederherstellung" class="project-doc-anchor" aria-hidden="true"></span>Nachtrag vom 27. November: automatische Knotenausgabe und Wiederherstellung {#_11月27日追加-节点自动输出与恢复}

Die Knotenausgabe kann auf „Automatisch“ bleiben; ein zusätzlicher fester Ausgabewert aus einer älteren Version führt nicht mehr zur Ablehnung. Der vollständige Vorschlag muss weiterhin die Prüfungen auf Felder, Werkzugehörigkeit, Quellen und Version bestehen und vom Autor ausdrücklich angenommen werden. Bleiben die geprüften Quellen und die Berechtigungen unverändert, gilt der Gateway-Bericht nicht mehr allein wegen einer geänderten Materialmenge fälschlich als veraltet. Tatsächliche Änderungen an Quellen, Hashwerten oder Berechtigungen erfordern weiterhin einen erneuten Abgleich. Die Wiederherstellung nutzt die ursprüngliche Anfrage und die Nachweise zum Vorschlag, ohne erneut zu generieren. Grundlage: #681; zu Kapazität und Kosten siehe [Modellkonfiguration](/de/getting-started/model-config).


## <span id="november-25-open-a-chapter-from-a-prose-node" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-november-ein-kapitel-aus-einem-haupttextknoten-offnen" class="project-doc-anchor" aria-hidden="true"></span>25. November: Ein Kapitel aus einem Haupttextknoten öffnen {#_11月25日-从正文节点打开章节}

In eigenständigen langen Erzählungen lässt sich über „Im Manuskripteditor öffnen“ der Manuskripteditor desselben Werks aufrufen, wenn der Knoten als verbindlicher Manuskripttext übernommen wurde oder genau eine gültige Kapitelverknüpfung hat. Zuerst wird die aktuelle Eingabe gespeichert, dann wird das Zielkapitel geprüft. Verwaiste, werkübergreifende oder mehrdeutige Verknüpfungen verhindern die Weiterleitung: Das Ziel wird nicht erraten, und es wird nichts neu erzeugt oder übernommen. Die Voraussetzungen und Bedienung des Markdown-Modus stehen im [Manuskripthandbuch](/de/features/longform/writing). Knoten und Teilschritte greifen weiterhin auf denselben verbindlichen Manuskripttext, dieselben Vorschläge und dieselben Wiederherstellungsnachweise zu. Grundlage: #599.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-november-speichern-wiederherstellen-und-verwenden-prufen" class="project-doc-anchor" aria-hidden="true"></span>13. November: Speichern, Wiederherstellen und Verwenden prüfen {#_11月13日-保存、恢复与使用核对}

Fachliche Vorschläge in Knoten werden weiterhin erst nach ausdrücklicher Bestätigung durch den Autor übernommen. Weder Aktualisieren noch Fortsetzen nach einer Unterbrechung ersetzt diese Bestätigung. Fakten, Nachbereitung von Kapiteln und Prüfung der Kapitelquellen verwenden denselben Fingerabdruck der tatsächlichen Quelle. Ändert sich der Originaltext oder die Quellversion, den alten Vorgang anhalten und zuerst den neuen Inhalt prüfen. Die Validierung nicht umgehen, um am alten Prüfpunkt fortzufahren. Knoten und Einzelschritte nutzen weiterhin dieselben Werkdaten. Grundlage: [#355](https://github.com/yuanbw2025/storyforge/pull/355), [#369](https://github.com/yuanbw2025/storyforge/pull/369) und [#307](https://github.com/yuanbw2025/storyforge/pull/307).


> Dies ist eine Vorschau. Die vollständige Interoperabilität zwischen den Modi und reale Nutzungsabläufe werden noch überprüft.

Wie du den gesamten Text prüfst, einen abgegrenzten Bereich separat überarbeitest und nach der Bestätigung mit den nächsten Schritten fortfährst, steht im [Manuskriptleitfaden](/de/features/longform/writing). Was noch nicht ausgeliefert wurde, steht im [Entwicklungsprotokoll](/de/updates/development-status).

Aufruf: „Lange Erzählung → Arbeitsbereich für lange Erzählungen → Knotenbasiertes Schreiben“. Knoten ordnen Eingaben, Generierungsschritte und Zwischenergebnisse auf der Arbeitsfläche an, damit Autorinnen und Autoren sie einsehen und kombinieren können.
