import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { builtinStoryCopyPlan, bindCheckedBuiltinStorySources } from './project-builtin-story-copy.mjs'
import { projectSourceResources } from './project-source-projection.mjs'
import { createProjectCopyService } from '../../src/i18n/project-copy-core.mjs'
import { collectBuiltinGameScript } from './builtin-game-source-corpus.mjs'
import { formatMessage } from '../../src/i18n/message-contract.mjs'

/** @param {string} f */
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'))
/** @type {{version:number,columns:string[],rows:(string|null)[][]}} */
const table = read('i18n/translations.json')
/** @type {import('./project-builtin-story-copy.mjs').IndexedFile[]} */
const indexed = read('docs/roadmap/internationalization-source-index/application.json').files
const sources = new Map()
for (const game of ['aphelion', 'tidemark']) for (const name of fs.readdirSync(`src/lib/${game}/story`).filter(n => n.endsWith('.txt')).sort()) {
  const file = `src/lib/${game}/story/${name}`; sources.set(file, fs.readFileSync(file, 'utf8'))
}

test('all shipped beats use the same six-column master without changing script controls or original text', async () => {
  const plan = builtinStoryCopyPlan(sources, table, indexed)
  assert.equal(plan.sources.length, 17)
  assert.equal(plan.sources.reduce((n, f) => n + f.bindings.length, 0), 1919)
  assert.deepEqual(plan.keys, read('src/i18n/builtin-story-copy-keys.json'))
  const bundle = await build({ entryPoints: ['src/i18n/builtin-story-copy.ts'], bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent' })
  const { builtinStoryBeatText } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))
  const keys = [...new Set(Object.values(plan.keys.stories).flatMap(v => Object.values(v).map(e => e.key)))]
  const projected = projectSourceResources(table, keys)
  const service = createProjectCopyService(projected.manifest, async (locale, bucket) => projected.resources[locale][bucket])
  const rows = new Map(table.rows.map(r => [r[1], r]))
  for (const [column, locale] of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'].entries()) {
    await service.prepare(locale)
    const copy = service.translator(locale)
    for (const [file, source] of sources) {
      const game = file.split('/')[2]
      for (const record of collectBuiltinGameScript(file, source).records) {
        const entry = plan.keys.stories[game][record.builtinBeat.beatKey]
        const beat = Object.freeze({ ...record.builtinBeat, kind: entry.speakerKey === null ? 'narration' : 'dialogue', order: entry.order, text: record.text })
        const row = rows.get(entry.key); assert.ok(row)
        const value = row[column + 2]; assert.ok(typeof value === 'string')
        assert.equal(builtinStoryBeatText(game, beat, copy), formatMessage(locale, entry.key, value, {}))
        assert.equal(beat.text, record.text)
      }
    }
  }
  const first = collectBuiltinGameScript('src/lib/aphelion/story/chapter1.txt', sources.get('src/lib/aphelion/story/chapter1.txt')).records[0]
  const beat = { ...first.builtinBeat, kind: 'narration', order: 0, text: first.text }
  const copy = service.translator('en')
  for (const changed of [{ ...beat, text: '作者保留的文字 / Mon texte / My words' }, { ...beat, speakerKey: 'other' }, { ...beat, beatKey: 'custom.b0' }, { ...beat, order: 99 }]) {
    assert.equal(builtinStoryBeatText('aphelion', changed, copy), changed.text)
  }
  assert.equal(builtinStoryBeatText('aphelion', undefined, copy), '')
})

test('source, missing translation and stale source-position evidence cannot claim a builtin binding', () => {
  const missing = structuredClone(table), first = indexed.find(f => sources.has(f.path)); assert.ok(first)
  const key = first.occurrences[0].references[0][1]
  const untranslated = missing.rows.find(r => r[1] === key); assert.ok(untranslated); untranslated[3] = null
  assert.throws(() => builtinStoryCopyPlan(sources, missing, indexed), /translation/)
  const edited = new Map(sources); edited.set(first.path, sources.get(first.path) + '\n')
  assert.throws(() => builtinStoryCopyPlan(edited, table, indexed), /source/)
  const manifest = read('docs/roadmap/internationalization-builtin-story-manifest.json')
  const hash = createHash('sha256').update(JSON.stringify(manifest)).digest('hex'), selected = structuredClone(indexed.filter(f => sources.has(f.path)))
  assert.equal(bindCheckedBuiltinStorySources(selected, manifest, hash).boundOccurrences, 1919)
  const invalid = structuredClone(selected); invalid[0].occurrences[0].textHash = '0'.repeat(64)
  assert.throws(() => bindCheckedBuiltinStorySources(invalid, manifest, hash), /index-origin/)
  const unrelated = { path: 'user/story.txt', sha256: first.sha256, occurrences: structuredClone(first.occurrences) }
  assert.equal(bindCheckedBuiltinStorySources([unrelated], manifest, hash).boundOccurrences, 0)
})
