import { useRef } from 'react'
import {
  ArrowDown, ArrowUp, Copy, LockKeyhole, Music2, Plus, RotateCcw, Trash2, UnlockKeyhole,
} from 'lucide-react'
import type { ChordPlacement, SectionType, Song, SongLine, SongSection } from '../../types/song'
import { createId, createLine, createSection, duplicateSection, sectionLabels } from '../../utils/song'
import { NumberInput } from '../NumberInput'
import './ChordEditor.css'

interface ChordEditorProps {
  song: Song
  onChange: (song: Song) => void
  onTranspose?: (semitones: number) => void
  onRegenerate?: () => void
  onRegenerateSection?: (sectionId: string) => void
}

function shiftItem<T>(items: T[], index: number, direction: -1 | 1) {
  const moved = [...items]
  const target = index + direction
  if (target >= 0 && target < moved.length) [moved[index], moved[target]] = [moved[target], moved[index]]
  return moved
}

function reanchorChordPositions(lyric: string, nextLyric: string, chords: ChordPlacement[]) {
  let prefix = 0
  while (prefix < lyric.length && prefix < nextLyric.length && lyric[prefix] === nextLyric[prefix]) prefix++
  let end = lyric.length
  let nextEnd = nextLyric.length
  while (end > prefix && nextEnd > prefix && lyric[end - 1] === nextLyric[nextEnd - 1]) {
    end--
    nextEnd--
  }
  return chords.map((chord) => {
    if (chord.offset <= prefix) return chord
    const offset = chord.offset >= end
      ? chord.offset + nextLyric.length - lyric.length
      : Math.min(chord.offset, nextEnd)
    return { ...chord, offset }
  })
}

interface LineEditorProps {
  line: SongLine
  index: number
  count: number
  beatsPerBar: number
  onChange: (line: SongLine) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
}

function LineEditor({ line, index, count, beatsPerBar, onChange, onMove, onRemove }: LineEditorProps) {
  const textarea = useRef<HTMLTextAreaElement>(null)
  const lineNumber = index + 1
  const isComment = line.kind === 'comment'
  const maxBeat = (line.bars * beatsPerBar) - 0.01
  const updateChord = (id: string, edits: Partial<ChordPlacement>) => {
    onChange({ ...line, chords: line.chords.map((chord) => chord.id === id ? { ...chord, ...edits } : chord) })
  }
  const addChord = () => {
    const chord = { id: createId(), symbol: '', offset: textarea.current?.selectionStart ?? 0, locked: false }
    onChange({ ...line, chords: [...line.chords, chord] })
  }
  const setBars = (bars: number) => {
    const lastBeat = (bars * beatsPerBar) - 0.01
    onChange({
      ...line,
      bars,
      chords: line.chords.map((chord) =>
        chord.beat !== undefined && chord.beat > lastBeat ? { ...chord, beat: lastBeat } : chord),
    })
  }

  return (
    <div className="song-editor-line">
      <div className="song-editor-line-header">
        <span className="song-editor-line-number">{isComment ? 'Commento' : `Riga ${lineNumber}`}</span>
        {!isComment && (
          <label className="song-editor-bars">
            <span>Battute</span>
            <NumberInput className="input" min={1} max={64}
              aria-label={`Battute della riga ${lineNumber}`} value={line.bars} onChange={setBars} />
          </label>
        )}
        <div className="song-editor-move">
          <button type="button" className="button button-ghost button-icon" disabled={index === 0}
            title="Sposta riga in alto" aria-label={`Sposta riga ${lineNumber} in alto`} onClick={() => onMove(-1)}>
            <ArrowUp size={14} />
          </button>
          <button type="button" className="button button-ghost button-icon" disabled={index === count - 1}
            title="Sposta riga in basso" aria-label={`Sposta riga ${lineNumber} in basso`} onClick={() => onMove(1)}>
            <ArrowDown size={14} />
          </button>
          <button type="button" className="button button-ghost button-icon song-editor-delete"
            title="Elimina riga" aria-label={`Elimina riga ${lineNumber}`} onClick={onRemove}>
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <textarea className="input song-editor-lyric" rows={1} ref={textarea}
        aria-label={`Testo della riga ${lineNumber}`} placeholder={isComment ? 'Commento' : 'Scrivi un verso'}
        value={line.lyric}
        onChange={(event) => {
          const lyric = event.currentTarget.value
          onChange({ ...line, lyric, chords: reanchorChordPositions(line.lyric, lyric, line.chords) })
        }} />

      {!isComment && (
        <div className="song-editor-chords">
          {line.chords.map((chord, chordIndex) => (
            <div className="song-editor-chord" key={chord.id}>
              <div className="song-editor-chord-input">
                <Music2 className="song-editor-note" size={14} aria-hidden="true" />
                <input className="input" type="text" spellCheck={false} placeholder="Es. Am"
                  aria-label={`Accordo ${chordIndex + 1} della riga ${lineNumber}`}
                  value={chord.symbol} onChange={(event) => updateChord(chord.id, { symbol: event.currentTarget.value })} />
                <button type="button" className="button button-ghost button-icon"
                  title={chord.locked ? 'Sblocca accordo' : 'Blocca accordo'}
                  aria-label={`${chord.locked ? 'Sblocca' : 'Blocca'} accordo ${chordIndex + 1} della riga ${lineNumber}`}
                  aria-pressed={chord.locked} onClick={() => updateChord(chord.id, { locked: !chord.locked })}>
                  {chord.locked ? <LockKeyhole size={14} /> : <UnlockKeyhole size={14} />}
                </button>
                <button type="button" className="button button-ghost button-icon song-editor-delete"
                  title="Elimina accordo" aria-label={`Elimina accordo ${chordIndex + 1} della riga ${lineNumber}`}
                  onClick={() => onChange({ ...line, chords: line.chords.filter(({ id }) => id !== chord.id) })}>
                  <Trash2 size={14} />
                </button>
              </div>
              <details className="song-editor-placement">
                <summary>Posizione</summary>
                <div>
                  <label>
                    <span>Caratteri prima dell’accordo</span>
                    <NumberInput className="input" min={0} max={line.lyric.length}
                      value={chord.offset} onChange={(offset) => updateChord(chord.id, { offset })} />
                  </label>
                  <label>
                    <span>Pulsazione iniziale</span>
                    <input className="input" type="number" min={1} max={maxBeat + 1} step="any"
                      value={chord.beat === undefined ? '' : chord.beat + 1}
                      placeholder="Automatica" onChange={(event) => {
                        const beat = event.currentTarget.valueAsNumber - 1
                        updateChord(chord.id, { beat: Number.isFinite(beat) ? Math.max(0, Math.min(maxBeat, beat)) : undefined })
                      }} />
                  </label>
                </div>
              </details>
            </div>
          ))}
          <button type="button" className="button button-ghost song-editor-add-chord" onClick={addChord}>
            <Plus size={14} /> Aggiungi accordo
          </button>
        </div>
      )}
    </div>
  )
}

export function ChordEditor({ song, onChange, onTranspose, onRegenerate, onRegenerateSection }: ChordEditorProps) {
  const beatsPerBar = Number(song.metadata.timeSignature.split('/')[0]) || 4
  const updateSections = (sections: SongSection[]) => onChange({ ...song, sections })
  const updateSection = (section: SongSection) => {
    updateSections(song.sections.map((item) => item.id === section.id ? section : item))
  }
  const addSection = () => {
    const verseNumber = song.sections.filter(({ type }) => type === 'verse').length + 1
    updateSections([...song.sections, createSection('verse', `Strofa ${verseNumber}`)])
  }

  return (
    <div className="chord-editor">
      {(onTranspose || onRegenerate) && (
        <div className="song-editor-tools">
          {onTranspose && (
            <div className="song-editor-transpose" role="group" aria-label="Trasposizione">
              <span>Trasposizione</span>
              <button type="button" className="button button-secondary"
                onClick={() => onTranspose(-1)} aria-label="Abbassa di un semitono">−1</button>
              <button type="button" className="button button-secondary"
                onClick={() => onTranspose(1)} aria-label="Alza di un semitono">+1</button>
            </div>
          )}
          {onRegenerate && (
            <button type="button" className="button button-secondary button-small" onClick={onRegenerate}>
              <RotateCcw size={14} /> Rigenera accordi
            </button>
          )}
        </div>
      )}

      {song.sections.map((section, sectionIndex) => {
        const sectionName = section.name || `Sezione ${sectionIndex + 1}`
        const updateLines = (lines: SongLine[]) => updateSection({ ...section, lines })
        return (
          <section className="song-editor-section card" key={section.id} aria-label={sectionName}>
            <div className="song-editor-section-header">
              <input className="input song-editor-section-name" value={section.name} placeholder="Nome sezione"
                aria-label={`Nome della sezione ${sectionIndex + 1}`}
                onChange={(event) => updateSection({ ...section, name: event.currentTarget.value })} />
              <select className="input song-editor-section-type" value={section.type}
                aria-label={`Tipo della sezione ${sectionIndex + 1}`}
                onChange={(event) => updateSection({ ...section, type: event.currentTarget.value as SectionType })}>
                {Object.entries(sectionLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
              </select>
              <div className="song-editor-move">
                {onRegenerateSection && section.lines.some(({ kind }) => kind !== 'comment') && (
                  <button type="button" className="button button-ghost button-icon"
                    title="Rigenera sezione" aria-label={`Rigenera ${sectionName}`}
                    onClick={() => onRegenerateSection(section.id)}><RotateCcw size={15} /></button>
                )}
                <button type="button" className="button button-ghost button-icon" disabled={sectionIndex === 0}
                  title="Sposta sezione in alto" aria-label={`Sposta ${sectionName} in alto`}
                  onClick={() => updateSections(shiftItem(song.sections, sectionIndex, -1))}><ArrowUp size={15} /></button>
                <button type="button" className="button button-ghost button-icon" disabled={sectionIndex === song.sections.length - 1}
                  title="Sposta sezione in basso" aria-label={`Sposta ${sectionName} in basso`}
                  onClick={() => updateSections(shiftItem(song.sections, sectionIndex, 1))}><ArrowDown size={15} /></button>
                <button type="button" className="button button-ghost button-icon"
                  title="Duplica sezione" aria-label={`Duplica ${sectionName}`}
                  onClick={() => updateSections([
                    ...song.sections.slice(0, sectionIndex + 1), duplicateSection(section), ...song.sections.slice(sectionIndex + 1),
                  ])}><Copy size={15} /></button>
                <button type="button" className="button button-ghost button-icon song-editor-delete"
                  title="Elimina sezione" aria-label={`Elimina ${sectionName}`}
                  onClick={() => updateSections(song.sections.filter(({ id }) => id !== section.id))}><Trash2 size={15} /></button>
              </div>
            </div>
            <div className="song-editor-lines">
              {section.lines.map((line, index) => (
                <LineEditor key={line.id} line={line} index={index} count={section.lines.length} beatsPerBar={beatsPerBar}
                  onChange={(updated) => updateLines(section.lines.map((item) => item.id === updated.id ? updated : item))}
                  onMove={(direction) => updateLines(shiftItem(section.lines, index, direction))}
                  onRemove={() => updateLines(section.lines.filter(({ id }) => id !== line.id))} />
              ))}
            </div>
            <button type="button" className="button button-ghost song-editor-add-line"
              onClick={() => updateLines([...section.lines, createLine()])}>
              <Plus size={15} /> Aggiungi riga
            </button>
          </section>
        )
      })}

      <button type="button" className="button button-secondary song-editor-add-section" onClick={addSection}>
        <Plus size={16} /> Aggiungi sezione
      </button>
    </div>
  )
}
