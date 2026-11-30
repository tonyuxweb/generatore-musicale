export interface SpeedTrainerPreset {
  id: string
  label: string
  startBpm: number
  targetBpm: number
  stepBpm: number
  barsPerTempo: number
}

export const SPEED_TRAINER_PRESETS: SpeedTrainerPreset[] = [
  { id: 'gentle', label: 'Graduale', startBpm: 60, targetBpm: 90, stepBpm: 2, barsPerTempo: 4 },
  { id: 'steady', label: 'Regolare', startBpm: 80, targetBpm: 120, stepBpm: 4, barsPerTempo: 4 },
  { id: 'push', label: 'Sprint', startBpm: 100, targetBpm: 160, stepBpm: 5, barsPerTempo: 2 },
]

export interface SpeedTrainerSettings {
  startBpm: number
  targetBpm: number
  stepBpm: number
  barsPerTempo: number
  beatsPerBar: number
  playBars: number
  silentBars: number
}

export interface SpeedTrainerState {
  bpm: number
  beatIndex: number
  barIndex: number
  barsAtTempo: number
  completedBars: number
  finished: boolean
}

export function createTempoRamp(startBpm: number, targetBpm: number, stepBpm: number): number[] {
  if (!Number.isInteger(startBpm) || !Number.isInteger(targetBpm) || !Number.isInteger(stepBpm)
    || startBpm < 30 || targetBpm < startBpm || targetBpm > 240 || stepBpm < 1 || stepBpm > 10) return []

  const ramp = [startBpm]
  while (ramp[ramp.length - 1] < targetBpm) {
    ramp.push(Math.min(targetBpm, ramp[ramp.length - 1] + stepBpm))
  }
  return ramp
}

export function estimateRampSeconds(settings: SpeedTrainerSettings): number {
  const tempos = createTempoRamp(settings.startBpm, settings.targetBpm, settings.stepBpm)
  if (tempos.length === 0) return 0
  return tempos.reduce((seconds, bpm) =>
    seconds + settings.barsPerTempo * settings.beatsPerBar * 60 / bpm, 0)
}

export function createSpeedTrainerState(startBpm: number): SpeedTrainerState {
  return { bpm: startBpm, beatIndex: 0, barIndex: 0, barsAtTempo: 0, completedBars: 0, finished: false }
}

export function advanceSpeedTrainer(
  state: SpeedTrainerState,
  settings: SpeedTrainerSettings,
  held = false,
): SpeedTrainerState {
  if (state.finished) return state
  if (state.beatIndex < settings.beatsPerBar - 1) {
    return { ...state, beatIndex: state.beatIndex + 1 }
  }

  const barsAtTempo = state.barsAtTempo + 1
  const completedBars = state.completedBars + 1
  if (held || barsAtTempo < settings.barsPerTempo) {
    return {
      ...state,
      beatIndex: 0,
      barIndex: state.barIndex + 1,
      barsAtTempo,
      completedBars,
    }
  }
  if (state.bpm >= settings.targetBpm) {
    return {
      ...state,
      beatIndex: 0,
      barIndex: state.barIndex + 1,
      barsAtTempo,
      completedBars,
      finished: true,
    }
  }
  return {
    ...state,
    bpm: Math.min(settings.targetBpm, state.bpm + settings.stepBpm),
    beatIndex: 0,
    barIndex: state.barIndex + 1,
    barsAtTempo: 0,
    completedBars,
  }
}

export function lowerSpeedTrainerTempo(
  state: SpeedTrainerState,
  settings: SpeedTrainerSettings,
): SpeedTrainerState {
  return {
    ...state,
    bpm: Math.max(settings.startBpm, state.bpm - settings.stepBpm),
    barsAtTempo: 0,
    finished: false,
  }
}

export function isSilentSpeedTrainerBar(
  state: SpeedTrainerState,
  settings: SpeedTrainerSettings,
): boolean {
  if (settings.silentBars === 0) return false
  return state.barIndex % (settings.playBars + settings.silentBars) >= settings.playBars
}
