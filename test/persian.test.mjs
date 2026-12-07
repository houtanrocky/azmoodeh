import assert from 'node:assert/strict'
import test from 'node:test'
import { asciiDigits, searchableText } from '../src/persian.ts'
import { addDays, calendarMonth, toDay } from '../src/dailyCalendar.ts'

test('accepts Persian, Arabic, and Latin digits in the same field', () => {
  assert.equal(asciiDigits('۱٢3۴۵٦۷۸٩۰'), '1234567890')
})

test('finds equivalent Persian spellings without changing stored content', () => {
  assert.equal(searchableText('ماتريس‌هاي ۲×۲'), searchableText('ماتریس های 2×2'))
  assert.equal(searchableText('بازگشتِ يك‌طرفه'), searchableText('بازگشت یک طرفه'))
  assert.notEqual(searchableText('ماتریس ۲×۲'), searchableText('ماتریس ۳×۳'))
})

test('Nowruz starts a new Persian month while saved dates stay ISO', () => {
  const esfand = calendarMonth('2025-03-20', true)
  assert.equal(toDay(esfand.first), '2025-02-19')
  assert.equal(esfand.length, 30)
  assert.equal(toDay(esfand.next), '2025-03-21')
  const farvardin = calendarMonth('2025-03-21', true)
  assert.equal(toDay(farvardin.previous), toDay(esfand.first))
  assert.equal(toDay(addDays(farvardin.first, 30)), '2025-04-20')
  assert.equal(farvardin.length, 31)
  assert.equal(farvardin.offset, 6)
})

test('the English calendar still uses Gregorian months starting on Monday', () => {
  const february = calendarMonth('2026-02-28', false)
  assert.equal(toDay(february.first), '2026-02-01')
  assert.equal(toDay(february.next), '2026-03-01')
  assert.equal(february.length, 28)
  assert.equal(february.offset, 6)
})
