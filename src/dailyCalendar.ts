const persianDay = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', { day: 'numeric', timeZone: 'UTC' })

export const fromDay = (day: string) => new Date(day + 'T12:00:00Z')
export const toDay = (date: Date) => date.toISOString().slice(0, 10)

export function addDays(date: Date, count: number) {
  const result = new Date(date)
  result.setUTCDate(result.getUTCDate() + count)
  return result
}

function monthStart(date: Date, persian: boolean) {
  const day = persian ? Number(persianDay.format(date)) : date.getUTCDate()
  return addDays(date, 1 - day)
}

export function calendarMonth(day: string, persian: boolean) {
  const first = monthStart(fromDay(day), persian)
  const next = monthStart(addDays(first, 32), persian)
  const previous = monthStart(addDays(first, -1), persian)
  const length = Math.round((next.getTime() - first.getTime()) / 86_400_000)
  const weekStart = persian ? 6 : 1
  const offset = (first.getUTCDay() - weekStart + 7) % 7
  return { first, next, previous, length, offset }
}
