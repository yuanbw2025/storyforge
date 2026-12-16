import assert from 'node:assert/strict'
import test from 'node:test'
import { build } from 'esbuild'
import { Buffer } from 'node:buffer'
import { formatMessage } from '../../src/i18n/message-contract.mjs'

let moduleId = 0
/** @returns {Promise<typeof import('../../src/i18n/project-copy-value.js') & typeof import('../../src/i18n/project-copy-transfer.js')>} */
async function engine() {
  const result = await build({ stdin: { resolveDir: process.cwd(), contents: `export * from './src/i18n/project-copy-value'; export * from './src/i18n/project-copy-transfer'` },
    bundle: true, write: false, platform: 'node', format: 'esm', target: 'es2020', logLevel: 'silent' })
  const source = result.outputFiles[0].text
  assert.doesNotMatch(source, /import\.meta\.glob|indexedDB|window\.|localStorage|from ['"]react/)
  return import('data:text/javascript;base64,' + Buffer.from(source).toString('base64') + '#transfer-' + moduleId++)
}
const a = '/source_000000000000000000000000', b = '/source_111111111111111111111111', separator = '/source_222222222222222222222222'

test('structured clone retains nested message/path/join identities and exact legacy diagnostics without loading resources', async () => {
  const m = await engine(), author = 'Author 原文 {keep} 😀'
  const field = new m.ProjectCopyText(a, '固定字段'), path = m.projectCopyPath(['', '[', '].key'], [field, '3'])
  const body = new m.ProjectCopyText(b, `固定字段[3].key 无效：${author}`, { p0: path, p1: author })
  const joined = m.joinProjectCopyMessages([body, body], new m.ProjectCopyText(separator, '；'))
  const error = new m.ProjectCopyDiagnosticError(joined, '[machine:code] '), raw = error.message, json = JSON.stringify(error)
  const transfer = structuredClone(m.projectCopyDiagnosticTransferV1(error))
  const restored = new m.ProjectCopyDiagnosticError(m.readProjectCopyDiagnosticTransferV1(transfer, raw))
  assert.equal(restored.message, raw); assert.equal(JSON.stringify(restored), json)
  assert.throws(() => restored.formatNative('en'), /I18N_LOCALE_NOT_PREPARED/)
  m.installProjectCopyReader(locale => ({
    text: (key, params) => formatMessage(locale, key,
      key === a ? (locale === 'fr' ? 'Champ' : 'Field') : key === b ? '{p0} invalid: {p1}' : '; ', params),
  }))
  assert.equal(restored.formatNative('en'), `[machine:code] Field[3].key invalid: ${author}; Field[3].key invalid: ${author}`)
  assert.match(restored.formatNative('fr'), /Champ\[3\]\.key/)
  assert.equal(restored.message, raw); assert.equal(error.message, raw); assert.equal(JSON.stringify(error), json)
  const plainPath = m.projectCopyPath(['', '[', ']'], ['author', '0'])
  const plainError = new m.ProjectCopyError(b, 'author[0] invalid', { p0: plainPath, p1: '' })
  assert.equal(String(m.readProjectCopyDiagnosticTransferV1(structuredClone(m.projectCopyDiagnosticTransferV1(plainError)), plainError.message)), plainError.message)
})

test('unknown external diagnostics stay untagged and empty joins keep original fallback behavior', async () => {
  const m = await engine(), author = '作者 diagnostic / texte'
  assert.equal(m.projectCopyDiagnosticTransferV1(Error(author)), undefined)
  assert.equal(m.projectCopyDiagnosticTransferV1(new m.ProjectCopyDiagnosticError(author)), undefined)
  const changed = new m.ProjectCopyDiagnosticError(new m.ProjectCopyText(a, 'fixed'))
  changed.message = author
  assert.equal(m.projectCopyDiagnosticTransferV1(changed), undefined)
  class Unsupported extends m.ProjectCopyFragment {
    formatNative() { return this.original }
    /** @returns {never} */
    toTransferV1() { throw Error('unsupported metadata') }
  }
  const unsupported = new m.ProjectCopyError(a, author, { p0: Reflect.construct(Unsupported, [author]) })
  assert.equal(m.projectCopyDiagnosticTransferV1(unsupported), undefined)
  assert.equal(unsupported.message, author)
  assert.equal(m.joinProjectCopyMessages([], '; '), '')
  assert.equal(m.joinProjectCopyMessages([''], '; '), '')
  const source = new m.ProjectCopyError(a, 'fixed')
  const restored = m.readProjectCopyDiagnosticTransferV1(structuredClone(m.projectCopyDiagnosticTransferV1(source)), 'fixed')
  assert.equal(String(restored), 'fixed')
})

test('malformed metadata, cycles, mismatched originals and invalid identities cannot replace a worker diagnostic', async () => {
  const m = await engine(), message = { kind: 'text', key: a, original: 'fixed', params: {} }, envelope = { version: 1, message }
  /** @type {{kind: string; values: unknown[]}} */
  const cyclic = { kind: 'parts', values: [] }
  cyclic.values.push(cyclic)
  for (const invalid of [null, { message }, { ...envelope, version: 2 }, { ...envelope, extra: true },
    { version: 1, message: { ...message, key: 'source_wrong' } }, { version: 1, message: { ...message, params: [] } },
    { version: 1, message: { ...message, extra: true } }, { version: 1, message: { kind: 'other', values: [] } },
    { version: 1, message: { kind: 'parts', values: [false] } }, { version: 1, message: cyclic }]) {
    assert.throws(() => m.readProjectCopyDiagnosticTransferV1(invalid, 'fixed'), /I18N_COPY_DIAGNOSTIC_TRANSFER_INVALID/)
  }
  assert.throws(() => m.readProjectCopyDiagnosticTransferV1(envelope, 'different'), /I18N_COPY_DIAGNOSTIC_TRANSFER_INVALID/)
})

test('parameter names remain own data without prototype writes', async () => {
  const m = await engine(), params = Object.fromEntries([['__proto__', 'author'], ['constructor', 'author']])
  const message = new m.ProjectCopyError(a, 'fixed', params)
  const restored = m.readProjectCopyDiagnosticTransferV1(structuredClone(m.projectCopyDiagnosticTransferV1(message)), 'fixed')
  m.installProjectCopyReader(() => ({
    text: (_key, values) => String(values?.['__proto__']) + '/' + String(values?.['constructor']),
  }))
  assert.equal(restored.formatNative('en'), 'author/author')
  assert.equal(Object.getOwnPropertyDescriptor(Object.prototype, 'author'), undefined)
})
