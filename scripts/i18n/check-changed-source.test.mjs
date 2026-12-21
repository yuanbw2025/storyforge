import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import test from 'node:test'
import { URL } from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import ts from 'typescript'
import { addedLiterals, checkChangedSource, codeLiterals, parseReviews, sourceArea, textLiterals } from './check-changed-source.mjs'

/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {string} text */
const literals = text => codeLiterals('component.tsx', text, ts)

test('only the generated runtime objective catalog is a validated resource', () => {
  assert.equal(sourceArea('src/i18n/chat-runtime-objective-frames.json'), 'validated-language-resource')
  assert.equal(sourceArea('src/i18n/chat-runtime-objective-frames-copy.json'), 'product-source')
})

for (const [name, source] of [
  ['direct Chinese copy', 'const label = "保存"'],
  ['escaped Chinese copy', 'const label = "\\u4fdd\\u5b58"'],
  ['multiline prompt instruction', 'const prompt = `Write the next scene.\nKeep the author ending.`'],
  ['JSX child', 'const x = <button>Save</button>'],
  ['JSX child expression', 'const x = <button>{"Save"}</button>'],
  ['accessible name', 'const x = <input aria-label="Name" />'],
  ['UI property', 'const x = { label: "Name" }'],
  ['direct button caption', 'button.textContent = "Save"'],
  ['imperative accessible name', 'button.setAttribute("aria-label", "Save")'],
  ['imperative placeholder', 'editor.setAttribute("data-placeholder", "Write")'],
  ['error message', 'throw new Error("Unavailable")'],
  ['interpolated prompt text', 'const x = `请写${title}的场景`'],
]) test('detects ' + name + ' without evaluating code', () => {
  const rows = literals(source)
  assert.ok(rows.length > 0)
  assert.ok(rows.every(row => /^[a-f0-9]{64}$/.test(row.hash) && row.line >= 1))
  assert.equal(JSON.stringify(rows).includes('保存'), false)
})

test('comments, imports, machine keys, style helpers and translated lookups do not become UI strings', () => {
  assert.deepEqual(literals('// 保存\nimport x from "./a long path"; const load = () => import("./locales/en.md?raw"); const a = { "machine key": 1, name: "outline.plan" }; const namespace="domain:node-catalog"; const b = <div className="flex gap-2">{t("common.save")}</div>; const c=cn("flex gap-2", "text-red-500"); const d=<input type="text" className={`flex gap-2 ${color}`} />; throw new Error("E_MISSING");'), [])
})

test('checks the language of new displayed dates and counts without touching identifiers or original games', () => {
  const code = `const row = <div title={when.toLocaleDateString()}>
    {count.toLocaleString()}<Message params={{ p0: when.toLocaleTimeString(undefined, options) }}/>
  </div>`
  const inspect = /** @param {string} text */ text => codeLiterals('src/components/home/Results.tsx', text, ts)
  const found = inspect(code)
  assert.deepEqual(found.map(item => item.kind), Array(3).fill('implicit-display-locale'))
  assert.deepEqual(addedLiterals(found, inspect(code)), [])
  assert.deepEqual(inspect(`<span data-id={id.toLocaleString()} onClick={() => update(n.toLocaleString())}>
    {count.toLocaleString(lang)}<time>{when.toLocaleTimeString(getLang(), options)}</time>
  </span>`), [])
  for (const file of ['src/pages/AphelionPage.tsx', 'src/components/text-game/BuiltinGameShelf.tsx', 'tests/fixture.tsx']) {
    assert.deepEqual(codeLiterals(file, code, ts), [])
  }
})

test('direct DOM checks ignore machine attributes, comparisons, translated values and caller input', () => {
  assert.deepEqual(literals(`
    input.setAttribute("role", "textbox")
    input.setAttribute("data-state", "open")
    input.setAttribute("aria-hidden", "false")
    input.setAttribute("aria-label", copy.text("/source_035c212fa6d40f5aaa1a182b"))
    if (node.textContent === "Name") button.textContent = item.name
    input.placeholder = getPlaceholder()
  `), [])
})

test('retains per-file multiplicity and decoded value identity, while detecting edits and duplication', () => {
  const old = literals('const a="保存",b="原文"'), same = literals('const c="\\u4fdd\\u5b58",b="原文"')
  assert.deepEqual(addedLiterals(old, same), [])
  assert.equal(addedLiterals(old, literals('const a="保存",b="保存",c="新文字"')).length, 2)
  assert.equal(addedLiterals(literals('const a="Hello there"'), literals('const a="Hello friend"')).length, 1)
})

test('non-code scan detects encoded Han and binds the complete changed line', () => {
  for (const source of ['<p>&#x4fdd;&#x5b58;</p>', 'content: "\\4fdd \\5b58";', '<p>%E4%BF%9D%E5%AD%98</p>', '<p>\\uD840\\uDC00</p>']) assert.ok(textLiterals(source).length)
  assert.equal(addedLiterals(textLiterals('保存 A'), textLiterals('保存 B')).length, 1)
})

test('the incremental gate checks controls next to original titles', () => {
  const file = 'src/components/short-novel/ShortNovelShowcase.tsx'
  const code = "export const SHORT_NOVEL_SHOWCASES = [{title:'原作', promise:'内容'}]; const button = <button>复制</button>"
  assert.equal(codeLiterals(file, code, ts).length, 1)
  assert.equal(codeLiterals('src/Other.tsx', code, ts).length, 3)
})

test('the active matrix covers application routes and controls without scheduling bundled titles or sample files', () => {
  const matrix = JSON.parse(fs.readFileSync(new URL('../../docs/roadmap/internationalization-work-matrix.json', import.meta.url), 'utf8'))
  const app = fs.readFileSync(new URL('../../src/App.tsx', import.meta.url), 'utf8')
  const source = ts.createSourceFile('App.tsx', app, ts.ScriptTarget.Latest, true)
  const expected = new Set()
  /** @param {import('typescript').Node} node */
  function visit(node) {
    if ((ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && node.tagName.getText(source) === 'Route') {
      const attrs = node.attributes.properties.filter(ts.isJsxAttribute)
      const route = attrs.find(attr => attr.name.getText(source) === 'path')?.initializer
      const element = attrs.find(attr => attr.name.getText(source) === 'element')?.initializer
      const page = element?.getText(source).match(/<([A-Z]\w+Page)\b/)?.[1]
      if (route && ts.isStringLiteral(route) && (!page || sourceArea(`src/pages/${page}.tsx`) !== 'bundled-game')) {
        expected.add(route.text)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  const actual = new Set()
  for (const { path } of matrix.appRoutes) actual.add(path)
  assert.deepEqual(actual, expected)
  for (const row of [...matrix.products, ...matrix.surfaces]) {
    for (const file of row.sources) {
      for (const candidate of [file, file + '/']) {
        assert.ok(!['example-work', 'bundled-game'].includes(sourceArea(candidate)), file)
      }
    }
  }
  for (const product of matrix.products) assert.ok(actual.has(product.entryRoute), product.productId)
})

test('the active matrix follows product model entry points and their registered callers', () => {
  const matrix = JSON.parse(fs.readFileSync(new URL('../../docs/roadmap/internationalization-work-matrix.json', import.meta.url), 'utf8'))
  assert.equal(matrix.aiEntrySource, 'src/lib/agent/ai-entry-registry.json')
  const registry = JSON.parse(fs.readFileSync(new URL('../../src/lib/agent/ai-entry-registry.json', import.meta.url), 'utf8'))
  const recorded = new Map()
  for (const entry of matrix.aiCollections.entries) {
    assert.equal(recorded.has(entry.entryId), false, entry.entryId)
    recorded.set(entry.entryId, entry)
  }
  for (const entry of registry.entries) {
    if (entry.entryKind === 'evaluation') continue
    const callers = []
    for (const file of entry.allowedCallers) if (sourceArea(file) === 'product-source') callers.push(file)
    if (!callers.length) continue
    const row = recorded.get(entry.entryId)
    assert.ok(row, entry.entryId)
    assert.deepEqual([...row.callers].sort(), callers.sort(), entry.entryId)
    assert.equal(row.boundary, entry.executionBoundary, entry.entryId)
  }
})

test('retains original examples but still checks the product reader and authoring UI', () => {
  for (const file of ['src/components/examples/originals.json', 'public/demo-assets/last-letter/player.js',
    'showcase/comic/before-rain-stops/source-novel.md', 'showcase/motion-drama/last-train-echo/seedance-execution-pack.md']) {
    assert.equal(sourceArea(file), 'example-work', file)
  }
  for (const file of ['src/components/short-novel/ShortNovelShowcase.tsx', 'src/components/examples/ExampleLibrary.tsx',
    'showcase/comic/reader.ts']) assert.equal(sourceArea(file), 'product-source', file)
})

test('dispositions cover native/client/player/public sources and explicitly separate validated resources and engineering evidence', () => {
  for (const file of ['src/App.tsx', 'public/players/player.html', 'android/app/src/main/res/values/strings.xml', 'android/app/src/main/java/com/storyforge/client/ClientLanguage.java', 'android/app/src/main/assets/other.json', 'packaging/x.svg', 'website-docs/start.md', 'tools/runtime/player.ts', 'examples/demo.json', 'showcase/x.tsx', 'ui-preview/index.tsx', 'scripts/desktop/start.sh']) assert.equal(sourceArea(file), 'product-source', file)
  for (const file of ['src/i18n/domains/test/fr.json', 'src/i18n/locales/zh-CN.json', 'src/i18n/prompts/es.json', 'src/i18n/emergency.json', 'i18n/translations.json', 'scripts/desktop/locales.json', 'android/app/src/main/assets/storyforge-native-locales.json']) assert.equal(sourceArea(file), 'validated-language-resource', file)
  for (const host of ['project-copy', 'project-copy-player']) {
    for (const name of ['0', '7h', 'fh']) {
      assert.equal(sourceArea(`src/i18n/${host}/zh-CN/${name}.json`), 'validated-language-resource')
    }
    for (const name of ['7hh', 'gg', 'g', 'hh', 'aa', '1h-copy']) {
      assert.equal(sourceArea(`src/i18n/${host}/zh-CN/${name}.json`), 'product-source')
    }
    assert.equal(sourceArea(`src/i18n/${host}/xx/7h.json`), 'product-source')
  }
  assert.equal(sourceArea('src/i18n/new-source.ts'), 'product-source')
  assert.equal(sourceArea('src/i18n/domains/test/not-a-locale.json'), 'product-source')
  assert.equal(sourceArea('tests/fixtures/original.json'), 'engineering-evidence')
  assert.equal(sourceArea('android/app/src/test/java/com/storyforge/client/ClientLanguageTest.java'), 'engineering-evidence')
  assert.equal(sourceArea('android/app/src/androidTest/java/com/storyforge/client/ClientStorageTest.java'), 'engineering-evidence')
  assert.equal(sourceArea('docs/guides/I18N.md'), 'engineering-evidence')
  for (const locale of ['en', 'fr', 'de', 'it', 'es']) assert.equal(sourceArea('website-docs/' + locale + '/guide.md'), 'validated-language-resource')
  assert.equal(sourceArea('website-docs/guide.md'), 'product-source')
  assert.equal(sourceArea('website-docs/pt/guide.md'), 'product-source')
  assert.equal(sourceArea('website-docs/.vitepress/check-feedback.mjs'), 'engineering-evidence')
  assert.equal(sourceArea('website-docs/.vitepress/project-doc-theme.mjs'), 'product-source')
  assert.equal(sourceArea('public/workshop/fr/storyforge-plugin-author.zip'), 'validated-language-resource')
  assert.equal(sourceArea('website-docs/public/downloads/workshop/zh-CN/developer-prompt.txt'), 'validated-language-resource')
  assert.equal(sourceArea('public/workshop/fr/unrelated.zip'), 'product-source')
  assert.equal(sourceArea('public/workshop/pt/developer-prompt.txt'), 'product-source')
})

test('declarative resource addresses are identities; ordinary title strings remain checked', () => {
  assert.deepEqual(literals('const x={title:"/source_0123456789abcdef01234567"}'), [])
  assert.equal(literals('const x={title:"/source_not_a_valid_key"}').length, 1)
  assert.equal(literals('const x={title:"Main navigation"}').length, 1)
})

/** @param {(repo: {root: string, write: (file: string, value: string | Buffer) => void, git: (...args: string[]) => string, commit: () => string, base: string}) => Promise<void>} action */
async function withRepository(action) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storyforge-i18n-source-'))
  /** @param {string[]} args */
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim()
  /** @param {string} file @param {string | Buffer} value */
  const write = (file, value) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), value) }
  const commit = () => { git('add', '.'); git('-c', 'user.name=Source Test', '-c', 'user.email=source-test@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'fixture'); return git('rev-parse', 'HEAD') }
  try { git('init', '-q'); write('src/label.ts', 'export const label="旧文案"\n'); const base = commit(); await action({ root, write, git, commit, base }) }
  finally { fs.rmSync(root, { recursive: true, force: true }) }
}

test('flags a dynamic resource key even with unchanged wording and accepts its repair', () => withRepository(async ({ root, write, commit, base }) => {
  const file = 'src/label.ts'
  const imports = "import {formatProjectCopyText as text} from './i18n/project-copy-value'\n"
  write(file, imports + 'export const label = text(locale, key, "旧文案")\n')
  const broken = commit()
  await assert.rejects(checkChangedSource(root, base), /src\/label\.ts I18N_PROJECT_BINDING_KEY_INVALID/)
  write(file, imports + 'export const label = text(locale, "/source_0123456789abcdef01234567", "旧文案")\n')
  assert.equal((await checkChangedSource(root, broken, { worktree: true })).issues.length, 0)
  write(file, imports + 'export const label = text(locale, "/source_0123456789abcdef01234567", original)\n')
  await assert.rejects(checkChangedSource(root, broken, { worktree: true }), /I18N_PROJECT_BINDING_DIAGNOSTIC_DYNAMIC/)
}))

test('real Git merge-tree comparison ignores dirty editor bytes and distinguishes new, changed, removed and untracked files', () => withRepository(async ({ root, write, git, commit, base }) => {
  write('src/label.ts', 'export const label="修改文案"\n')
  write('src/new.ts', 'export const prompt="Write a short story"\n')
  commit()
  write('src/label.ts', 'export const label=t("label")\n')
  write('src/local.ts', 'export const label="本地文案"\n')
  const committed = await checkChangedSource(root, base)
  assert.deepEqual(committed.issues.map(row => row.file), ['src/label.ts', 'src/new.ts'])
  const worktree = await checkChangedSource(root, base, { worktree: true })
  assert.deepEqual(worktree.issues.map(row => row.file), ['src/local.ts', 'src/new.ts'])
  fs.unlinkSync(path.join(root, 'src/new.ts')); git('rm', '--cached', 'src/new.ts')
  assert.equal((await checkChangedSource(root, base, { worktree: true })).issues.some(row => row.file === 'src/new.ts'), false)
  await assert.rejects(checkChangedSource(root, 'not-a-valid-ref'))
}))

test('binary assets require exact current-content review with current independent evidence; stale proofs cannot authorize copy', () => withRepository(async ({ root, write, commit, base }) => {
  const content = Buffer.from([0, 1, 2, 255]), evidence = 'No language content in this isolated fixture.'
  write('public/icon.bin', content); write('tests/asset-proof.txt', evidence); commit()
  assert.equal((await checkChangedSource(root, base)).issues[0].kind, 'binary-or-encoding-review')
  const entry = { file: 'public/icon.bin', contentHash: sha(content), literalHash: sha(content), count: 1, category: 'nonlinguistic-asset', reason: 'The fixture bytes contain no language text.', evidence: [{ path: 'tests/asset-proof.txt', sha256: sha(evidence) }] }
  write('scripts/i18n/source-reviews.json', JSON.stringify({ schema: 'storyforge-i18n-source-reviews.v1', entries: [entry] })); commit()
  assert.equal((await checkChangedSource(root, base)).issues.length, 0)
  write('tests/asset-proof.txt', evidence + 'changed'); commit()
  await assert.rejects(checkChangedSource(root, base), /STALE_EVIDENCE/)
}))

test('review counts cannot cover extra copies or changed content', () => withRepository(async ({ root, write, commit, base }) => {
  const content = 'const a="协议",b="协议"', evidence = 'Canonical machine identity fixture, not a display label.'
  write('src/label.ts', content); write('tests/contract.txt', evidence)
  const literalHash = literals(content)[0].hash
  write('scripts/i18n/source-reviews.json', JSON.stringify({ schema: 'storyforge-i18n-source-reviews.v1', entries: [{ file: 'src/label.ts', contentHash: sha(content), literalHash, count: 1, category: 'machine-contract', reason: 'Stable machine identity retained under the original contract.', evidence: [{ path: 'tests/contract.txt', sha256: sha(evidence) }] }] })); commit()
  assert.equal((await checkChangedSource(root, base)).issues.length, 1)
  write('src/label.ts', content + ';const c="协议"'); commit()
  assert.equal((await checkChangedSource(root, base)).issues.length, 3)
}))

test('source and evidence symlinks are refused in both committed and working trees, including broken links', () => withRepository(async ({ root, write, commit, base }) => {
  write('tests/original.txt', '作者原文')
  fs.symlinkSync('../tests/original.txt', path.join(root, 'src/symlink.ts')); commit()
  await assert.rejects(checkChangedSource(root, base), /NON_FILE/)
  await assert.rejects(checkChangedSource(root, base, { worktree: true }), /NON_FILE/)
  fs.unlinkSync(path.join(root, 'src/symlink.ts')); fs.symlinkSync('missing.ts', path.join(root, 'src/symlink.ts'))
  await assert.rejects(checkChangedSource(root, base, { worktree: true }), /NON_FILE/)
}))

test('invalid, duplicate and path-escaping review entries are rejected', () => {
  const entry = { file: 'src/x.ts', contentHash: 'a'.repeat(64), literalHash: 'b'.repeat(64), count: 1, category: 'machine-contract', reason: 'Stable identity protected by contract evidence.', evidence: [{ path: 'tests/x.ts', sha256: 'c'.repeat(64) }] }
  const wrap = /** @param {unknown[]} entries */ entries => ({ schema: 'storyforge-i18n-source-reviews.v1', entries })
  assert.equal(parseReviews(wrap([entry])).length, 1)
  for (const value of [null, wrap([{ ...entry, count: 0 }]), wrap([{ ...entry, category: 'display-copy' }]), wrap([{ ...entry, evidence: [] }]), wrap([{ ...entry, file: '../private' }]), wrap([{ ...entry, evidence: [{ path: '/private', sha256: 'c'.repeat(64) }] }]), wrap([entry, entry])]) assert.throws(() => parseReviews(value))
})

test('a locale rule review never exempts a newly added display literal', () => withRepository(async ({root,write,commit,base}) => {
  const source = 'const title="新增标题"', evidence = 'Reviewed parser rule compatibility, not display copy.'
  write('src/label.ts',source);write('tests/rule-review.txt',evidence)
  write('scripts/i18n/source-reviews.json',JSON.stringify({schema:'storyforge-i18n-source-reviews.v1',entries:[{
    file:'src/label.ts',contentHash:sha(source),literalHash:literals(source)[0].hash,count:1,category:'locale-rule',
    reason:'Reviewed matcher compatibility cannot exempt a product display literal.',evidence:[{path:'tests/rule-review.txt',sha256:sha(evidence)}],
  }]}));commit()
  assert.equal((await checkChangedSource(root,base)).issues.length,1)
}))
