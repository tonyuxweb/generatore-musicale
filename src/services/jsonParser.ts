import type { ImportResult, SectionType, Song, SongLine, SongMetadata } from '../types/song'
import { chordDistributions } from '../types/song'
import { createId, createLine, createSection, createSong } from '../utils/song'
import { createSongFromText } from '../utils/createSongFromText'
import { parseChordPro } from './chordProConverter'

const sectionTypes = ['verse', 'chorus', 'bridge', 'intro', 'outro', 'custom'] as const
const sourceFormats = ['manual', 'txt', 'sonicaura', 'chordpro', 'songbook'] as const
const metadataTextFields = ['title', 'author', 'language', 'key', 'genre', 'mood', 'collection'] as const
const timeSignaturePattern = /^[1-9][0-9]*\/(?:1|2|4|8|16|32)$/u
const chordProExtension = /\.(?:pro|cho|chopro)$/iu
const jsonContent = /^(?:\{\s*(?:["}]|$)|\[\s*(?:[\[{"]|\]|-?\d|true\b|false\b|null\b|$))/u
const chordProDirective = /^[ \t]*\{[\w-]+[ \t]*(?=[:}])/mu
const chordProSymbol = /\[(?:[A-G][#♯b♭]?(?:maj|min|dim|aug|sus|add|omit|alt|no|m|M|[0-9+#♯b♭°ø∆()\-])*(?:\/[A-G][#♯b♭]?)?|N\.?C\.?)\]/u

function invalid(path: string, expectation: string): never {
  throw new Error(`Campo «${path}»: ${expectation}.`)
}

function objectValue(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) invalid(path, 'serve un oggetto')
  return value as Record<string, unknown>
}

function arrayValue(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) invalid(path, 'serve un elenco')
  return value
}

function stringValue(value: unknown, path: string): string {
  if (typeof value !== 'string') invalid(path, 'serve un testo')
  return value
}

function idValue(value: unknown, path: string, siblingIds?: Set<string>): void {
  const id = stringValue(value, path)
  if (!id) invalid(path, 'serve un identificatore')
  if (siblingIds?.has(id)) invalid(path, 'identificatore già usato nello stesso elenco')
  siblingIds?.add(id)
}

function integerValue(value: unknown, path: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    invalid(path, `serve un intero tra ${min} e ${max}`)
  }
  return value
}

function enumValue<T extends string>(value: unknown, path: string, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) {
    invalid(path, `valori ammessi: ${allowed.join(', ')}`)
  }
  return value as T
}

function timeSignatureValue(value: unknown, path: string): string {
  const signature = stringValue(value, path)
  if (!timeSignaturePattern.test(signature)) invalid(path, 'serve una metrica come 4/4 o 6/8')
  return signature
}

function barIndexValue(value: unknown, path: string): number {
  return integerValue(value, path, 0, Number.MAX_SAFE_INTEGER)
}

function validateLine(value: unknown, path: string, lineIds: Set<string>): void {
  const line = objectValue(value, path)
  idValue(line.id, `${path}.id`, lineIds)
  const lyric = stringValue(line.lyric, `${path}.lyric`)
  integerValue(line.bars, `${path}.bars`, 1, 64)
  if (line.barIndex !== undefined) barIndexValue(line.barIndex, `${path}.barIndex`)
  if (line.kind !== undefined && line.kind !== 'comment') invalid(`${path}.kind`, 'valore ammesso: comment')

  const chordIds = new Set<string>()
  arrayValue(line.chords, `${path}.chords`).forEach((value, index) => {
    const chordPath = `${path}.chords[${index}]`
    const chord = objectValue(value, chordPath)
    idValue(chord.id, `${chordPath}.id`, chordIds)
    stringValue(chord.symbol, `${chordPath}.symbol`)
    integerValue(chord.offset, `${chordPath}.offset`, 0, lyric.length)
    if (typeof chord.locked !== 'boolean') invalid(`${chordPath}.locked`, 'serve un valore booleano')
    if (chord.beat !== undefined && (typeof chord.beat !== 'number' || !Number.isFinite(chord.beat) || chord.beat < 0)) {
      invalid(`${chordPath}.beat`, 'serve un numero maggiore o uguale a zero')
    }
  })
}

export function validateSong(value: unknown): Song {
  const song = objectValue(value, 'brano')
  if (song.version !== '1.0') invalid('version', 'la versione Songbook supportata è 1.0')
  idValue(song.id, 'id')

  const metadata = objectValue(song.metadata, 'metadata')
  for (const field of metadataTextFields) stringValue(metadata[field], `metadata.${field}`)
  integerValue(metadata.tempo, 'metadata.tempo', 20, 400)
  integerValue(metadata.capo, 'metadata.capo', 0, 24)
  timeSignatureValue(metadata.timeSignature, 'metadata.timeSignature')

  const source = objectValue(song.source, 'source')
  enumValue(source.format, 'source.format', sourceFormats)
  stringValue(source.text, 'source.text')

  if (song.generation !== undefined) {
    const generation = objectValue(song.generation, 'generation')
    enumValue(generation.distribution, 'generation.distribution', chordDistributions)
    integerValue(generation.variation, 'generation.variation', 0, Number.MAX_SAFE_INTEGER)
  }

  const sectionIds = new Set<string>()
  arrayValue(song.sections, 'sections').forEach((value, index) => {
    const path = `sections[${index}]`
    const section = objectValue(value, path)
    idValue(section.id, `${path}.id`, sectionIds)
    enumValue(section.type, `${path}.type`, sectionTypes)
    stringValue(section.name, `${path}.name`)
    const lineIds = new Set<string>()
    arrayValue(section.lines, `${path}.lines`).forEach((line, index) => validateLine(line, `${path}.lines[${index}]`, lineIds))
  })

  return value as Song
}

function lineWithChord(lyric: string, symbol: string, barIndex?: number): SongLine {
  const line = createLine(lyric)
  if (barIndex !== undefined) line.barIndex = barIndex
  if (symbol !== '') line.chords.push({ id: createId(), symbol, offset: 0, locked: false })
  return line
}

function parseSonicaura(rows: unknown[], text: string, title?: string): ImportResult {
  if (!rows.length) throw new Error('Il JSON Sonicaura non contiene righe.')

  const warnings: string[] = []
  const seenIndices = new Set<number>()
  const indexedLines = rows.map((value, inputIndex) => {
    const path = `Sonicaura, riga ${inputIndex + 1}`
    const row = objectValue(value, path)
    const barIndex = row.barIndex === undefined ? inputIndex : barIndexValue(row.barIndex, `${path}.barIndex`)
    const chord = row.chord === undefined ? '' : stringValue(row.chord, `${path}.chord`)
    const lyric = row.lyric === undefined ? '' : stringValue(row.lyric, `${path}.lyric`)

    if (row.barIndex === undefined) warnings.push(`${path}: barIndex mancante, usata la posizione ${inputIndex}.`)
    if (row.chord === undefined) warnings.push(`${path}: chord mancante, riga senza accordo.`)
    if (row.lyric === undefined) warnings.push(`${path}: lyric mancante, riga senza testo.`)
    if (seenIndices.has(barIndex)) warnings.push(`${path}: barIndex ${barIndex} duplicato, mantenuto l’ordine di input.`)
    seenIndices.add(barIndex)

    return { barIndex, inputIndex, line: lineWithChord(lyric, chord, barIndex) }
  })
  indexedLines.sort((first, second) => first.barIndex - second.barIndex || first.inputIndex - second.inputIndex)

  const song = createSong(title ? { title } : undefined, { format: 'sonicaura', text })
  song.sections[0].lines = indexedLines.map(({ line }) => line)
  return { song, format: 'sonicaura', warnings }
}

function parseLegacyMetadata(value: unknown): Partial<SongMetadata> {
  const source = objectValue(value, 'metadata')
  const metadata: Partial<SongMetadata> = {}
  for (const field of metadataTextFields) {
    if (source[field] !== undefined) metadata[field] = stringValue(source[field], `metadata.${field}`)
  }
  if (source.tempo !== undefined) metadata.tempo = integerValue(source.tempo, 'metadata.tempo', 20, 400)
  if (source.capo !== undefined) metadata.capo = integerValue(source.capo, 'metadata.capo', 0, 24)
  if (source.timeSignature !== undefined) metadata.timeSignature = timeSignatureValue(source.timeSignature, 'metadata.timeSignature')
  return metadata
}

function parseLegacyLine(value: unknown, path: string): SongLine {
  const row = objectValue(value, path)
  if ('chords' in row || 'id' in row) invalid(path, 'nel modello esteso sono richiesti ID e sorgente del brano')
  const symbol = row.chord === undefined ? '' : stringValue(row.chord, `${path}.chord`)
  const barIndex = row.barIndex === undefined ? undefined : barIndexValue(row.barIndex, `${path}.barIndex`)
  const line = lineWithChord(stringValue(row.lyric, `${path}.lyric`), symbol, barIndex)
  if (row.bars !== undefined) line.bars = integerValue(row.bars, `${path}.bars`, 1, 64)
  return line
}

function parseLegacySong(value: Record<string, unknown>, text: string): Song {
  if (value.version !== '1.0') invalid('version', 'la versione Songbook supportata è 1.0')
  const song = createSong(parseLegacyMetadata(value.metadata), { format: 'songbook', text })
  song.sections = arrayValue(value.sections, 'sections').map((value, index) => {
    const path = `sections[${index}]`
    const data = objectValue(value, path)
    const type = enumValue<SectionType>(data.type, `${path}.type`, sectionTypes)
    const section = createSection(type, stringValue(data.name, `${path}.name`))
    section.lines = arrayValue(data.lines, `${path}.lines`).map((line, index) => parseLegacyLine(line, `${path}.lines[${index}]`))
    return section
  })
  return song
}

function parseJson(text: string, fallbackTitle?: string): ImportResult {
  let value: unknown
  try {
    value = JSON.parse(text.replace(/^\uFEFF/u, ''))
  } catch (error) {
    throw new Error('Il contenuto non è un JSON valido.', { cause: error })
  }

  if (Array.isArray(value)) return parseSonicaura(value, text, fallbackTitle)
  const record = objectValue(value, 'JSON Songbook')
  const song = 'id' in record || 'source' in record ? validateSong(record) : parseLegacySong(record, text)
  return { song, format: 'songbook', warnings: [] }
}

export function parseSongJson(text: string): ImportResult {
  return parseJson(text)
}

function parsePlainText(text: string, title?: string): ImportResult {
  const song = createSongFromText(text, { title: title ?? '', sourceFormat: 'txt', sectionMarkers: false })
  return { song, format: 'txt', warnings: [] }
}

export function parseSongFile(filename: string, text: string): ImportResult {
  const basename = filename.split(/[\\/]/u).at(-1) ?? ''
  const title = basename.replace(/\.[^.]+$/u, '').trim()
  if (/\.json$/iu.test(basename)) return parseJson(text, title)
  if (chordProExtension.test(basename)) return parseChordPro(text, title)
  if (/\.txt$/iu.test(basename)) return parsePlainText(text, title)

  const content = text.trimStart()
  if (jsonContent.test(content)) return parseJson(text, title)
  if (chordProDirective.test(content) || chordProSymbol.test(content)) return parseChordPro(text, title)
  return parsePlainText(text, title)
}

export function serializeSong(song: Song): string {
  return `${JSON.stringify(song, null, 2)}\n`
}
