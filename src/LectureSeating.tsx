import { tr } from './i18n'
import { ChevronDown, Users, Volume2 } from 'lucide-react'
import { useId, useState } from 'react'
import type { Classmate } from './lecture'

export default function LectureSeating({ classmates, speaking, language }: {
  classmates: Classmate[]
  speaking?: string
  language?: string
}) {
  const [expanded, setExpanded] = useState(false)
  const headingId = useId()
  const chartId = useId()
  const seatCount = `${classmates.length} ${tr(classmates.length === 1 ? 'seat' : 'seats')}`
  const teacher = language?.startsWith('fa') ? 'استاد' : 'Teacher'
  const speakerName = speaking === 'teacher' ? teacher : classmates.find(classmate => classmate.id === speaking)?.name

  return <aside className="lecture-seating" aria-labelledby={headingId} data-expanded={expanded}>
    <h2 id={headingId} className="lecture-seating-heading">
      <span className="lecture-seating-title">
        <span className="lecture-seating-icon"><Users size={17} aria-hidden="true" /></span>
        {tr("Classroom")}{' '}<small>{seatCount}</small>
      </span>
      <button type="button" className="lecture-seating-toggle" aria-expanded={expanded} aria-controls={chartId} onClick={() => setExpanded(value => !value)}>
        <span className="lecture-seating-icon"><Users size={17} aria-hidden="true" /></span>
        {tr("Classroom")}{' '}<small>{seatCount}</small><ChevronDown size={17} aria-hidden="true" />
      </button>
    </h2>
    <div id={chartId} className="lecture-seat-map">
      <div className="lecture-room-front">
        <div className="lecture-chalkboard" aria-hidden="true" />
        <div className="lecture-seat lecture-seat-teacher" data-speaking={speaking === 'teacher'} aria-current={speaking === 'teacher' ? 'true' : undefined}>
          <span className="lecture-desk" lang={language} dir="auto">{teacher}</span>
          {speaking === 'teacher' && <Volume2 className="lecture-seat-audio" size={13} aria-hidden="true" />}
        </div>
      </div>
      <ol className="lecture-seats" role="list" aria-label={tr("Classmate seats")}>
        {classmates.map(classmate => {
          const active = speaking === classmate.id
          return <li key={classmate.id} className="lecture-seat" data-speaking={active} aria-current={active ? 'true' : undefined}>
            <span className="lecture-desk" lang={language} dir="auto">{classmate.name}</span>
            <span className="lecture-chair" aria-hidden="true" />
            {active && <Volume2 className="lecture-seat-audio" size={13} aria-hidden="true" />}
          </li>
        })}
      </ol>
    </div>
    <p className="lecture-seating-speaker">{speakerName && <>
      <Volume2 size={14} aria-hidden="true" />
      <b lang={language} dir="auto">{speakerName}</b> {' '}{tr("speaking")}{' '}</>}</p>
  </aside>
}
