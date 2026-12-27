---
productId: authoring.nodes
status: preview
lastVerified: 2026-12-27
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="node-authoring" class="project-doc-anchor" aria-hidden="true"></span><span id="creazione-a-nodi" class="project-doc-anchor" aria-hidden="true"></span>Creazione a nodi {#节点创作}

## <span id="rivedere-un-solo-paragrafo-e-verificare-l-originale" class="project-doc-anchor" aria-hidden="true"></span>Rivedere un solo paragrafo e verificare l’originale {#只修一段-如何确认原稿有没有变}

1. Seleziona il nodo di revisione integrale del capitolo interessato e fai clic su «Esegui fino a questo nodo». Quando compare il rapporto in sola lettura nell’output della proposta, fai clic su «Visualizza problemi e rivedi questo capitolo». Se il pulsante è disattivato, verifica che il rapporto del capitolo sia pronto.
2. Seleziona solo i paragrafi da correggere. In «Requisiti della revisione» indica cosa conservare. Ad esempio, «Elimina solo l’istruzione di scrittura alla fine del secondo paragrafo. Mantieni il nome del firmatario e l’importo». Fai clic su «Genera revisione e ricontrolla».
3. Confronta l’anteprima con l’originale. Il testo del capitolo è ancora invariato. Se va bene, fai clic su «Conferma l’adozione della revisione». Quando compare la conferma in sola lettura, riapri lo stesso capitolo in modalità passo passo e verifica il nome e l’importo.

Il pannello di revisione rimane aperto se il grafo riletto dopo il salvataggio è identico. Se gli input o le fonti sono cambiati, controlla il capitolo e i collegamenti tra i nodi prima di decidere se ripetere l’esecuzione.

## <span id="quando-viene-eliminato-il-nodo-di-una-sessione-sospesa" class="project-doc-anchor" aria-hidden="true"></span>Quando viene eliminato il nodo di una sessione sospesa {#断点目标被删除时}

Se il nodo di destinazione originale è stato eliminato dopo una pausa o un errore, Continua esecuzione viene disabilitato con una spiegazione; i risultati precedenti restano consultabili. Controlla prima grafo e sessione salvata. Per ricominciare con il grafo attuale, scegli esplicitamente Esegui tutto: crea una nuova sessione e può richiamare il modello. Il recupero non diventa automaticamente una riesecuzione completa e i vecchi risultati restano. Gestisci i conflitti di fonti, identità del grafo e salvataggio segnalati.

## <span id="walkthrough-generate-one-field-and-verify-it-in-step-mode" class="project-doc-anchor" aria-hidden="true"></span><span id="segui-l-esempio-genera-un-solo-campo-poi-torna-indietro-e-verificalo-passo-per-passo" class="project-doc-anchor" aria-hidden="true"></span>Segui l’esempio: genera un solo campo, poi torna indietro e verificalo passo per passo {#跟着做-只生成一个字段-再回分步骤核对}

1. Apri «Creazione con nodi» per la stessa opera di narrativa lunga. Inizia con un nodo di campo predefinito di portata limitata, per esempio un singolo campo del nucleo della storia. Verifica l’opera e il campo di destinazione, invece di costruire l’intero libro su un’area di lavoro vuota.
2. Seleziona il nodo per vederne le impostazioni. Se manca del materiale, collega un nodo sorgente registrato a una porta di ingresso compatibile. Verifica che l’input provenga davvero da quest’opera, senza basarti soltanto sul colore del collegamento.
3. In «Requisiti di generazione» specifica cosa conservare e quale lacuna colmare questa volta. Se ti serve un modello tuo, collega un nodo «Modello di prompt» all’ingresso del prompt, scegli il modello, compila le variabili obbligatorie e salva il grafo corrente. Cambiare il modello qui non modifica quello predefinito globale.
4. Usa «Esegui fino a questo nodo» ed esamina prima gli input e gli output effettivi. I collegamenti completi indicano solo che la struttura è eseguibile, non che il mondo, i personaggi e il significato narrativo siano rappresentati correttamente.
5. Nell’area delle proposte e delle prove, leggi e modifica la proposta, attendi il salvataggio e poi accettala esplicitamente. Torna allo stesso campo nel percorso guidato per verificare il contenuto effettivamente acquisito. La presenza di un output nell’area di lavoro non prova che il contenuto sia stato registrato come definitivo.
6. Se la fonte o il campo sono cambiati, non accettare più la vecchia proposta e consulta l’avviso che ne segnala l’obsolescenza. Le modifiche che non influiscono sull’input, per esempio alle sole coordinate o al titolo visualizzato, non giustificano la riscrittura del manoscritto.

**Blocchi comuni:** Se non ci sono porte disponibili, verifica prima la semantica del nodo. Se mancano variabili del modello, aggiungile prima. Se esiste già un’attività di ripristino, apri prima il risultato originale. Se durante l’importazione di un vecchio flusso di lavoro con prompt trovi un manifesto incompatibile, conserva il flusso originale e ricostruiscilo manualmente. Le parti non supportate non verranno saltate automaticamente.


## <span id="field-versions-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="versioni-e-ripristino-dei-campi" class="project-doc-anchor" aria-hidden="true"></span>Versioni e ripristino dei campi {#字段版本与恢复}

La generazione formale dei campi dell’ambientazione e del nucleo narrativo conserva le versioni candidate, le bozze dell’autore e le registrazioni delle accettazioni. Controlla la versione candidata e le sue fonti effettive prima di accettarla esplicitamente. Se modifichi soltanto proprietà di visualizzazione come la posizione o il titolo dei nodi, verifica comunque la ripresa rispetto agli input originali dell’esecuzione. Se modifichi il grafo di esecuzione, la configurazione o le fonti, controlla di nuovo se il risultato è obsoleto. Se confermi di nuovo un risultato già confermato, viene riutilizzata la ricevuta originale. Per le altre famiglie di nodi, segui le indicazioni di ripresa mostrate nei rispettivi punti di accesso. Vedi [PR #255](https://github.com/yuanbw2025/storyforge/pull/255).

## <span id="when-to-use-it" class="project-doc-anchor" aria-hidden="true"></span><span id="quando-usarlo" class="project-doc-anchor" aria-hidden="true"></span>Quando usarlo {#适合什么时候使用}

Se hai già dimestichezza con la narrativa lunga per fasi e vuoi scomporre una generazione, riutilizzare materiali intermedi o esaminare gli input a monte e a valle, prova un flusso di lavoro circoscritto.

Per la scrittura quotidiana puoi continuare a usare [Narrativa lunga passo dopo passo](/it/features/longform/).

## <span id="recommended-trial" class="project-doc-anchor" aria-hidden="true"></span><span id="modalita-di-prova-consigliate" class="project-doc-anchor" aria-hidden="true"></span>Modalità di prova consigliate {#推荐试用方式}

1. Salva prima un backup completo, poi scegli una piccola attività.
2. Verifica gli input richiesti dal nodo o dal template ufficiale e collega i materiali necessari.
3. Procedi un passaggio alla volta e verifica gli input e gli output effettivi di ciascun passaggio.
4. Se devi scrivere nell’opera ufficiale, usa un’opzione autorizzata per confermare la proposta.
5. Torna alla vista passo per passo per verificare il risultato ufficiale.

I nodi ufficiali riutilizzano le funzionalità, le opere e la memoria del dominio della narrativa lunga. Le bozze dei nodi sperimentali non possono diventare direttamente canoniche.

## <span id="current-limitations" class="project-doc-anchor" aria-hidden="true"></span><span id="limiti-attuali" class="project-doc-anchor" aria-hidden="true"></span>Limiti attuali {#当前限制}

Collegare due nodi qualsiasi non rende il collegamento semanticamente valido, e l’area di anteprima non è un secondo database indipendente per l’opera. Se un collegamento non è valido, un dato di input è obsoleto o mancano autorizzazioni, segui le indicazioni per correggere il problema prima di ripetere l’esecuzione.

Continua a leggere: [Proposte dell’IA e ripristino](/it/guides/ai-workflow).

## <span id="continuing-with-old-prompt-workflows" class="project-doc-anchor" aria-hidden="true"></span><span id="come-continuare-a-usare-il-vecchio-flusso-di-lavoro-con-i-prompt" class="project-doc-anchor" aria-hidden="true"></span>Come continuare a usare il vecchio flusso di lavoro con i prompt {#旧提示词工作流怎样继续使用}

Tutti i nodi di produzione della narrativa lunga si trovano in «Area di lavoro per la narrativa lunga → Creazione dei nodi». I vecchi flussi della libreria dei prompt restano in «Esperimenti con i prompt», dove si possono ancora modificare, copiare, importare ed esportare. L’esecuzione degli esperimenti è disattivata per impostazione predefinita; l’attivazione manuale vale solo fino alla chiusura della vista corrente. I risultati si possono copiare o esportare, ma non inserire direttamente nell’opera in produzione. Per i contenuti utili, si possono generare proposte estraendo elementi dell’ambientazione, quindi confermarne il salvataggio.

Seleziona «Converti in nodi formali» per il flusso di lavoro precedente, così da vedere prima come verranno mappati i passaggi e i collegamenti. Se è compatibile, fai clic su «Conferma copia come nodi formali» per creare una copia per l’opera corrente. Il flusso originale e la sua configurazione vengono mantenuti. I modelli fissi, le variabili personalizzate e le destinazioni o i collegamenti non supportati vengono segnalati singolarmente e bloccano la conversione. Mantieni il flusso originale e configura manualmente queste parti nell’area di lavoro formale. Una conversione parziale non verrà segnalata come riuscita.

## <span id="node-maintenance-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="manutenzione-e-ripristino-dei-nodi" class="project-doc-anchor" aria-hidden="true"></span>Manutenzione e ripristino dei nodi {#节点维护与恢复}

I seguenti miglioramenti sono stati consegnati tramite la [PR #115](https://github.com/yuanbw2025/storyforge/pull/115). Per tutte le verifiche e lo stato del merge, fa fede la PR; il deploy online va verificato a parte:

- Nei nodi con un solo campo puoi specificare i «Requisiti di generazione». Puoi fare ricerche nella libreria dei nodi; le bozze sperimentali sono nascoste per impostazione predefinita.
- «Esegui fino a questo nodo» elabora solo questo nodo e i nodi a monte necessari. Gli altri rami incompleti possono rimanere come bozze.
- Le modifiche alle proposte e la scelta della versione vengono salvate automaticamente. L’app attende il completamento del salvataggio prima di cambiare modalità e conserva i dati inseriti se il salvataggio non riesce. Una proposta rifiutata non viene inserita nell’opera. I risultati accettati e rifiutati rimangono in sola lettura.
- In un nodo con un personaggio di destinazione fisso puoi confermare l’accettazione della proposta, poi tornare alla pagina guidata per verificare lo stesso personaggio. Se la bozza originale o la destinazione cambia, una proposta obsoleta non può sovrascriverla.
- Se la ricarica interrompe il lavoro, vengono prima ripristinati i risultati salvati. Il ripristino in sé non invoca il modello. Per riprendere la produzione serve un’azione separata.
- Sul telefono la libreria dei nodi, l’area di lavoro, le impostazioni del nodo e le proposte con le relative evidenze sono mostrate in viste separate. Il passaggio da una vista all’altra conserva le modifiche.

Questo ciclo di test automatizzati ha usato risposte isolate del modello e non rispecchia la qualità letteraria effettiva. Resta da completare il collaudo in tutte le modalità di tutti i modelli ufficiali di narrativa lunga. Per proseguire, consulta [Contenuti in sviluppo](/it/updates/development-status).

## <span id="free-graph-editing-and-prompt-selection" class="project-doc-anchor" aria-hidden="true"></span><span id="organizzazione-libera-e-selezione-dei-prompt" class="project-doc-anchor" aria-hidden="true"></span>Organizzazione libera e selezione dei prompt {#自由编排与提示词选择}

Le operazioni seguenti fanno parte dei miglioramenti all’anteprima dei nodi introdotti nella PR #115. Per la versione online fa fede la distribuzione corrispondente.

1. Fai clic su un nodo nella libreria o trascinalo nell’area di lavoro. In alternativa, fai clic con il pulsante destro o doppio clic in un punto vuoto dell’area di lavoro, poi cerca il nodo da creare.
2. Trascina a monte da una porta di ingresso o a valle da una porta di uscita. Rilascia in un punto vuoto, cerca un nodo compatibile e selezionalo. Il sistema crea il nodo e collega la porta selezionata. Puoi anche trascinare direttamente verso una porta compatibile di un nodo esistente.
3. Seleziona un nodo, poi scollegalo e ricollegalo in «Connessioni attive». Premi Escape per chiudere il selettore. Usa la barra degli strumenti dell’area di lavoro per ingrandire, ridurre o ripristinare lo zoom al 100%.
4. Trascina dall’ingresso Prompt del nodo di generazione per aprire «Modello di prompt», poi cerca un modello integrato o uno dei tuoi. Dopo aver scelto il modello, puoi regolarne i parametri, compilare le variabili obbligatorie e le «Istruzioni aggiuntive per questa esecuzione» oppure espandere il prompt del nodo per modificarlo.
5. La versione del modello e le modifiche vengono salvate con il grafo corrente, senza cambiare il modello globale. Fai clic su «Salva» e verifica che appaia «Salvato» prima di ricaricare. Compila prima gli input obbligatori mancanti: il modello non li indovinerà per te.
6. I nodi di controllo della temperatura, dei token in uscita, del numero di proposte e di impostazioni simili diventano operativi quando sono collegati alle porte corrispondenti. Esegui di nuovo il grafo dopo aver modificato le impostazioni a monte. Non puoi adottare una proposta precedente per sovrascrivere la nuova bozza.

Le selezioni di connessione mostrano solo nodi di registrazione semanticamente compatibili; le bozze sperimentali devono ancora essere attivate esplicitamente e non possono essere scritte direttamente nelle opere formali.

## <span id="november-27-follow-up-automatic-node-output-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="aggiunta-del-27-novembre-output-automatico-e-ripristino-dei-nodi" class="project-doc-anchor" aria-hidden="true"></span>Aggiunta del 27 novembre: output automatico e ripristino dei nodi {#_11月27日追加-节点自动输出与恢复}

L’output del nodo può restare su «Automatico»: un valore di output fisso aggiuntivo ereditato dal passato non ne causa più il rifiuto. La proposta completa deve comunque superare le verifiche su campi, ambito dell’opera, fonti e versione ed essere accettata esplicitamente dall’autore. Se le fonti verificate e i permessi rimangono invariati, una variazione della sola quantità di materiale non fa più segnalare erroneamente come obsoleto il rapporto del gateway. Le modifiche effettive a fonti, hash o permessi richiedono comunque una nuova verifica. Il ripristino si basa sulla richiesta originale e sulle prove relative alla proposta, senza ripetere la generazione. In base a #681; per capacità e costi, vedi [Configurazione del modello](/it/getting-started/model-config).


## <span id="november-25-open-a-chapter-from-a-prose-node" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-aprire-un-capitolo-da-un-nodo-del-testo-principale" class="project-doc-anchor" aria-hidden="true"></span>25 novembre: aprire un capitolo da un nodo del testo principale {#_11月25日-从正文节点打开章节}

Nella narrativa lunga autonoma, per un nodo adottato come testo ufficiale del manoscritto o con un unico collegamento valido a un capitolo, «Apri nell’editor del manoscritto» apre l’editor del manoscritto della stessa opera. Prima si salva l’input corrente, poi si verifica il capitolo di destinazione. I collegamenti senza destinazione, verso un’altra opera o non univoci bloccano il passaggio: la destinazione non viene dedotta e nulla viene rigenerato o adottato. Per i requisiti di accesso e l’uso della modalità Markdown, consulta la [guida al manoscritto](/it/features/longform/writing). I nodi e i passaggi intermedi continuano a condividere il testo ufficiale del manoscritto, le proposte e le evidenze per il ripristino. In base a #599.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-novembre-verifica-di-salvataggio-ripristino-e-utilizzo" class="project-doc-anchor" aria-hidden="true"></span>13 novembre: verifica di salvataggio, ripristino e utilizzo {#_11月13日-保存、恢复与使用核对}

Le proposte di dominio nei nodi vengono adottate solo dopo la conferma esplicita dell’autore. Né l’aggiornamento né la ripresa dopo un’interruzione sostituiscono la conferma. I fatti, il riordino a fine capitolo e la verifica delle fonti dei capitoli condividono l’impronta della fonte effettiva. Se cambia il testo originale o la versione della fonte, sospendi la vecchia operazione ed esamina prima il nuovo contenuto; non aggirare la verifica per riprendere dal vecchio punto di controllo. I nodi e i singoli passaggi continuano a condividere i dati dell’opera. Riferimenti: [#355](https://github.com/yuanbw2025/storyforge/pull/355), [#369](https://github.com/yuanbw2025/storyforge/pull/369) e [#307](https://github.com/yuanbw2025/storyforge/pull/307).


> Questa è un’anteprima. Sono ancora in corso le verifiche sulla piena interoperabilità tra le modalità e sui percorsi effettivi degli utenti.

Consulta la [guida al manoscritto](/it/features/longform/writing) per sapere come revisionare l’intero testo, modificare un ambito separatamente e procedere con le fasi successive dopo la conferma. Consulta il [registro di sviluppo](/it/updates/development-status) per sapere cosa non è ancora stato consegnato.

Percorso: «Narrativa lunga → Area di lavoro per la narrativa lunga → Scrittura a nodi». I nodi dispongono input, passaggi di generazione e risultati intermedi sulla tela, così chi scrive può consultarli e combinarli.
