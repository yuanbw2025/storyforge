import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { assertStyleLearningProtocolAgreement } from '../../src/i18n/style-learning-protocol-contract.mjs'
import { assertPromptTranslation, parsePromptResource } from '../../src/i18n/prompt-contract.mjs'

const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'], asset = 'SF-TOOLS-style.learn'
/** @param {Pick<import('./translation-table.mjs').TranslationTable, 'rows'>} table */
export function checkStyleLearningProtocolRows(table) {
  const protocol = table.rows.find(row => row[0] === 'domain:project-source' && row[1] === '/source_ab9333de486b747b8cd7fe0c')
  const template = table.rows.find(row => row[0] === 'prompts' && row[1] === '/' + asset)
  if (!protocol || !template) throw new Error('I18N_STYLE_LEARNING_MASTER_MISSING')
  for (let index = 0; index < locales.length; index++) {
    const directives = protocol[index + 2], prompt = template[index + 2]
    if (typeof directives !== 'string') throw new Error('I18N_STYLE_LEARNING_PROTOCOL_INVALID')
    const systemPrompt = prompt !== null && typeof prompt === 'object' && 'systemPrompt' in prompt ? prompt.systemPrompt : undefined
    assertStyleLearningProtocolAgreement(directives, typeof systemPrompt === 'string' ? systemPrompt : '')
  }
  return { protocol, template }
}

function main() {
  const mode = process.argv[2]
  if (!['--write', '--check'].includes(mode)) throw new Error('I18N_STYLE_LEARNING_MODE_INVALID')
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), read = /** @param {string} file */ file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))
  const { template } = checkStyleLearningProtocolRows(read('i18n/translations.json')), catalog = read('src/i18n/prompts/catalog.json'), outputs = []
  for (const [index, locale] of locales.slice(1).entries()) {
    const file = `src/i18n/prompts/${locale}.json`, resource = parsePromptResource(read(file), catalog, locale), entry = resource.entries[asset]
    const projected = { ...entry, template: template[index + 3] }
    assertPromptTranslation(template[2], projected, catalog.entries[asset].sourceHash)
    if (!isDeepStrictEqual(entry.template, projected.template)) {
      if (mode === '--check') throw new Error('I18N_STYLE_LEARNING_RESOURCE_STALE')
      resource.entries[asset] = projected
      outputs.push([file, JSON.stringify(resource, null, 2) + '\n'])
    }
  }
  for (const [file, content] of outputs) fs.writeFileSync(path.join(root, file), content)
  process.stdout.write(JSON.stringify({ locales: 6, headingsPerLocale: 6, templateResources: 5, changedResources: outputs.length }) + '\n')
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
