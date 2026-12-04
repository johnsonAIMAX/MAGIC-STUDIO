import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { inflateSync } from 'node:zlib'
import { formatOf } from '../../src/calendar/layouts/formats.ts'
import { a4Page, compressPixels, placeImage, POINTS_PER_MM, writePdf } from '../../src/calendar/export/pdf.ts'

const A4 = formatOf('a4').sizes
const ORIENTATIONS = ['portrait', 'landscape'] as const

describe('A4 page', () => {
  test('is exactly 210 × 297 mm either way up', () => {
    const p = a4Page('portrait')
    assert.ok(Math.abs(p.width / POINTS_PER_MM - 210) < 1e-9 && Math.abs(p.height / POINTS_PER_MM - 297) < 1e-9)
    assert.deepEqual(a4Page('landscape'), { width: p.height, height: p.width })
    assert.equal(p.width.toFixed(2), '595.28')
    assert.equal(p.height.toFixed(2), '841.89')
  })

  for (const o of ORIENTATIONS) {
    test(`${o}: the 300 dpi poster fills it undistorted and uncropped, keeping 12 mm margins`, () => {
      const page = a4Page(o)
      const image = A4[o]
      const box = placeImage(page, image)
      assert.ok(Math.abs(box.width / box.height - image.width / image.height) < 1e-12, 'stretched')
      assert.ok(box.x >= -1e-9 && box.y >= -1e-9 && box.x + box.width <= page.width + 1e-9 && box.y + box.height <= page.height + 1e-9, 'cropped')
      // The proportions of 2480 × 3508 differ from A4 by a hair: under a tenth of a millimetre per side.
      assert.ok(box.x / POINTS_PER_MM < 0.1 && box.y / POINTS_PER_MM < 0.1)
      const dpi = image.width / (box.width / 72)
      assert.ok(Math.abs(dpi - 300) < 0.2, `dpi ${dpi}`)
      // The layout's 142 px margin on paper.
      assert.ok(((142 / image.width) * box.width) / POINTS_PER_MM >= 12)
    })
  }
})

/** Undoes the "Up" predictor, as a PDF reader does. */
function unfilter(data: Uint8Array, width: number, height: number) {
  const raw = inflateSync(data)
  const rowBytes = width * 3
  assert.equal(raw.length, height * (rowBytes + 1))
  const out = new Uint8Array(height * rowBytes)
  for (let y = 0; y < height; y++) {
    assert.equal(raw[y * (rowBytes + 1)], 2)
    for (let i = 0; i < rowBytes; i++) out[y * rowBytes + i] = raw[y * (rowBytes + 1) + 1 + i] + (y ? out[(y - 1) * rowBytes + i] : 0)
  }
  return out
}

/** Pixels that differ in every direction, with a size that crosses several strips. */
function pixels(width: number, height: number) {
  const rgba = new Uint8Array(width * height * 4)
  for (let i = 0; i < rgba.length; i++) rgba[i] = i % 4 === 3 ? 255 : (i * 31 + (i >> 7)) % 256
  return rgba
}

describe('image data', () => {
  test('survives compression exactly, across strip boundaries', async () => {
    const [w, h] = [7, 300]
    const rgba = pixels(w, h)
    const asked: number[] = []
    const data = await compressPixels(w, h, (top, rows) => {
      asked.push(rows)
      return rgba.subarray(top * w * 4, (top + rows) * w * 4)
    })
    assert.deepEqual(asked, [128, 128, 44])
    assert.deepEqual(unfilter(data, w, h), Uint8Array.from(rgba.filter((_, i) => i % 4 !== 3)))
  })

  test('fails loudly if pixels are missing', async () => {
    await assert.rejects(compressPixels(4, 4, () => new Uint8Array(8)))
  })

  test('passes on a failure to read the canvas', async () => {
    await assert.rejects(
      compressPixels(4, 4, () => {
        throw new RangeError('out of memory')
      }),
      /out of memory/,
    )
  })
})

describe('file structure', () => {
  const build = async (o: 'portrait' | 'landscape') => {
    const rgba = pixels(3, 2)
    const data = await compressPixels(3, 2, () => rgba)
    return writePdf({ page: a4Page(o), image: { width: 3, height: 2, data }, background: [1, 0.5, 0], title: '2026 年 8 月營業月曆' })
  }

  for (const o of ORIENTATIONS) {
    test(`${o}: one A4 page with a correct cross-reference table`, async () => {
      const bytes = await build(o)
      const text = Buffer.from(bytes).toString('latin1')
      assert.ok(text.startsWith('%PDF-1.7\n') && text.endsWith('%%EOF\n'))
      assert.ok(text.includes(o === 'portrait' ? '/MediaBox [0 0 595.2756 841.8898]' : '/MediaBox [0 0 841.8898 595.2756]'))
      assert.equal(text.match(/\/Type \/Page\b(?!s)/g)!.length, 1)
      assert.ok(text.includes('/PrintScaling /None'))
      assert.ok(text.includes('1 0.5 0 rg'))

      const start = Number(text.match(/startxref\n(\d+)\n/)![1])
      assert.ok(text.startsWith('xref\n0 7\n', start))
      const entries = [...text.slice(start).matchAll(/(\d{10}) 00000 n \n/g)].map((m) => Number(m[1]))
      assert.equal(entries.length, 6)
      entries.forEach((offset, i) => assert.ok(text.startsWith(`${i + 1} 0 obj\n`, offset), `object ${i + 1}`))

      // Declared stream lengths match the bytes between the markers.
      for (const m of text.matchAll(/\/Length (\d+) >>\nstream\n/g)) assert.ok(text.startsWith('\nendstream', m.index + m[0].length + Number(m[1])))
    })
  }

  test('keeps a Chinese title', async () => {
    const text = Buffer.from(await build('portrait')).toString('latin1')
    const hex = text.match(/\/Title <FEFF([0-9a-f]+)>/)![1]
    assert.equal(Buffer.from(hex, 'hex').swap16().toString('utf16le'), '2026 年 8 月營業月曆')
  })
})
