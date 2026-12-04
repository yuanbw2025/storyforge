---
title: Plugins veröffentlichen und pflegen
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="publish-and-maintain-plugins" class="project-doc-anchor" aria-hidden="true"></span><span id="plugins-veroffentlichen-und-pflegen" class="project-doc-anchor" aria-hidden="true"></span>Plugins veröffentlichen und pflegen {#发布与维护插件}

Die Werkstatt bietet derzeit keine Uploads nach Anmeldung, keine Zahlungs- oder Bewertungsdienste und keine automatische Prüfung. Du kannst Installationsdateien teilen, einen eigenen statischen Katalog pflegen oder die offizielle Aufnahme beantragen. Quellcode-Repository, Installationspaket und Werkstattkatalog sind drei verschiedene Dinge: Der Quellcode dient der Wartung, `.sfplugin` der Installation und das Katalog-JSON dem Auffinden und Herunterladen.

## <span id="prepare-a-release" class="project-doc-anchor" aria-hidden="true"></span><span id="vorbereitungen-fur-die-veroffentlichung" class="project-doc-anchor" aria-hidden="true"></span>Vorbereitungen für die Veröffentlichung {#发布前准备}

Bitte stelle das Installationspaket samt SHA-256-Prüfsumme, die Plugin-ID und -Version, die unterstützten APIs und SDKs sowie den beim Test verwendeten Commit der Hostanwendung, Angaben zu Autor und Lizenz, eine genaue Liste der Abhängigkeiten, eine Nutzungsanleitung und Screenshots, den Speicherort des Quellcodes, Updatehinweise und eine Möglichkeit zur Problemmeldung bereit. Gib an, ob ein Modell, Netzwerkzugriff, ein Schlüssel oder ein lokales Programm erforderlich ist, wo Daten gespeichert werden und was nach der Deinstallation zurückbleibt.

Prüfe die eigenständige Installation, das Neuladen, die Isolation zwischen Werken, das Deaktivieren und erneute Aktivieren, das Deinstallieren und Neuinstallieren, das Sichern und Wiederherstellen, Upgrades und die Wiederherstellung nach Fehlern. Prüfe Abhängigkeiten, Ersetzungen, KI und externe Dienste jeweils gesondert, sofern sie beteiligt sind. Veröffentlichungsmaterialien dürfen keine Manuskripte, API-Schlüssel, lokalen absoluten Pfade oder privaten Testsicherungen enthalten.

## <span id="route-one-share-the-package" class="project-doc-anchor" aria-hidden="true"></span><span id="option-1-installationsdatei-teilen" class="project-doc-anchor" aria-hidden="true"></span>Option 1: Installationsdatei teilen {#路径一-分享安装文件}

1. Erzeuge nach der [Entwicklungsanleitung](/de/workshop/develop) eine `.sfplugin`-Datei und bewahre den von `pack` ausgegebenen Prüfwert auf.
2. Stelle das Installationspaket an einem eigenen Downloadort bereit oder sende es den Nutzern über einen Kanal deiner Wahl. Füge eine Anleitung und den Prüfwert bei.
3. Die Nutzer laden die Originaldatei herunter, wählen in der Werkstatt **Aus Datei installieren**, wählen ein Werk oder eine Welt aus und aktivieren das Plugin. Gib bei Abhängigkeiten auch die genauen Versionen an.

Dieses Verfahren ist nicht von einem Verzeichnisserver abhängig. Eine ZIP-Datei mit dem Quellcode kann zusätzlich beigefügt werden, muss aber als „Für die Entwicklung; nicht direkt installierbar“ gekennzeichnet sein. SHA-256 dient zur Prüfung der Dateiintegrität und ist weder eine Signatur zur Bestätigung der Identität des Autors noch ein Nachweis einer Sicherheitsprüfung.

## <span id="route-two-maintain-a-community-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="option-2-das-community-verzeichnis-pflegen" class="project-doc-anchor" aria-hidden="true"></span>Option 2: Das Community-Verzeichnis pflegen {#路径二-维护社区目录}

Lege `catalog.json` und die Paketdateien unter einer statischen HTTPS-Adresse ab, die du kontrollierst, zum Beispiel:

```text
catalog.json
packages/yourname.chapter-checklist-0.1.0.sfplugin
```

Unten steht die Katalogvorlage. Ersetzen Sie die ID, die Version und die übrigen Werte durch die tatsächlichen Angaben aus dem Manifest des Installationspakets und `digest` durch den beim Paketieren ausgegebenen 64-stelligen Hexadezimal-Hash in Kleinbuchstaben. Platzhalterzeichenfolgen können nicht für die Installation verwendet werden.

```json
{
  "format": 1,
  "name": "Mein Plug-in-Katalog",
  "entries": [{
    "id": "yourname.chapter-checklist",
    "version": "0.1.0",
    "name": "Notiz mit Kapitel-Checkliste",
    "description": "Eine Checkliste für Kapitelüberarbeitungen im aktuellen Werk speichern",
    "author": "Dein Autorenname",
    "kind": "feature",
    "owner": "work",
    "url": "packages/yourname.chapter-checklist-0.1.0.sfplugin",
    "digest": "Durch den tatsächlichen 64-stelligen SHA256-Hash ersetzen",
    "dependencies": {}
  }]
}
```

Alle Abhängigkeiten müssen in ihren exakten Versionen im selben Katalog aufgeführt sein. Paket-URLs dürfen relativ zur Katalogadresse sein. Sie müssen die Dateibytes direkt zurückgeben, keine Anmeldeseite und keine Weiterleitung zum Download. Sowohl die Katalogserver als auch die Server für die Installationspakete müssen ursprungsübergreifende Lesezugriffe von der StoryForge-Website zulassen (CORS). Ein Katalog mit demselben Ursprung wie die lokale Anwendung kann die aktuelle HTTP-Adresse verwenden; externe Kataloge erfordern HTTPS.

Öffne im Browser in der Werkstatt „Community-Katalog hinzufügen“, gib die vollständige URL der JSON-Datei des Katalogs ein und klicke auf **Katalog lesen**. Schließe den Download ab, installiere die Abhängigkeiten und überprüfe die Aktivierung. Dass sich die Seite in einem neuen Tab öffnen lässt, heißt nicht, dass der Zugriff von einem anderen Origin funktioniert. Der gesamte Katalog darf weder 1 MB noch 1.000 Einträge überschreiten. Die Größenlimits für Pakete findest du in den Entwicklungsrichtlinien.

## <span id="route-three-request-official-listing" class="project-doc-anchor" aria-hidden="true"></span><span id="weg-3-antrag-auf-offizielle-aufnahme" class="project-doc-anchor" aria-hidden="true"></span>Weg 3: Antrag auf offizielle Aufnahme {#路径三-申请官方收录}

Erstelle im [StoryForge-Repository](https://github.com/yuanbw2025/storyforge) einen PR mit `main` als Zielbranch. Prüfe zuerst, ob der Host [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) enthält, und gib den tatsächlich getesteten Host-Commit sowie die getesteten API- und SDK-Versionen an.

Ergänzen Sie `entries` in `public/workshop/catalog.json` um zutreffende Metadaten, ohne vorhandene Einträge zu ändern. Verweisen Sie möglichst auf eine unveränderliche Datei, die unter Ihrer Kontrolle steht und über HTTPS erreichbar ist. Fügen Sie Quellcode, Lizenz, Screenshots, die tatsächlich getestete Version, Abhängigkeiten, Netzwerkfunktionen sowie Migrations- und Abnahmeprotokolle bei. Ein PR ist lediglich ein Antrag. Die Projektverantwortlichen entscheiden nach Prüfung der Genehmigung des Autors, der Funktionen, der Daten und der Vertriebsbedingungen über die Aufnahme. Eine automatische Veröffentlichung wird nicht zugesichert.

Beim Neuerstellen der offiziellen Beispiele bleiben die Einträge im Community-Katalog erhalten. Die Verantwortlichen müssen weiterhin die Unterschiede im Katalog, die Verfügbarkeit der Abhängigkeiten und die unveränderlichen Paketadressen prüfen. Der Generator ersetzt weder die Vertrauensprüfung noch die Inhaltsprüfung.

Wenn du nicht weißt, wie du einen PR einreichst, kannst du zunächst unter [Funktionsvorschläge](/de/feedback/feature) den Zweck des Plugins erläutern, den Quellcode und den Downloadlink angeben und das Wartungsteam um Hilfe bitten. Gib in öffentlichem Feedback keine Schlüssel oder privaten Entwürfe weiter.

## <span id="release-an-update" class="project-doc-anchor" aria-hidden="true"></span><span id="neue-version-veroffentlichen" class="project-doc-anchor" aria-hidden="true"></span>Neue Version veröffentlichen {#发布新版本}

Die ID beibehalten und die Version `x.y.z` erhöhen. Die Bytes der Dateien einer bereits veröffentlichten Version müssen unverändert bleiben. Auch bei reinen Textänderungen eine neue Version mit neuem Hashwert veröffentlichen und das alte Paket aufbewahren, damit ältere Werke wiederhergestellt werden können.

Bei Änderungen an der Datenstruktur muss die Schemaversion erhöht und eine reine Datenmigration implementiert werden. Stelle Protokolle zu Erfolg, Fehlschlag und Wiederherstellung bei der Migration von alten zu neuen Daten bereit. Die Definition darf sich bei gleicher Schemaversion nicht stillschweigend ändern. Lege bei der Aktualisierung von Abhängigkeiten die exakten Versionen fest und prüfe, ob die gebündelten Pakete zusammen lauffähig sind. Die Werkstatt führt keine automatischen Hintergrundaktualisierungen oder Migrationen durch und aktiviert neue Versionen nicht automatisch.

Erklären Sie die Reihenfolge: Verbraucherkomponente deaktivieren, Anbieterversion wechseln und dann die passende Verbraucherkomponente neu installieren. Fordern Sie Nutzer für das Upgrade nicht zum Löschen der Browserdatenbank auf. Geben Sie bei einer fehlerhaften Veröffentlichung die betroffenen Versionen und die Schritte zur Wiederherstellung bekannt. Erhalten Sie die Daten der Autoren und verdecken Sie das Problem nicht durch einen Dateiaustausch unter derselben Versionsnummer.
