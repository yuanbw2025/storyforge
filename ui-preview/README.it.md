# Anteprima della nuova interfaccia

Questa directory conserva 199 pagine di esempio con uno stile approvato. Le anteprime HTML autonome restano un riferimento per il design visivo. L’applicazione in produzione non monta più questi componenti e tutte le route del prodotto conducono alle rispettive pagine effettive. Testi, dati e interazioni delle anteprime servono solo a illustrare lo stile.

- `src/catalog.ts` definisce prodotti, pagine, campi e identificativi interni di copertura.
- `src/PreviewApp.tsx` gestisce lo stato di visualizzazione e le finestre di dialogo; `src/main.tsx` è il punto di ingresso HTML autonomo. L’anteprima autonoma usa la navigazione tramite hash, mentre l’applicazione principale usa React Router. Le due non condividono lo stato di esecuzione delle pagine.
- Non importare lo store, il database, l’IA, il registro o i servizi applicativi dell’applicazione principale e non registrare un service worker.
- Riutilizza le immagini di esempio esistenti in `public/demo-assets/mist-harbor` e `public/prototypes/tidewake-town/media`. Questa directory aggiunge solo sfondi per la cornice cartacea, mappe e alcuni materiali di esempio locali.
- L’anteprima pubblica non include le immagini originali di riferimento per il design tratte dai documenti nel cloud né i materiali di revisione interni.

Vite usa un punto di ingresso HTML autonomo per la build. Dopo aver eseguito `npm run dev`, puoi aprire `/storyforge/ui-preview/index.html#home/today`. `npm run build` verifica il TypeScript dell’anteprima e genera la pagina. L’anteprima HTML autonoma non avvia il database dell’applicazione e non passa per le route dell’app in produzione. Il punto di ingresso dell’anteprima mantiene le regole di esclusione PWA esistenti.

Le implementazioni future dovranno integrarsi gradualmente con i contratti in vigore, un prodotto alla volta. Gli stati di esempio come «Salvato» e «Pubblicato» non rappresentano funzionalità effettive del prodotto né risultati di operazioni di scrittura.

## Nuova navigazione nell’app

- `/storyforge/`: nuova pagina iniziale; `/storyforge/long`: Narrativa lunga, con funzionalità già integrate.
- `/storyforge/short`, `/world`, `/script`, `/comic`, `/motion`, `/ttrpg`, `/chat`, `/town`, `/avg`, `/adventure` e `/openworld` (tutti sotto il percorso di base `/storyforge`): le pagine dei rispettivi prodotti nell’applicazione di produzione. Un segmento finale facoltativo indica l’ID della pagina, ad esempio `/storyforge/short/intent`.
- I nomi dei prodotti e il relativo ordine nella navigazione in alto provengono tutti da `catalog.ts`. I prodotti non sono più raggruppati sotto «Altre opere».
- Solo il risolutore di compatibilità dell’applicazione di produzione reindirizza i vecchi link diretti `?tab=...` al punto di accesso attuale del prodotto. La nuova navigazione in alto e il link per tornare alla pagina iniziale non passano dalla vecchia panoramica.
- Le azioni di esempio nelle pagine di anteprima modificano solo lo stato in memoria: non creano opere, non adottano contenuti e non invocano i modelli dell’applicazione. I contenuti e le azioni delle pagine verranno sostituiti in seguito, un prodotto alla volta.

L’anteprima statica indipendente serve solo come riferimento stilistico. Nessuna dicitura «Salvato» o «Pubblicato» e nessun pulsante di esempio dimostrano che la funzionalità sia effettivamente disponibile nel prodotto.
