import type { ChordColor, ProgressionStyle } from '../data/progressions'
import type { MusicalKey } from './KeyEngine'

export interface MoodProfile {
  id: string
  label: string
  description: string
  mode: MusicalKey['mode']
  styles: readonly ProgressionStyle[]
  colors: readonly ChordColor[]
  bpm: number
  intensity: number
}

export const MOOD_PROFILES = [
  {
    id: 'malinconico', label: 'Malinconica e nostalgica', description: 'Accordi minori, risoluzioni morbide e movimento lento.',
    mode: 'minor', styles: ['morbida', 'discendente', 'circolare'], colors: ['m7', 'maj7'], bpm: 66, intensity: 2,
  },
  {
    id: 'romantico', label: 'Romantica e dolce', description: 'Armonie morbide, accordi maj7 e add9.',
    mode: 'major', styles: ['morbida', 'luminosa', 'circolare'], colors: ['maj7', 'add9', 'm7'], bpm: 78, intensity: 2,
  },
  {
    id: 'contemplativo', label: 'Contemplativa e introspettiva', description: 'Progressioni ripetitive, accordi sospesi e andatura lenta.',
    mode: 'major', styles: ['sospesa', 'circolare', 'morbida'], colors: ['sus2', 'add9', 'sus4'], bpm: 62, intensity: 1,
  },
  {
    id: 'epico', label: 'Epica e intensa', description: 'Frasi in crescendo e dominanti che preparano la risoluzione.',
    mode: 'major', styles: ['crescita', 'tensione', 'incisiva'], colors: ['7', 'add9'], bpm: 108, intensity: 5,
  },
  {
    id: 'gioioso', label: 'Gioiosa e luminosa', description: 'Tonalità maggiori, cadenze aperte e ritmo vivace.',
    mode: 'major', styles: ['luminosa', 'incisiva', 'circolare'], colors: ['add9'], bpm: 114, intensity: 4,
  },
  {
    id: 'drammatico', label: 'Drammatica e profonda', description: 'Frasi minori, dominanti marcate e tensione armonica.',
    mode: 'minor', styles: ['tensione', 'crescita', 'discendente'], colors: ['7', 'm7'], bpm: 80, intensity: 5,
  },
  {
    id: 'sereno', label: 'Serena e rilassante', description: 'Giri stabili, tonalità maggiori e accordi maj7.',
    mode: 'major', styles: ['morbida', 'luminosa', 'circolare'], colors: ['maj7', 'add9'], bpm: 72, intensity: 1,
  },
  {
    id: 'misterioso', label: 'Misteriosa e sospesa', description: 'Centri minori, sospensioni e risoluzioni meno prevedibili.',
    mode: 'minor', styles: ['sospesa', 'discendente', 'circolare'], colors: ['sus2', 'sus4', 'm7'], bpm: 72, intensity: 2,
  },
  {
    id: 'triste', label: 'Triste e struggente', description: 'Giri minori discendenti, accordi min7 e tempo lento.',
    mode: 'minor', styles: ['discendente', 'morbida', 'circolare'], colors: ['m7', 'maj7'], bpm: 54, intensity: 2,
  },
  {
    id: 'energico', label: 'Energica e coinvolgente', description: 'Accordi essenziali e cambi regolari a ritmo sostenuto.',
    mode: 'major', styles: ['incisiva', 'luminosa', 'crescita'], colors: [], bpm: 126, intensity: 5,
  },
] as const satisfies readonly MoodProfile[]

export type MoodId = typeof MOOD_PROFILES[number]['id']
