# Sicherheitsrichtlinie

StoryForge speichert Manuskripte und Projektdaten im Browser des Nutzers. Sicherheitsmeldungen zu Datenverlust, unbeabsichtigter Offenlegung, Datenbeschädigung beim Import oder Export, offengelegten Zugangsdaten oder Schwachstellen in Abhängigkeiten werden als Hindernisse für die Veröffentlichung behandelt.

## Unterstützte Version

Nur der neueste Commit auf `main` und der neueste GitHub-Release erhalten Sicherheitskorrekturen. Wenn Sie ein älteres Quellcodearchiv verwenden, exportieren Sie vor dem Upgrade eine JSON-Sicherung.

## Reporting

Eröffnen Sie kein öffentliches Ticket zu einer ausnutzbaren Schwachstelle und fügen Sie einem Bericht keine echten Manuskripte, API-Schlüssel, Zugriffstoken, Sicherungsdateien oder personenbezogenen Daten bei.

Nutzen Sie für dieses Repository die private Schwachstellenmeldung oder das Verfahren für Sicherheitshinweise von GitHub. Geben Sie Folgendes an:

- betroffener Commit, betroffenes Release und betroffene Build-Kennung;
- Schritte zur Reproduktion mit synthetischen Daten;
- erwartetes und tatsächliches Verhalten;
- Bewertung der Auswirkungen;
- ein Korrekturvorschlag, sofern vorhanden.

## Antwortablauf

1. Bestätigen Sie den Eingang und reproduzieren Sie das Problem mit synthetischen Daten.
2. Klassifizieren Sie zuerst die Risiken für Datenverlust, Zugangsdaten, die Ausführung von Remote-Code und die Integrität von Sicherungen.
3. Bereiten Sie die Fehlerbehebung in einem anderen Branch als `main` vor und decken Sie sie mit Regressionstests ab.
4. Führen Sie die vollständige CI-Pipeline, die Prüfung der Produktionsabhängigkeiten und die relevanten Browsertests aus.
5. Veröffentlichen Sie die Fehlerbehebung und legen Sie Einzelheiten erst offen, wenn den Nutzern ein sicherer Upgrade-Pfad zur Verfügung steht.

Produktionsabhängigkeiten werden mit `npm run check:dependencies` geprüft. Ein Sicherheitshinweis mit mittlerem oder höherem Schweregrad zu einer Produktionsabhängigkeit blockiert die CI, bis die Abhängigkeit aktualisiert oder der Hinweis im Rahmen einer befristeten Architektur-Ausnahme dokumentiert wird.
