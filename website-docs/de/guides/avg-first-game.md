<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-your-first-avg-from-your-own-text-and-assets" class="project-doc-anchor" aria-hidden="true"></span><span id="erstelle-dein-erstes-avg-mit-eigenen-texten-und-materialien" class="project-doc-anchor" aria-hidden="true"></span>Erstelle dein erstes AVG mit eigenen Texten und Materialien {#用自己的文本和素材做第一个-avg}

## <span id="first-play-both-preset-paths-before-changing-them" class="project-doc-anchor" aria-hidden="true"></span><span id="spiele-diese-beiden-routen-durch-bevor-du-zum-ersten-mal-eine-voreinstellung-anderst" class="project-doc-anchor" aria-hidden="true"></span>Spiele diese beiden Routen durch, bevor du zum ersten Mal eine Voreinstellung änderst {#第一次改预设-先把这两条路线试玩通}

**„Lineares Lesen und Bühne“:** Behalten Sie für den ersten Zusammenbau die Standardregeln bei. Der Anfangszustand lautet „Licht aus“. Wählen Sie „Licht einschalten“, um zu „Licht an“ zu wechseln. Die boolesche Variable `lit` wechselt von falsch zu wahr, und die Bühne wechselt von Nacht- zu Tagesfarben. Prüfen Sie diesen Ablauf, bevor Sie Dialoge, Titel und Hintergrund ändern. So können Sie erkennen, ob ein Problem an den Regeln oder am neuen Material liegt.

**„Entscheidungen, Wissen und Gegenstände“:** Öffnen Sie am Schreibtisch den Rucksack. Wählen Sie zuerst „Umschlag untersuchen“, dann „Der Verwahrperson zeigen“ und zuletzt „Übergabe bestätigen“. Vor der Untersuchung lässt sich die Übergabe nicht abschließen. Durch die Untersuchung erfährt der Spieler vom Siegel; durch das Vorzeigen erfährt auch die Verwahrperson davon. Erst dann sind die Bedingungen für die Übergabe erfüllt. Es gibt auch das Ende „Weiter aufbewahren“. Spielen Sie beide Wege getrennt durch und prüfen Sie, wie sich Gegenstände, Wissen und Beziehungen verändern.

### <span id="change-rules-not-only-choice-labels" class="project-doc-anchor" aria-hidden="true"></span><span id="die-regel-andern-nicht-nur-die-schaltflachenbeschriftung" class="project-doc-anchor" aria-hidden="true"></span>Die Regel ändern, nicht nur die Schaltflächenbeschriftung {#修改规则而不是只改按钮文字}

Unter „Systemregeln“ kannst du die Anfangswerte von Variablen, numerische Ober- und Untergrenzen und Szenentitel ändern. Anfangswerte gelten für neue Partien und ändern vorhandene Spielstände nicht automatisch. Wenn du den Text einer Option änderst, ändert sich nur die Anzeige; Übergänge, Bedingungen und Effekte richten sich weiterhin nach den Regeln.

Wenn du Szenen hinzufügen oder entfernen oder Bedingungen ändern möchtest, klappe „Erweiterte Konfiguration: vollständige Regeln, Skripte und Inszenierung“ auf. Ändere die vorhandene gültige Konfiguration Punkt für Punkt und behalte schema, version und die für Querverweise verwendeten Kennungen bei. Wenn du das Feld key einer Szene änderst, aktualisiere auch die Verweise darauf in Skripten, Einstiegspunkten oder Aktionen. Speichere die erweiterte Konfiguration nach dem Anwenden zuerst. Wenn die Validierung fehlschlägt, bleib im Entwurf und behebe dort die Fehler, ohne den Zusammenbau zu starten.

### <span id="make-media-actually-appear-on-stage" class="project-doc-anchor" aria-hidden="true"></span><span id="bilder-und-klange-auf-der-buhne-sichtbar-und-horbar-machen" class="project-doc-anchor" aria-hidden="true"></span>Bilder und Klänge auf der Bühne sichtbar und hörbar machen {#让图片和声音真的出现在舞台上}

Importieren Sie zuerst die Medien unter „Material“ und geben Sie Name, Verwendungszweck, Quelle und Lizenz an. Fügen Sie dann unter „Inszenierung und Vertonung“ Hintergründe, Figurenbilder, CG-Illustrationen oder Ton hinzu. Wählen Sie für jeden Einsatz **die Dialogstelle, den Zeitpunkt vor, während oder nach der Replik, das Medium und die Dauer**. Für Figurenbilder sind zusätzlich die Figur und ihre horizontale Position erforderlich. Fehlt Material des passenden Typs, ist die Schaltfläche deaktiviert. Durch das Hochladen allein erscheint das Material nicht automatisch.

Weisen Sie zunächst der ersten Dialogzeile einen Hintergrund zu. Setzen Sie beides zusammen, prüfen Sie das Ergebnis im Spieltest und fügen Sie dann nach und nach weitere Inszenierungselemente hinzu. Wenn Sie Sprachaufnahmen generieren möchten, lesen Sie die tatsächlichen Voraussetzungen für die Freischaltung im [Tutorial zu Bild und Ton](/de/guides/avg-ai-media) nach. Ändern Sie keine Daten, um eine Schaltfläche zu aktivieren, und umgehen Sie keine noch nicht freigeschalteten Experimente.


Dieses Tutorial nutzt „Systeme und Effekte zusammenstellen (experimentell)“. Ziel ist eine Version, die sich in StoryForge probespielen, speichern und wiederherstellen lässt. Verwende zunächst den Text des Autors und rechtmäßig importierte Medien. Die experimentellen Bild- und Audiofabriken müssen nicht aktiviert werden. AVG ist noch in der Vorschauphase. Dieses Tutorial verspricht nicht, mit einem Klick ein kommerzielles Spiel oder ein eigenständiges Installationspaket zu erstellen.

## <span id="expected-results" class="project-doc-anchor" aria-hidden="true"></span><span id="was-du-am-ende-haben-solltest" class="project-doc-anchor" aria-hidden="true"></span>Was du am Ende haben solltest {#做完后应当得到什么}

Du hast einen bearbeitbaren Entwurf, ein Punkt für Punkt bestätigtes Produktionsprotokoll, eine spielbare Vorschau und deinen eigenen Spielstand. Das sind getrennte Datensätze: Änderungen am Entwurf aktualisieren eine ältere Vorschau nicht automatisch, und beim Speichern des Spielfortschritts werden noch nicht eingereichte Änderungen des Autors nicht gespeichert.

## <span id="_1-prepare-and-select-a-world-version" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-eine-weltversion-vorbereiten-und-auswahlen" class="project-doc-anchor" aria-hidden="true"></span>1. Eine Weltversion vorbereiten und auswählen {#_1-准备并选择世界版本}

1. Gehe zu „Welten-Engine → Meine Welten“, wähle eine Welt aus oder erstelle eine und trage die Figuren, Orte und Hintergründe ein, die du für diese Szene brauchst. Du musst nicht zuerst eine ganze Enzyklopädie schreiben.
2. Prüfe und archiviere die Version unter „Versionen und Archivierung“. Ein gespeicherter Weltentwurf allein reicht als Quelle für die reguläre AVG-Produktion nicht aus. Die einzelnen Schritte findest du unter [Welten-Engine](/de/features/world-engine).
3. Öffne „AVG → Werkbibliothek → Neues AVG“. Wähle auf der Seite „Welten-Engine“ genau die gerade archivierte Version und klicke auf „Diese Version auswählen“. Wenn nichts zur Auswahl steht, kehre zur Weltseite zurück und schließe die Archivierung ab, statt immer wieder ein neues AVG anzulegen.

## <span id="_2-save-the-creative-direction" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-produktionsausrichtung-speichern" class="project-doc-anchor" aria-hidden="true"></span>2. Produktionsausrichtung speichern {#_2-保存制作方向}

Öffne „Produktionszentrale → Geschichte und Erlebnis“ und gib den Werktitel, die Spielerrolle oder Hauptfigur, den Einstieg und das Hauptziel, den Erlebnisschwerpunkt, das Seitenverhältnis und die Zieldauer an. Für den Einstieg kannst du eine kurze Szene erstellen: Die Hauptfigur entscheidet zum Beispiel, ob sie den Umschlag der zuständigen Aufsichtsperson übergibt oder ihn weiterhin selbst aufbewahrt.

Öffne „Handlungspfade und Ziele für die Enden“ und lege die Grenzen für Entscheidungen sowie die Ziele für die Enden fest. Klicke auf „Produktionsplan speichern“ oder „Speichern und fortfahren“. Der Planeintrag sollte nun gespeichert sein; dabei werden nicht automatisch alle Dialoge, Bilder oder Audioinhalte erzeugt. Nutze „Planbesprechung“ erst, wenn du den Plan mit Unterstützung des Modells besprechen möchtest. Prüfe die Vorschläge vor der Bestätigung. Auch das Ergebnis der Besprechung ist keine offizielle Spielversion.

## <span id="_3-open-assembly-and-choose-a-preset" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-offne-die-montagewerkbank-und-wahle-eine-voreinstellung" class="project-doc-anchor" aria-hidden="true"></span>3. Öffne die Montagewerkbank und wähle eine Voreinstellung {#_3-打开组装工作台并选预设}

Klicken Sie im „Produktionsablauf“ unter „Systeme und Effekte zusammenstellen (experimentell)“ auf „Werkbank für Systeme und Effekte öffnen“. Die benachbarte Option „Automatische Produktion für dieses Werk aktivieren“ ist keine Voraussetzung dafür, dass Sie als Autor Systeme und Effekte selbst zusammenstellen.

Wähle in der „Projektkonfiguration“ entweder „Lineares Lesen und Bühne“ oder „Auswahlmöglichkeiten, Wissen und Objekte“. Die erste Voreinstellung eignet sich, um zunächst die Dialoge zum Laufen zu bringen. Mit der zweiten kannst du beobachten, wie Objekte und Bedingungen die verfügbaren Auswahlmöglichkeiten beeinflussen. Eine Voreinstellung ist der Ausgangspunkt für dein Projekt, nicht dein fertiges eigenes Werk. Entscheide dich zuerst für eine Voreinstellung und überarbeite dann deinen Entwurf. Wenn du wiederholt zwischen Voreinstellungen wechselst, wird das Modell ersetzt, das du gerade bearbeitest.

Klicke auf „Bearbeitungsentwurf speichern“ und warte auf die Meldung „Entwurf gespeichert“. Mit „Gespeicherte Version laden“ lädst du einen vorhandenen Entwurf. Nicht gespeicherte Eingaben lassen sich damit nicht behalten.

## <span id="_4-edit-dialogue-choices-and-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-dialoge-auswahlmoglichkeiten-und-regeln-bearbeiten" class="project-doc-anchor" aria-hidden="true"></span>4. Dialoge, Auswahlmöglichkeiten und Regeln bearbeiten {#_4-修改对白、选项和规则}

1. Öffne „Dialoge und Auswahlmöglichkeiten“, wähle eine Szene und bearbeite für jede Zeile den Text und die sprechende Figur. Wähle für Erzähltext „Erzähler“. Mit „Zeile hinzufügen“ ergänzt du Dialog und mit „Diese Zeile löschen“ entfernst du nicht benötigte Zeilen.
2. Bearbeite den angezeigten Text der vorhandenen Auswahlmöglichkeiten. Um das Ziel einer Verzweigung, eine Bedingung oder einen Effekt zu ändern, bearbeite die entsprechende Struktur unter „Erweiterte Konfiguration: Vollständige Regeln, Skripte und Inszenierung“. Klicke anschließend auf „Erweiterte Konfiguration auf den Bearbeitungsentwurf anwenden“. Dieses Feld dient nicht zur Eingabe von ausführbarem Code. Ungültige Strukturen werden abgelehnt.
3. Öffne „Systemregeln“ und überprüfe die Anfangswerte und Wertebereiche der Variablen. Wenn eine Auswahlmöglichkeit bestimmtes Wissen, einen Gegenstand oder eine Bedingung voraussetzt, vergewissere dich, dass die spielende Person das Wissen oder den Gegenstand tatsächlich vorher erlangen oder die Bedingung erfüllen kann. Wenn du nur den Auswahltext änderst, ändern sich die Bedingungen nicht automatisch.
4. Speichere den Entwurf. Behalte zunächst die stabilen Kennungen für Szenen, Figuren und Zeilen aus der Vorlage bei, damit nicht durch bloßes Umbenennen von Referenzen ungültige Ziele zurückbleiben. Richte dich nach einer Strukturänderung nach den Ergebnissen der vollständigen Prüfung in der Oberfläche. Ändere keine Anmeldedaten von Hand, um Fehler zu umgehen.

## <span id="_5-import-assets-and-configure-staging" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-materialien-importieren-und-die-inszenierung-einrichten" class="project-doc-anchor" aria-hidden="true"></span>5. Materialien importieren und die Inszenierung einrichten {#_5-导入素材并配置演出}

Öffne „Medien“, wähle eine Datei aus und gib den Namen des Mediums, den Verwendungszweck, Angaben zur Quelle und zu den Nutzungsrechten sowie den Alternativtext ein. Nutze dann die Importfunktion des Panels. Du kannst ausdrücklich ein vorhandenes Medium zum Ersetzen auswählen. Durch das bloße Hochladen wird die Datei noch nicht mit der Bühne verknüpft.

Öffnen Sie „Inszenierung und Vertonung“ und prüfen Sie die Verknüpfung sowie die zeitliche Abstimmung der aktuellen Szene und Dialoge mit Hintergründen, Figuren und Audio. Bilder, die nur als Referenz dienen, und Bilder, die tatsächlich in der Inszenierung eingesetzt werden, haben unterschiedliche Zwecke. Prüfen Sie die Wiedergabepositionen und Überlagerungen der Audiospuren. Für den ersten Durchlauf können Sie eine Voreinstellung ohne generierte Medien fertigstellen und anschließend eigene Medien einzeln ergänzen, um Probleme leichter zu finden. Die KI-Produktionsschritte stehen unter [Grafik und Ton für AVG](/de/guides/avg-ai-media).

## <span id="_6-prepare-start-and-adopt-individually" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-vorbereiten-starten-und-elemente-einzeln-ubernehmen" class="project-doc-anchor" aria-hidden="true"></span>6. Vorbereiten, starten und Elemente einzeln übernehmen {#_6-准备、开始并逐项采用}

1. Speichere unter „Produktion und Spieltest“ alle Änderungen und bestätige die Quelle der Welt sowie die Liste der Szenen und Materialien. Fülle die „Erklärung zu den Autoreneingaben“ aus.
2. Klicke auf „Produktionsplan vorbereiten“ und prüfe „Aktueller Produktionsplan und Grenzen des Ressourceneinsatzes“. Ist die Schaltfläche nicht verfügbar, kümmere dich zuerst um ungespeicherte Eingaben, eine fehlende Welt oder einen noch nicht abgeschlossenen Produktionsdatensatz.
3. Klicke auf „Plan bestätigen und Zusammenstellung starten“. Erst dieser Schritt autorisiert diesen Produktionslauf. Er bedeutet nicht, dass alle Inhalte übernommen wurden.
4. Bearbeite zuerst die „Systemregeln“, dann die Skripte der einzelnen Szenen und zuletzt „Inszenierung und Medienmaterial“. Klicke bei jedem Element auf „Vorschlag speichern“, klappe ihn auf, prüfe seinen genauen Inhalt, setze das Häkchen bei der Erklärung und klicke dann auf „Übernahme bestätigen“. Ist eine spätere Schaltfläche nicht verfügbar, weil ein vorausgesetztes Element noch nicht bestätigt wurde, gehe zurück und kümmere dich darum, statt die Produktion erneut zu starten.
5. Sobald alle erforderlichen Elemente übernommen wurden, klicke auf „Zusammenstellung ausführen und neue Vorschau erstellen“. Fahre erst fort, wenn „Die neue Vorschau ist eingefroren. Der Spieltest kann beginnen.“ erscheint. Bei einem Fehler bleiben die ursprünglichen Eingaben verfügbar. Ergänze das Fehlende anhand der Fehlermeldung.

## <span id="_7-play-save-and-revise" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-spieltests-spielstande-und-nachbesserungen" class="project-doc-anchor" aria-hidden="true"></span>7. Spieltests, Spielstände und Nachbesserungen {#_7-试玩、存档和返修}

Klicke auf „Diese Vorschau spielen“. Prüfe die Reihenfolge der Texte, die Figuren und Hintergründe, die Bedingungen für jede Auswahloption, die Zielszenen und die Enden. Speichere deinen Fortschritt unter „Spielen → Spielstände und Routen“ und lade den Spielstand anschließend, um zu prüfen, ob dieselbe Version wiederhergestellt wird.

Wenn du Dialoge oder Medien ändern möchtest, kehre zur Produktionsseite zurück und wähle „Überarbeitung mit dieser Vorschau beginnen“. Speichere deine Änderungen und bereite eine neue Version vor. Die alte Vorschau und der alte Spielstand bleiben erhalten. Wenn du bereits begonnen hast, aber den Plan wechseln musst, wähle „Anhalten, aktuelle Zusammenstellung behalten und neue Version vorbereiten“. Manipuliere die Ausführungsaufzeichnungen nicht direkt.

## <span id="_8-preserve-results-and-understand-release-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-ergebnisse-behalten-und-grenzen-der-veroffentlichung" class="project-doc-anchor" aria-hidden="true"></span>8. Ergebnisse behalten und Grenzen der Veröffentlichung {#_8-保留成果与发布边界}

Klicke auf „Vollständiges Backup exportieren“ und speichere die Datei außerhalb des Browsers. Ein Backup ist kein eigenständiger Player. Sobald die Voraussetzungen erfüllt sind, fahre mit „Veröffentlichung und Versionen“ oder „Abnahme der lokalen Prototypversion“ fort. Für einige professionelle Bild- und Ton-Workflows ist die Veröffentlichung lokaler Prototypen noch nicht verfügbar. Dort sind nur Probespiele und Backups möglich. Folge den aktuell angezeigten Hinweisen.

## <span id="troubleshoot-by-symptom" class="project-doc-anchor" aria-hidden="true"></span><span id="bei-problemen-anhand-der-symptome-nach-der-ursache-suchen" class="project-doc-anchor" aria-hidden="true"></span>Bei Problemen anhand der Symptome nach der Ursache suchen {#卡住时按现象查}

| Symptom | Zuerst prüfen | Nächster Schritt |
| --- | --- | --- |
| Keine Weltversion | Wurde nur ein Entwurf gespeichert? | Zur Welt-Engine zurückkehren, die Welt versiegeln und dann eine Version wählen |
| Startschaltfläche deaktiviert | Entwurf, Welt, aktueller Produktionsdatensatz und Hinweise zu experimentellen Funktionen | Speichern und jeden Hinweis bearbeiten, ohne Duplikate anzulegen |
| Bestätigung des Vorschlags deaktiviert | Annahme in der Vorstufe und Prüferklärung des Autors | Den konkreten Vorschlag prüfen und ausdrücklich annehmen |
| Bild vorhanden, aber nicht auf der Bühne sichtbar | Verwendungszweck in der Inszenierung, Szenen- und Figurenbindungen sowie aktuelle Vorschauversion | Bindungen korrigieren und neue Vorschau erzeugen |
| Nach dem Aktualisieren weiterhin alter Inhalt | Wurde ein Entwurf, ein Vorschlag oder eine eingefrorene Version gespeichert? | Beim richtigen Datensatz fortfahren, ohne den alten Speicherstand zu überschreiben |
| Keine Schaltfläche zum Export als eigenständiges Spiel | Unterstützt der aktuelle Ablauf nur die lokale Vorschau? | Vollständige Sicherung behalten; das Projektpaket ist kein Installationspaket |
