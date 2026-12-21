# Persistenza dell'account locale

I check-out del codice sorgente, i pacchetti portatili e il runtime desktop condividono **solo** l'identità del client dell'utente OS corrente. Le porte dei rami, i profili del browser, le opere IndexedDB, le impostazioni di IA e i manoscritti rimangono indipendenti. Nessuna credenziale viene scritta all'interno di un repository, di un output di build, di un pacchetto o di un'opera esportata.

Il runtime loopback ripristina l'account prima di caricare l'entry point dell'app. La prova email esistente e il token client opaco emesso dal server restano autoritativi; ciò non aggiunge alcun bypass anonimo né credenziali del fornitore/ruolo di servizio. I siti hostizzati e Android ordinari mantengono il loro archivio di origine/app esistente. Le build Showcase e i fixture Playwright isolati non utilizzano questo bridge.

La cache privata si trova in `StoryForgeAccount` all'interno di Application Support di macOS, di LocalAppData di Windows o di `~/.local/share` in Linux. È definita in base all'origine del servizio di account, con una directory `0700` e file JSON atomici `0600` su POSIX. Windows utilizza le autorizzazioni LocalAppData private dell'utente corrente. Si tratta di una cache delle credenziali del client locale, non di un keychain crittografato; proteggere di conseguenza l'account del sistema operativo.
`STORYFORGE_ACCOUNT_STATE_DIR` seleziona una cache separata per test isolati, e `STORYFORGE_TEST_USER_DATA` desktop ottiene sempre la propria cache di test.

Un accesso al browser esistente viene adottato solo in una cache mai utilizzata. Il logout scrive una revisione vuota anziché eliminare la cache; i rami obsoleti non possono rivitalizzare la vecchia credenziale. Le scritture con confronto e scambio serializzano gli accessi/logout e i cambi di account. Altre finestre aggiornano l'identità quando acquisiscono il focus o durante i controlli di primo piano visibili. Gli editor attivi mantengono l'accesso al lavoro locale quando l'identità diventa non disponibile. La revoca/scadenza lato server si applica ancora; la route di attività del client esistente aggiorna le sessioni valide. Gli errori locali/di rete non eliminano un accesso dell'origine corrente.

L'endpoint accetta solo richieste JSON di loopback e same-origin con un header esplicito; non ha alcuna autorizzazione CORS, nessun reindirizzamento e nessuna route di file pubblici/statici. Le richieste e gli errori non registrano mai le credenziali o i percorsi privati. Il bootstrap non contiene dati utente integrati e viene servito con „`no-store`“ e policy delle risorse same-origin. Frame/origini di terze parti, client LAN e intestazioni Host ostili vengono rifiutati.

Checks:

```sh
node --test scripts/local-account/store.test.mjs scripts/local-account/bridge.test.mjs scripts/distribution/server.test.mjs
node --test scripts/local-account/browser-smoke.mjs
npx playwright test --config playwright.account.config.ts
```

Il test di fumo del browser utilizza nuovi profili di test, due origini di loopback indipendenti, runtime riavviate e una directory privata usa e getta. Non invia email reali e non accede mai al profilo del browser dell'utente. La creazione dei pacchetti di produzione include solo il codice della runtime. I server di sviluppo in esecuzione richiedono un normale riavvio per caricare un bridge appena installato; nessun servizio viene riavviato con la forza da questo modulo.

I test di regressione dello store iniettano fallimenti solo nelle fixture usa e getta. Verificano i tipi rigorosi dei campi di identità, il rilascio di un lock di proprietà dopo un timbro proprietario fallito e la preservazione sia degli errori di scrittura che di pulizia. Un errore di pulizia dopo una rinomina atomica rimane una conferma sconosciuta, mai un successo o un retry nascosto.