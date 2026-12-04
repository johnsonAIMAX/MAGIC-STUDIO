import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { AssetId } from '../../src/calendar/dateMarks/assets.ts'
import { isAssetId } from '../../src/calendar/dateMarks/assets.ts'
import { addRule, removeRule, setRuleEnabled, type DateMarkRule } from '../../src/calendar/dateMarks/decor.ts'
import { createMark } from '../../src/calendar/dateMarks/mark.ts'
import { decorOf, editDecor, EMPTY_DOC, setTheme, type CalendarDoc } from '../../src/calendar/model.ts'
import { BUILTIN_ASSETS } from '../../src/library/builtin/index.ts'
import { openDatabase, STORES } from '../../src/library/db.ts'
import { LibraryError, type LibraryErrorCode } from '../../src/library/errors.ts'
import { queryAssets } from '../../src/library/query.ts'
import { describeReference, findAssetReferences, missingAssets, resolveAsset } from '../../src/library/references.ts'
import { createLibrary, type Library, type NewAsset } from '../../src/library/store.ts'
import { catalogOf } from '../../src/library/types.ts'
import { fakeIndexedDB } from './fakeIndexedDB.ts'

const picture = (text = 'picture') => new Blob([text], { type: 'image/png' })
const input = (changes: Partial<NewAsset> = {}): NewAsset => ({
  name: '店章',
  categories: ['business'],
  usage: ['date-mark', 'layout'],
  image: picture(),
  type: 'image/png',
  width: 200,
  height: 100,
  thumbnail: picture('thumb'),
  ...changes,
})

/** A "browser" whose storage outlives each opening of the library, plus a calendar to check against. */
async function setup() {
  const disk = fakeIndexedDB()
  const calendar = { doc: EMPTY_DOC as CalendarDoc }
  let clock = 1000
  const open = async () => {
    const db = await openDatabase(disk.factory)
    const library = createLibrary({ db, builtins: BUILTIN_ASSETS, referencesTo: (id) => findAssetReferences(calendar.doc, id), now: () => ++clock })
    return Object.assign(library, { close: db.close })
  }
  return { disk, calendar, open, library: await open() }
}

const fails = (code: LibraryErrorCode) => (error: unknown) => {
  assert.ok(error instanceof LibraryError, String(error))
  assert.equal(error.code, code)
  assert.match(error.message, /[一-鿿]/) // told in Chinese
  return true
}

const rule = (id: string, asset: AssetId, changes: Partial<DateMarkRule> = {}): DateMarkRule => ({
  id,
  enabled: true,
  schedule: { type: 'date', date: { year: 2026, month: 12, day: 24 } },
  marks: [createMark(`${id}-m`, { asset })],
  ...changes,
})
const all = async (library: Library) => (await library.load()).assets
const BUILTIN = BUILTIN_ASSETS[0].id

describe('saving, reading, updating and deleting', () => {
  test('a saved asset reads back with its picture and details', async () => {
    const { library } = await setup()
    const saved = await library.add(input({ name: '  春季  店章 ', categories: ['seasonal', 'botanical'] }))
    assert.ok(saved.id.startsWith('user:') && isAssetId(saved.id))
    assert.equal(saved.name, '春季 店章')
    assert.deepEqual(saved.categories, ['botanical', 'seasonal'])
    assert.equal(saved.aspect, 2)
    assert.equal(saved.bytes, 7)
    const [read] = await all(library)
    assert.equal(read.id, saved.id)
    assert.equal(read.source, 'user')
    assert.equal(await read.thumbnail.text(), 'thumb')
    assert.equal(await (await library.picture(saved.id))!.text(), 'picture')
  })

  test('the picture is stored once, however many categories it has', async () => {
    const { library, disk } = await setup()
    await library.add(input({ categories: ['botanical', 'cute', 'ornament'] }))
    assert.equal(disk.records(STORES.assets).size, 1)
    assert.equal(disk.records(STORES.files).size, 1)
  })

  test('renaming and retagging keep the id and the picture', async () => {
    const { library } = await setup()
    const saved = await library.add(input())
    const next = await library.update(saved.id, { name: '新名稱', categories: ['cute', 'delivery'], usage: ['layout'] })
    assert.deepEqual([next.id, next.name, next.categories, next.usage], [saved.id, '新名稱', ['cute', 'delivery'], ['layout']])
    assert.ok(next.updatedAt > saved.updatedAt)
    assert.equal((await all(library))[0].name, '新名稱')
    assert.equal(await (await library.picture(saved.id))!.text(), 'picture')
    const added = await library.update(saved.id, { categories: ['cute', 'delivery', 'ornament'] })
    assert.deepEqual((await library.update(saved.id, { categories: added.categories.slice(1) })).categories, ['delivery', 'ornament'])
  })

  test('details must be sensible: a name, a category and a usage', async () => {
    const { library } = await setup()
    const saved = await library.add(input())
    for (const bad of [{ name: '   ' }, { name: '長'.repeat(41) }, { categories: [] }, { categories: ['other'] }, { usage: [] }, { usage: ['print'] }]) {
      await assert.rejects(library.add(input(bad as Partial<NewAsset>)), fails('invalid'))
      await assert.rejects(library.update(saved.id, bad as Partial<NewAsset>), fails('invalid'))
    }
    assert.equal((await all(library)).length, 1)
    assert.equal((await all(library))[0].name, '店章')
  })

  test('deleting removes the details, the picture and the preferences', async () => {
    const { library, disk } = await setup()
    const keep = await library.add(input({ name: '保留' }))
    const drop = await library.add(input())
    await library.setFavorite(drop.id, true)
    await library.remove(drop.id)
    assert.deepEqual((await all(library)).map((a) => a.id), [keep.id])
    assert.equal(await library.picture(drop.id), undefined)
    assert.equal(disk.records(STORES.prefs).size, 0)
  })

  test('newest assets come first', async () => {
    const { library } = await setup()
    await library.add(input({ name: '一' }))
    await library.add(input({ name: '二' }))
    assert.deepEqual((await all(library)).map((a) => a.name), ['二', '一'])
  })

  test('changing an asset that is gone fails', async () => {
    const { library } = await setup()
    await assert.rejects(library.update('user:nothing', { name: 'x' }), fails('missing'))
    await assert.rejects(library.setFavorite('user:nothing', true), fails('missing'))
  })
})

describe('persistence across reloads', () => {
  test('assets, pictures, tags, favourites and use survive reopening', async () => {
    const { library, open } = await setup()
    const saved = await library.add(input({ categories: ['cute', 'seasonal'], usage: ['date-mark'] }))
    await library.setFavorite(saved.id, true)
    await library.setFavorite(BUILTIN, true)
    await library.recordUse(saved.id, 'date-mark')
    library.close()

    const again = await open()
    const data = await again.load()
    assert.deepEqual(data.assets[0].categories, ['cute', 'seasonal'])
    assert.deepEqual(data.assets[0].usage, ['date-mark'])
    assert.equal(data.prefs.get(saved.id)!.favorite, true)
    assert.ok(data.prefs.get(saved.id)!.usedAt! > 0)
    assert.equal(data.prefs.get(BUILTIN)!.favorite, true)
    assert.equal(await (await again.picture(saved.id))!.text(), 'picture')
  })

  test('a damaged record is skipped, counted and left in place', async () => {
    const { library, disk } = await setup()
    await library.add(input())
    disk.records(STORES.assets).set('user:broken', { id: 'user:broken', name: 7 })
    const data = await library.load()
    assert.equal(data.assets.length, 1)
    assert.equal(data.unreadable, 1)
    assert.ok(disk.records(STORES.assets).has('user:broken'))
  })
})

describe('storage failures are never reported as success', () => {
  for (const when of ['commit', 'request'] as const) {
    test(`a full disk at ${when} time saves nothing`, async () => {
      const { library, disk } = await setup()
      disk.faults[when] = 'QuotaExceededError'
      await assert.rejects(library.add(input()), fails('quota'))
      delete disk.faults[when]
      assert.equal(disk.records(STORES.assets).size, 0)
      assert.equal(disk.records(STORES.files).size, 0)
    })
  }

  test('failed changes and deletions leave what was there', async () => {
    const { library, disk } = await setup()
    const saved = await library.add(input())
    disk.faults.commit = 'UnknownError'
    await assert.rejects(library.update(saved.id, { name: '改' }), fails('storage'))
    await assert.rejects(library.remove(saved.id), fails('storage'))
    await assert.rejects(library.setFavorite(saved.id, true), fails('storage'))
    delete disk.faults.commit
    const data = await library.load()
    assert.equal(data.assets[0].name, '店章')
    assert.equal(data.prefs.size, 0)
    assert.ok(await library.picture(saved.id))
  })

  test('reading failures are reported', async () => {
    const { library, disk } = await setup()
    disk.faults.request = 'UnknownError'
    await assert.rejects(library.load(), fails('storage'))
  })

  test('storage that is missing or blocked is reported as unavailable', async () => {
    await assert.rejects(openDatabase(undefined), fails('unavailable'))
    const disk = fakeIndexedDB()
    disk.faults.open = 'SecurityError'
    await assert.rejects(openDatabase(disk.factory), fails('unavailable'))
  })

  test('a closed database fails instead of pretending', async () => {
    const { library } = await setup()
    library.close()
    await assert.rejects(library.add(input()), fails('unavailable'))
  })
})

describe('built-in assets are protected', () => {
  test('they can not be renamed, retagged or deleted', async () => {
    const { library, disk } = await setup()
    await assert.rejects(library.update(BUILTIN, { name: '我的' }), fails('protected'))
    await assert.rejects(library.update(BUILTIN, { usage: ['layout'] }), fails('protected'))
    await assert.rejects(library.remove(BUILTIN), fails('protected'))
    assert.equal(disk.records(STORES.assets).size, 0)
  })

  test('a copy is an ordinary user asset with its own id', async () => {
    const { library } = await setup()
    const source = BUILTIN_ASSETS[0]
    const copy = await library.add(input({ name: `${source.name}（副本）`, categories: source.categories, usage: source.usage, copiedFrom: source.id }))
    assert.notEqual(copy.id, source.id)
    assert.equal(copy.copiedFrom, source.id)
    await library.update(copy.id, { name: '改過' })
    await library.remove(copy.id)
  })
})

describe('favourites and recent use', () => {
  test('favourites switch on and off for both kinds of asset', async () => {
    const { library } = await setup()
    const saved = await library.add(input())
    await library.setFavorite(saved.id, true)
    await library.setFavorite(BUILTIN, true)
    const shown = async () => {
      const { assets, prefs } = await library.load()
      return queryAssets([...assets, ...BUILTIN_ASSETS], prefs, { view: 'favorites' }).map((a) => a.id)
    }
    assert.deepEqual(await shown(), [saved.id, BUILTIN])
    await library.setFavorite(saved.id, false)
    assert.deepEqual(await shown(), [BUILTIN])
  })

  test('nothing is recent until it is applied: not saving, viewing or favouriting', async () => {
    const { library } = await setup()
    const saved = await library.add(input())
    await library.picture(saved.id)
    await library.setFavorite(saved.id, true)
    const { assets, prefs } = await library.load()
    assert.deepEqual(queryAssets([...assets, ...BUILTIN_ASSETS], prefs, { view: 'recent' }), [])
  })

  test('applied assets list newest use first and keep their favourite', async () => {
    const { library } = await setup()
    const saved = await library.add(input())
    await library.setFavorite(saved.id, true)
    await library.recordUse(saved.id, 'layout')
    await library.recordUse('builtin:business-booked', 'date-mark')
    const recent = async () => {
      const { assets, prefs } = await library.load()
      return queryAssets([...assets, ...BUILTIN_ASSETS], prefs, { view: 'recent' }).map((a) => a.id)
    }
    assert.deepEqual(await recent(), ['builtin:business-booked', saved.id])
    await library.recordUse(saved.id, 'date-mark')
    assert.deepEqual(await recent(), [saved.id, 'builtin:business-booked'])
    assert.equal((await library.load()).prefs.get(saved.id)!.favorite, true)
  })

  test('a use the asset is not permitted is refused', async () => {
    const { library } = await setup()
    const saved = await library.add(input({ usage: ['layout'] }))
    await assert.rejects(library.recordUse(saved.id, 'date-mark'), fails('invalid'))
    await assert.rejects(library.recordUse('builtin:business-booked', 'layout'), fails('invalid'))
    assert.equal((await library.load()).prefs.size, 0)
  })
})

describe('deleting assets the calendar refers to', () => {
  test('is refused, with the places it is used, until every reference is gone', async () => {
    const { library, calendar } = await setup()
    const saved = await library.add(input())
    calendar.doc = editDecor(calendar.doc, (d) =>
      addRule(addRule(d, rule('a', saved.id)), rule('b', saved.id, { enabled: false, schedule: { type: 'weekly', weekdays: [0, 4], end: { year: 2027, month: 1, day: 31 } } })),
    )
    await assert.rejects(library.remove(saved.id), (error: unknown) => {
      fails('referenced')(error)
      const lines = (error as LibraryError).references.map(describeReference)
      assert.deepEqual(lines, ['日期標記：2026 年 12 月 24 日，1 個標記', '日期標記：每週一、五（至 2027 年 1 月 31 日止），1 個標記（已停用）'])
      return true
    })
    assert.ok(await library.picture(saved.id))
    const before = calendar.doc

    calendar.doc = editDecor(calendar.doc, (d) => removeRule(d, 'a'))
    await assert.rejects(library.remove(saved.id), fails('referenced'))
    assert.equal(decorOf(before).rules.length, 2) // the refusal changed nothing
    calendar.doc = editDecor(calendar.doc, (d) => removeRule(d, 'b'))
    await library.remove(saved.id)
    assert.deepEqual(await all(library), [])
  })

  test('hidden marks and disabled rules still count', async () => {
    const { calendar } = await setup()
    const hidden = rule('a', 'user:x', { marks: [createMark('m', { asset: 'user:x', visible: false })] })
    calendar.doc = editDecor(calendar.doc, (d) => setRuleEnabled(addRule(d, hidden), 'a', false))
    assert.equal(findAssetReferences(calendar.doc, 'user:x').length, 1)
    assert.equal(findAssetReferences(calendar.doc, 'user:y').length, 0)
  })

  test("a month's own layout artwork counts too", () => {
    const month = { year: 2026, month: 12 }
    const doc = setTheme(EMPTY_DOC, month, 'cute')
    const entry = doc.months['2026-12']
    const using = { ...doc, months: { '2026-12': { ...entry, design: { ...entry.design, artwork: { start: 'user:x' } } } } }
    assert.deepEqual(findAssetReferences(using, 'user:x').map(describeReference), ['2026 年 12 月的版面裝飾'])
  })
})

describe('compatibility with calendar asset references', () => {
  test('every id the library hands out fits a date mark', async () => {
    const { library } = await setup()
    const saved = await library.add(input())
    for (const asset of [saved, ...BUILTIN_ASSETS]) assert.equal(createMark('m', { asset: asset.id }).asset, asset.id)
    const catalog = catalogOf([saved, ...BUILTIN_ASSETS])
    assert.deepEqual(catalog.find(saved.id), { id: saved.id, name: '店章', aspect: 2 })
  })

  test('missing and invalid references are named, and the calendar is left alone', () => {
    const catalog = catalogOf(BUILTIN_ASSETS)
    assert.equal(resolveAsset(catalog, BUILTIN).state, 'ok')
    assert.equal(resolveAsset(catalog, 'user:gone').state, 'missing')
    assert.equal(resolveAsset(catalog, 'builtin:retired').state, 'missing')
    for (const bad of ['rose', '', null, 42, 'https://example.com/a.png']) assert.equal(resolveAsset(catalog, bad).state, 'invalid')
    const doc = editDecor(EMPTY_DOC, (d) => addRule(addRule(d, rule('a', 'user:gone')), rule('b', BUILTIN)))
    const before = JSON.stringify(doc)
    assert.deepEqual(missingAssets(doc, catalog), ['user:gone'])
    assert.equal(JSON.stringify(doc), before)
  })
})
