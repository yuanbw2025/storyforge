import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {inspectSourceCoverage,validateSnapshotScope} from './source-coverage.mjs'
import {projectResourceRows} from './registered-project-copy.mjs'
import {LOCALES,catalogsFromTable,tableCheckFailed} from './translation-table.mjs'
import {PUBLIC_MEDIA_MANIFEST} from './public-document-media.mjs'
import {MAP_STUDY_MANIFEST, MAP_STUDY_MEDIA_CLASSIFICATION} from './project-map-study-media.mjs'

/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./source-coverage.mjs').CoverageOccurrence} CoverageOccurrence */
/** @typedef {import('./source-coverage.mjs').CoverageFile & {occurrences: CoverageOccurrence[]}} TestFile */
/** @typedef {import('./source-coverage.mjs').CoverageInput & {table: TranslationTable; files: TestFile[]}} CoverageFixture */
/** @typedef {import('./source-coverage.mjs').SourceSnapshot & {requested: Record<string, boolean>;
 * projectionProofs: Record<string, unknown>}} ScopeFixture */

const hash='a'.repeat(64),source='项目提示 {p0}',key='/source_'+createHash('sha256').update(source).digest('hex').slice(0,24)
/** @returns {TranslationTable} */
const table=()=>({version:1,columns:['catalog','key',...LOCALES],rows:[['domain:project-source',key,source,...LOCALES.slice(1).map(l=>'Message '+l+' {p0}')]]})
/** @returns {CoverageFixture} */
function fixture() {
  const t = table(), resources = new Map(projectResourceRows(t).map(row => [row.key,row]))
  const resource = resources.get(key)
  assert.ok(resource)
  return {table:t, resources, files:[{path:'src/Card.tsx', disposition:'project-source',
    occurrences:[{binding:'bound-table-lookup',sourceHash:resource.sourceHash,parameterNames:['p0'],references:[['domain:project-source',key]]}]}]}
}

test('one bound use never covers another unresolved occurrence of the same key',()=>{
  const input=fixture(),first=inspectSourceCoverage(input)
  assert.ok(first.acceptedSourceKeys.has(key));assert.equal(first.summary.boundOccurrences,1)
  assert.ok(first.complete)
  input.files.push({path:'src/Other.tsx',occurrences:[{binding:'requires-review',references:[['domain:project-source',key]]}]})
  const result=inspectSourceCoverage(input)
  assert.ok(!result.acceptedSourceKeys.has(key));assert.equal(result.summary.unresolvedSourceRows,1)
  assert.equal(result.summary.unresolvedOccurrences,1);assert.ok(!result.complete)
})

test('unused historical table rows survive, while unresolved registered copy still blocks the whole source gate',()=>{
  const input=fixture();input.files=[]
  const unused=inspectSourceCoverage(input)
  assert.ok(unused.acceptedSourceKeys.has(key));assert.equal(unused.summary.retainedUnusedTranslationRows,1)
  input.table.rows.push(['core','/copy','原文',...LOCALES.slice(1).map(l=>'Copy '+l)])
  input.files.push({path:'src/Other.tsx',occurrences:[{binding:'requires-review',references:[['core','/copy']]}]})
  const result=inspectSourceCoverage(input)
  assert.equal(result.summary.unresolvedSourceRows,0);assert.equal(result.summary.unresolvedOccurrences,1)
  assert.ok(result.acceptedSourceKeys.has(key));assert.ok(!result.complete)
})

test('catalog integrity and full discovery use the same live evidence without accepting pending keys',()=>{
  const input = fixture()
  input.files[0].occurrences.push({binding:'requires-review', references:[['domain:project-source', key]]})
  const check = () => {
    const coverage = inspectSourceCoverage(input)
    return { ...catalogsFromTable(input.table, [], coverage.acceptedSourceKeys), differences: [], coverage }
  }
  const pending = check()
  assert.equal(tableCheckFailed('--check-catalogs', pending), false)
  assert.equal(tableCheckFailed('--check', pending), true)
  assert.equal(pending.coverage.acceptedSourceKeys.size, 0)
  assert.equal(pending.coverage.summary.wholeProjectAccepted, false)
  assert.ok(tableCheckFailed('--check-catalogs', { ...pending, differences: ['core:fr'] }))
  assert.ok(tableCheckFailed('--check-catalogs', { ...pending, unbound: [] }))
  input.files[0].occurrences[0].parameterNames = []
  assert.ok(tableCheckFailed('--check-catalogs', check()))
  input.files[0].occurrences[0].parameterNames = ['p0']
  input.table.rows[0][3] = null
  assert.ok(tableCheckFailed('--check-catalogs', check()))
})

test('images without text records and language-sensitive rules independently block source completion',()=>{
  const input=fixture();input.files.push({path:'public/panel.png',occurrences:[],mediaReview:{classification:'project-ui-needs-localized-variants'}})
  input.files[0].retainedTokens=[{start:1,end:3,kind:'local-matching-rule'},{start:4,end:8,kind:'dom-event-identity'}]
  const result=inspectSourceCoverage(input)
  assert.equal(result.summary.mediaPending,1);assert.equal(result.summary.localeRulesPending,1)
  assert.equal(result.summary.unresolvedSourceRows,0);assert.ok(!result.complete)
})

test('published media requires an independently checked manifest and the inventoried asset hash',()=>{
  const input=fixture()
  /** @type {NonNullable<TestFile['mediaReview']>} */
  const mediaReview={classification:'public-media-complete-locale-editions',
    publicEdition:{manifest:PUBLIC_MEDIA_MANIFEST,manifestHash:hash,assetHash:hash,role:'edition'}}
  const file={path:'public/edition.png',sha256:hash,disposition:'binary-archive-or-media-review',occurrences:[],mediaReview}
  input.files.push(file)
  assert.equal(inspectSourceCoverage(input).summary.mediaPending,1)
  input.evidence=new Map([[PUBLIC_MEDIA_MANIFEST,hash]])
  assert.ok(inspectSourceCoverage(input).complete)
  file.sha256='0'.repeat(64)
  assert.deepEqual(inspectSourceCoverage(input).errors,['public-media-projection-not-witnessed:'+file.path])
})

test('atlas research captions require their own checked manifest, inventoried source hash and source role',()=>{
  const input=fixture()
  /** @type {NonNullable<TestFile['mediaReview']>} */
  const mediaReview={classification:MAP_STUDY_MEDIA_CLASSIFICATION,
    publicEdition:{manifest:MAP_STUDY_MANIFEST,manifestHash:hash,assetHash:hash,role:'source'}}
  const file={path:'examples/world-map-atlas/comparison/map.jpg',sha256:hash,
    disposition:'binary-archive-or-media-review',occurrences:[],mediaReview}
  input.files.push(file)
  input.evidence=new Map([[PUBLIC_MEDIA_MANIFEST,hash]])
  assert.equal(inspectSourceCoverage(input).summary.mediaPending,1)
  input.evidence=new Map([[MAP_STUDY_MANIFEST,hash]])
  assert.ok(inspectSourceCoverage(input).complete)
  assert.ok(mediaReview.publicEdition)
  mediaReview.publicEdition.role='edition'
  assert.equal(inspectSourceCoverage(input).summary.mediaPending,1)
  mediaReview.publicEdition.role='source'
  file.sha256='0'.repeat(64)
  assert.equal(inspectSourceCoverage(input).summary.mediaPending,1)
})

test('stale scope, unknown bindings, missing slots and missing table references fail closed',()=>{
  /** @type {((input: CoverageFixture) => void)[]} */
  const changes = [
    input=>{input.scopeErrors=['source-changed:src/Card.tsx']},
    input=>{input.files[0].occurrences[0].binding='bound-by-guess'},
    input=>{input.files[0].occurrences[0].parameterNames=[]},
    input=>{input.files[0].occurrences[0].sourceHash='f'.repeat(64)},
    input=>{input.files[0].occurrences[0].references=[['core','/missing']]},
    input=>{const resource=input.resources.get(key);assert.ok(resource);resource.row[4]='Missing the parameter'},
    input=>{input.files[0].parseErrors=1},
    input=>{input.files[0].uncollectedHanSpans=[{spans:[[1,3]]}]},
  ]
  for(const change of changes){const input=fixture();change(input);const result=inspectSourceCoverage(input);assert.ok(!result.complete);assert.equal(result.acceptedSourceKeys.size,0)}
})

test('native and historical originals require an actually checked manifest, not a binding label alone',()=>{
  const input=fixture(),origin=input.files[0].occurrences[0]
  origin.binding='bound-document-projection';origin.canonicalProjection={manifest:'docs/proof.json',manifestHash:hash}
  assert.ok(!inspectSourceCoverage(input).complete)
  input.evidence=new Map([['docs/proof.json',hash]])
  assert.ok(inspectSourceCoverage(input).complete)
  origin.binding='retained-historical-original';input.files[0].historicalOriginal=origin.canonicalProjection
  const result=inspectSourceCoverage(input);assert.ok(result.complete);assert.equal(result.summary.retainedOriginalOccurrences,1)
})

/** @returns {ScopeFixture} */
function snapshot(){return{schema:'storyforge.i18n.live-source-snapshot.v1',collectorHash:hash,masterHash:hash,head:'a'.repeat(40),
  requested:{documents:true,novelPrompts:true,builtinPrompts:true,canonicalPresentations:true},
  projectionProofs:{documents:{},publicReadmes:{},novelPrompts:{},builtinPrompts:{},canonicalPresentations:{}},
  inputs:[{path:'src/Card.tsx',sha256:hash,status:'text-scanned'}],indexed:[{path:'src/Card.tsx',sha256:hash,disposition:'project-source',occurrences:[]}]}}
const environment={collectorHash:hash,masterHash:hash,inputPaths:['src/Card.tsx'],readCurrent:()=>hash}

test('the live input witness rejects changed or omitted files, changed tools and missing projection checks',()=>{
  assert.deepEqual(validateSnapshotScope(snapshot(),environment).errors,[])
  /** @type {((snapshot: ScopeFixture) => void)[]} */
  const changes = [s=>{s.masterHash='f'.repeat(64)},s=>{s.collectorHash='f'.repeat(64)},s=>{s.requested.documents=false},
    s=>{s.indexed=[]},s=>{s.indexed[0].sha256='f'.repeat(64)},s=>{s.indexed[0].disposition='ignore-everything'},s=>{s.projectionProofs.publicReadmes=undefined}]
  for(const change of changes){const s=snapshot();change(s);assert.ok(validateSnapshotScope(s,environment).errors.length)}
  assert.ok(validateSnapshotScope(snapshot(),{...environment,readCurrent:()=>'f'.repeat(64)}).errors.length)
  assert.ok(validateSnapshotScope(snapshot(),{...environment,inputPaths:['src/Card.tsx','src/New.tsx']}).errors.length)
})

test('archive members must be accounted for under the unchanged physical container',()=>{
  const s=snapshot();s.inputs.push({path:'public/kit.zip',sha256:hash,archiveMembers:[{name:'src/example.ts',sha256:hash}]})
  s.indexed.push({path:'public/kit.zip',sha256:hash,disposition:'archive-indexed-requires-binding-review',occurrences:[]})
  const env={...environment,inputPaths:['src/Card.tsx','public/kit.zip']}
  assert.ok(validateSnapshotScope(s,env).errors.some(x=>x.startsWith('archive-input-set-changed')))
  s.indexed.push({path:'public/kit.zip!/src/example.ts',container:'public/kit.zip',sha256:hash,disposition:'project-source',occurrences:[]})
  assert.deepEqual(validateSnapshotScope(s,env).errors,[])
  const member=s.indexed.at(-1)
  assert.ok(member)
  member.sha256='f'.repeat(64)
  assert.ok(validateSnapshotScope(s,env).errors.some(x=>x.startsWith('archive-member-not-witnessed')))
})

test('catalog generation only accepts source rows explicitly covered by the source audit',()=>{
  const t=table(),unproven=catalogsFromTable(t,[])
  assert.equal(unproven.unbound.length,1)
  assert.equal(catalogsFromTable(t,[],new Set([key])).unbound.length,0)
  assert.throws(()=>catalogsFromTable(t,[],new Set(['/unknown'])),/source coverage acceptance/)
})

test('locale rule closure requires current source and independent evidence rather than a renamed token kind', () => {
  const input=fixture(), hash='a'.repeat(64), manifest='tests/rule-review.json', proofHash='b'.repeat(64)
  input.files[0].sha256=hash
  /** @type {import('./source-coverage.mjs').CoverageToken & {localeRuleReview: NonNullable<import('./source-coverage.mjs').CoverageToken['localeRuleReview']>}} */
  const token={start:1,end:3,kind:'reviewed-locale-rule',literalHash:'c'.repeat(64),localeRuleReview:{sourceHash:hash,originalKind:'matching-rule',manifest,manifestHash:proofHash}}
  input.files[0].retainedTokens=[token]
  assert.equal(inspectSourceCoverage(input).summary.localeRulesPending,1)
  input.evidence=new Map([[manifest,proofHash]])
  assert.equal(inspectSourceCoverage(input).summary.localeRulesPending,0)
  delete token.localeRuleReview.sourceHash; delete input.files[0].sha256
  assert.equal(inspectSourceCoverage(input).summary.localeRulesPending,1)
  input.files[0].sha256=hash
  token.localeRuleReview.sourceHash='d'.repeat(64)
  assert.equal(inspectSourceCoverage(input).summary.localeRulesPending,1)
})

test('only identical pending discoveries from the merge base carry over, never registered lookups or duplicates', async () => {
  const {matchPendingDiscoveries} = await import('./merge-discoveries.mjs')
  /** @typedef {CoverageOccurrence & {reusedExistingTranslation?: boolean; kind?: string; purpose?: string; textHash?: string}} DiscoveryOccurrence */
  /** @type {DiscoveryOccurrence} */
  const original = {binding:'requires-review',reusedExistingTranslation:false,kind:'string',
    purpose:'project-fixed-text',textHash:hash,references:[['domain:project-source',key]]}
  /** @param {DiscoveryOccurrence[]} occurrences @param {string} [path] */
  const file = (occurrences, path='src/Card.tsx') => ({path,disposition:'project-source',occurrences})
  const before = [file([original])]
  /** @param {TestFile[]} after @param {Set<string>} [known] */
  const check = (after, known = new Set()) => inspectSourceCoverage({
    table:{rows:[]}, resources:new Map(), files:after, inherited:matchPendingDiscoveries(before,after,known),
  })
  const result = check([file([{...original}])])
  assert.equal(result.errors.length,0)
  assert.equal(result.summary.inheritedPendingOccurrences,1)
  assert.equal(result.pending.length,1)
  assert.equal(result.complete,false)
  assert.equal(result.acceptedSourceKeys.size,0)
  /** @type {DiscoveryOccurrence[]} */
  const changed = [{textHash:'b'.repeat(64)}, {binding:'bound-table-lookup'}, {reusedExistingTranslation:true},
    {purpose:'changed'}, {lookupKey:key}, {references:[['core','/missing']]}, {references:[]}]
  for (const other of changed) {
    assert.ok(check([file([{...original,...other}])]).errors.length)
  }
  assert.ok(check([file([{...original}])],new Set([key])).errors.length)
  assert.ok(check([file([{...original},{...original}])]).errors.length)
  assert.ok(check([file([{...original}],'src/Other.tsx')]).errors.length)
  assert.ok(check([file([{...original}])]).summary.unresolvedOccurrences)
})

test('merge discovery cannot inherit a literal that had a valid review in the base tree', async t => {
  const {execFileSync} = await import('node:child_process')
  const {mkdirSync, mkdtempSync, rmSync, writeFileSync} = await import('node:fs')
  const {tmpdir} = await import('node:os')
  const {join} = await import('node:path')
  const {collectRepositorySource} = await import('./collect-source-text.mjs')
  const {inheritedDiscoveries} = await import('./merge-discoveries.mjs')
  const {findHan} = await import('./inventory.mjs')
  const root = mkdtempSync(join(tmpdir(), 'sf-discovery-'))
  t.after(() => rmSync(root, {recursive:true, force:true}))
  /** @param {...string} args */
  const git = (...args) => execFileSync('git', args, {cwd:root, encoding:'utf8'}).trim()
  /** @param {string} value */
  const digest = value => createHash('sha256').update(value).digest('hex')
  git('init', '-q')
  mkdirSync(join(root, 'src'))
  mkdirSync(join(root, 'scripts/i18n'), {recursive:true})
  const path = 'src/Card.ts', evidence = 'src/proof.ts', proof = 'export const schema = 1\n'
  const reason = "export const reason = '不可翻译的协议标记'\n"
  const pending = "export const pending = '早已存在的待处理文案'\n"
  const rule = 'export const match = /第一章/\n'
  const original = reason + pending + rule
  const identity = 'src/legacy.json', json = '[\n  "旧模板名称"\n]\n'
  writeFileSync(join(root, identity), json)
  writeFileSync(join(root, path), original)
  writeFileSync(join(root, evidence), proof)
  const review = {file:path, contentHash:digest(original), literalHash:digest('不可翻译的协议标记'),
    count:1, category:'machine-contract', reason:'A stable technical token verified by the schema fixture.',
    evidence:[{path:evidence, sha256:digest(proof)}]}
  writeFileSync(join(root, 'scripts/i18n/source-reviews.json'),
    JSON.stringify({schema:'storyforge-i18n-source-reviews.v1', entries:[review,
      {...review, category:'locale-rule', literalHash:digest('/第一章/')},
      {...review, file:identity, contentHash:digest(json), literalHash:digest('"旧模板名称"')}]}))
  git('add', '.')
  const base = git('write-tree')
  // The current tree loses its review through either a source edit or a proof-only change.
  writeFileSync(join(root, evidence), 'export const schema = 2\n')
  git('add', '.')
  const stale = git('write-tree')
  /** @param {string} text @param {TranslationTable} [catalog] */
  const scan = (text, catalog = table()) => collectRepositorySource({table:catalog, includeEnglish:true,
    readFile:() => text, files:[{path, status:'text-scanned', area:'product-source', sha256:digest(text), han:findHan(text)}]}).indexed
  const registered = table()
  registered.rows.push(['domain:project-source','/source_' + review.literalHash.slice(0,24),
    '不可翻译的协议标记',...LOCALES.slice(1).map(() => 'Technical marker')])
  for (const text of [original, '// moved\n' + original]) {
    const files = scan(text)
    assert.equal(files[0].occurrences?.length, 2)
    assert.equal(inheritedDiscoveries(root, stale, table(), files).size, 2)
    assert.throws(() => inheritedDiscoveries(root, base, table(), files), /I18N_SOURCE_REVIEW_LOST/)
  }
  // Registered text and recognition rules also need review, even if no new key is proposed.
  assert.throws(() => inheritedDiscoveries(root, base, registered, scan(reason, registered)), /I18N_SOURCE_REVIEW_LOST/)
  assert.throws(() => inheritedDiscoveries(root, base, table(), scan(rule)), /I18N_SOURCE_REVIEW_LOST/)
  assert.equal(inheritedDiscoveries(root, stale, table(), scan(rule)).size, 0)
  // A reviewed JSON identity is bound to its full quoted line, not the parsed string.
  const names = collectRepositorySource({table:table(), includeEnglish:true, readFile:() => json,
    files:[{path:identity, status:'text-scanned', area:'product-source', sha256:digest(json), han:findHan(json)}]}).indexed
  assert.equal(names[0].occurrences?.length, 1)
  assert.equal(inheritedDiscoveries(root, stale, table(), names).size, 1)
  assert.throws(() => inheritedDiscoveries(root, base, table(), names), /I18N_SOURCE_REVIEW_LOST/)
  const inherited = inheritedDiscoveries(root, base, table(), scan(pending))
  assert.deepEqual([...inherited].map(item => item.textHash), [digest('早已存在的待处理文案')])
})
