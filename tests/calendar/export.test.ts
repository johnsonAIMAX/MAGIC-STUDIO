import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { deflateSync } from 'node:zlib'
import { crc32, fileName, withDpi } from '../../src/calendar/export/files.ts'

describe('file names', () => {
  test('say the month, format and orientation in plain ASCII', () => {
    assert.equal(fileName({ year: 2026, month: 8 }, 'ig-story', 'portrait', 'png'), 'calendar-2026-08-ig-story-portrait.png')
    assert.equal(fileName({ year: 2027, month: 12 }, 'a4', 'landscape', 'pdf'), 'calendar-2027-12-a4-landscape.pdf')
  })
})

const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0))

function chunk(type: string, data: Uint8Array) {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  out.set(ascii(type), 4)
  out.set(data, 8)
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

/** A real 1 × 1 PNG, optionally already carrying a resolution. */
function png(...extra: Uint8Array[]) {
  const header = new Uint8Array([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0])
  return Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...chunk('IHDR', header), ...extra.flatMap((c) => [...c]), ...chunk('IDAT', deflateSync(new Uint8Array(4))), ...chunk('IEND', new Uint8Array())])
}

function chunks(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset)
  const list: { type: string; data: Uint8Array; sound: boolean }[] = []
  for (let at = 8; at < bytes.length; ) {
    const length = view.getUint32(at)
    list.push({
      type: String.fromCharCode(...bytes.subarray(at + 4, at + 8)),
      data: bytes.subarray(at + 8, at + 8 + length),
      sound: view.getUint32(at + 8 + length) === crc32(bytes.subarray(at + 4, at + 8 + length)),
    })
    at += 12 + length
  }
  return list
}

describe('print resolution', () => {
  test('CRC matches the PNG standard', () => {
    assert.equal(crc32(ascii('IEND')), 0xae426082)
  })

  test('adds 300 dpi after the header and leaves the picture alone', () => {
    const before = png()
    const after = chunks(withDpi(before, 300))
    assert.deepEqual(
      after.map((c) => c.type),
      ['IHDR', 'pHYs', 'IDAT', 'IEND'],
    )
    assert.ok(after.every((c) => c.sound))
    const view = new DataView(after[1].data.buffer, after[1].data.byteOffset)
    assert.deepEqual([view.getUint32(0), view.getUint32(4), after[1].data[8]], [11811, 11811, 1])
    assert.deepEqual(after[2].data, chunks(before)[1].data)
  })

  test('replaces a resolution that is already there', () => {
    const after = chunks(withDpi(png(chunk('pHYs', new Uint8Array([0, 0, 11, 19, 0, 0, 11, 19, 1]))), 300))
    assert.equal(after.filter((c) => c.type === 'pHYs').length, 1)
    assert.equal(new DataView(after[1].data.buffer, after[1].data.byteOffset).getUint32(0), 11811)
  })

  test('refuses other files', () => {
    assert.throws(() => withDpi(ascii('GIF89a'), 300))
  })
})
