import { tr } from './i18n'
import { isFarsi } from './i18n'
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Clock3, Copy, RotateCcw } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { RunData } from './App'
import { dailyHistory, dailyStatus, dailyTasks, localDay, makeDailyPrompt, questionKey, subjectKey, type DailyQuestion, type DailySelection, type DailySubject } from './daily'
import { DailyChecklist } from './DailyChecklist'
import { parseDailyQuestion } from './exam'

const fromDay = (day: string) => new Date(day + 'T12:00:00Z')
const toDay = (date: Date) => date.toISOString().slice(0, 10)
const statusLabels = {
  missing: 'No question',
  available: 'Ready to solve',
  attempted: 'Started',
  solved: 'Solved that day',
  later: 'Solved later',
}

export default function DailyQuestions({ subjects, questions, attempts, today, selection, onSelect, onAddSubject, onAddQuestion, onOpen, onBack }: {
  subjects: DailySubject[]
  questions: DailyQuestion[]
  attempts: RunData[]
  today: string
  selection: DailySelection | undefined
  onSelect: (selection: DailySelection) => void
  onAddSubject: (subject: DailySubject) => Promise<void>
  onAddQuestion: (question: DailyQuestion) => Promise<void>
  onOpen: (subject: DailySubject, question: DailyQuestion) => void
  onBack: () => void
}) {
  const locale = isFarsi() ? 'fa-IR-u-ca-gregory' : 'en'
  const dateLabel = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' })
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [guidance, setGuidance] = useState('')
  // Keep each unsaved import separate when the learner switches dates or subjects.
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [subjectError, setSubjectError] = useState('')
  const [copied, setCopied] = useState('')
  const [saving, setSaving] = useState(false)
  const [variant, setVariant] = useState(() => Math.floor(Math.random() * 1_000_000))
  const promptBox = useRef<HTMLTextAreaElement>(null)

  const subject = subjects.find(item => item.id === selection?.subjectId) ?? subjects[0]
  const day = selection?.day && selection.day <= today ? selection.day : today
  const month = day.slice(0, 7)
  const first = fromDay(month + '-01')
  const length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  const offset = (first.getUTCDay() + 6) % 7
  const subjectQuestions = useMemo(() => new Map(questions.filter(item => item.subjectId === subject?.id).map(item => [item.day, item])), [questions, subject])
  const history = useMemo(() => dailyHistory(attempts), [attempts])
  const records = (item: DailyQuestion | undefined) => item ? history.get(JSON.stringify([item.id, item.version])) ?? [] : []
  const question = subjectQuestions.get(day)
  const draftKey = subject ? questionKey(subject.id, day) : ''
  const raw = drafts[draftKey] ?? ''
  const runs = records(question)
  const status = dailyStatus(question, runs)
  const latest = runs[0]
  const prompt = subject && !question ? makeDailyPrompt(subject, day, variant, [...subjectQuestions.values()]
    .filter(item => item.day < day).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 5)) : ''

  function select(subjectId: string, day: string) {
    onSelect({ subjectId, day })
    setError('')
    setCopied('')
  }

  function moveMonth(amount: number) {
    if (!subject) return
    const date = new Date(first)
    date.setUTCMonth(date.getUTCMonth() + amount)
    const next = toDay(date)
    select(subject.id, next.slice(0, 7) === today.slice(0, 7) ? today : next)
  }

  async function addSubject() {
    const clean = name.trim().replace(/\s+/g, ' ')
    const id = subjectKey(clean)
    if (!id) return
    if (subjects.some(item => item.id === id)) {
      setSubjectError('That subject is already in your daily list.')
      return
    }
    setSaving(true)
    try {
      await onAddSubject({ id, name: clean, guidance: guidance.trim() })
      select(id, today)
      setName('')
      setGuidance('')
      setSubjectError('')
      setAdding(false)
    } catch (error) {
      setSubjectError(error instanceof DOMException && error.name === 'ConstraintError' ? 'That subject is already saved.' : 'Could not save this subject. Try again.')
    } finally { setSaving(false) }
  }

  async function saveQuestion() {
    if (!subject || question || day > localDay()) return
    setSaving(true)
    setError('')
    try {
      const question = parseDailyQuestion(raw, subject.name, day)
      await onAddQuestion({ id: questionKey(subject.id, day), subjectId: subject.id, day, version: crypto.randomUUID(), question })
      setDrafts(previous => {
        const next = { ...previous }
        delete next[draftKey]
        return next
      })
    } catch (error) {
      setError(error instanceof DOMException && error.name === 'ConstraintError'
        ? 'A question is already saved for this subject and date. Reopen Question of the Day to see it.'
        : error instanceof Error ? error.message : 'Could not save the daily question.')
    } finally { setSaving(false) }
  }

  return <main className="daily-page">
    <button className="back-link" onClick={onBack}><ArrowLeft size={15} /> {' '}{tr("Study")}</button>
    <h1>{tr("Question of the Day")}</h1>
    <div className="daily-subject-controls">
      {subject && <label>{tr("Subject")}{' '}<select value={subject.id} disabled={saving} onChange={event => select(event.target.value, day)}>
        {subjects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>}
      {subjects.length > 0 && <button className="secondary-button" aria-expanded={adding} onClick={() => setAdding(value => !value)}>{tr("Add subject")}</button>}
    </div>
    {(!subjects.length || adding) && <form className="daily-subject-form" onSubmit={event => { event.preventDefault(); void addSubject() }}>
      <label>{tr("Subject name")}{' '}<input value={name} onChange={event => { setName(event.target.value); setSubjectError('') }} placeholder={tr("e.g. Trigonometry")} maxLength={70} required /></label>
      <label>{tr("Question preferences")}{' '}<small>{tr("(optional)")}</small><textarea rows={2} value={guidance} onChange={event => setGuidance(event.target.value)} placeholder={tr("Topics, level, language, or question style")} /></label>
      {subjectError && <p role="alert">{tr(subjectError)}</p>}
      <button className="primary-button" disabled={saving || !name.trim()}>{tr("Save subject")}</button>
    </form>}
    {subject && <div className="daily-grid">
      <section className="daily-panel daily-question" aria-label={tr("Selected daily question")}>
        <h2>{dateLabel.format(fromDay(day))}</h2>
        {question ? <>
          <p>{tr(statusLabels[status])}</p>
          <button className="primary-button" onClick={() => onOpen(subject, question)}>
            {status === 'solved' || status === 'later' ? tr("Review solution") : latest?.completed ? tr("Try again") : latest ? tr("Continue daily question") : tr("Solve daily question")}
            <ArrowRight size={15} />
          </button>
        </> : <>
          <p>{tr("Copy the prompt for")}{' '}{subject.name} {' '}{tr("into your AI tool, then paste its JSON here.")}</p>
          <label>{tr("Daily question prompt")}<textarea ref={promptBox} value={prompt} readOnly rows={5} /></label>
          <div className="daily-question-actions">
            <button className="secondary-button" onClick={async () => {
              try { await navigator.clipboard.writeText(prompt); setCopied('Prompt copied.') }
              catch { promptBox.current?.focus(); promptBox.current?.select(); setCopied('Prompt selected. Use your device’s copy shortcut.') }
            }}><Copy size={14} /> {' '}{tr("Copy prompt")}</button>
            <button className="secondary-button" onClick={() => {
              setVariant(value => (value + 1 + Math.floor(Math.random() * 999_999)) % 1_000_000)
              setCopied('')
            }}><RotateCcw size={14} /> {' '}{tr("New variation")}</button>
          </div>
          {copied && <p role="status">{tr(copied)}</p>}
          <label>{tr("Daily question JSON")}<textarea value={raw} onChange={event => {
            const value = event.target.value
            setDrafts(previous => ({ ...previous, [draftKey]: value }))
            setError('')
          }} rows={5} spellCheck={false} /></label>
          {error && <p role="alert">{tr(error)}</p>}
          <button className="primary-button" disabled={saving || !raw.trim()} onClick={saveQuestion}>{tr("Save daily question")}</button>
        </>}
      </section>
      <section className="daily-panel" aria-label={tr("Daily question calendar")}>
        <div className="daily-month">
          <button type="button" className="icon-button" aria-label={tr("Previous month")} disabled={saving} onClick={() => moveMonth(-1)}><ChevronLeft size={16} /></button>
          <h2>{monthLabel.format(first)}</h2>
          <button type="button" className="icon-button" aria-label={tr("Next month")} disabled={saving || month >= today.slice(0, 7)} onClick={() => moveMonth(1)}><ChevronRight size={16} /></button>
        </div>
        <div className="daily-calendar">
          {(isFarsi() ? ['دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه', 'یکشنبه'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']).map(weekday => <span className="daily-weekday" key={weekday}>{weekday}</span>)}
          {Array.from({ length: offset }, (_, i) => <span key={`space-${i}`} />)}
          {Array.from({ length }, (_, i) => {
            const date = `${month}-${String(i + 1).padStart(2, '0')}`
            const item = subjectQuestions.get(date)
            const status = dailyStatus(item, records(item))
            return <button type="button" key={date} data-status={status} aria-current={date === today ? 'date' : undefined}
              aria-pressed={date === day} disabled={date > today || saving}
              aria-label={`${dateLabel.format(fromDay(date))}, ${date === today ? `${tr('today')}, ` : ''}${tr(date > today ? 'Upcoming' : statusLabels[status])}`}
              onClick={() => select(subject.id, date)}>
              {i + 1}
              {status === 'solved' ? <Check size={12} aria-hidden="true" /> : status === 'later' ? <Clock3 size={11} aria-hidden="true" /> : status !== 'missing' ? <i aria-hidden="true" /> : null}
            </button>
          })}
        </div>
        <div className="daily-calendar-footer">
          <div className="daily-legend" aria-label={tr("Calendar key")}>
            <span><Check size={13} aria-hidden="true" /> {' '}{tr("Solved that day")}</span>
            <span><Clock3 size={13} aria-hidden="true" /> {' '}{tr("Solved later")}</span>
            <span data-status="attempted"><i aria-hidden="true" /> {' '}{tr("Started")}</span>
            <span data-status="available"><i aria-hidden="true" /> {' '}{tr("Ready")}</span>
          </div>
          <button className="secondary-button" disabled={day === today || saving} onClick={() => select(subject.id, today)}>{tr("Today")}</button>
        </div>
      </section>
    </div>}
    {subject && <DailyChecklist tasks={dailyTasks(subjects, questions, attempts, today)} onSelect={id => select(id, today)} />}
  </main>
}
