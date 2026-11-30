import { lectureMode, type Lecture } from './lecture'

const classroom = [
  { id: 'mina', en: ['Mina', 'Thinks in diagrams', 'Wants a picture of the update'], fa: ['مینا', 'با شکل فکر می‌کند', 'دنبال تصویری از به‌روزرسانی است'] },
  { id: 'reza', en: ['Reza', 'Checks the big picture', 'Wonders what stability guarantees'], fa: ['رضا', 'اول تصویر کلی را می‌بیند', 'می‌خواهد بداند پایداری چه چیزی را تضمین می‌کند'] },
  { id: 'sara', en: ['Sara', 'Tests claims with numbers', 'Ready to try a small example'], fa: ['سارا', 'ادعاها را با عدد امتحان می‌کند', 'آماده است یک مثال کوچک را امتحان کند'] },
  { id: 'arman', en: ['Arman', 'Looks for counterexamples', 'Wants to stress-test the claim'], fa: ['آرمان', 'دنبال مثال نقض می‌گردد', 'می‌خواهد ادعا را امتحان کند'] },
  { id: 'niloofar', en: ['Niloofar', 'Tracks hypotheses carefully', 'Watching for a missing assumption'], fa: ['نیلوفر', 'فرض‌ها را دقیق دنبال می‌کند', 'دنبال فرضی است که شاید جا افتاده باشد'] },
  { id: 'kian', en: ['Kian', 'Prefers a proof on paper', 'Waiting for a clean argument'], fa: ['کیان', 'استدلال روی کاغذ را ترجیح می‌دهد', 'منتظر یک استدلال روشن است'] },
  { id: 'leila', en: ['Leila', 'Connects ideas to controls', 'Thinking about a real output signal'], fa: ['لیلا', 'مفهوم را به مهندسی کنترل ربط می‌دهد', 'به یک سیگنال خروجی واقعی فکر می‌کند'] },
  { id: 'navid', en: ['Navid', 'Starts with physical intuition', 'Picturing how two states interact'], fa: ['نوید', 'از شهود فیزیکی شروع می‌کند', 'تعامل دو متغیر حالت را تصور می‌کند'] },
  { id: 'yasmin', en: ['Yasmin', 'Notices ambiguous wording', 'Checking what “every state” covers'], fa: ['یاسمین', 'ابهام واژه‌ها را زود می‌بیند', 'دقت می‌کند «هر حالت» دقیقاً یعنی چه'] },
  { id: 'omid', en: ['Omid', 'Makes quick predictions', 'Has a hunch and is willing to test it'], fa: ['امید', 'زود حدس می‌زند', 'حدسی دارد و حاضر است آن را امتحان کند'] },
  { id: 'parisa', en: ['Parisa', 'Thinks like a lab engineer', 'Wants a test she could run'], fa: ['پریسا', 'مثل مهندس آزمایشگاه فکر می‌کند', 'دنبال آزمایشی است که بشود اجرا کرد'] },
  { id: 'darya', en: ['Darya', 'Quietly checks edge cases', 'Listening before weighing in'], fa: ['دریا', 'بی‌صدا حالت‌های مرزی را بررسی می‌کند', 'اول گوش می‌دهد و بعد نظر می‌دهد'] },
]

function demoClassmates(language: 'en' | 'fa') {
  return classroom.map(({ id, [language]: [name, personality, stance] }) => ({ id, name, personality, stance }))
}

export const demoLecture: Lecture = {
  mode: lectureMode,
  title: 'When two equal modes behave differently',
  language: 'en-US',
  classmates: demoClassmates('en'),
  pages: [
    {
      title: 'The duplicate eigenvalue',
      beats: [
        { kind: 'teach', lines: [
          { text: 'Two state variables each decay by half per time step when you look at their diagonal coefficients.' },
          { text: 'Now let the second variable feed into the first.' },
          { text: '$$\nA=\\begin{pmatrix}1/2 & 1\\\\ 0 & 1/2\\end{pmatrix}\n$$', speech: 'The state update has one half on each diagonal, one above the diagonal, and zero below.' },
        ] },
        { kind: 'discussion', contributions: [
          { speaker: 'mina', stance: 'Expects the coordinates to behave alike', lines: [
            { text: 'I thought a repeated eigenvalue meant both coordinates behave alike.' },
            { text: 'What is that extra one in the matrix actually doing?' },
          ] },
          { speaker: 'arman', stance: 'Wants to try a lopsided input', lines: [
            { text: 'Mina, I would test it with one coordinate at zero and the other at one.' },
          ] },
          { speaker: 'teacher', lines: [
            { text: 'Keep Arman’s idea in mind, and read the first row as your update rule.' },
            { text: 'Before anyone works it out at the board, I want your prediction.' },
          ] },
        ] },
        { kind: 'choice', timing: { difficulty: 'quick' }, lines: [
          { text: 'Both eigenvalues are one half, so surely the first variable will just halve at every step.' },
          { text: 'Would you sign off on that prediction for every starting state?' },
        ], options: [
          { text: 'Yes. Both modes have the same decay factor.', feedback: [
            { text: 'The eigenvalues are equal. Let’s test the claim about the first coordinate with Arman’s starting state.' },
          ], reactions: [{ speaker: 'sara', stance: 'Convinced by a one-step calculation', lines: [
            { text: 'I put in zero and one. The first coordinate went from zero to one, so the original claim fails on that input.' },
          ] }], followUp: {
            lines: [{ text: 'Sara found a counterexample. Can you revise the claim and say exactly when the first coordinate halves in one step?' }],
            hints: [
              { text: 'Write the first coordinate after one step as half the old first coordinate plus the old second coordinate.' },
              { text: 'For the result to be exactly half, the extra term must vanish.' },
            ],
            options: [
              { text: 'It halves exactly when the second coordinate starts at zero.', feedback: [{ text: 'Right. Then the coupling term vanishes. Equal eigenvalues alone impose no such restriction on the starting state.' }] },
              { text: 'It halves exactly when the first coordinate starts at zero.', feedback: [{ text: 'Zeroing the first coordinate still leaves the second coordinate as an input. The second coordinate has to be zero for the result to be exactly half the first.' }] },
              { text: 'It still halves for every input because both eigenvalues are one half.', feedback: [{ text: 'Sara’s calculation rules that out. The first row shows that the second coordinate must start at zero.' }] },
            ],
          } },
          { text: 'No. The second variable can feed into the first.', feedback: [
            { text: 'Exactly. The first variable halves its old value and also receives the old value of the second.' },
            { text: 'Starting at the second basis vector makes the coupling visible in just one step.' },
          ], reactions: [{ speaker: 'sara', stance: 'Verified the coupling with numbers', lines: [
            { text: 'I checked your reasoning with zero and one, and the first coordinate really jumps to one.' },
          ] }], followUp: {
            lines: [{ text: 'Suppose a second controller removes the off-diagonal coupling but keeps both diagonal entries at one half. What would a sensor on the first coordinate see after one step from the state zero, one?' }],
            hints: [{ text: 'The uncoupled controller updates each coordinate using only its own old value.' }],
            options: [
              { text: 'The original sensor reads 1, and the uncoupled sensor reads 0.', feedback: [{ text: 'Yes. The eigenvalues agree, yet the measured first coordinate differs because only the original controller couples the states.' }] },
              { text: 'Both sensors read 1 because the controllers have the same eigenvalues.', feedback: [{ text: 'The original reads one because of the off-diagonal term. With that term removed, the uncoupled first coordinate stays at zero.' }] },
            ],
          } },
        ] },
        { kind: 'teach', lines: [
          { text: 'In a coupled controller, this is why a list of stable poles alone can miss a large transient in a particular output.' },
          { text: 'The poles tell you about eventual decay here, while the coupling and your starting state shape what happens before then.' },
        ] },
        { kind: 'discussion', contributions: [
          { speaker: 'reza', stance: 'Unsure how growth and stability coexist', lines: [
            { text: 'I get that one step, but how can the system be stable if a component grows?' },
          ] },
          { speaker: 'leila', stance: 'Separates the transient from eventual decay', lines: [
            { text: 'Reza, a motor can overshoot before settling, so I would check the size of that first peak separately.' },
          ] },
          { speaker: 'navid', stance: 'Pictures one state feeding the other', lines: [
            { text: 'I picture the second state giving the first a shove before their motion dies down.' },
          ] },
          { speaker: 'teacher', lines: [
            { text: 'That picture captures the coupling, and Leila’s distinction is the one we need here.' },
            { text: 'The state tends to zero over many steps, even when a component briefly grows.' },
          ] },
        ] },
      ],
    },
    {
      title: 'A claim worth defending',
      beats: [
        { kind: 'discussion', contributions: [
          { speaker: 'niloofar', stance: 'Checking what happens with a full eigenbasis', lines: [
            { text: 'Would having two independent eigenvectors change our conclusion?' },
          ] },
          { speaker: 'yasmin', stance: 'Wants a guarantee for every input', lines: [
            { text: 'Do we get the same result for a mixture of those vectors, or only for the two vectors themselves?' },
          ] },
          { speaker: 'omid', stance: 'Hesitant after the first prediction', lines: [
            { text: 'I answered too quickly last time, so I want to see what the new assumption buys us.' },
          ] },
        ] },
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
        { kind: 'discussion', contributions: [
          { speaker: 'kian', stance: 'Uses linearity to extend from a basis', lines: [
            { text: 'An arbitrary state is a linear combination of the basis vectors, so both coefficients get multiplied by one half.' },
          ] },
          { speaker: 'mina', stance: 'Revised her claim to require an eigenbasis', lines: [
            { text: 'I see what I missed before: equal eigenvalues are enough here because we now have enough eigenvectors.' },
          ] },
          { speaker: 'parisa', stance: 'Wants to certify the update experimentally', lines: [
            { text: 'In the lab I can feed two signals into the controller, but I cannot ask it for eigenvectors.' },
          ] },
          { speaker: 'darya', stance: 'Checks whether the test inputs are independent', lines: [
            { text: 'Then I would first check that your signals point in different directions, because doubling one repeats the same test.' },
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
    {
      title: 'Test a three-axis controller',
      beats: [
        { kind: 'choice', masteryAnswer: 2, lines: [
          { text: 'A linear controller has three input dimensions.' },
          { text: 'A technician finds that it halves three test inputs, but the second input is a multiple of the first.' },
          { text: 'Is that enough to certify that it halves every input?' },
        ], options: [
          { text: 'Yes. Three successful tests suffice in three dimensions.', feedback: [{ text: 'The tests span at most two dimensions because two inputs are dependent. The controller could act differently in an untested direction.' }] },
          { text: 'No. Those tests certify halving only on the span of the tested inputs.', feedback: [{ text: 'Correct. Linearity extends the result to the tested span, and these three inputs do not span all three dimensions.' }] },
          { text: 'No. The result can only be certified for those three exact test inputs.', feedback: [{ text: 'Linearity also certifies halving for every combination of the tested inputs. What is missing is a test in a direction outside their span.' }] },
        ] },
      ],
    },
  ],
}

export const demoLectureFarsi: Lecture = {
  mode: lectureMode,
  title: 'وقتی مقدارهای ویژه یکسان‌اند',
  language: 'fa-IR',
  classmates: demoClassmates('fa'),
  pages: [{
    title: 'آیا هر مؤلفه نصف می‌شود؟',
    beats: [
      { kind: 'teach', lines: [
        { text: 'فرض کنید دو متغیر حالت داریم و در هر گام، نیمی از مقدار قبلی هر متغیر باقی می‌ماند.' },
        { text: 'حالا در همان گام، مقدار قبلی متغیر دوم را هم به متغیر اول اضافه می‌کنیم.' },
      ] },
      { kind: 'discussion', contributions: [
        { speaker: 'mina', stance: 'انتظار دارد دو مؤلفه یک جور تغییر کنند', lines: [
          { text: 'فکر می‌کردم وقتی مقدارهای ویژه برابرند، هر دو مؤلفه باید یک جور تغییر کنند.' },
          { text: 'پس اضافه کردن متغیر دوم دقیقاً چه فرقی ایجاد می‌کند؟' },
        ] },
        { speaker: 'arman', stance: 'می‌خواهد از حالت صفر و یک شروع کند', lines: [
          { text: 'مینا، من یک بار با مؤلفهٔ اول صفر و مؤلفهٔ دوم یک امتحانش می‌کنم.' },
        ] },
        { speaker: 'teacher', lines: [
          { text: 'ایدهٔ آرمان را نگه دارید و قبل از حساب کردن، پیش‌بینی‌تان را بگویید.' },
        ] },
      ] },
      { kind: 'choice', timing: { difficulty: 'quick' }, lines: [
        { text: 'هر دو مقدار ویژه یک‌دوم‌اند؛ پس متغیر اول همیشه در هر گام نصف می‌شود.' },
        { text: 'حاضرید این پیش‌بینی را برای هر حالت اولیه تأیید کنید؟' },
      ], options: [
        { text: 'بله، چون هر دو مقدار ویژه یک‌دوم‌اند.', feedback: [
          { text: 'یک حالت اولیه را امتحان کنیم: متغیر اول صفر است و متغیر دوم یک.' },
          { text: 'بعد از یک گام، متغیر اول به یک می‌رسد؛ پس نصف نشده است.' },
        ], reactions: [{ speaker: 'sara', stance: 'مثال یک‌گامی قانعش کرد', lines: [
          { text: 'من هم اول همین حدس را زدم، ولی با نوشتن سطر اول دیدم جمله‌ای را جا انداخته بودم.' },
        ] }], followUp: {
          lines: [{ text: 'مثال نقض را دیدیم. حالا بگو مؤلفهٔ اول دقیقاً چه زمانی در یک گام نصف می‌شود؟' }],
          hints: [{ text: 'مقدار جدید مؤلفهٔ اول برابر است با نصف مقدار قبلی خودش به‌علاوهٔ مقدار قبلی مؤلفهٔ دوم.' }],
          options: [
            { text: 'وقتی مقدار اولیهٔ مؤلفهٔ دوم صفر باشد.', feedback: [{ text: 'درست است. آن‌وقت جملهٔ اضافه صفر می‌شود و فقط نصف مقدار قبلی مؤلفهٔ اول می‌ماند.' }] },
            { text: 'وقتی مقدار اولیهٔ مؤلفهٔ اول صفر باشد.', feedback: [{ text: 'صفر بودن مؤلفهٔ اول اثر مؤلفهٔ دوم را حذف نمی‌کند. برای نصف شدن دقیق، مؤلفهٔ دوم باید صفر باشد.' }] },
          ],
        } },
        { text: 'نه، چون متغیر دوم می‌تواند مقدار متغیر اول را تغییر بدهد.', feedback: [
          { text: 'دقیقاً؛ متغیر اول نصف مقدار قبلی خودش را نگه می‌دارد و مقدار قبلی متغیر دوم را هم دریافت می‌کند.' },
          { text: 'اگر از حالت صفر و یک شروع کنیم، متغیر اول در همان گام اول به یک می‌رسد.' },
        ], reactions: [{ speaker: 'sara', stance: 'اثر متغیر دوم را با عدد بررسی کرد', lines: [
          { text: 'با صفر و یک حساب کردم و همان‌طور که گفتی، مؤلفهٔ اول واقعاً به یک رسید.' },
        ] }], followUp: {
          lines: [{ text: 'اگر اتصال متغیر دوم به اول را حذف کنیم ولی ضریب‌های روی قطر را نگه داریم، با همان حالت اولیهٔ صفر و یک، حسگر مؤلفهٔ اول چه عددی نشان می‌دهد؟' }],
          hints: [{ text: 'بعد از حذف اتصال، حسگر فقط اثر مقدار قبلی مؤلفهٔ اول را می‌بیند.' }],
          options: [
            { text: 'یک، چون مقدارهای ویژه عوض نشده‌اند.', feedback: [{ text: 'مقدارهای ویژه همان‌اند، اما جمله‌ای که از متغیر دوم می‌آمد حذف شده و مؤلفهٔ اول صفر می‌ماند.' }] },
            { text: 'صفر، چون دیگر ورودی از مؤلفهٔ دوم نمی‌گیرد.', feedback: [{ text: 'درست است. با همان مقدارهای ویژه، خروجی یک‌گامی می‌تواند عوض شود.' }] },
          ],
        } },
      ] },
      { kind: 'teach', lines: [
        { text: 'در طراحی کنترل‌کننده، قطب‌های پایدار خبر از کاهش نهایی می‌دهند؛ با این حال، یک خروجی ممکن است پیش از کاهش، موقتاً بزرگ‌تر شود.' },
      ] },
      { kind: 'discussion', contributions: [
        { speaker: 'reza', stance: 'هنوز رشد موقت و پایداری را با هم جور نمی‌بیند', lines: [
          { text: 'اگر یکی از مؤلفه‌ها بزرگ‌تر شود، چطور هنوز می‌گوییم سیستم پایدار است؟' },
        ] },
        { speaker: 'leila', stance: 'قلهٔ گذرا را جدا از رفتار نهایی بررسی می‌کند', lines: [
          { text: 'رضا، یک موتور هم ممکن است قبل از آرام گرفتن از مقدار هدف رد شود.' },
        ] },
        { speaker: 'navid', stance: 'اثر متغیر دوم را مثل یک هل دادن می‌بیند', lines: [
          { text: 'پس من این‌طور تصور می‌کنم که متغیر دوم اولی را موقتاً هل می‌دهد، ولی در نهایت هر دو به صفر می‌رسند.' },
        ] },
        { speaker: 'teacher', lines: [
          { text: 'دقیقاً، پایداری دربارهٔ رفتار در بلندمدت است و تضمین نمی‌کند که هر مؤلفه در هر گام کوچک‌تر شود.' },
        ] },
      ] },
      { kind: 'discussion', contributions: [
        { speaker: 'niloofar', stance: 'می‌خواهد اثر داشتن یک پایه از بردارهای ویژه را بسنجد', lines: [
          { text: 'اگر دو بردار ویژهٔ مستقل داشته باشیم، آن وقت نتیجه فرق می‌کند؟' },
        ] },
        { speaker: 'yasmin', stance: 'دنبال نتیجه‌ای برای ترکیب بردارهاست', lines: [
          { text: 'سؤال نیلوفر را این‌طوری می‌پرسم: برای ترکیب این دو بردار هم همان نتیجه را می‌گیریم؟' },
        ] },
        { speaker: 'omid', stance: 'می‌خواهد این بار فرض تازه را بررسی کند', lines: [
          { text: 'دفعهٔ قبل عجله کردم، این بار اول می‌خواهم ببینم استقلال چه کمکی می‌کند.' },
        ] },
        { speaker: 'kian', stance: 'با خطی بودن از پایه به همهٔ حالت‌ها می‌رسد', lines: [
          { text: 'اگر این دو بردار پایه بسازند و هر دو نصف شوند، هر ترکیب خطی آن‌ها هم نصف می‌شود.' },
        ] },
        { speaker: 'mina', stance: 'حالا می‌داند که فرضِ پایه لازم است', lines: [
          { text: 'حالا فهمیدم دفعهٔ قبل چرا اشتباه کردم: فقط برابر بودن مقدارهای ویژه را می‌دانستیم.' },
        ] },
      ] },
      { kind: 'discussion', contributions: [
        { speaker: 'parisa', stance: 'دنبال روشی برای آزمون مستقیم کنترل‌کننده است', lines: [
          { text: 'در آزمایشگاه شاید بردار ویژه را ندانم، ولی می‌توانم دو ورودی آزمایشی بدهم.' },
        ] },
        { speaker: 'darya', stance: 'می‌خواهد ورودی‌های آزمایشی مستقل باشند', lines: [
          { text: 'پریسا، اگر ورودی دوم فقط دو برابر اولی باشد، عملاً همان جهت را دوباره امتحان کرده‌ای.' },
        ] },
      ] },
      { kind: 'reflect', timing: { difficulty: 'hard' }, lines: [
        { text: 'اگر دو ورودی مستقل در یک گام نصف شوند، با چه فرضی می‌توانی این نتیجه را برای هر ورودی تضمین کنی؟' },
      ], reveal: [
        { text: 'به‌روزرسانی باید روی فضای حالت دوبعدی خطی باشد.' },
        { text: 'آن دو ورودی یک پایه می‌سازند، پس نتیجه به هر ترکیب خطی آن‌ها تعمیم پیدا می‌کند.' },
      ] },
    ],
  }, {
    title: 'آزمون یک کنترل‌کنندهٔ سه‌بعدی',
    beats: [
      { kind: 'choice', masteryAnswer: 2, lines: [
        { text: 'یک کنترل‌کنندهٔ خطی سه‌بعدی سه ورودی آزمایشی را نصف می‌کند، اما ورودی دوم مضربی از ورودی اول است.' },
        { text: 'آیا این آزمایش‌ها کافی هستند تا نصف شدن هر ورودی را تضمین کنیم؟' },
      ], options: [
        { text: 'بله، چون در فضای سه‌بعدی سه آزمایش موفق داریم.', feedback: [{ text: 'دو ورودی وابسته‌اند، پس سه آزمایش تمام جهت‌های فضای سه‌بعدی را پوشش نمی‌دهند.' }] },
        { text: 'نه، نتیجه فقط برای ترکیب‌های خطی ورودی‌های آزمایش‌شده تضمین شده است.', feedback: [{ text: 'درست است. خطی بودن نتیجه را به فضای ساخته‌شده از ورودی‌های آزمایش‌شده تعمیم می‌دهد و آن‌ها اینجا پایه نیستند.' }] },
        { text: 'نه، نتیجه فقط برای همان سه ورودی مشخص معتبر است.', feedback: [{ text: 'خطی بودن نتیجه را برای همهٔ ترکیب‌های خطی آن سه ورودی هم تضمین می‌کند، اما جهت‌های بیرون از آن فضا آزمایش نشده‌اند.' }] },
      ] },
    ],
  }],
}
