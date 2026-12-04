import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { fa } from './translations-fa'

export type AppLanguage = 'en' | 'fa'
const language: AppLanguage = (() => {
  try { return localStorage.getItem('stillroom.language') === 'fa' ? 'fa' : 'en' } catch { return 'en' }
})()

void i18n.use(initReactI18next).init({
  resources: { en: { translation: {} }, fa: { translation: fa } },
  lng: language, fallbackLng: 'en', keySeparator: false, interpolation: { escapeValue: false },
})

export const isFarsi = () => i18n.resolvedLanguage === 'fa' || i18n.language === 'fa'
export const tr = (key: string) => {
  if (isFarsi()) {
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
      }
      if (details[question[2]]) return `پرسش ${question[1]} ${details[question[2]]}`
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
  return String(i18n.t(key, { defaultValue: key }))
}
export function setLanguage(next: AppLanguage) {
  try { localStorage.setItem('stillroom.language', next) } catch { /* Keep it for this visit. */ }
  void i18n.changeLanguage(next)
}
export default i18n
