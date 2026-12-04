import assert from 'node:assert/strict'
import test from 'node:test'
import { build } from 'esbuild'

test('shared errors bundle and retain legacy diagnostics in Node without browser resource or storage dependencies', async () => {
  const result = await build({ entryPoints: ['src/i18n/project-copy-value.ts'], bundle: true, write: false,
    platform: 'node', format: 'esm', target: 'es2020', logLevel: 'silent' })
  const source = result.outputFiles[0].text
  assert.doesNotMatch(source, /import\.meta\.glob|indexedDB|window\.|localStorage|from ['"]react/)
  const { ProjectCopyError, installProjectCopyReader } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
  const parameters = { p0: '作者原文 / texte {p1}' }
  const error = new ProjectCopyError('/source_000000000000000000000000', '原始诊断：' + parameters.p0, parameters)
  assert.ok(error instanceof Error)
  assert.equal(String(error), 'Error: 原始诊断：作者原文 / texte {p1}')
  assert.equal(error.message.includes('原始诊断'), true)
  assert.equal(JSON.stringify(error), '{}')
  assert.throws(() => error.formatNative('en'), /I18N_LOCALE_NOT_PREPARED/)
  parameters.p0 = 'later mutation'
  installProjectCopyReader(locale => ({ text: (key, params) => locale + ': ' + params.p0 }))
  assert.equal(error.formatNative('en'), 'en: 作者原文 / texte {p1}')
  assert.equal(error.formatNative('fr'), 'fr: 作者原文 / texte {p1}')
  assert.equal(error.message, '原始诊断：作者原文 / texte {p1}')
})
