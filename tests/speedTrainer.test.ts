import { describe, expect, it } from 'vitest'
import {
  advanceSpeedTrainer, createSpeedTrainerState, createTempoRamp, estimateRampSeconds,
  isSilentSpeedTrainerBar, lowerSpeedTrainerTempo, SPEED_TRAINER_PRESETS,
} from '../src/data/speedTrainer'

const settings = {
  startBpm: 80,
  targetBpm: 90,
  stepBpm: 5,
  barsPerTempo: 2,
  beatsPerBar: 4,
  playBars: 2,
  silentBars: 1,
}

function completeBar(state: ReturnType<typeof createSpeedTrainerState>, hold = false) {
  let next = state
  for (let beat = 0; beat < settings.beatsPerBar; beat++) {
    next = advanceSpeedTrainer(next, settings, hold)
  }
  return next
}

describe('Allenamento velocità', () => {
  it('calcola rampe progressive e non supera il traguardo', () => {
    expect(createTempoRamp(80, 100, 7)).toEqual([80, 87, 94, 100])
    expect(createTempoRamp(90, 80, 5)).toEqual([])
    expect(SPEED_TRAINER_PRESETS).toHaveLength(3)
  })

  it('stima la durata includendo tutte le tappe della rampa', () => {
    expect(estimateRampSeconds({ ...settings, targetBpm: 80 })).toBe(6)
    expect(estimateRampSeconds(settings)).toBeCloseTo(2 * 4 * 60 / 80 + 2 * 4 * 60 / 85 + 2 * 4 * 60 / 90)
  })

  it('aumenta il tempo dopo le battute impostate e termina dopo il blocco al traguardo', () => {
    let state = createSpeedTrainerState(settings.startBpm)
    state = completeBar(state)
    expect(state.bpm).toBe(80)
    state = completeBar(state)
    expect(state.bpm).toBe(85)
    state = completeBar(completeBar(state))
    expect(state.bpm).toBe(90)
    state = completeBar(completeBar(state))
    expect(state.finished).toBe(true)
  })

  it('mantiene il tempo quando richiesto, permette un passo indietro e alterna battute mute', () => {
    let state = createSpeedTrainerState(settings.startBpm)
    state = completeBar(completeBar(state), true)
    expect(state.bpm).toBe(80)
    state = { ...state, bpm: 90 }
    expect(lowerSpeedTrainerTempo(state, settings).bpm).toBe(85)
    expect(isSilentSpeedTrainerBar({ ...state, barIndex: 2 }, settings)).toBe(true)
    expect(isSilentSpeedTrainerBar({ ...state, barIndex: 3 }, settings)).toBe(false)
  })
})
