<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="companion-discussion-and-voice-controls" class="project-doc-anchor" aria-hidden="true"></span><span id="luniang-discussione-libera-e-comandi-vocali" class="project-doc-anchor" aria-hidden="true"></span>Luniang, discussione libera e comandi vocali {#炉娘、自由讨论与语音操作}

## <span id="discuss-first-then-decide-whether-to-write" class="project-doc-anchor" aria-hidden="true"></span><span id="prima-discutine-poi-decidi-se-inserirlo" class="project-doc-anchor" aria-hidden="true"></span>Prima discutine, poi decidi se inserirlo {#先讨论-再决定是否写入}

Apri l’assistente di scrittura nell’area di lavoro Narrativa lunga e verifica innanzitutto l’opera e l’attività in corso. Puoi chiedergli di discutere domande come «Perché il protagonista non chiama direttamente la polizia?» o «In quali punti questo dialogo sembra ripetitivo?». Le risposte non entrano automaticamente nel manoscritto e non stabiliscono fatti sui personaggi o sul mondo narrativo.

1. Specifica la domanda e i suoi limiti, per esempio: «Confronta solo i due finali, senza modificare per ora il testo principale». Non lasciare che un generico «migliora tutto il libro» modifichi più livelli insieme.
2. Leggi i suggerimenti. Se vuoi procedere, verifica gli elementi da trattare, le fonti e l’ambito del piano, poi avvia esplicitamente l’attività come indicato nella pagina.
3. Dopo la generazione, esamina la proposta e gli elementi a sostegno. Se apporti modifiche, attendi il salvataggio prima di decidere se accettare o rifiutare la proposta. Anche se l’assistente dice «Fatto», torna al campo di destinazione e verificane il contenuto effettivo.
4. Dopo un’interruzione, riprendi l’attività originale senza inviare di nuovo tutte le istruzioni. Se non la trovi, consulta prima il [centro attività nella pagina iniziale](/it/guides/workspace) e conserva i risultati esistenti.

L’assistente creativo è diverso dal [prodotto per chattare con i personaggi](/it/features/interactive/character-chat): il primo aiuta gli autori a lavorare sull’opera corrente, mentre il secondo serve a creare opere giocabili basate sull’interazione con i personaggi, con salvataggi separati.

## <span id="appearance" class="project-doc-anchor" aria-hidden="true"></span><span id="modificare-l-aspetto" class="project-doc-anchor" aria-hidden="true"></span>Modificare l’aspetto {#调整形象}

Apri «Luniang · Impostazioni dell’assistente». «Mostra l’immagine originale dell’assistente» ne controlla la visibilità. Con «Cambia ritratto» scegli un’immagine PNG, JPG o WebP; con «Ripristina l’illustrazione originale di Luniang» torni all’immagine integrata. Il ritratto e le preferenze vengono salvati solo nel browser corrente: non modificano le schede dei personaggi dell’opera né sostituiscono le risorse dei personaggi del gioco.

## <span id="voice-input-inspect-the-transcription-before-sending" class="project-doc-anchor" aria-hidden="true"></span><span id="input-vocale-controlla-comunque-il-testo-dopo-il-riconoscimento" class="project-doc-anchor" aria-hidden="true"></span>Input vocale: controlla comunque il testo dopo il riconoscimento {#语音输入-识别后仍要检查文字}

1. In «Ti ascolto», scegli il riconoscimento vocale del browser oppure configura un servizio di riconoscimento vocale. L’opzione del browser dipende dal supporto del dispositivo e il fornitore del browser potrebbe elaborare l’audio online.
2. Per usare un servizio, inserisci l’indirizzo, il modello e le credenziali richieste e seleziona un microfono. Fai clic su «Autorizza e aggiorna l’elenco dei microfoni», quindi concedi l’autorizzazione di sistema. Il servizio deve effettivamente offrire un’interfaccia di riconoscimento compatibile: non basta inserire il nome di un modello per la scrittura di testi.
3. Avvia la registrazione e, dopo averla interrotta, attendi il riconoscimento. Con il servizio, ciascuna registrazione può durare al massimo 60 secondi. L’audio viene inviato al servizio che hai configurato e non viene salvato nell’opera.
4. Il testo riconosciuto compare prima nel campo di immissione. Controlla nomi, numeri e negazioni prima di inviarlo. L’input vocale non conferma i piani né adotta le proposte al posto tuo.

## <span id="reading-aloud" class="project-doc-anchor" aria-hidden="true"></span><span id="lettura-ad-alta-voce-scegli-prima-la-voce-poi-decidi-se-avviare-automaticamente-la-riproduzione" class="project-doc-anchor" aria-hidden="true"></span>Lettura ad alta voce: scegli prima la voce, poi decidi se avviare automaticamente la riproduzione {#朗读-先选声音-再决定是否自动播放}

In «Ascoltala», scegli una voce disponibile tramite il browser e il sistema oppure configura un servizio di sintesi vocale. Se usi un servizio, inserisci anche un ID voce valido. Se ti serve una resa in cinese, verifica che sia il modello lato server sia la voce supportino il cinese.

Seleziona un dispositivo di riproduzione e concedi l’autorizzazione. Se il dispositivo non è supportato, viene usata l’uscita predefinita del sistema. Puoi avviare manualmente la lettura ad alta voce e interromperla in qualsiasi momento. La lettura automatica dell’inizio delle nuove risposte è disattivata per impostazione predefinita. Se attivata, legge fino a 400 caratteri; la lettura manuale è limitata a 2.000 caratteri per volta. La riproduzione si interrompe quando inizi a parlare. Le voci del browser sono fornite dal dispositivo, quindi non è garantito che la stessa voce femminile in cinese sia disponibile su tutti i dispositivi.

## <span id="troubleshooting" class="project-doc-anchor" aria-hidden="true"></span><span id="in-che-ordine-eseguire-i-controlli-in-caso-di-errore" class="project-doc-anchor" aria-hidden="true"></span>In che ordine eseguire i controlli in caso di errore {#出错时检查顺序}

| Sintomo | Cosa controllare per prima cosa |
| --- | --- |
| Nessun elenco di microfoni | Controlla i permessi del browser e i dispositivi di ingresso del sistema, poi aggiorna la pagina |
| La registrazione riesce ma il riconoscimento fallisce | Controlla l’indirizzo del servizio, il modello, le credenziali, le impostazioni tra origini diverse e lo stato del servizio |
| C’è testo ma non si sente nulla | Controlla la modalità di uscita, la voce, il volume di sistema e il dispositivo di uscita |
| La voce scompare dopo aver cambiato dispositivo | Seleziona di nuovo una voce disponibile localmente o quella predefinita di sistema |
| L’assistente ha risposto ma l’opera non è cambiata | Verifica se si trattava solo di una discussione e se la proposta è stata salvata e accettata esplicitamente |

L’audio da riconoscere e il testo da leggere ad alta voce vengono inviati al servizio selezionato. Queste funzioni non riutilizzano automaticamente la chiave API del modello di creazione. Non cancellare i dati dell’opera per risolvere problemi audio. Per i modelli e i costi, consulta [Configurazione](/it/getting-started/model-config) e [Cronologia dei consumi](/it/guides/token-cost).
