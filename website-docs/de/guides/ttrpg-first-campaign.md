<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-and-play-your-first-ttrpg-campaign" class="project-doc-anchor" aria-hidden="true"></span><span id="deine-erste-tischrollenspielrunde-vorbereiten-und-bis-zum-ende-leiten" class="project-doc-anchor" aria-hidden="true"></span>Deine erste Tischrollenspielrunde vorbereiten und bis zum Ende leiten {#制作并跑完第一次跑团}

Die folgenden Screenshots wurden am 2. Dezember 2026 in der tatsächlich lokal laufenden Entwicklungsversion aufgenommen. Dabei wurden ein isolierter fiktiver Demo-Arbeitsbereich und integrierte Werke verwendet. Klicke auf ein Bild, um es zu vergrößern, und nutze die Bildunterschrift, um die entsprechende Schaltfläche zu finden. Der Plan des Autors, die Vorabprüfung und das Spielen der integrierten Werke sind separat gekennzeichnet. Die für Verbindungen verwendeten Domainnamen wurden unkenntlich gemacht.

Dieses Tutorial beginnt mit deiner eigenen Welt und führt dich der Reihe nach durch Kampagnenplanung, Produktionsprüfung, Veröffentlichung, die erste Aktionsrunde und die Fortsetzung der Partie. **Das Tischrollenspiel ist derzeit als Vorschau verfügbar**. Beginne mit einer kurzen Kampagne mit wenigen Schauplätzen und einem klaren Ziel, bevor du sie ausbaust. Wenn du das Spiel erst ausprobieren möchtest, wähle ein mitgeliefertes Abenteuer aus der Bibliothek und lies zuerst den [Beispielleitfaden](/de/guides/examples). Der Spielfortschritt in mitgelieferten Werken ist von dem in deinen eigenen Kampagnen getrennt.

## <span id="what-you-will-make" class="project-doc-anchor" aria-hidden="true"></span><span id="was-diesmal-zu-tun-ist" class="project-doc-anchor" aria-hidden="true"></span>Was diesmal zu tun ist {#这次要做什么}

„Untersuchen, warum im Lagerhaus am Hafen die Lichter ausgegangen sind“ dient hier als **Beispiel für eine Eingabe durch den Autor** und ist kein mitgeliefertes Modul. Der Spieler spielt einen Nachtwächter, der den Lagerverwalter kennt. Er soll innerhalb einer Nacht die Ursache klären und entscheiden, ob er die Beleuchtung repariert oder zuerst evakuiert. Bereite zunächst den Hafen, das Lagerhaus, den Verwalter und die Hintergründe des Lichtausfalls vor. Du musst nicht zuerst die gesamte Weltgeschichte schreiben.

Am Ende sollten vier Arten von Aufzeichnungen vorliegen: ein gespeicherter Produktionsplan, eine geprüfte Kampagnenversion, die alle Prüfungen bestanden hat, eine tatsächlich gespielte Sitzung und ein Spielstand, den du wieder öffnen kannst. Im Chat besprochene Ideen werden nicht automatisch zu Fakten der Kampagne, und Änderungen am Produktionsplan wirken sich nicht auf eine bereits veröffentlichte Version aus.

## <span id="_1-prepare-the-source-model-and-backup" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-quellen-modelle-und-sicherungskopien-vorbereiten" class="project-doc-anchor" aria-hidden="true"></span>1. Quellen, Modelle und Sicherungskopien vorbereiten {#_1-准备来源、模型和备份}

1. Prüfe unter „Welten-Engine → Meine Welten“ die Figuren, Orte und Regeln. Gehst du von einem Roman aus, muss der Autor zunächst ausdrücklich einen Weltentwurf daraus ableiten und diesen dann prüfen. Der ursprüngliche Roman wird weiterhin unabhängig gepflegt.
2. Friere unter „Versionen und Einfrieren“ der Welt die Version ein, die du verwenden wirst, und notiere ihren Namen und ihre Versionsnummer. Wenn du nur einen Weltentwurf hast, kannst du die Kampagne planen, aber noch nicht mit der formalen Produktion beginnen.
3. Konfiguriere in den [Modelleinstellungen](/de/getting-started/model-config) ein Textmodell und prüfe das Aufgabenrouting. Modellaufrufe bei der KI-Produktion, durch die KI-Spielleitung und im offenen Modus können Kosten verursachen. Das fertige Beispiel ohne API bedeutet nicht, dass deine eigene Kampagne ohne Modell auskommt.
4. Lade zuerst eine [vollständige Sicherung](/de/guides/backup-restore) herunter. Lokal speichern, das Spiel veröffentlichen und eine Sicherungsdatei erstellen sind drei verschiedene Vorgänge.

[![Frieren Sie unter „Versionen und Archivierung“ zuerst die Revision ein und veröffentlichen Sie eine Version der Welt. Übergeben Sie diese anschließend auf der rechten Seite an ein bestimmtes Produkt. In diesem Schritt wird noch kein Spiel erstellt.](/images/tutorials/de/interactive/shared-world-release.png)](/images/tutorials/de/interactive/shared-world-release.png)

*Abbildung 1: Friere unter „Versionen und Archivierung“ zunächst die Revision ein und veröffentliche eine Weltversion. Übergib sie dann rechts an ein bestimmtes Produkt. Zu diesem Zeitpunkt wurde noch kein Spiel erstellt.*

## <span id="_2-create-a-campaign-and-select-the-exact-world" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-eine-kampagne-erstellen-und-die-genaue-welt-auswahlen" class="project-doc-anchor" aria-hidden="true"></span>2. Eine Kampagne erstellen und die genaue Welt auswählen {#_2-新建战役并选择准确世界}

Öffne „Tischrollenspiel → Werkbibliothek“, klicke auf „Neue Kampagne“ und gib den Namen der Kampagne ein. Wähle auf der Seite „Welt-Engine“ die soeben versiegelte Version aus und prüfe, welche Ressourcen diese Kampagne damit lesen darf. Falls erforderliche Figuren oder Schauplätze fehlen, schließe zuerst die Lücken im Quellenmaterial.

Du kannst auf der Seite der Weltversion auch auf „Ans Tischrollenspiel übergeben“ und dann auf der Quellseite auf „Diese Version auswählen“ klicken. Dadurch wird ein Kampagnenentwurf erstellt. Wechsle anschließend zur „Werkbank“, um weiterzuarbeiten, ohne einen weiteren Entwurf anzulegen.

Folge beim ersten Mal einfach dem Ablauf für eine Standardkampagne. **„Offene Rollenspielrunde erstellen (Vorschau)“ ist ein eigener experimenteller Ablauf**. Öffne ihn nicht bloß, um mehr Schaltflächen zu sehen. Standardkampagnen und der offene Modus verwenden unterschiedliche Regelpakete und unterscheiden sich darin, wie Spiele erstellt und geleitet werden. Sie lassen sich nicht miteinander kombinieren.

**Kontrollpunkt:** Oben wird die gerade erstellte Kampagne angezeigt. Ihre Quelle ist eine bestimmte versiegelte Version, kein gleichnamiger Weltentwurf und kein Datensatz aus einem anderen Werk.

[![Klicke in der „Werkbibliothek“ auf „Neue Kampagne“. Wenn bereits ein Entwurf vorliegt, klicke auf „Erstellung fortsetzen“. Der Schalter für offene Spielrunden ist von regulären Kampagnen getrennt.](/images/tutorials/de/interactive/ttrpg-library.png)](/images/tutorials/de/interactive/ttrpg-library.png)

*Abbildung 2: Klicken Sie in der Werkbibliothek auf „Neue Kampagne“ oder bei einem vorhandenen Entwurf auf „Erstellung fortsetzen“. Der Schalter für offenes Pen-and-Paper-Rollenspiel ist von regulären Kampagnen getrennt.*


[![Prüfe auf der Quellseite den Namen und die Version der Welt, klicke auf „Diese Version auswählen“ und öffne dann den Produktionsbereich.](/images/tutorials/de/interactive/ttrpg-world-selection.png)](/images/tutorials/de/interactive/ttrpg-world-selection.png)

*Abb. 3: Prüfe auf der Quellenseite den Namen und die Version der Welt, klicke auf „Diese Version auswählen“ und öffne dann den Produktionsbereich.*

## <span id="_3-save-the-production-plan-page-by-page" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-den-produktionsplan-seite-fur-seite-speichern" class="project-doc-anchor" aria-hidden="true"></span>3. Den Produktionsplan Seite für Seite speichern {#_3-逐页保存制作方案}

Öffnen Sie den „Produktionstisch“ und füllen Sie die Felder in der unten angegebenen Reihenfolge aus. Die Beispiele in der Tabelle zeigen, wie Sie den Aufgabenumfang eingrenzen können. Sie garantieren nicht, dass die KI schon beim ersten Versuch brauchbare Inhalte erzeugt.

1. **Kampagnenvision:** „An einem Abend herausfinden, warum die Lichter ausgegangen sind. Im Mittelpunkt stehen Nachforschungen und Verhandlungen, und auch nach einem Fehlschlag gibt es weitere Hinweise.“ Prüfe vor dem Speichern, wer mitspielt, wo die Handlung beginnt und was das Ziel ist.

[![Trage unter „Kampagnenvision“ das Einstiegsziel und die Spieleridentitäten ein. „Produktionsplan speichern“ am unteren Rand speichert nur die Konfiguration.](/images/tutorials/de/interactive/ttrpg-vision.png)](/images/tutorials/de/interactive/ttrpg-vision.png)

*Abb. 4: Trage unter „Kampagnenvision“ das Startziel und die Identitäten der Spieler ein. „Produktionsplan speichern“ unten speichert nur die Konfiguration.*


2. **Regeln und Hausregeln:** Wähle aus den in der Oberfläche angebotenen Regeln die für deine Gruppe passenden aus. Behalte beim ersten Mal die voreingestellten Hausregeln bei. Prüfe vor dem Speichern, ob Proben, Ressourcen und Charakterentwicklung aus den gewählten Regeln stammen. Beschreibungstexte können keine eigenen Regeln schaffen.

[![Hier wählst du die „Grundregeln“ aus. Für die Dorfregeln gibt es eine eigene Zulassungsliste. Beim ersten Mal kannst du die Standardwerte beibehalten.](/images/tutorials/de/interactive/ttrpg-rules.png)](/images/tutorials/de/interactive/ttrpg-rules.png)

*Abbildung 5: Hier wählen Sie die „Grundregeln“ aus. Für Dorfregeln gibt es eine separate Positivliste. Beim ersten Mal können Sie den Standardwert beibehalten.*


3. **Spielleitung und Plätze:** Lege fest, ob eine KI, ein Mensch oder beide gemeinsam die Spielleitung übernehmen, und richte die tatsächlich belegten Spielerplätze ein. Prüfe vor dem Speichern, welche Spieler Menschen und welche KI sind und wem die jeweiligen Figuren gehören.

[![Wähle unter „Spielleitung und Plätze“, wie die Runde geleitet wird. Prüfe dann jeden Platz für Menschen oder KI sowie die Herkunft der jeweiligen Figur und ihre privaten Ziele.](/images/tutorials/de/interactive/ttrpg-seats.png)](/images/tutorials/de/interactive/ttrpg-seats.png)

*Abbildung 6: Wähle unter „Spielleitung und Plätze“ den Spielleitungsmodus. Prüfe dann für jeden Platz die Besetzung durch Mensch oder KI, die Herkunft der Figur und die privaten Ziele.*


4. **Methode zur Charaktererstellung:** Wähle die passende Methode: eine Charaktervorlage aus der Welt, einen Schnellbogen, manuelle Charaktererstellung oder KI-Generierung. Prüfe vor dem Speichern, ob Attribute, Fertigkeiten und Ausrüstung zu den gewählten Regeln passen. Schau nicht nur auf die Kurzbiografie.

5. **Handlungsstruktur:** Wähle zuerst eine kurze, klare Struktur und plane Nachforschungen, Konflikt und Abschluss. Überprüfe vor dem Speichern, dass du „offen“ nicht als ziellos oder inhaltlich unbegrenzt verstehst.

6. **Informationen und Absprachen:** Halte Geheimnisse, Absprachen zu verdeckten Würfen, inhaltliche Grenzen und Bedingungen für eine Pause fest. Prüfe vor dem Speichern, dass eine Wahrheit, die nur der KP kennt, nicht zugleich allen Figuren mitgeteilt wird.

7. **Medienplanung:** Kläre zuerst, ob Karten, Handbücher und Ton benötigt werden. Verwende nur Material, für das du Nutzungsrechte hast. Prüfe vor dem Speichern, ob die Medien vorhanden sind und Berechtigungen und Zielgruppe stimmen. Zähle noch nicht generierte Medien nicht als fertig.

Wenn Sie nicht wissen, wie Sie den Plan strukturieren sollen, stellen Sie die obige Vision unter „Planbesprechung“ vor, vergleichen Sie die Vorschläge und kehren Sie dann zur Überarbeitung zum Formular zurück. Prüfen Sie den Plan abschließend unter „Produktionsplan bestätigen“ und klicken Sie auf „Produktionsplan speichern“. Folgen Sie den Hinweisen auf der Seite, um Prüfpläne zu erstellen und zu vergleichen.

**Die Konfiguration zu speichern, den Plan zur Prüfung zu speichern und die Produktion tatsächlich zu starten sind unterschiedliche Aktionen.** Wenn du die Konfiguration änderst, wird der alte Plan zur Prüfung nicht automatisch durch einen neuen ersetzt. Wenn „Konfiguration geändert“ angezeigt wird, aktualisiere zuerst den Plan und starte dann die Produktion.

[![Die Bestätigungsseite fasst Regeln, Plätze, Handlung und Medienressourcen zusammen. Lies die Rechte und Grenzen durch und speichere, bevor du den Prüfplan erstellst oder aktualisierst.](/images/tutorials/de/interactive/ttrpg-plan-confirmation.png)](/images/tutorials/de/interactive/ttrpg-plan-confirmation.png)

*Abbildung 7: Die Bestätigungsseite fasst Regeln, Plätze, Handlung und Medieninhalte zusammen. Lesen Sie die Rechte und Grenzen, speichern Sie anschließend und erstellen oder aktualisieren Sie dann den Prüfplan.*

## <span id="_4-start-explicitly-and-inspect-actual-outputs" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-starte-den-vorgang-ausdrucklich-und-prufe-das-tatsachliche-ergebnis" class="project-doc-anchor" aria-hidden="true"></span>4. Starte den Vorgang ausdrücklich und prüfe das tatsächliche Ergebnis {#_4-明确开始-检查实际产物}

1. Prüfe unter „Produktionsablauf“ den aktuellen Vorschlag, den Leseumfang, das Modell, den Produktionsumfang und das Budget. Erteile die auf der Seite verlangte Freigabe und starte die Produktion dann ausdrücklich. Gespräche und das Durchsehen von Seiten geben nicht in deinem Namen eine ganze Produktionsrunde frei.
2. Sieh dir die tatsächlichen Aufgaben und die Punkte an, die auf deine Bearbeitung als Autor warten. Wenn ein Vorschlag geprüft werden muss, öffne den Text oder die Daten und prüfe sie vor der Bestätigung. Eine grüne Anzeige in der Aufgabenliste reicht nicht aus.
3. Prüfe unter „Kampagnen und Szenen“ den Einstieg, die umsetzbaren Ziele, die Verbindungen zwischen Schauplätzen und den Fortgang nach einem Fehlschlag. Im Beispiel solltest du erklären können, warum die Nachtwache das Lagerhaus erreichen kann, was sie zuerst untersuchen kann und was ihr noch bleibt, wenn die Verhandlungen scheitern.
4. Prüfe unter „Charakterbögen“ die Spielplätze am Tisch, die Identitäten der Figuren, ihre Attribute und Ressourcen. Prüfe unter „Karten und Handbücher“ sowie „Materialverwaltung“ die tatsächlichen Medienressourcen und wer sie sehen kann.
5. Behebe unter „Prüfung und Probespiel“ die Lücken der aktuellen Version. Prüfe nach Änderungen an Regeln, Figuren oder Szenen die betroffenen Inhalte erneut, bevor du mit der Veröffentlichung fortfährst.

Wenn das Modell fehlschlägt, behalten Sie die ursprüngliche Aufgabe und den Kandidaten bei. Prüfen Sie, ob der Autor etwas überarbeiten, die Konfiguration ergänzt, das Budget erhöht oder die ursprüngliche Aufgabe fortgesetzt werden muss. Wenn das Ergebnis unbekannt ist, prüfen Sie zuerst das Protokoll des ursprünglichen Laufs. Starten Sie nicht wiederholt neue Kampagnen und reichen Sie den Aufruf für dieselbe Runde nicht erneut ein.

## <span id="_5-publish-then-enter-your-session" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-erst-veroffentlichen-dann-die-eigene-spielrunde-betreten" class="project-doc-anchor" aria-hidden="true"></span>5. Erst veröffentlichen, dann die eigene Spielrunde betreten {#_5-发布后再进入自己的团局}

Prüfe unter „Veröffentlichung und Versionen“ die aktuellen Prüfergebnisse und die Voraussetzungen für die Veröffentlichung. Sind sie erfüllt, veröffentliche die Kampagne ausdrücklich. Mit der Veröffentlichung wird der Kampagneninhalt für diese Version eingefroren. Spätere Änderungen sollten zu einer neuen Produktions- oder Veröffentlichungsversion führen. Überschreibe keine alte Version, um den Fortschritt der Spielenden zu ändern.

Öffne anschließend „Spielen → Rollenspiel-Tisch“, wähle gemäß den Hinweisen auf der Seite diese Version aus und erstelle eine Spielrunde oder tritt einer bei. Prüfe, welche Plätze und Figuren du kontrollierst. Bestätige vor dem Start noch einmal die Regeln, die Ausgangszustände der Figuren und die Informationsgrenzen. Werkbibliothek, Produktionsversionen, Spielrunden und Spielerfortschritt werden getrennt gespeichert; der Eintritt in eine andere Spielrunde setzt die bisherige Runde nicht fort.

Dass es eine Seite „Online-Räume“ gibt, bedeutet nicht, dass der öffentliche Online-Mehrspielerdienst bereits verfügbar ist. Der öffentliche Mehrspielerbetrieb ist weiterhin eingeschränkt. Nutze daher vorerst die verfügbare Option für lokale Spielrunden.

[![Figurenauswahl vor einer Spielsitzung des integrierten Werks Nebelhafen: Das letzte Licht. Zu sehen ist ein fertiges Werk, nicht das Produktionsergebnis des obigen Beispielentwurfs.](/images/tutorials/de/interactive/ttrpg-session-zero.png)](/images/tutorials/de/interactive/ttrpg-session-zero.png)

*Abbildung 8: Figurenauswahl vor dem Spielstart im integrierten Werk Nebelhafen: Das letzte Licht. Gezeigt wird ein fertiges Werk, nicht das Ergebnis des obigen Demoentwurfs.*


[![Die „Vereinbarung zum Spielstart“ für dasselbe integrierte Abenteuer. Lies zuerst die inhaltlichen Grenzen und die KI-Berechtigungen und entscheide dann, ob du starten möchtest. Im Bild ist die KI nicht zur Spielleitung berechtigt.](/images/tutorials/de/interactive/ttrpg-consensus.png)](/images/tutorials/de/interactive/ttrpg-consensus.png)

*Abb. 9: Die „Vereinbarung zum Spielstart“ für dasselbe integrierte Abenteuer. Lies zuerst die inhaltlichen Grenzen und die Berechtigungen der KI und entscheide dann, ob du starten möchtest. In der Abbildung ist die KI nicht zur Spielleitung berechtigt.*

## <span id="_6-complete-a-real-first-action" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-fuhre-die-erste-aktionsrunde-selbst-durch" class="project-doc-anchor" aria-hidden="true"></span>6. Führe die erste Aktionsrunde selbst durch {#_6-亲手完成第一轮行动}

Gib nicht „Ich habe schon herausgefunden, wer dahintersteckt“ ein. Versuche stattdessen folgende Eingabe:

> Ich möchte das Schlüsselloch des Lagers auf frische Kratzer prüfen. Ich sehe es mir erst an, ohne die Tür aufzubrechen. Falls ich ein Werkzeug brauche, prüfe ich zuerst, ob ich eines dabeihabe.

Dieser Satz nennt **Ziel, Methode, Gegenstand und Einschränkungen**. Fahre dann entsprechend dem aktuellen Modus fort:

1. Wenn etwas zu klären ist, gib das Ziel, die Methode oder die Ressourcen genauer an.
2. Wenn eine Absicht, ein Risiko oder eine noch zu bestätigende Handlung angezeigt wird, prüfe zuerst, ob das noch deinem Vorhaben entspricht und was dabei verbraucht wird. Bestätige oder lehne erst dann ab. In regulären Kampagnen und im offenen Modus können unterschiedliche Bedienelemente angezeigt werden.
3. Sieh dir die tatsächliche Regelentscheidung, den Würfelwurf oder das Ergebnis, die Ressourcenänderungen und die Erzählung an. Wenn die KI sagt „Du bekommst den Schlüssel“, muss es bei den tatsächlichen Gegenständen oder Ereignissen ein entsprechendes Ergebnis geben.
4. Prüfe den Stand unter „Figuren, Gegenstände und Regeln“ sowie „Spieltisch und Karte“. Nur Informationen, die die Figur tatsächlich erhalten hat, stehen ihr später zur Verfügung. Behandle das Wissen der Spielleitung nicht als Spielerwissen.
5. Wähle eine andere regelkonforme Handlung und spiele eine weitere Runde, um zu prüfen, ob die Änderungen aus der vorherigen Runde weiterhin gelten.

## <span id="_7-stop-and-resume-the-original-progress" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-nach-einer-unterbrechung-an-derselben-stelle-fortfahren" class="project-doc-anchor" aria-hidden="true"></span>7. Nach einer Unterbrechung an derselben Stelle fortfahren {#_7-停下后从原进度继续}

Warten Sie, bis der aktuelle Zug der Spielleitung endet, oder verwenden Sie die Stoppfunktion auf der Seite. Suchen Sie dann unter „Partien und Fortsetzungen“ die ursprüngliche Partie und speichern Sie dort Ihren Fortschritt. Öffnen Sie nach dem Verlassen denselben Eintrag erneut und überprüfen Sie die aktuelle Szene, die Figuren, die Gegenstände und die bekannten Hinweise.

**Runde in einer anderen Sprache fortsetzen.** Prüfen Sie im Rückblick die Sitzung, Figuren, Entscheidungen und Ressourcen der letzten Runde. Systemhinweise können die Sprache wechseln. Frühere Erzählungen und Spielerbeiträge behalten den Wortlaut. Wenn die vorige Runde Aufmerksamkeit erfordert, prüfen Sie zuerst ihr Ergebnis. Senden Sie dieselbe Aktion nicht erneut.

Wenn dich die Seite beim Laden eines Spielstands auffordert, auf den Abschluss durch die Spielleitung zu warten, kümmere dich zuerst um den laufenden Zug. Starte nicht gleichzeitig eine neue Aktion und lade einen Spielstand. Prüfe nach einer Zeitüberschreitung zuerst, ob der ursprüngliche Zug bereits abgewickelt wurde. Reiche bereits abgewickelte Aktionen nicht erneut ein. Ist das Ergebnis eines Aufrufs unbekannt, verwende zuerst den ursprünglichen Wiederherstellungseinstieg. Behalte beim Wechsel der veröffentlichten Version die ursprüngliche Kampagne bei. Eine neue Version bedeutet nicht, dass du mit einem alten Spielstand ohne Einschränkungen weiterspielen kannst.

## <span id="try-open-ttrpg-through-its-own-route" class="project-doc-anchor" aria-hidden="true"></span><span id="mochten-sie-eine-offene-kampagne-ausprobieren-befolgen-sie-stattdessen-diesen-weg" class="project-doc-anchor" aria-hidden="true"></span>Möchten Sie eine offene Kampagne ausprobieren? Befolgen Sie stattdessen diesen Weg. {#想试开放跑团-再走这条路线}

1. Aktiviere in der Werkbibliothek „Offenes Tischrollenspiel ausprobieren (experimentell)“ und klicke dann auf „Neues offenes Tischrollenspiel (Vorschau)“. Die Einstellung wird nur im aktuellen Browser gespeichert.
2. Speichere zuerst das Werk. Bereite unter „Regeln und Hausregeln“ das Regelpaket für das offene Spiel dieses Werks vor. Prüfe die Vorschau der integrierten Regeln oder importiere eine Regeldatei und bestätige dann die Verwendung. Ersetze das Paket nicht durch ein Regelpaket im alten Format aus einer gewöhnlichen Kampagne.
3. Speichere und prüfe den Produktionsplan und gib den Start anschließend gesondert frei. Hält die Produktion zur Prüfung von Quellfakten oder Charakterattributen an, sieh dir jeden Fakt, die jeweils eingeweihten Charaktere und die vollständigen Charakterbögen an. Die Häkchen sind nur eine vorläufige Auswahl auf dieser Seite. Erst mit „Produktion mit Korrekturen fortsetzen“ reichst du die Auswahl ein.
4. Führe deine eigenen Prüfungen durch, veröffentliche das Werk und starte eine Spielrunde. Beschreibe dann eine Aktion in natürlicher Sprache, statt eine Schaltfläche zu verwenden. Prüfe Rückfragen, Genehmigung, Auswertung und ob die Fakten in der nächsten Runde weiterhin gelten.
5. Wenn du eine Erzählstimme verwendest, höre sie unter „Erzählstimme anhören und auswählen“ an, bevor du sie übernimmst. Lösche bei einem Sprachfehler nicht die Spielsitzung. Lokale Sprachausgabe mit Qwen erfordert geeignete, bereits eingerichtete Geräte und Dienste; setze sie nicht auf jedem Computer voraus.

Eine offene Vorschau, eine einzelne kurze Spielrunde und ein Abnahmetest in einer langen Partie mit mindestens 30 aufeinanderfolgenden Runden sind unterschiedliche Nachweise. Die Freischaltung der Testphase bedeutet nicht, dass das Langzeitspielerlebnis, die tatsächliche Sprachqualität und der öffentliche Mehrspielermodus bereits alle fertig sind.

## <span id="when-something-blocks-progress" class="project-doc-anchor" aria-hidden="true"></span><span id="was-du-zuerst-prufen-solltest-wenn-du-nicht-weiterkommst" class="project-doc-anchor" aria-hidden="true"></span>Was du zuerst prüfen solltest, wenn du nicht weiterkommst {#卡住时先查哪里}

| Symptom | Prüfung und Abhilfe |
| --- | --- |
| Der Plan lässt sich ausfüllen, aber nicht starten | Versiegelte Welt, fehlende Quellen, Regeln, Autorenbestätigung und aktuelles Budget prüfen |
| Die Konfiguration wurde geändert, die Prüfung ist aber noch veraltet | Zur Bestätigungsseite zurückkehren, speichern und den zu prüfenden Plan aktualisieren; nicht mit der alten Zusammenfassung starten |
| Figurenbiografien sind vorhanden, aber keine spielbaren Charaktere | Regeln zur Charaktererschaffung, Regelzuordnung, Spielerplätze und tatsächliche Charakterbögen prüfen |
| Die Erzählung war erfolgreich, der Zustand blieb aber unverändert | Tatsächliche Aktionen, Regelergebnisse und Ereignisse prüfen; Spielstände nicht manuell ändern, um Belohnungen hinzuzufügen |
| Nach einer Unterbrechung ist die Abrechnung oder Auswertung unklar | Den ursprünglichen Lauf behalten; zuerst Status und Wiederaufnahmehinweise prüfen und nicht blind erneut senden |
| Ton oder Online-Spiel ist nicht verfügbar | Geräte-, Dienst- und Bereitstellungsbeschränkungen getrennt prüfen; Text und Spielsitzung beibehalten |

**Abschlusscheck:** Du kannst die Quellversion angeben; der Plan ist gespeichert und der Start wurde ausdrücklich ausgelöst; du hast die Ergebnisse angesehen; du findest deine veröffentlichte Version; du hast mindestens eine Runde mit Regelentscheidungen tatsächlich abgeschlossen; und du kannst nach dem Verlassen dieselbe Partie fortsetzen. Alle Funktionen und den Versionsverlauf findest du in der [Übersicht zum Tischrollenspiel](/de/features/interactive/ttrpg).
