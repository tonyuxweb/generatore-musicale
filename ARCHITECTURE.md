# Architettura di SONGBOOK

L'applicazione React e TypeScript viene compilata da Vite come sito statico. Il browser esegue elaborazione, conversioni, rendering e salvataggio. Il flusso ordinario non usa account, servizi di rete, modelli linguistici o credenziali. Il server di sviluppo di Vite serve solo i file locali.

## Moduli e interfacce

| Modulo                                         | Contratto                                                                                                                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `types/song`                                   | `Song`, `SongSection`, `SongLine`, `ChordPlacement` e metadati comuni.                                                                                             |
| `utils/song`                                   | `createSong`, `createSection`, `createLine`, `duplicateSection` e `duplicateSongContent` costruiscono o copiano il modello con ID stabili.                         |
| `utils/createSongFromText`                     | `createSongFromText(testo, opzioni)` separa i versi in sezioni, imposta una durata iniziale e conserva la sorgente.                                                |
| `services/jsonParser`                          | `parseSongFile(nome, testo)` riconosce il formato e restituisce `{ song, format, warnings }`. `parseSongJson`, `validateSong` e `serializeSong` gestiscono i JSON. |
| `services/chordProConverter`                   | `parseChordPro(testo, titoloPredefinito?)` e `serializeChordPro(song)` convertono tra notazione ChordPro e modello interno.                                        |
| `services/storageService`                      | `listSongs`, `saveSong`, `deleteSong`, `duplicateSong`, `createBackup` e `restoreBackup` gestiscono IndexedDB.                                                     |
| `services/pdfExporter`                         | `createSongbookPdf(song, opzioni?)` produce un documento jsPDF. `exportSongbookPdf` lo scarica.                                                                    |
| `store`                                        | Zustand conserva il brano attivo, la navigazione e le preferenze dell'interfaccia. IndexedDB conserva i brani.                                                     |
| `ChordEditor` e `SongbookPreview`              | Ricevono lo stesso `Song`. L'editor restituisce il modello aggiornato in modo immutabile.                                                                          |
| `data/chordFingerings`                         | Fornisce le diteggiature verificate per i diagrammi a schermo e in PDF.                                                                                            |
| `data/strummingPatterns` e `StrummingPatterns` | Catalogo locale di ritmi predefiniti e anteprima audio di una battuta in 3/4 o 4/4.                                                                                |

I parser operano sull'intero file. L'importazione mostra formato, avvisi e anteprima prima di caricare il brano. L'editor aggiorna l'anteprima a ogni modifica. Il comando Salva scrive in IndexedDB, mentre l'esportazione usa lo stato corrente dell'editor. I download sono generati come file dal browser.

## Motore musicale

- `HarmonyEngine.generate(song, settings)` riceve testo strutturato, atmosfera, genere, tonalità facoltativa e distribuzione. La valutazione combina stile, modalità e facilità delle diteggiature. `HarmonyEngine.regenerate` e `HarmonyEngine.regenerateSection` conservano le impostazioni ritmiche e i posizionamenti bloccati.
- `KeyEngine` crea tonalità e scale. `ChordEngine` legge gli accordi, riconosce tonalità e gradi e propone risoluzioni. `ProgressionEngine` valuta le progressioni del catalogo rispetto ai profili.
- `transposeSong(song, semitones)` in `TranspositionEngine` sposta fondamentali, bassi e tonalità preservando qualità, sorgente e posizionamenti.

I motori musicali operano senza React o Web Audio. Generatore e importazione aprono lo stesso editor.

## Player e anteprima ritmica

- `StrummingPatterns` permette di consultare e ascoltare pattern ritmici isolati con Web Audio locale.
- `RhythmEngine.schedule(song, pattern)` produce eventi ordinati a partire da metro, battute e pulsazioni esplicite. `audioService` riceve gli eventi e gestisce avvio, pausa, ripresa, stop, loop e metronomo sul contesto audio locale.

## Decisioni

Il generatore riconosce sezioni esplicite e righe vuote. Titolo omesso e durata iniziale hanno come suggerimenti il primo verso e una battuta per riga. La distribuzione usa pulsazioni e ancoraggi nel testo, memorizzati separatamente. Font e dati sono locali.
