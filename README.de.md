<!-- Generated from README.md and i18n/translations.json; do not edit this language file directly. -->
<a id="storyforge-·-故事熔炉"></a>

<p align="center">
  <img src="./public/brand/storyforge-icon.png" alt="StoryForge-Logo" width="80" />
</p>

<h1 align="center">StoryForge · Die Geschichtenschmiede</h1>

<p align="center"><strong>Schreib die Geschichte und tauch in sie ein.</strong></p>

<!-- readme-languages:start -->
[Chinesisch (vereinfacht)](./README.md) · [Englisch](./README.en.md) · [Französisch](./README.fr.md) · [Deutsch](./README.de.md) · [Italienisch](./README.it.md) · [Spanisch](./README.es.md) · [Portugiesisch](./README.pt.md) · [Japanisch](./README.ja.md) · [Koreanisch](./README.ko.md)
<!-- readme-languages:end -->

**Anleitungen und Austausch:** [Videoanleitung auf Bilibili](https://www.bilibili.com/video/BV1q37j6QExh/) · [Kolumne auf Zhihu](https://zhuanlan.zhihu.com/p/2038714210188780594) · **QQ-Diskussionsgruppe: 1082374587** · [Weitere Kontaktmöglichkeiten](#section-b87573b8d1fb68c0)

<p align="center">Ein quelloffenes KI-Werkzeug, das vorrangig lokal arbeitet und mit dem du Geschichten erschaffen und erleben kannst. Schreibe lange und kurze Erzählungen und adaptiere sie als Drehbücher, Comics und Material für animierte Comics. Kombiniere Plugins zu deinen eigenen Werkzeugen, leite neue Welten ab und gestalte interaktive Erlebnisse wie Pen-and-Paper-Rollenspielrunden.</p>

<p align="center">
  <a href="https://storyforge-lab.com/">Offizielle Website</a> ·
  <a href="https://docs.storyforge-lab.com/de/">Offizielle Wissensdatenbank</a> ·
  <a href="https://github.com/yuanbw2025/storyforge/releases/latest">Neueste Version herunterladen</a> ·
  <a href="#section-334c20e1a48091b9">Mit dem Schreiben beginnen</a> ·
  <a href="#section-44af4a889131bb95">„Nebelhafen“ erleben</a> ·
  <a href="#section-28fbf09dfe7c9c53">Technische Architektur ansehen</a>
</p>

<p align="center">
  <a href="https://github.com/yuanbw2025/storyforge/stargazers"><img src="https://img.shields.io/github/stars/yuanbw2025/storyforge?style=flat" alt="GitHub-Sterne" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow" alt="MIT-Lizenz" /></a>
  <img src="https://img.shields.io/badge/Local--first-IndexedDB-967453" alt="Vorrang für lokale Daten mit IndexedDB" />
  <img src="https://img.shields.io/badge/AI-API_or_Local_Codex-32776B" alt="Modell-API nach Wahl oder lokales Codex" />
</p>

> Lange Erzählung, kurze Erzählung, Drehbuch, Comic, Materialien für animierte Comicserien und die Welten-Engine haben reguläre Einstiegspunkte; Knoten und interaktive Produkte sind als Vorschau verfügbar. Die README steht in neun Sprachen zur Verfügung. Welche Sprachen die Oberfläche und die zugehörige Dokumentation abdecken, geht aus den jeweiligen Inhalten hervor.

<a id="section-5114455606b969cc"></a>
<a id="zum-ersten-mal-hier-download-wahlen-und-lokale-ki-bei-der-installation-nutzen"></a>

## Zum ersten Mal hier? Wählen Sie eine Downloadmethode und lassen Sie sich dann von Ihrer lokalen KI bei der Installation helfen

**StoryForge bietet zwei Nutzungsmöglichkeiten. Wähle die passende für deine Bedürfnisse:**

- **Client oder portables Paket herunterladen**: Lade das passende Programm für dein Gerät aus dem offiziellen Release herunter und installiere oder entpacke es vor der Nutzung.
- **Quellcode über Git herunterladen**: So kannst du Aktualisierungen des Projekts leicht verfolgen, den Code einsehen, Probleme selbst beheben oder neue Funktionen entwickeln.

Wenn Sie bei der Installation nicht weiterwissen, können Sie einen Desktop-KI-Agenten wie Trae von ByteDance, WorkBuddy von Tencent, Tongyi Lingma von Alibaba oder Google Antigravity verwenden. Für alltägliche Installationen, die Überprüfung des Betriebs und die grundlegende Fehlersuche können Sie zunächst eine kostenlose Version oder ein kostenloses Nutzungskontingent verwenden.

**Wählen Sie unten den passenden Prompt, ergänzen Sie die Angaben zu Gerät und Ordner und kopieren Sie ihn anschließend in den Agenten.**

<a id="section-b963b2df79cf0cc2"></a>
<a id="moglichkeit-1-—-repository-mit-git-herunterladen"></a>

### Methode 1: Das Projekt-Repository mit Git herunterladen

> Ich möchte **den StoryForge-Quellcode mit Git herunterladen und lokal ausführen**. Das Projekt-Repository ist https://github.com/yuanbw2025/storyforge und der Zielordner ist „Pfad zu deinem selbst erstellten Ordner eintragen“. Prüfe bitte zuerst meine lokale Umgebung, installiere bei Bedarf Git, lies die README und die Entwicklungshinweise des Projekts, installiere die benötigte Laufzeitumgebung und die Abhängigkeiten, starte das Projekt und sag mir, wo ich es öffnen und nutzen kann. **Prüfe vor allen Änderungen die vorhandenen Dateien und erhalte meine Werke, meine Konfiguration und meine lokalen Änderungen.** Sag mir zum Schluss, wie ich das Projekt künftig aktualisieren kann.

<a id="section-0c41214cbdceab41"></a>
<a id="moglichkeit-2-—-offizielles-release-paket-herunterladen"></a>

### Methode 2: Installationspaket oder portables Paket der offiziellen Veröffentlichung herunterladen

> Ich möchte **StoryForge als fertiges Programmpaket aus einem offiziellen Release herunterladen** und unter „Windows, macOS, Linux oder Android eintragen“ verwenden. Der Downloadordner ist „Ordnerpfad eintragen“. Die offizielle Release-Seite lautet https://github.com/yuanbw2025/storyforge/releases/latest . Prüfe, welches die neueste offizielle stabile Version ist, und wähle ein Installationspaket oder ein portables Paket aus, das zum Betriebssystem und zur Prozessorarchitektur des Zielgeräts passt. Überprüfe das heruntergeladene Paket anhand der offiziellen Prüfinformationen und hilf mir bei der Installation oder beim Entpacken und Starten. Wenn das Paket für ein Smartphone gedacht ist, erkläre mir, wie ich es auf das Gerät übertrage und installiere. **Falls ich StoryForge bereits habe, leite mich zuerst dabei an, meine Werke und meine Konfiguration zu sichern, und aktualisiere das Programm danach gemäß der offiziellen Anleitung.** Falls es kein passendes Paket für mein Gerät gibt, erläutere die verfügbaren Optionen.

**Benutzerhandbuch, Wissensdatenbank des Projekts und Anlaufstelle für Fehlermeldungen, Funktionsvorschläge und Hinweise zu Problemen in der Dokumentation:**

[Offizielle StoryForge-Wissensdatenbank](https://docs.storyforge-lab.com/de/)

**Klicke gern oben rechts im Repository auf Star, um das Projekt als Favoriten zu markieren. So findest du es später leichter wieder, kannst ihm folgen und erhältst Updates.**

---

<a id="section-46b6ede200b47127"></a>
<a id="wichtig-—-nutzen-sie-lokale-agenten-z-b-trae-von-bytedance-oder-workbuddy-von-tencent-auf-der-jeweiligen-offiziellen-website-herunterladen-und-anmelden-um-ein-kostenloses-kontingent-zu-erhalten-zur-fehlersuche-und-direkten-fehlermeldung"></a>

## Wichtig: Das Projekt befindet sich noch in der Entwicklung. Nutzen Sie einen lokalen Agenten wie Trae von ByteDance oder WorkBuddy von Tencent zur Fehlersuche und zum Einreichen von Feedback. Laden Sie ihn von der jeweiligen offiziellen Website herunter und melden Sie sich an, um ein kostenloses Kontingent zu erhalten.

StoryForge befindet sich noch in der Entwicklung und wird **von einer einzigen Person entwickelt und gewartet**. Die Anwendung bietet viele Funktionen, daher lassen sich Fehler bei der Nutzung nicht ganz vermeiden. Fehlermeldungen sind willkommen.

**Ob du StoryForge über Git startest oder den heruntergeladenen Client nutzt: Der lokale Desktop-Agent kann dir bei der Fehlersuche helfen.** Wenn sich ein Kapitel nicht öffnen lässt, die Generierung fehlschlägt, beim Speichern Probleme auftreten oder sich das Programm beendet, lass den Agenten die Fehlermeldungen und verfügbaren Diagnosedaten prüfen, die Ergebnisse aufbereiten und direkt einen Fehlerbericht einreichen.

**Kopiere den folgenden Text für den Agenten und ergänze, was du beobachtet hast:**

> Bei meinem StoryForge ist ein Problem aufgetreten: „Beschreibe, was du beobachtet hast.“ Bitte prüfe die aktuelle Version, die Fehlermeldung und die relevanten Diagnoseinformationen. Stelle die Schritte zur Reproduktion, das erwartete und das tatsächliche Ergebnis sowie relevante Protokolle zusammen und **reiche den Fehlerbericht direkt über den offiziellen Feedbackkanal des Projekts ein**. Falls dasselbe Problem bereits gemeldet wurde, ergänze das bestehende Ticket. Entferne vor dem Einreichen API-Schlüssel, Kontodaten und private Manuskripte. Teile mir danach die Nummer oder den Link zur Meldung mit. **Lass meine Werke, meine Konfiguration und meine lokalen Änderungen unverändert, untersuche das Problem weiter und schlage eine Lösung vor.**

Der Agent kann das Problem untersuchen, die Ergebnisse aufbereiten und die Rückmeldung in einem Durchgang einreichen. Mit Version, Reproduktionsschritten und Fehlerdetails kann das Wartungsteam das Problem schneller bearbeiten.

Wenn das Problem eher einfach ist, kannst du auch deinen lokalen Agenten um Hilfe bei der Behebung bitten und die App bis zu weiteren Updates weiter nutzen. **Sichere die Daten vor der Verarbeitung und bewahre vor Änderungen die Originaldateien und deine eigenen Werke auf.**

Wenn du neue Funktionen entwickeln möchtest, kannst du mit einem lokalen Agenten auf diesem Projekt aufbauen, ein eigenes Projekt daraus machen oder Verbesserungen per PR zu StoryForge beitragen.

---

<a id="section-645c5aebee859beb"></a>
<a id="offizielle-website-vorschau-und-wissensdatenbank"></a>

## Offizielle Website, Produkttest und offizielle Wissensdatenbank

Wenn das Projekt neu für dich ist, lies zuerst die Einführung auf der offiziellen Website. Die tatsächliche Oberfläche kannst du auf der eigenständigen Demoseite ausprobieren. Wenn du mit der kreativen Arbeit beginnen möchtest, lade die neueste portable Version herunter und richte sie nach Anleitung in der Wissensdatenbank ein.

| Einstieg | Was Sie dort tun können |
|---|---|
| [Offizielle Website](https://storyforge-lab.com/) | Das Projekt und das Produkt kennenlernen, die Community-Werkstatt besuchen und Kontaktinformationen finden |
| [Projektdemo](https://storyforge-lab.com/storyforge/) | Die tatsächliche Benutzeroberfläche erkunden, Beispiele lesen und eine Demokopie anlegen und manuell bearbeiten; API-Konfiguration, KI-Generierung und externe Dienste sind deaktiviert |
| [Community-Werkstatt](https://storyforge-lab.com/workshop) | Community-Plugins und Inhaltspakete entdecken, Angaben zu Urhebern, Abhängigkeiten und Funktionen einsehen und die Downloads in die lokale Anwendung importieren |
| [Offizielle Wissensdatenbank](https://docs.storyforge-lab.com/de/) | Installation, Fünf-Minuten-Einstieg, Produktbedienung, Modellkonfiguration, Sicherung und Wiederherstellung, Prompt-Techniken, Plugin-Entwicklung und Fehlerbehebung |
| [Updates und Entwicklungsstand](https://docs.storyforge-lab.com/de/updates/changelog) | Benutzerrelevante Änderungen im Hauptzweig, noch nicht zusammengeführte Entwicklungsarbeiten und Nachweise früherer Prüfungen getrennt einsehen |

[Entwicklungsstand](https://docs.storyforge-lab.com/de/updates/development-status) · [GitHub-Releases](https://github.com/yuanbw2025/storyforge/releases)

Die Wissensdatenbank ist derzeit auf Chinesisch und Englisch verfügbar. Die Testversion verwendet einen separaten Browserspeicher; sie teilt Manuskripte weder mit der vollständigen lokalen Version noch mit anderen Domains oder Ports automatisch. Ältere Releases sind unveränderliche historische Versionen. Prüfe die Funktionen im Hauptentwicklungszweig, die App-Bereitstellung und die Veröffentlichung der Wissensdatenbank jeweils separat.

<a id="section-01955288eac37256"></a>
<a id="neuere-funktionen-und-nutzung"></a>

## Neue Funktionen und ihre Verwendung

Die folgenden Angaben wurden am 2026-10-13 mit dem Remote-Branch main abgeglichen. Lange Erzählung, kurze Erzählung, Drehbuch, Comic, Motion-Comic-Material und die Welt-Engine verfügen über reguläre Einstiegspunkte. Knoten und interaktive Produkte bleiben in der Vorschau; Plug-in-API 1 / SDK 0.1 sind als Entwicklervorschau verfügbar.

<a id="section-3f2180ec270ff361"></a>
<a id="motion-drama-vorproduktion"></a>

### Vorproduktion eines animierten Comics: von der Geschichte zum Übergabepaket für jede Einstellung

Beginne im Bereich „Motion-Comic-Material“ mit einem einzelnen Satz oder einem Roman als Vorlage. Entwickle daraus eine Serienbibel, Episodenpläne, Material für Figuren, Kostüme, Szenen, Requisiten und Ton sowie die Beats und Drehbücher der einzelnen Episoden, Storyboards und Referenzbilder. Prompts für Bild und Bewegung werden getrennt gepflegt. Die Qualitätsprüfung prüft Kontinuität, Nutzungsrechte am Material und Vorgaben des Zieltools, bevor ein Anpassungspaket für Seedance, Runway, LTX oder universell einsetzbare Tools erstellt wird. Material und Liefergegenstände werden versioniert. Nach Überarbeitungen werden die betroffenen Einstellungen geprüft. Die Übergabe endet vor der externen Videogenerierung. Videogenerierung, Schnitt, Synchronisation, Tonmischung und Fertigstellung erfolgen in nachgelagerten Tools. Die Anpassungspakete garantieren nicht, dass die aktuellen Tarife von Drittanbietern alle Funktionen unterstützen.

[Ausführliche Anleitung](https://docs.storyforge-lab.com/de/features/motion-drama)

<a id="section-3946a5a61771d2ee"></a>
<a id="plugins-und-kreativer-workshop"></a>

### Plug-ins und Werkstatt: Werkzeuge für jedes Werk kombinieren

Installierbare Funktions-Plugins, No-Code-Inhaltspakete und Bündel mit festgeschriebenen Abhängigkeiten lassen sich pro Werk oder Welt aktivieren. Zwölf Referenzpakete zeigen Notizen, Karten, Kalendersysteme, Zeitleisten, Handlungsboards, knotenbasierte Workflows, angepasste KI und externe Werkzeuge. Die ersten eigens vorgesehenen Austausch­schnittstellen betreffen die Weltgeschichte und den Fortgang der Handlung.

Nachdem du `/workshop/discover` in der App geöffnet und die Entwicklervorschau ausdrücklich aktiviert hast, kannst du zunächst ein eigenständiges Werk oder eine eigenständige Welt zum Ausprobieren erstellen und anschließend bestätigen, dass du dem Plugin vertraust und es installieren möchtest. Beim Deaktivieren oder Deinstallieren bleiben die Plugin-Daten erhalten. Wenn du die entsprechende Version erneut installierst, stehen die zugehörigen Interaktionen wieder zur Verfügung.

Entwickler können mit dem öffentlichen SDK `.sfplugin`-Dateien prüfen und paketieren oder ihrer eigenen KI die Anweisungen und das Skill-Materialpaket aus der Wissensbasis geben, damit sie das Plugin schreibt. Native Oberflächen-Plugins laufen unter demselben Ursprung. Sie müssen daher sowohl dem Autor als auch dem Code vertrauen. Eine Fähigkeitserklärung ist keine Sandbox für Schadcode. Die Werkstatt auf der offiziellen Website und die lokale Installationsverwaltung in der App erfüllen unterschiedliche Aufgaben.

[Ausführliche Bedienungsanleitung](https://docs.storyforge-lab.com/de/workshop/)

<a id="section-a9132ce257411938"></a>
<a id="knoten-verbinden-und-wiederherstellen"></a>

### Knotenvorschau: Zerlegen, verbinden, überarbeiten und wiederherstellen

Füge einen Knoten per Klick oder Ziehen aus der Knotenbibliothek hinzu oder suche auf der Arbeitsfläche nach einem Knoten, um ihn zu erstellen. Ziehe eine Verbindung von einem Ein- oder Ausgang, wähle einen kompatiblen Knoten aus und stelle die Verbindung nach dem Trennen wieder her. In einem Generierungsknoten kannst du eine integrierte oder eigene Prompt-Vorlage auswählen, Variablen binden, Anforderungen ergänzen und Einstellungen wie Temperatur, Ausgabetokens und Anzahl der Vorschläge festlegen.

Vorlagenanpassungen werden mit dem aktuellen Graphen gespeichert und ändern die globale Vorlage nicht. „Bis zu diesem Knoten ausführen“ verarbeitet nur den Zielknoten und die erforderlichen vorgelagerten Knoten; andere Zweige können Entwürfe bleiben. Sobald Änderungen an Vorschlägen und die Versionsauswahl gespeichert sind, schreiben zugelassene offizielle Knoten die Änderungen über dieselbe Freigabekette für lange Erzählungen zurück. Nach dem Neuladen kannst du zunächst die gespeicherten Ergebnisse wiederherstellen. Zum Fortsetzen der Generierung ist weiterhin eine eigene Aktion nötig. Die vollständige, modusübergreifende Abnahme läuft weiter.

[Ausführliche Bedienungsanleitung](https://docs.storyforge-lab.com/de/features/nodes)

<a id="section-2b8268254e27fd65"></a>
<a id="lokales-codex-und-aufgabenmodelle"></a>

### Konfiguration für lokales Codex und Aufgaben mit mehreren Modellen

Neben Cloud-APIs und kompatiblen Diensten wie Ollama und LM Studio kann die lokale Version über Codex app-server ein ChatGPT-Konto nutzen, bei dem du bereits angemeldet bist. In den Einstellungen kannst du den Anmeldestatus prüfen, tatsächlich verfügbare Modelle auswählen und Aufgabenvoreinstellungen zuweisen, ohne für diese Verbindung einen API-Schlüssel einzugeben. Diese Verbindung unterstützt nur Text und strukturierte Ausgaben und steht in der rein statischen Onlineversion nicht zur Verfügung. Bilder, Audio und Einbettungen müssen weiterhin separat konfiguriert werden. Das Abonnement unterliegt Modellzugriffs- und Nutzungslimits und ermöglicht keine kostenlose, unbegrenzte Nutzung. Nach einem Verbindungsabbruch kannst du die letzten Anfragen einsehen. Anfragen mit unbekanntem Ergebnis werden nicht automatisch erneut gesendet, und die App wechselt nicht automatisch zu einer anderen kostenpflichtigen API.

[Ausführliche Bedienungsanleitung](https://docs.storyforge-lab.com/de/getting-started/model-config)

<a id="section-ffaac3a963f605b8"></a>
<a id="technische-eigenschaften"></a>

## Technische Besonderheiten: Welches Problem löst jede Schicht?

| Technik und Design | Umsetzung und Nutzen |
|---|---|
| React + TypeScript + Vite | Produktoberfläche, explizite Domänentypen und unabhängiger Build; Zustand verwaltet den Interaktionszustand, TipTap unterstützt die Bearbeitung des Haupttexts, und Three.js stellt die integrierten 3D-Szenen bereit |
| Dexie und IndexedDB mit Datenlebenszyklus | Werke und Spielstände werden lokal im Browser gespeichert; PROJECT_TABLES vereinheitlicht Sicherung, Import, Löschung und Migration von Tabellen sowie die Neuzuordnung von Referenzen. Haupttextexport und vollständige Sicherung erfüllen unterschiedliche Aufgaben |
| Nachvollziehbarer Kontext und nachvollziehbare Übernahme | CONTEXT_SOURCES und assembleContext() registrieren Lesezugriffe; das Kontext-Gateway ruft Inhalte bei Bedarf ab und behält ihre Quellen bei; FIELD_REGISTRY, AdoptionSchema und adopt() begrenzen das formale Zurückschreiben |
| Dauerhaftes Ausführungsframework und Versionsschutz | Fähigkeiten, Ausführungsverträge, Ereignisse, Prüfpunkte, Kandidaten und Belege verbinden Eingaben und Ergebnisse einer Aufgabe; vor der Übernahme werden Geltungsbereich und Version geprüft, und gespeicherte Kandidaten lassen sich wiederherstellen |
| Eigenständige Produkte und eingefrorene Welten | Der Werkdatensatz ist Eigentümer der Werkinhalte; die Versiegelung einer Welt hält ihre Semantik versionierbar fest. Abgeleitete Produkte lesen nach ihrem eigenen SourcePlan und besitzen jeweils eigene Medienressourcen, Veröffentlichungen und Spielstände, damit ein einzelner Spieldurchlauf das Originalwerk nicht nachträglich verändert |

Einstiegspunkte und Grenzen des Quellcodes sind weiter unten in der Architektur, im Produktverzeichnis und in den Nachweisen aus Regressionstests beschrieben. Technische Vorgaben helfen, Entscheidungsgrundlagen zu erhalten und Zustände wiederherzustellen. Die literarische Wirkung, die Darstellung der Figuren und die Fähigkeiten von Modellen anderer Anbieter müssen weiterhin von den Schreibenden beurteilt werden.

**Weiterlesen:** [Leitfaden für animierte Comics](https://docs.storyforge-lab.com/de/features/motion-drama) · [Installation und Entwicklung in der Werkstatt](https://docs.storyforge-lab.com/de/workshop/) · [Knoten-Leitfaden](https://docs.storyforge-lab.com/de/features/nodes) · [Modellkonfiguration](https://docs.storyforge-lab.com/de/getting-started/model-config) · [Sichern und Wiederherstellen](https://docs.storyforge-lab.com/de/guides/backup-restore) · [Prompts und kreative Methoden](https://docs.storyforge-lab.com/de/prompts/) · [Feedback und Support](https://docs.storyforge-lab.com/de/feedback/)

<a id="section-44af4a889131bb95"></a>
<a id="eine-eigene-geschichte-erleben"></a>
<a id="try-a-story"></a>

## Erlebe zuerst eine Geschichte

<a id="section-1a5858f95f233788"></a>

### Nebelhafen: Glocken der verlorenen Flut · Ein integriertes Werk ohne API-Anforderung

Klicke nach dem Projektstart auf der Startseite auf **Nebelhafen: Glocken der verlorenen Flut** oder öffne `/storyforge/play/mist-harbor` auf der lokalen Website. Wähle Visual Novel oder Textadventure und klicke auf „Geschichte starten“, um zu spielen. Eine Modell-API ist nicht erforderlich.

Diese Fassung wurde aus der ursprünglichen Präsentationsgeschichte wiederhergestellt. Sie enthält 18 Erzählknoten, 158 Beats, drei Enden und 17 Originalgrafiken, darunter Hintergründe, Figuren-Sprites und CG-Illustrationen. Im Textabenteuer kannst du dich umsehen, Gespräche führen und Beweise sammeln. In der Visual Novel kannst du Zeile für Zeile lesen, Handlungszweige wählen und deinen Fortschritt auf der Bühne speichern. Beim ersten Start werden eine eigenständige Welt namens Nebelhafen und eine Produktveröffentlichung erstellt. Bestehende Projekte bleiben unverändert. Mit „Weiterspielen“ setzt du deinen Spielstand fort, mit „Von vorn beginnen“ legst du einen neuen an. Eine vollständige Projektsicherung enthält das Drehbuch, die Medienressourcen des Produkts und die Spielstände.

Dies ist ein vorab geschriebenes, in der Anwendung enthaltenes Werk ohne zur Laufzeit vom Modell erzeugte Dialoge und ohne Sprachausgabe. Das bedeutet nicht, dass die allgemeine Funktion zur Generierung von Textspielen fertig ist. Von der Seite des Werks aus kannst du den Arbeitsbereich der Welt öffnen und dort das Originalmanuskript einsehen. Änderungen am Manuskript aktualisieren das veröffentlichte Spiel nicht automatisch.

<a id="section-c6a10ce14a2aa84f"></a>
<a id="fog-harbor-the-last-light-—-community-vorschau-eines-rollenspiels"></a>

### „Nebelhafen: Das letzte Licht“ · Community-Vorschau auf ein eigenständiges Tischrollenspiel

> Die Heimfahrt heute Nacht, die Wahrheit von vor zehn Jahren. Die letzte Gezeitenlaterne droht zu erlöschen. Du und deine Gefährten müsst einen alten Schiffbruch untersuchen und für jene, die heute Nacht heimsegeln, einen Ausweg wählen.

![Seite für Pen-&-Paper-Abenteuer: Spieleinstieg für Nebelhafen: Das letzte Licht](./website-docs/public/assets/current/de/ttrpg-current.png)

Unter der Leitung eines KI-Spielleiters untersucht ihr ein altes Schiffsunglück, sucht nach Hinweisen und entscheidet, wie die Geschichte ausgeht. Das Spielpaket liegt dem Repository bei. Sobald du deine eigene Modell-API eingerichtet hast, kannst du loslegen. Das Bild oben zeigt den Einstieg in die spielbare Demo.

**Spielablauf:** Handlung vorschlagen → nach den Regeln auswerten → Antwort der Spielleitung erhalten → Hinweise ansehen → speichern und weiterspielen.

[Anwendung starten und Modelle konfigurieren](#section-334c20e1a48091b9) · [Anleitung für Spielende](./examples/ttrpg/README.md) · [Protokoll der tatsächlichen Produktion und Probespiele](./examples/ttrpg/fog-harbor/production-status.md)

<details>
<summary>So kannst du probespielen und das ist derzeit verfügbar</summary>

- **Spielleitung durch einen KI-Keeper**: allein mit zwei KI-Begleitern spielen oder sich zu mehreren am selben Gerät abwechseln.
- Eigene **2d6-Regeln** mit Ermittlungen, Hinweisen, Figurengeheimnissen und Entscheidungen am Ende, die ihren Preis haben.
- 7 Szenen, 6 Hinweise und 3 Enden. Das Spiel lässt sich pausieren, nach dem Neuladen fortsetzen oder von einem Kontrollpunkt laden.
- Spielpaket, Cover und enthaltene Medien sind bereits im Repository. Es ist kein weiteres Modul nötig.

**Erste Schritte:** Starten Sie den neuesten Stand des Hauptzweigs → „Pen & Paper“ auf der Startseite → weiter unten „Pen-&-Paper-Werke“ → „Ein neues Abenteuer beginnen“. Sie können auf dieser Website auch `/storyforge/play` öffnen. Konfigurieren Sie Ihre eigene Modell-API und wählen Sie Ihre Figur und die Art der Teilnahme, um zu beginnen.

Dieses Werk ist eine lokale Community-Vorschau. Ein öffentlicher Online-Mehrspielermodus ist noch nicht bereitgestellt. Auch beim abwechselnden Spielen am selben Gerät bleiben Geheimnisse gegenüber dessen Besitzer nicht geschützt. Einzelheiten stehen in den [Spielhinweisen](./examples/ttrpg/README.md) und im [Bericht über die tatsächliche Produktion und die Spieltests](./examples/ttrpg/fog-harbor/production-status.md).

</details>

<a id="section-1a0d2bc408a8322a"></a>

### Drei narrative 3D-Spiele · Erlebe sie in einer textbasierten offenen Welt

Starte die Anwendung mit dem neuesten Quellcode aus `main` und öffne **Textbasierte offene Welt → Integrierte Erzählspiele**. Eine API, ein zusätzliches Modell oder eine externe Spiel-Engine ist nicht erforderlich. Auf der Startseite werden keine Karten für diese drei Spiele angezeigt.

| Werk | Inhalt | Lokaler Pfad |
|---|---|---|
| Gezeitenspur: Zwischen zwei Klängen | Ca. 4–5 Minuten; Ermittlungen, Werkzeuge, Öffnen der Schleusentore in der richtigen Reihenfolge, zwei Rettungsrouten und ein Ende | `/storyforge/play/tidemark-echo` |
| Gezeitenspur: Das letzte Licht | Zehn Kapitel Küstenfantasy, eine Haupthandlung mit mindestens 30.000 chinesischen Schriftzeichen, mindestens 500 eigenständige Dialogzeilen und vier Enden | `/storyforge/play/tidemark` |
| Aphel: Dock sieben | Zehn Kapitel Weltraum-Science-Fiction im tiefen All, Rätsel rund um Geräte, Nebenhandlungen und vier Enden; erfüllt ebenfalls den Mindestumfang für ein Langwerk | `/storyforge/play/aphelion` |

Wir empfehlen, mit „Zwischen zwei Klängen“ zu beginnen. Am Computer bewegst du dich mit WASD, den Pfeiltasten oder per Mausklick und interagierst mit E mit Dingen in deiner Nähe. Auf Mobilgeräten verwendest du die Schaltflächen auf dem Bildschirm. In den Einstellungen stehen textbasierte Erkundung, reduzierte Grafik und Leseoptionen zur Verfügung. Beim ersten ausdrücklichen Start werden eine eigenständige Weltversion und eine separate Spielveröffentlichung vorbereitet. Dein Fortschritt wird im aktuellen Browser gespeichert. Neue Reisen und Abzweigungen von Kontrollpunkten erhalten den ursprünglichen Spielstand; mit einer vollständigen Projektsicherung lässt sich der Spielfortschritt wiederherstellen. Für die Installation der npm-Abhängigkeiten ist eine Internetverbindung erforderlich. Sobald alles geladen ist, kannst du die Haupthandlung offline spielen.

Die drei Werke verwenden eingefrorene Skripte, ohne KI-Dialoge mit freier Texteingabe oder Sprachausgabe für Figuren. Das bedeutet nicht, dass sämtliche Funktionen für die allgemeine Spieleproduktion fertiggestellt sind. Ältere Release-Archive erhalten diese Inhalte nicht automatisch. Laden Sie vorzugsweise die [neueste portable Version](https://github.com/yuanbw2025/storyforge/releases/latest) herunter. Sie können auch den neuesten Stand von `main` ausführen.

<a id="section-905473a352159370"></a>
<a id="warum-storyforge"></a>

## Warum StoryForge?

- **Lange Erzählungen haben ein nachvollziehbares Gedächtnis.** Originaltext, Fakten, Zusammenfassungen und Suche bei Bedarf helfen dabei, frühe Andeutungen wiederzufinden. Die Nachbereitung am Kapitelende sorgt dafür, dass bestätigte Änderungen in die weitere Arbeit einfließen. [Mehr über lange Erzählungen](#section-6c687a867b51f1f4)
- **Jede Werkart hat ihren eigenen Produktionsablauf.** Kurze Erzählungen werden auf Länge und Endfassung geprüft, bei Drehbüchern bleibt die Grundlage der Adaption erhalten, und bei Comics werden Panels, Bilder und Lettering getrennt verwaltet. [Eigenständige Kreativprodukte kennenlernen](#section-0fdaff4e29d42c06)
- **Du behältst die Kontrolle über die KI-Generierung.** Im formalen Schreibprozess entstehen zunächst Vorschläge, die erst nach Bestätigung durch den Autor in das Werk übernommen werden. Harness bietet Versionsschutz, Ausführungsnachweise und Wiederherstellungsmechanismen. [Architektur und Testnachweise ansehen](#section-28fbf09dfe7c9c53)

**Auf dieser Seite:** [Schnellstart](#section-334c20e1a48091b9) · [Produkt auswählen](#section-e66f1d8f253abd43) · [Das erste eigene Projekt](#section-8672f5bebf7c9963) · [Lange Erzählung und Knoten](#section-6c687a867b51f1f4) · [Kurze Drehbücher und Comics](#section-0fdaff4e29d42c06) · [Welten und interaktive Erlebnisse](#section-584ea2621d0d15bb) · [Harness](#section-28fbf09dfe7c9c53) · [Modelle und Kosten](#section-b3344a94fa0a17e0) · [Datensicherung und Datenschutz](#section-b6e483e47b929ed0) · [Austausch und Support](#section-b87573b8d1fb68c0)

<a id="section-334c20e1a48091b9"></a>
<a id="schnellstart"></a>
<a id="quick-start"></a>

## Schnelleinstieg

> **Versionshinweis**: Dieser Artikel wurde mit dem Stand des Branches main vom 13.10.2026 abgeglichen. Die vorhandenen Screenshots zeigen weiterhin die blaugrüne Oberfläche vom 15.09.2026. Für lange und kurze Erzählungen, Drehbücher, Comics, Medien für animierte Comicserien und die Welt-Engine gibt es inzwischen reguläre Einstiegspunkte. Textabenteuer und offene Textwelten befinden sich noch in Entwicklung. Für Online-Dienste und produktspezifische Funktionen gelten die Angaben auf den jeweiligen Seiten. Ältere Releases sind feste Versionen und enthalten nicht alle später zum Hauptbranch hinzugefügten Funktionen. Die Online-Version kann durch zeitversetzte Bereitstellung hinterherhinken. Um die hier beschriebenen neuen Funktionen auszuprobieren, empfiehlt sich der aktuelle Quellcode des Hauptbranches.

<a id="section-0526f026473214d6"></a>

### Das Projekt auf der offiziellen Website ausprobieren

[Demo auf der offiziellen Website öffnen](https://storyforge-lab.com/storyforge/): Sieh dir die echte Produktoberfläche, die integrierten Werke und die Beispielkopien an und probiere die manuelle Bearbeitung aus. API-Konfiguration, KI-Generierung und externe Dienste sind deaktiviert. Demodaten werden in einem separaten Bereich des aktuellen Browsers gespeichert und nicht hochgeladen. Die Demo greift nicht auf Manuskripte oder Schlüssel der lokalen Version zu. Nutze für deine eigenen Schreibprojekte die unten verlinkte Vollversion und erstelle selbst Sicherungskopien.

Mit `npm run build:showcase` können Entwickler ein eigenständiges statisches Demopaket in `dist-showcase/` erzeugen und unter `/storyforge/` bereitstellen. Es nutzt dieselben Seiten und dieselbe Domänenlogik wie der reguläre Build mit `npm run build`, aber eine separate Datenbank und ein eigenes Speicherpräfix. Ersetzen Sie den Demo-Build für die offizielle Website nicht durch den regulären Build. Für die Bereitstellung müssen außerdem schreibgeschützte statische Routen und eine CSP konfiguriert werden; siehe `docs/WEBSITE-EXPERIENCE.md` im Repository platform.

<a id="section-8f2fd22ffd6cf2de"></a>

### Online öffnen

Besuche **[StoryForge online](https://yuanbw.vercel.app/storyforge/)**. Im aktuellen Quellcode ist die neue blaugrüne Oberfläche der offizielle Einstieg. In jedem Produkt werden Werke auf der jeweils eigenen Seite erstellt und verwaltet. Unter „Beispielwerke“ auf der Startseite kannst du vorhandene Werke lesen und ausprobieren. Textabenteuer und textbasierte offene Welten sind weiterhin als in Entwicklung und nicht offiziell freigegeben gekennzeichnet.

Für die grundlegenden lokalen Schreibfunktionen brauchst du kein StoryForge-Konto. Um Inhalte mit KI zu erzeugen, musst du einen Modelldienst einrichten. Beim Einstieg kannst du zunächst ein Werk von Hand anlegen und dessen Hintergrund ausarbeiten, bevor du KI einbindest.

Falls die Online-Oberfläche von der hier beschriebenen abweicht oder der Browser den ursprungsübergreifenden Zugriff auf die Modellschnittstelle einschränkt, verwende die unten beschriebene lokale Methode. Website und lokale Adresse haben getrennte Browserdaten. Exportiere vor dem Wechsel eine Sicherung.

<a id="section-3929f5867ab6844b"></a>

### Lokal ausführen

Empfohlen werden **Node.js 24** (wie in der CI) und npm. Die Anwendung lässt sich unter Windows, macOS und Linux aus dem Quellcode ausführen.

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

Verwenden Sie unter Windows Git for Windows und wählen Sie einen kürzeren Verzeichnispfad. Der obige Klonbefehl aktiviert lange Pfade für dieses Repository vor dem Checkout. Wenn `Filename too long` oder ein schwerwiegender Checkout-Fehler auftritt, brechen Sie ab und führen Sie npm nicht aus. Behalten Sie das unvollständige Verzeichnis samt lokalen Änderungen bei und klonen Sie das Repository in ein neues Verzeichnis, damit keine Dateien überschrieben werden. `npm run dev` startet Vite jetzt nicht mehr, wenn wichtige Quelldateien oder Konfigurationen fehlen. Diese Prüfung garantiert nicht, dass alle Dateien vollständig sind. Siehe [Dokumentation zur Konfiguration von Git clone](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue).

Öffne die im Terminal angezeigte Adresse. Der Anwendungspfad lautet `/storyforge/`. Die Standardkonfiguration verwendet `http://localhost:1111/storyforge/`. Falls der Start fehlschlägt, prüfe zuerst die Fehlermeldungen im Terminal. Lass das Terminal während der Nutzung weiterlaufen und drücke zum Beenden `Ctrl+C`.

**Du möchtest keine Entwicklungsumgebung installieren?** Öffne die [Downloadseite der neuesten Version](https://github.com/yuanbw2025/storyforge/releases/latest), wähle die neueste portable ZIP-Datei für deinen Computer, entpacke den gesamten Ordner und starte `Start-StoryForge`. Das Paket enthält die aktuelle Oberfläche, die integrierten Medien und Node.js. Du musst keine npm-Abhängigkeiten installieren. Doppelklicke unter Windows auf `.cmd`, auf dem Mac auf `.command`; führe unter Linux `.sh` aus. Eine ausführliche Anleitung findest du im [Installationsleitfaden](https://docs.storyforge-lab.com/de/getting-started/install). Für das Erstellen mit KI musst du den Modelldienst selbst konfigurieren. Vorschauprodukte behalten ihre Vorschaukennzeichnung.

Auch ohne Git können Sie [den neuesten Quellcode von main als ZIP-Datei herunterladen](https://github.com/yuanbw2025/storyforge/archive/refs/heads/main.zip). Entpacken Sie die Datei und führen Sie im Projektverzeichnis `npm ci` und `npm run dev` aus.

Unter [Neueste Version und Downloads](https://github.com/yuanbw2025/storyforge/releases/latest) findest du das aktuelle portable Paket; unter [Alle früheren Versionen](https://github.com/yuanbw2025/storyforge/releases) bleiben ältere Versionen verfügbar. **Die ZIP-Datei „Source code“ enthält weiterhin den Quellcode und erfordert die obigen Befehle. Verwechsle sie nicht mit der portablen ZIP-Datei.**

<a id="section-c296531927f707a2"></a>

### Codex oder eine IDE mit StoryForge verbinden

StoryForge MCP richtet sich an die Erstellung von Projekten. In der **Einstellungen → StoryForge MCP** der Quellcode-Entwicklungsversion, der Desktop-Installation oder der tragbaren Version wird eine lokale Client-Lizenz erteilt. Aus den allgemeinen Einstellungen können Sie die Liste der Werke durchsuchen, einen Arbeitsbereich erstellen oder eine Sicherung importieren. Um den Textinhalt zu lesen oder auf ein bestehendes Projekt zu handeln, ist eine Lizenz im Arbeitsbereich erforderlich.

Die MCP-Arbeitsbibliothek ermöglicht es dem Autor, seine eigenen langen Geschichten, kurzen Geschichten, Adaptationen, Manga-Dramen, autonome Welten, Rollenspiele, Charakter-Interaktionen, AI-Städte und AVG-Projekte zu finden. Das allgemeine Erstellungswerkzeug `storyforge_workspace_create` unterstützt die Erstellung von langen Geschichten, kurzen Geschichten, autonomen Welten, Rollenspielen, Charakter-Interaktionen, AI-Städten und AVG-Projekten. Textabenteuer und textbasierte offene Welten nutzen die ursprünglichen Erstellungseingänge und ihre jeweiligen Quellen. Die integrierten fertigen Produkte sowie die spezifischen Funktionen liegen außerhalb des Lizenzumfangs.

Beim **Verbinden mit dem aktuellen Projekt** müssen autorisierte Browser-Tab- oder Desktop-Fenster aufgepflegt werden. Bestätigen Sie mit `storyforge_workspace_get` die Identität des Projekts, der Welt und der Arbeit, und verwenden Sie dann `storyforge_workspace_section_list`, um die Seiten im Arbeitsbereich zu überprüfen, die zugänglich sind. Nach dem Wechsel der Arbeit muss erneut die Autorisierung erfolgen. Die äußere Erscheinung, die Modellkonfiguration, die Prompte, die Arbeitsabläufe, die Werkstätten, die Cloud-Sicherung und das Konto verfügen jeweils über separate Berechtigungen. Die lokale Berechtigung für die äußere Erscheinung ermöglicht das Lesen und die Wiederherstellung der Präferenzen für die Größen von langen Eingabefeldern. Die Berechtigung für den Speicherbereich der Erinnerung muss separat erteilt werden. Nutzen Sie `storyforge_device_memory_workspace_get`, um den Status und die Änderungen abzurufen, und fordern Sie dann `storyforge_device_memory_workspace_set` an. Diese Einstellung wirkt auf alle Projekte auf dem Gerät ein, bei dem Wechseln werden die Verzeichnisse nicht gelesen oder geschrieben. Schritte, die das Anmelden, die Schlüssel, die Datei-Auswahl und die Bestätigung des Autors betreffen, werden innerhalb der Anwendung abgewickelt.

**Verwenden Sie die Prompt-Bibliothek.** Unter der lokalen Prompt-Lizenz können Sie über `storyforge_device_prompt_genres` Themenpakete und Änderungen anzeigen und mit `storyforge_device_prompt_library_change` ein Themenpaket wechseln oder massenhaft importieren. Mit `storyforge_device_prompt_export_all` können Sie die vollständige Vorlagenbibliothek oder den Workflowspeicher exportieren. Große Dateien können die noch nicht freigegebenen Exportanhänge innerhalb derselben Verbindung dem Importvorgang übergeben. Importe erzeugen eine persönliche Kopie; Vorlagen werden standardmäßig nicht aktiviert.

**Aufforderung zur Testumgebung.** Verwenden Sie zuerst `storyforge_device_workflow_list`, um die Workflow-Nummer und die Revision zu erhalten, bevor Sie die Berechtigung für die Operation des langen oder autonomen Weltmodells erteilen. `storyforge_node_workflow_experiment` wird jedes Mal eine Schrittweise Aktion durchführen; der Autor muss den Test in dem ursprünglichen Fenster aktivieren und die Eingabedaten des Modells überprüfen. Mit `previousAttachmentId` können Sie fortfahren, ändern, überspringen oder erneuern; Änderungen an vorherigen Knoten führen dazu, dass die nachfolgenden Entwürfe ungültig werden. Speichern Sie die benötigten Inhalte vor Ablauf des Anhangs. Der Test wird keine Änderungen an der Arbeit vornehmen.

**Interaktive Werke erstellen** erfolgt nach der Prüfung der gespeicherten Konzepte und der Version sowie der Lizenzbedingungen der gewählten Welt. Als Beispiel für ein Rollenspiel: Nutzen Sie zunächst `storyforge_ttrpg_authoring_get`, um die aktuelle Revision zu lesen, beantragen Sie den Zugriff oder die Änderung des Konzepts, wählen Sie dann die gefrorene Welt, überprüfen den Startpunkt und die Dokumentation, vorab die Vorschau des Erstellungsplans zu betrachten und diesen zu speichern. Vorschläge für Szenarien und offene Designs verwenden jeweils eigene Prozesse für Vorschläge und Bestätigungen. Die Aktivierung des Arbeitsbereichs, die Genehmigung einer bestimmten Erstellung, die Ausführung und die Veröffentlichung werden jeweils separat behandelt. Die Aktivierung eines Schalters sendet automatisch keine Modellanfragen.

**Die Einreichung eigener Werke an die Gemeinschaft** erfordert, dass die aktuelle Umgebung den Zugriff „Gemeinschaft und Veröffentlichung“ bietet. Wählen Sie im Bereich „Schöpfer-Einreichung“ das lokale Werk aus und authorisieren Sie die aktuelle Seite. `storyforge_community_creator_status` listet die offiziellen Versionen der selbst erstellten Werke sowie die mit dem Account übereinstimmenden Anträge auf. `storyforge_community_creator_preview` führt eine lokale Prüfung des Verteilungspakets durch. Der zurückgegebene Paket-Hash wird zur Antragstellung mit `storyforge_community_creator_submit` verwendet; bei Änderungen müssen zusätzlich die ID des zurückgegebenen Antrags und die Aktualisierungszeit übermittelt werden. Der Autor kann den Antrag erst dann einreichen, nachdem er den Verkaufspreis, die Lizenz, die Medienressourcen und die Rechte geprüft hat. Bei Rücknahme wird `storyforge_community_creator_withdraw` verwendet und erneut bestätigt. Ohne konfigurierte Dienste und Authentifizierungsinformationen kann nur lokal gesehen und geprüft werden. Änderungen des Werks, des Dienstes, der Authentifizierung oder ein Verlassen der Einreichungsseite führen zur Abmeldung. Bei Verbindungsaufbruch sollte zunächst der ursprüngliche Vorgang wiederhergestellt werden, um eine doppelte Einreichung zu vermeiden.

**Inhaltliche Prüfung der Kapitelübersicht** Holen Sie die Rollen-ID und die Version über `storyforge_work_outline_list`. Nutzen Sie `storyforge_work_outline_review` mit `diagnose`, um den Bericht abzurufen, und verwenden dann `rewrite`, um die Anlage und die Problem-ID des Berichts zu spezifizieren. Der Autor kann über `apply` nur die ausgewählten Änderungen annehmen. Jeder Schritt muss separat bestätigt werden. Halten Sie die Anlage des vorherigen Schritts im ursprünglichen Verbindungssystem bis zum Abschluss des nächsten Schritts. Sobald Sie das Berechtigungsfenster verlassen oder die Anlage freigeben, kann der ursprüngliche Vorschlag nicht mehr verwendet werden. Bei der Zusammenfassung nach dem Kapitel: Falls nur die Auswahl speichern soll, verwenden Sie `storyforge_work_chapter_organization_selection_save`; bei der Deaktivierung der Auswahl wird der offizielle Akzeptanzschritt separat bestätigt.

**Beim Prüfen der Gesprächsbasis für die Rolle-Interaktionen wird** `storyforge_chat_author_build_get` verwendet, um die Bearbeitungs- und Versionsnummer sowie die gespeicherten `brief`-Identifikatoren zu erhalten. Die drei Felder aus `productionId`, `expectedStateRevision` und `brief` sowie das neue `requestKey` werden an `storyforge_chat_author_consultation_evidence_read` übermittelt. Nach Bestätigung durch den Autor wird die Anlage mit den übernommenen Feldern, den Gründen und den Zitaten aus dem Vorschlag bereitgestellt. `total` ist die Anzahl der gefrorenen Einträge, `available` die Anzahl der wiederherstellbaren Einträge. Verlorengegangene Originaltexte werden nicht neu generiert.

**Prüfung der Dialogaufzeichnungen einer Figur** erfolgt durch die Anwendung von `storyforge_chat_player_narrative_context_list`, um die historischen Aufrufe des Archivs aufzulisten. Mit `storyforge_chat_player_run_progress` wird der Zustand der Phase gelesen, oder mit `storyforge_chat_player_narrative_context_read` wird der Inhalt, der zu der Zeit vom Spieler sichtbar war, angefordert. Historische Aufzeichnungen, die nicht überprüfbar sind, werden nicht durch den aktuellen Zustand ersetzt.

**Beim Bearbeiten der historischen Nachrichten eines selbst erstellten Charakters werden von** `storyforge_chat_player_history` die Nummern der sichtbaren Nachrichten abgerufen. Danach wird mit `storyforge_chat_player_message_plan` die Auswirkungen überprüft, bevor der ursprüngliche Archivzustand und `planHash` an `storyforge_chat_player_message_change` übermittelt werden. Nur Nachrichten, die lediglich Dialogreferenzen ändern, werden ausgeschlossen. Die Umsetzung, Fortsetzung und historische Kandidatenauswahl erzeugen jeweils neue Zweige. Nach der Lesung der neuen Zweige mit `pending` wird der Entwurf mit `storyforge_chat_player_edit_apply` verarbeitet. Bei der Umsetzung des Charakters werden Kandidatenvorschläge generiert und überprüft; mit `storyforge_chat_player_edit_run_get` wird der ursprüngliche Lauf geprüft, `storyforge_chat_player_edit_run_read` liest die sichtbaren Ausdrücke, und `storyforge_chat_player_edit_run_decide` bestätigt, den Vorschlag annimmt, abbricht oder den ursprünglichen Prüfungsstand wiederherstellt. Die Nachrichten des ursprünglichen Zweiges werden beibehalten.

**Beim Abrufen des Fortschritts der textbasierten Open-World-Entwicklung übergeben Sie** `productionId` und `buildId` an `storyforge_open_world_creator_tracks`, um die Aufgaben, Produkte, Blockaden und Verbrauch der drei Entwicklungslinien zu überprüfen. Falls eine detaillierte Ausgabe erforderlich ist, fügen Sie die zurückgegebenen `reportHash` hinzu und rufen eine neue `requestKey`-Aufruf von `storyforge_open_world_creator_tracks_read` ab. Nach einem Änderung des Status sollte der Zusammenfassungsnachweis erneut abgerufen werden.

**Beim Wiederherstellen der Text-Open-World-Edit-Protokolle** gibt `storyforge_open_world_creator_edit_target` `relatedRuns` zurück. Benutzen Sie `exactTarget`, um die aktuelle Einträge von anderen Zielen in der Gruppe zu unterscheiden, und prüfen Sie dann den Lauf-IDs den Status der Kandidaten oder der Unterbrechung. Die Abfrage selbst führt keine Wiederherstellung oder Neuausführung des Antrags aus. Projekte, die ursprünglich aus Romanen stammen, können den ursprünglichen Entwicklungsplan, Aufgabenbelege und Entwicklungsprotokolle lesen. Nutzen Sie `storyforge_product_runtime_list`, um eine historische Archiv-ID zu erhalten, und beantragen Sie dann über `storyforge_open_world_player_archive_read` den ursprünglichen Ereignis- und Checkpoint-Status. Die Neuanfang der Entwicklung erfordert immer zunächst die Sperre der Welt.

**Prüfung von selbst erstellten, offenen Welten-Bildern** erfolgt zunächst mit `storyforge_open_world_creator_media_workspace`, um die Position zu bestimmen. Nach Aufruf von `storyforge_open_world_creator_media_stage` wählt der Autor das Originalbild auf dem lokalen Gerät aus, prüft die Position und bestätigt die Importierung. Der Client bereitet die gesamte Gruppe zur Ersatzinstallation mit der Operation ID und dem Inhaltshash vor. Der Import des Originalbildes, die Genehmigung zur Ersatzinstallation und die einzelne Bildprüfung erfolgen jeweils unabhängig. Die einzelne Bildprüfung muss schrittweise innerhalb des aktuellen Genehmigungsfensters das Originalbild öffnen und vom Autor bestätigen werden.

**Nach der Importierung eines selbst erstellten, offenen Welten-Systems** wird der entsprechende Arbeitsbereich erneut autorisiert. Nutzen Sie `storyforge_product_production_list` und `storyforge_product_production_get`, um den derzeitigen Erstellungsprozess und die Versionsinformationen zu identifizieren. Mit `storyforge_product_production_progress` wird der Prüzustand überprüft. Falls `importedProofRecoveryRequired` wahr ist, ziehen Sie aus der Erstellungsprotokoll die Information `stateRevision` und übergeben Sie diese als `expectedStateRevision` an `storyforge_product_production_control`. Die Aktion wird mit der Option `revalidate-import` gewählt. Nach Bestätigung durch den Autor erfolgt eine lokale Prüfung, danach wird der Fortschritt abgerufen. Falls eine Meldung über unverrechnete Mengen oder unbestätigte Ergebnisse erscheint, gehen Sie zunächst zu dem ursprünglichen Projekt, um die Aufgabenmengen zu überprüfen; eine Wiederholung der Erstellungsaufgabe ist ausdrücklich verboten.

**Beim Prüfen der Freigabelinien prüfen Sie zuerst** `storyforge_open_world_creator_quality`. Mit dem zurückgegebenen `snapshotHash` beantragen Sie `storyforge_open_world_creator_quality_read`, prüfen dann den Bericht auf `blockers`, wobei die Bild- und Erlebnisbewertung von der Person selbst durchgeführt werden muss. Nach Erreichen der Voraussetzungen erhalten Sie mit `storyforge_open_world_creator_release_preview` den Freigabelauftrag, den Laufpaket- und Qualitätsbestätigungshash. Bei Aufruf von `storyforge_open_world_creator_publish` muss der Autor im aktuellen Fenster weiterhin die Rechte, die Version und die Qualität, die Unveränderbarkeit der Version sowie die sofortige Freigabe bestätigen.

**Die Vorschau des selbst erstellten, offenen Welten-Systems** wird mit `storyforge_open_world_player_model_apply` überprüft, wobei der Autor eine konkrete Option aus den vorherigen Vorschlägen bestätigen muss. Die Bestätigung in der Antwort wird durch `resultingSequence` und `resultingStateHash` dargestellt. Folgende Ereignisse können danach weiterhin im Archiv vorangeschritten werden. `observedSaveHead` ist die Archivversion, die beim Erstellen der Antwort gelesen wurde. Vor der Fortsetzung der Aktion muss mit `storyforge_open_world_player_view` die neueste Version abgerufen werden.

**Beim Bearbeiten der ursprünglichen Version des AVG-Entwurfs verwenden Sie die Erstellung des Identifikators**, um `storyforge_avg_revision_get` aufzurufen, und danach den erhalteten `expectedRevision`, um `storyforge_avg_revision_read` anzufordern. Fügen Sie die zu bearbeitenden Einträge aus der beigefügten Datei `fields` in den Bereich `storyforge_avg_revision_save` unter `change` ein. Jeder übergebene Array wird vollständig ersetzt. Nach dem Speichern wird `get` erneut aufgerufen, um Versions- und Strukturprüfung durchzuführen. `draftRevision` kann zur Importierung der Medienressourcen dieses Werkes verwendet werden. Mit der neuesten Bearbeitungsversion wird `storyforge_avg_revision_prepare` aufgerufen, um den Vorschlag abzugeben. Der Autor bestätigt separat `storyforge_product_production_authorize` und `storyforge_product_production_run`, danach wird die neue Version über die native Aufgabe generiert, ohne Modelle oder Medienlieferanten zu nutzen. Alte Versionen und Archive werden weiterhin erhalten.

**Prüfung der visuellen Quellen von AVG** erfolgt, wenn die Version des Bildarbeitsplatzes aktiviert ist, und hiermit kann über `storyforge_avg_authoring_reference_list` die verwendeten Bilder abgefragt werden. Der Autor überprüft und bestätigt die Bilder, danach liefert `storyforge_avg_authoring_reference_read` die Originalbilder und deren Quellen zurück. Der professionelle visuelle Arbeitsplatz ermöglicht über `storyforge_avg_authoring_visual_history_read` den Zugriff auf die ursprünglichen Konzepte oder Originalbilder, über `storyforge_avg_authoring_visual_plan_change` kann das Bildmodell für noch nicht begonnene Konzepte angepasst werden, oder über die vollständigen Listen `selection` oder `reuseSource` können die zu übernehmenden Elemente spezifiziert werden. Historische Genehmigungen werden nicht automatisch in aktuelle Genehmigungen umgewandelt.

**Bereits übernommene Szenenbilder aus der professionellen AVG-Inszenierung beibehalten.** Lesen Sie mit `storyforge_product_production_get` die Build-Revision und `previewHash` aus. Rufen Sie anschließend mit `storyforge_avg_authoring_get` den Wert `expectedRevision` ab. Bei einem gestoppten Build ohne eingefrorene Vorschau übergeben Sie den zurückgegebenen Wert `previewHash: null`. Nach der Prüfung durch den Autor behält `storyforge_avg_authoring_visual_retain` die Bildherkunft bei und erstellt einen Produktionsauftrag ohne Generierungsaufrufe. Der Produktionsstart erfordert eine eigene Freigabe.

**AVG-Treffen-Dokumentation** verwenden Sie `storyforge_avg_authoring_consult_get`, um Aufzeichnungen und die aktuelle Version anzuzeigen. Fragen, Teilen der Treffen-Originaltexte oder -Antworten, Speichern von Kandidaten und Archivierung werden jeweils über die entsprechenden Vorgänge `generate`, `read`, `adopt` und `archive` aufgerufen. Bei Verlust der Bestätigung wird zunächst über die ursprüngliche Operation ID abgefragt. Bei aktivierten Bildgenerierungsfunktionen kann über `storyforge_avg_authoring_image_draft` die Anforderung, der Entwurf oder ein Familienkonzept für eine Figur gespeichert werden. Rechte und Erklärungen für die Außendistribution der Figur-Standardbilder sowie für die Verwendung von Varianten werden vom Autor im Fenster eingegeben. Das Speichern eines Entwurfs sendet keine Bildanfrage.

**Beim Erstellen des Originalentwurfs für eine selbstorganisierte Spielrunde** verbinden Sie sich mit der tatsächlichen Spielrunde oder dem Weltarbeitsbereich, der diese Runde erstellt. Verwenden Sie `storyforge_product_production_get`, um die Erstellung und die Runden zu überprüfen. Der ursprüngliche Antwortinhalt wird ab `storyforge_ttrpg_production_original_options` wiederhergestellt. Für pausierte, noch nicht veröffentlichte Runden verwenden Sie `storyforge_ttrpg_production_revision_options` zur Auswahl, beantragen Sie den Zugriff auf `revision_source`, überprüfen Sie die Auswirkungen und Zusammenfassung von `revision_preview` und bestätigen Sie schließlich den Inhalt über `revision_apply` durch den Autor. Nur eine Runde, die in einem gefrorenen Weltarbeitsbereich ist, erhält die Berechtigung zur Erstellung eines anderen Werkes.

**Diagnose für Open-Running-Hosts** Liste die Testaufzeichnungen für eigene Treffen mit `storyforge_ttrpg_production_diagnostics` und der Erstellung-ID, und übergebe die Archiv-ID, um die Diagnoseversion abzurufen. Mit `storyforge_ttrpg_production_diagnostics_read` kann ein Export der Diagnose-JSON oder ein Entwurf für Änderungsanträge angefordert werden. Nur mit dem Sitz des Hosts oder der Installationskopie kann die Autor-Diagnose nicht gelesen werden, und der Export wird für Treffen nicht vorangetrieben.

**Offene Rollenspiele** erfordern, dass zuerst ein Testnutzungsmodus auf dem eigenen Gerät aktiviert wird. Der Autor kann dies auf seinem Gerät über die Einstellungen für Erscheinung, Lesen und Testnutzungsparameter bestätigen und dann eine Arbeitszone erstellen, wobei `tabletopFormat: "open"` verwendet wird. Innerhalb eigener Spielrunden kann zunächst mit `storyforge_ttrpg_open_table_catalog` die tatsächlichen Sitzplätze und Versionen abgerufen werden. Nach der Auswahl des eigenen Sitzplatzes kann mit `storyforge_ttrpg_open_desk_read` ein Antrag auf die Ansicht des ursprünglichen Panels gestellt werden; mit `storyforge_ttrpg_open_desk_change` kann ein Request für die Aufzeichnung von Erinnerungen, Beratungen, Teilen von Hinweisen, Bestätigung von Fakten oder schrittweise Erstellung von physischen Objekten eingereicht werden. Exporte von Welt-Patches erzeugen ausschließlich Dateien, die zur Prüfung bereitgestellt werden. Produkte, die bereits mit der Software installiert wurden, werden diesen Prozess nicht durchlaufen.

Beim Einsatz von `storyforge_ttrpg_open_model_desk` wird der letzte gelesene `reviewHash` zurückgegeben. Bei der Prüfung der historischen Kandidaten muss bei beiden Aktionen der gleiche `nativeRequestKey` angegeben werden. Die Anfrage eines neuen Kandidaten, die Wiederherstellung der ursprünglichen Antwort und die Bestätigung durch den Autor sind unabhängig voneinander. Falls das Ergebnis unbekannt ist, wird zunächst die ursprüngliche Antwort abgefragt; eine Wiederholung der Anfrage ist nicht erlaubt. `storyforge_ttrpg_open_audio` wird die lokale Wiedergabe und die von dem Autor gewählte Datei verwenden. Nach der Vorbereitung der Tonspuren oder der Lesart wird im ursprünglichen Genehmigungsfenster der Empfänger geprüft, danach wird mit dem zurückgegebenen temporären Zertifikat bestätigt. Die Wiedergabe des Audios bleibt lokal, der Client erhält nur die Bestätigungsergebnisse und die autorisierten Aufzeichnungen.

**Datenbank und Karte** verwenden jeweils ihre eigenen Rechte. Die Quellen und Versionsnummern werden über `storyforge_work_retrieval_status` überprüft. Nach der Einbindung von Fakten und der Akzeptierung der Szenarien werden die Fakten den Autoren weiterhin zur Bestätigung überlassen. Die Erzählungsmerkmale werden an der Entwicklungs-Vorab-Eingabe übernommen. Native Karten können direkt generiert werden; die erforderliche lokale Verbindung für die Bildverbesserung kann über die Modell-Einstellungen unter `atlas-image` ausgewählt werden. Diese Auswahl erzeugt keine Bilder und sendet keine Authentifizierungsdaten.

Suchen Sie lokale Projekte nach Titel, Beschreibung oder der unter „Meine Welten“ angezeigten Weltnummer. Rufen Sie `storyforge_library_open` mit `destination: "versions"` auf, um nach Freigabe durch den Autor die Versionsseite in der Anwendung zu öffnen.

Beim Wiederherstellen einer vollständigen Sicherung wird die Identität des Arbeitsbereichs und die aktuelle Arbeit überprüft. Andere Werke und Dokumente des Autors werden mit der Sicherung beibehalten. Der integrierte fertige Arbeitsbereich kann nicht über Importeigenschaften erworben werden.

Beim Import mehrerer vollständiger JSON-Sicherungen aus dem gleichen Verzeichnis wird der Import-Zugriff (`storyforge_project_import_backup_folder`) verwendet. Der Autor wählt im StoryForge einen Verzeichnispfad aus und markiert die Dateien; jede bestätigte Sicherung wird in einen separaten Arbeitsbereich zurückgegeben. Falls der Import unterbrochen wird, wird der `recoverOperationId`, der zurückgegeben wurde, an eine neue Anfrage weitergegeben, wobei der Autor erneut den Verzeichnispfad wählt und die übrigen Dateien bestätigt, die übereinstimmen.

Beim direkten Erstellen eines Drehbuchs oder Comics aus dem Original verwenden Sie die Berechtigung für einen neuen Arbeitsbereich mit `storyforge_workspace_create_adaptation_from_original`. Der Client kann den ursprünglichen Text bereitstellen oder der Autor wählt innerhalb von StoryForge TXT, Markdown, DOCX oder PDF. Nach der Überprüfung des ursprünglichen Textes und des Zielformats speichert der Autor den Quellroman und die adaptierte Version getrennt. Falls das Original bereits gespeichert ist und die Adaptierung unterbrochen wurde, können Sie mit dem `resumeOperationId`-Code eine erneute Bestätigung des Autors einleiten, um die Adaptierung fortzusetzen. Falls das Original später geändert wird, müssen Sie im Original-Arbeitsbereich erneut die Quelle der Adaptierung überprüfen und bestätigen.

- **Codex** Wählen Sie **Codex-Konfiguration kopieren** und fügen Sie sie in Ihre Codex-Benutzereinstellungen ein.
- **VS Code** Wählen Sie **VS Code-Konfiguration kopieren** und öffnen Sie in der Befehlspalette **MCP: Open User Configuration**. In eine vorhandene Konfiguration können Sie den Eintrag `storyforge` übernehmen.
- Wählen Sie für **Copilot Global in VS Code** die Option **Copilot Global-Konfiguration kopieren**. Fügen Sie `mcpServers.storyforge` in Ihre persönliche Copilot-Datei `mcp-config.json` ein. Der Standardordner ist `~/.copilot/`. [Konfiguration von VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)
- **Andere MCP-Clients** Wählen Sie **MCP-JSON kopieren**. Tragen Sie den stdio-Befehl im Format der Benutzereinstellungen Ihres Clients ein.

Konfigurieren Sie die lokale Authentifizierungsinformationen und legen Sie diese ausschließlich in den Benutzereinstellungen des Clients ab. Halten Sie das Authorisierungsfenster geöffnet und online, das Verbindung ist zeitlos. Sobald das Authorisierungsfenster geschlossen wird, die Verbindung aufgehoben oder ein anderes Konto gewählt wird, ist ein erneutes Authorisieren erforderlich. GitHubs Source code ZIP und Git clone verwenden die gleichen `npm ci`- und `npm run dev`-Eingänge.

Falls nach dem Absenden keine Vorgangs-ID ankommt, übergeben Sie an `storyforge_operation_find` den vollständigen ursprünglichen Werkzeugnamen (`toolName`) und den ursprünglichen Anfrageschlüssel (`originalRequestKey`). So finden Sie den bestehenden Vorgang im selben Berechtigungsbereich. Nach einem Workshop-Update erhalten Sie den früheren Beleg über den alten Werkzeugnamen.

In einer character-basierten Planung kann der Client derzeitige Vorschläge und Änderungen eines Werkes auflisten, den Originaltext anfordern, die Rolle der Figur bearbeiten oder eine neue Version kopieren. Der Client kann außerdem eine Anfrage stellen, um eine Kandidat für ein Kapitel von der Anwendung generieren zu lassen, wobei jeweils der ursprüngliche Antwort, die Änderung und die Akzeptierung des Modells abgerufen werden können. Wenn ein Vorschlag akzeptiert wurde und in die Gliederung eingefügt wird, kann der Autor in StoryForge die ausgewählte Kapitelübersicht überprüfen, wobei der Client den tatsächlichen, gespeicherten Kapitelinhalt über die ursprüngliche Operation ID wiederherstellen kann.

In langen oder autonomen Welten im „Geschichtsstrang → dynamischer Fortschritt und Zusammenwirkung“, kann der Client über `storyforge_work_storyline_progress_source` bereits geschriebene Kapitel auswählen und eine Anwendung zur Generierung von Kandidaten beantragen, die dann vom Autor bestätigt, betrachtet, überprüft, übernommen oder abgelehnt wird. Mit `storyforge_story_arc_read` kann der Client den offiziellen Fortschritt, die Zusammenwirkungen sowie die gespeicherten Texte als Beweise erneut abrufen.

Die Analyse von Charakterveränderungen folgt dem dreistufigen Aktualisierungsplan des Systems. Die Anwendung bestimmt die Schutzlinie gemäß dem tatsächlich geschriebenen Fortschritt. Der Autor kann aus der ersten Stufe eine zu bearbeitende, noch nicht geschriebene Kapitelstruktur auswählen. Nach der offiziellen Schreibpause kann der Client die ursprüngliche, aktuelle Revision abrufen und die bereits gespeicherten Auswahl bestätigen.

Die Extraktion von Charakterbeziehungen erfolgt mit der native Modellaufgabe des aktuellen Arbeitsbereichs. In multiversen Arbeitsbereichen wird zunächst eine Gruppierung festgelegt, danach kann der Autor die Kandidaten überprüfen, annehmen oder ablehnen. Bei Unterbrechung der Beziehungsübertragung wird der Client die ursprüngliche Operation ID verwenden, um die bestätigten Auswahl zu fortsetzen. Der Autor kann zudem den aktuellen Gruppierungsbeziehungsdiagramm mit den ursprünglichen Knoten, Verbindungen und Legenden teilen.

Die Erstellung neuer Charaktere nutzt die ursprünglichen Prompt- und Dimensionseinstellungen von StoryForge. Der Autor kann zunächst die Kandidaten bearbeiten und danach bestätigen, um den neuen Charakter der gewählten Weltgruppe hinzuzufügen. Bei der gerichteten Vollendung kann eine Dimension aus dem Archiv bestehender Charakterprofile ausgewählt werden, und es kann bestimmt werden, ob die bereits geschriebenen Handlungsabschnitte berücksichtigt werden. Nach Bestätigung werden die überprüften Felder an den Charakter angelegt.

Die Konsistenzprüfung des Haupttextes nutzt das Fast Guard und das Deep Audit des Kapitel-Editors. Der Autor kann die ursprünglichen Berichte mit überprüften Zitaten sowie die ursprünglichen Modelldaten abrufen. Falls der Speicherprozess unterbrochen wird, kann der Autor vom ursprünglichen Checkpoint fortgesetzt werden. Nach Änderungen des Haupttextes kann der Autor den historischen Bericht nach der alten Version wieder abrufen.

Lange und autonome narrative Werke können mit `storyforge_work_manuscript_replace_preview` die Haupttexte abrufen oder einzelne Abschnitte, Kapitel oder das gesamte Werk vorab anzeigen. Der Client sendet die ursprünglichen Kennzeichnungen und Parameter als Ersatzanfrage. Nach Bestätigung durch den Autor wird ein Schnappschuss gespeichert, bevor der Haupttext geschrieben wird. Der ursprüngliche Ersatz kann aus der Ersatzgeschichte wiederhergestellt werden und kann dann, sofern die betreffenden Sätze weiterhin mit dem Ersatzergebnis übereinstimmen, rückgängig gemacht werden.

Die Umnamen von intelligenten Einheiten werden für Rollen, Orte und Begriffe unterstützt. Der Client kann eine Vorausansicht der ursprünglichen Wirkung anfordern. Der Autor überprüft danach die Treffer im Text, die strukturierten Zitierungen und die manuelle Prüfliste, bevor er die Änderung bestätigt. Die Anwendung speichert zunächst einen Schnappschuss, bevor sie die entsprechenden Felder im Hauptarchiv und im aktuellen Werk aktualisiert. Die Historie der Umnamen enthält die ursprüngliche Bestätigung und kann nach der Wiederherstellung der Verbindung beantragt werden, um die Änderung zu rückgängig zu machen.

Während der Wartezeit an externen Werkzeugen kann der Client mit `storyforge_extension_tool_stop_wait` die lokale Wartezeit beenden und den ursprünglichen Aufgabenstatus abrufen. Sobald eine remote Aufgabenidentifikation vorliegt, kann eine zusätzliche Anfrage zur Abfrage oder Stornierung der remote Aufgabe gestellt werden.

Wählen Sie **Lizenzierung der Löschung des aktuellen Arbeitsbereichs oder der Werke darin** aus. Nach der Client-Vorabansicht der genauen Umfangsbestimmungen bestätigt der Autor im Kernsystem die Ziel- und Sicherungsoptionen. Speichern Sie die Operation ID, die von MCP zurückgegeben wird. Innerhalb von 24 Stunden nach Absendung der ursprünglichen Anfrage kann der gleiche Autor die Durchsicht der Werkliste erneut autorisieren, um mit dieser ID die lokale Löschbestätigung lokal abzurufen.

<a id="section-2e0c064cdc86f916"></a>

#### Von einem anderen Gerät aus verbinden

Stellen Sie zunächst den erforderlichen Umfang im **Einstellungen → StoryForge MCP** der Datengeräte ein. Übergeben Sie die Konfigurationseinstellungen mit `STORYFORGE_MCP_ENDPOINT` und `STORYFORGE_MCP_TOKEN` über die lokale, geheime Umgebung an den Remote-Dienstprozess. Der Remote-Klient loggt sich über den HTTPS-MCP-URL des Dienstes mit dem OAuth-Anbieter ein, wobei die Clientidentität mit der im Dienst konfigurierten `CLIENT_ID` übereinstimmen muss. Sobald das ursprüngliche Authentifizierungsfenster geschlossen oder nach der Entkopplung im StoryForge der Verbindung aufgehoben wurde, wird auch die Weiterleitung der Remote-Anfragen gestoppt.

Die Quellcode kann mit `npm run mcp:serve-remote` gestartet werden. Die portable Version kann über das eingebaute Node-Programm mit `scripts/storyforge-mcp/serve-remote.mjs` ausgeführt werden. Beim Start werden die folgenden Umgebungsvariablen ausgelöst: `STORYFORGE_MCP_REMOTE_`.

| Suffix | Wert |
| --- | --- |
| `URL`, `TLS_CERT`, `TLS_KEY` | HTTPS-URL des MCP-Dienstes für den Client und Pfade zu den PEM-Dateien für Zertifikat und Schlüssel der Domain. |
| `ISSUER`, `INTROSPECTION_URL` | OAuth-Aussteller und HTTPS-Prüfendpunkt gemäß RFC 7662. Der Dienst prüft Aussteller, Zielgruppe und zeitliche Gültigkeit des Tokens. |
| `INTROSPECTION_CLIENT`, `INTROSPECTION_SECRET` | Zugangsdaten des Ressourcenservers zur Anmeldung beim OAuth-Prüfendpunkt. |
| `SUBJECT`, `CLIENT_ID` | Für diese lokale Verbindung zugelassene Werte `sub` des OAuth-Benutzers und `client_id` der IDE. Der Client fordert `storyforge:connect` an. |
| `BIND`, `PORT` | Optional. Standardmäßig lauscht der Dienst auf `127.0.0.1` und dem Port der HTTPS-URL. Wählen Sie die Schnittstelle passend zur Bereitstellung. |

Die primäre Bestätigung erfolgt im autorisierten StoryForge-Fenster. Bei langen Aufgaben wird der ursprüngliche Operation ID zur Wiederherstellung verwendet; bei Gerät-Offline-Zustand wird der Status als nicht verfügbar gemeldet. Wenn der Token beim Warten auf eine Antwort abläuft, kann der Client nach erneuerter Autorisierung den ursprünglichen Vorgang abfragen oder den ursprünglichen Anfragen-Schlüssel mitführen und erneut versuchen. [MCP-Übertragungsstandard](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) · [MCP-Autorisierungsstandard](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)

<a id="section-f0a6e527b7f5bd51"></a>

##### HTTPS-Webseite, PWA oder Android als Datengerät verwenden

Füllen Sie im **Einstellungen → StoryForge MCP** den Remote-MCP-Adresse und den einmaligen Paarungscode aus, wählen dann den Berechtigungsbereich. Konfigurieren Sie den IDE oder Agent mit dem gleichen HTTPS-MCP-Adresse und lassen Sie den Client den OAuth-Login durchführen. Der Paarungscode bleibt auf dem Datengerät.

In einem selbstverwalteten Remote-Service verwenden Sie weiterhin die TLS- und OAuth-Konfiguration aus der vorherigen Tabelle und legen den OAuth-Abonnenten auf die vollständige MCP-Adresse fest. Der Web-Paritätsmodus verwendet die folgenden `STORYFORGE_MCP_REMOTE_`-Einstellungen; der Dienst erhält die Autorisierung von der aktuellen Webseite.

| Suffix | Wert |
| --- | --- |
| `BROWSER_ORIGIN` | In den Einstellungen angezeigter Ursprung des Datengeräts, etwa `https://storyforge.example`. |
| `BROWSER_PAIRING_CODE` | Kodieren Sie 32 zufällige Bytes in Base64URL ohne Auffüllzeichen. Das ergibt 43 Zeichen. Das letzte Pfadsegment der MCP-Adresse besteht aus den ersten 32 Hexadezimalzeichen des SHA-256-Werts dieses Codes. |
| `BROWSER_PAIRING_STATE_DIR` | Dauerhaftes privates Verzeichnis auf dem Gerät mit dem Dienst. Hier liegen die Kennungen bereits verwendeter Kopplungen. |

Beim Web-Verbindungsaufbau entfernen Sie aus der lokalen stdio-Konfiguration im Dienstumfeld die `STORYFORGE_MCP_ENDPOINT`- und `STORYFORGE_MCP_TOKEN`-Einstellungen. Der Paarungscode ist 15 Minuten nach dem Start des Dienstes verfügbar. Jede neue Verbindung verwendet einen neuen Code und die entsprechende neue Adresse; bestehende Verbindungen führen nur zum ursprünglichen Autorfenster. Die Genehmigung, Bestätigung und Werkdaten werden weiterhin vom Fenster bearbeitet.

Beim Import eines vollständigen Backups wählen Sie im StoryForge die ursprüngliche JSON-Datei, überprüfen die Datei und das Vorabkontrollergebnis, bevor Sie bestätigen. Bei der Erstellung oder Erweiterung von langen Texten aus TXT oder Markdown wird die Anzahl der Kapitel, die durch die Anwendung aus dem ursprünglichen Text erkannt wurden, zunächst angezeigt. Nach der Auswahl des Arbeitsbereichs können Sie den Hauptinhalt suchen, Kapitel einsehen, den Arbeitsbereichspaket exportieren und den ursprünglichen Status der Schaffungsaufgaben anzeigen.

Im Lizenzierungsfenster können ausgewählte Kapitel von Lang- oder Kurzgeschichten geöffnet werden. Bei der Öffnung eines Kurzkapitels werden die Änderungen im Kapitelverzeichnis verwendet; nach Abschluss und Speicherung eines Kurzgeschichtentextes muss der Entwurf auf der Versionsseite erneut geöffnet werden, um bearbeitbar zu sein. Nach dem Öffnen des Haupttexteditors kann der Client den aktuellen Kapitelinhalt, den Bearbeitungsmodus und den Zustand der Rückschritte lesen. Sobald Textabschnitte ausgewählt sind, können im StoryForge die gemeinsame Originalversion überprüft und genehmigt werden; die Auswahl des Abschnitts behält den aktuellen Status des gespeicherten Entwurfs bei. Rückschritte und Wiederherstellung erfordern Bestätigung, werden entsprechend der Historie des ursprünglichen Editors ausgeführt und automatisch gespeichert. Der Client kann die gespeicherten Textversionen mit den ursprünglichen Operationen-IDs überprüfen.

Der Client kann ebenfalls eine Aktualisierung der aktuellen Auswahl anfordern. Der Autor bestätigt in StoryForge die ausgewählte ursprüngliche Textstelle und den Ersatzinhalt. Der reichformatierte Textmodus akzeptiert reinen Text; beide Markdown-Modi empfangen Markdown. Die Ersatzaktion wird in die native Undo-Geschichte aufgenommen und dem Haupttextspeicherprozess übergeben.

Nach der Erhaltung der Operationsberechtigung im langen oder noch bearbeitbaren kurzen Arbeitsbereich kann der Autor die Freigabe von bereits gespeicherten Textabschnitten bestätigen. Der System überprüft die Bearbeitungsposition im Editor und die Quellposition, um `savedTarget` für eine lokale Korrektur, Umformung oder Prüfung anzufragen. Das System bestätigt erneut die Modellaufrufe und nimmt Kandidaten nur dann an, wenn der Autor die Bestätigung erteilt.

Der Client kann die Statusänderungen der Kapitel basierend auf den Änderungsanfragen in der Kapitelliste vornehmen. Nach Bestätigung durch den Autor speichert die Anwendung zuerst die von dem Autor vorgenommene Bearbeitung, prüft dann die Kapitelseitenänderungen und erfordert bei Änderungen eine erneute Bestätigung. Der speicherte Status wird vom integrierten Prozess der nativen Stilanalyse verwendet.

Bei langen oder kurzen Projekten kann der Klient den Autor bitten, die ursprünglichen Texte von Kapitelnotizen oder -merkmalen zu teilen, oder um Änderungen der Notizen, Erstellung von Kapiteln oder Werknotizen, Farbänderungen, Aufforderung zur Vorspeicherung oder Löschen zu bitten. Nach Speicherung können die Bestätigungen über die ursprüngliche Operation ID wieder abgerufen werden. Um eine Kurzgeschichte zu speichern, muss der Entwurf zunächst auf der Versionsebene neu geöffnet werden, bevor die Notizen geändert werden können.

Beim Wiederherstellen von Arbeitsbereichspaketen wird die Datei-Hash-Werte, der Wiederherstellungs-Kapsel und die Dokumentbindung überprüft. Der Anwendung wird das fehlende Projekt mit dem ursprünglichen Arbeitsbereich-Identität neu erstellt, bestehende ursprüngliche Projekte können direkt aus der Werkstatt geöffnet werden.

In Browser-Instanzen, die einen lokalen Ordner unterstützen, kann der Autor in StoryForge den aktuellen Arbeitsbereich und die Bindung an einen Ordner wählen, wechseln oder auflösen. MCP kann native Unterschiede abfragen und nach Genehmigung des Autors einen vollständigen Screenshot oder die überprüften Änderungen des Projekts in den Ordner schreiben. Nach dem Schreiben wird ein Snapshot-Prüfwert oder ein natives Synchronisierungsbestätigung zurückgegeben. Falls der Browser die Berechtigung für den gebundenen Ordner entzieht, kann der Client mit `storyforge_project_folder_reauthorize` den Autor auffordern, die Lese- oder Schreibberechtigung wiederherzustellen, bevor er eine weitere Anfrage zur Sicherung oder Synchronisierung stellt.

Die Analyse von langen Dokumenten kann in TXT, Markdown, CSV, PDF, Word oder XLSX formatiert werden. Das System überprüft die extrahierten Ergebnisse, speichert die Originaldateien und bereitet die Analyse für das aktuelle Werk oder Projekt vor. Jeder Abschnitt wird separat gesendet, Kandidaten werden offenbart, Akzeptanz und Export der Originaldateien werden bestätigt. Die gespeicherten Importzustände und Originaldateien können nach Reload wieder abgerufen werden.

Ein langatmiger Autor kann im Programm den Originaltext mit dem vorgeschlagenen Inhalt vergleichen, bestätigt dann den Text als reinen Text oder als StoryForge Markdown, um den Hauptinhalt zu ersetzen. Die Batch-Ersatzfunktion nutzt die ursprünglichen Ersatzfelder und die Vorschau; nur bestätigte Inhalte werden geschrieben. Bevor beide Aktionen ausgeführt werden, wird ein natives Backup-Snapshot gespeichert.

Die ursprüngliche Bestätigung für die Batch-Textersetzungen kann nach der erneuten Genehmigung innerhalb desselben Arbeitsbereichs erneut abgerufen werden. Nach Bestätigung durch den Autor können nur die betroffenen Felder der ursprünglichen Ersatzaktion widerrufen werden. Das System prüft zunächst den aktuellen Inhalt dieser Felder und behält alle später hinzugefügten Änderungen.

Nach Aktivierung der Mehrwelt-Funktion kann der Agent über `storyforge_world_structure_generation_source` die Weltkataloge oder spezifizierte Weltgruppen überprüfen und anschließend native Weltvorschläge oder eine sechsfelder erweiterte Ausführung anfordern. Der Autor kann die ursprünglichen Vorschläge sowie die Antwort des Modells einsehen und überprüfen. Die Weltvorschläge werden anhand der ausgewählten Einträge akzeptiert, während die sechsfelder erweiterte Ausführung nach Bestätigung durch den Autor an die spezifizierte Weltgruppe angelegt wird.

Sie können im autorisierten langen oder autonomen Welt-System Regeln zur Kraft und Pfad der Ausbildung abfragen und die Originaldateien nach Bestätigung durch den Autor lesen. Langsame Werke können auf der ursprünglichen Regel, einzelnen Zustandsfeldern oder dem gesamten Pfad Kandidaten generieren. Neue Zustände werden über eine vorab zugewiesene Identität verwendet; die Löschung von Zuständen erfordert zunächst eine Prüfung der Bezüge im System, bevor die Annahme bestätigt wird.

Sowohl lange als auch autarke Welten können nach Bestätigung durch den Autor manuell gespeichert werden, um den Überblick über Kräfte oder Regeln, die Schaffung und Bearbeitung von Ausbildungspfaden, die Änderung und Erhöhung von Stufen sowie die Löschung bereits überprüfter Stufen oder Pfade. StoryForge speichert einen Vorschaubild vor der Änderung; nach Einreichung können die ursprünglichen Aufzeichnungen und die Bezüge zu Änderungen wieder abgerufen werden.

«Echte und Fantasie» ermöglicht die Bearbeitung von Realitätsbezug, fiktiven Anpassungen, Konfliktpriorität, Zusatzinformationen und benutzerdefinierten Dimensionen je nach ursprünglicher Weltgruppe. Nach Bestätigung durch den Autor können bereits gespeicherte Regeln, die AI-Liste oder der aktuelle, ungespeicherte Entwurf des Bearbeitungsmoduls gelesen werden; es ist ebenfalls möglich, den Speicherprozess erneut durchzuführen oder den Entwurf zu verwerfen.

Nach der endgültigen Korrektur eines langen Manuskripts können aus dem ursprünglichen Einflussplan bereitgestellte, nachfolgende Kapitelzusammenfassungen oder Ereignislisten im Zeitplan generiert werden. Der Autor kann die ursprünglichen Modelldaten und die ursprünglichen Ziele überprüfen und die Akzeptanz bestätigen oder ablehnen. Bei einer unterbrochenen Akzeptanz kann die ursprüngliche Aufgabe fortgesetzt und der Anwendungsnachweis abgerufen werden.

Die Versionsgeschichte unterstützt die manuelle Erstellung von Snapshots, die Überprüfung von Zusammenfassungen der Originaldateien, die Exportierung und Wiederherstellung in einen separaten Arbeitsbereich. Die Löschung eines angegebenen Snapshots erfordert ebenfalls eine Bestätigung innerhalb der Anwendung.

Die Haupttexte werden veröffentlicht, Werke und Weltinformationen werden geändert, Karten werden generiert, akzeptiert und die Originaldateien werden im Anwendungskontext exportiert. Der Client überprüft den Status mit der zurückgegebenen Operation ID und liest die Originaldateien in Abschnitten über Anhangreferenzen sowie die Prüfsummen. Nach dem Speichern der Datei kann der Befehl `storyforge_attachment_release` aufgerufen werden, um die temporären Referenzen zu freigeben.

In dem Haupt- oder eigenständigen Welt-Texteditor können Sie mit `storyforge_work_chapter_organization_focus_get` die derzeitigen Übereinstimmungen sowie manuell hinzugefügte Auffälligkeitskarten überprüfen. Mit `storyforge_work_chapter_organization_focus_change` können Sie eine manuell hinzugefügte Auffälligkeitskarte hinzufügen oder entfernen; nach Bestätigung durch den Autor wird die Änderung im gleichen Editor sichtbar. Sobald ein bereits gespeicherter Kapitelabschnitt geöffnet wurde, können Sie mit `storyforge_work_chapter_organization_status` die Editor-Änderungen abrufen und danach `storyforge_work_chapter_organization_start` anfordern. Nach Anwendung und Bestätigung durch den Autor öffnet StoryForge den ursprünglichen Kandidaten oder den derzeitigen Auffälligkeitskarten entsprechenden Text. Der Client kann nach weiterer Bestätigung den ursprünglichen Kandidaten und die modellbasierte Antwort abrufen und anschließend mit `storyforge_work_chapter_organization_adopt` den ausgewählten Eintrag einreichen. Nach Prüfung und Bestätigung durch den Autor wird der Eintrag geschrieben. Falls eine Annahme unterbrochen wird, kann der Autor mit dem ursprünglichen Operation ID eine Fortsetzung anfordern, und schließlich wird das tatsächliche Schreibergebnis abgerufen. Mit `storyforge_operation_cancel` können noch nicht bestätigte Anfragen zurückgenommen oder der Wartestatus für eine Änderung, die über dieselbe Verbindung gestartet wurde, beendet werden. Wenn ein Modellantrag versandt wurde, jedoch keine ursprüngliche Antwort vorliegt, gibt StoryForge den Status „zu überprüfen“ zurück und behält die ursprüngliche Aufgabe für eine Nachabfrage.

Der Autor kann einen Kartenlayout-JSON-Referenz auswählen, die Anordnung überprüfen und danach der aktuellen Kartenrevision importieren. Bei der Exportierung der Karten als PNG kann die Stilisierung, der Bezugsterrain, die Schicht und die Schriftgröße spezifiziert werden. Die Originalbilder und die angenommenen Hintergrundkarten werden getrennt exportiert; die Hintergrundkartenpakete werden entsprechend dem aktuellen Terrain und dem Hintergrundkartenprüfwert bestimmt.

Nachdem eine Karte der Welt oder eine unabhängige Welt geöffnet wurde, kann `storyforge_world_map_view_status` die Anzahl der außenseitigen Orte im aktuellen Layout sowie die Revision abrufen. Mit dieser Revision wird `storyforge_world_map_view_offshore_read` angefragt, wobei der Autor nach Bestätigung die ursprüngliche Liste aus der Sammlung „Überprüfung außenseitiger Orte“ abrufen kann.

Die visuelle Verbesserung von Karten erfolgt entweder über das ausgewählte Bild innerhalb der Anwendung oder über eine lokale Basiskarte, die vom Autor gewählt wird. Die Karten-Seiten innerhalb des gleichen Autoren-Fensters können mit dem MCP eine gemeinsame Liste an Kandidaten abgleichen. Der Client verwendet `storyforge_world_map_paint_state`, um Kandidaten für die aktuelle Karte, Landschaft und Stil zu finden, die dann nach Bestätigung durch den Autor entweder als Paket geladen oder akzeptiert werden. Der Autor kann ebenfalls eine vorherige Karte im Karten-Preview-Modus und bei der Nutzung verwenden, die vom MCP vorbereitet wurde. Die alte Basiskarte wird ausschließlich im aktuellen Autoren-Fenster angezeigt; der Client kann den Prüzwert einer temporären Basiskarte exportieren als PNG oder den ursprünglichen Basiskartenpaket mit `artworkState: "temporary"` exportieren.

Die Hauptdatei für Orte unterstützt das Lesen, Bearbeiten und Verschieben. Vor der Löschung eines Ortes wird eine Liste der gleichen Unterstruktur sowie der direkt betroffenen Referenzen angezeigt. Längere Texte können aus dem gespeicherten Haupttext extrahiert werden, wobei jeweils modellbasierte Aufrufe, ursprüngliche Antworten und einzelne Akzeptanzpunkte separat bestätigt werden. Die aus der Kapitelrecherche erzeugten Fakten werden in das Werk-Protokoll übernommen, wobei bei Bestätigung oder Ablehnung die ursprüngliche Quelle dokumentiert bleibt.

Lange und autarke Welten können im aktuellen Kapitel mit dem fünfstufigen Kapitel-Struktur-Workshop verwendet werden. Öffnen Sie das Kapitel mit `storyforge_work_chapter_open`, dann verwenden Sie `storyforge_work_scene_outline_workshop_get`, um den Fensterzustand und die Korrektur zu erhalten. Der Autor kann schrittweise generierte, vorab angezeigte und geänderte Nachrichten bestätigen, den Originalinhalt einsehen, historische Versuche auswählen und den endgültigen Szenariskarten akzeptieren. Zwischendrafts werden im Workshop-Fensterdialog verwaltet, während die endgültige Annahme die Szenenstruktur des ursprünglichen Kapitels schreibt und schreibgeschützte Beschränkungen aufweist.

Lange und kurze Texte können nach Überprüfung der Quellrevisionsversionen zu eigenständigen Welten abgeleitet werden. Für eigenständige Welten kann der zu speichernde Datenbereich vorab vorab betrachtet werden, nach Bestätigung gespeichert und als lokaler Version veröffentlicht werden. Bei der Suche nach gefrorenen Ressourcen werden Versions-IDs und Inhaltsprüfungen verwendet; die Lesung des ursprünglichen Textes erfordert im Anwendungskontext die Bestätigung. Nach der nativen Prüfung von Kurztexten kann der Autor die lokale Version des veröffentlichten Werkes bestätigen.

Auf der Seite mit der autorisierten Lizenz für die eigenständige Welt in der Quellcode-Entwicklungsversion können Sie `narrative-preview=1` verwenden, um die native Erzählungs-Kompilierung zu verbinden. Mit `storyforge_world_narrative_compile_preview` werden der semantische Umfang, die Quelle des Werkes und der Vergleichsstandard überprüft, danach durch den Autor bestätigt und gestartet. Es ist möglich, bestehende Aufgaben zu suchen und fortzusetzen, die Kompilierungsbestätigung zu lesen und zu bearbeiten, sowie die Auswirkungen zu ändern. Nach Abschluss kann das Werk separat bestätigt werden und als lokale Änderung gespeichert werden.

Vor der Exportierung eines weltweiten Teils wird der Namen, die Lizenz und die einzelnen Nutzungszwecke angezeigt. Nach der Auswahl eines lokalen Teils kann bestätigt werden, den Quelltext als schreibgeschützt zu speichern, oder bei der ursprünglichen Paketversion, sofern eine weltweite Bearbeitung erlaubt ist, einen separaten bearbeitbaren Welt-Quelltext zu erstellen. Gespeicherte Quellen können nach der Erklärung exakt exportiert werden.

Ein kurzer Arbeitsbereich kann durch MCP-Anfragen zur Erstellung von Schaffungsabsichten, Geschichtsentwürfen, Kapitelkarten, Haupttexten, Korrekturvorschlägen oder gezielten Neuschreibvorschlägen generiert werden. Die Modellaufrufe, die Lesung der Vorschläge sowie die Annahme oder Ablehnung erfolgen jeweils im StoryForge separat bestätigt. Sobald der Manuskript oder der Autorvorschlag geändert wird, bitte im kurzen Arbeitsbereich erneut überprüfen.

Im Bereich der Romanarbeit können Sie den umgesetzten Textbereich vorab vorab überprüfen. Nach Bestätigung durch den Autor werden Drehbuch-, Comic- oder Live-Action-Szenariomaterialien erstellt, wobei die Quellversionen und die tatsächlichen Umsetzungsparameter zurückschaut werden können. Im Bereich der Umsetzung können Sie exakte Versionen anfordern, um Quellenbelege abzurufen. Comics können aus veröffentlichten Versionen als PDF, PNG, WebP, CBZ, JSON, Szenen- und Druck-HTML exportiert werden. Eingefügte Originalbilder und Bildverwendung werden jeweils separat bestätigt.

Der aktuelle Entwurf des Comic-Workstations kann über `storyforge_comic_draft_export` als Szenen- und Struktur-JSON exportiert werden. Nach der visuellen QA-Prüfung können auch PNG ZIP, WebP ZIP, CBZ und der native Druck-HTML-Export erfolgen. Der Autor überprüft nachdem die Dateinamen und Formate im StoryForge bestätigt wurden.

<a id="section-c9d595f176898f8a"></a>

### KI zum ersten Mal anbinden

1. Klicke oben rechts auf der Startseite auf **„Modelle und lokale Einstellungen“** oder öffne links im Arbeitsbereich Lange Erzählung die **„Einstellungen“**.
2. Wähle einen Anbieter. Gib für den API-Kanal deinen eigenen API-Schlüssel, die Basis-URL und den Modellnamen ein. Der lokale Codex-Kanal erkennt deine ChatGPT-Anmeldung und lässt dich ein Modell auswählen, ohne dass du einen Schlüssel eingeben musst. Das Modell muss über dein Konto tatsächlich aufrufbar sein.
3. Prüfe die Konfiguration mit dem Verbindungstest und teste anschließend mit einer kleinen Generierung, ob die Aufgabe wie erwartet funktioniert. Eine erfolgreiche Verbindung garantiert weder ausreichendes Guthaben noch eine ausreichende Ausgabelänge oder die Unterstützung aller für die Aufgaben benötigten Funktionen.
4. Wenn ein ursprungsübergreifender Fehler auftritt, folge den Hinweisen auf der Einstellungsseite, um den lokalen Proxy zu verwenden. Gib deinen API-Schlüssel nicht in eine Werkbeschreibung, einen Prompt oder öffentliches Feedback ein.

Einzelheiten findest du weiter unten unter [Modelle und Kosten](#section-b3344a94fa0a17e0).

<a id="section-e66f1d8f253abd43"></a>
<a id="wahle-deinen-einstieg"></a>
<a id="products"></a>

## Beginne mit deinem Ziel

![Aktuelle Startseite von StoryForge: Zugang zu eigenständigen Werken, zur Welt-Engine und zu interaktiven Erlebnissen](./website-docs/public/assets/current/de/home-current.png)

| Was du tun möchtest | Wo du anfängst | Was du bekommst |
|---|---|---|
| Einen Roman, Webroman oder eine Geschichtenreihe schreiben | Lange Erzählung → Werkbibliothek → Neue lange Erzählung | Vom Setting über Figuren und Band- und Kapitelgliederungen bis zum Manuskript, mit laufender Verwaltung von Vorausdeutungen, Fakten und Figurenzuständen |
| Eine straff aufgebaute Geschichte fertigstellen | Kurze Erzählung → Werkbibliothek → Neue kurze Erzählung | Storyentwurf, Kapitelkarten, Schreiben Kapitel für Kapitel, Prüfung und Überarbeitung sowie Export der Endfassung |
| Einen vorhandenen Roman als Drehbuch adaptieren | Drehbuch → Werkbibliothek | Analyse der Vorlage, Adaptionsplanung, Ausarbeitung der Szenen und Export als Fountain oder FDX oder für den Druck |
| Einen vorhandenen Roman als Comic adaptieren | Comic → Werkbibliothek | Seitenaufteilung, Storyboards, visuelle Figurenvorlagen, Bilder und Lettering sowie Export der Storyboard- oder Bildfassung |
| Videoproduktionsmaterial für Motion Comics oder Kurzdramen vorbereiten | Motion-Comic-Material → Werkbibliothek → Motion-Comic-Produktionsstudio | Serien-Setting, Drehbücher pro Folge, versioniertes Material, Storyboards, Referenzbilder und Eingabepakete für externe Werkzeuge |
| Eine wiederverwendbare Erzählwelt aufbauen | Welt-Engine → Meine Welten → Neue Welt | Eigenständiges Setting, eigene Figuren und Regeln; nach der Bestätigung werden sie als referenzierbare Weltversion festgeschrieben |
| Die Arbeitsschritte für eine lange Erzählung frei kombinieren | Lange Erzählung → Arbeitsbereich für lange Erzählungen → Knotenbasiertes Schreiben | Materialien und Generierungsaktionen in einem visuellen Knotengraphen verbinden und Daten und Funktionen für lange Erzählungen wiederverwenden |
| Erst ein Stück einer fertigen Geschichte spielen | Pen-&-Paper-Rollenspiel → Werkbibliothek oder Spielen | Nebelhafen: Das letzte Licht, mit einer KI-Spielleitung, Ermittlungen, Gefährten, Geheimnissen und Entscheidungen zum Ausgang |
| Figureninteraktionen oder Textspiele erstellen | Figurenchat, KI-Stadt oder AVG; Textabenteuer und offene Welten sind in Entwicklung | Auf Basis einer festgeschriebenen Welt ein eigenes, eigenständiges Erlebnis erstellen und die Produkte je nach Entwicklungsstand ausprobieren |

**Wenn du nur erzählende Texte schreiben möchtest, musst du nicht zuerst eine Welt-Engine einrichten.** Nach Bestätigung durch den Autor lässt sich aus einer langen oder kurzen Erzählung eine Welt ableiten. Drehbücher und Comics haben jeweils einen eigenen Adaptionsablauf. Auch für ein mitgeliefertes Tischrollenspiel musst du nicht erst eine Welt erstellen.

<a id="section-8672f5bebf7c9963"></a>
<a id="deine-erste-schreibsitzung"></a>
<a id="first-session"></a>

## Ihr erstes Werk

![Bibliothek für lange Erzählungen: Ein Werk auf der eigenen Seite des Produkts erstellen](./website-docs/public/assets/current/de/longform-create-current.png)

Am Beispiel von Langtext können Sie die erste Runde wie folgt absolvieren:

1. **Werk erstellen**: Öffne oben „Lange Erzählung“, klicke in der Bibliothek auf „Neue lange Erzählung“ und gib einen Namen ein. Den Projektordner kannst du später festlegen.
2. **Beschreiben, was du schreiben möchtest**: Ordne im Arbeitsbereich für lange Erzählungen deine Ziele, Referenzen und Anforderungen unter „Werkübersicht“, „Inspiration und Referenzen“ und „Geschichtenentwurf“. Fülle nur aus, was du für dieses Werk brauchst; du musst nicht alles im Voraus festlegen.
3. **Handlungsgerüst aufbauen**: Lege unter „Geschichtenentwurf“ und „Figurenentwurf“ den Konflikt, die Figuren und ihre Motive fest. Ordne dann unter „Gliederung“ die Bände und Kapitel an. Du kannst die Gliederung selbst schreiben oder KI-Vorschläge anfordern, überarbeiten und bestätigen.
4. **Erstes Kapitel schreiben**: Öffne „Kapitel“ und entwickle den Text aus der Gliederung und dem Detailplan. Nutze dazu die Werkzeuge zum Generieren, Weiterschreiben oder Bearbeiten. Prüfe jeden Vorschlag, bevor du entscheidest, ob du ihn annimmst.
5. **Auswirkungen festhalten**: Prüfe, was sich durch das Kapitel an Fakten, Figurenzuständen, Beziehungen und Vorausdeutungen ändert. Bestätige, was als Grundlage für das nächste Kapitel erhalten bleiben soll.
6. **Werk mitnehmen**: Öffne „Versionen und Export“, exportiere den Text als Markdown oder TXT und speichere eine vollständige Sicherung als JSON.

Die Screenshots verwenden das separat gehaltene Werk „Briefe vom Leuchtturm · Oberflächendemo“ und zeigen die aktuelle Oberfläche, wie sie tatsächlich aussieht. Die integrierten Werke zum Lesen findest du unter „Startseite → Beispielwerke“.

<a id="section-f12c714325396bed"></a>
<a id="was-die-einzelnen-produkte-fur-dein-werk-leisten"></a>

## Was StoryForge zusätzlich für deine kreative Arbeit tut

Wird eine Geschichte länger, muss man weit zurückliegende Vorausdeutungen wiederfinden. Wird aus einem Roman ein Drehbuch, müssen Konflikte und Szenen neu angeordnet werden. Auch ein Comic mit schönen Bildern braucht die richtige Lesereihenfolge, Dialoge und Kontinuität. Für diese konkreten Aufgaben hat StoryForge eigene Produktionsabläufe für die verschiedenen Produkte entwickelt. Sie nutzen gemeinsam eine nachvollziehbare und wiederaufnehmbare KI-Ausführungsgrundlage.

<details>
<summary>Wichtige Designentscheidungen und praktischen Nutzen der einzelnen Produkte anzeigen</summary>

| Produkt | Unsere wichtigsten Designentscheidungen | Nutzen für Anwender |
|---|---|---|
| Lange Erzählung | Quelltext, strukturierte Fakten, mehrstufige Zusammenfassungen und Abruf bei Bedarf; Aufbereitung nach jedem Kapitel und Analyse späterer Auswirkungen | Frühere Belege wiederfinden, damit neue Kapitel Figuren, Vorausdeutungen sowie Haupt- und Nebenhandlungen weiterführen; die Tragweite einer Überarbeitung erkennen |
| Knoten (Vorschau) | Visuelle Knoten sind mit formalen Aktionen der langen Erzählung verknüpft und nutzen dasselbe Werk, denselben Gedächtnisspeicher und denselben Ablauf zur Übernahme von Vorschlägen | Die Generierung in Schritte aufteilen, Zwischenergebnisse kombinieren und an einem bestehenden Werk weiterschreiben |
| Kurze Erzählung | Eigene Vorgaben für Umfang und Kapitel, kapitelweise Bestätigung, Prüfung mit Belegen aus dem Quelltext und Endkontrolle des Manuskripts | Aus einer Idee eine kurze Erzählung entwickeln, deren Umfang sich steuern, deren Probleme sich lokalisieren und deren Fassungen sich exportieren lassen |
| Drehbuch | Quelltext einfrieren und Fakten und Kausalzusammenhänge, Adaptionsentscheidungen, Beats, Szenen und strukturierten Drehbuchtext miteinander verknüpfen | Die Grundlage jeder Kürzung und Änderung nachvollziehen und Werktreue und dramatische Wirkung getrennt beurteilen |
| Comic | Produktion in Etappen vom Skript bis zu den Panels, visuelle Figurenprofile, eindeutige Lesereihenfolge und separate Lettering-Ebene | Erzählung, Bilder und Dialoge unabhängig voneinander bearbeiten; ein einzelnes Panel neu gestalten und die Lesbarkeit der gesamten Seite prüfen |
| Welten-Engine | Semantische Momentaufnahmen mit Herkunftsnachweis, unveränderliche Weltversionen und Zugriff entsprechend dem Bedarf des jeweiligen Produkts | Dieselbe Welt in mehreren Werken referenzieren und bei jeder Produktion wissen, welche Version der Weltgestaltung verwendet wurde |
| Interaktive Produkte (Vorschau) | Jeweils eigene Regeln, eigenes Figurenwissen, eigene Ereignisse, Spielstände und Inszenierungszustände | Handlungen mit protokollierbaren Folgen versehen und verschiedenen Spielern und Handlungszweigen eigenständige Erlebnisse ermöglichen |

Die folgenden Abschnitte erläutern für jedes Produkt diese Mechanismen, ihre konkreten Einstiegspunkte und ihre derzeitigen Grenzen. Sie können auch direkt zur [Architektur des Ausführungsframeworks Harness und zum Regelkreis für langfristige Konsistenz](#section-28fbf09dfe7c9c53) springen und die Implementierung anhand des Quellcodes und der Regressionstests überprüfen.

</details>

<a id="section-6c687a867b51f1f4"></a>
<a id="roman-und-knotenmodus"></a>

## Lange Erzählung und Knoten

<a id="section-8faf3df0b8a9d806"></a>

### Schritt für Schritt von der Erzählwelt zum eigentlichen Text

![Lange Erzählung Schritt für Schritt: Navigation durch die Erzählwelt, Band- und Kapitelstruktur und bearbeitbare Gliederung](./website-docs/public/assets/current/de/longform-outline-current.png)

Der Arbeitsbereich für lange Erzählungen bündelt die Inhalte, die Sie beim Schreiben immer wieder nachschlagen müssen:

| Schaffensphase | Wichtigste Werkzeuge | Nutzen für Autoren |
|---|---|---|
| Ideen und Recherche | Rückwärtsdenken vom Einfall aus, Projektreferenzen, Dokumentanalyse, durchsuchbare Materialsammlung | Aus verstreuten Ideen und Quellen eine Grundlage für die weitere Arbeit schaffen |
| Welt und Hintergrund | Weltursprung, natürliche und kulturelle Umgebung, historische Zeitleiste, Weltkarte, wichtige Orte | Den Schauplatz und die räumlichen Beziehungen innerhalb des Werks verwalten |
| Geschichte und Figuren | Geschichtenentwurf, Haupt- und Nebenhandlungen, Figurengenerierung und Figurenprofile, Beziehungsnetz, figurengetriebenes Erzählen | Figurenmotive, Konflikte und Handlungsplanung miteinander verknüpfen |
| Gliederung und Schreiben | Band- und Kapitelgliederungen, Feingliederungen, Kapitelbearbeitung, Weiterschreiben, Ausbauen, Umschreiben und sprachlicher Feinschliff | Gesamtplanung und kapitelweises Schreiben im Wechsel aufeinander abstimmen |
| Kontinuität | Vorausdeutungen, Faktensammlung, Zustandstabellen, Inventar, Zeitleiste der Geschichte, Nachbereitung der Kapitel | Bereits geschilderte Fakten und Veränderungen nachverfolgen, um Lücken und Widersprüche in langen Erzählungen zu verringern |
| Stil und Kontrolle | Lernen des Schreibstils, Schreibregeln, Prompt-Sammlung, Kontextansicht, KI-Chatassistent | Eigene Schreibanforderungen festlegen, Ein- und Ausgaben der KI prüfen und darüber entscheiden |
| Speichern und Wiederherstellen | Automatisches Speichern, Versionsverlauf, vollständige Sicherung, Arbeitsbereich mit lokalem Gedächtnis | Werk und Entstehungsprozess erhalten, um Sicherungen und die Weiterarbeit zu erleichtern |

<a id="section-924ef27efaf6d686"></a>

### Gedächtnis für lange Erzählungen: Frühe Hinweise bleiben belegt, spätere Änderungen nachvollziehbar

**Baue ein vierstufiges Referenzsystem für die Kontinuität über Kapitelgrenzen hinweg auf.** Das Manuskript bewahrt die ursprünglichen Belege. Fakten, Beziehungen zwischen Figuren, Ereignisse sowie Haupt- und Nebenhandlungen werden als strukturierter Zustand erfasst. Zusammenfassungen für Kapitel, Bände und das Gesamtwerk helfen bei der Orientierung, und der Suchindex findet relevante Passagen. Bei Generierungsaufgaben prüft Context Gateway zuerst den Katalog, liest dann bei Bedarf die Details und protokolliert die tatsächlich verwendeten Quellen. Zusammenfassungen und Indizes werden anhand der Fingerabdrücke des Originaltexts überprüft. Wenn sie veraltet sind oder fehlen, bleibt der Rückgriff auf den Originaltext möglich.

Taucht etwa in der zweiten Hälfte eines Werks ein alter Gegenstand wieder auf, kann die Suche die frühere Textstelle finden und im Original prüfen, wer ihn damals hatte, was vereinbart wurde und wann er auftauchte. Die Ergebnisse werden auch nach Werk und zeitlichem Rahmen des Kapitels gefiltert. So sinkt das Risiko, Inhalte anderer Werke einzubeziehen oder spätere Ereignisse vorwegzunehmen. Beim Schreiben lässt sich prüfen, welche Belege gefunden wurden und was noch fehlt.

**Einen Ablauf zur Bestätigung einrichten, der klärt, was nach dem Schreiben eines Kapitels zu tun ist.** Sobald der Autor den Kapiteltext angenommen hat, schlägt die Nachbereitung Änderungen vor, unter anderem an Fakten, Figurenzuständen, Beziehungen, Gegenständen, der Chronologie, Vorausdeutungen sowie Haupt- und Nebenhandlungen. Anschließend bestätigt der Autor die Änderungen. Abweichungen in Haupt- und Nebenhandlungen sowie Änderungen an der Welt werden auf ihre künftigen Auswirkungen hin untersucht: Die bestätigte Vorgeschichte bleibt unverändert, anzupassende Pläne für die weitere Handlung werden als offen markiert, und der Autor entscheidet, wie er sie überarbeitet.

Wenn du zum Beispiel ein Geheimnis vorzeitig enthüllst, kannst du prüfen, welche Entwürfe für kommende Kapitel und welche erzählerischen Hinweise angepasst werden müssen, und sie danach einzeln überarbeiten. Beim Generieren, Ändern und Übernehmen in den Originaltext wird die Version geprüft. Ändert sich der Originaltext, während die Bestätigung aussteht, wird der veraltete Vorschlag blockiert, damit er deine letzten Bearbeitungen nicht überschreibt.

Einstiegspunkte der Implementierung: [Suche für lange Erzählungen](./src/lib/context-gateway/narrative-retrieval.ts), [Aufbereitung nach dem Kapitel](./src/lib/ai/chapter-memory/run-chapter-memory.ts) und [Produktvertrag und Abnahmegrenzen für lange Erzählungen](./docs/products/LONGFORM-AND-NODE.md).

Für Lange Erzählung wurden die aktuelle technische Hauptpipeline sowie Größenordnungen von 100.000, 300.000 und 1.000.000 Zeichen erfolgreich validiert. Das bestätigt, dass die Verarbeitung und der Abruf von Daten über die technischen Grundlagen für eine Skalierung verfügen. Die tatsächliche literarische Qualität, die Konsistenz über lange Textstrecken und die Kosten hängen weiterhin vom Werk, vom Modell und von der Prüfung und Überarbeitung durch den Autor ab. Das bedeutet nicht, dass sich „mit einem Klick ein hochwertiges Werk mit einer Million Zeichen erzeugen“ lässt.

<a id="section-2c8c7ee9ed5062ba"></a>

### Schreiben mit Knoten: Lege den Arbeitsablauf für deine lange Erzählung auf der Leinwand an

Im Knotenmodus kannst du Zwischenergebnisse prüfen, zerlegen und kombinieren: Verbinde Materialien, Generierungsschritte und nachgelagerte Verarbeitung und prüfe die Ein- und Ausgaben jedes Schritts. Offizielle Knotenaktionen sind an den formalen Fach-Skill für Lange Erzählung gebunden und verwenden dasselbe Werk, denselben Kontext und denselben Mechanismus zur ausdrücklichen Annahme von Vorschlägen. Für Entwickler gelten bei der Erweiterung von Knoten dieselben Grenzen.

Mit dieser Architektur können „Standardschritte“ und „Freie Orchestrierung“ dieselben Funktionen nutzen: Schreibende können detailliertere Arbeitsabläufe rund um Figuren, Szenen oder Kapitel organisieren. Wird die Qualität einer regulären Generierungsaktion verbessert, kommt das beiden Zugängen zugute. Entwürfe aus experimentellen Knoten können nicht direkt als offizieller Bestandteil des Werks übernommen werden.

Dies ist eine **Vorschau**. Die vollständige Zusammenarbeit zwischen den Modi wird noch erprobt. Für das tägliche Schreiben können Sie mit dem Schritt-für-Schritt-Modus beginnen und später, wenn Sie damit vertraut sind, knotenbasierte Workflows erkunden.

<a id="section-0fdaff4e29d42c06"></a>

## Kurze Erzählungen, Drehbücher und Comics

Die drei Produkttypen haben jeweils einen eigenen Eintrag unter „Neu“ sowie eine eigene Werkstruktur und eigene Verfahren zur Prüfung und zum Export.

<a id="section-8725d1357522a2ed"></a>
<a id="kurzroman-ein-sichtbarer-weg-zur-fertigstellung"></a>

### Kurze Erzählung

Für eigenständige Geschichten mit **5.000 bis 25.000 Zeichen in 3 bis 8 Kapiteln** gibt es einen eigenen Produktionsablauf für kurze Erzählungen. Er umfasst kreative Vorgaben, Geschichtenentwurf, Kapitelplanung, Ausarbeitung des Manuskripts, Prüfung der gesamten Geschichte und gezieltes Umschreiben.

- **Den Zielumfang zur Abschlussbedingung machen.** Bestätigen Sie zuerst die Schreibanforderungen und den Entwurf der Geschichte. Erstellen, bearbeiten und übernehmen Sie anschließend jedes Kapitel einzeln und ausdrücklich. Die Abschlussprüfung ermittelt die tatsächliche Länge des Manuskripttexts und prüft, ob Kapitelkarten und Text vollständig sind. Sie zeigt die Abweichung von der angestrebten Zeichenzahl an, damit Autorinnen und Autoren den Umfang ihrer kurzen Erzählung im Blick behalten.
- **Lektoratsfeedback am Originaltext festmachen.** Zu jedem Problem werden das betroffene Kapitel und ein Beleg angegeben. Überarbeitungen setzen an konkreten Kapiteln an. Der Prüfbericht ist mit dem Fingerabdruck des Inhalts dieses Manuskripts verknüpft. Nach Änderungen am Text muss das Manuskript erneut geprüft werden, damit kein alter Bericht einen neuen Entwurf freigibt.
- **Eine auslieferungsfertige Endfassung behalten.** Fehlende Kapitel, offene Vorschläge und ungelöste schwerwiegende Probleme blockieren die Veröffentlichung. Nach bestandenen Prüfungen wird eine neue, eingefrorene Werkfassung hinzugefügt. Sie können diese Fassung bei späteren Überarbeitungen beibehalten und das Werk als **Markdown, TXT oder JSON** exportieren.

Für Schreibende beantwortet der Arbeitsbereich laufend drei Fragen: Welches Kapitel fehlt noch, wo ist eine Überarbeitung nötig und ist diese Fassung fertig? Einstiegspunkte in die Implementierung: [Produktion und Abschlussprüfung für kurze Erzählungen](./src/lib/short-novel/service.ts), [Unabhängige KI-Ausführungskette](./src/lib/agent/run/short-novel-durable.ts).

<a id="section-9661902c51dc1677"></a>
<a id="drehbuch-nachvollziehbare-adaption-und-strukturierte-szenen"></a>

### Einen Roman als Drehbuch adaptieren

Sobald du eine Vorlage aus einem lokalen Roman auswählst, friert das System Inhalt und Umfang dieser Adaption ein. Anschließend gliedert es den Originaltext in nachvollziehbare Fakten, Ursache-Wirkungs-Beziehungen und Adaptionsentscheidungen und arbeitet sich Schritt für Schritt zu Handlungsschritten, Szenenkarten und ausformulierten Szenen vor.

- **Speichere Entscheidungen zur Adaption als eigenständige Einträge.** Verknüpfe zentrale Fakten, Figurenmotive und Ursache-Wirkungs-Beziehungen mit dem Ausgangstext. Entscheidungen über Kürzungen und Änderungen bleiben mit den folgenden Beats und Szenen verknüpft. Wer das Drehbuch schreibt, kann prüfen, warum Figuren zusammengelegt wurden oder ein Ereignis gestrichen wurde, bevor die Entscheidung angenommen oder abgelehnt wird.
- **Organisiere Szenen in einem strukturierten Drehbuch.** Im Szenentext werden Drehbuchblöcke als AST (abstrakter Syntaxbaum) dargestellt. Szenenkarten helfen bei der Verwaltung von Handlung und Dialog. Das Format wird per Code geprüft, und dieselbe Struktur lässt sich **als Fountain, FDX oder Druckfassung** exportieren, um am Drehbuch weiterzuarbeiten.
- **Prüfe Vorlagentreue und Dramaturgie getrennt.** Die Prüfung der Vorlagentreue und die Prüfung der dramaturgischen Struktur erfassen Probleme getrennt. Korrekturpatches geben die Szene, das Problem und die erwartete Version an. Gesperrte Szenen müssen zuerst entsperrt werden, und veraltete Überarbeitungen lassen sich nicht direkt anwenden. So können Schreibende einzelne Szenen verbessern, ohne den Rest zu verändern.

Wird etwa ein innerer Monolog aus dem Roman zu einer Konfrontation, kann der Autor anhand der Zuordnung von Quelle und Szene prüfen, ob die Informationen erhalten bleiben, und anschließend beurteilen, ob Handlung, Konflikt und Rhythmus funktionieren. Bei der Veröffentlichung werden Quelle, Adaptionsentscheidungen und Szenen festgeschrieben. Spätere Änderungen am Roman verändern das bereits exportierte Drehbuch nicht unbemerkt.

Einstiegspunkte der Implementierung: [Drehbuchproduktion und gezielte Überarbeitung](./src/lib/screenplay/production.ts), [Versionsarchivierung](./src/lib/screenplay/release.ts) und [Formatausgabe](./src/lib/screenplay/renderers.ts).

<a id="section-854f5bfea3f80f9a"></a>
<a id="comic-erzahlung-bilder-und-lettering-als-eigene-ebenen"></a>

### Einen Roman als Comic adaptieren

Die Comicproduktion läuft in mehreren Phasen ab: Zuerst wird der Roman in ein Comic-Drehbuch mit Handlungsschritten und einer Aufteilung in Seiten und Panels übertragen. Danach folgen die Erstellung der visuellen Materialien und das Lettering. So kann der Autor prüfen, ob das Storyboard zur Geschichte passt, bevor Kosten für die Bildgenerierung anfallen.

- **Die Lesereihenfolge in der Datenstruktur festhalten.** Seiten und Panels haben stabile Kennungen, Layouts und eine explizite Lesereihenfolge. Sie speichern Einstellungen, Handlungen, Dialoge und Verknüpfungen zu den Quellen. Das System prüft die Lesereihenfolge und die Struktur von Seiten und Panels. Anschließend werden bei der erzählerischen Prüfung das Tempo und die Informationsvermittlung bewertet. Probleme lassen sich einer bestimmten Seite oder einem bestimmten Panel zuordnen.
- **Visuelle Profile für Figuren und Szenen anlegen.** Figuren, Schauplätze und Requisiten haben stabile Identitäten, Merkmale und ausgewähltes Referenzmaterial. Bei Bildvorschlägen werden der Anbieter, die Anfrage und Nachweise zur tatsächlichen Übertragung der Referenzbilder festgehalten. Autoren können die Herkunft eines Bildes nachvollziehen und für ein Panel mit einem unpassenden Bild ein neues auswählen oder generieren.
- **Bild und Text auf getrennten Ebenen erstellen.** Anfragen zur Bildgenerierung lassen Platz für Dialoge. Sprechblasen, Erzählertexte und Lautmalerei werden auf einer lokalen SVG-Lettering-Ebene gerendert. Text, Schriftart und Position lassen sich unabhängig voneinander ändern. Wegen eines Tippfehlers im Dialog muss nicht das ganze Panel neu gezeichnet werden. Die Prüfung meldet Platzprobleme beim Text, Überlappungen und Grenzüberschreitungen. Ob Bildinhalte verdeckt werden, müssen Autoren weiterhin selbst prüfen.
- **Storyboard-Fassung und visuelle Fassung getrennt ausliefern.** Beide Fassungen haben eigene Abschlussprüfungen. Bei der visuellen Fassung werden zusätzlich die ausgewählten Bilder und ihre tatsächlichen Binärdaten geprüft. Veröffentlichte Fassungen behalten starke Referenzen auf die Bild-Blobs, damit der Austausch eines Bildes im Entwurf nicht zum Verlust der Medien älterer Fassungen führt. Nach bestandener Prüfung lässt sich die jeweilige Fassung als **PNG, WebP, CBZ oder PDF** exportieren.

**Aktuelle Grenzen der Bildanbindung:** Der integrierte allgemeine OpenAI-kompatible Bildadapter sendet derzeit nur Text und gibt keine Unterstützung für Referenzbilder, einen festen Seed oder Inpainting an. Das System weist auf diese Einschränkungen hin. Die Erwähnung eines Referenzbilds in einem Prompt gilt nicht als Nachweis, dass das Bild übermittelt wurde. Für die visuelle Produktion muss ein separater Bilddienst konfiguriert oder geeignetes, vom Autor bereitgestelltes Material verwendet werden. Damit die Figuren visuell konsistent bleiben, müssen die Bilder weiterhin manuell ausgewählt und geprüft werden.

Einstiegspunkte der Implementierung: [Comicproduktion](./src/lib/comic/production.ts), [Medienressourcen und Generierungsnachweise](./src/lib/comic/media-service.ts), [Lokales Lettering](./src/lib/comic/renderers.ts), [Qualitätsprüfung beider Versionen](./src/lib/comic/qa.ts).

Für die drei genannten Produkte ist der technische Ablauf im aktuellen Hauptzweig von Anfang bis Ende umgesetzt. Die Inhaltsqualität und die tatsächlichen Ergebnisse verschiedener Anbieter werden weiterhin bewertet. Für die genauen Einsatzbedingungen jedes Formats ist der Produktarbeitsbereich maßgeblich.

<a id="section-584ea2621d0d15bb"></a>
<a id="welten-und-interaktive-produkte"></a>
<a id="worlds"></a>

## Welten und interaktive Erlebnisse

Die Welt-Engine bündelt Schauplätze und Hintergrund, Figuren, Beziehungen und Regeln zu einer Welt, auf die du immer wieder Bezug nehmen kannst. Du kannst sie von Grund auf erstellen oder ausdrücklich aus einer langen oder kurzen Erzählung ableiten. Nach dem Versiegeln verwenden interaktive Produkte eine festgelegte Version der Welt.

```mermaid
flowchart LR
  A[Lange Erzählung] -->|Der Autor entscheidet sich, daraus eine Welt abzuleiten| W[Weltentwurf]
  B[Kurze Erzählung] -->|Der Autor entscheidet sich, daraus eine Welt abzuleiten| W
  C[Eine Welt von Grund auf erschaffen] --> W
  W -->|Bestätigen und versiegeln| V[Weltversion]
  V --> P[In einem bestimmten Produkt konfigurieren und mit der Produktion beginnen]
  P --> R[Das Werk veröffentlichen und spielen]
  N[Erzählvorlage] --> S[Eigenständige Adaption als Drehbuch]
  N --> M[Eigenständige Adaption als Comic]
```

Der Roman ist ein eigenständiges, vollständiges Werk; eine Welt daraus abzuleiten ist ein optionaler nächster Schritt. Spätere Änderungen am Originalwerk werden nicht automatisch mit der abgeleiteten Welt synchronisiert, und der Spielfortschritt schreibt die gemeinsame Welt nicht automatisch um.

<a id="section-599e54d004ec0116"></a>

### Welten-Engine: Erzählbausteine zuverlässig wiederverwenden

**Wir haben Welten eine eigene Identität, Herkunftsnachweise und unveränderliche Versionen gegeben.** Wird eine Welt aus einem Roman abgeleitet, speichert die App den vom Autor gewählten Inhaltsumfang, die Version des Werks und einen Fingerabdruck des Inhalts. Beim Versiegeln einer Version erfasst sie nur semantische Inhalte wie Details zum Schauplatz, Figuren und Beziehungen. Bilder, fertige Drehbücher und Spielstände werden vom jeweiligen Produkt selbst verwaltet.

**Jedes Produkt liest Weltdaten entsprechend seinem Bedarf.** Tischrollenspiele brauchen Regeln und Geheimnisse, der Figurenchat braucht Figuren und Beziehungen, und eine Kleinstadt braucht Bewohner und Orte. Jedes Produkt legt fest, welche Inhalte es lesen muss, lesen darf oder nicht lesen darf, und friert vor Produktionsbeginn seinen Quellenplan (SourcePlan) ein. Es liest die Inhalte schrittweise mit `describe / search / read` und hinterlässt dabei ein Protokoll jedes Lesevorgangs sowie ein abschließendes Quellenverzeichnis (SourceManifest). Diese Aufzeichnungen verknüpfen „was verwendet werden sollte“ mit „was tatsächlich verwendet wurde“.

So können Autoren eine Pen-&-Paper-Rollenspielrunde mit der ersten Version einer Welt veröffentlichen und zugleich das Setting der zweiten Version weiterbearbeiten. Bestehende Spiele verweisen weiterhin auf die erste Version, während ein anderes Werk ausdrücklich die neue Version wählen kann. Entwickler können außerdem ein neues Erzählprodukt anbinden, ohne dass es die interne Datenbank der Welt-Engine direkt durchsuchen muss.

Einstiegspunkte der Implementierung: [Schnittstelle zum Lesen von Weltversionen](./src/lib/context-gateway/world-release-client.ts) und [Vertrag der Welt-Engine](./docs/products/WORLD-ENGINE.md).

<a id="section-9e0336b565da6a87"></a>

### Interaktive Produkte: Eigene Ausführungsmechanismen für unterschiedliche Erlebnisse entwickeln

Die folgenden Mechanismen sind inzwischen im Hauptbranch implementiert. **Alle Produkte befinden sich weiterhin in der Vorschauphase.** Der Stand der Abnahme wird für die technische Struktur und das vollständige Produkterlebnis getrennt aufgeführt.

| Produkt | Bereits umgesetzte Mechaniken | Mehrwert für das Spielerlebnis und aktuelle Grenzen |
|---|---|---|
| Tischrollenspiel / KI-Spielleitung | Regelpakete, Würfelwürfe und Abwicklung von Effekten; getrennte Kontexte für Spielleitung, Spieler und NSC; nach Empfänger gefilterte Geheimnisse; Ereignisprotokolle, Kontrollpunkte und Verzweigungen | Entscheidungen stützen sich auf Belege, Figuren handeln nach dem, was sie wissen können, und das Spiel lässt sich nach einer Pause fortsetzen. Für Nebelhafen liegen Aufzeichnungen über die tatsächliche Produktion mit einem Modell und über Testpartien vor; öffentlicher Online-Mehrspielermodus ist noch nicht verfügbar |
| Figurenchat | Eingefrorene Figurenprofile und Tonfallregeln; Szenenziele; nach Kategorien geordnete Erinnerungen an Versprechen, Geheimnisse, Konflikte und mehr; Beziehungszustände wie Vertrauen, Nähe, Wachsamkeit und Respekt | Gespräche können Erinnerungen und Beziehungsänderungen hinterlassen, die später nutzbar sind. Jede Sitzung wird separat gespeichert. Das langfristige Verhalten der Figuren muss weiterhin laufend überprüft werden |
| KI-Epilogstadt | Tagesabläufe mit sechs Zeitabschnitten, Öffnungszeiten von Orten und Bewegungsregeln; eigenes Wissen, Gesprächserinnerungen und Beziehungen für jeden Bewohner; leichtes Management, nachträgliche Berechnung der Offline-Zeit, Ereigniswiedergabe und Kontrollpunkte | Autoren können beobachten, wo die Figuren nach dem Ende des Originals leben, wem sie begegnen und was geschieht. Eine Wiedergabe über 14 Tage wurde überprüft; die langfristige Modellleistung und die Qualität der Medienassets außerhalb von Tests werden noch geprüft |
| Textabenteuer | Handlungsvoraussetzungen, Inventar und Ressourcen, Fähigkeiten und Zustände, Questziele; Prüfungen anhand von Schwellenwerten, Zufall oder Ressourcenverbrauch; Abwicklung von Effekten und Belohnungen | Ein gefundener Schlüssel, verbrauchte Ressourcen oder ein erreichtes Ziel können die anschließend verfügbaren Handlungen verändern. Das vollständige Spielerlebnis wird weiterhin für jedes Werk einzeln überprüft |
| AVG | Erzählschritte mit deklarativen Inszenierungsanweisungen verknüpft; getrennte Ebenen für Hintergründe, Figuren und Audio; Prüfung von Medienverweisen und Momentaufnahmen der Bühne | Autoren können eine Dialogzeile einer Figurenillustration, einem Hintergrund und einem Klang zuordnen und den Inszenierungszustand beim Wiederherstellen rekonstruieren. Die vollständige audiovisuelle Auslieferung muss noch abgenommen werden |
| Textbasierte offene Welt | Regionen und Reiserouten, Ressourcen und Einfluss von Fraktionen, Tagesabläufe der Figuren, Questkarten und Vorlagen, Zeitfortschritt und Ausbreitung regionaler Veränderungen | Erkundung und Quests lassen sich an einen sich laufend verändernden Regionszustand knüpfen. Der vollständige Produktionsablauf und die Qualität des langfristigen Spielerlebnisses sind noch in Entwicklung |

Ein Beispiel sind Geheimnisse in einer Tischrollenspielrunde: Das System unterscheidet zwischen Fakten, die der Spielleitung bekannt sind, und Informationen, die die Spieler bereits erfahren haben. Den Kontext stellt es für die jeweiligen Empfänger zusammen. Von den Regeln erlaubte Zustandsänderungen werden dann über Ereignisse in den Spielstand geschrieben. In der Kleinstadt richtet sich das Alltagsleben nach den Tagesabläufen der Bewohner und den Informationen, die ihnen zugänglich sind. So lässt sich nachvollziehen, warum eine Figur etwas weiß und was eine Handlung verändert hat.

Einstiegspunkte der Implementierung: [Informationsgrenzen im Pen-&-Paper-Rollenspiel](./src/lib/ttrpg/information-boundary.ts), [Figureninteraktion](./src/lib/character-interaction/runtime.ts), [Kleinstadt](./src/lib/ai-town/runtime.ts), [Textabenteuer](./src/lib/adventure/runtime.ts), [AVG-Inszenierung](./src/lib/avg/runtime.ts) und [Offene Welt](./src/lib/open-world/runtime.ts).

<details>
<summary>Produkteinstiege und Reifegrade anzeigen</summary>

| Produkt | Schwerpunkt | Aktueller Stand |
|---|---|---|
| Welt-Engine | Welthintergründe bearbeiten, eigenständige Weltidentitäten, ausdrückliche Ableitung durch den Autor, versiegelte Versionen und Abfragen | Regulärer Zugang; die technische Grundlage für Semantik und Versionierung ist fertig |
| Tischrollenspiel | Kampagnen erstellen, KI-Spielleitung, Regelauslegung, Hinweise und Spielstände | Vorschau; *Nebel­hafen* kann bereits ausprobiert werden, während das vollständige Mehrspielererlebnis weiter geprüft wird |
| Figurenchat | Mit festgelegten Figuren vor einem definierten Welthintergrund sprechen und getrennte Chats und Verzweigungen beibehalten | Vorschau; Langzeitgedächtnis, Figurendarstellung und Gesamterlebnis werden weiter auf Abnahme geprüft |
| KI-Städtchen nach dem Epilog | Figuren nach dem Ende des Originals weiterleben und einander begegnen lassen, damit Beziehungen und neue Geschichten entstehen | Vorschau; Tagesabläufe, Beziehungen, einfache Verwaltung und Wiederaufnahmefunktionen sind vorhanden; die langfristige Modellleistung und die Qualität der Medienressourcen werden weiter geprüft |
| Textabenteuer | Handlung, Regeln und Enden durch Aktionen und Entscheidungen voranbringen | Vorschau; der vollständige Ablauf wird für jedes Werk einzeln geprüft |
| AVG | Erzählungen mit Text, Hintergründen, Figurensprites und Ton inszenieren | Vorschau; die vollständige audiovisuelle Bereitstellung wird weiter geprüft |
| Textbasierte offene Welt | Regionen, Figuren und Quests erkunden und die Handlung in unabhängigen Spielständen voranbringen | Vorschau; der vollständige Produktionsablauf und das langfristige Spielerlebnis sind noch in Entwicklung |

</details>

Online-Communitys, Handel und kommerzielle Dienste auf allen Plattformen sind weiterhin Zukunftsthemen. Den aktuellen Stand der einzelnen Punkte zeigt die [Funktionsübersicht](./docs/roadmap/CAPABILITY-BASELINE.md); der [Produktkatalog](./src/lib/product/product-catalog.ts) steuert die Einstiegspunkte in der Oberfläche und die Vorschaukennzeichnungen.

<a id="section-28fbf09dfe7c9c53"></a>
<a id="gemeinsame-architektur-und-langfristige-konsistenz"></a>
<a id="architecture"></a>

## Gemeinsame technische Grundlage

<a id="section-310adc02bc1ed6d4"></a>

### Projektarchitektur: Unabhängiges Produkt mit gemeinsam genutzten, reglementierten KI-Ausführungsfähigkeiten

Die verschiedenen Produkte haben eigene Fachdienste, Kapitel, Szenen, Seiten und Panels oder Laufzeitzustände. **Das Harness ist das Ausführungs- und Prüfsystem rund um die Modellaufrufe**: Es erfasst die Vereinbarungen für einen Auftrag, die tatsächlichen Eingaben, Kandidaten, Versionen, Prüfpunkte und Ergebnisse und verknüpft diese Nachweise anschließend mit den Daten des Werks.

```mermaid
flowchart TB
  subgraph PRODUCTS["Produktebene · Jedes Produkt hat eigene Fachdienste und verfügt über seine eigenen Daten"]
    L["Lange Erzählung und Knoten"]
    C["Kurze Erzählungen, Drehbücher, Comics und Material für animierte Comics"]
    W["Welten-Engine"]
    I["Pen-and-Paper-Rollenspiel, Figurenchat, Kleinstädte und Textspiele"]
  end
  L & C & W & I --> H["Gemeinsamer Harness · Formale KI-Aufgaben<br/>Skill + Run Contract · Budget · Version · Wiederaufnahme"]
  H --> G["Context Gateway und Gedächtnis<br/>Quellen registrieren · Bei Bedarf lesen · Bis zum Originaltext zurückverfolgen"]
  H --> M["Modelladapter<br/>Vorschläge erzeugen · Unverarbeitete Antworten zurückgeben"]
  H --> A["Formale Übernahme ins Werk<br/>Bestätigung durch den Autor · Validierung · adopt"]
  H -.-> E["Persistentes Ausführungsprotokoll<br/>Ereignisse · Prüfpunkte · Abnahmebelege"]
  G -->|"Lesen innerhalb des Geltungsbereichs"| D["Lokale Daten und Dateien<br/>IndexedDB und Speicher für Dateien und Medienressourcen<br/>PROJECT_TABLES regelt den Lebenszyklus"]
  A -->|"Transaktionales Schreiben und Rücklesen"| D
  E --> D
  classDef engine fill:#e8f0fa,stroke:#5279a4,color:#18324f
  classDef author fill:#fff2df,stroke:#b58a45,color:#593b16
  classDef data fill:#eaf4ee,stroke:#628b73,color:#254a34
  class H,M,E engine
  class A author
  class G,D data
```

Die Pfeile im Diagramm stehen für Abhängigkeiten oder Datenzugriffe. Die Module unterhalb des Harness sind nicht in Ausführungsreihenfolge angeordnet. Lange und kurze Erzählungen werden unabhängig voneinander verfasst und setzen die Welt-Engine nicht voraus. Interaktive Läufe folgen den Befehlen und Zustandsautomaten der jeweiligen Produkte. Medienressourcen und Spielstände sind den jeweiligen Produkten zugeordnet. Im Folgenden wird die Ausführungsreihenfolge am formalen Workflow zum Verfassen einer langen Erzählung erläutert.

<a id="section-1c89ece64e99e282"></a>
<a id="wie-konsistenz-von-kapitel-zu-kapitel-erhalten-bleibt"></a>

### Wie das Ausführungsframework die langfristige Konsistenz wahrt

**Langfristige Konsistenz beruht auf einem fortlaufenden Kreislauf: Grundlagen bleiben nachvollziehbar, Änderungen werden bestätigt und der nächste Schritt liest die richtige Version ein.** Die Generierung eines Kapitels ist nur ein Durchlauf in diesem Kreislauf. Kapitelübergreifendes Gedächtnis, redaktionelle Prüfung, Rückschreiben und Planung der nächsten Schritte schließen den Kreislauf.

```mermaid
flowchart TB
  K["Bestätigtes Material<br/>Originaltext, Fakten, Zustände und Hinweise auf spätere Entwicklungen"]
  K --> R["1. Aufgabe fixieren und Material nach Bedarf lesen<br/>Geltungsbereich, Zeitpunkt, Version und fehlende Angaben erfassen"]
  R --> C["2. Vorschlag erstellen und prüfen<br/>Struktur, Informationsgrenzen und bei Bedarf semantische Prüfung"]
  C --> A["3. Bestätigung durch den Autor und Versionsprüfung<br/>Vorschlag annehmen → Zurücklesen → Abnahmebeleg ausstellen"]
  A --> P["4. Nachbereitung des Kapitels und künftige Auswirkungen<br/>Änderungen vorschlagen → Autor bestätigt"]
  P -->|"Material und Indizes aktualisieren · Für spätere Kapitel"| K
  R -. "Erforderliche Belege reichen nicht aus" .-> X["Pausieren oder Rückschreiben verweigern<br/>Belege aufbewahren und Klärung abwarten"]
  A -. "Quelle oder Ziel ist nicht mehr aktuell" .-> X
  classDef engine fill:#e8f0fa,stroke:#5279a4,color:#18324f
  classDef author fill:#fff2df,stroke:#b58a45,color:#593b16
  classDef data fill:#eaf4ee,stroke:#628b73,color:#254a34
  classDef paused fill:#f7eaea,stroke:#b27a7a,color:#6a3030
  class R,C engine
  class A,P author
  class K data
  class X paused
```

Jede formale Ausführung verfügt außerdem über ein eigenes dauerhaftes Protokoll und eigene Prüfpunkte. Die Nachbereitung von Kapiteln und spätere Überarbeitungen erfolgen in separaten, begrenzten Ausführungen, die jeweils eigene Versionsprüfungen und eine Bestätigung erfordern. Der im Diagramm dargestellte Zyklus kann sich über mehrere Schreibsitzungen erstrecken.

| Konsistenzproblem | Behandlung durch das Ausführungsframework und die Fachmechanismen | Nachweise für den Autor |
|---|---|---|
| Frühe Fakten oder Vorausdeutungen werden vergessen | Strukturierte Fakten, mehrstufige Zusammenfassungen und die Suche nach selten benötigten Informationen helfen, Belege zu finden, die anschließend mit dem Originaltext abgeglichen werden; fehlen erforderliche Quellen, wird die Fortsetzung blockiert | Das Kontextmanifest erfasst Quellen, Inhaltsfingerabdrücke, tatsächlich gelesene Inhalte und fehlende Inhalte |
| Das falsche Werk wird einbezogen oder spätere Ereignisse werden zu früh bekannt | Quellen werden nach dem Geltungsbereich des Werks oder der Welt sowie nach der zeitlichen Grenze der Aufgabe gefiltert; auch die Informationsgrenzen werden geprüft | Überprüfbarer Quellenumfang und Nachweise zu den Grenzen |
| Der Autor ändert während der Generierung Vorgaben zur Welt | Vor der Übernahme werden der entscheidende Kontext und die Zielrevision erneut geprüft; alte Kandidaten werden als stale markiert und können das Ziel nicht direkt überschreiben | An den Kandidaten gebundene Eingabeversionen, Grund für die Veraltung und ursprüngliche Ausgabe |
| Der Schreibvorgang gelingt, wird aber später nicht berücksichtigt | Nach `adopt()` wird der tatsächliche Zustand zurückgelesen; die Kapitelnachbereitung verbindet Gedächtnis, Suche und Handlungsstränge, während der Autor die Kandidaten für künftige Auswirkungen bearbeitet | Rückschreibereignisse, post-state, Verknüpfungen zu späteren Läufen und Abnahmebestätigungen |
| Die Lektoratsbefunde sind gegenüber dem Manuskript veraltet | Eine ausdrückliche Konsistenzprüfung ist an den Hash des Prosatexts gebunden; Änderungen am Text machen die alten Prüfnachweise ungültig | Wiederherstellbare Prüfkandidaten, verwendete Quellen und erfasste Probleme |
| Ein Neuladen oder eine Unterbrechung reißt den Arbeitsablauf ab | Der Ablauf wird von einem verifizierten Prüfpunkt fortgesetzt, und die Versionen werden erneut geprüft; gespeicherte Kandidaten lassen sich wiederverwenden, externe Anfragen mit unbekanntem Ausgang werden nicht blind erneut gesendet | run / attempt / checkpoint sowie Protokolle über Fehlschlag oder Abschluss |

Ein Beispiel: In Kapitel 8 wird festgelegt, dass nur eine Person einen bestimmten symbolischen Gegenstand besitzen kann. In Kapitel 80 wird er erneut benötigt. Der Abruf liefert den Originaltext und den bestätigten Besitzstand; die aktuelle Aufgabe hält diese Belege fest. Wenn Sie nach der Generierung eines Vorschlags ändern, wer den Gegenstand besitzt, verhindert die Versionsprüfung, dass der alte Vorschlag unverändert angenommen wird. Nach Annahme des neuen Kapitels geht der Besitzwechsel in die Nachbereitung ein und steht nach Bestätigung für den Abruf in späteren Kapiteln bereit. Das veranschaulicht den Mechanismus. Ob sich alle impliziten Widersprüche erkennen lassen, hängt weiterhin von der Qualität der Prüfung und dem Urteilsvermögen des Autors ab.

<a id="section-597666346ce43792"></a>
<a id="nachprufbare-belege"></a>

### Welche Nachweise lassen sich prüfen?

Das Architekturdiagramm zeigt, wie die Zuständigkeiten im Code verteilt sind. Regressionstests prüfen konkrete Zusagen. Die folgenden Einstiegspunkte decken erfolgreiche Abläufe und Fehlerfälle ab. Du kannst sie im Repository einsehen und ausführen:

| Zu prüfende Zusicherung | Quellcode oder Regressionstest |
|---|---|
| Bei 100.000, 300.000 und 1.000.000 Zeichen nahe, mittlere und weit entfernte Belege abrufen und dabei künftige Inhalte und Inhalte aus der falschen Welt absondern | [Skalierungsprüfung für lange Erzählungen](./tests/regression/R-PHASE4-long-form-scale-gate.test.ts) |
| Anhalten, wenn erforderliche Belege fehlen; die genaue Auswahl der Bearbeitungsstelle darf nicht durch Beschränkung auf einen abgeschnittenen Textanfang ersetzt werden | [Gateway-Ausführung und Prüfung auf fehlende Belege](./tests/regression/R-CTXG7-gateway-execution.test.ts) |
| Nach Änderungen am Erzähltext oder an vorgelagerten Festlegungen zur Welt kann ein alter Vorschlag die Änderungen des Autors nicht überschreiben | [Übernahme des Erzähltexts und Gegenbeispiele zur Versionierung](./tests/regression/R-HARNESS7-prose-generation-durable.test.ts) |
| Die Verarbeitung der Vorschläge nach Kapitelabschluss nach einer Unterbrechung fortsetzen; für vorhandene Vorschläge ist kein erneuter Modellaufruf nötig | [Nachbereitung nach Kapitelabschluss und Wiederaufnahme](./tests/regression/R-HARNESS20-chapter-post-adoption-durable.test.ts) |
| Änderungen am Erzähltext machen das Konsistenzaudit ungültig; bei unbekanntem Ergebnis erfolgt kein automatischer Neuversuch | [Explizites Konsistenzaudit](./tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts) |
| Die bereits geschriebene Geschichte bleibt stabil; vorgelagerte Änderungen machen alte Pläne für die weitere Handlung ungültig | [Grenzen der künftigen Entwicklung](./tests/regression/R-FUTURE1-continuous-evolution.test.ts) |

Details zur Implementierung: [Produktionslauf für den Erzähltext](./src/lib/agent/run/prose-generation-durable.ts), [Struktur des Abnahmebelegs](./src/lib/agent/run/verification-receipt.ts), [Architekturüberblick](./docs/ARCHITECTURE.md), [Qualitätsstandard für das dauerhafte Ausführungsframework](./docs/HARNESS-QUALITY-STANDARD.md).

**Umfang der Garantien:** Deterministischer Code prüft Versionen, Geltungsbereich, Struktur, Zustandsübergänge und Rückschreibregeln. Die semantische Prüfung wird gemäß Aufgabenkonfiguration oder auf Veranlassung des Autors gestartet. Metaphern, Subtext, nicht erfasste Vorausdeutungen und literarische Wirkungen müssen weiterhin vom Modell und vom Autor beurteilt werden. Skalierungstests verwenden technische Testdaten und belegen nicht, dass ein tatsächlicher Roman mit einer Million Zeichen literarisch stimmig ist. Die Wiederherstellung umfasst dauerhaft gespeicherte Zustände. Hilfs- und experimentelle Einstiegspunkte arbeiten innerhalb ihrer jeweils registrierten Grenzen und verfügen nicht automatisch über den vollständigen Ablauf aus dem Diagramm.

<a id="section-b3344a94fa0a17e0"></a>
<a id="modelle-speicherung-und-datenschutz"></a>

## Modelle und Kosten

StoryForge nutzt deinen eigenen Modelldienst. Die API-Gebühren stellt der jeweilige Anbieter in Rechnung. Quelloffener Code und lokale Datenverwaltung bedeuten nicht, dass die Generierung in der Cloud kostenlos ist.

| Verbindungsart | Verfügbare Optionen in den Einstellungen |
|---|---|
| Textdienste in der Cloud | DeepSeek, Tongyi Qianwen, Doubao, MiniMax, Zhipu, Wenxin, Kimi, OpenAI, Claude, Gemini und weitere |
| Aggregatoren und kompatible Schnittstellen | Voreinstellungen für Dienste wie Poe, NVIDIA NIM und ModelScope sowie eine benutzerdefinierte Base URL |
| Lokale Modelle | Kompatible lokale Dienste wie Ollama und LM Studio |
| Abo-Verbindung auf diesem Gerät | Codex app-server verwendet für Textausgaben und strukturierte Ausgaben die lokale ChatGPT-Anmeldung weiter; die Abo-Limits gelten weiterhin |
| Bilder und andere Medienressourcen | Konfiguriere den passenden Anbieter im jeweiligen Produkt und prüfe ihn getrennt von der Textgenerierung |

Dies sind die aktuellen Integrationsoptionen. **Nicht jedes Modell hat die Wirksamkeitstests für alle Produkte bestanden**. Modellnamen, verfügbare Kontingente und Funktionen richten sich nach Ihrem Konto beim Anbieter. Die vollständige Implementierung der Einstellungen finden Sie in [AIConfigPanel](./src/components/settings/AIConfigPanel.tsx).

- **Prompts lassen sich ansehen und anpassen**: Nutze die Prompt-Bibliothek, Kreativregeln und ergänzende Anforderungen, um die Aufgabe zu steuern.
- **Der Kontext wird nach Aufgabe zusammengestellt**: Er wird aus Quellen wie dem Setting des Werks, den Figuren, der Gliederung, dem Haupttext und dem Gedächtnis ausgewählt. Du kannst den Kontext und die Nachweise zum Lauf prüfen.
- **Die Kosten lassen sich nachverfolgen**: Nutze die Verbrauchsstatistiken, um Aufrufe nachzuvollziehen. Teste zuerst mit einer kleinen Aufgabe, bevor du den Textumfang erhöhst.
- **Lokale Modelle hängen vom Gerät und den Fähigkeiten des Modells ab**: Du musst keinen bestimmten Cloud-Dienst kaufen. Bei komplexer Planung, strukturierten Ausgaben und der Generierungsgeschwindigkeit kann es aber Unterschiede geben.

<a id="section-b6e483e47b929ed0"></a>
<a id="privacy"></a>

## Sicherung und Datenschutz

![Datenverwaltung: vollständige Sicherung, Manuskriptexport und lokaler Arbeitsbereich](./website-docs/public/assets/current/de/data-current.png)

| Daten und Vorgänge | Speicherort oder Ziel |
|---|---|
| Werke, Weltenbau-Material und lokale Speicherstände | IndexedDB des Browsers für die aktuelle Website-Adresse |
| API-Schlüssel des Modells | Standardmäßig nur für die aktuelle Browsersitzung vorgehalten; erst wenn du ausdrücklich „Auf diesem Gerät merken“ auswählst, wird er in localStorage gespeichert |
| Cloud-KI-Anfragen | Die für die aktuelle Aufgabe benötigten Inhalte werden an den von dir konfigurierten Modelldienst gesendet |
| Anfragen an lokale Modelle | Werden an die von dir konfigurierte Adresse des lokalen Dienstes gesendet |
| JSON-Sicherungen und Manuskriptexporte | Werden an den von dir gewählten Speicherort heruntergeladen; ein Manuskriptexport ersetzt keine vollständige Sicherung |
| Arbeitsbereich für den lokalen Speicher | Ein von dir freigegebener Ordner; Lese- und Schreibvorgänge in der Oberfläche manuell prüfen und bestätigen |
| Optionale Sicherung über GitHub Gist | Das vollständige Projekt-JSON wird in dein eigenes privates Gist hochgeladen; der Speicher ist nicht Ende-zu-Ende-verschlüsselt |

**Erstelle gleich nach deiner ersten Schreibsitzung eine JSON-Sicherung.** Öffne im Arbeitsbereich für lange Erzählungen „Datenverwaltung → Exportieren / Importieren → JSON exportieren“. Prüfe vor einem Wechsel des Computers, der Domain oder des lokalen Ports sowie vor dem Löschen von Browserdaten, ob die Sicherung gespeichert wurde. Das automatische Speichern der App ist keine geräteübergreifende Synchronisierung.

Informationen zur Einrichtung und Wiederherstellung lokaler Ordner enthält der [Leitfaden zum lokalen Gedächtnis-Arbeitsbereich](./docs/MEMORY-WORKSPACE-GUIDE.md). Nutze bei Medieninhalten wie Comics den vollständigen Export des jeweiligen Produkts und Arbeitsbereichs. Eine Sicherung nur des Textes reicht nicht aus.

<a id="section-45a6d115fdfb29bf"></a>

## Häufig gestellte Fragen

**Muss ich programmieren können, um es zu nutzen?**

Die Onlineversion lässt sich direkt öffnen. Für die lokale Version aus dem Quellcode musst du Node.js installieren und einige Befehle ausführen. Die kreative Arbeit findet hauptsächlich in der Benutzeroberfläche statt. Die Menüs in älteren Videos können von denen der aktuellen Version abweichen. Schau dazu auf dieser Seite unter „Dein erstes Werk“ nach.

**Warum fehlen die hier gezeigten neuen Funktionen in der heruntergeladenen Release-Version?**

Verwenden Sie nach Möglichkeit die portable ZIP-Datei aus der [neuesten Veröffentlichung](https://github.com/yuanbw2025/storyforge/releases/latest). Ältere Versionen erhalten neue Funktionen nicht automatisch. Jede Veröffentlichung ist an den Commit gebunden, auf dessen Stand sie veröffentlicht wurde. Spätere Entwicklungen finden Sie im aktuellen Quellcode von main. Geben Sie bei Rückmeldungen bitte die Release-Version und die Commit-ID an.

**Warum schlägt die Verbindung zum Modell fehl oder warum scheitert die Generierung trotz eines erfolgreichen Tests?**

Prüfe den API-Schlüssel, das Kontingent des Kontos, die Basis-URL, die Zugriffsrechte für das Modell und die Kontextgrenzen. Verwende bei ursprungsübergreifenden Problemen einen lokalen Proxy gemäß den Hinweisen auf der Einstellungsseite. Ein Verbindungstest ist nicht dasselbe wie eine echte Kreativaufgabe. Lies zuerst die Fehlerbeschreibung, korrigiere die Konfiguration und entscheide dich dann ausdrücklich dafür, fortzufahren.

**Warum ist mein Werk nach dem Browserwechsel verschwunden?**

Lokale Daten sind an ein bestimmtes Browserprofil und eine bestimmte Website-Adresse gebunden. `localhost` und `127.0.0.1` sowie unterschiedliche Ports teilen sich keine Daten. Rufen Sie die ursprüngliche Adresse auf, um Ihre Daten einzusehen, und verwenden Sie für die Übertragung eine vollständige Sicherung.

**Kann ich einfach Romane schreiben, ohne die Welten-Engine oder die Spielfunktionen zu nutzen?**

Ja. Lange Erzählungen, kurze Erzählungen und beide Adaptionsprodukte funktionieren eigenständig. Welten und interaktive Pfade sind optionale Funktionen.

**Überschreibt die KI automatisch meinen Text oder meine Weltbeschreibung?**

Der reguläre Schreibworkflow erstellt zunächst Vorschläge, die der Autor bearbeiten, übernehmen oder ablehnen kann. Ältere Vorschläge, die von Quellenänderungen betroffen sind, werden darauf geprüft, ob sie noch aktuell sind. Vor größeren Änderungen empfiehlt sich weiterhin eine vollständige Sicherung.

**Darf ich es kommerziell nutzen?**

Der Code im Repository steht unter der MIT-Lizenz. Für Modelldienste, Materialien Dritter, Rechte am Originalwerk und generierte Inhalte gelten jeweils eigene Bedingungen. Die Open-Source-Lizenz des Codes ersetzt keine Nutzungserlaubnis für das Originalwerk oder die Materialien.

<a id="section-b87573b8d1fb68c0"></a>
<a id="community-und-mitarbeit"></a>
<a id="community"></a>

## Austausch und Support

| Anlaufstelle | Zweck |
|---|---|
| [Videoanleitung zum Projekt auf Bilibili](https://www.bilibili.com/video/BV1q37j6QExh/) | Älteres Videotutorial zum schrittweisen Erstellen von Werken; wo die Funktionen in der neuen Version zu finden sind, zeigt die aktuelle Oberfläche |
| [Projektvorstellung auf Zhihu](https://zhuanlan.zhihu.com/p/2038714210188780594) | Überblick über frühere Funktionen und den kreativen Ansatz |
| [Zhihu-Profil des Entwicklers](https://www.zhihu.com/people/dan-ran-xing-yuan-59) | Beiträge zum Projekt und zur Entwicklung |
| [Xuanxiang · Projektseite des Entwicklers](https://yuanbw.vercel.app/) | Links zu StoryForge und weiteren Werken |
| **QQ-Austauschgruppe: 1082374587** | Erfahrungen austauschen, Probleme melden und eigene Werke teilen |
| [GitHub Issues](https://github.com/yuanbw2025/storyforge/issues) | Reproduzierbare Probleme, Funktionswünsche und Verbesserungsvorschläge |

Gib bei Feedback bitte die verwendete Version, Browser und Betriebssystem, die genauen Schritte sowie das erwartete und das tatsächliche Ergebnis an. Bei Modellproblemen kannst du auch Anbieter und Modellname angeben. Entferne API-Schlüssel, private Originaltexte und personenbezogene Informationen, bevor du Screenshots oder Protokolle teilst. Du kannst auch Ausschnitte aus deinen Werken zeigen, die du öffentlich teilen möchtest, und beschreiben, wie du die App verwendet hast.

Wenn dir dieses Projekt hilft, kannst du ihm gern **einen Stern geben, Tutorials teilen, Probleme melden oder etwas beitragen**.

<a id="section-f5e8a3b9a264b434"></a>

## Für Entwickler

StoryForge verwendet React, TypeScript, Vite, Zustand, TipTap und Dexie mit IndexedDB. Bei formalen KI-Aufgaben verwalten Agent Skill, Ausführungsverträge und das dauerhafte Harness den Kontext, die Kandidaten, die Wiederaufnahme und die Annahme durch den Autor.

| Technischer Einstiegspunkt | Zuständigkeit |
|---|---|
| `CONTEXT_SOURCES` + `assembleContext()` | Aus welchen registrierten Quellen die KI Inhalte liest |
| `FIELD_REGISTRY` + `AdoptionSchema` + `adopt()` | Wie Vorschläge geprüft und in das offizielle Werk übernommen werden |
| `PROJECT_TABLES` | Export, Import, Löschung, Geltungsbereich und Lebenszyklus der Daten |

In der Welt werden nur versionierbare semantische Inhalte gespeichert. Pen-&-Paper-Kampagnen, Chats und Spiele verweisen auf eingefrorene Versionen und haben jeweils eigene Medienressourcen, Veröffentlichungs- und Laufzeitdaten. Eine einzelne Partie schreibt die gemeinsame Welt nicht automatisch um.

```bash
npm run ci       # Registry, Architektur, Dokumentation, Typen, Testabdeckung und Produktions-Build
npm run ci:e2e   # Nutzerpfade im Browser in einem isolierten Snapshot
```

Separat erstellen und in der Vorschau anzeigen:

```bash
npm run build
npm run preview
```

Verbesserungen an der Benutzererfahrung, der Modellkompatibilität, den Regressionstests, der Dokumentation, den Übersetzungen und den Beispielwerken sind willkommen. Lies vor deinem Beitrag [AGENTS.md](./AGENTS.md), den [Leitfaden für Beiträge](./CONTRIBUTING.md) und den [Ablauf der Zusammenarbeit](./docs/COLLAB-WORKFLOW.md). Arbeite auf einem separaten Branch und reiche deine Änderungen per PR ein.

<details>
<summary>Architektur, Produktverträge und Wartungsdokumentation</summary>

| Dokument | Zweck |
|---|---|
| [Projektcharta](./docs/PROJECT-MASTER-CHARTER.md) | Beziehungen zwischen den Produkten und langfristige Ausrichtung |
| [Funktionsbasis](./docs/roadmap/CAPABILITY-BASELINE.md) und [Roadmap](./docs/roadmap/README.md) | Aktueller Implementierungsstand und nächste Schritte |
| [Architekturübersicht](./docs/ARCHITECTURE.md) | Architektur von Code, Daten und Ausführung |
| [Daten-Governance](./docs/DATA-GOVERNANCE.md) | Die drei Register und der Datenlebenszyklus |
| [Standard für das Ausführungsframework](./docs/HARNESS-QUALITY-STANDARD.md) | Agenten, Vorschläge, Wiederaufnahme und längerfristiger Kontext |
| [Technischer Qualitätsstandard](./docs/ENGINEERING-QUALITY-STANDARD.md) | Qualität von Tests, Daten und Veröffentlichungen |
| [Produktverträge](./docs/products/README.md) | Abgrenzung der einzelnen eigenständigen Produkte |
| [Verzeichnis des KI-Verhaltens](./docs/AI-FUNCTIONS-MANUAL.generated.de.md) | Aus dem Code erzeugte Übersicht über das tatsächliche KI-Verhalten |
| [Verbindlichkeit der Dokumentation](./docs/DOCUMENT-AUTHORITY.md) | Gültige Dokumente und historische Archive |
| [Pflege der mehrsprachigen Oberfläche](./docs/guides/I18N.md) | Regeln für Übersetzung und Pflege |

</details>

<a id="section-16d1e3ccb1480727"></a>
<a id="sterne-unterstutzung-und-lizenz"></a>

## Entwicklung der Favoriten

[![Sterneverlauf von StoryForge](https://raw.githubusercontent.com/yuanbw2025/storyforge/readme-assets/storyforge-star-history.svg)](https://www.star-history.com/?repos=yuanbw2025%2Fstoryforge&type=date&legend=top-left)

Das Diagramm wird aus den Zeitstempeln der auf GitHub vergebenen Sterne erstellt und alle 15 Minuten im separaten Branch `readme-assets` aktualisiert. Hinweise zur Wartung stehen in [star-history.yml](./.github/workflows/star-history.yml).

<a id="section-d24b0ae060826274"></a>

## Freiwillige Unterstützung

Alle Funktionen von StoryForge und künftige Aktualisierungen stehen unabhängig davon gleich zur Verfügung, ob du das Projekt finanziell unterstützt. Die Beiträge helfen vor allem, die Kosten des Entwicklers für Abonnements großer Sprachmodelle und die Projektpflege zu decken und die Weiterentwicklung zu ermöglichen.

Vielen Dank für jede Form der Unterstützung. Wir hoffen, dass StoryForge mehr Menschen dabei hilft, aus den Ideen in ihren Köpfen fertige Werke zu machen und den Welten darin ein eigenes Leben zu geben: damit man sie lesend entdecken, in ihnen spielen, sie gemeinsam gestalten und stetig weiterentwickeln kann.

[QR-Code zur Unterstützung von StoryForge auf Afdian ansehen (chinesische Originalkarte)](./docs/assets/support/afdian-aloneone.jpeg)

<a id="section-310c625425f014d8"></a>

## Lizenz

Der Code steht unter der [MIT-Lizenz](./LICENSE). Modelle, Materialien und Ausgaben von Drittanbietern müssen den jeweiligen Lizenzen entsprechen. Hinweise zu Zitaten aus dem TTRPG-SRD findest du in den [SRD-Lizenzhinweisen](./docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.md).
