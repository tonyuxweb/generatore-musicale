export type FingerstyleFinger = 'P' | 'i' | 'm' | 'a'
export type GuitarString = 1 | 2 | 3 | 4 | 5 | 6

export interface FingerstyleStep {
  finger: FingerstyleFinger
  string: GuitarString
}

export interface FingerstylePattern {
  id: string
  name: string
  description: string
  meter: '3/4' | '4/4'
  steps: readonly FingerstyleStep[]
}

export const FINGERSTYLE_PATTERNS = [
  {
    id: 'classical-arpeggio',
    name: 'Arpeggio classico',
    description: 'Una sequenza fluida che sale e ridiscende sulle corde acute.',
    meter: '4/4',
    steps: [
      { finger: 'P', string: 5 }, { finger: 'i', string: 3 }, { finger: 'm', string: 2 }, { finger: 'a', string: 1 },
      { finger: 'm', string: 2 }, { finger: 'i', string: 3 }, { finger: 'm', string: 2 }, { finger: 'a', string: 1 },
    ],
  },
  {
    id: 'alternating-bass',
    name: 'Basso alternato',
    description: 'Il pollice alterna i bassi mentre le dita completano l’arpeggio.',
    meter: '4/4',
    steps: [
      { finger: 'P', string: 6 }, { finger: 'i', string: 3 }, { finger: 'P', string: 4 }, { finger: 'm', string: 2 },
      { finger: 'P', string: 5 }, { finger: 'i', string: 3 }, { finger: 'P', string: 4 }, { finger: 'a', string: 1 },
    ],
  },
  {
    id: 'rolling-arpeggio',
    name: 'Arpeggio avvolgente',
    description: 'Un movimento continuo sulle corde di basso e sulle tre corde acute.',
    meter: '4/4',
    steps: [
      { finger: 'P', string: 5 }, { finger: 'i', string: 3 }, { finger: 'm', string: 2 }, { finger: 'a', string: 1 },
      { finger: 'P', string: 4 }, { finger: 'i', string: 3 }, { finger: 'm', string: 2 }, { finger: 'a', string: 1 },
    ],
  },
  {
    id: 'waltz-arpeggio',
    name: 'Arpeggio in 3/4',
    description: 'Un giro ternario morbido con il basso sul primo movimento.',
    meter: '3/4',
    steps: [
      { finger: 'P', string: 5 }, { finger: 'i', string: 3 }, { finger: 'm', string: 2 },
      { finger: 'a', string: 1 }, { finger: 'm', string: 2 }, { finger: 'i', string: 3 },
    ],
  },
  {
    id: 'waltz-alternating',
    name: 'Valzer con basso',
    description: 'Basso e corde acute si alternano in una scansione da valzer.',
    meter: '3/4',
    steps: [
      { finger: 'P', string: 6 }, { finger: 'i', string: 3 }, { finger: 'P', string: 4 },
      { finger: 'm', string: 2 }, { finger: 'P', string: 5 }, { finger: 'a', string: 1 },
    ],
  },
] satisfies readonly FingerstylePattern[]
