import { hostCopy } from './project-copy.mjs'
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const notices = [['en', 'zh-CN', 'fr', 'de', 'it', 'es'].map(locale => hostCopy(locale, 'en').text('/source_bdbcc52a65e135f0bfa2cc38')).join(' / ')]
for (const [directory, entry] of Object.entries(lock.packages)) {
  if (!directory.startsWith('node_modules/') || !existsSync(directory)) continue
  const name = directory.split('node_modules/').at(-1)
  notices.push(`\n=== ${name} ${entry.version || ''} (${entry.license || ['en', 'zh-CN', 'fr', 'de', 'it', 'es'].map(locale => hostCopy(locale, 'en').text('/source_a07a67802b52d500b23484be')).join(' / ')}) ===\n`)
  for (const file of readdirSync(directory)) {
    if (/^(?:licen[sc]e|copying|notice)(?:[.\-_]|$)/i.test(file)) {
      try { notices.push(readFileSync(join(directory, file), 'utf8')) } catch { /* Directory entries are not notices. */ }
    }
  }
}
writeFileSync('dist/THIRD-PARTY-NOTICES.txt', notices.join('\n'))
