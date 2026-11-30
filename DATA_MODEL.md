# Modello dati

`Song` versione `1.0` è il formato di scambio tra editor, importatori, esportatori e libreria. Gli schemi JSON sono in [docs/schemas](docs/schemas).

| Elemento | Contenuto |
| --- | --- |
| `Song` | Versione, ID, metadati, sezioni ordinate e sorgente originale. |
| `metadata` | Titolo, autore, lingua, tonalità, BPM, genere, atmosfera, indicazione metrica, capotasto e raccolta. Una stringa vuota indica un dato sconosciuto. |
| `sections` | Sezioni ordinate con ID, nome, tipo (`verse`, `chorus`, `bridge`, `intro`, `outro`, `custom`) e righe ordinate. |
| `lines` | Testo modificabile, numero di battute, accordi e indice Sonicaura facoltativo. `kind: "comment"` rappresenta un commento ChordPro. |
| `chords` | Simbolo conservato come stringa, ID, posizione da zero in unità UTF-16, pulsazione facoltativa da zero e blocco per la rigenerazione. Accordi alla stessa posizione mantengono il loro ordine. |
| `source` | Formato e testo sorgente esatto. Le modifiche avvengono nella copia strutturata. Un JSON Songbook canonico conserva la sorgente incorporata. |
| `generation` | Configurazione facoltativa con metodo di distribuzione e indice della variazione armonica. Atmosfera, genere e tonalità sono nei metadati. |

Il tempo è un intero tra 20 e 400, il capotasto un intero tra 0 e 24, le battute per riga un intero tra 1 e 64. Un accordo può essere posizionato alla fine della riga. La pulsazione indica una posizione musicale dalla partenza della riga ed è indipendente dall'offset nel testo.

Gli identificatori sono univoci fra le sezioni di un brano, fra le righe di una sezione e fra gli accordi di una riga.

Un'importazione Sonicaura ordina per `barIndex` in modo stabile. L'indice mancante usa la posizione di input, il testo o l'accordo mancanti sono rappresentati come assenti, e gli indici duplicati mantengono tutte le righe con un avviso. Un valore presente di tipo non valido genera un errore. Gli accordi sconosciuti restano nel modello. Il TXT usa le righe vuote per separare le sezioni.

L'esportazione ChordPro contiene testo, accordi ancorati, metadati compatibili, sezioni e commenti. Il formato JSON conserva anche pulsazioni, battute, raccolta e sorgente. Le direttive ChordPro non riconosciute sono segnalate e restano disponibili nella sorgente originale.

ChordPro esporta gli a capo interni a un verso o a un commento su righe distinte, recuperate come righe separate quando si reimporta il file.

IndexedDB conserva record `{ song, updatedAt }` indicizzati per ID del brano. Il backup contiene `format: "songbook-studio-backup"`, `version: "1.0"` e una lista di record. Il ripristino valida l'intero file prima della scrittura atomica. Un record con ID già presente viene aggiornato dal backup, gli altri vengono aggiunti.

Confermare l'importazione di un brano nell'editor assegna un nuovo ID al brano. Questo permette di salvare più copie dello stesso file. Per ripristinare gli ID archiviati si usa il backup della libreria.
