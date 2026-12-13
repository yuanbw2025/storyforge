import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import ts from 'typescript'
import { projectResourceRows } from './registered-project-copy.mjs'
import { formatMessage, formatMessageParts, messageParameters } from '../../src/i18n/message-contract.mjs'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'

/** @typedef {*} Json */
/** @param {string | Uint8Array} bytes */
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
/** @param {string} reason @returns {never} */
const fail = reason => { throw Error('I18N_BUILTIN_PRESENTATION_INVALID:' + reason) }
/** @param {string} text */
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** @param {string[]} parts */
const pointer = parts => '/' + parts.map(p => p.replaceAll('~', '~0').replaceAll('/', '~1')).join('/')

/** New fields require a deliberate display/control role, rather than silently
 * passing untranslated text into the localized metadata.
 * @param {string[]} parts @returns {'copy'|'control'}
 */
export function builtinMetadataStringRole(parts) {
  const parent = parts.at(-2), property = parts.at(-1) ?? ''
  if (parts[0] === 'CHAPTERS' || parent === 'steps' || ['name', 'role', 'title', 'description', 'subtitle', 'reason', 'hint'].includes(property)) return 'copy'
  if (parent === 'flags' || ['key', 'place', 'speaker', 'npc', 'color', 'clue', 'next'].includes(property)) return 'control'
  fail('unknown-native-string-field:' + pointer(parts))
}

/** Evaluate only the pinned, deterministic definitions and choice constructors.
 * No production, installation, database, model or author data is executed.
 * @param {string} root
 */
export async function builtinPresentationValues(root) {
  const bundle = await build({ stdin: { resolveDir: root, contents: `
    import * as A from './src/lib/aphelion/definition';
    import * as T from './src/lib/tidemark/definition';
    import {aphelionChoices} from './src/lib/aphelion/compiler';
    import {tidemarkChoices} from './src/lib/tidemark/compiler';
    export const games={aphelion:{metadata:{CAST:A.CAST,PLACES:A.PLACES,CHAPTERS:A.CHAPTERS,SCENES:A.SCENES,ALL_SCENES:A.ALL_SCENES,ENDINGS:A.ENDINGS,CLUES:A.CLUES,PUZZLES:A.PUZZLES},choices:aphelionChoices()},
      tidemark:{metadata:{CAST:T.CAST,PLACES:T.PLACES,CHAPTERS:T.CHAPTERS,SCENES:T.SCENES,ENDINGS:T.ENDINGS,CLUES:T.CLUES},choices:tidemarkChoices()}};
  ` }, bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent', plugins: [{ name: 'pure-builtin-choice-constructors',
    setup(bundler) {
      bundler.onLoad({ filter: /\/(?:aphelion|tidemark)\/compiler\.ts$/ }, args => {
        const source = fs.readFileSync(args.path, 'utf8'), tree = ts.createSourceFile(args.path, source, ts.ScriptTarget.Latest, true)
        const game = path.basename(path.dirname(args.path)), selected = tree.statements.filter(statement =>
          ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier) && statement.moduleSpecifier.text === './definition'
          || ts.isVariableStatement(statement) && statement.declarationList.declarations.some(d => ts.isIdentifier(d.name) && ['BRANCHES', 'at'].includes(d.name.text))
          || ts.isFunctionDeclaration(statement) && statement.name?.text === game + 'Choices')
        if (selected.length !== (game === 'tidemark' ? 4 : 3)) fail('choice-closure')
        return { contents: selected.map(s => s.getText(tree)).join('\n'), resolveDir: path.dirname(args.path), loader: 'ts' }
      })
    },
  }] })
  return (await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))).games
}

/** Native values and original positions identify copy; translated strings stay
 * solely in the master table. Structured machine fields are never projected.
 * @param {string} root @param {Json} table @param {Json[]} indexed
 */
export async function builtinGamePresentationPlan(root, table, indexed) {
  const games = await builtinPresentationValues(root), rows = new Map(projectResourceRows(table).map(r => [r.key, r]))
  /** @type {Record<string,Json>} */
  const metadata = {}
  /** @type {Record<string,Json>} */
  const choices = {}
  /** @type {Record<string,{path:string,sha256:string,bindings:Json[]}>} */
  const origins = {}
  for (const game of ['aphelion', 'tidemark']) {
    /** @type {Json[]} */
    const entries = []
    for (const basename of ['definition', 'compiler']) {
      const file = `src/lib/${game}/${basename}.ts`, source = fs.readFileSync(path.join(root, file)), index = indexed.find(f => f.path === file)
      if (!index || index.sha256 !== sha(source)) fail('source:' + file)
      origins[file] = { path: file, sha256: sha(source), bindings: [] }
      for (const occurrence of index.occurrences) {
        const key = occurrence.lookupKey ?? occurrence.references?.find((/** @type {string[]} */ r) => r[0] === 'domain:project-source')?.[1]
        const row = rows.get(key)
        if (!row) continue
        const parameters = messageParameters(row.source)
        const slots = Object.fromEntries(parameters.map((/** @type {string} */ name) => [name, '{' + name + '}']))
        for (const value of row.row.slice(2)) if (typeof value !== 'string' || !value.trim()
          || JSON.stringify(messageParameters(value)) !== JSON.stringify(parameters)) fail('translation:' + key)
        entries.push({ file, occurrence, key, row, parameters, source: formatMessage('zh-CN', key, row.source, slots) })
      }
    }
    /** @param {Json} entry */
    const touch = entry => {
      const { start, end, textHash } = entry.occurrence, list = origins[entry.file].bindings
      if (!list.some(b => b.start === start && b.end === end)) list.push({ start, end, textHash, key: entry.key })
    }
    /** @param {string} value @param {boolean} definitionOnly */
    const literal = (value, definitionOnly) => {
      const candidates = entries.filter(e => !e.parameters.length && e.source === value && (!definitionOnly || e.file.endsWith('/definition.ts')))
      if (!candidates.length) return null
      if (new Set(candidates.map(e => JSON.stringify(e.row.row.slice(2)))).size !== 1) fail('ambiguous:' + value)
      for (const candidate of candidates) touch(candidate)
      return { key: candidates[0].key, sourceHash: messageCatalogSourceHash(value), parameters: {} }
    }
    /** @param {string} value */
    const recipe = value => {
      if (!value) return null
      const fixed = literal(value, false)
      if (fixed) return fixed
      /** @type {Json[]} */
      const matches = []
      for (const entry of entries.filter(e => e.file.endsWith('/compiler.ts') && e.parameters.length === 1)) {
        const parts = formatMessageParts('zh-CN', entry.key, entry.row.source, { [entry.parameters[0]]: 'slot' })
        if (parts.filter((/** @type {Json} */ p) => p.kind === 'parameter').length !== 1) continue
        const pattern = new RegExp('^' + parts.map((/** @type {Json} */ p) => p.kind === 'literal' ? escape(p.text) : '(.+?)').join('') + '$', 'u')
        const captured = pattern.exec(value)
        if (!captured) continue
        const parameter = literal(captured[1], true)
        if (parameter) matches.push({ entry, parameter })
      }
      if (!matches.length) fail('unbound-choice:' + value)
      if (new Set(matches.map(m => m.entry.key + ':' + m.parameter.key)).size !== 1) fail('ambiguous-frame:' + value)
      const { entry, parameter } = matches[0]; touch(entry)
      return { key: entry.key, sourceHash: messageCatalogSourceHash(value), parameters: { [entry.parameters[0]]: { key: parameter.key } } }
    }
    const native = games[game].metadata
    /** @type {Record<string,Json>} */
    const fields = {}
    /** @param {string[]} parts @param {Json} value */
    function visit(parts, value) {
      if (typeof value === 'string') {
        if (builtinMetadataStringRole(parts) === 'control') return
        if (!value) return
        const entry = literal(value, true)
        if (!entry) fail('unbound-metadata:' + pointer(parts))
        fields[pointer(parts)] = entry
      } else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) visit([...parts, key], item)
    }
    visit([], native); metadata[game] = fields
    /** @type {Record<string,Json>} */
    const labels = {}
    for (const choice of games[game].choices) {
      if (Object.hasOwn(labels, choice.choiceKey)) fail('duplicate-choice')
      labels[choice.choiceKey] = Object.fromEntries(['text', 'description', 'unavailableReason'].map(field => [field, recipe(choice[field])]))
    }
    choices[game] = labels
  }
  for (const source of Object.values(origins)) source.bindings.sort((a, b) => a.start - b.start)
  return { metadata, choices, sources: Object.values(origins), native: games }
}
