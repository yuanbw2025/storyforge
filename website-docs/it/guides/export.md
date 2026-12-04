<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="export-delivery-and-sharing" class="project-doc-anchor" aria-hidden="true"></span><span id="esportazione-consegna-e-condivisione" class="project-doc-anchor" aria-hidden="true"></span>Esportazione, consegna e condivisione {#导出、交付与分享}

## <span id="choose-the-entry-and-file-for-your-delivery-goal" class="project-doc-anchor" aria-hidden="true"></span><span id="scegliere-il-punto-di-accesso-e-i-file-in-base-a-cosa-consegnare" class="project-doc-anchor" aria-hidden="true"></span>Scegliere il punto di accesso e i file in base a cosa consegnare {#按交付目标选择入口与文件}

| Cosa voglio fare | Come procedere | Cosa controllare dopo l’esportazione |
| --- | --- | --- |
| Far leggere a qualcuno un’opera di narrativa lunga | Vai a Narrativa lunga → Versioni ed esportazione, poi scegli il testo principale in Markdown o TXT | Ordine di volumi e capitoli, inizio e fine, paragrafi e formattazione |
| Ripristinare un intero spazio di lavoro | Vai a Home → Dati e backup, seleziona lo spazio di lavoro ed esporta il progetto completo in JSON | Il file viene scaricato correttamente; il ripristino crea una copia indipendente |
| Condividere la versione definitiva di un’opera di narrativa breve | Pubblica l’opera dopo aver completato i controlli, poi seleziona la versione corrispondente da esportare | Numero di versione, testo principale, revisione editoriale e lista di controllo per la consegna |
| Passare la sceneggiatura a un altro software | Pubblica prima una versione immutabile della sceneggiatura, poi scegli Fountain, FDX o la stampa in PDF | Scene, personaggi, dialoghi e interruzioni di pagina |
| Consegnare un fumetto | Decidi prima se consegnare la versione storyboard o quella visiva, quindi scegli un formato supportato da quella versione | Ordine delle pagine, immagini mancanti, dialoghi e caratteri tipografici |
| Realizzare un fumetto animato con uno strumento esterno | Usa il pacchetto di adattamento allo strumento per copiare i prompt inquadratura per inquadratura e organizzare i materiali di riferimento | Slot, versioni dei materiali, durata, stato iniziale e finale |
| Condividere o provare un’opera interattiva | Nella pagina di pubblicazione del prodotto, seleziona una versione che ha superato i controlli | Verifica che sia effettivamente supportato un pacchetto giocabile o un’esportazione autonoma; controlla a parte i salvataggi di gioco |

Ogni volta, controlla prima l’opera corrente e il selettore della versione, poi fai clic sul pulsante del formato. Se il pulsante non è disponibile, verifica se mancano elementi o se la pubblicazione è ancora in sospeso. Non cambiare l’estensione di un backup per farlo passare per un pacchetto giocabile. Prima della prima consegna, apri una copia in un altro lettore o in uno strumento di destinazione consentito per verificare che chi riceve il file possa leggerlo.

**Non inviare la tua unica copia di backup a un gruppo pubblico.** La copia di lettura, il JSON di pubblicazione, il pacchetto di condivisione del mondo, il pacchetto dell’area di lavoro e il JSON completo hanno contenuti diversi. Se devi poter ripristinare il tuo lavoro, conserva anche un [backup completo](/it/guides/backup-restore).


## <span id="recommended-delivery-sequence" class="project-doc-anchor" aria-hidden="true"></span><span id="ordine-di-consegna-consigliato" class="project-doc-anchor" aria-hidden="true"></span>Ordine di consegna consigliato {#推荐交付顺序}

1. Verifica l’opera e la versione attualmente selezionate.
2. Gestisci le proposte non confermate, i contenuti mancanti e i problemi bloccanti.
3. Salva le versioni di pubblicazione o le voci della cronologia necessarie.
4. Dopo l’esportazione, apri il file e controlla a campione l’inizio, la fine e i contenuti chiave.
5. Conserva separatamente una copia di backup completa.

«Pubblicare» significa in genere conservare una versione locale immutabile. Non significa che l’opera compaia automaticamente su un sito web pubblico.

Il JSON di pubblicazione di un’opera di narrativa breve conserva il manifesto di consegna congelato. Non equivale né al JSON completo del progetto esportato dalla gestione dei dati né al pacchetto dell’area di lavoro `.storyforge.json`. Per i formati dei file, le risorse multimediali incluse e il punto da cui avviare il ripristino, consulta [Salvataggio, backup e ripristino](/it/guides/backup-restore).

## <span id="before-sharing" class="project-doc-anchor" aria-hidden="true"></span><span id="prima-di-condividere" class="project-doc-anchor" aria-hidden="true"></span>Prima di condividere {#分享之前}

Verifica i diritti d’uso dei testi originali, delle immagini, dell’audio e dei materiali di riferimento. Un backup completo può contenere bozze private, proposte e registri di esecuzione. I file adatti al ripristino non sono necessariamente adatti alla condivisione pubblica.

Il pacchetto di adattamento in fumetto animato va ancora importato in uno strumento video esterno; completare lo storyboard del fumetto non significa che la versione visiva disponga già di tutte le immagini.

Continua a leggere: [Significato delle versioni](/it/concepts/versions) · [Privacy](/it/guides/privacy).

## <span id="november-25-actual-markdown-export" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-esportazione-effettiva-in-markdown" class="project-doc-anchor" aria-hidden="true"></span>25 novembre: esportazione effettiva in Markdown {#_11月25日-实际-markdown-导出}

L’esportazione Markdown della narrativa lunga serializza il contenuto effettivo dei capitoli, preservando titoli, elenchi e corpo del testo. La formattazione sicura priva di un equivalente in Markdown può essere mantenuta come frammenti HTML, con questa nota nel file: «Per ripristinare tutta la formattazione, usa un backup completo del progetto». L’esportazione viene espressamente rifiutata se il vecchio HTML non è sicuro o non può essere rappresentato in modo sicuro. Il manoscritto resta intatto; in alternativa puoi usare una copia di lettura in TXT o un backup completo del progetto. Dopo l’esportazione, apri il file e controlla l’inizio, la fine, gli elenchi e la formattazione importante. Il file Markdown non sostituisce un pacchetto di ripristino completo. In base a #593.

Decidi prima se vuoi «farlo leggere ad altri», «continuare a lavorarci con altri strumenti» o «ripristinare l’intero progetto in seguito».

| Prodotto | Modalità principali di consegna | Controlli prima della consegna |
| --- | --- | --- |
| Narrativa lunga | Testo principale in Markdown o TXT, backup in JSON | Ordine dei capitoli e testo effettivo |
| Narrativa breve | Markdown, TXT o JSON | Verifica del completamento, testo principale, revisione editoriale e versioni |
| Sceneggiatura | Fountain, FDX o stampa | Scene, formattazione, fonti e doppia revisione |
| Fumetto | PNG, WebP, CBZ o PDF, a seconda della versione | Versione storyboard o visiva, immagini e lettering |
| Materiali per fumetti animati | Pacchetti di prompt e materiali di riferimento adattati agli strumenti | Inquadrature, versioni dei materiali e vincoli degli strumenti di destinazione |
| Mondo | Pacchetto di condivisione del mondo | Ambito semantico, fonti, attribuzione e licenza |
| Opera interattiva | Versioni pubblicate nell’app e salvataggi | Condizioni di completamento della produzione e stato effettivo della partita |