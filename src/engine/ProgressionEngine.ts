import { progressions } from '../data/progressions'
import type { ChordColor, ProgressionStyle, ProgressionTemplate } from '../data/progressions'
import { guitarDifficulty } from './ChordEngine'
import type { GenreProfile } from './GenreProfiles'
import { pitchClassOf, scale, spellDegree } from './KeyEngine'
import type { MusicalKey } from './KeyEngine'
import type { MoodProfile } from './MoodProfiles'

const colorIntervals: Record<ChordColor, readonly number[]> = {
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  add9: [0, 2, 4, 7],
  '7': [0, 4, 7, 10],
}

const guitarEffort = { facile: 0, media: 1, avanzata: 2 }

export interface RankedProgression {
  key: MusicalKey
  template: ProgressionTemplate
  chords: string[]
  score: number
  difficulty: keyof typeof guitarEffort
}

function matchStyles(styles: readonly ProgressionStyle[], preferences: readonly ProgressionStyle[]): number {
  return preferences.reduce((score, preference, index) => score + (styles.includes(preference) ? 3 - index : 0), 0)
}

function spellProgression(
  template: ProgressionTemplate,
  key: MusicalKey,
  mood: MoodProfile,
  genre: GenreProfile,
): string[] {
  const colors = mood.colors.filter((color) => genre.colors.includes(color))
  const scalePitches = new Set(scale(key).map(pitchClassOf))
  const first = template.steps[0]
  let suspended = false

  return template.steps.map((step, index) => {
    const root = spellDegree(key, step.degree, step.alteration)
    const tonicReturn = index === template.steps.length - 1 && first.degree === 1 && step.degree === 1
    if (step.quality === 'aug' || step.quality === 'dim' || tonicReturn) return root + step.quality

    const rootPitch = pitchClassOf(root)
    if (rootPitch === null) return root + step.quality

    for (const color of colors) {
      const suspends = color === 'sus2' || color === 'sus4'
      if (suspends && (suspended || step.function === 'dominante')) continue
      if (!suspends && (color === 'm7') !== (step.quality === 'm')) continue
      if (step.function === 'dominante' && color !== '7' && color !== 'm7') continue
      if (color === '7' && step.function !== 'dominante') continue

      const altersLeadingTone = color === '7' && key.mode === 'minor' && step.degree === 5
      const leadingTone = (key.pitchClass + 11) % 12
      if (colorIntervals[color].every((interval) => {
        const note = (rootPitch + interval) % 12
        return scalePitches.has(note) || (altersLeadingTone && note === leadingTone)
      })) {
        suspended ||= suspends
        return root + color
      }
    }
    return root + step.quality
  })
}

function rank(keys: readonly MusicalKey[], mood: MoodProfile, genre: GenreProfile): RankedProgression[] {
  const effortByChord = new Map<string, number>()
  function effort(chord: string): number {
    const cached = effortByChord.get(chord)
    if (cached !== undefined) return cached
    const difficulty = guitarDifficulty(chord)
    const value = difficulty ? guitarEffort[difficulty] : 3
    effortByChord.set(chord, value)
    return value
  }

  const candidates = keys.flatMap((key) => progressions
    .filter((template) => template.mode === key.mode)
    .map((template): RankedProgression => {
      const chords = spellProgression(template, key, mood, genre)
      const efforts = chords.map(effort)
      const averageEffort = efforts.reduce((total, current) => total + current, 0) / efforts.length
      const score = (key.mode === mood.mode ? 39 : 0)
        + matchStyles(template.styles, mood.styles) * 4
        + matchStyles(template.styles, genre.styles) * 3
        - Math.abs(genre.difficulty - template.difficulty) * 2
        - averageEffort * (genre.difficulty === 1 ? 11 : 7)
        + (mood.intensity >= 4 && template.styles.includes('crescita') ? 3 : 0)
      const difficulty = averageEffort >= 1.35 || template.difficulty === 3 ? 'avanzata'
        : averageEffort >= 0.45 || template.difficulty === 2 ? 'media' : 'facile'
      return { key, template, chords, score, difficulty }
    }))

  return candidates.sort((first, second) => second.score - first.score)
}

export const ProgressionEngine = { rank }
