import { ChordDiagram } from '../ChordDiagram'
import type { Song, SongLine } from '../../types/song'
import { safeChordOffset } from '../../utils/song'
import './SongbookPreview.css'

interface SongbookPreviewProps {
  song: Song
  activeLineId?: string
  readingMode?: boolean
}

function PreviewLine({ line, active }: { line: SongLine; active: boolean }) {
  if (line.kind === 'comment') return <p className="songbook-comment">{line.lyric}</p>

  const chordsByOffset = new Map<number, string[]>()
  for (const { symbol, offset } of line.chords) {
    if (!symbol.trim()) continue
    const at = safeChordOffset(line.lyric, offset)
    const chords = chordsByOffset.get(at) ?? []
    chords.push(symbol)
    chordsByOffset.set(at, chords)
  }
  const positions = [...chordsByOffset.keys()].sort((first, second) => first - second)
  const offsets = positions[0] === 0 ? positions : [0, ...positions]

  return (
    <div className={`songbook-line ${positions.length ? 'songbook-line-chords' : ''} ${active ? 'songbook-line-active' : ''}`}
      aria-current={active || undefined}>
      {offsets.map((offset, index) => (
        <span className="songbook-fragment" key={offset}>
          {positions.length > 0 && (
            <span className="songbook-fragment-chord">
              {chordsByOffset.get(offset)?.join('  ')}
            </span>
          )}
          <span className="songbook-fragment-text">{line.lyric.slice(offset, offsets[index + 1]) || '\u00a0'}</span>
        </span>
      ))}
    </div>
  )
}

export function SongbookPreview({ song, activeLineId, readingMode = false }: SongbookPreviewProps) {
  const { metadata, sections } = song
  const chordNames = [...new Set(sections.flatMap((section) =>
    section.lines.filter((line) => line.kind !== 'comment')
      .flatMap((line) => line.chords.map(({ symbol }) => symbol.trim()).filter(Boolean)),
  ))]

  return (
    <article className={`songbook-paper ${readingMode ? 'songbook-reading' : ''}`} aria-label="Anteprima del canzoniere">
      <header className="songbook-heading">
        <h2>{metadata.title.trim() || 'Senza titolo'}</h2>
        {metadata.author.trim() && <p className="songbook-author">{metadata.author}</p>}
        <dl className="songbook-meta">
          {metadata.key && <div><dt>Tonalità</dt><dd>{metadata.key}</dd></div>}
          <div><dt>BPM</dt><dd>{metadata.tempo}</dd></div>
          {metadata.timeSignature && <div><dt>Metro</dt><dd>{metadata.timeSignature}</dd></div>}
          {metadata.capo > 0 && <div><dt>Capotasto</dt><dd>{metadata.capo}</dd></div>}
        </dl>
      </header>

      <div className="songbook-sections">
        {!sections.some((section) => section.lines.length > 0) && (
          <p className="songbook-empty">Aggiungi una riga per vederla nel canzoniere.</p>
        )}
        {sections.filter((section) => section.lines.length > 0).map((section) => (
          <section key={section.id} className="songbook-section">
            {section.name.trim() && <h3>{section.name}</h3>}
            {section.lines.map((line) => <PreviewLine key={line.id} line={line} active={line.id === activeLineId} />)}
          </section>
        ))}
      </div>

      {chordNames.length > 0 && (
        <details className="songbook-guitar" open={!readingMode}>
          <summary>Diagrammi degli accordi</summary>
          {metadata.capo > 0 && <p className="songbook-capo-note">Tasti indicati a partire dal capotasto.</p>}
          <div className="songbook-diagrams">
            {chordNames.map((symbol) => <ChordDiagram key={symbol} symbol={symbol} />)}
          </div>
        </details>
      )}
    </article>
  )
}
