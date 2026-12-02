import assert from 'node:assert/strict'
import test from 'node:test'
import { collectCodeText, collectRepositorySource, sourceDisposition } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import { createHash } from 'node:crypto'
import { formatMessage } from '../../src/i18n/message-contract.mjs'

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
  for (const [path, content, expected] of [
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
  ]) {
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
  assert.ok(classified.indexed[0].retainedTokens.some(row=>row.kind==='comparison-identity'))
  assert.ok(classified.indexed[0].retainedTokens.some(row=>row.kind==='protocol-identity-value'))
  const incomplete='<p title="标题"><![CDATA[遗漏文字]]></p>'
  const uncovered=collectRepositorySource({table:{rows:[]},files:[{path:'public/incomplete.svg',area:'test',status:'text-scanned',han:findHan(incomplete)}],readFile:()=>incomplete})
  assert.deepEqual(uncovered.indexed[0].uncollectedHanLines,[])
  assert.ok(uncovered.indexed[0].uncollectedHanSpans.length>0,'a covered title on the same line cannot hide uncollected text')
  const artwork=collectRepositorySource({table:{rows:[]},files:[{path:'public/caption.png',area:'test',status:'binary-or-encoding-review',mediaReview:{fixedText:[{text:'项目图注',box:[0,0.9,0.3,0.1]}]}}],readFile:()=>{throw Error('Binary artwork must not be parsed as source')}})
  assert.equal(artwork.rows[0][2],'项目图注')
  assert.equal(artwork.indexed[0].occurrences[0].sourceAction,'localize-project-overlay-only')
  assert.equal(artwork.indexed[0].mediaReview.fixedText[0].text,undefined)
  assert.deepEqual(artwork.indexed[0].mediaReview.fixedText[0].references,artwork.indexed[0].occurrences[0].references)
  const identityJson='{\n"legacy":"旧名称",\n"label":"可显示内容"\n}'
  const hits=findHan(identityJson),hash=x=>createHash('sha256').update(x).digest('hex')
  const proof=hit=>({category:'machine-contract',literalHash:hash(identityJson.split('\n')[hit.line-1].trim()),count:1})
  const collect=entries=>collectRepositorySource({table:{rows:[]},files:[{path:'src/identity.json',area:'test',status:'text-scanned',han:hits}],reviews:new Map([['src/identity.json',entries]]),readFile:()=>identityJson})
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
  const concat=found.records.find(row=>row.kind==='concatenation')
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
  const literal=table.rows.find(row=>row[2].startsWith('原样'))
  assert.equal(formatMessage('zh-CN',literal[1],literal[2],{p0:'值'}),'原样 {p0}：值')
  const entity=table.rows.find(row=>row[2].startsWith('第 {{{'))
  assert.equal(formatMessage('zh-CN',entity[1],entity[2],{p0:'3'}),'第 {3} 页')
  const immutable=collectCodeText('src/Identity.ts', 'const protocol = {id: "固定-" + name};')
  assert.equal(immutable.records.length,0)
})

test('collects fixed English copy into its original column while keeping missing Chinese explicit', () => {
  const source='const page = <p title="Preview details">Ready <strong>{name}</strong></p>; const failure=new Error("Source unavailable"); const styles=cn("flex gap-2 items-center"); const fields={label:"artifactReady"}; const code=new Error("E_NOT_FOUND"); const input=<input accept="image/png,image/jpeg" />; const prefix=`${id}:conversation:${work}:candidate:`; const options=<option value="free">Free</option>;'
  const table={rows:[['core','/ready','就绪','Ready','Prêt','Bereit','Pronto','Listo']]}
  const result=collectRepositorySource({table,files:[{path:'src/English.tsx',area:'test',status:'text-scanned',han:[]}],readFile:()=>source,includeEnglish:true})
  assert.ok(result.rows.some(row=>row[2]===null && row[3]==='Source unavailable'))
  assert.ok(result.rows.some(row=>row[3]==='Ready {p0}'))
  assert.ok(result.rows.some(row=>row[3]==='Preview details'))
  assert.ok(result.rows.every(row=>row[2]===null && row.slice(4).every(value=>value===null)))
  assert.ok(!result.rows.some(row=>row[3]==='artifactReady'||row[3].includes('flex gap')||row[3]==='E_NOT_FOUND'))
  assert.ok(!result.rows.some(row=>row[3].startsWith('image/')||row[3].includes(':conversation:')||row[3]==='free'))
})
