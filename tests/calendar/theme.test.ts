import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { FRAME_ART, SLOT_ART } from '../../src/calendar/artwork/registry.ts'
import { bounds, circle, leaf, type Shape } from '../../src/calendar/artwork/shapes.ts'
import { FORMATS, ORIENTATIONS } from '../../src/calendar/layouts/formats.ts'
import { computeLayout } from '../../src/calendar/layouts/layout.ts'
import { artworkOf, THEMES, themeOf } from '../../src/calendar/themes/theme.ts'

const LAYOUTS = FORMATS.flatMap((f) =>
  ORIENTATIONS.map((o) => ({
    name: `${f.id} ${o}`,
    layout: computeLayout({ format: f.id, orientation: o, month: { year: 2026, month: 8 }, announcement: '花'.repeat(80), measure: (t, s) => t.length * s }),
  })),
)

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const wellFormed = (s: Shape) => /^[MLQCZ\d .-]+$/.test(s.d) && (s.fill !== undefined || s.stroke !== undefined)

test('four themes with distinct names, artwork and backgrounds: forty combinations', () => {
  assert.deepEqual(
    THEMES.map((t) => t.name),
    ['花草植物', '可愛插畫', '風景', '簡約優雅'],
  )
  assert.equal(THEMES.length * LAYOUTS.length, 40)
  assert.equal(new Set(THEMES.map((t) => t.background)).size, 4)
  assert.equal(new Set(THEMES.flatMap((t) => Object.values(t.artwork))).size, 12)
})

test('artwork paths stay on their 100 × 100 square', () => {
  for (const [id, art] of Object.entries(SLOT_ART)) {
    assert.ok(art.shapes.length > 0, id)
    for (const s of art.shapes) {
      assert.ok(wellFormed(s), `${id}: ${s.d}`)
      const b = bounds(s)
      assert.ok(b.x >= 0 && b.y >= 0 && b.x2 <= 100 && b.y2 <= 100, `${id} leaves its square: ${JSON.stringify(b)}`)
    }
  }
})

test('path helpers report their extent', () => {
  assert.deepEqual(bounds(circle(10, 20, 5, { fill: 'ink' })), { x: 5, y: 15, x2: 15, y2: 25 })
  const b = bounds(leaf([0, 0], [10, 0], 4, { fill: 'ink' }))
  assert.deepEqual([b.x, b.y, b.x2, b.y2], [0, -4, 10, 4])
})

for (const theme of THEMES) {
  describe(theme.name, () => {
    test('text stays readable on every surface it sits on', () => {
      const surfaces = [theme.background, theme.cell.fill, theme.full.fill, theme.closed.fill, theme.closed.stripe, theme.panel.fill]
      for (const surface of surfaces) assert.ok(contrast(theme.text, surface) >= 4.5, `text on ${surface}: ${contrast(theme.text, surface).toFixed(2)}`)
      assert.ok(contrast(theme.secondary, theme.background) >= 4.5, `secondary: ${contrast(theme.secondary, theme.background).toFixed(2)}`)
      // 額滿 is marked by a solid outline that stands out from the page, besides its word.
      assert.ok(contrast(theme.full.stroke, theme.background) >= 3)
    })

    test('the margin frame paints only outside the safe area, in all ten layouts', () => {
      for (const { name, layout } of LAYOUTS) {
        const shapes = FRAME_ART[theme.artwork.frame].draw(layout)
        assert.ok(shapes.length > 0, name)
        const { safe } = layout
        for (const s of shapes) {
          assert.ok(wellFormed(s), `${name}: ${s.d}`)
          const b = bounds(s)
          assert.ok(b.x >= -0.01 && b.y >= -0.01 && b.x2 <= layout.width + 0.01 && b.y2 <= layout.height + 0.01, `${name}: frame leaves the canvas ${JSON.stringify(b)}`)
          const covers = b.x < safe.x + safe.w - 0.01 && b.x2 > safe.x + 0.01 && b.y < safe.y + safe.h - 0.01 && b.y2 > safe.y + 0.01
          assert.ok(!covers, `${name}: frame enters the safe area ${JSON.stringify(b)}`)
        }
      }
    })

    test('names artwork for every decoration area the layouts offer', () => {
      for (const { layout } of LAYOUTS) for (const d of layout.decorations) assert.ok(SLOT_ART[theme.artwork[d.slot]])
    })
  })
}

describe('artwork choices', () => {
  test('come from the theme unless the month names known artwork', () => {
    assert.deepEqual(artworkOf({ theme: 'cute', artwork: {} }), themeOf('cute').artwork)
    assert.deepEqual(artworkOf({ theme: 'cute', artwork: { end: 'mountains', frame: 'rules' } }), { start: 'teacup', end: 'mountains', frame: 'rules' })
    assert.deepEqual(artworkOf({ theme: 'cute', artwork: { start: 'gone', frame: 'toString' } }), themeOf('cute').artwork)
  })
})
