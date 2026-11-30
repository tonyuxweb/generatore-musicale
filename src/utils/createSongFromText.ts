import type { SectionType, Song, SongSection } from '../types/song'
import { createLine, createSection, createSong, sectionLabels } from './song'

interface TextSongOptions {
  title?: string
  author?: string
  language?: string
  barsPerLine?: number
  sourceFormat?: 'manual' | 'txt'
  sectionMarkers?: boolean
}

const markerTypes: Record<string, SectionType> = {
  strofa: 'verse',
  ritornello: 'chorus',
  bridge: 'bridge',
  ponte: 'bridge',
  intro: 'intro',
  introduzione: 'intro',
  outro: 'outro',
  finale: 'outro',
}

const sectionMarker = /^\[(strofa|ritornello|bridge|ponte|intro|introduzione|outro|finale)(?:\s*:\s*([^\]]+)|\s+([^\]]+))?\]$/iu

function suggestedTitle(lyric: string): string {
  const characters = [...lyric.trim()]
  if (characters.length <= 70) return characters.join('')
  const short = characters.slice(0, 70).join('')
  const atWordEnd = short.replace(/\s+\S*$/u, '')
  return `${atWordEnd.length > 35 ? atWordEnd : short}…`
}

export function createSongFromText(text: string, {
  title, author = '', language = '', barsPerLine = 1, sourceFormat = 'manual', sectionMarkers = true,
}: TextSongOptions = {}): Song {
  if (!Number.isInteger(barsPerLine) || barsPerLine < 1 || barsPerLine > 64) {
    throw new Error('Inserisci un numero intero di battute per riga tra 1 e 64.')
  }

  const sections: SongSection[] = []
  const counts = new Map<SectionType, number>()
  let current: SongSection | undefined
  let nextType: SectionType = 'verse'
  let nextLabel = ''

  for (const lyric of text.replace(/^\uFEFF/u, '').split(/\r\n|\n|\r/u)) {
    const trimmed = lyric.trim()
    const marker = sectionMarkers ? sectionMarker.exec(trimmed) : null
    if (marker) {
      nextType = markerTypes[marker[1].toLowerCase()]
      nextLabel = (marker[2] ?? marker[3] ?? '').trim()
      current = undefined
      continue
    }

    if (!trimmed) {
      current = undefined
      continue
    }

    if (!current) {
      const count = (counts.get(nextType) ?? 0) + 1
      counts.set(nextType, count)
      const label = nextLabel || (nextType === 'verse' || count > 1 ? String(count) : '')
      const name = [sectionLabels[nextType], label].filter(Boolean).join(' ')
      current = createSection(nextType, name)
      current.lines = []
      sections.push(current)
      nextType = 'verse'
      nextLabel = ''
    }

    current.lines.push({ ...createLine(lyric), bars: barsPerLine })
  }

  if (!sections.length) {
    if (sourceFormat === 'txt' && !text.trim()) throw new Error('Il file di testo è vuoto.')
    throw new Error('Incolla almeno un verso per generare gli accordi.')
  }

  return {
    ...createSong(
      { title: title ?? suggestedTitle(sections[0].lines[0].lyric), author, language },
      { format: sourceFormat, text },
    ),
    sections,
  }
}
