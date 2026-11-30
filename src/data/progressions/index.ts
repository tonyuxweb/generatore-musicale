import type { MusicalKey } from '../../engine/KeyEngine'

export type ProgressionStyle =
  | 'morbida' | 'luminosa' | 'sospesa' | 'tensione' | 'discendente'
  | 'crescita' | 'circolare' | 'incisiva'

export type ChordColor = 'maj7' | 'm7' | 'sus2' | 'sus4' | 'add9' | '7'
type BaseQuality = '' | 'm' | 'dim' | 'aug'
type HarmonicFunction = 'tonica' | 'predominante' | 'dominante'

interface HarmonicStep {
  degree: number
  symbol: string
  quality: BaseQuality
  function: HarmonicFunction
  alteration?: number
}

const degrees = {
  I: { degree: 1, symbol: 'I', quality: '', function: 'tonica' },
  ii: { degree: 2, symbol: 'ii', quality: 'm', function: 'predominante' },
  iii: { degree: 3, symbol: 'iii', quality: 'm', function: 'tonica' },
  IV: { degree: 4, symbol: 'IV', quality: '', function: 'predominante' },
  V: { degree: 5, symbol: 'V', quality: '', function: 'dominante' },
  vi: { degree: 6, symbol: 'vi', quality: 'm', function: 'tonica' },
  i: { degree: 1, symbol: 'i', quality: 'm', function: 'tonica' },
  III: { degree: 3, symbol: 'III', quality: '', function: 'tonica' },
  iv: { degree: 4, symbol: 'iv', quality: 'm', function: 'predominante' },
  v: { degree: 5, symbol: 'v', quality: 'm', function: 'dominante' },
  VI: { degree: 6, symbol: 'VI', quality: '', function: 'tonica' },
  VII: { degree: 7, symbol: 'VII', quality: '', function: 'predominante' },
  leading: { degree: 7, symbol: 'vii°', quality: 'dim', function: 'dominante', alteration: 1 },
  augmentedV: { degree: 5, symbol: 'V+', quality: 'aug', function: 'dominante' },
} as const satisfies Record<string, HarmonicStep>

export interface ProgressionTemplate {
  id: string
  mode: MusicalKey['mode']
  label: string
  styles: readonly ProgressionStyle[]
  difficulty: 1 | 2 | 3
  bars: number
  steps: readonly HarmonicStep[]
}

function progression(
  id: string,
  mode: ProgressionTemplate['mode'],
  label: string,
  styles: ProgressionTemplate['styles'],
  difficulty: ProgressionTemplate['difficulty'],
  sequence: (keyof typeof degrees)[],
): ProgressionTemplate {
  return { id, mode, label, styles, difficulty, bars: sequence.length, steps: sequence.map((step) => degrees[step]) }
}

export const progressions: readonly ProgressionTemplate[] = [
  progression('maggiore-pop', 'major', 'Giro pop', ['luminosa', 'incisiva', 'circolare'], 1, ['I', 'V', 'vi', 'IV']),
  progression('maggiore-relative', 'major', 'Dalla relativa alla tonica', ['morbida', 'crescita', 'circolare'], 1, ['vi', 'IV', 'I', 'V']),
  progression('maggiore-cadenza', 'major', 'Cadenza maggiore', ['luminosa', 'incisiva', 'morbida'], 1, ['I', 'IV', 'V', 'I']),
  progression('maggiore-crescita', 'major', 'Salita armonica', ['crescita', 'morbida', 'tensione'], 2, ['I', 'iii', 'IV', 'V']),
  progression('maggiore-sospesa', 'major', 'Giro sospeso', ['sospesa', 'circolare', 'morbida'], 1, ['I', 'ii', 'vi', 'IV']),
  progression('maggiore-circolare', 'major', 'Giro circolare', ['circolare', 'morbida', 'luminosa'], 1, ['I', 'vi', 'IV', 'V']),
  progression('maggiore-plagale', 'major', 'Ritorno plagale', ['morbida', 'sospesa', 'luminosa'], 1, ['I', 'V', 'IV', 'I']),
  progression('maggiore-dominante', 'major', 'Preparazione alla dominante', ['tensione', 'crescita'], 2, ['I', 'IV', 'ii', 'V']),
  progression('maggiore-sviluppo', 'major', 'Frase in otto battute', ['crescita', 'luminosa', 'tensione'], 3, ['I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V']),
  progression('minore-naturale', 'minor', 'Giro minore naturale', ['morbida', 'circolare', 'incisiva'], 1, ['i', 'VI', 'III', 'VII']),
  progression('minore-cadenza', 'minor', 'Cadenza minore', ['tensione', 'crescita', 'incisiva'], 1, ['i', 'iv', 'V', 'i']),
  progression('minore-discendente', 'minor', 'Discesa minore', ['discendente', 'tensione', 'incisiva'], 2, ['i', 'VII', 'VI', 'V']),
  progression('minore-discesa-naturale', 'minor', 'Discesa naturale', ['discendente', 'morbida', 'circolare'], 1, ['i', 'VII', 'VI', 'v']),
  progression('minore-morbida', 'minor', 'Frase minore morbida', ['morbida', 'sospesa', 'discendente'], 1, ['i', 'III', 'VII', 'VI']),
  progression('minore-sospesa', 'minor', 'Giro minore sospeso', ['sospesa', 'circolare', 'discendente'], 1, ['i', 'VII', 'iv', 'VI']),
  progression('minore-aperta', 'minor', 'Apertura sulla relativa', ['sospesa', 'luminosa', 'crescita'], 2, ['i', 'iv', 'VII', 'III']),
  progression('minore-dal-sesto', 'minor', 'Ritorno dal sesto grado', ['luminosa', 'crescita', 'circolare'], 1, ['VI', 'III', 'VII', 'i']),
  progression('minore-sensibile', 'minor', 'Risoluzione sulla sensibile', ['tensione', 'crescita', 'discendente'], 3, ['i', 'iv', 'leading', 'i']),
  progression('minore-alterata', 'minor', 'Dominante alterata', ['tensione', 'crescita'], 3, ['i', 'VI', 'augmentedV', 'i']),
]
