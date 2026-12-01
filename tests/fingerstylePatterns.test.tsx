// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import userEvent from '@testing-library/user-event'
import { FINGERSTYLE_PATTERNS } from '../src/data/fingerstylePatterns'
import { FingerstylePatterns } from '../src/components/FingerstylePatterns'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Pattern fingerstyle', () => {
  it('mostra diteggiature e scansione per i metri ternario e quaternario', () => {
    render(<FingerstylePatterns />)

    for (const pattern of FINGERSTYLE_PATTERNS) {
      const steps = screen.getByRole('group', { name: `Diteggiatura di ${pattern.name}` })
      expect(steps.querySelectorAll('.fingerstyle-step')).toHaveLength(pattern.steps.length)
      expect(screen.getByRole('button', { name: `Ascolta ${pattern.name}` })).toBeVisible()
    }
    expect(FINGERSTYLE_PATTERNS.filter(({ meter }) => meter === '4/4')).toHaveLength(3)
    expect(FINGERSTYLE_PATTERNS.filter(({ meter }) => meter === '3/4')).toHaveLength(2)
    expect(screen.getByText(/P pollice/)).toBeVisible()
  })

  it('segnala esplicitamente quando il browser non supporta l’audio', async () => {
    vi.stubGlobal('AudioContext', undefined)
    const user = userEvent.setup()
    render(<FingerstylePatterns />)

    await user.click(screen.getByRole('button', { name: 'Ascolta Arpeggio classico' }))
    expect(screen.getByRole('alert')).toHaveTextContent('non è supportata')
  })

  it('riproduce e arresta l’anteprima del pattern', async () => {
    const user = userEvent.setup()
    const contexts: MockAudioContext[] = []
    const node = () => ({
      connect: vi.fn().mockReturnThis(),
      start: vi.fn(),
      stop: vi.fn(),
    })
    const oscillator = { ...node(), type: '', frequency: { setValueAtTime: vi.fn() } }
    const filter = { ...node(), type: '', frequency: { setValueAtTime: vi.fn() } }
    const gain = {
      ...node(),
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    }

    class MockAudioContext {
      state = 'suspended'
      currentTime = 0
      destination = {}
      resume = vi.fn(async () => { this.state = 'running' })
      close = vi.fn(async () => { this.state = 'closed' })
      createOscillator = vi.fn(() => oscillator)
      createBiquadFilter = vi.fn(() => filter)
      createGain = vi.fn(() => gain)

      constructor() {
        contexts.push(this)
      }
    }

    vi.stubGlobal('AudioContext', MockAudioContext)
    render(<FingerstylePatterns />)
    await user.click(screen.getByRole('button', { name: 'Ascolta Arpeggio classico' }))

    expect(await screen.findByText('In riproduzione: Arpeggio classico.')).toBeVisible()
    expect(oscillator.start).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Ferma Arpeggio classico' }))
    await waitFor(() => expect(contexts[0].close).toHaveBeenCalledOnce())
  })
})
