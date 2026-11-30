// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import userEvent from '@testing-library/user-event'
import { ChordLibrary } from '../src/components/ChordLibrary'
import { GUITAR_CHORD_CATALOG } from '../src/data/chordCatalog'

afterEach(cleanup)

describe('Raccolta accordi', () => {
  it('organizza gli accordi comuni in livelli e mostra forme facili e intermedie', () => {
    render(<ChordLibrary />)

    expect(screen.getByRole('heading', { name: 'Facili' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Intermedi' })).toBeVisible()
    expect(screen.getByRole('article', { name: 'Accordo C' })).toBeVisible()
    expect(screen.getByRole('article', { name: 'Accordo F' })).toBeVisible()
    expect(GUITAR_CHORD_CATALOG.length).toBeGreaterThan(30)
  })

  it('filtra la raccolta per accordo e comunica quando non trova risultati', async () => {
    const user = userEvent.setup()
    render(<ChordLibrary />)
    const search = screen.getByRole('searchbox', { name: 'Cerca un accordo' })

    await user.type(search, 'Cadd9')
    expect(screen.getByRole('article', { name: 'Accordo Cadd9' })).toBeVisible()
    expect(screen.queryByRole('article', { name: 'Accordo Am' })).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'nessuno')
    expect(screen.getByRole('status')).toHaveTextContent('Nessun accordo trovato.')
  })
})
