<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="install-and-launch" class="project-doc-anchor" aria-hidden="true"></span><span id="installation-und-start" class="project-doc-anchor" aria-hidden="true"></span>Installation und Start {#安装与启动}

## <span id="anwendungssprache-wechseln" class="project-doc-anchor" aria-hidden="true"></span>Anwendungssprache wechseln {#切换应用语言}

Der aktuelle main-Branch bietet 简体中文, English, Français, Deutsch, Italiano und Español. Wählen Sie die Sprache unten in der Startseiten-Seitenleiste oder unter Allgemeine Einstellungen → Sprache → Anwendungssprache. Öffnen Sie auf Mobilgeräten zuerst das Startmenü. Prüfen Sie die aktualisierten Schaltflächen und Meldungen; die Auswahl bleibt beim Neuladen erhalten. Beim ersten Öffnen gilt die Browsersprache, bei nicht unterstützten Sprachen Englisch.

![In den Einstellungen ist Deutsch als Anwendungssprache ausgewählt](/images/tutorials/de/settings/language-settings.png)

Der Wechsel übersetzt keine Manuskripte, Werktitel, eigenen Vorlagen oder vorhandenen Modellantworten. Laufende Aufgaben mit mehreren Abschnitten behalten die beim Start festgelegte Sprache. Bearbeiten Sie erst die ursprüngliche Aufgabe und starten Sie dann ausdrücklich eine neue Aufgabe mit der neuen Sprache. Mitgelieferte Spiele und ihre eigenen Seiten behalten ihre jeweiligen Sprachen. Im oberen Sprachmenü der Wissensdatenbank stehen alle sechs Fassungen bereit.

## <span id="inkompatible-datenbankversion-beim-start" class="project-doc-anchor" aria-hidden="true"></span>Inkompatible Datenbankversion beim Start {#启动时提示数据库版本不兼容}

Bewahren Sie die Fehlermeldung und die ursprüngliche Umgebung. Löschen Sie weder die Datenbank noch Anwendungsdaten und wechseln Sie nicht ständig den Port. Stammt die Datenbank aus einer neueren Version, nutzen Sie eine kompatible neuere Anwendung unter der ursprünglichen Adresse oder im ursprünglichen Benutzerverzeichnis. Originale Sicherungen aufbewahren. Laden Sie nach der Korrektur über die Fehlerseite neu; bei weiterem Fehler Version und Diagnose melden. Die Korrektur begrenzt nur die Öffnungsversion und fügt keine Migration hinzu; siehe [Kompatibilität](/de/updates/compatibility).

## <span id="nach-dem-start-aus-dem-quellcode-einen-lokalen-agenten-verbinden" class="project-doc-anchor" aria-hidden="true"></span>Nach dem Start aus dem Quellcode einen lokalen Agenten verbinden {#源码启动后连接本地agent}

Der aktuelle Hauptzweig enthält StoryForge MCP. Öffnen Sie nach dem Start „Allgemeine Einstellungen → StoryForge MCP“, wählen Sie den Berechtigungsumfang und kopieren Sie die Clientkonfiguration. Lassen Sie das Autorisierungsfenster online. Die Verbindung allein startet keine Modellaufgabe. Folgen Sie der [MCP-Praxisanleitung](/de/guides/local-agent-mcp). Den Funktionsumfang des festgelegten Versionspakets finden Sie in den [Kompatibilitätshinweisen](/de/updates/compatibility).

## <span id="choose-a-run-method-before-downloading" class="project-doc-anchor" aria-hidden="true"></span><span id="wahle-vor-dem-download-eine-ausfuhrungsart" class="project-doc-anchor" aria-hidden="true"></span>Wähle vor dem Download eine Ausführungsart {#下载前先选一种运行方式}

- **Du möchtest die Anwendung einfach nutzen:** Wähle das Installationsprogramm oder die portable ZIP-Datei für dein Gerät. Entpacke das portable Paket vollständig und führe dann die darin enthaltene Startdatei aus. Führe keine Installationsbefehle für den Quellcode aus.
- **Du möchtest die Anwendung mit Git aktuell halten oder weiterentwickeln:** Folge der Anleitung für den Quellcode weiter unten und stelle sicher, dass Node.js 24 verfügbar ist. Auch die ZIP-Datei `Source code` enthält Quellcode. Sie ist kein portables Paket mit integrierter Laufzeitumgebung.
- **Du möchtest dir nur die Oberfläche ansehen:** Nutze die Demoseite weiter unten. Prüfe vor der eigentlichen kreativen Arbeit, welche Funktionen verfügbar sind und wo die Daten gespeichert werden.

Prüfen Sie nach dem Download von der offiziellen Release-Seite den Dateinamen und die Prüfsumme anhand von `SHA256SUMS.txt`. Unter Windows können Sie `Get-FileHash "heruntergeladene-datei" -Algorithm SHA256` verwenden, unter macOS `shasum -a 256 "heruntergeladene-datei"` und unter Linux `sha256sum "heruntergeladene-datei"`. Vergleichen Sie nur Dateien mit demselben Namen. Stimmen die Prüfsummen nicht überein, bewahren Sie den Downloadnachweis auf und überprüfen Sie die Quelle erneut. Setzen Sie die Installation nicht fort.

**Startanleitung für die portable Version.** Entpacken Sie das Archiv vollständig und öffnen Sie `README.de.txt` im obersten Ordner. Sechssprachige Pakete enthalten auch `README.txt` (Chinesisch), `README.en.txt`, `README.fr.txt`, `README.it.txt` und `README.es.txt`. Folgen Sie der Anleitung in Ihrer Sprache und lassen Sie das Serverfenster geöffnet. Bei einem Ladefehler hilft die [Startdiagnose](/de/guides/troubleshooting).

## <span id="update-an-existing-git-checkout" class="project-doc-anchor" aria-hidden="true"></span><span id="so-aktualisieren-sie-vorhandenen-quellcode-in-git" class="project-doc-anchor" aria-hidden="true"></span>So aktualisieren Sie vorhandenen Quellcode in Git {#已有-git-源码怎样更新}

Speichere zuerst dein Werk und exportiere eine vollständige Sicherung. Führe dann im Quellcodeverzeichnis `git status --short --branch` aus. Wenn es lokale Änderungen oder selbst angelegte Branches gibt, behalte sie bei und lass deinen lokalen Agenten die Unterschiede prüfen, statt sie zu überschreiben. Wenn der Arbeitsbaum sauber ist und der richtige Remote-Branch verfolgt wird, führe zuerst `git fetch --all --prune` aus und aktualisiere dann mit `git pull --ff-only`. Wird das Fast-Forward-Update abgelehnt, halte an und prüfe die Unterschiede zwischen den Branches. Verwende weder einen Reset noch einen erzwungenen Push, um den Hinweis zu beseitigen. Wenn sich Abhängigkeiten geändert haben, führe `npm ci` aus und starte die Anwendung anschließend wieder unter derselben Adresse.

Behalte die App-Daten auch bei einem Upgrade mit dem Installationspaket. Wenn du vom Browser zur Client-App wechselst, exportiere deine Werke zuerst und importiere sie anschließend. Sie werden auch mit demselben Konto nicht automatisch übertragen.


## <span id="email-login-in-new-clients" class="project-doc-anchor" aria-hidden="true"></span><span id="anmeldung-per-e-mail-im-neuen-client" class="project-doc-anchor" aria-hidden="true"></span>Anmeldung per E-Mail im neuen Client {#新版客户端邮箱登录}

Bei der ersten Nutzung der neuen Quellcodeversion oder eines Installationspakets mit dieser Funktion ist eine Anmeldung mit einem per E-Mail zugesandten Bestätigungscode erforderlich. Ein vorhandenes Community-Konto kann direkt verwendet werden; eine neue E-Mail-Adresse wird bei der ersten Bestätigung registriert. Downloads und das Klonen per Git bleiben öffentlich, ältere Installationspakete bleiben unverändert.

1. Öffne die App, gib deine E-Mail-Adresse ein und klicke auf „Bestätigungscode senden“.
2. Gib auf derselben Seite den Code aus der neuesten E-Mail ein und klicke auf „Bestätigen und fortfahren“. Falls keine E-Mail ankommt, prüfe den Spam-Ordner und warte, bis der Countdown abgelaufen ist, bevor du den Code erneut anforderst.
3. Du bleibst auf diesem Gerät angemeldet und kannst danach offline weiterarbeiten. Wenn du längere Zeit offline warst, dich abmeldest oder deine Kontositzung widerrufen wird, musst du dich erneut verifizieren.

Unter „StoryForge-Konto“ in den Einstellungen kannst du das Konto wechseln oder dich abmelden. Dein Konto synchronisiert lokale Werke nicht automatisch mit anderen Geräten. Ein Kontowechsel trennt oder löscht keine Werke, die bereits auf diesem Gerät vorhanden sind. Wenn ihr ein Gerät gemeinsam nutzt, verwendet getrennte Betriebssystemkonten. Falls die Anmeldung fehlschlägt, wähle „Zuerst vorhandene lokale Werke öffnen“, um deinen bestehenden Arbeitsbereich zu öffnen und weiter zu speichern und zu exportieren. Lösche zur Behebung von Anmeldeproblemen keine App-Daten.


## <span id="lokale-anmeldung-uber-quellcode-ports-und-desktop-teilen" class="project-doc-anchor" aria-hidden="true"></span>Lokale Anmeldung über Quellcode-Ports und Desktop teilen {#源码多端口与桌面共用本机登录}

Der Quellcode-Dienst, das Portable-Paket und der lokale Desktop-Dienst, die diese Stamm-Korrektur enthalten, können den Account-Cache des **aktuellen OS-Benutzers** teilen. Bestehende Anmeldezustände werden nach einem normalen Neustart des Dienstes wiederhergestellt; das Wechseln von Zweigen oder Ports erfordert keine erneute Authentifizierung. Regelmäßig gehostete Webseiten und Android verwenden weiterhin den ursprünglichen Login-Speicher.

- Kontoteilen bedeutet nicht Werkteilen: Werkbibliotheken und Modell-Einstellungen auf verschiedenen Browseradressen/-ports bleiben unabhängig. Vor dem Migrationsvorgang exportieren; nicht auf das Ändern des Ports zur Wiederherstellung von Werken verlassen.
- Beim Beenden wird der Zustand gespeichert; alte Fenster können abgemeldete Anmeldedaten nicht wiederherstellen; andere Fenster aktualisieren die Identität bei der Rückkehr in den Vordergrund. Verwenden Sie für geteilte Computer eigene Systembenutzer.
- Die Schaltfläche „Code senden“ auf der Anmeldeseite zeigt Hinweise zu Sendung, Abkühlung und vom Dienst bereitgestellten Gültigkeitsdauer an. Nach dem Aktualisieren des Tabs können Sie die Codeeingabe der ursprünglichen Anfrage fortsetzen; der Code selbst wird nicht gespeichert. Die E-Mail-Zustellungsgeschwindigkeit hängt weiterhin vom tatsächlichen E-Mail-Dienst ab.
- Bei einem Fehlschlagen des Schreibens des Kontocaches wird der Fehler beibehalten. Zuerst den lokalen Speicherstatus prüfen; keine Werke löschen oder zur Fehlerbehebung den Bestätigungscode wiederholt anfordern.

Siehe die PRs [#939](https://github.com/yuanbw2025/storyforge/pull/939), [#940](https://github.com/yuanbw2025/storyforge/pull/940) und [#956](https://github.com/yuanbw2025/storyforge/pull/956) für Implementierung und nachfolgende Wiederherstellungs-Korrekturen.

## <span id="current-stable-version-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span><span id="aktuelle-stabile-version-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span>Aktuelle stabile Version: v4.0.12 {#当前稳定版-v4-0-12}

Laden Sie [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) herunter und überprüfen Sie den Download anhand von `SHA256SUMS.txt`. Verwenden Sie unter Arch x86_64 `sudo pacman -U StoryForge-4.0.12-arch-x64.pkg.tar.zst`; unter anderen Linux-Distributionen können Sie die portable ZIP-Datei verwenden. Speichern Sie vor dem Upgrade Ihre Änderungen und exportieren Sie eine vollständige Sicherung. Behalten Sie beim Austausch der Anwendung das Benutzerverzeichnis bei. Einzelheiten finden Sie unter [Versionskompatibilität](/de/updates/compatibility).

<details>
<summary>Frühe Installationsanleitung (Archiv)</summary>

## <span id="november-21-released-v4-0-8-and-arch-desktop-package" class="project-doc-anchor" aria-hidden="true"></span><span id="_21-november-stabile-version-v4-0-8-und-desktop-paket-fur-arch" class="project-doc-anchor" aria-hidden="true"></span>21. November: Stabile Version v4.0.8 und Desktop-Paket für Arch {#_11月21日-正式-v4-0-8-与-arch-桌面包}

[v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) wurde offiziell veröffentlicht und enthält neu das Desktop-Paket `StoryForge-4.0.8-arch-x64.pkg.tar.zst` für Arch Linux x86_64. Lade `SHA256SUMS.txt` herunter und prüfe die Prüfsummen. Führe dann unter Arch `sudo pacman -U StoryForge-4.0.8-arch-x64.pkg.tar.zst` aus und bestätige die Installation, wenn das System danach fragt. Auf anderen Linux-Distributionen kannst du weiterhin die portable ZIP-Datei verwenden. Der mitgelieferte Starter, das Symbol und der Download von Updates in der App bleiben wie bisher zugänglich. Da dies die erste Arch-Version ist, gibt es noch kein Ergebnis zur Installation über eine ältere Version. Nicht alle Wayland- oder GPU-Konfigurationen wurden validiert.

Die Versionen für Windows, beide Mac-Versionen, die Android-Version und die portablen Pakete für alle vier Plattformen stehen auf derselben offiziellen Seite. Speichere vor dem Upgrade deine Arbeit und exportiere eine vollständige Sicherung. Installiere dann die neue Version über die vorhandene und behalte das Benutzerverzeichnis bei. v4.0.9 ist noch ein Entwurf; kommende Client-Funktionen wie die Nachverfolgung von Rückmeldungen warten auf die offizielle Veröffentlichung. Datumsangaben und den festgeschriebenen Quellcode findest du in den [Kompatibilitätshinweisen](/de/updates/compatibility).

## <span id="november-19-mainline-startup-and-arch-preparation" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-november-installationsverhalten-des-hauptzweigs-und-vorbereitung-fur-arch" class="project-doc-anchor" aria-hidden="true"></span>19. November: Installationsverhalten des Hauptzweigs und Vorbereitung für Arch {#_11月19日-主干安装行为与-arch-准备}

Im Hauptzweig steht die Nutzungsvereinbarung unten in den Einstellungen. Sie ist standardmäßig eingeklappt und offline lesbar. Beim ersten Start muss kein Kontrollkästchen mehr aktiviert werden. Das Anzeigen der Vereinbarung aktiviert die Berichterstattung nicht automatisch. Die Designkarten und Überschriften in den Einstellungen sind kompakter. Der Ablauf beim ersten Start bleibt in der veröffentlichten Version v4.0.7 unverändert. Grundlage: #467/#468.

Das Desktop-Paket `.pkg.tar.zst` für Arch Linux x86_64 sowie die Prüfung der Installation und der Updates mit pacman werden für v4.0.8 vorbereitet. Das Paket ist noch nicht offiziell veröffentlicht. Wähle für v4.0.7 unter Linux weiterhin die portable ZIP-Datei. Leite aus Release-Entwürfen nicht ab, welche Pakete zum Download verfügbar sind. Siehe [Versionskompatibilität](/de/updates/compatibility). Grundlage: #476.


</details>

Wähle auf der [Downloadseite der neuesten Version](https://github.com/yuanbw2025/storyforge/releases/latest) ein Installationspaket für den Client oder eine portable ZIP-Datei. Unter Windows und Mac kannst du den Desktop-Client installieren. Unter Android verwendest du die APK. Für Arch x86_64 steht ein Desktop-Paket zur Verfügung; für andere Linux-Distributionen verwendest du die portable ZIP-Datei. Das portable Paket enthält eine eigene Laufzeitumgebung und die integrierten Medienressourcen. Eine Entwicklungsumgebung muss daher nicht vorab installiert werden.

## <span id="windows-android-clients-in-development" class="project-doc-anchor" aria-hidden="true"></span>Clients für Windows, macOS und Android {#开发中的-windows-android-客户端}

[v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) ist offiziell erschienen und bietet Desktop-Installationsprogramme, ein Desktop-Paket für Arch, eine Android-APK und portable ZIP-Dateien für vier Plattformen. Die Veröffentlichung für iOS ist diesmal zurückgestellt. Speichern Sie vor dem Upgrade Ihre Änderungen und exportieren Sie eine vollständige Sicherung. Weitere Informationen finden Sie unter [Versionskompatibilität](/de/updates/compatibility).

| Gerät | Download-Datei | Installation |
|---|---|---|
| Windows x64 | `StoryForge-4.0.12-windows-x64-setup.exe` | Installationsprogramm ausführen |
| Mac mit Chip der M-Serie | `StoryForge-4.0.12-macos-arm64.dmg` | StoryForge in den Ordner „Programme“ ziehen |
| Mac mit Intel-Chip | `StoryForge-4.0.12-macos-x64.dmg` | StoryForge in den Ordner „Programme“ ziehen |
| Android | `StoryForge-4.0.12-android.apk` | App-Installationen aus dieser Downloadquelle zulassen und anschließend die Installation bestätigen |

Das Windows-Installationsprogramm hat noch kein Herausgeberzertifikat. Die macOS-Version ist lokal signiert und wurde von Apple noch nicht notarisiert. Das System kann verlangen, dass Sie das Öffnen ausdrücklich erlauben. Prüfen Sie zuerst die offizielle Veröffentlichungsquelle und die Prüfsumme. Deaktivieren Sie keine systemweiten Sicherheitsfunktionen.

Die Nutzungsvereinbarung befindet sich unten in den Einstellungen und lässt sich zum Offline-Lesen aufklappen. Durch das Anzeigen der Vereinbarung wird die Berichterstattung nicht automatisch aktiviert. Unter „Allgemeine Einstellungen → Probleme und Vorschläge“ kannst du Fehler melden oder Funktionen vorschlagen.

Die Anwendung sucht nach dem Start nach Updates. In den Einstellungen stehen außerdem „Nach Updates suchen“, „Update herunterladen“ und „Update installieren“ zur Verfügung. Speichern Sie Ihre Änderungen und schließen Sie Generierungsaufgaben vor der Installation ab. Führen Sie unter Windows das Installationsprogramm aus. Unter Android ist eine Systembestätigung erforderlich. Öffnen Sie unter macOS die heruntergeladene und geprüfte DMG-Datei und ersetzen Sie die alte Version im Ordner „Programme“. Schlägt die Suche oder der Download fehl, können Sie die aktuelle Version weiterverwenden.

Wenn du zum ersten Mal vom Browser zur App wechselst, exportiere zuerst die vollständige JSON-Datei und importiere sie dann ausdrücklich in der App. Browser und App speichern Werke getrennt. Zwischen Geräten findet keine automatische Synchronisierung statt. Bewahre vor einem Upgrade eine Sicherung auf und installiere das Update direkt über die vorhandene Version, ohne die App zu deinstallieren oder ihre Daten zu löschen. Unter Android müssen Modelldienste HTTPS verwenden. Eine lokale Codex-Anmeldung auf dem Computer und Ordnersicherungen können dort nicht verwendet werden. Lass die App bei längeren Generierungen im Vordergrund. Für das mobile Layout und den separaten Exportzugang gelten weiterhin die bestehenden Kompatibilitätseinschränkungen.

## <span id="portable-packages-no-node-js-installation" class="project-doc-anchor" aria-hidden="true"></span><span id="portables-paket-keine-installation-von-node-js-erforderlich" class="project-doc-anchor" aria-hidden="true"></span>Portables Paket: Keine Installation von Node.js erforderlich {#便携包-无需安装-node-js}

| Computer | Passende ZIP-Datei | Startdatei nach dem Entpacken |
|---|---|---|
| Windows (64 Bit) | `StoryForge-vX.Y.Z-windows-x64.zip` | Doppelklick auf `Start-StoryForge.cmd` |
| Mac mit Chip der M-Serie | `StoryForge-vX.Y.Z-macos-arm64.zip` | Doppelklick auf `Start-StoryForge.command` |
| Mac mit Intel-Chip | `StoryForge-vX.Y.Z-macos-x64.zip` | Doppelklick auf `Start-StoryForge.command` |
| Linux x64 | `StoryForge-vX.Y.Z-linux-x64.zip` | `bash Start-StoryForge.sh` im entpackten Ordner ausführen |

1. Laden Sie die passende ZIP-Datei für Ihren Computer herunter und **entpacken Sie zuerst den gesamten Ordner**. Starten Sie das Programm nicht direkt aus dem Archiv.
2. Öffnen Sie die entsprechende Startdatei. Node.js und die fertig gebaute Oberfläche sind bereits enthalten. Sie müssen `npm install` nicht ausführen.
3. Der Browser öffnet `http://localhost:1111/storyforge/`. Falls das nicht automatisch geschieht, rufen Sie die Adresse manuell auf.
4. Lassen Sie das Startfenster während der Nutzung weiterlaufen; drücken Sie zum Beenden `Ctrl+C`. Ist der Port belegt, beenden Sie zuerst den alten Dienst. Das Programm wechselt den Port nicht automatisch.

Falls macOS den Start per Doppelklick blockiert, führen Sie `bash Start-StoryForge.command` in einem Terminal im entpackten Verzeichnis aus. Falls das Entpackprogramm unter macOS oder Linux die Ausführungsberechtigungen nicht beibehalten hat, führen Sie zuerst `chmod +x runtime/node` aus. Das portable Paket ist kein signiertes Systeminstallationsprogramm.

Auf der Startseite kannst du integrierte Werke wie „Nebelhafen: Glocken der verlorenen Flut“ ohne Modell-API ausprobieren. Um mit KI zu arbeiten, [richte deinen eigenen Modelldienst ein](/de/getting-started/model-config). Das lokale Paket stellt einen Same-Origin-Proxy für Modellanbieter bereit. Um ein Codex-Abonnement zu verbinden, musst du die Codex CLI weiterhin separat installieren und dich dort anmelden. Die Paketierung ändert nichts am Reifegrad des Produkts: Vorschaufunktionen bleiben als solche gekennzeichnet.

Mit `SHA256SUMS.txt` auf der Release-Seite lässt sich prüfen, ob die ZIP-Datei vollständig heruntergeladen wurde. Die Datei `release.json` im Paket enthält die Version, den Quellcode-Commit, die Plattform und die Node.js-Prüfsumme.

## <span id="developers-or-other-architectures-run-the-source" class="project-doc-anchor" aria-hidden="true"></span><span id="fur-entwickler-oder-andere-architekturen-quellcode-verwenden" class="project-doc-anchor" aria-hidden="true"></span>Für Entwickler oder andere Architekturen: Quellcode verwenden {#开发者或其他架构-使用源码}

Der aktuelle Hauptzweig verwendet **Node.js 24.15.0 oder eine spätere 24.x-Patchversion** und npm. Führen Sie zuerst `node --version` aus, um zu prüfen; das Erfüllen der Hauptversion „24“ mit einem veralteten Patch kann die Build-Abhängigkeitsanforderungen immer noch nicht erfüllen. Führen Sie nach dem Aktualisieren von Node das Terminal neu aus und starten Sie im Quellverzeichnis `npm ci`:

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

Verwenden Sie unter Windows Git for Windows und wählen Sie einen kürzeren Verzeichnispfad. Der obige Klonbefehl aktiviert lange Pfade für dieses Repository vor dem Checkout. Wenn `Filename too long` oder ein schwerwiegender Checkout-Fehler auftritt, brechen Sie ab und führen Sie npm nicht aus. Behalten Sie das unvollständige Verzeichnis samt lokalen Änderungen bei und klonen Sie das Repository in ein neues Verzeichnis, damit keine Dateien überschrieben werden. `npm run dev` startet Vite jetzt nicht mehr, wenn wichtige Quelldateien oder Konfigurationen fehlen. Diese Prüfung garantiert nicht, dass alle Dateien vollständig sind. Siehe [Dokumentation zur Konfiguration von Git clone](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue).

Auch ohne Git kannst du das [aktuelle Quellcode-ZIP von main](https://github.com/yuanbw2025/storyforge/archive/refs/heads/main.zip) herunterladen und entpacken. Führe anschließend dieselben Befehle `npm ci` und `npm run dev` aus. Den Quellcode einer bestimmten Version findest du auf der Veröffentlichungsseite unter `Source code (zip)`.

Die Standardadresse lautet auch hier `http://localhost:1111/storyforge/`. Das Quellcode-ZIP enthält keine Abhängigkeiten; für deren Installation ist eine Internetverbindung erforderlich. Es handelt sich um eine andere Datei als das oben genannte portable ZIP.

## <span id="online-use-and-work-data" class="project-doc-anchor" aria-hidden="true"></span><span id="online-version-und-werkdaten" class="project-doc-anchor" aria-hidden="true"></span>Online-Version und Werkdaten {#在线版与作品数据}

Die [Online-Anwendung](https://yuanbw.vercel.app/storyforge/) hält derzeit noch eine ältere Kopie vor. Prüfe vor dem Upgrade unter [Versionskompatibilität](/de/updates/compatibility), welche Builds verifiziert wurden und welche Grenzen der Datenübergabe noch geprüft werden müssen. Auf der [Projekt-Demoseite der offiziellen Website](https://storyforge-lab.com/storyforge/) sind KI und externe Dienste deaktiviert. Sie eignet sich für einen ersten Blick auf die Oberfläche, ersetzt aber nicht die vollständige lokale Version.

Exportiere vor dem Upgrade eine [vollständige JSON-Sicherung](/de/guides/backup-restore) aus der alten Version. Deine Werke sind im aktuellen Browser gespeichert. Vorhandene Daten bleiben im selben Browser unter derselben Adresse `http://localhost:1111` verfügbar. Daten werden weder zwischen der Online- und der lokalen Version noch zwischen verschiedenen Adressen, Ports oder Browsern automatisch übertragen. Lösche für das Upgrade keine Websitedaten. Ein Export des Haupttexts ersetzt keine vollständige Sicherung.

Beim Lesen und Schreiben in lokalen Ordnern hängt die Nutzung mancher Funktionen davon ab, ob dein Browser die File System Access API unterstützt. Nächster Schritt: [Einstieg in fünf Minuten](/de/getting-started/quick-start).
