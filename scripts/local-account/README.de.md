# lokale Kontodauerhaftigkeit

Quellcode-Checkouts, portable Pakete und die Desktop-Runtime teilen **nur** die Client-Identität des aktuellen OS-Benutzers. Branch-Ports, Browser-Profile, IndexedDB-Werke, KI-Einstellungen und Manuskripte bleiben unabhängig. Es werden keine Anmeldeinformationen in einem Repository, in einer Build-Ausgabe, einem Paket oder einem exportierten Werk geschrieben.

Die Loopback-Runtime stellt das Konto vor dem Laden des App-Eintrags wieder her. Der vorhandene E-Mail-Nachweis und der serverausgestellte opake Client-Token bleiben maßgeblich; dies fügt keinen anonymen Umgehung und keine Lieferanten/Dienstrollen-Anmeldedaten hinzu. Gewöhnliche gehostete Websites und Android behalten ihren bestehenden Herkunft/App-Speicher bei. Showcase-Builds und isolierte Playwright-Fixtures verwenden diese Brücke nicht.

Der private Cache befindet sich unter `StoryForgeAccount` in macOS Application Support, Windows LocalAppData oder `~/.local/share` auf Linux. Er ist nach dem Herkunftsdienst des Kontos abgegrenzt und verwendet auf POSIX-Systemen ein `0700`-Verzeichnis und atomare JSON-Dateien mit `0600`-Rechten. Windows verwendet die privaten LocalAppData-Berechtigungen des aktuellen Benutzers. Es handelt sich um einen lokalen Client-Anmeldungs-Cache und nicht um einen verschlüsselten Schlüsselbund; schützen Sie das OS-Konto entsprechend.
`STORYFORGE_ACCOUNT_STATE_DIR` wählt einen separaten Cache für isolierte Tests aus, und Desktop-`STORYFORGE_TEST_USER_DATA` erhält immer seinen eigenen Test-Cache.

Eine vorhandene Browser-Anmeldung wird nur in einen nie genutzten Cache übernommen. Abmelden schreibt eine leere Revision statt den Cache zu löschen; veraltete Zweige können die alten Zugangsdaten nicht wiederbeleben. Compare-and-Swap-Schreibungen serialisieren Anmeldungen/Abmeldungen und Konto-Wechsel. Andere Fenster aktualisieren die Identität beim Erhalten des Fokus oder bei sichtbaren Vordergrund-Checks. Aktive Editoren behalten Zugriff auf lokale Arbeiten, wenn die Identität nicht verfügbar wird. Serverseitige Widerruf/Ablaufdatum gelten weiterhin; die bestehende Client-Aktivitäts-Route erneuert gültige Sitzungen. Lokale/Netzwerkfehler löschen keine Anmeldung einer aktuellen Herkunft.

Der Endpunkt akzeptiert nur Loopback- und Same-Origin-JSON-Anfragen mit einem expliziten Header; er hat keine CORS-Berechtigung, keine Weiterleitungen und keine öffentliche/statische Datei-Route. Anfragen und Fehler protokollieren niemals Anmeldeinformationen oder private Pfade. Das Bootstrap enthält keine eingebetteten Benutzerdaten und wird mit „`no-store`“ und Same-Origin-Ressourcenrichtlinie ausgeliefert. Frames/Origins von Drittanbietern, LAN-Clients und bösartige Host-Header werden abgelehnt.

Checks:

```sh
node --test scripts/local-account/store.test.mjs scripts/local-account/bridge.test.mjs scripts/distribution/server.test.mjs
node --test scripts/local-account/browser-smoke.mjs
npx playwright test --config playwright.account.config.ts
```

Der Browser-Smoke-Test verwendet frische Testprofile, zwei unabhängige Loopback-Ursprünge, neu startende Laufzeitumgebungen und ein einmaliges privates Verzeichnis. Es werden keine echten E-Mails gesendet und das Browserprofil des Benutzers wird niemals abgefragt. Die Erstellung von Produktionspaketen enthält nur den Laufzeitcode. Laufende Entwicklungsserver müssen normal neu gestartet werden, um eine neu installierte Brücke zu laden; dieser Modul erzwingt den Neustart von keinen Diensten.

Die Store-Regressionsstesteinjungen Fehler ausschließlich in Wegwerf-Testobjekte. Sie prüfen die strengen Identitätsfeldtypen, die Freigabe eines besitzenden Schlüssels nach einem fehlgeschlagenen Besitzerstempel sowie die Beibehaltung sowohl der Schreib- als auch der Bereinigungsfehler. Ein Bereinigungsfehler nach einem atomaren Umbenennen bleibt eine unbestätigte Operation, niemals ein Erfolg oder ein verstecktes Wiederholen.