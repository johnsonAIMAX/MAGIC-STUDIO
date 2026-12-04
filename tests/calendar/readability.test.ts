import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import type { Status } from '../../src/calendar/model.ts'
import { contrast, GRID_COLORS, gridPlate, MIN_CONTRAST, mix, posterBackgrounds, textWarnings, worstContrast, type AppTheme } from '../../src/calendar/render/contrast.ts'
import { THEMES } from '../../src/calendar/themes/theme.ts'

const STATUSES: Status[] = ['open', 'full', 'closed']
const APP: AppTheme[] = ['light', 'dark']
const css = (path: string) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8')

describe('contrast', () => {
  test('follows the WCAG ratio', () => {
    assert.ok(Math.abs(contrast('#000000', '#ffffff') - 21) < 1e-9)
    assert.equal(contrast('#777777', '#777777'), 1)
    assert.equal(mix('#000000', 0.5, '#ffffff'), '#808080')
    assert.ok(worstContrast('#000000', 0.2, ['#ffffff']) < worstContrast('#000000', 1, ['#ffffff']))
  })

  test('the grid colours are those of the app’s stylesheets', () => {
    const tokens = css('styles/tokens.css')
    const themes = css('styles/themes.css')
    for (const theme of APP) {
      const block = themes.slice(themes.indexOf(`[data-theme="${theme}"] {`))
      const value = (name: string) => {
        const palette = new RegExp(`${name}:\\s*var\\((--[\\w-]+)\\)`).exec(block)![1]
        return new RegExp(`${palette}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokens)![1].toLowerCase()
      }
      const colors = GRID_COLORS[theme]
      assert.equal(colors.text, value('--color-text'))
      assert.deepEqual(colors.backgrounds.open, [value('--color-surface')])
      assert.deepEqual(colors.backgrounds.full, [mix(value('--color-accent-soft'), 0.34, value('--color-surface'))])
      assert.deepEqual(colors.backgrounds.closed, [value('--color-surface-sunken'), mix(value('--color-text'), 0.09, value('--color-surface-sunken'))])
    }
    const page = css('pages/CalendarPage.css')
    assert.match(page, /var\(--color-accent-soft\) 34%, var\(--color-surface\)/)
    assert.match(page, /var\(--color-text\) 9%, var\(--color-surface-sunken\)/)
  })
})

describe('default text colour', () => {
  test('is readable on every poster theme and status', () => {
    for (const theme of THEMES) {
      for (const status of STATUSES) {
        assert.ok(worstContrast(theme.text, 1, posterBackgrounds(theme, status)) >= MIN_CONTRAST, `${theme.id} ${status}`)
      }
      assert.deepEqual(textWarnings(null, 1, theme, STATUSES), [])
    }
  })

  test('follows the app theme in the month grid', () => {
    for (const theme of APP) {
      for (const status of STATUSES) assert.ok(worstContrast(GRID_COLORS[theme].text, 1, GRID_COLORS[theme].backgrounds[status]) >= MIN_CONTRAST, `${theme} ${status}`)
    }
  })
})

describe('warnings for chosen colours', () => {
  const [botanical] = THEMES
  const where = (color: string | null, opacity = 1) => textWarnings(color, opacity, botanical, ['open']).map((w) => w.where)

  test('a pale colour fails on light backgrounds, a dark one on the dark app theme', () => {
    assert.deepEqual(where('#ffffff'), ['poster', 'light'])
    assert.deepEqual(where('#000000'), ['dark'])
  })

  test('faint text is warned about too', () => {
    assert.deepEqual(where(null, 0.3), ['poster', 'light', 'dark'])
  })

  test('the status behind the text counts', () => {
    const grey = '#6e5a64'
    assert.deepEqual(textWarnings(grey, 1, botanical, ['open']).filter((w) => w.where === 'poster'), [])
    assert.equal(textWarnings(grey, 1, botanical, ['open', 'closed']).filter((w) => w.where === 'poster').length, 1)
  })

  test('the screen backing contrasts with the chosen colour and appears only where needed', () => {
    for (const color of ['#000000', '#ffffff', '#80616f', '#ffee00']) {
      for (const theme of APP) {
        for (const status of STATUSES) {
          const plate = gridPlate(color, theme, status)
          if (plate) assert.ok(contrast(color, plate) >= MIN_CONTRAST, `${color} on ${plate}`)
          else assert.ok(worstContrast(color, 1, GRID_COLORS[theme].backgrounds[status]) >= MIN_CONTRAST)
        }
      }
    }
    assert.equal(gridPlate('#000000', 'light', 'open'), null)
    assert.equal(gridPlate('#000000', 'dark', 'open'), '#ffffff')
  })
})
