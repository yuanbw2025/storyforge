import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
import { navigationOriginSlot, nativeNavigationImports, actualNavigationReference, generateNativeNavigation, NATIVE_NAVIGATION_CONSUMERS, NATIVE_NAVIGATION_RUNTIME } from './project-native-navigation.mjs'
import { bindCheckedCanonicalSources } from './project-canonical-source-bindings.mjs'

/** @param {string} source @param {import('./project-native-navigation.mjs').NavigationFamily} family */
function selected(source, family) {
  const tree = ts.createSourceFile('fixture.tsx', source, ts.ScriptTarget.Latest, true)
  /** @type {string[]} */
  const values = []
  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isStringLiteralLike(node) && navigationOriginSlot(tree, node, family)) values.push(node.text)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return values
}

test('longform versions and settings bind the tuple caption only', () => {
  const source = `export const LONGFORM_VERSIONS = [['history', 'History'], ['export', 'Backup']] as const
    export const LONGFORM_SETTINGS = [['settings', 'General'], ['usage', 'Usage']] as const
    const OTHER = [['history', 'History']]
    function shadow() { const LONGFORM_SETTINGS = [['settings', 'General']]; return LONGFORM_SETTINGS }`
  assert.deepEqual(selected(source, 'longform'), ['History', 'Backup', 'General', 'Usage'])
  assert.deepEqual(selected("const LONGFORM_VERSIONS = [[['nested', 'Nested']]]", 'longform'), [])
})

test('origin selection excludes IDs, unrelated same-text definitions and local shadows', () => {
  const source = `export const WORLD_PAGES=[{id:'worlds',label:'我的世界',description:'说明',modules:[['characters','人物']]}];
    const other=[{id:'worlds',label:'我的世界'}];
    function shadow(){const WORLD_PAGES=[{id:'worlds',label:'我的世界'}];return WORLD_PAGES}`
  assert.deepEqual(selected(source, 'world'), ['我的世界', '说明', '人物'])
  assert.deepEqual(selected(`const OTHER_PAGES=[['library','作品库']];export const TTRPG_PAGES=[['library','作品库']]`, 'ttrpg'), ['作品库'])
})

test('field labels cover compiled tuples and rendered options while retaining array controls', () => {
  const source = `const brief=[['premise','故事前提','area']];const unrelated=[['premise','故事前提']];
    function Fields(){return <><Fields fields={[['content','候选正文','area']]}/>
    {['area','list'].includes(type) ? '' : ''}
    {[['past','过去时']].map(([id,text])=><option value={id}>{labelText(text)}</option>)}</>}`
  assert.deepEqual(selected(source, 'short-fields'), ['故事前提', '候选正文', '过去时'])
})

test('metadata importer discovery resolves aliases, namespaces, dynamic loads and type-only counterexamples', () => {
  const source = `import type {LongformMode} from '../components/longform/navigation';
    import {type LongformSection,LONGFORM_STEPS as steps} from '@/components/longform/navigation';
    import {worldModulePath} from '../components/world-engine/navigation';
    import * as worlds from '../components/world-engine/navigation';
    export {WORLD_PRIMARY_PAGES} from '../components/world-engine/navigation';
    const later=()=>import('../components/avg/navigation')`
  const result = nativeNavigationImports('src/pages/Probe.tsx', source)
  assert.equal(result.length, 4)
  assert.deepEqual(result[0].names, ['LONGFORM_STEPS'])
  assert.equal(result[1].source, 'src/components/world-engine/navigation.ts')
  assert.equal(result[2].reexport, true)
  assert.equal(result[3].dynamic, true)
})

test('source links keep the actual reader address when other rows have identical visible text', () => {
  const key = '/source_' + 'a'.repeat(24)
  const reader = `export function getLongformNavigation(){const sections={library:copy.text('${key}')};return sections}`
  const address = actualNavigationReference({ name: 'longform', reader: 'reader.ts' }, { path: ['sections', 0, 1] }, { text: '作品库' }, { LONGFORM_SECTIONS: [['library', '作品库']], LONGFORM_STEPS: [] }, reader)
  assert.deepEqual(address, { key })
  assert.deepEqual(actualNavigationReference({ name: 'comic', reader: 'reader.ts' }, {}, { text: '作品库' }, null, '', { first: '作品库', actualLast: '作品库' }), { reference: ['domain:comic-ui', '/actualLast'] })
})

test('native projection requires an approved reader and exact source positions without accepting other uses', () => {
  const hash = 'a'.repeat(64), textHash = 'b'.repeat(64), manifestHash = 'c'.repeat(64)
  const source = 'src/components/world-engine/navigation.ts', reader = NATIVE_NAVIGATION_CONSUMERS.find(item => item.path === 'src/components/world-engine/world-engine-presentation.ts')
  assert.ok(reader)
  const origin = { start: 4, end: 12, textHash }, key = '/source_' + 'd'.repeat(24)
  const manifest = { schema: 'storyforge.i18n.native-navigation.v1', locales: ['zh-CN', 'en', 'fr', 'de', 'it', 'es'],
    runtime: { path: NATIVE_NAVIGATION_RUNTIME, sha256: hash }, sources: [{ path: source, sha256: hash }], dependencies: [{ path: source, sha256: hash }, reader],
    entries: [{ path: source, key, reference: ['domain:world-engine', '/page_worlds'], origin, reader: reader.path, readerHash: reader.sha256 }] }
  const files = [{ path: source, sha256: hash, occurrences: [{ ...origin, binding: 'requires-review' }, { start: 20, end: 30, textHash, binding: 'requires-review' }] }]
  const result = bindCheckedCanonicalSources(files, 'nativeNavigation', manifest, manifestHash)
  assert.equal(result.canonicalBindings, 1)
  assert.equal(files[0].occurrences[1].binding, 'requires-review')
  for (const changed of [
    { ...manifest, entries: [{ ...manifest.entries[0], readerHash: hash }] },
    { ...manifest, sources: [{ path: 'src/pages/Unrelated.tsx', sha256: hash }] },
    { ...manifest, entries: [manifest.entries[0], manifest.entries[0]] },
  ]) assert.throws(() => bindCheckedCanonicalSources(structuredClone(files), 'nativeNavigation', changed, manifestHash))
})

test('native factories still match the current master, canonical identities and checked manifest', async () => {
  const result = await generateNativeNavigation()
  assert.equal(result.sources, 9)
  assert.equal(result.origins, 378)
  assert.equal(result.keys, 281)
  assert.equal(result.changed, false)
  assert.equal(result.wholeProjectAccepted, false)
})
