# Integrierte Beispielwerke

Beispiele sind auf der neuen Startseite unter „Beispielwerke“ und in der Werkbibliothek jedes Produkts zu finden. Nutzer müssen nicht zuerst ein Werk oder eine Welt erstellen.

| Kategorie | Verfügbare Inhalte | Aktuelle Nutzungsmöglichkeiten |
| --- | --- | --- |
| Kurze Erzählung | Salz wächst aus der Erinnerung, Regen fällt auf Pier sieben, Das Fundbüro um vier Uhr morgens, Gezeitenradio | Den vollständigen Text lesen, als Markdown herunterladen oder eine eigenständige Kopie zum Erleben der kurzen Erzählung erstellen |
| Drehbuch | Endstation der Nachtschicht, Rückerstattung in sieben Minuten, Ein Mord für ein Tael Silber, Tisch Null auf der Hochzeit | Die vollständigen Drehbücher lesen oder im Fountain-Format herunterladen |
| Comic | Bevor der Regen aufhört, Hast du Feuer?, Bevor die Schüsse fallen, Um vier Uhr morgens kommt der Mond Brot kaufen | Die eigentlichen Comicseiten lesen oder als PDF oder CBZ herunterladen |
| Animierter Comic | Echo des letzten Busses | Storyboards aus der Vorproduktion und Produktionspakete für jede Einstellung; noch kein fertiges Video |
| Arbeitsbereich für lange Erzählungen | Die 8 Originalwerke zu den oben genannten Drehbüchern und Comics | Die Originalwerke lesen oder bearbeitbare Kopien erstellen; die Originale sind kurze Erzählungen und werden nicht als vollständige lange Erzählungen gekennzeichnet |
| AVG | Nebelhafen: Die Glocke der verlorenen Tide | Integrierte Geschichte mit verzweigten Handlungspfaden, keine API erforderlich |
| Tischrollenspiel | Nebelhafen: Das letzte Licht | Mit dem Veröffentlichungspaket in `public/games` einen eigenständigen Spielstand erstellen; die Spielleitung muss ein Modell konfigurieren |
| KI-Kleinstadt | Nach dem Gezeitensaum-Leuchtturm: Rückflutstadt | Den Community-Prototyp in `public/prototypes` nutzen; nach der Installation kann man spielen und speichern. KI-Dialoge erfordern ein konfiguriertes Modell |

Beim Lesen eines statischen Beispiels wird nichts in die Datenbank des Nutzers geschrieben. Die vorhandenen Importdienste für Arbeitsbereiche oder Produkte werden nur aufgerufen, wenn der Nutzer ausdrücklich klickt, um eine Testkopie zu erstellen, das Spiel zu installieren oder es zu starten. Weder das ursprüngliche Beispiel noch das Originalwerk des Nutzers wird überschrieben. Der vollständige Text der kurzen Erzählung wird als importierter Haupttext in einem bearbeitbaren Entwurf gespeichert. Es werden keine Einträge zur KI-Produktion oder Veröffentlichung fingiert.

Von Welten abgeleitete Spiele verwenden eingefrorene Produkt-Releasepakete. Jedes Spiel hat eigene Spielstände und Medienressourcen und schreibt keine Daten in die Welt zurück. Bestehende Lizenzen und Herkunftshinweise der Community-Prototypen bleiben erhalten. Beispielinhalte werden bei Bedarf geladen. Die Präsentation zeigt echte Cover und Inhalte der Werke, keine Screenshots des alten Editors.

Der Einstiegspunkt der Implementierung ist `src/components/examples/ExampleLibrary.tsx`; als Quellen dienen weiterhin dieses Verzeichnis sowie `public/games`, `public/prototypes` und `public/demo-assets`. Neue Kopien von Community-Tischrollenspielen verwenden den Werktyp Tischrollenspiel. Früher importierte Veröffentlichungspakete sind ebenfalls in der Tischrollenspielbibliothek zu finden. Beim Spielen werden die ursprüngliche Spieltisch- und Checkpoint-Logik in der neuen Anwendungsoberfläche weiterverwendet. Es werden weder Tabellen noch Schemata oder zusätzliche Modellaufrufe hinzugefügt. Die Regressionstests in `tests/e2e/example-library.spec.ts` decken die Anzeige der leeren Bibliothek, Volltext und Download, Comics auf Mobilgeräten, die Isolation importierter Kopien, die Wiederherstellung aus Sicherungen, beschädigte Veröffentlichungspakete und den Einstieg ins eigentliche Spiel ab.
