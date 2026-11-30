import { ArrowUpRight, BookOpen, ListMusic, Music2, Plus, Upload } from 'lucide-react'
import type { SavedSong } from '../../services/storageService'
import type { Song } from '../../types/song'

interface Props {
  songs: SavedSong[]
  onNew: () => void
  onGenerate: () => void
  onImport: () => void
  onLibrary: () => void
  onOpen: (song: Song) => void
}

export function Dashboard({ songs, onNew, onGenerate, onImport, onLibrary, onOpen }: Props) {
  return (
    <div className="dashboard-layout">
      <section className="dashboard-intro">
        <Music2 size={24} aria-hidden="true" />
        <h1>Il tuo studio musicale</h1>
        <p>Trasforma un testo in un canzoniere o riprendi un brano dalla tua libreria.</p>
        <div className="dashboard-intro-actions">
          <button type="button" className="button dashboard-primary" onClick={onGenerate}>
            <ListMusic size={17} /> Genera accordi da testo
          </button>
          <button type="button" className="button dashboard-secondary" onClick={onNew}>
            <Plus size={17} /> Nuova composizione
          </button>
        </div>
      </section>
      <div className="dashboard-actions">
        <button type="button" className="card dashboard-action" onClick={onImport}>
          <span className="feature-icon"><Upload size={19} /></span>
          <span><strong>Importa un brano</strong><small>JSON Sonicaura, ChordPro, TXT o JSON Songbook</small></span>
          <ArrowUpRight size={18} />
        </button>
        <button type="button" className="card dashboard-action" onClick={onLibrary}>
          <span className="feature-icon"><BookOpen size={19} /></span>
          <span><strong>I miei canzonieri</strong><small>{songs.length} {songs.length === 1 ? 'brano salvato' : 'brani salvati'} su questo dispositivo</small></span>
          <ArrowUpRight size={18} />
        </button>
      </div>
      {songs.length > 0 && (
        <section className="card recent-songs">
          <h2>Brani recenti</h2>
          {songs.slice(0, 4).map(({ song }) => (
            <button type="button" key={song.id} className="recent-song" onClick={() => onOpen(song)}>
              <span><strong>{song.metadata.title || 'Senza titolo'}</strong><small>{song.metadata.author}</small></span>
              <ArrowUpRight size={17} />
            </button>
          ))}
        </section>
      )}
    </div>
  )
}
