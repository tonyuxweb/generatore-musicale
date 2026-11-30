export type MusicalMode = 'major' | 'minor'

export interface MusicalKey {
  symbol: string
  tonic: string
  mode: MusicalMode
  pitchClass: number
}

const naturalPitches = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as const
type NoteLetter = keyof typeof naturalPitches

const noteLetters = Object.keys(naturalPitches) as NoteLetter[]
const sharpNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
const flatNames = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const
const intervals: Record<MusicalMode, readonly number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
}

export const notePattern = String.raw`[A-G](?:#+|b+|♯+|♭+|𝄪|𝄫)?`
const noteExpression = new RegExp(`^${notePattern}$`, 'u')
const keyExpression = new RegExp(`^(${notePattern})(?:\\s*(m|min|minor|M|maj|major))?$`, 'u')

export function pitchClass(value: number): number {
  return ((value % 12) + 12) % 12
}

function normalizeAccidentals(text: string): string {
  return text.replaceAll('♯', '#').replaceAll('♭', 'b').replaceAll('𝄪', '##').replaceAll('𝄫', 'bb')
}

export function pitchClassOf(symbol: string): number | null {
  if (!noteExpression.test(symbol)) return null
  const [letter, ...accidentals] = normalizeAccidentals(symbol)
  const alteration = accidentals[0] === 'b' ? -accidentals.length : accidentals.length
  return pitchClass(naturalPitches[letter as NoteLetter] + alteration)
}

export function makeKey(symbol: string): MusicalKey | null {
  const trimmed = symbol.trim()
  const match = keyExpression.exec(trimmed.slice(0, 1).toUpperCase() + trimmed.slice(1))
  if (!match) return null

  const [, note, quality] = match
  const tonic = normalizeAccidentals(note)
  if (tonic.length > 3) return null
  const rootPitch = pitchClassOf(tonic)
  if (rootPitch === null) return null

  const mode = quality === 'm' || quality === 'min' || quality === 'minor' ? 'minor' : 'major'
  return { symbol: tonic + (mode === 'minor' ? 'm' : ''), tonic, mode, pitchClass: rootPitch }
}

const majorTonics = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const minorTonics = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']

export const keyCatalogue: readonly MusicalKey[] = [
  ...majorTonics.map((tonic, pitchClass) => ({ symbol: tonic, tonic, mode: 'major' as const, pitchClass })),
  ...minorTonics.map((tonic, pitchClass) => ({ symbol: `${tonic}m`, tonic, mode: 'minor' as const, pitchClass })),
]

export function spellDegree(key: MusicalKey, degree: number, alteration = 0): string {
  if (!Number.isInteger(degree) || degree < 1 || degree > 7 || !Number.isInteger(alteration)) {
    throw new RangeError('Il grado deve essere un intero tra 1 e 7 e l’alterazione deve essere intera.')
  }

  const tonicLetter = noteLetters.indexOf(key.tonic[0] as NoteLetter)
  const letter = noteLetters[(tonicLetter + degree - 1) % noteLetters.length]
  const target = key.pitchClass + intervals[key.mode][degree - 1] + alteration
  const accidental = pitchClass(target - naturalPitches[letter] + 6) - 6
  return letter + (accidental < 0 ? 'b'.repeat(-accidental) : '#'.repeat(accidental))
}

export function scale(key: MusicalKey): string[] {
  return intervals[key.mode].map((_, index) => spellDegree(key, index + 1))
}

export function spellPitchClass(value: number, key?: MusicalKey, preferFlats = false): string {
  const pitch = pitchClass(value)
  if (key) {
    const names = scale(key)
    const diatonicNote = names.find((symbol) => pitchClassOf(symbol) === pitch)
    if (diatonicNote) return diatonicNote
    if (names.some((note) => note.includes('b'))) return flatNames[pitch]
    if (names.some((note) => note.includes('#'))) return sharpNames[pitch]
  }

  return (preferFlats ? flatNames : sharpNames)[pitch]
}

export function transposeKey(symbol: string, semitones: number): string {
  const key = makeKey(symbol)
  if (!key || !Number.isInteger(semitones) || pitchClass(semitones) === 0) return symbol

  const nextPitch = pitchClass(key.pitchClass + semitones)
  return keyCatalogue.find((entry) => entry.mode === key.mode && entry.pitchClass === nextPitch)?.symbol ?? symbol
}
