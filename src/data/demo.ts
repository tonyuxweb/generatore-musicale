import { createId, createLine, createSection, createSong } from '../utils/song'

const verses = [
  'Sempre caro mi fu quest’ermo colle,',
  'e questa siepe, che da tanta parte',
  'dell’ultimo orizzonte il guardo esclude.',
  'Ma sedendo e mirando, interminati',
  'spazi di là da quella, e sovrumani',
  'silenzi, e profondissima quiete',
  'io nel pensier mi fingo; ove per poco',
  'il cor non si spaura. E come il vento',
  'odo stormir tra queste piante, io quello',
  'infinito silenzio a questa voce',
  'vo comparando: e mi sovvien l’eterno,',
  'e le morte stagioni, e la presente',
  'e viva, e il suon di lei. Così tra questa',
  'immensità s’annega il pensier mio:',
  'e il naufragar m’è dolce in questo mare.',
]

export function createDemoSong() {
  const symbols = ['Am', 'F', 'C', 'G']
  const firstSection = verses.slice(0, 4)
  const secondSection = verses.slice(4)
  const source = [firstSection, secondSection].map((section) => section.join('\n')).join('\n\n')
  const song = createSong({
    title: 'L’Infinito',
    author: 'Giacomo Leopardi',
    language: 'it',
    key: 'Am',
    tempo: 76,
  }, { format: 'manual', text: source })

  song.sections = [firstSection, secondSection].map((lines, sectionIndex) => ({
    ...createSection('verse', `Strofa ${sectionIndex + 1}`),
    lines: lines.map((lyric, lineIndex) => ({
      ...createLine(lyric),
      chords: [{ id: createId(), symbol: symbols[lineIndex % symbols.length], offset: 0, locked: false }],
    })),
  }))
  return song
}
