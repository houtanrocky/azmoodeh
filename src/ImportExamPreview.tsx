import { useEffect, useRef } from 'react'
import { ArrowRight } from 'lucide-react'
import type { Exam, QuestionType } from './exam'
import { displayNumber, tr } from './i18n'

const typeLabels: Record<QuestionType, string> = {
  'multiple-choice': 'Multiple choice',
  'short-answer': 'Short answer',
  'free-response': 'Written response',
  proof: 'Proof',
}

export default function ImportExamPreview({ exam, onEdit, onStart }: {
  exam: Exam
  onEdit: () => void
  onStart: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])

  const counts = new Map<QuestionType, number>()
  let minutes = 0
  for (const question of exam.questions) {
    const type = question.type ?? (question.choices.length ? 'multiple-choice' : 'short-answer')
    counts.set(type, (counts.get(type) ?? 0) + 1)
    minutes += question.choices.length ? (type === 'proof' ? 2 : 1) : type === 'proof' ? 5 : type === 'free-response' ? 3 : 2
  }

  return <section className="import-exam-preview">
    <h3 ref={heading} tabIndex={-1} dir="auto">{exam.title}</h3>
    {exam.subject && <p dir="auto">{exam.subject}</p>}
    {exam.subtitle && <p dir="auto">{exam.subtitle}</p>}
    <dl>
      <div><dt>{tr('Questions')}</dt><dd>{displayNumber(exam.questions.length)}</dd></div>
      <div><dt>{tr('Exam mode')}</dt><dd>{tr(exam.mode === 'washback' ? 'Washback' : 'Feedback')}</dd></div>
      <div><dt>{tr('Estimated time')}</dt><dd>{tr('About {{minutes}} min', { minutes: displayNumber(minutes) })}</dd></div>
      {Array.from(counts, ([type, count]) => <div key={type}><dt>{tr(typeLabels[type])}</dt><dd>{displayNumber(count)}</dd></div>)}
    </dl>
    <div className="import-preview-actions">
      <button className="secondary-button" onClick={onEdit}>{tr('Edit JSON')}</button>
      <button className="primary-button" onClick={onStart}>{tr('Start exam')} <ArrowRight size={15} /></button>
    </div>
  </section>
}
