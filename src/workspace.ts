import { readFeynmanSession, type FeynmanSession } from './feynman'
import type { RunData } from './App'
import { validateExam } from './exam'
import { validateLecture, type Lecture, type TeacherLine } from './lecture'
import { isDay, questionKey, subjectKey, type DailyAttempt, type DailyQuestion, type DailySubject } from './daily'

export type FollowUpProgress = { hintCount: number; reply?: number }
export type PageProgress = {
  turn: number
  replies: Record<number, string | number>
  drafts: Record<number, string>
  asides?: Record<number, TeacherLine | null>
  followUps?: Record<number, FollowUpProgress>
}

export type LectureSession = {
  id: string
  updated: number
  lecture: Lecture
  page: number
  progress: PageProgress[]
  completed?: boolean
}

export type ReviewDate = { id: string; dueAt: number }
export type Workspace = {
  attempts: RunData[]
  lectures: LectureSession[]
  reviewDates: ReviewDate[]
  dailySubjects: DailySubject[]
  dailyQuestions: DailyQuestion[]
  feynmanSessions: FeynmanSession[]
}
export const workspaceFormat = 'stillroom-workspace-v1'

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function record(value: unknown, path: string) {
  if (!isRecord(value)) throw new Error(`${path} must be an object.`)
  return value
}

function text(value: unknown, path: string) {
  if (typeof value !== 'string') throw new Error(`${path} must be text.`)
  return value
}

function id(value: unknown, path: string) {
  const result = text(value, path)
  if (!result.trim()) throw new Error(`${path} needs an ID.`)
  return result
}

function date(value: unknown, path: string) {
  if (!isDay(value)) throw new Error(`${path} needs a valid date in YYYY-MM-DD format.`)
  return value
}

function readDailyAttempt(value: unknown, path: string): DailyAttempt {
  const daily = record(value, path)
  return {
    questionId: id(daily.questionId, `${path} question ID`),
    version: id(daily.version, `${path} version`),
    day: date(daily.day, path),
    ...(daily.solvedOn === undefined ? {} : { solvedOn: date(daily.solvedOn, `${path} solve date`) }),
  }
}

function number(value: unknown, path: string) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error(`${path} must be a non-negative number.`)
  return value
}

function position(value: unknown, maximum: number, path: string) {
  const index = number(value, path)
  if (!Number.isInteger(index) || index > maximum) throw new Error(`${path} is out of range.`)
  return index
}

function flag(value: unknown, path: string) {
  if (value === undefined) return false
  if (typeof value !== 'boolean') throw new Error(`${path} must be true or false.`)
  return value
}

function array<T>(value: unknown, path: string, parse: (entry: unknown, path: string, index: number) => T) {
  if (!Array.isArray(value)) throw new Error(`${path} must be an array.`)
  return value.map((entry, index) => parse(entry, `${path} item ${index + 1}`, index))
}

function entries<T>(value: unknown, path: string, parse: (entry: unknown, key: string, path: string) => T): Record<string, T> {
  return Object.fromEntries(Object.entries(record(value, path)).map(([key, entry]) => [key, parse(entry, key, `${path} ${key}`)]))
}

function keyed<T extends { id: string }>(value: unknown, path: string, parse: (entry: unknown, path: string) => T) {
  const result = array(value, path, parse)
  if (new Set(result.map(entry => entry.id)).size !== result.length) throw new Error(`${path} contains duplicate IDs.`)
  return result
}

export function readAttempt(value: unknown, path: string): RunData {
  const item = record(value, path)
  const exam = validateExam(item.exam)
  const stringMap = (key: string) => entries(item[key] ?? {}, `${path} ${key}`, (entry, _, label) => text(entry, label))
  const mode = item.mode ?? exam.mode
  if (mode !== 'feedback' && mode !== 'washback') throw new Error(`${path} has an unsupported exam mode.`)
  if (item.daily !== undefined && (exam.questions.length !== 1 || mode !== 'washback')) {
    throw new Error(`${path} needs exactly one washback question for a daily attempt.`)
  }
  const firstAnswers = item.firstAnswers === undefined ? undefined : stringMap('firstAnswers')
  for (const [questionId, choiceId] of Object.entries(firstAnswers ?? {})) {
    const question = exam.questions.find(candidate => candidate.id === questionId)
    if (!question?.choices.some(choice => choice.id === choiceId)) {
      throw new Error(`${path} first answer for ${questionId} must match a choice in that question.`)
    }
  }
  return {
    id: id(item.id, path),
    updated: number(item.updated, `${path} update time`),
    exam,
    mode,
    index: position(item.index, exam.questions.length - 1, `${path} question position`),
    completed: flag(item.completed, `${path} completed`),
    seconds: number(item.seconds, `${path} elapsed time`),
    paused: flag(item.paused, `${path} paused`),
    studyGuideOpen: flag(item.studyGuideOpen, `${path} study guide`),
    answers: stringMap('answers'),
    ...(firstAnswers === undefined ? {} : { firstAnswers }),
    responses: stringMap('responses'),
    work: stringMap('work'),
    explanations: stringMap('explanations'),
    committed: array(item.committed, `${path} committed questions`, text),
    revealedChoices: array(item.revealedChoices ?? [], `${path} revealed questions`, text),
    hints: entries(item.hints ?? {}, `${path} hints`, (entry, _, label) => number(entry, label)),
    selfGrades: entries(item.selfGrades ?? {}, `${path} self-grades`, (entry, _, label) => {
      if (entry !== 'met' && entry !== 'review') throw new Error(`${label} has an unsupported rating.`)
      return entry
    }),
    ...(item.daily === undefined ? {} : { daily: readDailyAttempt(item.daily, `${path} daily attempt`) }),
    ...(item.review === undefined ? {} : { review: entries(item.review, `${path} review`, (entry, _, label) => {
      const review = record(entry, label)
      return {
        answer: review.answer === undefined ? undefined : text(review.answer, `${label} answer`),
        work: review.work === undefined ? undefined : text(review.work, `${label} work`),
      }
    }) }),
  }
}

export function readLectureSession(value: unknown, path: string): LectureSession {
  const item = record(value, path)
  const lecture = validateLecture(item.lecture)
  const page = position(item.page, lecture.pages.length, `${path} page position`)
  const progress = array(item.progress, `${path} progress`, (value, label, index): PageProgress => {
    const entry = record(value, label)
    const beats = lecture.pages[index]?.beats
    if (!beats) throw new Error(`${label} refers to a missing page.`)
    const turn = position(entry.turn, beats.length - 1, `${label} turn`)
    const at = (key: string, path: string) => {
      if (!/^(0|[1-9]\d*)$/.test(key)) throw new Error(`${path} has an invalid turn.`)
      return beats[position(Number(key), turn, path)]
    }
    const replies = entries(entry.replies, `${label} replies`, (value, key, path) => {
      const beat = at(key, path)
      if (beat.kind === 'choice') return position(value, beat.options.length - 1, path)
      if (beat.kind !== 'reflect') throw new Error(`${path} cannot have a reply.`)
      return text(value, path)
    })
    return {
      turn, replies,
      drafts: entries(entry.drafts, `${label} drafts`, (value, key, path) => {
        if (at(key, path).kind !== 'reflect') throw new Error(`${path} cannot have a draft.`)
        return text(value, path)
      }),
      ...(entry.asides === undefined ? {} : { asides: entries(entry.asides, `${label} timed remarks`, (value, key, path) => {
        at(key, path)
        if (value === null) return null
        const line = record(value, path)
        return { text: text(line.text, path), ...(line.speech === undefined ? {} : { speech: text(line.speech, `${path} speech`) }) }
      }) }),
      ...(entry.followUps === undefined ? {} : { followUps: entries(entry.followUps, `${label} follow-ups`, (value, key, path) => {
        const beat = at(key, path)
        const reply = replies[key]
        const followUp = beat.kind === 'choice' && typeof reply === 'number' ? beat.options[reply]?.followUp : undefined
        if (!followUp) throw new Error(`${path} has no selected follow-up.`)
        const saved = record(value, path)
        return {
          hintCount: position(saved.hintCount, followUp.hints?.length ?? 0, `${path} hint count`),
          ...(saved.reply === undefined ? {} : { reply: position(saved.reply, followUp.options.length - 1, `${path} answer`) }),
        }
      }) }),
    }
  })
  if (progress.length !== lecture.pages.length) throw new Error(`${path} must have progress for each page.`)
  return {
    id: id(item.id, path), updated: number(item.updated, `${path} update time`), page, lecture, progress,
    completed: flag(item.completed, `${path} completed`) || page === lecture.pages.length,
  }
}

export function parseWorkspaceBackup(raw: string): Workspace {
  let decoded: unknown
  try { decoded = JSON.parse(raw) }
  catch { throw new Error('The backup file needs valid JSON.') }
  const backup = record(decoded, 'Backup')
  if (backup.format === 'stillroom-library-v1') {
    return { attempts: keyed(backup.attempts, 'Exam attempts', readAttempt), lectures: [], reviewDates: [], dailySubjects: [], dailyQuestions: [], feynmanSessions: [] }
  }
  if (backup.format !== workspaceFormat) throw new Error('Choose a Stillroom workspace or exam library backup.')
  const dailySubjects = keyed(backup.dailySubjects ?? [], 'Daily subjects', (value, path) => {
    const subject = record(value, path)
    const name = id(subject.name, `${path} name`)
    const key = id(subject.id, path)
    if (subjectKey(name) !== key) throw new Error(`${path} does not match its saved name.`)
    return { id: key, name, guidance: text(subject.guidance, `${path} preferences`) }
  })
  const subjectIds = new Set(dailySubjects.map(subject => subject.id))
  return {
    attempts: keyed(backup.attempts, 'Exam attempts', readAttempt),
    lectures: keyed(backup.lectures, 'Lectures', readLectureSession),
    reviewDates: keyed(backup.reviewDates, 'Review dates', (value, path) => {
      const review = record(value, path)
      const dueAt = position(review.dueAt, 8_640_000_000_000_000, `${path} due time`)
      return { id: id(review.id, path), dueAt }
    }),
    dailySubjects,
    feynmanSessions: keyed(backup.feynmanSessions ?? [], 'Feynman sessions', readFeynmanSession),
    dailyQuestions: keyed(backup.dailyQuestions ?? [], 'Daily questions', (value, path) => {
      const item = record(value, path)
      const subjectId = id(item.subjectId, `${path} subject`)
      const day = date(item.day, path)
      const key = questionKey(subjectId, day)
      if (!subjectIds.has(subjectId) || item.id !== key) throw new Error(`${path} needs a matching saved subject and date.`)
      const exam = validateExam({ title: path, mode: 'washback', questions: [item.question] })
      return { id: key, subjectId, day, version: id(item.version, `${path} version`), question: exam.questions[0] }
    }),
  }
}
