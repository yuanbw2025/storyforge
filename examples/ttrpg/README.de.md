# Originalwerke für Pen-&-Paper-Rollenspiele in StoryForge

Das erste Werk, „NebelHafen: Das letzte Licht“, verwendet die StoryForge-eigenen narrativen 2d6-Regeln. Die kreativen Vorgaben stehen in [creative-brief.md](fog-harbor/creative-brief.md), die Aufzeichnung zur Covererstellung in [cover-generation.md](fog-harbor/cover-generation.md). Das offizielle Distributionspaket liegt unter `public/games/fog-harbor/game.json`, und der Katalog ist mit dem tatsächlichen Hashwert verknüpft.

Aktuelle Prüfergebnisse, Prüfungen mit echten APIs und bekannte Grenzen findest du unter [Auslieferungsstatus des Werks](fog-harbor/production-status.md).

## Einstiegspunkt für Spieler starten

Verwende Node.js 24 und führe im Repository Folgendes aus:

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Öffne die vom Entwicklungsserver angezeigte Adresse und rufe die Seite „Pen-&-Paper-Rollenspiele“ auf. Im Abschnitt „Pen-&-Paper-Abenteuer“ darunter findest du Nebelhafen: Das letzte Licht und vorhandene Abenteuerspielstände. Du kannst auch ohne eigene Welt sofort spielen. Die separate Spieladresse `/storyforge/play` bleibt verfügbar. Spieler wählen direkt ein Abenteuer, konfigurieren ihre eigene Modell-API, wählen eine Figur und starten das Spiel.

Im Einzelspielermodus übernimmt die KI die Spielleitung, die übrigen Spielercharaktere und die NSC. Im lokalen Mehrspielermodus werden die Rollen reihum auf demselben Gerät weitergegeben. Private Informationen sind standardmäßig eingeklappt. Der Gerätebesitzer kann auf die lokalen Rohdaten zugreifen. Daher bietet die lokale Rollenübergabe ihm gegenüber keine kryptografische Vertraulichkeit.

Die Spieldaten werden im aktuellen Browser für die aktuelle Website-Adresse gespeichert. Beim Neuladen wird der aktuelle Fortschritt fortgesetzt. „Spiel speichern“ erstellt einen Kontrollpunkt, „Spiel laden“ erstellt einen neuen Zweig und lässt den bisherigen Fortschritt unverändert. Exportieren Sie vor dem Löschen der Browserdaten über die Datenverwaltung von StoryForge eine Sicherung des Arbeitsbereichs. API-Schlüssel werden in den lokalen Einstellungen verwaltet und gehören nicht in Spielpakete, Screenshots oder Git-Repositorys.

## Spieleraktionen

1. Akzeptiere die Spielvereinbarung und wähle deine Figur und die Art deiner Teilnahme.
2. Beschreibe deine Aktion und wähle, wie die Regeln angewendet werden sollen. Wenn du die Regeln nicht kennst, klicke auf „Zuerst die Spielleitung fragen“, lies den Vorschlag und entscheide dann selbst.
3. Die KI-Spielleitung reagiert auf bereits abgehandelte Aktionen und gibt Hinweise entsprechend den tatsächlichen Bedingungen preis. Das Ermittlungstagebuch hält die der Gruppe bekannten Hinweise fest.
4. Unter „Meine Geheimnisse“ kannst du persönliche Ziele einsehen oder der Spielleitung privat Fragen stellen. Private Fragen erscheinen nicht im öffentlichen Spielprotokoll.
5. Die Spieler entscheiden, wohin sie gehen, wie es ausgeht und wie sie auf Kosten reagieren, die eine persönliche Antwort erfordern. Du kannst jederzeit pausieren. Behebe nach einem API-Fehler das Konfigurationsproblem und klicke dann ausdrücklich auf „Fortsetzen“.

## Werke produzieren und veröffentlichen

Halten Sie diese Reihenfolge ein: „Welt bearbeiten → WorldRelease versiegeln → Briefing für das Tischrollenspiel, SourcePlan und Startfreigabe → Inhalte und Medien-Assets produzieren → Prüfung → ProductRelease → Distributionspaket“. Schreiben Sie weder Laufzeitstatus noch Testgespräche oder private Chats von Figuren in die Welt-Engine zurück.

Community-Einträge müssen auf das ursprüngliche, mit `verifyProductDistributionBundleV2` geprüfte Distributionspaket verweisen und den tatsächlichen `bundleHash` festhalten. Der Spielcode akzeptiert kein ungeprüftes JSON zur direkten Erstellung von Laufzeitinstanzen. Die vorhandenen Testdaten im Repository sind ausschließlich für Tests bestimmt und dürfen nicht umbenannt werden, um sie als reguläre Community-Werke zu verwenden.

Zur Übergabe der Erstveröffentlichung gehören die eingefrorene Weltquelle, das reguläre Vertriebspaket, das Cover und die erforderlichen Medien, Quellen- und Lizenzangaben, ein Protokoll tatsächlicher Spieltests von der Produktion bis zum Ende sowie bekannte Probleme und im Test ermittelte Aufrufstatistiken. Mit einem realen Anbieter wurde geprüft, dass der Prozess von der Welt zum Produkt und das Spiel bis zum Ende funktionieren. Diese Community-Vorschau ist dennoch keine Grundlage für die Aussage, die Kommerzialisierung sei abgeschlossen.
