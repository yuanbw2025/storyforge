# Tintengeist · Schreibassistent für eigene lange Erzählungen

`moling-atlas.png` wurde mit dem integrierten Bildgenerierungswerkzeug von Codex eigens für StoryForge erstellt. Bei der zweiten Bearbeitung mit dem Werkzeug wurde nur die Ausrichtung des gleichmäßig unterteilten Rasters korrigiert. Es wurden keine Figuren, kein Code und keine Assets aus here oder anderen Projekten verwendet. Erstellungsdatum: 2026-09-25.

- Bild: 1.254 × 1.254, transparentes RGBA, 3 Spalten × 2 Zeilen, 418 × 627 pro Zelle.
- Lesereihenfolge: Leerlauf, Zuhören, Nachdenken und Schreiben, Sprechen, Kandidat wartet auf Bestätigung, Fehler.
- Der Anwendungsstatus bestimmt alle Aktionen. CSS sorgt für leichte Bewegungen, die sich reduzieren lassen. Es handelt sich weder um eine Live2D-Skelettanimation noch um präzise Lippensynchronisation.
- Die Pfade werden über die BASE_URL der Anwendung geladen. Wenn der Avatar ausgeblendet ist, wird das Bild nicht gerendert.
- Die folgenden Prompts dokumentieren, wie die Grafiken erzeugt wurden. Sie sind keine Prompts für den Produktagenten und werden nicht zur Generierung von Romanen verwendet.

## Ursprünglicher Generierungsprompt

Use case: stylized-concept. Asset type: production-ready transparent character sprite atlas for StoryForge, a Chinese long-form writing app.
Create ONE square sprite atlas with an exact 3-column by 2-row grid of six equal portrait cells. Each cell is 2:3 aspect ratio, so the entire atlas is square. All six cells have a genuinely transparent alpha background, no panel borders, no ground, no checkerboard, no text, no labels, no watermarks. Keep each figure fully within her own cell with generous transparent margins and identical scale and foot baseline. No overlapping neighboring cells.
The same original adult female literary assistant in all six cells: a poised young adult ink-and-paper scholar, unmistakably adult, tasteful fully clothed Chinese-inspired contemporary fantasy outfit, teal and ivory layered dress with subtle antique-gold details, long dark teal hair tied with a simple ribbon, small feather-shaped gold hairpin, a slim ivory manuscript notebook and a calligraphy pen. Warm, observant and capable, not childish, not sexualized. Premium illustrated game character finish, delicate clean linework, elegant shapes, soft cel shading, highly readable at small UI size. Match a calm jade-green and warm-paper writing workspace. Do not copy any existing character.
Reading order of six distinct poses:
Top left: idle, relaxed welcoming smile, holding the notebook against her waist.
Top middle: listening attentively, one hand lightly near her ear, eyes attentive.
Top right: thinking and writing, glancing thoughtfully at the open notebook with pen poised.
Bottom left: speaking, gentle open-mouth conversational expression and open hand gesture.
Bottom middle: draft ready for review, cheerful modest smile presenting one manuscript page.
Bottom right: a recoverable problem, thoughtful concerned expression, hand resting on notebook, not crying or panicking.
This is a single animation sprite-sheet asset. Maintain exactly the same character identity, clothing, lighting, body proportions and baseline across all six cells. Transparent background everywhere outside the figures and their held props.

## Prompts zur Überarbeitung für mehr Konsistenz

Edit this existing transparent sprite atlas. Preserve exactly the same adult woman, illustration quality, six expressions, six poses, clothes, colors and transparent background. Change ONLY layout and scale to make it safe for exact CSS sprite cells. Keep a square canvas and exactly 3 columns by 2 rows of equal cells. The six figures must be substantially SMALLER, using only 80% of each cell's height and no more than 78% of each cell's width. Center each figure horizontally at exactly 1/6, 1/2 and 5/6 of canvas width. Top-row figures must have their entire heads and hairpins below 5% of canvas height and their feet above 45% of canvas height. Bottom-row figures must have their entire heads below 55% of canvas height and feet above 95% of canvas height. All hands, loose hair, sleeves and props must stay fully inside their own cell with transparent padding on every side. No element may touch canvas edges or cross a cell boundary. Exact equal grid spacing. No labels, no borders, no background, no shadows outside the figure. This is an asset alignment edit, not a character redesign.
