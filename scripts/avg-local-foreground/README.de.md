# Lokaler Vordergrundprozessor für AVG

Dieser optionale lokale Dienst erstellt einen Segmentierungs- und Alpha-Matting-Kandidaten für ein bereits erzeugtes AVG-Bild. Er verwendet Meta SAM 2.1 Hiera Tiny und die Alpha-Schätzung in geschlossener Form von PyMatting. Der Dienst hat weder eine StoryForge-Datenbank noch Zugangsdaten für Anbieter, führt keine Inferenz über das Netzwerk durch und ist nicht befugt, Ergebnisse zu übernehmen oder zu veröffentlichen. Er bindet sich ausschließlich an die Loopback-Schnittstelle, akzeptiert nur konfigurierte lokale StoryForge-Ursprünge, hält für die Dauer einer Anfrage genau ein Bild im Arbeitsspeicher und speichert oder protokolliert keine Bildbytes.

Das Modell und die Python-Umgebung liegen außerhalb des Repositorys unter `~/.local/share/storyforge/avg-local-foreground`. Modellcode, Checkpoint, Python-Pakete sowie Modelleingaben und -ausgaben werden nicht eingecheckt. Die festgeschriebene Quelle und die Lizenzinformationen sind in `model-source.json` dokumentiert. Beim Start wird die SHA-256-Prüfsumme des Checkpoints überprüft.

## Setup

Verwende Python 3.12 auf Apple Silicon oder einem anderen unterstützten Host mit CPU oder MPS. Der Dienst ruft beim Start weder Code noch Gewichte ab.

```sh
BASE="$HOME/.local/share/storyforge/avg-local-foreground"
mkdir -p "$BASE/models"
python3.12 -m venv "$BASE/venv"
"$BASE/venv/bin/python" -m pip install -r scripts/avg-local-foreground/requirements.txt
git clone https://github.com/facebookresearch/sam2.git "$BASE/sam2-source"
git -C "$BASE/sam2-source" fetch --depth 1 origin 2b90b9f5ceec907a1c18123530e92e794ad901a4
git -C "$BASE/sam2-source" checkout --detach 2b90b9f5ceec907a1c18123530e92e794ad901a4
SAM2_BUILD_CUDA=0 "$BASE/venv/bin/python" -m pip install -e "$BASE/sam2-source" --no-deps
curl --fail --location --output "$BASE/models/sam2.1_hiera_tiny.pt" \
  https://dl.fbaipublicfiles.com/segment_anything_2/092824/sam2.1_hiera_tiny.pt
shasum -a 256 "$BASE/models/sam2.1_hiera_tiny.pt"
```

Vor dem Import von SAM oder PyTorch prüft der Dienst den festgelegten Git-Commit, den Byteinhalt des versionierten Pakets `sam2/` und der Konfiguration sowie den SHA-256-Hash des Checkpoints. Verwende einen sauberen Checkout dieses Commits und richte die bearbeitbare Installation so ein, dass sie auf genau diesen Checkout verweist. Wenn Python SAM aus einer anderen Installation auflöst, SAM bereits im Prozess geladen ist oder das geprüfte Paket geänderte, zusätzliche oder Cache-Dateien enthält, schlägt der Start fehl. Vorhandene `__pycache__`-Dateien bleiben unverändert. Verwende bei Bedarf einen separaten sauberen Checkout. Der Dienst kopiert die verifizierten Paketdaten bytegetreu in ein prozesseigenes temporäres Verzeichnis und liest die Python-Module und die Konfiguration während seiner gesamten Laufzeit aus dieser Momentaufnahme. SAM-Bytecode-Caches werden weder gelesen noch erzeugt. Die Antworten auf Funktions- und Segmentierungsanfragen geben die verifizierte Coderevision an. Der erwartete Hash des Checkpoints ist in `model-source.json` hinterlegt.

Das feste Verfahren zur Vordergrundextraktion verwendet einen zentrierten Personenrahmen mit 75 % der Bildbreite und für PyMatting einen vier Pixel breiten Streifen mit unbekannter Zuordnung um die SAM-Maske. Es ist für ein mittiges Motiv ausgelegt und garantiert keine Qualität. Ergebnisse mit geringer Konfidenz oder unplausibler Abdeckung werden verworfen. Jede Alphamaske bleibt ein noch nicht angenommener Vorschlag, der mit dem Original abgeglichen werden muss.

V4 behält unter `/v1` das ursprüngliche Verfahren bei, das nur den Begrenzungsrahmen nutzt. V5 verwendet `/v2` und vergleicht das Ergebnis für den Rahmen allein mit dem eines zweiten Prompts, der bei 16 %, 40 % und 72 % der Bildhöhe jeweils einen horizontal zentrierten Vordergrundpunkt ergänzt. V5 erfasst alle sechs Masken, verwirft Masken mit einem Score unter 0,75 oder einem Flächenanteil außerhalb von 10–90 % und wählt dann die größte zulässige Maske (bei Gleichstand entscheiden der Score und danach die ursprüngliche Reihenfolge). Auch beim Freistellungsergebnis müssen 10–90 % der Bildfläche einen Alphawert ≥ 128 haben. Diese Prüfungen verringern die Zahl offensichtlich unvollständiger Masken; komplexe Hintergründe, außermittige Motive und Nahaufnahmen können bei der Sichtprüfung weiterhin durchfallen. Bögen mit mehreren Personen müssen zuerst in Einzelbilder aufgeteilt werden. V5 lehnt Bilder, deren Alphakanal bereits nicht vollständig deckende Pixel enthält, vor der Modellinferenz ab. Verwenden Sie stattdessen die Verarbeitung auf der Zeichenfläche, um die vorhandene Kontur zu erhalten, anstatt verborgene RGB-Daten zu segmentieren.

V6 ist ein separates, ausdrücklich ausgewähltes Verfahren unter `/v3` für eine einzelne, mittig platzierte, nicht transparente Person vor einem stabilen, hellen, neutralen Hintergrund. Es behält die Identitäten von V4/V5 bei und verwendet dieselben sechs SAM-Kandidaten und dieselben festgelegten Modellversionen. Die Medianwerte am Rand des Quellbilds müssen in jedem Kanal mindestens 180 betragen, bei einer maximalen Kanalspreizung von 8. Das nach der Nearest-Rank-Methode bestimmte P99 der L∞-Abweichungen am Rand darf höchstens 10 betragen; der zulässige Radius ist `max(8, 2*P99+4)`. Vom Rand aus werden über die Vierer-Nachbarschaft alle erreichbaren Pixel innerhalb dieses Radius mit einer Kanalspreizung von höchstens 8 gefüllt. Mindestens 95 % der Randstichproben müssen die Kriterien erfüllen; ein Quellbild, das vollständig aus Hintergrund besteht, wird abgelehnt. Eingeschlossene Bereiche eines Oberteils werden nicht allein deshalb gefüllt, weil ihre Farbe der Hintergrundfarbe ähnelt.

Der zusammenhängende Hintergrundbereich wird aus der ausgewählten Maske entfernt und in der auf 640 Pixel begrenzten Matting-Trimap als bekannter Hintergrund markiert. Würden mehr als 15 % der ausgewählten Maske entfernt, wird der Vorgang abgelehnt. In demselben zusammenhängenden Bereich wird der endgültige Alphawert in der Auflösung des Quellbilds auf 0 gesetzt. Der Browser berechnet eigenständig den RGB-Hash des Quellbilds, die Statistiken und den exakten Hash der binären 0/1-Flutfüllmaske. Er gleicht sie mit den Werten des Dienstes ab und prüft den dekodierten Alphawert jedes Pixels im Flutfüllbereich. Abweichungen zwischen Decodern, instabile Hintergründe und übermäßige Änderungen führen zum Fehlschlag, ohne Ersatzmodell oder automatischen Neuversuch. Auch wenn die numerische Prüfung bestanden ist, müssen Haare, Haut, Kleidung, Löcher und Kontinuität geprüft werden, bevor der Autor das Ergebnis übernimmt.

## Run

Nach der Einrichtung im Stammverzeichnis des Repositorys:

```sh
bash scripts/avg-local-foreground/start.sh
```

Der Server verwendet `127.0.0.1:5278`. Standardmäßig akzeptiert er Anfragen von `localhost` oder `127.0.0.1` auf den lokalen StoryForge-Ports 5196 und 1111. Wenn Sie einen anderen lokalen Entwicklungsport verwenden möchten, fügen Sie den entsprechenden Loopback-Ursprung ausdrücklich hinzu. Das Startskript gibt diese Optionen an den Dienst weiter:

```sh
bash scripts/avg-local-foreground/start.sh --origin http://127.0.0.1:5206
```

Wiederhole `--origin` für jede weitere Origin. Akzeptiert werden nur Origins in der kanonischen Form `http://localhost:PORT` oder `http://127.0.0.1:PORT`; entfernte Hosts, HTTPS-Origins, Pfade und Zugangsdaten werden abgelehnt. Setze `AVG_SAM2_DEVICE=cpu`, um die CPU ausdrücklich auszuwählen. Standardmäßig wird MPS verwendet, sofern verfügbar, andernfalls die CPU. Bei MPS ist für nicht unterstützte Operatoren der von PyTorch dokumentierte CPU-Fallback aktiviert; das Ausführungsprotokoll weist `mps+cpu-fallback` aus. Schlägt das Laden eines Geräts oder Modells fehl, wird der Fehler gemeldet. Das Modell wird nicht stillschweigend gewechselt.

`GET /v1/capabilities` meldet die eingefrorene V4-Identität; `/v2/capabilities` legt zusätzlich die Prompt-Strategie und die Zulassungsprüfung von V5 fest; `/v3/capabilities` legt die Hintergrundregel und das Matting-Verfahren von V6 fest. Die zugehörigen Endpunkte `POST /v1/segment`, `/v2/segment` und `/v3/segment` nehmen die exakten Bildbytes, ihren Hash, den MIME-Typ, die Abmessungen und eine einmalig verwendbare Vorgangs-ID entgegen. Sie geben dann ein Kandidatenbild als RGBA-PNG zurück, mit den Hashes für Modell, Code, Checkpoint, Quelle, Prompt, Alpha-Ebene, Pixel und kodierte Ausgabe in den Antwortheadern. V5 und V6 protokollieren alle sechs Kandidatenbeobachtungen und das Ergebnis der deterministischen Auswahl. V6 ergänzt `X-SF-Neutral-Background`. Lehnt die Plausibilitätsprüfung in V5 oder V6 einen Kandidaten ab, wird HTTP 422 zurückgegeben. Wiederverwendete Vorgangs-IDs werden versionsübergreifend abgelehnt; gleichzeitige Inferenzanfragen werden abgelehnt, statt in eine Warteschlange gestellt oder erneut ausgeführt zu werden.

Die Tests für das Protokoll und die Quellidentität verwenden synthetische Modelle und temporäre Git-Checkouts. Führe sie so aus:

```sh
python3.12 -m unittest discover -s scripts/avg-local-foreground -p 'test_*.py'
```

Protokolltests lassen keine Aussage über die visuelle oder kommerzielle Qualität zu. Beurteile die angenommenen Grafiken in der AVG-Vorschau und prüfe das Original und den Kandidaten gemeinsam.
