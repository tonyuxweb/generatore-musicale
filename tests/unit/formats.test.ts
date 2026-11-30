import { describe, expect, it } from 'vitest'
import { parseChordPro, serializeChordPro } from '../../src/services/chordProConverter'
import { parseSongFile, parseSongJson, serializeSong, validateSong } from '../../src/services/jsonParser'
import { createId, createSong } from '../../src/utils/song'
import infinito from '../fixtures/infinito-sonicaura.json?raw'

describe('importazione Sonicaura', () => {
  it('ordina L’Infinito conservando accordi, caratteri UTF-8 e sorgente', () => {
    const raw = `\uFEFF${infinito}`
    const result = parseSongFile('L’Infinito.JSON', raw)
    const lines = result.song.sections[0].lines

    expect(result.format).toBe('sonicaura')
    expect(result.warnings).toEqual([])
    expect(result.song.metadata.title).toBe('L’Infinito')
    expect(result.song.source).toEqual({ format: 'sonicaura', text: raw })
    expect(lines.map(({ barIndex, lyric, chords }) => [barIndex, lyric, chords[0].symbol])).toEqual([
      [0, 'Sempre caro mi fu quest’ermo colle,', 'A'],
      [1, 'e questa siepe, che da tanta parte', 'E'],
      [2, "dell'ultimo orizzonte il guardo esclude.", 'F#m'],
    ])
  })

  it('gestisce campi mancanti, indici duplicati e accordi sconosciuti', () => {
    const result = parseSongJson(JSON.stringify([
      { barIndex: 1, chord: 'F#x7/A♭', lyric: 'Sempre caro mi fu quest’ermo colle,' },
      { lyric: 'e questa siepe, che da tanta parte' },
      { barIndex: 3, chord: 'E' },
    ]))
    const lines = result.song.sections[0].lines

    expect(result.warnings).toHaveLength(4)
    expect(result.warnings.join(' ')).toMatch(/barIndex.*mancante.*chord.*mancante.*duplicato.*lyric.*mancante/u)
    expect(lines.map(({ barIndex, lyric }) => [barIndex, lyric])).toEqual([
      [1, 'Sempre caro mi fu quest’ermo colle,'],
      [1, 'e questa siepe, che da tanta parte'],
      [3, ''],
    ])
    expect(lines[0].chords[0].symbol).toBe('F#x7/A♭')
    expect(lines[1].chords).toEqual([])
  })

  it('segnala JSON non valido e dettagli sulle righe non valide', () => {
    expect(() => parseSongJson('[{]')).toThrow(/JSON valido/u)
    expect(() => parseSongJson('[]')).toThrow(/non contiene righe/u)
    expect(() => parseSongJson('[{"chord":12}]')).toThrow(/riga 1\.chord/u)
    expect(() => parseSongJson('[{"barIndex":-1}]')).toThrow(/riga 1\.barIndex/u)
    expect(() => parseSongJson('[{"lyric":null}]')).toThrow(/riga 1\.lyric/u)
  })
})

describe('JSON Songbook', () => {
  it('reimporta sorgente, blocco, pulsazione, generazione e testo modificato', () => {
    const { song } = parseSongJson(infinito)
    const firstLine = song.sections[0].lines[0]
    firstLine.lyric = 'Sempre caro mi fu quest’ermo colle…'
    firstLine.bars = 2
    firstLine.chords[0] = { ...firstLine.chords[0], beat: 1.5, locked: true }
    song.metadata.collection = 'Poesie'
    song.generation = { distribution: 'per-bar', variation: 2 }

    const exported = serializeSong(song)
    const reimported = parseSongJson(`\uFEFF${exported}`)

    expect(reimported.format).toBe('songbook')
    expect(reimported.song).toEqual(song)
    expect(reimported.song.source.text).toBe(infinito)
  })

  it('accetta il formato abbreviato delle specifiche', () => {
    const original = JSON.stringify({
      version: '1.0',
      metadata: { title: "L'Infinito", author: 'Giacomo Leopardi', key: 'Am', tempo: 76, timeSignature: '4/4' },
      sections: [{ type: 'verse', name: 'Strofa 1', lines: [{ barIndex: 0, chord: 'Am', lyric: 'Sempre caro mi fu quest’ermo colle,' }] }],
    })
    const { song } = parseSongJson(original)

    expect(validateSong(song)).toBe(song)
    expect(song.metadata).toMatchObject({ title: "L'Infinito", author: 'Giacomo Leopardi', key: 'Am', tempo: 76, capo: 0 })
    expect(song.sections[0].lines[0]).toMatchObject({ barIndex: 0, chords: [{ symbol: 'Am', offset: 0 }] })
    expect(song.source).toEqual({ format: 'songbook', text: original })
  })

  it('valida versione, metrica, offset UTF-16 e stato del blocco', () => {
    const song = createSong()
    expect(() => validateSong({ ...song, version: '2.0' })).toThrow(/version/u)
    expect(() => validateSong({ ...song, metadata: { ...song.metadata, timeSignature: '4/3' } })).toThrow(/timeSignature/u)
    expect(() => validateSong({ ...song, generation: { distribution: 'per-bar', variation: -1 } })).toThrow(/generation\.variation/u)

    const line = song.sections[0].lines[0]
    line.lyric = '🌙'
    line.chords.push({ id: createId(), symbol: 'Am', offset: 2, locked: false })
    expect(validateSong(song)).toBe(song)
    line.chords[0].offset = 3
    expect(() => validateSong(song)).toThrow(/chords\[0\]\.offset/u)
  })

  it('rifiuta gli identificatori duplicati nello stesso elenco', () => {
    const song = createSong()
    const section = song.sections[0]
    const line = section.lines[0]

    song.sections.push({ ...section })
    expect(() => parseSongJson(serializeSong(song))).toThrow(/sections\[1\]\.id.*già usato/u)
    song.sections.pop()

    section.lines.push({ ...line })
    expect(() => validateSong(song)).toThrow(/lines\[1\]\.id.*già usato/u)
    section.lines.pop()

    const id = createId()
    line.chords.push(
      { id, symbol: 'Am', offset: 0, locked: false },
      { id, symbol: 'G', offset: 0, locked: false },
    )
    expect(() => validateSong(song)).toThrow(/chords\[1\]\.id.*già usato/u)
    line.chords.pop()

    section.lines.push({ ...line, id: createId() })
    expect(validateSong(song)).toBe(song)
  })
})

describe('TXT e riconoscimento del formato', () => {
  it('divide il TXT in sezioni e conserva punteggiatura, spazi e sorgente', () => {
    const source = '\uFEFFSempre caro mi fu quest’ermo colle,  \r\ne questa siepe, che da tanta parte\r\n\r\n  dell’ultimo orizzonte il guardo esclude.\r\n'
    const result = parseSongFile('L’Infinito.TXT', source)

    expect(result.format).toBe('txt')
    expect(result.song.source.text).toBe(source)
    expect(result.song.sections.map(({ name, lines }) => [name, lines.map(({ lyric }) => lyric)])).toEqual([
      ['Strofa 1', ['Sempre caro mi fu quest’ermo colle,  ', 'e questa siepe, che da tanta parte']],
      ['Strofa 2', ['  dell’ultimo orizzonte il guardo esclude.']],
    ])
  })

  it('riconosce contenuti senza estensione e le tre estensioni ChordPro', () => {
    expect(parseSongFile('poesia', infinito).format).toBe('sonicaura')
    expect(parseSongFile('poesia', '[D/F#]Sempre caro mi fu quest’ermo colle,').format).toBe('chordpro')
    expect(parseSongFile('poesia', 'Sempre caro mi fu quest’ermo colle,').format).toBe('txt')
    for (const extension of ['pro', 'cho', 'chopro']) {
      expect(parseSongFile(`poesia.${extension}`, '{title: L’Infinito}').format).toBe('chordpro')
    }
  })
})

describe('ChordPro', () => {
  const source = [
    '{title: L’Infinito} {subtitle: Giacomo Leopardi} {key: Am}',
    '{bpm: 76} {capo: 2} {time: 3/4}',
    '{sov: Strofa}',
    '[Am]Sempre caro mi fu [F]quest’ermo colle,[G]',
    '{eov}',
    '{soc: label="Ritornello"}',
    '{c: Piano, poi crescendo}',
    '[G][C]e questa siepe, che da tanta parte',
    '{eoc}',
    '{sob: Ponte}',
    "[E7/G#]dell'ultimo orizzonte il guardo esclude.",
    '{eob}',
  ].join('\n')

  it('legge direttive, sezioni e accordi ancorati anche a fine riga', () => {
    const result = parseChordPro(`\uFEFF${source}`)
    const { metadata, sections } = result.song
    const verse = sections[0].lines[0]

    expect(result.warnings).toEqual([])
    expect(result.song.source.text).toBe(`\uFEFF${source}`)
    expect(metadata).toMatchObject({ title: 'L’Infinito', author: 'Giacomo Leopardi', key: 'Am', tempo: 76, capo: 2, timeSignature: '3/4' })
    expect(sections.map(({ type, name }) => [type, name])).toEqual([
      ['verse', 'Strofa'], ['chorus', 'Ritornello'], ['bridge', 'Ponte'],
    ])
    expect(verse.lyric).toBe('Sempre caro mi fu quest’ermo colle,')
    expect(verse.chords.map(({ symbol, offset }) => [symbol, offset])).toEqual([
      ['Am', 0], ['F', 'Sempre caro mi fu '.length], ['G', verse.lyric.length],
    ])
    expect(sections[1].lines[0]).toMatchObject({ kind: 'comment', lyric: 'Piano, poi crescendo' })
    expect(sections[1].lines[1].chords.map(({ symbol, offset }) => [symbol, offset])).toEqual([['G', 0], ['C', 0]])
    expect(sections[2].lines[0].chords[0].symbol).toBe('E7/G#')
  })

  it('esporta e rilegge sezioni, metadati, commenti e accordi', () => {
    const { song } = parseChordPro(source)
    const roundTrip = parseChordPro(serializeChordPro(song)).song
    const content = (sections: typeof song.sections) => sections.map(({ name, type, lines }) => ({
      name,
      type,
      lines: lines.map(({ lyric, kind, chords }) => ({ lyric, kind, chords: chords.map(({ symbol, offset }) => ({ symbol, offset })) })),
    }))

    expect(roundTrip.metadata).toEqual(song.metadata)
    expect(content(roundTrip.sections)).toEqual(content(song.sections))
  })

  it('preserva punteggiatura letterale e segnala direttive non riconosciute', () => {
    const input = '{title: L’Infinito} {custom: valore} [Am]Sempre caro mi fu quest’ermo colle,'
    const { song, warnings } = parseChordPro(input)
    expect(warnings).toEqual(['Direttiva ChordPro «custom» non riconosciuta.'])
    expect(song.source.text).toBe(input)
    expect(song.sections[0].lines[0].lyric).toBe('Sempre caro mi fu quest’ermo colle,')

    song.metadata.title = 'L’Infinito {Prova}'
    song.sections[0].lines[0].chords[0].offset = 2
    song.sections[0].lines[0].lyric = '# [Nota] \\ {segno}'
    const roundTrip = parseChordPro(serializeChordPro(song)).song

    expect(roundTrip.metadata.title).toBe(song.metadata.title)
    expect(roundTrip.sections[0].lines[0]).toMatchObject({ lyric: '# [Nota] \\ {segno}', chords: [{ symbol: 'Am', offset: 2 }] })
  })

  it('preserva i caratteri letterali su ogni riga fisica del verso e del commento', () => {
    const song = createSong()
    const section = song.sections[0]
    section.lines[0].lyric = 'Sempre caro mi fu\r\n  # quest’ermo colle,\re questa siepe'
    section.lines.push({ id: createId(), lyric: 'Piano\nPoi crescendo', bars: 1, chords: [], kind: 'comment' })

    const roundTrip = parseChordPro(serializeChordPro(song)).song

    expect(roundTrip.sections[0].lines.map(({ lyric, kind }) => [lyric, kind])).toEqual([
      ['Sempre caro mi fu', undefined],
      ['  # quest’ermo colle,', undefined],
      ['e questa siepe', undefined],
      ['Piano', 'comment'],
      ['Poi crescendo', 'comment'],
    ])
  })

  it('preserva la coppia surrogata e ignora i segnaposto senza simbolo', async () => {
    const song = createSong()
    const line = song.sections[0].lines[0]
    line.lyric = '🌙'
    line.chords = [
      { id: createId(), symbol: '', offset: 0, locked: false },
      { id: createId(), symbol: ' Am ', offset: 1, locked: false },
      { id: createId(), symbol: ' ', offset: 2, locked: false },
    ]

    const exported = await new Blob([serializeChordPro(song)]).text()
    const roundTrip = parseChordPro(exported).song.sections[0].lines[0]

    expect(exported).toContain('[ Am ]🌙')
    expect(roundTrip.lyric).toBe('🌙')
    expect(roundTrip.chords).toEqual([{ id: expect.any(String), symbol: ' Am ', offset: 0, locked: false }])
    expect(line.chords[1].offset).toBe(1)
  })
})
