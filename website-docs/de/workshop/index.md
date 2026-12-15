---
title: Plugins und Werkstatt
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugins-and-workshop" class="project-doc-anchor" aria-hidden="true"></span><span id="plugins-und-werkstatt" class="project-doc-anchor" aria-hidden="true"></span>Plugins und Werkstatt {#插件与创意工坊}

**Statte deine eigene Schmiede mit den Funktionen aus, die du dir wünschst.** Ein Plugin kann eine neue historische Zeitleiste, ein Schreibboard, ein Satz Inhaltskarten oder ein vollständiges Werkzeug mit Oberfläche, Daten und KI-Funktionen sein. Verschiedene Werke können unterschiedliche Plugins verwenden.

::: warning Entwicklervorschau
Dieses Dokument bezieht sich auf die Vorschauversion 1.0 des Plugins, API 1 und SDK 0.1. [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) wurde am 2026-10-09 zusammengeführt. Für den Zugriff muss die Entwicklervorschau der Werkstatt weiterhin ausdrücklich in der App aktiviert werden. Die Aufnahme in den Katalog und die Aktivierung des Codes werden getrennt bestätigt. Eine langfristige Kompatibilität über Versionsgrenzen hinweg wird für API und SDK weiterhin nicht zugesichert.
:::

## <span id="start-here" class="project-doc-anchor" aria-hidden="true"></span><span id="hier-beginnen" class="project-doc-anchor" aria-hidden="true"></span>Hier beginnen {#从这里开始}

| Dein Ziel | Nächster Schritt | Was du danach hast |
| --- | --- | --- |
| Erst einmal eine Funktion ausprobieren, die jemand anderes entwickelt hat | [Installation und Nutzung](/de/workshop/install) | Ein Plugin, das du in einem Testwerk oder einer Testwelt nutzen kannst |
| Du hast eine Idee, kannst aber nicht programmieren | [Mit deiner eigenen KI entwickeln](/de/workshop/ai) | Anweisungen, ein Materialpaket und einen Skill, die du einer Programmier-KI geben kannst |
| Den Code selbst schreiben | [Dein erstes Plugin entwickeln](/de/workshop/develop) | Eine eigenständige Funktion, die Daten speichern kann und sich als Paket bereitstellen und installieren lässt |
| Dein Plugin mit anderen teilen | [Veröffentlichung und Wartung](/de/workshop/publish) | Eine Dateifreigabe oder einen Eintrag im Community-Verzeichnis |
| Ein Fehler tritt auf, Daten sind nicht auffindbar oder ein Upgrade schlägt fehl | [Fehlerbehebung und Wiederherstellung](/de/workshop/troubleshooting) | Schritte, um deine Daten zu erhalten und das Problem einzugrenzen |

## <span id="what-can-you-build-today" class="project-doc-anchor" aria-hidden="true"></span><span id="was-jetzt-moglich-ist" class="project-doc-anchor" aria-hidden="true"></span>Was jetzt möglich ist {#现在能做什么}

Die folgenden Beispiele zeigen, was Plug-ins leisten können, und schränken ihre Themen nicht ein. Ob sich eine bestimmte Anforderung umsetzen lässt, hängt von den benötigten öffentlichen Schnittstellen ab.

| Was du erreichen möchtest | Aktuelles Vorgehen | Quellcodeverzeichnisse der Beispiel-Plugins |
| --- | --- | --- |
| Eigenständige Notizen, Ideenkarten für Figuren oder ein Aufgabenboard hinzufügen | Eine eigene Oberfläche und plugin-eigene Datensätze erstellen und in den Autorenarbeitsbereich einbinden | `writing-notes`, `idea-cards` |
| Zeitleisten und Handlungsverlauf flexibler gestalten | Ansichten für die Weltgeschichte und den Handlungsverlauf des Werks hinzufügen oder ersetzen und dabei die maßgeblichen Geschichtsdaten weiterverwenden | `world-timeline`, `story-board` |
| Den Kalender eines anderen Plugins für eine Zeitleiste verwenden | Einen Dienst bereitstellen, eine Abhängigkeit von einer genauen Version deklarieren und die Plugins kombinieren | `calendar`, `world-timeline` |
| Hintergrundkarten oder einen kompletten Satz Schreibwerkzeuge teilen | Ein Inhaltspaket ohne Code oder ein Paket mit festgeschriebenen Abhängigkeiten verwenden | `prompt-cards`, `writer-bundle` |
| KI-gestützte Ideenfindung und strukturierte Ergebnisse anpassen | Aufgabe, Kontext und Ergebnisformat deklarieren; der Autor startet die Aufgabe, bearbeitet die Ergebnisse und bestätigt sie | `idea-cards` |
| Einen bearbeitbaren Ablauf zur Handlungsgenerierung teilen | Den deklarierten Ablauf in den Knoten-Arbeitsbereich für Lange Erzählungen kopieren, damit der Autor ihn dort ausführen kann | `plot-flow` |
| Festtagsbeschreibungen aus einem Plugin in einer Welt und abgeleiteten Produkten verwenden | Die Inhalte ausdrücklich in der Vorschau prüfen, die Übernahme in Welteinträge bestätigen und anschließend den bestehenden Archivierungsablauf der Welt nutzen | `world-festivals` |
| Regeln zur Auflösung von Aktionen im Pen-and-Paper-Rollenspiel anpassen | Das vorhandene RulePack-Format verwenden und die Regeln bei der Produktveröffentlichung einfrieren | `harbor-rules` |
| Recherchequellen oder externe Werkzeuge anbinden | Netzwerkquellen deklarieren oder eine von der Hostanwendung bestätigte Verbindung zu einem MCP-Tool nutzen | `research-desk`, `tool-desk` |

Der Quellcode liegt im Repository unter `examples/plugins/` und ist auch im [KI-Entwicklungspaket](/de/workshop/ai) enthalten. Auch ohne Programmierkenntnisse kannst du deiner eigenen KI die Effekte aus der obigen Tabelle beschreiben.

## <span id="choose-a-package-type" class="project-doc-anchor" aria-hidden="true"></span><span id="so-wahlst-du-zwischen-den-drei-paketen" class="project-doc-anchor" aria-hidden="true"></span>So wählst du zwischen den drei Paketen {#三种包怎么选}

- **Funktions-Plugins**: Enthalten Code und können interaktive Oberflächen, Datenverarbeitung, KI oder Zugang zu externen Werkzeugen bereitstellen.
- **Inhaltspakete**: Haben keinen Einstiegspunkt zur Ausführung und liefern strukturierte Inhaltsdatensätze. Erwarte nicht, dass ein beliebiges Inhaltspaket automatisch zu einer eigenen Oberfläche wird oder direkt in den offiziellen Kanon schreibt.
- **Kombipakete**: Haben keinen Einstiegspunkt zur Ausführung und legen die Versionen einer Gruppe von Plugins fest. Die Abhängigkeiten müssen gleichzeitig zum Download verfügbar sein, und die Zuordnung der Daten muss übereinstimmen.

## <span id="set-realistic-expectations" class="project-doc-anchor" aria-hidden="true"></span><span id="welche-erwartungen-mussen-angepasst-werden" class="project-doc-anchor" aria-hidden="true"></span>Welche Erwartungen müssen angepasst werden? {#哪些预期需要调整}

Plugins sind keine Patches, mit denen sich der Quellcode von StoryForge beliebig ändern lässt. Eigene Schnittstellen zum Ersetzen gibt es derzeit für die Weltgeschichte und den Handlungsverlauf. Andere Produkte bieten einen universellen Arbeitsbereich für Autorinnen und Autoren. Das bedeutet aber nicht, dass sich sämtliche Editoren, Schaltflächen, Generierungsalgorithmen und Teile der Spiellogik zur Laufzeit ersetzen lassen. Neue Schnittstellen kannst du über [Funktionsvorschläge](/de/feedback/feature) anregen.

Für den Betrieb gewöhnlicher Plug-ins müssen weder Node noch Python installiert sein. Zum Entwickeln von Plug-ins ist eine Entwicklungsumgebung erforderlich. Plug-ins, die lokale Programme aufrufen, benötigen möglicherweise einen separat gestarteten Brückendienst. Für KI und externe Dienste können Kosten anfallen. Durch die Installation eines Plug-ins werden nicht automatisch Modellaufrufe ausgelöst.

Native Oberflächen-Plugins werden mit demselben Ursprung wie StoryForge ausgeführt. Verwenden Sie nur Plugins, deren Urhebern und Codequellen Sie vertrauen. Die deklarierten Fähigkeiten machen den Zweck eines Plugins verständlicher, schirmen bösartigen Code aber nicht in einer Sandbox ab. Beim Deaktivieren oder Deinstallieren bleiben die Plugin-Daten erhalten. Ohne das Plugin können Sie die Rohdatensätze einsehen. Für Plugin-spezifische Interaktionen müssen Sie jedoch die entsprechende Version erneut installieren.
