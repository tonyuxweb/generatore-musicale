import { describe, expect, it } from 'vitest'
import { parseSongJson } from '../../src/services/jsonParser'
import { createSongbookPdf, defaultPdfOptions } from '../../src/services/pdfExporter'
import { duplicateSection } from '../../src/utils/song'
import sonicaura from '../fixtures/infinito-sonicaura.json'

function infinitoSong() {
  const { song } = parseSongJson(JSON.stringify(sonicaura))
  return { ...song, metadata: { ...song.metadata, title: "L'Infinito", author: 'Giacomo Leopardi', key: 'A' } }
}

describe('createSongbookPdf', () => {
  it('writes a printable A4 songbook with accented lyrics, chords and optional diagrams', () => {
    const song = infinitoSong()
    const snapshot = structuredClone(song)
    const pdf = createSongbookPdf(song)
    const result = pdf.output()

    expect(result).toMatch(/^%PDF-/)
    expect(pdf.internal.pageSize.getWidth()).toBeCloseTo(210, 1)
    expect(pdf.internal.pageSize.getHeight()).toBeCloseTo(297, 1)
    expect(pdf.getNumberOfPages()).toBe(1)
    expect(result).toContain('Giacomo Leopardi')
    expect(result).toContain('Sempre caro mi fu quest\x92ermo colle,')
    expect(result).toContain('(F#m) Tj')
    expect(result).toContain('(Diteggiature) Tj')
    expect(result).toContain('Tonalit\xe0 A')
    expect(song).toEqual(snapshot)

    const withoutDiagrams = createSongbookPdf(song, { diagrams: false, template: 'compatto' }).output()
    expect(withoutDiagrams).toContain('(F#m) Tj')
    expect(withoutDiagrams).not.toContain('Diteggiature')
  })

  it('can omit chord labels above the lyrics without removing the lyrics', () => {
    const song = infinitoSong()
    const result = createSongbookPdf(song, { chordsOnLyrics: false, diagrams: false }).output()

    expect(result).toContain('Sempre caro mi fu quest')
    expect(result).not.toContain('(F#m) Tj')
  })

  it('fills every fretted string marker with the diagram color after drawing white finger numbers', () => {
    const { song } = parseSongJson(JSON.stringify(
      ['Gsus2', 'Am', 'Em', 'Cadd9'].map((chord, barIndex) => ({ barIndex, chord, lyric: 'Sempre caro mi fu quest’ermo colle,' })),
    ))
    const pdf = createSongbookPdf(song, { textColor: '#336699' }).output()
    const filledColors: string[] = []
    let fillColor = ''

    for (const command of pdf.split('\n')) {
      if (/ (?:g|rg)$/u.test(command)) fillColor = command
      if (command === 'f') filledColors.push(fillColor)
    }

    expect(filledColors).toEqual(Array(12).fill('0.2 0.4 0.6 rg'))
  })

  it('sets section page breaks, repeatable page text and configurable typography', () => {
    const song = infinitoSong()
    const refrain = { ...duplicateSection(song.sections[0]), name: 'Ritornello', type: 'chorus' as const }
    song.sections.push(refrain)

    const pdf = createSongbookPdf(song, {
      template: 'compatto',
      pageBreaks: 'sections',
      diagrams: false,
      margins: { ...defaultPdfOptions.margins, left: 27 },
      font: 'courier',
      fontSize: 15,
      header: 'Raccolta di poesie',
      footer: 'Edizione di prova',
    })
    const result = pdf.output()
    expect(pdf.getNumberOfPages()).toBe(2)
    expect(result).toContain('/BaseFont /Courier')
    expect(result.match(/Raccolta di poesie/g)).toHaveLength(2)
    expect(result.match(/Edizione di prova/g)).toHaveLength(2)
    expect(result).toContain('(1 / 2) Tj')
    expect(result).toContain('(2 / 2) Tj')
    expect(result).toContain('(Ritornello) Tj')
  })

  it('flows long sections over pages and retains an anchored chord at the end of a wrapped line', () => {
    const song = infinitoSong()
    const lyric = 'Sempre caro mi fu quest’ermo colle, '.repeat(32) + 'ultimo verso.'
    const line = song.sections[0].lines[0]
    line.lyric = lyric
    line.chords.push({ id: 'last-chord', symbol: 'C♯m7', offset: lyric.length, locked: false })
    const pdf = createSongbookPdf(song, {
      diagrams: false,
      margins: { top: 50, right: 50, bottom: 50, left: 50 },
      fontSize: 17,
      pageNumbers: false,
    })
    const result = pdf.output()
    expect(pdf.getNumberOfPages()).toBeGreaterThan(1)
    expect(result).toContain('(C#m7) Tj')
    expect(result).toContain('ultimo verso.')
    expect(result).not.toMatch(/\(1 \/ [0-9]+\) Tj/)
  })
})
