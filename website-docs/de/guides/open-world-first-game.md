<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-and-verify-your-first-text-open-world" class="project-doc-anchor" aria-hidden="true"></span><span id="erstellen-und-validieren-sie-ihre-erste-textbasierte-offene-welt" class="project-doc-anchor" aria-hidden="true"></span>Erstellen und validieren Sie Ihre erste textbasierte offene Welt {#制作并验证第一个文字开放世界}

Die folgenden Screenshots wurden am 2. Dezember 2026 in der tatsächlich lokal laufenden Entwicklungsversion aufgenommen. Dabei wurden ein isolierter fiktiver Demo-Arbeitsbereich und integrierte Werke verwendet. Klicke auf ein Bild, um es zu vergrößern, und nutze die Bildunterschrift, um die entsprechende Schaltfläche zu finden. Der Plan des Autors, die Vorabprüfung und das Spielen der integrierten Werke sind separat gekennzeichnet. Die für Verbindungen verwendeten Domainnamen wurden unkenntlich gemacht.

Dieses Tutorial beginnt mit einer Welt und Zielen mit begrenztem Umfang. Es führt dich durch die Produktion, die Prüfungen, die Veröffentlichung, die Spielstände und die Abnahme durch einen Menschen nach der Veröffentlichung. Textbasierte offene Welten sind derzeit als Vorschau verfügbar. „Offen“ bedeutet weder unbegrenzte Generierung noch, dass die KI den Spielerzustand unter Umgehung der Regeln ändern darf.

Wenn du dich zunächst nur mit der Spieloberfläche vertraut machen möchtest, öffne die Spielerseite unter „Textbasierte offene Welt“ und wähle „Salzgrat: Die Nacht, in der das Wasser versiegte ausprobieren“ oder „Integrierte Erzählspiele“. Für diese spielfertigen Werke musst du vorab kein Modell einrichten, und der Fortschritt wird separat gespeichert. Das bedeutet nicht, dass dein eigenes Werk fertiggestellt oder abgenommen wurde.

## <span id="_1-limit-the-goal-to-one-checkable-region" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-grenze-das-ziel-zuerst-auf-einen-uberprufbaren-bereich-ein" class="project-doc-anchor" aria-hidden="true"></span>1. Grenze das Ziel zuerst auf einen überprüfbaren Bereich ein {#_1-先把目标缩到一个可检查的区域}

Das Folgende ist eine **Beispieleingabe**, kein integriertes fertiges Produkt: „Der Spieler repariert im Hafen Lampen und muss den Leuchtturm vor der Flut wieder in Betrieb nehmen. Er kann die Kaianlagen untersuchen, mit dem Verwalter verhandeln oder nach Ersatzmaterial suchen. Je nach seinen tatsächlichen Entscheidungen bleibt am Ende die Fahrrinne offen oder die Anwohner werden zuerst evakuiert.“

Beginne mit wenigen Orten und Figuren und einer vollständigen zentralen Spielschleife. Du musst wissen, warum die Spieler handeln, was sie als Erstes tun können, wie Erkundung und Verhandlungen die Aufgabe verändern, wie es nach einem Fehlschlag weitergeht und wie sich unterschiedliche Enden erreichen lassen. Auch umfangreiches, aber irrelevantes Weltwissen ersetzt diese Angaben nicht.

Lade zuerst eine [vollständige Sicherung](/de/guides/backup-restore) herunter, bereite das Textmodell und den Bilddienst vor und lies die [Kostenhinweise](/de/guides/token-cost). Prüfe KI-Aufrufe für die Produktion, für Medieninhalte und zur Laufzeit getrennt. Eine Schätzung ist nicht die tatsächliche Rechnung.

## <span id="_2-select-a-sealed-world-derive-novels-first" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-eine-versiegelte-welt-auswahlen-bei-einem-roman-zuerst-die-welt-daraus-ableiten" class="project-doc-anchor" aria-hidden="true"></span>2. Eine versiegelte Welt auswählen; bei einem Roman zuerst die Welt daraus ableiten {#_2-选择封存世界-小说先派生}

### <span id="existing-world" class="project-doc-anchor" aria-hidden="true"></span><span id="vorhandene-welten" class="project-doc-anchor" aria-hidden="true"></span>Vorhandene Welten {#已有世界}

Gehe zu „Welten-Engine → Meine Welten“, prüfe die Figuren, Orte, Hintergründe und Regeln und schließe „Versionierung und Archivierung“ ab. Wechsle zu „Textbasierte offene Welt → Produktion“, wähle den aktuellen Arbeitsbereich und dieses WorldRelease aus und prüfe die Quellenvorschau sowie etwaige Lücken.

### <span id="starting-with-a-novel" class="project-doc-anchor" aria-hidden="true"></span><span id="zuerst-kommt-der-roman" class="project-doc-anchor" aria-hidden="true"></span>Zuerst kommt der Roman {#先有小说}

Öffne eine eigenständige lange oder kurze Erzählung und wähle „Zuerst einen Weltentwurf aus dem Roman ableiten“. Prüfe den Umfang der Ableitung, der alle bisher bestätigten semantischen Inhalte umfasst, und bestätige ihn ausdrücklich. Prüfe den erzeugten Entwurf auf der Weltseite, versiegle ihn anschließend und wähle eine Version aus. Der ursprüngliche Roman und die Welt werden danach getrennt gepflegt und nicht automatisch synchronisiert.

Die Auswahl einer Quelle startet keine Produktion. Ältere Datensätze mit einem Roman als direkter Quelle können zur Prüfung und Nachverfolgung erhalten bleiben. Nutze sie nicht, um eine neue Produktion zu starten und dabei die aktuelle Anforderung einer versiegelten Welt zu umgehen.

[![Frieren Sie unter „Versionen und Archivierung“ zuerst die Revision ein und veröffentlichen Sie eine Version der Welt. Übergeben Sie diese anschließend auf der rechten Seite an ein bestimmtes Produkt. In diesem Schritt wird noch kein Spiel erstellt.](/images/tutorials/de/interactive/shared-world-release.png)](/images/tutorials/de/interactive/shared-world-release.png)

*Abbildung 1: Friere unter „Versionen und Archivierung“ zunächst die Revision ein und veröffentliche eine Weltversion. Übergib sie dann rechts an ein bestimmtes Produkt. Zu diesem Zeitpunkt wurde noch kein Spiel erstellt.*


[![Auf der Seite zur Quellenbestätigung die Version und mögliche Lücken prüfen. „Weiter zum Gespräch mit dem Hauptagenten“ öffnet unten auf der Seite das Briefing und startet nicht direkt die Produktion.](/images/tutorials/de/interactive/openworld-source.png)](/images/tutorials/de/interactive/openworld-source.png)

*Abbildung 2: Prüfen Sie auf der Seite zur Quellenbestätigung die Version und etwaige Lücken. „Weiter zur Besprechung mit dem Hauptagenten“ führt unten auf der Seite zum Briefing und startet nicht direkt die Produktion.*

## <span id="_3-complete-and-confirm-the-brief" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-briefing-punkt-fur-punkt-ausfullen-und-bestatigen" class="project-doc-anchor" aria-hidden="true"></span>3. Briefing Punkt für Punkt ausfüllen und bestätigen {#_3-逐项填写并确认-brief}

Öffne die Seite für das Gespräch und das Briefing mit dem Hauptagenten. Auch ohne Schlüssel kannst du das Briefing manuell ausfüllen, speichern und bestätigen. Wenn du den Agenten um Vorschläge bittest, wird ein zusätzlicher Aufruf ausgelöst. Die Vorschläge bleiben auch nach der Übernahme ins Formular bearbeitbar.

1. **Zentrales Spielerlebnis und Hauptfigur:** Die Spielenden übernehmen die Rolle einer Person, die Leuchtfeuer repariert. Das Hauptziel ist es, die Fahrrinne wieder nutzbar zu machen. Zu Beginn untersuchen sie den Ort, an dem das Leuchtfeuer erloschen ist. Vermeiden: nur Hintergrundgeschichte ohne eine erste ausführbare Aufgabe.

2. **Quellennutzung und kreative Grenzen:** Die Identität des Verwalters und die Geografie müssen erhalten bleiben. Nebenfiguren dürfen ausgestaltet werden, bereits bestätigte Kernfakten dürfen nicht umgeschrieben werden. Vermeide, dass die KI Vermutungen als bereits in der Quelle belegte Fakten ausgibt.

3. **Umfang, Medien und Abschlussbedingungen:** Halten Sie die Ziele für Regionen, Orte und Haupthandlung überschaubar. Legen Sie unterschiedliche Enden und eine angestrebte tatsächliche Spielzeit fest. Vermeiden Sie es, Mengen aufzublähen oder die Gesamtzeichenzahl als Ersatz für spielbare Inhalte zu verwenden.

4. **Zielverständnis des Hauptagenten und offene Punkte:** Prüfe, wie er das Ziel versteht, und beantworte offene Fragen oder akzeptiere seine Annahmen ausdrücklich. Starte keine länger laufende Produktion, solange offene Fragen ungeklärt sind.

5. **Aktuelle feste Produktgrenzen:** Prüfe die Erklärungen zur Identität der Quelle, zu den Rechten und zum Veröffentlichungsprozess. Vermeide es, das Ankreuzen einer Erklärung mit einem abgeschlossenen Spieltest gleichzusetzen.

Wenn du eine Figur aus einer archivierten Welt als Vorlage für die Hauptfigur wählst, wähle den konkreten Figureneintrag ausdrücklich aus. Ist in der Quelle keine Figur verfügbar, erstelle eine eigene Hauptfigur oder wechsle die Quelle. Rate nicht anhand übereinstimmender Namen. Für die „Anzahl der zentralen Enden“ sind derzeit **2–12** vorgeschrieben. Ältere Einträge mit nur einem Ende bleiben lesbar, müssen aber vor einem neuen zugehörigen Vorgang überarbeitet und erneut bestätigt werden.

„Audio für die erste Version“ kann je nach verfügbaren Optionen als nicht erforderlich oder optional festgelegt werden. Zu den fest vorgegebenen Mindestanforderungen an Medien gehören prozedural erzeugte Karten, Figurenporträts und Szenenhintergründe. Gehen Sie nicht davon aus, dass bei einer Auswahl ohne Audio die Bilder nicht geprüft werden müssen.

Wählen Sie zuerst „Entwurf speichern“. Öffnen Sie ihn erneut, um zu prüfen, ob er noch vorhanden ist, und schließen Sie dann „Briefing bestätigen“ ab. Eine erfolgreiche Bestätigung setzt den Status lediglich auf „Genehmigung ausstehend“. **Es wurde noch kein neuer Build erstellt, und der vollständige kostenpflichtige Produktionsdurchlauf wurde nicht automatisch gestartet**.

[![Bereich für das Kernerlebnis im Briefing: Hauptfigur, Ziel, Konflikt und Einstiegsaufgabe eintragen, dann den Entwurf unten rechts speichern.](/images/tutorials/de/interactive/openworld-brief.png)](/images/tutorials/de/interactive/openworld-brief.png)

*Abbildung 3: Kernbereich der Briefing-Erfahrung: füllen Sie Protagonist, Ziel, Konflikt und Einstiegsaufgabe aus und speichern Sie den Entwurf unten rechts.*


[![Unter „Umfang, Medienressourcen und Abschlussbedingungen“ legst du Regionen, Orte, Haupthandlung und Enden zentral fest. Die Abbildung zeigt 2 zentrale Enden.](/images/tutorials/de/interactive/openworld-scale.png)](/images/tutorials/de/interactive/openworld-scale.png)

*Abbildung 4: Unter „Umfang, Medien und Abschlussbedingungen“ legen Sie Regionen, Orte, Haupthandlungsstränge und Enden an einer Stelle fest. Im Bild sind 2 zentrale Enden eingestellt.*


[![Die derzeitigen festen Grenzen des Produkts und die Bestätigung durch den Autor stehen am Ende des Briefings. Nach der Bestätigung erscheint „Modell und Budget prüfen“. Die Produktion hat noch nicht begonnen.](/images/tutorials/de/interactive/openworld-confirmation.png)](/images/tutorials/de/interactive/openworld-confirmation.png)

*Abb. 5: Die aktuellen festen Produktgrenzen und die Bestätigung durch den Autor stehen am Ende des Briefings. Nach der Bestätigung erscheint „Modell und Budget prüfen“. Die Produktion hat noch nicht begonnen.*


## <span id="_4-review-model-prices-and-budget-then-start" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-modell-preise-und-budget-prufen-dann-den-start-freigeben" class="project-doc-anchor" aria-hidden="true"></span>4. Modell, Preise und Budget prüfen, dann den Start freigeben {#_4-核对模型、价格与预算-再授权开始}

1. Prüfen Sie unter „Modelle, Zugangsdaten und Produktionsbudget prüfen“ den tatsächlichen Anbieter, das Modell, die Aufgabenzuordnungen und die verfügbaren Konfigurationen. Nehmen Sie Änderungen in den Einstellungen vor und prüfen Sie nach der Rückkehr erneut, ob alles für diesen Lauf bereit ist.
2. Prüfen Sie den erfassten Preisstand und das Budget. Liegt kein passendes Angebot vor, folgen Sie den Hinweisen auf der Seite. Übernehmen Sie nicht den Preis eines gleichnamigen Modells oder einer anderen Plattform.
3. Prüfen Sie die Anzahl der Aufrufe, die Ein- und Ausgabekontingente, die geschätzten Kosten und die Reserve für Korrekturen. Dies sind genehmigte Obergrenzen, weder eine Zusage vollständiger Ausschöpfung noch eine tatsächliche Abrechnung.
4. Gehen Sie weiter zu „Quellen, Produktionsplan und Autorenfreigabe festschreiben“. Prüfen Sie, was bei diesem Lauf gelesen wird, welche Aufgaben voneinander abhängen und welche Hinweise zu den Rechten gelten.
5. Bestätigen Sie den Start dieses Laufs über die dafür vorgesehene Startschaltfläche. Erst nach erneuter Prüfung von Quellen, Briefing, Modell und Budget schreibt das System die Grundlagen fest und erstellt die Produktionsaufgaben.

Wenn eine Quelle fehlt, die Konfiguration veraltet oder das Budget ungültig ist, beheben Sie das Problem anhand des entsprechenden Hinweises und starten Sie die Vorbereitung erneut. Ändern Sie die Datenbank nicht direkt und klicken Sie nicht mehrmals auf Starten.

[![Seite zur Vorabprüfung von Modell und Budget. Die Verbindungsdomain ist unkenntlich gemacht und die abgebildeten Zugangsdaten sind noch nicht vollständig. Kümmere dich erst um die Hinweise zur Konfiguration und zum Preisangebot und bestätige dann das Budget.](/images/tutorials/de/interactive/openworld-model-budget.png)](/images/tutorials/de/interactive/openworld-model-budget.png)

*Abbildung 6: Seite zur Vorabprüfung von Modell und Budget. Die Verbindungsdomain ist unkenntlich gemacht, und in der Abbildung fehlen noch Zugangsdaten. Kümmern Sie sich zuerst um die Konfigurations- und Preishinweise und bestätigen Sie dann das Budget.*

## <span id="_5-review-all-three-production-lines" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-die-laufende-produktion-unter-drei-gesichtspunkten-prufen" class="project-doc-anchor" aria-hidden="true"></span>5. Die laufende Produktion unter drei Gesichtspunkten prüfen {#_5-按三条线审查当前制作}

Der Arbeitsbereich ist in „Spielinhalte“, „Konfiguration der Produktsysteme“ und „Produktion von Medienressourcen“ unterteilt. Zusammen bilden sie ein einziges Werk:

- **Spielinhalte:** Prüfen Sie die Geschichte, die Hauptfigur, die Figuren, die Quests, die Dialoge und die Enden. Erklären Sie im Beispiel, wie der Grund für das Erlöschen der Lichter entdeckt wird und wie es weitergeht, wenn die Verhandlungen scheitern.
- **Konfiguration der Produktsysteme:** Prüfen Sie Karten, Aktionen, Kämpfe, Fortschritt, Herstellung und Handel sowie die Bedingungen. Nur weil in einem Textabschnitt eine Belohnung vergeben wird, heißt das nicht, dass sie nach den Regeln bereits gewährt wurde.
- **Produktion von Medieninhalten:** Prüfen Sie Figurenporträts, Szenenhintergründe, Karten und deren tatsächliche Verknüpfungen. Öffnen Sie jedes Bild einzeln, nehmen Sie es an oder schicken Sie es zurück und bestätigen Sie ausdrücklich, dass Sie es tatsächlich angesehen haben. Weder das Gruppieren von Figuren noch automatische Prüfungen ersetzen die visuelle Beurteilung.

Klappe eine Aufgabe auf, um Abhängigkeiten, Blockaden, Kosten und Optionen zur Fehlerbehebung zu sehen. Solange ein Arbeitsstrang nicht abgeschlossen ist, übernimm keine Ergebnisse aus einem anderen Build oder einem integrierten Werk. Bei einer Überarbeitung oder Nachbesserung wird ein untergeordneter Build erstellt. Betroffene nachgelagerte Teile werden neu zusammengestellt und geprüft. Die ursprüngliche Version und die gespeicherten Stände bleiben erhalten.

Kehren Sie nach einer Unterbrechung zuerst zur ursprünglichen Aufgabe zurück und prüfen Sie ihren Status. Liegt im System bereits ein fertiges Ergebnis vor, setzen Sie den ursprünglichen Ablauf fort. Ist das Ergebnis unbekannt, prüfen Sie es anhand der ursprünglichen Hinweise. Senden Sie die Anfrage nicht stillschweigend erneut und legen Sie kein gleichnamiges Werk an, um frühere Kosten zu tilgen.

## <span id="_6-complete-quality-gates-and-graybox-play-before-publication" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-qualitatsprufung-und-gray-box-spieltest-vor-der-veroffentlichung-abschließen" class="project-doc-anchor" aria-hidden="true"></span>6. Qualitätsprüfung und Gray-Box-Spieltest vor der Veröffentlichung abschließen {#_6-发布前完成质量门和灰盒试玩}

Öffnen Sie “Qualität, Live-Test, Probleme & Aktualisierungsvalidierung” und folgen Sie dem tatsächlichen Seitenablauf:

1. **Verbindliche Freigabekriterien ohne Ausnahmen:** Beheben Sie zuerst tatsächliche Blockaden, etwa bei Quellen, Zusammenstellung, Regeln und erforderlichen Medienressourcen.
2. **Doppelte Prüfung von Spielbalance und Erzählung:** Sehen Sie sich die Rückmeldungen des aktuellen Modells an. Begründen Sie bei jeder Empfehlung einzeln, warum Sie von ihr abweichen, sofern eine Ausnahme zulässig ist. Verbindliche Freigabekriterien sind von Ausnahmen ausgeschlossen.
3. **Unabhängige Modell- und Datenkalibrierung:** Wählen Sie unter „Prüfvalidierung“ in den Einstellungen eine **Kombination aus Anbieter und Modell**, die sich von der für die Generierung verwendeten Kombination unterscheidet. Nur den Schlüssel zu wechseln, reicht für die Unabhängigkeit nicht aus. Bestätigen Sie die Kostenfreigabe, klicken Sie auf „Einmal unabhängig kalibrieren und Beleg einfrieren“ und prüfen Sie die tatsächlichen Ergebnisse. Rohtext aus einer fehlgeschlagenen Auswertung ist kein Nachweis einer bestandenen Prüfung.
4. **Isolierter Graybox-Spieltest:** Klicken Sie auf „Aktuellen Build probespielen“ und durchlaufen Sie über die Spieleroberfläche tatsächlich die für dieses Werk erforderlichen Kernabläufe, etwa Erkundung, Quests, Kampf, Fortschritt und Erholung. Wie auf der Seite beschrieben, können bis zu 6 Sitzungen mit dem aktuellen Build kombiniert werden, aber mindestens eine muss tatsächlich ein Ende erreichen.
5. **Problembelege:** Erfassen Sie entdeckte Probleme, beheben Sie blockierende Fehler und prüfen Sie die betroffenen Inhalte erneut.
6. **Qualitätsurteil für die Veröffentlichung einfrieren:** Prüfen Sie persönlich anhand von Stichproben die Erzählung und Spielerführung, die Unterschiede zwischen regionalen Quests, die Wissensgrenzen in Dialogen, Medienressourcen und Barrierefreiheit. Bestätigen Sie die Problemliste und wählen Sie dann „Alle Nachweise erneut prüfen und Qualitätsurteil einfrieren“.

Der Graybox-Spieltest hier ist nicht mit der späteren Abnahme beider Enden durch menschliche Spieler gleichzusetzen. Vor der Veröffentlichung sind für den aktuellen Build echte Nachweise zur Kalibrierung, zum Graybox-Spieltest und zur Qualität erforderlich. Machen Sie keine Angaben zu menschlichen Spielerfahrungen, die noch nicht stattgefunden haben.

## <span id="_7-publish-an-immutable-version-then-start-a-formal-save" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-eine-unveranderliche-version-veroffentlichen-und-dann-einen-offiziellen-spielstand-anlegen" class="project-doc-anchor" aria-hidden="true"></span>7. Eine unveränderliche Version veröffentlichen und dann einen offiziellen Spielstand anlegen {#_7-发布不可变版本-再开正式存档}

Öffne „ProductRelease verbindlich veröffentlichen“, gib den Namen der Veröffentlichung ein, prüfe Quellen und Rechte, Build und Qualitätsnachweise, die Regeln für unveränderliche Versionen und die Freigabe zur sofortigen Veröffentlichung. Klicke dann auf „Erneut prüfen und v… atomar veröffentlichen“. Halte nach erfolgreicher Veröffentlichung die tatsächlich veröffentlichte Version fest.

Öffne „Spieler“ und wähle deine eigene veröffentlichte Version aus. Entscheide dann ausdrücklich, ob du ein neues Spiel beginnst oder einen vorhandenen Spielstand fortsetzt. Produktionsvorschau, integriertes Beispiel und offizielle Veröffentlichung haben jeweils eine eigene Identität. Reiche den Fortschritt aus einer Version nicht zur Abnahme einer anderen ein.

Normale Änderungen am Entwurf wirken sich nicht auf veröffentlichte Inhalte aus, und ältere Spielstände werden nicht automatisch aktualisiert. Für spätere Korrekturen sind ein neuer Build und eine neue Veröffentlichung erforderlich.

## <span id="_8-play-and-resume" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-so-spielen-spieler-und-setzen-ihr-spiel-fort" class="project-doc-anchor" aria-hidden="true"></span>8. So spielen Spieler und setzen ihr Spiel fort {#_8-玩家怎样操作和继续}

1. **Szene und Karte:** Sieh dir zuerst dein aktuelles Ziel, deinen Standort und die verfügbaren Aktionen an. Prüfe die Voraussetzungen und Kosten der Bewegung, bevor du losgehst.
2. **Figuren und freie Eingabe:** Wähle zuerst ein Ziel und beschreibe dann, was du tun möchtest. Lies die Angaben zu Absicht, Risiko oder Bestätigung und prüfe nach dem Absenden den tatsächlichen Zustand. Die KI unterstützt dich während des Spiels nur begrenzt und darf den Zustand nicht beliebig ändern.
3. **Aufgaben, Charakter und Inventar:** Prüfe nach jedem Schritt die Aufgabenphase, Ressourcen, Ausrüstung und Entwicklung. Auch wenn der Text einen Erfolg meldet, muss dieser sich tatsächlich aus der Regelanwendung ergeben.
4. **Kampf, Herstellung und Handel:** Prüfe Materialien, Aktionsvoraussetzungen, Kosten und Abrechnung. Sind die Voraussetzungen nicht erfüllt, folge den Hinweisen, um sie zu erfüllen. Ändere nicht den Spielstand, um etwas freizuschalten.
5. **Weltchronik:** Prüfe, welche Ereignisse in dieser Zeitlinie tatsächlich stattgefunden haben. Vermische sie nicht mit anderen Spielständen oder Wahrheiten, die dem Autor bekannt sind.
6. **Spielstandeinstellungen:** Behalte deinen aktuellen Fortschritt und wähle nach dem Verlassen denselben Spielstand zum Weiterspielen. Prüfe Standort, Aufgaben und Gegenstände. Prüfe vor dem Löschen oder Abzweigen, ob du den richtigen Spielstand gewählt hast. Lade eine vollständige Sicherung separat herunter.

**Spielstand nach dem Sprachwechsel finden.** Suchen Sie unter Mehr → Spielstände, Zweige und Einstellungen nach der veröffentlichten Version und dem vergebenen Namen. Prüfen Sie übergeordneten Spielstand, Aufgabenfortschritt und Verfügbarkeit. Status und Verzweigung können in der neuen Sprache erscheinen. Vergleichen Sie bei gleichen Namen Ort und abgeschlossene Ereignisse, bevor Sie fortfahren. Bewahren Sie das Original auf.

Behalten Sie bei einem Ausfall des Modelldienstes den aktuellen Spielzug und die Aufgabe bei und prüfen Sie zuerst, ob das Ergebnis bereits übermittelt wurde. Eine Antwort, die nach einem Spielstandwechsel eintrifft, darf nicht als Ergebnis für den neuen Spielstand gelten. Kehren Sie zum ursprünglichen Spielstand zurück und nutzen Sie dessen ursprüngliche Wiederherstellungsoption.

[![Öffnen Sie über „Zuerst Salzgrat: Die Nacht, in der der Strom versiegte ausprobieren“ die Übersicht des integrierten Werks und klicken Sie dann auf „Installieren und starten“. Alle folgenden Bilder aus Spielersicht stammen aus diesem spielfertigen Beispielwerk.](/images/tutorials/de/interactive/openworld-showcase-start.png)](/images/tutorials/de/interactive/openworld-showcase-start.png)

*Abb. 7: Wähle „Salzgrat: Die Nacht, in der das Wasser versiegte ausprobieren“, um die Einführung in das integrierte Werk zu öffnen. Klicke dann auf „Installieren und starten“. Alle folgenden Bilder der Spieleransicht stammen aus diesem fertigen Beispielwerk.*


[![Tatsächliche Spieleransicht: Die veröffentlichte Version ist oben angeheftet. Links kannst du zwischen Szenen, Karten, Quests und Figuren wechseln. Lies zuerst, welche Aktionen gerade möglich sind.](/images/tutorials/de/interactive/openworld-player-scene.png)](/images/tutorials/de/interactive/openworld-player-scene.png)

*Abbildung 8: Die tatsächliche Spieleransicht. Oben ist die veröffentlichte Version angeheftet; links wechseln Sie zwischen Szene, Karte, Aufgaben und Figuren. Lesen Sie zuerst, welche Aktionen gerade möglich sind.*


[![Wähle „Karte“, um deinen Standort, verbundene Orte und Reiseaktionen zu sehen. Prüfe zuerst die Voraussetzungen und Kosten.](/images/tutorials/de/interactive/openworld-player-map.png)](/images/tutorials/de/interactive/openworld-player-map.png)

*Abb. 9: Klicke auf „Karte“, um deinen aktuellen Standort, verbundene Orte und Reiseaktionen zu sehen. Prüfe zuerst die Voraussetzungen und Kosten.*


[![Scrolle unter „Mehr“ nach unten zu „Spielstände, Zweige und Einstellungen“, fülle „Aktuellen Fortschritt benennen“ aus und speichere. Der Screenshot zeigt den tatsächlich gespeicherten Spielstand „Tutorial-Demo: Vor dem Aufbruch“.](/images/tutorials/de/interactive/openworld-player-saves.png)](/images/tutorials/de/interactive/openworld-player-saves.png)

*Abb. 10: Scrollen Sie unter „Mehr“ nach unten zu „Spielstände, Zweige und Einstellungen“, füllen Sie „Aktuellen Fortschritt benennen“ aus und speichern Sie. Der Spielstand „Tutorial-Demo: Vor dem Aufbruch“ wurde in diesem Beispiel tatsächlich gespeichert.*

## <span id="_9-complete-human-dual-ending-acceptance-after-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-abnahmetests-fur-beide-enden-nach-der-veroffentlichung-durch-menschliche-testpersonen-abschließen" class="project-doc-anchor" aria-hidden="true"></span>9. Abnahmetests für beide Enden nach der Veröffentlichung durch menschliche Testpersonen abschließen {#_9-发布后完成真人双结局验收}

Nutze nach der ersten offiziellen Veröffentlichung reale Spielsitzungen mit dieser Version, um das Spielerlebnis zu überprüfen und abzunehmen:

1. Spiele selbst **2–6 Routen bis zu mindestens zwei unterschiedlichen Enden** und decke dabei die zentrale Spielschleife des Werks und die Wiederherstellung ab. Mindestens eine freie Eingabe muss tatsächlich eine Antwort der KI zur Laufzeit erhalten; ein Demo-Werk ohne API ist dafür kein Ersatz.
2. Kehre zu „Vollständiger menschlicher Spieltest mit zwei Enden“ zurück und wähle den entsprechenden Spielstand aus. Dafür ist ein Nachweis über eine erfolgreich bestandene unabhängige Kalibrierung erforderlich.
3. Gib die tatsächliche Spielzeit ohne Leerlauf, die Bewertungen und Beobachtungen zu den zehn Punkten sowie Kosten und Wartezeiten an. Wenn sich die Kosten beim Anbieter nicht ermitteln lassen, wähle „Anbieter hat keine zuordenbaren Kosten angegeben“. Gib Schätzungen nicht als abgerechnete Beträge aus.
4. Die Person, die tatsächlich gespielt hat, muss die vier Erklärungen einzeln bestätigen und dann „Beide Routen erneut prüfen und Nachweis des vollständigen menschlichen Spieltests einfrieren“ auswählen. Halte Probleme wahrheitsgemäß fest, damit sie behoben werden können. Weder ein Modell noch ein automatisiertes Skript darf stellvertretend unterschreiben.

Dieser Schritt erfolgt nach der Veröffentlichung. **Nutzer müssen keine menschliche Rückmeldung ausfüllen, um die erste veröffentlichte Version erstellen zu können**. Technische Tests, das Durchspielen integrierter Beispiele und automatisiertes Spielen können diesen Schritt nicht ersetzen.

## <span id="_10-repair-and-verify-the-new-version-and-old-save" class="project-doc-anchor" aria-hidden="true"></span><span id="_10-probleme-beheben-dann-die-neue-version-und-alte-speicherstande-prufen" class="project-doc-anchor" aria-hidden="true"></span>10. Probleme beheben, dann die neue Version und alte Speicherstände prüfen {#_10-修复问题-再验证新版本和旧档}

Erfasse ein tatsächliches Problem in der veröffentlichten Version, verknüpfe den vollständigen Spieltestbericht und lege über den Einstieg zur gezielten Korrektur eine Folgeproduktion an. Prüfe die Änderungen, führe die betroffenen Qualitätsschritte erneut aus und veröffentliche dann die direkte Nachfolgeversion der Ausgangsversion.

Spiele in der korrigierten Version noch einmal bis zu beiden Enden. Prüfe jedes ursprüngliche Problem und jeden schlecht bewerteten Punkt erneut, trage deine Beobachtungen unter „Validierung der korrigierten Version durch menschliche Testspieler“ ein und verknüpfe die tatsächlich gespielten Routen. Öffne den alten Spielstand tatsächlich: Er soll weiterhin mit der alten Version laufen. Überprüfe einen ausdrücklich erstellten migrierten Unterspielstand nur, wenn das System die Kompatibilität bestätigt. Friere den Nachweis ein, sobald die Erklärung zur tatsächlich vorgenommenen Aktualisierung abgeschlossen ist, und behalte die alte Version und den alten Spielstand.

Spielende können unter „Mehr → Lokales Spielprotokoll lesen“ Statistiken zu Quests, Reisen, Kämpfen und wiederholten Inhalten einsehen. Die Zeit zwischen dem ersten und dem letzten Eintrag schließt Leerlauf und Offline-Zeiten ein und gilt daher nicht als aktive Spielzeit. Übereinstimmende Fingerabdrücke bedeuten nicht zwangsläufig, dass sich Inhalte semantisch wiederholen. Manuell exportierte Feedbackdateien werden auf diesem Gerät gespeichert. Sie werden nicht automatisch hochgeladen, und es wird auch kein Beleg für eine menschliche Abnahme automatisch erstellt.

## <span id="common-blockers" class="project-doc-anchor" aria-hidden="true"></span><span id="haufige-stolpersteine" class="project-doc-anchor" aria-hidden="true"></span>Häufige Stolpersteine {#常见卡点}

| Symptom | Zuerst erledigen |
| --- | --- |
| Der Roman ist fertig, aber die Produktion kann nicht direkt beginnen | Leiten Sie zuerst ausdrücklich eine Welt ab, prüfen Sie die Versiegelung und wählen Sie dann diese Version aus |
| Das Briefing ist bestätigt, aber die Produktion kommt nicht voran | Prüfen Sie weiter das Modell und das Budget und autorisieren Sie den formellen Produktionsstart gesondert |
| Die Kalibrierung kann nicht beginnen | Prüfen Sie die Validierungsrouten der Überprüfung, die unterschiedlichen Anbieter-Modell-Kombinationen und die Autorisierung für diesen Durchlauf |
| Alle Bilder sind vorhanden, aber die Qualitätsprüfung blockiert den Fortschritt weiterhin | Prüfen und bestätigen Sie jedes Bild einzeln und kontrollieren Sie die Zuordnungen sowie den Beleg des aktuellen Builds |
| Die erste Version ist noch nicht veröffentlicht; Belege für die menschliche Prüfung beider Enden sind deshalb noch nicht möglich | Schließen Sie zuerst die verpflichtenden Freigabeprüfungen vor Veröffentlichung, die Kalibrierung, die Gray-Box-Tests und das abschließende Qualitätsurteil ab. Führen Sie die menschliche Abnahme nach der Veröffentlichung durch |
| Die neue Version ist fertig, aber der alte Spielstand bleibt unverändert | Das ist bei der Versionsbindung normal. Verwenden Sie eine zulässige explizite Kompatibilitätsmigration, ohne den alten Spielstand zu überschreiben |

**Abschlussprüfung:** Die versiegelte Quelle auswählen; das Briefing und die Startfreigabe bestätigen; die Ergebnisse aller drei Arbeitsstränge und die Bilder prüfen; die aktuelle Qualitätsprüfung und die Graybox-Tests bestehen; die tatsächliche Version veröffentlichen; sicherstellen, dass reguläre Spielstände fortgesetzt werden können; den Spieltest durch echte Personen nach der Veröffentlichung durchführen, erforderliche Korrekturen überprüfen und die Ergebnisse wahrheitsgemäß festhalten. Aktuelle Funktionen und bisherige Aufzeichnungen stehen in der [Übersicht zur textbasierten offenen Welt](/de/features/interactive/open-world).
