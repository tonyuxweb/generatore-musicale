import { getChordFingerings } from './chordFingerings'

const roots = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const coreQualities = ['', 'm', '7', 'm7']
const commonOpenChordRoots = ['A', 'C', 'D', 'E', 'F', 'G']
const openChordQualities = ['maj7', 'sus2', 'sus4', 'add9']

const symbols = [
  ...roots.flatMap((root) => coreQualities.map((quality) => `${root}${quality}`)),
  ...commonOpenChordRoots.flatMap((root) => openChordQualities.map((quality) => `${root}${quality}`)),
]

export const GUITAR_CHORD_CATALOG = [...new Set(symbols)].flatMap((symbol) => {
  const difficulty = getChordFingerings(symbol)[0]?.difficulty
  return difficulty === 'facile' || difficulty === 'media'
    ? [{ symbol, difficulty }]
    : []
})
