# Nozioni di base per l’installazione locale dei modelli audio

Solo per l’installazione esplicita nell’ambiente di esecuzione sperimentale locale. Non esegue inferenze, non legge credenziali né opere nel browser e non offre accesso all’adozione di candidati o alla pubblicazione. Il doppiaggio rimane affidato al flusso di lavoro esistente per la produzione battuta per battuta, le prove HTTP, l’ascolto di verifica e la selezione audio, e l’associazione per l’utilizzo.

`pinned_model_install.py` usa, per ogni flusso di lavoro, la revisione completa del relativo repository e il suo manifesto con le dimensioni dei file e gli hash SHA-256 o gli ID dei blob Git. I limiti sono di 256 file e 32 GiB complessivi e di 16 GiB per file; dopo l’installazione restano liberi 8 GiB. Due worker di download effettuano una sola chiamata a curl con limiti per ogni file; per riprendere il download occorre eseguire nuovamente lo script in modo esplicito. Il mirror deve essere selezionato esplicitamente tramite un parametro e i byte ricevuti devono comunque corrispondere all’hash originario fissato. Vengono verificati il percorso del modello, i file esistenti e la loro identità, i download parziali e le installazioni simultanee. In caso di errore, i byte originali e i file parziali vengono conservati; lo script non riprova automaticamente e non sovrascrive i file danneggiati.

Al termine dell’installazione, verifica di nuovo ogni file e genera un `storyforge-model-lock.json` compatibile con i lettori Qwen esistenti. Prima scrivi per intero un file di sigillo temporaneo separato e sincronizzalo con fsync, poi sostituisci l’originale con un’operazione atomica. In caso di interruzione, conserva il file di sigillo originale e il file temporaneo da verificare. Questo non sostituisce le verifiche in fase di esecuzione della licenza del modello, del codice e delle dipendenze, né trasforma la licenza del modello in diritti su opere, personaggi o risorse multimediali di riferimento.

Il test simula solo il trasferimento di file pubblici, senza scaricare i pesi del modello né invocarlo:

```sh
python3 -m unittest discover -s scripts/avg-local-audio -p 'test_*.py' -v
python3 -m unittest discover -s scripts/avg-local-voice -p 'test_*.py' -v
```

L’ambiente di verifica attuale è il computer locale con macOS. I blocchi e gli ambienti di esecuzione degli altri sistemi devono ancora essere verificati separatamente. La cache di compilazione può essere ricreata. Questo programma di installazione non elimina i pesi dei modelli, le immagini e l’audio originali, gli output non riusciti né i backup degli utenti.
