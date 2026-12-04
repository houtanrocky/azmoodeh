import { isFarsi, tr } from './i18n'
import { Link } from 'react-router-dom'
import { itemPath } from './routes'
import { Pagination, usePagination } from './Pagination'
import { ArrowLeft, ArrowRight, Copy } from 'lucide-react'
import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { makeLecturePrompt } from './lecture'
import type { LectureSession } from './workspace'

export default function LectureSetup({ sessions, onSample, onFarsiSample, onImport, onBack }: {
  sessions: LectureSession[]
  onSample: () => void
  onFarsiSample: () => void
  onImport: () => void
  onBack: () => void
}) {
  const pagination = usePagination(sessions)
  const [topic, setTopic] = useState('')
  const [level, setLevel] = useState('')
  const [language, setLanguage] = useState('')
  const [count, setCount] = useState('4')
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState('')
  const output = useRef<HTMLTextAreaElement>(null)
  const pages = Number(count)
  const validPages = Number.isInteger(pages) && pages >= 1 && pages <= 20
  const farsi = isFarsi()
  const fields = useMemo(() => ({ topic, level, language, pages, notes }), [topic, level, language, pages, notes])
  const previewFields = useDeferredValue(fields)
  const prompt = useMemo(() => validPages
    ? makeLecturePrompt(previewFields.topic, previewFields.level, previewFields.language, previewFields.pages, previewFields.notes)
    : '', [validPages, previewFields, farsi])

  async function copy() {
    const currentPrompt = makeLecturePrompt(topic, level, language, pages, notes)
    try {
      await navigator.clipboard.writeText(currentPrompt)
      setStatus('Prompt copied.')
    } catch {
      if (output.current) output.current.value = currentPrompt
      output.current?.focus()
      output.current?.select()
      setStatus('Prompt selected. Use your device’s copy shortcut.')
    }
  }

  return <main className="lecture-setup">
    <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> {' '}{tr("Study")}</button>
    <h1>{tr("Smart Teacher Lecturing")}</h1>
    <p className="lecture-intro">{tr("Join a class of twelve. Follow your classmates’ reasoning, make your own predictions, and see who’s speaking on the seating chart.")}</p>
    <div className="lecture-setup-actions">
      <button className="primary-button" onClick={onSample}>{tr("Try the sample lecture")}{' '}<ArrowRight size={16} /></button>
      <button className="secondary-button" onClick={onFarsiSample}>{tr("Try the Farsi sample")}</button>
      <button className="secondary-button" onClick={onImport}>{tr("Import lecture JSON")}</button>
    </div>
    <section className="lecture-author" aria-labelledby="lecture-author-heading">
      <h2 id="lecture-author-heading">{tr("Build a lecture prompt")}</h2>
      <p>{tr("Copy the prompt into your AI tool and import the lecture JSON it returns.")}</p>
      <div className="prompt-fields lecture-fields" onChange={() => setStatus('')}>
        <label>{tr("Topic or learning goal")}{' '}<input value={topic} onChange={event => setTopic(event.target.value)} placeholder={tr("e.g. Discrete-time stability")} /></label>
        <label>{tr("Learner level")}{' '}<input value={level} onChange={event => setLevel(event.target.value)} placeholder={tr("e.g. First-year graduate engineering")} /></label>
        {!farsi && <label>{tr("Lesson language")}{' '}<input value={language} onChange={event => setLanguage(event.target.value)} placeholder={tr("e.g. Persian (fa-IR)")} /></label>}
        <label>{tr("Pages")}{' '}<input type="number" min={1} max={20} value={count} aria-invalid={!validPages} onChange={event => setCount(event.target.value)} /></label>
        <label className="lecture-wide">{tr("Source notes")}{' '}<small>{tr("(optional)")}</small><textarea value={notes} onChange={event => setNotes(event.target.value)} /></label>
        <label className="lecture-wide">{tr("Generated prompt")}{' '}<textarea ref={output} className="prompt-preview" readOnly value={prompt} /></label>
      </div>
      <div className="lecture-setup-actions">
        <button className="primary-button" disabled={!validPages} onClick={copy}><Copy size={15} /> {' '}{tr("Copy lecture prompt")}</button>
        <span role="status">{validPages ? status : tr("Enter a whole number from 1 to 20.")}</span>
      </div>
    </section>
    {sessions.length > 0 && <section className="lecture-sessions" aria-labelledby="saved-lecture-heading">
      <h2 id="saved-lecture-heading">{tr("Your lectures")}</h2>
      {pagination.items.map(session => <article className="home-session" key={session.id}>
        <div><h3>{session.lecture.title}</h3><p>{session.completed ? tr("Completed") : `${tr("Page")} ${session.page + 1} ${tr("of")} ${session.lecture.pages.length}`}</p></div>
        <Link className="secondary-button session-link" to={itemPath('lecture', session.id)}>{session.completed ? tr("Review lecture") : tr("Resume lecture")}</Link>
      </article>)}
      <Pagination {...pagination} onChange={pagination.setPage} label="Saved lectures" />
    </section>}
  </main>
}
