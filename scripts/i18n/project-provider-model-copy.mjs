import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { projectResourceRows } from './registered-project-copy.mjs'
import { messageParameters } from '../../src/i18n/message-contract.mjs'
import { validateSourceTranslation } from './translation-controls.mjs'

const sourceFile = 'src/lib/types/ai.ts'
const outputFile = 'src/i18n/provider-model-copy.ts'
const manifestFile = 'docs/roadmap/internationalization-provider-model-copy-manifest.json'
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const sha = value => createHash('sha256').update(value).digest('hex')
const fail = code => { throw Error('I18N_PROVIDER_MODEL_' + code) }
const identityLabels = new Map([
  ['doubao\0doubao-1-5-pro-32k-250115', 'Doubao 1.5 Pro 32K'],
  ['gemini\0gemini-3.1-pro-preview', 'Gemini 3.1 Pro (Preview)'],
])
export const PROVIDER_MODEL_COPY_CONSUMERS = Object.freeze([
  { path: 'src/components/settings/AIConfigPanel.tsx', sha256: '7d482cff35641f649b64b3547fdfac933dd07bcc20c9ca820af71f6e2ebc57fc' },
  { path: 'src/components/settings/RacesGatewayEvalPanel.tsx', sha256: '13d8277099a04c796f5581876f03485406bd44b787270b51698d07c572de3341' },
])

/** Ordered source rows, rather than model IDs, own presentation: a provider
 * may list one ID twice with different descriptions. Never deduplicate it. */
export function providerModelCopyPlan(source, table) {
  const tree = ts.createSourceFile(sourceFile, source, ts.ScriptTarget.Latest, true)
  if (tree.parseDiagnostics.length) fail('SOURCE_SYNTAX')
  const declarations = []
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'PROVIDER_MODELS') declarations.push(node)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  if (declarations.length !== 1 || !ts.isObjectLiteralExpression(declarations[0].initializer)) fail('SOURCE_SHAPE')
  const resources = projectResourceRows(table), groups = [], entries = [], identities = [], providers = new Set()
  for (const property of declarations[0].initializer.properties) {
    if (!ts.isPropertyAssignment(property) || !ts.isArrayLiteralExpression(property.initializer)
      || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) fail('PROVIDER_SHAPE')
    const provider = property.name.text
    if (providers.has(provider)) fail('DUPLICATE_PROVIDER')
    providers.add(provider)
    const models = []
    for (const [index, item] of property.initializer.elements.entries()) {
      if (!ts.isObjectLiteralExpression(item)) fail('OPTION_SHAPE')
      const fields = new Map()
      for (const field of item.properties) {
        if (!ts.isPropertyAssignment(field) || !(ts.isIdentifier(field.name) || ts.isStringLiteral(field.name))
          || !['value', 'label', 'desc'].includes(field.name.text) || fields.has(field.name.text)
          || !ts.isStringLiteral(field.initializer) || !field.initializer.text.trim()) fail('FIELD_SHAPE')
        fields.set(field.name.text, field.initializer)
      }
      if (!fields.has('value') || !fields.has('label')) fail('OPTION_IDENTITY')
      const value = fields.get('value').text, model = { provider, index, value, fields: [] }
      for (const field of ['label', 'desc']) {
        const node = fields.get(field)
        if (!node) continue
        const origin = { start: node.getStart(tree), end: node.end, textHash: sha(node.text) }
        const identity = field === 'label' && identityLabels.get(provider + '\0' + value)
        if (identity) {
          if (node.text !== identity) fail('BRAND_IDENTITY_CHANGED')
          model.identityLabel = true
          identities.push({ provider, index, value, field, original: node.text, origin })
          continue
        }
        const matches = resources.filter(row => row.row[2] === node.text)
        const row = matches.find(row => row.row[0] === 'domain:project-source') ?? matches[0]
        if (!row || messageParameters(row.source).length) fail('TRANSLATION_MISSING')
        for (const [column, locale] of locales.entries()) {
          const translated = row.row[column + 2]
          if (typeof translated !== 'string' || !translated.trim() || messageParameters(translated).length) fail('TRANSLATION_MISSING')
          if (column && (/\p{Script=Han}/u.test(translated)
            || !validateSourceTranslation(row.source, translated, { targetLocale: locale }).valid)) fail('TRANSLATION_CONTROLS')
        }
        const entry = { provider, index, value, field, key: row.key, reference: row.row.slice(0, 2), origin }
        entries.push(entry); model.fields.push(entry)
      }
      models.push(model)
    }
    groups.push({ provider, models })
  }
  if (!entries.length) fail('EMPTY_CATALOG')
  return { groups, entries, identities }
}

export function providerModelCopyModule(plan) {
  let module = "import { getProjectCopy } from './project-copy-browser'\nimport { PROVIDER_MODELS } from '../lib/types/ai'\n\ninterface ProviderModelCopy { label: string; desc?: string }\ntype ModelCopyReader = (canonicalLabel: string) => ProviderModelCopy\n\n// Generated fixed presentation; edit only the master table and canonical model metadata.\nconst modelCopy: Record<string, readonly ModelCopyReader[]> = {\n"
  for (const group of plan.groups) {
    module += '  ' + JSON.stringify(group.provider) + ': [\n'
    for (const model of group.models) {
      const read = field => 'copy.text(' + JSON.stringify(model.fields.find(entry => entry.field === field).key) + ')'
      module += '    ' + (model.identityLabel ? 'canonicalLabel' : '()') + ' => {\n      const copy = getProjectCopy()\n      return { label: '
        + (model.identityLabel ? 'canonicalLabel' : read('label'))
        + (model.fields.some(entry => entry.field === 'desc') ? ', desc: ' + read('desc') : '') + ' }\n    },\n'
    }
    module += '  ],\n'
  }
  module += `}\n\n/** Custom names and stored configurations are never rewritten. An omitted\n * option index keeps the original first-match selection for duplicate IDs. */\nexport function getProviderModelCopy(provider: string, model: string, optionIndex?: number): ProviderModelCopy | undefined {\n  const options = Object.prototype.hasOwnProperty.call(PROVIDER_MODELS, provider) ? PROVIDER_MODELS[provider] : undefined\n  const index = optionIndex ?? options?.findIndex(option => option.value === model) ?? -1\n  const canonical = options?.[index]\n  if (!canonical || canonical.value !== model) return undefined\n  const read = Object.prototype.hasOwnProperty.call(modelCopy, provider) ? modelCopy[provider][index] : undefined\n  if (!read) throw new Error('I18N_PROVIDER_MODEL_COPY_MISSING')\n  return read(canonical.label)\n}\n`
  if (ts.createSourceFile(outputFile, module, ts.ScriptTarget.Latest, true).parseDiagnostics.length) fail('GENERATED_SYNTAX')
  return module
}

function assertConsumers(root) {
  for (const consumer of PROVIDER_MODEL_COPY_CONSUMERS) {
    if (sha(fs.readFileSync(path.join(root, consumer.path))) !== consumer.sha256) fail('CONSUMER_REVIEW_REQUIRED')
  }
  const allowed = new Set([sourceFile, outputFile, ...PROVIDER_MODEL_COPY_CONSUMERS.map(c => c.path)])
  function walk(directory) {
    for (const entry of fs.readdirSync(path.join(root, directory), { withFileTypes: true })) {
      const file = directory + '/' + entry.name
      if (entry.isSymbolicLink()) fail('SOURCE_SYMLINK')
      if (entry.isDirectory()) walk(file)
      else if (/\.tsx?$/.test(file) && !allowed.has(file) && fs.readFileSync(path.join(root, file), 'utf8').includes('PROVIDER_MODELS')) fail('NEW_CONSUMER_REQUIRES_REVIEW')
    }
  }
  walk('src')
}

export function projectProviderModelCopy(root, write = false) {
  assertConsumers(root)
  const source = fs.readFileSync(path.join(root, sourceFile), 'utf8')
  const table = JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))
  const plan = providerModelCopyPlan(source, table), module = providerModelCopyModule(plan)
  const proof = { schema: 'storyforge.i18n.provider-model-copy.v1', source: { path: sourceFile, sha256: sha(source) },
    generatorHash: sha(fs.readFileSync(fileURLToPath(import.meta.url))), runtime: { path: outputFile, sha256: sha(module) },
    locales, entries: plan.entries, identities: plan.identities, reviewedConsumers: PROVIDER_MODEL_COPY_CONSUMERS, wholeProjectAccepted: false }
  const changed = []
  for (const [file, text] of [[outputFile, module], [manifestFile, JSON.stringify(proof, null, 2) + '\n']]) {
    if (!fs.existsSync(path.join(root, file)) || fs.readFileSync(path.join(root, file), 'utf8') !== text) {
      changed.push(file)
      if (write) fs.writeFileSync(path.join(root, file), text)
    }
  }
  return { models: plan.groups.reduce((n, group) => n + group.models.length, 0), fields: plan.entries.length, identities: plan.identities.length, changed }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3 || !['--write', '--check'].includes(process.argv[2])) fail('MODE')
  const result = projectProviderModelCopy(path.resolve(import.meta.dirname, '../..'), process.argv[2] === '--write')
  console.log(JSON.stringify(result))
  if (process.argv[2] === '--check' && result.changed.length) process.exitCode = 1
}
