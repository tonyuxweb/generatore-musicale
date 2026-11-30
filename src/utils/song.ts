import type { SectionType, Song, SongLine, SongMetadata, SongSection, SongSource } from '../types/song'

export const sectionLabels: Record<SectionType, string> = {
  verse: 'Strofa',
  chorus: 'Ritornello',
  bridge: 'Bridge',
  intro: 'Intro',
  outro: 'Outro',
  custom: 'Sezione',
}

export function createId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0')).join('')
}

export function createLine(lyric = ''): SongLine {
  return { id: createId(), lyric, bars: 1, chords: [] }
}

export function safeChordOffset(lyric: string, offset: number): number {
  const bounded = Math.max(0, Math.min(lyric.length, offset))
  const previous = lyric.charCodeAt(bounded - 1)
  const current = lyric.charCodeAt(bounded)
  return previous >= 0xD800 && previous <= 0xDBFF && current >= 0xDC00 && current <= 0xDFFF
    ? bounded - 1 : bounded
}

export function createSection(type: SectionType = 'verse', name = sectionLabels[type]): SongSection {
  return { id: createId(), type, name, lines: [createLine()] }
}

export function createSong(
  overrides: Partial<SongMetadata> = {},
  source: SongSource = { format: 'manual', text: '' },
): Song {
  return {
    version: '1.0',
    id: createId(),
    metadata: {
      title: '',
      author: '',
      language: '',
      key: '',
      tempo: 80,
      genre: '',
      mood: '',
      timeSignature: '4/4',
      capo: 0,
      collection: '',
      ...overrides,
    },
    sections: [createSection('verse', 'Strofa 1')],
    source,
  }
}

export function duplicateSection(section: SongSection): SongSection {
  return {
    ...section,
    id: createId(),
    lines: section.lines.map((line) => ({
      ...line,
      id: createId(),
      chords: line.chords.map((chord) => ({ ...chord, id: createId() })),
    })),
  }
}

export function duplicateSongContent(song: Song): Song {
  return {
    ...song,
    id: createId(),
    metadata: {
      ...song.metadata,
      title: `${song.metadata.title.trim() || 'Senza titolo'} (copia)`,
    },
    sections: song.sections.map(duplicateSection),
    source: { ...song.source },
  }
}
