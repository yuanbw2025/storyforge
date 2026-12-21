# Vorschau auf die neue Benutzeroberfläche

Dieses Verzeichnis enthält weiterhin 199 Beispielseiten mit freigegebenem Design. Die eigenständigen HTML-Vorschauen dienen weiterhin als visuelle Designreferenz. Die Produktivanwendung bindet diese Komponenten nicht mehr ein, und alle Produktrouten führen zu ihren jeweiligen tatsächlichen Seiten. Texte, Daten und Interaktionen in den Vorschauen dienen lediglich als Stilbeispiele.

- `src/catalog.ts` definiert Produkte, Seiten, Felder und interne Abdeckungskennungen.
- `src/PreviewApp.tsx` verwaltet den Anzeigezustand und die Dialoge; `src/main.tsx` ist der eigenständige HTML-Einstiegspunkt. Die eigenständige Vorschau verwendet Hash-Navigation, die Hauptanwendung verwendet React Router. Beide teilen keinen Laufzeitzustand der Seiten.
- Importiere weder den Zustandsspeicher noch die Datenbank, die KI, das Register oder die Fachdienste der Hauptanwendung. Registriere keinen Service Worker.
- Verwende die vorhandenen Beispielbilder in `public/demo-assets/mist-harbor` und `public/prototypes/tidewake-town/media` weiter. In diesem Verzeichnis kommen nur Hintergründe in Papieroptik für den Außenrahmen, Karten und einige lokale Beispielmaterialien hinzu.
- Die öffentliche Vorschau enthält weder die ursprünglichen Designreferenzbilder aus den Cloud-Dokumenten noch die internen Prüfunterlagen.

Vite verwendet einen eigenständigen HTML-Einstiegspunkt für den Build. Führe `npm run dev` aus und öffne dann `/storyforge/ui-preview/index.html#home/today`. `npm run build` prüft das TypeScript der Vorschau und erzeugt die Seite. Die eigenständige HTML-Vorschau startet weder die Anwendungsdatenbank noch greift sie auf die Routen der Produktionsanwendung zu. Für den Einstiegspunkt der Vorschau gelten weiterhin die bisherigen PWA-Ausschlussregeln.

Künftige Implementierungen müssen schrittweise und produktweise an die geltenden Verträge angebunden werden. Beispielstatus wie „Gespeichert“ und „Veröffentlicht“ stehen weder für tatsächliche Produktfunktionen noch für Ergebnisse von Schreibvorgängen.

## Neue App-Navigation

- `/storyforge/`: neue Startseite; `/storyforge/long`: Lange Erzählung mit bereits integrierten Funktionen.
- `/storyforge/short`, `/world`, `/script`, `/comic`, `/motion`, `/ttrpg`, `/chat`, `/town`, `/avg`, `/adventure` und `/openworld` (alle unter dem Basispfad `/storyforge`): die jeweiligen Produktseiten in der Produktiv-App. Ein optionales letztes Pfadsegment gibt die Seiten-ID an, zum Beispiel `/storyforge/short/intent`.
- Die Produktnamen und ihre Reihenfolge in der oberen Navigation stammen einheitlich aus `catalog.ts`. Die Produkte werden nicht mehr unter „Weitere Werke“ zusammengefasst.
- Bestehende Deep Links mit `?tab=...` werden ausschließlich durch die Kompatibilitätsauflösung der Produktiv-App zum aktuellen Produkteinstieg weitergeleitet. Die neue obere Navigation und der Link zurück zur Startseite umgehen die alte Übersicht.
- Beispielaktionen auf Vorschauseiten ändern nur den Zustand im Arbeitsspeicher: Sie erstellen keine Werke, übernehmen keine Inhalte und rufen keine Anwendungsmodelle auf. Seiteninhalte und Aktionen werden später für jedes Produkt einzeln ersetzt.

Die eigenständige statische Vorschau dient nur als Stilreferenz. Anzeigen wie „Gespeichert“ oder „Veröffentlicht“ sowie Beispielschaltflächen sind kein Nachweis für tatsächliche Produktfunktionen.
