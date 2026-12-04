---
title: Die eigene KI Plugins entwickeln lassen
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="develop-with-your-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="die-eigene-ki-plugins-entwickeln-lassen" class="project-doc-anchor" aria-hidden="true"></span>Die eigene KI Plugins entwickeln lassen {#让自己的-ai-开发插件}

Du beschreibst das gewünschte Erlebnis, und die KI setzt deine Anforderungen in Code, Prüfungen und Installationspakete um. Wähle zuerst einen Programmierassistenten, der lokale Dateien lesen und schreiben sowie Terminalbefehle ausführen kann. Wenn er nur chatten kann, bitte ihn ausdrücklich um den Quellcode und die Befehle. Die Ausführung und Abnahme übernimmst du oder jemand, der mit dir zusammenarbeitet.

## <span id="download-matching-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="dasselbe-regelwerk-herunterladen" class="project-doc-anchor" aria-hidden="true"></span>Dasselbe Regelwerk herunterladen {#下载同一套规则}

- [KI-Entwicklungspaket und Skill herunterladen](/downloads/workshop/de/storyforge-plugin-author.zip)
- [Allgemeine Entwicklungsanweisungen herunterladen](/downloads/workshop/de/developer-prompt.txt)
- [Paketversion und Datei-Prüfsummen anzeigen](/downloads/workshop/de/developer-kit.json)

Das Materialpaket enthält `SKILL.md`, technische Konventionen, Schnittstellentypen, sechs Anleitungen, den Quellcode des Referenz-Plugins und eine Liefercheckliste. Es dient als Entwicklungsreferenz und ist keine `.sfplugin`-Datei. Installiere es nicht in StoryForge. Die vollständige Hostanwendung und die npm-Abhängigkeiten sind nicht enthalten. Die [Schritte zum Einrichten der Entwicklungsumgebung und zum Abrufen des Codes](/de/workshop/develop) sind weiterhin erforderlich.

## <span id="option-one-give-the-files-to-your-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="methode-1-direkt-der-ki-uberlassen" class="project-doc-anchor" aria-hidden="true"></span>Methode 1: Direkt der KI überlassen {#方法一-直接交给-ai}

Entpacke das Materialpaket und übergib der KI den gesamten Ordner `storyforge-plugin-author`. Öffne `developer-prompt.txt`, ergänze deine Anforderungen und kopiere den fertigen Prompt zur KI. Du kannst die Anweisungen auch direkt unter „Entwicklung und Veröffentlichung“ in der Werkstatt kopieren. **Wenn du nur den Prompt bereitstellst, ohne das Material oder das passende Repository, kann die KI die Schnittstellen weiterhin falsch einschätzen.**

So kannst du beschreiben, was du brauchst:

> Ich möchte ein Plugin „Hinweiskarten“ für das aktuelle Werk. Damit soll ich Karten erstellen, bearbeiten und löschen können. Jede Karte soll einen Namen, eine Beschreibung und einen Status haben, der angibt, ob der Hinweis geklärt ist. Ich möchte nach Status filtern können, und die Karten sollen nach dem Neuladen verfügbar bleiben. Binde vorerst weder KI noch externe Websites an und ändere den Romantext nicht automatisch. Bitte nutze den StoryForge-Entwicklungs-Skill und die Schnittstellen aus dem Anhang und liefere das Installationspaket, den Quellcode, eine Bedienungsanleitung und die Ergebnisse der praktischen Tests.

Du musst keine Datenbank und kein Framework angeben. Beschreibe stattdessen möglichst klar, in welchem Werk oder welcher Welt du die Funktion einsetzen willst, was du sehen möchtest, was nach einem Klick passieren soll, welche Inhalte gespeichert werden sollen, ob KI oder eine Internetverbindung nötig ist und welches Ergebnis als fertig gilt. Bitte die KI bei offenen Fragen, dir die Optionen zu erklären.

## <span id="option-two-load-it-as-a-skill" class="project-doc-anchor" aria-hidden="true"></span><span id="methode-2-als-skill-verwenden" class="project-doc-anchor" aria-hidden="true"></span>Methode 2: als Skill verwenden {#方法二-用作-skill}

Wenn dein Programmierassistent `SKILL.md` in einem Ordner unterstützt, importiere den gesamten entpackten Ordner nach dem für dieses Tool vorgesehenen Verfahren zur Skill-Installation; kopiere nicht nur eine einzelne Datei. Verwende ihn als **storyforge-plugin-author**. Ob eine Aufrufsyntax wie `$storyforge-plugin-author` unterstützt wird, hängt vom Tool ab. Geh nicht davon aus, dass alle KIs gleich funktionieren.

Wenn Skills nicht unterstützt werden, ist das kein Problem. Bitte die KI einfach ausdrücklich darum, `SKILL.md` und die zugehörigen Materialien im Verzeichnis zu lesen. Dieser Skill ist für externe Programmierassistenten gedacht und kein Kreativ-Skill zur Installation in StoryForge. Er erhält weder automatisch Zugriff auf ein Veröffentlichungskonto noch eine Upload-Berechtigung.

## <span id="expected-assistant-workflow" class="project-doc-anchor" aria-hidden="true"></span><span id="wie-die-ki-arbeiten-soll" class="project-doc-anchor" aria-hidden="true"></span>Wie die KI arbeiten soll {#ai-应怎样工作}

1. API und SDK des Dokumentationspakets mit der vorgesehenen StoryForge-Version abgleichen und die Umgebung bestätigen. Abweichungen zuerst erläutern; nicht aus „api=1“ auf die Kompatibilität aller Vorschauversionen schließen.
2. Ihre Anforderungen den öffentlich verfügbaren Funktionen zuordnen und erläutern, was machbar ist, was angepasst werden muss und was noch nicht unterstützt wird. Fehlt eine Schnittstelle, eine Funktion vorschlagen, statt den privaten Quellcode der Host-Anwendung zu ändern und das Ergebnis als Plug-in auszugeben.
3. Das ähnlichste Beispiel auswählen, nur die relevanten Unterlagen lesen und das Plug-in in einem eigenen Verzeichnis implementieren.
4. `check` und `pack` ausführen, das Plug-in tatsächlich in einem separaten Testwerk installieren und dort die Daten prüfen. Fehlen ein Browser oder Modellzugangsdaten, ausdrücklich angeben, was nicht überprüft wurde.
5. Installationspaket, Quellcode, README, Versions- und Abhängigkeitsangaben, Informationen zu Netzwerk und Kosten sowie Abnahmeprotokolle liefern. Ist eine Veröffentlichung erforderlich, die Unterlagen nach dem [Veröffentlichungsleitfaden](/de/workshop/publish) vorbereiten und erst nach Ihrer ausdrücklichen Genehmigung öffentlich veröffentlichen.

## <span id="recognize-a-finished-result" class="project-doc-anchor" aria-hidden="true"></span><span id="woran-man-erkennt-dass-es-wirklich-fertig-ist" class="project-doc-anchor" aria-hidden="true"></span>Woran man erkennt, dass es wirklich fertig ist {#怎么判断它真的做完了}

Sie sollten eine importierbare `.sfplugin`-Datei erhalten, nicht nur Codeausschnitte, Screenshots oder die Meldung „Build erfolgreich“. Nach der Installation gemäß Anleitung muss die vorgesehene Funktion nutzbar sein. Speichern, Aktualisieren, Deaktivieren und Neuinstallieren müssen jeweils überprüft werden. Weisen Sie die Ergebnisse bei der Nutzung von Modellen, einem realen Netzwerk und lokalen Diensten getrennt aus. Eine erfolgreiche Simulation bedeutet nicht, dass die tatsächlichen Dienste verfügbar sind.

Wenn die Funktion „Hinweiskarten“ beispielsweise fertig ist, solltest du zwei Karten erstellen, ihren Status ändern, sie filtern und nach dem Neuladen wieder ansehen können. Das heißt nicht, dass die Funktion bereits automatisch Hinweise aus einem ganzen Roman extrahieren kann. Dafür müssen der Leseumfang und die Unterstützung durch die KI-Schnittstelle gesondert bestätigt werden.
