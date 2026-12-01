import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BookOpen, BookOpenText, ChevronRight, Check, Download, FileText, House, ListMusic, Menu, Moon,
  Music2, PencilLine, Plus, Save, Settings, Sun, Timer, Upload, X,
} from 'lucide-react'
import { ChordEditor } from './components/ChordEditor'
import { ChordLibrary } from './components/ChordLibrary'
import { Dashboard } from './components/Dashboard'
import { ExportPanel } from './components/ExportPanel'
import { FingerstylePatterns } from './components/FingerstylePatterns'
import { JsonImporter } from './components/JsonImporter'
import { SongbookPreview } from './components/SongbookPreview'
import { SongDetails } from './components/SongDetails'
import { SongLibrary } from './components/SongLibrary'
import { StrummingPatterns } from './components/StrummingPatterns'
import { SpeedTrainer } from './components/SpeedTrainer'
import { TextGenerator } from './components/TextGenerator'
import { parseChord } from './engine/ChordEngine'
import { GENRE_PROFILES } from './engine/GenreProfiles'
import { HarmonyEngine } from './engine/HarmonyEngine'
import type { HarmonySettings } from './engine/HarmonyEngine'
import { makeKey } from './engine/KeyEngine'
import { MOOD_PROFILES } from './engine/MoodProfiles'
import { transposeSong } from './engine/TranspositionEngine'
import {
  createBackup, deleteSong, duplicateSong, listSongs, restoreBackup, saveSong,
} from './services/storageService'
import type { SavedSong } from './services/storageService'
import { useStudioStore } from './store/useStudioStore'
import type { StudioPage } from './store/useStudioStore'
import type { Song } from './types/song'
import { downloadText } from './utils/download'
import { createId, createSong } from './utils/song'

const pages = [
  { id: 'dashboard', label: 'Dashboard', icon: House },
  { id: 'workspace', label: 'Area di lavoro', icon: PencilLine },
  { id: 'generator', label: 'Accordi da testo', icon: ListMusic },
  { id: 'strumming', label: 'Strumming', icon: Music2 },
  { id: 'fingerstyle', label: 'Fingerstyle', icon: Music2 },
  { id: 'speed', label: 'Allenamento velocità', icon: Timer },
  { id: 'chords', label: 'Accordi', icon: Music2 },
  { id: 'import', label: 'Importa brano', icon: Upload },
  { id: 'library', label: 'I miei canzonieri', icon: BookOpen },
] as const

const pageLabels: Record<StudioPage, string> = {
  dashboard: 'Dashboard', workspace: 'Area di lavoro', generator: 'Accordi da testo', strumming: 'Strumming',
  fingerstyle: 'Fingerstyle',
  speed: 'Allenamento velocità', chords: 'Accordi',
  import: 'Importazione', library: 'Libreria',
  settings: 'Impostazioni',
}

interface Notice {
  message: string
  error: boolean
}

function App() {
  const { page, song, theme, dirty, setPage, openSong, editSong, markSaved, setTheme } = useStudioStore()
  const [records, setRecords] = useState<SavedSong[]>([])
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [reading, setReading] = useState(false)
  const [showSource, setShowSource] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const operation = useRef(false)
  const libraryRequest = useRef(0)
  const sidebar = useRef<HTMLElement>(null)
  const menuToggle = useRef<HTMLButtonElement>(null)
  const main = useRef<HTMLElement>(null)
  const canTranspose = !!makeKey(song.metadata.key) || song.sections.some(({ lines }) =>
    lines.some(({ chords }) => chords.some(({ symbol }) => !!parseChord(symbol))),
  )
  const mood = MOOD_PROFILES.find(({ id }) => id === song.metadata.mood)
  const genre = GENRE_PROFILES.find(({ id }) => id === song.metadata.genre)
  const regeneration: HarmonySettings | undefined = song.generation && song.generation.distribution !== 'manual' && mood && genre
    ? {
      mood: mood.id,
      genre: genre.id,
      distribution: song.generation.distribution,
      variation: (song.generation.variation + 1) % Number.MAX_SAFE_INTEGER,
    }
    : undefined

  const reportError = useCallback((error: unknown) => {
    setNotice({ message: error instanceof Error ? error.message : 'Operazione non riuscita.', error: true })
  }, [])

  const refresh = useCallback(async () => {
    const token = ++libraryRequest.current
    const songs = await listSongs()
    if (token === libraryRequest.current) setRecords(songs)
  }, [])

  useEffect(() => { void refresh().catch(reportError) }, [refresh, reportError])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    if (!mobileNav) return
    sidebar.current?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus()
    const mobileWidth = window.matchMedia('(max-width: 700px)')
    const closeOnResize = () => { if (!mobileWidth.matches) setMobileNav(false) }
    mobileWidth.addEventListener('change', closeOnResize)
    return () => mobileWidth.removeEventListener('change', closeOnResize)
  }, [mobileNav])

  useEffect(() => {
    if (!dirty) return
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [dirty])

  useEffect(() => {
    if (!notice || notice.error) return
    const timer = setTimeout(() => setNotice(null), 4200)
    return () => clearTimeout(timer)
  }, [notice])

  function go(next: StudioPage) {
    setPage(next)
    setMobileNav(false)
    if (mobileNav) requestAnimationFrame(() => main.current?.focus({ preventScroll: true }))
    if (next === 'dashboard' || next === 'library') void refresh().catch(reportError)
    window.scrollTo({ top: 0 })
  }

  function closeMenu() {
    setMobileNav(false)
    requestAnimationFrame(() => menuToggle.current?.focus())
  }

  function activate(next: Song, modified = false) {
    if (dirty && !window.confirm('Ci sono modifiche non salvate. Vuoi aprire un altro brano?')) return
    setReading(false)
    setShowSource(false)
    openSong(next, modified)
    window.scrollTo({ top: 0 })
  }

  function newSong() {
    activate(createSong(), false)
  }

  function openSongCopy(next: Song) {
    activate({ ...next, id: createId() }, true)
  }

  function regenerate(sectionId?: string) {
    if (!regeneration) return
    try {
      const next = sectionId
        ? HarmonyEngine.regenerateSection(song, sectionId, regeneration)
        : HarmonyEngine.regenerate(song, regeneration)
      if (next === song) {
        setNotice({ message: 'Nessuna variazione disponibile per questi accordi e posizionamenti.', error: false })
        return
      }
      editSong(next)
      setNotice({ message: sectionId ? 'Nuovi accordi per la sezione.' : 'Nuovi accordi per il brano.', error: false })
    } catch (cause) {
      reportError(cause)
    }
  }

  async function run(action: () => Promise<string>) {
    if (operation.current) return
    operation.current = true
    setBusy(true)
    setNotice(null)
    try {
      const message = await action()
      setNotice({ message, error: false })
    } catch (cause) {
      reportError(cause)
    } finally {
      operation.current = false
      setBusy(false)
    }
  }

  function save() {
    void run(async () => {
      await saveSong(song)
      markSaved(song)
      await refresh()
      return 'Brano salvato nella libreria.'
    })
  }

  function remove(saved: Song) {
    if (!window.confirm(`Eliminare «${saved.metadata.title || 'Senza titolo'}» dalla libreria?`)) return
    void run(async () => {
      await deleteSong(saved.id)
      await refresh()
      return 'Brano eliminato dalla libreria.'
    })
  }

  function restore(file: File) {
    void run(async () => {
      const count = await restoreBackup(await file.text())
      await refresh()
      return count === 1 ? 'Ripristinato 1 brano.' : `Ripristinati ${count} brani.`
    })
  }

  return (
    <div className="studio-shell">
      <a className="skip-link" href="#main-content">Vai al contenuto</a>
      {mobileNav && <div className="sidebar-scrim" aria-hidden="true" onClick={closeMenu} />}
      <aside
        ref={sidebar}
        className={`studio-sidebar ${mobileNav ? 'sidebar-open' : ''}`}
        role={mobileNav ? 'dialog' : undefined}
        aria-modal={mobileNav || undefined}
        aria-label={mobileNav ? 'Menu dello studio' : undefined}
        onKeyDown={(event) => {
          if (!mobileNav) return
          if (event.key === 'Escape') {
            event.preventDefault()
            closeMenu()
          }
          if (event.key !== 'Tab') return
          const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button')
          const first = buttons[0]
          const last = buttons[buttons.length - 1]
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }}
      >
        <button type="button" className="studio-brand" aria-label="SONGBOOK, Dashboard" onClick={() => go('dashboard')}>
          <span className="brand-mark"><Music2 size={24} strokeWidth={1.9} /></span>
          <span className="brand-type">SONGBOOK</span>
        </button>
        {mobileNav && <button type="button" className="button button-ghost button-icon sidebar-close" aria-label="Chiudi menu" onClick={closeMenu}><X size={18} /></button>}
        <nav className="sidebar-nav" aria-label="Studio">
          {pages.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>
              <Icon size={18} strokeWidth={1.75} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <nav className="sidebar-nav" aria-label="Preferenze">
            <button type="button" aria-current={page === 'settings' ? 'page' : undefined} onClick={() => go('settings')}>
              <Settings size={18} strokeWidth={1.75} /><span>Impostazioni</span>
            </button>
          </nav>
          <div className="sidebar-storage"><span className="storage-dot" /> Archivio su questo dispositivo</div>
        </div>
      </aside>

      <div className="studio-main" inert={mobileNav}>
        <header className="studio-topbar">
          <div className="topbar-position">
            <button ref={menuToggle} type="button" className="button button-ghost button-icon mobile-menu" aria-label="Apri menu" aria-expanded={mobileNav} onClick={() => setMobileNav(true)}><Menu size={21} /></button>
            <span className="breadcrumb-root">Studio</span><ChevronRight size={14} className="breadcrumb-chevron" /><span>{pageLabels[page]}</span>
          </div>
          {page === 'workspace' && (
            <div className="topbar-actions">
              <button type="button" className="button button-secondary" aria-label="Salva brano" disabled={busy} onClick={save}><Save size={16} /><span>Salva<span className="desktop-label"> brano</span></span></button>
              <button type="button" className="button button-primary" onClick={() => setExporting(true)}><Download size={17} /> Esporta</button>
            </div>
          )}
        </header>
        <main ref={main} className="studio-content" id="main-content" tabIndex={-1}>
          {page === 'workspace' && (
            <>
              <header className="page-heading workspace-heading">
                <div><h1>Canzoniere</h1><p>Modifica testo e accordi con l’anteprima a fianco.</p></div>
                <div className="workspace-actions">
                  {dirty && <span className="draft-label"><span /> Modifiche non salvate</span>}
                  <button type="button" className="button button-secondary" aria-pressed={reading} onClick={() => { setReading(!reading); window.scrollTo({ top: 0 }) }}>
                    {reading ? <PencilLine size={15} /> : <BookOpen size={15} />}{reading ? 'Torna alla modifica' : 'Modalità lettura'}
                  </button>
                  <button type="button" className="button button-secondary" onClick={newSong}><Plus size={17} /> Nuovo brano</button>
                </div>
              </header>
              {!reading && <SongDetails key={song.id} metadata={song.metadata} onChange={(updates) => editSong({ ...song, metadata: { ...song.metadata, ...updates } })} />}
              <div className={`workspace-grid ${reading ? 'workspace-reading' : ''}`}>
                {!reading && (
                  <section className="card workspace-panel" aria-label="Editor">
                    <header className="panel-heading">
                      <div className="panel-label"><PencilLine size={18} /><h2>{showSource ? 'Testo originale' : 'Editor'}</h2></div>
                      {song.source.text && <button type="button" className="button button-ghost button-small" aria-pressed={showSource} onClick={() => setShowSource(!showSource)}>
                        <FileText size={15} /> {showSource ? 'Torna all’editor' : 'Testo originale'}
                      </button>}
                    </header>
                    <div className="panel-body">
                      {showSource ? <pre className="original-source">{song.source.text}</pre> : (
                        <ChordEditor key={song.id} song={song} onChange={editSong}
                          onTranspose={canTranspose ? (semitones) => editSong(transposeSong(song, semitones)) : undefined}
                          onRegenerate={regeneration ? () => regenerate() : undefined}
                          onRegenerateSection={regeneration ? regenerate : undefined} />
                      )}
                    </div>
                  </section>
                )}
                <section className="card workspace-panel preview-panel" aria-label={reading ? 'Modalità lettura' : 'Anteprima'}>
                  <header className="panel-heading">
                    <div className="panel-label"><BookOpenText size={18} /><h2>{reading ? 'Lettura' : 'Anteprima'}</h2></div>
                  </header>
                  <div className="panel-body preview-body"><SongbookPreview song={song} readingMode={reading} onChange={editSong} /></div>
                </section>
              </div>
            </>
          )}
          {page === 'dashboard' && (
            <Dashboard songs={records} onNew={newSong} onGenerate={() => go('generator')}
              onImport={() => go('import')} onLibrary={() => go('library')} onOpen={activate} />
          )}
          <div hidden={page !== 'generator'}><TextGenerator onOpenSong={openSongCopy} /></div>
          {page === 'strumming' && <StrummingPatterns />}
          {page === 'fingerstyle' && <FingerstylePatterns />}
          {page === 'speed' && <SpeedTrainer />}
          {page === 'chords' && <ChordLibrary />}
          {page === 'import' && <JsonImporter onConfirm={openSongCopy} />}
          {page === 'library' && (
            <SongLibrary records={records} busy={busy} onNew={newSong} onOpen={activate}
              onDuplicate={(id) => { void run(async () => { await duplicateSong(id); await refresh(); return 'Copia aggiunta alla libreria.' }) }}
              onDelete={remove} onRestore={restore}
              onBackup={() => { void run(async () => { downloadText('songbook-backup.json', await createBackup(), 'application/json'); return 'Backup JSON scaricato.' }) }} />
          )}
          {page === 'settings' && (
            <>
              <header className="page-heading"><div><h1>Impostazioni</h1></div></header>
              <section className="card settings-panel">
                <h2>Aspetto</h2>
                <div className="theme-options" role="group" aria-label="Tema">
                  {([{ value: 'light', label: 'Chiaro', icon: Sun }, { value: 'dark', label: 'Scuro', icon: Moon }] as const).map(({ value, label, icon: Icon }) => (
                    <button key={value} type="button" className="button button-secondary" aria-pressed={theme === value} onClick={() => setTheme(value)}><Icon size={17} /> {label}</button>
                  ))}
                </div>
              </section>
              <section className="card settings-panel"><h2>Archivio locale</h2><p>La libreria è salvata in questo browser. Scarica un backup per trasferirla o conservarne una copia.</p>
                <button type="button" className="button button-secondary" onClick={() => go('library')}><BookOpen size={17} /> Apri la libreria</button>
              </section>
            </>
          )}
        </main>
      </div>
      {exporting && <ExportPanel song={song} onClose={() => setExporting(false)} />}
      {notice && (
        <div className={`studio-notice ${notice.error ? 'notice-error' : ''}`} role={notice.error ? 'alert' : 'status'}>
          {!notice.error && <Check size={17} />}<span>{notice.message}</span>
          <button type="button" className="button button-ghost button-icon" aria-label="Chiudi avviso" onClick={() => setNotice(null)}><X size={16} /></button>
        </div>
      )}
    </div>
  )
}

export default App
