import { describe, expect, it } from 'vitest'
import { createSongFromText } from '../../src/utils/createSongFromText'

describe('testo da accompagnare', () => {
  it('separa strofe, ritornello e bridge conservando spazi, punteggiatura e sorgente', () => {
    const text = [
      '\uFEFF[Strofa 1]', 'Sempre caro mi fu quest’ermo colle,  ', 'e questa siepe, che da tanta parte',
      '', '[Ritornello]', '', '  dell’ultimo orizzonte il guardo esclude.', '', '[Bridge: Contrasto]',
      '🌙 Ma sedendo e mirando, interminati', '', 'spazi di là da quella, e sovrumani',
    ].join('\r\n')
    const song = createSongFromText(text, { barsPerLine: 2, sourceFormat: 'txt', author: 'Giacomo Leopardi', language: 'it' })

    expect(song.metadata).toMatchObject({
      title: 'Sempre caro mi fu quest’ermo colle,', author: 'Giacomo Leopardi', language: 'it',
    })
    expect(song.source).toEqual({ format: 'txt', text })
    expect(song.sections.map(({ name, type, lines }) => [name, type, lines.map(({ lyric }) => lyric)])).toEqual([
      ['Strofa 1', 'verse', ['Sempre caro mi fu quest’ermo colle,  ', 'e questa siepe, che da tanta parte']],
      ['Ritornello', 'chorus', ['  dell’ultimo orizzonte il guardo esclude.']],
      ['Bridge Contrasto', 'bridge', ['🌙 Ma sedendo e mirando, interminati']],
      ['Strofa 2', 'verse', ['spazi di là da quella, e sovrumani']],
    ])
    expect(song.sections.flatMap(({ lines }) => lines).every(({ bars }) => bars === 2)).toBe(true)
  })

  it('segnala testo vuoto e durata non valida e distingue i marcatori dal testo letterale', () => {
    expect(() => createSongFromText(' \n[Ritornello]\n')).toThrow(/almeno un verso/u)
    expect(() => createSongFromText('Sempre caro', { barsPerLine: 0 })).toThrow(/battute/u)
    const { sections } = createSongFromText('[Ritornello]\nVerso', { sectionMarkers: false })
    expect(sections[0].lines[0].lyric).toBe('[Ritornello]')
  })
})
