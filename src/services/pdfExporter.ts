import { jsPDF } from 'jspdf'
import { getChordFingerings, type GuitarFingering } from '../data/chordFingerings'
import type { Song, SongLine } from '../types/song'
import { fileStem } from '../utils/download'
import { sectionLabels } from '../utils/song'

export interface PdfOptions {
  template: 'classico' | 'compatto'
  diagrams: boolean
  chordsOnLyrics: boolean
  margins: { top: number; right: number; bottom: number; left: number }
  font: 'times' | 'helvetica' | 'courier'
  fontSize: number
  textColor: string
  chordColor: string
  pageNumbers: boolean
  header: string
  footer: string
  pageBreaks: 'automatic' | 'sections'
}

export const defaultPdfOptions: PdfOptions = {
  template: 'classico',
  diagrams: true,
  chordsOnLyrics: true,
  margins: { top: 18, right: 17, bottom: 18, left: 17 },
  font: 'times',
  fontSize: 12,
  textColor: '#262421',
  chordColor: '#874415',
  pageNumbers: true,
  header: '',
  footer: '',
  pageBreaks: 'automatic',
}

interface TextFragment {
  start: number
  end: number
  text: string
}

interface ChordLabel {
  text: string
  x: number
  width: number
  scale: number
}

type FontStyle = 'normal' | 'bold' | 'italic'

function clamp(value: number, minimum: number, maximum: number, fallback: number): number {
  return Number.isFinite(value) ? Math.max(minimum, Math.min(maximum, value)) : fallback
}

function pdfText(text: string): string {
  return text.replace(/[\r\n]/g, '').replace(/\t/g, '    ')
}

function pdfChordText(text: string): string {
  return pdfText(text)
    .replace(/♯/g, '#').replace(/♭/g, 'b').replace(/𝄪/gu, '##').replace(/𝄫/gu, 'bb').replace(/[Δ△∆]/g, 'maj')
}

function wrapText(text: string, width: number, measure: (text: string) => number): TextFragment[] {
  if (!text) return [{ start: 0, end: 0, text: '' }]

  const fragments: TextFragment[] = []
  let start = 0
  while (start < text.length) {
    let end = start
    let lastSpace = start
    for (const character of text.slice(start)) {
      const next = end + character.length
      if (character === '\n' || character === '\r') {
        end = character === '\r' && text[next] === '\n' ? next + 1 : next
        break
      }
      if (end > start && measure(pdfText(text.slice(start, next))) > width) {
        if (lastSpace > start) end = lastSpace
        break
      }
      end = next
      if (/\s/u.test(character)) lastSpace = end
    }
    fragments.push({ start, end, text: pdfText(text.slice(start, end)) })
    start = end
  }
  return fragments
}

function stackChordLabels(
  placements: { text: string; x: number }[],
  printableWidth: number,
  measure: (text: string) => number,
): ChordLabel[][] {
  const rows: ChordLabel[][] = []
  for (const placement of placements) {
    const naturalWidth = measure(placement.text)
    const width = Math.min(naturalWidth, printableWidth)
    const x = Math.min(placement.x, printableWidth - width)
    const label = { ...placement, x, width, scale: naturalWidth > width ? width / naturalWidth : 1 }
    const row = rows.find((row) => row.every((other) =>
      other.x + other.width + 1.4 <= x || x + width + 1.4 <= other.x,
    ))
    if (row) row.push(label)
    else rows.push([label])
  }
  return rows
}

function drawGuitarDiagram(
  doc: jsPDF,
  chord: string,
  fingering: GuitarFingering,
  x: number,
  y: number,
  options: PdfOptions,
): void {
  const chordLabel = pdfChordText(chord)
  doc.setFont(options.font, 'bold').setFontSize(9).setTextColor(options.chordColor)
  const labelWidth = doc.getTextWidth(chordLabel)
  doc.text(chordLabel, x + 12, y, { align: 'center', baseline: 'top', horizontalScale: Math.min(1, 24 / labelWidth) })

  const fretted = fingering.frets.filter((fret): fret is number => fret !== null && fret > 0)
  const lastFret = Math.max(4, ...fretted)
  const firstFret = lastFret > 4 ? Math.min(...fretted) : 1
  const fretCount = Math.max(4, lastFret - firstFret + 1)
  const gridX = x + 4
  const gridY = y + 9
  const stringSpacing = 3.2
  const fretSpacing = 12.8 / fretCount
  const dotRadius = Math.min(1.13, fretSpacing * 0.43)
  const stringX = (index: number) => gridX + index * stringSpacing
  const fretY = (fret: number) => gridY + (fret - firstFret + 0.5) * fretSpacing

  doc.setDrawColor(options.textColor).setLineWidth(0.18)
  for (let position = 0; position <= fretCount; position++) {
    const lineY = gridY + position * fretSpacing
    doc.line(gridX, lineY, stringX(5), lineY)
  }
  for (let string = 0; string < 6; string++) {
    doc.line(stringX(string), gridY, stringX(string), gridY + fretSpacing * fretCount)
  }
  if (firstFret === 1) {
    doc.setLineWidth(0.5).line(gridX, gridY, stringX(5), gridY).setLineWidth(0.18)
  } else {
    doc.setFont(options.font, 'normal').setFontSize(6).setTextColor(options.textColor)
    doc.text(String(firstFret), gridX - 1, fretY(firstFret), { align: 'right', baseline: 'middle' })
  }

  const barre = fingering.barre
  if (barre) {
    const barreX = stringX(barre.fromString) - dotRadius
    const barreWidth = stringX(barre.toString) - stringX(barre.fromString) + dotRadius * 2
    doc.setFillColor(options.textColor)
      .roundedRect(barreX, fretY(barre.fret) - dotRadius, barreWidth, dotRadius * 2, dotRadius, dotRadius, 'F')
  }

  fingering.frets.forEach((fret, index) => {
    const positionX = stringX(index)
    if (fret === null) {
      doc.line(positionX - 0.6, gridY - 2.6, positionX + 0.6, gridY - 1.4)
      doc.line(positionX + 0.6, gridY - 2.6, positionX - 0.6, gridY - 1.4)
    } else if (fret === 0) {
      doc.circle(positionX, gridY - 2, 0.65, 'S')
    } else {
      const positionY = fretY(fret)
      // The white finger number also sets the PDF fill color for subsequent shapes.
      doc.setFillColor(options.textColor).circle(positionX, positionY, dotRadius, 'F')
      const finger = fingering.fingers[index]
      if (finger) {
        doc.setFont(options.font, 'bold').setFontSize(Math.min(4.5, dotRadius * 4.3)).setTextColor('#ffffff')
        doc.text(String(finger), positionX, positionY, { align: 'center', baseline: 'middle' })
      }
    }
  })
}

export function createSongbookPdf(song: Song, customOptions: Partial<PdfOptions> = {}): jsPDF {
  const options = { ...defaultPdfOptions, ...customOptions }
  const margins = {
    top: clamp(options.margins.top, 7, 60, defaultPdfOptions.margins.top),
    right: clamp(options.margins.right, 7, 60, defaultPdfOptions.margins.right),
    bottom: clamp(options.margins.bottom, 7, 60, defaultPdfOptions.margins.bottom),
    left: clamp(options.margins.left, 7, 60, defaultPdfOptions.margins.left),
  }
  const isHexColor = (color: string) => /^#[\da-f]{6}$/i.test(color)
  options.textColor = isHexColor(options.textColor) ? options.textColor : defaultPdfOptions.textColor
  options.chordColor = isHexColor(options.chordColor) ? options.chordColor : defaultPdfOptions.chordColor

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', putOnlyUsedFonts: true, precision: 3 })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const width = pageWidth - margins.left - margins.right
  const contentBottom = pageHeight - margins.bottom
  const compact = options.template === 'compatto'
  const lyricSize = clamp(options.fontSize, 8, 26, defaultPdfOptions.fontSize)
  const chordSize = Math.max(8, lyricSize - 1)
  const lyricHeight = lyricSize * (compact ? 0.42 : 0.54)
  const chordHeight = chordSize * 0.42
  const sectionGap = compact ? 3 : 6
  let cursor = margins.top

  const title = song.metadata.title.trim() || 'Senza titolo'
  doc.setProperties({ title, author: song.metadata.author, subject: 'Canzoniere', creator: 'SONGBOOK' })

  function addPage(): void {
    doc.addPage()
    cursor = margins.top
  }

  function ensureRoom(height: number): void {
    if (cursor > margins.top && cursor + height > contentBottom) addPage()
  }

  function selectFont(style: FontStyle, size: number, color: string): void {
    doc.setFont(options.font, style).setFontSize(size).setTextColor(color)
  }

  function drawTextBlock(text: string, size: number, style: FontStyle = 'normal', color = options.textColor): void {
    selectFont(style, size, color)
    const rowHeight = size * 0.48
    for (const fragment of wrapText(text, width, (part) => doc.getTextWidth(part))) {
      ensureRoom(rowHeight)
      doc.text(fragment.text, margins.left, cursor, { baseline: 'top' })
      cursor += rowHeight
    }
  }

  function drawSongLine(line: SongLine): void {
    const style = line.kind === 'comment' ? 'italic' : 'normal'
    selectFont(style, lyricSize, options.textColor)
    const fragments = wrapText(line.lyric, width, (text) => doc.getTextWidth(text))
    const chords = (options.chordsOnLyrics ? line.chords : [])
      .map((chord) => ({ ...chord, offset: Math.min(chord.offset, line.lyric.length) }))
      .sort((first, second) => first.offset - second.offset)
    let chordIndex = 0

    fragments.forEach((fragment, fragmentIndex) => {
      selectFont(style, lyricSize, options.textColor)
      const placements = []
      while (chordIndex < chords.length) {
        const chord = chords[chordIndex]
        if (chord.offset >= fragment.end && fragmentIndex < fragments.length - 1) break
        placements.push({
          text: pdfChordText(chord.symbol),
          x: doc.getTextWidth(pdfText(line.lyric.slice(fragment.start, chord.offset))),
        })
        chordIndex++
      }

      selectFont('bold', chordSize, options.chordColor)
      const rows = stackChordLabels(placements, width, (text) => doc.getTextWidth(text))
      ensureRoom(rows.length * chordHeight + lyricHeight)
      for (const row of rows) {
        ensureRoom(chordHeight)
        for (const chord of row) {
          doc.text(chord.text, margins.left + chord.x, cursor, { baseline: 'top', horizontalScale: chord.scale })
        }
        cursor += chordHeight
      }

      ensureRoom(lyricHeight)
      selectFont(style, lyricSize, options.textColor)
      if (fragment.text) doc.text(fragment.text, margins.left, cursor, { baseline: 'top' })
      cursor += lyricHeight
    })
  }

  drawTextBlock(title, compact ? 21 : 28, 'bold')
  if (song.metadata.author) drawTextBlock(song.metadata.author, lyricSize, 'italic')
  const details = [
    song.metadata.key ? `Tonalità ${pdfChordText(song.metadata.key)}` : '',
    `${song.metadata.tempo} BPM`,
    song.metadata.timeSignature,
    song.metadata.capo ? `Capotasto ${song.metadata.capo}` : '',
  ].filter(Boolean)
  drawTextBlock(details.join('  ·  '), 9)

  song.sections.forEach((section, index) => {
    if (options.pageBreaks === 'sections' && index > 0) addPage()
    ensureRoom(sectionGap + 5.4 + (section.lines.length ? lyricHeight + chordHeight : 0))
    if (cursor > margins.top) cursor += sectionGap
    drawTextBlock(section.name.trim() || sectionLabels[section.type], 11, 'bold')
    section.lines.forEach(drawSongLine)
  })

  if (options.diagrams) {
    const chords = new Set(song.sections.flatMap((section) =>
      section.lines.flatMap((line) => line.chords.map((chord) => chord.symbol)),
    ))
    const diagrams = [...chords].flatMap((chord) => {
      const [fingering] = getChordFingerings(chord)
      return fingering ? [{ chord, fingering }] : []
    })
    if (diagrams.length) {
      const columns = Math.floor(width / 26)
      const rowHeight = 27
      ensureRoom(sectionGap + 5.4 + rowHeight)
      if (cursor > margins.top) cursor += sectionGap
      drawTextBlock('Diteggiature', 11, 'bold')
      for (let start = 0; start < diagrams.length; start += columns) {
        ensureRoom(rowHeight)
        diagrams.slice(start, start + columns).forEach(({ chord, fingering }, index) => {
          drawGuitarDiagram(doc, chord, fingering, margins.left + index * 26, cursor + 1.5, options)
        })
        cursor += rowHeight
      }
    }
  }

  const pages = doc.getNumberOfPages()
  selectFont('normal', 8, options.textColor)
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    if (options.header) {
      const [first] = wrapText(options.header, width, (text) => doc.getTextWidth(text))
      doc.text(first.text, margins.left, margins.top - 5, { baseline: 'top' })
    }
    const footerTop = contentBottom + 3
    const pageLabel = `${page} / ${pages}`
    if (options.footer) {
      const pageLabelWidth = options.pageNumbers ? doc.getTextWidth(pageLabel) + 4 : 0
      const [first] = wrapText(options.footer, width - pageLabelWidth, (text) => doc.getTextWidth(text))
      doc.text(first.text, margins.left, footerTop, { baseline: 'top' })
    }
    if (options.pageNumbers) {
      doc.text(pageLabel, pageWidth - margins.right, footerTop, { align: 'right', baseline: 'top' })
    }
  }
  doc.setPage(1)
  return doc
}

export function exportSongbookPdf(song: Song, options?: Partial<PdfOptions>): void {
  createSongbookPdf(song, options).save(`${fileStem(song.metadata.title)}.pdf`)
}
