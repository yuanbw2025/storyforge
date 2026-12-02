import assert from 'node:assert/strict'
import test from 'node:test'
import { collectCodeText, collectRepositorySource, sourceDisposition } from './collect-source-text.mjs'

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
    ['website-docs/Test.vue', '<!-- 工程注释 --><script setup lang="ts">const message = "请求失败"</script>\n<template><button title="按钮说明" :aria-label="t(\'保存\')">{{ t("确认") }}</button></template>', ['按钮说明', '请求失败', '保存', '确认']],
    ['public/test.html', '<script type="application/json">{\n"title": "播放器提示"\n}</script>', ['播放器提示']],
  ]) {
    const lines=content.split('\n').flatMap((line,i)=>/\p{Script=Han}/u.test(line)?[{line:i+1}]:[])
    const result=collectRepositorySource({table:{rows:[]}, files:[{path,area:'test',status:'text-scanned',han:lines}],readFile:()=>content})
    assert.deepEqual(result.rows.map(row=>row[2]),expected)
    assert.equal(result.indexed[0].parseErrors,0)
    assert.deepEqual(result.indexed[0].uncollectedHanLines,[])
  }
})
