export type StrumStroke = 'down' | 'up' | 'rest'

export interface StrummingPattern {
  id: string
  name: string
  description: string
  meter: '3/4' | '4/4'
  strokes: readonly StrumStroke[]
}

export const STRUMMING_PATTERNS = [
  {
    id: 'pop-base',
    name: 'Pop semplice',
    description: 'Un giro versatile con levate leggere.',
    meter: '4/4',
    strokes: ['down', 'rest', 'down', 'up', 'rest', 'up', 'down', 'up'],
  },
  {
    id: 'ballad',
    name: 'Ballata',
    description: 'Un movimento ampio, adatto a un accompagnamento morbido.',
    meter: '4/4',
    strokes: ['down', 'rest', 'rest', 'up', 'down', 'up', 'rest', 'up'],
  },
  {
    id: 'rock',
    name: 'Rock dritto',
    description: 'Pulsazione regolare con accenti in levare.',
    meter: '4/4',
    strokes: ['down', 'down', 'down', 'up', 'down', 'down', 'down', 'up'],
  },
  {
    id: 'reggae',
    name: 'Reggae in levare',
    description: 'Colpi in levare alternati a pause.',
    meter: '4/4',
    strokes: ['rest', 'up', 'rest', 'up', 'rest', 'up', 'rest', 'up'],
  },
  {
    id: 'waltz',
    name: 'Valzer',
    description: 'Un accento discendente per ogni battuta ternaria.',
    meter: '3/4',
    strokes: ['down', 'rest', 'up', 'rest', 'up', 'rest'],
  },
  {
    id: 'waltz-flow',
    name: 'Valzer continuo',
    description: 'Alterna pennate giù e su sulle suddivisioni.',
    meter: '3/4',
    strokes: ['down', 'up', 'down', 'up', 'down', 'up'],
  },
] satisfies readonly StrummingPattern[]
