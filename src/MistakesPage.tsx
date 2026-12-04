import { useMemo, useRef, useState } from 'react'
import { ArrowLeft, Copy } from 'lucide-react'
import { AnswerHistory } from './AnswerHistory'
import { defaultPrompt, makePrompt } from './examPrompt'
import type { Exam, QuestionType } from './exam'
import { mistakeSource, type QuestionHistoryEntry } from './questionHistory'
import { studyInstructions } from './studyPurpose'

const pageSize = 10
const selectionLimit = 60
const typeLabels: Record<QuestionType, string> = {
  'multiple-choice': 'Multiple choice', 'short-answer': 'Short answer',
  'free-response': 'Written response', proof: 'Proof',
}
const questionType = (entry: QuestionHistoryEntry): QuestionType => entry.question.type ?? (entry.question.choices.length ? 'multiple-choice' : 'short-answer')

export default function MistakesPage({ history, ready, onBack, onImport }: {
  history: QuestionHistoryEntry[]; ready: boolean; onBack: () => void; onImport: () => void
}) {
  const [search, setSearch] = useState('')
  const [topic, setTopic] = useState('')
  const [exam, setExam] = useState('')
  const [type, setType] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])
  const [count, setCount] = useState(10)
  const [mode, setMode] = useState<Exam['mode']>('washback')
  const [promptOpen, setPromptOpen] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const promptRef = useRef<HTMLTextAreaElement>(null)

  const incorrect = useMemo(() => history.filter(entry => entry.outcome === 'needs review'), [history])
  const topics = useMemo(() => Array.from(new Map(incorrect.map(entry => [entry.topicKey, entry.topic]))).sort((a, b) => a[1].localeCompare(b[1])), [incorrect])
  const exams = useMemo(() => Array.from(new Set(incorrect.map(entry => entry.examTitle))).sort((a, b) => a.localeCompare(b)), [incorrect])
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return incorrect.filter(entry => (!topic || entry.topicKey === topic) && (!exam || entry.examTitle === exam) && (!type || questionType(entry) === type) &&
      (!query || [entry.question.prompt, entry.topic, entry.examTitle, entry.learnerAnswer, entry.question.choices.find(choice => choice.id === entry.question.answer)?.text, entry.question.expectedAnswer].some(value => value?.toLocaleLowerCase().includes(query))))
  }, [incorrect, search, topic, exam, type])
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pages)
  const shown = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const selectedEntries = incorrect.filter(entry => selected.includes(entry.key))
  const questionCounts: Record<QuestionType, number> = { 'multiple-choice': 0, 'short-answer': 0, 'free-response': 0, proof: 0 }
  selectedEntries.forEach(entry => questionCounts[questionType(entry)]++)
  const prompt = selectedEntries.length ? makePrompt({
    ...defaultPrompt, subject: 'Use the subjects in the selected questions',
    goal: 'Address the misunderstandings suggested by the incorrect answers.',
    level: 'Match the selected questions', mode, questionCounts,
    style: 'Create fresh, similar questions that test the same concepts and likely misunderstandings.',
  }, studyInstructions('mistakes', mistakeSource(selectedEntries), 'close', '', false)) : ''

  const changeFilter = (setter: (value: string) => void, value: string) => { setter(value); setPage(1) }
  const selectCount = () => {
    setSelected(filtered.slice(0, Math.min(selectionLimit, Math.max(1, count))).map(entry => entry.key))
    setPromptOpen(false)
    setCopyStatus('')
  }
  const toggle = (key: string) => {
    setSelected(current => current.includes(key) ? current.filter(item => item !== key) : current.length < selectionLimit ? [...current, key] : current)
    setPromptOpen(false)
    setCopyStatus('')
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(prompt); setCopyStatus('Prompt copied.') }
    catch { promptRef.current?.focus(); promptRef.current?.select(); setCopyStatus('Prompt selected. Use your device’s copy shortcut.') }
  }

  return <main className="exam-library mistakes-page">
    <button className="back-link" onClick={onBack}><ArrowLeft size={15} /> Home</button>
    <h1>Incorrect answers</h1>
    <p>Search your incorrect answers and select questions to build a practice exam.</p>
    <div className="mistakes-filters">
      <label>Search<input type="search" value={search} onChange={event => changeFilter(setSearch, event.target.value)} placeholder="Question, answer, topic or exam" /></label>
      <label>Topic<select value={topic} onChange={event => changeFilter(setTopic, event.target.value)}><option value="">All topics</option>{topics.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>Exam<select value={exam} onChange={event => changeFilter(setExam, event.target.value)}><option value="">All exams</option>{exams.map(title => <option key={title} value={title}>{title}</option>)}</select></label>
      <label>Question type<select value={type} onChange={event => changeFilter(setType, event.target.value)}><option value="">All types</option>{Object.entries(typeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    </div>
    <div className="mistakes-selection">
      <label>Number to select<input type="number" min={1} max={selectionLimit} value={count} onChange={event => setCount(Math.max(1, Math.min(selectionLimit, Math.floor(Number(event.target.value) || 1))))} /></label>
      <button className="secondary-button" onClick={selectCount} disabled={!filtered.length}>Select first {Math.min(count, filtered.length)} matching</button>
      <button className="secondary-button" onClick={() => { setSelected([]); setPromptOpen(false) }} disabled={!selected.length}>Clear selection</button>
      <span>{selectedEntries.length} selected (max {selectionLimit}); selection stays when filters change.</span>
    </div>
    <div className="mistakes-actions">
      <button className="primary-button" disabled={!selectedEntries.length} onClick={() => { setPromptOpen(true); setCopyStatus('') }}>Generate practice prompt</button>
      <button className="secondary-button" onClick={onImport}>Import exam JSON</button>
    </div>
    {promptOpen && <section className="mistakes-prompt" aria-label="Practice exam prompt">
      <h2>Practice exam prompt</h2>
      <p>Copy this prompt into your AI tool, then import the JSON response. It includes the selected questions, your answers, and the correct answers.</p>
      <label>Exam mode<select value={mode} onChange={event => { setMode(event.target.value as Exam['mode']); setCopyStatus('') }}><option value="washback">Washback</option><option value="feedback">Feedback</option></select></label>
      <label>Prompt<textarea ref={promptRef} readOnly rows={9} value={prompt} onFocus={event => event.currentTarget.select()} /></label>
      <div className="mistakes-actions"><button className="primary-button" onClick={copy}><Copy size={14} /> Copy prompt</button><button className="secondary-button" onClick={onImport}>Import exam JSON</button></div>
      <p role="status">{copyStatus}</p>
    </section>}
    <p role="status">{!ready ? 'Loading answers…' : `${filtered.length} matching ${filtered.length === 1 ? 'answer' : 'answers'}.`}</p>
    {ready && !incorrect.length && <p>No incorrect answers yet.</p>}
    {shown.map(entry => <article key={entry.key}>
      <label className="mistake-select"><input type="checkbox" checked={selected.includes(entry.key)} disabled={!selected.includes(entry.key) && selected.length >= selectionLimit} onChange={() => toggle(entry.key)} /><span>Select for practice</span></label>
      <h2>{entry.examTitle}</h2><p>{entry.topic} · {typeLabels[questionType(entry)]}</p><AnswerHistory history={[entry]} />
    </article>)}
    {filtered.length > 0 && <nav className="mistakes-pagination" aria-label="Incorrect answers pages">
      <button className="secondary-button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button>
      <span>Page {currentPage} of {pages}</span>
      <button className="secondary-button" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Next</button>
    </nav>}
  </main>
}
