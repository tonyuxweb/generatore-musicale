// @vitest-environment jsdom
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { ChordEditor } from '../src/components/ChordEditor'
import { SongDetails } from '../src/components/SongDetails'
import { SongbookPreview } from '../src/components/SongbookPreview'
import type { Song } from '../src/types/song'
import { createLine, createSection, createSong } from '../src/utils/song'

afterEach(cleanup)

describe('Editor condiviso del canzoniere', () => {
  it('accetta BPM digitati da tastiera e conserva il valore valido dopo una modifica incompleta', async () => {
    const keyboard = userEvent.setup()
    const original = createSong({ tempo: 76 })

    function Workspace() {
      const [song, setSong] = useState(original)
      return (
        <>
          <SongDetails metadata={song.metadata}
            onChange={(updates) => setSong({ ...song, metadata: { ...song.metadata, ...updates } })} />
          <SongbookPreview song={song} />
        </>
      )
    }

    render(<Workspace />)
    const tempo = screen.getByRole('spinbutton', { name: 'BPM' })
    const preview = within(screen.getByRole('article', { name: 'Anteprima del canzoniere' }))
    await keyboard.clear(tempo)
    await keyboard.keyboard('1')
    expect(tempo).toHaveValue(1)
    expect(preview.getByText('76')).toBeVisible()
    await keyboard.keyboard('20')
    expect(tempo).toHaveValue(120)
    expect(preview.getByText('120')).toBeVisible()
    await keyboard.clear(tempo)
    await keyboard.keyboard('1')
    await keyboard.tab()
    expect(tempo).toHaveValue(120)
  })

  it('modifica un verso, imposta battute e blocco, allinea l’accordo e conserva la sorgente', () => {
    const lyric = 'Sempre caro mi fu quest’ermo colle,'
    const source = { format: 'txt', text: lyric } as const
    const original = createSong({ title: "L'Infinito", author: 'Giacomo Leopardi', capo: 2 }, source)
    original.sections[0].lines[0].lyric = lyric
    let edited: Song | undefined

    function Workspace() {
      const [song, setSong] = useState(original)
      return (
        <>
          <ChordEditor song={song} onChange={(next) => { edited = next; setSong(next) }} />
          <SongbookPreview song={song} />
        </>
      )
    }

    render(<Workspace />)
    const verse = screen.getByRole('textbox', { name: 'Testo della riga 1' }) as HTMLTextAreaElement
    verse.setSelectionRange(12, 12)
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi accordo' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Accordo 1 della riga 1' }), { target: { value: 'Am' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Battute della riga 1' }), { target: { value: 2 } })
    fireEvent.click(screen.getByRole('button', { name: 'Blocca accordo 1 della riga 1' }))

    expect(edited?.sections[0].lines[0]).toMatchObject({ lyric, bars: 2, chords: [{ symbol: 'Am', offset: 12, locked: true }] })
    const section = within(screen.getByRole('article', { name: 'Anteprima del canzoniere' }))
    expect(section.getByText('mi fu quest’ermo colle,').previousElementSibling).toHaveTextContent('Am')
    expect(section.getByRole('img', { name: 'Diteggiatura di Am' })).toBeInTheDocument()
    expect(section.getByText('Capotasto')).toBeInTheDocument()

    fireEvent.change(verse, { target: { value: lyric.replace('Sempre', 'Molto') } })
    expect(edited?.sections[0].lines[0].chords[0].offset).toBe(11)
    expect(edited?.source.text).toBe(lyric)
    expect(original.sections[0].lines[0].chords).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: 'Duplica Strofa 1' }))
    expect(edited?.sections).toHaveLength(2)
    expect(edited?.sections.map(({ lines }) => lines[0].chords[0].symbol)).toEqual(['Am', 'Am'])
    expect(edited?.sections[0].lines[0].chords[0].id).not.toBe(edited?.sections[1].lines[0].chords[0].id)
  })

  it('semplifica tutte le occorrenze dell’accordo anche nell’editor', async () => {
    const user = userEvent.setup()
    const original = createSong()
    const firstLine = createLine('Prima riga')
    const secondLine = createLine('Seconda riga')
    firstLine.chords = [{ id: 'first', symbol: 'Am7', offset: 0, locked: true }]
    secondLine.chords = [{ id: 'second', symbol: 'Am7', offset: 4, locked: false, beat: 1 }]
    original.sections[0].lines = [firstLine, secondLine]
    const chorus = createSection('chorus', 'Ritornello')
    const chorusLine = createLine('Ritornello')
    chorusLine.chords = [{ id: 'chorus', symbol: 'Am7', offset: 0, locked: false }]
    chorus.lines = [chorusLine]
    original.sections.push(chorus)

    function Workspace() {
      const [song, setSong] = useState(original)
      return (
        <>
          <ChordEditor song={song} onChange={setSong} />
          <SongbookPreview song={song} onChange={setSong} />
        </>
      )
    }

    render(<Workspace />)
    const verseDiagrams = within(screen.getByRole('group', { name: 'Accordi di Strofa 1' }))
    const chorusDiagrams = within(screen.getByRole('group', { name: 'Accordi di Ritornello' }))
    await user.click(verseDiagrams.getByRole('button', { name: 'Semplifica Am7' }))

    const verseEditor = within(screen.getByRole('region', { name: 'Strofa 1' }))
    const chorusEditor = within(screen.getByRole('region', { name: 'Ritornello' }))
    expect(verseEditor.getByRole('textbox', { name: 'Accordo 1 della riga 1' })).toHaveValue('Am')
    expect(verseEditor.getByRole('textbox', { name: 'Accordo 1 della riga 2' })).toHaveValue('Am')
    expect(chorusEditor.getByRole('textbox', { name: 'Accordo 1 della riga 1' })).toHaveValue('Am7')
    expect(verseDiagrams.getByRole('img', { name: 'Diteggiatura di Am' })).toBeVisible()
    expect(chorusDiagrams.getByRole('img', { name: 'Diteggiatura di Am7' })).toBeVisible()
  })
})
