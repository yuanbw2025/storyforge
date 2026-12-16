import assert from 'node:assert/strict'
import test from 'node:test'
import { build } from 'esbuild'
import { Buffer } from 'node:buffer'

/** @typedef {typeof import('../../src/i18n/project-copy-value.js')} ProjectCopyBundle */

/** @type {Parameters<ProjectCopyBundle['installProjectCopyReader']>[0]} */
function fixtureReader(locale) {
  return { text: (_key, params) => locale + ': ' + params?.p0 }
}

test('forwarded diagnostics preserve raw evidence and only render explicitly tagged project text', async () => {
  const result = await build({ entryPoints: ['src/i18n/project-copy-value.ts'], bundle: true, write: false,
    platform: 'node', format: 'esm', target: 'es2020', logLevel: 'silent' })
  const source = result.outputFiles[0].text
  assert.doesNotMatch(source, /import\.meta\.glob|indexedDB|window\.|localStorage|from ['"]react/)
  /** @type {ProjectCopyBundle} */
  const bundle = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64') + '#forwarded-diagnostic-contract')
  const { ProjectCopyDiagnosticError, ProjectCopyText, installProjectCopyReader } = bundle
  const author = 'Author 原文 {keep} 😀', raw = '固定提示：' + author
  const plain = new ProjectCopyDiagnosticError(author, '[machine:code] ')
  assert.equal(plain.formatNative('en'), '[machine:code] ' + author)
  for (const value of [undefined, null, 0, false, author]) {
    assert.equal(Reflect.construct(ProjectCopyDiagnosticError, [value]).message, Reflect.construct(Error, [value]).message)
  }
  const error = new ProjectCopyDiagnosticError(new ProjectCopyText('/source_000000000000000000000000', raw, { p0: author }), '[machine:code] ')
  assert.equal(error.message, '[machine:code] ' + raw)
  assert.equal(String(error), 'Error: [machine:code] ' + raw)
  assert.equal(JSON.stringify(error), '{}')
  assert.throws(() => error.formatNative('en'), /I18N_LOCALE_NOT_PREPARED/)
  installProjectCopyReader(fixtureReader)
  assert.equal(error.formatNative('en'), '[machine:code] en: ' + author)
  assert.equal(error.formatNative('fr'), '[machine:code] fr: ' + author)
  assert.equal(error.message, '[machine:code] ' + raw)
  assert.equal(JSON.stringify(error), '{}')
})

test('shared errors bundle and retain legacy diagnostics in Node without browser resource or storage dependencies', async () => {
  const result = await build({ entryPoints: ['src/i18n/project-copy-value.ts'], bundle: true, write: false,
    platform: 'node', format: 'esm', target: 'es2020', logLevel: 'silent' })
  const source = result.outputFiles[0].text
  assert.doesNotMatch(source, /import\.meta\.glob|indexedDB|window\.|localStorage|from ['"]react/)
  /** @type {ProjectCopyBundle} */
  const bundle = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
  const { ProjectCopyError, installProjectCopyReader, readPreparedProjectCopy, formatProjectCopyText } = bundle
  const parameters = { p0: '作者原文 / texte {p1}' }
  const error = new ProjectCopyError('/source_000000000000000000000000', '原始诊断：' + parameters.p0, parameters)
  assert.ok(error instanceof Error)
  assert.equal(String(error), 'Error: 原始诊断：作者原文 / texte {p1}')
  assert.equal(error.message.includes('原始诊断'), true)
  assert.equal(JSON.stringify(error), '{}')
  assert.ok('formatNative' in error && typeof error.formatNative === 'function')
  const formatNative = error.formatNative.bind(error)
  assert.throws(() => formatNative('en'), /I18N_LOCALE_NOT_PREPARED/)
  assert.equal(formatProjectCopyText(undefined, '/source_000000000000000000000000', '原始指令'), '原始指令')
  assert.throws(() => readPreparedProjectCopy('en'), /I18N_LOCALE_NOT_PREPARED/)
  assert.throws(() => formatProjectCopyText('en', '/source_000000000000000000000000', '原始指令', { p0: 'author' }), /I18N_LOCALE_NOT_PREPARED/)
  parameters.p0 = 'later mutation'
  installProjectCopyReader(fixtureReader)
  assert.equal(error.formatNative('en'), 'en: 作者原文 / texte {p1}')
  assert.equal(error.formatNative('fr'), 'fr: 作者原文 / texte {p1}')
  assert.equal(error.message, '原始诊断：作者原文 / texte {p1}')
  assert.equal(formatProjectCopyText('en', '/source_000000000000000000000000', '原始指令', { p0: 'texte / 作者 {p1}' }), 'en: texte / 作者 {p1}')
  assert.equal(readPreparedProjectCopy('fr').text('/source_000000000000000000000000', { p0: 'texte' }), 'fr: texte')
})

test('structured output failures retain evidence and render native messages in a pure Node host', async () => {
  const result = await build({ entryPoints: ['src/lib/agent/structured-output-pipeline.ts'], bundle: true, write: false,
    platform: 'node', format: 'esm', target: 'es2020', logLevel: 'silent' })
  const source = result.outputFiles[0].text
  assert.doesNotMatch(source, /import\.meta\.glob|indexedDB|window\.|localStorage|from ['"]react/)
  const { parseStructuredOutputV1, StructuredOutputPipelineErrorV1, StructuredOutputRepairFailedErrorV1, structuredOutputFailureEvidenceV1 } =
    await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
  let failure
  try { parseStructuredOutputV1({ raw: '', contract: { version: 1, schemaId: 'test.native', target: 'test', root: 'object', maxChars: 4096 },
    parse: (/** @type {unknown} */ value) => value }) }
  catch (error) { failure = error }
  assert.ok(failure instanceof Error)
  assert.equal(failure instanceof StructuredOutputPipelineErrorV1, true)
  assert.ok('formatNative' in failure && typeof failure.formatNative === 'function' && 'retryable' in failure)
  const legacy = failure.message, serialized = JSON.stringify(failure)
  assert.match(failure.formatNative('en'), /JSON/)
  assert.doesNotMatch(failure.formatNative('en'), /\p{Script=Han}/u)
  assert.notEqual(failure.formatNative('fr'), failure.formatNative('en'))
  assert.equal(failure.message, legacy)
  assert.equal(JSON.stringify(failure), serialized)
  assert.equal(failure.retryable, true)
  const run = structuredOutputFailureEvidenceV1(failure)
  assert.ok(run)
  const stopped = new StructuredOutputRepairFailedErrorV1(run), original = JSON.stringify(stopped)
  assert.match(stopped.formatNative('en'), /Automatic calls have stopped/)
  assert.equal(stopped.formatNative('zh-CN'), stopped.message)
  assert.equal(JSON.stringify(stopped), original)
  assert.equal(stopped.runEvidence, run)
})
