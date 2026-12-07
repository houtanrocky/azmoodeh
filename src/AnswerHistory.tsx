import { tr } from './i18n'
import { Pagination, usePagination } from './Pagination'
import type { QuestionHistoryEntry } from './questionHistory'
import { lazy, Suspense } from 'react'
import QuestionSources from './QuestionSources'

const RichText = lazy(() => import('./RichText'))
function Content({ text }: { text: string }) {
  return <Suspense fallback={<div>{text}</div>}><RichText text={text} /></Suspense>
}

const resultLabels = { correct: 'Correct', 'needs review': 'Incorrect', ungraded: 'Awaiting self-check', unanswered: 'Unanswered' }

export function AnswerHistory({ history }: { history: QuestionHistoryEntry[] }) {
  const pagination = usePagination(history)
  return <div className="answer-history">{pagination.items.map(entry => <section key={entry.key}>
    <Content text={entry.question.prompt} />
    <p><strong>{tr(entry.skipped ? 'Skipped' : resultLabels[entry.outcome])}</strong></p>
    <h3>{tr("Your answer")}</h3><Content text={entry.learnerAnswer || tr('Unanswered')} />
    {entry.firstIncorrectAnswer !== undefined && entry.firstIncorrectAnswer !== entry.learnerAnswer && <><h3>{tr('First answer (incorrect)')}</h3><Content text={entry.firstIncorrectAnswer} /></>}
    {entry.writtenWork?.trim() && <><h3>{tr("Your notes")}</h3><Content text={entry.writtenWork} /></>}
    {(entry.outcome !== 'unanswered' || entry.skipped) && <><h3>{tr("Correct answer")}</h3><Content text={entry.question.choices.find(choice => choice.id === entry.question.answer)?.text || entry.question.expectedAnswer || ''} />
      {entry.question.explanation && <Content text={entry.question.explanation} />}
      <QuestionSources sources={entry.question.sourceReferences} /></>}
  </section>)}<Pagination {...pagination} onChange={pagination.setPage} label="Answer history" /></div>
}

