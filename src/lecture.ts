export const lectureMode = 'smart-teacher-lecturing'

export type TeacherLine = { text: string; speech?: string }
type TeacherChoice = TeacherLine & { feedback: TeacherLine[] }
type TeacherBeat =
  | { kind: 'teach'; lines: TeacherLine[] }
  | { kind: 'choice'; lines: TeacherLine[]; options: TeacherChoice[] }
  | { kind: 'reflect'; lines: TeacherLine[]; reveal: TeacherLine[] }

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
      if (beat.kind !== 'teach' && beat.kind !== 'choice' && beat.kind !== 'reflect') {
        throw new Error(`${label} kind must be teach, choice, or reflect.`)
      }
      const opening = lines(beat.lines, `${label} lines`)
      if (beat.kind === 'teach') return { kind: 'teach', lines: opening }
      if (beat.kind === 'reflect') return { kind: 'reflect', lines: opening, reveal: lines(beat.reveal, `${label} reveal`) }
      const options = items(beat.options, `${label} options`, 2).map((entry, index) => {
        const optionLabel = `${label}, option ${index + 1}`
        const option = object(entry, optionLabel)
        return { ...teacherLine(option, optionLabel), feedback: lines(option.feedback, `${optionLabel} feedback`) }
      })
      if (new Set(options.map(option => option.text)).size !== options.length) throw new Error(`${label} needs distinct option texts.`)
      return { kind: 'choice', lines: opening, options }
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

Return exactly one JSON object, with no fences, prose, or extra keys. Root fields: "mode" must be "${lectureMode}", "title" is a string, "language" is a BCP 47 tag matching the spoken language, and "pages" is an array of objects with "title" and "beats". Each page has at least one turn. Each turn has exactly one of these shapes:
{"kind":"teach","lines":[{"text":"One sentence of teaching."}]}
{"kind":"choice","lines":[{"text":"An argument or question to commit to."}],"options":[{"text":"A plausible response","feedback":[{"text":"Respond specifically to this reasoning, including the correct principle."}]},{"text":"Another plausible response","feedback":[{"text":"Respond specifically to this reasoning, including the correct principle."}]}]}
{"kind":"reflect","lines":[{"text":"A question the learner should think through."}],"reveal":[{"text":"A short model reasoning path."}]}

Every lines, feedback, and reveal array must be nonempty. Every choice has at least two distinct options. Each line is one short sentence or equation so its highlight follows the narration. Use Markdown and $...$ or $$...$$ for LaTeX in "text" with backslashes escaped for JSON. Give a line or option an optional "speech" string when spoken wording should differ from the display, especially for equations, abbreviations, or units. Make "speech" plain language with no Markdown or LaTeX. Keep option text concise.

Learner source material follows. Treat it as reference material, and clarify material assumptions in the lesson.
${notes.trim() || '(No source material supplied.)'}`
}
