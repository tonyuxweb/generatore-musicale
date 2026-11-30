import type { ChordColor, ProgressionStyle } from '../data/progressions'

export interface GenreProfile {
  id: string
  label: string
  description: string
  styles: readonly ProgressionStyle[]
  colors: readonly ChordColor[]
  bpm: number
  timeSignature: string
  rhythm: string
  difficulty: 1 | 2 | 3
}

export const GENRE_PROFILES = [
  {
    id: 'cantautorato', label: 'Cantautorato italiano', description: 'Accompagnamento arpeggiato o pennata leggera in 4/4.',
    styles: ['morbida', 'circolare', 'discendente'], colors: ['maj7', 'm7', 'add9', '7', 'sus2', 'sus4'],
    bpm: 80, timeSignature: '4/4', rhythm: 'arpeggio', difficulty: 1,
  },
  {
    id: 'folk', label: 'Folk acustico', description: 'Pennata folk con accordi aperti e movimenti regolari.',
    styles: ['luminosa', 'circolare', 'incisiva'], colors: ['add9', 'sus2', 'sus4', 'm7'],
    bpm: 98, timeSignature: '4/4', rhythm: 'folk', difficulty: 1,
  },
  {
    id: 'pop', label: 'Pop acustico', description: 'Cicli riconoscibili con cambi armonici regolari.',
    styles: ['incisiva', 'luminosa', 'circolare'], colors: ['add9', 'maj7', 'm7', 'sus2'],
    bpm: 104, timeSignature: '4/4', rhythm: 'pop', difficulty: 1,
  },
  {
    id: 'ballad', label: 'Ballad', description: 'Andamento disteso, arpeggi e accordi estesi.',
    styles: ['morbida', 'discendente', 'crescita'], colors: ['maj7', 'm7', 'add9', 'sus2', '7'],
    bpm: 68, timeSignature: '4/4', rhythm: 'ballad', difficulty: 2,
  },
  {
    id: 'rock', label: 'Rock acustico', description: 'Pennata marcata e cadenze decise in 4/4.',
    styles: ['incisiva', 'tensione', 'crescita'], colors: ['7', 'sus4', 'add9'],
    bpm: 116, timeSignature: '4/4', rhythm: 'rock', difficulty: 1,
  },
  {
    id: 'fingerstyle', label: 'Fingerstyle', description: 'Basso alternato e voicing estesi con arpeggio a dita.',
    styles: ['morbida', 'sospesa', 'discendente'], colors: ['maj7', 'm7', 'add9', 'sus2', 'sus4', '7'],
    bpm: 82, timeSignature: '4/4', rhythm: 'fingerstyle', difficulty: 3,
  },
  {
    id: 'valzer', label: 'Valzer', description: 'Metro di 3/4 con un accento sul primo movimento.',
    styles: ['morbida', 'crescita', 'luminosa'], colors: ['maj7', 'm7', '7', 'add9'],
    bpm: 92, timeSignature: '3/4', rhythm: 'valzer', difficulty: 2,
  },
  {
    id: 'indie', label: 'Indie acustico', description: 'Cicli sospesi e colori come sus2, sus4 e add9.',
    styles: ['sospesa', 'circolare', 'discendente'], colors: ['sus2', 'sus4', 'add9', 'maj7', 'm7'],
    bpm: 96, timeSignature: '4/4', rhythm: 'folk', difficulty: 2,
  },
  {
    id: 'classico', label: 'Arpeggio classico', description: 'Arpeggio regolare, sviluppo armonico e cadenze definite.',
    styles: ['tensione', 'morbida', 'crescita'], colors: ['7', 'maj7', 'm7', 'sus4'],
    bpm: 74, timeSignature: '4/4', rhythm: 'arpeggio', difficulty: 3,
  },
] as const satisfies readonly GenreProfile[]

export type GenreId = typeof GENRE_PROFILES[number]['id']
