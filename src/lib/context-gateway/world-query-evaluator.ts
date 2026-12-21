import { projectCopyParts, joinProjectCopyMessages, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import { rememberWorldQueryPresentationV1 } from './world-query-presentation'

import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { estimateTokens } from '../ai/context-budget'
import type { NarrativeRecordV1, TypedValueV1 } from '../types/narrative-ir'
import type { NarrativeTimeV1 } from '../types/narrative-time'
import type { NarrativeIndexV1 } from '../types/narrative-index'
import type { NarrativeDomainProjectionV1 } from '../types/narrative-projection'
import type { WorldQueryGrantV1, WorldQueryItemV1, WorldQueryResultV1, WorldQueryV1, WorldReferenceV2 } from '../types/world-query'
import { canonicalNarrativeJsonV1, compareUnicodeCodePointsV1, hashNarrativeValueV1 } from '../world-engine/narrative-json'
import { parseWorldQueryGrantV1, parseWorldQueryV1, WORLD_QUERY_SORT_VERSION_V1, WORLD_QUERY_VERSION_V1, worldQueryFailV1 } from './world-query-contract'
import { matchWorldQueryTimeV1, validateWorldQueryTimeV1 } from './world-query-time'
import { buildWorldQueryVisibilityV1, queryVisibilityAllowsV1 } from './world-query-visibility'
import { WORLD_SEMANTIC_REGISTRY_V4 } from '../world-engine/semantic-registry-v4'

interface VerifiedQueryInputV1 {
  reference: WorldReferenceV2
  projection: NarrativeDomainProjectionV1
  index: NarrativeIndexV1
  /** Derived only from the same verified release. Applied after visibility,
   * exclusively to author-review grants; not a new source of story evidence. */
  authorSourceTitles?: ReadonlyMap<string, string>
}
interface QueryCursorV1 { version: 1; offset: number; queryHash: string; viewFingerprint: string; sortVersion: string }
const bytes = (text: string) => new TextEncoder().encode(text).length
const same = (a: unknown, b: unknown) => canonicalNarrativeJsonV1(a) === canonicalNarrativeJsonV1(b)
const sorted = (values: Iterable<string>) => [...new Set(values)].sort(compareUnicodeCodePointsV1)
const preview = (text: string, max: number) => Array.from(text).slice(0, max).join('')
const lexical = (text: string) => text.replace(/[A-Z]/g, char => char.toLowerCase())
const predicateLabel = (key: string) => WORLD_SEMANTIC_REGISTRY_V4.predicates.find(predicate => predicate.key === key)?.label ?? new SfForwardedCopy('/source_86de52d178203799951d818b', '属性')

function assertGrant(query: WorldQueryV1, grant: WorldQueryGrantV1, reference: WorldReferenceV2): void {
  if (grant.purpose === 'product-preparation' && query.evidenceDepth !== 'metadata') worldQueryFailV1('depth', new SfForwardedCopy("/source_b1d042d12410392662adf3ff",'产品定向目录不能作为正式生产原文授权'))
  if (query.worldReference.referenceHash !== reference.referenceHash || query.worldReference.releaseHash !== reference.releaseHash
    || grant.releaseReferenceHash !== reference.referenceHash || query.sourcePlanHash !== grant.sourcePlanHash
    || !grant.views.includes(query.view) || !same(query.perspective, grant.perspective)
    || query.branch.kind === 'canon' && query.branch.key !== grant.branchKey) {
    worldQueryFailV1('access-unavailable', new SfForwardedCopy("/source_f35f689ec29d3260ca078448",'请求的版本、视角或用途不可用'))
  }
  const portable = ({ localReleaseRecordId: _locator, ...body }: WorldQueryV1['worldReference']) => body
  if (!same(portable(query.worldReference), portable(reference))) worldQueryFailV1('reference', new SfForwardedCopy("/source_43fd1c4755cc516af3a373c8",'冻结来源身份不一致'))
  if (query.budget.maxRecords > grant.maxRecords
    || query.budget.maxEvidenceBytes > grant.maxEvidenceBytes) worldQueryFailV1('budget', new SfForwardedCopy("/source_197f0e1fa1fc10e9b0451bf7",'查询超过冻结读取授权预算'))
  if (query.time?.axis === 'disclosed' && grant.perspective.kind !== 'author'
    && !grant.audienceKeys.includes(query.time.audienceKey!)) worldQueryFailV1('access-unavailable', new SfForwardedCopy("/source_f35f689ec29d3260ca078448",'请求的版本、视角或用途不可用'))
}

function decodeCursor(value: string | null, queryHash: string, viewFingerprint: string): number {
  if (!value) return 0
  try {
    const cursor = JSON.parse(decodeURIComponent(value)) as QueryCursorV1
    if (Object.keys(cursor).sort().join(',') !== 'offset,queryHash,sortVersion,version,viewFingerprint'
      || cursor.version !== 1 || !Number.isSafeInteger(cursor.offset) || cursor.offset < 0
      || cursor.queryHash !== queryHash || cursor.viewFingerprint !== viewFingerprint || cursor.sortVersion !== WORLD_QUERY_SORT_VERSION_V1) throw new SfProjectCopyError("/source_46a4eebd20d881ecfc0ecb54", 'cursor')
    return cursor.offset
  } catch { return worldQueryFailV1('cursor', new SfForwardedCopy("/source_479f08ee2748bad993b48a62",'查询游标与版本、条件、授权或预算不一致')) }
}

function recordLabel(record: NarrativeRecordV1, atom: NonNullable<WorldQueryItemV1['atom']>, records: Map<string, NarrativeRecordV1>): string | ProjectCopyFragment {
  const label = (key: string) => { const entity = records.get(key); return entity?.kind === 'entity' ? entity.payload.canonicalLabel : new SfForwardedCopy('/source_e2c3e7bead57a39a0a29d951', '已确认对象') }
  if ('holderKey' in atom) return ((p0) => new SfForwardedCopy('/source_c5635f95d4338228dbdc6dca', `${p0}的认知`, { p0 }))(label(atom.holderKey))
  switch (record.kind) {
    case 'entity': return record.payload.canonicalLabel
    case 'assertion': return projectCopyParts([label(record.payload.subjectRef.semanticId), ' · ', predicateLabel(record.payload.predicateKey)])
    case 'event': return ({ action: new SfForwardedCopy('/source_253fb75906c692ba3b0a4ab7', '行动'), observation: new SfForwardedCopy('/source_f262badacb76ab43faaefdb3', '观察'), communication: new SfForwardedCopy('/source_6d55579325ee3f8aacd40348', '传递信息') })[record.payload.eventType]
    case 'relation': return projectCopyParts([label(record.payload.fromRef.semanticId), ' · ', record.payload.relationType, ' · ', label(record.payload.toRef.semanticId)])
    case 'rule': return preview(record.payload.statement, 160) || new SfForwardedCopy('/source_1a5f0294079aced84d2ef6ac', '已确认规则')
    case 'development': return projectCopyParts([({ thread: new SfForwardedCopy('/source_e8968d4c3efe641c08dc456a', '故事线'), goal: new SfForwardedCopy('/source_f5b7125eeea90e2cde0d13f0', '目标'), conflict: new SfForwardedCopy('/source_4ade93319dec35c842ab01f9', '冲突'), commitment: new SfForwardedCopy('/source_a2335f3879b766e8ae45ece6', '承诺'), foreshadow: new SfForwardedCopy('/source_be43b8623bc39d80e135142e', '伏笔') })[record.payload.developmentType], ' · ', ({ open: new SfForwardedCopy('/source_f9a2dd40318078b2ad027717', '未完成'), advancing: new SfForwardedCopy('/source_c346b6762758f1ae954f58b0', '推进中'), blocked: new SfForwardedCopy('/source_973ea026221e6205651a333b', '受阻'), resolved: new SfForwardedCopy('/source_c7d7c8d4ab86a53c26574fdd', '已解决'), fulfilled: new SfForwardedCopy('/source_95a0284ff84fd6eb6586c379', '已兑现'), abandoned: new SfForwardedCopy('/source_b6719689189554a458cc745a', '已放弃') })[record.payload.state]])
    case 'disclosure': return new SfForwardedCopy('/source_0eb2f125db5e10203db2d50f', '已确认揭示')
    case 'epistemic-event': return ((p0) => new SfForwardedCopy('/source_c5635f95d4338228dbdc6dca', `${p0}的认知`, { p0 }))(label(record.payload.holderRef.semanticId))
  }
}

function readableSummary(record: NarrativeRecordV1, atom: NonNullable<WorldQueryItemV1['atom']>, sourceText: string | undefined,
  records: Map<string, NarrativeRecordV1>): string | ProjectCopyFragment {
  const label = (key: string) => { const entity = records.get(key); return entity?.kind === 'entity' ? entity.payload.canonicalLabel : new SfForwardedCopy('/source_e2c3e7bead57a39a0a29d951', '已确认对象') }
  const value = (item: TypedValueV1): string | ProjectCopyFragment => item.kind === 'entity-ref' ? label(item.value.semanticId)
    : item.kind === 'ordered-set' ? joinProjectCopyMessages(item.values.map(value), '、') : String(item.value)
  if ('holderKey' in atom) return projectCopyParts([label(atom.holderKey), atom.attitude === 'doubt' ? new SfForwardedCopy('/source_e738a91616ffca68198e7e1f', '怀疑') : atom.attitude === 'know' ? new SfForwardedCopy('/source_d7b6472b11240bd231fedbae', '知道') : new SfForwardedCopy('/source_34241e377625e23c49ba5f15', '相信'), '：', value(atom.assertedValue)])
  if (record.kind === 'entity') return record.payload.aliases.length ? ((p0) => new SfForwardedCopy('/source_4124a0b6c53ccfe5b66b3b5f', `别名：${p0}`, { p0 }))(record.payload.aliases.join('、')) : record.payload.canonicalLabel
  if (record.kind === 'assertion') return projectCopyParts([predicateLabel(record.payload.predicateKey), '：', record.payload.polarity === 'negative' ? new SfForwardedCopy('/source_34e644ed5d6ebc70129a0b57', '并非') : '', value(record.payload.value)])
  if (sourceText) return preview(sourceText, 400)
  if (record.kind === 'event') return ((p0) => new SfForwardedCopy('/source_9ebdd094eed63147f3f33c50', `参与者：${p0}`, { p0 }))(record.payload.participants.map(item => label(item.entityRef.semanticId)).join('、') || new SfForwardedCopy('/source_96be57d16952983bac484799', '未注明'))
  if (record.kind === 'rule') return record.payload.statement
  return recordLabel(record, atom, records)
}

/** Pure computation behind the registered WorldRelease provider. The provider
 * verifies release/index bytes and mints a trusted grant before calling this;
 * there is no database, latest-draft reader, model, or network fallback here. */
export function createWorldQueryEvaluatorV1(input: VerifiedQueryInputV1) {
  const { reference, projection, index } = input
  const knowledgeProjectionVersion = reference.manifestIdentity.compilerVersion === 'narrative-domain-v2' ? 2 : 1
  const authorSourceTitles = new Map(input.authorSourceTitles)
  if (index.indexHash !== reference.indexIdentity.indexHash || index.inputRootHash !== reference.indexIdentity.inputRootHash
    || index.recipeVersion !== reference.indexIdentity.recipeVersion) worldQueryFailV1('index', new SfForwardedCopy("/source_ea4fd90183fc11d6855d8de5",'查询索引与冻结引用不一致'))
  const byId = new Map(projection.bundle.records.map(record => [record.semanticId, record]))
  const records = index.indexes.recordKeys.map(key => byId.get(key) ?? worldQueryFailV1('index', new SfForwardedCopy("/source_032adfc585bfd6c3a3666dd4",'查询索引未闭合')))
  const positions = new Map(records.map((record, position) => [record.semanticId, position]))
  const evidence = new Map(projection.bundle.evidence.map(span => [span.evidenceId, span]))
  const sourceKey = (source: { sourceResourceKey: string; fieldPointer: string; sourceRevision: string }) =>
    canonicalNarrativeJsonV1([source.sourceResourceKey, source.fieldPointer, source.sourceRevision])
  const sources = new Map(projection.sources.map(source => [sourceKey(source), new TextEncoder().encode(source.text)]))
  const recordProofs = new Map<number, string[]>()
  for (let position = 0; position < records.length; position++) {
    const record = records[position], ids = [...record.evidenceIds]
    if (!ids.length && !(knowledgeProjectionVersion === 2 && record.kind === 'epistemic-event')) {
      const provenance = { sourceResourceKey: record.provenance.sourceResourceKey, fieldPointer: record.provenance.sourceField,
        sourceRevision: record.provenance.sourceRevision }, source = sources.get(sourceKey(provenance))
      if (source?.length) {
        const evidenceId = `original:v1:${record.semanticId}`
        evidence.set(evidenceId, { ...provenance, evidenceId, sourceContentHash: record.provenance.sourceContentHash,
          normalizationVersion: 'raw-utf8-v1', start: 0, end: source.length, spanHash: record.provenance.sourceContentHash, supportRole: 'context' })
        ids.push(evidenceId)
      }
    }
    recordProofs.set(position, ids)
  }
  const chunks = new Map<string, NarrativeIndexV1['indexes']['chunks']>()
  for (const chunk of index.indexes.chunks) {
    const key = sourceKey(chunk), list = chunks.get(key) ?? []; list.push(chunk); chunks.set(key, list)
  }
  const byEntity = new Map(index.indexes.byEntity.map(item => [item.entityIndex, new Set(item.recordIndexes)]))
  const threads = new Map(index.indexes.developments.filter(item => item.type === 'thread').map(item => [item.recordIndex, new Set([item.recordIndex, ...item.memberIndexes])]))

  return async (queryInput: WorldQueryV1, grantInput: WorldQueryGrantV1, exactReadSemanticId?: string): Promise<WorldQueryResultV1> => {
    const query = parseWorldQueryV1(queryInput), grant = parseWorldQueryGrantV1(grantInput)
    assertGrant(query, grant, reference)
    const viewFingerprint = await hashNarrativeValueV1({ version: WORLD_QUERY_VERSION_V1, grant, view: query.view,
      indexHash: index.indexHash, releaseHash: reference.releaseHash })
    const queryHash = await hashNarrativeValueV1({ ...query, cursor: null,
      worldReference: { ...query.worldReference, localReleaseRecordId: 0 }, viewFingerprint, sortVersion: WORLD_QUERY_SORT_VERSION_V1,
      exactReadSemanticId: exactReadSemanticId ?? null })
    const offset = decodeCursor(query.cursor, queryHash, viewFingerprint)
    const base = { schema: 'storyforge.world-query-result' as const, version: 1 as const, queryHash, releaseRef: reference.referenceHash,
      indexRef: index.indexHash, viewFingerprint, items: [] as WorldQueryItemV1[], edges: [] as WorldQueryResultV1['edges'],
      diagnostics: [] as WorldQueryResultV1['diagnostics'], budgetUsed: { tokens: 0, records: 0, evidenceBytes: 0 }, nextCursor: null as string | null }
    const finish = async (status: WorldQueryResultV1['status']): Promise<WorldQueryResultV1> => {
      const result = { ...base, status }
      // Include the envelope, diagnostics, cursor and receipt in the returned
      // token estimate. The receipt hash has a fixed width; only the decimal
      // token count itself may require a second pass to settle.
      for (let attempt = 0; attempt < 4; attempt++) {
        const tokens = estimateTokens(canonicalNarrativeJsonV1({ ...result, receiptRef: '0'.repeat(64) }))
        if (tokens === result.budgetUsed.tokens) break
        result.budgetUsed.tokens = tokens
      }
      return { ...result, receiptRef: await hashNarrativeValueV1(result) }
    }
    if (query.branch.kind === 'hypothesis' || query.view === 'hypothesis') {
      base.diagnostics.push({ code: 'unsupported', semanticIds: [], reason: 'hypothesis-overlay-not-implemented' })
      return finish('unsupported')
    }
    validateWorldQueryTimeV1(query.time, projection.bundle.timeContext)
    const { visible, evidenceVisible, required, atoms } = buildWorldQueryVisibilityV1({ records, index, query, grant,
      timeContext: projection.bundle.timeContext, knowledgeProjectionVersion })
    if (grant.perspective.kind === 'character') {
      const holder = positions.get(grant.perspective.characterKey), record = holder === undefined ? undefined : records[holder]
      if (holder === undefined || !visible.has(holder) || record?.kind !== 'entity' || record.payload.entityType !== 'character') {
        worldQueryFailV1('access-unavailable', new SfForwardedCopy("/source_e81dcbcfaf295f9acd7e7b65",'请求的角色视角不可用'))
      }
    }
    if (exactReadSemanticId !== undefined && (!positions.has(exactReadSemanticId) || !visible.has(positions.get(exactReadSemanticId)!))) {
      worldQueryFailV1('access-unavailable', new SfForwardedCopy("/source_6520089d545c6394904aa0e3",'请求的资源身份不可用'))
    }
    const resolveFacet = (keys: string[], kind: 'entity' | 'thread') => keys.map(key => {
      const position = positions.get(key)
      if (position === undefined || !visible.has(position) || (kind === 'entity' ? records[position].kind !== 'entity' : !threads.has(position))) {
        worldQueryFailV1('access-unavailable', new SfForwardedCopy("/source_6520089d545c6394904aa0e3",'请求的资源身份不可用'))
      }
      return position
    })
    const entities = resolveFacet(query.entityKeys, 'entity'), arcs = resolveFacet(query.storyArcKeys, 'thread')
    // Source authorization is separate from the query's hit view. Only proofs
    // of visible atoms are returned, after every chunk consumer is authorized.
    const permittedChunks = new Set(index.indexes.chunks.filter(chunk => queryVisibilityAllowsV1(chunk.visibility, grant)
      && chunk.recordIndexes.every(position => evidenceVisible.has(position))))
    const spanText = new Map<string, string>()
    for (const position of visible) for (const id of recordProofs.get(position)!) {
      if (spanText.has(id)) continue
      const span = evidence.get(id)
      if (!span) worldQueryFailV1('evidence', new SfForwardedCopy("/source_71324a2fee826328b6d07700",'冻结证据不完整'))
      const touched = (chunks.get(sourceKey(span)) ?? []).filter(chunk => chunk.start < span.end && chunk.end > span.start)
      if (!touched.length || touched.some(chunk => !permittedChunks.has(chunk))) continue
      const source = sources.get(sourceKey(span))
      if (!source || span.end > source.length) worldQueryFailV1('evidence', new SfForwardedCopy("/source_af5636335ef4a27e3bad1eb7",'冻结证据范围无效'))
      spanText.set(id, new TextDecoder('utf-8', { fatal: true }).decode(source.slice(span.start, span.end)))
    }
    const text = query.text === null ? null : lexical(query.text)
    const texts = new Map<number, string>(), labels = new Map<number, string | ProjectCopyFragment>()
    const summaries = new Map<number, string | ProjectCopyFragment>()
    const titleScores = new Map<number, number>(), sourceTitles = new Map<number, string>()
    const visibleById = new Map([...visible].map(position => [records[position].semanticId, records[position]]))
    for (const position of visible) {
      const record = records[position], atom = atoms.get(position)!, title = recordLabel(record, atom, visibleById)
      const sourceTitle = grant.purpose === 'author-review' && grant.perspective.kind === 'author'
        ? authorSourceTitles.get(record.provenance.sourceResourceKey) : undefined
      if (sourceTitle) sourceTitles.set(position, sourceTitle)
      // Search directory labels without relabeling the semantic resource. Its
      // descriptor hash must still agree across author and product reads.
      titleScores.set(position, text && (lexical(String(title)).includes(text) || sourceTitle && lexical(sourceTitle).includes(text)) ? 1 : 0)
      labels.set(position, title)
      summaries.set(position, readableSummary(record, atom, recordProofs.get(position)!.map(id => spanText.get(id)).find(Boolean), visibleById))
      texts.set(position, [title, ...(sourceTitle ? [sourceTitle] : []), canonicalNarrativeJsonV1(atom), ...recordProofs.get(position)!.flatMap(id => spanText.has(id) ? [spanText.get(id)!] : [])].join('\n'))
    }
    const matchesEntity = (position: number) => !entities.length || entities.some(entity => entity === position || byEntity.get(entity)?.has(position))
    const matchesArc = (position: number) => !arcs.length || arcs.some(arc => threads.get(arc)?.has(position))
    // A separate disclosure atom reveals its subjects at that position. Only
    // already authorized disclosure records may contribute these positions.
    const disclosed = new Map<number, NarrativeTimeV1['disclosedAt']>()
    for (const disclosure of index.indexes.disclosures) if (visible.has(disclosure.recordIndex)) {
      for (const position of disclosure.subjectIndexes) if (visible.has(position)) {
        const values = disclosed.get(position) ?? []
        values.push(...disclosure.audienceKeys.map(audienceKey => ({ audienceKey,
          sequenceKey: disclosure.sequenceKey, unitKey: disclosure.unitKey })))
        disclosed.set(position, values)
      }
    }
    const timeMatch = (position: number) => matchWorldQueryTimeV1(records[position], query.time,
      projection.bundle.timeContext, disclosed.get(position))
    const matched = new Set<number>()
    for (const position of visible) {
      const record = records[position]
      if (exactReadSemanticId !== undefined && record.semanticId !== exactReadSemanticId
        || query.view === 'author-plan' && record.modality !== 'intent'
        || query.view === 'development' && record.kind !== 'development'
        || query.mode === 'events' && record.kind !== 'event'
        || query.mode === 'state-at' && record.kind !== 'assertion'
        || query.kinds.length && !query.kinds.includes(record.kind)
        || !matchesEntity(position) || !matchesArc(position) || text && !lexical(texts.get(position)!).includes(text)) continue
      const temporal = timeMatch(position)
      if (temporal === 'unknown-time' || temporal === 'incomparable-time') {
        if (!base.diagnostics.some(item => item.code === temporal)) base.diagnostics.push({ code: temporal, semanticIds: [], reason: `${query.time?.axis ?? 'time'}-not-comparable` })
        continue
      }
      if (temporal === 'matched') matched.add(position)
    }
    const allowedEdges = index.indexes.adjacency.filter(edge => visible.has(edge.fromIndex) && visible.has(edge.toIndex)
      && edge.evidenceIds.every(id => spanText.has(id))
      // A structural truth reference is never an epistemic view read grant.
      && !(grant.perspective.kind === 'character' && ['belief-proposition', 'revision', 'knowledge-source'].includes(edge.kind)))
    const expansionKinds = new Set(query.relationExpansion.kinds)
    // Directory/default queries request no graph traversal. Keep authorized
    // edges for output, but do not scan every edge for every direct hit when
    // neither an ordinary nor a causal expansion can take a single step.
    const expansionEnabled = query.causalDepth > 0 || query.relationExpansion.maxHops > 0 && expansionKinds.size > 0
    const frontier = expansionEnabled ? [...matched].map(position => ({ position, hop: 0, causal: 0 })) : []
    const expanded = new Set(matched)
    let bounded = (query.relationExpansion.maxHops > 0 || query.causalDepth > 0) && expanded.size > query.relationExpansion.maxNodes
    for (let cursor = 0; cursor < frontier.length && !bounded; cursor++) {
      const current = frontier[cursor]
      for (const edge of allowedEdges) {
        if (edge.fromIndex !== current.position) continue
        const causal = edge.kind === 'causes' && edge.basis === 'declared' && edge.evidenceIds.length > 0 && current.causal < query.causalDepth
        const ordinary = expansionKinds.has(edge.kind) && current.hop < query.relationExpansion.maxHops
        if (!causal && !ordinary || expanded.has(edge.toIndex)) continue
        if (expanded.size >= query.relationExpansion.maxNodes) { bounded = true; break }
        expanded.add(edge.toIndex); frontier.push({ position: edge.toIndex, hop: current.hop + 1, causal: current.causal + Number(causal) })
      }
    }
    if (bounded) base.diagnostics.push({ code: 'budget', semanticIds: [], reason: 'graph-node-budget' })
    const candidates = [...expanded].sort((a, b) => {
      return titleScores.get(b)! - titleScores.get(a)! || compareUnicodeCodePointsV1(records[a].semanticId, records[b].semanticId)
    })
    if (offset > candidates.length) worldQueryFailV1('cursor', new SfForwardedCopy("/source_fb0f84b2472225159a4aae3b",'查询游标超出可读取集合'))
    let nextOffset = offset
    for (let at = offset; at < candidates.length; at++) {
      const position = candidates[at], record = records[position], closure = new Set<number>([position]), pending = [position]
      while (pending.length && closure.size <= query.relationExpansion.maxNodes) for (const target of required.get(pending.pop()!) ?? []) if (!closure.has(target)) {
        closure.add(target); pending.push(target)
      }
      if (closure.size > query.relationExpansion.maxNodes) {
        if (!base.diagnostics.some(item => item.reason === 'atomic-closure-node-budget')) base.diagnostics.push({ code: 'insufficient', semanticIds: [], reason: 'atomic-closure-node-budget' })
        nextOffset = at + 1; continue
      }
      const proofIds = sorted([...closure].flatMap(target => recordProofs.get(target)!))
      const originalAvailable = [...closure].every(target => recordProofs.get(target)!.length > 0) && proofIds.every(id => spanText.has(id))
      const complete = query.evidenceDepth === 'original' ? originalAvailable : record.evidenceIds.every(id => spanText.has(id))
      const atom = atoms.get(position)!
      const item: WorldQueryItemV1 = { semanticId: record.semanticId, revisionHash: record.revisionHash, kind: record.kind,
        title: String(labels.get(position)!), summary: preview(String(summaries.get(position)!), 400), modality: record.modality,
        ...(sourceTitles.has(position) ? { authorSource: { version: 1 as const, title: sourceTitles.get(position)!,
          sourceResourceKey: record.provenance.sourceResourceKey, sourceRevision: record.provenance.sourceRevision } } : {}),
        authority: record.authority, reviewState: record.reviewState, depth: query.evidenceDepth,
        atom: query.evidenceDepth === 'metadata' ? null : structuredClone(atom), supportingAtoms: query.evidenceDepth === 'metadata' ? []
          : [...closure].filter(target => target !== position).sort((a, b) => compareUnicodeCodePointsV1(records[a].semanticId, records[b].semanticId))
            .map(target => ({ semanticId: records[target].semanticId, revisionHash: records[target].revisionHash, kind: records[target].kind,
              modality: records[target].modality, payload: structuredClone(atoms.get(target)!) })),
        evidence: proofIds.flatMap(id => {
          const span = evidence.get(id)!
          return spanText.has(id) ? [{ evidenceId: id, sourceResourceKey: span.sourceResourceKey, fieldPointer: span.fieldPointer,
            sourceRevision: span.sourceRevision, sourceContentHash: span.sourceContentHash, spanHash: span.spanHash,
            start: span.start, end: span.end, text: query.evidenceDepth === 'original' ? spanText.get(id)! : null }] : []
        }),
        match: { selection: matched.has(position) ? 'direct' : 'expansion',
          entityKeys: entities.filter(entity => entity === position || byEntity.get(entity)?.has(position)).map(entity => records[entity].semanticId),
          storyArcKeys: arcs.filter(arc => threads.get(arc)?.has(position)).map(arc => records[arc].semanticId), time: query.time ? timeMatch(position) : 'not-requested' },
        closure: complete ? 'complete' : 'insufficient', originalAvailable }
      if (!complete && query.evidenceDepth !== 'metadata') {
        base.diagnostics.push({ code: 'insufficient', semanticIds: [record.semanticId], reason: 'evidence-closure-unavailable' })
        nextOffset = at + 1; continue
      }
      const evidenceBytes = item.evidence.reduce((sum, span) => sum + (span.text === null ? 0 : bytes(span.text)), 0)
      const tokens = estimateTokens(canonicalNarrativeJsonV1(item))
      if (base.items.length >= query.budget.maxRecords) {
        base.diagnostics.push({ code: 'insufficient', semanticIds: [], reason: 'complete-item-exceeds-remaining-budget' })
        nextOffset = at; break
      }
      if (grant.purpose === 'author-review') {
        rememberWorldQueryPresentationV1(item, labels.get(position)!, summaries.get(position)!)
      }
      base.items.push(item); base.budgetUsed.tokens += tokens; base.budgetUsed.records++
      base.budgetUsed.evidenceBytes += evidenceBytes; nextOffset = at + 1
    }
    if (nextOffset < candidates.length && base.items.length) base.nextCursor = encodeURIComponent(JSON.stringify({ version: 1,
      offset: nextOffset, queryHash, viewFingerprint, sortVersion: WORLD_QUERY_SORT_VERSION_V1 } satisfies QueryCursorV1))
    const delivered = new Set(base.items.map(item => item.semanticId))
    for (const edge of allowedEdges) if (delivered.has(records[edge.fromIndex].semanticId) && delivered.has(records[edge.toIndex].semanticId)
      && (expansionKinds.has(edge.kind) || edge.kind === 'causes' && query.causalDepth > 0)) {
      const value = { from: records[edge.fromIndex].semanticId, to: records[edge.toIndex].semanticId, kind: edge.kind, evidenceIds: [...edge.evidenceIds] }
      const cost = estimateTokens(canonicalNarrativeJsonV1(value))
      base.edges.push(value); base.budgetUsed.tokens += cost
    }
    const states = new Map<string, Array<Extract<NarrativeRecordV1, { kind: 'assertion' }>>>()
    if (query.mode === 'state-at') for (const position of matched) {
      const record = records[position]
      if (record.kind !== 'assertion') continue
      const key = canonicalNarrativeJsonV1([record.payload.subjectRef.semanticId, record.payload.predicateKey])
      const group = states.get(key) ?? []; group.push(record); states.set(key, group)
    }
    for (const group of states.values()) {
      const predicate = WORLD_SEMANTIC_REGISTRY_V4.predicates.find(item => item.key === group[0].payload.predicateKey)
      const positive = new Set(group.filter(record => record.payload.polarity === 'positive').map(record => canonicalNarrativeJsonV1(record.payload.value)))
      const negative = new Set(group.filter(record => record.payload.polarity === 'negative').map(record => canonicalNarrativeJsonV1(record.payload.value)))
      // Append/multi predicates may coexist. No conflict policy permits the
      // same accepted proposition to be both true and false at one instant.
      if (predicate?.cardinality === 'single' && positive.size > 1 || [...positive].some(value => negative.has(value))) {
        base.diagnostics.push({ code: 'conflict', semanticIds: group.filter(record => delivered.has(record.semanticId)).map(record => record.semanticId), reason: 'overlapping-accepted-states' })
      }
    }
    const status = base.diagnostics.some(diagnostic => diagnostic.code === 'conflict') ? 'conflict'
      : base.diagnostics.some(diagnostic => diagnostic.code === 'insufficient'
        || !base.items.length && ['unknown-time', 'incomparable-time', 'budget'].includes(diagnostic.code)) ? 'insufficient' : base.items.length ? 'matched' : 'missing'
    if (!base.items.length && !base.diagnostics.length) base.diagnostics.push({ code: 'missing', semanticIds: [], reason: 'no-match-within-authorized-compiled-scope' })
    return finish(status)
  }
}
