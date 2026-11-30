import { useState } from 'react'
import type { ComponentPropsWithoutRef } from 'react'

interface Props extends Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'defaultValue' | 'value' | 'onChange' | 'onBlur' | 'min' | 'max'> {
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}

export function NumberInput({ value, min, max, onChange, ...props }: Props) {
  const [draft, setDraft] = useState<{ text: string; originalValue: number } | null>(null)

  return (
    <input {...props} type="number" min={min} max={max}
      value={draft?.originalValue === value ? draft.text : value}
      onBlur={() => setDraft(null)}
      onChange={(event) => {
        const { value: text, valueAsNumber, validity } = event.currentTarget
        if (Number.isFinite(valueAsNumber) && validity.valid) {
          setDraft(null)
          onChange(valueAsNumber)
        } else {
          setDraft({ text, originalValue: value })
        }
      }} />
  )
}
