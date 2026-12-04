import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { canGoBack, canGoForward, msUntilNextDay, parseYear, step, visibleMonth } from '../../src/calendar/picker.ts'

describe('visible month', () => {
  const today = { year: 2026, month: 12, day: 31 }

  test('follows today until the user chooses a month', () => {
    assert.deepEqual(visibleMonth(null, today), { year: 2026, month: 12 })
    assert.deepEqual(visibleMonth(null, { year: 2027, month: 1, day: 1 }), { year: 2027, month: 1 })
  })

  test('a chosen month stays when the day changes', () => {
    assert.deepEqual(visibleMonth({ year: 2028, month: 2 }, today), { year: 2028, month: 2 })
  })
})

describe('stepping months', () => {
  test('crosses years in both directions', () => {
    assert.deepEqual(step({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 })
    assert.deepEqual(step({ year: 2027, month: 1 }, -1), { year: 2026, month: 12 })
  })

  test('stops at the ends of the supported range', () => {
    assert.equal(canGoBack({ year: 1, month: 1 }), false)
    assert.equal(canGoForward({ year: 9999, month: 12 }), false)
    assert.deepEqual(step({ year: 1, month: 1 }, -1), { year: 1, month: 1 })
    assert.deepEqual(step({ year: 9999, month: 12 }, 1), { year: 9999, month: 12 })
  })
})

describe('typed year', () => {
  test('accepts any supported year', () => {
    for (const [raw, year] of [['2027', 2027], [' 1900 ', 1900], ['２１００', 2100], ['1', 1], ['9999', 9999]] as const) {
      assert.deepEqual(parseYear(raw), { ok: true, year }, raw)
    }
  })

  test('explains invalid input in Traditional Chinese', () => {
    assert.deepEqual(parseYear(''), { ok: false, error: '請輸入年份。' })
    for (const raw of ['abc', '20.5', '-3', '1e3']) assert.deepEqual(parseYear(raw), { ok: false, error: '年份只能輸入數字，例如 2027。' }, raw)
    for (const raw of ['0', '10000']) assert.deepEqual(parseYear(raw), { ok: false, error: '年份必須在 1 到 9999 之間。' }, raw)
  })
})

describe('time until the next day', () => {
  test('counts to local midnight', () => {
    assert.equal(msUntilNextDay(new Date(2026, 11, 31, 23, 59, 59, 0)), 1000)
    assert.equal(msUntilNextDay(new Date(2026, 5, 15, 12, 0, 0, 0)), 12 * 3600 * 1000)
  })

  test('is positive exactly at midnight', () => {
    assert.ok(msUntilNextDay(new Date(2027, 0, 1, 0, 0, 0, 0)) > 0)
  })
})
