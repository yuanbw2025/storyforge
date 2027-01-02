<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="collegare-un-agente-locale-a-storyforge-e-usarlo-per-gestire-l-app" class="project-doc-anchor" aria-hidden="true"></span>Collegare un agente locale a StoryForge e usarlo per gestire l’app {#用本地agent连接并操作storyforge}

Questa guida spiega come usare Codex, un IDE o un altro client MCP per operare nella finestra di StoryForge che hai già aperto. Inizia con una richiesta di sola lettura, poi autorizza gradualmente modifica, generazione, importazione ed esportazione. Se avvii StoryForge dai sorgenti, verifica che includano [#991](https://github.com/yuanbw2025/storyforge/pull/991) e [#994](https://github.com/yuanbw2025/storyforge/pull/994). Per le funzioni disponibili nei pacchetti di installazione delle singole versioni, consulta [Compatibilità delle versioni](/it/updates/compatibility).

## <span id="prima-di-iniziare" class="project-doc-anchor" aria-hidden="true"></span>Prima di iniziare {#开始前准备}

1. Avvia StoryForge sul tuo computer seguendo la [guida all’installazione](/it/getting-started/install). Mantieni lo stesso indirizzo nel browser e la stessa cartella dei dati. Se sono cambiate le dipendenze dei sorgenti, esegui prima `npm ci`, poi `npm run dev`.
2. Salva le modifiche in corso ed esporta un [backup completo](/it/guides/backup-restore). Prepara una tua opera di prova per prendere confidenza con le operazioni.
3. Configura un client compatibile con MCP sullo stesso computer. Il client interpreta il tuo obiettivo e richiama gli strumenti. Le opere restano nell’area di lavoro originale di StoryForge. Per la creazione di contenuti con l’IA si continua a usare la connessione al modello configurata in StoryForge.
4. Apri «Impostazioni generali → StoryForge MCP». Dalle impostazioni della pagina iniziale puoi autorizzare la consultazione dell’elenco delle opere, la creazione, l’importazione e la gestione delle impostazioni locali. Per leggere o modificare un’opera esistente, entra prima nella sua area di lavoro e apri le impostazioni generali da lì.

![Schermata delle impostazioni dell’app. Seleziona prima le autorizzazioni necessarie per questa sessione.](/images/tutorials/it/mcp/authorization.png)

Le schermate mostrano i pulsanti di autorizzazione di StoryForge in un browser isolato. Non sono state aperte connessioni, non sono stati chiamati modelli e non sono stati usati dati dell’autore.

## <span id="prima-connessione-e-visualizzazione-dell-elenco-delle-opere" class="project-doc-anchor" aria-hidden="true"></span>Prima connessione e visualizzazione dell’elenco delle opere {#第一次连接-先列出作品}

1. Fai clic su **Autorizza la consultazione dell’elenco delle opere locali**. L’interfaccia indica che l’accesso è autorizzato e mostra i pulsanti per copiare la configurazione e «Revoca connessione».
2. Scegli il pulsante corrispondente al tuo client.

| Client | Configurazione da copiare e dove inserirla |
| --- | --- |
| Codex | Fai clic su «Copia configurazione Codex» e aggiungi la voce generata al tuo file `~/.codex/config.toml`, mantenendo il contenuto esistente. Per il formato attuale consulta la [documentazione MCP ufficiale di Codex](https://developers.openai.com/codex/mcp/). |
| Connessione MCP dell’editor VS Code | Fai clic su «Copia configurazione VS Code», apri `MCP: Open User Configuration` dal riquadro comandi e aggiungi la voce alla configurazione utente. Vedi le [istruzioni di configurazione](https://code.visualstudio.com/docs/agents/reference/mcp-configuration). |
| Copilot Global | Scegli «Copia configurazione Copilot Global» e nel file personale `mcp-config.json` di Copilot, aggiungi la voce in `mcpServers.storyforge`. La configurazione utente `mcp.json` dell’editor è separata. |
| Altri client MCP locali | Scegli «Copia JSON MCP» e salva il comando stdio, gli argomenti e le variabili d’ambiente generati nel formato previsto dal client per la configurazione utente. |

3. La configurazione contiene credenziali di accesso locali. Salvala solo nelle impostazioni utente del tuo client. Non inserirla in un repository Git, in segnalazioni pubbliche o in schermate condivise. Non sostituire indirizzi, percorsi e credenziali generati in locale con quelli copiati da altre persone.
4. Ricarica la connessione seguendo le istruzioni del client. In Codex CLI puoi usare `codex mcp list` per verificare i server registrati e `/mcp` nella sessione del terminale per controllare lo stato della connessione. **Anche se il client elenca il server, esegui la richiesta seguente.**
5. Tieni aperta la finestra di StoryForge in cui hai concesso l’accesso e invia all’agente la richiesta seguente.

> Usa StoryForge MCP per elencare le opere locali per cui ho autorizzato l’accesso. Indicami il nome, il tipo e l’identificativo di ciascuna. Per ora non leggere il testo delle opere, non creare, modificare o eliminare nulla e non chiamare alcun modello.

6. Confronta i risultati con la biblioteca di StoryForge. Distingui le opere con lo stesso nome in base all’identificativo. Poter elencare le opere non implica il permesso di leggerne o modificarne il testo.

## <span id="aprire-un-opera-e-autorizzare-l-accesso" class="project-doc-anchor" aria-hidden="true"></span>Aprire un’opera e autorizzare l’accesso {#进入具体作品并授权}

Apri l’area di lavoro interessata e scegli le autorizzazioni appropriate nelle sue impostazioni. Quando cambi le autorizzazioni, usa la nuova configurazione generata per il client. Non dedurre i permessi attuali dalle autorizzazioni precedenti.

| Obiettivo | Autorizzazione da scegliere e verifiche successive |
| --- | --- |
| Consultare opere esistenti, capitoli o dati del mondo | «Autorizza la lettura dell’area di lavoro corrente». Per condividere singoli testi originali, prompt, risposte originali del modello o allegati potrebbe essere necessaria una conferma nella finestra a ogni richiesta. |
| Modificare, generare, rivedere o adottare una proposta | «Autorizza le operazioni nell’area di lavoro corrente». Per ogni richiesta controlla nella finestra di conferma dell’app la destinazione, il valore originale, la proposta e la revisione. |
| Creare una copia da un originale o da un backup | «Autorizza l’importazione in una nuova area di lavoro». L’autore seleziona il file o la cartella in StoryForge e controlla l’anteprima. |
| Creare un’area di lavoro | «Autorizza la creazione di una nuova area di lavoro». Verifica prodotto, nome e origine prima di confermare. |
| Eliminare un’area di lavoro o le opere che contiene | Seleziona separatamente «Autorizza l’eliminazione dell’area di lavoro corrente o delle opere che contiene». Verifica nell’anteprima cosa verrà eliminato e conserva un backup. |
| Modificare le impostazioni del modello, dell’aspetto, dei prompt, del laboratorio, dell’account, della community o dell’utilizzo | Scegli l’autorizzazione locale della categoria interessata nella pagina corrispondente. Il permesso di leggere il progetto non dà accesso a queste impostazioni. |

Puoi lavorare sui tuoi romanzi, racconti, progetti a nodi, mondi indipendenti, sceneggiature, fumetti, fumetti animati e opere interattive. Le opere finite installate con il software sono escluse in base agli identificativi riservati delle loro aree di lavoro. Per le tue opere dello stesso tipo resta valido il flusso di produzione previsto dal prodotto. Il trasferimento del mondo, la produzione, la conferma di ogni immagine e la pubblicazione mantengono ciascuno le proprie fonti, autorizzazioni e verifiche di qualità.

## <span id="consultare-un-capitolo-e-il-suo-testo-in-sola-lettura" class="project-doc-anchor" aria-hidden="true"></span>Consultare un capitolo e il suo testo in sola lettura {#一次只读操作-查某章与正文}

1. Apri la tua opera di narrativa lunga, accedi alle impostazioni dell’area di lavoro e autorizza la lettura. Aggiorna la configurazione del client.
2. Chiedi all’agente di individuare l’ID dell’opera e l’elenco dei capitoli, poi specifica il capitolo che ti interessa. Se ci sono titoli identici o più diramazioni, indicazioni come «la prima opera» o «l’ultimo capitolo» non bastano.
3. Quando richiedi il testo del capitolo o la risposta originale del modello, controlla nella finestra di conferma di StoryForge quali originali verranno condivisi e in che misura. Puoi rifiutare la condivisione.
4. Verifica l’inizio e la fine del testo letto dall’agente, l’ID del capitolo e la versione. Se lo strumento restituisce solo un riepilogo, uno stato o un allegato con scadenza, prosegui la lettura secondo le indicazioni dello strumento. Non dare per scontato di avere già il testo originale completo.

Esempio

> Leggi il capitolo «Navigazione notturna» dell’opera a cui ti ho autorizzato ad accedere. Verifica prima gli ID dell’opera e del capitolo, poi chiedimi di confermare in StoryForge la condivisione del testo. Analizza solo la cronologia di questo capitolo. Elenca i problemi e riporta per ciascuno la frase originale corrispondente. Non riscrivere nulla, non adottare proposte e non creare nuove attività.

## <span id="creare-modificare-e-adottare-una-proposta-poi-verificare-il-risultato-salvato" class="project-doc-anchor" aria-hidden="true"></span>Creare, modificare e adottare una proposta, poi verificare il risultato salvato {#一次创作操作-候选、修改、采纳和读回}

1. Nell’area di lavoro di destinazione scegli «Autorizza le operazioni nell’area di lavoro corrente» e usa la configurazione corrispondente.
2. Indica all’agente l’obiettivo preciso, i materiali e i vincoli. Per esempio, puoi chiedere «Prepara due possibili motivazioni per questo personaggio. Presentamele come proposte, senza modificare direttamente la scheda».
3. Quando StoryForge chiede conferma, controlla l’opera, il mondo o il capitolo selezionato, la connessione al modello e le operazioni previste prima di iniziare. Le chiamate al modello possono comportare costi. Aprire, visualizzare o selezionare una connessione non avvia la generazione.
4. Attendi il risultato dell’attività in StoryForge. La risposta originale del modello, la proposta, la revisione e l’opera convalidata sono stati distinti. Per condividere la risposta originale serve una conferma separata.
5. Esamina e modifica la proposta nella finestra, poi scegli esplicitamente se adottarla o rifiutarla. Se è scaduta o le fonti sono in conflitto, verifica prima le versioni ed evita di sovrascrivere contenuti più recenti.
6. Chiedi all’agente di controllare il risultato con l’ID dell’operazione originale. Riapri quindi il contenuto salvato dalla pagina dell’opera e verifica che la revisione adottata sia proprio quella che hai approvato.

Esempio

> Prepara due proposte per la motivazione del personaggio attuale usando il modello e i materiali già disponibili in StoryForge. Mostrami le proposte e aspetta che le modifichi e le confermi, senza adottarle direttamente. Alla fine annota l’ID dell’operazione e rileggi i campi della scheda del personaggio di cui ho adottato i valori.

## <span id="verificare-l-adozione-se-la-revisione-di-fine-capitolo-risulta-in-corso" class="project-doc-anchor" aria-hidden="true"></span>Verificare l’adozione se la revisione di fine capitolo risulta in corso {#章后整理还显示运行中-怎样核对是否已采纳}

Chiedi all’agente di conservare l’`operationId` dell’adozione e di chiamare `storyforge_operation_get` nello spazio originale. Se l’operazione finisce durante la richiesta, la prima risposta può ancora indicare `running`. Riprova più tardi con lo stesso ID e verifica il risultato nel capitolo. In caso di dubbio, conserva la ricevuta e il messaggio di errore senza inviare di nuovo la richiesta di adozione.

## <span id="consultare-con-l-agente-le-istantanee-precedenti-per-pagina" class="project-doc-anchor" aria-hidden="true"></span>Consultare con l’agente le istantanee precedenti per pagina {#请-agent-逐页查找旧快照}

Per cercare istantanee precedenti, chiedi all’agente di usare `storyforge_project_snapshot_list` per leggere fino a 25 voci alla volta. Passa `nextBeforeSnapshotId` come `beforeSnapshotId` alla chiamata successiva finché trovi la voce o ricevi `null`. Controlla etichetta e orario prima del [ripristino](/it/guides/backup-restore).

## <span id="verificare-l-annullamento-della-registrazione-o-della-lettura-ad-alta-voce" class="project-doc-anchor" aria-hidden="true"></span>Verificare l’annullamento della registrazione o della lettura ad alta voce {#怎样确认录音或朗读已经取消}

Chiedi all’agente di conservare l’ID dell’operazione. Per interrompere la registrazione nella chat o la lettura del romanzo, annulla la richiesta originale con quell’ID anche mentre il dispositivo si avvia. Verifica che la ricevuta riporti `cancelled`. Se sono cambiati i permessi o l’area di lavoro, controlla la registrazione o la riproduzione nella finestra originale prima di inviare altre richieste.

## <span id="verificare-una-richiesta-in-sospeso-dopo-il-cambio-di-lingua" class="project-doc-anchor" aria-hidden="true"></span>Verificare una richiesta in sospeso dopo il cambio di lingua {#切换语言后-怎样核对待确认的请求}

I messaggi di abbinamento, disconnessione e copia della configurazione seguono la lingua dell’interfaccia. I dati di abbinamento inseriti e il manoscritto restano invariati. Nella stessa finestra verifica l’opera, l’azione e il testo proposto per riconoscere la richiesta. Evita di farla inviare di nuovo all’agente solo per tradurre il messaggio.

- **Cambiare lingua tramite l’agente**. Verifica il permesso di modificare l’aspetto. Revocare l’accesso o cambiare impostazioni durante il caricamento può invalidare la richiesta. Fai rileggere le impostazioni attuali all’agente e richiedi la modifica solo se serve ancora.
- **Eseguire i nodi**. Controlla l’opera, il grafo e l’ambito di esecuzione. Se il piano non corrisponde all’avvio, verifica lo stato dell’operazione originale e visualizza l’anteprima del grafo attuale. Evita di rilanciare automaticamente tutto il grafo.
- **Adottare il testo**. Verifica il capitolo e l’ultima versione della proposta. Fai clic su «Adotta la proposta». Se revochi l’accesso o manca la conferma, consulta la ricevuta usando l’ID dell’operazione originale e riapri il capitolo. Una proposta ancora visibile non dimostra che il testo sia stato salvato.

## <span id="riprendere-ogni-tipo-di-attivita-nel-relativo-flusso-di-storyforge" class="project-doc-anchor" aria-hidden="true"></span>Riprendere ogni tipo di attività nel relativo flusso di StoryForge {#各类任务怎样接回原生流程}

| Attività | Procedura e tutorial dettagliati |
| --- | --- |
| Narrativa lunga, nodi e strumenti di fine capitolo | Seleziona l’opera, il volume o il capitolo → prepara o modifica il contenuto → esamina la risposta originale o la proposta → adotta la proposta → rileggi il testo e verifica i risultati delle operazioni di fine capitolo. Vedi [Narrativa lunga](/it/features/longform/), [Nodi](/it/features/nodes) e [Strumenti di fine capitolo](/it/guides/longform-tools) |
| Sostituzione di testo e modifica del nome delle entità | Genera un’anteprima delle corrispondenze e delle conseguenze → verifica i valori originali e le destinazioni → dopo la conferma salva un’istantanea e applica le modifiche → consulta la cronologia o annulla se le condizioni lo consentono. Controlla la ricevuta ed evita invii ripetuti |
| Mondi indipendenti, materiali e mappe | Scegli il mondo o il gruppo → verifica le fonti → modifica il contenuto o adotta una proposta → salva → riapri la mappa o la versione salvata. Seleziona separatamente il miglioramento delle immagini e la connessione al modello. Vedi [Motore dei mondi](/it/features/world-engine) e [Mappe](/it/features/longform/worlds-maps) |
| Narrativa breve, sceneggiature, fumetti e fumetti animati | Fissa le versioni delle fonti → crea i contenuti nel prodotto dedicato → esamina il risultato → conferma esplicitamente l’adozione o la pubblicazione. Consulta le [guide dei prodotti](/it/features/), conserva i diritti d’uso dei materiali multimediali e conferma ogni immagine separatamente |
| Giochi di ruolo da tavolo, chat, cittadine, AVG e giochi testuali creati dall’autore | Seleziona un mondo archiviato o un’opera → definisci la configurazione o il piano → avvia esplicitamente la produzione → verifica l’anteprima → pubblica o salva. Per i giochi di ruolo da tavolo conferma separatamente l’abilitazione della produzione, la scelta del mondo, il piano e l’avvio della produzione. Vedi i [tutorial interattivi](/it/guides/tutorials) |
| Esportazione, laboratorio e community | Controlla l’ambito e l’anteprima in StoryForge, poi conferma l’esportazione, l’installazione o l’invio. Per i contributi alla community l’autore deve anche confermare personalmente i diritti e l’invio per la revisione |

## <span id="importare-gli-originali-e-ripristinare-un-backup-completo" class="project-doc-anchor" aria-hidden="true"></span>Importare gli originali e ripristinare un backup completo {#原件导入与整份备份恢复}

- **Trasformare un testo originale in un’opera di narrativa lunga** — Autorizza l’importazione → l’agente ti chiede di fornire l’originale o incollare il testo → seleziona il file in StoryForge e verifica la suddivisione in capitoli → conferma la nuova area di lavoro → controlla il primo e l’ultimo capitolo. Per estrarre i riferimenti, esaminare le voci proposte e adottarle definitivamente, segui il [tutorial sull’importazione](/it/guides/import).
- **Adattare un testo originale in una sceneggiatura o un fumetto** — Autorizza la creazione → l’agente richiede un adattamento dell’opera originale → fornisci il testo o seleziona nell’app un file TXT, Markdown, DOCX o PDF → verifica l’origine e la destinazione → conferma. Se l’originale è stato salvato ma l’adattamento si è interrotto, riprendi l’operazione iniziale con il valore di `resumeOperationId` restituito. Se l’originale è cambiato, ricontrolla la fonte.
- **Ripristinare più backup JSON completi** — Autorizza l’importazione → richiedi l’esecuzione di `storyforge_project_import_backup_folder` → l’autore sceglie la cartella e spunta i file → controlla l’anteprima → ripristina ogni backup in un’area di lavoro distinta. In caso di interruzione conserva `recoverOperationId` e seleziona di nuovo i file rimanenti con contenuto invariato. Evita di reimportare le copie già ripristinate.
- **Pacchetto dell’area di lavoro o cartella locale** — Scegli in StoryForge l’opzione di ripristino indicata dallo strumento. Dopo il ripristino verifica l’identità dell’area di lavoro originale e il collegamento alla cartella. Il testo semplice, il backup completo e il pacchetto dell’area di lavoro sono formati distinti. Vedi [Backup e ripristino](/it/guides/backup-restore).

## <span id="durata-della-connessione-e-revoca-dell-accesso" class="project-doc-anchor" aria-hidden="true"></span>Durata della connessione e revoca dell’accesso {#连接多久有效-怎样停止}

Nelle versioni che includono #994, la connessione non ha un limite fisso di un’ora finché la finestra in cui hai concesso l’accesso resta online. **L’accesso termina se chiudi la finestra, se la finestra si disconnette, se fai clic su «Revoca connessione» o se cambi account.** Le richieste ripetute del client non mantengono l’accesso quando la finestra è offline. Se un servizio precedente indica una scadenza esplicita, questa resta valida.

Al termine della collaborazione salva l’opera, conserva gli ID delle operazioni che ti serviranno e fai clic su «Revoca connessione». Quando riapri l’app, concedi di nuovo l’accesso e aggiorna la configurazione del client. I codici di abbinamento monouso e le autorizzazioni OAuth da remoto hanno scadenze indipendenti. Le modifiche all’autorizzazione della finestra non annullano queste regole.

## <span id="abbinamento-da-un-altro-dispositivo-o-da-una-pagina-web" class="project-doc-anchor" aria-hidden="true"></span>Abbinamento da un altro dispositivo o da una pagina web {#另一台设备或网页配对}

La configurazione stdio locale serve per le connessioni sullo stesso computer. Se la pagina richiede dati di abbinamento, predisponi un servizio di inoltro già configurato e i relativi dati. Non usare l’indirizzo locale come se fosse un servizio pubblico su Internet. Per collegare un altro dispositivo occorrono l’autorizzazione della finestra originale sul dispositivo che contiene i dati, un servizio MCP su HTTPS e un’identità OAuth corrispondente. Chi gestisce il servizio imposta i parametri di distribuzione seguendo le [istruzioni del repository per la connessione remota](https://github.com/yuanbw2025/storyforge#从另一台设备连接). Se chiudi la finestra originale o revochi l’accesso, l’inoltro si interrompe. Completa prima la richiesta locale di sola lettura, poi passa alla connessione remota.

## <span id="un-esperimento-del-flusso-di-lavoro-restituisce-solo-parte-del-testo" class="project-doc-anchor" aria-hidden="true"></span>Un esperimento del flusso di lavoro restituisce solo parte del testo {#工作流实验只返回了半段文字}

1. Chiedi all’agente la ricevuta originale di `storyforge_node_workflow_experiment`. Se lo stato è `needs_verification` e `truncated` vale `true`, controlla `finishReason`. Valori come `length` o `MAX_TOKENS` indicano che il modello ha raggiunto il limite di output.
2. Se c’è un allegato, chiedi all’agente di leggerne la parte finale con `storyforge_attachment_read`. Una risposta vuota può essere priva di allegato. Un allegato troncato non può essere usato come `previousAttachmentId` del passaggio successivo.
3. In StoryForge controlla l’attività del modello e il consumo della richiesta. Per riprovare, riduci la portata del passaggio e conferma la nuova esecuzione. Dopo aver ricevuto la ricevuta `completed`, prosegui solo se `nextStepId` ha un valore.

Anche dopo un cambio di lingua, il messaggio `Check native model activity before requesting another experiment.` resta in inglese nella ricevuta iniziale e alla rilettura. Controlla prima l’attività del modello. Confronta il valore `operationId` nelle due ricevute per verificare che si tratti della stessa operazione. Non ripeterla solo per la lingua del messaggio.

## <span id="riprendere-l-operazione-originale-dopo-un-errore" class="project-doc-anchor" aria-hidden="true"></span>Riprendere l’operazione originale dopo un errore {#失败时按原操作恢复}

| Problema | Passo successivo |
| --- | --- |
| StoryForge non compare nell’elenco MCP | Verifica il formato copiato per il client, il percorso del comando e la configurazione utente. Ricarica la connessione seguendo le istruzioni del client. Non pubblicare la configurazione completa con le credenziali. |
| Puoi elencare le opere, ma non vedi gli strumenti per leggerne o modificarne il testo | Entra nell’area di lavoro interessata, autorizza la lettura o le operazioni e aggiorna la configurazione. Verifica che l’opera sia tua e che la pagina corrente supporti l’operazione. |
| Il sistema attende la conferma dell’autore | Torna alla finestra originale di StoryForge, controlla la richiesta e confermala o rifiutala. L’agente non può confermare le singole operazioni al posto tuo. |
| L’accesso non è più valido dopo la disconnessione della finestra o il cambio di account | Riapri la finestra corretta e concedi di nuovo l’accesso. Anche per riprendere la stessa operazione devi verificare l’opera originale e le autorizzazioni. |
| Dopo l’invio non hai ricevuto l’ID dell’operazione | Usa `storyforge_operation_find` indicando il nome dello strumento originale in `toolName` e la chiave della richiesta iniziale in `originalRequestKey`. Controlla la ricevuta originale prima di decidere se riprovare. |
| Risultato sconosciuto, importazione parziale o generazione interrotta | Conserva l’ID dell’operazione e l’errore originale. Distingui le operazioni già registrate da quelle in attesa di conferma, dagli errori accertati e dai risultati sconosciuti. Riprendi l’operazione tramite la funzione di recupero originale, senza riavviare la generazione o l’importazione. |
| Conflitto di origine, revisione o autorizzazioni | Non ampliare l’ambito dell’operazione. Controlla l’opera corrente e la proposta originale. Conserva gli originali, non eliminare dati e non modificare manualmente i valori hash. |

Nella segnalazione indica la versione, la piattaforma, la sequenza delle operazioni e il messaggio di errore privo di dati sensibili. Non allegare manoscritti completi, chiavi dei modelli o credenziali MCP. Vedi [Segnalare un bug](/it/feedback/bug).
