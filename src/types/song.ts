export type SectionType = 'verse' | 'chorus' | 'bridge' | 'intro' | 'outro' | 'custom'
export type SourceFormat = 'manual' | 'txt' | 'sonicaura' | 'chordpro' | 'songbook'

export const chordDistributions = [
  'per-line', 'two-per-line', 'three-per-line', 'four-per-line', 'per-bar', 'per-section', 'verse-chorus', 'manual',
] as const

export type ChordDistribution = typeof chordDistributions[number]

export interface SongGeneration {
  distribution: ChordDistribution
  variation: number
}

export interface SongMetadata {
  title: string
  author: string
  language: string
  key: string
  tempo: number
  genre: string
  mood: string
  timeSignature: string
  capo: number
  collection: string
}

export interface ChordPlacement {
  id: string
  symbol: string
  offset: number
  beat?: number
  locked: boolean
}

export interface SongLine {
  id: string
  lyric: string
  bars: number
  chords: ChordPlacement[]
  barIndex?: number
  kind?: 'comment'
}

export interface SongSection {
  id: string
  type: SectionType
  name: string
  lines: SongLine[]
}

export interface SongSource {
  format: SourceFormat
  text: string
}

export interface Song {
  version: '1.0'
  id: string
  metadata: SongMetadata
  sections: SongSection[]
  source: SongSource
  generation?: SongGeneration
}

export interface ImportResult {
  song: Song
  format: SourceFormat
  warnings: string[]
}
