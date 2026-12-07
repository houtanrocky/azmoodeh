import { tr } from './i18n'
import { isFarsi } from './i18n'
import { Link } from 'react-router-dom'
import { itemPath } from './routes'
import { createSpeechSounds } from './speechSounds'
import { Pagination, usePagination } from './Pagination'
﻿import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Copy, Mic, Square } from 'lucide-react'
const RichText = lazy(() => import('./RichText'))
function Content({ text }: { text: string }) { return <Suspense fallback={<div>{text}</div>}><RichText text={text} /></Suspense> }
import { makeAssessmentPrompt, makeFeynmanPrompt, parseFeynmanAssessment, parseFeynmanMaterial, type FeynmanSession } from './feynman'

type SpeechResult = { isFinal: boolean; 0: { transcript: string } }
type SpeechEvent = { resultIndex: number; results: ArrayLike<SpeechResult> }
type Recognition = { continuous: boolean; interimResults: boolean; lang: string; onstart: (() => void) | null; onresult: ((event: SpeechEvent) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void; abort: () => void }
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
const append = (current: string, addition: string) => current + (current && !/\s$/.test(current) ? ' ' : '') + addition

export default function Feynman({ sessions, sessionId, onOpen, onSave, onBack }: { sessions: FeynmanSession[]; sessionId?: string; onOpen: (id: string) => void; onSave: (session: FeynmanSession) => void; onBack: () => void }) {
  const sessionPages = usePagination(sessions)
  const [active, setActive] = useState<FeynmanSession | null>(() => sessions.find(session => session.id === sessionId) ?? null)
  const pointPages = usePagination(active?.material.points ?? [])
  const reminderPages = usePagination(active?.material.points ?? [])
  const activeRef = useRef(active)
  const [topic, setTopic] = useState('')
  const [level, setLevel] = useState('')
  const [language, setLanguage] = useState(() => isFarsi() ? 'fa-IR' : 'en-US')
  useEffect(() => {
    setLanguage(value => value === 'en-US' || value === 'fa-IR' ? (isFarsi() ? 'fa-IR' : 'en-US') : value)
  }, [isFarsi()])
  const [source, setSource] = useState('')
  const [sessionJson, setSessionJson] = useState('')
  const [assessmentJson, setAssessmentJson] = useState('')
  const [assessmentOpen, setAssessmentOpen] = useState(false)
  const assessmentDialogRef = useRef<HTMLElement>(null)
  const assessmentTranscriptRef = useRef<string | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [interim, setInterim] = useState('')
  const interimRef = useRef('')
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef<Recognition | null>(null)
  const stopping = useRef(false)
  const checkAfterStop = useRef(false)
  const editingStop = useRef(false)
  const retryTimer = useRef<number | null>(null)
  const sound = useRef(createSpeechSounds())
  const recording = useRef(false)
  const promptRef = useRef<HTMLTextAreaElement>(null)
  const speechAvailable = !!((window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition)
  const currentPrompt = active && assessmentOpen ? makeAssessmentPrompt(active.material, active.transcript) : ''
  const latest = active?.assessments[active.assessments.length - 1]

  function update(session: FeynmanSession) {
    const next = { ...session, updated: Date.now() }
    activeRef.current = next
    setActive(next)
    onSave(next)
  }
  function updateTranscript(value: string) {
    if (activeRef.current) update({ ...activeRef.current, transcript: value })
  }
  function openAssessment() {
    const transcript = activeRef.current?.transcript ?? ''
    if (assessmentTranscriptRef.current !== null && assessmentTranscriptRef.current !== transcript) {
      setAssessmentJson('')
      setStatus('Your explanation changed. Paste a new assessment response.')
    }
    assessmentTranscriptRef.current = transcript
    setAssessmentOpen(true)
  }
  function startSpeech() {
    const current = activeRef.current
    const Speech = (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition
    if (!current || !Speech || recognitionRef.current || retryTimer.current !== null) return
    sound.current.prepare()
    const recognition = new Speech()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = isFarsi() ? 'fa-IR' : current.material.language
    stopping.current = false
    editingStop.current = false
    checkAfterStop.current = false
    recognitionRef.current = recognition
    let networkRetries = 0
    let lastError = ''
    recognition.onstart = () => {
      recording.current = true
      sound.current.play('start')
      setListening(true)
      setStatus('Listening...')
    }
    recognition.onresult = event => {
      // Aborting for a text edit can still deliver a queued speech result.
      if (editingStop.current) return
      networkRetries = 0
      let final = ''
      let draft = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        if (result.isFinal) final += result[0].transcript
        else draft += result[0].transcript
      }
      if (final && activeRef.current) updateTranscript(append(activeRef.current.transcript, final.trim()))
      interimRef.current = draft
      setInterim(draft)
    }
    recognition.onerror = event => {
      if (!stopping.current) lastError = event.error
    }
    recognition.onend = () => {
      if (recording.current) sound.current.play('stop')
      recording.current = false
      if (interimRef.current.trim() && activeRef.current) updateTranscript(append(activeRef.current.transcript, interimRef.current.trim()))
      interimRef.current = ''
      setInterim('')
      if (stopping.current || !activeRef.current) {
        recognitionRef.current = null
        setListening(false)
        if (checkAfterStop.current) { checkAfterStop.current = false; openAssessment() }
        else if (!editingStop.current) setStatus('Microphone stopped.')
        return
      }
      const retryable = !lastError || lastError === 'no-speech' || lastError === 'network'
      if (lastError === 'network') networkRetries++
      if (!retryable || networkRetries > 3) {
        recognitionRef.current = null
        setListening(false)
        setStatus(lastError === 'network'
          ? 'Speech recognition could not reconnect. Check your connection and browser speech service, then select Start speaking to try again. Your text is saved.'
          : lastError === 'language-not-supported'
            ? 'The browser speech service does not support this language. Try another browser or type your explanation.'
            : `Speech recognition stopped: ${lastError}. Check microphone permissions and language, or type your explanation.`)
        return
      }
      const delay = lastError === 'network' ? 1000 * 2 ** (networkRetries - 1) : 500
      setStatus(lastError === 'network' ? `Speech service disconnected. Reconnecting (${networkRetries} of 3)...` : 'Microphone paused. Reconnecting...')
      lastError = ''
      retryTimer.current = window.setTimeout(() => {
        retryTimer.current = null
        if (stopping.current || !activeRef.current) return
        try { recognition.start() }
        catch {
          recognitionRef.current = null
          setListening(false)
          setStatus('Could not restart speech recognition. Select Start speaking to try again.')
        }
      }, delay)
    }
    try { recognition.start(); setListening(true); setStatus('Starting microphone...'); setError('') }
    catch { recognitionRef.current = null; setListening(false); setStatus('Could not start the microphone. Check its permissions or type instead.') }
  }
  function stopSpeech(forCheck = false) {
    stopping.current = true
    checkAfterStop.current = forCheck
    if (retryTimer.current !== null) {
      window.clearTimeout(retryTimer.current)
      retryTimer.current = null
      recognitionRef.current = null
      setListening(false)
      checkAfterStop.current = false
      if (forCheck) openAssessment()
      else setStatus('Microphone stopped.')
    } else if (recognitionRef.current) {
      try { recognitionRef.current.stop() }
      catch {
        recognitionRef.current = null
        setListening(false)
        if (recording.current) sound.current.play('stop')
        recording.current = false
        if (forCheck) openAssessment()
      }
    } else if (forCheck) openAssessment()
  }
  function pauseSpeechForEditing() {
    if (!recognitionRef.current && retryTimer.current === null) return
    stopping.current = true
    editingStop.current = true
    checkAfterStop.current = false
    // The textarea already contains the interim text, so never append it again.
    interimRef.current = ''
    if (retryTimer.current !== null) {
      window.clearTimeout(retryTimer.current)
      retryTimer.current = null
      recognitionRef.current = null
      setListening(false)
    } else if (recognitionRef.current) {
      try { recognitionRef.current.abort() }
      catch {
        recognitionRef.current = null
        setListening(false)
        if (recording.current) sound.current.play('stop')
        recording.current = false
      }
    }
    setStatus('Microphone paused while editing. Select Start speaking to resume.')
  }
  const persianSpeech = isFarsi()
  const previousSpeechLanguage = useRef(persianSpeech)
  useEffect(() => {
    if (previousSpeechLanguage.current !== persianSpeech) {
      if (recognitionRef.current || retryTimer.current !== null) stopSpeech()
      previousSpeechLanguage.current = persianSpeech
    }
  }, [persianSpeech])
  useEffect(() => () => {
    if (interimRef.current.trim() && activeRef.current) {
      onSave({ ...activeRef.current, transcript: append(activeRef.current.transcript, interimRef.current.trim()), updated: Date.now() })
      interimRef.current = ''
    }
    stopping.current = true
    if (retryTimer.current !== null) window.clearTimeout(retryTimer.current)
    if (recording.current) sound.current.play('stop')
    sound.current.close()
    if (recognitionRef.current) {
      recognitionRef.current.onstart = null; recognitionRef.current.onresult = null
      recognitionRef.current.onerror = null; recognitionRef.current.onend = null
      recognitionRef.current.abort(); recognitionRef.current = null
    }
  }, [])
  useEffect(() => {
    if (!assessmentOpen) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusable = () => Array.from(assessmentDialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), textarea:not(:disabled)') ?? [])
      .filter(element => element.getClientRects().length > 0)
    focusable()[0]?.focus()
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setAssessmentOpen(false); return }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) return
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus() }
      else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus() }
    }
    document.addEventListener('keydown', handleKey)
    return () => { document.removeEventListener('keydown', handleKey); previous?.focus() }
  }, [assessmentOpen])
  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setStatus('Prompt copied.') }
    catch { promptRef.current?.focus(); promptRef.current?.select(); setStatus('Prompt selected. Use your device’s copy shortcut.') }
  }
  function create() {
    try {
      const material = parseFeynmanMaterial(sessionJson)
      const session = { id: crypto.randomUUID(), updated: Date.now(), material, transcript: '', assessments: [] }
      update(session)
      onOpen(session.id)
      setSessionJson(''); setError(''); setStatus('')
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not read the session.') }
  }
  function assess() {
    if (!activeRef.current) return
    try {
      const current = activeRef.current
      const assessment = parseFeynmanAssessment(assessmentJson, current.material, current.transcript)
      update({ ...current, assessments: [...current.assessments, assessment] })
      setAssessmentJson(''); setAssessmentOpen(false); setError(''); setStatus('Assessment saved.')
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not read the assessment.') }
  }
  function leave() {
    if (interimRef.current.trim() && activeRef.current) updateTranscript(append(activeRef.current.transcript, interimRef.current.trim()))
    interimRef.current = ''; setInterim('')
    stopSpeech(); activeRef.current = null; setActive(null); setStatus(''); setError(''); onOpen('')
  }

  if (!active) return <main className="exam-library feynman-page">
    <button className="back-link" onClick={onBack}><ArrowLeft size={15} /> {' '}{tr("Home")}</button>
    <h1>{tr("Feynman technique")}</h1><p>{tr("Explain a topic in your own words, then check your understanding with an AI tool.")}</p>
    <section className="feynman-form"><h2>{tr("Create a session")}</h2><p>{tr("Describe the topic, copy the prompt to your AI tool, then paste its JSON response below.")}</p>
      <label>{tr("Topic")}<input value={topic} onChange={event => setTopic(event.target.value)} placeholder={tr("What would you like to explain?")} /></label>
      <label>{tr("Level")}<input value={level} onChange={event => setLevel(event.target.value)} placeholder={tr("For example, introductory")} /></label>
      <label>{tr("Speech language (language tag)")}<input value={language} onChange={event => setLanguage(event.target.value)} placeholder={isFarsi() ? "fa-IR" : "en-US"} /></label>
      <label>{tr("Source notes (optional)")}<textarea value={source} onChange={event => setSource(event.target.value)} rows={4} /></label>
      <label>{tr("Session prompt")}<textarea ref={promptRef} readOnly rows={7} value={makeFeynmanPrompt(topic, level, language, source)} onFocus={event => event.currentTarget.select()} /></label>
      <button className="secondary-button" disabled={!topic.trim()} onClick={() => void copy(makeFeynmanPrompt(topic, level, language, source))}><Copy size={14} /> {' '}{tr("Copy session prompt")}</button>
      <label>{tr("Session JSON")}<textarea dir="ltr" spellCheck={false} value={sessionJson} onChange={event => setSessionJson(event.target.value)} rows={6} placeholder={tr("Paste the AI response here")} /></label>
      {error && <p role="alert">{tr(error)}</p>}<p role="status">{tr(status)}</p>
      <button className="primary-button" onClick={create} disabled={!sessionJson.trim()}>{tr("Create session")}</button>
    </section>
    {sessions.length > 0 && <section><h2>{tr("Your sessions")}</h2>{sessionPages.items.map(session => <article key={session.id}><h2>{session.material.title}</h2><p>{session.assessments.length} {' '}{tr("checks · Updated")}{' '}{new Date(session.updated).toLocaleDateString()}</p><Link className="secondary-button session-link" to={itemPath('feynman', session.id)}>{tr("Open session")}</Link></article>)}<Pagination {...sessionPages} onChange={sessionPages.setPage} label="Feynman sessions" /></section>}
  </main>

  return <main className="exam-library feynman-page">
    <button className="back-link" onClick={leave}><ArrowLeft size={15} /> {' '}{tr("Feynman sessions")}</button>
    <h1>{active.material.title}</h1>
    <div className="feynman-layout">
      <section className="feynman-explanation"><h2>{tr("Your explanation")}</h2>
        <p>{tr("Speak naturally or edit the text. Your explanation is saved as you go.")}</p>
        <label htmlFor="feynman-transcript">{tr("Explanation")}</label>
        <textarea dir="auto" id="feynman-transcript" value={interim ? append(active.transcript, interim) : active.transcript} onChange={event => {
          pauseSpeechForEditing()
          interimRef.current = ''; setInterim(''); updateTranscript(event.target.value)
        }} rows={16} />
        <div className="feynman-actions">{listening ? <button className="secondary-button" onClick={() => stopSpeech()}><Square size={14} /> {' '}{tr("Stop speaking")}</button> : <button className="secondary-button" onClick={startSpeech} disabled={!speechAvailable}><Mic size={14} /> {' '}{tr("Start speaking")}</button>}
          <button className="primary-button" disabled={!active.transcript.trim() && !interim.trim()} onClick={() => { setError(''); stopSpeech(true) }}>{tr("Check explanation")}</button></div>
        {!speechAvailable && <p>{tr("Speech recognition is unavailable in this browser. You can type your explanation instead.")}</p>}
        {speechAvailable && <p>{tr("Speech recognition uses your browser’s service, which may send audio for processing.")}</p>}
        <p role="status">{tr(status)}</p>
      </section>
      <aside className="feynman-points"><h2>{tr("Main points")}</h2><p>{tr("Use these reminders to keep your explanation on track.")}</p><ol start={reminderPages.offset + 1}>{reminderPages.items.map(point => <li key={point.id}><Content text={point.title} /></li>)}</ol><Pagination {...reminderPages} onChange={reminderPages.setPage} label="Main points" /></aside>
    </div>
    {latest && <section className="feynman-results"><h2>{tr("Latest check")}</h2>{active.transcript !== latest.transcript && <p>{tr("Your explanation has changed since this check.")}</p>}{pointPages.items.map(point => { const result = latest.points.find(item => item.id === point.id)!; return <article key={point.id}><h3>{point.title}</h3><b>{tr(result.status === 'correct' ? 'Explained correctly' : result.status === 'incorrect' ? 'Needs correction' : 'Not yet explained')}</b><Content text={result.feedback} /></article> })}<Pagination {...pointPages} onChange={pointPages.setPage} label="Assessment points" /><button className="primary-button" onClick={startSpeech} disabled={!speechAvailable || listening}>{tr("Continue explaining")}</button></section>}
    {assessmentOpen && <div className="modal-backdrop" onClick={() => setAssessmentOpen(false)}><section ref={assessmentDialogRef} className="prompt-modal feynman-modal" role="dialog" aria-modal="true" aria-labelledby="feynman-check-title" onClick={event => event.stopPropagation()}>
      <h2 id="feynman-check-title">{tr("Check your explanation")}</h2><p>{tr("Copy the prompt into your AI tool and paste the structured JSON response here.")}</p>
      <label>{tr("Assessment prompt")}<textarea ref={promptRef} readOnly rows={8} value={currentPrompt} onFocus={event => event.currentTarget.select()} /></label>
      <button className="secondary-button" onClick={() => void copy(currentPrompt)}><Copy size={14} /> {' '}{tr("Copy prompt")}</button>
      <label>{tr("Assessment JSON")}<textarea dir="ltr" spellCheck={false} rows={7} value={assessmentJson} onChange={event => setAssessmentJson(event.target.value)} placeholder={tr("Paste the AI response here")} /></label>
      {error && <p role="alert">{tr(error)}</p>}<p role="status">{tr(status)}</p>
      <div className="feynman-actions"><button className="secondary-button" onClick={() => setAssessmentOpen(false)}>{tr("Cancel")}</button><button className="primary-button" disabled={!assessmentJson.trim()} onClick={assess}>{tr("Show assessment")}</button></div>
    </section></div>}
  </main>
}
