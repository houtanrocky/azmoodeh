export const lectureMode = 'smart-teacher-lecturing'

export type TeacherLine = { text: string; speech?: string }
type TeacherChoice = TeacherLine & { feedback: TeacherLine[] }
export const thinkingTime = { quick: 15, medium: 30, hard: 60 }
export type QuestionTiming = { difficulty: keyof typeof thinkingTime; seconds?: number; quips?: TeacherLine[] }
type LectureQuestion = { lines: TeacherLine[]; timing?: QuestionTiming }
type TeacherBeat =
  | { kind: 'teach'; lines: TeacherLine[] }
  | { kind: 'student'; name: string; lines: TeacherLine[]; reply: TeacherLine[] }
  | (LectureQuestion & { kind: 'choice'; options: TeacherChoice[] })
  | (LectureQuestion & { kind: 'reflect'; reveal: TeacherLine[] })

export type Lecture = {
  mode: typeof lectureMode
  title: string
  language?: string
  pages: { title: string; beats: TeacherBeat[] }[]
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${path} must be an object.`)
  return value as Record<string, unknown>
}

function requiredText(value: unknown, path: string) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${path} needs non-empty text.`)
  return value.trim()
}

function items(value: unknown, path: string, minimum = 1): unknown[] {
  if (!Array.isArray(value) || value.length < minimum) throw new Error(`${path} must be an array with at least ${minimum} ${minimum === 1 ? 'item' : 'items'}.`)
  return value
}

function lines(value: unknown, path: string): TeacherLine[] {
  return items(value, path).map((entry, index) => teacherLine(entry, `${path} sentence ${index + 1}`))
}

function teacherLine(value: unknown, label: string): TeacherLine {
  const line = object(value, label)
  return {
    text: requiredText(line.text, `${label} text`),
    ...(line.speech === undefined ? {} : { speech: requiredText(line.speech, `${label} speech`) }),
  }
}

function questionTiming(value: unknown, path: string): QuestionTiming {
  const { difficulty, seconds, quips } = object(value, path)
  if (difficulty !== 'quick' && difficulty !== 'medium' && difficulty !== 'hard') {
    throw new Error(`${path} difficulty must be quick, medium, or hard.`)
  }
  if (seconds !== undefined && (typeof seconds !== 'number' || !Number.isInteger(seconds) || seconds < 1 || seconds > 600)) {
    throw new Error(`${path} seconds must be a whole number from 1 to 600.`)
  }
  return { difficulty, seconds, ...(quips === undefined ? {} : { quips: lines(quips, `${path} quips`) }) }
}

export function validateLecture(value: unknown): Lecture {
  const lecture = object(value, 'Lecture')
  if (lecture.mode !== lectureMode) throw new Error(`Lecture mode must be "${lectureMode}".`)
  const title = requiredText(lecture.title, 'Lecture title')
  let language: string | undefined
  if (lecture.language !== undefined) {
    const tag = requiredText(lecture.language, 'Lecture language')
    try { [language] = Intl.getCanonicalLocales(tag) }
    catch { throw new Error('Lecture language needs a language tag such as en-US or fa-IR.') }
  }
  const pages = items(lecture.pages, 'Lecture pages').map((entry, pageIndex) => {
    const path = `Lecture page ${pageIndex + 1}`
    const page = object(entry, path)
    const beats = items(page.beats, `${path} beats`).map((entry, beatIndex): TeacherBeat => {
      const label = `${path}, turn ${beatIndex + 1}`
      const beat = object(entry, label)
      if (beat.kind !== 'teach' && beat.kind !== 'student' && beat.kind !== 'choice' && beat.kind !== 'reflect') {
        throw new Error(`${label} kind must be teach, student, choice, or reflect.`)
      }
      const opening = lines(beat.lines, `${label} lines`)
      if (beat.kind === 'teach') return { kind: 'teach', lines: opening }
      if (beat.kind === 'student') return {
        kind: 'student', name: requiredText(beat.name, `${label} student name`), lines: opening, reply: lines(beat.reply, `${label} teacher reply`),
      }
      const timing = beat.timing === undefined ? undefined : questionTiming(beat.timing, `${label} timing`)
      if (beat.kind === 'reflect') return { kind: 'reflect', lines: opening, timing, reveal: lines(beat.reveal, `${label} reveal`) }
      const options = items(beat.options, `${label} options`, 2).map((entry, index) => {
        const optionLabel = `${label}, option ${index + 1}`
        const option = object(entry, optionLabel)
        return { ...teacherLine(option, optionLabel), feedback: lines(option.feedback, `${optionLabel} feedback`) }
      })
      if (new Set(options.map(option => option.text)).size !== options.length) throw new Error(`${label} needs distinct option texts.`)
      return { kind: 'choice', lines: opening, timing, options }
    })
    return { title: requiredText(page.title, `${path} title`), beats }
  })
  return { mode: lectureMode, title, language, pages }
}

export function makeLecturePrompt(topic: string, level: string, language: string, count: number, notes: string) {
  return `Write an interactive Smart Teacher Lecturing lesson for Stillroom.
Topic or learning goal: ${topic.trim() || 'Explain when equal eigenvalues do and do not imply a scalar matrix'}
Audience and prerequisites: ${level.trim() || 'Infer a suitable level and introduce the necessary prerequisites'}
Lesson language: ${language.trim() || 'English (en-US)'}
Number of pages: exactly ${count}

Teach as a warm, rigorous professor who thinks aloud and listens through the learner's choices. Build each page around one idea and connect it to the previous page. Open with a problem or an observation worth explaining. Give enough information for a fair commitment before showing the resolution.

Vary the rhythm and reasoning across pages. Use some of these moves where they fit: prediction before a calculation, agreement with a compelling claim, a hidden assumption, a counterexample, a tempting repair, an engineering judgment, or reconstructing an argument from memory. Sometimes the persuasive claim must be true. Sometimes the natural objection must fail. Avoid a fixed pattern of true and false claims, fixed positions for defensible choices, and phrases that give away the twist. Provide plausible options and make the crucial distinction depend on the subject. Never leave a misleading claim unresolved. Use the learner's selection to diagnose the specific inference, explain why it works or fails, and repair it respectfully. Each choice's feedback must stand on its own since only the selected branch is displayed. Any common next turn must make sense after all branches. Reflections allow private written work and reveal a model reasoning path without claiming to grade the draft.

Include occasional concrete engineering examples or related facts when they explain the concept. Name the system, the mechanism, and the implication. Use a transparent hypothetical when details or numbers would otherwise be invented. Include at least one transfer challenge near the end that applies the principle in a new situation. Keep the teacher's voice conversational, varied, and precise. Use an original teaching persona.

Make it feel like a classroom. Include named, fictional students who ask genuine follow-up questions, voice plausible misunderstandings, or test an explanation with a new case. Let a student follow up if the first explanation leaves a reasonable gap. Have the teacher acknowledge what's sensible in their thinking and clarify with a concrete example.

Time some questions using quick, medium, or hard difficulty. The defaults are 15, 30, and 60 seconds. Use an explicit seconds value if the calculation or proof needs a different amount of time. Leave some questions untimed. When the class is still thinking, Stillroom may pick one short teacher quip like “Bring candy for the whole class. The chalkboard needs an incentive.” Address the whole class with warmth and let them keep thinking. Aim jokes at the chalkboard, the problem, or the shared silence. Avoid personal put-downs, scoring threats, or giving away the answer. Write quips in the lesson language. Supply two or three alternatives for a timed turn if a subject-specific joke fits, or when the lesson language is neither English nor Farsi.

Return exactly one JSON object, with no fences, prose, or extra keys. Root fields: "mode" must be "${lectureMode}", "title" is a string, "language" is a BCP 47 tag matching the spoken language, and "pages" is an array of objects with "title" and "beats". Each page has at least one turn. Each turn has exactly one of these shapes:
{"kind":"teach","lines":[{"text":"One sentence of teaching."}]}
{"kind":"student","name":"Student's name","lines":[{"text":"A genuine question or misconception."}],"reply":[{"text":"The teacher's response."}]}
{"kind":"choice","lines":[{"text":"An argument or question to commit to."}],"options":[{"text":"A plausible response","feedback":[{"text":"Respond specifically to this reasoning, including the correct principle."}]},{"text":"Another plausible response","feedback":[{"text":"Respond specifically to this reasoning, including the correct principle."}]}]}
{"kind":"reflect","lines":[{"text":"A question the learner should think through."}],"reveal":[{"text":"A short model reasoning path."}]}

Only choice and reflect turns can add an optional "timing" object, for example {"difficulty":"hard","seconds":90,"quips":[{"text":"I think the chalkboard is still doing the arithmetic."},{"text":"Bring candy for the whole class. We may be here a while."}]}. Within timing, "difficulty" is required, "seconds" is an optional integer from 1 to 600, and "quips" is an optional nonempty array of line objects. Stillroom uses the question's difficulty when seconds is omitted.

Every lines, reply, feedback, and reveal array must be nonempty. Every choice has at least two distinct options. Each line is one short sentence or equation so its highlight follows the narration. Use Markdown and $...$ or $$...$$ for LaTeX in "text" with backslashes escaped for JSON. Give a line or option an optional "speech" string when spoken wording should differ from the display, especially for equations, abbreviations, or units. Make "speech" plain language with no Markdown or LaTeX. Keep option text concise.

Learner source material follows. Treat it as reference material, and clarify material assumptions in the lesson.
${notes.trim() || '(No source material supplied.)'}`
}
