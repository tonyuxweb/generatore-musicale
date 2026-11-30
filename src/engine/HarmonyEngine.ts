import type { ChordDistribution, ChordPlacement, Song, SongLine, SongSection } from '../types/song'
import { safeChordOffset } from '../utils/song'
import { GENRE_PROFILES } from './GenreProfiles'
import type { GenreId } from './GenreProfiles'
import { keyCatalogue, makeKey } from './KeyEngine'
import { MOOD_PROFILES } from './MoodProfiles'
import type { MoodId } from './MoodProfiles'
import { ProgressionEngine } from './ProgressionEngine'
import type { RankedProgression } from './ProgressionEngine'

export type { ChordDistribution } from '../types/song'

export const CHORD_DISTRIBUTIONS = [
  { id: 'per-line', label: 'Un accordo per riga' },
  { id: 'two-per-line', label: 'Due accordi per riga' },
  { id: 'three-per-line', label: 'Tre accordi per riga' },
  { id: 'four-per-line', label: 'Quattro accordi per riga' },
  { id: 'per-bar', label: 'Un accordo per battuta' },
  { id: 'per-section', label: 'Una progressione per sezione' },
  { id: 'verse-chorus', label: 'Giri diversi per strofe e ritornelli' },
  { id: 'manual', label: 'Assegnazione manuale' },
] as const satisfies readonly { id: ChordDistribution; label: string }[]

export interface HarmonySettings {
  mood: MoodId
  genre: GenreId
  key?: string
  distribution: ChordDistribution
  variation?: number
}

export interface HarmonyProposal {
  id: string
  song: Song
  progression: string[]
  degrees: string[]
  chorusProgression?: string[]
  label: string
  difficulty: string
}

interface PlacementSlot {
  beat: number
  symbol: string
}

function variationIndex(variation: number | undefined, count: number): number {
  const offset = variation !== undefined && Number.isSafeInteger(variation) ? variation : 0
  return ((offset % count) + count) % count
}

function beatCount(meter: string): number {
  const numerator = Number(meter.split('/')[0])
  return Number.isSafeInteger(numerator) && numerator > 0 && numerator <= Number.MAX_SAFE_INTEGER / 64 ? numerator : 4
}

function lyricOffset(lyric: string, wordStarts: number[], position: number, slotCount: number): number {
  if (position === 0 || !lyric) return 0
  const target = lyric.length * position
  const closest = wordStarts.reduce<number | undefined>((best, offset) =>
    best === undefined || Math.abs(offset - target) < Math.abs(best - target) ? offset : best, undefined)
  if (closest !== undefined && Math.abs(closest - target) <= lyric.length / (2 * slotCount)) return closest
  return safeChordOffset(lyric, Math.floor(target))
}

function placeChords(line: SongLine, slots: PlacementSlot[], duration: number): SongLine {
  const locked = line.chords.filter((placement) => placement.locked)
  const ids = new Set(locked.map(({ id }) => id))
  const wordStarts = [...line.lyric.matchAll(/\S+/gu)].map((match) => match.index).filter((offset) => offset > 0)
  const finalWordStart = wordStarts.at(-1) ?? 0
  const generated = slots.flatMap(({ beat, symbol }, index): ChordPlacement[] => {
    let offset: number
    if (slots.length <= 2) {
      offset = lyricOffset(line.lyric, wordStarts, beat / duration, slots.length)
    } else if (index === 0) {
      offset = 0
    } else if (index === slots.length - 1) {
      offset = finalWordStart
    } else {
      const target = line.lyric.length * index / (slots.length - 1)
      offset = Math.min(safeChordOffset(line.lyric, Math.floor(target)), finalWordStart)
    }
    if (locked.some((chord) => chord.beat === undefined ? chord.offset === offset : chord.beat === beat)) return []
    let id = `${line.id}-harmony-${index + 1}`
    while (ids.has(id)) id += '-'
    ids.add(id)
    return [{ id, symbol, offset, beat, locked: false }]
  })
  return { ...line, chords: [...locked, ...generated].sort((a, b) => a.offset - b.offset || (a.beat ?? 0) - (b.beat ?? 0)) }
}

function rhythmicSections(
  sections: SongSection[],
  distribution: ChordDistribution,
  meter: string,
  chords: string[],
  chorusChords?: string[],
): SongSection[] {
  if (distribution === 'manual') return sections
  const pulsesPerBar = beatCount(meter)
  let chordIndex = 0

  return sections.map((section) => {
    const progression = section.type === 'chorus' && chorusChords ? chorusChords : chords
    const sectionBars = section.lines.reduce((bars, line) => bars + (line.kind === 'comment' ? 0 : line.bars), 0)
    const duration = sectionBars * pulsesPerBar
    const progressionSlots: PlacementSlot[] = distribution === 'per-section'
      ? progression.map((symbol, index) => ({ symbol, beat: index * duration / progression.length }))
      : []
    if (distribution === 'verse-chorus') chordIndex = 0

    let elapsed = 0
    let nextSlot = 0
    const lines = section.lines.map((line) => {
      if (line.kind === 'comment') return line
      const lineDuration = line.bars * pulsesPerBar
      const slots: PlacementSlot[] = []
      if (distribution === 'per-section') {
        while (nextSlot < progressionSlots.length && progressionSlots[nextSlot].beat < elapsed + lineDuration) {
          const { beat, symbol } = progressionSlots[nextSlot++]
          slots.push({ beat: beat - elapsed, symbol })
        }
      } else {
        const changeCount = distribution === 'per-bar' ? line.bars
          : distribution === 'four-per-line' ? 4
            : distribution === 'three-per-line' ? 3
              : distribution === 'two-per-line' ? 2 : 1
        for (let index = 0; index < changeCount; index++) {
          slots.push({ beat: index * lineDuration / changeCount, symbol: progression[chordIndex++ % progression.length] })
        }
      }
      elapsed += lineDuration
      return placeChords(line, slots, lineDuration)
    })
    return { ...section, lines }
  })
}

function prepare(settings: HarmonySettings) {
  const mood = MOOD_PROFILES.find(({ id }) => id === settings.mood)
  const genre = GENRE_PROFILES.find(({ id }) => id === settings.genre)
  if (!mood || !genre) throw new Error('Seleziona un’atmosfera e un genere disponibili.')

  const key = settings.key ? makeKey(settings.key) : null
  if (settings.key && !key) throw new Error('La tonalità indicata non è valida.')

  const ordered = ProgressionEngine.rank(key ? [key] : keyCatalogue, mood, genre)
  const byKey = new Map<string, RankedProgression[]>()
  for (const candidate of ordered) {
    const options = byKey.get(candidate.key.symbol) ?? []
    options.push(candidate)
    byKey.set(candidate.key.symbol, options)
  }
  return { mood, genre, ordered, byKey }
}

function chorusFor(
  song: Song,
  distribution: ChordDistribution,
  candidate: RankedProgression,
  alternatives: readonly RankedProgression[],
): string[] | undefined {
  if (distribution !== 'verse-chorus' || !song.sections.some(({ type }) => type === 'chorus')) return
  return (alternatives.find((alternative) =>
    alternative !== candidate && alternative.template.steps[0].degree !== candidate.template.steps[0].degree)
    ?? alternatives.find((alternative) => alternative !== candidate))?.chords
}

function generate(song: Song, settings: HarmonySettings): HarmonyProposal[] {
  const { mood, genre, ordered, byKey } = prepare(settings)
  const firstIndex = variationIndex(settings.variation, ordered.length)
  const first = ordered[firstIndex]
  const selected = [first]
  const usedTemplates = new Set([first.template.id])
  const usedKeys = new Set([first.key.symbol])

  for (let index = 1; index < 3; index++) {
    const remaining = ordered.filter(({ template }) => !usedTemplates.has(template.id))
    const candidate = remaining.find(({ key }) => !usedKeys.has(key.symbol)) ?? remaining[0]
    if (!candidate) break
    selected.push(candidate)
    usedTemplates.add(candidate.template.id)
    usedKeys.add(candidate.key.symbol)
  }

  return selected.map((candidate) => {
    const { key, chords, template, difficulty } = candidate
    const options = byKey.get(key.symbol)!
    const chorusProgression = chorusFor(song, settings.distribution, candidate, options)
    const result: Song = {
      ...song,
      metadata: {
        ...song.metadata,
        key: key.symbol,
        tempo: Math.round(mood.bpm * 0.65 + genre.bpm * 0.35),
        timeSignature: genre.timeSignature,
        genre: genre.id,
        mood: mood.id,
      },
      generation: { distribution: settings.distribution, variation: options.indexOf(candidate) },
      sections: rhythmicSections(song.sections, settings.distribution, genre.timeSignature, chords, chorusProgression),
    }

    return {
      id: `${key.symbol}-${template.id}`,
      song: result,
      progression: [...chords],
      degrees: template.steps.map(({ symbol }) => symbol),
      chorusProgression: chorusProgression?.slice(),
      label: template.label,
      difficulty,
    }
  })
}

function progressionChanged(before: SongSection, after: SongSection): boolean {
  return before.lines.some((line, index) => {
    const oldChords = line.chords
    const newChords = after.lines[index].chords
    return oldChords.length !== newChords.length || oldChords.some((chord, placement) =>
      chord.symbol !== newChords[placement].symbol
      || chord.offset !== newChords[placement].offset
      || chord.beat !== newChords[placement].beat)
  })
}

function regenerate(song: Song, settings: HarmonySettings, sectionId?: string): Song {
  if (sectionId && !song.sections.some(({ id }) => id === sectionId)) return song
  const key = song.metadata.key || settings.key
  const { ordered, byKey } = prepare({ ...settings, key })
  const firstIndex = variationIndex(settings.variation, ordered.length)
  const changedSections = (sections: SongSection[]) => sections.some((section, index) =>
    (!sectionId || section.id === sectionId) && progressionChanged(song.sections[index], section))

  for (let index = 0; index < ordered.length; index++) {
    const candidate = ordered[(index + firstIndex) % ordered.length]
    const options = byKey.get(candidate.key.symbol)!
    const chorus = chorusFor(song, settings.distribution, candidate, options)
    const sections = rhythmicSections(song.sections, settings.distribution, song.metadata.timeSignature, candidate.chords, chorus)
    if (!changedSections(sections)) continue
    return {
      ...song,
      metadata: song.metadata.key ? song.metadata : { ...song.metadata, key: candidate.key.symbol },
      generation: { distribution: settings.distribution, variation: options.indexOf(candidate) },
      sections: sectionId ? sections.map((section, i) => section.id === sectionId ? section : song.sections[i]) : sections,
    }
  }
  return song
}

export const HarmonyEngine = {
  generate,
  regenerate: (song: Song, settings: HarmonySettings): Song => regenerate(song, settings),
  regenerateSection: (song: Song, sectionId: string, settings: HarmonySettings): Song => regenerate(song, settings, sectionId),
}
