<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="built-in-works-and-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="integrierte-werke-und-beispiele" class="project-doc-anchor" aria-hidden="true"></span>Integrierte Werke und Beispiele {#内置作品与示例}

## <span id="try-an-example-step-by-step" class="project-doc-anchor" aria-hidden="true"></span><span id="so-gehst-du-beim-ersten-ausprobieren-vor" class="project-doc-anchor" aria-hidden="true"></span>So gehst du beim ersten Ausprobieren vor {#第一次体验按这几步操作}

1. Öffnen Sie „Startseite → Beispielwerke“, wählen Sie den Produkttyp und lesen Sie nach, ob das Werk ein Modell benötigt. Für Beispiele ohne API müssen Sie vorab keinen Modellschlüssel eingeben. Die erste Anmeldung im Client per E-Mail ist von der Konfiguration der Modell-API unabhängig.
2. Zum direkten Lesen öffnen Sie das Beispiel. Bietet die Oberfläche „Kopie zum Ausprobieren erstellen“ oder „Start bestätigen“ an, lesen Sie zuerst die Hinweise. Nicht jedes Beispiel wird in Ihre Werkbibliothek kopiert.
3. Spielen Sie bei interaktiven Werken zunächst ein kurzes Stück, speichern Sie, beenden Sie das Spiel und setzen Sie es vom selben Spielstand aus fort. Prüfen Sie die gesammelten Hinweise und Ihren Standort. Eine neue Reise zu beginnen ist etwas anderes, als einen Spielstand fortzusetzen.
4. Um Inhalte zu ändern, verwenden Sie eine erlaubte eigenständige Kopie oder erstellen Sie ein eigenes Werk. Der Beispielplayer ist kein allgemeines Autorenwerkzeug. Um Ihren Fortschritt zu übertragen, verwenden Sie die vollständige Sicherung.

Du kannst zuerst Nebelhafen: Glocken der verlorenen Flut ausprobieren, wofür keine API erforderlich ist. Das Tischrollenspiel Nebelhafen: Das letzte Licht nutzt eine KI-Spielleitung, daher brauchst du eine eigene Verbindung zu einem Modell. Wenn ein Bild nicht geladen wird, prüfe zuerst die Netzwerkverbindung und die tatsächliche Fehlermeldung. Behalte deine Spielstände und lösche keine Websitedaten.


## <span id="movement-and-resources-in-bundled-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="bewegung-und-ressourcen-in-integrierten-werken-prufen" class="project-doc-anchor" aria-hidden="true"></span>Bewegung und Ressourcen in integrierten Werken prüfen {#内置作品的移动与资源核对}

In „Gezeitenspuren“ und „Aphel“ wird die Bewegung anhand der tatsächlich verstrichenen Zeit berechnet. Bei niedriger Bildrate bremst die Obergrenze pro Einzelbild sie daher nicht mehr merklich aus. Tastatur, Touchscreen-Joystick und Wegfindung per Klick auf den Boden nutzen weiterhin die bisherigen Kollisionsprüfungen. Die veröffentlichten Ressourcen von „Salzgrat“ werden anhand der jeweiligen Dateiprüfsummen überprüft; bestehende Reisen bleiben auf ihrer ursprünglichen Version. Bei Rucklern oder Ressourcenfehlern zuerst die Spielstände und die tatsächlichen Fehlerinformationen sichern. Das Löschen der Browserdaten ist keine Lösung. Basierend auf [#342](https://github.com/yuanbw2025/storyforge/pull/342) und [#375](https://github.com/yuanbw2025/storyforge/pull/375).


Öffne sie über „Startseite → Beispielwerke“ oder über die Werkbibliothek des jeweiligen Produkts. Die Beispiele zeigen tatsächliche Ergebnisse und wie man sie liest und mit ihnen interagiert. Sie bedeuten nicht, dass jedes Modell automatisch dieselben Ergebnisse erzeugen kann.

## <span id="fog-harbor-the-lost-tide-bells-雾港-失潮钟声" class="project-doc-anchor" aria-hidden="true"></span><span id="nebelhafen-die-glocken-der-verlorenen-flut" class="project-doc-anchor" aria-hidden="true"></span>Nebelhafen: Die Glocken der verlorenen Flut {#《雾港-失潮钟声》}

Es gibt zwei Spielmodi: Textabenteuer und AVG. Beide sind vorab geschriebene, integrierte Werke, für die keine Modell-API eingerichtet werden muss. Sobald du den Modus auf der Seite ausdrücklich startest, beginnt ein eigenständiges Spielerlebnis mit eigenen Spielständen.

Zur Laufzeit gibt es weder modellgenerierte Dialoge noch Sprachausgabe. Wer einen integrierten Titel durchspielt, kann daraus nicht schließen, dass der universelle Editor für Textspiele fertig ist.

## <span id="fog-harbor-the-last-lamp-雾港-最后一盏灯" class="project-doc-anchor" aria-hidden="true"></span><span id="„nebelhafen-das-letzte-licht" class="project-doc-anchor" aria-hidden="true"></span>„Nebelhafen: Das letzte Licht“ {#《雾港-最后一盏灯》}

Eine Vorschau für die Pen-and-Paper-Community mit einer KI als Hüter, Ermittlungen, Begleitfiguren, Geheimnissen und der Wahl des Endes. Die KI-Funktionen setzen einen verfügbaren Modelldienst voraus. Prüfe vor dem Einstieg die Konfiguration und die Kosten.

Der öffentliche Online-Mehrspielerdienst ist derzeit nicht bereitgestellt. Behandle den Rollenspieltisch des Werks nicht als öffentliche Mehrspielerplattform, die bereits in Betrieb ist.

## <span id="salt-ridge-night-of-the-cutoff-盐脊-断流之夜" class="project-doc-anchor" aria-hidden="true"></span><span id="„salzgrat-die-nacht-in-der-der-strom-versiegte" class="project-doc-anchor" aria-hidden="true"></span>„Salzgrat: Die Nacht, in der der Strom versiegte“ {#《盐脊-断流之夜》}

Wähle „Textbasierte offene Welt → Zuerst Salzgrat: Die Nacht, in der der Strom versiegte ausprobieren“. Du musst weder einen Arbeitsbereich auswählen noch ein Modell konfigurieren. Beim ersten Start werden eine separate Veröffentlichung und ein eigener Spielstand angelegt. Später kannst du dort weiterspielen, wo du aufgehört hast.

Dieses Open-World-Demowerk ist im Hauptzweig enthalten. Es zeigt anhand vorbereiteter Inhalte Erkundung, Quests und Enden. Das bedeutet nicht, dass der allgemeine Produktionsablauf alle Abnahmeprüfungen mit echten Modellen und menschlichen Prüfern bestanden hat. Folgen Sie für Ihr eigenes Werk dem [Produktionsablauf für textbasierte offene Welten](/de/features/interactive/open-world).

„Die Gezeitenglockeninseln: Das letzte Licht“ ist eine unveröffentlichte Demo, die lokal beim Autor liegt. Der Code für ihre Anzeige und Wiederherstellung wurde in den Hauptbranch übernommen. Das Werk selbst, seine Bilder und seine Spielstände werden bei Neuinstallationen aber nicht automatisch mitgeliefert und zählen nicht zu den hier aufgeführten integrierten Werken. Weitere lokal entwickelte Werke findest du im [Entwicklungsprotokoll für ausstehende Zusammenführungen](/de/updates/development-status).

## <span id="three-3d-narrative-games" class="project-doc-anchor" aria-hidden="true"></span><span id="drei-narrative-3d-spiele" class="project-doc-anchor" aria-hidden="true"></span>Drei narrative 3D-Spiele {#三款-3d-叙事游戏}

Du findest die „Integrierten Erzählspiele“ auf der Spielerseite von „Textbasierte offene Welt“. Du musst dafür weder einen Arbeitsbereich erstellen noch eine API konfigurieren oder eine externe Spiel-Engine installieren. Die drei Spiele werden nicht auf der Startseite angezeigt.

- **Gezeitenspur: Zwischen zwei Klängen**: Eine eigenständige Kurzgeschichte von etwa 4–5 Minuten. Untersuche die Wasserlinie, hole die Werkzeuge und öffne die Schleusentore in der richtigen Reihenfolge, um die Rettung auf zwei Routen selbst durchzuführen.
- **Gezeitenspur: Das letzte Licht**: Eine Fantasygeschichte am Meer in zehn Kapiteln mit einer Haupthandlung von mindestens 30.000 chinesischen Schriftzeichen, mindestens 500 eigenständigen Dialogzeilen und vier Enden.
- **Aphel: Dock Sieben**: Eine Science-Fiction-Geschichte im tiefen Weltraum in zehn Kapiteln, mit einer Haupthandlung von mindestens 30.000 chinesischen Schriftzeichen und mindestens 500 eigenständigen Dialogzeilen. Sie enthält Rätsel rund um die Ausrüstung, Nebenpfade und vier Enden.

Beginne am besten mit „Zwischen zwei Klängen“. Am Desktop kannst du dich mit WASD, den Pfeiltasten oder per Klick bewegen und mit E mit etwas in der Nähe interagieren. Tippe auf dem Smartphone auf die Schaltflächen auf dem Bildschirm. In den Einstellungen findest du Texterkundung, eine reduzierte Grafikdarstellung und Leseoptionen. Eigenständige Spielinhalte werden erst beim ersten ausdrücklichen Start vorbereitet. Nach dem Neuladen kannst du weiterspielen. Wenn du eine weitere Reise beginnst oder von einem Kontrollpunkt aus verzweigst, bleibt der ursprüngliche Spielstand erhalten. Übertrage deinen Fortschritt mit einer vollständigen Projektsicherung. Browserdaten werden nicht automatisch zwischen Geräten synchronisiert.

Die Haupthandlung folgt dem fest vorgegebenen Plot aus dem Repository. Es gibt weder frei eingegebene Dialoge mit einem Modell noch vertonte Figurenstimmen. Die lange Erzählung bietet lediglich optionale prozedural erzeugte Umgebungsgeräusche; die kurze Erzählung hat noch keinen Ton. Diese Werke bedeuten nicht, dass die allgemeine Generierung textbasierter offener Welten fertiggestellt ist. Lade `main` einschließlich dieses Updates oder eine spätere Veröffentlichung herunter. Archive älterer Versionen erhalten die neuen Inhalte nicht automatisch.

## <span id="the-last-letter-末班来信" class="project-doc-anchor" aria-hidden="true"></span><span id="„letzter-brief" class="project-doc-anchor" aria-hidden="true"></span>„Letzter Brief“ {#《末班来信》}

Öffne den 50 Sekunden langen animierten Comic über „Comic → Werkbibliothek“ oder „Startseite → Beispielwerke → Comic“. Du kannst ihn im Vollbild mit Ton abspielen und Standbilder vergleichen. Es ist keine API erforderlich, und in deine Werke wird nichts geschrieben. Die vier vorhandenen Seitencomics kannst du weiterhin Seite für Seite lesen und herunterladen.

Dieser Demo-Clip wurde vorproduziert. Er zeigt nicht, dass das aktuelle Produkt automatisch Animationen in gleichwertiger Qualität erstellen kann. Hinweise zur Wiedergabe und zu Einschränkungen findest du unter [Vom Roman zum Comic](/de/features/comic).

## <span id="creative-product-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="beispiele-fur-autorenprodukte" class="project-doc-anchor" aria-hidden="true"></span>Beispiele für Autorenprodukte {#创作产品示例}

In den Bibliotheken für kurze Erzählungen, Drehbücher, Comics und andere Werke findest du Beispiele. Achte beim Lesen auf den Aufbau des fertigen Werks, die Prüfkriterien und das Format der Auslieferung. Wenn du selbst Änderungen vornehmen möchtest, nutze die separate Übungskopie in der Oberfläche oder eines deiner eigenen Werke. Prüfe zuerst, welches Element gerade geöffnet ist.

Nächster Schritt: [Produkt auswählen](/de/getting-started/choose-product) · [In fünf Minuten loslegen](/de/getting-started/quick-start).
