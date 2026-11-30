import { ChevronDown, Users } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { Classmate, ClassroomContribution } from './lecture'

export default function LectureRoster({ classmates, contributions, speaking, language }: {
  classmates: Classmate[]
  contributions: ClassroomContribution[]
  speaking?: string
  language?: string
}) {
  const [expanded, setExpanded] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  const headingId = useId()
  const listId = useId()
  const stances = new Map(classmates.map(classmate => [classmate.id, classmate.stance]))
  let lastSpoke: string | undefined
  for (const contribution of contributions) {
    if (contribution.speaker === 'teacher') continue
    lastSpoke = contribution.speaker
    if (contribution.stance) stances.set(contribution.speaker, contribution.stance)
  }
  const featured = classmates.find(classmate => classmate.id === (speaking ?? lastSpoke))

  useEffect(() => {
    if (!speaking || !list.current?.clientHeight) return
    const row = list.current.querySelector('[data-speaking="true"]')
    if (!row) return
    const bounds = list.current.getBoundingClientRect()
    const card = row.getBoundingClientRect()
    if (card.bottom > bounds.bottom) list.current.scrollTop += card.bottom - bounds.bottom
    else if (card.top < bounds.top) list.current.scrollTop += card.top - bounds.top
  }, [speaking, expanded])

  return <aside className="lecture-roster" aria-labelledby={headingId} data-expanded={expanded}>
    <h2 id={headingId} className="lecture-roster-heading">
      <span className="lecture-roster-title"><Users size={17} aria-hidden="true" /> Classmates <small>{classmates.length}</small></span>
      <button type="button" className="lecture-roster-toggle" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded(value => !value)}>
        <Users size={17} aria-hidden="true" /> Classmates <small>{classmates.length}</small><ChevronDown size={17} aria-hidden="true" />
      </button>
    </h2>
    {featured && <p className="lecture-roster-summary">
      {speaking ? 'Speaking' : 'Last spoke'} <b lang={language} dir="auto">{featured.name}</b>
    </p>}
    <ul id={listId} ref={list} className="lecture-roster-list" tabIndex={0} aria-label="Classmate stances">
      {classmates.map(classmate => <li key={classmate.id} data-speaking={speaking === classmate.id} lang={language} dir="auto">
        <span className="lecture-roster-initial" aria-hidden="true">{Array.from(classmate.name)[0].toUpperCase()}</span>
        <div>
          <h3>{classmate.name}</h3>
          <p className="lecture-roster-personality">{classmate.personality}</p>
          <p className="lecture-roster-stance">{stances.get(classmate.id)}</p>
        </div>
      </li>)}
    </ul>
  </aside>
}
