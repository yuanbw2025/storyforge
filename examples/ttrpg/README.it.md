# Opere originali di gioco di ruolo da tavolo StoryForge

La prima opera, «Porto della nebbia: L’ultima luce», usa le regole narrative 2d6 di StoryForge. Gli spunti creativi si trovano in [creative-brief.md](fog-harbor/creative-brief.md), mentre il registro di generazione della copertina è in [cover-generation.md](fog-harbor/cover-generation.md). Il pacchetto di distribuzione ufficiale è conservato in `public/games/fog-harbor/game.json` e il catalogo è associato all’hash effettivo.

Per i risultati di convalida attuali, la convalida con API reali e i limiti noti, consulta [Stato di consegna dell’opera](fog-harbor/production-status.md).

## Avviare il punto di accesso per i giocatori

Usa Node.js 24, quindi esegui quanto segue dall’interno del repository:

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Apri l’indirizzo mostrato dal server di sviluppo e vai alla pagina «Giochi di ruolo da tavolo». Nella sezione «Avventure da tavolo» sottostante trovi Porto Nebbia: L’ultima luce e i salvataggi delle avventure esistenti. Puoi giocare anche senza creare un mondo. L’indirizzo indipendente per i giocatori `/storyforge/play` resta disponibile. I giocatori scelgono direttamente un’avventura, configurano la propria API del modello, selezionano un personaggio e iniziano a giocare.

In modalità solitaria, l’IA interpreta il Custode, gli altri personaggi giocanti e i PNG. In modalità multigiocatore locale, i giocatori si passano i ruoli a turno su un unico dispositivo. Le informazioni private sono compresse per impostazione predefinita. Il proprietario del dispositivo può accedere ai dati locali grezzi, quindi il passaggio dei ruoli in locale non offre riservatezza crittografica nei suoi confronti.

I dati di gioco sono salvati nel browser corrente per l’indirizzo attuale del sito. Ricaricando la pagina si riprende dai progressi attuali. «Salva partita» crea un punto di salvataggio, mentre «Carica partita» crea un nuovo ramo e conserva i progressi originali. Prima di cancellare i dati del browser, esporta una copia di backup dello spazio di lavoro tramite le funzioni di gestione dei dati di StoryForge. Le chiavi API sono gestite nelle impostazioni locali e non vanno incluse nei pacchetti di gioco, nelle schermate acquisite o nei repository Git.

## Azioni dei giocatori

1. Accetta l’accordo di gioco e scegli il tuo personaggio e come partecipare.
2. Descrivi l’azione e scegli come applicare le regole. Se non conosci le regole, fai clic su «Chiedi prima al Custode», leggi il consiglio e poi decidi per conto tuo.
3. Il Custode IA risponde alle azioni già risolte e rivela gli indizi in base alle condizioni effettive. Il diario delle indagini conserva gli indizi noti al gruppo.
4. In «I miei segreti» puoi consultare i tuoi obiettivi personali o interrogare il Custode in privato. Le domande private non compaiono nel registro pubblico della sessione.
5. I giocatori decidono dove andare, come andrà a finire e come reagire ai costi che richiedono una loro risposta personale. Puoi mettere in pausa in qualsiasi momento. Dopo un errore dell’API, sistema la configurazione e poi fai esplicitamente clic su «Continua».

## Produrre e pubblicare le opere

Segui questa sequenza: «Modifica del mondo → sigillatura di WorldRelease → brief per il gioco di ruolo da tavolo, SourcePlan e autorizzazione all’avvio → produzione di contenuti e risorse multimediali → revisione → ProductRelease → pacchetto di distribuzione». Non riscrivere nel motore del mondo lo stato di esecuzione, le conversazioni di prova o le chat private dei personaggi.

Le voci della community devono rimandare al pacchetto di distribuzione originale verificato da `verifyProductDistributionBundleV2` e registrare il `bundleHash` effettivo. Il codice di gioco non accetta JSON non verificato per creare direttamente istanze di esecuzione. I dati di prova già presenti nel repository sono riservati ai test: è vietato rinominarli per usarli come opere effettive della community.

La consegna per la prima pubblicazione dovrebbe includere la fonte congelata del mondo, il pacchetto di distribuzione definitivo, la copertina e le risorse multimediali necessarie, le note su provenienza e licenze, un resoconto delle prove di gioco effettive dalla produzione fino al finale, nonché i problemi noti e le statistiche delle chiamate rilevate durante i test. È stato usato un fornitore reale per verificare il passaggio dal mondo al prodotto e la giocabilità fino al finale. La consegna come anteprima per la comunità non consente comunque di dichiarare conclusa la commercializzazione.
