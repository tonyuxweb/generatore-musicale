type Fret = number | null
type Strings = readonly [Fret, Fret, Fret, Fret, Fret, Fret]
type Difficulty = 'facile' | 'media' | 'avanzata'

export interface GuitarFingering {
  frets: Strings
  fingers: Strings
  barre?: { fret: number; fromString: number; toString: number }
  difficulty: Difficulty
}

const tuning = [40, 45, 50, 55, 59, 64] // Mi La Re Sol Si Mi, dalla corda più grave.
const pitches: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const intervals = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  '7': [0, 4, 7, 10],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  add9: [0, 2, 4, 7],
}
type Quality = keyof typeof intervals

const aliases: Readonly<Record<string, Quality>> = {
  major: '', M: '', maj: '', min: 'm', '-': 'm', minor: 'm',
  '°': 'dim', o: 'dim', 'm(b5)': 'dim', '+': 'aug', '+5': 'aug',
  M7: 'maj7', 'Δ7': 'maj7', '△7': 'maj7', min7: 'm7', '-7': 'm7', sus: 'sus4',
}

const pitchClass = (pitch: number) => ((pitch % 12) + 12) % 12

function notePitch(note: string): number {
  const accidentals = note.slice(1)
  return pitchClass(pitches[note[0]] + (accidentals.startsWith('b') ? -accidentals.length : accidentals.length))
}

function readSymbol(symbol: string) {
  const normalized = symbol.trim().replaceAll('♯', '#').replaceAll('♭', 'b')
    .replaceAll('𝄪', '##').replaceAll('𝄫', 'bb')
  const match = /^([A-G](?:#{1,2}|b{1,2})?)(.*?)(?:\/([A-G](?:#{1,2}|b{1,2})?))?$/.exec(normalized)
  if (!match) return
  const [, rootName, suffix, bassName] = match
  const token = suffix.trim()
  const quality = (Object.hasOwn(aliases, token) ? aliases[token] : token) as Quality
  if (!Object.hasOwn(intervals, quality)) return
  return { root: notePitch(rootName), rootName, quality, bass: bassName ? notePitch(bassName) : undefined }
}

type OpenFingering = [symbol: string, frets: Strings, fingers: Strings, barre?: GuitarFingering['barre']]

// Posizioni aperte e rivolti comuni. Ogni forma è controllata con l'accordatura standard.
const openFingerings: OpenFingering[] = [
  ['C', [null, 3, 2, 0, 1, 0], [null, 3, 2, null, 1, null]],
  ['Cmaj7', [null, 3, 2, 0, 0, 0], [null, 3, 2, null, null, null]],
  ['C7', [null, 3, 2, 3, 1, 0], [null, 3, 2, 4, 1, null]],
  ['Cadd9', [null, 3, 2, 0, 3, 3], [null, 2, 1, null, 3, 4]],
  ['D', [null, null, 0, 2, 3, 2], [null, null, null, 1, 3, 2]],
  ['Dm', [null, null, 0, 2, 3, 1], [null, null, null, 2, 3, 1]],
  ['Dmaj7', [null, null, 0, 2, 2, 2], [null, null, null, 1, 1, 1], { fret: 2, fromString: 3, toString: 5 }],
  ['D7', [null, null, 0, 2, 1, 2], [null, null, null, 2, 1, 3]],
  ['Dm7', [null, null, 0, 2, 1, 1], [null, null, null, 2, 1, 1], { fret: 1, fromString: 4, toString: 5 }],
  ['Dsus2', [null, null, 0, 2, 3, 0], [null, null, null, 1, 3, null]],
  ['Dsus4', [null, null, 0, 2, 3, 3], [null, null, null, 1, 3, 4]],
  ['Dadd9', [null, null, 0, 2, 5, 2], [null, null, null, 1, 4, 1], { fret: 2, fromString: 3, toString: 5 }],
  ['E', [0, 2, 2, 1, 0, 0], [null, 2, 3, 1, null, null]],
  ['Em', [0, 2, 2, 0, 0, 0], [null, 2, 3, null, null, null]],
  ['Eadd9', [0, 2, 4, 1, 0, 0], [null, 2, 4, 1, null, null]],
  ['Em7', [0, 2, 2, 0, 3, 0], [null, 2, 3, null, 4, null]],
  ['F', [null, null, 3, 2, 1, 1], [null, null, 3, 2, 1, 1], { fret: 1, fromString: 4, toString: 5 }],
  ['Fmaj7', [null, null, 3, 2, 1, 0], [null, null, 3, 2, 1, null]],
  ['G', [3, 2, 0, 0, 0, 3], [2, 1, null, null, null, 3]],
  ['G', [3, 2, 0, 0, 3, 3], [2, 1, null, null, 3, 4]],
  ['G7', [3, 2, 0, 0, 0, 1], [3, 2, null, null, null, 1]],
  ['Gmaj7', [3, 2, 0, 0, 0, 2], [3, 1, null, null, null, 2]],
  ['Gsus2', [3, 0, 0, 0, 3, 3], [2, null, null, null, 3, 4]],
  ['Gsus4', [3, 3, 0, 0, 1, 3], [2, 3, null, null, 1, 4]],
  ['Gadd9', [3, 0, 0, 2, 0, 3], [2, null, null, 1, null, 3]],
  ['A', [null, 0, 2, 2, 2, 0], [null, null, 1, 2, 3, null]],
  ['Am', [null, 0, 2, 2, 1, 0], [null, null, 2, 3, 1, null]],
  ['Am7', [null, 0, 2, 0, 1, 0], [null, null, 2, null, 1, null]],
  ['Adim', [null, 0, 1, 2, 1, null], [null, null, 1, 3, 2, null]],
  ['Aaug', [null, 0, 3, 2, 2, null], [null, null, 3, 1, 2, null]],
  ['B7', [null, 2, 1, 2, 0, 2], [null, 2, 1, 3, null, 4]],
  ['C/E', [0, 3, 2, 0, 1, 0], [null, 3, 2, null, 1, null]],
  ['C/G', [3, 3, 2, 0, 1, 0], [3, 4, 2, null, 1, null]],
  ['D/A', [null, 0, 0, 2, 3, 2], [null, null, null, 1, 3, 2]],
  ['D/F#', [2, null, 0, 2, 3, 2], [2, null, null, 1, 4, 3]],
  ['Dm/F', [null, null, 3, 2, 3, 1], [null, null, 3, 2, 4, 1]],
  ['F/C', [null, 3, 3, 2, 1, 1], [null, 3, 4, 2, 1, 1], { fret: 1, fromString: 4, toString: 5 }],
  ['G/B', [null, 2, 0, 0, 3, 3], [null, 1, null, null, 3, 4]],
  ['G/D', [null, null, 0, 0, 0, 3], [null, null, null, null, null, 3]],
  ['G/F#', [2, null, 0, 0, 0, 3], [1, null, null, null, null, 3]],
  ['A/C#', [null, 4, 2, 2, 2, 0], [null, 3, 1, 1, 1, null], { fret: 2, fromString: 2, toString: 4 }],
  ['A/E', [0, 0, 2, 2, 2, 0], [null, null, 1, 2, 3, null]],
  ['Am/G', [3, 0, 2, 2, 1, 0], [4, null, 2, 3, 1, null]],
]

type MovableFingering = [quality: Quality, rootString: 0 | 1, frets: Strings, fingers: Strings, barre: boolean]
const movableFingerings: MovableFingering[] = [
  ['', 0, [0, 2, 2, 1, 0, 0], [1, 3, 4, 2, 1, 1], true],
  ['m', 0, [0, 2, 2, 0, 0, 0], [1, 3, 4, 1, 1, 1], true],
  ['7', 0, [0, 2, 0, 1, 0, 0], [1, 3, 1, 2, 1, 1], true],
  ['maj7', 0, [0, 2, 1, 1, 0, 0], [1, 4, 2, 3, 1, 1], true],
  ['m7', 0, [0, 2, 0, 0, 0, 0], [1, 3, 1, 1, 1, 1], true],
  ['sus4', 0, [0, 2, 2, 2, 0, 0], [1, 2, 3, 4, 1, 1], true],
  ['', 1, [null, 0, 2, 2, 2, 0], [null, 1, 2, 3, 4, 1], true],
  ['m', 1, [null, 0, 2, 2, 1, 0], [null, 1, 3, 4, 2, 1], true],
  ['7', 1, [null, 0, 2, 0, 2, 0], [null, 1, 3, 1, 4, 1], true],
  ['maj7', 1, [null, 0, 2, 1, 2, 0], [null, 1, 3, 2, 4, 1], true],
  ['m7', 1, [null, 0, 2, 0, 1, 0], [null, 1, 3, 1, 2, 1], true],
  ['sus2', 1, [null, 0, 2, 2, 0, 0], [null, 1, 3, 4, 1, 1], true],
  ['sus4', 1, [null, 0, 2, 2, 3, 0], [null, 1, 2, 3, 4, 1], true],
  ['add9', 1, [null, 0, 2, 4, 2, 0], [null, 1, 2, 4, 3, 1], true],
  ['dim', 1, [null, 0, 1, 2, 1, null], [null, 1, 2, 4, 3, null], false],
  ['aug', 1, [null, 0, 3, 2, 2, null], [null, 1, 4, 2, 3, null], false],
]

type Inversion = [quality: '' | 'm', interval: number, frets: Strings, fingers: Strings, barre?: GuitarFingering['barre']]
// Primi e secondi rivolti mobili, derivati dalle posizioni di La maggiore e minore.
const movableInversions: Inversion[] = [
  ['', 4, [null, 4, 2, 2, 2, null], [null, 3, 1, 1, 1, null], { fret: 2, fromString: 2, toString: 4 }],
  ['', 7, [0, null, 2, 2, 2, null], [1, null, 3, 3, 3, null], { fret: 2, fromString: 2, toString: 4 }],
  ['m', 3, [null, 3, 2, 2, 1, null], [null, 4, 2, 3, 1, null]],
  ['m', 7, [0, null, 2, 2, 1, null], [1, null, 3, 4, 2, null]],
]

function moveFingering(frets: Strings, fingers: Strings, position: number, barre?: GuitarFingering['barre']) {
  const shifted = frets.map((fret) => (fret === null ? null : fret + position)) as unknown as Strings
  return {
    frets: shifted,
    fingers: fingers.map((finger, index) => (shifted[index] === 0 ? null : finger)) as unknown as Strings,
    barre: barre && barre.fret + position > 0 ? { ...barre, fret: barre.fret + position } : undefined,
  }
}

function verifies(frets: Strings, root: number, quality: Quality, bass?: number) {
  const midi = frets.flatMap((fret, string) => (fret === null ? [] : [tuning[string] + fret]))
  if (!midi.length || (bass !== undefined && pitchClass(Math.min(...midi)) !== bass)) return false
  const expected = new Set(intervals[quality].map((interval) => pitchClass(root + interval)))
  if (bass !== undefined) expected.add(bass)
  const actual = new Set(midi.map(pitchClass))
  return expected.size === actual.size && [...expected].every((pitch) => actual.has(pitch))
}

export function getChordFingerings(symbol: string): GuitarFingering[] {
  const target = readSymbol(symbol)
  if (!target) return []
  const { root, quality, bass } = target
  const bassPitch = typeof bass === 'number' ? bass : undefined
  const matches: GuitarFingering[] = []
  const add = (shape: GuitarFingering) => {
    if (verifies(shape.frets, root, quality, bassPitch)
      && !matches.some(({ frets }) => frets.join(',') === shape.frets.join(','))) matches.push(shape)
  }

  for (const [name, frets, fingers, barre] of openFingerings) {
    const entry = readSymbol(name)
    if (entry?.root === root && entry.quality === quality
      && (typeof entry.bass === 'number' ? entry.bass : root) === (bassPitch ?? root)) {
      add({ frets, fingers, barre, difficulty: barre ? 'media' : 'facile' })
    }
  }

  if (bassPitch === undefined || bassPitch === root) {
    for (const [templateQuality, rootString, frets, fingers, canBarre] of movableFingerings) {
      if (templateQuality !== quality) continue
      const position = pitchClass(root - tuning[rootString])
      const barre = canBarre ? { fret: 0, fromString: rootString, toString: 5 } : undefined
      const difficulty = position === 0 ? 'facile' : quality === 'add9' || position >= 9 ? 'avanzata' : 'media'
      add({ ...moveFingering(frets, fingers, position, barre), difficulty })
    }
  } else {
    for (const [templateQuality, interval, frets, fingers, barre] of movableInversions) {
      if (templateQuality !== quality || pitchClass(root + interval) !== bassPitch) continue
      const position = pitchClass(root - pitches.A)
      add({ ...moveFingering(frets, fingers, position, barre), difficulty: position >= 9 ? 'avanzata' : 'media' })
    }
  }

  const difficultyRank = { facile: 0, media: 1, avanzata: 2 }
  return matches.sort((a, b) => difficultyRank[a.difficulty] - difficultyRank[b.difficulty])
}

export function getSimplifiedChord(symbol: string): string | undefined {
  const chord = readSymbol(symbol)
  if (!chord) return
  const { rootName, quality, bass } = chord
  const simplified = quality === 'm7' ? 'm'
    : quality === 'maj7' || quality === 'add9' || quality === 'sus2' || quality === 'sus4' || quality === '7' ? ''
      : quality
  if (simplified !== quality || typeof bass === 'number') return rootName + simplified
}
