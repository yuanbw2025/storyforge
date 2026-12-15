<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="import-existing-fiction-and-references" class="project-doc-anchor" aria-hidden="true"></span><span id="importare-romanzi-esistenti-e-materiali-di-riferimento" class="project-doc-anchor" aria-hidden="true"></span>Importare romanzi esistenti e materiali di riferimento {#导入已有小说与参考资料}

## <span id="importare-con-l-aiuto-di-un-agente-locale" class="project-doc-anchor" aria-hidden="true"></span>Importare con l’aiuto di un agente locale {#让本地agent协助导入}

Scegli l’autorizzazione seguendo la [guida a MCP](/it/guides/local-agent-mcp). In StoryForge seleziona il file, verifica la suddivisione in capitoli e gli eventuali duplicati, quindi esamina le proposte. Per trasformare il testo originale in un’opera lunga, creare un adattamento o ripristinare un backup completo, usa la funzione specifica per ogni operazione. In caso di interruzione, controlla l’operazione originale prima di decidere se proseguire. Al termine, verifica il primo e l’ultimo capitolo dell’opera. Gli sviluppi successivi per l’importazione integrale del testo originale, citati nella cronologia seguente, sono ancora separati e non sono stati integrati.

## <span id="elaborazione-del-testo-di-grandi-dimensioni-della-trama-principale-corrente" class="project-doc-anchor" aria-hidden="true"></span>Elaborazione del testo di grandi dimensioni della trama principale corrente {#当前主干的大文本处理}

Le importazioni di testo normale non vengono più bloccate preventivamente da quote software obsolete di 5 MiB, 512 MiB o 5.000.000 caratteri, né le capacità del modello sconosciute vengono impostate per default su una finestra 4k. La fonte completa viene conservata tramite letture di file con limiti. La pianificazione automatica non forza più la suddivisione solo in base ai metadati di capacità, sebbene si possa ancora scegliere esplicitamente la suddivisione manuale. I limiti reali di memoria del dispositivo, archiviazione e servizi del modello possono ancora causare fallimenti.

Verificare prima l'inizio e la fine dell'originale, l'ambito della fonte e gli errori di esecuzione originali, quindi decidere se ripristinare o regolare l'ingresso corrente. L'annullamento della preparazione non avvia la chiamata al modello; i passaggi completati con successo non vengono ri-inviati al ripristino; i vecchi task continuano a verificare il proprio scope congelato, e i risultati sconosciuti non vengono ri-inviati automaticamente. Le date sottostanti conservano il comportamento di quel momento; gli sviluppi non fusi della nuova versione come 'preparare l'intero originale come candidato' si trovano nel [Registro di sviluppo](/it/updates/development-status) e non devono essere mescolati con l'ingresso di importazione corrente.

## <span id="choose-between-two-import-routes-first" class="project-doc-anchor" aria-hidden="true"></span><span id="due-procedure-di-importazione-scegli-quella-giusta-prima-di-iniziare" class="project-doc-anchor" aria-hidden="true"></span>Due procedure di importazione: scegli quella giusta prima di iniziare {#两条导入路线-先选对再操作}

### <span id="bring-in-your-own-prose-without-ai-extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="voglio-solo-inserire-il-mio-testo" class="project-doc-anchor" aria-hidden="true"></span>Voglio solo inserire il mio testo {#只想把自己的正文放进来}

1. Vai a «Narrativa lunga → Importazione di documenti», seleziona il file originale o incolla il testo originale e attendi che l’estrazione locale sia completata. Controlla prima l’inizio e la fine, i titoli dei capitoli e la suddivisione del testo. Se l’anteprima mostra solo l’inizio, non presumere che l’originale sia stato troncato.
2. Seleziona «Importa il corpo del testo così com’è come nuova opera di narrativa lunga» e conferma dopo aver controllato il numero di capitoli e di caratteri. Questa opzione non usa l’IA per estrarre gli elementi dell’ambientazione. In assenza di titoli, non inventa capitoli sulla base di un numero arbitrario di caratteri.
3. Se l’opera di destinazione esiste già e vuoi ampliarla, verifica l’opera e controlla che non ci siano capitoli duplicati prima di confermare «Aggiungi in coda nuovi volumi e il corpo del testo». L’aggiunta conserva i contenuti esistenti. Ripetere l’importazione manuale può creare duplicati.
4. Torna alla raccolta di narrativa lunga e apri il risultato. Controlla il primo e l’ultimo capitolo e gli spazi tra i paragrafi, salva una copia di sicurezza completa e conserva una copia separata del file originale.

### <span id="extract-characters-settings-or-analyze-a-reference-with-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="quando-serve-l-ia-per-estrarre-personaggi-elementi-dell-ambientazione-o-analisi-dei-riferimenti" class="project-doc-anchor" aria-hidden="true"></span>Quando serve l’IA per estrarre personaggi, elementi dell’ambientazione o analisi dei riferimenti {#需要-ai-提取人物、设定或参考分析}

1. Completa l’estrazione del testo originale e verificane l’ambito. Configura un modello disponibile, poi scegli il tipo di analisi appropriato.
2. Controlla la suddivisione automatica o manuale in blocchi. Dopo l’avvio, verifica l’avanzamento e i risultati di ogni blocco. Non avviare più analisi dello stesso libro contemporaneamente.
3. Nella pagina di revisione delle proposte, controlla l’identità dei personaggi, l’attribuzione ai capitoli, le categorie dell’enciclopedia e le voci omonime. Fai una selezione esplicita prima di confermare: non considerare ogni ipotesi un fatto assodato dell’opera.
4. In caso di errore, consulta il rapporto per distinguere gli elementi non elaborati, gli errori accertati e gli esiti ignoti. Riprendi l’esecuzione originale tramite l’opzione consentita. Gli originali sono conservati nella sessione; il backup JSON non ne contiene copie, quindi scaricali e conservali separatamente.

Per i PDF scansionati, le tabelle complesse e le impaginazioni a più colonne, controlla prima manualmente i risultati dell’estrazione. Se non c’è testo utilizzabile, non sostituire l’OCR con chiamate ripetute al modello.


## <span id="confirming-and-recovering-import-parsing" class="project-doc-anchor" aria-hidden="true"></span><span id="conferma-e-ripristino-dell-analisi-durante-l-importazione" class="project-doc-anchor" aria-hidden="true"></span>Conferma e ripristino dell’analisi durante l’importazione {#导入解析的确认与恢复}

L’analisi del documento genera prima una proposta recuperabile. Controlla l’opera di destinazione, il file originale e il contenuto prima di confermare l’adozione. Ricaricare la pagina o aprire un’attività non riuscita ripristina il tentativo originale; proseguire non invia automaticamente una nuova richiesta a pagamento. Se il file è stato sostituito o la fonte è cambiata, ripeti prima la verifica. L’analisi dei riferimenti non unisce automaticamente i personaggi esistenti e il testo originale dei riferimenti resta locale e privato. Vedi [Analisi dei riferimenti](/it/features/longform/references), basata su [#307](https://github.com/yuanbw2025/storyforge/pull/307) e [#386](https://github.com/yuanbw2025/storyforge/pull/386).


Prima decidi come vuoi usare il materiale, poi scegli da dove iniziare. Importare una copia di sicurezza e chiedere all’IA di analizzare un romanzo sono due cose diverse.

| Materiali e obiettivi | Dove andare | È possibile che venga chiamato un modello? |
| --- | --- | --- |
| Ripristinare un progetto StoryForge | Importazione JSON in Backup e ripristino dei dati | L’importazione dei dati in sé non richiede l’IA |
| Trasformare un testo esistente in materiale per la narrativa lunga | Narrativa lunga → Importa documenti | L’analisi e l’estrazione dei contenuti possono usare l’IA |
| Studiare opere di riferimento | Area di lavoro Narrativa lunga → Riferimenti e analisi del progetto | L’analisi con IA chiama un modello |
| Adattare un romanzo in materiale per una sceneggiatura, un fumetto o un motion comic | Sezione Opera di origine del prodotto corrispondente | La successiva generazione dell’adattamento chiama un modello |

## <span id="before-import" class="project-doc-anchor" aria-hidden="true"></span><span id="prima-dell-importazione" class="project-doc-anchor" aria-hidden="true"></span>Prima dell’importazione {#导入前}

Salva un backup completo del progetto corrente. Conferma l’opera e il mondo di destinazione e verifica se il file contiene informazioni private, chiavi API o contenuti che non hai il diritto di usare.

Per i formati di documento supportati, fai riferimento al selettore di file attuale. L’importazione di materiali di partenza per una sceneggiatura accetta TXT, Markdown, DOCX e PDF. Non dare per scontato che il testo principale di un PDF scansionato possa essere estratto come da un file di testo.

## <span id="during-import" class="project-doc-anchor" aria-hidden="true"></span><span id="durante-l-importazione" class="project-doc-anchor" aria-hidden="true"></span>Durante l’importazione {#导入过程中}

Controlla il testo estratto, la suddivisione in capitoli e la porzione della fonte selezionata prima di avviare i passaggi che richiedono l’IA. I materiali lunghi possono essere analizzati in più fasi. Non avviare più importazioni contemporaneamente solo perché l’attesa si prolunga.

Consulta l’avanzamento dell’importazione, le proposte e i rapporti. Prima di unire i contenuti, verifica quali personaggi hanno lo stesso nome, quali capitoli sono duplicati e a che cosa appartengono gli elementi. Non confondere personaggi con nomi simili.

## <span id="after-import" class="project-doc-anchor" aria-hidden="true"></span><span id="dopo-l-importazione" class="project-doc-anchor" aria-hidden="true"></span>Dopo l’importazione {#导入后}

Controlla l’inizio e la fine del testo principale, l’ordine dei capitoli, i personaggi chiave e i materiali strutturati generati. I fatti estratti dall’IA possono comunque essere errati: leggi le fonti che li attestano prima di confermarli.

Quando adatti un romanzo esistente, conserva la fonte del testo originale. Non modificare direttamente il record della fonte solo per superare il controllo di completamento dell’adattamento.

## <span id="older-backups" class="project-doc-anchor" aria-hidden="true"></span><span id="avviso-sui-vecchi-backup" class="project-doc-anchor" aria-hidden="true"></span>Avviso sui vecchi backup {#旧备份提示}

L’importazione dei backup prevede un controllo della versione e non accetta qualsiasi formato precedente. Conserva il backup e l’ambiente di esecuzione originali e leggi le [note su aggiornamento e compatibilità](/it/updates/compatibility). Non modificare manualmente il numero di versione nel JSON per aggirare il controllo.

## <span id="when-some-analysis-chunks-fail" class="project-doc-anchor" aria-hidden="true"></span><span id="quando-alcuni-blocchi-di-analisi-non-riescono" class="project-doc-anchor" aria-hidden="true"></span>Quando alcuni blocchi di analisi non riescono {#某些分析块失败时}

Nel rapporto, «Riprova i blocchi non riusciti» ritenta le parti non riuscite e prosegue con i blocchi non ancora elaborati. I blocchi già elaborati con successo non vengono riscritti. Una ripresa esplicita avvia una nuova serie limitata di tentativi per i blocchi non riusciti che hanno esaurito i tentativi disponibili.

Il tentativo viene ripetuto automaticamente solo se il servizio restituisce una risposta 503 per sovraccarico che indica esplicitamente che è possibile riprovare. Per ogni blocco sono previsti al massimo 3 tentativi complessivi. Se il JSON è incompleto, c’è un problema di autorizzazione o l’esito è sconosciuto, l’elaborazione si interrompe mantenendo lo stato di errore. Controlla i log e la configurazione del modello prima di decidere se riprovare manualmente. Non considerare un risultato parziale dell’analisi sintattica come un successo completo.

## <span id="november-29-large-files-tables-and-original-chapters" class="project-doc-anchor" aria-hidden="true"></span><span id="_29-novembre-file-di-grandi-dimensioni-tabelle-e-inserimento-del-testo-originale-nei-capitoli" class="project-doc-anchor" aria-hidden="true"></span>29 novembre: file di grandi dimensioni, tabelle e inserimento del testo originale nei capitoli {#_11月29日-大文件、表格与原文落章}

L’importazione di documenti ora supporta file TXT e MD fino a 512 MiB. L’indice locale viene costruito per finestre di dimensioni limitate e l’interfaccia mostra in anteprima solo l’inizio. La suddivisione automatica tiene conto dell’intera capacità di richiesta della connessione corrente; puoi anche scegliere esplicitamente la suddivisione manuale. Annullare la preparazione non avvia richieste a pagamento. Se cambi file o passi al testo incollato, i vecchi risultati dell’estrazione non possono sovrascrivere il nuovo input. Alla ripresa si verifica che il file originale, l’ambito e l’impronta coincidano, senza ripetere la suddivisione né inviare di nuovo attività dallo stato sconosciuto (#721/#724/#737).

Con i file XLSX senza macro, il flusso esistente di revisione dell’importazione permette di estrarre fogli di lavoro, coordinate, stato di visibilità, celle unite, testo originale delle formule e relativi valori in cache, sistema di datazione e riferimenti ai formati numerici. Le formule non vengono calcolate e i collegamenti esterni non vengono seguiti. L’intero file viene rifiutato se è danneggiato o cifrato, se mancano i risultati delle formule in cache o se contiene relazioni non valide. Per Word è disponibile un riferimento strutturale in sola lettura per titoli, paragrafi e tabelle. Annullare l’importazione di un PDF libera l’attività senza consegnare una versione parziale del testo originale. Le colonne multiple, l’ordine di lettura, le immagini e le impaginazioni complesse richiedono ancora un controllo manuale. Questo non abilita l’OCR (#777/#800/#801).

Nella pagina dei documenti, seleziona «Importa il testo così com’è come nuova opera di narrativa lunga». Conferma il numero di capitoli e di caratteri per creare direttamente i capitoli, senza ricorrere all’IA per estrarre gli elementi dell’ambientazione. Per l’opera autonoma di narrativa lunga corrente puoi anche confermare «Aggiungi un nuovo volume e il testo», mantenendo i capitoli e l’ambientazione esistenti. Ripetere un’importazione manuale aggiunge copie. Se il testo originale non ha titoli, non vengono inventati capitoli a intervalli fissi di caratteri. I caratteri delle righe vuote sono preservati come nell’originale (#802/#846/#848).

Nel report puoi selezionare «Scarica il file originale». Chiudere il report completato o ricominciare svuota soltanto la cache di decodifica. Gli originali restano nella sessione di origine e vengono eliminati in base al loro ciclo di vita solo se esegui esplicitamente la pulizia della sessione o dell’area di lavoro. I backup JSON non contengono copie di questi originali, quindi conserva separatamente i file sorgente. Se il download non riesce, conserva l’originale e leggi il messaggio mostrato, senza reimportare il file per sovrascriverlo (#854).


## <span id="november-27-follow-up-check-duplicate-project-references" class="project-doc-anchor" aria-hidden="true"></span><span id="aggiunta-del-27-novembre-verificare-la-presenza-di-duplicati-prima-di-importare-i-riferimenti-del-progetto" class="project-doc-anchor" aria-hidden="true"></span>Aggiunta del 27 novembre: verificare la presenza di duplicati prima di importare i riferimenti del progetto {#_11月27日追加-项目参考导入前核对重复}

Quando fai clic su «Importa riferimento di progetto», prima della conferma il sistema segnala i riferimenti nell’opera corrente con lo stesso nome o con la stessa impronta del file originale. Controlla prima il materiale esistente, poi scegli se continuare l’importazione o annullarla. La segnalazione non unisce, elimina o sovrascrive nulla automaticamente e non chiama un modello al solo scopo di rilevare le corrispondenze. Se cambi file o opera di destinazione, una vecchia anteprima non aprirà in ritardo la finestra di conferma.

Se la lettura dei riferimenti esistenti non riesce, potresti non vedere alcun avviso, ma puoi comunque confermare. L’assenza di avvisi non dimostra che non ci siano duplicati. Questa modifica aggiunge solo il controllo dei riferimenti all’interno dell’opera; non introduce OCR, supporto XLSX o la possibilità di includere gli originali nei backup portatili. In base a #689. Per i materiali completi e i servizi di capacità sconosciuta, segui i controlli descritti in [Configurazione del modello](/it/getting-started/model-config).


## <span id="november-25-text-layers-csv-grids-and-same-name-hints" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-livello-di-testo-tabelle-csv-e-avvisi-di-omonimia" class="project-doc-anchor" aria-hidden="true"></span>25 novembre: livello di testo, tabelle CSV e avvisi di omonimia {#_11月25日-文本层、csv-表格与同名提示}

Verificare prima lo stato di estrazione dopo il caricamento. Se nessun testo copiabile viene riconosciuto, l'originale e la sessione incompleta vengono mantenuti; nessuna operazione di suddivisione / parsing del modello. Facoltativamente allegare testo copiabile o inserirlo manualmente. La versione corrente non esegue OCR automatico, né ciò abilita ulteriore supporto XLSX. CSV fornisce un riepilogo della tabella in sola lettura e un'anteprima delle prime dieci righe basato su struttura virgola / virgolette / interruzione di riga; righe / colonne non allineate o virgolette errate generano un avviso ma non vengono correte per voi. Basato su #617/#619/#624.

Prima di avviare la conferma, è possibile segnalare i capitoli esistenti con lo stesso titolo. Verifica i personaggi con lo stesso nome nella pagina di revisione per blocchi delle proposte già analizzate. Le proposte per l’enciclopedia vengono segnalate se appartengono alla stessa categoria e allo stesso gruppo di mondi. Se ci sono più mondi, individua prima il gruppo di destinazione. Se non è stato selezionato o non è possibile determinarlo, non cercare di indovinare a quale gruppo appartenga un elemento. Le segnalazioni servono solo per la verifica. Restano valide le regole esistenti di conferma, annullamento, deduplicazione e scrittura; le segnalazioni non comportano sovrascritture o eliminazioni silenziose. In base a #628/#633/#637/#644/#648.

L’input per l’analisi dei documenti viene organizzato in base alla capacità verificata della connessione e al controllo preliminare dell’intera richiesta. Quando la capacità è ignota, il vecchio valore di 100.000 funge da riferimento, non da limite universale. Le richieste che superano la capacità effettiva possono comunque essere rifiutate prima dell’invio, mantenendo il testo originale e l’intervallo congelato. In base a #625/#629.

## <span id="november-23-full-source-entry-extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="_23-novembre-estrazione-di-voci-da-fonti-integrali" class="project-doc-anchor" aria-hidden="true"></span>23 novembre: estrazione di voci da fonti integrali {#_11月23日-完整来源的词条提取}

La suddivisione dell’ambientazione di narrativa lunga in voci usa attività V2 riprendibili: invia prima il testo originale completo e suddividilo ulteriormente seguendo i paragrafi congelati solo se ci sono prove di un limite effettivo di capacità o di un output incompleto. Una stessa attività radice aggrega solo il materiale effettivamente inviato e di provenienza verificabile. Conflitti tra campi, materiale proveniente da altre attività o fonti falsificate impediscono di proseguire. Le voci già formalizzate non vengono sovrascritte automaticamente.

La proposta, le modifiche dell’autore e la risposta originale restano nella stessa catena di prove. Aggiornando la pagina si recupera la risposta originale già pagata senza inviare un’altra richiesta. Le nuove attività e le richieste non ancora inviate basate su vecchi modelli vengono verificate separatamente. Le vecchie richieste dall’esito ignoto non vengono reinviate e gli originali non vengono riscritti. Se attività su pagine diverse si escludono a vicenda, gestisci prima quella originale; iniziane una nuova solo dopo aver abbandonato esplicitamente la prima. Riferimento: #567.

Il ramo principale conserva integralmente frammenti, ipotesi, fonti e domande di revisione dei candidati lunghi validi, senza più troncarne la parte finale per via del vecchio limite numerico condiviso. Identità, riferimenti, blocking e adozione esplicita da parte dell’autore sono ancora sottoposti a controlli rigorosi. Questa modifica non significa che siano stati rimossi i limiti di quantità e di testo per tutti i prodotti autonomi. In base a #565/#573.

## <span id="november-21-complete-request-preflight" class="project-doc-anchor" aria-hidden="true"></span><span id="_21-novembre-verifica-preliminare-della-richiesta-completa" class="project-doc-anchor" aria-hidden="true"></span>21 novembre: verifica preliminare della richiesta completa {#_11月21日-完整请求预检}

L’analisi dei documenti verifica in anticipo la capacità necessaria in base al prompt completo così come viene effettivamente reso, al catalogo delle categorie, al contesto esistente e alle opzioni del fornitore, anziché controllare soltanto la lunghezza del testo originale. In caso di rifiuto, il testo originale e l’ambito di ripristino congelato vengono mantenuti. Il nuovo pianificatore dell’ambito e i soli contratti per la radice dei backup dell’area di lavoro e per la revisione delle importazioni costituiscono soltanto una base: non sono collegati al componente di scrittura delle importazioni in produzione e non rappresentano un nuovo punto di accesso per importare soltanto mondi. In base a #538 e #562.

## <span id="november-19-original-chapters-and-extraction-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-novembre-suddivisione-dell-opera-originale-in-capitoli-e-ripristino-dell-analisi" class="project-doc-anchor" aria-hidden="true"></span>19 novembre: suddivisione dell’opera originale in capitoli e ripristino dell’analisi {#_11月19日-原作分章与解析恢复}

Quando si importa una nuova opera originale, i titoli vengono individuati riga per riga per riconoscere i capitoli effettivi, conservando la prefazione e gli intervalli di caratteri originali. Se non ci sono titoli, si continua a dividere il testo in blocchi contigui, senza riscrivere le opere esistenti. I limiti restano di 5 MiB per i file TXT/MD e di 5.000.000 di caratteri UTF-16 per l’opera originale. Se l’estrazione o la suddivisione in capitoli riesce, ciò non significa che il modello abbia analizzato l’intera opera parola per parola. Riferimento: #479.

L’estrazione strutturata dai materiali determina prima il percorso effettivo dell’attività, poi associa i parametri di struttura, la capacità e la richiesta allo stesso modello. Si arresta in caso di rifiuto esplicito. Se il flusso si interrompe o l’esito è ignoto, conserva lo stato e verifica prima l’attività originale, senza reinviare automaticamente la richiesta. L’analisi temporanea durante la conversione da HTML a testo semplice non causa più il caricamento di immagini o video. Non si tratta di un editor Markdown completo. In base a #503/#496.
