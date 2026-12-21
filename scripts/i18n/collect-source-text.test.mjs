import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { collectCodeText, collectRepositorySource, sourceDisposition, applyLocaleRuleReviews } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import { createHash } from 'node:crypto'
import { formatMessage } from '../../src/i18n/message-contract.mjs'
import { inspectSourceMessage } from './translation-controls.mjs'
import { sourceArea } from './check-changed-source.mjs'

/** @typedef {import('./collect-source-text.mjs').SourceTable} SourceTable */
/** @typedef {import('./collect-source-text.mjs').SourceReview} SourceReview */
/** @typedef {import('./collect-source-text.mjs').IndexedSource} IndexedSource */
/** @typedef {import('./translation-table.mjs').TranslationRow} TranslationRow */
/** @typedef {import('./inventory.mjs').Hit} HanHit */

/** @template T @param {T | null | undefined} value @returns {T} */
function required(value) {
  assert.ok(value !== null && value !== undefined)
  return value
}

/** @param {IndexedSource} file */
function retainedTokens(file) {
  return required(file.retainedTokens)
}

test('inventories internal governance documents without treating public guides or generated labels as internal', () => {
  const internal = [
    'docs/PROJECT-MASTER-CHARTER.md', 'docs/DOCUMENT-AUTHORITY.md', 'docs/CONTEXT-ROUTING.md',
    'docs/ARCHITECTURE.md', 'docs/DATA-GOVERNANCE.md', 'docs/HARNESS-QUALITY-STANDARD.md',
    'docs/ENGINEERING-QUALITY-STANDARD.md', 'docs/COLLAB-WORKFLOW.md', 'docs/LOCAL-API-CONFIG.md',
  ]
  const publicCopy = [
    'README.md', 'docs/guides/CLIENT-DISTRIBUTION.md', 'docs/AI-FUNCTIONS-MANUAL.generated.md',
    'website-docs/guides/ARCHITECTURE.md',
  ]
  const text = '启用功能后可以查看帮助。'
  const result = collectRepositorySource({
    table: { rows: [] },
    files: [...internal, ...publicCopy].map(path => ({ path, area: 'docs', status: 'text-scanned', han: findHan(text) })),
    readFile: () => text,
  })
  assert.deepEqual(result.indexed.map(file => file.path), [...internal, ...publicCopy])
  for (const file of result.indexed) {
    if (internal.includes(file.path)) {
      assert.equal(file.disposition, 'engineering-instructions-retained')
      assert.equal(file.occurrences.length, 0)
    } else {
      assert.equal(file.disposition, 'project-source')
      assert.equal(file.occurrences.length, 1)
    }
  }
})

test('mixed reader files keep authored metadata and collect software actions', () => {
  const file = 'src/components/short-novel/ShortNovelShowcase.tsx'
  const code = "export const SHORT_NOVEL_SHOWCASES = [{title:'原作', promise:'内容'}]; const button = <button>复制</button>"
  assert.deepEqual(collectCodeText(file, code).records.map(r => r.text), ['复制'])
})

test('only local constants used exclusively as JSX classes are retained as styling', () => {
  const source = `
    import { transform } from './example';
    const classOnly = 'layout flex grow';
    const conditionalClass = 'active gap-2';
    const shared = 'Display this label';
    const labelForExport = 'Publish the label';
    export { labelForExport as publicLabel };
    export const outside = 'Provide this description';
    const shorthand = 'An option description';
    const record = { shorthand };
    const nested = 'Return this message';
    function prepare() { return transform(nested) }
    const condition = 'Show this condition';
    const view = <><p className={classOnly + (enabled ? conditionalClass : '')} />
      <p className={shared} title={shared} />
      <p className={labelForExport} />
      <p className={outside} />
      <p className={shorthand} />
      <p className={nested} />
      <p className={condition ? 'hidden' : 'inline'} />
    </>;
  `
  const copy = collectCodeText('src/Card.tsx', source, { includeEnglish: true }).records.map(row => row.text)
  assert.ok(!copy.includes('layout flex grow'))
  assert.ok(!copy.includes('active gap-2'))
  for (const value of ['Display this label','Publish the label','Provide this description',
    'An option description','Return this message','Show this condition']) assert.ok(copy.includes(value), value)
  const global = collectCodeText('src/Card.tsx', 'const cls = "Global class value"; const view = <p className={cls} />', { includeEnglish: true })
  assert.ok(global.records.some(row => row.text === 'Global class value'))
})

test('the atlas sample retains original world data and editorial coordinates', () => {
  for (const file of ['examples/world-map-atlas/world.json', 'examples/world-map-atlas/known-world.anchors.json']) {
    assert.equal(sourceArea(file), 'example-work')
    assert.equal(sourceDisposition(file, 'text-scanned'), 'authored-work-retained')
  }
  assert.equal(sourceDisposition('examples/world-map-atlas/demo/project.json.gz', 'archive-indexed'), 'authored-work-retained')
  for (const file of ['examples/world-map-atlas/demo/index.html', 'examples/world-map-atlas/RESEARCH.md',
    'examples/world-map-atlas/other-world.json']) {
    assert.equal(sourceArea(file), 'product-source', file)
    assert.equal(sourceDisposition(file, 'text-scanned'), 'project-source', file)
  }
})

test('sample stories, scripts, comics, video examples and their titles never enter translation', () => {
  const paths = ['showcase/short-novel/book/story.md', 'showcase/screenplay/work/script.fountain',
    'showcase/comic/work/1.png', 'showcase/motion-drama/work/seedance-execution-pack.md',
    'public/demo-assets/last-letter/index.html', 'src/components/examples/originals.json']
  const result = collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: paths.map(path => ({ path, area: 'application', status: 'text-scanned', han: findHan('原作') })),
    readFile: () => assert.fail('Sample content was opened for translation') })
  assert.deepEqual(result.rows, [])
  assert.equal(result.indexed.length, paths.length)
  for (const file of result.indexed) assert.equal(file.disposition, 'authored-work-retained', file.path)
  assert.equal(sourceDisposition('src/components/examples/ExampleLibrary.tsx', 'text-scanned'), 'project-source')
})

test('workflow dispatch choice values are retained without hiding labels and public messages', () => {
  const workflow = '.github/workflows/clients.yml'
  const issueForm = '.github/ISSUE_TEMPLATE/bug.yml'
  const text = new Map([
    [workflow, `name: Build client packages
on:
  workflow_dispatch:
    inputs:
      channel:
        description: 发行渠道
        type: choice
        options: [Public Preview, Stable Release]
jobs:
  pack:
    name: Package desktop
    steps:
      - name: 创建安装包
        with:
          message: 用户可见的发行说明
`],
    [issueForm, 'name: 提交问题\ndescription: 告诉我们发生了什么\n'],
  ])
  const report = collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: [...text].map(([path, value]) => ({ path, area: 'engineering-documents', status: 'text-scanned', han: findHan(value) })),
    readFile: path => text.get(path) })
  const workflows = report.indexed.find(file => file.path === workflow)
  const issue = report.indexed.find(file => file.path === issueForm)
  assert.ok(workflows)
  assert.ok(issue)
  assert.equal(retainedTokens(workflows).filter(token => token.kind === 'workflow-dispatch-option-identity').length, 2)
  assert.equal(retainedTokens(workflows).filter(token => token.kind === 'workflow-job-name-identity').length, 1)
  assert.equal(workflows.occurrences.length, 4)
  assert.equal(issue.occurrences.length, 2)
})

test('full and incremental scans exclude bundled games and keep shared tools in scope', () => {
  const paths = ['src/pages/MistHarborPage.tsx', 'src/pages/TidemarkEchoPage.tsx',
    'src/content/salt-ridge/showcase-package.ts', 'src/content/salt-ridge/showcase-intro.ts', 'src/lib/tidemark/definition.ts',
    'src/lib/aphelion/story/epilogue.txt', 'src/lib/world-engine/mist-harbor-preset.ts',
    'src/components/text-game/BuiltinGameShelf.tsx', 'public/games/catalog.json',
    'public/games/fog-harbor/cover.png']
  const files = paths.map(path => ({ path, area: 'application', status: 'text-scanned',
    han: findHan('示例正文'), ...(path.endsWith('.png') ? {
      mediaReview: { classification: 'needs-localization', fixedText: [{ text: '示例封面' }] },
    } : {}) }))
  const result = collectRepositorySource({ table: { rows: [] }, files,
    readFile: () => assert.fail('Bundled game content was opened for translation') })
  assert.deepEqual(result.rows, [])
  for (const item of result.indexed) {
    assert.equal(item.disposition, 'authored-work-retained', item.path)
    assert.equal(sourceArea(item.path), 'bundled-game', item.path)
    assert.equal(item.mediaReview, undefined)
  }
  for (const file of ['src/components/text-game/Editor.tsx', 'src/lib/adventure/runtime.ts',
    'src/lib/ai/workflow-seeds.ts', 'src/adventure-web-player.tsx', 'src/pages/SaltRidgePage.tsx']) {
    assert.equal(sourceDisposition(file, 'text-scanned'), 'project-source', file)
    assert.equal(sourceArea(file), 'product-source', file)
  }
})

test('native failure field selectors retain exact machine roles without hiding neighboring display text', () => {
  const result = collectCodeText('src/Card.tsx', `
    import { textOpenWorldRuntimeFailureFieldTextV1 as text } from '@/i18n/open-world-player-errors.generated';
    export function Card() { return <><p>{text(lang, failure, 'message')}</p><p>{text(lang, failure, 'Human fallback message')}</p><p>项目固定说明</p></> }
  `, { includeEnglish: true })
  assert.ok(result.retained.some(row => row.kind === 'project-field-selector-identity'))
  assert.ok(!result.records.some(row => row.text === 'message'))
  assert.ok(result.records.some(row => row.text === 'Human fallback message'))
  assert.ok(result.records.some(row => row.text === '项目固定说明'))
})

test('excluded website contributor instructions are engineering text while public guides and authoring instructions remain project sources', () => {
  assert.equal(sourceDisposition('website-docs/AGENTS.md', 'text-scanned'), 'engineering-instructions-retained')
  assert.equal(sourceDisposition('website-docs/workshop/ai.md', 'text-scanned'), 'project-source')
  assert.equal(sourceDisposition('tools/plugin-sdk/authoring/SKILL.md', 'text-scanned'), 'project-source')
})

test('unfamiliar component text props require review instead of becoming protocol exemptions', () => {
  const result = collectCodeText('src/Page.tsx', '<ProductFrame page="开发预览" product="work" navigationLabel="功能列表" data-key="原始身份"/><Custom state="审核中"/>')
  assert.ok(result.records.some(row => row.text === '开发预览' && row.binding === 'requires-component-contract-review'))
  assert.ok(result.records.some(row => row.text === '功能列表' && row.binding === 'requires-component-contract-review'))
  assert.ok(result.records.some(row => row.text === '审核中' && row.binding === 'requires-component-contract-review'))
  assert.ok(!result.records.some(row => row.text === '原始身份'))
})

test('generated native authoring editions are resources, while canonical reference source remains collected', () => {
  assert.equal(sourceDisposition('public/workshop/fr/storyforge-plugin-author.zip!/storyforge-plugin-author/START-HERE.md','text-scanned'),'registered-language-resource')
  assert.equal(sourceDisposition('public/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/START-HERE.md','text-scanned'),'project-source')
  assert.equal(sourceDisposition('tools/plugin-sdk/authoring/START-HERE.md','text-scanned'),'project-source')
  assert.equal(sourceDisposition('public/workshop/fr/custom.zip!/guide.md','text-scanned'),'project-source')
})

test('declarative translation addresses and exact theme-color metadata remain controls while adjacent UI copy stays collected', () => {
  const source = 'const head = [["meta", {name:"theme-color",content:"#0b1d1a"}],["meta",{name:"description",content:"页面说明"}]]; const label="/source_0123456789abcdef01234567"; const x="保存"'
  const result = collectCodeText('website-docs/.vitepress/config.mts', source, { includeEnglish: true })
  assert.equal(result.retained.filter(o => o.kind === 'html-theme-color-control').length, 1)
  assert.equal(result.retained.filter(o => o.kind === 'translation-key-reference').length, 1)
  assert.ok(result.records.some(o => o.text === '页面说明'))
  assert.ok(result.records.some(o => o.text === '保存'))
  const other = collectCodeText('config.mts', 'const head=[["meta",{name:"description",content:"#0b1d1a"}]]', { includeEnglish:true })
  assert.equal(other.retained.filter(o => o.kind === 'html-theme-color-control').length, 0)
})

test('exact source-owner reviews retain original data without exempting other copy, duplicate uses or changed files', () => {
  /** @param {string} value */
  const sha = value => createHash('sha256').update(value).digest('hex')
  const story = 'export const STORY = { title: "原作标题", text: "原作正文" }', ui = 'const label = "界面说明"'
  /** @param {string} source @param {ReadonlyMap<string, SourceReview[]>} reviews */
  const collect = (source, reviews) => collectRepositorySource({ table: { rows: [] },
    files: [{ path: 'src/content/story.ts', area: 'application', status: 'text-scanned', sha256: sha(source), han: findHan(source) },
      { path: 'src/Panel.tsx', area: 'application', status: 'text-scanned', sha256: sha(ui), han: findHan(ui) }],
    readFile: file => file === 'src/content/story.ts' ? source : ui, reviews })
  const review = { category: 'author-original', count: 1, contentHash: sha(story), literalHash: sha(story) }
  const full = new Map([['src/content/story.ts', [review]]])
  const result = collect(story, full)
  assert.deepEqual(result.rows.map(row => row[2]), ['界面说明'])
  assert.equal(result.indexed[0].disposition, 'reviewed-author-original-retained')
  assert.ok(collect(story + ';const view = "新增界面"', full).rows.some(row => row[2] === '新增界面'))
  const partial = new Map([['src/content/story.ts', [{ ...review, literalHash: sha('原作正文') }]]])
  const partialResult = collect(story, partial)
  assert.deepEqual(partialResult.rows.map(row => row[2]), ['原作标题', '界面说明'])
  assert.equal(retainedTokens(partialResult.indexed[0]).filter(row => row.kind === 'reviewed-author-original').length, 1)
  assert.deepEqual(partialResult.indexed[0].uncollectedHanSpans, [])
  const duplicate = 'const story = "同文"; const label = "同文"'
  const oneUse = new Map([['src/content/story.ts', [{ ...review, contentHash: sha(duplicate), literalHash: sha('同文') }]]])
  assert.ok(collect(duplicate, oneUse).rows.some(row => row[2] === '同文'))
})

test('separates a translated Markdown table header from only its exact reviewed machine body', () => {
  /** @param {string} value */
  const sha = value => createHash('sha256').update(value).digest('hex')
  const header = '| PR / head | 代码区域 |', body = '| --- | --- |\n| [#1](https://example.invalid/pull/1) · `123abcde` | `src/test.ts` |'
  const source = '😀 前导说明\n\n' + header + '\n' + body + '\n\n后续帮助'
  const review = { category: 'machine-contract', contentHash: sha(source), literalHash: sha(body), count: 1 }
  /** @param {string} text */
  const collect = (text, entry = review) => collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: [{ path: 'docs/table.md', area: 'engineering-documents', status: 'text-scanned', sha256: sha(text), han: findHan(text) }],
    reviews: new Map([['docs/table.md', [entry]]]), readFile: () => text })
  const result = collect(source), file = result.indexed[0]
  assert.deepEqual(result.rows.map(row => row[2]), ['😀 前导说明', header, '后续帮助'])
  const occurrence = required(file.occurrences.find(row => row.textHash === sha(header)))
  assert.equal(source.slice(occurrence.start, occurrence.end), header)
  const retained = required(retainedTokens(file).find(row => row.kind === 'reviewed-machine-contract'))
  assert.equal(source.slice(retained.start, retained.end), body)
  assert.deepEqual(file.uncollectedHanSpans, [])
  assert.ok(collect(source + '\n\n新增说明').rows.some(row => row[2]?.includes(header + '\n' + body)))
  const duplicate = source + '\n\n' + header + '\n' + body
  const repeated = collect(duplicate, { ...review, contentHash: sha(duplicate) })
  assert.equal(retainedTokens(repeated.indexed[0]).filter(row => row.kind === 'reviewed-machine-contract').length, 0)
  const prose = source.replace('`src/test.ts`', 'Visible prose that still needs translation')
  assert.ok(collect(prose).rows.some(row => row[2]?.includes('Visible prose that still needs translation')))
  const crlf = source.replaceAll('\n', '\r\n'), reviewedCrlf = collect(crlf, { ...review, contentHash: sha(crlf), literalHash: sha(body.replaceAll('\n', '\r\n')) })
  assert.ok(reviewedCrlf.rows.some(row => row[2] === header))
  const crlfHeader = required(reviewedCrlf.indexed[0].occurrences.find(row => row.textHash === sha(header)))
  assert.equal(crlf.slice(crlfHeader.start, crlfHeader.end), header)
})

test('retains standalone empty Markdown anchors while still collecting visible text and accessible labels', () => {
  const source = ['<span id="保留锚点"></span>', '', '<a name="旧锚点"></a>', '',
    '<span id="内容锚点">可见内容</span>', '', '<span id="说明锚点" title="可见提示"></span>'].join('\n')
  /** @param {string} file @param {string} text */
  const collect = (file, text) => collectRepositorySource({ table: { rows: [] },
    files: [{ path: file, area: 'public-knowledge-base', status: 'text-scanned', han: findHan(text) }], readFile: () => text })
  const result = collect('website-docs/anchors.md', source)
  assert.equal(result.rows.length, 2)
  assert.ok(result.rows.some(row => row[2]?.includes('可见内容')))
  assert.ok(result.rows.some(row => row[2]?.includes('可见提示')))
  assert.equal(retainedTokens(result.indexed[0]).filter(row => row.kind === 'html-anchor-identity').length, 2)
  assert.deepEqual(result.indexed[0].uncollectedHanSpans, [])
  assert.equal(collect('website-docs/anchors.txt', source).rows.length, 4)
  assert.equal(collect('website-docs/example.md', ['```html', '<span id="示例锚点"></span>', '```'].join('\n')).rows.length, 1)
})

test('retains workflow job check identities without hiding step labels or issue-form names', () => {
  const source = 'name: 工作流说明\njobs:\n  scoped:\n    name: 固定检查身份\n    steps:\n      - name: 可读步骤说明\n        run: node script.mjs\n'
  /** @param {string} file */
  const collect = file => collectRepositorySource({ table: { rows: [] },
    files: [{ path: file, area: 'github-and-distribution', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
  const workflow = collect('.github/workflows/example.yml')
  assert.deepEqual(workflow.rows.map(row => row[2]), ['工作流说明', '可读步骤说明'])
  assert.equal(retainedTokens(workflow.indexed[0]).filter(row => row.kind === 'workflow-job-name-identity').length, 1)
  assert.deepEqual(workflow.indexed[0].uncollectedHanSpans, [])
  assert.ok(collect('.github/ISSUE_TEMPLATE/example.yml').rows.some(row => row[2] === '固定检查身份'))
})

test('collects complete templates, nested fallback text and JSX while retaining owner and protocol boundaries', () => {
  const source = '// 工程注释\nconst value = `第 ${count} 页：${name ?? "未知"}`;\nconst view = <p title="标题">保存</p>;\ntype Status = "已完成";'
  const found = collectCodeText('src/Test.tsx', source)
  assert.equal(found.parseErrors, 0)
  assert.deepEqual(found.records.map(row => row.text), ['第 {p0} 页：{p1}', '未知', '标题', '保存'])
  assert.deepEqual(found.records[0].params, ['count', 'name ?? "未知"'])
  assert.equal(sourceDisposition('showcase/short-novel/work/body.md', 'text-scanned'), 'authored-work-retained')
  assert.equal(sourceDisposition('src/lib/aphelion/story/chapter1.txt', 'text-scanned'), 'authored-work-retained')
  assert.equal(sourceDisposition('tests/fixtures/work.json', 'text-scanned'), 'engineering-evidence-retained')
  assert.equal(sourceDisposition('scripts/voice/test_server.py', 'text-scanned'), 'engineering-evidence-retained')
  assert.equal(sourceDisposition('android/app/src/androidTest/java/ClientTest.java', 'text-scanned'), 'engineering-evidence-retained')
  assert.equal(sourceDisposition('.env.local', 'text-scanned'), 'private-configuration-retained')
  assert.equal(sourceDisposition('public/poster.png', 'binary-or-encoding-review'), 'binary-archive-or-media-review')
  assert.equal(sourceDisposition('tests/trace.zip', 'archive-indexed'), 'engineering-evidence-retained')
  /** @type {SourceTable} */
  const table = { rows: [['core', '/save', '保存', 'Save', 'Enregistrer', 'Speichern', 'Salva', 'Guardar']] }
  const files = [{ path: 'src/Test.tsx', area: 'application', status: 'text-scanned', han: [{ line: 1 }, { line: 2 }, { line: 3 }, { line: 4 }] }]
  const result = collectRepositorySource({ table, files, readFile: () => source })
  assert.equal(result.indexed[0].occurrences.length, 4)
  assert.equal(result.indexed[0].occurrences.filter(row => row.reusedExistingTranslation).length, 1)
  assert.equal(result.rows.length, 3)
  assert.ok(result.rows.every(row => row.slice(3).every(value => value === null)))
  assert.deepEqual(result.indexed[0].uncollectedHanLines, [])
  assert.ok(result.rows.some(row => row[2] === '第 {p0} 页：{p1}'))
  const comments = 'const url = "https://example.invalid"; // 中文注释\nconst x = <p>{/* 页面注释 */}Text</p>'
  const scan = collectCodeText('src/Comments.tsx', comments)
  assert.equal(scan.records.length, 0)
  assert.ok(scan.retained.some(row => comments.slice(row.start, row.end).includes('中文注释')))
  assert.ok(scan.retained.some(row => comments.slice(row.start, row.end).includes('页面注释')))
  const identities = collectCodeText('src/Identities.ts', `const labels = {'内部字段': '可显示文字'}; const x = labels['内部字段']; const p = new RegExp('中文规则');`)
  assert.deepEqual(identities.records.map(row => row.text), ['可显示文字'])
  assert.equal(identities.retained.filter(row => row.kind === 'property-or-lookup-identity').length, 2)
  assert.ok(identities.retained.some(row => row.kind === 'matching-rule'))
  for (const [path, content, expected] of /** @type {Array<[string, string, string[]]>} */ ([
    ['src/test.css', '/* 工程注释 */\ninput[aria-label="搜索"] { color: red }\n.selected::after { content: "已选择" }', ['已选择']],
    ['.github/ISSUE_TEMPLATE/test.yml', '# 工程注释\nname: 错误报告\nbody: |\n  完整说明\n  第二行\n', ['错误报告', '完整说明\n第二行\n']],
    ['scripts/source.py', '# 工程注释\n"""工程说明"""\nlabel = "完整错误"\nvalue = f"第 {count!r} 页"\nrule = r"[中文]+"\nraise RuntimeError("不能执行源码")\n', ['完整错误', '第 {p0} 页', '不能执行源码']],
    ['scripts/concat.py', 'message = "版本：" + version + "\\n请解压后启动。"\n', ['版本：{p0}\n请解压后启动。']],
    ['scripts/nested.py', 'message = "外层：" + render(f"内层{item}")\n', ['外层：{p0}', '内层{p0}']],
    ['website-docs/Test.vue', '<!-- 工程注释 --><script setup lang="ts">const message = "请求失败"</script>\n<template><button title="按钮说明" :aria-label="t(\'保存\')">{{ t("确认") }}</button></template>', ['按钮说明', '请求失败', '保存', '确认']],
    ['public/test.html', '<script type="application/json">{\n"title": "播放器提示"\n}</script>', ['播放器提示']],
    ['scripts/distribution/test.desktop', 'Name=StoryForge\nName[zh_CN]=叙事熔炉\nExec=/原始路径/start\n', ['叙事熔炉']],
    ['public/encoded.html', '<button title=按钮>&#x786E;&#x8BA4;</button>', ['按钮', '确认']],
    ['website-docs/Encoded.vue', '<button :aria-label="t(&quot;保存&quot;)">确认</button>', ['确认', '保存']],
  ])) {
    const lines=findHan(content)
    const result=collectRepositorySource({table:{rows:[]}, files:[{path,area:'test',status:'text-scanned',han:lines}],readFile:()=>content})
    assert.deepEqual(result.rows.map(row=>row[2]),expected)
    assert.equal(result.indexed[0].parseErrors,0)
    assert.deepEqual(result.indexed[0].uncollectedHanLines,[])
    assert.deepEqual(result.indexed[0].uncollectedHanSpans,[])
  }
  const mixed=`const label='显示'; if(status === '完成') {} const data={id:'稳定身份',status:'完成'}; const el=<option value={'类型'}>类型</option>; text.includes('匹配');`
  const classified=collectRepositorySource({table:{rows:[]},files:[{path:'src/Mixed.tsx',area:'test',status:'text-scanned',han:findHan(mixed)}],readFile:()=>mixed})
  assert.deepEqual(classified.indexed[0].uncollectedHanSpans,[])
  assert.equal(classified.indexed[0].occurrences.filter(row=>row.sourceAction==='retain-machine-value').length,1)
  assert.ok(classified.indexed[0].occurrences.some(row=>row.purpose==='option-value-contract'&&row.sourceAction==='preserve-until-contract-confirmed'))
  assert.ok(retainedTokens(classified.indexed[0]).some(row=>row.kind==='comparison-identity'))
  assert.ok(retainedTokens(classified.indexed[0]).some(row=>row.kind==='protocol-identity-value'))
  const incomplete='<p title="标题"><![CDATA[遗漏文字]]></p>'
  const uncovered=collectRepositorySource({table:{rows:[]},files:[{path:'public/incomplete.svg',area:'test',status:'text-scanned',han:findHan(incomplete)}],readFile:()=>incomplete})
  assert.deepEqual(uncovered.indexed[0].uncollectedHanLines,[])
  assert.ok(uncovered.indexed[0].uncollectedHanSpans.length>0,'a covered title on the same line cannot hide uncollected text')
  const artwork=collectRepositorySource({table:{rows:[]},files:[{path:'public/caption.png',area:'test',status:'binary-or-encoding-review',mediaReview:{classification:'fixed-text-needs-localization',fixedText:[{text:'项目图注',box:[0,0.9,0.3,0.1]}]}}],readFile:()=>{throw Error('Binary artwork must not be parsed as source')}})
  assert.equal(artwork.rows[0][2],'项目图注')
  assert.equal(artwork.indexed[0].occurrences[0].sourceAction,'localize-project-overlay-only')
  const caption = required(artwork.indexed[0].mediaReview?.fixedText)[0]
  assert.equal(Object.hasOwn(caption, 'text'),false)
  assert.deepEqual(caption.references,artwork.indexed[0].occurrences[0].references)
  const identityJson='{\n"legacy":"旧名称",\n"label":"可显示内容"\n}'
  const hits=findHan(identityJson)
  /** @param {string} text */
  const hash=text=>createHash('sha256').update(text).digest('hex')
  /** @param {HanHit} hit */
  const proof=hit=>({category:'machine-contract',contentHash:hash(identityJson),literalHash:hash(identityJson.split('\n')[hit.line-1].trim()),count:1})
  /** @param {SourceReview[]} entries */
  const collect=entries=>collectRepositorySource({table:{rows:[]},files:[{path:'src/identity.json',area:'test',status:'text-scanned',sha256:hash(identityJson),han:hits}],reviews:new Map([['src/identity.json',entries]]),readFile:()=>identityJson})
  assert.equal(collect([proof(hits[0])]).indexed[0].disposition,'project-source','one reviewed line cannot exempt another field')
  const verified=collect(hits.map(proof))
  assert.equal(verified.indexed[0].disposition,'verified-machine-contract-retained')
  assert.equal(verified.rows.length,0)
  assert.deepEqual(verified.indexed[0].hanLines,[2,3])
})

test('collects complete JSX and concatenated messages with ordered slots and unambiguous literal braces', () => {
  const source='const message = "数量：" + (count + 1) + " 个";\nconst page = <p>第 {current} 页，共 <strong>{count}</strong> 项。</p>;\nconst terms = <p>请先阅读 <Link to="/terms">使用协议</Link>，再继续。</p>;\nconst brace = `原样 {p0}：${value}`;\nconst encoded = <p title="&#20013;&#25991;">第 &#x7B;{current}&#x7D; 页</p>;'
  const found=collectCodeText('src/Messages.tsx',source)
  assert.equal(found.parseErrors,0)
  const concat=required(found.records.find(row=>row.kind==='concatenation'))
  assert.equal(concat.text,'数量：{p0} 个')
  assert.deepEqual(concat.params,['(count + 1)'])
  const jsx=found.records.filter(row=>row.kind==='jsx-message')
  assert.deepEqual(jsx.map(row=>row.text),['第 {p0} 页，共 {p1} 项。','请先阅读 {p0}，再继续。','第 {{p0}} 页'])
  assert.deepEqual(jsx[0].params,['current','<strong>{count}</strong>'])
  assert.deepEqual(jsx[0].paramKinds,['react-node','react-node'])
  assert.ok(found.records.some(row=>row.text==='使用协议'))
  assert.ok(found.records.some(row=>row.text==='中文'))
  assert.ok(!found.records.some(row=>row.text==='第'||row.text==='页，共'||row.text==='项。'))
  const table=collectRepositorySource({table:{rows:[]},files:[{path:'src/Messages.tsx',area:'test',status:'text-scanned',han:findHan(source)}],readFile:()=>source})
  assert.deepEqual(table.indexed[0].uncollectedHanSpans,[])
  const literal=required(table.rows.find(row=>row[2]?.startsWith('原样')))
  assert.equal(formatMessage('zh-CN',literal[1],required(literal[2]),{p0:'值'}),'原样 {p0}：值')
  const entity=required(table.rows.find(row=>row[2]?.startsWith('第 {{{')))
  assert.equal(formatMessage('zh-CN',entity[1],required(entity[2]),{p0:'3'}),'第 {3} 页')
  const immutable=collectCodeText('src/Identity.ts', 'const protocol = {id: "固定-" + name};')
  assert.equal(immutable.records.length,0)
  const schema=collectCodeText('src/lib/db/schema.ts', 'const STORYFORGE_STORES_V1 = { works: "++id, projectId, status" };', { includeEnglish: true })
  assert.equal(schema.records.length,0)
})

test('collects fixed English copy into its original column while keeping missing Chinese explicit', () => {
  const source='const page = <p title="Preview details">Ready <strong>{name}</strong></p>; const failure=new Error("Source unavailable"); const styles=cn("flex gap-2 items-center"); const fields={label:"artifactReady"}; const code=new Error("E_NOT_FOUND"); const input=<input accept="image/png,image/jpeg" />; const prefix=`${id}:conversation:${work}:candidate:`; const options=<option value="free">Free</option>;'
  /** @type {SourceTable} */
  const table={ rows:[['core','/ready','就绪','Ready','Prêt','Bereit','Pronto','Listo']]}
  const result=collectRepositorySource({table,files:[{path:'src/English.tsx',area:'test',status:'text-scanned',han:[]}],readFile:()=>source,includeEnglish:true})
  assert.ok(result.rows.some(row=>row[2]===null && row[3]==='Source unavailable'))
  assert.ok(result.rows.some(row=>row[3]==='Ready {p0}'))
  assert.ok(result.rows.some(row=>row[3]==='Preview details'))
  assert.ok(result.rows.every(row=>row[2]===null && row.slice(4).every(value=>value===null)))
  assert.ok(!result.rows.some(row=>row[3]==='artifactReady'||row[3]?.includes('flex gap')||row[3]==='E_NOT_FOUND'))
  assert.ok(!result.rows.some(row=>row[3]?.startsWith('image/')||row[3]?.includes(':conversation:')||row[3]==='free'))
})

test('keeps declaration-proven bilingual copy together and resolves translations by both columns', () => {
  const source = `declare function ignored(zh: string, en: string): string;
    const t = (zh: string, en: string) => locale === 'en' ? en : zh;
    const values = [t('关闭', 'Close'), t('关闭', 'Off'), t('你好，' + name, 'Hello, ' + name)];
    const p = (id: string, label: string) => ({ id, label }); p('页面', 'Page');`
  const found = collectCodeText('src/Bilingual.ts', source, { includeEnglish: true })
  const pairs = found.records.filter(row => row.kind === 'bilingual-call')
  assert.deepEqual(pairs.map(row => required(row.sourceTranslations).en), ['Close', 'Off', 'Hello, {p0}'])
  assert.equal(found.records.filter(row => row.text === '页面').length, 1)
  /** @type {SourceTable} */
  const table = { rows: [
    ['core', '/close', '关闭', 'Close', 'Fermer', 'Schließen', 'Chiudi', 'Cerrar'],
    ['core', '/disable', '关闭', 'Disable', 'Désactiver', 'Deaktivieren', 'Disattiva', 'Desactivar'],
  ] }
  const result = collectRepositorySource({ table, files: [{ path: 'src/Bilingual.ts', area: 'test', status: 'text-scanned', han: findHan(source) }], readFile: () => source, includeEnglish: true })
  assert.deepEqual(result.indexed[0].occurrences[0].references, [['core', '/close']])
  assert.ok(result.rows.some(row => row[2] === '关闭' && row[3] === 'Off'))
  assert.ok(result.rows.some(row => row[2] === '你好，{p0}' && row[3] === 'Hello, {p0}'))
  const empty = collectRepositorySource({ table: { rows: [] }, files: [{ path: 'src/Bilingual.ts', area: 'test', status: 'text-scanned', han: findHan(source) }], readFile: () => source, includeEnglish: true })
  assert.equal(empty.rows.filter(row => row[2] === '关闭').length, 2)
})

test('includes original English in all supported containers and preserves explicit foreign copies and machine identities', () => {
  const sources = new Map([
    ['website-docs/Bilingual.vue', `<template><button :class="{ 'is-active': active }">{{ t('保存', 'Save') }}</button><p lang="fr">Enregistrer maintenant</p></template><script setup lang="ts">const t = (zh: string, en: string) => lang.value === 'en' ? en : zh</script>`],
    ['public/page.html', '<html lang="en"><head><meta name="description" content="Create your story"></head><body><button title="Save changes">Continue</button><div id="machine-identifier">Ready</div><p lang="de">Geschichte speichern</p></body></html>'],
    ['scripts/service.py', 'raise RuntimeError("Service unavailable")\nresponse = {"code": "invalid-request", "message": "Try again later"}\n'],
    ['scripts/headers.py', 'self.send_header("Reason", "Human readable text")\nraise RuntimeError("Human readable text")\n'],
    ['android/app/src/main/java/Client.java', 'class Client { void start() { throw new IllegalArgumentException("Invalid client locale"); } }'],
    ['src/metadata.json', '{"id":"machine-identifier","title":"Preview details","description":"Build your world"}'],
    ['package.json', '{"name":"storyforge","scripts":{"build":"npm run compile"},"description":"A story creation tool"}'],
    ['.github/ISSUE_TEMPLATE/feature.yml', 'name: Feature request\nbody:\n  - type: textarea\n    attributes:\n      label: Describe your idea\n'],
    ['public/labels.css', '.close::after { content: "Close"; color: red; }'],
    ['android/app/src/main/res/values/styles.xml', '<resources><style name="AppTheme"><item name="windowNoTitle">true</item><item name="android:background">@drawable/splash</item></style></resources>'],
    ['scripts/distribution/app.desktop', 'Name=StoryForge\nComment=Create and explore stories\nComment[fr]=Créez des histoires\nExec=/opt/storyforge/start\n'],
    ['README.original.md', '# Create stories\n\nBuild a world and tell your story.\n'],
  ])
  const result = collectRepositorySource({ table: { rows: [] }, files: [...sources].map(([path, text]) => ({ path, area: 'test', status: 'text-scanned', han: findHan(text) })), readFile: file => sources.get(file), includeEnglish: true })
  const english = result.rows.map(row => row[3])
  for (const text of ['Save', 'Create your story', 'Continue', 'Ready', 'Service unavailable', 'Try again later', 'Invalid client locale', 'Preview details', 'Build your world', 'Feature request', 'Describe your idea', 'Close', 'Create and explore stories', 'Build a world and tell your story.\n']) assert.ok(english.includes(text), text)
  for (const text of ['Enregistrer maintenant', 'Geschichte speichern', 'Créez des histoires', 'machine-identifier', '/opt/storyforge/start', 'invalid-request']) assert.ok(!english.includes(text), text)
  const pair = required(result.rows.find(row => row[2] === '保存'))
  assert.equal(pair[3], 'Save')
  assert.equal(result.indexed[0].occurrences.filter(row => row.kind === 'bilingual-call').length, 1)
  assert.ok(retainedTokens(result.indexed[0]).some(row => row.contentLanguage === 'fr'))
  assert.ok(result.indexed.every(row => !row.parseErrors))
  assert.equal(required(result.indexed.find(row => row.path.endsWith('styles.xml'))).occurrences.length, 0)
  assert.equal(required(result.indexed.find(row => row.path === 'package.json')).occurrences.length, 1)
  assert.equal(required(result.indexed.find(row => row.path === 'scripts/headers.py')).occurrences.length, 1)
  assert.equal(sourceDisposition('website-docs/.vitepress/check-preview.mjs', 'text-scanned'), 'engineering-evidence-retained')
})

test('reuses inline bilingual object resources without collecting foreign variants as English originals', () => {
  const texts = new Map([
    ['src/BilingualObject.ts', `const messages = { zh: { title: '保存更改' }, en: { title: 'Save changes' }, fr: { title: 'Enregistrer les modifications' } };`],
    ['public/messages.json', '{"zh-CN":{"title":"确认保存"},"en":{"title":"Confirm save"},"de":{"title":"Speichern bestätigen"}}'],
  ])
  const found = collectRepositorySource({ table: { rows: [] }, files: [...texts].map(([path, source]) => ({ path, area: 'test', status: 'text-scanned', han: findHan(source) })), readFile: path => texts.get(path), includeEnglish: true })
  assert.deepEqual(found.rows.map(row => row.slice(2, 4)), [['保存更改', 'Save changes'], ['确认保存', 'Confirm save']])
  assert.equal(found.rows[0][4], 'Enregistrer les modifications')
  assert.equal(found.rows[1][5], 'Speichern bestätigen')
  assert.ok(found.indexed.every(file => file.uncollectedHanSpans.length === 0))
  assert.ok(retainedTokens(found.indexed[0]).some(row => row.contentLanguage === 'fr'))
})

test('retains existing locale documents in both file and directory forms', () => {
  const paths = [
    'public/guide/locales/en.md',
    'public/guide/locales/fr.md',
    'public/guide/locales/de.md',
    'public/guide/locales/it.md',
    'public/guide/locales/es.md',
    'public/guide/locales/fr/overview.md',
    'public/guide/locales/es.fountain',
  ]
  for (const file of paths) assert.equal(sourceDisposition(file, 'text-scanned'), 'existing-foreign-document-retained')
  const result = collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: paths.map(path => ({ path, area: 'test', status: 'text-scanned', han: [] })),
    readFile: () => { throw Error('Existing locale documents must not become new source originals') } })
  assert.equal(result.rows.length, 0)
  assert.equal(sourceDisposition('public/guide/locales/zh-CN.md', 'text-scanned'), 'project-source')
  assert.equal(sourceDisposition('public/guide/locales/framed.md', 'text-scanned'), 'project-source')
  assert.equal(sourceDisposition('src/i18n/locales/fr.json', 'text-scanned'), 'registered-language-resource')
})

test('retains only exact native evaluation patch witnesses while collecting profile copy', () => {
  const schemas = new Map([
    ['scripts/ttrpg-local-tts/native-voice-eval-profile.json', 'storyforge.ttrpg-native-voice-fixture-eval'],
    ['scripts/ttrpg-local-tts/qwen-native-eval-profile.json', 'storyforge.ttrpg-qwen-native-fixture-eval'],
    ['scripts/ttrpg-local-tts/qwen-native-eval-profile-v1.json', 'storyforge.ttrpg-qwen-native-fixture-eval'],
  ])
  const old = 'def generate():\n    return "旧代码见证"', next = 'def generate():\n    return "新代码见证"'
  /** @param {string} schema */
  const profile = schema => JSON.stringify({ schema, description: '公开配置说明', fixture: '固定评测台词',
    patches: [{ old: '非代码说明', edits: [{ old, new: next, note: '补丁用途说明' }] }] })
  /** @param {string} path @param {string} source */
  const collect = (path, source) => collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: [{ path, area: 'test', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
  for (const [path, schema] of schemas) {
    const result = collect(path, profile(schema))
    assert.deepEqual(result.rows.map(row => row[2]), ['公开配置说明', '固定评测台词', '非代码说明', '补丁用途说明'])
    assert.deepEqual(retainedTokens(result.indexed[0]).filter(row => row.kind === 'engineering-source-patch-witness'), [
      { pointer: '/patches/0/edits/0/old', kind: 'engineering-source-patch-witness', textHash: createHash('sha256').update(old).digest('hex') },
      { pointer: '/patches/0/edits/0/new', kind: 'engineering-source-patch-witness', textHash: createHash('sha256').update(next).digest('hex') },
    ])
  }
  for (const [path, schema] of [
    ['scripts/ttrpg-local-tts/custom-profile.json', 'storyforge.ttrpg-qwen-native-fixture-eval'],
    ['scripts/ttrpg-local-tts/qwen-native-eval-profile.json', 'unregistered-profile'],
  ]) {
    const result = collect(path, profile(schema))
    assert.ok(result.rows.some(row => row[2] === old))
    assert.ok(!retainedTokens(result.indexed[0]).some(row => row.kind === 'engineering-source-patch-witness'))
  }
})

test('retains bound Markdown parser names and exact package license metadata without exempting display names', () => {
  const file = 'src/lib/editor/novel-markdown-codec.ts'
  const source = `import type { MarkdownConfig } from '@lezer/markdown';
    const novelPhysicalParagraphs: MarkdownConfig = { parseBlock: [{ name: 'NovelPhysicalParagraph', description: 'Rule display help' }] };
    const display = { name: 'Visible parser display name' };`
  const parsed = collectCodeText(file, source, { includeEnglish: true })
  assert.deepEqual(parsed.records.map(row => row.text), ['Rule display help', 'Visible parser display name'])
  const rule = required(parsed.retained.find(row => row.kind === 'markdown-parser-rule-identity'))
  assert.equal(source.slice(rule.start, rule.end), "'NovelPhysicalParagraph'")
  for (const input of [source.replace('@lezer/markdown', 'unrelated-parser'), source.replace(': MarkdownConfig', ': OtherConfig')]) {
    assert.ok(collectCodeText(file, input, { includeEnglish: true }).records.some(row => row.text === 'NovelPhysicalParagraph'))
  }
  const profile = JSON.stringify({ schema: 'storyforge.ttrpg-local-tts-runtime-profile', description: 'Readable profile description',
    licenseMetadata: 'Top level display metadata', pythonPackages: [{ name: 'mdurl', licenseMetadata: 'License :: OSI Approved :: MIT License', description: 'Readable package description' }] })
  /** @param {string} path */
  const collect = path => collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: [{ path, area: 'test', status: 'text-scanned', han: [] }], readFile: () => profile })
  const result = collect('scripts/ttrpg-local-tts/runtime-profile.json')
  assert.ok(!result.rows.some(row => row[3] === 'License :: OSI Approved :: MIT License'))
  for (const copy of ['Readable profile description', 'Top level display metadata', 'Readable package description']) assert.ok(result.rows.some(row => row[3] === copy))
  assert.equal(retainedTokens(result.indexed[0]).filter(row => row.kind === 'package-license-metadata-identity').length, 1)
  assert.ok(collect('scripts/ttrpg-local-tts/unrelated-profile.json').rows.some(row => row[3] === 'License :: OSI Approved :: MIT License'))
})

test('keeps complete Markdown fences and internal blank lines with original UTF16 offsets', () => {
  const fence = '```python\r\n# 内部说明\r\n\r\nraise RuntimeError("不得执行")\r\n```'
  const source = '前文😀\r\n\r\n' + fence + '\r\n\r\n后文继续。'
  const result = collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: [{ path: 'public/guide.md', area: 'test', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
  assert.deepEqual(result.rows.map(row => row[2]), ['前文😀', fence, '后文继续。'])
  const records = result.indexed[0].occurrences
  assert.deepEqual(records.map(row => row.line), [1, 3, 9])
  assert.equal(records[1].start, source.indexOf('```python'))
  assert.equal(source.slice(records[1].start, records[1].end), fence)
  assert.ok(inspectSourceMessage(result.rows[1][2]).reviews.some(issue => issue.code === 'CODE_FENCE_REQUIRES_REVIEW'))
  assert.deepEqual(result.indexed[0].uncollectedHanSpans, [])
})

test('keeps longer Markdown fences intact and an unclosed fence through end of file', () => {
  const closed = '  ````text\n完整提示词。\n\n```\n内段必须同属围栏。\n  `````'
  const unclosed = '```javascript\n未闭合代码。\n\n不得作为普通段落。'
  const source = '普通段落。\n\n' + closed + '\n\n后续段落。\n\n' + unclosed
  const result = collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: [{ path: 'public/fences.md', area: 'test', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
  assert.deepEqual(result.rows.map(row => row[2]), ['普通段落。', closed, '后续段落。', unclosed])
  for (const [index, text] of /** @type {const} */ ([[1, closed], [3, unclosed]])) {
    const record = result.indexed[0].occurrences[index]
    assert.equal(source.slice(record.start, record.end), text)
    assert.equal(inspectSourceMessage(text).reviewRequired, true)
  }
  assert.ok(inspectSourceMessage(unclosed).reviews.some(issue => issue.code === 'BACKTICK_UNCLOSED'))
  assert.deepEqual(result.indexed[0].uncollectedHanSpans, [])
})

test('retains RegExp template rules and their parameter spans while collecting ordinary error templates', () => {
  const source = 'const first = new RegExp(`${name}(?:的)?开口`); const second = RegExp(`${alias}回应`); throw new Error(`无效：${name}`)'
  const result = collectCodeText('src/Rules.ts', source, { includeEnglish: true })
  assert.deepEqual(result.records.map(row => row.text), ['无效：{p0}'])
  const rules = result.retained.filter(row => row.kind === 'matching-rule')
  assert.deepEqual(rules.map(row => source.slice(row.start, row.end)), ['`${name}(?:的)?开口`', '`${alias}回应`'])
  assert.deepEqual(rules.map(row => row.params), [['name'], ['alias']])
  assert.deepEqual(rules.map(row => source.slice(required(row.paramLocations)[0].start, required(row.paramLocations)[0].end)), ['name', 'alias'])
})

test('local constant matcher fragments require exclusive lexical use in an unshadowed RegExp', () => {
  const source = `
    const global = '模块文字'; new RegExp(global);
    function rules(flag: boolean) {
      const leading = '开头规则', declaration = '声明规则';
      new RegExp(leading + (flag ? declaration : \`(?:\${declaration})?\`));
      const visible = '显示规则'; new RegExp(visible); return visible;
    }
    function logging() { const text = '日志规则'; console.log(text); return new RegExp(text) }
    function transformed() { const text = '转换规则'; return new RegExp(transform(text)) }
    function mutable() { let text = '可变规则'; return new RegExp(text) }
    function shadowed() { const RegExp = (value: string) => value; const text = '遮蔽规则'; return RegExp(text) }
    function lexical() {
      const token = '匹配规则'; new RegExp(token);
      { const token = '另一显示文字'; display(token) }
    }
  `
  const result = collectCodeText('src/Fragments.ts', source, { includeEnglish: true })
  assert.deepEqual(result.records.map(row => row.text), ['模块文字', '显示规则', '日志规则', '转换规则', '可变规则', '遮蔽规则', '另一显示文字'])
  assert.deepEqual(result.retained.filter(row => row.kind === 'local-matching-rule')
    .map(row => source.slice(row.start, row.end)), ["'开头规则'", "'声明规则'", "'匹配规则'"])
})

test('retains font families, stable step identities, source boundaries and original font licenses', () => {
  const source = `
    const style = { stateLabelFont: '"STSong", "Noto Serif SC", serif', fontFamily: '微软雅黑', label: 'Font family' };
    const task = { stepId: 'screenplay-professional:causal-graph', title: 'Causal graph' };
    function block(source: string, from: string, to: string) { return source.slice(source.indexOf(from), source.indexOf(to)); }
    block(text, 'export const OPEN_FACT_PREDICATES', 'export interface End');
    p.literal(value, 'original-wire-value', 'Explicit common archive decision');
  `
  const result = collectCodeText('src/Roles.ts', source, { includeEnglish: true })
  assert.deepEqual(result.records.map(row => row.text), ['Font family', 'Causal graph', 'Explicit common archive decision'])
  assert.equal(result.retained.filter(row => row.kind === 'font-family-identity').length, 2)
  assert.equal(result.retained.filter(row => row.kind === 'local-matching-rule').length, 2)
  assert.ok(result.retained.some(row => row.kind === 'step-identity-value'))
  assert.equal(sourceDisposition('src/assets/fonts/lxgw-wenkai-tc-regular-OFL.txt', 'text-scanned'), 'third-party-license-retained')
  assert.equal(sourceDisposition('LICENSE.md', 'text-scanned'), 'project-source')
  assert.equal(sourceDisposition('package-lock.json', 'text-scanned'), 'generated-or-lock-retained')
})

test('retains explicit existing lexical profiles without exempting UI copy or ordinary profile objects', () => {
  const source = `const profiles = [
    { language: 'en', negatives: "not never no didn't", separated: ['pick picked', 'up'] },
    { language: 'fr', negatives: 'pas jamais aucun aucune ni' },
  ]; throw new Error('词法状态无效');`
  const rules = collectCodeText('src/lib/consistency/acquisition-text.ts', source, { includeEnglish: true })
  assert.deepEqual(rules.records.map(row => row.text), ['词法状态无效'])
  assert.ok(rules.retained.some(row => row.kind === 'existing-language-rule-data' && row.contentLanguage === 'en'))
  assert.ok(rules.retained.some(row => row.kind === 'existing-language-rule-data' && row.contentLanguage === 'fr'))
  const other = collectCodeText('src/ProfilePanel.ts', source, { includeEnglish: true })
  assert.ok(other.records.some(row => row.text === 'pas jamais aucun aucune ni'))
  assert.ok(other.records.some(row => row.text === "not never no didn't"))
})

test('projects identifier ancestry for translation context without copying surrounding code or data', () => {
  const source = `const CAST = { li: { name: '砾', description: '提供意见的角色' } }; const SYSTEM_PROMPT = '完整指令'; const rows = { [dynamic]: { label: '普通标签' } }; const DEFAULTS = { name: 'quartz', label: 'ready' };`
  const result = collectCodeText('src/Context.ts', source, { includeEnglish: true })
  assert.deepEqual(result.records.map(row => [row.text, row.context]), [
    ['砾', 'CAST.li.name'], ['提供意见的角色', 'CAST.li.description'], ['完整指令', 'SYSTEM_PROMPT'], ['普通标签', 'label'], ['quartz', 'DEFAULTS.name'], ['ready', 'DEFAULTS.label'],
  ])
  assert.deepEqual(result.records.map(row => source.slice(row.start, row.end)), ["'砾'", "'提供意见的角色'", "'完整指令'", "'普通标签'", "'quartz'", "'ready'"])
})

test('retains absolute UTF16 parameter locations in Vue expressions and marks encoded ranges explicitly', () => {
  const source = `<template><p>😀 {{ "第 " + count + " 页" }}</p><button :title="&quot;页 &quot; + current" /></template>`
  const result = collectRepositorySource({ table: { rows: [] }, files: [{ path: 'website-docs/Parameters.vue', area: 'test', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
  const rows = result.indexed[0].occurrences
  const plain = required(rows.find(row => row.params?.includes('count')))
  assert.equal(source.slice(required(plain.paramLocations)[0].start, required(plain.paramLocations)[0].end), 'count')
  const encoded = required(rows.find(row => row.params?.includes('current')))
  assert.equal(required(encoded.paramLocations)[0].binding, 'requires-entity-parameter-mapping')
  assert.equal(source.slice(required(encoded.paramLocations)[0].start, required(encoded.paramLocations)[0].end), '&quot;页 &quot; + current')
  assert.ok(required(encoded.paramLocations)[0].decodedRange?.every(Number.isInteger))
  assert.deepEqual(result.indexed[0].uncollectedHanSpans, [])
})

test('reuses uniquely registered prompt document tag fragments without copying translated text', () => {
  const tags = ['关键场景', 'key_scenes', 'Scènes clés', 'key_scenes', 'scene_chiave', 'escenas_clave']
  /** @type {TranslationRow} */
  const row = ['prompts', '/P04-A', ...tags.map(tag => ({ name: 'Prompt', systemPrompt: 'Instruction',
    userPromptTemplate: `Before\n<${tag}>{{key_scenes}}</${tag}>\nAfter`, variables: ['key_scenes'] }))]
  /** @type {SourceTable} */
  const table = { rows: [row] }, before = structuredClone(table)
  const fragment = '5.  \\<关键场景\\>&#123;&#123;key_scenes&#125;&#125;\\</关键场景\\>  \r\n'
  const source = '说明😀\r\n\r\n' + fragment
  const result = collectRepositorySource({ table, files: [{ path: 'website-docs/prompts/c/c-05.md', area: 'test', status: 'text-scanned', han: findHan(source) }], readFile: () => source })
  assert.deepEqual(result.rows.map(row => row[2]), ['说明😀'])
  const projected = required(result.indexed[0].occurrences.find(row => row.projection))
  assert.deepEqual(projected.references, [['prompts', '/P04-A']])
  assert.equal(projected.binding, 'requires-document-projection')
  assert.equal(projected.reusedExistingTranslation, true)
  assert.equal(projected.start, source.indexOf(fragment))
  assert.equal(source.slice(projected.start, projected.end), fragment)
  assert.deepEqual(required(projected.projection), { field: 'userPromptTemplate', variable: 'key_scenes', part: 'tag-pair',
    prefix: '5.  ', suffix: '  \r\n', encoding: { angleBrackets: 'markdown-escaped', braces: 'html-decimal' },
    sourceHash: createHash('sha256').update(fragment).digest('hex') })
  assert.ok(!JSON.stringify(projected).includes('Scènes clés'))
  assert.deepEqual(result.indexed[0].uncollectedHanSpans, [])
  assert.deepEqual(table, before)

  /** @type {TranslationRow} */
  const multiline = ['prompts', '/P00-A', ...['已有材料', 'existing_materials', 'Matériaux existants', 'existing_materials', 'materiali_esistenti', 'materiales_existentes']
    .map(tag => ({ name: 'Prompt', systemPrompt: 'Instruction', userPromptTemplate: `<${tag}>\n{{existing_materials}}\n</${tag}>`, variables: ['existing_materials'] }))]
  const numbered = '9.  \\<已有材料\\>\n\n10. &#123;&#123;existing_materials&#125;&#125;\n\n11. \\</已有材料\\>'
  /** @param {string} text */
  const collect = text => collectRepositorySource({ table: { rows: [multiline] },
    files: [{ path: 'website-docs/prompts/c/c-01.md', area: 'test', status: 'text-scanned', han: findHan(text) }], readFile: () => text })
  const paired = collect(numbered)
  assert.equal(paired.rows.length, 0)
  assert.deepEqual(paired.indexed[0].occurrences.map(row => row.references), [[['prompts', '/P00-A']], [['prompts', '/P00-A']]])
  assert.deepEqual(paired.indexed[0].occurrences.map(row => required(row.projection).part), ['opening-tag', 'closing-tag'])
  for (const row of paired.indexed[0].occurrences) assert.equal(required(row.projection).sourceHash,
    createHash('sha256').update(numbered.slice(row.start, row.end)).digest('hex'))
  const isolated = collect('11. \\</已有材料\\>')
  assert.equal(isolated.rows.length, 1)
  assert.equal(isolated.indexed[0].occurrences[0].projection, undefined)
})

test('keeps registered prompt document candidates when ownership or any target proof is ambiguous', () => {
  /** @param {string} tag @returns {{name?: string, systemPrompt: string, userPromptTemplate: string, variables: string[]}} */
  const cell = tag => ({ name: 'Prompt', systemPrompt: 'Instruction', userPromptTemplate: `<${tag}>{{key_scenes}}</${tag}>`, variables: ['key_scenes'] })
  /** @type {[string, string, ...(ReturnType<typeof cell> | null)[]]} */
  const row = ['prompts', '/P04-A', ...['关键场景', 'key_scenes', 'Scènes clés', 'key_scenes', 'scene_chiave', 'escenas_clave'].map(cell)]
  const source = '5. \\<关键场景\\>&#123;&#123;key_scenes&#125;&#125;\\</关键场景\\>'
  /** @param {TranslationRow[]} rows */
  const collect = (rows, text = source, path = 'website-docs/prompts/c/c-05.md') => collectRepositorySource({ table: { rows },
    files: [{ path, area: 'test', status: 'text-scanned', han: findHan(text) }], readFile: () => text })
  const duplicate = structuredClone(row); duplicate[1] = '/another'
  const incomplete = structuredClone(duplicate); incomplete[4] = null
  const repeated = structuredClone(row); required(repeated[4]).userPromptTemplate += '\n{{key_scenes}}'
  const missingField = structuredClone(row); delete required(missingField[4]).name
  for (const rows of [[row, duplicate], [row, incomplete], [incomplete], [repeated], [missingField]]) {
    const result = collect(rows)
    assert.equal(result.rows.length, 1)
    assert.equal(result.indexed[0].occurrences[0].projection, undefined)
    assert.equal(result.indexed[0].occurrences[0].reusedExistingTranslation, false)
  }
  for (const [text, path] of [[source, 'public/prompts/c-05.md'], [source.replace('&#123;&#123;', '&#123;{'), 'website-docs/prompts/c/c-05.md'],
    [source.replace('key_scenes', 'another_variable'), 'website-docs/prompts/c/c-05.md']]) {
    assert.equal(collect([row], text, path).rows.length, 1)
  }
})

test('retains only the reviewed terminal examples in the developer guide and its archived copies', () => {
  const path = 'website-docs/workshop/develop.md'
  const source = readFileSync(path, 'utf8')
  const archivePaths = [
    'public/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/guides/develop.md',
    'website-docs/public/downloads/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/guides/develop.md',
  ]
  /** @param {string} file @param {string} contents */
  function scan(file, contents) {
    return collectRepositorySource({table:{rows:[]}, includeEnglish:true,
      files:[{path:file, status:'text-scanned', area:'test', han:findHan(contents)}], readFile:()=>contents}).indexed[0]
  }
  for (const file of [path, ...archivePaths]) {
    const results = scan(file, source)
    const fences = results.retainedTokens?.filter(token => token.kind === 'developer-kit-shell-example-identity')
    assert.equal(fences?.length, 3, file)
    assert.ok(fences?.every(fence => !results.occurrences.some(item => item.start === fence.start)), file)
  }
  const mutated = source.replace('npm ci\n', 'npm ci # 安装宿主依赖\n')
  const results = scan(path, mutated)
  assert.equal(results.retainedTokens?.filter(token => token.kind === 'developer-kit-shell-example-identity').length, 2)
  assert.ok(results.occurrences.some(item => item.line === 17))
  assert.ok(scan('website-docs/workshop/other.md', source).occurrences.some(item => item.line === 17))
})

test('generated registry tables retain wire identities and collect complete caption cells without a file-wide exemption', () => {
  const source='| key | 标签 | 作用域 | 层级 | 预算(token) |\n|---|---|---|---|---|\n| `source.alpha` | 完整来源说明 | project | L0 | 4000（完整捕获） |\n\n仍须翻译的独立段落。\n'
  const file='docs/AI-FUNCTIONS-MANUAL.generated.md'
  /** @type {SourceTable} */
  const table={ version:1,columns:['catalog','key','zh-CN','en','fr','de','it','es'],rows:[]}
  /** @param {string} text */
  const scan=(text,path=file)=>collectRepositorySource({table,includeEnglish:true,
    files:[{path,area:'engineering-documents',status:'text-scanned',sha256:createHash('sha256').update(text).digest('hex'),han:findHan(text)}],readFile:()=>text})
  const result=scan(source),texts=result.rows.map(row=>row[2])
  assert.ok(texts.includes('完整来源说明'))
  assert.ok(texts.includes('4000（完整捕获）'))
  assert.ok(texts.some(text=>text?.includes('仍须翻译的独立段落。')))
  assert.ok(!texts.some(text=>text?.includes('source.alpha')))
  assert.equal(result.indexed[0].uncollectedHanSpans.length,0)
  assert.ok(scan(source,'other.md').rows.some(row=>row[2]?.includes('source.alpha')))
  assert.ok(scan(source.replace('project |','未知作用域 |')).rows.some(row=>row[2]?.includes('source.alpha')))
  const revision = '生成时间基准:commit `2e28446b4`'
  assert.ok(scan(revision).rows.some(row => row[2] === revision))
  assert.ok(scan(revision, 'other.md').rows.length)
  assert.ok(scan(revision + ' 正文').rows.length)
})

test('locale rule reviews require exact source bytes and duplicate counts and cannot cover display literals', () => {
  /** @param {string} value */
  const sha = value => createHash('sha256').update(value).digest('hex')
  const source = "const a=/第一章/;const b=/第一章/;const title='第一章'"
  const result = collectCodeText('src/rules.ts', source)
  const rules = result.retained.filter(token => token.kind === 'matching-rule')
  assert.equal(rules.length, 2)
  const review = {category:'locale-rule', contentHash:sha(source), literalHash:sha('/第一章/'), count:2,
    evidence:[{path:'tests/rule-review.json',sha256:'a'.repeat(64)}]}
  const accepted = applyLocaleRuleReviews(source, result.retained, [review], sha(source))
  assert.equal(accepted.filter(token => token.kind === 'reviewed-locale-rule').length, 2)
  assert.ok(result.records.some(record => record.text === '第一章'))
  for (const altered of [{...review,count:1},{...review,contentHash:'b'.repeat(64)}, {...review,evidence:[]}]) {
    assert.equal(applyLocaleRuleReviews(source,result.retained,[altered],sha(source)).filter(token => token.kind === 'reviewed-locale-rule').length, 0)
  }
})

test('build and evaluation diagnostics stay internal without hiding instructions shipped from scripts', () => {
  for (const file of [
    'scripts/ai-manual-context-sources.mjs', 'scripts/distribution/verify-android-source.py',
    'scripts/distribution/native-nsis.cjs', 'scripts/narrative-reader-judge-coverage.mjs',
    'scripts/deploy/publish-protected-docs.py',
    'scripts/narrative-author-quality-contract.mjs',
    'scripts/preparation-world-entry-evaluation.mjs',
    'scripts/preparation-worldview-contract.mjs',
    'scripts/reference-capacity-contract.mjs',
    'scripts/reference-quality-contract.mjs',
    'scripts/narrative-world-baseline-contract.mjs', 'scripts/run-coverage-shard.mjs',
  ]) assert.equal(sourceDisposition(file, 'text-scanned'), 'engineering-evidence-retained', file)
  for (const file of [
    'scripts/distribution/build-portable.py', 'scripts/distribution/server.mjs',
    'scripts/generate-ai-manual.mjs', 'scripts/distribution/notices.mjs',
    'scripts/narrative-reader-instructions.mjs', 'scripts/ttrpg-local-tts/reading_frontend.py',
    '.github/workflows/mcp-native-folder.yml', 'scripts/storyforge-mcp/catalog.mjs',
    'src/lib/narrative-world-baseline-contract.mjs',
  ]) assert.equal(sourceDisposition(file, 'text-scanned'), 'project-source', file)
})

test('registry notes are metadata only at the exact typed declaration and never cover display defaults', () => {
  const file = 'src/lib/registry/project-tables.ts'
  const source = "const PROJECT_TABLE_REGISTRATIONS: ProjectTableRegistration[] = [{ name: 'projects', note: '工程维护说明', memoryClassification: { reason: '内部投影协议' }, defaults: { name: '作品标题', note: '默认注释' }, label: '显示标题' }]"
  const texts = (/** @type {string} */ path, /** @type {string} */ text) =>
    collectCodeText(path, text, { includeEnglish: true }).records.map(entry => entry.text)
  assert.deepEqual(texts(file, source), ['作品标题', '默认注释', '显示标题'])
  for (const changed of [source.replace('ProjectTableRegistration', 'OtherRegistration'),
    source.replace('PROJECT_TABLE_REGISTRATIONS','other'), 'function f() { ' + source + ' }']) {
    assert.ok(texts(file, changed).includes('工程维护说明'))
  }
  assert.ok(texts('src/components/Card.tsx', source).includes('工程维护说明'))
  const spec = "const ADOPTION_EXTENSIONS: readonly AdoptionExtensionSpec[] = Object.freeze([{ policyRegistry: 'FIELD_REGISTRY + protected source', reason: '策略复审记录', title: '供作者查看' }])"
  assert.deepEqual(texts('src/lib/registry/adoption-schema.ts', spec), ['供作者查看'])
  assert.ok(texts(file, spec).includes('策略复审记录'))
  const mapped = "const ADOPTION_EXTENSION_REGISTRATIONS: readonly AdoptionExtensionSpec[] = [...tables.map((t): AdoptionExtensionSpec => ({ reason: '策略说明', caption: '审查' }))]"
  assert.deepEqual(texts('src/lib/registry/adoption-schema.ts', mapped), ['审查'])
  assert.ok(texts('src/lib/registry/adoption-schema.ts', mapped.replace('AdoptionExtensionSpec =>', 'Other =>')).includes('策略说明'))
})

test('only the precise picker filter syntax is machine data, never the button or its explanation', () => {
  const source = "const FILE_CHOOSERS = { cover: { accept: '.png,image/png', label: '上传封面', nested: { accept: '.storyforge-adventure.json,application/json' } }, other: { accept: '允许此操作' } }"
  const scan = collectCodeText('src/components/settings/mcp-approval/labels.ts', source, { includeEnglish: true })
  assert.deepEqual(scan.records.map(entry => entry.text), ['上传封面', '允许此操作'])
  assert.ok(collectCodeText('src/Card.tsx', source, { includeEnglish: true }).records.some(entry => entry.text === '.png,image/png'))
})

test('isolated release tests and evaluation scripts leave adjacent product paths in discovery', () => {
  const tests = [
    'eslint.config.mjs',
    'eslint.tooling.config.mjs',
    'playwright.account.config.ts',
    'playwright.clients.config.ts',
    'playwright.config.ts',
    'playwright.showcase.config.ts',
    'vitest.config.ts',
    'vitest.shard.config.ts',
    'scripts/desktop/account-smoke.mjs',
    'scripts/desktop/build-upgrade-fixture.mjs',
    'scripts/desktop/diagnostic-smoke-evidence.mjs',
    'scripts/desktop/diagnostic-smoke.mjs',
    'scripts/desktop/diagnostic-write-probe.mjs',
    'scripts/desktop/file-system-permissions-smoke.mjs',
    'scripts/desktop/relay-smoke.mjs',
    'scripts/desktop/smoke.mjs',
    'scripts/desktop/upgrade-smoke.mjs',
    'scripts/local-account/browser-smoke.mjs',
    'scripts/generate-project-metrics.mjs',
    'scripts/narrative-author-quality-review.mjs',
    'scripts/narrative-impact-contract.mjs',
    'scripts/narrative-reader-contract.mjs',
    'scripts/narrative-reader-judge-contract.mjs',
    'scripts/report-narrative-reader.mjs',
    'scripts/run-narrative-world-baseline.mjs',
    'scripts/avg-local-music/calibrate.py',
    'scripts/avg-local-music/calibration_worker.py',
    'scripts/ttrpg-local-tts/audit.mjs',
    'scripts/ttrpg-local-tts/evaluate.mjs',
    'scripts/ttrpg-local-tts/native-voice-evaluate.mjs',
    'scripts/ttrpg-local-tts/native-voice-worker.py',
    'scripts/ttrpg-local-tts/pin-product-profile.mjs',
    'scripts/ttrpg-local-tts/prepare.py',
    'scripts/ttrpg-local-tts/qwen-native-worker.py',
    'scripts/ttrpg-local-tts/timbre-evaluate.mjs',
    'scripts/ttrpg-local-tts/timbre-worker.py',
  ]
  const internal = [
    '.github/pull_request_template.md',
    'CONTRIBUTING.md',
    'docs/CONSISTENCY-COVERAGE-MAP.md',
    'docs/README.md',
    'docs/ROADMAP.md',
    'examples/ttrpg/fog-harbor/production-status.md',
    'examples/world-map-atlas/visual-study/README.md',
  ]
  const product = [
    'scripts/desktop/main.mjs', 'scripts/desktop/updater.mjs', 'scripts/desktop/custom-smoke.mjs',
    'scripts/desktop/diagnostics.mjs', 'scripts/local-account/browser.mjs', 'scripts/distribution/build-portable.py',
    'scripts/ttrpg-local-tts/engine.py', 'scripts/ttrpg-local-tts/reading-preview.mjs', 'scripts/ttrpg-local-tts/product-worker.py',
    'scripts/ttrpg-local-tts/qwen-product.py', 'scripts/ttrpg-local-tts/qwen-native-eval-profile.json',
    'scripts/ttrpg-local-tts/runtime-profile.json', 'scripts/ttrpg-local-tts/README.md',
    'scripts/avg-local-music/engine.py', 'scripts/avg-local-music/server.py', 'scripts/avg-local-music/README.md',
    'scripts/generate-ai-manual.mjs', 'scripts/narrative-reader-instructions.mjs',
    'docs/MEMORY-WORKSPACE-GUIDE.md', 'docs/guides/CLIENT-DISTRIBUTION.md', 'README.md',
    '.github/ISSUE_TEMPLATE/bug.yml', '.github/workflows/release.yml',
  ]
  for (const file of tests) assert.equal(sourceDisposition(file, 'text-scanned'), 'engineering-evidence-retained', file)
  for (const file of internal) assert.equal(sourceDisposition(file, 'text-scanned'), 'engineering-instructions-retained', file)
  for (const file of product) assert.equal(sourceDisposition(file, 'text-scanned'), 'project-source', file)
})
