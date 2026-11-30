import type { ImportResult, SectionType, Song, SongLine, SongMetadata, SongSection } from '../types/song'
import { createId, createLine, createSection, createSong, safeChordOffset } from '../utils/song'

const sectionAliases = new Map([
  ['sov', 'start_of_verse'], ['eov', 'end_of_verse'],
  ['soc', 'start_of_chorus'], ['eoc', 'end_of_chorus'],
  ['sob', 'start_of_bridge'], ['eob', 'end_of_bridge'],
])

const commentDirectives = new Set(['comment', 'c', 'comment_italic', 'ci', 'comment_box', 'cb'])
const timeSignaturePattern = /^[1-9][0-9]*\/(?:1|2|4|8|16|32)$/u
const leadingDirective = /^\s*\{((?:\\.|[^\\{}])*)\}/u
const lyricToken = /\\[\\[\]{}#]|\[((?:\\.|[^\\\]])*)\]/gu

function unescapeSyntax(value: string): string {
  return value.replace(/\\([\\[\]{}#])/gu, '$1')
}

function escapeSyntax(value: string): string {
  return value.replace(/[\\[\]{}]/gu, '\\$&')
}

function parseLyricLine(text: string): SongLine {
  const line = createLine()
  let cursor = 0

  for (const match of text.matchAll(lyricToken)) {
    const start = match.index
    line.lyric += text.slice(cursor, start)

    if (match[1] === undefined) {
      line.lyric += unescapeSyntax(match[0])
    } else {
      line.chords.push({ id: createId(), symbol: unescapeSyntax(match[1]), offset: line.lyric.length, locked: false })
    }

    cursor = start + match[0].length
  }

  line.lyric += text.slice(cursor)
  return line
}

function readMetadata(directive: string, value: string, metadata: SongMetadata, warnings: string[]): boolean {
  switch (directive) {
    case 'title':
    case 't':
      metadata.title = value
      return true
    case 'subtitle':
    case 'st':
    case 'author':
    case 'artist':
    case 'composer':
    case 'lyricist':
      metadata.author = value
      return true
    case 'key':
      metadata.key = value
      return true
    case 'language':
      metadata.language = value
      return true
    case 'time':
    case 'time_signature':
      if (timeSignaturePattern.test(value)) metadata.timeSignature = value
      else warnings.push(`Indicazione metrica non valida: «${value}».`)
      return true
    case 'tempo':
    case 'bpm': {
      const tempo = Number(value)
      if (/^\d+$/u.test(value) && tempo >= 20 && tempo <= 400) metadata.tempo = tempo
      else warnings.push(`Tempo non valido: «${value}». Il BPM deve essere tra 20 e 400.`)
      return true
    }
    case 'capo': {
      const capo = Number(value)
      if (/^\d+$/u.test(value) && capo >= 0 && capo <= 24) metadata.capo = capo
      else warnings.push(`Capotasto non valido: «${value}». Il tasto deve essere tra 0 e 24.`)
      return true
    }
    default:
      return false
  }
}

function directiveLabel(value: string): string {
  const label = /^label\s*=\s*(?:"([^"]*)"|'([^']*)'|(.+))$/u.exec(value)
  return label ? label[1] ?? label[2] ?? label[3] : value
}

export function parseChordPro(text: string, fallbackTitle?: string): ImportResult {
  const content = text.replace(/^\uFEFF/u, '')
  if (!content.trim()) throw new Error('Il file ChordPro è vuoto.')

  const song = createSong(fallbackTitle ? { title: fallbackTitle } : undefined, { format: 'chordpro', text })
  const sections: SongSection[] = []
  const warnings: string[] = []
  let currentSection: SongSection | undefined
  let explicitSection: SectionType | undefined
  let verseNumber = 0

  function openSection(type: SectionType, name?: string): SongSection {
    if (type === 'verse') verseNumber += 1
    const section = createSection(type, name || (type === 'verse' ? `Strofa ${verseNumber}` : undefined))
    section.lines = []
    sections.push(section)
    return section
  }

  function appendLine(line: SongLine): void {
    currentSection ??= openSection('verse')
    currentSection.lines.push(line)
  }

  function handleDirective(directive: string, value: string): void {
    if (readMetadata(directive, value, song.metadata, warnings)) return

    if (commentDirectives.has(directive)) {
      appendLine({ ...createLine(value), kind: 'comment' })
      return
    }

    const environment = /^(start|end)_of_(verse|chorus|bridge|intro|outro|section)$/u.exec(
      sectionAliases.get(directive) ?? directive,
    )
    if (!environment) {
      warnings.push(`Direttiva ChordPro «${directive}» non riconosciuta.`)
      return
    }

    const type = (environment[2] === 'section' ? 'custom' : environment[2]) as SectionType
    if (environment[1] === 'start') {
      if (explicitSection) warnings.push(`La sezione «${currentSection?.name}» è stata chiusa alla sezione successiva.`)
      currentSection = openSection(type, directiveLabel(value))
      explicitSection = type
      return
    }

    if (explicitSection !== type) warnings.push(`Chiusura ChordPro «${directive}» senza apertura corrispondente.`)
    currentSection = undefined
    explicitSection = undefined
  }

  const inputLines = content.split(/\r\n|\n|\r/u)
  if (inputLines.at(-1) === '') inputLines.pop()

  for (const inputLine of inputLines) {
    let rest = inputLine
    let hasDirective = false
    let match = leadingDirective.exec(rest)

    while (match) {
      const [, body] = match
      const colon = body.indexOf(':')
      const name = colon === -1 ? body : body.slice(0, colon)
      const value = colon === -1 ? '' : unescapeSyntax(body.slice(colon + 1).trim())
      handleDirective(name.trim().toLowerCase().replaceAll('-', '_'), value)
      rest = rest.slice(match[0].length)
      hasDirective = true
      match = leadingDirective.exec(rest)
    }

    if (hasDirective) rest = rest.trimStart()
    if (!rest.trim()) {
      if (hasDirective) continue
      if (explicitSection) appendLine(createLine(rest))
      else currentSection = undefined
      continue
    }

    if (rest.trimStart().startsWith('#')) {
      appendLine({ ...createLine(rest.trimStart().slice(1).trimStart()), kind: 'comment' })
    } else {
      appendLine(parseLyricLine(rest))
    }
  }

  if (explicitSection) warnings.push(`La sezione «${currentSection?.name}» termina senza direttiva di chiusura.`)
  if (sections.length) song.sections = sections
  return { song, format: 'chordpro', warnings }
}

function metadataDirective(name: string, text: string): string {
  return `{${name}: ${escapeSyntax(text.replace(/\r\n|\n|\r/gu, ' '))}}`
}

function serializeLine(line: SongLine): string {
  if (line.kind === 'comment') {
    return line.lyric.split(/\r\n|\n|\r/u).map((text) => metadataDirective('comment', text)).join('\n')
  }

  const chords = line.chords
    .filter(({ symbol }) => symbol.trim())
    .map((chord) => ({ ...chord, offset: safeChordOffset(line.lyric, chord.offset) }))
    .sort((first, second) => first.offset - second.offset)
  let output = ''
  let cursor = 0

  for (const chord of chords) {
    output += escapeSyntax(line.lyric.slice(cursor, chord.offset))
    output += `[${escapeSyntax(chord.symbol)}]`
    cursor = chord.offset
  }

  output += escapeSyntax(line.lyric.slice(cursor))
  return output.replace(/(^|[\r\n])([^\S\r\n]*)#/gu, '$1$2\\#')
}

export function serializeChordPro(song: Song): string {
  const { metadata } = song
  const header = [metadataDirective('title', metadata.title)]
  if (metadata.author) header.push(metadataDirective('subtitle', metadata.author))
  if (metadata.key) header.push(metadataDirective('key', metadata.key))
  if (metadata.language) header.push(metadataDirective('language', metadata.language))
  if (metadata.timeSignature) header.push(metadataDirective('time', metadata.timeSignature))
  header.push(metadataDirective('tempo', String(metadata.tempo)))
  if (metadata.capo) header.push(metadataDirective('capo', String(metadata.capo)))

  const sections = song.sections.map((section) => {
    const environment = section.type === 'custom' ? 'section' : section.type
    const start = section.name ? metadataDirective(`start_of_${environment}`, section.name) : `{start_of_${environment}}`
    return [start, ...section.lines.map(serializeLine), `{end_of_${environment}}`].join('\n')
  })

  return `${[header.join('\n'), ...sections].join('\n\n')}\n`
}
