import { tr } from './i18n'
import { Pagination, usePagination } from './Pagination'
import { ArrowRight, Check, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { dailyTasks } from './daily'

type Tasks = ReturnType<typeof dailyTasks>
const label = { missing: 'Waiting for a question', available: 'To do', attempted: 'In progress', solved: 'Done', later: 'Done' }

export function DailyChecklist({ tasks, onSelect }: { tasks: Tasks; onSelect: (id: string) => void }) {
  const pagination = usePagination(tasks)
  const completed = tasks.filter(task => task.status === 'solved' || task.status === 'later').length
  return <section className="daily-checklist" aria-label={tr("Today’s checklist")}>
    <div className="daily-checklist-heading"><h2>{tr("Today’s checklist")}</h2><span>{completed} {' '}{tr("of")}{' '}{tasks.length} {' '}{tr("done")}</span></div>
    <ul>
      {pagination.items.map(({ subject, status }) => {
        const done = status === 'solved' || status === 'later'
        return <li key={subject.id}><button type="button" onClick={() => onSelect(subject.id)} data-done={done}>
          <span className="daily-checkbox" aria-hidden="true">{done && <Check size={14} />}</span>
          <b dir="auto">{subject.name}</b>
          <small>{tr(label[status])}</small><ArrowRight size={14} aria-hidden="true" />
        </button></li>
      })}
    </ul>
    <Pagination {...pagination} onChange={pagination.setPage} label="Daily checklist" />
  </section>
}

export function DailyReminder({ tasks, onSelect, onDismiss }: {
  tasks: Tasks
  onSelect: (id: string) => void
  onDismiss: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog className="json-modal import-dialog daily-reminder" ref={dialog} onClose={onDismiss} aria-labelledby="daily-reminder-title">
    <div className="modal-heading">
      <h2 id="daily-reminder-title">{tr("Question of the Day")}</h2>
      <button className="icon-button" aria-label={tr("Close for today")} onClick={() => { onDismiss(); dialog.current?.close() }}><X size={17} /></button>
    </div>
    <DailyChecklist tasks={tasks} onSelect={onSelect} />
    <button className="secondary-button" onClick={() => { onDismiss(); dialog.current?.close() }}>{tr("Remind me tomorrow")}</button>
  </dialog>
}

export function DailyCelebration({ subject }: { subject: string }) {
  return <div className="daily-celebration">
    <div className="daily-confetti" aria-hidden="true">
      {Array.from({ length: 20 }, (_, i) => <i key={i} style={{
        left: `${(i * 43) % 100}%`,
        color: ['#68896d', '#d2a75a', '#8caebd', '#c98879'][i % 4],
        animationDelay: `${(i % 5) * 55}ms`,
      }} />)}
    </div>
    <div role="status" className="daily-celebration-message"><Check size={17} /> {' '}{tr("Daily question complete for")}{' '}{subject}.</div>
  </div>
}
