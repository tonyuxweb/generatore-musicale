import { describe, expect, it } from 'vitest'
import { createSongFromText } from '../../src/utils/createSongFromText'

describe('testo da accompagnare', () => {
  it('separa strofe, ritornello e bridge conservando spazi, punteggiatura e sorgente', () => {
    const text = [
      '\uFEFF[Strofa 1]', 'Lorem ipsum dolor sit amet,  ', 'consectetur adipiscing elit.',
      '', '[Ritornello]', '', '  sed do eiusmod tempor incididunt.', '', '[Bridge: Contrasto]',
      '🌙 ut labore et dolore magna aliqua.', '', 'Ut enim ad minim veniam',
    ].join('\r\n')
    const song = createSongFromText(text, { barsPerLine: 2, sourceFormat: 'txt', author: 'Dolor Sit Amet', language: 'it' })

    expect(song.metadata).toMatchObject({
      title: 'Lorem ipsum dolor sit amet,', author: 'Dolor Sit Amet', language: 'it',
    })
    expect(song.source).toEqual({ format: 'txt', text })
    expect(song.sections.map(({ name, type, lines }) => [name, type, lines.map(({ lyric }) => lyric)])).toEqual([
      ['Strofa 1', 'verse', ['Lorem ipsum dolor sit amet,  ', 'consectetur adipiscing elit.']],
      ['Ritornello', 'chorus', ['  sed do eiusmod tempor incididunt.']],
      ['Bridge Contrasto', 'bridge', ['🌙 ut labore et dolore magna aliqua.']],
      ['Strofa 2', 'verse', ['Ut enim ad minim veniam']],
    ])
    expect(song.sections.flatMap(({ lines }) => lines).every(({ bars }) => bars === 2)).toBe(true)
  })

  it('segnala testo vuoto e durata non valida e distingue i marcatori dal testo letterale', () => {
    expect(() => createSongFromText(' \n[Ritornello]\n')).toThrow(/almeno un verso/u)
    expect(() => createSongFromText('Lorem ipsum', { barsPerLine: 0 })).toThrow(/battute/u)
    const { sections } = createSongFromText('[Ritornello]\nVerso', { sectionMarkers: false })
    expect(sections[0].lines[0].lyric).toBe('[Ritornello]')
  })
})
