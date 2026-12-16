import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import test from 'node:test'
import { createProjectCopyService } from '../../src/i18n/project-copy-core.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
/** @param {string} file */
const json = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))

test('app and player editions retain the complete inherited history rule before its extension', async () => {
  for (const host of ['project-copy', 'project-copy-player']) {
    const dir = `src/i18n/${host}/`
    const service = createProjectCopyService(json(dir + 'catalog.json'), async (locale, bucket) => json(dir + locale + '/' + bucket + '.json'))
    for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es']) {
      await service.prepare(locale)
      const copy = service.translator(locale)
      const primary = copy.text('/source_05c7eaa4d665de7d8e6e5b34')
      const extended = copy.text('/source_4fac1f5af128f6812481354f', { p0: primary })
      assert.ok(extended.startsWith(primary), host + ':' + locale)
      assert.equal(extended.indexOf(primary), extended.lastIndexOf(primary))
      if (locale !== 'zh-CN') assert.doesNotMatch(extended, /\p{Script=Han}/u)
    }
  }
})
