import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import console from 'node:console'
import { fileURLToPath } from 'node:url'
import { projectResourceRows } from './registered-project-copy.mjs'
import { messageParameters } from '../../src/i18n/message-contract.mjs'

/** @param {string} root */
export function sharedErrorCopies(root) {
  const rows = new Map(projectResourceRows(JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))).map(r => [r.key, r]))
  const keys = ['/source_35b2348063a3993ad1fc37d1', '/source_914d54b044b36ee8cfa80a04', '/source_d789b319838484472ec58ae5']
  const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
  const messages = keys.map(key => {
    const row = rows.get(key)
    if (!row || row.row.slice(2).some(v => typeof v !== 'string' || !v.trim()) || messageParameters(row.source).length) {
      throw Error('SHARED_ERROR_RESOURCE_INVALID:' + key)
    }
    return { key, row: row.row }
  })
  return { messages: Object.fromEntries(locales.map((locale, i) => [locale,
    Object.fromEntries(messages.map(({ key, row }) => [key, row[i + 2]])),
  ])) }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), target = path.join(root, 'src/i18n/shared-error-copy.json'), content = JSON.stringify(sharedErrorCopies(root), null, 2) + '\n'
  if (process.argv[2] === '--write') fs.writeFileSync(target, content)
  else if (process.argv[2] !== '--check' || !fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== content) throw Error('SHARED_ERROR_COPY_OUTDATED')
  console.log('shared error copies: 3 master-backed messages, 6 locales')
}
