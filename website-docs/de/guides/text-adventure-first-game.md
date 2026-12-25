<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-playtest-and-export-your-first-text-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="erstelle-teste-und-exportiere-dein-erstes-textadventure" class="project-doc-anchor" aria-hidden="true"></span>Erstelle, teste und exportiere dein erstes Textadventure {#制作、试玩并导出第一款文字冒险}

Die folgenden Screenshots wurden am 2. Dezember 2026 in der tatsächlich lokal laufenden Entwicklungsversion aufgenommen. Dabei wurden ein isolierter fiktiver Demo-Arbeitsbereich und integrierte Werke verwendet. Klicke auf ein Bild, um es zu vergrößern, und nutze die Bildunterschrift, um die entsprechende Schaltfläche zu finden. Der Plan des Autors, die Vorabprüfung und das Spielen der integrierten Werke sind separat gekennzeichnet. Die für Verbindungen verwendeten Domainnamen wurden unkenntlich gemacht.

Dieses Tutorial richtet sich an Autoren: Erstelle aus einer versiegelten Welt ein kurzes Abenteuer mit Einstieg, Quests, Aktionen und einem Ende. Überprüfe anschließend die Spielstände und die Auslieferungsdateien. Textadventures sind derzeit als Vorschau verfügbar. Der Abschluss des technischen Ablaufs macht dein Abenteuer nicht automatisch zu einer Empfehlung der Community.

Wenn du zuerst eine fertige Geschichte ausprobieren möchtest, schau dir die [Beispiele ohne API](/de/guides/examples) an. Eines davon, „Nebelhafen: Die Glocke der verlorenen Flut“, ist ein AVG. Zum Spielen eines Textadventures benötigst du ein veröffentlichtes Textadventure-Spielpaket, das die Voraussetzungen erfüllt. „Den Leuchtturmschlüssel vor der Flut zurückholen“ ist unten nur ein **Beispiel für ein Gestaltungsziel**. Du musst das Spiel selbst erstellen. Verwechsle das lokale Entwicklungsprotokoll des Vorzeigeprojekts nicht mit einem mitgelieferten fertigen Spiel zum Herunterladen.

## <span id="_1-prepare-a-world-that-supports-a-short-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-bereite-eine-welt-vor-die-als-schauplatz-fur-ein-kurzes-abenteuer-dienen-kann" class="project-doc-anchor" aria-hidden="true"></span>1. Bereite eine Welt vor, die als Schauplatz für ein kurzes Abenteuer dienen kann {#_1-准备一个能支撑短冒险的世界}

Bereite unter „Welten-Engine → Meine Welten“ einige zusammenhängende Elemente vor: eine Person, die Lampen repariert und einen Schlüssel sucht, eine Aufsichtsperson, einen Kai und einen Leuchtturm, die steigende Flut als Hintergrund sowie die Fakten, die die KI nicht umschreiben darf. Prüfe alles und archiviere es dann unter „Versionen und Archivierung“.

Der Autor kann ausdrücklich einen Weltentwurf aus dem Roman ableiten, ihn anschließend prüfen und versiegeln. Ein Romanentwurf kann nicht direkt als verbindliche Grundlage für ein Spiel dienen. Die Ableitung ändert nichts an der Zuordnung des ursprünglichen Romans, und Änderungen im Spiel werden nicht automatisch in die Welt zurückgeschrieben.

Prüfe in den [Modelleinstellungen](/de/getting-started/model-config) die Aufrufe von Textmodellen und die Aufgabenzuordnung. Wenn du Illustrationen verwendest, prüfe auch den aktuellen Bilddienst und die Herkunft der Nutzungsrechte. Erstelle zuerst eine [vollständige Sicherung](/de/guides/backup-restore) und plane ein für dich vertretbares Budget für die Aufrufe ein. Prüfe die Modellschätzungen und die Abrechnungen der Anbieter getrennt.

[![Frieren Sie unter „Versionen und Archivierung“ zuerst die Revision ein und veröffentlichen Sie eine Version der Welt. Übergeben Sie diese anschließend auf der rechten Seite an ein bestimmtes Produkt. In diesem Schritt wird noch kein Spiel erstellt.](/images/tutorials/de/interactive/shared-world-release.png)](/images/tutorials/de/interactive/shared-world-release.png)

*Abbildung 1: Friere unter „Versionen und Archivierung“ zunächst die Revision ein und veröffentliche eine Weltversion. Übergib sie dann rechts an ein bestimmtes Produkt. Zu diesem Zeitpunkt wurde noch kein Spiel erstellt.*

## <span id="_2-save-the-brief-under-product-direction" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-„produktausrichtung-offnen-und-das-produktionsbriefing-speichern" class="project-doc-anchor" aria-hidden="true"></span>2. „Produktausrichtung“ öffnen und das Produktionsbriefing speichern {#_2-进入-产品定向-保存制作简报}

Klicken Sie auf der Versionsseite der Welt auf „An Textadventure übergeben“ oder öffnen Sie „Textadventure → Produktausrichtung“. Prüfen Sie zuerst den „Arbeitsbereich für die Erstellung“. Erscheint „Automatische Spielproduktion erfordert eine Projektfreigabe“, klicken Sie auf „Für das aktuelle Projekt ausdrücklich aktivieren“. Dieser Schalter öffnet den Zugang zur Produktion für das aktuelle Projekt; er ersetzt nicht die Freigabe für diese Aufgabe. Wählen Sie bei einer neuen Produktion die richtige „Eingefrorene WorldRelease“ und geben Sie dann Ziel, Umfang und Materialanforderungen des Werks an.

[![Gib unter „Produktausrichtung“ den Titel, die Hauptfigur und das Einstiegsziel ein und überprüfe die Produktionsqualität, den Umfang und die visuellen Ziele.](/images/tutorials/de/interactive/adventure-direction.png)](/images/tutorials/de/interactive/adventure-direction.png)

*Abb. 2: Gib unter „Produktausrichtung“ den Titel, die Hauptfigur und das Einstiegsziel ein und prüfe Produktionsqualität, Umfang und visuelle Ziele.*


Beim ersten Mal kannst du deine Schreibanweisungen so formulieren:

> Entwirf ein Hafenabenteuer mit überschaubarem Umfang. Die Spielfigur repariert Lampen und muss vor der Flut den Schlüssel finden und entscheiden, was wegen des erloschenen Lichts zu tun ist. Behalte die Identität des Wächters und die Anordnung der Hafenanlagen bei. Auch ein Fehlschlag soll in eine neue Lage führen. Entscheidungen sollen nachvollziehbare Bedingungen haben, Ressourcen kosten und unterschiedliche Folgen haben, statt nur den Schlusssatz auszutauschen.

Nutze im „Produktvertrag für Textabenteuer“ den „Schnellassistenten“. Prüfe zuerst, ob der voreingestellte Umfang passt, und fülle dann Folgendes aus:

| Einstellung | Auswahlhilfe |
| --- | --- |
| Umgang mit Quellen | Bei wenig Material wählen Sie „Spärliche Quellen zuerst ausbauen“, bei bereits detailliert ausgearbeiteter Welt „Tiefe reichhaltiger Quellen bewahren“. Liegt eine vollständige Gliederung des Autors vor, wählen Sie die entsprechende Option. |
| Erzählperspektive | Wählen Sie die erste oder zweite Person und behalten Sie sie im gesamten Text bei. |
| Sichtbarkeit der Konsequenzen | Für den Einstieg macht „Ausdrücklich anzeigen“ Bedingungen, Kosten und Ergebnisse verständlich. |
| Angestrebtes emotionales Erlebnis | Zum Beispiel: „Zunächst Zeitdruck spüren, durch Nachforschungen Vertrauen gewinnen und am Ende für die eigenen Entscheidungen einstehen.“ |
| Anforderungen an Illustrationen | Wählen Sie zunächst eine Stufe, die Sie bewältigen können. Das Spiel sollte auch allein mit Text bis zum Ende spielbar sein. |

Wenn du genaue Mengen brauchst, wechsle zu „Erweiterte Steuerung“ und prüfe jeden Punkt einzeln: Großregionen, Regionen, Orte, Szenen, Nebenquests, regionale Ereignisse, Mindestanzahl gangbarer Routen und Dichte der Wahlmöglichkeiten. Höhere Zahlen bedeuten meist mehr Aufwand für Produktion und Prüfung. Setze nicht alles nur der „Vollständigkeit“ halber auf den Höchstwert.

[![Scrolle nach unten zu „Produktvertrag für Textabenteuer“ und lege dort den Umgang mit Quellen, die Perspektive, die Transparenz der Konsequenzen und die emotionalen Ziele fest.](/images/tutorials/de/interactive/adventure-wizard.png)](/images/tutorials/de/interactive/adventure-wizard.png)

*Abbildung 3: Scrolle nach unten zum „Produktvertrag für das Textabenteuer“, um den Umgang mit Quellen, die Erzählperspektive, die Transparenz der Konsequenzen und die emotionalen Ziele festzulegen.*


1. Lies und bestätige die „Vier Grenzen“, prüfe die Regeln, den Schreibschutz der Quelle und die Rechte am Material und klicke dann auf „Spielbaren Einstieg analysieren“. Dabei wird die versiegelte Welt gelesen und es werden nachvollziehbare Vorschläge ausgegeben, ohne einen Build zu erstellen oder ein Modell zur Inhaltserstellung aufzurufen.

[![Nachdem du alle vier Grenzen eingetragen und bestätigt hast, klicke zuerst auf „Spielbaren Einstieg analysieren“. Damit beginnt die Produktion noch nicht.](/images/tutorials/de/interactive/adventure-analysis-entry.png)](/images/tutorials/de/interactive/adventure-analysis-entry.png)

*Abbildung 4: Nachdem Sie alle vier Grenzen eingetragen und bestätigt haben, klicken Sie zuerst auf „Spielbare Ausgangspunkte analysieren“. Damit beginnt die Produktion noch nicht.*


2. Wähle unter „Nachvollziehbarer Ausgangspunkt“ einen zum Werk passenden Ausgangspunkt: Haupthandlung, Nebenhandlung, Figur oder einen benutzerdefinierten Ausgangspunkt. Prüfe, was diesmal gelesen wird, was erhalten bleiben muss und was nicht geändert werden darf.

[![Sehen Sie sich nach der Analyse die „Nachvollziehbaren Ausgangspunkte“ an und wählen Sie den Vorschlag, der zu diesem Werk passt. Die aktuelle Auswahl ist hervorgehoben.](/images/tutorials/de/interactive/adventure-starting-points.png)](/images/tutorials/de/interactive/adventure-starting-points.png)

*Abbildung 5: Sieh dir nach der Analyse die „Nachvollziehbaren Ausgangspunkte“ an und wähle die passende Option für dieses Werk. Die aktuelle Option ist hervorgehoben.*


3. Klicke auf „Striktes Briefing erstellen“ und sieh dir die Prüfzusammenfassung, den Umfang, die Medienressourcen und die offenen Punkte an. Behebe die Blockaden und klicke dann auf „Briefing-Revision speichern“. Diese Schritte dienen der deterministischen Vorbereitung des Briefings, nicht der automatischen Inhaltserstellung. Prüfe vor dem Verlassen der Seite, ob der Produktionsdatensatz angezeigt wird. Nicht gespeicherte Formulareingaben gelten nicht als gespeichertes Briefing.

[![Nach der Analyse erscheinen nacheinander „Striktes Briefing erstellen“ und „Briefing-Revision speichern“. Prüfe vor dem Speichern die Prüfzusammenfassung unten.](/images/tutorials/de/interactive/adventure-brief-save.png)](/images/tutorials/de/interactive/adventure-brief-save.png)

*Abbildung 6: Nach der Analyse erscheinen nacheinander „Striktes Briefing erstellen“ und „Briefing-Revision speichern“. Prüfe vor dem Speichern die unten stehende Prüfzusammenfassung.*

**Das Speichern des Briefings hat die automatische Produktion noch nicht gestartet.**

## <span id="_3-authorize-separately-and-follow-production" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-gesondert-autorisieren-und-die-automatische-produktion-verfolgen" class="project-doc-anchor" aria-hidden="true"></span>3. Gesondert autorisieren und die automatische Produktion verfolgen {#_3-单独授权-跟踪自动制作}

Prüfe unter „Automatische Produktion“ den ausgewählten Produktionsdatensatz, das aktuelle Briefing, das Modell und das Budget. Klicke nach der Bestätigung auf „Als Autor autorisieren und automatische Produktion starten“.

[![Nach dem Speichern des Briefings erscheint die separate Aktion „Autor gibt die automatische Produktion frei und startet sie“. Die Aufnahme zeigt den Stand vor dem Start und keinen vorgetäuschten Produktionsfortschritt.](/images/tutorials/de/interactive/adventure-production-start.png)](/images/tutorials/de/interactive/adventure-production-start.png)

*Abbildung 7: Nach dem Speichern des Briefings erscheint die separate Option „Autor gibt die automatisierte Produktion frei und startet sie“. Die Abbildung zeigt den Zustand vor dem Start und täuscht keinen Produktionsfortschritt vor.*


Die Produktion gliedert sich in Aufgaben für Geschichte, Figuren, Handlungswege und Enden, Haupt- und Nebenhandlungen, Quests, Szenentexte, Dialoge, Medienressourcen und mehr. Prüfen Sie die Aufgabenabhängigkeiten, die Originalantworten und die tatsächlichen Arbeitsergebnisse. Eine einzelne Modellantwort bedeutet nicht, dass das ganze Spiel fertig ist.

- **Autor muss tätig werden:** Öffnen Sie die betreffende Quelle, den Entwurf oder den visuellen Anker der Figur. Prüfen Sie den Inhalt, bevor Sie die Bestätigung absenden.
- **Fehlgeschlagen:** Sehen Sie sich den Fehler der jeweiligen Aufgabe an. Kehren Sie zum ursprünglichen Einstiegspunkt zurück, um die Aufgabe zu überarbeiten, nachzubessern oder fortzusetzen. Die erweiterte JSON-Überarbeitung ist nur für fehlgeschlagene Textaufgaben vorgesehen, die die Seite ausdrücklich unterstützt. Format und stabile Kennungen müssen erhalten bleiben.
- **Budget reicht nicht aus:** Behalten Sie zuerst die alte Runde bei. Erstellen Sie dann durch Anpassung des Budgets oder des Briefings eine Folgeproduktion. Klicken Sie nicht auf gut Glück immer wieder auf „Fortsetzen“.
- **Ergebnis unbekannt:** Prüfen Sie zuerst die ursprüngliche Aufgabe und den Vorschlag. Wiederholen Sie keinen kostenpflichtigen Aufruf, der möglicherweise bereits abgeschlossen ist.

Wähle bei deiner Rückkehr den ursprünglichen Produktionseintrag aus, um weiterzumachen. Lege zum Fortsetzen der Aufgabe kein neues Spiel mit demselben Namen an.

## <span id="_4-check-playability-not-just-readable-prose" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-prufe-ob-die-inhalte-nicht-nur-lesbar-sondern-auch-spielbar-sind" class="project-doc-anchor" aria-hidden="true"></span>4. Prüfe, ob die Inhalte nicht nur lesbar, sondern auch spielbar sind {#_4-审查内容-确保-能玩-而不只是-能读}

Öffne in der Werkstatt zur Artefaktprüfung unter „Automatische Produktion“ die Inhalte der aktuellen Build-Version einzeln und gleiche sie mit „Orte und Karten“, „Gegenstände, Fähigkeiten und Aktionen“ sowie „Quests und Enden“ ab:

1. **Mit Handlung beginnen.** Die Spieler wissen, wer sie sind, was ihr aktuelles Ziel ist, wohin sie gehen können und was sie zuerst tun sollen.
2. **Aufgaben brauchen Ursachen und Folgen.** Hauptaufgaben, Nebenaufgaben und regionale Ereignisse sind nicht bloß Wiederholungen mit anderen Namen. Nebenaufgaben müssen erst angenommen werden, bevor man sie angeht, und für den Abschluss von Aufgaben gelten echte Bedingungen.
3. **Entscheidungen müssen sich unterscheiden.** Um einen Schlüssel zu verhandeln und nach einer Alternative zu suchen muss zum Beispiel unterschiedliche Voraussetzungen oder Folgen haben. Andere Schaltflächenbeschriftungen allein reichen nicht.
4. **Das Figurensystem muss stimmig sein.** Für die von den Regeln verlangten Attribute, Fertigkeiten, Ressourcen, Ausrüstungsplätze und Gegenstände gibt es entsprechende Daten. Nur weil ein Gegenstand im Erzähltext vorkommt, befindet er sich noch nicht im Inventar.
5. **Handlungswege müssen zu einem Abschluss führen können.** Prüfen, wie der Einstieg zu den Enden führt, wie es nach einem Fehlschlag weitergeht und ob der tatsächliche Zustand darüber entscheidet, welche Enden erreichbar sind.

**Fehlt laut Prüfung ein Ort**, öffnen Sie die angegebene Szene und prüfen Sie den genauen Ortsnamen in Titel, Zusammenfassung oder Handlungsschritten. Heißt der Ort „Alter Hafen“, ergänzen Sie etwa „der Steg“ zu „der Steg am Ort Alter Hafen“ und prüfen Sie erneut. Verwenden Sie auch nach einem Sprachwechsel bei jedem Hinweis den Originalnamen.

Falls Änderungen nötig sind, reiche sie über den Überarbeitungszugang des aktuellen Artefakts ein. Prüfe anschließend erneut die davon abhängigen Aufgaben und Zusammenstellungsergebnisse. Bearbeite eingefrorene Veröffentlichungspakete oder ältere Archive nicht direkt.

## <span id="_5-review-images-under-quality-and-assets" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-offne-„qualitat-und-materialien-und-prufe-die-bilder-einzeln" class="project-doc-anchor" aria-hidden="true"></span>5. Öffne „Qualität und Materialien“ und prüfe die Bilder einzeln {#_5-到-质量与素材-逐张审图}

Wenn Bilder vorliegen, prüfe zuerst die visuelle Ausrichtung und die Figurenreferenzen und sieh dir danach jedes tatsächliche Bild einzeln an. Prüfe die Identität der Figuren, den Schauplatz, den Bildinhalt, die Lesbarkeit des Textes, die Quelle und die Nutzungsrechte. Sende jedes Bild, das die Anforderungen nicht erfüllt, mit einer klaren Erklärung zurück. Akzeptiere nur Bilder, die die Prüfung bestehen.

Bestätigen Sie als Autor jedes Bild einzeln und füllen Sie den auf der Seite verlangten Prüfnachweis aus. Eine bestandene automatische Sichtprüfung bedeutet nicht, dass der Autor das Bild gesehen hat. Auch das Hochladen, Generieren oder Annehmen eines Bildes bedeutet nicht, dass es mit der richtigen Szene verknüpft ist. Prüfen Sie im Probespiel, was tatsächlich angezeigt wird.

Prüfe, was die Qualitätsfreigabe blockiert, behebe die Fehler gezielt in den betroffenen Aufgaben und prüfe anschließend die davon abhängigen Arbeiten erneut. Wenn sich Figuren oder Karten geändert haben, darfst du die neue Version nicht auf Basis der Qualitätsbewertung der alten Version freigeben.

## <span id="_6-play-the-current-build-before-recording-real-acceptance" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-teste-zuerst-den-aktuellen-build-im-spiel-und-trage-dann-die-tatsachlichen-abnahmeergebnisse-ein" class="project-doc-anchor" aria-hidden="true"></span>6. Teste zuerst den aktuellen Build im Spiel und trage dann die tatsächlichen Abnahmeergebnisse ein {#_6-先试玩当前-build-再填真实验收}

Verwende die „unveröffentlichte Testversion“ aus dem aktuellen Produktionseintrag und prüfe, ob sie auf dem Bildschirm als solche gekennzeichnet ist. Spiele zuerst eine der Hauptrouten bis zum Ende durch:

1. Lies den Einstieg, sieh dich um, sprich mit den anwesenden Figuren und nutze die aktuell verfügbaren Aktionen, um voranzukommen.
2. Sieh ins Questlog, nimm eine Nebenquest an und prüfe, wie sich ihre Phase ändert. Probiere Aktionen aus, deren Voraussetzungen nicht erfüllt sind, und prüfe, ob die Hinweise verständlich sind.
3. Öffne die Ansichten für Figur, Inventar und Ausrüstung und prüfe, was beim Erhalten, Verbrauchen und Anlegen von Gegenständen sowie beim Verbessern von Fertigkeiten tatsächlich passiert.
4. Speichere vor einer wichtigen Entscheidung, spiele bis zu einem Ende weiter und überprüfe dann von einer zulässigen Verzweigung oder einem zulässigen Spielstand aus einen anderen Weg.
5. Verlasse das Spiel und öffne denselben Spielstand erneut. Prüfe Ort, Quests, Gegenstände und aktuelle Version. Ein gewöhnliches Neuladen ist keine vollständige Sicherung.

Beschreibe in einem Spielclient mit Freitexteingabe, was du tun möchtest, wem gegenüber und auf welche Weise. Prüfe vor dem Bestätigen, welcher Aktion deine Eingabe zugeordnet wurde. Die KI-Erzählung kann den regelgesteuerten Spielzustand nicht direkt ändern. Kehre nach einem Spielstandwechsel zum ursprünglichen Spielstand zurück, um den ursprünglichen Vorschlag wiederherzustellen. Übertrage verspätete Ergebnisse nicht auf den neuen Fortschritt.

Kehre zu „Qualität und Materialien“ zurück und führe die tatsächlichen Abnahmeprüfungen für diese Auslieferungsstufe durch. Beim Test der Hauptroute durch den Autor müssen die tatsächliche Spielsitzung und ihre Ergebnisse verknüpft werden. Für die „Abnahme der Testabdeckung durch menschliche Spieler“ sind außerdem die Identitäten der tatsächlichen Testpersonen, ihre Sitzungen und die entsprechenden Unabhängigkeitserklärungen einzutragen. **Trage keine menschlichen Spieltests ein, die nicht stattgefunden haben.** Für kommerzielle Auslieferungen und formelle Community-Veröffentlichungen gelten außerdem die auf der Seite aufgeführten Anforderungen an Leistung, Hauptroute, Spieltests beider Rollen durch Menschen und Bestätigung jedes einzelnen Bildes. Automatisiertes Spielen ist kein Ersatz.

## <span id="_7-publish-and-choose-the-right-export" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-veroffentlichen-und-exportieren-wahle-zuerst-das-passende-endprodukt" class="project-doc-anchor" aria-hidden="true"></span>7. Veröffentlichen und exportieren: Wähle zuerst das passende Endprodukt {#_7-发布和导出-先选对交付物}

Öffne „Veröffentlichung und Export“ und prüfe die Nachweise zu dieser Version, ihrer Qualität und ihren Medienressourcen. Sind die Voraussetzungen erfüllt, klicke auf „Erneut prüfen und atomar veröffentlichen“. Beim Einfrieren entsteht ein ProductRelease, das durch Änderungen am Entwurf unverändert bleibt. Wähle die Datei nach Verwendungszweck:

| Was du tun möchtest | Was du dafür verwendest |
| --- | --- |
| Dein Werk, deine Produktionsdaten und deinen lokalen Fortschritt sichern | Erstelle eine vollständige Projektsicherung und bewahre sie separat an einem sicheren Ort auf |
| Anderen StoryForge-Nutzern ermöglichen, dein Werk zu installieren | Verwende ein Community-Spielpaket oder ein Spielpaket für die reguläre Veröffentlichung, das sich unter den aktuellen Bedingungen exportieren lässt; nutze Prototyppakete nur im dafür vorgesehenen Rahmen |
| Spielern ermöglichen, direkt im Browser zu spielen, ohne StoryForge zu installieren | Sobald die Voraussetzungen für den eigenständigen Webexport erfüllt sind, verwende „Eigenständiges Webspiel exportieren“ |

Das vollständige Spielpaket enthält veröffentlichte Handlungen, Figuren, Regeln und Bilder. Es enthält weder deine Spielstände noch deine API-Konfiguration oder die vollständige Produktionsdokumentation. Unveröffentlichte Builds werden nicht als offizielle Veröffentlichungspakete ausgegeben. Wenn die Exportschaltfläche nicht verfügbar ist, lies zuerst die Hinweise zu Qualität, Rechten und Auslieferungsstufe.

**Nach dem Export eines Community-Pakets** meldet das Bedienfeld das Ergebnis einmal. Prüfe Datei und Version im Download-Ordner, bevor du sie teilst. Der Export veröffentlicht das Werk nicht automatisch. Prüfe bei einem Fehler anhand der Meldung die Voraussetzungen für diese Version, bevor du es erneut versuchst.

Der eigenständige Webexport setzt eine tatsächliche Release-Version, gültige Medienressourcen und je nach Fall eine menschliche Abnahme oder die Eignung als Community-Kandidat voraus. **Entpacke nach dem Download der ZIP-Datei das gesamte Verzeichnis und stelle es über einen HTTP/HTTPS-Server bereit**. Verschicke nicht nur eine HTML-Datei und betrachte das Öffnen per Doppelklick über `file://` nicht als reguläre Ausführungsmethode. Der Player verwendet festgeschriebene Inhalte und Regeln; Spielende müssen deinen Modellschlüssel nicht eingeben. Der Player lädt die Website nicht automatisch für dich hoch.

Prüfe vor der Auslieferung die heruntergeladenen Dateien selbst. Importiere das Spielpaket in einen dafür zugelassenen separaten Arbeitsbereich oder öffne die Webversion unter ihrer Hosting-Adresse. Spiele vom Einstieg bis zum Ende und stelle probeweise einmal einen Spielstand wieder her. Wenn sich Webadresse, Browser oder Version ändern, kann ein anderer Speicherbereich für Spielstände verwendet werden. Bewahre deshalb das alte Paket und die alte Adresse auf.

[![Die Schaltflächen für das Produktpaket und die eigenständige Webseite unter „Veröffentlichen und exportieren“. Im Screenshot gibt es noch kein formelles Release, daher bleiben die Schaltflächen deaktiviert. Erfülle vor dem Export die oben beschriebenen Freigabebedingungen für Veröffentlichung und Auslieferung.](/images/tutorials/de/interactive/adventure-export-gates.png)](/images/tutorials/de/interactive/adventure-export-gates.png)

*Abb. 8: Die Schaltflächen für das Produktpaket und die eigenständige Webseite unter „Veröffentlichen und exportieren“. In der Abbildung liegt noch kein offizielles Release vor; die Schaltflächen bleiben deaktiviert. Schließen Sie vor dem Export die oben beschriebene Freigabe für Veröffentlichung und Auslieferung ab.*

## <span id="_8-revise-content-while-preserving-the-old-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-eine-stelle-uberarbeiten-und-die-vorige-version-behalten" class="project-doc-anchor" aria-hidden="true"></span>8. Eine Stelle überarbeiten und die vorige Version behalten {#_8-修订一处内容-保留旧版}

Starte im ursprünglichen Produktionsdatensatz eine gezielte Überarbeitung auf Basis der bestätigten Inhalte. Gib an, was geändert werden soll und welches Ergebnis du erwartest, und erstelle daraus einen Folgeentwurf zur Prüfung. Überarbeite nach der Freigabe nur die betroffenen Teile, führe die Abnahme erneut durch und veröffentliche die neue Version. Frühere Builds, Releases und Spielstände bleiben erhalten. Alte Spielstände wechseln nicht automatisch zur neuen Version.

Wenn du den Text gezielt ändern und die vorhandenen Illustrationen beibehalten möchtest, klappe „Endfassung überarbeiten und Illustrationen beibehalten (Erweitert)“ auf. Wähle zuerst „Aktuelle Endfassung in bearbeitbarer Form herunterladen“. Ändere nur die freigegebenen Texte, Aufgaben oder Auswahlmöglichkeiten und behalte die stabilen IDs und Versionen bei. Vergleiche nach dem erneuten Import die Änderungen und prüfe, welche Bilder erhalten bleiben. Wähle nach der Bestätigung „Überarbeitete Fassung erstellen und erneut prüfen“. Wenn sich die Quelle geändert hat, lade die aktuelle Endfassung erneut herunter. Ändere die Versionsnummer nicht manuell, um den Import zu erzwingen.

## <span id="common-blockers" class="project-doc-anchor" aria-hidden="true"></span><span id="haufige-stolpersteine" class="project-doc-anchor" aria-hidden="true"></span>Häufige Stolpersteine {#常见卡点}

| Symptom | Erster Schritt |
| --- | --- |
| Keine Welt zur Auswahl | Die genaue Version versiegeln und auswählen; die Zuordnung zum Arbeitsbereich prüfen |
| Das Briefing lässt sich speichern, aber die Produktion startet nicht | Offene Punkte, die vier Grenzen, das Modell und das Budget prüfen |
| Die Produktion stoppt vor den Bildern | Die zur Prüfung anstehende visuelle Ausrichtung und die Figurenanker sowie die konkrete Aufgabe prüfen |
| Text ist vorhanden, aber keine Wahl lässt sich ausführen | Im aktuellen Build die Zusammenstellung von Aufgaben, Szenen und Regeln sowie mögliche Blockaden prüfen; Laufzeitdaten nicht von Hand ändern |
| Der Spieltest gelingt, aber der endgültige Export bleibt gesperrt | Formelle Veröffentlichung, Prüfung durch Menschen, Leistung, Medienressourcen und Lieferberechtigung prüfen; eine erfolgreiche Vorschau bedeutet nicht, dass alle Prüfungen bestanden sind |
| Der Webexport meldet, dass die Player-Vorlage nicht gebaut wurde | Den richtigen Build oder die richtige Distribution mit der Vorlage verwenden. Das Projekt beibehalten und die Prüfung nicht durch Datenänderungen umgehen |

**Abschlusscheck:** Speichere die korrekte Quelle und das Briefing; starte den Vorgang ausdrücklich; öffne und prüfe das tatsächliche Ergebnis; schließe den Hauptpfad und die Wiederherstellung ab; erfülle die Anforderungen der gewählten Lieferstufe; stelle sicher, dass du die offizielle Version und die tatsächlich herunterladbare Datei findest. Mehr zu den aktuellen Einschränkungen und bisherigen Verbesserungen findest du in der [Übersicht zum Textabenteuer](/de/features/interactive/text-adventure).
