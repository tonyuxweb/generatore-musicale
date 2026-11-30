// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import userEvent from '@testing-library/user-event'
import { STRUMMING_PATTERNS } from '../src/data/strummingPatterns'
import { StrummingPatterns } from '../src/components/StrummingPatterns'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Pattern di strumming', () => {
  it('mostra pattern in 3/4 e 4/4 con la scansione corretta', () => {
    render(<StrummingPatterns />)

    for (const pattern of STRUMMING_PATTERNS) {
      const steps = screen.getByRole('group', { name: `Pennate di ${pattern.name}` })
      expect(steps.querySelectorAll('.strumming-step')).toHaveLength(pattern.strokes.length)
      expect(screen.getByRole('button', { name: `Ascolta ${pattern.name}` })).toBeVisible()
    }
    expect(STRUMMING_PATTERNS.filter(({ meter }) => meter === '4/4')).toHaveLength(4)
    expect(STRUMMING_PATTERNS.filter(({ meter }) => meter === '3/4')).toHaveLength(2)
    expect(screen.getAllByText('4/4')).toHaveLength(4)
    expect(screen.getAllByText('3/4')).toHaveLength(2)
  })

  it('segnala esplicitamente quando il browser non supporta l’audio', async () => {
    vi.stubGlobal('AudioContext', undefined)
    const user = userEvent.setup()
    render(<StrummingPatterns />)

    await user.click(screen.getByRole('button', { name: 'Ascolta Pop semplice' }))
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
    const source = { ...node(), buffer: null as unknown }
    const filter = { ...node(), type: '', frequency: { setValueAtTime: vi.fn() } }
    const gain = {
      ...node(),
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    }

    class MockAudioContext {
      state = 'suspended'
      sampleRate = 44100
      currentTime = 0
      destination = {}
      resume = vi.fn(async () => { this.state = 'running' })
      close = vi.fn(async () => { this.state = 'closed' })
      createBuffer = vi.fn((_channels: number, length: number) => ({
        getChannelData: () => new Float32Array(length),
      }))
      createBufferSource = vi.fn(() => source)
      createBiquadFilter = vi.fn(() => filter)
      createGain = vi.fn(() => gain)

      constructor() {
        contexts.push(this)
      }
    }

    vi.stubGlobal('AudioContext', MockAudioContext)
    render(<StrummingPatterns />)
    await user.click(screen.getByRole('button', { name: 'Ascolta Pop semplice' }))

    expect(await screen.findByText('In riproduzione: Pop semplice.')).toBeVisible()
    expect(source.start).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Ferma Pop semplice' }))
    await waitFor(() => expect(contexts[0].close).toHaveBeenCalledOnce())
  })
})
