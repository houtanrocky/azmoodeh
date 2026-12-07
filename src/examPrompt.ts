import { isFarsi } from './i18n'
import { examPromptFa } from './prompts-fa'
import type { Exam, QuestionType } from './exam'

export type PromptSpec = { subject: string; goal: string; level: string; mode: Exam['mode']; style: string; hideOptionsUntilWork: boolean; includeReferences: boolean; includeStudyGuide: boolean; questionCounts: Record<QuestionType, number>; }
export const defaultPrompt: PromptSpec = { subject: 'Choose a subject appropriate to the learner', goal: 'Build and assess understanding of the chosen subject', level: 'Match the learner’s level', mode: 'washback', style: 'Clear and fair questions that reveal conceptual understanding', hideOptionsUntilWork: false, includeReferences: false, includeStudyGuide: false, questionCounts: { 'multiple-choice': 10, 'short-answer': 0, 'free-response': 0, proof: 0 } }

export function makePrompt(spec: PromptSpec, instructions: string) {
  if (isFarsi()) return examPromptFa(spec, instructions)
  const total = Object.values(spec.questionCounts).reduce((sum, count) => sum + count, 0)
  const selectedTypes = (Object.keys(spec.questionCounts) as QuestionType[]).filter(type => spec.questionCounts[type] > 0)
  const sampleQuestion = (type: QuestionType, index: number) => ({
    id: `q-${type}`, type, topic: spec.subject, difficulty: 'deep', points: 100,
    prompt: type === 'proof' ? 'Which of the following is a valid proof of the claim?' : 'Choose the correct answer.',
    choices: Array.from({ length: 4 }, (_, i) => ({ id: String.fromCharCode(97 + i), text: `Plausible option ${i + 1}` })),
    answer: ['a', 'b', 'c', 'd'][index % 4], explanation: 'Explain the correct reasoning step by step.',
    sourceReferences: ['Source title, page or section (only when verifiable)'],
    choiceExplanations: Object.fromEntries(['a', 'b', 'c', 'd'].filter((_, i) => i !== index % 4).map(id => [id, 'Explain why this option is incorrect.'])),
    hints: spec.mode === 'washback' ? [{ label: 'Nudge', text: 'A small conceptual nudge.', cost: 12 }, { label: 'Structure', text: 'A useful theorem or intermediate step.', cost: 24 }, { label: 'Near the result', text: 'A strong final clue.', cost: 38 }] : [],
  })
  const sample = {
    title: `${spec.subject}: practice set`,
    subtitle: `A focused ${spec.level.toLowerCase()} practice set.`,
    subject: spec.subject,
    mode: spec.mode,
    pointsPerQuestion: 100,
    hideOptionsUntilWork: spec.hideOptionsUntilWork,
    ...(spec.includeStudyGuide ? { studyGuide: 'A concise guide to the concepts and prerequisites needed for these questions, shown before the questions.' } : {}),
    ...(spec.includeReferences ? { readingReferences: ['Book title, chapter, and relevant section'] } : {}),
    questions: selectedTypes.map(sampleQuestion),
  }
  return [
    'You are an expert exam author and careful subject-matter reviewer.',
    'Create the requested exam and return exactly one valid JSON object matching the schema below. Output JSON only: no introduction, explanation, Markdown code fence, or trailing text.',
    instructions,
    `SUBJECT / TOPIC: ${spec.subject}`,
    `LEARNING GOAL: ${spec.goal}`,
    `LEVEL: ${spec.level}`,
    `QUESTION COUNT: exactly ${total}`,
    `EXAM MODE: ${spec.mode}`,
    `QUESTION STYLE: ${spec.style}`,
    `ANSWER DISTRIBUTION: Across the ${total} questions, distribute correct answers as evenly as possible among the four positions (their counts must differ by at most one). Vary the order without a predictable repeating pattern. Decide the correct option from its content, then set answer to its actual choice ID and provide choiceExplanations for the other three IDs. Do not refer to option letters, numbers, or positions in the question, choices, hints, or explanations. The example answers below illustrate the schema only; do not copy their answer pattern.`,
    'TOPIC LABELS: Give every question a nonempty topic string naming the concept or skill it tests. Use short, reusable labels. Reuse the same spelling and wording for the same skill across questions and retain relevant source labels when available.',
    'SOURCE REFERENCES: When a question or its solution draws on supplied material, include sourceReferences as an array of short text entries naming the source and page or section when known. Omit the field when the reference cannot be verified from the supplied material. Never invent page numbers or copy placeholders from the sample.',
    spec.includeReferences ? 'READING REFERENCES: Include readingReferences as an array of reliable textbooks with exact chapter and section numbers relevant to this exam. Verify titles and section names; do not invent citations. This is optional supporting material, not a substitute for the questions.' : '',
    spec.includeStudyGuide ? 'STUDY GUIDE: Include studyGuide as a concise Markdown string summarizing the concepts, definitions, and prerequisite results needed to approach the questions. It will be shown to the student before the questions, and the student can navigate back and forth between it and the questions.' : '',
    `QUESTION FORMATS AND EXACT COUNTS: ${selectedTypes.map(type => `${type}: exactly ${spec.questionCounts[type]}`).join('; ')}. Produce exactly ${total} questions with those exact per-type counts. Do not replace one type with another or add extra questions. Every question must include a type field set to one of: ${selectedTypes.join(', ')}. All question types use choices, answer, explanation, and choiceExplanations, with exactly four options and exactly one correct option. The type describes the skill being tested, not the response format. For proof questions, provide four possible proofs or proof approaches, exactly one rigorous and valid; explain the specific flaw in each other option. For short-answer questions offer four possible concise answers; for free-response questions offer four possible explanations or derivations.\n\nCONTENT QUALITY RULES:\n- Make every question self-contained, mathematically correct, appropriate to ${spec.level}, and aligned to the stated learning goal.\n- State the correct answer or model solution first in the review. The app displays it before explanation and rubric.\n- Write all mathematical expressions in delimited LaTeX ($inline$ or $$display$$), including prompts, options, expected answers, rubrics, and distractor analysis, so formulas render on the page. Use Markdown where helpful.\n- Use unique string question IDs and unique string choice IDs within each multiple-choice question. The multiple-choice answer field must exactly equal the ID of its correct choice.\n- Match the schema exactly: exam fields title, subtitle, subject, mode, pointsPerQuestion, hideOptionsUntilWork, studyGuide, readingReferences, questions; question fields id, type, topic, difficulty, points, prompt, choices, answer, expectedAnswer, rubric, explanation, choiceExplanations, sourceReferences (optional), hints; choice fields id and text; hint fields label, text, and numeric cost. Omit fields that do not apply to a question type. Set hideOptionsUntilWork exactly to ${spec.hideOptionsUntilWork}; it hides choices until the learner records written work on multiple-choice items. Do not add extra fields or any prose outside the JSON.`,
    spec.mode === 'washback'
      ? 'WASHBACK RULES: Include exactly three ordered hints per question with costs 12, 24, and 38. Make each hint progressively more informative, but do not state the answer or make the question trivial before the final hint.'
      : 'FEEDBACK RULES: Set hints to an empty array for each question. Make the explanation informative enough for immediate feedback after a choice.',
    `JSON SHAPE EXAMPLES (one example for every selected type; replace sample content and produce exactly ${total} questions with the type counts above):`,
    JSON.stringify(sample, null, 2),
  ].filter(Boolean).join('\n\n')
}

