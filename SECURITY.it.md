# Politica di sicurezza

StoryForge memorizza i manoscritti e i dati dei progetti nel browser dell’utente. Le segnalazioni di sicurezza riguardanti perdita di dati, divulgazione involontaria, corruzione dei dati durante l’importazione o l’esportazione, esposizione di credenziali o vulnerabilità nelle dipendenze sono considerate bloccanti per il rilascio.

## Versione supportata

Solo il commit più recente su `main` e l’ultima release su GitHub ricevono correzioni di sicurezza. Se usi un archivio del codice sorgente meno recente, esporta un backup JSON prima di eseguire l’aggiornamento.

## Reporting

Non aprire una segnalazione pubblica per una vulnerabilità sfruttabile e non includere nelle segnalazioni manoscritti reali, chiavi API, token di accesso, file di backup o dati personali.

Per questo repository, usa la segnalazione privata delle vulnerabilità o la procedura per gli avvisi di sicurezza di GitHub. Includi quanto segue:

- commit, rilascio e identificativo della build interessati;
- passaggi per riprodurre il problema con dati sintetici;
- comportamento previsto e comportamento effettivo;
- valutazione dell’impatto;
- una proposta di correzione, se disponibile.

## Procedura di risposta

1. Conferma la ricezione e riproduci il problema con dati sintetici.
2. Classifica per primi i rischi relativi a perdita di dati, credenziali, esecuzione di codice da remoto e integrità dei backup.
3. Prepara una correzione su un ramo diverso da `main` e coprila con test di regressione.
4. Esegui l’intera pipeline di CI, l’audit delle dipendenze di produzione e i test del browser pertinenti.
5. Pubblica la correzione e divulga i dettagli solo quando gli utenti dispongono di un modo sicuro per aggiornare.

Le dipendenze di produzione vengono controllate con `npm run check:dependencies`. Un avviso di sicurezza di gravità moderata o superiore relativo a una dipendenza di produzione blocca la CI finché la dipendenza non viene aggiornata o l’avviso non viene documentato tramite una deroga architetturale a tempo determinato.
