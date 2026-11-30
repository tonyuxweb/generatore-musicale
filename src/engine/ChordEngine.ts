import { getChordFingerings } from '../data/chordFingerings'
import {
  keyCatalogue, notePattern, pitchClass, pitchClassOf, scale, spellDegree, spellPitchClass,
} from './KeyEngine'
import type { MusicalKey, MusicalMode } from './KeyEngine'

type Triad = 'major' | 'minor' | 'diminished'
type Quality = Triad | 'augmented' | 'suspended' | 'dominant'
type HarmonicFunction = 'tonic' | 'predominant' | 'dominant' | 'chromatic' | 'unknown'

export interface ParsedChord {
  root: string
  rootPitch: number
  quality: string
  bass?: string
}

interface ChordAnalysis {
  symbol: string
  degree: string | null
  function: HarmonicFunction
}

interface ProgressionAnalysis {
  key: MusicalKey | null
  chords: ChordAnalysis[]
  resolutions: string[]
}

const chordPattern = new RegExp(`^[ \t]*(${notePattern})(.*?)(?:\\/[ \t]*(${notePattern}))?[ \t]*$`, 'u')
const qualityPattern = /^(?:[Mm]aj(?:or)?|[Mm]in(?:or)?|dim(?:inished)?|aug(?:mented)?|sus|add|omit|alt|no|[mMoøØΔ△∆+−°#♯b♭,()/-]|[0-9])*$/u
const degrees = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
const triads: Record<MusicalMode, readonly Triad[]> = {
  major: ['major', 'minor', 'minor', 'major', 'major', 'minor', 'diminished'],
  minor: ['minor', 'diminished', 'major', 'minor', 'minor', 'major', 'major'],
}
const suffix: Record<Triad, string> = { major: '', minor: 'm', diminished: 'dim' }

export function parseChord(symbol: string): ParsedChord | null {
  const match = chordPattern.exec(symbol)
  if (!match) return null

  const [, root, quality, bass] = match
  const rootPitch = pitchClassOf(root)
  const compactQuality = quality.replace(/[ \t]/gu, '')
  if (rootPitch === null || !qualityPattern.test(compactQuality) || /\/(?!\d)/u.test(compactQuality)) return null

  return { root, rootPitch, quality: quality.trim(), bass }
}

export function makeChord(key: MusicalKey, degree: number, quality?: string, alteration = 0): string {
  const root = spellDegree(key, degree, alteration)
  return root + (quality ?? suffix[triads[key.mode][degree - 1]])
}

export function guitarDifficulty(symbol: string) {
  return getChordFingerings(symbol)[0]?.difficulty
}

function family(quality: string): Quality {
  const compact = quality.replace(/[ \t]/gu, '')
  if (/^(?:dim|°|ø|Ø|o(?:\d|$)|m(?:7)?\(?[b♭]5)/u.test(compact)) return 'diminished'
  if (/^(?:aug|\+)/u.test(compact)) return 'augmented'
  if (/^(?:7)?sus/u.test(compact)) return 'suspended'
  if (/^(?:[Mm]in|m(?!aj)|[-−])/u.test(compact)) return 'minor'
  if (/^(?:7|9|11|13)(?:\D|$)/u.test(compact)) return 'dominant'
  return 'major'
}

function degreePitches(key: MusicalKey): number[] {
  return scale(key).map((note) => pitchClassOf(note)!)
}

function isDominant(chord: ParsedChord, key: MusicalKey, quality = family(chord.quality)): boolean {
  const interval = pitchClass(chord.rootPitch - key.pitchClass)
  return (interval === 7 && (quality === 'major' || quality === 'dominant')) ||
    (interval === 11 && quality === 'diminished')
}

export function recognizeKey(symbols: readonly string[]): MusicalKey | null {
  const chords = symbols.map(parseChord).filter((chord) => chord !== null)
  if (!chords.length) return null

  let best: MusicalKey | null = null
  let bestScore = Number.NEGATIVE_INFINITY
  for (const key of keyCatalogue) {
    const pitches = degreePitches(key)
    const expectedQualities = triads[key.mode]
    let score = 0
    chords.forEach((chord, index) => {
      const degree = pitches.indexOf(chord.rootPitch)
      const quality = family(chord.quality)
      const dominant = isDominant(chord, key, quality)
      const matchesTriad = degree >= 0 && (
        expectedQualities[degree] === quality ||
        (expectedQualities[degree] === 'major' && quality === 'dominant') ||
        (expectedQualities[degree] !== 'diminished' && quality === 'suspended')
      )
      score += matchesTriad || dominant ? 2 : degree >= 0 ? -1 : -2
      if (degree === 0 && matchesTriad) {
        score += index === 0 ? 2 : 0
        score += index === chords.length - 1 ? 2 : 0
        if (index > 0 && isDominant(chords[index - 1], key)) score += 4
      }
    })
    if (score > bestScore) {
      bestScore = score
      best = key
    }
  }
  return best
}

function chordDegree(chord: ParsedChord, key: MusicalKey) {
  const names = scale(key)
  const byPitch = names.findIndex((note) => pitchClassOf(note) === chord.rootPitch)
  if (byPitch !== -1) return { index: byPitch, alteration: 0 }

  const index = names.findIndex((note) => note[0] === chord.root[0])
  const alteration = pitchClass(chord.rootPitch - pitchClassOf(names[index])! + 6) - 6
  return { index, alteration }
}

function analyzeChord(symbol: string, key: MusicalKey | null): ChordAnalysis {
  const chord = parseChord(symbol)
  if (!chord || !key) return { symbol, degree: null, function: 'unknown' }

  const { index, alteration } = chordDegree(chord, key)
  const quality = family(chord.quality)
  const accidental = alteration < 0 ? 'b'.repeat(-alteration) : '#'.repeat(alteration)
  const isLowerCase = quality === 'minor' || quality === 'diminished'
  const roman = isLowerCase ? degrees[index].toLowerCase() : degrees[index]
  const ending = quality === 'diminished' ? '°' : quality === 'augmented' ? '+' : ''

  const harmonicFunction: HarmonicFunction = isDominant(chord, key, quality) ? 'dominant'
    : alteration !== 0 || quality === 'dominant' ? 'chromatic'
      : index === 1 || index === 3 ? 'predominant'
        : index === 4 || index === 6 ? 'dominant' : 'tonic'
  return { symbol, degree: `${accidental}${roman}${ending}`, function: harmonicFunction }
}

export function suggestResolutions(symbol: string, key: MusicalKey): string[] {
  const chord = parseChord(symbol)
  if (!chord) return []

  const quality = family(chord.quality)
  const tonic = makeChord(key, 1)
  const { index, alteration } = chordDegree(chord, key)

  if (isDominant(chord, key, quality)) return [tonic]
  if (quality === 'dominant') {
    const targetPitch = pitchClass(chord.rootPitch + 5)
    const target = degreePitches(key).indexOf(targetPitch)
    return [target < 0 ? spellPitchClass(targetPitch, key) : makeChord(key, target + 1)]
  }
  if (quality === 'suspended' && alteration === 0) return [makeChord(key, index + 1)]
  if (alteration === 0 && (index === 1 || index === 3)) return [makeChord(key, 5, '7'), makeChord(key, 5, '')]
  return index === 0 && alteration === 0 ? [makeChord(key, 4), makeChord(key, 5, '7')] : [tonic]
}

export function analyzeProgression(symbols: readonly string[], key = recognizeKey(symbols)): ProgressionAnalysis {
  const chords = symbols.map((symbol) => analyzeChord(symbol, key))
  const lastChord = chords.reduce((last, chord) => chord.degree ? chord.symbol : last, '')
  return {
    key,
    chords,
    resolutions: key && lastChord ? suggestResolutions(lastChord, key) : [],
  }
}
