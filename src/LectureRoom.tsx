import { ArrowLeft, ArrowRight, Square, Volume2 } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import type { Lecture, TeacherLine } from './lecture'
import { useLectureNarration, type NarratedLine } from './useLectureNarration'

const RichText = lazy(() => import('./RichText'))
const storagePrefix = 'stillroom.lecture.v1.'

type PageProgress = {
  turn: number
  replies: Record<number, string | number>
  drafts: Record<number, string>
}

export type LectureSession = {
  id: string
  updated: number
  lecture: Lecture
  page: number
  progress: PageProgress[]
  completed?: boolean
}

export function newLectureSession(lecture: Lecture): LectureSession {
  return {
    id: crypto.randomUUID(), updated: Date.now(), lecture, page: 0,
    progress: lecture.pages.map(() => ({ turn: 0, replies: {}, drafts: {} })),
  }
}

export function loadLectureSessions() {
  const sessions: LectureSession[] = []
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index)
    if (!key?.startsWith(storagePrefix)) continue
    try {
      const session: LectureSession = JSON.parse(localStorage.getItem(key) ?? '')
      if (session?.lecture?.pages?.length && session.progress?.length === session.lecture.pages.length &&
          Number.isInteger(session.page) && session.page >= 0 && session.page <= session.progress.length) sessions.push(session)
    } catch { /* Other lessons can still be opened. */ }
  }
  return sessions.sort((a, b) => b.updated - a.updated)
}

export function saveLectureSession(session: LectureSession) {
  localStorage.setItem(storagePrefix + session.id, JSON.stringify(session))
}

function numbered(lines: TeacherLine[], prefix: string): NarratedLine[] {
  return lines.map((line, index) => ({ ...line, id: `${prefix}-${index}` }))
}

function opening(beat: Lecture['pages'][number]['beats'][number], turn: number) {
  const lines = numbered(beat.lines, `turn-${turn}`)
  if (beat.kind === 'choice') lines.push(...numbered(beat.options, `options-${turn}`))
  return lines
}

function feedback(beat: Lecture['pages'][number]['beats'][number], reply: string | number | undefined, turn: number) {
  if (reply === undefined || beat.kind === 'teach') return []
  const lines = beat.kind === 'reflect' ? beat.reveal : beat.options[Number(reply)]?.feedback ?? []
  return numbered(lines, `reply-${turn}`)
}

export default function LectureRoom({ session, onChange, onLeave }: {
  session: LectureSession
  onChange: (session: LectureSession) => void
  onLeave: () => void
}) {
  const { lecture, page, progress } = session
  const current = lecture.pages[page]
  const pageProgress = progress[page]
  const visible = current?.beats.slice(0, pageProgress.turn + 1) ?? []
  const narration = useLectureNarration(lecture.language)
  const [readNewTurns, setReadNewTurns] = useState(false)

  useEffect(() => {
    document.getElementById('lecture-heading')?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (narration.highlight) document.getElementById(narration.highlight)?.scrollIntoView({ block: 'nearest' })
  }, [narration.highlight])

  function focusPart(id: string) {
    window.requestAnimationFrame(() => document.getElementById(id)?.focus())
  }

  function updatePage(patch: Partial<PageProgress>) {
    onChange({ ...session, progress: progress.map((entry, index) => index === page ? { ...entry, ...patch } : entry) })
  }

  function reveal(turn: number, reply: string | number) {
    if (pageProgress.replies[turn] !== undefined) return
    updatePage({ replies: { ...pageProgress.replies, [turn]: reply } })
    focusPart(`feedback-${turn}`)
    if (readNewTurns) narration.read(feedback(current.beats[turn], reply, turn))
  }

  function navigate(next: number) {
    narration.stop()
    onChange({ ...session, page: next, completed: session.completed || next === lecture.pages.length })
    window.scrollTo(0, 0)
    focusPart('lecture-heading')
    if (readNewTurns && next > page && lecture.pages[next]) {
      const beats = lecture.pages[next].beats.slice(0, progress[next].turn + 1)
      narration.read(beats.flatMap((beat, turn) => [
        ...opening(beat, turn), ...feedback(beat, progress[next].replies[turn], turn),
      ]))
    }
  }

  function display(line: NarratedLine, className = 'lecture-sentence') {
    const active = narration.highlight === line.id
    return <div key={line.id} id={line.id} className={`${className}${active ? ' is-speaking' : ''}`} aria-current={active ? 'true' : undefined} lang={lecture.language} dir="auto">
      <Suspense fallback={line.text}><RichText text={line.text} /></Suspense>
    </div>
  }

  const lastTurn = visible[visible.length - 1]
  const canContinue = lastTurn && (lastTurn.kind === 'teach' || pageProgress.replies[pageProgress.turn] !== undefined)

  return <main className="lecture-room">
    <header className="lecture-header">
      <button className="back-link" onClick={onLeave}><ArrowLeft size={16} /> Lectures</button>
      <p className="lecture-progress">{current ? `Page ${page + 1} of ${lecture.pages.length}` : 'Lecture complete'}</p>
      {current && <progress value={page + 1} max={lecture.pages.length} aria-label="Lecture page progress" />}
      <h1 id="lecture-heading" tabIndex={-1} lang={lecture.language} dir="auto">{current?.title ?? lecture.title}</h1>
      {current && <p className="lecture-title" lang={lecture.language} dir="auto">{lecture.title}</p>}
    </header>
    {!current ? <section className="lecture-complete">
      <p>You've worked through all {lecture.pages.length} {lecture.pages.length === 1 ? 'page' : 'pages'}.</p>
      <button className="secondary-button" onClick={() => navigate(page - 1)}>Review last page</button>
      <button className="primary-button" onClick={onLeave}>Back to lectures <ArrowRight size={15} /></button>
    </section> : <>
      <div className="lecture-audio" role="group" aria-label="Read aloud controls">
        {narration.available ? <>
          <button className="secondary-button" disabled={narration.playing} onClick={() => {
            setReadNewTurns(true)
            narration.read(visible.flatMap((beat, turn) => [
              ...opening(beat, turn), ...feedback(beat, pageProgress.replies[turn], turn),
            ]))
          }}><Volume2 size={16} /> Read page aloud</button>
          {readNewTurns && <button className="secondary-button" onClick={() => {
            narration.stop()
            setReadNewTurns(false)
          }}><Square size={13} /> Turn off narration</button>}
          {(narration.voices.length > 0 || narration.neuralEnabled) && <label>Voice <select value={narration.voiceId} onChange={event => {
            narration.selectVoice(event.target.value)
            setReadNewTurns(false)
          }}>
            {narration.browserAvailable && <optgroup label="Browser voices">
              <option value="">Automatic (browser)</option>
              {narration.voices.map(voice => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}
            </optgroup>}
            {narration.neuralEnabled && <optgroup label="Azure neural voices">
              {narration.neuralVoices.map(voice => <option key={voice.id} value={voice.id}>{voice.label}</option>)}
            </optgroup>}
          </select></label>}
        </> : <p>Read aloud is unavailable in this browser.</p>}
        {narration.neuralVoices.length > 0 && <p>{narration.neuralEnabled
          ? 'Azure voices send the spoken lesson text to Microsoft.'
          : 'English and Farsi neural voices are available with the local Azure Speech setup.'}</p>}
        {narration.audioError && <p role="status">{narration.audioError}</p>}
      </div>
      <article className="lecture-transcript" aria-label="Lesson transcript">
        {visible.map((beat, turn) => {
          const reply = pageProgress.replies[turn]
          const openingLines = numbered(beat.lines, `turn-${turn}`)
          const feedbackLines = feedback(beat, reply, turn)
          return <section key={`${page}-${turn}`} id={`beat-${turn}`} className="lecture-turn" tabIndex={-1} aria-label={beat.kind === 'teach' ? 'Teacher' : 'Teacher asks'}>
            <div dir="auto">{openingLines.map(line => display(line))}</div>
            {beat.kind === 'choice' && <div className="lecture-choices" role="group" aria-label="Choose a response">
              {beat.options.map((option, index) => {
                const id = `options-${turn}-${index}`
                return <div className="lecture-option" key={id} data-selected={reply === index}>
                  {display({ ...option, id }, 'lecture-option-text')}
                  <button type="button" aria-labelledby={id} disabled={reply !== undefined} aria-pressed={reply === index} onClick={() => reveal(turn, index)} />
                </div>
              })}
            </div>}
            {beat.kind === 'reflect' && <div className="lecture-reflection">
              {reply === undefined ? <>
                <label htmlFor={`reflection-${turn}`}>Your reasoning <small>(optional)</small></label>
                <textarea id={`reflection-${turn}`} dir="auto" value={pageProgress.drafts[turn] ?? ''} onChange={event =>
                  updatePage({ drafts: { ...pageProgress.drafts, [turn]: event.target.value } })
                } />
                <button className="secondary-button" onClick={() => reveal(turn, pageProgress.drafts[turn]?.trim() ?? '')}>Show the teacher's reasoning <ArrowRight size={15} /></button>
              </> : reply && <p className="lecture-draft" dir="auto"><strong>Your reasoning</strong>{reply}</p>}
            </div>}
            {feedbackLines.length > 0 && <section className="lecture-feedback" id={`feedback-${turn}`} aria-label="Teacher response" tabIndex={-1}>
              <h2>{beat.kind === 'reflect' ? "Teacher's reasoning" : 'Teacher response'}</h2>
              <div dir="auto">{feedbackLines.map(line => display(line))}</div>
            </section>}
          </section>
        })}
      </article>
      <nav className="lecture-nav" aria-label="Lecture navigation">
        <button className="secondary-button" disabled={page === 0} onClick={() => navigate(page - 1)}><ArrowLeft size={15} /> Previous page</button>
        {canContinue && <button className="primary-button" onClick={() => {
          const nextTurn = pageProgress.turn + 1
          if (nextTurn >= current.beats.length) {
            navigate(page + 1)
            return
          }
          updatePage({ turn: nextTurn })
          focusPart(`beat-${nextTurn}`)
          if (readNewTurns) narration.read(opening(current.beats[nextTurn], nextTurn))
        }}>{pageProgress.turn + 1 < current.beats.length ? 'Continue' : page + 1 < lecture.pages.length ? 'Next page' : 'Finish lecture'} <ArrowRight size={15} /></button>}
      </nav>
    </>}
  </main>
}
