import { useCallback, useEffect, useRef, useState } from 'react'
import { CircleStop, Play } from 'lucide-react'
import {
  advanceSpeedTrainer, createSpeedTrainerState, createTempoRamp, estimateRampSeconds, isSilentSpeedTrainerBar,
  lowerSpeedTrainerTempo, SPEED_TRAINER_PRESETS,
} from '../../data/speedTrainer'
import type { SpeedTrainerSettings, SpeedTrainerState } from '../../data/speedTrainer'
import './SpeedTrainer.css'

const bestsStorageKey = 'songbook-speed-trainer-bests'

function playClick(context: AudioContext, accented: boolean) {
  const time = context.currentTime
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(accented ? 1050 : 760, time)
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.exponentialRampToValueAtTime(accented ? 0.32 : 0.2, time + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.075)
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start(time)
  oscillator.stop(time + 0.08)
}

function audioError(cause: unknown): string {
  return cause instanceof Error ? `Metronomo non riuscito: ${cause.message}` : 'Metronomo non riuscito.'
}

function nameKey(name: string): string {
  return name.trim().toLocaleLowerCase()
}

function parseBests(raw: string | null): Record<string, number> {
  if (!raw) return {}
  const parsed: unknown = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('I dati dei record salvati non sono validi.')
  }
  const bests: Record<string, number> = {}
  for (const [name, bpm] of Object.entries(parsed)) {
    if (!name || typeof bpm !== 'number' || !Number.isInteger(bpm) || bpm < 30 || bpm > 240) {
      throw new Error('I dati dei record salvati non sono validi.')
    }
    bests[name] = bpm
  }
  return bests
}

function formatDuration(seconds: number): string {
  const rounded = Math.round(seconds)
  const minutes = Math.floor(rounded / 60)
  const remainder = rounded % 60
  return minutes > 0 ? `${minutes} min ${remainder} s` : `${remainder} s`
}

interface SessionRuntime {
  id: number
  name: string
  settings: SpeedTrainerSettings
  state: SpeedTrainerState
}

export function SpeedTrainer() {
  const [exercise, setExercise] = useState('')
  const [startBpm, setStartBpm] = useState(80)
  const [targetBpm, setTargetBpm] = useState(120)
  const [stepBpm, setStepBpm] = useState(4)
  const [barsPerTempo, setBarsPerTempo] = useState(4)
  const [beatsPerBar, setBeatsPerBar] = useState(4)
  const [playBars, setPlayBars] = useState(4)
  const [silentBars, setSilentBars] = useState(0)
  const [running, setRunning] = useState(false)
  const [starting, setStarting] = useState(false)
  const [held, setHeld] = useState(false)
  const [currentBpm, setCurrentBpm] = useState(startBpm)
  const [currentBeat, setCurrentBeat] = useState(0)
  const [currentBar, setCurrentBar] = useState(0)
  const [completedBars, setCompletedBars] = useState(0)
  const [silent, setSilent] = useState(false)
  const [bests, setBests] = useState<Record<string, number>>({})
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const audio = useRef<AudioContext | null>(null)
  const timer = useRef<number | null>(null)
  const runtime = useRef<SessionRuntime | null>(null)
  const runId = useRef(0)
  const runningRef = useRef(false)
  const startingRef = useRef(false)
  const heldRef = useRef(false)
  const bestsRef = useRef(bests)

  const settings: SpeedTrainerSettings = {
    startBpm, targetBpm, stepBpm, barsPerTempo, beatsPerBar, playBars, silentBars,
  }
  const ramp = createTempoRamp(startBpm, targetBpm, stepBpm)
  const settingsError = !Number.isInteger(startBpm) || startBpm < 30 || startBpm > 240
    ? 'Il tempo iniziale deve essere tra 30 e 240 BPM.'
    : !Number.isInteger(targetBpm) || targetBpm < startBpm || targetBpm > 240
      ? 'Il traguardo deve essere uguale o superiore al tempo iniziale, fino a 240 BPM.'
      : !Number.isInteger(stepBpm) || stepBpm < 1 || stepBpm > 10
        ? 'L’incremento deve essere tra 1 e 10 BPM.'
        : !Number.isInteger(barsPerTempo) || barsPerTempo < 1 || barsPerTempo > 32
          ? 'Scegli da 1 a 32 battute per ogni tempo.'
          : !Number.isInteger(beatsPerBar) || (beatsPerBar !== 3 && beatsPerBar !== 4)
            ? 'Scegli un metro in 3/4 o 4/4.'
            : !Number.isInteger(playBars) || playBars < 1 || playBars > 16
              ? 'Le battute con click devono essere tra 1 e 16.'
              : !Number.isInteger(silentBars) || silentBars < 0 || silentBars > 16
                ? 'Le battute senza click devono essere tra 0 e 16.'
                : ''
  const estimate = settingsError ? 0 : estimateRampSeconds(settings)
  const bestKey = nameKey(exercise)
  const best = bestKey ? bests[bestKey] : undefined

  useEffect(() => {
    try {
      const saved = parseBests(window.localStorage.getItem(bestsStorageKey))
      bestsRef.current = saved
      setBests(saved)
    } catch (cause) {
      setError(cause instanceof Error
        ? `Impossibile leggere i record: ${cause.message}`
        : 'Impossibile leggere i record salvati.')
    }
  }, [])

  const saveBest = useCallback((name: string, bpm: number) => {
    const key = nameKey(name)
    if (!key || bpm <= (bestsRef.current[key] ?? 0)) return
    const updated = { ...bestsRef.current, [key]: bpm }
    bestsRef.current = updated
    setBests(updated)
    try {
      window.localStorage.setItem(bestsStorageKey, JSON.stringify(updated))
    } catch (cause) {
      setError(cause instanceof Error
        ? `Record aggiornato solo per questa sessione: ${cause.message}`
        : 'Record aggiornato solo per questa sessione; salvataggio locale non riuscito.')
    }
  }, [])

  const closeAudio = useCallback((context: AudioContext | null) => {
    if (!context || context.state === 'closed') return
    void context.close().catch((cause: unknown) => setError(audioError(cause)))
  }, [])

  const endSession = useCallback((message: string) => {
    runId.current++
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
    runtime.current = null
    runningRef.current = false
    heldRef.current = false
    setRunning(false)
    setHeld(false)
    setCurrentBeat(0)
    setSilent(false)
    setStatus(message)
    const context = audio.current
    audio.current = null
    closeAudio(context)
  }, [closeAudio])

  const startSession = useCallback(async () => {
    if (runningRef.current || startingRef.current) return
    if (settingsError) {
      setError(settingsError)
      return
    }
    setError('')
    setStatus('')
    const name = exercise.trim() || 'Esercizio senza nome'
    const AudioContextConstructor = window.AudioContext
    if (typeof AudioContextConstructor !== 'function') {
      setError('Il metronomo audio non è supportato da questo browser.')
      return
    }

    startingRef.current = true
    setStarting(true)
    let context: AudioContext | null = null
    try {
      context = new AudioContextConstructor()
      await context.resume()
      const id = ++runId.current
      const sessionSettings = { ...settings }
      runtime.current = {
        id,
        name,
        settings: sessionSettings,
        state: createSpeedTrainerState(startBpm),
      }
      audio.current = context
      runningRef.current = true
      heldRef.current = false
      setHeld(false)
      setCurrentBpm(startBpm)
      setCurrentBeat(0)
      setCurrentBar(0)
      setCompletedBars(0)
      setRunning(true)

      const tick = () => {
        const session = runtime.current
        const activeAudio = audio.current
        if (!session || session.id !== id || !activeAudio || runId.current !== id) return
        const isSilent = isSilentSpeedTrainerBar(session.state, session.settings)
        try {
          if (!isSilent) playClick(activeAudio, session.state.beatIndex === 0)
        } catch (cause) {
          setError(audioError(cause))
          endSession('Allenamento interrotto per un errore audio.')
          return
        }
        setCurrentBeat(session.state.beatIndex + 1)
        setCurrentBar(session.state.barIndex + 1)
        setSilent(isSilent)
        const nextState = advanceSpeedTrainer(session.state, session.settings, heldRef.current)
        if (nextState.completedBars > session.state.completedBars) {
          saveBest(session.name, session.state.bpm)
          setCompletedBars(nextState.completedBars)
        }
        session.state = nextState
        setCurrentBpm(nextState.bpm)
        if (nextState.finished) {
          endSession(`Traguardo raggiunto: ${nextState.bpm} BPM per ${session.name}.`)
          return
        }
        timer.current = window.setTimeout(tick, 60_000 / nextState.bpm)
      }

      tick()
    } catch (cause) {
      if (audio.current === context) audio.current = null
      closeAudio(context)
      setError(audioError(cause))
      setStatus('Allenamento non avviato.')
    } finally {
      startingRef.current = false
      setStarting(false)
    }
  }, [barsPerTempo, beatsPerBar, closeAudio, endSession, exercise, playBars, saveBest, settings, settingsError, silentBars, startBpm, stepBpm, targetBpm])

  const stopSession = useCallback(() => {
    if (runningRef.current) endSession('Allenamento fermato.')
  }, [endSession])

  const toggleHold = useCallback(() => {
    if (!runningRef.current) return
    heldRef.current = !heldRef.current
    setHeld(heldRef.current)
    setStatus(heldRef.current ? 'Tempo mantenuto: il click continua senza aumentare.' : 'Incrementi riattivati.')
  }, [])

  const lowerTempo = useCallback(() => {
    const session = runtime.current
    if (!session) return
    session.state = lowerSpeedTrainerTempo(session.state, session.settings)
    setCurrentBpm(session.state.bpm)
    setStatus(session.state.bpm === session.settings.startBpm
      ? 'Sei al tempo iniziale.'
      : `Tempo ridotto a ${session.state.bpm} BPM.`)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, select, textarea, button'))) return
      if (event.code === 'Space') {
        event.preventDefault()
        if (runningRef.current) stopSession()
        else void startSession()
      } else if (event.key.toLowerCase() === 'h' && runningRef.current) {
        event.preventDefault()
        toggleHold()
      } else if (event.key.toLowerCase() === 'b' && runningRef.current) {
        event.preventDefault()
        lowerTempo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lowerTempo, startSession, stopSession, toggleHold])

  useEffect(() => () => {
    runId.current++
    if (timer.current !== null) window.clearTimeout(timer.current)
    const context = audio.current
    audio.current = null
    if (context && context.state !== 'closed') {
      void context.close().catch((cause: unknown) => console.error(audioError(cause)))
    }
  }, [])

  function applyPreset(presetId: string) {
    const preset = SPEED_TRAINER_PRESETS.find(({ id }) => id === presetId)
    if (!preset) return
    setStartBpm(preset.startBpm)
    setTargetBpm(preset.targetBpm)
    setStepBpm(preset.stepBpm)
    setBarsPerTempo(preset.barsPerTempo)
    setStatus(`Preset ${preset.label} selezionato.`)
    setError('')
  }

  return (
    <>
      <header className="page-heading">
        <div>
          <h1>Allenamento velocità</h1>
          <p>Un metronomo che aumenta gradualmente il tempo mentre ti alleni.</p>
        </div>
      </header>

      <section className="card speed-trainer-presets" aria-label="Preset di allenamento">
        <div>
          <h2>Parti da un preset</h2>
          <p>Puoi personalizzare ogni valore prima di iniziare.</p>
        </div>
        <div className="speed-preset-buttons">
          {SPEED_TRAINER_PRESETS.map((preset) => (
            <button type="button" className="button button-secondary" key={preset.id}
              disabled={running || starting} onClick={() => applyPreset(preset.id)}>
              {preset.label}<span>{preset.startBpm} → {preset.targetBpm} BPM</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card speed-trainer-settings" aria-label="Impostazioni dell’allenamento">
        <label className="speed-setting-exercise">
          <span>Esercizio o sezione</span>
          <input className="input" type="text" maxLength={60} value={exercise}
            placeholder="Per esempio: scala di Do"
            disabled={running || starting}
            onChange={(event) => setExercise(event.currentTarget.value)} />
        </label>
        <label>
          <span>Tempo iniziale (BPM)</span>
          <input className="input" type="number" min={30} max={240} step={1} value={startBpm}
            disabled={running || starting}
            onChange={(event) => setStartBpm(Number(event.currentTarget.value))} />
        </label>
        <label>
          <span>Traguardo (BPM)</span>
          <input className="input" type="number" min={30} max={240} step={1} value={targetBpm}
            disabled={running || starting}
            onChange={(event) => setTargetBpm(Number(event.currentTarget.value))} />
        </label>
        <label>
          <span>Incremento (BPM)</span>
          <input className="input" type="number" min={1} max={10} step={1} value={stepBpm}
            disabled={running || starting}
            onChange={(event) => setStepBpm(Number(event.currentTarget.value))} />
        </label>
        <label>
          <span>Battute per tempo</span>
          <input className="input" type="number" min={1} max={32} step={1} value={barsPerTempo}
            disabled={running || starting}
            onChange={(event) => setBarsPerTempo(Number(event.currentTarget.value))} />
        </label>
        <label>
          <span>Metro</span>
          <select className="input" value={beatsPerBar} disabled={running || starting}
            onChange={(event) => setBeatsPerBar(Number(event.currentTarget.value))}>
            <option value={4}>4/4</option>
            <option value={3}>3/4</option>
          </select>
        </label>
        <label>
          <span>Battute con click</span>
          <input className="input" type="number" min={1} max={16} step={1} value={playBars}
            disabled={running || starting}
            onChange={(event) => setPlayBars(Number(event.currentTarget.value))} />
        </label>
        <label>
          <span>Battute senza click</span>
          <input className="input" type="number" min={0} max={16} step={1} value={silentBars}
            disabled={running || starting}
            onChange={(event) => setSilentBars(Number(event.currentTarget.value))} />
        </label>
      </section>

      <p className="speed-ramp-summary">
        {settingsError
          ? settingsError
          : `${ramp.length} tempi · circa ${formatDuration(estimate)} per raggiungere ${targetBpm} BPM`}
      </p>

      {error && <p className="status-message status-error" role="alert">{error}</p>}

      <section className="card speed-trainer-live" aria-label="Controlli del metronomo">
        <div className="speed-current-tempo">
          <span>{running ? 'Tempo attuale' : 'Pronto a partire'}</span>
          <strong>{running ? currentBpm : startBpm}<small> BPM</small></strong>
          <span>Obiettivo {targetBpm} BPM</span>
        </div>
        <div className="speed-beat-display" role="group" aria-label={`Battuta ${beatsPerBar}/4`}>
          {Array.from({ length: beatsPerBar }, (_, index) => (
            <span className={`speed-beat ${running && currentBeat === index + 1 ? 'speed-beat-active' : ''}`}
              key={index} aria-current={running && currentBeat === index + 1 ? 'step' : undefined}>
              {index + 1}
            </span>
          ))}
        </div>
        <div className="speed-session-summary">
          <p>{running
            ? `Battuta ${currentBar} · ${completedBars} completate · ${Math.min(completedBars, barsPerTempo)} di ${barsPerTempo} al tempo attuale`
            : best !== undefined ? `Record per ${exercise.trim() || 'questo esercizio'}: ${best} BPM` : 'I record sono salvati su questo dispositivo per ogni esercizio.'}</p>
          {running && <p>{silent ? 'Battuta senza click: continua a tempo.' : 'Click attivo.'}</p>}
        </div>
        <div className="speed-trainer-actions">
          <button type="button" className="button button-primary" disabled={starting || (!running && !!settingsError)}
            onClick={() => running ? stopSession() : void startSession()}>
            {running ? <CircleStop size={17} /> : <Play size={17} />}
            {starting ? 'Preparazione…' : running ? 'Ferma' : 'Avvia allenamento'}
          </button>
          <button type="button" className="button button-secondary" aria-pressed={held}
            disabled={!running} onClick={toggleHold}>
            {held ? 'Riprendi incrementi' : 'Mantieni tempo'}
          </button>
          <button type="button" className="button button-secondary" disabled={!running || currentBpm <= startBpm}
            onClick={lowerTempo}>Troppo veloce</button>
        </div>
        <p className="speed-keyboard-hints">
          <kbd>Spazio</kbd> avvia o ferma · <kbd>H</kbd> mantiene il tempo · <kbd>B</kbd> abbassa di un passo
        </p>
        <p className="speed-trainer-status" role="status" aria-live="polite">
          {status || (held ? 'Incrementi in pausa; il metronomo continua.' : '')}
        </p>
      </section>

      <section className="speed-trainer-guide">
        <h2>Come usarlo</h2>
        <ol>
          <li>Imposta un tempo a cui riesci a suonare il passaggio con precisione.</li>
          <li>Scegli un piccolo incremento e lascia abbastanza battute per consolidare ogni velocità.</li>
          <li>Se perdi pulizia, usa <strong>Troppo veloce</strong> per scendere di un passo o mantieni il tempo.</li>
          <li>Le battute senza click aiutano a verificare se riesci a mantenere il ritmo da solo.</li>
        </ol>
      </section>
    </>
  )
}
