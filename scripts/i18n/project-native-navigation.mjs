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
    "sha256": "e79b7f8d7ffc81a8dd0a72a1fb309b8bd0750489c7e05a2fb74ac459a60577af"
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
    "sha256": "a659b604eacb59130eccf611398070744d1e0eb15de60f858ac8988e4c63a82b"
  },
  {
    "path": "src/components/longform/LongformLayout.tsx",
    "sha256": "0e1d42d2257c4f8b6ac566fd54db6e6cf372f81970a436b842db0631fa9098f6"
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
    "sha256": "22be7e6a7b20a5071bccbfe0fee3f7f515895b05d05ed8100aca3e4af89b8a15"
  },
  {
    "path": "src/pages/TtrpgPage.tsx",
    "sha256": "8f7b42499bc722a1703d253655528cb621d0a76a9e497de40743c2082e6ee995"
  },
  {
    "path": "src/pages/AiTownPage.tsx",
    "sha256": "d3f4997be62f760f33961345f8de5f43bd9e773e02cabba00d12976868bcec36"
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
    "sha256": "f24b68cfa1b9270bd3b6a5c1fd5ec0abe5d519c4148e5f52b6d6ca208c9b827e"
  },
  {
    "path": "src/i18n/index.ts",
    "sha256": "7df24bba84a6d4aa7ce309feb4fc21bc1f063db58727906d31f64d3a302944bb"
  },
  {
    "path": "src/i18n/project-copy-host.ts",
    "sha256": "ee7fc6ee6a97ede8ff2df78783fa4c791e118bed35adb6dad1531fd03e85a131"
  },
  {
    "path": "src/i18n/message-contract.mjs",
    "sha256": "7a408b68cca42d91dac8dab01db411bd11ca0e07366601821e9a637ce9e0d58c"
  }
]

const definitions = [
  { roots: { WORLD_PAGES: 'pages' }, reader: 'src/components/world-engine/world-engine-presentation.ts', name: 'world' },
  { roots: { LONGFORM_SECTIONS: 'sections', LONGFORM_STEPS: 'steps' }, reader: 'src/i18n/longform-navigation.ts', name: 'longform' },
  { roots: { COMIC_PAGES: 'pages', COMIC_GROUPS: 'groups', COMIC_CONTENT_GROUPS: 'contentGroups', comicPageDescription: 'descriptions' }, reader: 'src/components/comic/navigation.ts', name: 'comic' },
  { roots: { MOTION_PAGES: 'pages', MOTION_GROUPS: 'groups', MOTION_CONTENT_GROUPS: 'contentGroups', motionDescription: 'descriptions' }, reader: 'src/components/motion-drama/navigation.ts', name: 'motion' },
  ...['avg', 'ttrpg', 'ai-town'].map(name => ({ reader: 'src/i18n/upper-product-navigation.ts', name })),
  { roots: { MODULE_CONTENT_TYPE_DEFINITIONS: 'definitions' }, reader: 'src/i18n/module-content-type.ts', name: 'content-types' },
  { reader: 'src/i18n/short-novel.ts', name: 'short-fields' },
]
export const nativeNavigationReader = source => definitions[NATIVE_NAVIGATION_SOURCES.indexOf(source)]?.reader
const literal = node => node && ts.isStringLiteralLike(node) ? node.text : undefined
const unwrap = node => ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node) ? unwrap(node.expression) : node
const property = (node, key) => {
  node = unwrap(node)
  if (!ts.isObjectLiteralExpression(node)) throw Error('I18N_NATIVE_NAVIGATION_READER_SHAPE_CHANGED')
  const found = node.properties.find(item => ts.isPropertyAssignment(item) && item.name.text === key)
  if (!found) throw Error('I18N_NATIVE_NAVIGATION_READER_KEY_MISSING:' + key)
  return found.initializer
}
const caseBody = node => ts.isArrowFunction(unwrap(node)) ? unwrap(unwrap(node).body) : unwrap(node)
const keyOf = node => {
  node = unwrap(node)
  const key = ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'text' && literal(node.arguments[0])
  if (!key || !/^\/source_[a-f0-9]{24}$/.test(key)) throw Error('I18N_NATIVE_NAVIGATION_READER_ADDRESS_CHANGED')
  return key
}

/** Resolve the actual native address, rather than choosing another row whose
 * current translations merely happen to be equal. Consumer hashes and the
 * six real factory outputs independently check these static lookups. */
export function actualNavigationReference(definition, slot, record, canonical, readerText, domain) {
  const tree = ts.createSourceFile(definition.reader, readerText, ts.ScriptTarget.Latest, true), variables = new Map(), functions = new Map()
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) variables.set(node.name.text, node.initializer)
    if (ts.isFunctionDeclaration(node) && node.name) functions.set(node.name.text, node)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  const pointer = key => '/' + key.replace(/~/g, '~0').replace(/\//g, '~1')
  if (definition.name === 'world') {
    const parts = slot.path.slice(1), page = canonical.WORLD_PAGES[parts[0]]
    const key = parts[1] === 'modules' ? 'module_' + page.modules[parts[2]][0].replace(/-/g, '_') : (parts[1] === 'label' ? 'page_' : 'description_') + page.id.replace(/-/g, '_')
    return { reference: ['domain:world-engine', pointer(key)] }
  }
  if (['comic', 'motion', 'short-fields'].includes(definition.name)) {
    const key = Object.entries(domain).filter(([, value]) => value === record.text).at(-1)?.[0]
    if (!key) throw Error('I18N_NATIVE_NAVIGATION_OWNED_KEY_MISSING')
    return { reference: ['domain:' + { comic: 'comic-ui', motion: 'motion-ui', 'short-fields': 'short-novel' }[definition.name], pointer(key)] }
  }
  if (definition.name === 'longform') {
    const parts = slot.path, step = canonical.LONGFORM_STEPS[parts[1]]
    const group = parts[0] === 'sections' ? 'sections' : parts[2] === 'label' ? 'steps' : 'modules'
    const id = group === 'sections' ? canonical.LONGFORM_SECTIONS[parts[1]][0] : group === 'steps' ? step.modules[0][0] : step.modules[parts[3]][0]
    return { key: keyOf(property(variables.get(group), id)) }
  }
  let container
  if (definition.name === 'content-types') container = functions.get('getModuleContentTypeDefinition').body.statements.find(ts.isReturnStatement).expression
  else container = variables.get('captions')
  container = unwrap(unwrap(container).expression.expression)
  if (definition.name === 'content-types') return { key: keyOf(property(caseBody(property(container, slot.path[1])), slot.path[2])) }
  const maps = caseBody(property(container, definition.name))
  let group = slot.section, id = slot.id
  if (slot.path) { group = 'groups'; id = canonical.AVG_WORKBENCH_GROUPS[slot.path[1]].pages[0][0] }
  if (slot.phase !== undefined) {
    const phase = canonical.AVG_WORKBENCH_GROUPS.find(item => item.label === slot.phase)
    const primary = canonical.AVG_PRIMARY_NAV.find(item => item[1] === slot.phase)
    group = phase ? 'groups' : primary ? 'primary' : 'pages'
    id = phase?.pages[0][0] ?? primary?.[0] ?? canonical.AVG_PAGES.find(item => item[1] === slot.phase && item[2] === slot.phase)?.[0]
  }
  return { key: keyOf(property(property(maps, group), id)) }
}

export function nativeNavigationImports(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true), result = []
  const target = value => {
    if (!value || !ts.isStringLiteralLike(value)) return undefined
    const specifier = value.text
    const resolved = (specifier.startsWith('@/') ? 'src/' + specifier.slice(2) : path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier))).replace(/\.[jt]sx?$/, '')
    return NATIVE_NAVIGATION_SOURCES.find(item => item !== NATIVE_NAVIGATION_SOURCES[8] && item.replace(/\.tsx?$/, '') === resolved)
  }
  const metadata = (sourceFile, name) => {
    const family = definitions[NATIVE_NAVIGATION_SOURCES.indexOf(sourceFile)]
    return Object.hasOwn(family.roots ?? {}, name) || family.name === 'world' && ['WORLD_CONTENT_PAGES', 'WORLD_PRIMARY_PAGES'].includes(name)
      || ['avg', 'ttrpg', 'ai-town'].includes(family.name) && /^(AVG|TTRPG|TOWN)_[A-Z_]+$/.test(name)
  }
  for (const node of tree.statements) {
    const sourceFile = (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && target(node.moduleSpecifier)
    if (!sourceFile || node.isTypeOnly || node.importClause?.isTypeOnly) continue
    const bindings = ts.isImportDeclaration(node) ? node.importClause?.namedBindings : node.exportClause
    const names = bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings))
      ? bindings.elements.filter(item => !item.isTypeOnly && metadata(sourceFile, (item.propertyName ?? item.name).text)).map(item => (item.propertyName ?? item.name).text) : ['*']
    if (names.length) result.push({ path: file, source: sourceFile, names, reexport: ts.isExportDeclaration(node) })
  }
  function visit(node) {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && target(node.arguments[0])) result.push({ path: file, source: target(node.arguments[0]), names: ['*'], dynamic: true })
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return result
}

function checkImporters(projectRoot) {
  const importers = [], reviewed = new Set(NATIVE_NAVIGATION_CONSUMERS.map(item => item.path))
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
 * rules, arbitrary same-text literals and author values are not selected. */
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
  let current = node
  const parts = []
  while (current.parent) {
    const parent = current.parent
    if (ts.isAsExpression(parent) || ts.isSatisfiesExpression(parent) || ts.isParenthesizedExpression(parent)) current = parent
    else if (ts.isArrayLiteralExpression(parent)) { parts.unshift(parent.elements.indexOf(current)); current = parent }
    else if (ts.isPropertyAssignment(parent) && parent.initializer === current && !ts.isComputedPropertyName(parent.name)) {
      parts.unshift(parent.name.text); current = parent.parent
    } else if (ts.isVariableDeclaration(parent) && parent.initializer === current && ts.isIdentifier(parent.name)) {
      if (!ts.isVariableStatement(parent.parent.parent) || parent.parent.parent.parent !== tree) return undefined
      const name = parent.name.text, definition = definitions.find(item => item.name === family)
      if (['avg', 'ttrpg', 'ai-town'].includes(family)) {
        const prefix = { avg: 'AVG', ttrpg: 'TTRPG', 'ai-town': 'TOWN' }[family]
        if (!new RegExp('^' + prefix + '_(?:PAGES|PRIMARY(?:_NAV)?|(?:SETUP|BUILD|PLAY|PLAYER)_PAGES|WORKBENCH_GROUPS)$').test(name)) return undefined
        const tuple = node.parent
        if (ts.isArrayLiteralExpression(tuple) && literal(tuple.elements[0]) && tuple.elements[1] === node) {
          return { section: /PRIMARY/.test(name) ? 'primary' : 'pages', id: literal(tuple.elements[0]) }
        }
        if (family === 'avg' && name === 'AVG_PAGES' && ts.isArrayLiteralExpression(tuple) && tuple.elements[2] === node) return { phase: node.text }
        if (family === 'avg' && name === 'AVG_WORKBENCH_GROUPS' && parts.at(-1) === 'label') return { path: ['groups', ...parts] }
        return undefined
      }
      const section = definition.roots?.[name]
      if (!section) return undefined
      const allowed = section === 'descriptions' || ['label', 'description'].includes(parts.at(-1))
        || parts.at(-1) === 1 && (section === 'sections' || section === 'pages' || parts.includes('modules'))
      return allowed ? { path: [section, ...parts] } : undefined
    } else return undefined
  }
}

const at = (value, parts) => parts.reduce((item, key) => item?.[key], value)
function slotValue(view, slot) {
  if (slot.fieldLabel !== undefined) return view.fieldLabel(slot.fieldLabel)
  if (slot.path) return at(view, slot.path)
  if (slot.phase !== undefined) return view.phaseLabel(slot.phase)
  return view[slot.section].find(item => item[0] === slot.id)?.[1]
}
const equal = (left, right, code) => { if (JSON.stringify(left) !== JSON.stringify(right)) throw Error(code) }

function shape(view) {
  const result = {}
  for (const [key, value] of Object.entries(view)) {
    if (typeof value === 'function') continue
    if (key === 'descriptions' || key === 'definitions') result[key] = Object.keys(value)
    else result[key] = value.map(item => Array.isArray(item) ? [item[0], ...item.slice(2)] : {
      id: item.id, auxiliary: item.auxiliary,
      modules: item.modules?.map(row => row[0]), pages: item.pages,
    })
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
  const previous = new Map(), cache = fs.mkdtempSync(path.join(os.tmpdir(), 'storyforge-native-navigation-'))
  let server
  const storage = { getItem: () => null, setItem() {}, removeItem() {} }
  for (const [key, value] of Object.entries({ window: { location: new URL('http://localhost/?i18nPreview=1'), addEventListener() {}, removeEventListener() {} }, localStorage: storage, sessionStorage: storage, fetch: () => { throw Error('I18N_NATIVE_NAVIGATION_NETWORK_FORBIDDEN') } })) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key)); Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  }
  try {
    server = await createServer({ configFile: false, root: projectRoot, appType: 'custom', logLevel: 'error', cacheDir: cache,
      resolve: { alias: { '#project-copy-host': path.join(projectRoot, 'src/i18n/project-copy-host.ts') } },
      optimizeDeps: { noDiscovery: true, entries: [] }, ssr: { optimizeDeps: { noDiscovery: true, include: [] } },
      server: { middlewareMode: true, watch: null, hmr: false, open: false } })
    const load = file => server.ssrLoadModule('/' + file)
    const language = await load('src/i18n/index.ts'), table = JSON.parse(fs.readFileSync(path.join(projectRoot, 'i18n/translations.json'), 'utf8'))
    const resourceRows = projectResourceRows(table).filter(row => messageParameters(row.source).length === 0)
    const byKey = new Map(resourceRows.map(row => [row.key, row])), byReference = new Map(resourceRows.map(row => [(row.reference ?? ['domain:project-source', row.key]).join('\0'), row]))
    const sources = NATIVE_NAVIGATION_SOURCES.map(file => ({ path: file, sha256: sha(fs.readFileSync(path.join(projectRoot, file))) }))
    const families = []
    for (let i = 0; i < definitions.length; i++) {
      const definition = definitions[i], file = sources[i].path, text = fs.readFileSync(path.join(projectRoot, file), 'utf8')
      const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true), nodes = new Map()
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
      const reader = await load(definition.reader), canonical = definition.name === 'short-fields' ? null : await load(file)
      const domainName = { comic: 'comic-ui', motion: 'motion-ui', 'short-fields': 'short-novel' }[definition.name]
      const domain = domainName ? (await load('src/i18n/domains/' + domainName + '/zh-CN.json')).default : null
      const readerText = fs.readFileSync(path.join(projectRoot, definition.reader), 'utf8')
      const views = [], originals = canonical && JSON.stringify(canonical)
      for (const locale of locales) {
        await language.changeLanguage(locale)
        if (language.getLang() !== locale) throw Error('I18N_NATIVE_NAVIGATION_LOCALE_NOT_COMMITTED')
        let view, expected
        switch (definition.name) {
          case 'world': {
            view = { pages: reader.getWorldNavigation(locale).pages }; expected = { pages: canonical.WORLD_PAGES }; break
          }
          case 'longform': {
            view = reader.getLongformNavigation(); expected = { sections: canonical.LONGFORM_SECTIONS, steps: canonical.LONGFORM_STEPS }; break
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
            const prefix = { avg: 'AVG', ttrpg: 'TTRPG', 'ai-town': 'TOWN' }[definition.name], native = reader.getUpperProductNavigation(definition.name)
            const groups = canonical.AVG_WORKBENCH_GROUPS ?? []
            view = { pages: canonical[prefix + '_PAGES'].map(([id]) => [id, native.pageLabel(id)]), primary: native.primary,
              groups: groups.map(group => ({ label: native.groupLabel(group.pages[0][0]), pages: group.pages.map(page => page[0]) })),
              phaseLabel: source => {
                const group = groups.find(group => group.label === source)
                if (group) return native.groupLabel(group.pages[0][0])
                const primary = canonical.AVG_PRIMARY_NAV.find(item => item[1] === source)
                if (primary) return native.primary.find(item => item[0] === primary[0])[1]
                const page = canonical.AVG_PAGES.find(item => item[1] === source && item[2] === source)
                if (page) return native.pageLabel(page[0])
                throw Error('I18N_NATIVE_NAVIGATION_PHASE_UNMAPPED')
              } }
            expected = { pages: canonical[prefix + '_PAGES'].map(([id, label]) => [id, label]), primary: canonical[prefix === 'AVG' ? 'AVG_PRIMARY_NAV' : prefix + '_PRIMARY'], groups: groups.map(group => ({ label: group.label, pages: group.pages.map(page => page[0]) })) }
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
      if (canonical && JSON.stringify(canonical) !== originals) throw Error('I18N_NATIVE_NAVIGATION_CANONICAL_MUTATED')
      const entries = records.map(({ record, slot }, index) => {
        const values = views.map(view => view[index]), address = actualNavigationReference(definition, slot, record, canonical, readerText, domain)
        const row = address.key ? byKey.get(address.key) : byReference.get(address.reference.join('\0'))
        if (!row || values[0] !== record.text || row.row.slice(2).some((value, i) => formatMessage(locales[i], row.key, value, {}) !== values[i])) throw Error('I18N_NATIVE_NAVIGATION_TABLE_MISMATCH:' + file + ':' + record.line)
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
