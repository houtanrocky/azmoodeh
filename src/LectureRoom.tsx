import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Square, Volume2 } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState, type MouseEvent } from 'react'
import { thinkingTime, type ClassroomContribution, type Classmate, type Lecture, type LectureBeat, type QuestionTiming, type TeacherLine } from './lecture'
import LectureReadMenu from './LectureReadMenu'
import LectureRoster from './LectureRoster'
import LectureThinking, { classQuips } from './LectureThinking'
import { speechStartingAt, spokenText, useLectureNarration, type NarratedLine } from './useLectureNarration'

const RichText = lazy(() => import('./RichText'))
const storagePrefix = 'stillroom.lecture.v1.'
const interactiveContent = 'a, button, input, select, textarea, [contenteditable]'

type ReadMenu = { id: string; speech?: string; selection: string; x: number; y: number }

type PageProgress = {
  turn: number
  replies: Record<number, string | number>
  drafts: Record<number, string>
  asides?: Record<number, TeacherLine | null>
}
type Seats = Map<string, { classmate: Classmate; number: number }>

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

function contributionLines(contribution: ClassroomContribution, prefix: string, seats: Seats): NarratedLine[] {
  const seat = seats.get(contribution.speaker)
  return numbered(contribution.lines, prefix).map(line => seat
    ? { ...line, student: true, classmateId: seat.classmate.id, seat: seat.number }
    : line)
}

function dialogueLines(contributions: ClassroomContribution[], prefix: string, seats: Seats) {
  return contributions.flatMap((utterance, index) => contributionLines(utterance, `${prefix}-${index}`, seats))
}

function opening(beat: LectureBeat, turn: number, seats: Seats) {
  if (beat.kind === 'discussion') return dialogueLines(beat.contributions, `talk-${turn}`, seats)
  const lines = numbered(beat.lines, `turn-${turn}`)
  if (beat.kind === 'choice') lines.push(...numbered(beat.options, `options-${turn}`))
  if (beat.kind === 'student') return [
    ...lines.map(line => ({ ...line, student: true })),
    ...numbered(beat.reply, `teacher-${turn}`),
  ]
  return lines
}

function feedback(beat: LectureBeat, reply: string | number | undefined, turn: number) {
  if (reply === undefined || (beat.kind !== 'choice' && beat.kind !== 'reflect')) return []
  const lines = beat.kind === 'reflect' ? beat.reveal : beat.options[Number(reply)]?.feedback ?? []
  return numbered(lines, `reply-${turn}`)
}

function reactions(beat: LectureBeat, reply: string | number | undefined) {
  return beat.kind === 'choice' && typeof reply === 'number' ? beat.options[reply]?.reactions ?? [] : []
}

function response(beat: LectureBeat, reply: string | number | undefined, turn: number, seats: Seats) {
  return [...feedback(beat, reply, turn), ...dialogueLines(reactions(beat, reply), `reaction-${turn}`, seats)]
}

function asideLine(aside: TeacherLine, turn: number): NarratedLine {
  return { ...aside, id: `aside-${turn}` }
}

function transcript(beats: LectureBeat[], progress: PageProgress, seats: Seats) {
  return beats.slice(0, progress.turn + 1).flatMap((beat, turn) => {
    const aside = progress.asides?.[turn]
    return [...opening(beat, turn, seats), ...(aside ? [asideLine(aside, turn)] : []), ...response(beat, progress.replies[turn], turn, seats)]
  })
}

function revealedContributions(lecture: Lecture, progress: PageProgress[], page: number) {
  return lecture.pages.slice(0, page + 1).flatMap(({ beats }, index) =>
    beats.slice(0, progress[index].turn + 1).flatMap((beat, turn) =>
      beat.kind === 'discussion' ? beat.contributions : reactions(beat, progress[index].replies[turn]),
    ),
  )
}

function classRespect(progress: PageProgress[]) {
  return progress.flatMap(page => Object.values(page.replies)).reduce<number>(
    (total, reply) => total + (typeof reply === 'number' ? 1 : reply.trim() ? 2 : 0), 0,
  )
}

export default function LectureRoom({ session, onChange, onLeave }: {
  session: LectureSession
  onChange: (session: LectureSession) => void
  onLeave: () => void
}) {
  const { lecture, page, progress } = session
  const current = lecture.pages[page]
  const pageProgress = progress[page]
  const seats: Seats = new Map(lecture.classmates?.map((classmate, number) => [classmate.id, { classmate, number }]))
  const visible = current?.beats.slice(0, pageProgress.turn + 1) ?? []
  const readingQueue = current ? transcript(current.beats, pageProgress, seats).filter(line => spokenText(line)) : []

  const narration = useLectureNarration(lecture.language)
  const [readNewTurns, setReadNewTurns] = useState(false)
  const [followTranscript, setFollowTranscript] = useState(true)
  const [readMenu, setReadMenu] = useState<ReadMenu | null>(null)
  const room = useRef<HTMLElement>(null)
  const readingIndex = readingQueue.findIndex(line => line.id === narration.position)

  useEffect(() => {
    document.getElementById('lecture-heading')?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (followTranscript && narration.highlight && !narration.highlight.startsWith('aside-')) {
      document.getElementById(narration.highlight)?.scrollIntoView({ block: 'nearest' })
    }
  }, [followTranscript, narration.highlight])

  function readFrom(index: number, speech?: string) {
    if (!narration.available || !readingQueue[index]) return
    const queue = readingQueue.slice(index)
    if (speech) queue[0] = { ...queue[0], speech }
    setReadNewTurns(true)
    narration.read(queue)
  }

  function seek(offset: number) {
    readFrom(readingIndex + offset)
  }

  useEffect(() => {
    if (!current) return
    function keydown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
          !(event.target instanceof Element) || event.target.closest('input, textarea, select, [contenteditable], [role="menu"], dialog') ||
          (event.target !== document.body && !room.current?.contains(event.target))) return
      if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
        if (openReadMenu(event.target, 0, 0)) event.preventDefault()
        return
      }
      if (!readNewTurns || event.shiftKey || window.getSelection()?.isCollapsed === false) return
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        seek(event.key === 'ArrowLeft' ? -1 : 1)
      } else if (event.key.toLowerCase() === 'k' && narration.playing) {
        event.preventDefault()
        narration.togglePause()
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })

  function readClickedLine(event: MouseEvent<HTMLElement>) {
    if (!readNewTurns || event.defaultPrevented || !(event.target instanceof Element) ||
        event.target.closest(interactiveContent) || window.getSelection()?.isCollapsed === false) return
    const sentence = event.target.closest('[data-narration-line]')
    if (sentence) readFrom(readingQueue.findIndex(line => line.id === sentence.id))
  }

  function openReadMenu(target: EventTarget | null, x: number, y: number) {
    const selection = window.getSelection()
    if (!narration.available || !selection?.rangeCount || selection.isCollapsed) return false
    const range = selection.getRangeAt(0)
    const start = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement
    const sentence = start?.closest('[data-narration-line]')
    if (!sentence || !room.current?.contains(sentence)) return false
    const line = readingQueue.find(line => line.id === sentence.id)
    const selected = selection.toString().trim()
    if (!line || !selected) return false
    const targetLine = target instanceof Element && target.closest('[data-narration-line]')
    if (targetLine && targetLine !== sentence && !selection.containsNode(targetLine, true)) return false
    const prefix = new Range()
    prefix.selectNodeContents(sentence)
    prefix.setEnd(range.startContainer, range.startOffset)
    const bounds = range.getBoundingClientRect()
    setReadMenu({
      id: line.id, selection: selected, speech: speechStartingAt(line, selected, prefix.toString()),
      x: Math.max(8, Math.min(x || bounds.left, window.innerWidth - 224)),
      y: Math.max(8, Math.min(y || bounds.bottom, window.innerHeight - 104)),
    })
    return true
  }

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
    if (readNewTurns) narration.read(response(current.beats[turn], reply, turn, seats))
  }

  function finishThinking(turn: number, timing: QuestionTiming) {
    if (pageProgress.asides?.[turn] !== undefined || pageProgress.replies[turn] !== undefined) return
    const pool = timing.quips ?? classQuips(lecture.language)
    const used = new Set(progress.flatMap(page => Object.values(page.asides ?? {}).map(line => line?.text)))
    const unused = pool.filter(line => !used.has(line.text))
    const choices = unused.length ? unused : pool
    const aside = choices[Math.floor(Math.random() * choices.length)] ?? null
    updatePage({ asides: { ...pageProgress.asides, [turn]: aside } })
    if (aside && readNewTurns) narration.read([asideLine(aside, turn)])
  }

  function navigate(next: number) {
    narration.stop(true)
    onChange({ ...session, page: next, completed: session.completed || next === lecture.pages.length })
    window.scrollTo(0, 0)
    focusPart('lecture-heading')
    if (readNewTurns && next > page && lecture.pages[next]) {
      narration.read(transcript(lecture.pages[next].beats, progress[next], seats))
    }
  }

  function display(line: NarratedLine, className = 'lecture-sentence') {
    const active = narration.highlight === line.id
    return <div key={line.id} id={line.id} data-narration-line className={`${className}${active ? ' is-speaking' : ''}`} aria-current={active ? 'true' : undefined} lang={lecture.language} dir="auto">
      <Suspense fallback={line.text}><RichText text={line.text} /></Suspense>
    </div>
  }

  function dialogue(contributions: ClassroomContribution[], prefix: string) {
    return contributions.map((contribution, index) => {
      const id = `${prefix}-${index}`
      const name = seats.get(contribution.speaker)?.classmate.name ?? (lecture.language?.startsWith('fa') ? 'استاد' : 'Teacher')
      return <div key={id} className={contribution.speaker === 'teacher' ? 'lecture-teacher-reply' : 'lecture-student'}>
        <h3 lang={lecture.language} dir="auto">{name}</h3>
        {contributionLines(contribution, id, seats).map(line => display(line))}
      </div>
    })
  }

  const lastTurn = visible[visible.length - 1]
  const canContinue = lastTurn && (
    lastTurn.kind === 'teach' || lastTurn.kind === 'student' || lastTurn.kind === 'discussion' || pageProgress.replies[pageProgress.turn] !== undefined
  )
  const speaking = narration.paused ? undefined : readingQueue.find(line => line.id === narration.highlight)?.classmateId

  return <main className={`lecture-room${lecture.classmates?.length ? ' lecture-classroom' : ''}${readNewTurns ? ' lecture-reading' : ''}`} ref={room}>
    <header className="lecture-header">
      <button className="back-link" onClick={onLeave}><ArrowLeft size={16} /> Lectures</button>
      <p className="lecture-progress">{current ? `Page ${page + 1} of ${lecture.pages.length}` : 'Lecture complete'}</p>
      {current && <progress value={page + 1} max={lecture.pages.length} aria-label="Lecture page progress" />}
      <h1 id="lecture-heading" tabIndex={-1} lang={lecture.language} dir="auto">{current?.title ?? lecture.title}</h1>
      {current && <p className="lecture-title" lang={lecture.language} dir="auto">{lecture.title}</p>}
      <div className="lecture-respect">
        <p role="status">Class respect <strong>{classRespect(progress)}</strong></p>
        <small>+1 for a committed choice · +2 for written reasoning</small>
      </div>
    </header>
    {lecture.classmates?.length ? <LectureRoster
      classmates={lecture.classmates}
      contributions={revealedContributions(lecture, progress, page)}
      speaking={speaking}
      language={lecture.language}
    /> : null}
    <div className="lecture-main">
    {!current ? <section className="lecture-complete">
      <p>You've worked through all {lecture.pages.length} {lecture.pages.length === 1 ? 'page' : 'pages'}.</p>
      <button className="secondary-button" onClick={() => navigate(page - 1)}>Review last page</button>
      <button className="primary-button" onClick={onLeave}>Back to lectures <ArrowRight size={15} /></button>
    </section> : <>
      <div className="lecture-audio" role="group" aria-label="Read aloud controls">
        {narration.available ? <>
          <button className="secondary-button" disabled={narration.playing || !readingQueue.length} onClick={() => readFrom(0)}><Volume2 size={16} /> Read page aloud</button>
          {readNewTurns && <div className="lecture-playback-controls" role="group" aria-label="Sentence playback">
            <button className="secondary-button" aria-label="Previous sentence" aria-keyshortcuts="ArrowLeft" title="Previous sentence (Left arrow)" disabled={readingIndex <= 0} onClick={() => seek(-1)}><ChevronLeft size={18} /></button>
            <button className="secondary-button" aria-label={narration.paused ? 'Resume narration' : 'Pause narration'} aria-keyshortcuts="K"
              title={narration.paused ? 'Resume narration (K)' : 'Pause narration (K)'} disabled={!narration.playing}
              onClick={narration.togglePause}>{narration.paused ? <Play size={16} /> : <Pause size={16} />}</button>
            <button className="secondary-button" aria-label="Next sentence" aria-keyshortcuts="ArrowRight" title="Next sentence (Right arrow)" disabled={readingIndex + 1 >= readingQueue.length} onClick={() => seek(1)}><ChevronRight size={18} /></button>
            <button className="secondary-button" aria-label="Turn off narration" title="Turn off narration" onClick={() => {
              narration.stop(true)
              setReadNewTurns(false)
            }}><Square size={14} /></button>
            {readingIndex >= 0 && <span className="lecture-reading-position">Sentence {readingIndex + 1} of {readingQueue.length}</span>}
          </div>}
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
        {readNewTurns && <>
          <label className="lecture-follow"><input type="checkbox" checked={followTranscript} onChange={event => setFollowTranscript(event.target.checked)} /> Follow narration</label>
          <span className="lecture-reading-position">← / → to skip · K to pause or resume</span>
        </>}
        {!readNewTurns && narration.neuralVoices.length > 0 && <p>{narration.neuralEnabled
          ? 'Azure voices send the spoken lesson text to Microsoft.'
          : 'English and Farsi neural voices are available with the local Azure Speech setup.'}</p>}
        {narration.audioError && <p role="status">{narration.audioError}</p>}
      </div>
      <article className="lecture-transcript" aria-label="Lesson transcript" onClick={readClickedLine} onContextMenu={event => {
        if (openReadMenu(event.target, event.clientX, event.clientY)) event.preventDefault()
      }}>
        {visible.map((beat, turn) => {
          if (beat.kind === 'discussion') return <section key={`${page}-${turn}`} id={`beat-${turn}`} className="lecture-turn lecture-discussion" tabIndex={-1} aria-label="Class discussion">
            <h2 className="lecture-discussion-title">Class discussion</h2>
            {dialogue(beat.contributions, `talk-${turn}`)}
          </section>
          const reply = pageProgress.replies[turn]
          const openingLines = numbered(beat.lines, `turn-${turn}`)
          const feedbackLines = feedback(beat, reply, turn)
          if (beat.kind === 'student') return <section key={`${page}-${turn}`} id={`beat-${turn}`} className="lecture-turn lecture-discussion" tabIndex={-1} aria-label="Class discussion">
            <div className="lecture-student">
              <h2 lang={lecture.language} dir="auto">{beat.name}</h2>
              {openingLines.map(line => display(line))}
            </div>
            <div className="lecture-teacher-reply">
              <h2>Teacher</h2>
              {numbered(beat.reply, `teacher-${turn}`).map(line => display(line))}
            </div>
          </section>
          const timing = beat.kind === 'teach' ? undefined : beat.timing
          const aside = pageProgress.asides?.[turn]
          const peerReactions = reactions(beat, reply)
          return <section key={`${page}-${turn}`} id={`beat-${turn}`} className="lecture-turn" tabIndex={-1} aria-label={beat.kind === 'teach' ? 'Teacher' : 'Teacher asks'}>
            <div dir="auto">{openingLines.map(line => display(line))}</div>
            {beat.kind === 'choice' && <div className="lecture-choices" role="group" aria-label="Choose a response">
              {beat.options.map((option, index) => {
                const id = `options-${turn}-${index}`
                return <div className="lecture-option" key={id} data-selected={reply === index} onClick={event => {
                  if (!readNewTurns && event.target instanceof Element && !event.target.closest(interactiveContent) &&
                      window.getSelection()?.isCollapsed !== false) reveal(turn, index)
                }}>
                  {display({ ...option, id }, 'lecture-option-text')}
                  <button type="button" className="secondary-button" aria-labelledby={id} disabled={reply !== undefined}
                    aria-pressed={reply === index} onClick={() => reveal(turn, index)}>{reply === index ? 'Chosen' : 'Choose'}</button>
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
            {timing && reply === undefined && aside === undefined && <LectureThinking
              seconds={timing.seconds ?? thinkingTime[timing.difficulty]}
              narrating={narration.playing}
              onExpire={() => finishThinking(turn, timing)}
            />}
            {aside !== undefined && <div className="lecture-aside" role={reply === undefined && !readNewTurns ? 'status' : undefined}>
              {aside && display(asideLine(aside, turn))}
              {reply === undefined && <p>Thinking time is up. You can keep working.</p>}
            </div>}
            {feedbackLines.length > 0 && <section className="lecture-feedback" id={`feedback-${turn}`} aria-label="Teacher response" tabIndex={-1}>
              <h2>{beat.kind === 'reflect' ? "Teacher's reasoning" : 'Teacher response'}</h2>
              <div dir="auto">{feedbackLines.map(line => display(line))}</div>
            </section>}
            {peerReactions.length > 0 && <section className="lecture-discussion lecture-reactions" aria-label="Classmate reactions">
              <h2 className="lecture-discussion-title">Classmate reactions</h2>
              {dialogue(peerReactions, `reaction-${turn}`)}
            </section>}
          </section>
        })}
      </article>
      {readMenu && <LectureReadMenu
        {...readMenu}
        onClose={() => setReadMenu(null)}
        onRead={() => {
          setReadMenu(null)
          window.getSelection()?.removeAllRanges()
          readFrom(readingQueue.findIndex(line => line.id === readMenu.id), readMenu.speech)
        }}
      />}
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
          if (readNewTurns) narration.read(opening(current.beats[nextTurn], nextTurn, seats))
        }}>{pageProgress.turn + 1 < current.beats.length ? 'Continue' : page + 1 < lecture.pages.length ? 'Next page' : 'Finish lecture'} <ArrowRight size={15} /></button>}
      </nav>
    </>}
    </div>
  </main>
}
