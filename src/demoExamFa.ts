import type { Exam } from './exam'

export const demoExamFa: Exam = {
  title: 'نمونه جبر خطی', subject: 'جبر خطی', subtitle: 'تمرین مفهومی با پرسش‌های چهارگزینه‌ای', mode: 'washback', pointsPerQuestion: 100,
  questions: [
    { id: 'q1', type: 'proof', topic: 'مقادیر ویژه', prompt: 'کدام استدلال نشان می‌دهد اگر $A$ قطری‌پذیر و همه مقادیر ویژه آن برابر $\\lambda$ باشند، آنگاه $A=\\lambda I$؟',
      choices: [{ id: 'a', text: 'در تجزیه $A=PDP^{-1}$، همه درایه‌های قطری $D$ برابر $\\lambda$ هستند؛ پس $D=\\lambda I$ و $A=\\lambda I$.' }, { id: 'b', text: 'هر ماتریسی با یک مقدار ویژه اسکالر است.' }, { id: 'c', text: 'هر ماتریسی وارون‌پذیر است.' }, { id: 'd', text: 'مقدار ویژه برابر دترمینان است.' }],
      answer: 'a', explanation: 'قطری‌پذیری وجود تجزیه را تضمین می‌کند و ماتریس اسکالر با هر ماتریسی جابه‌جا می‌شود.', hints: [] },
    { id: 'q2', type: 'short-answer', topic: 'رد ماتریس', prompt: 'رد ماتریس $\\begin{pmatrix}1&2\\\\0&3\\end{pmatrix}$ کدام است؟',
      choices: [{ id: 'a', text: '$4$' }, { id: 'b', text: '$3$' }, { id: 'c', text: '$2$' }, { id: 'd', text: '$6$' }], answer: 'a', explanation: 'رد برابر مجموع درایه‌های قطری است: $1+3=4$.', hints: [] },
  ],
}
