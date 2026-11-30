import { lectureMode, type Lecture } from './lecture'

export const demoLecture: Lecture = {
  mode: lectureMode,
  title: 'When two equal modes behave differently',
  language: 'en-US',
  pages: [
    {
      title: 'The duplicate eigenvalue',
      beats: [
        { kind: 'teach', lines: [
          { text: 'Two state variables each decay by half per time step when you look at their diagonal coefficients.' },
          { text: 'Now let the second variable feed into the first.' },
          { text: '$$\nA=\\begin{pmatrix}1/2 & 1\\\\ 0 & 1/2\\end{pmatrix}\n$$', speech: 'The state update has one half on each diagonal, one above the diagonal, and zero below.' },
        ] },
        { kind: 'student', name: 'Mina', lines: [
          { text: 'I thought a repeated eigenvalue meant both coordinates behave the same way.' },
          { text: 'What is that extra one in the matrix actually doing?' },
        ], reply: [
          { text: 'Good question. Read the first row as a recipe for updating the first variable.' },
          { text: 'Try the next prediction with that recipe in mind.' },
        ] },
        { kind: 'choice', timing: { difficulty: 'quick' }, lines: [
          { text: 'Both eigenvalues are one half, so surely the first variable will just halve at every step.' },
          { text: 'Would you sign off on that prediction for every starting state?' },
        ], options: [
          { text: 'Yes. Both modes have the same decay factor.', feedback: [
            { text: 'The equal decay factors are real, but the conclusion quietly assumes two independent eigenvectors.' },
            { text: 'Start at the second basis vector: after one update the first variable is one, even though it started at zero.' },
          ] },
          { text: 'No. The second variable can feed into the first.', feedback: [
            { text: 'Exactly. The first variable halves its old value and also receives the old value of the second.' },
            { text: 'Starting at the second basis vector makes the coupling visible in just one step.' },
          ] },
        ] },
        { kind: 'teach', lines: [
          { text: 'In a coupled controller, this is why a list of stable poles alone can miss a large transient in a particular output.' },
          { text: 'The poles tell you about eventual decay here, while the coupling and your starting state shape what happens before then.' },
        ] },
        { kind: 'student', name: 'Reza', lines: [
          { text: 'I get the one-step example, but how can the first state grow if the system is stable?' },
        ], reply: [
          { text: 'Stability here describes where the states end up over many steps.' },
          { text: 'We just showed that one component can grow during a particular step before eventual decay.' },
        ] },
      ],
    },
    {
      title: 'A claim worth defending',
      beats: [
        { kind: 'choice', lines: [
          { text: 'A colleague adds one fact: the two by two update matrix has two independent eigenvectors.' },
          { text: 'Both eigenvalues are still one half, so can we now promise that every state halves each step?' },
        ], options: [
          { text: 'Yes. The matrix acts by the same scalar on a basis.', feedback: [
            { text: 'Right. Write any state as a combination of those two eigenvectors.' },
            { text: 'Linearity scales both coefficients by one half, so the entire state halves.' },
          ] },
          { text: 'No. Hidden coupling could still cause the same transient.', feedback: [
            { text: 'That concern was justified before the new hypothesis.' },
            { text: 'Two independent eigenvectors span the whole space, and multiplying each by the same scalar forces that action in any basis.' },
          ] },
        ] },
        { kind: 'reflect', timing: { difficulty: 'hard' }, lines: [
          { text: 'Suppose you cannot compute any eigenvectors but can check two independent calibration inputs.' },
          { text: 'Both come back exactly halved in one update. Under what assumption does this certify the result for every input?' },
        ], reveal: [
          { text: 'The update must be linear on the two-dimensional state space being tested.' },
          { text: 'The two calibration inputs form a basis, so exact agreement on those inputs extends to every linear combination.' },
          { text: 'A nonlinear controller, or one with an unobserved state variable, would need a different argument.' },
        ] },
      ],
    },
  ],
}

export const demoLectureFarsi: Lecture = {
  mode: lectureMode,
  title: 'وقتی مقدارهای ویژه یکسان‌اند',
  language: 'fa-IR',
  pages: [{
    title: 'آیا هر مؤلفه نصف می‌شود؟',
    beats: [
      { kind: 'teach', lines: [
        { text: 'فرض کنید دو متغیر حالت داریم و در هر گام، نیمی از مقدار قبلی هر متغیر باقی می‌ماند.' },
        { text: 'حالا در همان گام، مقدار قبلی متغیر دوم را هم به متغیر اول اضافه می‌کنیم.' },
      ] },
      { kind: 'student', name: 'مینا', lines: [
        { text: 'فکر می‌کردم وقتی مقدارهای ویژه برابرند، هر دو مؤلفه باید یک جور تغییر کنند.' },
        { text: 'پس اضافه کردن متغیر دوم دقیقاً چه فرقی ایجاد می‌کند؟' },
      ], reply: [
        { text: 'سؤال خوبی است. فعلاً فقط به فرمول به‌روزرسانی متغیر اول نگاه کن.' },
        { text: 'حالا پیش‌بینی بعدی را با همان فرمول بسنج.' },
      ] },
      { kind: 'choice', timing: { difficulty: 'quick' }, lines: [
        { text: 'هر دو مقدار ویژه یک‌دوم‌اند؛ پس متغیر اول همیشه در هر گام نصف می‌شود.' },
        { text: 'حاضرید این پیش‌بینی را برای هر حالت اولیه تأیید کنید؟' },
      ], options: [
        { text: 'بله، چون هر دو مقدار ویژه یک‌دوم‌اند.', feedback: [
          { text: 'یک حالت اولیه را امتحان کنیم: متغیر اول صفر است و متغیر دوم یک.' },
          { text: 'بعد از یک گام، متغیر اول به یک می‌رسد؛ پس نصف نشده است.' },
        ] },
        { text: 'نه، چون متغیر دوم می‌تواند مقدار متغیر اول را تغییر بدهد.', feedback: [
          { text: 'دقیقاً؛ متغیر اول نصف مقدار قبلی خودش را نگه می‌دارد و مقدار قبلی متغیر دوم را هم دریافت می‌کند.' },
          { text: 'اگر از حالت صفر و یک شروع کنیم، متغیر اول در همان گام اول به یک می‌رسد.' },
        ] },
      ] },
      { kind: 'teach', lines: [
        { text: 'در طراحی کنترل‌کننده، قطب‌های پایدار خبر از کاهش نهایی می‌دهند؛ با این حال، یک خروجی ممکن است پیش از کاهش، موقتاً بزرگ‌تر شود.' },
      ] },
    ],
  }],
}
