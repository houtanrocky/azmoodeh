import { demoExamFa } from './demoExamFa'
import { explanationPromptFa } from './prompts-fa'
import { displayDate, displayNumber, isFarsi, setLanguage, tr } from './i18n'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { itemPath, resolveRoute, screenPaths, type Screen } from './routes'
import { Pagination, usePagination } from './Pagination'
import Feynman from './FeynmanPage'
import type { FeynmanSession } from './feynman'
import { answerSoundsEnabled, playAnswerSound, setAnswerSoundsEnabled } from './answerSounds'
import { AnswerHistory } from './AnswerHistory'
import MistakesPage from './MistakesPage'
import { defaultPrompt, makePrompt, type PromptSpec } from './examPrompt'
import { addDailyQuestion, addDailySubject, loadWorkspace, saveAttempt, saveLectureSession, saveFeynmanSession } from './library'
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Archive, BookOpen, CalendarCheck2, Check, CheckCheck, ChevronDown, CircleHelp, Clock3, Copy, FileJson2, Focus, Layers2, Lightbulb, Mic, Moon, Pause, Play, Plus, RotateCcw, Sun, Volume2, VolumeX, X, Minus } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { demoExam, parseStudyDocument, type Exam, type Question, type QuestionType } from './exam'
import { lectureMode, makeLecturePrompt, type Lecture } from './lecture'
import { demoLecture, demoLectureFarsi } from './lectureDemo'
import LectureRoom, { newLectureSession } from './LectureRoom'
import LectureSetup from './LectureSetup'
import MathToolbox from './MathToolbox'
import { relatednessLevels, studyInstructions, studyPurposes, type Relatedness, type StudyPurpose } from './studyPurpose'
import { buildReview, mistakeSource, questionHistory, reviewLimit, topicStatistics, type QuestionHistoryEntry, type ReviewHistory } from './questionHistory'
import TopicStatistics from './TopicStatistics'
import WorkspaceBackup from './WorkspaceBackup'
import type { LectureSession } from './workspace'
import { dailyTasks, isDay, localDay, recordDailySolve, type DailyAttempt, type DailyQuestion, type DailySelection, type DailySubject } from './daily'
import DailyQuestions from './DailyQuestions'
import NumberField from './NumberField'
import ImportExamPreview from './ImportExamPreview'
import QuestionSources from './QuestionSources'
import { DailyCelebration, DailyReminder } from './DailyChecklist'

export type RunData = { id: string; updated: number; completed?: boolean; exam: Exam; mode: Exam['mode']; index: number; answers: Record<string, string>; firstAnswers?: Record<string, string>; responses: Record<string, string>; selfGrades: Record<string, 'met' | 'review'>; committed: string[]; hints: Record<string, number>; work: Record<string, string>; revealedChoices: string[]; explanations: Record<string, string>; seconds: number; paused: boolean; studyGuideOpen: boolean; review?: ReviewHistory; daily?: DailyAttempt }
const questionType = (q: Question): QuestionType => q.type ?? (q.choices.length ? 'multiple-choice' : 'short-answer')
const fmtTime = (n: number) => `${String(Math.floor(n / 3600)).padStart(2, '0')}:${String(Math.floor(n / 60) % 60).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
const RichText = lazy(() => import('./RichText'))
const reminderKey = 'stillroom.daily-reminder-dismissed'
function Content({ text, className = '' }: { text: string; className?: string }) {
  return <Suspense fallback={<div dir="auto" className={`rich-text ${className}`}>{text}</div>}><RichText text={text} className={className} /></Suspense>
}

function AnswerComparison({ response, model, proof }: { response: string; model: string; proof: boolean }) {
  const id = useId()
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 650px)').matches)
  const [showModel, setShowModel] = useState(false)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 650px)')
    const update = () => setCompact(media.matches)
    media.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      media.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  const panels = [
    { key: 'your', label: proof ? 'Your proof' : 'Your answer', text: response },
    { key: 'model', label: proof ? 'Model proof' : 'Model answer', text: model },
  ]
  return <div className="answer-comparison">
    <div className="choice-switch comparison-switch" role="tablist" aria-label={tr("Compare answers")} onKeyDown={event => {
      const { key } = event
      if (key !== 'Home' && key !== 'End' && key !== 'ArrowLeft' && key !== 'ArrowRight') return
      const next = key !== 'Home' && (key === 'End' || !showModel)
      event.preventDefault()
      setShowModel(next)
      document.getElementById(`${id}-${next ? 'model' : 'your'}-tab`)?.focus()
    }}>
      {panels.map(({ key, label }) => <button key={key} role="tab" id={`${id}-${key}-tab`} aria-controls={`${id}-${key}-panel`}
        aria-selected={showModel === (key === 'model')} tabIndex={showModel === (key === 'model') ? 0 : -1}
        onClick={() => setShowModel(key === 'model')}>{tr(label)}</button>)}
    </div>
    <div className="comparison-columns">
      {panels.map(({ key, label, text }) => <section key={key} className="comparison-panel" id={`${id}-${key}-panel`}
        role={compact ? 'tabpanel' : undefined} aria-labelledby={compact ? `${id}-${key}-tab` : undefined}
        tabIndex={compact ? 0 : undefined} data-selected={showModel === (key === 'model')}>
        <h3>{tr(label)}</h3><Content text={text} />
      </section>)}
    </div>
  </div>
}

const questionLabel = (index: number) => tr('Question {{number}}', { number: displayNumber(index + 1) })
const reviewLabel = (count: number) => isFarsi() ? `مرور ${displayNumber(count)} پرسش` : `Review ${count} ${count === 1 ? 'question' : 'questions'}`
const answeredCount = (attempt: RunData) => questionHistory([attempt]).filter(entry => entry.outcome !== 'unanswered').length

function ExplanationDocument({ raw, questionId }: { raw: string; questionId: string }) {
  try {
    const doc = JSON.parse(raw)
    if (doc.protocol !== 'stillroom.explanation.v1' || doc.questionId !== questionId || !Array.isArray(doc.blocks)) throw new Error()
    return <div className="explanation-document"><h3>{String(doc.title || tr('Question explanation'))}</h3>{doc.blocks.slice(0, 20).map((block: any, i: number) => block.type === 'markdown' && typeof block.content === 'string' ? <Content key={i} text={block.content} /> : block.type === 'svg' ? <SafeDiagram key={i} diagram={block} /> : null)}</div>
  } catch { return <p className="error-text">{tr('That response does not match the آزموده explanation format. Copy a valid JSON response into the box.')}</p> }
}
function SafeDiagram({ diagram }: { diagram: any }) {
  const allowed = new Set(['line', 'circle', 'rect', 'path', 'text', 'polygon'])
  const attrs = ['x','y','x1','y1','x2','y2','cx','cy','r','width','height','points','d','fill','stroke','strokeWidth']
  if (typeof diagram.viewBox !== 'string' || !/^0 0 [\d.]+ [\d.]+$/.test(diagram.viewBox) || !Array.isArray(diagram.elements)) return null
  return <figure className="explanation-diagram"><figcaption>{String(diagram.title || tr('Diagram'))}</figcaption><svg viewBox={diagram.viewBox} role="img" aria-label={String(diagram.title || tr('Explanation diagram'))}>{diagram.elements.slice(0, 100).map((el: any, i: number) => { if (!allowed.has(el.shape)) return null; const props = Object.fromEntries(attrs.filter(k => el[k] !== undefined && (typeof el[k] === 'number' || (['fill','stroke','d','points'].includes(k) && typeof el[k] === 'string'))).map(k => [k, el[k]])); return el.shape === 'text' ? <text key={i} {...props}>{String(el.text || '').slice(0, 80)}</text> : el.shape === 'line' ? <line key={i} {...props} /> : el.shape === 'circle' ? <circle key={i} {...props} /> : el.shape === 'rect' ? <rect key={i} {...props} /> : el.shape === 'path' ? <path key={i} {...props} /> : <polygon key={i} {...props} /> })}</svg></figure>
}
function makeFollowUpPrompt(run: RunData, missed: QuestionHistoryEntry[], spec: PromptSpec, additional: string) {
  const source = mistakeSource(missed).map((item, index) => {
    const { question } = missed[index]
    const type = questionType(question)
    return { ...item, type, difficulty: question.difficulty, rubric: question.rubric }
  })
  const instructions = [studyInstructions('mistakes', source, 'transfer', '', spec.includeStudyGuide), additional.trim() ? `${isFarsi() ? 'درخواست تکمیلی یادگیرنده' : 'ADDITIONAL LEARNER REQUEST'}: ${additional.trim()}` : ''].filter(Boolean).join('\n\n')
  return makePrompt({
    ...spec,
    subject: run.exam.subject?.trim() || run.exam.title,
    goal: 'Reassess the concepts and skills behind the incorrect answers in this attempt.',
    level: 'Match the source questions',
    style: 'Create fresh questions based on the missed concepts, matching the approximate difficulty of the source questions.',
  }, instructions)
}

const resultLabels = { correct: 'Correct', 'needs review': 'Incorrect', ungraded: 'Awaiting self-check', unanswered: 'Unanswered' }

function ResultDetails({ run, history, onImport }: { run: RunData; history: QuestionHistoryEntry[]; onImport: () => void }) {
  const pagination = usePagination(history)
  const [promptOpen, setPromptOpen] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const promptRef = useRef<HTMLTextAreaElement>(null)
  const promptId = useId()
  const missed = history.filter(entry => entry.outcome === 'needs review' || entry.skipped || entry.firstIncorrectAnswer !== undefined)
  const [spec, setSpec] = useState<PromptSpec>(() => {
    const questionCounts = { 'multiple-choice': 0, 'short-answer': 0, 'free-response': 0, proof: 0 }
    missed.slice(0, 60).forEach(entry => { questionCounts[questionType(entry.question)]++ })
    return { ...defaultPrompt, mode: run.mode, hideOptionsUntilWork: Boolean(run.exam.hideOptionsUntilWork), questionCounts }
  })
  const [additional, setAdditional] = useState('')
  const prompt = promptOpen ? makeFollowUpPrompt(run, missed, spec, additional) : ''

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopyStatus('Prompt copied.')
    } catch {
      promptRef.current?.focus()
      promptRef.current?.select()
      setCopyStatus('The prompt is selected. Use your device’s copy shortcut.')
    }
  }

  return <>
    <div className="result-follow-up">
      {missed.length > 0 ? <button className="primary-button" aria-expanded={promptOpen} aria-controls={promptId} onClick={() => {
        setCopyStatus('')
        setPromptOpen(open => !open)
      }}>{promptOpen ? tr("Hide practice prompt") : tr("Practice your mistakes")}</button> : <p>{tr("No incorrect or skipped answers to build a practice exam from.")}</p>}
      <div id={promptId} hidden={!promptOpen} className="result-prompt">
        {promptOpen && <>
          <p>{tr('Use the {{count}} questions you missed or skipped to build a new exam. Copy the prompt into your AI tool, then import the JSON it returns.', { count: displayNumber(missed.length) })}</p>
          <div className="prompt-fields">
            <div className="prompt-counts"><span>{tr("Questions by type")}{' '}<small>{Object.values(spec.questionCounts).reduce((sum, count) => sum + count, 0)} {' '}{tr("total (max 60)")}</small></span><div className="prompt-count-grid">{([['multiple-choice', 'Multiple choice'], ['short-answer', 'Short answer'], ['free-response', 'Written response'], ['proof', 'Proof']] as [QuestionType, string][]).map(([type, label]) => <label key={type}><span>{tr(label)}</span><NumberField aria-label={`${tr(label)} ${tr("question count")}`} min={0} max={60} value={spec.questionCounts[type]} onValue={text => {
              const value = Number(text)
              setSpec(current => {
                const otherTotal = Object.entries(current.questionCounts).reduce((sum, [key, count]) => sum + (key === type ? 0 : count), 0)
                const count = Math.max(otherTotal ? 0 : 1, Math.min(60 - otherTotal, Number.isFinite(value) ? value : 1))
                return { ...current, hideOptionsUntilWork: current.hideOptionsUntilWork, questionCounts: { ...current.questionCounts, [type]: count } }
              })
              setCopyStatus('')
            }} /></label>)}</div></div>
            <label>{tr("Exam mode")}<select value={spec.mode} onChange={event => setSpec(current => ({ ...current, mode: event.target.value as Exam['mode'] }))}><option value="washback">{tr("Washback (hints cost points)")}</option><option value="feedback">{tr("Feedback (check and revise as you go)")}</option></select></label>
            <label className="prompt-style">{tr("Anything else? (optional)")}<textarea rows={2} value={additional} onChange={event => setAdditional(event.target.value)} placeholder={tr("Add a preference for your practice exam")} /></label>
            <label className="prompt-check"><input type="checkbox" checked={spec.hideOptionsUntilWork} onChange={event => setSpec(current => ({ ...current, hideOptionsUntilWork: event.target.checked }))} /><span><b>{tr("Solve before seeing choices")}</b></span></label>
            <label className="prompt-check"><input type="checkbox" checked={spec.includeReferences} onChange={event => setSpec(current => ({ ...current, includeReferences: event.target.checked }))} /><span><b>{tr("Suggest books and chapters")}</b></span></label>
            <label className="prompt-check"><input type="checkbox" checked={spec.includeStudyGuide} onChange={event => setSpec(current => ({ ...current, includeStudyGuide: event.target.checked }))} /><span><b>{tr("Include a short study guide")}</b></span></label>
          </div>
          <label htmlFor={`${promptId}-text`}>{tr("Practice exam prompt")}</label>
          <textarea id={`${promptId}-text`} ref={promptRef} className="prompt-preview" dir="auto" readOnly value={prompt} spellCheck={false} onFocus={event => event.currentTarget.select()} />
          <div className="prompt-actions">
            <button className="secondary-button" onClick={onImport}><FileJson2 size={14} /> {' '}{tr("Import exam JSON")}</button>
            <button className="primary-button" onClick={copy}><Copy size={14} /> {' '}{tr("Copy prompt")}</button>
          </div>
          <div role="status">{tr(copyStatus)}</div>
        </>}
      </div>
    </div>
    <table className="result-table">
      <caption>{tr("Question results")}</caption>
      <thead><tr><th scope="col">#</th><th scope="col">{tr("Question")}</th><th scope="col">{tr("Result")}</th></tr></thead>
      <tbody>{pagination.items.map((entry, index) => <tr key={entry.key} data-outcome={entry.outcome}>
        <th scope="row">{pagination.offset + index + 1}</th>
        <td><Content text={entry.question.prompt} /></td>
        <td>{tr(entry.skipped ? 'Skipped' : resultLabels[entry.outcome])}<details><summary>{tr("Review answer")}</summary><AnswerHistory history={[entry]} /></details></td>
      </tr>)}</tbody>
    </table>
    <Pagination {...pagination} onChange={pagination.setPage} label="Question results" />
  </>
}

export default function App() {
  const { i18n } = useTranslation()
  const mistakePickerId = useId()
  const sampleExam = isFarsi() ? demoExamFa : demoExam
  const language = i18n.language === 'fa' ? 'fa' : 'en'
  useEffect(() => {
    document.documentElement.lang = language
    document.title = tr('آزموده | Exam practice')
    document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr'
  }, [language])
  const [fontScale, setFontScale] = useState(() => {
    try { return Math.max(0.9, Math.min(1.2, Number(localStorage.getItem('stillroom.fontScale')) || 1)) } catch { return 1 }
  })
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try { return localStorage.getItem('stillroom.theme') === 'dark' ? 'dark' : 'light' } catch { return 'light' }
  })
  const [answerSound, setAnswerSound] = useState(answerSoundsEnabled)
  const location = useLocation()
  const navigate = useNavigate()
  const { screen, id: routeId } = resolveRoute(location.pathname)
  const setScreen = (next: Screen) => { const path = screenPaths[next]; if (path) navigate(path) }
  const [dailySubjects, setDailySubjects] = useState<DailySubject[]>([])
  const [dailyQuestions, setDailyQuestions] = useState<DailyQuestion[]>([])
  const dailyParams = new URLSearchParams(location.search)
  const selectedSubject = dailyParams.get('subject')
  const selectedDay = dailyParams.get('day')
  const dailySelection: DailySelection | undefined = selectedSubject && isDay(selectedDay) ? { subjectId: selectedSubject, day: selectedDay } : undefined
  const setDailySelection = (selection: DailySelection) => { const params = new URLSearchParams({ subject: selection.subjectId, day: selection.day }); navigate(`/daily?${params}`) }
  const [today, setToday] = useState(localDay)
  const [reminderDismissed, setReminderDismissed] = useState(() => {
    try { return localStorage.getItem(reminderKey) } catch { return null }
  })
  const [celebration, setCelebration] = useState<{ key: string; subject: string }>()
  const celebrated = useRef(new Set<string>())
  const [backupFrom, setBackupFrom] = useState<'welcome' | 'library'>('welcome')
  const [lectureSessions, setLectureSessions] = useState<LectureSession[]>([])
  const [lectureSession, setLectureSession] = useState<LectureSession | null>(null)
  const [lectureStorageError, setLectureStorageError] = useState('')
  const [mode, setMode] = useState<Exam['mode']>(demoExam.mode)
  const [run, setRun] = useState<RunData | null>(null)
  const questionPages = usePagination(run?.exam.questions ?? [])
  useEffect(() => { questionPages.setPage(Math.floor((run?.index ?? 0) / 10) + 1) }, [run?.id, run?.index])
  const [worker, setWorker] = useState<ServiceWorkerRegistration>()
  const [updating, setUpdating] = useState(false)
  const [updateError, setUpdateError] = useState('')
  const { needRefresh: [updateAvailable], updateServiceWorker } = useRegisterSW({
    immediate: true,
    onRegisteredSW: (_, registration) => setWorker(registration),
  })
  const [examFilter, setExamFilter] = useState<'all' | 'in-progress' | 'completed'>('all')
  const [error, setError] = useState('')
  const [jsonOpen, setJsonOpen] = useState(false)
  const [importPreview, setImportPreview] = useState<Exam | null>(null)
  const [attachNotes, setAttachNotes] = useState(false)
  const [jsonText, setJsonText] = useState('')
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [focus, setFocus] = useState(false)
  const [promptOpen, setPromptOpen] = useState(false)
  const [promptSpec, setPromptSpec] = useState<PromptSpec>({ ...defaultPrompt, subject: '', goal: '', level: '', style: '' })
  const [promptKind, setPromptKind] = useState<'exam' | 'lecture'>('exam')
  const [lecturePrompt, setLecturePrompt] = useState({ topic: '', level: '', language: '', pages: '4', notes: '' })
  const [purpose, setPurpose] = useState<StudyPurpose>('general')
  const [sourceDrafts, setSourceDrafts] = useState<Partial<Record<StudyPurpose, string>>>({})
  const [relatedness, setRelatedness] = useState<Relatedness>('close')
  const [nextSessionClues, setNextSessionClues] = useState('')
  const [mistakeTopic, setMistakeTopic] = useState('')
  const [selectedMistakes, setSelectedMistakes] = useState<string[]>([])
  const [promptCopied, setPromptCopied] = useState(false)
  const [explainOpen, setExplainOpen] = useState(false)
  const [explainRequest, setExplainRequest] = useState('')
  const [explainCopied, setExplainCopied] = useState(false)
  const [explanationExpanded, setExplanationExpanded] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const importDialogRef = useRef<HTMLDialogElement>(null)
  const promptRef = useRef<HTMLTextAreaElement>(null)
  const promptDialogRef = useRef<HTMLElement>(null)
  const questionMapRef = useRef<HTMLDialogElement>(null)
  const finishDialogRef = useRef<HTMLDialogElement>(null)
  const questionStageRef = useRef<HTMLElement>(null)
  const answerReviewRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (confirmFinish) finishDialogRef.current?.showModal()
  }, [confirmFinish])
  useEffect(() => {
    if (jsonOpen) importDialogRef.current?.showModal()
  }, [jsonOpen])
  useEffect(() => {
    if (!promptOpen) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = promptDialogRef.current
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]') ?? [])
      .filter(element => element.getClientRects().length > 0)
    focusable()[0]?.focus()
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setPromptOpen(false); return }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) return
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus() }
      else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus() }
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      if (!document.querySelector('dialog[open]')) previous?.focus()
    }
  }, [promptOpen])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#171b18' : '#f4f5f2')
    try { localStorage.setItem('stillroom.theme', theme) } catch { /* Theme still works for this session. */ }
  }, [theme])
  useEffect(() => {
    document.documentElement.style.zoom = String(fontScale)
    try { localStorage.setItem('stillroom.fontScale', String(fontScale)) } catch { /* Keep the current size for this session. */ }
  }, [fontScale])

  useEffect(() => {
    if (!worker) return
    const check = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && !worker.installing) {
        void worker.update().catch(() => { /* Retry on the next check. */ })
      }
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    const interval = window.setInterval(check, 30 * 60 * 1000)
    return () => {
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('online', check)
      window.clearInterval(interval)
    }
  }, [worker])

  const updateQuestionCount = (type: QuestionType, value: number) => setPromptSpec(spec => {
    const otherTotal = Object.entries(spec.questionCounts).reduce((sum, [key, count]) => sum + (key === type ? 0 : count), 0)
    const nextValue = otherTotal === 0 ? Math.max(1, value) : value
    return { ...spec, hideOptionsUntilWork: spec.hideOptionsUntilWork, questionCounts: { ...spec.questionCounts, [type]: Math.max(0, Math.min(60 - otherTotal, Number.isFinite(nextValue) ? nextValue : 1)) } }
  })

  const [library, setLibrary] = useState<RunData[]>([])
  const [feynmanSessions, setFeynmanSessions] = useState<FeynmanSession[]>([])
  const dailyAttempts = useMemo(() => run?.daily ? [run, ...library.filter(item => item.id !== run.id)] : library, [library, run])
  const todaysTasks = useMemo(() => dailyTasks(dailySubjects, dailyQuestions, dailyAttempts, today), [dailySubjects, dailyQuestions, dailyAttempts, today])
  const doneToday = todaysTasks.filter(task => task.status === 'solved' || task.status === 'later').length
  const review = useMemo(() => screen === 'welcome' ? buildReview(library) : null, [library, screen])
  const reviewCount = review?.exam.questions.length ?? 0
  const unfinished = run && !run.completed ? run : null
  const pendingReview = unfinished?.review ? unfinished : library.find(item => item.id !== run?.id && item.review && !item.completed)
  const pendingExam = unfinished && !unfinished.review && !unfinished.daily ? unfinished : library.find(item => item.id !== run?.id && !item.review && !item.daily && !item.completed)
  const visibleAttempts = library.filter(item => examFilter === 'all' || Boolean(item.completed) === (examFilter === 'completed'))
  const attemptPages = usePagination(visibleAttempts)
  const resultAttempt = screen === 'results' ? run : null
  const resultHistory = useMemo(() => resultAttempt ? questionHistory([resultAttempt]) : [], [resultAttempt])
  const resultReview = useMemo(() => resultAttempt ? buildReview([resultAttempt]) : null, [resultAttempt])
  const resultReviewCount = resultReview?.exam.questions.length ?? 0
  const history = useMemo(() => questionHistory(resultAttempt
    ? [resultAttempt, ...library.filter(item => item.id !== resultAttempt.id)]
    : library), [library, resultAttempt])
  const topics = useMemo(() => topicStatistics(history), [history])
  const mistakes = useMemo(() => purpose === 'mistakes' ? history.filter(entry => entry.practice) : [], [history, purpose])
  const pickedMistakes = useMemo(() => {
    const selected = new Set(selectedMistakes)
    return mistakes.filter(entry => selected.has(entry.key))
  }, [mistakes, selectedMistakes])
  const mistakePages = usePagination(mistakes.filter(entry => !mistakeTopic || entry.topicKey === mistakeTopic))
  const source = sourceDrafts[purpose] ?? ''
  const purposeDetails = studyPurposes[purpose]
  const lecturePages = Number(lecturePrompt.pages)
  const usesAttachment = purpose === 'review' && attachNotes
  const promptReady = promptKind === 'lecture' ? Number.isInteger(lecturePages) && lecturePages >= 1 && lecturePages <= 20 : purpose === 'mistakes' ? pickedMistakes.length > 0 : purpose === 'general' || usesAttachment || Boolean(source.trim())
  const makeCurrentPrompt = () => promptOpen && promptReady ? promptKind === 'lecture' ? makeLecturePrompt(lecturePrompt.topic, lecturePrompt.level, lecturePrompt.language, lecturePages, lecturePrompt.notes) : makePrompt({
    ...promptSpec,
    subject: promptSpec.subject.trim() || (purpose === 'general' ? defaultPrompt.subject : 'Infer the subject from the learner material'),
    goal: promptSpec.goal.trim() || (purpose === 'general' ? defaultPrompt.goal : purposeDetails.label),
    level: promptSpec.level.trim() || (purpose === 'general' ? defaultPrompt.level : 'Match the learner material'),
    style: promptSpec.style.trim() || (purpose === 'general' ? defaultPrompt.style : 'Follow the study purpose'),
  }, [
    usesAttachment ? isFarsi() ? 'جزوهٔ پیوست‌شده به این پیام را منبع اصلی آزمون قرار دهید. اگر پیوست را دریافت نکردید، ابتدا آن را درخواست کنید.' : 'Use the notes attached to this message as the primary source. If the attachment is missing, ask for it before generating the exam.' : '',
    studyInstructions(purpose, purpose === 'mistakes' ? mistakeSource(pickedMistakes) : source, relatedness, nextSessionClues, promptSpec.includeStudyGuide),
  ].filter(Boolean).join('\n\n')) : ''

  const [prompt, setPrompt] = useState('')
  useEffect(() => {
    if (!promptOpen || !promptReady) {
      setPrompt('')
      return
    }
    const timer = window.setTimeout(() => setPrompt(makeCurrentPrompt()), 200)
    return () => window.clearTimeout(timer)
  }, [promptOpen, promptReady, promptKind, lecturePrompt, lecturePages, promptSpec, purpose, source, pickedMistakes, relatedness, nextSessionClues, language, usesAttachment])

  useEffect(() => { setPromptCopied(false) }, [prompt])

  const openMistakePractice = (topic = '', selected: string[] = []) => {
    setPromptKind('exam')
    setPurpose('mistakes')
    setMistakeTopic(topic)
    setSelectedMistakes(selected)
    setPromptCopied(false)
    setPromptOpen(true)
  }

  const copyPrompt = async () => {
    const currentPrompt = makeCurrentPrompt()
    if (!currentPrompt) return
    try {
      await navigator.clipboard.writeText(currentPrompt)
    } catch {
      if (promptRef.current) promptRef.current.value = currentPrompt
      promptRef.current?.select()
      if (!document.execCommand('copy')) return
    }
    setPromptCopied(true)
    window.setTimeout(() => setPromptCopied(false), 2200)
  }

  const [ready, setReady] = useState(false)
  const [storageError, setStorageError] = useState('')
  useEffect(() => {
    let mounted = true
    loadWorkspace().then(({ attempts, lectures, dailySubjects, dailyQuestions, feynmanSessions }) => {
      if (!mounted) return
      setLibrary(attempts)
      setFeynmanSessions(feynmanSessions)
      setLectureSessions(lectures)
      setDailySubjects(dailySubjects)
      setDailyQuestions(dailyQuestions)
      const latest = attempts.find(item => !item.completed)
      if (latest && screen !== 'run' && screen !== 'results') { setRun(latest); setMode(latest.mode) }
      setReady(true)
    }).catch(error => {
      if (mounted) setStorageError(error instanceof Error && error.message.startsWith('Close any other آزموده tabs')
        ? error.message
        : 'Could not open the workspace. Check browser storage permissions and reload.')
    })
    return () => { mounted = false }
  }, [])
  useEffect(() => {
    if (!ready || !routeId) return
    if ((screen === 'run' || screen === 'results') && run?.id !== routeId) {
      const attempt = library.find(item => item.id === routeId)
      if (attempt) { setRun(attempt); setMode(attempt.mode) }
    }
    if (screen === 'lecture' && lectureSession?.id !== routeId) {
      const session = lectureSessions.find(item => item.id === routeId)
      if (session) setLectureSession(session)
    }
  }, [ready, screen, routeId, library, lectureSessions, run?.id, lectureSession?.id])
  useEffect(() => {
    const timer = window.setInterval(() => setToday(localDay()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!ready || !run || run.id !== routeId || (screen !== 'run' && screen !== 'results')) return
    const attempt = { ...run, updated: Date.now() }
    saveAttempt(attempt).then(() => {
      setLibrary(items => [attempt, ...items.filter(item => item.id !== attempt.id)])
      setStorageError('')
    }).catch(() => setStorageError('Your latest changes could not be saved. Check available browser storage.'))
  }, [run, screen, ready, routeId])
  useEffect(() => {
    if (!run?.daily?.solvedOn || screen !== 'run') return
    const daily = run.daily
    const key = JSON.stringify([daily.questionId, daily.version])
    if (celebrated.current.has(key)) return
    celebrated.current.add(key)
    if (library.some(item => item.daily?.questionId === daily.questionId && item.daily.version === daily.version && item.daily.solvedOn)) return
    setCelebration({ key, subject: run.exam.subject ?? 'this subject' })
  }, [run, screen, library])
  useEffect(() => {
    if (!celebration) return
    const timer = window.setTimeout(() => setCelebration(undefined), 2600)
    return () => window.clearTimeout(timer)
  }, [celebration])
  useEffect(() => {
    if (!run || run.id !== routeId || run.paused || screen !== 'run') return
    const timer = window.setInterval(() => setRun(r => r ? { ...r, seconds: r.seconds + 1 } : r), 1000)
    return () => window.clearInterval(timer)
  }, [run?.paused, run?.id, routeId, screen])

  const startWith = (selectedExam: Exam, selectedMode: Exam['mode'], review?: ReviewHistory, daily?: DailyAttempt) => {
    const active: RunData = { id: crypto.randomUUID(), updated: Date.now(), exam: selectedExam, mode: selectedMode, index: 0, answers: {}, responses: {}, selfGrades: {}, committed: [], hints: {}, work: {}, revealedChoices: [], explanations: {}, seconds: 0, paused: false, studyGuideOpen: !!(selectedExam.studyGuide || selectedExam.readingReferences?.length), review, daily: daily && { ...daily, solvedOn: undefined } }
    setRun(active); setMode(selectedMode); setLibrary(items => [active, ...items]); navigate(itemPath('exam', active.id)); setError(''); setConfirmFinish(false); setFocus(false)
    window.scrollTo(0, 0)
  }
  const resumeAttempt = (attempt: RunData) => {
    setRun(attempt); setMode(attempt.mode); navigate(itemPath('exam', attempt.id)); setError(''); setConfirmFinish(false); setFocus(false)
    window.scrollTo(0, 0)
  }
  const updateRun = (fn: (current: RunData) => RunData) => setRun(r => r ? recordDailySolve(fn(r)) : r)
  const openDaily = () => {
    setScreen('daily')
    setFocus(false)
    window.scrollTo(0, 0)
  }
  const dismissDaily = () => {
    setReminderDismissed(today)
    try { localStorage.setItem(reminderKey, today) } catch { /* Keep the dismissal for this visit. */ }
  }
  const openDailyQuestion = (subject: DailySubject, question: DailyQuestion) => {
    const matching = dailyAttempts.filter(item => item.daily?.questionId === question.id && item.daily.version === question.version)
    const existing = matching.find(item => item.daily?.solvedOn === question.day) ??
      matching.find(item => item.daily?.solvedOn) ?? matching.find(item => !item.completed)
    if (existing) { resumeAttempt(existing); return }
    startWith({ title: `${tr('Question of the Day')} · ${question.day}`, subject: subject.name, mode: 'washback', questions: [question.question] },
      'washback', undefined, { questionId: question.id, version: question.version, day: question.day })
  }
  const goToQuestion = (index: number) => {
    questionMapRef.current?.close()
    updateRun(r => ({ ...r, index }))
    window.requestAnimationFrame(() => questionStageRef.current?.focus())
  }
  const goHome = () => {
    setScreen('welcome'); setFocus(false)
    window.scrollTo(0, 0)
  }
  const closeFinish = () => {
    finishDialogRef.current?.close()
    setConfirmFinish(false)
  }
  const openImport = () => { setError(''); setJsonOpen(true) }
  const openBackup = (from: 'welcome' | 'library') => {
    setBackupFrom(from)
    setScreen('backup')
    window.scrollTo(0, 0)
  }
  const updateLecture = (session: LectureSession) => {
    const updated = { ...session, updated: Date.now() }
    setLectureSession(updated)
    setLectureSessions(sessions => [updated, ...sessions.filter(item => item.id !== updated.id)])
    saveLectureSession(updated)
      .then(() => setLectureStorageError(''))
      .catch(() => setLectureStorageError('Lecture progress could not be saved on this device.'))
  }
  const openLectures = () => {
    setScreen('lectures')
    window.scrollTo(0, 0)
  }
  const resumeLecture = (session: LectureSession) => {
    setLectureSession(session)
    navigate(itemPath('lecture', session.id))
    window.scrollTo(0, 0)
  }
  const startLecture = (lecture: Lecture) => {
    const session = newLectureSession(lecture)
    resumeLecture(session)
    updateLecture(session)
  }
  const applyUpdate = async () => {
    setUpdating(true)
    setUpdateError('')
    try {
      if (run && (screen === 'run' || screen === 'results')) await saveAttempt({ ...run, updated: Date.now() })
      if (lectureSession && screen === 'lecture') await saveLectureSession(lectureSession)
      await updateServiceWorker()
    } catch {
      setUpdating(false)
      setUpdateError('Could not apply the update. Try again.')
    }
  }
  const importJson = (raw: string) => {
    setJsonText(raw)
    setError('')
    try {
      const parsed = parseStudyDocument(raw)
      if (parsed.mode === lectureMode) {
        setJsonText('')
        setJsonOpen(false)
        startLecture(parsed)
      } else {
        setImportPreview(parsed)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read this study JSON.')
    }
  }
  const score = (source: RunData) => source.exam.questions.reduce((total, q) => {
    const graded = source.committed.includes(q.id) || (source.mode === 'feedback' && q.choices.some(choice => choice.id === source.answers[q.id]))
    if (!graded || (q.choices.length > 0 ? source.answers[q.id] !== q.answer : source.selfGrades[q.id] !== 'met')) return total
    const base = q.points ?? source.exam.pointsPerQuestion ?? 100
    const loss = q.hints.slice(0, source.hints[q.id] ?? 0).reduce((sum, h) => sum + h.cost, 0)
    return total + Math.max(0, base - loss)
  }, 0)
  const maxScore = run?.exam.questions.reduce((sum, q) => sum + (q.points ?? run.exam.pointsPerQuestion ?? 100), 0) ?? 0
  const submit = (q: Question, skipped = false) => {
    if (!run || run.committed.includes(q.id)) return
    if (q.choices.length === 0 && !(run.responses[q.id] ?? '').trim()) return
    if (run.mode === 'washback' && !skipped && q.choices.some(choice => choice.id === run.answers[q.id])) {
      playAnswerSound(run.answers[q.id] === q.answer)
    }
    const committed = [...run.committed, q.id]
    updateRun(current => ({ ...current, answers: skipped ? { ...current.answers, [q.id]: '' } : current.answers, committed }))
    window.requestAnimationFrame(() => answerReviewRef.current?.focus())
  }
  const finish = () => {
    if (!run) return
    const committed = new Set(run.committed)
    if (run.mode === 'feedback') {
      for (const q of run.exam.questions) {
        if (q.choices.some(choice => choice.id === run.answers[q.id])) committed.add(q.id)
      }
    }
    const done = { ...run, completed: true, committed: [...committed], paused: true }
    closeFinish()
    setRun(done); navigate(`${itemPath('exam', done.id)}/results`)
    window.scrollTo(0, 0)
  }
  const current = run?.exam.questions[run.index]
  const explanationPrompt = current && isFarsi() ? explanationPromptFa(current, current.id, explainRequest.trim()) : current ? `You are a patient tutor. Help the learner understand this exact question without changing its meaning.\n\nEXAM: ${run?.exam.title ?? ''}\nSUBJECT: ${run?.exam.subject ?? ''}\nQUESTION DATA (authoritative JSON):\n${JSON.stringify(current, null, 2)}\n\nLEARNER REQUEST: ${explainRequest.trim() || 'Explain the question clearly and identify what it is asking.'}\n\nAvailable output tools: Markdown text, inline/display LaTeX, and a declarative 2D SVG drawing. Use a drawing only when it materially helps (geometry, graphs, diagrams); do not emit executable code, scripts, external URLs, or 3D. Return exactly one JSON object, no fences or extra prose, in this protocol:\n{\n  "protocol": "stillroom.explanation.v1",\n  "questionId": ${JSON.stringify(current.id)},\n  "title": "Brief heading",\n  "blocks": [\n    { "type": "markdown", "content": "Explanation using Markdown and delimited LaTeX" },\n    { "type": "svg", "title": "Diagram title", "viewBox": "0 0 400 240", "elements": [{ "shape": "line", "x1": 20, "y1": 120, "x2": 380, "y2": 120, "stroke": "#536b55", "strokeWidth": 2 }, { "shape": "circle", "cx": 200, "cy": 120, "r": 8, "fill": "#536b55" }, { "shape": "text", "x": 208, "y": 110, "text": "A", "fill": "#303a32" }] }\n  ]\n}\nUse only markdown blocks and SVG elements line, circle, rect, path, text, polygon. SVG coordinates must fit viewBox; use simple paths and short labels. Omit SVG when unnecessary. Do not reveal the answer unless the learner explicitly asks; focus on interpreting terms, givens, goals, and a first step. Do not include HTML or arbitrary SVG attributes.` : ''
  const copyExplanationPrompt = async () => { try { await navigator.clipboard.writeText(explanationPrompt) } catch { /* The prompt remains selectable in its preview. */ } setExplainCopied(true); window.setTimeout(() => setExplainCopied(false), 2200) }
  const answered = run ? answeredCount(run) : 0
  const resultSummary = [
    [resultHistory.filter(entry => entry.outcome === 'needs review').length, 'missed'],
    [resultHistory.filter(entry => entry.outcome === 'correct' && entry.hintsUsed > 0).length, 'solved with hints'],
    [resultHistory.filter(entry => entry.skipped).length, 'skipped'],
    [resultHistory.filter(entry => entry.outcome === 'ungraded').length, 'awaiting self-check'],
    [resultHistory.filter(entry => entry.outcome === 'unanswered' && !entry.skipped).length, 'unanswered'],
  ] as const
  const selected = current && run ? run.answers[current.id] : undefined
  const committed = !!current && !!run?.committed.includes(current.id)
  const previousReview = committed && current ? run?.review?.[current.id] : undefined
  const isMultipleChoice = !!current && current.choices.length > 0
  const correct = !!current && (isMultipleChoice ? selected === current.answer : run?.selfGrades[current.id] === 'met')
  const choicesHidden = !!current && isMultipleChoice && !committed && !!run?.exam.hideOptionsUntilWork && !run.revealedChoices.includes(current.id)
  const correctChoice = current?.choices.find(choice => choice.id === current.answer)
  const earned = current && run && committed && correct ? Math.max(0, (current.points ?? run.exam.pointsPerQuestion ?? 100) - current.hints.slice(0, run.hints[current.id] ?? 0).reduce((s, h) => s + h.cost, 0)) : 0
  const choicesView = current && run && <div className="choices-list" role="group" aria-label={tr("Answer choices")}>{current.choices.map((choice, i) => { const chosen = selected === choice.id; const reveal = committed || (run.mode === 'feedback' && chosen); const isAnswer = choice.id === current.answer; return <button key={choice.id} className={`choice ${chosen ? 'chosen' : ''} ${reveal && isAnswer ? 'correct' : ''} ${reveal && chosen && !isAnswer ? 'incorrect' : ''} ${committed ? 'locked' : ''}`} onClick={() => {
    if (committed) return
    if (run.mode === 'feedback' && !chosen) playAnswerSound(isAnswer)
    updateRun(r => ({
      ...r,
      answers: { ...r.answers, [current.id]: r.answers[current.id] === choice.id && r.mode === 'washback' ? '' : choice.id },
      ...(r.mode === 'feedback' ? { firstAnswers: { ...r.firstAnswers, [current.id]: r.firstAnswers?.[current.id] ?? (r.answers[current.id] || choice.id) } } : {}),
    }))
  }} disabled={committed}><span className="choice-letter">{isFarsi() ? displayNumber(i + 1) : String.fromCharCode(65 + i)}</span><Content className="choice-text" text={choice.text} /><span className="choice-result">{reveal && isAnswer ? <Check size={16} /> : reveal && chosen ? <X size={15} /> : chosen ? <span className="radio-dot" /> : null}</span></button> })}</div>
  const choiceReview = current?.choiceExplanations && current.choices.filter(choice => choice.id !== current.answer && current.choiceExplanations?.[choice.id]).map(choice => <div className="choice-review-row" key={choice.id}><div className="choice-review-label"><span>{tr("Wrong option")}{' '}{isFarsi() ? displayNumber(current.choices.indexOf(choice) + 1) : String.fromCharCode(65 + current.choices.indexOf(choice))}</span><Content className="wrong-choice-value" text={choice.text} /></div><Content className="choice-review-text" text={current.choiceExplanations?.[choice.id] ?? ''} /></div>)
  const questionMap = run && <><div className="question-map">{questionPages.items.map((question, pageIndex) => {
    const index = questionPages.offset + pageIndex
    const active = index === run.index
    const done = run.committed.includes(question.id) || (run.mode === 'feedback' && !!run.answers[question.id])
    const skipped = done && question.choices.length > 0 && !run.answers[question.id]
    const isCorrect = question.choices.length > 0 ? run.answers[question.id] === question.answer : run.selfGrades[question.id] === 'met'
    return <button key={question.id} className={`map-item ${active ? 'current' : ''} ${done ? 'done' : ''} ${done && isCorrect ? 'map-correct' : ''}`}
      onClick={() => goToQuestion(index)} disabled={run.mode === 'washback' && !done && index > run.index}
      aria-current={active ? 'step' : undefined} aria-label={[questionLabel(index), question.topic, skipped ? tr('Skipped') : done ? tr('Answered') : ''].filter(Boolean).join(isFarsi() ? '، ' : ', ')}>
      <span className="map-num">{done && isCorrect ? <Check size={12} /> : String(index + 1)}</span>
      <span className="map-topic">{question.topic || questionLabel(index)}</span>
      <span className="map-state">{active ? tr('Current') : skipped ? tr("Skipped") : done ? tr("Done") : ''}</span>
    </button>
  })}</div><Pagination {...questionPages} onChange={questionPages.setPage} label="Question map" /></>
  const hintsUsed = current && run ? run.hints[current.id] ?? 0 : 0
  const nextHint = current?.hints[hintsUsed]
  const allCommitted = !!run && run.committed.length === run.exam.questions.length
  const lastQuestion = !!run && run.index === run.exam.questions.length - 1
  const advance = () => {
    if (!run) return
    if (run.mode === 'washback' && allCommitted) finish()
    else if (lastQuestion) setConfirmFinish(true)
    else goToQuestion(run.index + 1)
  }
  const mainAction = current && run && (() => {
    if (choicesHidden) return { label: 'Reveal choices', disabled: !(run.work[current.id] ?? '').trim(), onClick: () => {
      updateRun(r => ({ ...r, revealedChoices: [...r.revealedChoices, current.id] }))
      window.requestAnimationFrame(() => questionStageRef.current?.querySelector<HTMLButtonElement>('.choice')?.focus())
    } }
    if (!committed && !isMultipleChoice) return { label: 'Submit for review', disabled: !(run.responses[current.id] ?? '').trim(), onClick: () => submit(current) }
    if (!committed && run.mode === 'washback') return { label: 'Lock in answer', disabled: !selected, onClick: () => submit(current) }
    return { label: lastQuestion || (allCommitted && run.mode === 'washback') ? 'Finish session' : 'Next question', onClick: advance }
  })()

  return <div className={`app-shell ${screen !== 'run' ? 'has-sidebar' : ''} ${screen === 'run' && !run?.studyGuideOpen ? 'session-open' : ''} ${focus && screen === 'run' ? 'focus-mode' : ''}`}>
    {celebration && <DailyCelebration key={celebration.key} subject={celebration.subject} />}
    <header className="topbar">
      <button className="brand" onClick={goHome} aria-label={tr("آزموده home")}><span className="brand-icon" aria-hidden="true" /><span className="brand-name">آزموده</span></button>
      <div className="topbar-right">
        <label className="language-switch"><span className="sr-only">{tr('Language')}</span><select aria-label={tr('Language')} value={language} onChange={event => setLanguage(event.target.value === 'fa' ? 'fa' : 'en')}><option value="en">{tr("English")}</option><option value="fa">فارسی</option></select></label>
        {screen === 'run' && !storageError && <span className="saved-state"><span />{tr("Autosaved")}</span>}
        <div className="font-controls" role="group" aria-label={tr("Reading size")}>
          <button className="icon-button" title={tr("Decrease font size")} aria-label={tr("Decrease font size")} disabled={fontScale <= 0.9} onClick={() => setFontScale(size => Math.max(0.9, Math.round((size - 0.1) * 10) / 10))}><Minus size={14} /></button>
          <button className="icon-button" title={tr("Increase font size")} aria-label={tr("Increase font size")} disabled={fontScale >= 1.2} onClick={() => setFontScale(size => Math.min(1.2, Math.round((size + 0.1) * 10) / 10))}><Plus size={14} /></button>
        </div>
        <button className="icon-button" title={tr("Exam JSON format")} aria-label={tr("Exam JSON format")} onClick={() => setJsonOpen(true)}><CircleHelp size={17} strokeWidth={1.7} /></button>
        <button className="icon-button" title={tr(answerSound ? 'Mute answer sounds' : 'Turn on answer sounds')} aria-label={tr('Answer sounds')} aria-pressed={answerSound} onClick={() => { const next = !answerSound; setAnswerSoundsEnabled(next); setAnswerSound(next) }}>{answerSound ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>
        <button className="icon-button theme-toggle" title={tr(theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode')} aria-label={tr(theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode')} onClick={() => setTheme(current => current === 'light' ? 'dark' : 'light')}>{theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}</button>
        <div className="topbar-navigation">
          <MathToolbox />
          <button className="secondary-button library-link" onClick={() => setScreen('library')}>{tr("Exams")}</button>
        </div>
      </div>
    </header>

    {screen !== 'run' && <aside className="app-sidebar" aria-label={tr("Main navigation")}>
      <button className="sidebar-brand" type="button" onClick={goHome} aria-label={tr("آزموده home")}>
        <span className="brand-icon" aria-hidden="true" /><span className="brand-name">آزموده</span>
      </button>
      <div className="sidebar-heading"><span>{tr("YOUR STUDY DESK")}</span><small>{tr("Choose a space")}</small></div>
      <nav className="sidebar-nav">
        <Link aria-current={screen === 'welcome' ? 'page' : undefined} to="/study"><BookOpen size={17} /><span>{tr("Study")}</span></Link>
        <Link aria-current={screen === 'library' || screen === 'results' ? 'page' : undefined} to="/exams"><Layers2 size={17} /><span>{tr("Exams")}</span></Link>
        <Link aria-current={screen === 'lectures' || screen === 'lecture' ? 'page' : undefined} to="/lectures"><BookOpen size={17} /><span>{tr("Lectures")}</span></Link>
        <Link className="sidebar-daily" aria-current={screen === 'daily' ? 'page' : undefined} to="/daily"><CalendarCheck2 size={17} /><span>{tr("Question of the Day")}</span>{todaysTasks.length > 0 && <small>{doneToday}/{todaysTasks.length}</small>}</Link>
        <Link aria-current={screen === 'feynman' ? 'page' : undefined} to="/feynman"><Mic size={17} /><span>{tr("Feynman technique")}</span></Link>
        <Link aria-current={screen === 'mistakes' ? 'page' : undefined} to="/mistakes"><X size={17} /><span>{tr("Incorrect answers")}</span></Link>
        <Link aria-current={screen === 'statistics' ? 'page' : undefined} to="/statistics"><CheckCheck size={17} /><span>{tr("Progress")}</span></Link>
        <Link aria-current={screen === 'backup' ? 'page' : undefined} to="/backup"><Archive size={17} /><span>{tr("Workspace backup")}</span></Link>
      </nav>
      <p className="mobile-nav-hint">{tr('Swipe to see more spaces')}</p>
      {dailySubjects.length > 0 && <div className="sidebar-daily-status"><b>{doneToday} {' '}{tr("of")}{' '}{todaysTasks.length}</b><span>{tr("daily questions done")}</span></div>}
    </aside>}

    {storageError && <p role="alert" className="storage-alert">{tr(storageError)}</p>}
    {!ready && <main className="exam-library">{storageError
      ? <button className="secondary-button" onClick={() => window.location.reload()}>{tr('Retry loading workspace')}</button>
      : <p role="status">{tr('Loading your workspace…')}</p>}</main>}
    {(screen === 'lectures' || screen === 'lecture') && lectureStorageError && <p role="alert" className="storage-alert">{tr(lectureStorageError)}</p>}
    {updateAvailable && <div className="app-update">
      <p role="status">{tr(updateError || 'A آزموده update is ready.')}</p>
      <button className="secondary-button" onClick={applyUpdate} disabled={updating}>{tr(updating ? 'Updating...' : 'Update and reopen')}</button>
    </div>}
    {screen === 'feynman' && (!routeId || feynmanSessions.some(item => item.id === routeId)) && <Feynman key={routeId ?? 'list'} sessionId={routeId} onOpen={id => navigate(id ? itemPath('feynman', id) : '/feynman')} sessions={feynmanSessions} onBack={goHome} onSave={session => {
      setFeynmanSessions(items => [session, ...items.filter(item => item.id !== session.id)])
      void saveFeynmanSession(session).then(() => setStorageError('')).catch(() => setStorageError('Feynman session could not be saved. Check browser storage.'))
    }} />}
    {ready && (screen === 'notfound' || (routeId && ((screen === 'run' || screen === 'results') && run?.id !== routeId && !library.some(item => item.id === routeId) || screen === 'lecture' && lectureSession?.id !== routeId && !lectureSessions.some(item => item.id === routeId) || screen === 'feynman' && !feynmanSessions.some(item => item.id === routeId)))) && <main className="exam-library"><h1>{tr("Page not found")}</h1><p>{tr("This page or saved session is not available in this browser.")}</p><button className="secondary-button" onClick={goHome}>{tr("Go to Study")}</button></main>}
    {screen === 'mistakes' && <MistakesPage history={history} ready={ready} onBack={goHome} onImport={openImport} />}
    {screen === 'statistics' && <TopicStatistics topics={topics} ready={ready} onBack={() => setScreen('library')} onPractice={openMistakePractice} />}
    {screen === 'daily' && <DailyQuestions subjects={dailySubjects} questions={dailyQuestions} attempts={dailyAttempts} today={today}
      selection={dailySelection} onSelect={setDailySelection} onOpen={openDailyQuestion} onBack={goHome}
      onAddSubject={async subject => { await addDailySubject(subject); setDailySubjects(items => [...items, subject].sort((a, b) => a.name.localeCompare(b.name))) }}
      onAddQuestion={async question => { await addDailyQuestion(question); setDailyQuestions(items => [...items, question]) }}
    />}
    {screen === 'welcome' && ready && dailySubjects.length > 0 && today !== reminderDismissed && !promptOpen && !jsonOpen &&
      <DailyReminder key={today} tasks={todaysTasks} onDismiss={dismissDaily} onSelect={subjectId => {
        dismissDaily()
        setDailySelection({ subjectId, day: today })
        openDaily()
      }} />}
    {screen === 'backup' && <WorkspaceBackup
      ready={ready}
      backLabel={backupFrom === 'library' ? tr("Exams") : tr("Study")}
      onBack={() => setScreen(backupFrom)}
      onRestored={({ attempts, lectures, dailySubjects, dailyQuestions, feynmanSessions }) => {
        setLibrary(attempts)
        setFeynmanSessions(feynmanSessions)
        setLectureSessions(lectures)
        setDailySubjects(dailySubjects)
        setDailyQuestions(dailyQuestions)
        setStorageError('')
        setLectureStorageError('')
      }}
    />}
    {screen === 'lectures' && <LectureSetup
      sessions={lectureSessions}
      onSample={() => startLecture(isFarsi() ? demoLectureFarsi : demoLecture)}
      onFarsiSample={() => startLecture(demoLectureFarsi)}
      onImport={openImport}
      onBack={goHome}
    />}
    {screen === 'lecture' && lectureSession && lectureSession.id === routeId && <LectureRoom key={lectureSession.id} session={lectureSession} onChange={updateLecture} onLeave={openLectures} />}
    {screen === 'library' && <main className="exam-library">
      <button className="back-link" onClick={goHome}><ArrowLeft size={15} /> {' '}{tr("Home")}</button>
      <h1>{tr("Your exams")}</h1>
      <div className="library-tools">
      <button className="primary-button" onClick={() => { setPromptKind('exam'); setPromptOpen(true) }}>{tr("Build an exam prompt")}</button>
      <button className="secondary-button" disabled={!ready} onClick={openImport}>{tr("Import JSON")}</button>
      <button className="secondary-button" onClick={() => setScreen('statistics')}>{tr("Topic statistics")}</button>
      <button className="secondary-button" onClick={() => openBackup('library')}>{tr("Workspace backup")}</button>
      </div>
      {library.length > 0 && <div className="choice-switch library-filters" role="group" aria-label={tr("Filter exams")}>
        <button aria-pressed={examFilter === 'all'} onClick={() => { setExamFilter('all'); attemptPages.setPage(1) }}>{tr("All")}</button>
        <button aria-pressed={examFilter === 'in-progress'} onClick={() => { setExamFilter('in-progress'); attemptPages.setPage(1) }}>{tr("In progress")}</button>
        <button aria-pressed={examFilter === 'completed'} onClick={() => { setExamFilter('completed'); attemptPages.setPage(1) }}>{tr("Completed")}</button>
      </div>}
      {visibleAttempts.length === 0 && <p role="status">{!ready ? tr("Loading exams...") : examFilter === 'in-progress' ? tr("No exams in progress.") : examFilter === 'completed' ? tr("No completed exams yet.") : tr("Your exams will appear here when you start practicing.")}</p>}
      {attemptPages.items.map(item => <article key={item.id}>
        <h2>{item.exam.title}</h2>
        <p className="attempt-meta">{item.completed ? tr("Completed") : tr("In progress")} | {answeredCount(item)} {' '}{tr("of")}{' '}{item.exam.questions.length} {' '}{tr("answered |")}{' '}{displayDate(item.updated)}</p>
        <details><summary>{tr("Review answers")}</summary><AnswerHistory history={questionHistory([item])} /></details>
        {item.completed && <Link className="secondary-button session-link" to={`${itemPath('exam', item.id)}/results`}>{tr("View results")}</Link>}
        {item.completed ? <button className="secondary-button" onClick={() => startWith(item.exam, item.mode, item.review, item.daily)}>{tr("Practice again")}</button> : <Link className="secondary-button session-link" to={itemPath('exam', item.id)}>{tr("Resume attempt")}</Link>}
      </article>)}
      <Pagination {...attemptPages} onChange={attemptPages.setPage} label="Exams" />
    </main>}
    {screen === 'welcome' && ready && <main className="study-home">
      <h1>{tr("Study")}</h1>
      <section className="home-new-exam">
        <h2>{tr("New study session")}</h2>
        <p className="home-workflow">{tr('Choose what you want to practise. آزموده prepares a prompt for your AI tool.')}</p>
        <div className="home-new-actions">
          <button className="primary-button" onClick={() => { setPromptKind('exam'); setPurpose('review'); setPromptOpen(true) }}>{tr('Make an exam from notes')}</button>
          <button className="secondary-button" onClick={() => openMistakePractice()}>{tr('Practise missed questions')}</button>
          <button className="secondary-button" onClick={openImport}>{tr("Import JSON")}</button>
          <button className="back-link sample-link" onClick={() => { setPromptKind('exam'); setPurpose('general'); setPromptOpen(true) }}>{tr('Create another study prompt')}</button>
          <button className="back-link sample-link" onClick={() => startWith(sampleExam, mode)}>{tr("Try the sample exam")}</button>
        </div>
        <details className="home-options">
          <summary>{tr("Session options")}</summary>
          <div className="choice-switch" role="group" aria-label={tr("Exam mode")}>
            <button aria-pressed={mode === 'washback'} onClick={() => setMode('washback')}>{tr("Washback")}</button>
            <button aria-pressed={mode === 'feedback'} onClick={() => setMode('feedback')}>{tr("Feedback")}</button>
          </div>
          <p>{mode === 'washback' ? tr("Submit each answer to see its explanation. Hints cost points.") : tr("Check answers as you go and move between questions freely.")}</p>
          {pendingExam && <div className="home-new-actions"><button className="secondary-button" onClick={() => startWith(pendingExam.exam, mode)}>{tr("Start a fresh attempt")}</button></div>}
        </details>
      </section>
      <div className="home-sessions">
        {pendingExam && <section className="home-session">
          <div><h2>{pendingExam.exam.title}</h2><p>{answeredCount(pendingExam)} {' '}{tr("of")}{' '}{pendingExam.exam.questions.length} {' '}{tr("answered")}</p></div>
          <button className="primary-button" onClick={() => resumeAttempt(pendingExam)}>{tr("Continue session")}{' '}<ArrowRight size={16} /></button>
        </section>}
        <section className="home-session">
          <div><h2>{tr("Question of the Day")}</h2><p>{todaysTasks.length ? `${doneToday} ${tr('of')} ${todaysTasks.length} ${tr('done today')}` : tr("Set up one daily question per subject.")}</p></div>
          <button className="secondary-button" onClick={openDaily}>{tr("Open daily questions")}{' '}<ArrowRight size={16} /></button>
        </section>
        <section className="home-session">
          <div><h2>{tr("Question review")}</h2><p>{pendingReview
            ? isFarsi() ? `${answeredCount(pendingReview)} از ${pendingReview.exam.questions.length} پاسخ داده شده` : `${answeredCount(pendingReview)} of ${pendingReview.exam.questions.length} answered`
            : reviewCount ? tr("Retry questions from past sessions.") : tr("Questions you miss, skip, or use hints on will appear here.")}</p></div>
          <button className={pendingExam || (!pendingReview && !reviewCount) ? 'secondary-button' : 'primary-button'} disabled={!pendingReview && !reviewCount} onClick={() => {
            if (pendingReview) resumeAttempt(pendingReview)
            else if (review && reviewCount) startWith(review.exam, review.exam.mode, review.previous)
          }}>{pendingReview ? tr("Continue review") : reviewLabel(reviewCount || reviewLimit)} <ArrowRight size={16} /></button>
        </section>
      </div>
      <button className="back-link workspace-backup-link" onClick={() => openBackup('welcome')}>{tr("Workspace backup")}</button>
    </main>}

    {screen === 'run' && run?.id === routeId && current && <main className="run-page"><div className="run-heading"><button className="back-link" onClick={run.daily ? openDaily : goHome}><ArrowLeft size={15} /> {' '}{tr("Leave session")}</button><div className="run-title-wrap"><span className="run-subject">{run.exam.subject || 'Independent study'} <span aria-hidden="true">|</span> {run.mode === 'washback' ? tr("Washback") : tr("Feedback")}</span><h1>{run.exam.title}</h1></div><div className="run-heading-right"><div className="score-chip"><span>{tr("POINTS")}</span><b>{displayNumber(score(run))}<i> / {displayNumber(maxScore)}</i></b></div><button className={`focus-button ${focus ? 'selected' : ''}`} onClick={() => setFocus(f => !f)}><Focus size={15} /> {focus ? tr("Exit focus") : tr("Focus mode")}</button></div></div>
      {run.studyGuideOpen && <section className="study-guide-panel"><h2>{tr("Study notes")}</h2>{run.exam.studyGuide && <Content className="study-guide-content" text={run.exam.studyGuide} />}{run.exam.readingReferences?.length ? <div><h3>{tr("Suggested reading")}</h3><ul>{run.exam.readingReferences.map((item, i) => <li key={i}><Content text={item} /></li>)}</ul></div> : null}<button className="primary-button" onClick={() => updateRun(r => ({...r, studyGuideOpen:false}))}>{tr("Go to questions")}{' '}<ArrowRight size={15}/></button></section>}<div className="run-guide-toggle" style={{display:run.exam.studyGuide || run.exam.readingReferences?.length ? undefined : "none"}}><button className="secondary-button" onClick={() => updateRun(r => ({...r, studyGuideOpen:true}))}>{tr("Study notes and reading")}</button></div><div className="run-layout" style={{display:run.studyGuideOpen?"none":undefined}}><aside className="study-rail"><div className="rail-section rail-progress"><div className="rail-label">{tr("Answered")}{' '}<span>{answered} / {displayNumber(run.exam.questions.length)}</span></div><div className="progress-track"><i style={{ width: `${answered / run.exam.questions.length * 100}%` }} /></div>{questionMap}</div>
        <div className="rail-section rail-tools"><div className="rail-label">{tr("SESSION")}</div><div className="clock"><Clock3 size={14} /><span><bdi dir="ltr">{fmtTime(run.seconds)}</bdi></span><button title={run.paused ? tr("Resume timer") : tr("Pause timer")} onClick={() => updateRun(r => ({ ...r, paused: !r.paused }))}>{run.paused ? <Play size={13} /> : <Pause size={13} />}</button></div></div>
        <div className="rail-bottom"><button className="finish-link" onClick={() => setConfirmFinish(true)}>{tr("Finish session")}{' '}<ArrowRight size={14} /></button></div></aside>
        <section className="question-stage" key={current.id} ref={questionStageRef} tabIndex={-1} aria-label={questionLabel(run.index)}>
          <div className="question-topline"><div className="question-number">{tr("Question")}{' '}<b>{displayNumber(run.index + 1)}</b><span> / {displayNumber(run.exam.questions.length)}</span></div><div className="question-tags"><span className="topic-tag">{tr({'multiple-choice':'Multiple choice','short-answer':'Short answer','free-response':'Written response','proof':'Proof'}[questionType(current)])}</span>{current.topic && <span className="topic-tag">{current.topic}</span>}{current.difficulty && <span className={`difficulty ${current.difficulty}`}>{tr(current.difficulty)}</span>}</div></div>
          <div className="question-body"><Content className="question-prompt" text={current.prompt} />
          <div className="explain-more"><button className="secondary-button" onClick={() => { setExplainRequest(''); setExplainOpen(true) }}><CircleHelp size={14} /> {run.explanations?.[current.id] ? tr("Ask for another explanation") : tr("Explain more")}</button>{run.explanations?.[current.id] && <section className={`saved-explanation ${explanationExpanded ? 'expanded' : ''}`}><button className="saved-explanation-toggle" aria-expanded={explanationExpanded} onClick={() => setExplanationExpanded(value => !value)}><span><b>{tr("Question explanation")}</b><small>{explanationExpanded ? tr("Hide explanation") : tr("Show saved explanation")}</small></span><ChevronDown size={18} aria-hidden="true" /></button><div className="saved-explanation-content" hidden={!explanationExpanded}><ExplanationDocument raw={run.explanations[current.id]} questionId={current.id} /></div></section>}</div>
          {isMultipleChoice ? choicesHidden ? <section className="written-response">
            <label htmlFor={`work-${current.id}`}>{tr("Your work")}</label>
            <small className="response-guidance">{tr("Write a result before revealing the answer choices.")}</small>
            <textarea dir="auto" id={`work-${current.id}`} value={run.work[current.id] ?? ''} onChange={e => updateRun(r => ({ ...r, work: { ...r.work, [current.id]: e.target.value } }))} />
          </section> : <>
            {choicesView}
            <section className="written-response choice-notes">
              <label htmlFor={`notes-${current.id}`}>{tr("Notes or working (optional)")}</label>
              <textarea dir="auto" id={`notes-${current.id}`} value={run.work[current.id] ?? ''} onChange={event => updateRun(r => ({ ...r, work: { ...r.work, [current.id]: event.target.value } }))} placeholder={tr("Write your reasoning or notes here")} />
            </section>
          </> : !committed && <section className={`written-response written-${questionType(current)}`}>
            <label htmlFor={`response-${current.id}`}>{tr("Your")}{' '}{questionType(current) === 'proof' ? 'proof' : 'answer'}</label>
            <textarea dir="auto" id={`response-${current.id}`} value={run.responses[current.id] ?? ''} onChange={e => updateRun(r => ({ ...r, responses: { ...r.responses, [current.id]: e.target.value } }))} />
          </section>}
          {run.mode === 'washback' && (hintsUsed > 0 || (!committed && nextHint)) && <div className="session-hints">
            <div aria-live="polite">{hintsUsed > 0 && <ol aria-label={tr("Revealed hints")}>
              {current.hints.slice(0, hintsUsed).map((hint, index) => <li key={index}>
                <b>{hint.label && hint.label !== `Hint ${index + 1}` ? hint.label : tr('Hint {{number}}', { number: displayNumber(index + 1) })}</b><Content text={hint.text} />
              </li>)}
            </ol>}</div>
            {!committed && nextHint && <button className="secondary-button" onClick={() => updateRun(r =>
              (r.hints[current.id] ?? 0) === hintsUsed ? { ...r, hints: { ...r.hints, [current.id]: hintsUsed + 1 } } : r
            )}><Lightbulb size={15} /> {hintsUsed ? tr("Show next hint") : tr("Show hint")} ({nextHint.cost} {nextHint.cost === 1 ? 'point' : tr("points")})</button>}
          </div>}
          {committed && <div ref={answerReviewRef} tabIndex={-1} role="region" aria-label={tr("Answer review")} className={`answer-review ${correct ? 'review-correct' : 'review-wrong'}`}>
            {isMultipleChoice ? <>
              <div className="review-heading">{correct ? <><CheckCheck size={16} /> {tr('Correct ({{points}} points)', { points: displayNumber(earned) })}</> : <><X size={15} /> {selected ? tr("Incorrect") : tr("Skipped")}</>}</div>
              <div className="review-answer"><span>{tr("Correct answer")}</span><Content className="correct-answer-value" text={correctChoice?.text ?? ''} /></div>
            </> : <>
              <AnswerComparison response={run.responses[current.id] ?? ''} model={current.expectedAnswer ?? ''} proof={questionType(current) === 'proof'} />
              {current.rubric && <div className="rubric-review">
                <b>{tr("Grading rubric")}</b><Content className="explanation-rich" text={current.rubric} />
                <div className="self-grade" role="group" aria-label={tr("Self-check")}>
                  <button aria-pressed={run.selfGrades[current.id] === 'met'} className={run.selfGrades[current.id] === 'met' ? 'selected' : ''} onClick={() => updateRun(r => ({ ...r, selfGrades: { ...r.selfGrades, [current.id]: 'met' } }))}>{tr("I met the rubric")}</button>
                  <button aria-pressed={run.selfGrades[current.id] === 'review'} className={run.selfGrades[current.id] === 'review' ? 'selected' : ''} onClick={() => updateRun(r => ({ ...r, selfGrades: { ...r.selfGrades, [current.id]: 'review' } }))}>{tr("Needs more work")}</button>
                  {correct && <span>{earned} {' '}{tr("points")}</span>}
                </div>
              </div>}
            </>}
            {current.explanation && <Content className="explanation-rich" text={current.explanation} />}
            <QuestionSources sources={current.sourceReferences} />
            {choiceReview && <div className="choice-review"><h3>{tr("Why the other choices are wrong")}</h3>{choiceReview}</div>}
          </div>}
          {run.mode === 'feedback' && isMultipleChoice && selected && !committed && <div className={`answer-review ${correct ? 'review-correct' : 'review-wrong'}`}><div className="review-heading">{correct ? <><CheckCheck size={16} /> {' '}{tr("Correct")}</> : <><X size={15} /> {' '}{tr("Take another look")}</>}</div><div className="review-answer"><span>{tr("Correct answer")}</span><Content className="correct-answer-value" text={correctChoice?.text ?? ''} /></div>{current.explanation && <Content className="explanation-rich" text={current.explanation} />}<QuestionSources sources={current.sourceReferences} />{choiceReview && <div className="choice-review"><h3>{tr("Why the other choices are wrong")}</h3>{choiceReview}</div>}</div>}
          {typeof previousReview?.answer === 'string' && previousReview.answer.trim() && <div className="work-note"><span>{tr("Previous answer")}</span><Content className="work-note-content" text={previousReview.answer} /></div>}
          {typeof previousReview?.work === 'string' && previousReview.work.trim() && <div className="work-note"><span>{tr("Previous work")}</span><Content className="work-note-content" text={previousReview.work} /></div>}
          </div>
          <div className="question-footer">
            <button className="secondary-button mobile-question-count" aria-haspopup="dialog" onClick={() => questionMapRef.current?.showModal()} aria-label={tr('Open question list, question {{number}} of {{total}}', { number: displayNumber(run.index + 1), total: displayNumber(run.exam.questions.length) })}>
              {displayNumber(run.index + 1)} {' '}{tr("of")}{' '}{displayNumber(run.exam.questions.length)}
            </button>
            <div className="question-actions">
              {isMultipleChoice && !committed && (run.mode === 'washback' || choicesHidden) && <button className="action-button text-action" onClick={() => run.mode === 'washback' ? submit(current, true) : advance()}>{tr("Skip")}</button>}
              {mainAction && <button className="action-button primary" disabled={mainAction.disabled} onClick={mainAction.onClick}>{tr(mainAction.label)} <ArrowRight size={15} /></button>}
            </div>
          </div>
        </section>
      </div>
      <dialog className="question-map-dialog" ref={questionMapRef} aria-labelledby="question-map-title">
        <div className="question-map-heading">
          <h2 id="question-map-title">{tr("Questions")}</h2>
          <button className="icon-button" aria-label={tr("Close question map")} onClick={() => questionMapRef.current?.close()}><X size={17} /></button>
        </div>
        {questionMap}
        <button className="secondary-button" onClick={() => { questionMapRef.current?.close(); setConfirmFinish(true) }}>{tr("Finish session")}</button>
      </dialog>
    </main>}

    {screen === 'results' && run && run.id === routeId && <main className="results-page">
      <h1>{tr("Session results")}</h1>
      <p className="result-subtitle">{run.exam.title} | <bdi dir="ltr">{fmtTime(run.seconds)}</bdi></p>
      <div className="result-score">
        <span>{tr("Score")}</span><b>{score(run)}<i> / {maxScore}</i></b>
        <div className="result-bar"><i style={{ width: `${maxScore ? score(run) / maxScore * 100 : 0}%` }} /></div>
        <small>{resultHistory.filter(entry => entry.outcome === 'correct').length} {' '}{tr("of")}{' '}{displayNumber(run.exam.questions.length)} {' '}{tr("correct")}</small>
        {resultSummary.some(([count]) => count > 0) && <p className="result-breakdown">{resultSummary.filter(([count]) => count > 0).map(([count, label]) => `${displayNumber(count)} ${tr(label)}`).join(isFarsi() ? '، ' : ', ')}</p>}
      </div>
      <ResultDetails key={run.id} run={run} history={resultHistory} onImport={openImport} />
      <div className="result-actions">
        {resultReview && resultReviewCount > 0 && <button className="primary-button" onClick={() => startWith(resultReview.exam, resultReview.exam.mode, resultReview.previous)}>{reviewLabel(resultReviewCount)} <ArrowRight size={16} /></button>}
        <button className={resultReviewCount ? 'secondary-button' : 'primary-button'} onClick={() => startWith(run.exam, run.mode, run.review, run.daily)}><RotateCcw size={15} /> {' '}{tr("Try this set again")}</button>
        <button className="secondary-button" onClick={run.daily ? openDaily : goHome}>{run.daily ? tr("Question of the Day") : tr("Home")}</button>
      </div>
    </main>}

    {jsonOpen && <dialog ref={importDialogRef} className="json-modal import-dialog" aria-labelledby="import-title" onClose={() => { setJsonOpen(false); setImportPreview(null) }} onClick={event => {
      if (event.target !== event.currentTarget) return
      const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) event.currentTarget.close()
    }}>
      <div className="modal-heading">
        <h2 id="import-title">{tr(importPreview ? 'Preview exam' : screen === 'lectures' ? 'Import a lecture' : 'Import study material')}</h2>
        <button className="icon-button" onClick={() => importDialogRef.current?.close()} aria-label={tr("Close")}><X size={17} /></button>
      </div>
      {importPreview ? <ImportExamPreview exam={importPreview} onEdit={() => {
        setImportPreview(null)
        requestAnimationFrame(() => importDialogRef.current?.querySelector<HTMLTextAreaElement>('#study-json')?.focus())
      }} onStart={() => {
        startWith(importPreview, importPreview.mode)
        setJsonText('')
        setImportPreview(null)
        setJsonOpen(false)
      }} /> : <>
      <p className="modal-copy">{tr("Choose a JSON file or paste JSON from a آزموده prompt.")}</p>
      <button className="file-drop" onClick={() => fileRef.current?.click()}><FileJson2 size={19} /><span><b>{tr("Choose a JSON file")}</b><small>{tr("The file stays on your device")}</small></span><ArrowRight size={15} /></button>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={async event => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return
        const dialog = importDialogRef.current
        try {
          const raw = await file.text()
          if (dialog?.open) importJson(raw)
        }
        catch { if (dialog?.open) setError('This file could not be read. Try choosing it again or paste the JSON.') }
      }} />
      <label className="textarea-label" htmlFor="study-json">{tr("Or paste JSON")}</label>
      <textarea id="study-json" dir="ltr" value={jsonText} onChange={event => { setJsonText(event.target.value); setError('') }} placeholder={tr("Paste your JSON here")} spellCheck={false} />
      <div className="modal-bottom">
        {error && <span className="error-text" role="alert">{tr(error)}</span>}
        <button className="primary-button" onClick={() => importJson(jsonText)} disabled={!jsonText.trim()}>{tr("Review import")}{' '}<ArrowRight size={15} /></button>
      </div>
      <button className="format-link" onClick={() => {
        setError('')
        setJsonText(JSON.stringify(screen === 'lectures' || screen === 'lecture' ? (isFarsi() ? demoLectureFarsi : demoLecture) : sampleExam, null, 2))
      }}>{tr("View a complete example format")}</button>
      </>}
    </dialog>}

    {promptOpen && <div className="modal-backdrop exam-prompt-backdrop" onClick={() => setPromptOpen(false)}><section ref={promptDialogRef} className="prompt-modal exam-prompt-modal" role="dialog" aria-modal="true" aria-labelledby="prompt-title" onClick={e => e.stopPropagation()}><div className="modal-heading"><h2 id="prompt-title">{tr("Build a study prompt")}</h2><button className="icon-button" onClick={() => setPromptOpen(false)} aria-label={tr("Close")}><X size={17} /></button></div><div className="exam-prompt-body"><p className="modal-copy">{tr("Copy the prompt into your AI tool, then import the JSON it returns.")}</p><div className="prompt-fields">
      <label className="prompt-style">{tr("Session type")}<select value={promptKind} onChange={event => { setPromptKind(event.target.value as 'exam' | 'lecture'); setPromptCopied(false) }}><option value="exam">{tr("Practice exam")}</option><option value="lecture">{tr("Smart Teacher Lecturing")}</option></select></label>
      {promptKind === 'lecture' ? <>
        <label>{tr("Topic or learning goal")}<input value={lecturePrompt.topic} onChange={event => setLecturePrompt(current => ({ ...current, topic: event.target.value }))} placeholder={tr("e.g. Discrete-time stability")} /></label>
        <label>{tr("Learner level")}<input value={lecturePrompt.level} onChange={event => setLecturePrompt(current => ({ ...current, level: event.target.value }))} placeholder={tr("e.g. First-year graduate engineering")} /></label>
        {!isFarsi() && <label>{tr("Lesson language")}<input value={lecturePrompt.language} onChange={event => setLecturePrompt(current => ({ ...current, language: event.target.value }))} placeholder={tr("e.g. Persian (fa-IR)")} /></label>}
        <label>{tr("Pages")}<NumberField min={1} max={20} value={lecturePrompt.pages} aria-invalid={!promptReady} onValue={pages => setLecturePrompt(current => ({ ...current, pages }))} /></label>
        {!promptReady && <p role="alert">{tr("Enter a whole number of pages from 1 to 20.")}</p>}
        <label className="prompt-style">{tr("Source notes (optional)")}<textarea value={lecturePrompt.notes} onChange={event => setLecturePrompt(current => ({ ...current, notes: event.target.value }))} /></label>
      </> : <>
      <label className="prompt-style">{tr("Study purpose")}{' '}<select value={purpose} onChange={e => { setPurpose(e.target.value as StudyPurpose); setPromptCopied(false) }}>
          {Object.entries(studyPurposes).map(([value, { label }]) => <option key={value} value={value}>{tr(label)}</option>)}
        </select>
      </label>
      {'sourceLabel' in purposeDetails && <label className="prompt-style">{tr(purposeDetails.sourceLabel)} {' '}{tr(usesAttachment ? "(optional)" : "(required)")}{' '}<textarea rows={4} value={source} required={!usesAttachment} placeholder={tr(purpose === 'review' ? 'Paste your notes here. If you have a PDF, attach it in your AI tool when you send the prompt.' : purposeDetails.placeholder)} onChange={e => {
          const value = e.target.value
          setSourceDrafts(drafts => ({ ...drafts, [purpose]: value }))
          setPromptCopied(false)
        }} />
      </label>}
      {purpose === 'review' && <label className="prompt-check"><input type="checkbox" checked={attachNotes} onChange={event => setAttachNotes(event.target.checked)} /><span><b>{tr('I will attach my notes in my AI tool')}</b></span></label>}
      {purpose === 'mistakes' && <fieldset className="prompt-style mistake-picker">
        <legend>{tr("Questions to revisit")}</legend>
        <label>{tr("Filter by topic")}{' '}<select value={mistakeTopic} onChange={event => { setMistakeTopic(event.target.value); mistakePages.setPage(1) }}>
            <option value="">{tr("All topics")}</option>
            {topics.filter(item => item.practice > 0).map(item => <option key={item.key} value={item.key}>{item.topic}</option>)}
          </select>
        </label>
        <p>{mistakes.length ? isFarsi() ? `${pickedMistakes.length} مورد انتخاب شد. پرامپت شامل پرسش‌ها، پاسخ‌ها و راه‌حل‌های شماست.` : `${pickedMistakes.length} selected. The prompt includes their questions, answers, and written work.` : tr('Questions you missed, skipped, or used hints on will appear here.')}</p>
        <div className="mistake-options">
          {mistakePages.items.map((entry, index) => {
            const optionId = `${mistakePickerId}-${mistakePages.offset + index}`
            return <div key={entry.key} className="mistake-option">
              <label>
                <input type="checkbox" aria-describedby={optionId} checked={selectedMistakes.includes(entry.key)} onChange={event => {
                  const checked = event.target.checked
                  setSelectedMistakes(keys => checked ? [...keys, entry.key] : keys.filter(key => key !== entry.key))
                  setPromptCopied(false)
                }} />
                <span>
                  <b>{entry.topic}</b> | {entry.skipped ? tr("Skipped") : entry.outcome === 'needs review' ? tr("Needs review") : tr("Used hints")} | {entry.examTitle}
                </span>
              </label>
              <div id={optionId}><Content className="mistake-question" text={entry.question.prompt} /></div>
            </div>
          })}
        </div>
        <Pagination {...mistakePages} onChange={mistakePages.setPage} label="Questions to revisit" />
      </fieldset>}
      {purpose === 'examples' && <label className="prompt-style">{tr("How closely should questions match?")}{' '}<select value={relatedness} onChange={e => { setRelatedness(e.target.value as Relatedness); setPromptCopied(false) }}>
          {Object.entries(relatednessLevels).map(([value, { label }]) => <option key={value} value={value}>{tr(label)}</option>)}
        </select>
      </label>}
      {purpose === 'preview' && <label className="prompt-style">{tr("Clues about the next session (optional)")}{' '}<textarea rows={2} value={nextSessionClues} placeholder={tr("Paste a syllabus excerpt or an upcoming topic.")} onChange={e => {
          setNextSessionClues(e.target.value)
          setPromptCopied(false)
        }} />
      </label>}
      <label>{tr("Subject or topic")}<input value={promptSpec.subject} onChange={e => setPromptSpec(s => ({ ...s, subject: e.target.value }))} placeholder={purpose === 'general' ? tr(defaultPrompt.subject) : tr("Infer from your material")} /></label><label>{tr("Learning goal")}<textarea rows={2} placeholder={purpose === 'general' ? tr(defaultPrompt.goal) : tr("Optional focus for this set")} value={promptSpec.goal} onChange={e => setPromptSpec(s => ({ ...s, goal: e.target.value }))} /></label><label>{tr("Level")}<input placeholder={purpose === 'general' ? tr(defaultPrompt.level) : tr("Match your material")} value={promptSpec.level} onChange={e => setPromptSpec(s => ({ ...s, level: e.target.value }))} /></label><div className="prompt-counts"><span>{tr("Questions by type")}{' '}<small>{Object.values(promptSpec.questionCounts).reduce((sum, value) => sum + value, 0)} {' '}{tr("total (max 60)")}</small></span><div className="prompt-count-grid">{([ ["multiple-choice", "Multiple choice"], ["short-answer", "Short answer"], ["free-response", "Written response"], ["proof", "Proof"] ] as [QuestionType, string][]).map(([type, label]) => <label key={type}><span>{tr(label)}</span><NumberField aria-label={`${tr(label)} ${tr("question count")}`} min={0} max={60} value={promptSpec.questionCounts[type]} onValue={value => updateQuestionCount(type, Number(value))} /></label>)}</div></div><label>{tr("Exam mode")}<select value={promptSpec.mode} onChange={e => setPromptSpec(s => ({ ...s, mode: e.target.value as Exam['mode'] }))}><option value="washback">{tr("Washback (one at a time, hints cost points)")}</option><option value="feedback">{tr("Feedback (check and revise as you go)")}</option></select></label><label className="prompt-style">{tr("Question style")}<textarea rows={2} placeholder={purpose === 'general' ? tr(defaultPrompt.style) : tr("Optional style preferences")} value={promptSpec.style} onChange={e => setPromptSpec(s => ({ ...s, style: e.target.value }))} /></label><label className="prompt-check"><input type="checkbox" checked={promptSpec.hideOptionsUntilWork} onChange={e => setPromptSpec(s => ({ ...s, hideOptionsUntilWork: e.target.checked }))} /><span><b>{tr("Solve before seeing choices")}</b><small>{tr("Ask me to write my result before revealing multiple-choice options.")}</small></span></label><label className="prompt-check"><input type="checkbox" checked={promptSpec.includeReferences} onChange={e => setPromptSpec(s => ({ ...s, includeReferences: e.target.checked }))} /><span><b>{tr("Suggest books and chapters")}</b><small>{tr("Include relevant textbook chapters and sections.")}</small></span></label><label className="prompt-check"><input type="checkbox" checked={promptSpec.includeStudyGuide} onChange={e => setPromptSpec(s => ({ ...s, includeStudyGuide: e.target.checked }))} /><span><b>{tr("Include a short study guide")}</b><small>{tr("Show notes before questions and allow switching between them.")}</small></span></label></>}</div><div className="prompt-preview-head"><span className="textarea-label">{tr("LIVE PROMPT PREVIEW")}</span></div><textarea ref={promptRef} className="prompt-preview" dir="auto" aria-label={tr("Live prompt preview")} value={prompt} placeholder={tr("Add the required material to see your prompt.")} readOnly spellCheck={false} onFocus={e => e.currentTarget.select()} /></div><div className="prompt-actions"><button className="secondary-button" onClick={() => { setPromptOpen(false); openImport() }}><FileJson2 size={14} /> {' '}{tr("I have the JSON")}</button><button className="primary-button" onClick={copyPrompt} disabled={!promptReady}><Copy size={14} /> {promptCopied ? tr("Copied") : tr("Copy prompt")}</button></div></section></div>}

    {explainOpen && current && <div className="modal-backdrop" onClick={() => setExplainOpen(false)}><section className="prompt-modal" role="dialog" aria-modal="true" aria-labelledby="explain-title" onClick={e => e.stopPropagation()}><div className="modal-heading"><h2 id="explain-title">{tr("Explain this question")}</h2><button className="icon-button" onClick={() => setExplainOpen(false)} aria-label={tr("Close")}><X size={17} /></button></div><p className="modal-copy">{tr("Copy the prompt into your AI tool and paste the JSON response below.")}</p><label className="explain-request-label">{tr("What would you like explained?")}<textarea className="explain-request" rows={3} value={explainRequest} onChange={e => setExplainRequest(e.target.value)} placeholder={tr("For example: What does invariant complement mean here?")} /></label><div className="prompt-preview-head"><span className="textarea-label">{tr("PROMPT PREVIEW")}</span></div><textarea className="prompt-preview" dir="auto" readOnly value={explanationPrompt} onFocus={e => e.currentTarget.select()} /><label className="explain-response-label" htmlFor="explanation-json">{tr("JSON response")}</label><textarea id="explanation-json" dir="ltr" className="explain-response" value={run.explanations?.[current.id] ?? ''} onChange={e => updateRun(r => ({ ...r, explanations: { ...r.explanations, [current.id]: e.target.value } }))} placeholder={tr("Paste your JSON here")} spellCheck={false} /><div className="prompt-actions"><button className="secondary-button" onClick={copyExplanationPrompt}><Copy size={14} /> {explainCopied ? tr("Copied") : tr("Copy prompt")}</button><button className="primary-button" onClick={() => setExplainOpen(false)}>{tr("Save explanation")}{' '}<Check size={14} /></button></div></section></div>}

    {confirmFinish && <dialog className="confirm-modal" ref={finishDialogRef} aria-labelledby="finish-title" onCancel={event => { event.preventDefault(); closeFinish() }}>
      <h2 id="finish-title">{tr("Finish this session?")}</h2><p>{answered} {' '}{tr("of")}{' '}{run?.exam.questions.length} {' '}{tr("answered.")}</p>
      <div className="confirm-actions"><button className="secondary-button" autoFocus onClick={closeFinish}>{tr("Keep going")}</button><button className="primary-button" onClick={finish}>{tr("Finish session")}{' '}<ArrowRight size={15} /></button></div>
    </dialog>}
  </div>
}

