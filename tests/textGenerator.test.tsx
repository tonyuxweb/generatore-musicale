// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TextGenerator } from '../src/components/TextGenerator'
import type { Song } from '../src/types/song'

afterEach(cleanup)

const poem = [
  'Sempre caro mi fu quest’ermo colle,',
  'e questa siepe, che da tanta parte',
  '',
  '[Ritornello]',
  'dell’ultimo orizzonte il guardo esclude.',
].join('\n')

describe('Generatore da testo', () => {
  it('genera più canzonieri e apre l’alternativa scelta conservando versi e impostazioni', async () => {
    const onOpenSong = vi.fn<(song: Song) => void>()
    const user = userEvent.setup()
    render(<TextGenerator onOpenSong={onOpenSong} />)

    await user.click(screen.getByRole('button', { name: 'Genera accordi' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Incolla o importa un testo')

    fireEvent.change(screen.getByLabelText('Testo'), { target: { value: poem } })
    await user.type(screen.getByLabelText('Titolo'), 'L’Infinito')
    await user.selectOptions(screen.getByLabelText('Atmosfera'), 'malinconico')
    await user.selectOptions(screen.getByLabelText('Genere musicale'), 'valzer')
    await user.click(screen.getByRole('button', { name: 'Genera accordi' }))

    const group = within(screen.getByRole('group', { name: 'Proposte armoniche' }))
    const [first, second, third] = group.getAllByRole('button')
    expect(first).toHaveAttribute('aria-pressed', 'true')
    expect(third).toBeVisible()
    await user.click(second)
    expect(second).toHaveAttribute('aria-pressed', 'true')
    expect(first).toHaveAttribute('aria-pressed', 'false')

    const preview = within(screen.getByRole('article', { name: 'Anteprima del canzoniere' }))
    expect(preview.getByRole('heading', { name: 'Ritornello' })).toBeVisible()
    expect(preview.getByText('Sempre caro mi fu quest’ermo colle,')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Apri nell’editor' }))

    const song = onOpenSong.mock.calls[0][0]
    expect(song.metadata).toMatchObject({ title: 'L’Infinito', mood: 'malinconico', genre: 'valzer', timeSignature: '3/4' })
    expect(song.source.text).toBe(poem)
    expect(song.sections[0].lines[0].chords).toHaveLength(1)

    await user.selectOptions(screen.getByLabelText('Atmosfera'), 'gioioso')
    expect(screen.queryByRole('group', { name: 'Proposte armoniche' })).not.toBeInTheDocument()
  })

  it('decodifica un TXT e mantiene a parte le terminazioni di riga originali', async () => {
    const user = userEvent.setup()
    const onOpenSong = vi.fn<(song: Song) => void>()
    const source = poem.replaceAll('\n', '\r\n')
    const bytes = new TextEncoder().encode(source)
    const file = new File([bytes], 'L’Infinito.txt', { type: 'text/plain' })
    Object.defineProperty(file, 'arrayBuffer', { value: async () => bytes.buffer })

    render(<TextGenerator onOpenSong={onOpenSong} />)
    fireEvent.change(screen.getByLabelText('File TXT da importare'), { target: { files: [file] } })
    await waitFor(() => expect(screen.getByLabelText('Testo')).toHaveValue(poem))
    await user.click(screen.getByRole('button', { name: 'Genera accordi' }))
    await user.click(screen.getByRole('button', { name: 'Apri nell’editor' }))
    expect(onOpenSong.mock.calls[0][0]).toMatchObject({
      metadata: { title: 'L’Infinito' },
      source: { format: 'txt', text: source },
    })
  })
})
