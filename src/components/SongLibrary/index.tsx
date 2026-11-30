import { useRef, useState } from 'react'
import { BookOpen, Copy, Download, FolderOpen, Plus, Search, Trash2, Upload } from 'lucide-react'
import type { SavedSong } from '../../services/storageService'
import type { Song } from '../../types/song'

interface Props {
  records: SavedSong[]
  busy: boolean
  onNew: () => void
  onOpen: (song: Song) => void
  onDuplicate: (id: string) => void
  onDelete: (song: Song) => void
  onBackup: () => void
  onRestore: (file: File) => void
}

function searchable(text: string): string {
  return text.toLocaleLowerCase('it-IT').normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

const updatedDate = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium' })

export function SongLibrary({
  records, busy, onNew, onOpen, onDuplicate, onDelete, onBackup, onRestore,
}: Props) {
  const [query, setQuery] = useState('')
  const [collectionFilter, setCollectionFilter] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const collections = [...new Set(records.map(({ song }) => song.metadata.collection).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'it'))
  const activeFilter = collections.includes(collectionFilter) ? collectionFilter : ''
  const visible = records.filter(({ song }) => {
    const { title, author, collection, key } = song.metadata
    return (!activeFilter || collection === activeFilter) &&
      searchable(`${title} ${author} ${collection} ${key}`).includes(searchable(query.trim()))
  })

  return (
    <>
      <header className="page-heading">
        <div><h1>I miei canzonieri</h1><p>Brani e raccolte salvati su questo dispositivo.</p></div>
        <button type="button" className="button button-primary" onClick={onNew}><Plus size={17} /> Nuovo brano</button>
      </header>
      <section className="card library-card" aria-label="Brani salvati">
        <div className="library-controls">
          <label className="search-box"><Search size={18} />
            <input type="search" placeholder="Cerca per titolo, autore o raccolta" aria-label="Cerca brani" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <select className="input" aria-label="Filtra per raccolta" value={activeFilter} onChange={(event) => setCollectionFilter(event.target.value)}>
            <option value="">Tutte le raccolte</option>
            {collections.map((collection) => <option key={collection}>{collection}</option>)}
          </select>
        </div>
        {visible.length ? (
          <ul className="library-list">
            {visible.map(({ song, updatedAt }) => (
              <li key={song.id} className="library-row">
                <span className="feature-icon"><BookOpen size={19} /></span>
                <div className="library-row-name">
                  <button type="button" onClick={() => onOpen(song)}>{song.metadata.title || 'Senza titolo'}</button>
                  <small>{[song.metadata.author, song.metadata.key, updatedDate.format(new Date(updatedAt))].filter(Boolean).join(' · ')}</small>
                </div>
                {song.metadata.collection && <span className="collection-label"><FolderOpen size={14} />{song.metadata.collection}</span>}
                <div className="library-row-actions">
                  <button type="button" className="button button-ghost button-icon" disabled={busy} aria-label={`Duplica ${song.metadata.title || 'Senza titolo'}`} onClick={() => onDuplicate(song.id)}><Copy size={17} /></button>
                  <button type="button" className="button button-ghost button-icon danger" disabled={busy} aria-label={`Elimina ${song.metadata.title || 'Senza titolo'}`} onClick={() => onDelete(song)}><Trash2 size={17} /></button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-state"><BookOpen size={25} /><h2>{records.length ? 'Nessun risultato' : 'La tua libreria è vuota'}</h2>
            <p>{records.length ? 'Prova un altro titolo, autore o filtro.' : 'Salva un brano dall’editor per ritrovarlo qui.'}</p>
          </div>
        )}
      </section>
      <div className="library-tools">
        <input
          ref={input}
          type="file"
          className="sr-only"
          accept=".json"
          aria-label="File di backup"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) onRestore(file)
            event.target.value = ''
          }}
        />
        <button type="button" className="button button-secondary" disabled={busy} onClick={onBackup}><Download size={17} /> Scarica backup JSON</button>
        <button type="button" className="button button-secondary" disabled={busy} onClick={() => input.current?.click()}><Upload size={17} /> Ripristina backup</button>
      </div>
    </>
  )
}
