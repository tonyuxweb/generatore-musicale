import { describe, expect, it } from 'vitest'
import {
  analyzeProgression, guitarDifficulty, makeChord, parseChord, recognizeKey, suggestResolutions,
} from '../../src/engine/ChordEngine'
import { keyCatalogue, makeKey, pitchClassOf, scale, spellDegree } from '../../src/engine/KeyEngine'
import { transposeChord, transposeSong } from '../../src/engine/TranspositionEngine'
import { createId, createLine, createSong } from '../../src/utils/song'

describe('tonalità e accordi', () => {
  it('supporta le dodici tonalità di ciascun modo e scrive le scale diatoniche per grado', () => {
    expect(keyCatalogue).toHaveLength(24)
    for (const mode of ['major', 'minor']) {
      const keys = keyCatalogue.filter((key) => key.mode === mode)
      expect(new Set(keys.map((key) => key.pitchClass)).size).toBe(12)
      for (const key of keys) {
        expect(makeKey(key.symbol)).toEqual(key)
        expect(new Set(scale(key).map((note) => note[0])).size).toBe(7)
        expect(new Set(scale(key).map(pitchClassOf)).size).toBe(7)
      }
    }
    expect(scale(makeKey('F')!)).toEqual(['F', 'G', 'A', 'Bb', 'C', 'D', 'E'])
    expect(scale(makeKey('F♯')!)).toEqual(['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#'])
    expect(spellDegree(makeKey('G# minor')!, 7, 1)).toBe('F##')
    expect(pitchClassOf('F𝄪')).toBe(7)
    expect(makeKey('NC')).toBeNull()
  })

  it('costruisce triadi e dominanti e valuta la migliore diteggiatura documentata', () => {
    const key = makeKey('Dm')!
    expect(makeChord(key, 2)).toBe('Edim')
    expect(makeChord(key, 5)).toBe('Am')
    expect(makeChord(key, 5, '7')).toBe('A7')
    expect(makeChord(key, 7, 'dim', 1)).toBe('C#dim')
    expect(guitarDifficulty('Am')).toBe('facile')
    expect(guitarDifficulty('N.C.')).toBeUndefined()
  })

  it('riconosce il modo, analizza i gradi e propone risoluzioni funzionali', () => {
    expect(recognizeKey(['Am', 'F', 'C', 'G'])?.symbol).toBe('Am')
    expect(recognizeKey(['Dm', 'G7', 'Cmaj7'])?.symbol).toBe('C')
    expect(recognizeKey(['Dm', 'E7', 'Am'])?.symbol).toBe('Am')
    expect(recognizeKey(['N.C.', 'testo'])).toBeNull()

    const analysis = analyzeProgression(['Bdim', 'E7', 'N.C.'], makeKey('Am'))
    expect(analysis.chords).toEqual([
      { symbol: 'Bdim', degree: 'ii°', function: 'predominant' },
      { symbol: 'E7', degree: 'V', function: 'dominant' },
      { symbol: 'N.C.', degree: null, function: 'unknown' },
    ])
    expect(analysis.resolutions).toEqual(['Am'])
    expect(suggestResolutions('F#dim', makeKey('G')!)).toEqual(['G'])
    expect(suggestResolutions('D7', makeKey('C')!)).toEqual(['G'])
    expect(suggestResolutions('Dsus2', makeKey('C')!)).toEqual(['Dm'])
  })
})

describe('trasposizione', () => {
  it('sposta fondamentale e basso con qualità, punteggiatura e spazi conservati', () => {
    const extended = '  B♭maj7(#11) / D  '
    expect(parseChord(extended)).toMatchObject({ root: 'B♭', bass: 'D', quality: 'maj7(#11)' })
    expect(transposeChord(extended, 2, makeKey('C')!)).toBe('  Cmaj7(#11) / E  ')
    expect(transposeChord('F♯m7/C♯', -1)).toBe('Fm7/C')
    expect(transposeChord('C6/9/G', 2)).toBe('D6/9/A')
    expect(transposeChord('CmMaj7/G', 2)).toBe('DmMaj7/A')
    expect(transposeChord('C°7', -2)).toBe('A#°7')
    expect(transposeChord('N.C.', 4)).toBe('N.C.')
    expect(transposeChord('Coda', 4)).toBe('Coda')
    expect(transposeChord(extended, 12)).toBe(extended)
  })

  it('traspone il canzoniere senza alterare versi, battute, blocchi o sorgente', () => {
    const lyrics = [
      'Sempre caro mi fu quest’ermo colle,',
      'e questa siepe, che da tanta parte',
      'dell’ultimo orizzonte il guardo esclude.',
      'Ma sedendo e mirando, interminati',
    ]
    const source = { format: 'manual' as const, text: lyrics.join('\n') }
    const song = createSong({ title: 'L’Infinito', key: 'Am', tempo: 76 }, source)
    song.sections[0].lines = lyrics.map((lyric, index) => ({
      ...createLine(lyric),
      bars: 2,
      chords: [{
        id: createId(), symbol: ['Am', 'F', 'C', 'G'][index], offset: 0, beat: 0, locked: index === 0,
      }],
    }))

    const transposed = transposeSong(song, 2)
    expect(transposed.metadata.key).toBe('Bm')
    expect(transposed.sections[0].lines.map(({ chords }) => chords[0].symbol)).toEqual(['Bm', 'G', 'D', 'A'])
    expect(transposed.sections[0].lines[0]).toMatchObject({
      lyric: lyrics[0], bars: 2, chords: [{ ...song.sections[0].lines[0].chords[0], symbol: 'Bm' }],
    })
    expect(transposed.source).toBe(source)
    expect(song.metadata.key).toBe('Am')
    expect(transposeSong(transposed, -2)).toEqual(song)
  })
})
