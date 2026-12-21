# Grundlagen der lokalen Installation von Audiomodellen

Nur für die explizite Installation in der lokalen experimentellen Laufzeitumgebung bestimmt. Es wird keine Inferenz ausgeführt, es werden weder Zugangsdaten noch Werke im Browser gelesen, und es gibt keine Möglichkeit, Kandidaten zu übernehmen oder Inhalte zu veröffentlichen. Für die Sprachaufnahmen gilt weiterhin der bisherige Ablauf: zeilenweise Produktion, HTTP-Nachweise, Abhören und Audioauswahl sowie Bindung für die spätere Nutzung.

`pinned_model_install.py` verwendet für jeden Workflow die jeweils vollständige Repository-Revision und das zugehörige Manifest mit Dateigrößen und SHA-256-Hashes oder Git-Blob-IDs. Es gelten Obergrenzen von 256 Dateien und 32 GiB insgesamt sowie 16 GiB pro Datei; nach der Installation bleiben 8 GiB Speicherplatz frei. Zwei Download-Worker führen pro Datei genau einen begrenzten curl-Aufruf aus. Ein Download wird erst fortgesetzt, wenn das Skript ausdrücklich erneut ausgeführt wird. Ein Spiegelserver muss ausdrücklich per Parameter ausgewählt werden, und die empfangenen Bytes müssen weiterhin zum ursprünglich festgeschriebenen Hash passen. Der Modellpfad, vorhandene Dateien und deren Identität, Teildownloads sowie parallele Installationen werden geprüft. Bei einem Fehler bleiben die ursprünglichen Bytes und die unvollständigen Dateien erhalten; das Skript versucht es nicht automatisch erneut und überschreibt keine beschädigten Dateien.

Nach Installationsende jede Datei erneut prüfen und eine `storyforge-model-lock.json` erzeugen, die mit bestehenden Qwen-Lesern kompatibel ist. Zuerst eine separate temporäre Siegeldatei vollständig schreiben und mit fsync synchronisieren, dann das Original atomar ersetzen. Bei einer Unterbrechung bleiben die ursprüngliche Siegeldatei und die noch zu prüfende temporäre Datei erhalten. Das ersetzt weder die Prüfung der Modelllizenz, des Codes und der Abhängigkeiten zur Laufzeit noch wandelt es die Modelllizenz in Rechte an Werken, Figuren oder Referenzmedien um.

Der Test simuliert nur die Übertragung öffentlicher Dateien, ohne Modellgewichte herunterzuladen oder das Modell aufzurufen:

```sh
python3 -m unittest discover -s scripts/avg-local-audio -p 'test_*.py' -v
python3 -m unittest discover -s scripts/avg-local-voice -p 'test_*.py' -v
```

Die aktuelle Validierungsumgebung ist der lokale macOS-Rechner. Sperren und Laufzeitumgebungen auf anderen Systemen müssen noch separat geprüft werden. Der Build-Cache lässt sich neu erstellen. Modellgewichte, Originalbilder und Originalton, fehlgeschlagene Ausgaben und Benutzersicherungen werden von diesem Installationsprogramm nicht gelöscht.
