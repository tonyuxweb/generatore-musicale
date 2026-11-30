import { parseChord } from './ChordEngine'
import { makeKey, pitchClass, pitchClassOf, spellPitchClass, transposeKey } from './KeyEngine'
import type { MusicalKey } from './KeyEngine'
import type { Song } from '../types/song'

export function transposeChord(symbol: string, semitones: number, targetKey?: MusicalKey): string {
  if (!Number.isInteger(semitones) || pitchClass(semitones) === 0) return symbol

  const chord = parseChord(symbol)
  if (!chord) return symbol

  const rootStart = symbol.indexOf(chord.root)
  const rightOfRoot = rootStart + chord.root.length
  const nextRoot = spellPitchClass(chord.rootPitch + semitones, targetKey, /[b♭𝄫]/u.test(chord.root))
  const bassPitch = chord.bass ? pitchClassOf(chord.bass) : null

  if (chord.bass && bassPitch !== null) {
    const bassStart = symbol.lastIndexOf(chord.bass)
    const nextBass = spellPitchClass(bassPitch + semitones, targetKey, /[b♭𝄫]/u.test(chord.bass))
    return symbol.slice(0, rootStart) + nextRoot + symbol.slice(rightOfRoot, bassStart) +
      nextBass + symbol.slice(bassStart + chord.bass.length)
  }
  return symbol.slice(0, rootStart) + nextRoot + symbol.slice(rightOfRoot)
}

export function transposeSong(song: Song, semitones: number): Song {
  if (!Number.isInteger(semitones) || pitchClass(semitones) === 0) return song

  const key = transposeKey(song.metadata.key, semitones)
  const targetKey = makeKey(key) ?? undefined
  return {
    ...song,
    metadata: { ...song.metadata, key },
    sections: song.sections.map((section) => ({
      ...section,
      lines: section.lines.map((line) => ({
        ...line,
        chords: line.chords.map((chord) => ({
          ...chord,
          symbol: transposeChord(chord.symbol, semitones, targetKey),
        })),
      })),
    })),
  }
}
