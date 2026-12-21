# Arbeitsbereich für lokalen Speicher: Nutzung, Wiederherstellung und Datenschutz

> Aktueller Stand: ✅ Mit den PRs #66 und #71 abgeschlossen und in `main` zusammengeführt. Diese Anleitung beschreibt die derzeit offiziell unterstützten Funktionen und keinen Entwurf für die Zukunft.

Der lokale Speicherarbeitsbereich bildet feststehende Inhalte aus der IndexedDB des Browsers als lesbare Dateien auf der Festplatte des Nutzers ab. Er ist ein überprüfbares Abbild der Datenbank, aber keine passive Sicherung: Der Autor kann Änderungen im Projekt vornehmen oder unterstützte Dateien auf der Festplatte bearbeiten. In beiden Richtungen muss der Autor zur „Datenverwaltung“ zurückkehren, um die Prüfung manuell anzustoßen und die Änderungen zu bestätigen.

## Speicherort des Projekts

- Beim Anlegen eines Projekts kannst du direkt den „Projektspeicherort“ auswählen. Der gewählte Ordner ist das lokale Stammverzeichnis des Projekts. Wählst du beispielsweise
  `D:\StoryForge\我的小说\`, befinden sich die lesbaren Inhalte, der Projektspeicher und die Wiederherstellungsnachweise in diesem Ordner.
- Du kannst das Projekt auch zuerst erstellen und dann unter „Einstellungen → Projektspeicher-Arbeitsbereich“ einen beliebigen Ordner auf einem lokalen Laufwerk auswählen oder zu einem anderen wechseln. Der Speicherort lässt sich ausschließlich in den Einstellungen verwalten.
  Die „Datenverwaltung“ dient nur der Prüfung, Synchronisierung und Wiederherstellung.
- Die Sicherheitsregeln des Browsers verlangen, dass der Autor den Zugriff bestätigt, wenn er erstmals einen Ordner auswählt, den Speicherort wechselt oder die Berechtigung nicht mehr gültig ist. Der Browser gibt den vollständigen Pfad einschließlich Laufwerksbuchstaben nicht an die Website weiter.
  In den Einstellungen steht daher der Ordnername; den tatsächlichen Speicherort zeigt der Systemdialog an.
- Beim Auswählen oder Wechseln des Speicherorts wird nur das Berechtigungshandle gespeichert. Die Zahl der Dateischreibvorgänge bleibt bei 0. Der alte Ordner wird nicht gelöscht. Prüfe die Unterschiede in der „Datenverwaltung“ und bestätige sie.
  Erst dann wird am neuen Speicherort ein Abbild des aktuellen Projekts erstellt.
- Ohne ausgewählten Ordner bleibt das Projekt nutzbar, existiert aber nur in der Datenbank des aktuellen Browsers. In den Einstellungen steht dann ausdrücklich „Noch kein Projektordner festgelegt“.

Ein typisches Projektstammverzeichnis sieht so aus:

```text
我的小说/
├─ storyforge.workspace.json
├─ worlds/
├─ works/
│  └─ <WORK-CODE>/
│     ├─ chapters/
│     └─ memory/
│        ├─ story-core.yaml
│        └─ creative-rules.yaml
└─ .storyforge/
   ├─ manifest.json
   ├─ recovery/
   ├─ runs/
   ├─ history/
   └─ trash/
```

## Tägliche Nutzung

1. Wähle beim Erstellen den Projektordner aus oder lege den Speicherort unter „Einstellungen → Arbeitsbereich für die Projektspeicherung“ fest. Weder beim Verknüpfen noch beim erneuten Autorisieren werden Dateien geschrieben.
2. Klicke auf „Erinnerungen und lokale Dateien prüfen“. Das System liest und analysiert die Daten ausschließlich lokal, berechnet Hashwerte und prüft den Geltungsbereich und die Abhängigkeiten. Es ruft kein Modell auf und ändert auf keiner der beiden Seiten etwas.
3. Prüfe die Einordnung und die Auswirkungen: Änderungen im Projekt, lokale Änderungen, übereinstimmende Änderungen auf beiden Seiten, Konflikte und fehlende, zusätzliche oder beschädigte Elemente.
4. Wähle bei Projektänderungen „Schreiben der Projektänderungen bestätigen“. Erstelle bei lokalen Änderungen zunächst Vorschläge für Feldänderungen und einen Plan zu deren Auswirkungen und wähle dann „Übernahme der lokalen Änderungen bestätigen“.
5. Wähle bei Konflikten ausdrücklich die Projektversion oder die lokale Version aus. Alte Dateien werden zuerst in `.storyforge/history` abgelegt. Fehlende Kapitel werden erst nach ausdrücklicher Bestätigung gelöscht und zuvor nach `.storyforge/trash` kopiert.

Direkt bearbeiten lassen sich die Dateien für Arbeitsbereiche, Welten und Werke, die Markdown-Dateien der Kapitel sowie die beiden chinesischsprachigen semantischen Dateien jedes Werks:

- `works/<WORK-CODE>/memory/story-core.yaml`: Geschichte in einem Satz, Erzählkonzept, Themen, zentraler Konflikt, Handlungsmuster, Haupt- und Nebenhandlungen;
- `works/<WORK-CODE>/memory/creative-rules.yaml`: Schreibstil, Erzählperspektive, Ton und Atmosphäre, Verbote, Konsistenzregeln und besondere Anforderungen.

Diese YAML-Dateien legen weder lokale numerische IDs noch Zeitstempel oder Referenz-IDs offen. Externe Änderungen werden zunächst zu Vorschlägen für registrierte Felder. Der Autor kann sie erst nach Prüfung von CAS, Werkgeltungsbereich und Auswirkungsplan annehmen.
Fehlen der Kern der Geschichte oder die kreativen Regeln, lassen sich die Dateien nur aus dem Projekt wiederherstellen. Über „Kapitel löschen“ können keine kanonischen Bedeutungsinhalte gelöscht werden.
Die übrigen bestätigten Projektdaten sowie die Läufe des Ausführungsframeworks, Vorschläge, Autorenentscheidungen und Nachweise für Annahme und Überprüfung kommen in eine gemeinsame schreibgeschützte Wiederherstellungskapsel.
Änderungen an schreibgeschützten Nachweisen werden isoliert und können nicht ins Projekt zurückgeschrieben werden. Rekonstruierbare Suchblöcke, temporäre Importzustände, Statistiken und lokale Handles gelten nicht als Langzeitgedächtnis.

## Ausführungsrahmen und langfristige Konsistenz

Bei formalen KI-Abläufen protokolliert Harness weiterhin die Versionen der Eingaben, Vorschläge, Entscheidungen des Autors, Übernahmen und Überprüfungen. Wenn ein Lauf erfolgreich endet, fehlschlägt oder abgebrochen wird,
fügt Harness in derselben Transaktion der Browserdatenbank einen ausdrücklichen Eintrag zum Abschluss des Gedächtnisses hinzu: `settled`, wenn der Lauf erfolgreich ist und alle erforderlichen Übernahmen erfolgt sind, oder `incomplete`, wenn der Lauf fehlschlägt, abgebrochen wird oder eine erforderliche Übernahme fehlt.
Dieser Schritt schreibt nur in das lokale Ereignisprotokoll und markiert den Arbeitsbereich als dirty. Ohne Zutun des Autors wird nichts auf den Datenträger geschrieben.
Der Gedächtnisindex speichert nur Verweise auf das ursprüngliche Protokoll und die formalen Datensätze, ohne deren Inhalte zu kopieren. Ohne Bestätigung durch den Autor werden Vorschläge nicht in den Kanon übernommen.
Erst nachdem der Autor die manuelle Synchronisierung abgeschlossen hat, zeigt der Index des Arbeitsbereichs den aktuellen Zustand auf dem Datenträger als clean an.

Der Generierungskontext greift vorrangig auf bestätigte Fakten, das Wissen der Figuren, Zustände, Gegenstände, Zeitleisten und Abhängigkeiten zu. Die lokale Stichwortsuche im Volltext liefert nur Belege mit Rückverweis auf ihre Quelle. Embeddings werden standardmäßig nicht in Gedächtniseinträgen verwendet und dürfen nie darüber entscheiden, was als Fakt gilt. Eine generative semantische Nachprüfung erfordert die gesonderte Zustimmung des Autors und muss in einem kostenpflichtigen Harness-Lauf stattfinden.

Fast Guard / Deep Audit auf der Kapitelprüfseite sind ebenfalls reguläre, dauerhafte Harness-Ausführungen: Pro Klick erfolgt höchstens ein Modellaufruf. Berichte dienen nur als mögliche Belege und ändern den Kapiteltext nicht automatisch. Ändert sich der Kapiteltext, bleiben frühere Berichte und Verlaufsereignisse verfügbar, doch der aktuelle Endzustandsnachweis wird ausdrücklich als stale markiert. Eine erneute Prüfung erzeugt einen eigenen Datensatz, ohne frühere Belege zu überschreiben.

## Wiederherstellung

- Die Browserdaten sind noch vorhanden: Wähle den ursprünglichen Ordner erneut aus, prüfe ihn zuerst und bearbeite die Ergebnisse anschließend nach Kategorien.
- Die Browserdatenbank ist verloren gegangen: Wähle „Browserdaten aus dem Arbeitsbereich wiederherstellen“. StoryForge prüft zuerst die Identität des Arbeitsbereichs, das Manifest, die Wiederherstellungskapsel und den Hash jeder Datei. Anschließend legt es das Projekt an und ordnet die numerischen Referenzen neu zu. Schlägt die Wiederherstellung fehl, wird die Anlage des neuen Projekts rückgängig gemacht.
- Wenn bei der Wiederherstellung ein Beleg mit dem Status completed aus einer früheren Ausführung des Ausführungsframeworks an einen numerischen Primärschlüssel der ursprünglichen Browserdatenbank gebunden ist, behält StoryForge alle Ereignisse und Vorschläge bei, fügt ausdrücklich den Status
  „Erneute Prüfung ausstehend“ hinzu und baut die Wiederherstellungskapsel und den Gedächtnisindex neu auf. Alte Dateien werden zunächst nach `.storyforge/history` verschoben. Die Seite zeigt an, wie viele Elemente betroffen sind.
- Der Browser unterstützt die File System Access API nicht: Exportiere oder importiere ein Arbeitsbereichspaket mit integrierter Integritätsprüfung.
- Die Synchronisierung wurde unterbrochen oder die Berechtigung entzogen: Erteile die Berechtigung erneut und wiederhole die Prüfung. Eine Transaktion im Status pending schreibt nur die noch ausstehenden Dateien, ohne Modellaufrufe oder die Übernahme in die Datenbank zu wiederholen.
- Vor größeren Migrationen oder Löschvorgängen empfiehlt sich weiterhin eine separate vollständige JSON-Sicherung. JSON, Arbeitsbereichsordner und Arbeitsbereichspakete ergänzen einander als Wiederherstellungsoptionen.

## Datenschutz, Kosten und Grenzen

- Ordner werden ausschließlich lokal gelesen. Auch Differenzprüfung, Strukturvalidierung, Planung der Auswirkungen, Hash-Berechnung und Synchronisierung erfolgen vollständig lokal. Es werden keine Inhalte hochgeladen und keine Modelle aufgerufen. Dadurch werden keine KI-Token des Benutzers verbraucht.
- Der registrierte Kontext wird nur dann an den vom Benutzer konfigurierten Modelldienst gesendet und auf den Tokenverbrauch angerechnet, wenn der Autor separat eine KI-Generierung, das Erlernen des Schreibstils oder eine semantische Prüfung startet.
- Fast Guard / Deep Audit verursachen nur dann Kosten, wenn der Autor sie per Klick startet, und führen pro Ausführung höchstens einen Modellaufruf aus. Erkannte Probleme lösen weder weitere Modellaufrufe noch automatische Änderungen am Entwurf aus.
- Bei Arbeitsbereichsscans gilt eine Obergrenze von 64 MiB pro Datei und von insgesamt 256 MiB pro Scan bzw. Arbeitsbereichspaket. Dateien, die das Limit überschreiten, werden vor dem Lesen ihres Inhalts isoliert.
- Auch bei unveränderter Größe und Änderungszeit liest jede durchführbare Prüfung die tatsächlichen Bytes im Rahmen des Budgets. Das System unterscheidet Projektänderungen anhand ihrer Bedeutung von Dateiänderungen und bindet die aktuelle Bestätigung an den SHA-256-Hash der Originalbytes. Vor dem Schreiben speichert es eine unveränderte Kopie im Verlauf (einschließlich UTF-8-BOM). Der Inhalt auf dem Datenträger wird vor und nach dem Zwischenspeichern der Schreibdaten erneut geprüft. Hat der Autor die Datei erneut geändert, wird der Schreibvorgang abgebrochen. Die Prüfung und Bestätigung müssen dann wiederholt werden.
- Cloud-Synchronisierung, Zusammenarbeit mehrerer Benutzer, automatische Git-Commits und serverseitiges Hosting sind nicht enthalten.

## Deaktivieren und Zurücksetzen

Der Erinnerungsarbeitsbereich lässt sich auf der Datenverwaltungsseite jederzeit „deaktivieren“. Solange er deaktiviert ist, werden vorhandene Verzeichnisse weder gelesen noch geprüft, wiederhergestellt oder umgeschrieben; IndexedDB, vollständiges JSON, der Export des Haupttexts und manuelle JSON-Schnappschüsse bleiben verfügbar. Beim erneuten Aktivieren wird nichts automatisch synchronisiert; der Autor muss weiterhin manuell prüfen. Das Zurücksetzen einer Veröffentlichung schließt nur den neuen Zugangspunkt; vorhandene Verzeichnisse, das Ausführungsregister, verbindliche Inhalte und Wiederherstellungsnachweise werden nicht gelöscht.
