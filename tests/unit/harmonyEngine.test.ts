import { describe, expect, it } from 'vitest'
import { getChordFingerings } from '../../src/data/chordFingerings'
import { HarmonyEngine } from '../../src/engine/HarmonyEngine'
import type { HarmonySettings } from '../../src/engine/HarmonyEngine'
import { GENRE_PROFILES } from '../../src/engine/GenreProfiles'
import { keyCatalogue, makeKey } from '../../src/engine/KeyEngine'
import { MOOD_PROFILES } from '../../src/engine/MoodProfiles'
import type { Song, SongSection } from '../../src/types/song'
import { createLine, createSection, createSong } from '../../src/utils/song'

const lyrics = [
  'Sempre caro mi fu quest’ermo colle,',
  'e questa siepe, che da tanta parte',
  'dell’ultimo orizzonte il guardo esclude.',
  'Ma sedendo e mirando, interminati',
]

function infinito(): Song {
  const song = createSong({ title: 'L’Infinito', author: 'Giacomo Leopardi' }, {
    format: 'manual', text: lyrics.join('\r\n'),
  })
  song.sections[0].lines = lyrics.map(createLine)
  return song
}

const standard: HarmonySettings = {
  mood: 'malinconico', genre: 'cantautorato', distribution: 'per-line',
}

function chordSymbols(section: SongSection): string[] {
  return section.lines.flatMap((line) => line.chords.map(({ symbol }) => symbol))
}

describe('HarmonyEngine', () => {
  it('returns repeatable alternatives with verified chords and the exact original source', () => {
    const song = infinito()
    const proposals = HarmonyEngine.generate(song, standard)
    expect(HarmonyEngine.generate(song, standard)).toEqual(proposals)
    expect(proposals).toHaveLength(3)
    expect(new Set(proposals.map(({ degrees }) => degrees.join(' '))).size).toBe(3)
    expect(new Set(proposals.map(({ song }) => song.metadata.key)).size).toBe(3)
    const [primary] = proposals
    expect(makeKey(primary.song.metadata.key)?.mode).toBe('minor')
    expect(primary.song.source).toBe(song.source)
    expect(primary.song.sections[0].lines.map(({ lyric }) => lyric)).toEqual(lyrics)
    expect(chordSymbols(primary.song.sections[0])).toEqual(primary.progression.slice(0, lyrics.length))
    expect(primary.progression.every((symbol) => getChordFingerings(symbol).length > 0)).toBe(true)
    expect(song.sections[0].lines.every(({ chords }) => !chords.length)).toBe(true)
  })

  it('combines mood and genre to change the harmony, tempo and meter', () => {
    const song = infinito()
    const [minor] = HarmonyEngine.generate(song, standard)
    const [bright] = HarmonyEngine.generate(song, { ...standard, mood: 'gioioso' })
    const [waltz] = HarmonyEngine.generate(song, { ...standard, genre: 'valzer' })
    const [rock] = HarmonyEngine.generate(song, { ...standard, genre: 'rock' })
    expect(makeKey(bright.song.metadata.key)?.mode).toBe('major')
    expect(bright.progression).not.toEqual(minor.progression)
    expect(bright.song.metadata.tempo).toBeGreaterThan(minor.song.metadata.tempo)
    expect(waltz.song.metadata).toMatchObject({ genre: 'valzer', timeSignature: '3/4' })
    expect(waltz.song.metadata.tempo).not.toBe(minor.song.metadata.tempo)
    expect(rock.degrees).not.toEqual(minor.degrees)
    expect(MOOD_PROFILES).toHaveLength(10)
    expect(GENRE_PROFILES).toHaveLength(9)
  })

  it('produces progressions in all supported manual keys and preserves enharmonic spelling', () => {
    const song = infinito()
    for (const { symbol } of keyCatalogue) {
      const results = HarmonyEngine.generate(song, { ...standard, key: symbol })
      expect(results).toHaveLength(3)
      expect(results.every(({ song }) => song.metadata.key === symbol)).toBe(true)
    }
    const results = HarmonyEngine.generate(song, { ...standard, key: 'Gbm' })
    expect(results.every(({ song }) => song.metadata.key === 'Gbm')).toBe(true)
    expect(() => HarmonyEngine.generate(song, { ...standard, key: 'XYZ' })).toThrow(/tonalità/u)
  })

  it('uses explicit line durations for chord timing and advances through a section', () => {
    const song = infinito()
    song.sections[0].lines[0].bars = 3
    song.sections[0].lines[1].kind = 'comment'
    const [bars] = HarmonyEngine.generate(song, { ...standard, genre: 'valzer', distribution: 'per-bar' })
    const barLines = bars.song.sections[0].lines
    expect(barLines[0].chords.map(({ beat }) => beat)).toEqual([0, 3, 6])
    expect(barLines[1].chords).toHaveLength(0)
    expect(barLines[2].chords[0].symbol).toBe(bars.progression[3])

    const [pairs] = HarmonyEngine.generate(song, { ...standard, distribution: 'two-per-line' })
    expect(pairs.song.sections[0].lines[0].chords.map(({ beat, offset }) => [beat, offset > 0]))
      .toEqual([[0, false], [6, true]])

    const [triples] = HarmonyEngine.generate(song, { ...standard, distribution: 'three-per-line' })
    const tripleLine = triples.song.sections[0].lines[0]
    expect(tripleLine.chords.map(({ beat }) => beat)).toEqual([0, 4, 8])
    expect(tripleLine.chords.map(({ offset }) => offset)).toEqual([0, 17, 29])

    const [quadruples] = HarmonyEngine.generate(song, { ...standard, distribution: 'four-per-line' })
    const quadrupleLine = quadruples.song.sections[0].lines[0]
    expect(quadrupleLine.chords.map(({ beat }) => beat)).toEqual([0, 3, 6, 9])
    expect(quadrupleLine.chords.map(({ offset }) => offset)).toEqual([0, 11, 23, 29])

    const [section] = HarmonyEngine.generate(song, { ...standard, distribution: 'per-section' })
    const sectionLines = section.song.sections[0].lines
    expect(chordSymbols(section.song.sections[0])).toEqual(section.progression)
    expect(sectionLines[0].chords.length).toBeGreaterThan(sectionLines[2].chords.length)

    const [manual] = HarmonyEngine.generate(song, { ...standard, distribution: 'manual' })
    expect(manual.song.sections).toBe(song.sections)
  })

  it('provides a contrasting chorus in the same key', () => {
    const song = infinito()
    const chorus = createSection('chorus', 'Ritornello')
    chorus.lines = lyrics.map(createLine)
    song.sections.push(chorus)
    const [proposal] = HarmonyEngine.generate(song, { ...standard, distribution: 'verse-chorus' })
    expect(proposal.chorusProgression).toBeDefined()
    expect(proposal.chorusProgression![0]).not.toBe(proposal.progression[0])
    expect(chordSymbols(proposal.song.sections[1])).toEqual(proposal.chorusProgression!.slice(0, lyrics.length))
  })

  it('preserves locks and editor settings while regenerating a section or the full song', () => {
    const input = infinito()
    input.sections.push({ ...createSection('verse', 'Strofa 2'), lines: lyrics.map(createLine) })
    const [{ song }] = HarmonyEngine.generate(input, { ...standard, key: 'Am', distribution: 'per-bar' })
    song.metadata.tempo = 91
    song.metadata.timeSignature = '3/4'
    const locked = { ...song.sections[0].lines[0].chords[0], symbol: 'Am7', locked: true }
    song.sections[0].lines[0].chords[0] = locked
    song.sections[0].lines[1].bars = 2
    const settings = { ...standard, distribution: 'per-bar', variation: song.generation!.variation + 1 } as const

    const sectionResult = HarmonyEngine.regenerateSection(song, song.sections[0].id, settings)
    expect(sectionResult.metadata).toBe(song.metadata)
    expect(sectionResult.source).toBe(song.source)
    expect(sectionResult.sections[1]).toBe(song.sections[1])
    expect(sectionResult.sections[0].lines[0].chords[0]).toBe(locked)
    expect(sectionResult.sections[0].lines[1].chords.map(({ beat }) => beat)).toEqual([0, 3])

    const wholeResult = HarmonyEngine.regenerate(song, settings)
    expect(wholeResult.metadata).toMatchObject({ key: 'Am', tempo: 91, timeSignature: '3/4' })
    expect(wholeResult.sections[0].lines[0].chords[0]).toBe(locked)
    expect(chordSymbols(wholeResult.sections[1])).not.toEqual(chordSymbols(song.sections[1]))
  })
})
