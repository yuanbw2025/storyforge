---
title: Guasti e ripristino dei plugin
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugin-troubleshooting-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="guasti-e-ripristino-dei-plugin" class="project-doc-anchor" aria-hidden="true"></span>Guasti e ripristino dei plugin {#插件故障与恢复}

Conserva innanzitutto l’opera, il pacchetto di installazione originale e il messaggio di errore. Non cancellare i dati del sito né eliminare IndexedDB e non provare una migrazione sconosciuta direttamente sull’opera effettiva. Per un backup completo, consulta [Backup e ripristino](/it/guides/backup-restore).

| Sintomo | Prima verifica | Passo successivo |
| --- | --- | --- |
| Nessun accesso al Laboratorio | La versione dell’app include l’anteprima? È stato aperto il percorso corretto dell’app? | Apri `/workshop` in quell’app e attiva l’anteprima per sviluppatori. Per le versioni precedenti, consulta lo [stato attuale](/it/workshop/). |
| Nessuna funzionalità dopo l’installazione | Installazione e attivazione sono separate. Hai selezionato l’opera o il mondo corretto? | In «Installati», conferma che ritieni attendibile il plugin e attivalo, poi vai all’area di lavoro o alla pagina della cronologia pertinente. |
| Un pacchetto di contenuti non ha un pulsante proprio | Non ha un’interfaccia per eseguire codice. | Consulta «Contenuti dei plugin salvati». Per un’interfaccia dedicata serve il plugin funzionale corrispondente. |
| Dipendenza mancante o versione non corrispondente | Il plugin richiede una versione esatta, non una versione più recente qualsiasi. | Installa le dipendenze dichiarate dall’autore. Non modificare il manifesto per fingere la compatibilità. |
| La destinazione risulta già sostituita | Nello stesso ambito è già attivo un plugin che sostituisce lo stesso modulo. | Disattiva il plugin sostitutivo esistente prima di attivare quello nuovo. |
| Download del catalogo non riuscito | L’indirizzo punta a dati JSON o al pacchetto grezzo? Verifica HTTPS, CORS, reindirizzamenti e impronta. | Chiedi all’autore di correggere la distribuzione, oppure procurati il file originale da una fonte attendibile e installa da quel file. Non disattivare le impostazioni di sicurezza del browser. |
| Conflitto tra file della stessa versione | L’ID e la versione sono identici, ma i byte dei file differiscono. | L’autore deve pubblicare una nuova versione. Non sovrascrivere quella esistente. |
| Conflitto durante il salvataggio | Un’altra scheda o operazione ha già aggiornato il record. | Copia prima il testo non salvato, ricarica il record più recente e unisci le modifiche manualmente. Non forzare la sovrascrittura. |
| Dati mancanti dopo il cambio di browser | Sono cambiati il dominio, la porta, il browser o la configurazione? | Torna all’ambiente originale, esporta un backup completo e importalo nel nuovo ambiente. I dati non si sincronizzano automaticamente tra indirizzi diversi. |
| L’IA non ha generato nulla o non è possibile confermare il risultato | Controlla la configurazione del modello, se l’autore ha avviato l’attività e se la proposta è scaduta. | Consulta «Cronologia attività IA». Se la proposta è scaduta o l’esito è sconosciuto, verifica cos’è successo prima di riprovare. Non ripetere i tentativi alla cieca. |
| Strumenti MCP non disponibili | Il servizio è in esecuzione? Controlla indirizzo, protocollo, nome dello strumento, autenticazione e restrizioni di rete del browser. | Segui le istruzioni del plugin per verificare il bridge locale o il servizio esterno. Le funzionalità non supportate, come Apps, non si possono attivare modificando i prompt. |

## <span id="a-plugin-breaks-the-page" class="project-doc-anchor" aria-hidden="true"></span><span id="un-plugin-causa-un-errore-nella-pagina" class="project-doc-anchor" aria-hidden="true"></span>Un plugin causa un errore nella pagina {#插件导致页面报错}

Usa prima la **modalità provvisoria** del Laboratorio. Se la pagina non si apre normalmente, aggiungi `?safe-plugins=1` all’indirizzo del Laboratorio nell’app che stai usando. Se l’indirizzo contiene già parametri di query, usa invece `&safe-plugins=1`. Ad esempio: `http://localhost:5173/storyforge/workshop/installed?safe-plugins=1`. Sostituisci l’indirizzo di esempio con il tuo.

L’avvio sicuro salta i plugin prima della valutazione dei moduli. Dopo aver disattivato il plugin difettoso, esci dalla modalità provvisoria e controlla uno alla volta i plugin attendibili. Se un plugin ha già bloccato la pagina in un ciclo infinito, chiudi prima la scheda e apri direttamente l’indirizzo di avvio sicuro in una nuova scheda. L’avvio sicuro non può arrestare un thread principale già bloccato.

## <span id="upgrade-failure-or-older-content" class="project-doc-anchor" aria-hidden="true"></span><span id="se-l-aggiornamento-non-riesce-o-ti-servono-contenuti-precedenti" class="project-doc-anchor" aria-hidden="true"></span>Se l’aggiornamento non riesce o ti servono contenuti precedenti {#升级失败或需要旧内容}

1. Conserva un backup completo, il vecchio pacchetto e quello nuovo. Annota l’ID del plugin, la versione e il messaggio di errore.
2. Se la convalida della migrazione o la transazione non va a buon fine, la generazione di dati originale deve essere conservata. Non aggirare l’errore eliminando i dati o cambiando la versione dello schema.
3. In «Installati», seleziona una generazione di dati precedente disponibile in **Ripristino dei dati e registro delle operazioni**. Se manca il pacchetto corrispondente, reinstalla quella versione esatta.
4. Il ripristino copia i contenuti precedenti in una nuova generazione di dati senza eliminare le modifiche più recenti effettuate prima del ripristino. Poi verifica i contenuti e decidi se attivare il plugin.
5. Se il plugin è disattivato o manca il pacchetto, controlla i record originali in «Banco di lavoro dei plugin → Contenuti dei plugin salvati». Poter vedere i record non significa che sia ancora disponibile un’interfaccia di modifica dedicata.

Le proposte precedenti dell’IA e i risultati degli strumenti importati restano una cronologia di sola lettura. L’importazione non ripristina i permessi di scrittura, interrogazione o annullamento delle vecchie attività. Per continuare a creare nella nuova opera, avvia esplicitamente una nuova attività.

## <span id="submit-useful-feedback" class="project-doc-anchor" aria-hidden="true"></span><span id="come-inviare-feedback-utile" class="project-doc-anchor" aria-hidden="true"></span>Come inviare feedback utile {#怎样提交有用的反馈}

Indica la versione o il commit di StoryForge, l’ID, la versione e il digest del plug-in, il browser e il sistema operativo, l’opera o il mondo interessato, il passaggio in cui si manifesta il problema, il risultato previsto e quello effettivo e se il problema è riproducibile in un’opera di prova separata. Allega una schermata priva di dati sensibili o un esempio minimo.

Non allegare bozze private reali, l’intero database del browser o chiavi API. Per i problemi di codice, contatta prima l’autore del plugin. I problemi relativi all’interfaccia dell’applicazione host, all’installazione o al recupero dei dati possono essere segnalati tramite il [Centro feedback](/it/feedback/). Dopo aver corretto il problema, l’autore dovrebbe comunque incrementare il numero di versione, per evitare che gli utenti debbano installare file sostitutivi di provenienza sconosciuta.
