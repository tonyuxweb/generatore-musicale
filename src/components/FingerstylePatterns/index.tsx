import { useEffect, useRef, useState } from 'react'
import { CircleStop, Play } from 'lucide-react'
import { FINGERSTYLE_PATTERNS } from '../../data/fingerstylePatterns'
import type { FingerstyleFinger, GuitarString } from '../../data/fingerstylePatterns'
import './FingerstylePatterns.css'

const fingerNames: Record<FingerstyleFinger, string> = {
  P: 'Pollice',
  i: 'Indice',
  m: 'Medio',
  a: 'Anulare',
}

const stringFrequencies: Record<GuitarString, number> = {
  1: 329.63,
  2: 246.94,
  3: 196,
  4: 146.83,
  5: 110,
  6: 82.41,
}

function pluckSound(context: AudioContext, string: GuitarString) {
  const now = context.currentTime
  const oscillator = context.createOscillator()
  const filter = context.createBiquadFilter()
  const gain = context.createGain()
  oscillator.type = 'triangle'
  oscillator.frequency.setValueAtTime(stringFrequencies[string], now)
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(string <= 3 ? 2500 : 1400, now)
  gain.gain.setValueAtTime(0.14, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
  oscillator.connect(filter).connect(gain).connect(context.destination)
  oscillator.start(now)
  oscillator.stop(now + 0.23)
}

function audioError(cause: unknown): string {
  return cause instanceof Error ? `Anteprima audio non riuscita: ${cause.message}` : 'Anteprima audio non riuscita.'
}

export function FingerstylePatterns() {
  const [tempo, setTempo] = useState(72)
  const [playingPattern, setPlayingPattern] = useState<string | null>(null)
  const [activeStep, setActiveStep] = useState(-1)
  const [error, setError] = useState('')
  const audio = useRef<AudioContext | null>(null)
  const interval = useRef<number | null>(null)
  const request = useRef(0)

  function stop() {
    request.current++
    if (interval.current !== null) window.clearInterval(interval.current)
    interval.current = null
    const context = audio.current
    audio.current = null
    if (context && context.state !== 'closed') {
      void context.close().catch((cause: unknown) => setError(audioError(cause)))
    }
    setPlayingPattern(null)
    setActiveStep(-1)
  }

  useEffect(() => () => {
    if (interval.current !== null) window.clearInterval(interval.current)
    const context = audio.current
    if (context && context.state !== 'closed') {
      void context.close().catch((cause: unknown) => console.error(audioError(cause)))
    }
  }, [])

  async function play(patternId: string) {
    const pattern = FINGERSTYLE_PATTERNS.find(({ id }) => id === patternId)
    if (!pattern) return
    stop()
    setError('')

    const AudioContextConstructor = window.AudioContext
    if (typeof AudioContextConstructor !== 'function') {
      setError('L’anteprima audio non è supportata da questo browser.')
      return
    }

    let context: AudioContext
    try {
      context = new AudioContextConstructor()
    } catch (cause) {
      setError(audioError(cause))
      return
    }
    audio.current = context
    const playRequest = request.current
    try {
      await context.resume()
      if (request.current !== playRequest) {
        await context.close()
        return
      }
      let step = 0
      const advance = () => {
        setActiveStep(step)
        try {
          pluckSound(context, pattern.steps[step].string)
        } catch (cause) {
          setError(audioError(cause))
          stop()
          return
        }
        step = (step + 1) % pattern.steps.length
      }
      setPlayingPattern(pattern.id)
      advance()
      interval.current = window.setInterval(advance, 30_000 / tempo)
    } catch (cause) {
      if (audio.current === context) {
        audio.current = null
        void context.close().catch((closeCause: unknown) => console.error(audioError(closeCause)))
        setError(audioError(cause))
        setPlayingPattern(null)
        setActiveStep(-1)
      }
    }
  }

  return (
    <>
      <header className="page-heading">
        <div>
          <h1>Pattern fingerstyle</h1>
          <p>Segui le dita e le corde, poi ascolta ogni arpeggio all’orecchio.</p>
        </div>
      </header>

      <section className="card fingerstyle-toolbar" aria-label="Impostazioni anteprima fingerstyle">
        <label>
          <span>Tempo di prova</span>
          <input className="input" type="range" min={50} max={140} step={1} value={tempo}
            aria-label="Tempo di prova" disabled={playingPattern !== null}
            onChange={(event) => setTempo(Number(event.currentTarget.value))} />
        </label>
        <strong>{tempo} BPM</strong>
        <p>Ogni colonna rappresenta un ottavo · P pollice · i indice · m medio · a anulare.</p>
      </section>

      {error && <p className="status-message status-error" role="alert">{error}</p>}

      <div className="fingerstyle-pattern-list">
        {FINGERSTYLE_PATTERNS.map((pattern) => {
          const playing = playingPattern === pattern.id
          return (
            <article className="card fingerstyle-pattern" key={pattern.id}>
              <header>
                <div>
                  <h2>{pattern.name}</h2>
                  <span>{pattern.meter}</span>
                </div>
                <button type="button" className={`button ${playing ? 'button-secondary' : 'button-primary'}`}
                  aria-label={playing ? `Ferma ${pattern.name}` : `Ascolta ${pattern.name}`}
                  onClick={() => playing ? stop() : void play(pattern.id)}>
                  {playing ? <CircleStop size={16} /> : <Play size={16} />}
                  {playing ? 'Ferma' : 'Ascolta'}
                </button>
              </header>
              <p>{pattern.description}</p>
              <div className="fingerstyle-steps" role="group" aria-label={`Diteggiatura di ${pattern.name}`}
                style={{ gridTemplateColumns: `repeat(${pattern.steps.length}, minmax(0, 1fr))` }}>
                {pattern.steps.map(({ finger, string }, index) => {
                  const step = playing && activeStep === index
                  const beat = index % 2 === 0 ? index / 2 + 1 : '&'
                  return (
                    <div className={`fingerstyle-step ${step ? 'fingerstyle-step-active' : ''}`} key={index}
                      role="group" aria-current={step ? 'step' : undefined}
                      aria-label={`${beat}: ${fingerNames[finger]}, ${string}ª corda`}>
                      <span>{beat}</span>
                      <strong aria-hidden="true">{finger}</strong>
                      <small>{string}ª corda</small>
                    </div>
                  )
                })}
              </div>
            </article>
          )
        })}
      </div>
      <p className="fingerstyle-status" role="status" aria-live="polite">
        {playingPattern ? `In riproduzione: ${FINGERSTYLE_PATTERNS.find(({ id }) => id === playingPattern)?.name}.` : ''}
      </p>
    </>
  )
}
