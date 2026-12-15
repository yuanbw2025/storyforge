---
title: Plugin-Fehler und Wiederherstellung
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugin-troubleshooting-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="plugin-fehler-und-wiederherstellung" class="project-doc-anchor" aria-hidden="true"></span>Plugin-Fehler und Wiederherstellung {#插件故障与恢复}

Bewahre zuerst das Werk, das ursprüngliche Installationspaket und die Fehlermeldung auf. Lösche weder die Websitedaten noch IndexedDB und probiere keine unbekannte Migration direkt am eigentlichen Werk aus. Wie du eine vollständige Sicherung erstellst, erfährst du unter [Sichern und Wiederherstellen](/de/guides/backup-restore).

| Symptom | Zuerst prüfen | Nächster Schritt |
| --- | --- | --- |
| Kein Zugang zur Werkstatt | Enthält diese App-Version die Vorschau, und wurde der richtige App-Pfad geöffnet? | Öffne `/workshop` in dieser App und aktiviere die Entwicklervorschau. Für ältere Versionen siehe [Aktueller Stand](/de/workshop/). |
| Nach der Installation fehlen die Funktionen | Installation und Aktivierung sind getrennt. Ist das richtige Werk bzw. die richtige Welt ausgewählt? | Bestätige unter „Installiert“, dass du dem Plugin vertraust, und aktiviere es. Wechsle dann zum Arbeitsbereich oder zur entsprechenden Verlaufsseite. |
| Ein Inhaltspaket hat keine eigene Schaltfläche | Es hat keine Oberfläche zum Ausführen von Code. | Sieh unter „Gespeicherte Plugin-Inhalte“ nach. Eine eigene Oberfläche erfordert das entsprechende Funktionsplugin. |
| Abhängigkeit fehlt oder Version stimmt nicht überein | Das Plugin verlangt eine genaue Version, nicht irgendeine neuere Version. | Installiere die vom Autor angegebenen Abhängigkeiten. Ändere das Manifest nicht, um Kompatibilität vorzutäuschen. |
| Das Ziel wurde laut Meldung bereits ersetzt | Im selben Geltungsbereich ist für dasselbe Modul bereits ein Ersatz-Plugin aktiv. | Deaktiviere zuerst das bisherige Ersatz-Plugin und aktiviere erst dann das neue Plugin. |
| Katalogdownload fehlgeschlagen | Verweist die Adresse auf JSON oder das Rohpaket? Prüfe HTTPS, CORS, Weiterleitungen und den Prüfwert. | Bitte den Autor, die Bereitstellung zu korrigieren, oder beschaffe die vertrauenswürdige Originaldatei und installiere das Plugin daraus. Deaktiviere keine Sicherheitseinstellungen des Browsers. |
| Dateikonflikt bei gleicher Version | ID und Version sind identisch, aber die Dateien unterscheiden sich auf Byte-Ebene. | Der Autor sollte eine neue Version veröffentlichen. Überschreibe die vorhandene Version nicht. |
| Konflikt beim Speichern | Ein anderer Tab oder Vorgang hat den Datensatz bereits aktualisiert. | Kopiere zuerst den ungespeicherten Text, lade den neuesten Datensatz und führe die Änderungen manuell zusammen. Erzwinge kein Überschreiben. |
| Nach dem Browserwechsel fehlen Daten | Wurden Domain, Port, Browser oder Konfiguration geändert? | Kehre zur ursprünglichen Umgebung zurück, exportiere eine vollständige Sicherung und importiere sie in die neue Umgebung. Daten werden nicht automatisch zwischen Adressen synchronisiert. |
| Die KI hat nichts generiert oder das Ergebnis lässt sich nicht bestätigen | Prüfe die Modellkonfiguration, ob der Autor die Aufgabe gestartet hat und ob der Vorschlag abgelaufen ist. | Sieh im „KI-Aufgabenverlauf“ nach. Ist der Vorschlag abgelaufen oder das Ergebnis unbekannt, kläre erst den Status. Starte nicht wiederholt auf Verdacht einen neuen Versuch. |
| MCP-Werkzeuge sind nicht verfügbar | Läuft der Dienst? Prüfe Adresse, Protokoll, Werkzeugnamen, Authentifizierung und Netzwerkbeschränkungen des Browsers. | Prüfe die lokale Brücke oder den externen Dienst anhand der Plugin-Anleitung. Nicht unterstützte Funktionen wie Apps lassen sich nicht durch Ändern von Prompts aktivieren. |

## <span id="a-plugin-breaks-the-page" class="project-doc-anchor" aria-hidden="true"></span><span id="ein-plugin-verursacht-einen-fehler-auf-der-seite" class="project-doc-anchor" aria-hidden="true"></span>Ein Plugin verursacht einen Fehler auf der Seite {#插件导致页面报错}

Verwende zuerst den **abgesicherten Modus** der Werkstatt. Wenn sich die Seite nicht normal öffnen lässt, hänge `?safe-plugins=1` an die Werkstatt-Adresse deiner aktuellen Anwendung an. Sind bereits Abfrageparameter vorhanden, verwende stattdessen `&safe-plugins=1`. Beispiel: `http://localhost:5173/storyforge/workshop/installed?safe-plugins=1`. Ersetze die Beispieladresse durch deine eigene.

Beim sicheren Start werden Plug-ins vor der Auswertung der Module übersprungen. Deaktiviere das fehlerhafte Plug-in, verlasse den abgesicherten Modus und prüfe vertrauenswürdige Plug-ins einzeln. Wenn eine Endlosschleife in einem Plug-in die Seite bereits blockiert hat, schließe zuerst diesen Tab und öffne die Adresse für den sicheren Start direkt in einem neuen Tab. Der sichere Start kann einen bereits blockierten Hauptthread nicht beenden.

## <span id="upgrade-failure-or-older-content" class="project-doc-anchor" aria-hidden="true"></span><span id="wenn-das-upgrade-fehlschlagt-oder-sie-altere-inhalte-benotigen" class="project-doc-anchor" aria-hidden="true"></span>Wenn das Upgrade fehlschlägt oder Sie ältere Inhalte benötigen {#升级失败或需要旧内容}

1. Bewahre eine vollständige Sicherung sowie das alte und das neue Paket auf. Notiere die Plugin-ID, die Version und die Fehlermeldung.
2. Wenn die Migrationsprüfung oder die Transaktion fehlschlägt, soll die ursprüngliche Datengeneration erhalten bleiben. Umgehe den Fehler nicht, indem du Daten löschst oder die Schemaversion änderst.
3. Wähle unter „Installiert“ in **Datenwiederherstellung und Vorgangsprotokoll** eine verfügbare ältere Datengeneration aus. Fehlt das zugehörige Paket, installiere genau diese Version erneut.
4. Bei der Wiederherstellung werden die alten Inhalte in eine neue Datengeneration kopiert. Neuere Änderungen, die vor der Wiederherstellung vorgenommen wurden, werden nicht gelöscht. Prüfe danach die Inhalte und entscheide, ob du das Plugin aktivieren möchtest.
5. Ist das Plugin deaktiviert oder fehlt sein Paket, prüfe die ursprünglichen Datensätze unter „Plugin-Werkbank → Gespeicherte Plugin-Inhalte“. Dass die Datensätze sichtbar sind, bedeutet nicht, dass noch eine eigene Bearbeitungsoberfläche verfügbar ist.

Importierte frühere KI-Vorschläge und Werkzeugergebnisse bleiben ein schreibgeschützter Verlauf. Durch den Import werden keine Rechte zum Schreiben, Abfragen oder Abbrechen alter Aufgaben wiederhergestellt. Um im neuen Werk weiterzuarbeiten, starte ausdrücklich eine neue Aufgabe.

## <span id="submit-useful-feedback" class="project-doc-anchor" aria-hidden="true"></span><span id="so-gibst-du-hilfreiches-feedback" class="project-doc-anchor" aria-hidden="true"></span>So gibst du hilfreiches Feedback {#怎样提交有用的反馈}

Notiere die StoryForge-Version oder den Commit, die Plugin-ID, -Version und den Digest, den Browser und das Betriebssystem, das betroffene Werk oder die betroffene Welt, den Schritt, ab dem der Fehler auftritt, das erwartete und das tatsächliche Ergebnis sowie die Angabe, ob sich der Fehler in einem separaten Testwerk reproduzieren lässt. Füge einen Screenshot ohne sensible Angaben oder ein Minimalbeispiel bei.

Hänge keine echten privaten Entwürfe, keine vollständige Browserdatenbank und keine API-Schlüssel an. Wende dich bei Codeproblemen zuerst an den Autor des Plugins. Probleme mit der Schnittstelle der Host-Anwendung, der Installation oder der Datenwiederherstellung kannst du über das [Feedback-Center](/de/feedback/) melden. Nach einer Korrektur sollte der Autor dennoch die Versionsnummer erhöhen, damit Nutzer keine Ersatzdateien unbekannter Herkunft installieren müssen.
