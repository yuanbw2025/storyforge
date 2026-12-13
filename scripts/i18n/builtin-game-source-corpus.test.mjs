import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { build } from 'esbuild'
import { collectBuiltinGameScript, isBuiltinGameOriginal } from './builtin-game-source-corpus.mjs'
import { collectRepositorySource, sourceDisposition } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'

/** @param {string} text */
const sha = text => createHash('sha256').update(text).digest('hex')

test('embedded binary payloads stay exact controls while neighboring captions and invalid textual encodings remain visible to the collector', () => {
  const source = JSON.stringify({ media: [{ dataBase64: Buffer.from('fixed binary bytes'.repeat(2000)).toString('base64'), caption: '内置封面说明' }], invalid: { dataBase64: '这段不是二进制编码' } })
  const result = collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: [{ path: 'public/games/fog-harbor/game.json', sha256: sha(source), area: 'application', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
  assert.equal(Reflect.get(result.indexed[0], 'retainedTokens').filter((/** @type {{kind:string}} */ r) => r.kind === 'json-base64-payload-identity').length, 1)
  assert.deepEqual(result.rows.map(row => row[2]).sort(), ['内置封面说明', '这段不是二进制编码'].sort())
})

test('only shipped builtin originals are reclassified; author storage and imported packages remain outside this rule', () => {
  for (const path of ['src/lib/aphelion/story/chapter1.txt', 'src/lib/tidemark/story/act1.txt',
    'src/content/mist-harbor/story.ts', 'src/content/salt-ridge/showcase-package.ts', 'public/games/catalog.json', 'public/games/fog-harbor/game.json']) {
    assert.equal(isBuiltinGameOriginal(path), true)
    assert.equal(sourceDisposition(path, 'text-scanned'), 'project-source')
  }
  for (const path of ['author/story.txt', 'src/lib/other/story/chapter1.txt', 'public/games/custom/game.json',
    'showcase/short-novel/sample/story.md', 'backup.storyforge-product.json', 'examples/world-map-atlas/demo/project.json.gz']) {
    assert.equal(isBuiltinGameOriginal(path), false)
  }
  assert.equal(sourceDisposition('public/games/custom/game.json', 'text-scanned'), 'authored-work-retained')
})

test('script records preserve scene and speaker controls, complete prose, CRLF and UTF-16 source positions', () => {
  const source = '  @@ entry\r\n  _|  😀 原文 {keep}  \r\nlin|我会保留 | 这个符号。\r\n@@ end\nlin|再见。\n'
  const result = collectBuiltinGameScript('src/lib/aphelion/story/sample.txt', source)
  assert.deepEqual(result.records.map(r => [r.text, r.builtinBeat]), [
    ['😀 原文 {keep}', { beatKey: 'entry.b0', nodeKey: 'entry', speakerKey: null }],
    ['我会保留 | 这个符号。', { beatKey: 'entry.b1', nodeKey: 'entry', speakerKey: 'lin' }],
    ['再见。', { beatKey: 'end.b0', nodeKey: 'end', speakerKey: 'lin' }],
  ])
  for (const r of result.records) assert.equal(source.slice(r.start, r.end), r.text)
  assert.equal(result.retained.filter(r => r.kind === 'builtin-game-scene-identity').length, 2)
  for (const invalid of ['_|缺少场景', '@@ entry\n无分隔符', '@@ entry\n_|  ', '@@ entry\n_|正文\n@@ entry\n_|重复场景']) {
    assert.throws(() => collectBuiltinGameScript('src/lib/aphelion/story/sample.txt', invalid))
  }
})

test('an original-file preservation review does not erase builtin copy from the translation inventory', () => {
  const path = 'src/lib/aphelion/story/sample.txt', source = '@@ intro\n_|内置示例完整正文。\nplayer|原文花括号 {原样}。\n', hash = sha(source)
  const result = collectRepositorySource({ table: { rows: [] },
    files: [{ path, sha256: hash, area: 'application', status: 'text-scanned', han: findHan(source) }], readFile: () => source,
    reviews: new Map([[path, [{ category: 'author-original', count: 1, contentHash: hash, literalHash: hash }]]]) })
  assert.equal(result.indexed[0].disposition, 'project-source')
  assert.equal(result.indexed[0].occurrences.length, 2)
  assert.equal(result.rows.length, 2)
  assert.ok(result.rows.some(row => row[2] === '原文花括号 {{原样}}。'))
  assert.deepEqual(result.indexed[0].uncollectedHanSpans, [])
  assert.deepEqual(result.indexed[0].uncollectedHanLines, [])
})

test('every shipped Aphelion and Tidemark beat matches the actual unchanged runtime parser', async () => {
  const bundled = await build({ entryPoints: ['src/lib/builtin-adventure/script.ts'], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' })
  const { parseAuthoredScript } = await import('data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].text).toString('base64'))
  let files = 0, beats = 0
  for (const directory of ['src/lib/aphelion/story', 'src/lib/tidemark/story']) for (const name of fs.readdirSync(directory).filter(name => name.endsWith('.txt'))) {
    const path = directory + '/' + name, source = fs.readFileSync(path, 'utf8'), records = collectBuiltinGameScript(path, source).records
    const cast = Object.fromEntries(records.filter(r => r.builtinBeat.speakerKey).map(r => [r.builtinBeat.speakerKey, {}]))
    const actual = parseAuthoredScript(source, cast)
    assert.deepEqual(records.map(r => ({ ...r.builtinBeat, text: r.text })), actual.map((/** @type {{beatKey:string,nodeKey:string,speakerKey:string|null,text:string}} */ r) => ({ beatKey: r.beatKey, nodeKey: r.nodeKey, speakerKey: r.speakerKey, text: r.text })), path)
    files++; beats += records.length
  }
  assert.equal(files, 17); assert.equal(beats, 1919)
})
