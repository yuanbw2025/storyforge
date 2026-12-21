import ts from 'typescript'
import path from 'node:path'
import fs from 'node:fs'
import { hostCallers } from './standalone-hosts.mjs'
import { collectProjectCopyBindings } from './project-copy-bindings.mjs'
import { projectResourceRows } from './registered-project-copy.mjs'
import { LOCALES } from './translation-table.mjs'

/** @param {(file: string) => string} read */
export function projectStandaloneHosts(read) {
  const table = JSON.parse(read('i18n/translations.json'))
  const rows = new Map(projectResourceRows(table).map(item => [String(item.key), item.row]))
  const reader = read('scripts/i18n/standalone-reader.mjs')
  /** @type {Map<string, string>} */
  const files = new Map()
  for (const [folder, callers] of hostCallers) {
    /** @type {Map<string, string[]>} */
    const keys = new Map()
    for (const file of callers) {
      const tree = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true)
      const bindings = collectProjectCopyBindings(tree)
      if (!bindings.length) throw new Error('I18N_HOST_BINDINGS_MISSING ' + file)
      for (const { key, parameterNames } of bindings) {
        const row = rows.get(key)
        if (!row) throw new Error('I18N_HOST_KEY_MISSING ' + file + ' ' + key)
        const values = row.slice(2).map(cell => {
          if (typeof cell !== 'string' || !cell.trim()) throw new Error('I18N_HOST_TEXT_MISSING ' + key)
          return cell
        })
        for (const cell of values) {
          const names = [...new Set([...cell.matchAll(/\{(p\d+)\}/g)].map(match => match[1]))].sort()
          if (names.join(',') !== parameterNames.join(',') || /[{}]/.test(cell.replace(/\{p\d+\}/g, ''))) {
            throw new Error('I18N_HOST_PARAMS_INVALID ' + file + ' ' + key)
          }
        }
        keys.set(key, values)
      }
    }
    const sorted = [...keys].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    const messages = Object.fromEntries(LOCALES.map((locale, i) =>
      [locale, Object.fromEntries(sorted.map(([key, row]) => [key, row[i]]))]))
    files.set(folder + '/project-copy.json', JSON.stringify(messages, null, 2) + '\n')
    files.set(folder + '/project-copy.mjs', reader)
  }
  return files
}

/** @param {string} root @param {boolean} [write] */
export function generateStandaloneHosts(root, write = false) {
  const outputs = projectStandaloneHosts(file => fs.readFileSync(path.join(root, file), 'utf8'))
  const changedFiles = []
  for (const [file, bytes] of outputs) {
    const target = path.join(root, file)
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== bytes) {
      changedFiles.push(file)
      if (write) fs.writeFileSync(target, bytes)
    }
  }
  return { host: 'standalone', files: outputs.size, changedFiles }
}
