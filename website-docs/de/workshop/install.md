---
title: Plugins installieren und verwenden
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="install-and-use-plugins" class="project-doc-anchor" aria-hidden="true"></span><span id="plugins-installieren-und-verwenden" class="project-doc-anchor" aria-hidden="true"></span>Plugins installieren und verwenden {#安装与使用插件}

Geltungsbereich: Entwicklervorschau für Plugins 1.0. Prüfe zuerst, ob deine Version die Werkstatt enthält. Den aktuellen Status findest du auf der [Startseite der Werkstatt](/de/workshop/). Verwende beim ersten Mal am besten ein separates Testwerk und exportiere vorab eine [vollständige Sicherung](/de/guides/backup-restore) deiner wichtigen Werke.

## <span id="open-workshop-and-try-the-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="die-werkstatt-offnen-und-ausprobieren" class="project-doc-anchor" aria-hidden="true"></span>Die Werkstatt öffnen und ausprobieren {#打开工坊并体验}

1. Öffnen Sie `workshop` direkt hinter dem Anwendungspfad Ihrer aktuellen StoryForge-Adresse. Wenn Ihre lokale Anwendung beispielsweise unter `http://localhost:5173/storyforge/` erreichbar ist, finden Sie die Werkstatt unter `http://localhost:5173/storyforge/workshop`. Behalten Sie Ihre eigene Domain, Ihren Port und Ihren Anwendungspfad bei, statt die Adresse anderer zu übernehmen.
2. Klicken Sie auf **Entwicklervorschau der Werkstatt aktivieren**. Danach können Sie die Werkstatt über die Startseite öffnen.
3. Wählen Sie unter **Plugins entdecken** entweder **Beispielwerk erstellen** oder **Beispielwelt erstellen**. Lesen Sie den Bestätigungshinweis und starten Sie dann die Erstellung. Dabei werden separate Testinhalte angelegt und ein Referenz-Plugin installiert, ohne die KI aufzurufen.
4. Probieren Sie im Werk „Schreibnotizen“ und in der Welt „Arbeitsbereich für Weltgeschichte“ aus. Speichern Sie einen Eintrag, laden Sie die Seite neu und prüfen Sie, ob der Eintrag noch vorhanden ist. Versuchen Sie dann, das Plugin zu deaktivieren.

**Erwartetes Ergebnis**: Die Notiz wird mit dem aktuellen Werk gespeichert. Der Verlaufsarbeitsbereich zeigt die Zeitleiste an; der Kalenderdienst liefert dafür das Datumsformat. Nach der Deaktivierung des Verlaufs-Plugins bleiben Inhalte, die bereits in den offiziellen Verlauf übernommen wurden, im offiziellen Bedienfeld einsehbar.

## <span id="install-a-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="ein-plug-in-installieren" class="project-doc-anchor" aria-hidden="true"></span>Ein Plug-in installieren {#安装一个插件}

### <span id="download-from-a-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="aus-dem-katalog-herunterladen" class="project-doc-anchor" aria-hidden="true"></span>Aus dem Katalog herunterladen {#从目录下载}

1. Suche unter **Plugins entdecken** nach dem Namen und prüfe Autor, Zweck, Zuordnung und Abhängigkeiten.
2. Klicke auf **Herunterladen und installieren**. Die Abhängigkeiten werden in den im Katalog angegebenen Versionen mit heruntergeladen. Der Code ist zu diesem Zeitpunkt noch nicht aktiviert.
3. Öffne **Installiert**. Wähle oben den Arbeitsbereich und je nach Zuordnung des Plugins **Aktuelles Werk** oder **Aktuelle Welt**.
4. Klicke auf **Aktivieren**, lies den Vertrauenshinweis und klicke dann auf **Vertrauen und aktivieren**.
5. Öffne die **Plugin-Werkbank** oder rufe die Seite **Weltgeschichte** oder **Handlungsverlauf** auf, die das Plugin ersetzt.

### <span id="install-a-shared-file" class="project-doc-anchor" aria-hidden="true"></span><span id="aus-einer-datei-installieren-die-dir-jemand-geschickt-hat" class="project-doc-anchor" aria-hidden="true"></span>Aus einer Datei installieren, die dir jemand geschickt hat {#从别人发来的文件安装}

Lade die vom Autor bereitgestellte Originaldatei `.sfplugin` herunter und klicke in der Werkstatt auf **Aus Datei installieren**. Entpacke die Datei nicht, um sie dann hineinzuziehen, und verwende weder ein Quellcode-ZIP noch ein Paket mit Entwicklungsmaterialien als Plugin-Paket. Falls es Abhängigkeiten gibt, besorge und installiere zuerst genau die vom Autor angegebenen Versionen. Aktiviere das Plugin dann wie oben beschrieben.

### <span id="read-a-community-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="community-verzeichnis-hinzufugen" class="project-doc-anchor" aria-hidden="true"></span>Community-Verzeichnis hinzufügen {#添加社区目录}

Gib unter **Plugins entdecken** die vom Autor bereitgestellte HTTPS-Adresse der JSON-Datei in das Adressfeld für den Community-Katalog ein und klicke auf **Katalog laden**. Gemeint ist die Adresse der Katalogdatei, nicht die Projektstartseite, eine GitHub-Dateiansicht oder eine Downloadseite. Beim Laden des Katalogs werden keine Plugins installiert, geschweige denn als vertrauenswürdig eingestuft oder aktiviert.

## <span id="update-disable-and-uninstall" class="project-doc-anchor" aria-hidden="true"></span><span id="aktualisierung-und-deaktivierung" class="project-doc-anchor" aria-hidden="true"></span>Aktualisierung und Deaktivierung {#更新与停用}

- **Deaktivieren**: Deaktiviere das Plugin für das aktuelle Werk oder die aktuelle Welt unter „Installiert“. Dadurch werden keine Datensätze gelöscht und andere Werke sind nicht automatisch betroffen.
- **Aktualisieren**: Erstelle zuerst eine Sicherung, deaktiviere dann die Plugins, die von diesem Plugin abhängen, und anschließend das Plugin selbst. Klicke nach der Installation des neuen Pakets auf **Zu dieser Version wechseln**. Aktiviere die Plugins nach erfolgreicher Migration wieder in der Reihenfolge ihrer Abhängigkeiten. Überschreibe keine Dateien, die der Autor bereits für dieselbe Version veröffentlicht hat.
- **Deinstallieren**: Entferne das installierte Paket aus dem Browser. Deine kreativen Daten bleiben erhalten. Ist das Paket in anderen Werken noch aktiviert, deaktiviere es zuerst in den jeweiligen Geltungsbereichen und versuche dann erneut, es zu deinstallieren.
- **Wiederherstellen**: Unter „Datenwiederherstellung und Vorgangsprotokoll“ kannst du frühere Datengenerationen einsehen. Wenn du ein älteres Paket benötigst, installiere die entsprechende Version. Neuere Änderungen aus der Zeit vor der Wiederherstellung bleiben dabei erhalten. Details findest du unter [Fehlerbehebung und Wiederherstellung](/de/workshop/troubleshooting).

## <span id="saving-and-moving-devices" class="project-doc-anchor" aria-hidden="true"></span><span id="speichern-und-gerate-wechseln" class="project-doc-anchor" aria-hidden="true"></span>Speichern und Geräte wechseln {#保存和换设备}

Plugin-Pakete werden in der lokalen Datenbank gespeichert, die zur aktuellen Adresse im Browser gehört. Jedes Werk und jede Welt speichert die eigenen Aktivierungseinstellungen und Datensätze. Beim Wechsel des Browsers, des Ports oder der Website-Adresse werden diese Daten nicht automatisch übertragen.

Eine vollständige Sicherung des Werks enthält Plug-in-Daten und Versionsverträge, aber **keine ausführbaren Plug-in-Pakete**. Bewahre beim Gerätewechsel die Sicherung und die ursprünglichen Installationspakete auf. Nach dem Import sind Plug-ins standardmäßig deaktiviert. Installiere die passenden Versionen erneut und bestätige, dass du ihnen vertraust. Frühere KI-Vorschläge und Werkzeugergebnisse bleiben schreibgeschützt erhalten. Alte externe Aufgaben werden nicht automatisch fortgesetzt.

## <span id="ai-and-external-tools" class="project-doc-anchor" aria-hidden="true"></span><span id="ki-oder-externe-werkzeuge-verwenden" class="project-doc-anchor" aria-hidden="true"></span>KI oder externe Werkzeuge verwenden {#使用-ai-或外部工具}

Für gewöhnliche Notizen und Zeitleisten muss kein Modell konfiguriert werden. Um ein KI-Plugin zu nutzen, konfigurieren Sie ein Modell und starten das Plugin ausdrücklich im Host-Panel. Prüfen und bearbeiten Sie anschließend die Vorschläge, bevor Sie das Speichern bestätigen. Unbestätigte Vorschläge gelten nicht als offizielle Inhalte. Die Kosten hängen vom verwendeten Modelldienst ab.

MCP-Werkzeuge zeigen das Ziel, die Parameter und die Bestätigungsansicht an. Externe Dienste müssen möglicherweise separat gestartet oder authentifiziert werden. Schreibe Host-Token nicht in Plug-in-Manifeste oder Sicherungen. Als Netzabfragen deklarierte Funktionen senden Anfragen an die jeweiligen Websites. Lies daher zuerst die Hinweise des Autors. Klicke bei Fehlern nicht blind wiederholt auf „Erneut versuchen“, sondern sieh dir die [Schritte zur Fehlerbehebung](/de/workshop/troubleshooting) an.
