import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import process from 'node:process'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {messageParameters} from '../../src/i18n/message-contract.mjs'
import {PUBLIC_MEDIA_MANIFEST} from './public-document-media.mjs'
import {MAP_STUDY_MANIFEST, MAP_STUDY_MEDIA_CLASSIFICATION} from './project-map-study-media.mjs'

/** @typedef {Pick<import('./translation-table.mjs').TranslationTable, 'rows'>} CoverageTable */
/** @typedef {import('./registered-project-copy.mjs').ProjectResourceRow} ProjectResourceRow */
/** @typedef {{manifest: string; manifestHash: string}} ManifestProof */
/** @typedef {{path: string; sha256?: string; status?: string; archiveMembers?: {name: string; sha256: string}[]}} SnapshotInput */
/** @typedef {{kind: string; start?: number; end?: number; literalHash?: string;
 * localeRuleReview?: ManifestProof & {sourceHash?: string; originalKind: string}}} CoverageToken */
/** @typedef {{binding?: string; references?: [string, string][]; lookupKey?: string; sourceHash?: string;
 * parameterNames?: string[]; canonicalProjection?: ManifestProof; line?: number | null; start?: number; end?: number}} CoverageOccurrence */
/** @typedef {{path: string; sha256?: string; disposition?: string; area?: string; container?: string;
 * parseErrors?: number; uncollectedHanLines?: unknown[]; uncollectedHanSpans?: unknown[];
 * historicalOriginal?: ManifestProof; mediaReview?: {classification: string;
 * publicEdition?: ManifestProof & {assetHash: string; role: 'source' | 'edition'}}; retainedTokens?: CoverageToken[];
 * occurrences?: CoverageOccurrence[]}} CoverageFile */
/** @typedef {{schema: string; collectorHash: string; masterHash: string; head: string;
 * requested?: Record<string, boolean>; projectionProofs?: Record<string, unknown>;
 * inputs: SnapshotInput[]; indexed: CoverageFile[]; summary?: Record<string, unknown>}} SourceSnapshot */
/** @typedef {{collectorHash: string; masterHash: string; inputPaths: string[]; readCurrent: (file: string) => string}} SnapshotScope */
/** @typedef {{table: CoverageTable; files?: CoverageFile[]; resources: ReadonlyMap<string, ProjectResourceRow>;
 * scopeErrors?: string[]; evidence?: ReadonlyMap<string, string>; inherited?: ReadonlySet<CoverageOccurrence>}} CoverageInput */

const sourceCatalog = 'domain:project-source'
const indexDirectory = 'docs/roadmap/internationalization-source-index/'
const masterFile = 'i18n/translations.json'
const collectorFile = 'scripts/i18n/collect-source-text.mjs'
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {unknown} value @returns {value is string} */
const isHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const direct = 'bound-table-lookup'
const projected = new Set(['bound-document-projection','bound-native-prompt-projection','bound-native-metadata-projection'])
const retained = new Set(['retained-historical-original','retained-protocol-template'])
const dispositions = new Set(['project-source','verified-machine-contract-retained','third-party-license-retained',
  'font-or-icon-review','binary-archive-or-media-review','registered-language-resource','reviewed-author-original-retained',
  'authored-work-retained','engineering-evidence-retained','archive-indexed-requires-binding-review',
  'engineering-instructions-retained','third-party-build-artifact-retained','generated-or-lock-retained',
  'existing-foreign-document-retained','generated-language-document','generated-index-or-master',
  'generated-pending-resource','private-configuration-retained'])
/** @param {unknown} a @param {unknown} b */
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b)
/** @param {unknown} value @returns {value is string} */
const safePath = value => typeof value === 'string' && value.length > 0 && !path.isAbsolute(value)
  && !value.split(/[\\/]/).includes('..') && !value.includes('\0')

/** A snapshot is produced by a fresh collection and its actual native
 * reconcilers. Cached occurrence flags are never accepted as a live scan.
 * @param {SourceSnapshot} snapshot @param {SnapshotScope} scope */
export function validateSnapshotScope(snapshot, {collectorHash,masterHash,inputPaths,readCurrent}) {
  const errors = []
  if (snapshot?.schema !== 'storyforge.i18n.live-source-snapshot.v1'
    || snapshot.collectorHash !== collectorHash || snapshot.masterHash !== masterHash
    || !Array.isArray(snapshot.inputs) || !Array.isArray(snapshot.indexed)) return {errors:['snapshot-contract-mismatch'],evidence:new Map()}
  const requested = ['documents','novelPrompts','builtinPrompts','canonicalPresentations']
  if (requested.some(key => snapshot.requested?.[key] !== true)
    || [...requested,'publicReadmes'].some(key => !snapshot.projectionProofs?.[key])) errors.push('native-projections-not-checked')
  const supplied = snapshot.inputs.map(input => input.path)
  if (supplied.some(file => !safePath(file)) || new Set(supplied).size !== supplied.length
    || !same([...supplied].sort(),[...inputPaths].sort())) errors.push('repository-input-set-changed')
  /** @type {Map<string, SnapshotInput>} */
  const inputs = new Map()
  for (const input of snapshot.inputs) {
    if (!safePath(input.path)) continue
    inputs.set(input.path,input)
    if (!isHash(input.sha256)) {errors.push('unreadable-input:'+input.path);continue}
    let current
    try { current = readCurrent(input.path) } catch {errors.push('unreadable-input:'+input.path);continue}
    if (current !== input.sha256) errors.push('source-changed:'+input.path)
  }
  /** @type {Map<string, Map<string, string>>} */
  const members = new Map()
  for (const input of snapshot.inputs) if (Array.isArray(input.archiveMembers)) {
    members.set(input.path,new Map(input.archiveMembers.map(member => [member.name,member.sha256])))
  }
  if(new Set(snapshot.indexed.map(file=>file.path)).size!==snapshot.indexed.length)errors.push('duplicate-indexed-source')
  const indexedRoots=new Set(snapshot.indexed.filter(file=>!file.container).map(file=>file.path))
  for(const input of snapshot.inputs)if(!indexedRoots.has(input.path))errors.push('unindexed-input:'+input.path)
  for (const file of snapshot.indexed) {
    if(!file.disposition || !dispositions.has(file.disposition))errors.push('unclassified-source:'+file.path)
    if (file.container) {
      const name = file.path.slice(file.container.length + 2)
      if (!safePath(file.container) || file.path !== file.container + '!/' + name
        || !isHash(file.sha256) || members.get(file.container)?.get(name) !== file.sha256) errors.push('archive-member-not-witnessed:'+file.path)
    } else if (!inputs.has(file.path) || inputs.get(file.path)?.sha256 !== file.sha256) errors.push('indexed-source-not-witnessed:'+file.path)
  }
  /** @type {Map<string, Set<string>>} */
  const indexedMembers=new Map()
  for (const file of snapshot.indexed) if (file.container) {
    const names = indexedMembers.get(file.container) ?? new Set()
    names.add(file.path.slice(file.container.length + 2))
    indexedMembers.set(file.container, names)
  }
  for(const [container,entries]of members)if(entries.size!==inputs.get(container)?.archiveMembers?.length
    ||[...entries.keys()].some(name=>!indexedMembers.get(container)?.has(name)))errors.push('archive-input-set-changed:'+container)
  /** @type {Map<string, string>} */
  const evidence = new Map()
  /** @param {unknown} value */
  function proofs(value) {
    if (!value || typeof value !== 'object') return
    if ('manifest' in value && typeof value.manifest === 'string') {
      if (!safePath(value.manifest) || !('manifestHash' in value) || !isHash(value.manifestHash)
        || inputs.get(value.manifest)?.sha256 !== value.manifestHash) errors.push('native-manifest-changed:'+value.manifest)
      else evidence.set(value.manifest,value.manifestHash)
    }
    for (const child of Object.values(value)) if (child && typeof child === 'object') proofs(child)
  }
  proofs(snapshot.projectionProofs)
  return {errors,evidence}
}

/** Source rows remain in the one master after their original code is removed.
 * A row is covered only when every current occurrence is bound or explicitly
 * retained. A key used elsewhere cannot cover an unresolved occurrence.
 * @param {CoverageInput} input */
export function inspectSourceCoverage({table,files=[],resources,scopeErrors=[],evidence=new Map(),inherited=new Set()}) {
  const rows = new Map(table.rows.map(row => [row[0]+'\0'+row[1],row]))
  const states = new Map(table.rows.filter(row => row[0]===sourceCatalog)
    .map(row => [row[1],{bound:0,retained:0,pending:0}]))
  const errors = [...scopeErrors], pending = [], rules = [], media = [], byFile = new Map()
  /** @type {Map<string, string[] | null>} */
  const checkedResources = new Map()
  /** @param {ProjectResourceRow} resource */
  function parameters(resource) {
    if(!checkedResources.has(resource.key)){
      try{
        const expected=messageParameters(resource.source).sort()
        if(!Array.isArray(resource.row)||resource.row.slice(2).length!==6
          ||resource.row.slice(2).some(/** @param {unknown} value */ value=>typeof value!=='string'||!value.trim()||!same(messageParameters(value).sort(),expected)))throw Error('CHANGED')
        checkedResources.set(resource.key,expected)
      }catch{checkedResources.set(resource.key,null)}
    }
    return checkedResources.get(resource.key)
  }
  let bound = 0, originals = 0, occurrences = 0, missingTranslations = 0
  for (const row of table.rows) missingTranslations += row.slice(2).filter(value => value === null || value === undefined).length
  for (const file of files) {
    if (file.parseErrors || file.uncollectedHanLines?.length || file.uncollectedHanSpans?.length) errors.push('uncollected-source:'+file.path)
    for (const token of file.retainedTokens ?? []) {
      const reviewed = token.kind === 'reviewed-locale-rule', proof = token.localeRuleReview
      const {start,end}=token
      const validReview = reviewed && isHash(proof?.sourceHash) && proof.sourceHash === file.sha256 && isHash(token.literalHash)
        && start !== undefined && Number.isSafeInteger(start) && start >= 0 && end !== undefined && Number.isSafeInteger(end) && end > start
        && /matching-rule|requires-locale-review/.test(proof?.originalKind ?? '')
        && safePath(proof?.manifest) && isHash(proof?.manifestHash) && evidence.get(proof.manifest) === proof.manifestHash
      if (reviewed && !validReview) errors.push('locale-rule-review-invalid:'+file.path)
      if (/matching-rule|requires-locale-review/.test(token.kind) || reviewed && !validReview) {
        rules.push({file:file.path,start:token.start,end:token.end,kind:token.kind})
      }
    }
    const mediaClassification = file.mediaReview?.classification
    if (mediaClassification === 'public-media-complete-locale-editions' || mediaClassification === MAP_STUDY_MEDIA_CLASSIFICATION) {
      const proof=file.mediaReview?.publicEdition
      const mapStudy = mediaClassification === MAP_STUDY_MEDIA_CLASSIFICATION
      const manifest = mapStudy ? MAP_STUDY_MANIFEST : PUBLIC_MEDIA_MANIFEST
      if (!proof || proof.manifest!==manifest || !isHash(proof.manifestHash)
        || evidence.get(proof.manifest)!==proof.manifestHash || !isHash(proof.assetHash)
        || proof.assetHash!==file.sha256 || !['source','edition'].includes(proof.role)
        || mapStudy && proof.role!=='source') {
        errors.push('public-media-projection-not-witnessed:'+file.path)
        media.push(file.path)
      }
    } else if (/needs-localized|needs-localization/.test(file.mediaReview?.classification ?? '')
      || ['binary-archive-or-media-review','font-or-icon-review'].includes(file.disposition ?? '') && !file.mediaReview) media.push(file.path)
    for (const occurrence of file.occurrences ?? []) {
      occurrences++
      const references = occurrence.references
      const refs = Array.isArray(references) ? references.filter(ref=>Array.isArray(ref)&&ref.length===2) : []
      if (!Array.isArray(references) || !references.length || references.some(ref => !Array.isArray(ref) || ref.length!==2 || ref.some(value=>typeof value!=='string') || !rows.has(ref.join('\0')) && !inherited.has(occurrence))) {
        errors.push('unregistered-reference:'+file.path+':'+(occurrence.line ?? occurrence.start ?? 'asset'))
      }
      /** @type {'pending' | 'bound' | 'retained'} */
      let role = 'pending'
      if (occurrence.binding === direct) {
        const key = occurrence.lookupKey ?? refs.find(ref=>ref[0]===sourceCatalog)?.[1]
        const resource = key === undefined ? undefined : resources.get(key)
        if (!resource || occurrence.sourceHash !== resource.sourceHash
          || !same([...(occurrence.parameterNames ?? [])].sort(),parameters(resource))) errors.push('direct-resource-contract-changed:'+file.path+':'+key)
        else role = 'bound'
      } else if (occurrence.binding && (projected.has(occurrence.binding) || retained.has(occurrence.binding))) {
        const proof = occurrence.binding==='retained-historical-original' ? file.historicalOriginal : occurrence.canonicalProjection
        if (!proof || evidence.get(proof.manifest) !== proof.manifestHash) errors.push('native-projection-not-witnessed:'+file.path)
        else role = retained.has(occurrence.binding) ? 'retained' : 'bound'
      } else if (!/^requires-/.test(occurrence.binding ?? '')) errors.push('unknown-source-binding:'+file.path)
      for (const [catalog,key] of refs) if (catalog===sourceCatalog) {
        const state=states.get(key)
        if(state)state[role]++
      }
      if (role === 'bound') bound++
      else if (role === 'retained') originals++
      else {
        pending.push({file:file.path,line:occurrence.line,start:occurrence.start,end:occurrence.end,binding:occurrence.binding,references})
        byFile.set(file.path,(byFile.get(file.path) ?? 0)+1)
      }
    }
  }
  const acceptedSourceKeys = new Set(), unresolvedSourceKeys = [], inactiveSourceKeys = []
  for (const [key,state] of states) {
    if (state.pending) unresolvedSourceKeys.push(key)
    else if (!state.bound && !state.retained) inactiveSourceKeys.push(key)
    if (!state.pending && !errors.length) acceptedSourceKeys.add(key)
  }
  const complete = !errors.length && !missingTranslations && !pending.length && !rules.length && !media.length
  return {acceptedSourceKeys,summary:{collectedSourceRows:states.size, inheritedPendingOccurrences:inherited.size,
    coveredSourceRows:acceptedSourceKeys.size,unresolvedSourceRows:unresolvedSourceKeys.length,
    retainedUnusedTranslationRows:inactiveSourceKeys.length,sourceOccurrences:occurrences,
    boundOccurrences:bound,retainedOriginalOccurrences:originals,unresolvedOccurrences:pending.length,
    missingTranslations,localeRulesPending:rules.length,mediaPending:media.length,scopeErrors:errors.length,
    sourceCoverageComplete:complete,wholeProjectAccepted:false},
    complete,errors,pending,rules,media,unresolvedSourceKeys,inactiveSourceKeys,
    largestPendingFiles:[...byFile].sort((a,b)=>b[1]-a[1]).map(([file,count])=>({file,count}))}
}

/** Read-only live collection. Temporary inputs and expanded snapshot are owned
 * by this invocation and removed on both success and failure.
 * @param {string} root @param {CoverageTable} table @param {ReadonlyMap<string, ProjectResourceRow>} resources
 * @param {{snapshotOutput?: string; compareBase?: (files: CoverageFile[]) => ReadonlySet<CoverageOccurrence>}} [options] */
export function collectLiveSourceCoverage(root,table,resources,{snapshotOutput,compareBase}={}) {
  if (snapshotOutput && (!path.isAbsolute(snapshotOutput) || path.relative(root,snapshotOutput).split(path.sep)[0] !== '..')) throw Error('I18N_COVERAGE_SNAPSHOT_OUTSIDE_REPOSITORY_REQUIRED')
  const directory = fs.mkdtempSync(path.join(os.tmpdir(),'storyforge-i18n-coverage-'))
  try {
    const inventory = path.join(directory,'inventory.json'), snapshotFile = path.join(directory,'snapshot.json')
    const head = execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()
    fs.writeFileSync(inventory,JSON.stringify({schema:'storyforge-i18n-discovery.v1',head,files:[]}))
    execFileSync(process.execPath,[path.join(root,collectorFile),'--inventory',inventory,'--snapshot',snapshotFile,
      '--reconcile-documents','--reconcile-novel-prompts','--reconcile-builtin-prompts','--reconcile-canonical-presentations'],
    {cwd:root,stdio:['ignore','pipe','pipe'],maxBuffer:4*1024*1024})
    const snapshot = JSON.parse(fs.readFileSync(snapshotFile,'utf8'))
    const inputPaths = execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024})
      .split('\0').filter(Boolean).filter(file=>!file.startsWith(indexDirectory)&&!file.startsWith('src/i18n/domains/project-source/'))
    const scope = validateSnapshotScope(snapshot,{collectorHash:sha(fs.readFileSync(path.join(root,collectorFile))),
      masterHash:sha(fs.readFileSync(path.join(root,masterFile))),inputPaths:[...new Set(inputPaths)],
      /** @param {string} file */
      readCurrent:file=>{const absolute=path.join(root,file);if(!fs.lstatSync(absolute).isFile()||fs.lstatSync(absolute).isSymbolicLink())throw Error('NON_FILE');return sha(fs.readFileSync(absolute))}})
    const inherited = !scope.errors.length && compareBase ? compareBase(snapshot.indexed) : new Set()
    const report = inspectSourceCoverage({table,files:snapshot.indexed,resources,scopeErrors:scope.errors,evidence:scope.evidence,inherited})
    if (snapshotOutput) fs.copyFileSync(snapshotFile,snapshotOutput,fs.constants.COPYFILE_EXCL)
    return {...report,sourceSummary:snapshot.summary,sourceHead:snapshot.head}
  } finally {
    fs.rmSync(directory,{recursive:true,force:true})
  }
}
