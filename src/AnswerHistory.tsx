import { Pagination, usePagination } from './Pagination'
import type { QuestionHistoryEntry } from './questionHistory'
import { lazy, Suspense } from 'react'

const RichText = lazy(() => import('./RichText'))
function Content({ text }: { text: string }) {
  return <Suspense fallback={<div>{text}</div>}><RichText text={text} /></Suspense>
}

const resultLabels = { correct: 'Correct', 'needs review': 'Incorrect', ungraded: 'Awaiting self-check', unanswered: 'Unanswered' }

export function AnswerHistory({ history }: { history: QuestionHistoryEntry[] }) {
  const pagination = usePagination(history)
  return <div className="answer-history">{pagination.items.map(entry => <section key={entry.key}>
    <Content text={entry.question.prompt} />
    <p><strong>{entry.skipped ? 'Skipped' : resultLabels[entry.outcome]}</strong></p>
    <h3>Your answer</h3><Content text={entry.learnerAnswer || 'Unanswered'} />
    {entry.writtenWork?.trim() && <><h3>Your notes</h3><Content text={entry.writtenWork} /></>}
    {(entry.outcome !== 'unanswered' || entry.skipped) && <><h3>Correct answer</h3><Content text={entry.question.choices.find(choice => choice.id === entry.question.answer)?.text || entry.question.expectedAnswer || ''} />
      {entry.question.explanation && <Content text={entry.question.explanation} />}</>}
  </section>)}<Pagination {...pagination} onChange={pagination.setPage} label="Answer history" /></div>
}

