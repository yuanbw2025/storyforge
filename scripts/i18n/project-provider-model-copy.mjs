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
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {'label' | 'desc'} DisplayField */
/** @typedef {{provider: string; index: number; value: string; field: DisplayField;
 * origin: {start: number; end: number; textHash: string}}} ModelFieldOrigin */
/** @typedef {ModelFieldOrigin & {key: string; reference: [string, string]}} ModelFieldBinding */
/** @typedef {{provider: string; index: number; value: string; fields: ModelFieldBinding[]; identityLabel?: true}} ModelCopy */
/** @typedef {{groups: {provider: string; models: ModelCopy[]}[]; entries: ModelFieldBinding[];
 * identities: (ModelFieldOrigin & {original: string})[]}} ProviderModelPlan */
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {string} code @returns {never} */
const fail = code => { throw Error('I18N_PROVIDER_MODEL_' + code) }
const identityLabels = new Map([
  ['doubao\0doubao-1-5-pro-32k-250115', 'Doubao 1.5 Pro 32K'],
  ['gemini\0gemini-3.1-pro-preview', 'Gemini 3.1 Pro (Preview)'],
])
export const PROVIDER_MODEL_COPY_CONSUMERS = Object.freeze([
  { path: 'src/components/settings/AIConfigPanel.tsx', sha256: 'b453e30fe25d699311bab256a00208cb4e2213e1f891f2ad7ac1177ba6139f2e' },
  { path: 'src/components/settings/RacesGatewayEvalPanel.tsx', sha256: '78bcb671a8347b19f31e1514b8a233851926708e0627fc93c2c6b0748c49483a' },
])

/** @param {string} file @param {string} source @param {string} failure */
function parseModelSource(file, source, failure) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  if (!('parseDiagnostics' in tree) || !Array.isArray(tree.parseDiagnostics) || tree.parseDiagnostics.length) fail(failure)
  return tree
}

/** Ordered source rows own presentation. A provider may list one ID twice
 * with different descriptions.
 * @param {string} source @param {TranslationTable} table @returns {ProviderModelPlan}
 */
export function providerModelCopyPlan(source, table) {
  const tree = parseModelSource(sourceFile, source, 'SOURCE_SYNTAX')
  /** @type {ts.VariableDeclaration[]} */
  const declarations = []
  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'PROVIDER_MODELS') declarations.push(node)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  const initializer = declarations[0]?.initializer
  if (declarations.length !== 1 || !initializer || !ts.isObjectLiteralExpression(initializer)) fail('SOURCE_SHAPE')
  const resources = projectResourceRows(table), providers = new Set()
  /** @type {ProviderModelPlan} */
  const plan = { groups: [], entries: [], identities: [] }
  for (const property of initializer.properties) {
    if (!ts.isPropertyAssignment(property) || !ts.isArrayLiteralExpression(property.initializer)
      || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) fail('PROVIDER_SHAPE')
    const provider = property.name.text
    if (providers.has(provider)) fail('DUPLICATE_PROVIDER')
    providers.add(provider)
    /** @type {ModelCopy[]} */
    const models = []
    for (const [index, item] of property.initializer.elements.entries()) {
      if (!ts.isObjectLiteralExpression(item)) fail('OPTION_SHAPE')
      /** @type {Map<string, ts.StringLiteral>} */
      const fields = new Map()
      for (const field of item.properties) {
        if (!ts.isPropertyAssignment(field) || !(ts.isIdentifier(field.name) || ts.isStringLiteral(field.name))
          || !['value', 'label', 'desc'].includes(field.name.text) || fields.has(field.name.text)
          || !ts.isStringLiteral(field.initializer) || !field.initializer.text.trim()) fail('FIELD_SHAPE')
        fields.set(field.name.text, field.initializer)
      }
      const valueField = fields.get('value')
      if (!valueField || !fields.has('label')) fail('OPTION_IDENTITY')
      const value = valueField.text
      /** @type {ModelCopy} */
      const model = { provider, index, value, fields: [] }
      for (const field of /** @type {const} */ (['label', 'desc'])) {
        const node = fields.get(field)
        if (!node) continue
        const origin = { start: node.getStart(tree), end: node.end, textHash: sha(node.text) }
        const identity = field === 'label' && identityLabels.get(provider + '\0' + value)
        if (identity) {
          if (node.text !== identity) fail('BRAND_IDENTITY_CHANGED')
          model.identityLabel = true
          plan.identities.push({ provider, index, value, field, original: node.text, origin })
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
        /** @type {ModelFieldBinding} */
        const entry = { provider, index, value, field, key: row.key, reference: [row.row[0], row.row[1]], origin }
        plan.entries.push(entry); model.fields.push(entry)
      }
      models.push(model)
    }
    plan.groups.push({ provider, models })
  }
  if (!plan.entries.length) fail('EMPTY_CATALOG')
  return plan
}

/** @param {ProviderModelPlan} plan */
export function providerModelCopyModule(plan) {
  let module = "import { getProjectCopy } from './project-copy-browser'\nimport { PROVIDER_MODELS } from '../lib/types/ai'\n\ninterface ProviderModelCopy { label: string; desc?: string }\ntype ModelCopyReader = (canonicalLabel: string) => ProviderModelCopy\n\n// Generated fixed presentation; edit only the master table and canonical model metadata.\nconst modelCopy: Record<string, readonly ModelCopyReader[]> = {\n"
  for (const group of plan.groups) {
    module += '  ' + JSON.stringify(group.provider) + ': [\n'
    for (const model of group.models) {
      /** @param {DisplayField} field */
      const read = field => {
        const selected = model.fields.find(entry => entry.field === field)
        if (!selected) fail('FIELD_BINDING_MISSING')
        return 'copy.text(' + JSON.stringify(selected.key) + ')'
      }
      module += '    ' + (model.identityLabel ? 'canonicalLabel' : '()') + ' => {\n      const copy = getProjectCopy()\n      return { label: '
        + (model.identityLabel ? 'canonicalLabel' : read('label'))
        + (model.fields.some(entry => entry.field === 'desc') ? ', desc: ' + read('desc') : '') + ' }\n    },\n'
    }
    module += '  ],\n'
  }
  module += `}\n\n/** Custom names and stored configurations are never rewritten. An omitted\n * option index keeps the original first-match selection for duplicate IDs. */\nexport function getProviderModelCopy(provider: string, model: string, optionIndex?: number): ProviderModelCopy | undefined {\n  const options = Object.prototype.hasOwnProperty.call(PROVIDER_MODELS, provider) ? PROVIDER_MODELS[provider] : undefined\n  const index = optionIndex ?? options?.findIndex(option => option.value === model) ?? -1\n  const canonical = options?.[index]\n  if (!canonical || canonical.value !== model) return undefined\n  const read = Object.prototype.hasOwnProperty.call(modelCopy, provider) ? modelCopy[provider][index] : undefined\n  if (!read) throw new Error('I18N_PROVIDER_MODEL_COPY_MISSING')\n  return read(canonical.label)\n}\n`
  parseModelSource(outputFile, module, 'GENERATED_SYNTAX')
  return module
}

/** @param {string} root */
function assertConsumers(root) {
  for (const consumer of PROVIDER_MODEL_COPY_CONSUMERS) {
    if (sha(fs.readFileSync(path.join(root, consumer.path))) !== consumer.sha256) fail('CONSUMER_REVIEW_REQUIRED')
  }
  const allowed = new Set([sourceFile, outputFile, ...PROVIDER_MODEL_COPY_CONSUMERS.map(c => c.path)])
  /** @param {string} directory */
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

/** @param {string} root */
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
