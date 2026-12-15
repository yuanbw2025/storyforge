---
title: Plugin e Laboratorio
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugins-and-workshop" class="project-doc-anchor" aria-hidden="true"></span><span id="plugin-e-laboratorio" class="project-doc-anchor" aria-hidden="true"></span>Plugin e Laboratorio {#插件与创意工坊}

**Aggiungi alla tua fucina le funzionalità che desideri.** Un plugin può essere una nuova cronologia storica, una bacheca di scrittura, un set di schede di contenuto o uno strumento completo con interfaccia, dati e funzionalità IA. Opere diverse possono usare plugin diversi.

::: warning Anteprima per sviluppatori
Questo documento riguarda l’anteprima 1.0 del plugin, l’API 1 e l’SDK 0.1. La [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) è stata integrata il 2026-10-09. Per accedere è ancora necessario abilitare esplicitamente nell’app l’anteprima per sviluppatori del Laboratorio. L’inserimento nel catalogo e l’attivazione del codice vengono confermati separatamente. La compatibilità a lungo termine tra versioni dell’API o dell’SDK non è ancora garantita.
:::

## <span id="start-here" class="project-doc-anchor" aria-hidden="true"></span><span id="inizia-da-qui" class="project-doc-anchor" aria-hidden="true"></span>Inizia da qui {#从这里开始}

| Il tuo obiettivo | Passo successivo | Cosa otterrai |
| --- | --- | --- |
| Provare prima una funzionalità creata da qualcun altro | [Installazione e utilizzo](/it/workshop/install) | Un plugin da usare in un’opera o in un mondo di prova |
| Hai un’idea, ma non sai programmare | [Affida lo sviluppo alla tua IA](/it/workshop/ai) | Istruzioni, un pacchetto di risorse e uno Skill da fornire a un’IA di programmazione |
| Scrivere il codice in autonomia | [Sviluppa il tuo primo plugin](/it/workshop/develop) | Una funzionalità autonoma che può salvare dati ed essere impacchettata per l’installazione |
| Condividere il tuo plugin con altre persone | [Pubblicazione e manutenzione](/it/workshop/publish) | La condivisione di un file o l’inserimento nel catalogo della community |
| Si verifica un errore, non trovi i dati o un aggiornamento non riesce | [Risoluzione dei problemi e ripristino](/it/workshop/troubleshooting) | Una procedura per conservare i dati e individuare il problema |

## <span id="what-can-you-build-today" class="project-doc-anchor" aria-hidden="true"></span><span id="cosa-puoi-fare-ora" class="project-doc-anchor" aria-hidden="true"></span>Cosa puoi fare ora {#现在能做什么}

Gli esempi qui sotto illustrano ciò che possono fare i plugin senza limitarne gli argomenti. La possibilità di soddisfare una determinata esigenza dipende dalle interfacce pubbliche necessarie.

| Risultato desiderato | Metodo attuale | Directory del codice sorgente dei plugin di riferimento |
| --- | --- | --- |
| Aggiungere note autonome, schede d’ispirazione per i personaggi o una bacheca delle attività | Creare un’interfaccia e record propri del plugin e integrarli nello spazio di lavoro dell’autore | `writing-notes`, `idea-cards` |
| Rendere più flessibili la cronologia e lo sviluppo della storia | Aggiungere o sostituire i pannelli della storia del mondo e dello sviluppo narrativo dell’opera, riutilizzando i dati storici di riferimento | `world-timeline`, `story-board` |
| Usare il calendario di un altro plugin per la cronologia | Esporre un servizio, dichiarare una dipendenza da una versione esatta e combinare i plugin | `calendar`, `world-timeline` |
| Condividere schede di ambientazione o un set completo di strumenti di scrittura | Usare un pacchetto di contenuti senza codice o un pacchetto combinato con dipendenze bloccate | `prompt-cards`, `writer-bundle` |
| Personalizzare l’ideazione con l’IA e i risultati strutturati | Dichiarare attività, contesto e formato dei risultati; l’autore avvia l’attività, modifica i risultati e li conferma | `idea-cards` |
| Condividere un flusso modificabile per generare trame | Copiare il flusso dichiarato nello spazio di lavoro a nodi di Narrativa lunga, dove l’autore potrà eseguirlo | `plot-flow` |
| Usare le festività definite in un plugin in un mondo e nei suoi prodotti derivati | Visualizzare esplicitamente l’anteprima, confermare l’inserimento nelle voci del mondo e procedere con il flusso di archiviazione del mondo già esistente | `world-festivals` |
| Personalizzare le regole di risoluzione del gioco di ruolo da tavolo | Usare il formato RulePack esistente e congelare le regole alla pubblicazione del prodotto | `harbor-rules` |
| Collegare fonti di ricerca o strumenti esterni | Dichiarare fonti di rete o usare una connessione a uno strumento MCP approvata dall’applicazione host | `research-desk`, `tool-desk` |

Il codice sorgente si trova in `examples/plugins/` nel repository ed è incluso anche nel [kit di sviluppo per l’IA](/it/workshop/ai). Anche se non sai programmare, puoi descrivere alla tua IA gli effetti della tabella qui sopra.

## <span id="choose-a-package-type" class="project-doc-anchor" aria-hidden="true"></span><span id="come-scegliere-tra-i-tre-pacchetti" class="project-doc-anchor" aria-hidden="true"></span>Come scegliere tra i tre pacchetti {#三种包怎么选}

- **Plugin funzionali**: contengono codice e possono fornire interfacce interattive, elaborazione dei dati, funzionalità di IA o accesso a strumenti esterni.
- **Pacchetti di contenuti**: non hanno un punto di ingresso per l’esecuzione e forniscono record di contenuto strutturati. Non aspettarti che un pacchetto di contenuti qualsiasi diventi automaticamente un’interfaccia dedicata o scriva direttamente nel canone ufficiale.
- **Pacchetti combinati**: non hanno un punto di ingresso per l’esecuzione e fissano le versioni di un insieme di plugin. Le dipendenze devono essere scaricabili nello stesso momento e l’attribuzione dei dati deve essere coerente.

## <span id="set-realistic-expectations" class="project-doc-anchor" aria-hidden="true"></span><span id="quali-aspettative-vanno-riviste" class="project-doc-anchor" aria-hidden="true"></span>Quali aspettative vanno riviste? {#哪些预期需要调整}

I plugin non sono patch con cui modificare a piacere il codice sorgente di StoryForge. Le interfacce dedicate alla sostituzione riguardano attualmente la storia del mondo e lo sviluppo della trama. Gli altri prodotti offrono uno spazio di lavoro generico per gli autori, ma ciò non significa che si possano sostituire tutti gli editor, i pulsanti, gli algoritmi di generazione e gli elementi della logica di esecuzione del gioco. Puoi proporre nuove interfacce tramite [Suggerimenti di funzionalità](/it/feedback/feature).

Per eseguire i normali plugin non è necessario installare Node o Python. Per sviluppare plugin serve un ambiente di sviluppo. I plugin che richiamano programmi locali potrebbero richiedere l’avvio di un servizio ponte separato. L’IA e i servizi esterni possono comportare costi. L’installazione di un plugin non avvia automaticamente chiamate ai modelli.

I plugin nativi dell’interfaccia vengono eseguiti sulla stessa origine di StoryForge. Usa solo plugin di cui ritieni affidabili gli autori e la provenienza del codice. Le dichiarazioni delle funzionalità aiutano a capire a cosa serve un plugin, ma non isolano il codice dannoso in una sandbox. La disattivazione o la disinstallazione non elimina i dati del plugin. In assenza del plugin puoi consultare i record grezzi, ma per le interazioni specifiche del plugin devi reinstallare la versione corrispondente.
