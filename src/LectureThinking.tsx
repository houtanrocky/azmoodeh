import { isFarsi, tr } from './i18n'
import { Clock3 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { TeacherLine } from './lecture'

const englishQuips: TeacherLine[] = [
  { text: 'Bring candy for the whole class, because the chalkboard needs an incentive.' },
  { text: 'That silence deserves its own line in the attendance sheet.' },
  { text: 'Even the chalkboard has requested office hours for this one.' },
  { text: 'I see the chalk has decided to let us do the hard part.' },
]

const farsiQuips: TeacherLine[] = [
  { text: 'جلسهٔ بعد برای کل کلاس شکلات بیارید که تخته هم برای حل این سؤال انگیزه بگیره!' },
  { text: 'این‌قدر ساکت شدیم که فکر کنم تخته هم داره حساب می‌کنه.' },
  { text: 'انگار ماژیک هم با ما رفته توی فکر.' },
  { text: 'از بس ساکت شدیم، باید برای سکوت هم توی لیست حضور و غیاب جا باز کنم.' },
]

export function classQuips(language = 'en') {
  const primary = language.toLowerCase().split('-')[0]
  if (primary === 'fa') return farsiQuips
  return primary === 'en' ? englishQuips : []
}

export default function LectureThinking({ seconds, narrating, onExpire }: {
  seconds: number
  narrating: boolean
  onExpire: () => void
}) {
  const milliseconds = useRef(seconds * 1000)
  const expired = useRef(false)
  const [remaining, setRemaining] = useState(seconds)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || narrating || milliseconds.current <= 0) return
    let previous = performance.now()
    const interval = window.setInterval(() => {
      const now = performance.now()
      milliseconds.current = Math.max(0, milliseconds.current - (now - previous))
      previous = now
      setRemaining(Math.ceil(milliseconds.current / 1000))
      if (milliseconds.current === 0) window.clearInterval(interval)
    }, 100)
    return () => window.clearInterval(interval)
  }, [paused, narrating])

  useEffect(() => {
    if (remaining !== 0 || expired.current) return
    expired.current = true
    onExpire()
  }, [remaining, onExpire])

  return <div className="lecture-thinking">
    <Clock3 size={16} aria-hidden="true" />
    <span role="timer" aria-label={isFarsi() ? `زمان فکر کردن، ${remaining} ثانیه باقی‌مانده` : `Thinking time, ${remaining} seconds remaining`}>
      {tr("Thinking time")}{' '}<strong>{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</strong>
    </span>
    {narrating && <span>{tr("Waiting for narration")}</span>}
    <button className="secondary-button" onClick={() => setPaused(value => !value)}>{paused ? tr("Resume timer") : tr("Pause timer")}</button>
  </div>
}
