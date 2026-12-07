import { displayNumber, isFarsi, tr } from './i18n'
﻿import { useMemo, useRef, useState } from 'react'
import { ArrowLeft, Copy } from 'lucide-react'
import { AnswerHistory } from './AnswerHistory'
import { defaultPrompt, makePrompt } from './examPrompt'
import type { Exam, QuestionType } from './exam'
import { mistakeSource, type QuestionHistoryEntry } from './questionHistory'
import { studyInstructions } from './studyPurpose'
import NumberField from './NumberField'
import { searchableText } from './persian'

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

  const incorrect = useMemo(() => history.filter(entry => entry.outcome === 'needs review' || entry.firstIncorrectAnswer !== undefined), [history])
  const topics = useMemo(() => Array.from(new Map(incorrect.map(entry => [entry.topicKey, entry.topic]))).sort((a, b) => a[1].localeCompare(b[1])), [incorrect])
  const exams = useMemo(() => Array.from(new Set(incorrect.map(entry => entry.examTitle))).sort((a, b) => a.localeCompare(b)), [incorrect])
  const filtered = useMemo(() => {
    const query = searchableText(search)
    return incorrect.filter(entry => (!topic || entry.topicKey === topic) && (!exam || entry.examTitle === exam) && (!type || questionType(entry) === type) &&
      (!query || [entry.question.prompt, entry.topic, entry.examTitle, entry.learnerAnswer, entry.firstIncorrectAnswer, entry.question.choices.find(choice => choice.id === entry.question.answer)?.text, entry.question.expectedAnswer].some(value => value && searchableText(value).includes(query))))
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
    <button className="back-link" onClick={onBack}><ArrowLeft size={15} /> {' '}{tr("Home")}</button>
    <h1>{tr("Incorrect answers")}</h1>
    <p>{tr("Search your incorrect answers and select questions to build a practice exam.")}</p>
    <p>{tr('Questions you corrected after an initial wrong answer are included too.')}</p>
    <div className="mistakes-filters">
      <label>{tr("Search")}<input type="search" value={search} onChange={event => changeFilter(setSearch, event.target.value)} placeholder={tr("Question, answer, topic or exam")} /></label>
      <label>{tr("Topic")}<select value={topic} onChange={event => changeFilter(setTopic, event.target.value)}><option value="">{tr("All topics")}</option>{topics.map(([key, label]) => <option key={key} value={key}>{tr(label)}</option>)}</select></label>
      <label>{tr("Exam")}<select value={exam} onChange={event => changeFilter(setExam, event.target.value)}><option value="">{tr("All exams")}</option>{exams.map(title => <option key={title} value={title}>{title}</option>)}</select></label>
      <label>{tr("Question type")}<select value={type} onChange={event => changeFilter(setType, event.target.value)}><option value="">{tr("All types")}</option>{Object.entries(typeLabels).map(([key, label]) => <option key={key} value={key}>{tr(label)}</option>)}</select></label>
    </div>
    <div className="mistakes-selection">
      <label>{tr("Number to select")}<NumberField min={1} max={selectionLimit} value={count} onValue={value => setCount(Math.max(1, Math.min(selectionLimit, Math.floor(Number(value) || 1))))} /></label>
      <button className="secondary-button" onClick={selectCount} disabled={!filtered.length}>{tr("Select first")}{' '}{Math.min(count, filtered.length)} {' '}{tr("matching")}</button>
      <button className="secondary-button" onClick={() => { setSelected([]); setPromptOpen(false) }} disabled={!selected.length}>{tr("Clear selection")}</button>
      <span>{selectedEntries.length} {' '}{tr("selected (max")}{' '}{selectionLimit}{tr("); selection stays when filters change.")}</span>
    </div>
    <div className="mistakes-actions">
      <button className="primary-button" disabled={!selectedEntries.length} onClick={() => { setPromptOpen(true); setCopyStatus('') }}>{tr("Generate practice prompt")}</button>
      <button className="secondary-button" onClick={onImport}>{tr("Import exam JSON")}</button>
    </div>
    {promptOpen && <section className="mistakes-prompt" aria-label={tr("Practice exam prompt")}>
      <h2>{tr("Practice exam prompt")}</h2>
      <p>{tr("Copy this prompt into your AI tool, then import the JSON response. It includes the selected questions, your answers, and the correct answers.")}</p>
      <label>{tr("Exam mode")}<select value={mode} onChange={event => { setMode(event.target.value as Exam['mode']); setCopyStatus('') }}><option value="washback">{tr("Washback")}</option><option value="feedback">{tr("Feedback")}</option></select></label>
      <label>{tr("Prompt")}<textarea ref={promptRef} readOnly rows={9} value={prompt} onFocus={event => event.currentTarget.select()} /></label>
      <div className="mistakes-actions"><button className="primary-button" onClick={copy}><Copy size={14} /> {' '}{tr("Copy prompt")}</button><button className="secondary-button" onClick={onImport}>{tr("Import exam JSON")}</button></div>
      <p role="status">{tr(copyStatus)}</p>
    </section>}
    <p role="status">{!ready ? tr("Loading answers…") : isFarsi() ? `${displayNumber(filtered.length)} پاسخ پیدا شد.` : `${filtered.length} matching ${filtered.length === 1 ? 'answer' : 'answers'}.`}</p>
    {ready && !incorrect.length && <p>{tr("No incorrect answers yet.")}</p>}
    {shown.map(entry => <article key={entry.key}>
      <label className="mistake-select"><input type="checkbox" checked={selected.includes(entry.key)} disabled={!selected.includes(entry.key) && selected.length >= selectionLimit} onChange={() => toggle(entry.key)} /><span>{tr("Select for practice")}</span></label>
      <h2>{entry.examTitle}</h2><p>{entry.topic} · {tr(typeLabels[questionType(entry)])}</p><AnswerHistory history={[entry]} />
    </article>)}
    {filtered.length > 0 && <nav className="mistakes-pagination" aria-label={tr("Incorrect answers pages")}>
      <button className="secondary-button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{tr("Previous")}</button>
      <span>{tr("Page")}{' '}{currentPage} {' '}{tr("of")}{' '}{pages}</span>
      <button className="secondary-button" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>{tr("Next")}</button>
    </nav>}
  </main>
}
