import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { CONTEXT_SOURCES } from '../registry/context-sources'
import type { OpenAuthorWorldQueryInputV1, WorldQueryAccessV1, WorldQueryItemV1, WorldQueryProviderProtocolV1, WorldQueryV1 } from '../types/world-query'
import { worldQueryFailV1 } from './world-query-contract'

function protocol() {
  return CONTEXT_SOURCES.find(source => source.key === 'worldRelease')?.resources?.worldQuery
    ?? worldQueryFailV1('unsupported', new SfForwardedCopy("/source_d908b1bc046dc0faf1175347",'当前注册来源不支持叙事查询'))
}

/** World author UI only. Product controllers obtain a narrowed capability
 * from their frozen plan; model tools can never call this factory. */
export const openAuthorWorldQueryAccessV1 = (input: OpenAuthorWorldQueryInputV1) => protocol().openAuthor(input)
export const openProductPreparationWorldQueryV1 = (input: Parameters<WorldQueryProviderProtocolV1['openPreparation']>[0]) => protocol().openPreparation(input)
export const openProductPlanWorldQueryV1 = (input: Parameters<WorldQueryProviderProtocolV1['openProduction']>[0]) => protocol().openProduction(input)
export const describeWorldQueryAccessV1 = (access: WorldQueryAccessV1) => protocol().describe(access)
export const bindWorldQueryResourcesV1 = (access: WorldQueryAccessV1, narrowing?: Parameters<WorldQueryProviderProtocolV1['bind']>[1]) => protocol().bind(access, narrowing)
export const queryWorldReleaseV1 = (access: WorldQueryAccessV1, query: WorldQueryV1) => protocol().query(access, query)
export const closeWorldQueryAccessV1 = (access: WorldQueryAccessV1) => protocol().close(access)

export function authorWorldQueryV1(access: WorldQueryAccessV1): WorldQueryV1 {
  return { schema: 'storyforge.world-query', version: 1, worldReference: access.reference, sourcePlanHash: access.sourcePlanHash,
    view: access.view, perspective: access.perspective, branch: { kind: 'canon', key: access.branchKey },
    mode: 'search', text: null, kinds: [], entityKeys: [], storyArcKeys: [], time: null, evidenceDepth: 'metadata',
    relationExpansion: { kinds: [], maxHops: 0, maxNodes: 500 }, causalDepth: 0,
    budget: { maxTokens: 100000, maxRecords: 50, maxEvidenceBytes: 4 * 1024 * 1024 }, cursor: null }
}

export interface AuthorWorldQueryPageInputV1 {
  text?: string
  entityKey?: string
  storyArcKey?: string
  time?: { axis: 'occurred' | 'valid' | 'acquired'; timelineKey: string; tick: string }
  expandCausal?: boolean
  cursor?: string
}

export function authorWorldQueryPageV1(access: WorldQueryAccessV1, input: AuthorWorldQueryPageInputV1): WorldQueryV1 {
  const query = authorWorldQueryV1(access)
  const { time } = input
  return {
    ...query,
    text: input.text?.trim() || null,
    entityKeys: input.entityKey ? [input.entityKey] : [],
    storyArcKeys: input.storyArcKey ? [input.storyArcKey] : [],
    mode: time?.axis === 'valid' ? 'state-at' : 'search',
    time: time ? { axis: time.axis, mode: 'at', point: { kind: 'tick', timelineKey: time.timelineKey, value: time.tick } } : null,
    causalDepth: input.expandCausal ? 1 : 0,
    budget: { ...query.budget, maxRecords: 20 },
    cursor: input.cursor ?? null,
  }
}

export async function readWorldQueryOriginalsV1(access: WorldQueryAccessV1, target: Pick<WorldQueryItemV1, 'semanticId' | 'revisionHash'>) {
  const provider = await bindWorldQueryResourcesV1(access)
  // Keep the read-only tool catalog independent from the provider's export/Run graph during module initialization.
  const { worldNarrativeResourceKeyV1 } = await import('./world-release-query-provider')
  const resourceKey = await worldNarrativeResourceKeyV1(access.reference.releaseUid, target.semanticId)
  const request = { scope: access.scope, resourceKey, maxTokens: 100_000 }
  const { descriptor } = await provider.read({ ...request, depth: 'index' })
  if (descriptor.contentRevision !== target.revisionHash || !descriptor.availableDepths.includes('original')) {
    worldQueryFailV1('access-unavailable', new SfForwardedCopy('/source_b6fb2dec3b9e8fd34fbc4979', '此内容或原文不在当前视角可读取的版本中。'))
  }
  const originals = new Map<string, { content: string; contentHash: string }>()
  for (const sourceRef of descriptor.sourceRefs) {
    const { content, contentHash } = await provider.readOriginal({ ...request, sourceRef })
    originals.set(content, { content, contentHash })
  }
  return [...originals.values()]
}
