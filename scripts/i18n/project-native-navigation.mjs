import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import ts from 'typescript'
import { projectResourceRows } from './registered-project-copy.mjs'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'

/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const NATIVE_NAVIGATION_MANIFEST = 'docs/roadmap/internationalization-native-navigation-manifest.json'
export const NATIVE_NAVIGATION_RUNTIME = 'src/i18n/message-contract.mjs'
export const NATIVE_NAVIGATION_SOURCES = [
  'src/components/world-engine/navigation.ts', 'src/components/longform/navigation.ts',
  'src/components/comic/navigation.ts', 'src/components/motion-drama/navigation.ts',
  'src/components/avg/navigation.ts', 'src/components/ttrpg/author-navigation.ts',
  'src/components/ai-town/author-navigation.ts', 'src/components/layout/sidebar-tree.ts',
  'src/components/short-novel/ShortNovelFields.tsx',
]

// Actual readers and their presentation callers. --write never renews these.
export const NATIVE_NAVIGATION_CONSUMERS = [
  {
    "path": "src/lib/storyforge-mcp/project-sections.ts",
    "sha256": "56997d4c728ccf8915c19bad90db9392d57b88b2acd0d6face38e6b976470e6e"
  },
  {
    "path": "src/components/world-engine/world-engine-presentation.ts",
    "sha256": "27b1eeb40e900a94510f4d2818045b0a48a0ce49001f69637c1f25cda8919634"
  },
  {
    "path": "src/pages/WorldEnginePage.tsx",
    "sha256": "36ceba101f1f74600e042d58d560fe7e0827d29e85923462f96a774e3bfd5aef"
  },
  {
    "path": "src/i18n/longform-navigation.ts",
    "sha256": "8a651eddcb96dd908b0f78c691d1215c96f613907b6edfb56d7e519962bf7aa6"
  },
  {
    "path": "src/components/longform/LongformLayout.tsx",
    "sha256": "d5496bfe98bad8c70024eda336c4adc8af274b8d5d3a4f205d168a4eacc4cecb"
  },
  {
    "path": "src/pages/WorkspacePage.tsx",
    "sha256": "241bab38d6ac94d43f54799ed75aa921263c05e8633bddec3696d454d105a676"
  },
  {
    "path": "src/pages/LongformLibraryPage.tsx",
    "sha256": "4c084b13f1e2272d2f42c0ba10bb19e3f21968ae52de73e82fe06db641d88504"
  },
  {
    "path": "src/components/comic/navigation.ts",
    "sha256": "6228af4bce0dd8568f0e22a03b059a823d4531273e03f168f1ed3c540198e521"
  },
  {
    "path": "src/i18n/comic-ui.ts",
    "sha256": "501855e59103d5bf8682bf0ff8f7316670de7e63ad2f73d8f057ce63b94b7c6c"
  },
  {
    "path": "src/pages/ComicPage.tsx",
    "sha256": "35de4860d043f83a85f401aa12a078346720d4cc923579a7c772449fd56ca8d8"
  },
  {
    "path": "src/components/motion-drama/navigation.ts",
    "sha256": "4ba86ba02ec1e63171e44a160ae820821944711506b63f7fc426697af7f8a350"
  },
  {
    "path": "src/i18n/motion-ui.ts",
    "sha256": "36b90b0af2758ad1b98c2dfa2e360f10e47a3b403c6386e7e833fd37f82f6e00"
  },
  {
    "path": "src/pages/MotionMaterialsPage.tsx",
    "sha256": "40efaf5f628fa6bae148f17f98d32e4f96b968959e7a6982178b0cb529f98098"
  },
  {
    "path": "src/i18n/upper-product-navigation.ts",
    "sha256": "199101da4aa9c7a544a25497fb5f05126fe20480a1558089447a840b372582cf"
  },
  {
    "path": "src/pages/AvgPage.tsx",
    "sha256": "abbeb5598b4cc7c89e626fb34069d32ffa5ae81081d0a819309d61e7e5fcd5c7"
  },
  {
    "path": "src/pages/TtrpgPage.tsx",
    "sha256": "92b98919b89aa87cf2ed497a39e954b48fa03f91bb12c0218930b860b20ffc4e"
  },
  {
    "path": "src/pages/AiTownPage.tsx",
    "sha256": "2cc4b073b795b6654efead79ffcf6de69865037c4be287bb890b19a7b72e2013"
  },
  {
    "path": "src/i18n/module-content-type.ts",
    "sha256": "d03a1edb37b0df8222fbab80712e54e9db11cb631fbf2f89c75d9a29cc9346e0"
  },
  {
    "path": "src/components/layout/ContentTypeBadge.tsx",
    "sha256": "29c2cd4bea717fadab9d2559f5852fcfb484e1e99c30f98add7478c972d1f9e8"
  },
  {
    "path": "src/i18n/short-novel.ts",
    "sha256": "fc74352fb05ed5a90fe79241521b7c83063535bbcefc1d0689a975c3945324ae"
  },
  {
    "path": "src/components/short-novel/ShortNovelFields.tsx",
    "sha256": "a236c927441e539ae2fedd2ebe2e05ae3023ff5fa01b45c2d291cfabda71ddfc"
  },
  {
    "path": "src/i18n/project-copy-browser.ts",
    "sha256": "9fa1faccae1e3c880591f4f6b8cc0e54a42d0b788cc88fb9a4f2d9e13f91988d"
  },
  {
    "path": "src/i18n/core.ts",
    "sha256": "9c33bc659819a52c6244716a54ec3a328cbea654feccb39979b49fab7a9fc45f"
  },
  {
    "path": "src/i18n/project-copy-core.mjs",
    "sha256": "8c5f721bed9f6056dd3b3137bdb9b12b278005bd7caa542b5ffe04192fc7885a"
  },
  {
    "path": "src/i18n/index.ts",
    "sha256": "7614ff6c7f3380edf9d4cffdf8d09567303cf031ccc2d59376a6cf922a18da88"
  },
  {
    "path": "src/i18n/project-copy-host.ts",
    "sha256": "ee7fc6ee6a97ede8ff2df78783fa4c791e118bed35adb6dad1531fd03e85a131"
  },
  {
    "path": "src/i18n/message-contract.mjs",
    "sha256": "bb5e83f87a3035f13a79d0f265d3d3dd23cb35fba4966c5031ea9f078044e253"
  }
]

/** @typedef {'world' | 'longform' | 'comic' | 'motion' | 'avg' | 'ttrpg' | 'ai-town' | 'content-types' | 'short-fields'} NavigationFamily */
/** @typedef {{name: NavigationFamily; reader: string; roots?: Readonly<Record<string, string>>}} NavigationDefinition */
/** @typedef {{fieldLabel?: string; path?: (string | number)[]; phase?: string; section?: string; id?: string}} NavigationSlot */
/** @typedef {[string, string, ...unknown[]]} NavigationRow */
/** @typedef {{label: string; pages: NavigationRow[]}} WorkbenchGroup */
/** @typedef {{id: string; modules: NavigationRow[]}} WorldPage */
/** @typedef {{
 * WORLD_PAGES?: WorldPage[]; LONGFORM_VERSIONS?: NavigationRow[]; LONGFORM_SETTINGS?: NavigationRow[];
 * LONGFORM_SECTIONS?: NavigationRow[]; LONGFORM_STEPS?: {modules: NavigationRow[]}[];
 * AVG_WORKBENCH_GROUPS?: WorkbenchGroup[]; AVG_PRIMARY_NAV?: NavigationRow[]; AVG_PAGES?: NavigationRow[];
 * }} CanonicalReferences */
/** @typedef {{path: string; source: string; names: string[]; reexport?: boolean; dynamic?: boolean}} NavigationImport */
/** @typedef {{key: string; reference?: never} | {key?: never; reference: [string, string]}} NavigationAddress */
/** @typedef {Record<string, unknown> & {fieldLabel?: (source: string) => string; phaseLabel?: (source: string) => string}} NavigationView */
/** @type {Partial<Record<NavigationFamily, string>>} */
const upperPrefixes = { avg: 'AVG', ttrpg: 'TTRPG', 'ai-town': 'TOWN' }
/** @type {Partial<Record<NavigationFamily, string>>} */
const ownedDomains = { comic: 'comic-ui', motion: 'motion-ui', 'short-fields': 'short-novel' }
/** @type {readonly NavigationDefinition[]} */
const definitions = [
  { roots: { WORLD_PAGES: 'pages' }, reader: 'src/components/world-engine/world-engine-presentation.ts', name: 'world' },
  { roots: { LONGFORM_SECTIONS: 'sections', LONGFORM_STEPS: 'steps', LONGFORM_VERSIONS: 'versions', LONGFORM_SETTINGS: 'settings' }, reader: 'src/i18n/longform-navigation.ts', name: 'longform' },
  { roots: { COMIC_PAGES: 'pages', COMIC_GROUPS: 'groups', COMIC_CONTENT_GROUPS: 'contentGroups', comicPageDescription: 'descriptions' }, reader: 'src/components/comic/navigation.ts', name: 'comic' },
  { roots: { MOTION_PAGES: 'pages', MOTION_GROUPS: 'groups', MOTION_CONTENT_GROUPS: 'contentGroups', motionDescription: 'descriptions' }, reader: 'src/components/motion-drama/navigation.ts', name: 'motion' },
  { reader: 'src/i18n/upper-product-navigation.ts', name: 'avg' },
  { reader: 'src/i18n/upper-product-navigation.ts', name: 'ttrpg' },
  { reader: 'src/i18n/upper-product-navigation.ts', name: 'ai-town' },
  { roots: { MODULE_CONTENT_TYPE_DEFINITIONS: 'definitions' }, reader: 'src/i18n/module-content-type.ts', name: 'content-types' },
  { reader: 'src/i18n/short-novel.ts', name: 'short-fields' },
]
/** @param {string} source */
export const nativeNavigationReader = source => definitions[NATIVE_NAVIGATION_SOURCES.indexOf(source)]?.reader
/** @param {ts.Node | undefined} node */
const literal = node => node && ts.isStringLiteralLike(node) ? node.text : undefined
/** @param {ts.Node | undefined} node @returns {ts.Node} */
function unwrap(node) {
  if (!node) throw Error('I18N_NATIVE_NAVIGATION_READER_SHAPE_CHANGED')
  return ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node) ? unwrap(node.expression) : node
}
/** @param {ts.PropertyName} name */
const propertyName = name => ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name) ? name.text : undefined
/** @param {ts.Node | undefined} node @param {string | number | undefined} key */
const property = (node, key) => {
  const object = unwrap(node)
  if (!ts.isObjectLiteralExpression(object)) throw Error('I18N_NATIVE_NAVIGATION_READER_SHAPE_CHANGED')
  if (typeof key !== 'string') throw Error('I18N_NATIVE_NAVIGATION_READER_KEY_MISSING:' + key)
  const found = object.properties.filter(ts.isPropertyAssignment).find(item => propertyName(item.name) === key)
  if (!found) throw Error('I18N_NATIVE_NAVIGATION_READER_KEY_MISSING:' + key)
  return found.initializer
}
/** @param {ts.Node | undefined} node */
const caseBody = node => {
  const callable = unwrap(node)
  return ts.isArrowFunction(callable) ? unwrap(callable.body) : callable
}
/** @param {ts.Node | undefined} value */
const keyOf = value => {
  const node = unwrap(value)
  const key = ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'text' && literal(node.arguments[0])
  if (!key || !/^\/source_[a-f0-9]{24}$/.test(key)) throw Error('I18N_NATIVE_NAVIGATION_READER_ADDRESS_CHANGED')
  return key
}

/** Resolve the actual native address, rather than choosing another row whose
 * current translations merely happen to be equal. Consumer hashes and the
 * six real factory outputs independently check these static lookups.
 * @param {NavigationDefinition} definition @param {NavigationSlot} slot @param {{text: string}} record
 * @param {CanonicalReferences | null} canonical @param {string} readerText
 * @param {Record<string, string> | null} [domain] @returns {NavigationAddress} */
export function actualNavigationReference(definition, slot, record, canonical, readerText, domain) {
  const tree = ts.createSourceFile(definition.reader, readerText, ts.ScriptTarget.Latest, true)
  /** @type {Map<string, ts.Expression | undefined>} */
  const variables = new Map()
  /** @type {Map<string, ts.FunctionDeclaration>} */
  const functions = new Map()
  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) variables.set(node.name.text, node.initializer)
    if (ts.isFunctionDeclaration(node) && node.name) functions.set(node.name.text, node)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  /** @param {string} key */
  const pointer = key => '/' + key.replace(/~/g, '~0').replace(/\//g, '~1')
  if (definition.name === 'world') {
    const [, index, field, moduleIndex] = slot.path ?? []
    const page = typeof index === 'number' ? canonical?.WORLD_PAGES?.[index] : undefined
    if (!page) throw Error('I18N_NATIVE_NAVIGATION_READER_SHAPE_CHANGED')
    const moduleId = field === 'modules' && typeof moduleIndex === 'number' ? page.modules[moduleIndex]?.[0] : undefined
    if (field === 'modules' && !moduleId) throw Error('I18N_NATIVE_NAVIGATION_READER_SHAPE_CHANGED')
    const key = moduleId ? 'module_' + moduleId.replace(/-/g, '_') : (field === 'label' ? 'page_' : 'description_') + page.id.replace(/-/g, '_')
    return { reference: ['domain:world-engine', pointer(key)] }
  }
  const domainName = ownedDomains[definition.name]
  if (domainName) {
    const key = Object.entries(domain ?? {}).filter(([, value]) => value === record.text).at(-1)?.[0]
    if (!key) throw Error('I18N_NATIVE_NAVIGATION_OWNED_KEY_MISSING')
    return { reference: ['domain:' + domainName, pointer(key)] }
  }
  if (definition.name === 'longform') {
    const [section, index, field, moduleIndex] = slot.path ?? []
    if (typeof index !== 'number') throw Error('I18N_NATIVE_NAVIGATION_READER_SHAPE_CHANGED')
    if (section === 'versions' || section === 'settings') {
      const source = { versions: canonical?.LONGFORM_VERSIONS, settings: canonical?.LONGFORM_SETTINGS }[section]
      return { key: keyOf(property(variables.get(section), source?.[index]?.[0])) }
    }
    const group = section === 'sections' ? 'sections' : field === 'label' ? 'steps' : 'modules'
    const modules = canonical?.LONGFORM_STEPS?.[index]?.modules
    const id = group === 'sections' ? canonical?.LONGFORM_SECTIONS?.[index]?.[0]
      : modules?.[group === 'steps' ? 0 : typeof moduleIndex === 'number' ? moduleIndex : -1]?.[0]
    return { key: keyOf(property(variables.get(group), id)) }
  }
  const selected = definition.name === 'content-types'
    ? functions.get('getModuleContentTypeDefinition')?.body?.statements.find(ts.isReturnStatement)?.expression
    : variables.get('captions')
  const call = unwrap(selected)
  if (!ts.isCallExpression(call) || !ts.isElementAccessExpression(call.expression)) throw Error('I18N_NATIVE_NAVIGATION_READER_SHAPE_CHANGED')
  const container = unwrap(call.expression.expression)
  if (definition.name === 'content-types') return { key: keyOf(property(caseBody(property(container, slot.path?.[1])), slot.path?.[2])) }
  const maps = caseBody(property(container, definition.name))
  let group = slot.section, id = slot.id
  if (slot.path && typeof slot.path[1] === 'number') { group = 'groups'; id = canonical?.AVG_WORKBENCH_GROUPS?.[slot.path[1]]?.pages[0]?.[0] }
  if (slot.phase !== undefined) {
    const phase = canonical?.AVG_WORKBENCH_GROUPS?.find(item => item.label === slot.phase)
    const primary = canonical?.AVG_PRIMARY_NAV?.find(item => item[1] === slot.phase)
    group = phase ? 'groups' : primary ? 'primary' : 'pages'
    id = phase?.pages[0]?.[0] ?? primary?.[0] ?? canonical?.AVG_PAGES?.find(item => item[1] === slot.phase && item[2] === slot.phase)?.[0]
  }
  return { key: keyOf(property(property(maps, group), id)) }
}

/** @param {string} file @param {string} source */
export function nativeNavigationImports(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  /** @type {NavigationImport[]} */
  const result = []
  /** @param {ts.Node | undefined} value */
  const target = value => {
    if (!value || !ts.isStringLiteralLike(value)) return undefined
    const specifier = value.text
    const resolved = (specifier.startsWith('@/') ? 'src/' + specifier.slice(2) : path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier))).replace(/\.[jt]sx?$/, '')
    return NATIVE_NAVIGATION_SOURCES.find(item => item !== NATIVE_NAVIGATION_SOURCES[8] && item.replace(/\.tsx?$/, '') === resolved)
  }
  /** @param {string} sourceFile @param {string} name */
  const metadata = (sourceFile, name) => {
    const family = definitions[NATIVE_NAVIGATION_SOURCES.indexOf(sourceFile)]
    return Object.hasOwn(family.roots ?? {}, name) || family.name === 'world' && ['WORLD_CONTENT_PAGES', 'WORLD_PRIMARY_PAGES'].includes(name)
      || ['avg', 'ttrpg', 'ai-town'].includes(family.name) && /^(AVG|TTRPG|TOWN)_[A-Z_]+$/.test(name)
  }
  for (const node of tree.statements) {
    const reexport = ts.isExportDeclaration(node)
    if (!reexport && !ts.isImportDeclaration(node)) continue
    const sourceFile = target(node.moduleSpecifier)
    if (!sourceFile || (reexport ? node.isTypeOnly : node.importClause?.isTypeOnly)) continue
    const bindings = reexport ? node.exportClause : node.importClause?.namedBindings
    const names = bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings))
      ? bindings.elements.filter(item => !item.isTypeOnly && metadata(sourceFile, (item.propertyName ?? item.name).text)).map(item => (item.propertyName ?? item.name).text) : ['*']
    if (names.length) result.push({ path: file, source: sourceFile, names, reexport })
  }
  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const source = target(node.arguments[0])
      if (source) result.push({ path: file, source, names: ['*'], dynamic: true })
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return result
}

/** @param {string} projectRoot */
function checkImporters(projectRoot) {
  /** @type {NavigationImport[]} */
  const importers = []
  const reviewed = new Set(NATIVE_NAVIGATION_CONSUMERS.map(item => item.path))
  /** @param {string} folder */
  function walk(folder) {
    if (!fs.existsSync(folder)) return
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name)
      if (entry.isDirectory()) walk(file)
      else if (entry.isFile() && /\.tsx?$/.test(file)) {
        const source = fs.readFileSync(file, 'utf8')
        if (!/navigation|sidebar-tree/.test(source)) continue
        const current = nativeNavigationImports(path.relative(projectRoot, file).split(path.sep).join('/'), source)
        for (const item of current) if (!reviewed.has(item.path) || item.reexport) throw Error('I18N_NATIVE_NAVIGATION_IMPORT_REVIEW_REQUIRED:' + item.path)
        importers.push(...current)
      }
    }
  }
  walk(path.join(projectRoot, 'src')); walk(path.join(projectRoot, 'ui-preview/src'))
  return importers.sort((a, b) => (a.path + a.source).localeCompare(b.path + b.source, 'en'))
}

/** Only statically declared metadata positions are eligible. IDs, comparison
 * rules, arbitrary same-text literals and author values are not selected.
 * @param {ts.SourceFile} tree @param {ts.StringLiteralLike} node @param {NavigationFamily} family
 * @returns {NavigationSlot | undefined} */
export function navigationOriginSlot(tree, node, family) {
  if (family === 'short-fields') {
    const tuple = node.parent
    if (!ts.isArrayLiteralExpression(tuple) || tuple.elements[1] !== node || !literal(tuple.elements[0])) return undefined
    for (let owner = tuple.parent; owner; owner = owner.parent) {
      if (ts.isVariableDeclaration(owner) && ['brief', 'design', 'plan'].includes(owner.name.getText(tree)) && owner.parent.parent.parent === tree) return { fieldLabel: node.text }
      if (ts.isJsxAttribute(owner) && owner.name.getText(tree) === 'fields' && owner.parent.parent.tagName?.getText(tree) === 'Fields') return { fieldLabel: node.text }
      if (ts.isCallExpression(owner) && ts.isPropertyAccessExpression(owner.expression) && owner.expression.name.text === 'map'
        && node.getStart(tree) >= owner.expression.expression.getStart(tree) && node.end <= owner.expression.expression.end
        && owner.arguments[0] && /(?:labelText|shortNovelOwnedLabelV1)\(/.test(owner.arguments[0].getText(tree))) return { fieldLabel: node.text }
    }
    return undefined
  }
  /** @type {ts.Node} */
  let current = node
  /** @type {(string | number)[]} */
  const parts = []
  while (current.parent) {
    const parent = current.parent
    if (ts.isAsExpression(parent) || ts.isSatisfiesExpression(parent) || ts.isParenthesizedExpression(parent)) current = parent
    else if (ts.isArrayLiteralExpression(parent)) { parts.unshift(parent.elements.findIndex(element => element === current)); current = parent }
    else if (ts.isPropertyAssignment(parent) && parent.initializer === current && !ts.isComputedPropertyName(parent.name)) {
      const key = propertyName(parent.name)
      if (key === undefined) return undefined
      parts.unshift(key); current = parent.parent
    } else if (ts.isVariableDeclaration(parent) && parent.initializer === current && ts.isIdentifier(parent.name)) {
      if (!ts.isVariableStatement(parent.parent.parent) || parent.parent.parent.parent !== tree) return undefined
      const name = parent.name.text, definition = definitions.find(item => item.name === family)
      const prefix = upperPrefixes[family]
      if (prefix) {
        if (!new RegExp('^' + prefix + '_(?:PAGES|PRIMARY(?:_NAV)?|(?:SETUP|BUILD|PLAY|PLAYER)_PAGES|WORKBENCH_GROUPS)$').test(name)) return undefined
        const tuple = node.parent
        if (ts.isArrayLiteralExpression(tuple) && literal(tuple.elements[0]) && tuple.elements[1] === node) {
          return { section: /PRIMARY/.test(name) ? 'primary' : 'pages', id: literal(tuple.elements[0]) }
        }
        if (family === 'avg' && name === 'AVG_PAGES' && ts.isArrayLiteralExpression(tuple) && tuple.elements[2] === node) return { phase: node.text }
        if (family === 'avg' && name === 'AVG_WORKBENCH_GROUPS' && parts.at(-1) === 'label') return { path: ['groups', ...parts] }
        return undefined
      }
      const section = definition?.roots?.[name]
      if (!section) return undefined
      const last = parts.at(-1)
      const allowed = section === 'descriptions' || last === 'label' || last === 'description'
        || last === 1 && (section === 'sections' || section === 'pages' || parts.includes('modules'))
        || family === 'longform' && (section === 'versions' || section === 'settings')
          && parts.length === 2 && typeof parts[0] === 'number' && last === 1
      return allowed ? { path: [section, ...parts] } : undefined
    } else return undefined
  }
}

/** @param {unknown} value @param {readonly (string | number)[]} parts */
const at = (value, parts) => parts.reduce((item, key) => item && typeof item === 'object' ? Reflect.get(item, key) : undefined, value)
/** @param {NavigationView} view @param {NavigationSlot} slot */
function slotValue(view, slot) {
  if (slot.fieldLabel !== undefined) return view.fieldLabel?.(slot.fieldLabel)
  if (slot.path) return at(view, slot.path)
  if (slot.phase !== undefined) return view.phaseLabel?.(slot.phase)
  const section = slot.section === undefined ? undefined : view[slot.section]
  return Array.isArray(section) ? section.find(item => Array.isArray(item) && item[0] === slot.id)?.[1] : undefined
}
/** @param {unknown} left @param {unknown} right @param {string} code */
const equal = (left, right, code) => { if (JSON.stringify(left) !== JSON.stringify(right)) throw Error(code) }

/** @param {NavigationView} view */
function shape(view) {
  /** @type {Record<string, unknown>} */
  const result = {}
  for (const [key, value] of Object.entries(view)) {
    if (typeof value === 'function') continue
    if (key === 'descriptions' || key === 'definitions') {
      if (!value || typeof value !== 'object') throw Error('I18N_NATIVE_NAVIGATION_READER_SHAPE_CHANGED')
      result[key] = Object.keys(value)
    } else {
      if (!Array.isArray(value)) throw Error('I18N_NATIVE_NAVIGATION_READER_SHAPE_CHANGED')
      result[key] = value.map(item => {
        if (Array.isArray(item)) return [item[0], ...item.slice(2)]
        const { id, auxiliary, modules, pages } = item
        return { id, auxiliary, modules: Array.isArray(modules) ? modules.map(row => row[0]) : undefined, pages }
      })
    }
  }
  return result
}

/** Read the real native factories in an isolated preview-language adapter.
 * No browser window, author database, model request or native bridge is used. */
export async function generateNativeNavigation(projectRoot = root, write = false) {
  for (const entry of NATIVE_NAVIGATION_CONSUMERS) {
    if (sha(fs.readFileSync(path.join(projectRoot, entry.path))) !== entry.sha256) throw Error('I18N_NATIVE_NAVIGATION_REVIEW_REQUIRED:' + entry.path)
  }
  const importers = checkImporters(projectRoot)
  /** @type {Map<string, PropertyDescriptor | undefined>} */
  const previous = new Map()
  const cache = fs.mkdtempSync(path.join(os.tmpdir(), 'storyforge-native-navigation-'))
  /** @type {import('vite').ViteDevServer | undefined} */
  let server
  const storage = { getItem: () => null, setItem() {}, removeItem() {} }
  for (const [key, value] of Object.entries({ window: { location: new URL('http://localhost/?i18nPreview=1'), addEventListener() {}, removeEventListener() {} }, localStorage: storage, sessionStorage: storage, fetch: () => { throw Error('I18N_NATIVE_NAVIGATION_NETWORK_FORBIDDEN') } })) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key)); Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  }
  try {
    const vite = await createServer({ configFile: false, root: projectRoot, appType: 'custom', logLevel: 'error', cacheDir: cache,
      resolve: { alias: { '#project-copy-host': path.join(projectRoot, 'src/i18n/project-copy-host.ts') } },
      optimizeDeps: { noDiscovery: true, entries: [] }, ssr: { optimizeDeps: { noDiscovery: true, include: [] } },
      server: { middlewareMode: true, watch: null, hmr: false, open: false } })
    server = vite
    /** @param {string} file */
    const load = file => vite.ssrLoadModule('/' + file)
    const language = await load('src/i18n/index.ts'), table = JSON.parse(fs.readFileSync(path.join(projectRoot, 'i18n/translations.json'), 'utf8'))
    const resourceRows = projectResourceRows(table).filter(row => messageParameters(row.source).length === 0)
    const byKey = new Map(resourceRows.map(row => [row.key, row])), byReference = new Map(resourceRows.map(row => [(row.reference ?? ['domain:project-source', row.key]).join('\0'), row]))
    const sources = NATIVE_NAVIGATION_SOURCES.map(file => ({ path: file, sha256: sha(fs.readFileSync(path.join(projectRoot, file))) }))
    const families = []
    for (let i = 0; i < definitions.length; i++) {
      const definition = definitions[i], file = sources[i].path, text = fs.readFileSync(path.join(projectRoot, file), 'utf8')
      const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
      /** @type {Map<string, ts.StringLiteralLike>} */
      const nodes = new Map()
      /** @param {ts.Node} node */
      function visit(node) { if (ts.isStringLiteralLike(node)) nodes.set(node.getStart(tree) + ':' + node.end, node); ts.forEachChild(node, visit) }
      visit(tree)
      const records = [...nodes.values()].flatMap(node => {
        const slot = navigationOriginSlot(tree, node, definition.name)
        // Existing technical module acronym; the source census retains this
        // identity separately. It cannot cover any other same-text position.
        if (node.text === 'NPC' && ts.isArrayLiteralExpression(node.parent) && literal(node.parent.elements[0]) === 'characters-npc') return []
        const record = { start: node.getStart(tree), end: node.end, line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1, text: node.text, params: [] }
        return slot ? [{ record, slot }] : []
      })
      if (!records.length || records.some(item => item.record.params.length)) throw Error('I18N_NATIVE_NAVIGATION_ORIGINS_INVALID:' + file)
      const reader = await load(definition.reader), canonical = definition.name === 'short-fields' ? {} : await load(file)
      const domainName = ownedDomains[definition.name]
      const domain = domainName ? (await load('src/i18n/domains/' + domainName + '/zh-CN.json')).default : null
      const readerText = fs.readFileSync(path.join(projectRoot, definition.reader), 'utf8')
      /** @type {string[][]} */
      const views = []
      const originals = definition.name === 'short-fields' ? undefined : JSON.stringify(canonical)
      for (const locale of locales) {
        await language.changeLanguage(locale)
        if (language.getLang() !== locale) throw Error('I18N_NATIVE_NAVIGATION_LOCALE_NOT_COMMITTED')
        /** @type {NavigationView} */
        let view
        /** @type {NavigationView | undefined} */
        let expected
        switch (definition.name) {
          case 'world': {
            view = { pages: reader.getWorldNavigation(locale).pages }; expected = { pages: canonical.WORLD_PAGES }; break
          }
          case 'longform': {
            view = reader.getLongformNavigation(); expected = { versions: canonical.LONGFORM_VERSIONS, settings: canonical.LONGFORM_SETTINGS,
              sections: canonical.LONGFORM_SECTIONS, steps: canonical.LONGFORM_STEPS }; break
          }
          case 'comic': case 'motion': {
            const comic = definition.name === 'comic', prefix = comic ? 'COMIC' : 'MOTION'
            view = reader[comic ? 'comicNavigationV1' : 'motionNavigationV1'](locale)
            expected = { pages: canonical[prefix + '_PAGES'], groups: canonical[prefix + '_GROUPS'], contentGroups: canonical[prefix + '_CONTENT_GROUPS'], descriptions: canonical[comic ? 'comicPageDescription' : 'motionDescription'] }; break
          }
          case 'content-types': {
            view = { definitions: Object.fromEntries(Object.keys(canonical.MODULE_CONTENT_TYPE_DEFINITIONS).map(type => [type, reader.getModuleContentTypeDefinition(type)])) }
            expected = { definitions: canonical.MODULE_CONTENT_TYPE_DEFINITIONS }; break
          }
          case 'short-fields': view = { fieldLabel: source => reader.shortNovelOwnedLabelV1(locale, source) }; break
          default: {
            const prefix = upperPrefixes[definition.name]
            if (!prefix) throw Error('I18N_NATIVE_NAVIGATION_READER_SHAPE_CHANGED')
            /** @type {{pageLabel: (id: string) => string; groupLabel: (id: string) => string; primary: NavigationRow[]}} */
            const native = reader.getUpperProductNavigation(definition.name)
            /** @type {WorkbenchGroup[]} */
            const groups = canonical.AVG_WORKBENCH_GROUPS ?? []
            /** @type {NavigationRow[]} */
            const pages = canonical[prefix + '_PAGES']
            view = { pages: pages.map(([id]) => [id, native.pageLabel(id)]), primary: native.primary,
              groups: groups.map(group => ({ label: native.groupLabel(group.pages[0][0]), pages: group.pages.map(page => page[0]) })),
              phaseLabel: source => {
                const group = groups.find(group => group.label === source)
                if (group) return native.groupLabel(group.pages[0][0])
                /** @type {NavigationRow[]} */
                const primaryRoutes = canonical.AVG_PRIMARY_NAV
                const primary = primaryRoutes.find(item => item[1] === source)
                if (primary) {
                  const translated = native.primary.find(item => item[0] === primary[0])
                  if (!translated) throw Error('I18N_NATIVE_NAVIGATION_PHASE_UNMAPPED')
                  return translated[1]
                }
                /** @type {NavigationRow[]} */
                const avgPages = canonical.AVG_PAGES
                const page = avgPages.find(item => item[1] === source && item[2] === source)
                if (page) return native.pageLabel(page[0])
                throw Error('I18N_NATIVE_NAVIGATION_PHASE_UNMAPPED')
              } }
            expected = { pages: pages.map(([id, label]) => [id, label]), primary: canonical[prefix === 'AVG' ? 'AVG_PRIMARY_NAV' : prefix + '_PRIMARY'], groups: groups.map(group => ({ label: group.label, pages: group.pages.map(page => page[0]) })) }
          }
        }
        if (expected) {
          equal(shape(view), shape(expected), 'I18N_NATIVE_NAVIGATION_IDENTITIES_CHANGED:' + definition.name)
          if (locale === 'zh-CN') equal(JSON.parse(JSON.stringify(view)), expected, 'I18N_NATIVE_NAVIGATION_SOURCE_CHANGED:' + definition.name)
        }
        views.push(records.map(({ record, slot }) => {
          const value = slotValue(view, slot)
          if (typeof value !== 'string' || !value.trim() || locale !== 'zh-CN' && /\p{Script=Han}/u.test(value)) throw Error('I18N_NATIVE_NAVIGATION_DISPLAY_MISSING:' + file + ':' + record.line + ':' + locale)
          return value
        }))
      }
      if (originals !== undefined && JSON.stringify(canonical) !== originals) throw Error('I18N_NATIVE_NAVIGATION_CANONICAL_MUTATED')
      const entries = records.map(({ record, slot }, index) => {
        const values = views.map(view => view[index]), address = actualNavigationReference(definition, slot, record, canonical, readerText, domain)
        const row = address.reference ? byReference.get(address.reference.join('\0')) : byKey.get(address.key)
        if (!row || values[0] !== record.text || row.row.slice(2).some((value, i) =>
          typeof value !== 'string' || formatMessage(locales[i], row.key, value, {}) !== values[i])) throw Error('I18N_NATIVE_NAVIGATION_TABLE_MISMATCH:' + file + ':' + record.line)
        return { path: file, key: row.key, reference: row.reference ?? ['domain:project-source', row.key], origin: { start: record.start, end: record.end, line: record.line, textHash: sha(record.text) },
          reader: definition.reader, readerHash: sha(fs.readFileSync(path.join(projectRoot, definition.reader))), slot, valuesHash: sha(JSON.stringify(values)) }
      })
      families.push({ name: definition.name, entries })
    }
    const manifest = { schema: 'storyforge.i18n.native-navigation.v1', sources, runtime: { path: NATIVE_NAVIGATION_RUNTIME, sha256: sha(fs.readFileSync(path.join(projectRoot, NATIVE_NAVIGATION_RUNTIME))) },
      generatorHash: sha(fs.readFileSync(fileURLToPath(import.meta.url))), locales, entries: families.flatMap(family => family.entries),
      dependencies: [...new Map([...sources, ...NATIVE_NAVIGATION_CONSUMERS].map(item => [item.path, item])).values()], consumers: NATIVE_NAVIGATION_CONSUMERS, importers,
      scope: { actualNativeFactories: true, stableNavigationIdentities: true, authorValuesAccepted: false, modelCalls: 0, browserWindows: 0, wholeProjectAccepted: false } }
    const content = JSON.stringify(manifest, null, 2) + '\n', target = path.join(projectRoot, NATIVE_NAVIGATION_MANIFEST), changed = !fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== content
    if (write && changed) fs.writeFileSync(target, content)
    if (!write && changed) throw Error('I18N_NATIVE_NAVIGATION_MANIFEST_STALE')
    return { sources: sources.length, families: families.map(family => ({ name: family.name, origins: family.entries.length })), origins: manifest.entries.length, keys: new Set(manifest.entries.map(entry => entry.key)).size, changed, wholeProjectAccepted: false }
  } finally {
    try { if (server) await server.close() } finally {
      for (const [key, descriptor] of previous) if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key)
      fs.rmSync(cache, { recursive: true, force: true })
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2]
  if (!['--write', '--check'].includes(mode) || process.argv.length !== 3) throw Error('I18N_NATIVE_NAVIGATION_MODE_INVALID')
  console.log(JSON.stringify(await generateNativeNavigation(root, mode === '--write')))
}
