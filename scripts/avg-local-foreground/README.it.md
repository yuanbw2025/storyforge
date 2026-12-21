# Processore locale del primo piano per AVG

Questo servizio locale facoltativo produce un risultato candidato di segmentazione e alpha matting per un’immagine AVG già prodotta. Usa Meta SAM 2.1 Hiera Tiny e la stima alfa in forma chiusa di PyMatting. Il servizio non dispone di un database StoryForge né di credenziali dei fornitori, non esegue inferenze via rete e non è autorizzato ad adottare o pubblicare risultati. Si associa solo all’interfaccia di loopback, accetta solo le origini locali di StoryForge configurate, mantiene in memoria una sola immagine per la durata di una richiesta e non salva né registra nei log i byte dell’immagine.

Il modello e l’ambiente Python si trovano fuori dal repository, in `~/.local/share/storyforge/avg-local-foreground`. Il codice del modello, il checkpoint, i pacchetti Python e gli input e output del modello non vengono inclusi nei commit. La fonte fissata e le informazioni sulla licenza sono registrate in `model-source.json`. All’avvio viene verificato l’hash SHA-256 del checkpoint.

## Setup

Usa Python 3.12 su Apple Silicon o su un altro host supportato con CPU o MPS. Il servizio non recupera né codice né pesi all’avvio.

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

Prima di importare SAM o PyTorch, il servizio verifica il commit Git fissato, il contenuto in byte del pacchetto `sam2/` e della configurazione sotto controllo di versione, nonché l’hash SHA-256 del checkpoint. Usa una copia di lavoro pulita di quel commit e fai puntare l’installazione in modalità modificabile alla stessa copia. Se Python risolve SAM da un’altra installazione, se SAM è già caricato nel processo o se il pacchetto controllato contiene file modificati, aggiuntivi o di cache, l’avvio non riesce. I file `__pycache__` esistenti rimangono intatti; se necessario, usa una copia di lavoro pulita separata. Il servizio copia i byte verificati del pacchetto in una directory temporanea privata del processo e, per tutta la sua durata, legge i moduli Python e la configurazione da questa istantanea. Le cache del bytecode di SAM non vengono né lette né generate. Le risposte alle richieste sulle funzionalità e di segmentazione riportano la revisione verificata del codice. L’hash atteso del checkpoint è registrato in `model-source.json`.

La procedura fissa per estrarre il primo piano usa un riquadro centrato per la persona, largo il 75% dell’immagine, e una fascia di quattro pixel di classificazione ignota attorno alla maschera SAM per PyMatting. È pensata per un soggetto centrato e non garantisce la qualità; i risultati con bassa confidenza o copertura implausibile vengono scartati. Ogni maschera alfa resta una proposta non ancora accettata, da verificare rispetto all’originale.

V4 mantiene su `/v1` il metodo originale che usa solo il riquadro di delimitazione. V5 usa `/v2` e confronta il risultato del solo riquadro con quello di un secondo prompt che aggiunge punti di primo piano centrati orizzontalmente al 16%, al 40%, al 72% dell’altezza dell’immagine. Registra tutte e sei le maschere, scarta quelle con un punteggio inferiore a 0,75 o con un’area al di fuori del 10%–90% dell’immagine, quindi seleziona la maschera idonea più grande (a parità di area contano il punteggio e poi l’ordine originale). Anche nel risultato dello scontorno la zona con alfa ≥ 128 deve coprire dal 10% al 90% dell’immagine. Questi controlli riducono i casi di maschere palesemente incomplete; sfondi complessi, soggetti decentrati e primi piani possono comunque non superare il controllo visivo. Le tavole con più persone devono prima essere suddivise in immagini individuali. Prima dell’inferenza del modello, V5 rifiuta le immagini il cui canale alfa contiene già pixel non completamente opachi; usa invece l’elaborazione sulla tela per preservare quel contorno senza segmentare i dati RGB nascosti.

V6 è una procedura distinta, selezionata esplicitamente su `/v3`, per una sola persona opaca e centrata su uno sfondo neutro, chiaro e stabile. Mantiene le identità di V4/V5 e usa gli stessi sei candidati SAM e le stesse versioni vincolate dei modelli. Le mediane al bordo dell’immagine sorgente devono essere almeno 180 in ogni canale, con uno scarto massimo tra canali pari a 8. Il P99 degli scarti in norma L∞ al bordo, calcolato con il metodo del rango più vicino, non deve superare 10; il raggio consentito è `max(8, 2*P99+4)`. Il riempimento per propagazione parte dal bordo e usa la connettività a quattro per raggiungere i pixel entro tale raggio con uno scarto tra canali non superiore a 8. Almeno il 95% dei campioni del bordo deve soddisfare i criteri; un’immagine sorgente composta interamente dallo sfondo viene rifiutata. Le aree racchiuse della maglia non vengono riempite solo perché hanno un colore simile a quello dello sfondo.

L’area di sfondo connessa viene rimossa dalla maschera selezionata e contrassegnata come sfondo noto nella trimappa di scontorno, limitata a 640 pixel. Se la rimozione supera il 15% della maschera selezionata, l’operazione viene rifiutata. Il valore alfa finale, alla risoluzione dell’immagine sorgente, viene forzato a zero nella stessa area connessa. Il browser calcola in modo indipendente l’hash RGB dell’immagine sorgente, le statistiche e l’hash esatto della maschera binaria 0/1 ottenuta per riempimento, li confronta con quelli del servizio e verifica il valore alfa decodificato per ogni pixel dell’area di riempimento. Discrepanze tra decodificatori, sfondi instabili e modifiche eccessive fanno fallire l’operazione, senza ricorrere a un modello sostitutivo né a un nuovo tentativo automatico. Anche se il controllo numerico viene superato, prima che l’autore adotti il risultato occorre esaminare capelli, pelle, abiti, fori e continuità.

## Run

Dopo la configurazione, dalla directory radice del repository:

```sh
bash scripts/avg-local-foreground/start.sh
```

Il server usa `127.0.0.1:5278`. Per impostazione predefinita, accetta richieste da `localhost` o `127.0.0.1` sulle porte locali 5196 e 1111 di StoryForge. Per usare un’altra porta di sviluppo locale, aggiungi esplicitamente la relativa origine di loopback; lo script di avvio passa queste opzioni al servizio:

```sh
bash scripts/avg-local-foreground/start.sh --origin http://127.0.0.1:5206
```

Ripeti `--origin` per ogni origine aggiuntiva. Sono accettate solo le origini nella forma canonica `http://localhost:PORT` o `http://127.0.0.1:PORT`; gli host remoti, le origini HTTPS, i percorsi e le credenziali vengono rifiutati. Imposta `AVG_SAM2_DEVICE=cpu` per selezionare esplicitamente la CPU; per impostazione predefinita si usa MPS se disponibile, altrimenti la CPU. Con MPS, per gli operatori non supportati è attivo il ripiego sulla CPU documentato da PyTorch e il resoconto riporta `mps+cpu-fallback`. Il mancato caricamento del dispositivo o del modello viene segnalato e non comporta il passaggio a un altro modello senza avviso.

`GET /v1/capabilities` riporta l’identità congelata di V4; `/v2/capabilities` fissa anche la strategia dei prompt e il controllo di ammissibilità di V5; `/v3/capabilities` fissa la regola per lo sfondo e il metodo di matting di V6. Gli endpoint corrispondenti `POST /v1/segment`, `/v2/segment` e `/v3/segment` ricevono i byte esatti dell’immagine, il loro hash, il tipo MIME, le dimensioni e un ID operazione monouso. Restituiscono quindi un’immagine candidata in formato PNG RGBA, con gli hash di modello, codice, checkpoint, sorgente, prompt, piano alfa, pixel e output codificato nelle intestazioni della risposta. V5 e V6 registrano tutte e sei le osservazioni sui candidati e l’esito della selezione deterministica. V6 aggiunge `X-SF-Neutral-Background`. Un rifiuto al controllo di plausibilità in V5 o V6 restituisce HTTP 422. Gli ID operazione riutilizzati vengono rifiutati in tutte le versioni; le inferenze simultanee vengono rifiutate anziché accodate o ripetute.

I test del protocollo e dell’identità della fonte usano modelli sintetici e copie di lavoro Git usa e getta. Eseguili con:

```sh
python3.12 -m unittest discover -s scripts/avg-local-foreground -p 'test_*.py'
```

I test del protocollo non consentono di trarre conclusioni sulla qualità visiva o commerciale. Valuta la grafica accettata nell’anteprima AVG ed esamina insieme l’originale e la versione candidata.
