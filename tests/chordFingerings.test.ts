import { describe, expect, it } from 'vitest'
import { getChordFingerings, getSimplifiedChord } from '../src/data/chordFingerings'

const roots = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const formulas = [
  ['', [0, 4, 7]],
  ['m', [0, 3, 7]],
  ['dim', [0, 3, 6]],
  ['aug', [0, 4, 8]],
  ['maj7', [0, 4, 7, 11]],
  ['m7', [0, 3, 7, 10]],
  ['7', [0, 4, 7, 10]],
  ['sus2', [0, 2, 7]],
  ['sus4', [0, 5, 7]],
  ['add9', [0, 2, 4, 7]],
] as const
const guitarTuning = [40, 45, 50, 55, 59, 64]

describe('Diteggiature per chitarra', () => {
  it('offre forme con tutte le note richieste nelle dodici toniche cromatiche', () => {
    for (const [root, letter] of roots.entries()) {
      for (const [suffix, notes] of formulas) {
        const chord = letter + suffix
        const shapes = getChordFingerings(chord)
        expect(shapes.length, chord).toBeGreaterThan(0)
        for (const shape of shapes) {
          const actual = shape.frets.flatMap((fret, index) => fret === null ? [] : [(guitarTuning[index] + fret) % 12])
          expect(new Set(actual), chord).toEqual(new Set(notes.map((note) => (root + note) % 12)))
          shape.frets.forEach((fret, index) => {
            if (fret === null || fret === 0) expect(shape.fingers[index], chord).toBeNull()
            else expect(shape.fingers[index], chord).toBeGreaterThan(0)
          })
        }
      }
    }
  })

  it('verifica il basso reale dei rivolti, propone semplificazioni e conserva le grafie enharmoniche', () => {
    const inversions = [['D/F♯', 6], ['E/G#', 8], ['Bm/F#', 6]] as const
    for (const [chord, bass] of inversions) {
      const shape = getChordFingerings(chord)[0]
      const played = shape.frets.flatMap((fret, index) => fret === null ? [] : [guitarTuning[index] + fret])
      expect(Math.min(...played) % 12, chord).toBe(bass)
    }
    expect(getChordFingerings('B♭m7')).toEqual(getChordFingerings('A#m7'))
    expect(getSimplifiedChord('Cmaj7')).toBe('C')
    expect(getSimplifiedChord('Am/G')).toBe('Am')
    expect(getChordFingerings('accordo sconosciuto')).toEqual([])
  })
})
