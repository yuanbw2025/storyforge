import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import ts from 'typescript'
import { collectProjectCopyBindings } from './project-copy-bindings.mjs'
import { projectStandaloneHosts } from './project-standalone-hosts.mjs'
import { hostCopy } from '../../services/feedback/project-copy.mjs'

const file = 'services/feedback/server.mjs'
const key = '/source_080c226c0ec5d34be06fd04a'
/** @param {string} source @param {string} [location] */
function bindings(source, location = file) {
  return collectProjectCopyBindings(ts.createSourceFile(location, source, ts.ScriptTarget.Latest, true))
}

test('host copy requires a real import in an approved executable and exact scalar arguments', () => {
  const head = "import {hostCopy as read} from './project-copy.mjs'\n"
  const body = "read(language,'zh-CN').text('" + key + "', {p0: filename})"
  assert.deepEqual(bindings(head + body).map(item => [item.key, item.parameterNames]), [[key, ['p0']]])
  assert.deepEqual(bindings(head + body, 'elsewhere/server.mjs'), [])
  assert.deepEqual(bindings(head.replace('./project-copy.mjs', './fake.mjs') + body), [])
  assert.deepEqual(bindings(head + 'function run(read) { return ' + body + ' }'), [])
  assert.throws(() => bindings(head + body.replace('{p0: filename}', 'fields')), /PARAMETERS_DYNAMIC/)
  assert.throws(() => bindings(head + body.replace("'zh-CN'", 'fallback')), /ARGUMENTS_INVALID/)
})

test('each executable receives exactly the indexed keys from all six columns and the same offline reader', () => {
  const outputs = projectStandaloneHosts(file => fs.readFileSync(file, 'utf8'))
  assert.equal(outputs.size, 6)
  for (const [path, content] of outputs) {
    assert.equal(fs.readFileSync(path, 'utf8'), content)
    if (!path.endsWith('.json')) continue
    const table = JSON.parse(content)
    assert.deepEqual(Object.keys(table).sort(), ['de', 'en', 'es', 'fr', 'it', 'zh-CN'])
    for (const locale of Object.keys(table)) assert.deepEqual(Object.keys(table[locale]), Object.keys(table.en))
  }
})

test('request languages are independent, never reparse parameters or allow unexpected ones', () => {
  const filename = '保留 {p0} $&.png'
  const en = hostCopy('fr;q=0, en-US;q=0.8, es;q=0.2', 'zh-CN')
  assert.equal(en.text(key, { p0: filename }), 'Image ' + filename + ' exceeds 10 MB')
  assert.equal(hostCopy('../xx, *', 'zh-CN').text(key, { p0: filename }), '图片 ' + filename + ' 超过 10MB')
  assert.throws(() => en.text(key), /PARAMETERS_INVALID/)
  assert.throws(() => en.text(key, { p0: filename, p1: 'other' }), /PARAMETERS_INVALID/)
  assert.throws(() => en.text('constructor'), /MESSAGE_MISSING/)
})

test('portable packages include the same commands and upgrade guidance in each language', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-readme-'))
  try {
    execFileSync(process.execPath, ['scripts/distribution/portable-readme.mjs', dir, '5.3.2'])
    const documents = ['README.txt', ...['en', 'fr', 'de', 'it', 'es'].map(tag => 'README.' + tag + '.txt')]
      .map(name => fs.readFileSync(path.join(dir, name), 'utf8'))
    assert.equal(new Set(documents).size, 6)
    for (const text of documents) {
      for (const token of ['5.3.2', 'Start-StoryForge.cmd', 'Start-StoryForge.command', 'Start-StoryForge.sh',
        'http://localhost:1111/storyforge/', 'JSON', 'Codex CLI']) assert.ok(text.includes(token), token)
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
