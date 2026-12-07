import { useState, type ComponentPropsWithoutRef } from 'react'
import { displayNumber, isFarsi } from './i18n'
import { asciiDigits } from './persian'

type Props = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'value' | 'onChange'> & {
  value: number | string
  onValue: (value: string) => void
}

export default function NumberField({ value, onValue, ...props }: Props) {
  const [editing, setEditing] = useState(false)
  const [empty, setEmpty] = useState(false)
  const persian = isFarsi()
  const shown = editing && empty ? '' : persian && value !== '' ? displayNumber(Number(value)) : value

  return <input {...props} type={persian ? 'text' : 'number'} inputMode="numeric"
    value={shown} onFocus={() => setEditing(true)} onBlur={() => { setEditing(false); setEmpty(false) }}
    onChange={event => {
      const next = asciiDigits(event.target.value)
      if (persian && !/^\d*$/.test(next)) return
      setEmpty(next === '')
      onValue(next)
    }} />
}
