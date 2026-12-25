import assert from 'node:assert/strict'
import test from 'node:test'
import {createMarkdownRenderer} from 'vitepress'
import {readFileSync} from 'node:fs'
import {projectReadmes,documentControls,plainCommandFence,stabilizeReadme,supportProfileLabel} from './project-readmes.mjs'

const md = await createMarkdownRenderer(process.cwd() + '/website-docs')
const source = '# 快速开始\n\n[开始](#快速开始) · [安装](https://docs.storyforge-lab.com/getting-started/install)\n\n```bash\nnpm ci\n```\n'
const translated = '# Quick start\n\n[Start](#快速开始) · [Install](https://docs.storyforge-lab.com/getting-started/install)\n\n```bash\nnpm ci\n```\n'
const aliases = {root:['previous-root'],sections:{'快速开始':['previous-start']}}

test('keeps the support QR at the original address behind a localized README link', () => {
  const original = './docs/assets/support/afdian-aloneone.jpeg'
  const link = '[Voir le code QR (carte originale en chinois)](' + original + ')'
  assert.equal(supportProfileLabel(link, 'fr'), 'Voir le code QR (carte originale en chinois)')
  assert.throws(() => supportProfileLabel('!' + link, 'fr'), /SUPPORT_PROFILE_LINK_INVALID/)
  assert.throws(() => supportProfileLabel(link + '\n' + link, 'fr'), /SUPPORT_PROFILE_LINK_INVALID/)
  assert.throws(() => supportProfileLabel(link.replace('.jpeg', '.png'), 'fr'), /SUPPORT_PROFILE_LINK_INVALID/)
  assert.throws(() => supportProfileLabel('[原始二维码](' + original + ')', 'fr'), /SUPPORT_PROFILE_LABEL_INVALID/)
})

test('keeps existing section addresses and executable examples while routing the translated guide to its own language',()=>{
  const result=stabilizeReadme(source,translated,'fr',md,aliases,new Set(['/getting-started/install']))
  const links=documentControls(md,result.text).links
  assert.ok(links[0])
  assert.match(links[0],/^#section-[a-f0-9]{16}$/)
  assert.equal(links[1],'https://docs.storyforge-lab.com/fr/getting-started/install')
  assert.ok(result.text.includes('id="previous-root"'))
  assert.ok(result.text.includes('id="previous-start"'))
  assert.ok(result.text.includes('```bash\nnpm ci\n```'))
  assert.ok(!/\p{Script=Han}/u.test(md.utils.unescapeAll(md.render(result.text).replace(/<[^>]*>/g,''))))
})

test('rejects changed links, command bytes, heading shape and untranslated rendered or accessible copy',()=>{
  const invalid=[
    [translated.replace('https://docs.storyforge-lab.com/getting-started/install','https://example.invalid/'),'TRANSLATED_LINK_CHANGED'],
    [translated.replace('npm ci','npm run unsafe'),'CODE_OR_DIAGRAM_CONTROL_CHANGED'],
    [translated.replace('# Quick start','## Quick start'),'HEADING_STRUCTURE_CHANGED'],
    [translated+'\n遗漏中文\n','VISIBLE_CHINESE'],
    [translated+'\n&#20013;&#25991;\n','VISIBLE_CHINESE'],
    [translated+'\n<img alt="未译说明" />\n','VISIBLE_CHINESE'],
  ]
  for(const[text,code]of invalid)assert.throws(()=>stabilizeReadme(source,text,'en',md,aliases),new RegExp('I18N_README_'+code))
  assert.throws(()=>stabilizeReadme(source,translated,'en',md,{sections:{unrelated:['old']}}),/ANCHOR_REVIEW_REQUIRED/)
})

test('translates Mermaid labels while retaining node identities, edge operators and diagram shape',()=>{
  const a='# 图\n\n```mermaid\nflowchart LR\nA[作品] -->|作者确认| B[候选]\n```\n'
  const b='# Diagram\n\n```mermaid\nflowchart LR\nA[Work] -->|Author confirms| B[Candidate]\n```\n'
  assert.doesNotThrow(()=>stabilizeReadme(a,b,'en',md,{}))
  assert.throws(()=>stabilizeReadme(a,b.replace('B[Candidate]','C[Candidate]'),'en',md,{}),/CODE_OR_DIAGRAM_CONTROL_CHANGED/)
  assert.throws(()=>stabilizeReadme(a,b.replace('-->','-.->'),'en',md,{}),/CODE_OR_DIAGRAM_CONTROL_CHANGED/)
})

test('only plain command fences can remain untranslated',()=>{
  assert.ok(plainCommandFence('```bash\ngit clone https://example.invalid/source.git\ncd source\nnpm ci\n```'))
  for(const value of ['```bash\nnpm ci # Install dependencies\n```','```bash\nnpm ci # 安装\n```','```bash\nnpm 这里填写操作\n```','```text\nUse npm ci\n```','Use npm ci'])assert.ok(!plainCommandFence(value))
})

test('Markdown and HTML screenshot URLs select native editions after source-link integrity is checked',()=>{
  const a='# 首页\n\n![首页](./docs/assets/readme/home-current.png)\n\n<img src="./docs/assets/readme/data-current.png" alt="备份" />\n'
  const b='# Home\n\n![Home](./docs/assets/readme/home-current.png)\n\n<img src="./docs/assets/readme/data-current.png" alt="Backups" />\n'
  const result=stabilizeReadme(a,b,'fr',md,{})
  assert.ok(result.text.includes('](./website-docs/public/assets/current/fr/home-current.png)'))
  assert.ok(result.text.includes('src="./website-docs/public/assets/current/fr/data-current.png"'))
  assert.throws(()=>stabilizeReadme(a,b.replace('data-current.png','home-current.png'),'fr',md,{}),/TRANSLATED_LINK_CHANGED/)
})

test('projects all connection instructions into the five generated READMEs from the same source', async () => {
  const source = readFileSync(new URL('../../README.md', import.meta.url), 'utf8')
  const start = source.indexOf('### 从 Codex 或 IDE 连接 StoryForge')
  const end = source.indexOf('### 第一次接入 AI', start)
  assert(start > 0 && end > start)
  const {outputs, manifest} = await projectReadmes()
  const chapter = manifest.origins.filter(entry => entry.start >= start && entry.end <= end)
  assert.equal(chapter.length, source.slice(start, end).trim().split(/\n\n+/).length)
  assert(!('bilingualSupplement' in manifest))
  for (const origin of chapter) assert.deepEqual(Object.keys(origin.translations), ['zh-CN', 'en', 'fr', 'de', 'it', 'es'])
  assert.equal(outputs.length, 5)
  const tokens = documentControls(md, source).code
  /** @type {import('./translation-table.mjs').TranslationTable} */
  const { rows } = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
  const buttons = [
    '/source_8ae60b86979890e205d8a681', '/source_ad2a978460ec8dac901f7624',
    '/source_2a7b7a35c04a09a428cec6d6', '/source_4741b7b83ec2f52307760dd1',
    '/source_bbb52312e51a37d0f8ef4dfd',
  ].map(key => {
    const row = rows.find(item => item[0] === 'domain:project-source' && item[1] === key)
    assert.ok(row, key)
    return row
  })
  for (const [i, locale] of manifest.locales.entries()) {
    const text = i === 0 ? source : outputs.find(output => output.path === 'README.' + locale + '.md')?.text
    assert.ok(text, locale)
    for (const button of buttons) assert.ok(text.includes('**' + button[i + 2] + '**'), locale + ' ' + button[1])
  }
  for (const output of outputs) {
    assert.equal(output.text, readFileSync(new URL('../../' + output.path, import.meta.url), 'utf8'))
    assert.deepEqual(documentControls(md, output.text).code, tokens)
    assert.match(output.text, /storyforge_comic_draft_export/)
    assert.match(output.text, /storyforge_operation_find/)
    assert.match(output.text, /BROWSER_PAIRING_STATE_DIR/)
  }
})
