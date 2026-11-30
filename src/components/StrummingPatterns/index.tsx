import { useEffect, useRef, useState } from 'react'
import { CircleStop, Play } from 'lucide-react'
import { STRUMMING_PATTERNS } from '../../data/strummingPatterns'
import type { StrumStroke } from '../../data/strummingPatterns'
import './StrummingPatterns.css'

function strokeSound(context: AudioContext, stroke: Exclude<StrumStroke, 'rest'>) {
  const length = Math.floor(context.sampleRate * 0.09)
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let index = 0; index < samples.length; index++) {
    samples[index] = (Math.random() * 2 - 1) * Math.exp(-index / (length * 0.16))
  }

  const source = context.createBufferSource()
  const filter = context.createBiquadFilter()
  const gain = context.createGain()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(stroke === 'down' ? 1450 : 2800, context.currentTime)
  gain.gain.setValueAtTime(stroke === 'down' ? 0.16 : 0.11, context.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.09)
  source.buffer = buffer
  source.connect(filter).connect(gain).connect(context.destination)
  source.start()
  source.stop(context.currentTime + 0.1)
}

function audioError(cause: unknown): string {
  return cause instanceof Error ? `Anteprima audio non riuscita: ${cause.message}` : 'Anteprima audio non riuscita.'
}

export function StrummingPatterns() {
  const [tempo, setTempo] = useState(90)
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
    const pattern = STRUMMING_PATTERNS.find(({ id }) => id === patternId)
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
        const stroke = pattern.strokes[step]
        if (stroke !== 'rest') {
          try {
            strokeSound(context, stroke)
          } catch (cause) {
            setError(audioError(cause))
            stop()
            return
          }
        }
        step = (step + 1) % pattern.strokes.length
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
          <h1>Pattern di strumming</h1>
          <p>Consulta i ritmi, osserva le pennate e ascolta l’anteprima.</p>
        </div>
      </header>

      <section className="card strumming-toolbar" aria-label="Impostazioni anteprima">
        <label>
          <span>Tempo di prova</span>
          <input className="input" type="range" min={50} max={180} step={1} value={tempo}
            aria-label="Tempo di prova" disabled={playingPattern !== null}
            onChange={(event) => setTempo(Number(event.currentTarget.value))} />
        </label>
        <strong>{tempo} BPM</strong>
        <p>Ogni colonna rappresenta un ottavo. ↓ pennata in giù · ↑ pennata in su · — pausa.</p>
      </section>

      {error && <p className="status-message status-error" role="alert">{error}</p>}

      <div className="strumming-pattern-list">
        {STRUMMING_PATTERNS.map((pattern) => {
          const playing = playingPattern === pattern.id
          return (
            <article className="card strumming-pattern" key={pattern.id}>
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
              <div className="strumming-steps" role="group" aria-label={`Pennate di ${pattern.name}`}
                style={{ gridTemplateColumns: `repeat(${pattern.strokes.length}, minmax(0, 1fr))` }}>
                {pattern.strokes.map((stroke, index) => {
                  const step = playing && activeStep === index
                  const symbol = stroke === 'down' ? '↓' : stroke === 'up' ? '↑' : '—'
                  const label = stroke === 'down' ? 'Giù' : stroke === 'up' ? 'Su' : 'Pausa'
                  return (
                    <div className={`strumming-step ${step ? 'strumming-step-active' : ''}`} key={index} role="group"
                      aria-current={step ? 'step' : undefined} aria-label={`${index % 2 === 0 ? index / 2 + 1 : '&'}: ${label}`}>
                      <span>{index % 2 === 0 ? index / 2 + 1 : '&'}</span>
                      <strong aria-hidden="true">{symbol}</strong>
                      <small>{label}</small>
                    </div>
                  )
                })}
              </div>
            </article>
          )
        })}
      </div>
      <p className="strumming-status" role="status" aria-live="polite">
        {playingPattern ? `In riproduzione: ${STRUMMING_PATTERNS.find(({ id }) => id === playingPattern)?.name}.` : ''}
      </p>
    </>
  )
}
