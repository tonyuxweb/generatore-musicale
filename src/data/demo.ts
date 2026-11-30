import { createId, createLine, createSection, createSong } from '../utils/song'

const verses = [
  'Lorem ipsum dolor sit amet,',
  'consectetur adipiscing elit.',
  'Sed do eiusmod tempor',
  'incididunt ut labore.',
  'Et dolore magna aliqua.',
  'Ut enim ad minim veniam.',
  'Quis nostrud exercitation',
  'ullamco laboris nisi.',
  'Ut aliquip ex ea commodo.',
  'Duis aute irure dolor',
  'in reprehenderit in voluptate.',
  'Velit esse cillum dolore.',
  'Eu fugiat nulla pariatur.',
  'Excepteur sint occaecat.',
  'Cupidatat non proident.',
]

export function createDemoSong() {
  const symbols = ['Am', 'F', 'C', 'G']
  const firstSection = verses.slice(0, 4)
  const secondSection = verses.slice(4)
  const source = [firstSection, secondSection].map((section) => section.join('\n')).join('\n\n')
  const song = createSong({
    title: 'Lorem Ipsum',
    author: 'Lorem Ipsum',
    language: 'la',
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
