import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlignLeft, ArrowRight, Music2, SlidersHorizontal, Upload } from 'lucide-react'
import { GENRE_PROFILES } from '../../engine/GenreProfiles'
import type { GenreId } from '../../engine/GenreProfiles'
import { CHORD_DISTRIBUTIONS, HarmonyEngine } from '../../engine/HarmonyEngine'
import type { HarmonyProposal } from '../../engine/HarmonyEngine'
import { keyCatalogue } from '../../engine/KeyEngine'
import { MOOD_PROFILES } from '../../engine/MoodProfiles'
import type { MoodId } from '../../engine/MoodProfiles'
import type { ChordDistribution, Song } from '../../types/song'
import { createSongFromText } from '../../utils/createSongFromText'
import { NumberInput } from '../NumberInput'
import { SongbookPreview } from '../SongbookPreview'
import './TextGenerator.css'

interface Draft {
  text: string
  title: string
  author: string
  language: string
  mood: MoodId
  genre: GenreId
  key: string
  barsPerLine: number
  distribution: ChordDistribution
  sourceFormat: 'manual' | 'txt'
  filenameTitle: string
}

const initialDraft: Draft = {
  text: '',
  title: '',
  author: '',
  language: '',
  mood: 'contemplativo',
  genre: 'cantautorato',
  key: '',
  barsPerLine: 1,
  distribution: 'per-line',
  sourceFormat: 'manual',
  filenameTitle: '',
}

interface TextGeneratorProps {
  onOpenSong: (song: Song) => void
}

export function TextGenerator({ onOpenSong }: TextGeneratorProps) {
  const [draft, setDraft] = useState(initialDraft)
  const [proposals, setProposals] = useState<HarmonyProposal[]>([])
  const [proposalIndex, setProposalIndex] = useState(0)
  const [error, setError] = useState('')
  const [loadingFile, setLoadingFile] = useState(false)
  const id = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const lyricInput = useRef<HTMLTextAreaElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const fileRequest = useRef(0)

  const mood = MOOD_PROFILES.find(({ id }) => id === draft.mood)
  const genre = GENRE_PROFILES.find(({ id }) => id === draft.genre)
  const selected = proposals[proposalIndex]

  useEffect(() => {
    if (proposals.length) resultHeading.current?.focus()
  }, [proposals])

  function changeDraft(update: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...update }))
    setProposals([])
    setError('')
  }

  async function importText(file: File) {
    const request = ++fileRequest.current
    setLoadingFile(true)
    setError('')
    try {
      const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer())
      if (!text.trim()) throw new Error('Il file TXT è vuoto.')
      if (request !== fileRequest.current) return
      setDraft((current) => ({
        ...current,
        text,
        sourceFormat: 'txt',
        filenameTitle: file.name.replace(/\.txt$/iu, ''),
      }))
      setProposals([])
    } catch (cause) {
      if (request !== fileRequest.current) return
      const message = cause instanceof TypeError ? 'Il file TXT deve essere in formato UTF-8.'
        : cause instanceof Error ? cause.message : 'Impossibile leggere il file TXT.'
      setError(message)
    } finally {
      if (request === fileRequest.current) setLoadingFile(false)
    }
  }

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const { text, title, author, language, barsPerLine, sourceFormat, filenameTitle, mood, genre, key, distribution } = draft
    if (!text.trim()) {
      setError('Incolla o importa un testo prima di generare gli accordi.')
      lyricInput.current?.focus()
      return
    }

    try {
      const song = createSongFromText(text, { title: title.trim() || filenameTitle || undefined, author, language, barsPerLine, sourceFormat })
      const options = HarmonyEngine.generate(song, { mood, genre, key: key || undefined, distribution })
      setProposalIndex(0)
      setProposals(options)
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossibile generare gli accordi.')
    }
  }

  return (
    <>
      <header className="page-heading">
        <div>
          <h1>Genera accordi da testo</h1>
          <p>Confronta più progressioni e apri quella che preferisci nel canzoniere.</p>
        </div>
      </header>
      <form className="text-generator-form" onSubmit={generate}>
        <section className="card" aria-labelledby={`${id}-lyrics`}>
          <header className="panel-heading">
            <div className="panel-label"><AlignLeft size={18} /><h2 id={`${id}-lyrics`}>Versi</h2></div>
            <input
              ref={fileInput}
              type="file"
              className="sr-only"
              aria-label="File TXT da importare"
              accept=".txt,text/plain"
              tabIndex={-1}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                if (file) void importText(file)
                event.currentTarget.value = ''
              }}
            />
            <button type="button" className="button button-secondary button-small" onClick={() => fileInput.current?.click()}>
              <Upload size={15} /> Importa TXT
            </button>
          </header>
          <div className="panel-body text-generator-fields">
            <div className="text-generator-pair">
              <label className="text-generator-field">
                <span>Titolo</span>
                <input className="input" value={draft.title} placeholder={draft.filenameTitle || 'Facoltativo'}
                  onChange={(event) => changeDraft({ title: event.target.value })} />
              </label>
              <label className="text-generator-field">
                <span>Autore</span>
                <input className="input" value={draft.author} placeholder="Facoltativo" onChange={(event) => changeDraft({ author: event.target.value })} />
              </label>
            </div>
            <label className="text-generator-field">
              <span>Testo</span>
              <textarea
                ref={lyricInput}
                className="input text-generator-lyrics"
                value={draft.text}
                rows={11}
                aria-required="true"
                aria-describedby={`${id}-lyrics-help`}
                placeholder="Incolla qui una poesia o il testo del brano…"
                onChange={(event) => {
                  fileRequest.current += 1
                  setLoadingFile(false)
                  changeDraft({ text: event.target.value, sourceFormat: 'manual', filenameTitle: '' })
                }}
              />
            </label>
            <p className="text-generator-help" id={`${id}-lyrics-help`}>
              Separa le strofe con una riga vuota. Per indicare una sezione usa <code>[Ritornello]</code> o <code>[Bridge]</code> su una riga a sé.
            </p>
            {loadingFile && <p role="status" className="text-generator-help">Lettura del file TXT…</p>}
            {error && <p className="status-message status-error text-generator-error" role="alert">{error}</p>}
          </div>
        </section>

        <section className="card" aria-labelledby={`${id}-settings`}>
          <header className="panel-heading">
            <div className="panel-label"><SlidersHorizontal size={18} /><h2 id={`${id}-settings`}>Parametri musicali</h2></div>
          </header>
          <div className="panel-body text-generator-fields">
            <div className="text-generator-field">
              <label htmlFor={`${id}-mood`}>Atmosfera</label>
              <select id={`${id}-mood`} className="input" value={draft.mood} aria-describedby={`${id}-mood-help`}
                onChange={(event) => changeDraft({ mood: event.target.value as MoodId })}>
                {MOOD_PROFILES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
              <p className="text-generator-help" id={`${id}-mood-help`}>{mood?.description}</p>
            </div>
            <div className="text-generator-field">
              <label htmlFor={`${id}-genre`}>Genere musicale</label>
              <select id={`${id}-genre`} className="input" value={draft.genre} aria-describedby={`${id}-genre-help`}
                onChange={(event) => changeDraft({ genre: event.target.value as GenreId })}>
                {GENRE_PROFILES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
              <p className="text-generator-help" id={`${id}-genre-help`}>{genre?.description}</p>
            </div>
            <details className="text-generator-advanced">
              <summary>Impostazioni avanzate</summary>
              <div className="text-generator-fields">
                <label className="text-generator-field">
                  <span>Tonalità</span>
                  <select className="input" value={draft.key} onChange={(event) => changeDraft({ key: event.target.value })}>
                    <option value="">Automatica</option>
                    <optgroup label="Maggiori">
                      {keyCatalogue.filter(({ mode }) => mode === 'major').map(({ symbol }) => <option key={symbol}>{symbol}</option>)}
                    </optgroup>
                    <optgroup label="Minori">
                      {keyCatalogue.filter(({ mode }) => mode === 'minor').map(({ symbol }) => <option key={symbol}>{symbol}</option>)}
                    </optgroup>
                  </select>
                </label>
                <label className="text-generator-field">
                  <span>Distribuzione degli accordi</span>
                  <select className="input" value={draft.distribution}
                    onChange={(event) => changeDraft({ distribution: event.target.value as ChordDistribution })}>
                    {CHORD_DISTRIBUTIONS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
                <div className="text-generator-pair">
                  <label className="text-generator-field">
                    <span>Battute per riga</span>
                    <NumberInput className="input" min={1} max={64} value={draft.barsPerLine}
                      onChange={(barsPerLine) => changeDraft({ barsPerLine })} />
                  </label>
                  <label className="text-generator-field">
                    <span>Lingua</span>
                    <input className="input" value={draft.language} placeholder="Es. it" onChange={(event) => changeDraft({ language: event.target.value })} />
                  </label>
                </div>
              </div>
            </details>
            <button type="submit" className="button button-primary" disabled={loadingFile}><Music2 size={17} /> Genera accordi</button>
          </div>
        </section>
      </form>

      {selected && (
        <section className="card text-generator-results" aria-labelledby={`${id}-results`}>
          <header className="panel-heading text-generator-results-header">
            <div className="panel-label"><Music2 size={18} /><h2 id={`${id}-results`} ref={resultHeading} tabIndex={-1}>Proposte armoniche</h2></div>
            <button className="button button-primary" type="button" onClick={() => onOpenSong(selected.song)}>
              Apri nell’editor <ArrowRight size={17} />
            </button>
          </header>
          <div className="panel-body text-generator-results-body">
            <div className="text-generator-alternatives" role="group" aria-label="Proposte armoniche">
              {proposals.map(({ id, song, label, progression, difficulty }, index) => (
                <button
                  type="button"
                  className="text-generator-option"
                  key={id}
                  aria-pressed={proposalIndex === index}
                  onClick={() => setProposalIndex(index)}
                >
                  <span className="text-generator-option-title">
                    <strong>{song.metadata.key}</strong>
                    <span>{song.metadata.tempo} BPM · {song.metadata.timeSignature}</span>
                  </span>
                  <span className="text-generator-progression">{progression.join(' – ')}</span>
                  <span className="text-generator-help">{label} · {difficulty}</span>
                </button>
              ))}
            </div>
            <dl className="text-generator-summary">
              <div><dt>Gradi armonici</dt><dd>{selected.degrees.join(' – ')}</dd></div>
              {selected.chorusProgression && (
                <div><dt>Accordi del ritornello</dt><dd>{selected.chorusProgression.join(' – ')}</dd></div>
              )}
            </dl>
            <SongbookPreview
              song={selected.song}
              onChange={(song) => setProposals((current) => current.map((proposal, index) =>
                index === proposalIndex ? { ...proposal, song } : proposal))}
            />
          </div>
        </section>
      )}
    </>
  )
}
