<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="ai-generation-candidate-confirmation-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="generazione-con-ia-conferma-delle-proposte-e-ripristino-dopo-un-errore" class="project-doc-anchor" aria-hidden="true"></span>Generazione con IA, conferma delle proposte e ripristino dopo un errore {#ai-生成、候选确认与失败恢复}

## <span id="quando-un-agente-locale-avvia-un-attivita-tramite-mcp" class="project-doc-anchor" aria-hidden="true"></span>Quando un agente locale avvia un’attività tramite MCP {#本地mcp-agent发起任务时}

Quando il client richiede un’operazione, StoryForge continua a verificare l’identità dell’opera, le fonti o le revisioni e i permessi. La generazione, la condivisione della risposta originale, la modifica e l’adozione delle proposte e la pubblicazione mantengono la revisione nell’interfaccia nativa. Dopo la conferma nella finestra, consulta lo stato della stessa operazione e riapri il contenuto salvato. Se l’esito è ignoto, conserva l’ID dell’operazione e verifica prima la ricevuta originale. Non riavviare automaticamente la generazione. Consulta la [procedura passo passo](/it/guides/local-agent-mcp).

## <span id="verificare-una-vecchia-attivita-dopo-il-cambio-di-lingua" class="project-doc-anchor" aria-hidden="true"></span>Verificare una vecchia attività dopo il cambio di lingua {#切换语言后确认旧任务是否已保存}

Apri l’opera e l’attività originali, verifica il capitolo o il nome del personaggio e leggi la ricevuta di adozione. I messaggi standard possono seguire la lingua dell’interfaccia. Testi dell’autore, risposte originali e vecchie diagnosi possono restare nella lingua iniziale. Dopo aver applicato un cambio di stato, riapri il personaggio e verifica i campi. Se vedi solo una proposta, controllane il salvataggio. Se la ricevuta e i dati salvati divergono, conserva entrambi e segnala la discrepanza senza ripetere l’operazione.

## <span id="track-one-concrete-operation-through-its-states" class="project-doc-anchor" aria-hidden="true"></span><span id="verifica-a-che-punto-sei-seguendo-un-operazione-reale" class="project-doc-anchor" aria-hidden="true"></span>Verifica a che punto sei seguendo un’operazione reale {#对照一次真实操作检查自己走到了哪一步}

Per esempio, per «modificare solo i dialoghi del capitolo 1 senza cambiare gli eventi», salva prima la bozza originale e seleziona il capitolo corretto. Specifica i personaggi, i dialoghi interessati e i fatti da non modificare, poi avvia la generazione. Il risultato è inizialmente una proposta. Nel pannello delle proposte verifica l’ambito delle modifiche, correggi le frasi problematiche e attendi il messaggio «Proposta salvata in locale · Non ancora accettata». Poi accetta esplicitamente la proposta. Infine torna al manoscritto per verificare che il capitolo modificato sia proprio il primo e conserva le copie di sicurezza necessarie.

| Stato visualizzato | Che cosa conferma | Che cosa fare ora |
| --- | --- | --- |
| In esecuzione o ricezione del testo | La richiesta è ancora in elaborazione | Attendi o arresta esplicitamente l’operazione; non avviare una copia della stessa attività |
| Candidato non salvato o salvataggio in corso | Il recupero dopo l’aggiornamento non è ancora garantito | Resta sulla pagina finché non viene comunicato l’esito effettivo del salvataggio |
| Candidato salvato ma non ancora adottato | Il risultato in bozza è recuperabile | Esaminalo, modificalo o rifiutalo |
| In attesa della conferma dell’autore | Serve una tua decisione | Verifica la portata degli effetti prima di confermare |
| Adottato | La decisione è stata attuata | Torna al campo di destinazione per verificare il risultato definitivo |
| Errore, esito sconosciuto o scadenza | Non proseguire come se questa esecuzione fosse riuscita | Controlla la fase, la risposta originale e il motivo, poi scegli un’azione di recupero consentita |

Ripristinare la risposta originale salvata non equivale a generarla di nuovo. «Continua» può anche significare passare ai passaggi successivi del modello non ancora eseguiti: leggi attentamente la descrizione dell’attività prima di fare clic. Solo un’azione che ripristina esplicitamente una risposta esistente non genera una nuova richiesta. In caso di dubbi su autenticazione, saldo, autorizzazioni o risultato, risolvi prima il problema di partenza invece di riprovare più volte.


## <span id="a-normal-generation-cycle" class="project-doc-anchor" aria-hidden="true"></span><span id="come-si-svolge-normalmente-una-generazione" class="project-doc-anchor" aria-hidden="true"></span>Come si svolge normalmente una generazione {#一次生成的正常过程}

1. Seleziona l’opera, il capitolo o la scena giusta e chiarisci cosa vuoi fare questa volta.
2. Controlla i dati di input, i materiali esistenti, il modello e i parametri dell’attività.
3. Avvia la generazione e attendi un risultato o un messaggio di errore esplicito.
4. Leggi la proposta e verificane i fatti e l’ambito. Puoi modificarla, rifiutarla o accettarla esplicitamente secondo le modalità consentite.
5. Verifica che il contenuto definitivo sia stato inserito e gestisci le conseguenze.

Il flusso standard conserva i registri di esecuzione e i riferimenti di versione per aiutare a spiegare gli errori e il ripristino. Le opzioni di ripristino variano in base al punto di accesso: segui le indicazioni della pagina corrente.

## <span id="candidate-states" class="project-doc-anchor" aria-hidden="true"></span><span id="come-interpretare-gli-stati-delle-proposte" class="project-doc-anchor" aria-hidden="true"></span>Come interpretare gli stati delle proposte {#候选状态怎样理解}

| Indicazione | Azione consigliata |
| --- | --- |
| Adozione possibile | Leggi comunque il contenuto per verificare che rispecchi le tue intenzioni |
| Utilizzabile con avvisi | Controlla gli avvisi, quindi modifica o accetta il contenuto secondo quanto consente l’interfaccia |
| Correzione manuale necessaria | Conserva il testo utilizzabile e correggi i problemi specifici |
| Bloccato o versione obsoleta | Risolvi prima i problemi di fonte, ambito, autorizzazioni o versione |

Il fatto che il modello restituisca il testo completo non significa che siano soddisfatte le condizioni per il salvataggio. Se il testo originale è stato modificato mentre la proposta era in attesa, potrebbe non essere più possibile accettarla.

## <span id="after-a-failure" class="project-doc-anchor" aria-hidden="true"></span><span id="cosa-fare-per-prima-cosa-in-caso-di-errore" class="project-doc-anchor" aria-hidden="true"></span>Cosa fare per prima cosa in caso di errore {#失败后先做什么}

Conserva il risultato attuale, poi verifica in quale fase e per quale motivo si è verificato l’errore prima di decidere se riprendere o riprovare. Evita di fare clic più volte per reinviare la richiesta in caso di problemi di saldo, autenticazione o permessi, oppure se l’esito della richiesta di rete è sconosciuto.

Se la pagina consente di riprendere la stessa esecuzione, verifica prima se ci sono già risultati ed elementi in attesa di conferma. Non dare per scontato che rieseguire l’intero flusso equivalga a riprenderlo.

## <span id="wait-for-candidate-persistence-and-preserve-recovery-input" class="project-doc-anchor" aria-hidden="true"></span><span id="attendere-il-salvataggio-della-proposta-e-mantenere-disponibili-i-dati-per-la-ripresa" class="project-doc-anchor" aria-hidden="true"></span>Attendere il salvataggio della proposta e mantenere disponibili i dati per la ripresa {#等待候选保存与保留恢复输入}

Al termine dell’output, la scaletta dettagliata della scena di narrativa lunga deve ancora essere convalidata e salvata come proposta recuperabile. Se compare un avviso di salvataggio in corso, attendi che le azioni di revisione siano disponibili prima di modificare, accettare o ignorare la proposta. Non avviare di nuovo la generazione.

Se la produzione di un prodotto interattivo non va a buon fine e la pagina offre un campo per rivedere l’attività, puoi leggere il motivo dell’errore prima di inserire la revisione. Il primo caricamento asincrono dell’avanzamento non cancella più la revisione già inserita. Il testo immesso potrebbe comunque essere azzerato se cambi attività di produzione o se cambia la versione del controllo di esecuzione. Questa protezione non ripristina automaticamente il testo non inviato dopo l’aggiornamento della pagina. Prima di uscire, invia la revisione tramite l’opzione disponibile nell’interfaccia o conserva una copia della bozza.

## <span id="effective-instructions" class="project-doc-anchor" aria-hidden="true"></span><span id="come-formulare-requisiti-efficaci" class="project-doc-anchor" aria-hidden="true"></span>Come formulare requisiti efficaci {#怎样写有效要求}

Indica l’obiettivo, l’ambito, ciò che deve essere mantenuto, ciò che può cambiare e il formato del risultato. Per esempio, «Rifinisci solo questo passaggio di dialogo, mantenendo le decisioni dei personaggi e l’ordine degli eventi» è più facile da verificare di «Ottimizza l’intero testo».

La [raccolta di prompt](/it/prompts/) offre riferimenti metodologici. I prompt esterni non ottengono automaticamente il permesso di leggere l’intero progetto o di modificare i contenuti canonici.

## <span id="literary-quality-still-needs-the-author" class="project-doc-anchor" aria-hidden="true"></span><span id="la-qualita-letteraria-spetta-ancora-al-giudizio-dell-autore" class="project-doc-anchor" aria-hidden="true"></span>La qualità letteraria spetta ancora al giudizio dell’autore {#文学质量仍需作者判断}

I controlli delle regole e della struttura possono individuare alcuni problemi, ma non possono garantire la coerenza delle motivazioni dei personaggi e dei rapporti di causa ed effetto, né l’adeguatezza del tono o dell’effetto letterario. Verifica prima il modello con piccoli compiti, poi aumenta il carico di lavoro.

Continua a leggere: [Controllo dei costi](/it/guides/token-cost) · [Risoluzione dei problemi](/it/guides/troubleshooting).

## <span id="november-29-distinguish-saved-candidates-from-formal-adoption" class="project-doc-anchor" aria-hidden="true"></span><span id="_29-novembre-conferme-separate-per-il-salvataggio-della-proposta-e-la-sua-adozione-formale" class="project-doc-anchor" aria-hidden="true"></span>29 novembre: conferme separate per il salvataggio della proposta e la sua adozione formale {#_11月29日-候选已保存与正式采纳分别确认}

Il copilota, l’ambientazione, il nucleo della storia, i personaggi e le proposte specializzate ora mostrano lo stato in base ai record effettivi: «Non salvato», «Salvataggio in corso», «Operazione non riuscita» o «Proposta salvata in locale · Non ancora adottata». La modalità di lettura non prova che una scrittura sia stata confermata. Le modifiche al codice sorgente attendono che la proposta venga effettivamente salvata; la decisione viene presa solo al termine della composizione con il metodo di immissione. Quando fai clic su Adotta o Rifiuta, l’elemento selezionato resta il destinatario dell’azione e si segue il flusso decisionale originale. La correzione del JSON delle proposte per il mondo passa ancora dalla coda originale, senza aggirare la verifica dei campi (#702/#715/#730/#755/#764).

Se l’esito è sconosciuto, recupera prima l’attività originale. Non effettuare un’altra chiamata solo per rileggere il risultato. Verifica separatamente la capacità nota del servizio, l’utilizzo effettivo e la ricevuta congelata. Correggere una vecchia quota di test non significa che la qualità del modello sia migliorata. Se cambiano la fonte, l’ambito o lo stato precedente di un campo, conserva la proposta e accettala solo dopo averla verificata di nuovo.


## <span id="november-25-complete-transport-and-bounded-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-trasferimento-completo-e-ripristino-entro-limiti-definiti" class="project-doc-anchor" aria-hidden="true"></span>25 novembre: trasferimento completo e ripristino entro limiti definiti {#_11月25日-完整传输与有界恢复}

I bridge per desktop e Android che supportano la nuova verifica delle funzionalità possono assemblare internamente le richieste di grandi dimensioni, ma al modello arriva comunque un unico POST completo. I bridge meno recenti usano il percorso originale e non considerano la suddivisione un’autorizzazione a inviare più richieste. L’annullamento, i frammenti incompleti o una mancata corrispondenza dell’hash impediscono l’invio. I limiti effettivi della rete, del dispositivo o del servizio possono ancora causare errori. Se l’esito è sconosciuto, controlla prima l’attività e la risposta originale, senza fare di nuovo clic. Qui è descritta l’implementazione già integrata. Le prestazioni delle richieste di grandi dimensioni su dispositivi fisici e servizi reali richiedono ancora test di accettazione dedicati. In base a #618.
