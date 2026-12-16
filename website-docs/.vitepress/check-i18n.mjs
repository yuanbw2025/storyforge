import console from 'node:console'
import process from 'node:process'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { dirname, resolve, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** @param {string} dir @returns {string[]} */
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.name.startsWith('.') || e.name === 'public' || e.name === 'AGENTS.md' ? [] :
    e.isDirectory() ? walk(resolve(dir, e.name)) : e.name.endsWith('.md') ? [relative(root, resolve(dir, e.name))] : [])
const files = walk(root)
const languages = ['en', 'fr', 'de', 'it', 'es']
const source = files.filter(f => !/^(?:en|fr|de|it|es)\//.test(f))
const errors = []
/** @param {string} s */
const decode = s => s.replaceAll('&#123;', '{').replaceAll('&#125;', '}').replaceAll('\\_', '_')
for (const locale of languages) for (const file of source) {
  const target = resolve(root, locale, file)
  if (!existsSync(target)) { errors.push('Missing translated page: ' + locale + '/' + file); continue }
  const zh = decode(readFileSync(resolve(root, file), 'utf8'))
  const en = decode(readFileSync(target, 'utf8'))
  if (!/^# .+/m.test(en) && !en.includes('<h1>')) errors.push('Missing translated title: ' + locale + '/' + file)
  // Archives intentionally retain their Chinese originals through explicit English wrappers.
  if (file.startsWith('archive/') && file !== 'archive/index.md' || file === 'updates/historical-feature-updates.md') continue
  for (const [, href] of en.matchAll(/(?:\]\(|href=")["']?(\/[^\s)"']+)/g)) {
    const sharedDownload = /^\/downloads\/workshop\/(?:(?:zh-CN|en|fr|de|it|es)\/)?(?:storyforge-plugin-author\.zip|developer-prompt\.txt|developer-kit\.json)$/.test(href) && existsSync(resolve(root, 'public', href.slice(1)))
    if (!sharedDownload && !href.startsWith('/' + locale + '/') && !href.startsWith('/assets/') && !href.startsWith('/images/') && !href.startsWith('/brand/')) errors.push('Nonlocalized link: ' + locale + '/' + file + ' ' + href)
  }
  if (file.startsWith('prompts/c/')) {
    for (const [, variable] of zh.matchAll(/\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}/g)) {
      if (!en.includes('{{' + variable + '}}')) errors.push('Missing Prompt variable: ' + file + ' ' + variable)
    }
    for (const [, value] of zh.matchAll(/(?:asset_id|asset_family|version)\s*[：:]\s*([A-Za-z0-9._-]+)/g)) {
      if (!en.includes(value)) errors.push('Changed asset identity/version: ' + file + ' ' + value)
    }
  }
}
for (const file of files.filter(f => /^(?:en|fr|de|it|es)\//.test(f))) if (!source.includes(file.slice(file.indexOf('/') + 1))) errors.push('Orphan translated page: ' + file)
if (errors.length) { console.error([...new Set(errors)].join('\n')); process.exitCode = 1 }
else console.log('Six-language check passed: ' + source.length + ' canonical pages and five derived mirrors; localized links and C-suite variables/identities preserved. Semantic translation review remains required.')
