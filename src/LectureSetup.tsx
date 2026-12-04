import { Link } from 'react-router-dom'
import { itemPath } from './routes'
import { Pagination, usePagination } from './Pagination'
import { ArrowLeft, ArrowRight, Copy } from 'lucide-react'
import { useRef, useState } from 'react'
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
  const prompt = validPages ? makeLecturePrompt(topic, level, language, pages, notes) : ''

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt)
      setStatus('Prompt copied.')
    } catch {
      output.current?.focus()
      output.current?.select()
      setStatus('Prompt selected. Use your device’s copy shortcut.')
    }
  }

  return <main className="lecture-setup">
    <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Study</button>
    <h1>Smart Teacher Lecturing</h1>
    <p className="lecture-intro">Join a class of twelve. Follow your classmates’ reasoning, make your own predictions, and see who’s speaking on the seating chart.</p>
    <div className="lecture-setup-actions">
      <button className="primary-button" onClick={onSample}>Try the sample lecture <ArrowRight size={16} /></button>
      <button className="secondary-button" onClick={onFarsiSample}>Try the Farsi sample</button>
      <button className="secondary-button" onClick={onImport}>Import lecture JSON</button>
    </div>
    <section className="lecture-author" aria-labelledby="lecture-author-heading">
      <h2 id="lecture-author-heading">Build a lecture prompt</h2>
      <p>Copy the prompt into your AI tool and import the lecture JSON it returns.</p>
      <div className="prompt-fields lecture-fields" onChange={() => setStatus('')}>
        <label>Topic or learning goal <input value={topic} onChange={event => setTopic(event.target.value)} placeholder="e.g. Discrete-time stability" /></label>
        <label>Learner level <input value={level} onChange={event => setLevel(event.target.value)} placeholder="e.g. First-year graduate engineering" /></label>
        <label>Lesson language <input value={language} onChange={event => setLanguage(event.target.value)} placeholder="e.g. Persian (fa-IR)" /></label>
        <label>Pages <input type="number" min={1} max={20} value={count} aria-invalid={!validPages} onChange={event => setCount(event.target.value)} /></label>
        <label className="lecture-wide">Source notes <small>(optional)</small><textarea value={notes} onChange={event => setNotes(event.target.value)} /></label>
        <label className="lecture-wide">Generated prompt <textarea ref={output} className="prompt-preview" readOnly value={prompt} /></label>
      </div>
      <div className="lecture-setup-actions">
        <button className="primary-button" disabled={!validPages} onClick={copy}><Copy size={15} /> Copy lecture prompt</button>
        <span role="status">{validPages ? status : 'Enter a whole number from 1 to 20.'}</span>
      </div>
    </section>
    {sessions.length > 0 && <section className="lecture-sessions" aria-labelledby="saved-lecture-heading">
      <h2 id="saved-lecture-heading">Your lectures</h2>
      {pagination.items.map(session => <article className="home-session" key={session.id}>
        <div><h3>{session.lecture.title}</h3><p>{session.completed ? 'Completed' : `Page ${session.page + 1} of ${session.lecture.pages.length}`}</p></div>
        <Link className="secondary-button session-link" to={itemPath('lecture', session.id)}>{session.completed ? 'Review lecture' : 'Resume lecture'}</Link>
      </article>)}
      <Pagination {...pagination} onChange={pagination.setPage} label="Saved lectures" />
    </section>}
  </main>
}
