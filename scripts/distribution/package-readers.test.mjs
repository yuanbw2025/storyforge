import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import JSZip from 'jszip'

const require = createRequire(import.meta.url)

test('desktop and native packaging tools share the same working XML plist implementation', async t => {
  const data = {
    CFBundleIdentifier: 'com.example.storyforge',
    CFBundleDisplayName: 'Story & Map <Demo>',
    CFBundleShortVersionString: '1.2.3',
    NSAppTransportSecurity: { NSAllowsLocalNetworking: true },
    CFBundleURLTypes: [{ CFBundleURLSchemes: ['storyforge'] }],
  }
  for (const name of ['@capacitor/cli', '@electron/osx-sign', '@electron/universal', 'app-builder-lib', 'native-run', 'simple-plist']) {
    const consumer = createRequire(require.resolve(`${name}/package.json`))
    assert.equal(consumer.resolve('plist'), require.resolve('plist'), name)
    const plist = consumer('plist')
    assert.deepEqual(plist.parse(plist.build(data)), data, name)
  }
  const root = await mkdtemp(join(tmpdir(), 'storyforge-plist-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const file = join(root, 'Info.plist')
  const { savePlistFile, parsePlistFile } = require('app-builder-lib/out/util/plist.js')
  await savePlistFile(file, data)
  assert.deepEqual(await parsePlistFile(file), data)
  // The CommonJS export is the default object in the declaration file.
  const simple = /** @type {typeof import('simple-plist').default} */ (require(require.resolve('simple-plist')))
  assert.equal(typeof simple.parse, 'function')
  assert.equal(typeof simple.stringify, 'function')
  assert.deepEqual(simple.parse(await readFile(file)), data)
  assert.deepEqual(simple.parse(simple.stringify(data)), data)
})

test('the browser DOCX reader keeps the original text and a separate heading projection', async () => {
  const doc = new JSZip()
  doc.file('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  doc.file('_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
  doc.file('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Chapter 1</w:t></w:r></w:p>' +
    '<w:p><w:r><w:t>A &amp; B 🌙</w:t></w:r></w:p></w:body></w:document>')
  const input = { arrayBuffer: await doc.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' }) }
  const reader = /** @type {typeof import('mammoth')} */ (require(require.resolve('mammoth/mammoth.browser.js')))
  assert.equal((await reader.extractRawText(input)).value, 'Chapter 1\n\nA & B 🌙\n\n')
  const html = await reader.convertToHtml(input)
  assert.equal(html.value, '<h1>Chapter 1</h1><p>A &amp; B 🌙</p>')
  await assert.rejects(reader.extractRawText({ arrayBuffer: new ArrayBuffer(0) }))
})
