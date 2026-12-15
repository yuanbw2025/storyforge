---
title: Dein erstes Plugin entwickeln
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="build-your-first-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="dein-erstes-plugin-entwickeln" class="project-doc-anchor" aria-hidden="true"></span>Dein erstes Plugin entwickeln {#开发第一个插件}

Ziel: Erstelle eine eigenständige „Notiz zur Kapitelprüfung“, die die Änderungsliste des aktuellen Werks speichert, damit sie auch nach dem Neuladen oder einer Neuinstallation lesbar bleibt. An diesem Beispiel lernst du den gesamten Bereitstellungsprozess kennen. Danach kannst du es durch eine beliebige unterstützte Anforderung ersetzen.

Aktuelle Versionen: API 1 und SDK 0.1. Lesen Sie zuerst den [Funktionsumfang](/de/workshop/). Für sämtliche Felder und den Lebenszyklus sind die [technischen Vereinbarungen](https://github.com/yuanbw2025/storyforge/blob/main/docs/guides/PLUGIN-DEVELOPMENT.md) und die lokale Datei `tools/plugin-sdk/index.d.ts` maßgeblich. Das SDK wurde noch nicht auf npm veröffentlicht. Führen Sie `npm install @storyforge/plugin-sdk` nicht in der Erwartung aus, dort ein offizielles Paket zu finden.

## <span id="_1-prepare-the-environment" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-entwicklungsumgebung-einrichten" class="project-doc-anchor" aria-hidden="true"></span>1 Entwicklungsumgebung einrichten {#_1-准备开发环境}

Du brauchst Git, Node.js 24 und npm sowie einen Code-Editor oder eine Programmier-KI, die Dateien bearbeiten kann. Eine KI, die nur chatten und keine Befehle ausführen kann, kann dir beim Schreiben von Code helfen, aber weder das Produkt für dich paketieren noch die Installation überprüfen.

Holen Sie den aktuellen Stand des Hauptbranches in ein neues Verzeichnis. Überschreiben Sie in einem bestehenden Repository keine ungespeicherten Änderungen und erzwingen Sie keinen Branchwechsel, bei dem diese verloren gehen:

```sh
git clone --branch main --single-branch https://github.com/yuanbw2025/storyforge.git storyforge-plugin-dev
cd storyforge-plugin-dev
npm ci
```

Hier wird der Hauptbranch geklont. Die Funktionen der Werkstatt befinden sich noch in der Entwicklervorschau. Halte nach dem Abrufen des Codes die Ausgabe von `git rev-parse HEAD` fest, damit Host, SDK und Dokumentationspaket zusammenpassen. Mische keine Typen und Implementierungen aus unterschiedlichen Versionen.

## <span id="_2-create-independent-source" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-ein-eigenes-quellcodeverzeichnis-erstellen" class="project-doc-anchor" aria-hidden="true"></span>2 Ein eigenes Quellcodeverzeichnis erstellen {#_2-创建自己的源码目录}

Im Stammverzeichnis des StoryForge-Repositorys ausführen:

```sh
node tools/plugin-sdk/cli.mjs create ../chapter-checklist
```

Das neue Verzeichnis darf noch nicht existieren. Es enthält `manifest.json`, `src/index.tsx` und die für die Entwicklung vorgesehene Datei `package.json`. Die CLI verwendet die bereits im StoryForge-Repository installierten Typen und Build-Werkzeuge. Für das Minimalbeispiel müssen die Abhängigkeiten nicht erneut im Plugin-Verzeichnis installiert werden. Der Quellcode des Plugins wird getrennt vom Host-Repository aufbewahrt und kann ein eigenes Git-Repository haben.

## <span id="_3-change-identity-and-ui" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-identitat-und-benutzeroberflache-andern" class="project-doc-anchor" aria-hidden="true"></span>3 Identität und Benutzeroberfläche ändern {#_3-修改身份和界面}

Öffnen Sie die Datei `manifest.json` des neuen Plugins, **lassen Sie die übrigen Felder der Vorlage unverändert** und ändern Sie diese Werte:

```json
{
  "id": "yourname.chapter-checklist",
  "version": "0.1.0",
  "name": "Notiz zur Kapitel-Checkliste",
  "description": "Eine Checkliste zur Überarbeitung der Kapitel des aktuellen Werks speichern",
  "author": "Dein Autorenname",
  "license": "MIT"
}
```

Der Ausschnitt oben zeigt die zu ändernden Felder, nicht das vollständige Manifest. Ersetze `yourname` durch deinen eigenen Namensraum aus englischen Kleinbuchstaben. Wähle für `license` eine Lizenz, die du verwenden darfst und unter der du veröffentlichen möchtest. Behalte nach der ersten Veröffentlichung die Plugin-ID bei und ändere bei Upgrades die Versionsnummer.

Ändere `views[0].title` in „Notiz zur Kapitelprüfung“. Passe in `src/index.tsx` den Titel, die Beschreibung und den Platzhaltertext des Panels an. Behalte das Lesen und Speichern, die Fehlermeldungen und die Verarbeitung von `expectedRevision` aus der Vorlage bei und stelle zuerst eine installierbare Version fertig. Gespeichert wird weiterhin das Feld `text` des Schemas `note`; für die Textänderung muss die Datenstruktur nicht geändert werden.

**Auswirkung**: Im Arbeitsbereich des Plugins sieht der Nutzer deinen Titel und ein Eingabefeld für die Checkliste und speichert die Checkliste im aktuellen Werk. Das Plugin durchsucht oder ändert den Kapiteltext nicht automatisch. Wenn du weitere freigegebene Inhalte lesen möchtest, prüfe zuerst, ob das SDK dafür eine Schnittstelle bereitstellt. Greife nicht ohne Berechtigung auf die interne Datenbank zu.

## <span id="_4-check-and-package" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-prufung-und-paketierung" class="project-doc-anchor" aria-hidden="true"></span>4 Prüfung und Paketierung {#_4-检查与打包}

Zum Stammverzeichnis des StoryForge-Repositorys zurückkehren:

```sh
node tools/plugin-sdk/cli.mjs check ../chapter-checklist
node tools/plugin-sdk/cli.mjs pack ../chapter-checklist ../yourname.chapter-checklist-0.1.0.sfplugin
```

`check` prüft das Manifest, die strikte Typisierung und das fertige Paket; `pack` führt die Prüfungen erneut aus und gibt das Installationspaket samt SHA-256-Prüfsumme aus. Bei Erfolg sind die statischen Prüfungen bestanden. Die Interaktionen und die Korrektheit der Daten müssen im nächsten Schritt noch überprüft werden. Komprimieren Sie die TypeScript-Dateien nicht von Hand, um anschließend die Dateiendung des Archivs zu ändern.

Das Paket enthält eine eigenständige JavaScript-Factory und Ressourcen und nutzt die React-Instanz der Hostanwendung mit. Importiere aus `@storyforge/plugin-sdk` nur Typen. Importiere keine Komponenten, Zustandsspeicher, Datenbank oder interne KI der Hostanwendung direkt. CDN-Importe zur Laufzeit sind nicht zulässig. Lege Ressourcen unter `assets/` ab und greife über `ctx.resources.url()` darauf zu. Wenn du eine reine JavaScript-Bibliothek eines Drittanbieters benötigst, installiere die Abhängigkeit im Plugin-Verzeichnis, fixiere ihre Version und stelle sicher, dass sie sich bündeln und im Browser ausführen lässt. Bei der Installation durch den Benutzer werden weder npm noch Python ausgeführt.

## <span id="_5-verify-in-an-isolated-work" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-installation-und-abnahme-in-einem-eigenstandigen-werk" class="project-doc-anchor" aria-hidden="true"></span>5 Installation und Abnahme in einem eigenständigen Werk {#_5-在独立作品安装验收}

Führe im Repository `npm run dev -- --host 127.0.0.1` aus und öffne die Werkstatt über die im Terminal angezeigte Adresse. Erstelle ein Testwerk in einem neuen Browserprofil für Tests, statt das aktuelle echte Projekt des Autors zu verwenden.

Importiere die erzeugte `.sfplugin`-Datei nach der [Installationsanleitung](/de/workshop/install), wähle das aktuelle Werk aus und aktiviere das Plug-in. Prüfe mindestens Folgendes:

- Gib „Die Motivation in Kapitel 3 ausarbeiten“ ein, speichere und lade die Seite neu. Der Inhalt ist weiterhin vorhanden, und der Eintrag ist in einem anderen Werk nicht sichtbar.
- Deaktiviere und aktiviere es wieder. Der Inhalt ist weiterhin vorhanden. Deinstalliere es, installiere es aus der Originaldatei erneut und aktiviere es. Der Inhalt ist lesbar.
- Exportiere eine vollständige Sicherung und importiere sie in eine separate Testumgebung. Prüfe, ob es standardmäßig deaktiviert ist und der Inhalt nach der Neuinstallation lesbar ist.
- Bei gleichzeitiger Bearbeitung in zwei Tabs muss das Speichern einer veralteten Version einen Konflikt melden, statt den Inhalt stillschweigend zu überschreiben.
- Die Bedienung ist auch auf schmalen Bildschirmen möglich; Fehler sind sichtbar; der sichere Start kann das Laden überspringen.

Nach Codeänderungen die Paketversion erhöhen, das Paket neu erstellen und durch einen ausdrücklichen Versionswechsel testen. Bei Schemaänderungen muss eine Migration implementiert und überprüft werden; Upgrade-Fehler nicht durch Löschen der Browserdaten umgehen. Festhalten, was tatsächlich bestanden hat, fehlgeschlagen ist oder nicht überprüft wurde, und dann [veröffentlichen](/de/workshop/publish).

## <span id="_6-extend-the-feature" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-erweitere-deinen-funktionsumfang" class="project-doc-anchor" aria-hidden="true"></span>6 Erweitere deinen Funktionsumfang {#_6-扩展你的功能}

| Anforderung | Schnittstellen und Regeln |
| --- | --- |
| Eigene Daten und komplexe Oberflächen | `ui` + `data`: Das Manifest deklariert Ansichten und Schemata; Aktualisierungen enthalten die gelesene Revision |
| Weltchronik oder Handlungsverlauf | `domain.history`, Slots `history` oder `story-timeline`; nur ein Ersatz pro Ziel |
| Strukturierte KI-Vorschläge | `aiTasks` + `ai.propose`: nur registrierter Kontext; der Autor startet und bestätigt den Vorgang |
| Funktionen pluginübergreifend wiederverwenden | `provides` oder `consumes` + `services`: exakte Abhängigkeitsversionen und derselbe zuständige Datensatz |
| Welteinträge und Tischrollenspielregeln | `worldSemantics` oder `rulePacks`: ausdrückliche Übernahme bei Welteinträgen, Einfrieren bei Veröffentlichung bei Regeln |
| Externe Dienste | `network` oder `connectors`: Herkunft und Werkzeuge deklarieren sowie Netzwerknutzung, Kosten und Laufzeitumgebung erläutern |

Die Version des Manifestformats, die SDK-Version, die Plug-in-Version und die Version des Datensatzschemas erfüllen unterschiedliche Zwecke und dürfen nicht verwechselt werden. Für Pakete gelten Obergrenzen von 16 MiB komprimiert, 32 MiB entpackt und 256 Dateien; strukturierte Daten verwenden eine beschränkte Teilmenge des Schemas. Schlage die genauen Regeln und Schnittstellensignaturen bei Bedarf in den technischen Konventionen und Typdateien nach. Lass die KI keine Methoden vermuten, die es nicht gibt.
