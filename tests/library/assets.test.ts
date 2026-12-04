import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { bounds } from '../../src/calendar/artwork/shapes.ts'
import { isAssetId, type AssetId } from '../../src/calendar/dateMarks/assets.ts'
import { BUILTIN_ASSETS } from '../../src/library/builtin/index.ts'
import { queryAssets } from '../../src/library/query.ts'
import { artSvg } from '../../src/library/svg.ts'
import { CATEGORIES, NAME_LIMIT, USAGES, type AssetPrefs } from '../../src/library/types.ts'
import { checkUpload, inspectImage, MAX_UPLOAD_BYTES, type Decode } from '../../src/library/upload.ts'
import { checkCategories, checkUsage, nameFromFile } from '../../src/library/validate.ts'

describe('built-in collection', () => {
  test('every category has a useful number of assets', () => {
    for (const { id, name } of CATEGORIES) assert.ok(BUILTIN_ASSETS.filter((a) => a.categories.includes(id)).length >= 6, name)
    assert.equal(BUILTIN_ASSETS.length, 38)
  })

  test('ids are valid and unique, names are distinct, tags are known', () => {
    assert.equal(new Set(BUILTIN_ASSETS.map((a) => a.id)).size, BUILTIN_ASSETS.length)
    assert.equal(new Set(BUILTIN_ASSETS.map((a) => a.name)).size, BUILTIN_ASSETS.length)
    for (const asset of BUILTIN_ASSETS) {
      assert.ok(isAssetId(asset.id) && asset.id.startsWith('builtin:'), asset.id)
      assert.ok([...asset.name].length <= NAME_LIMIT)
      assert.deepEqual([...checkCategories(asset.categories)].sort(), [...asset.categories].sort(), asset.id)
      assert.deepEqual(checkUsage(asset.usage), asset.usage, asset.id)
    }
  })

  test('some belong to several categories and some serve both uses', () => {
    assert.ok(BUILTIN_ASSETS.some((a) => a.categories.length > 1))
    for (const { id } of USAGES) assert.ok(BUILTIN_ASSETS.some((a) => a.usage.includes(id)))
    assert.ok(BUILTIN_ASSETS.some((a) => a.usage.length === 2))
  })

  test('artwork uses absolute path commands, stays inside its box and has every colour', () => {
    for (const { id, art, aspect } of BUILTIN_ASSETS) {
      assert.equal(aspect, art.width / art.height)
      assert.ok(art.shapes.length > 0)
      for (const shape of art.shapes) {
        assert.match(shape.d, /^M[MLQCZ\d .-]+$/, id)
        for (const role of [shape.fill, shape.stroke]) if (role) assert.match(art.palette[role], /^#[0-9a-f]{6}$/i, id)
        assert.ok(shape.fill || shape.stroke, id)
        const b = bounds(shape)
        assert.ok(b.x >= 0 && b.y >= 0 && b.x2 <= art.width && b.y2 <= art.height, `${id} ${JSON.stringify(b)} ${shape.d}`)
      }
    }
  })

  test('converts to a standalone picture that refers to nothing outside', () => {
    for (const { art } of BUILTIN_ASSETS) {
      const svg = artSvg(art, 1024)
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="\d+" height="\d+"/)
      assert.ok(!/undefined|NaN|href|url\(/.test(svg))
    }
    const wide = BUILTIN_ASSETS.find((a) => a.aspect > 2)!
    assert.match(artSvg(wide.art, 1024), /width="1024"/)
  })
})

describe('search and filtering', () => {
  const none = new Map<AssetId, AssetPrefs>()
  const find = (view: Parameters<typeof queryAssets>[2]['view'], search?: string) => queryAssets(BUILTIN_ASSETS, none, { view, search }).map((a) => a.name)

  test('a category lists everything tagged with it, including assets shared with others', () => {
    assert.ok(find('seasonal').includes('春日櫻花'))
    assert.ok(find('botanical').includes('春日櫻花'))
    assert.equal(find('all').filter((n) => n === '春日櫻花').length, 1)
    assert.ok(!find('delivery').includes('春日櫻花'))
  })

  test('searches by name within the current view', () => {
    assert.deepEqual(find('all', '櫻花'), ['春日櫻花'])
    assert.deepEqual(find('delivery', '櫻花'), [])
    assert.deepEqual(find('all', '  取貨 '), ['到店取貨', '取貨地點'])
    assert.equal(find('all', '').length, BUILTIN_ASSETS.length)
    assert.deepEqual(find('all', '不存在的名稱'), [])
  })

  test('ignores letter case and character width', () => {
    const named = [{ ...BUILTIN_ASSETS[0], name: 'Spring Ｓale' }]
    assert.equal(queryAssets(named, none, { view: 'all', search: 'SALE' }).length, 1)
  })

  test('a purpose narrows the list to permitted assets', () => {
    const layout = queryAssets(BUILTIN_ASSETS, none, { view: 'all', purpose: 'layout' })
    assert.ok(layout.length > 0 && layout.every((a) => a.usage.includes('layout')))
    assert.deepEqual(queryAssets(BUILTIN_ASSETS, none, { view: 'delivery', purpose: 'layout' }), [])
  })

  test('favourites and recent start empty', () => {
    assert.deepEqual(find('favorites'), [])
    assert.deepEqual(find('recent'), [])
  })
})

// ---- Upload validation ----

const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const le = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => (n >>> (i * 8)) & 255)
const text = (s: string) => [...s].map((c) => c.charCodeAt(0))
const chunk = (kind: string, data: number[]) => [...u32(data.length), ...text(kind), ...data, 0, 0, 0, 0]
const png = (width = 40, height = 20, extra: number[] = []) =>
  new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunk('IHDR', [...u32(width), ...u32(height), 8, 6, 0, 0, 0]), ...extra, ...chunk('IDAT', [1, 2, 3]), ...chunk('IEND', [])])
const webp = (kind: string, body: number[]) => {
  const rest = [...text('WEBP'), ...text(kind), ...le(body.length, 4), ...body]
  return new Uint8Array([...text('RIFF'), ...le(rest.length, 4), ...rest])
}
const vp8x = (width: number, height: number, flags = 0x10) => webp('VP8X', [flags, 0, 0, 0, ...le(width - 1, 3), ...le(height - 1, 3)])
const vp8 = webp('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, ...le(30, 2), ...le(16, 2), 0, 0])
const vp8l = webp('VP8L', [0x2f, ...le((12 - 1) | ((7 - 1) << 14), 4), 0, 0, 0, 0, 0])

const file = (bytes: Uint8Array, name = 'art.png', type = 'image/png') => new File([bytes as Uint8Array<ArrayBuffer>], name, { type })
const decode: Decode = async () => ({ width: 40, height: 20, thumbnail: new Blob(['t']) })
const refused = async (input: File, pattern: RegExp, decoder = decode) => {
  const result = await checkUpload(input, decoder)
  assert.ok(!result.ok, 'should be refused')
  assert.match(result.error, pattern)
}

describe('upload validation', () => {
  test('reads the real type and size of PNG and every kind of WebP', () => {
    assert.deepEqual(inspectImage(png(40, 20)), { type: 'image/png', width: 40, height: 20, animated: false })
    assert.deepEqual(inspectImage(vp8x(300, 200)), { type: 'image/webp', width: 300, height: 200, animated: false })
    assert.deepEqual(inspectImage(vp8), { type: 'image/webp', width: 30, height: 16, animated: false })
    assert.deepEqual(inspectImage(vp8l), { type: 'image/webp', width: 12, height: 7, animated: false })
  })

  test('keeps the original bytes, so transparency is untouched', async () => {
    const bytes = png()
    const result = await checkUpload(file(bytes), decode)
    assert.ok(result.ok)
    assert.deepEqual(new Uint8Array(await result.upload.image.arrayBuffer()), bytes)
    assert.equal(result.upload.type, 'image/png')
  })

  test('labels a file by its content', async () => {
    const result = await checkUpload(file(vp8, 'art.png', 'image/png'), decode)
    assert.ok(result.ok && result.upload.type === 'image/webp' && result.upload.image.type === 'image/webp')
    assert.ok((await checkUpload(file(png(), 'ART.PNG', ''), decode)).ok)
  })

  test('refuses other file types', async () => {
    await refused(file(png(), 'a.jpg', 'image/jpeg'), /只能上傳 PNG 或 WebP/)
    await refused(file(png(), 'a.svg', 'image/svg+xml'), /只能上傳/)
    await refused(file(png(), 'a.txt', ''), /只能上傳/)
  })

  test('refuses content that is not really a PNG or WebP', async () => {
    await refused(file(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), /內容不是有效/)
    await refused(file(new Uint8Array(text('<svg xmlns="http://www.w3.org/2000/svg"/>'))), /內容不是有效/)
    await refused(file(png().slice(0, 30)), /內容不是有效/)
    await refused(file(vp8x(10, 10).slice(0, 29), 'a.webp', 'image/webp'), /內容不是有效/)
    await refused(file(png(0, 20)), /內容不是有效/)
  })

  test('refuses empty and oversized files', async () => {
    await refused(file(new Uint8Array()), /空的/)
    await refused(file(new Uint8Array(MAX_UPLOAD_BYTES + 1)), /超過 5 MB/)
  })

  test('accepts a file exactly at the size limit', async () => {
    const bytes = new Uint8Array(MAX_UPLOAD_BYTES)
    bytes.set(png())
    assert.ok((await checkUpload(file(bytes), decode)).ok)
  })

  test('refuses huge dimensions before decoding', async () => {
    let decoded = false
    const spy: Decode = async (blob) => ((decoded = true), decode(blob))
    await refused(file(png(4097, 10)), /4097 × 10/, spy)
    await refused(file(vp8x(10, 20000), 'a.webp', 'image/webp'), /4096/, spy)
    assert.equal(decoded, false)
  })

  test('refuses animations', async () => {
    await refused(file(png(10, 10, chunk('acTL', [0, 0, 0, 2, 0, 0, 0, 0]))), /動態/)
    await refused(file(vp8x(10, 10, 0x12), 'a.webp', 'image/webp'), /動態/)
  })

  test('refuses a picture the browser can not decode', async () => {
    await refused(file(png()), /無法開啟/, async () => Promise.reject(new Error('bad')))
  })

  test('suggests a name from the file name', () => {
    assert.equal(nameFromFile('店章 final.png'), '店章 final')
    assert.equal(nameFromFile('.png'), '我的素材')
    assert.equal([...nameFromFile(`${'花'.repeat(60)}.webp`)].length, NAME_LIMIT)
  })
})
