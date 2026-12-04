import { tr } from './i18n'
import { Check, ChevronDown, Palette } from 'lucide-react'
import { useRef } from 'react'

const backgrounds = [
  { id: 'plain', label: 'Plain' },
  { id: 'paper', label: 'Warm paper' },
  { id: 'slate', label: 'Soft slate' },
  { id: 'chalkboard', label: 'Chalkboard' },
  { id: 'classroom', label: 'Classroom' },
] as const

export type LectureBackground = typeof backgrounds[number]['id']
const preferenceKey = 'stillroom.lecture-background'

export function readLectureBackground(): LectureBackground {
  try {
    const saved = localStorage.getItem(preferenceKey)
    return backgrounds.find(background => background.id === saved)?.id ?? 'plain'
  } catch { return 'plain' }
}

export default function LectureBackdrop({ current, onChange }: {
  current: LectureBackground
  onChange: (background: LectureBackground) => void
}) {
  const picker = useRef<HTMLDetailsElement>(null)
  const trigger = useRef<HTMLElement>(null)

  function close() {
    if (picker.current) picker.current.open = false
    trigger.current?.focus()
  }

  return <details className="lecture-backdrop-picker" ref={picker} onKeyDown={event => {
    if (event.key === 'Escape' && picker.current?.open) {
      event.stopPropagation()
      close()
    }
  }}>
    <summary ref={trigger}><Palette size={15} aria-hidden="true" /> {' '}{tr("Background")}{' '}<ChevronDown size={13} aria-hidden="true" /></summary>
    <div className="lecture-backdrop-options" role="group" aria-label={tr("Lecture background")}>
      {backgrounds.map(background => <button type="button" key={background.id} aria-pressed={current === background.id} onClick={() => {
        onChange(background.id)
        try { localStorage.setItem(preferenceKey, background.id) }
        catch { /* The choice still applies to the current lecture. */ }
        close()
      }}>
        <span className="lecture-backdrop-swatch" data-lecture-background={background.id} aria-hidden="true">
          {current === background.id && <Check size={14} />}
        </span>
        {background.label}
      </button>)}
    </div>
  </details>
}
