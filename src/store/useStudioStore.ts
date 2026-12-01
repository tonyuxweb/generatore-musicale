import { create } from 'zustand'
import { createDemoSong } from '../data/demo'
import type { Song } from '../types/song'

export type StudioPage = 'dashboard' | 'workspace' | 'generator' | 'strumming' | 'fingerstyle' | 'speed' | 'chords' | 'import' | 'library' | 'settings'
export type Theme = 'light' | 'dark'

const themeKey = 'songbook-studio-theme'

function readTheme(): Theme {
  try {
    return localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

interface StudioState {
  page: StudioPage
  song: Song
  theme: Theme
  dirty: boolean
  setPage: (page: StudioPage) => void
  openSong: (song: Song, dirty?: boolean) => void
  editSong: (song: Song) => void
  markSaved: (song: Song) => void
  setTheme: (theme: Theme) => void
}

export const useStudioStore = create<StudioState>((set) => ({
  page: 'workspace',
  song: createDemoSong(),
  theme: readTheme(),
  dirty: false,
  setPage: (page) => set({ page }),
  openSong: (song, dirty = false) => set({ song, dirty, page: 'workspace' }),
  editSong: (song) => set({ song, dirty: true }),
  markSaved: (song) => set((state) => state.song === song ? { dirty: false } : state),
  setTheme: (theme) => {
    try {
      localStorage.setItem(themeKey, theme)
    } catch {
      // The active theme still works when browser storage is blocked.
    }
    set({ theme })
  },
}))
