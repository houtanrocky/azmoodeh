import { tr } from './i18n'
import { useEffect, useRef } from 'react'

export default function LectureReadMenu({ x, y, selection, onRead, onClose }: {
  x: number
  y: number
  selection: string
  onRead: () => void
  onClose: () => void
}) {
  const menu = useRef<HTMLDivElement>(null)
  const first = useRef<HTMLButtonElement>(null)
  const second = useRef<HTMLButtonElement>(null)
  const previousFocus = useRef(document.activeElement)

  useEffect(() => {
    first.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) onClose()
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('resize', onClose)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose])

  return <div
    ref={menu}
    className="lecture-read-menu"
    role="menu"
    aria-label={tr("Selected text")}
    style={{ left: x, top: y }}
    onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        if (previousFocus.current instanceof HTMLElement) previousFocus.current.focus({ preventScroll: true })
      }
      if (event.key === 'Tab') onClose()
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const next = document.activeElement === first.current ? second : first
        next.current?.focus()
      }
    }}
  >
    <button ref={first} type="button" role="menuitem" onClick={onRead}>{tr("Read aloud from here")}</button>
    <button ref={second} type="button" role="menuitem" onClick={async () => {
      try { await navigator.clipboard.writeText(selection) }
      catch { document.execCommand('copy') }
      onClose()
    }}>{tr("Copy selection")}</button>
  </div>
}
