import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import { decodeText, findHan, findChineseLocaleSignals, scanRepository } from './inventory.mjs'

test('discovers comments, JSX, templates and regex text without treating any as exempt', () => {
  const text = '// 中文注释\n<div aria-label="关闭">保存</div>\n`前缀${value}后缀`\n/[中文]/'
  const hits = findHan(text)
  assert.deepEqual(hits.map(h => h.line), [1, 2, 3, 4])
  assert.equal(hits[1].spans.length, 2)
  assert.deepEqual(hits[0].spans[0], { column: 4, length: 4, form: 'literal' })
  assert.equal(findHan('English only').length, 0)
})

test('discovers encoded Han in JS, JSON and HTML, including supplementary code points', () => {
  const text = String.raw`\u4e2d \u{20000} &#x4e2d; &#20013; \uD840\uDC00 \u0041 &#65;`
  const spans = findHan(text)[0].spans
  assert.equal(spans.length, 5)
  assert.deepEqual(spans.map(s => s.form), ['unicode-escape', 'unicode-escape', 'html-entity', 'html-entity', 'unicode-surrogate-pair'])
  for (const span of spans) assert.ok(text.slice(span.column - 1, span.column - 1 + span.length).length)
  assert.equal(findHan(String.raw`&#xFFFFFFFF; \u{FFFFFF}`).length, 0)
})

test('locale assumptions are found even in entirely ASCII source', () => {
  assert.equal(findHan("recognition.lang = 'zh-CN'").length, 0)
  const hits = findChineseLocaleSignals("recognition.lang = 'zh-CN'\nconst lang = 'zh'\n// zh_Hans_CN\nconst x = 'en'")
  assert.deepEqual(hits.map(h => h.line), [1, 2, 3])
})

test('discovers CSS/Python escapes, percent-encoded names and uppercase HTML hex entities', () => {
  const text = String.raw`\4e2d \U00004e2d %E4%B8%AD &#X4E2D; &#20013 \0041 %FF`
  assert.equal(findHan(text)[0].spans.length, 5)
  assert.equal(findHan(text)[0].spans.filter(s => s.form === 'uri-escape').length, 1)
})

test('decodes UTF-8 and BOM-marked UTF-16; flags binary and invalid encoding for review', () => {
  assert.equal(decodeText(Buffer.from('中文'))?.text, '中文')
  const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('中文', 'utf16le')])
  assert.deepEqual(decodeText(le), { text: '中文', encoding: 'utf-16le' })
  const be = Buffer.from(le).swap16()
  assert.deepEqual(decodeText(be), { text: '中文', encoding: 'utf-16be' })
  assert.equal(decodeText(Buffer.from([0, 1, 2])), null)
  assert.equal(decodeText(Buffer.from([0xff, 0x81])), null)
  assert.equal(decodeText(Buffer.alloc(0))?.text, '')
})

test('covers the Git index, hidden paths and untracked files; records ignored and binary paths explicitly', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storyforge-i18n-inventory-'))
  try {
    /** @param {string[]} args */
    const git = args => execFileSync('git', ['-C', root, ...args], { stdio: 'pipe' })
    git(['init', '-q'])
    fs.mkdirSync(path.join(root, '.github'))
    fs.mkdirSync(path.join(root, 'public'))
    fs.writeFileSync(path.join(root, '.gitignore'), 'ignored/\n')
    fs.writeFileSync(path.join(root, '.github', 'hidden.txt'), '隐藏说明')
    fs.writeFileSync(path.join(root, 'plain.txt'), 'English only')
    fs.writeFileSync(path.join(root, 'public', 'image.png'), Buffer.from([0, 255, 0]))
    fs.writeFileSync(path.join(root, 'deleted.txt'), 'will be removed')
    git(['add', '.'])
    git(['-c', 'user.name=Inventory Test', '-c', 'user.email=inventory@example.invalid', 'commit', '-qm', 'fixture', '--no-gpg-sign'])
    fs.unlinkSync(path.join(root, 'deleted.txt'))
    fs.writeFileSync(path.join(root, '新文件.txt'), String.raw`\u4e2d`)
    fs.mkdirSync(path.join(root, 'ignored'))
    fs.writeFileSync(path.join(root, 'ignored', 'payload.txt'), 'private-sentinel')
    fs.symlinkSync('ignored/payload.txt', path.join(root, 'link.txt'))
    const report = scanRepository(root)
    assert.equal(report.summary.files, 7)
    assert.equal(report.summary.hanFiles, 2)
    assert.equal(report.summary.pathHanFiles, 1)
    assert.equal(report.files.find(f => f.path === '.github/hidden.txt')?.area, 'github-and-distribution')
    assert.equal(report.files.find(f => f.path === '新文件.txt')?.tracked, false)
    assert.equal(report.files.find(f => f.path === 'plain.txt')?.status, 'text-scanned')
    assert.equal(report.files.find(f => f.path === 'public/image.png')?.status, 'binary-or-encoding-review')
    assert.equal(report.files.find(f => f.path === 'link.txt')?.status, 'symlink-review')
    assert.equal(report.summary.readErrors, 1)
    assert.ok(report.ignoredPaths.includes('ignored/'))
    assert.ok(!JSON.stringify(report).includes('private-sentinel'))
    assert.ok(report.files.filter(f => f.sha256).every(f => /^[a-f0-9]{64}$/.test(f.sha256 ?? '')))
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
