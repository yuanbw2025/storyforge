import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { isPair, isScalar, parseDocument, visit } from 'yaml'

/** @typedef {import('./project-canonical-source-bindings.mjs').CanonicalSourceFile} SourceFile */
/** @typedef {import('./translation-table.mjs').TranslationTable} Table */
/** @typedef {{name:string;description:string;title:string;body:Array<{
 * type:string;id?:string;attributes:{label?:string;value?:string;description?:string;placeholder?:string;
 * options?:Array<string|{label:string;required?:boolean}>};validations?:{required?:boolean}}>}} Form */
const kinds = ['bug', 'documentation', 'feature']
const languages = ['en', 'fr', 'de', 'it', 'es']
const repository = 'https://github.com/yuanbw2025/storyforge'
const manifest = 'scripts/i18n/project-issue-forms.mjs'
const pins = /** @type {Record<string,string>} */ ({
  "bug": "e62cd6f1db5cb1df71730cd97e08c734b9fd968bcfbfcba34a4a3720c9330de7",
  "documentation": "2a0c86f6620474ca252a99e8768bd783ab5b6532e3a914734cc9ed18135c13e0",
  "feature": "91b5b481ce065b03b614d94b78e5888ff58cf54477ed5d424de831a5cfacb20c"
})
/** @param {string} s */
const hash = s => createHash('sha256').update(s).digest('hex')
/** @param {string} file @returns {never} */
function fail(file) { throw new Error('I18N_ISSUE_GUIDE_MISMATCH ' + file) }
/** @param {string} locale */
const guide = locale => '.github/locales/' + locale + '/issues.md'
/** @param {string} kind */
export function issueGuideLinks(kind) {
  return languages.map(locale => '[' + locale.toUpperCase() + '](' + repository + '/blob/main/' + guide(locale) + '#' + kind + ')').join(' · ')
}

/** @param {string} kind @param {Form} form */
function section(kind, form) {
  const prefix = ({ bug:'[Bug]', documentation:'[Docs]', feature:'[Feature]' })[kind]
  if (!prefix) fail(kind)
  const parts = ['<a id="' + kind + '"></a>',
    '## [' + form.name + '](' + repository + '/issues/new?template=' + kind + '.yml)', form.description,
    form.title.trim() === prefix ? '`' + prefix + '`' : form.title.trim() + ' → `' + prefix + '`']
  for (const entry of form.body.slice(1)) {
    const a = entry.attributes
    if (entry.type === 'markdown' && a.value) {
      parts.push(a.value.trim())
      continue
    }
    if (!entry.id || !a.label) fail(kind)
    parts.push('### ' + a.label + (entry.validations?.required ? ' `*`' : ''))
    if (a.description) parts.push(a.description.trim())
    if (a.placeholder) parts.push(a.placeholder.trim().split('\n').map(text => '> ' + text).join('\n'))
    if (a.options) parts.push(a.options.map((option, i) => typeof option === 'string'
      ? (i + 1) + '. ' + option : '- [ ] ' + option.label + (option.required ? ' `*`' : '')).join('\n'))
  }
  return parts.join('\n\n')
}

/**
 * Keep the original bilingual form, option order, required checkboxes, ID and
 * issue title prefix. The links open matching instructions in the five other
 * application languages, derived from the exact original YAML scalar.
 * @param {string} root @param {readonly SourceFile[]} indexed @param {boolean} [write]
 */
export function reconcileIssueForms(root, indexed, write = false) {
  /** @param {string} file */
  const read = file => fs.readFileSync(path.join(root, file), 'utf8')
  /** @type {Table} */
  const table = JSON.parse(read('i18n/translations.json'))
  const rows = new Map(table.rows.filter(r => r[0] === 'domain:project-source').map(r => [r[1], r]))
  const manifestHash = hash(read(manifest))
  const sections = languages.map(() => /** @type {string[]} */ ([]))
  let verifiedOrigins = 0, canonicalBindings = 0
  const reviewedConsumers = []
  for (const kind of kinds) {
    const file = '.github/ISSUE_TEMPLATE/' + kind + '.yml'
    const text = read(file), sha256 = hash(text)
    if (sha256 !== pins[kind]) fail(file)
    const doc = parseDocument(text)
    if (doc.errors.length || doc.warnings.length || doc.getIn(['body', 0, 'attributes', 'value']) !== issueGuideLinks(kind)) fail(file)
    /** @type {Map<number, {end:number;key:string;textHash:string}>} */
    const origins = new Map()
    for (const [column, output] of sections.entries()) {
      const edition = doc.clone()
      visit(edition, {
        Scalar(key, node, parents) {
          // Never translate ids, labels applied to the issue, or field types.
          if (key !== 'value' && typeof key !== 'number') return
          const pair = [...parents].reverse().find(isPair)
          if (!pair || !isScalar(pair.key)) return
          const field = String(pair.key.value)
          if (!['name', 'title', 'label', 'description', 'placeholder', 'value', 'options'].includes(field)) return
          if (typeof node.value !== 'string' || !node.range) return
          const [start, end] = node.range
          const source = node.value, textHash = hash(source), address = '/source_' + textHash.slice(0, 24)
          const row = rows.get(address)
          if (!row || (source !== row[2] && source !== row[3])) return
          const translated = row[column + 3]
          if (typeof translated !== 'string' || !translated.trim()) fail(file)
          origins.set(start, { end, textHash, key: address })
          // The original form repeats a subset of the copy in English. Show
          // that part once, keeping slashes in examples and format names.
          if (field === 'value' && source.includes('\n\nThank you')) {
            const paragraphs = translated.trimEnd().split('\n\n')
            if (paragraphs.length < 2) fail(file)
            node.value = paragraphs.slice(0, -1).join('\n\n')
          } else if (/[\p{Script=Han}].* \/ [A-Za-z]/u.test(source) && !['placeholder'].includes(field)) {
            node.value = translated.split(' / ')[0]
          } else node.value = translated
        },
      })
      output.push(section(kind, edition.toJS()))
    }
    verifiedOrigins += origins.size
    reviewedConsumers.push({ path:file, sha256 })
    for (const target of indexed.filter(row => row.path === file)) {
      if (target.sha256 !== sha256) fail(file)
      const seen = new Set()
      for (const item of target.occurrences ?? []) {
        if (item.start === undefined) continue
        const match = origins.get(item.start)
        if (!match) continue
        const prior = item.canonicalProjection
        const current = item.binding === 'bound-native-metadata-projection'
          && prior?.manifest === manifest && prior.manifestHash === manifestHash && prior.profile === 'issueForms'
        if (seen.has(item.start) || item.end !== match.end || item.textHash !== match.textHash
          || item.references?.length !== 1 || item.references[0][0] !== 'domain:project-source'
          || item.references[0][1] !== match.key || (!current && (prior || item.binding !== 'requires-owner-review'))) fail(file)
        seen.add(item.start)
        item.binding = 'bound-native-metadata-projection'
        item.canonicalProjection = { manifest, manifestHash, profile:'issueForms', runtime:manifest, role:'canonical-native-presentation' }
      }
      if (seen.size !== origins.size) fail(file + ' ' + seen.size + '/' + origins.size)
      canonicalBindings += seen.size
    }
  }
  for (const [i, locale] of languages.entries()) {
    const file = guide(locale)
    const page = '# StoryForge · GitHub Issues\n\n' + sections[i].join('\n\n---\n\n') + '\n'
    if (write) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
      fs.writeFileSync(path.join(root, file), page)
    }
    if (read(file) !== page) fail(file)
    reviewedConsumers.push({ path:file, sha256:hash(page) })
  }
  return { manifest, manifestHash, verifiedOrigins, canonicalBindings, reviewedConsumers }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!['--check', '--write'].includes(process.argv[2])) fail(manifest)
  const result = reconcileIssueForms(process.cwd(), [], process.argv[2] === '--write')
  console.log(JSON.stringify({ sources:result.verifiedOrigins, editions:languages.length }))
}
