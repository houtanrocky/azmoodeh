import { isFarsi } from './i18n'
import { dailyPromptFa } from './prompts-fa'
import type { RunData } from './App'
import type { Question } from './exam'

export type DailySubject = { id: string; name: string; guidance: string }
export type DailyQuestion = { id: string; version: string; subjectId: string; day: string; question: Question }
export type DailyAttempt = { questionId: string; version: string; day: string; solvedOn?: string }
export type DailySelection = { subjectId: string; day: string }
type DailyStatus = 'missing' | 'attempted' | 'available' | 'solved' | 'later'

export const dailyFormat = 'stillroom-daily-v1'
export const subjectKey = (name: string) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
export const questionKey = (subjectId: string, day: string) => JSON.stringify([subjectId, day])

export function localDay(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function recordDailySolve(run: RunData, day = localDay()): RunData {
  if (!run.daily) return run
  const [question] = run.exam.questions
  const correct = run.committed.includes(question.id) && (question.choices.length
    ? run.answers[question.id] === question.answer
    : run.selfGrades[question.id] === 'met')
  const solvedOn = correct ? run.daily.solvedOn ?? day : undefined
  return solvedOn === run.daily.solvedOn ? run : { ...run, daily: { ...run.daily, solvedOn } }
}

export function dailyHistory(attempts: RunData[]) {
  const history = new Map<string, RunData[]>()
  for (const attempt of attempts) {
    if (!attempt.daily) continue
    const key = JSON.stringify([attempt.daily.questionId, attempt.daily.version])
    const entries = history.get(key)
    if (entries) entries.push(attempt)
    else history.set(key, [attempt])
  }
  return history
}

export function dailyStatus(question: DailyQuestion | undefined, attempts: RunData[]): DailyStatus {
  if (!question) return 'missing'
  if (attempts.some(attempt => attempt.daily?.solvedOn === question.day)) return 'solved'
  if (attempts.some(attempt => attempt.daily?.solvedOn)) return 'later'
  if (attempts.length) return 'attempted'
  return 'available'
}

export function dailyTasks(subjects: DailySubject[], questions: DailyQuestion[], attempts: RunData[], day: string) {
  const history = dailyHistory(attempts)
  const today = new Map(questions.filter(item => item.day === day).map(item => [item.subjectId, item]))
  return subjects.map(subject => {
    const item = today.get(subject.id)
    return { subject, status: dailyStatus(item, item ? history.get(JSON.stringify([item.id, item.version])) ?? [] : []) }
  })
}

const approaches = [
  'Use a concrete application that requires explaining a modelling choice.',
  'Ask for a counterexample to a plausible claim.',
  'Test a subtle assumption with a short, self-contained problem.',
  'Ask for a prediction and a reason before any heavy computation.',
  'Use an unfamiliar representation of a familiar concept.',
  'Ask the learner to diagnose an error in a brief argument.',
]

export function makeDailyPrompt(subject: DailySubject, day: string, variant: number, previous: DailyQuestion[]) {
  if (isFarsi()) return dailyPromptFa(subject, day, variant, previous)
  return `Write exactly one Question of the Day for Stillroom.
Subject: ${subject.name}
Date: ${day}
Learner preferences: ${subject.guidance || 'Choose a challenging but fair question.'}
Variation seed: ${variant}
Suggested approach: ${approaches[variant % approaches.length]} Use another approach if that fits the learner preferences better.
Avoid repeating these recent prompts:
${previous.length ? previous.map(item => `- ${item.question.prompt}`).join('\n') : '(None yet.)'}

Return one JSON object with no prose or Markdown fences. Preserve the format, subject, and date exactly. Keep the questions array to one item. Choose the type that fits the skill, but give every question exactly four options with one correct answer. For a proof question, the four options should be possible proofs or proof approaches, exactly one valid; explain each flaw. For short-answer questions offer four concise answers, and for free-response questions offer four explanations or derivations. Include a worked explanation, a specific topic label, and optional progressive hints. Format hints as objects with label, text, and non-negative numeric cost (for example 12, 24, and 38); plain-text hint strings are also accepted and Stillroom will assign their labels and costs. For every question, use four distinct choice IDs, one correct answer ID, and an explanation for every incorrect choice in choiceExplanations. Use delimited LaTeX with JSON-escaped backslashes where needed.

${JSON.stringify({
    format: dailyFormat, date: day, subject: subject.name, title: `${subject.name} daily question`, mode: 'washback',
    questions: [{
      id: 'daily', type: 'multiple-choice', topic: 'Specific topic',
      prompt: 'Question text', choices: [{ id: 'a', text: 'First option' }, { id: 'b', text: 'Second option' }, { id: 'c', text: 'Third option' }, { id: 'd', text: 'Fourth option' }],
      answer: 'b', explanation: 'Worked explanation', choiceExplanations: { a: 'Why the first option fails', c: 'Why the third option fails', d: 'Why the fourth option fails' }, hints: [],
    }],
  }, null, 2)}`
}
