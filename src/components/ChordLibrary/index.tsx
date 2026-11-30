import { useState } from 'react'
import { ChordDiagram } from '../ChordDiagram'
import { GUITAR_CHORD_CATALOG } from '../../data/chordCatalog'
import './ChordLibrary.css'

const groups = [
  { difficulty: 'facile', title: 'Facili', description: 'Accordi aperti e forme accessibili.' },
  { difficulty: 'media', title: 'Intermedi', description: 'Incluse forme mobili e barrè.' },
] as const

export function ChordLibrary() {
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLowerCase()
  const visibleGroups = groups.map((group) => ({
    ...group,
    chords: GUITAR_CHORD_CATALOG.filter(({ symbol, difficulty }) =>
      difficulty === group.difficulty && symbol.toLowerCase().includes(normalizedQuery)),
  })).filter(({ chords }) => chords.length > 0)

  return (
    <>
      <header className="page-heading">
        <div>
          <h1>Accordi per chitarra</h1>
          <p>Una raccolta dei principali accordi, dai più semplici alle forme intermedie.</p>
        </div>
      </header>
      <div className="chord-library-toolbar">
        <label htmlFor="chord-library-search">Cerca un accordo</label>
        <input
          id="chord-library-search"
          className="input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Per esempio: Am, F, Cadd9"
        />
      </div>
      {visibleGroups.length > 0 ? visibleGroups.map(({ difficulty, title, description, chords }) => (
        <section className="chord-library-group" key={difficulty} aria-labelledby={`chord-group-${difficulty}`}>
          <header>
            <div>
              <h2 id={`chord-group-${difficulty}`}>{title}</h2>
              <p>{description}</p>
            </div>
            <span>{chords.length} accordi</span>
          </header>
          <div className="chord-library-grid">
            {chords.map(({ symbol }) => (
              <article className="chord-library-card" key={symbol} aria-label={`Accordo ${symbol}`}>
                <ChordDiagram symbol={symbol} />
              </article>
            ))}
          </div>
        </section>
      )) : (
        <p className="chord-library-empty" role="status">Nessun accordo trovato.</p>
      )}
    </>
  )
}
