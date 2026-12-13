import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { build } from 'esbuild'
import { builtinGamePresentationPlan, builtinMetadataStringRole } from './builtin-game-presentation.mjs'
import { createProjectCopyService } from '../../src/i18n/project-copy-core.mjs'
import { projectSourceResources } from './project-source-projection.mjs'
import { collectCodeText } from './collect-source-text.mjs'

/** @param {string} file */
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))

test('future metadata copy cannot silently bypass the master while IDs, flags and colors retain their control roles', () => {
  assert.equal(builtinMetadataStringRole(['CAST', 'player', 'name']), 'copy')
  assert.equal(builtinMetadataStringRole(['CHAPTERS', '0']), 'copy')
  assert.equal(builtinMetadataStringRole(['PUZZLES', '0', 'steps', '1']), 'copy')
  for (const parts of [['CAST', 'player', 'color'], ['PLACES', '0', 'key'], ['ENDINGS', '0', 'flags', '0']]) assert.equal(builtinMetadataStringRole(parts), 'control')
  assert.throws(() => builtinMetadataStringRole(['PLACES', '0', 'newHelpText']), /unknown-native-string-field/)
})

test('only intrinsic single-character keyboard identities are retained; surrounding copy and key names remain translatable', () => {
  const source = 'const a=<kbd>M</kbd>;const b=<kbd>7</kbd>;const c=<span>M</span>;const d=<kbd>Enter</kbd>;const e=<kbd>地图</kbd>'
  const result = collectCodeText('src/keys.tsx', source, { includeEnglish: true })
  assert.equal(result.retained.filter(r => r.kind === 'keyboard-key-identity').length, 2)
  assert.deepEqual(result.records.map(r => r.text).sort(), ['M', 'Enter', '地图'].sort())
})

test('six language presentations keep machine fields, original definitions and complete choice conditions unchanged', async () => {
  const table = read('i18n/translations.json'), indexed = read('docs/roadmap/internationalization-source-index/application.json').files
  const plan = await builtinGamePresentationPlan(process.cwd(), table, indexed)
  assert.equal(Object.keys(plan.metadata.aphelion).length, 184)
  assert.equal(Object.keys(plan.metadata.tidemark).length, 117)
  assert.equal(Object.keys(plan.choices.aphelion).length, 58)
  assert.equal(Object.keys(plan.choices.tidemark).length, 52)
  const bundle = await build({ entryPoints: ['src/i18n/builtin-game-copy.ts'], bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent' })
  const { builtinGameMetadata, builtinChoiceCopy } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))
  const selected = new Set()
  for (const game of ['aphelion', 'tidemark']) for (const entry of [...Object.values(plan.metadata[game]), ...Object.values(plan.choices[game]).flatMap(Object.values)]) {
    if (!entry) continue
    selected.add(entry.key)
    for (const parameter of Object.values(entry.parameters)) selected.add(parameter.key)
  }
  const projected = projectSourceResources(table, [...selected]), service = createProjectCopyService(projected.manifest, async (locale, bucket) => projected.resources[locale][bucket])
  const original = JSON.stringify(plan.native)
  for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN']) {
    await service.prepare(locale)
    const copy = service.translator(locale)
    for (const game of ['aphelion', 'tidemark']) {
      const output = builtinGameMetadata(game, copy), source = plan.native[game].metadata
      /** @param {unknown} actual @param {unknown} expected @param {string} pointer */
      function check(actual, expected, pointer = '') {
        if (Object.hasOwn(plan.metadata[game], pointer)) {
          assert.equal(typeof actual, 'string')
          assert.equal(actual, copy.text(plan.metadata[game][pointer].key))
          if (locale !== 'zh-CN') assert.doesNotMatch(String(actual), /\p{Script=Han}/u)
        } else if (expected && typeof expected === 'object') {
          assert.ok(actual && typeof actual === 'object')
          assert.deepEqual(Object.keys(actual), Object.keys(expected))
          for (const [key, value] of Object.entries(expected)) check(Reflect.get(actual, key), value, pointer + '/' + key)
        } else assert.deepEqual(actual, expected, pointer)
      }
      check(output, source)
      for (const choice of plan.native[game].choices) {
        const frozen = Object.freeze({ ...choice }), translated = builtinChoiceCopy(game, frozen, copy)
        const { text, description, unavailableReason, ...machine } = translated
        const originalMachine = Object.fromEntries(Object.entries(choice).filter(([key]) => !['text', 'description', 'unavailableReason'].includes(key)))
        assert.deepEqual(machine, originalMachine)
        for (const value of [text, description, unavailableReason]) if (locale !== 'zh-CN') assert.doesNotMatch(value, /\p{Script=Han}/u)
        const edited = { ...choice, text: '作者自由 / texte français / English', description: 'My own description 中文', unavailableReason: 'custom 原因' }
        assert.deepEqual(builtinChoiceCopy(game, edited, copy), edited)
      }
    }
    const next = builtinChoiceCopy('aphelion', plan.native.aphelion.choices.find((/** @type {{choiceKey:string}} */ c) => c.choiceKey === 's01.choice0'), copy)
    assert.ok(next.description.includes(builtinGameMetadata('aphelion', copy).SCENES[1].title))
  }
  assert.equal(JSON.stringify(plan.native), original)
})
