import { ArrowLeft } from 'lucide-react'
import { lazy, Suspense } from 'react'

const RichText = lazy(() => import('./RichText'))
function Content({ text }: { text: string }) {
  return <Suspense fallback={<div>{text}</div>}><RichText text={text} /></Suspense>
}
import type { QuestionHistoryEntry } from './questionHistory'

const resultLabels = { correct: 'Correct', 'needs review': 'Incorrect', ungraded: 'Awaiting self-check', unanswered: 'Unanswered' }

export function AnswerHistory({ history }: { history: QuestionHistoryEntry[] }) {
  return <div className="answer-history">{history.map(entry => <section key={entry.key}>
    <Content text={entry.question.prompt} />
    <p><strong>{entry.skipped ? 'Skipped' : resultLabels[entry.outcome]}</strong></p>
    <h3>Your answer</h3><Content text={entry.learnerAnswer || 'Unanswered'} />
    {(entry.outcome !== 'unanswered' || entry.skipped) && <><h3>Correct answer</h3><Content text={entry.question.choices.find(choice => choice.id === entry.question.answer)?.text || entry.question.expectedAnswer || ''} />
      {entry.question.explanation && <Content text={entry.question.explanation} />}</>}
  </section>)}</div>
}

export function MistakesPage({ history, ready, onBack }: { history: QuestionHistoryEntry[]; ready: boolean; onBack: () => void }) {
  const incorrect = history.filter(entry => entry.outcome === 'needs review')
  return <main className="exam-library">
    <button className="back-link" onClick={onBack}><ArrowLeft size={15} /> Home</button>
    <h1>Incorrect answers</h1>
    <p>Questions answered incorrectly across your exam attempts.</p>
    {!incorrect.length && <p role="status">{ready ? 'No incorrect answers yet.' : 'Loading answers...'}</p>}
    {incorrect.map(entry => <article key={entry.key}><h2>{entry.examTitle}</h2><AnswerHistory history={[entry]} /></article>)}
  </main>
}

