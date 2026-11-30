import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getChordFingerings, getSimplifiedChord } from '../../data/chordFingerings'
import type { GuitarFingering } from '../../data/chordFingerings'
import './ChordDiagram.css'

const stringX = (index: number) => 31 + index * 17
const fretY = (fret: number) => 28 + fret * 18

function Fretboard({ symbol, shape }: { symbol: string; shape: GuitarFingering }) {
  const fretted = shape.frets.filter((fret): fret is number => fret !== null && fret > 0)
  const firstFret = Math.max(...fretted, 1) > 4 ? Math.min(...fretted) : 1
  const lastFret = Math.max(4, Math.max(...fretted, 1) - firstFret + 1)
  const stringNames = ['Mi basso', 'La', 'Re', 'Sol', 'Si', 'Mi alto']

  return (
    <svg className="fretboard" viewBox={`0 0 143 ${fretY(lastFret) + 12}`} role="img" aria-label={`Diteggiatura di ${symbol}`}>
      <title>{`${symbol} · ${shape.frets.map((fret, index) => `${stringNames[index]}: ${fret ?? 'muta'}`).join(', ')}`}</title>
      {firstFret > 1 && <text className="fretboard-position" x="16" y={fretY(0) + 13}>{firstFret}fr</text>}
      {Array.from({ length: lastFret + 1 }, (_, index) => (
        <line key={index} x1={stringX(0)} x2={stringX(5)} y1={fretY(index)} y2={fretY(index)}
          strokeWidth={index === 0 && firstFret === 1 ? 3 : 1} />
      ))}
      {shape.frets.map((_, index) => (
        <line key={index} x1={stringX(index)} x2={stringX(index)} y1={fretY(0)} y2={fretY(lastFret)} />
      ))}
      {shape.barre && (
        <path className="fretboard-barre" d={`M${stringX(shape.barre.fromString)} ${fretY(shape.barre.fret - firstFret + 0.5)} H${stringX(shape.barre.toString)}`} />
      )}
      {shape.frets.map((fret, index) => {
        const x = stringX(index)
        if (fret === null) {
          return <path key={index} d={`M${x - 3.5} 11l7 7m0-7l-7 7`} />
        }
        if (fret === 0) return <circle key={index} cx={x} cy="14.5" r="3.7" fill="none" />
        const y = fretY(fret - firstFret + 0.5)
        return (
          <g key={index}>
            <circle className="fretboard-dot" cx={x} cy={y} r="6.5" />
            <text className="fretboard-finger" x={x} y={y}>{shape.fingers[index]}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function ChordDiagram({ symbol, onSimplify }: {
  symbol: string
  onSimplify?: (simplifiedSymbol: string) => void
}) {
  const [simplified, setSimplified] = useState(false)
  const [position, setPosition] = useState(0)
  const simpleSymbol = getSimplifiedChord(symbol)
  const selected = simplified && simpleSymbol ? simpleSymbol : symbol
  const positions = getChordFingerings(selected)
  const shape = positions[position]
  const numberOfPositions = positions.length

  return (
    <div className="chord-diagram">
      <strong className="chord-diagram-name">{selected}</strong>
      {shape ? (
        <>
          <Fretboard symbol={selected} shape={shape} />
          <div className="chord-diagram-controls">
            {numberOfPositions > 1 && (
              <button type="button" className="button button-ghost button-icon"
                aria-label={`Diteggiatura precedente di ${selected}`} disabled={position === 0}
                onClick={() => setPosition(position - 1)}><ChevronLeft size={14} /></button>
            )}
            <span title={numberOfPositions > 1 ? `Posizione ${position + 1} di ${numberOfPositions}` : undefined}>
              {shape.difficulty}
            </span>
            {numberOfPositions > 1 && (
              <button type="button" className="button button-ghost button-icon"
                aria-label={`Diteggiatura successiva di ${selected}`} disabled={position === numberOfPositions - 1}
                onClick={() => setPosition(position + 1)}><ChevronRight size={14} /></button>
            )}
          </div>
        </>
      ) : <p className="muted chord-diagram-empty">Diteggiatura non disponibile</p>}
      {simpleSymbol && (
        <button type="button" className="chord-diagram-toggle" aria-pressed={simplified}
          aria-label={simplified ? `Ripristina ${symbol}` : `Semplifica ${symbol}`}
          onClick={() => {
            if (onSimplify) onSimplify(simpleSymbol)
            else setSimplified(!simplified)
            setPosition(0)
          }}>
          {simplified ? `Originale ${symbol}` : `Semplifica in ${simpleSymbol}`}
        </button>
      )}
    </div>
  )
}
