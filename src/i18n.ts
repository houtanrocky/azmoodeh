import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { fa } from './translations-fa'

export type AppLanguage = 'en' | 'fa'
const language: AppLanguage = (() => {
  try { return localStorage.getItem('stillroom.language') === 'en' ? 'en' : 'fa' } catch { return 'fa' }
})()

void i18n.use(initReactI18next).init({
  resources: { en: { translation: {} }, fa: { translation: fa } },
  lng: language, fallbackLng: 'en', keySeparator: false, interpolation: { escapeValue: false },
})

export const isFarsi = () => i18n.resolvedLanguage === 'fa' || i18n.language === 'fa'
const persianNumber = new Intl.NumberFormat('fa-IR', { useGrouping: false })
export const displayNumber = (value: number) => isFarsi() ? persianNumber.format(value) : String(value)
export const displayDate = (timestamp: number) => new Date(timestamp).toLocaleDateString(isFarsi() ? 'fa-IR' : 'en')
export const tr = (key: string, values: Record<string, string> = {}) => {
  if (isFarsi()) {
    const syntax = /^The JSON has a syntax error(?: near line (\d+), column (\d+))?\./.exec(key)
    if (syntax) {
      const location = syntax[1] ? ` در نزدیکی خط ${displayNumber(Number(syntax[1]))}، ستون ${displayNumber(Number(syntax[2]))}` : ''
      return `ساختار JSON${location} خطا دارد. پاسخ را با دکمهٔ کپی دوباره کپی کنید یا فایل JSON را بارگذاری کنید.`
    }
    const daily = /^The JSON must be for (.+) on (.+)\. Check the selected subject and date\.$/.exec(key)
    if (daily) return `درس «${daily[1]}» و تاریخ ${daily[2]} باید با JSON یکسان باشند. درس و تاریخ انتخاب‌شده را بررسی کنید.`
    const hint = /^Question (\d+), hint (\d+) needs a label, text, and non-negative numeric cost\.$/.exec(key)
    if (hint) return `راهنمایی ${displayNumber(Number(hint[2]))} در پرسش ${displayNumber(Number(hint[1]))} باید عنوان، متن و هزینهٔ عددی نامنفی داشته باشد.`
    const retry = /^Speech service disconnected\. Reconnecting \((\d+) of 3\)\.\.\.$/.exec(key)
    if (retry) return `سرویس گفتار قطع شد. تلاش برای اتصال دوباره (${retry[1]} از ۳)...`
    const speechError = /^Speech recognition stopped: (.+)\. Check microphone permissions and language, or type your explanation\.$/.exec(key)
    if (speechError) return `تشخیص گفتار متوقف شد (${speechError[1]}). مجوز میکروفون و زبان را بررسی کنید یا توضیح خود را تایپ کنید.`
    const question = /^Question (\d+) (.+)$/.exec(key)
    if (question) {
      const details: Record<string, string> = {
        'must be an object.': 'باید یک شیء باشد.', 'needs a prompt.': 'به متن پرسش نیاز دارد.',
        'needs a string id.': 'به شناسه متنی نیاز دارد.', 'has duplicate choice ids.': 'شناسه گزینه تکراری دارد.',
        'needs at least two choices.': 'به دست‌کم دو گزینه نیاز دارد.', 'answer must match one choice id.': 'پاسخ باید با شناسه یکی از گزینه‌ها یکسان باشد.',
        'needs an explanation string.': 'به توضیح متنی نیاز دارد.', 'needs an expectedAnswer for its written response.': 'به expectedAnswer برای پاسخ نوشتاری نیاز دارد.',
        'needs a grading rubric.': 'به معیار ارزیابی نیاز دارد.', 'explanation must be a string.': 'توضیح باید متن باشد.',
        'points must be a non-negative number.': 'امتیاز باید عددی نامنفی باشد.',
        'is written-response type and should not include choices.': 'پاسخ نوشتاری دارد و نباید گزینه داشته باشد.',
        'sourceReferences must be an array of non-empty strings.': 'باید در sourceReferences فهرستی از ارجاع‌های متنی غیرخالی داشته باشد.',
      }
      if (details[question[2]]) return `پرسش ${displayNumber(Number(question[1]))} ${details[question[2]]}`
    }
    const point = /^Assessment point (.+) status must be correct, incorrect, or missing\.$/.exec(key)
    if (point) return `وضعیت نکته ${point[1]} باید correct، incorrect یا missing باشد.`
    const emptyText = /^(Point \d+ (?:ID|title|guidance)|Assessment point .+ feedback|Title|Language|Session ID) must be non-empty text\.$/.exec(key)
    if (emptyText) {
      const field = emptyText[1].replace(/^Point (\d+)/, 'نکته $1').replace(/^Assessment point (.+) feedback$/, 'بازخورد نکته $1').replace(/ ID$/, ' شناسه').replace(/ title$/, ' عنوان').replace(/ guidance$/, ' توضیح مرجع').replace(/^Title$/, 'عنوان').replace(/^Language$/, 'زبان').replace(/^Session ID$/, 'شناسه جلسه')
      return `${field} باید متن غیرخالی باشد.`
    }
    const questionChoice = /^Question (\d+), choice (\d+) needs a text and non-empty string id\.$/.exec(key)
    if (questionChoice) return `پرسش ${questionChoice[1]}، گزینه ${questionChoice[2]} به متن و شناسه غیرخالی نیاز دارد.`
    const wrongChoice = /^Question (\d+) needs a non-empty choice explanation for (.+)\.$/.exec(key)
    if (wrongChoice) return `پرسش ${wrongChoice[1]} به توضیح غیرخالی برای گزینه ${wrongChoice[2]} نیاز دارد.`
  }
  return String(i18n.t(key, { ...values, defaultValue: key }))
}
export function setLanguage(next: AppLanguage) {
  try { localStorage.setItem('stillroom.language', next) } catch { /* Keep it for this visit. */ }
  void i18n.changeLanguage(next)
}
export default i18n
