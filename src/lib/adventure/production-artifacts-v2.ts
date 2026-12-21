import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ProductProductionBriefV3 } from '../types'
import type {
  TextAdventureQuestBundleArtifactV2,
  TextAdventureSystemsArtifactV1,
} from './production-artifacts'
import {
  textAdventureActSceneKeysV1,
  textAdventureNarrativeSkeletonV1,
} from './scene-script'
import { planTextAdventureNarrativeLocationsV1 } from './narrative-location-plan'

const STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_d8b24d784c4313383fe3297d", `[text-adventure-production-artifact-v2] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, expected: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const normalized = [...expected].sort()
  if (actual.length !== normalized.length || normalized.some((key, index) => key !== actual[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_2a52cd0a556e5a8ec27b22e8",`${sfDetailP02} 字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 4_000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function nullableText(value: unknown, label: string | SfProjectCopyFragment, maximum = 500): string | null {
  if (value === null) return null
  return text(value, label, maximum)
}

function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const parsed = text(value, label, 200)
  if (!STABLE_KEY.test(parsed)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP04} 不是稳定 key`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return parsed
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isSafeInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return Number(value)
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_4cf67ba1216c2dd752c87a4f",`${sfDetailP06} 枚举无效`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value as T
}

function array(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): unknown[] {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) {
    const received = Array.isArray(value) ? value.length : typeof value
    fail(((sfDetailP07,sfDetailP12,sfDetailP2,sfDetailP3)=>new SfProjectCopyText("/source_66c807d8012be5c492fdee7c",`${sfDetailP07} 数量无效 received=${sfDetailP12} expected=${sfDetailP2}..${sfDetailP3}`,{p0:sfDetailP07,p1:sfDetailP12,p2:sfDetailP2,p3:sfDetailP3}))(sfCopyParameter(label),sfCopyParameter(received),sfCopyParameter(minimum),sfCopyParameter(maximum)))
  }
  return value
}

function textArray(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): string[] {
  const parsed = array(value, label, minimum, maximum).map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 1_000))
  if (new Set(parsed).size !== parsed.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP08} 不允许重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return parsed
}

function keyArray(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): string[] {
  const parsed = array(value, label, minimum, maximum).map((item, index) => key(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(parsed).size !== parsed.length) fail(((sfDetailP09)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP09} 不允许重复`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return parsed
}

export const TEXT_ADVENTURE_SOURCE_DOMAINS_V1 = [
  'world-premise', 'time-and-era', 'space', 'characters', 'organizations',
  'conflicts', 'history', 'rules-and-abilities', 'items', 'visual-anchors', 'boundaries',
] as const
export type TextAdventureSourceDomainV1 = typeof TEXT_ADVENTURE_SOURCE_DOMAINS_V1[number]

export const TEXT_ADVENTURE_SUPERVISION_STAGE_KEYS_V1 = [
  'g1-source-and-direction',
  'g2-architecture-and-quests',
  'g3-scripts-and-dialogue',
  'g4-quality-and-media',
  'g5-assembly-and-automation',
  'g6-human-validation-and-release',
] as const

export interface TextAdventureProductionSupervisionArtifactV1 {
  schema: 'storyforge.text-adventure-production-supervision-artifact'
  version: 1
  productionPromise: string
  stages: Array<{
    key: typeof TEXT_ADVENTURE_SUPERVISION_STAGE_KEYS_V1[number]
    objective: string
    responsibleAgentIds: string[]
    exitCriteria: string[]
    stopConditions: string[]
  }>
  risks: Array<{
    key: string
    severity: 'warning' | 'blocking'
    ownerAgentId: string
    evidence: string
    mitigation: string
  }>
  authorGates: Array<{
    key: string
    afterStageKey: typeof TEXT_ADVENTURE_SUPERVISION_STAGE_KEYS_V1[number]
    decision: string
  }>
  nonGoals: string[]
}

export function parseTextAdventureProductionSupervisionArtifactV1(input: {
  value: unknown
  allowedAgentIds: readonly string[]
}): TextAdventureProductionSupervisionArtifactV1 {
  const row = record(input.value, 'productionSupervision')
  exactKeys(row, [
    'schema', 'version', 'productionPromise', 'stages', 'risks', 'authorGates', 'nonGoals',
  ], 'productionSupervision')
  if (row.schema !== 'storyforge.text-adventure-production-supervision-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_5ecbd830aab679355dbcce38",'productionSupervision schema/version 无效'))
  }
  const allowedAgents = new Set(input.allowedAgentIds)
  const stages = array(
    row.stages,
    'productionSupervision.stages',
    TEXT_ADVENTURE_SUPERVISION_STAGE_KEYS_V1.length,
    TEXT_ADVENTURE_SUPERVISION_STAGE_KEYS_V1.length,
  ).map((value, index) => {
    const item = record(value, `productionSupervision.stages[${index}]`)
    exactKeys(item, [
      'key', 'objective', 'responsibleAgentIds', 'exitCriteria', 'stopConditions',
    ], `productionSupervision.stages[${index}]`)
    const stageKey = enumValue(
      item.key,
      TEXT_ADVENTURE_SUPERVISION_STAGE_KEYS_V1,
      `productionSupervision.stages[${index}].key`,
    )
    if (stageKey !== TEXT_ADVENTURE_SUPERVISION_STAGE_KEYS_V1[index]) {
      fail(new SfProjectCopyText("/source_e9146934d7ac5eadd170d6ea",'productionSupervision.stages 必须按 G1-G6 固定顺序'))
    }
    const responsibleAgentIds = keyArray(
      item.responsibleAgentIds,
      `productionSupervision.stages[${index}].responsibleAgentIds`,
      1,
      input.allowedAgentIds.length,
    )
    if (responsibleAgentIds.some(agentId => !allowedAgents.has(agentId))) {
      fail(((sfDetailP010)=>new SfProjectCopyText("/source_f032f065f7cccb9ddeaa979a",`productionSupervision.stages[${sfDetailP010}] 引用未登记 Agent`,{p0:sfDetailP010}))(sfCopyParameter(index)))
    }
    return {
      key: stageKey,
      objective: text(item.objective, `productionSupervision.stages[${index}].objective`, 2_000),
      responsibleAgentIds,
      exitCriteria: textArray(item.exitCriteria, `productionSupervision.stages[${index}].exitCriteria`, 1, 12),
      stopConditions: textArray(item.stopConditions, `productionSupervision.stages[${index}].stopConditions`, 1, 12),
    }
  })
  const assignedAgents = stages.flatMap(stage => stage.responsibleAgentIds)
  if (assignedAgents.length !== input.allowedAgentIds.length
    || new Set(assignedAgents).size !== input.allowedAgentIds.length
    || input.allowedAgentIds.some(agentId => !assignedAgents.includes(agentId))) {
    fail(new SfProjectCopyText("/source_c4dd522886585f53c9de487a",'productionSupervision.stages 必须且只能覆盖全部专业 Agent 一次'))
  }
  const risks = array(row.risks, 'productionSupervision.risks', 3, 20).map((value, index) => {
    const item = record(value, `productionSupervision.risks[${index}]`)
    exactKeys(item, ['key', 'severity', 'ownerAgentId', 'evidence', 'mitigation'], `productionSupervision.risks[${index}]`)
    const ownerAgentId = key(item.ownerAgentId, `productionSupervision.risks[${index}].ownerAgentId`)
    if (!allowedAgents.has(ownerAgentId)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_be1c225cc59de2f959872185",`productionSupervision.risks[${sfDetailP011}] 引用未登记 Agent`,{p0:sfDetailP011}))(sfCopyParameter(index)))
    return {
      key: key(item.key, `productionSupervision.risks[${index}].key`),
      severity: enumValue(item.severity, ['warning', 'blocking'], `productionSupervision.risks[${index}].severity`),
      ownerAgentId,
      evidence: text(item.evidence, `productionSupervision.risks[${index}].evidence`, 2_000),
      mitigation: text(item.mitigation, `productionSupervision.risks[${index}].mitigation`, 2_000),
    }
  })
  if (new Set(risks.map(risk => risk.key)).size !== risks.length) fail(new SfProjectCopyText("/source_b7c0da87a93bc33aaf92bd61",'productionSupervision.risks key 重复'))
  const authorGates = array(row.authorGates, 'productionSupervision.authorGates', 3, 12).map((value, index) => {
    const item = record(value, `productionSupervision.authorGates[${index}]`)
    exactKeys(item, ['key', 'afterStageKey', 'decision'], `productionSupervision.authorGates[${index}]`)
    return {
      key: key(item.key, `productionSupervision.authorGates[${index}].key`),
      afterStageKey: enumValue(
        item.afterStageKey,
        TEXT_ADVENTURE_SUPERVISION_STAGE_KEYS_V1,
        `productionSupervision.authorGates[${index}].afterStageKey`,
      ),
      decision: text(item.decision, `productionSupervision.authorGates[${index}].decision`, 2_000),
    }
  })
  if (new Set(authorGates.map(gate => gate.key)).size !== authorGates.length) {
    fail(new SfProjectCopyText("/source_539d2d138dcd3469ff6d06c4",'productionSupervision.authorGates key 重复'))
  }
  return {
    schema: 'storyforge.text-adventure-production-supervision-artifact',
    version: 1,
    productionPromise: text(row.productionPromise, 'productionSupervision.productionPromise', 2_000),
    stages,
    risks,
    authorGates,
    nonGoals: textArray(row.nonGoals, 'productionSupervision.nonGoals', 3, 20),
  }
}

export interface TextAdventureSourceSufficiencyArtifactV1 {
  schema: 'storyforge.text-adventure-source-sufficiency-artifact'
  version: 1
  decision: 'ready' | 'ready-with-private-additions' | 'blocked'
  adaptationStrategy: 'adapt-rich' | 'expand-sparse' | 'author-outline'
  coverage: Array<{
    domain: TextAdventureSourceDomainV1
    status: 'sufficient' | 'partial' | 'missing' | 'conflicting'
    resourceKeys: string[]
    rationale: string
  }>
  gaps: Array<{
    key: string
    severity: 'warning' | 'blocking'
    description: string
    affectedStages: string[]
  }>
  privateAdditions: Array<{
    key: string
    kind: 'character' | 'location-detail' | 'event' | 'item' | 'rule-detail'
    title: string
    rationale: string
  }>
  authorDecisionRequired: boolean
}

export function parseTextAdventureSourceSufficiencyArtifactV1(input: {
  value: unknown
  brief: ProductProductionBriefV3
  allowedResourceKeys: readonly string[]
}): TextAdventureSourceSufficiencyArtifactV1 {
  if (!input.brief.textAdventure) fail(new SfProjectCopyText("/source_d459162b6d1d66a863a787a6",'来源审计缺少文字冒险 Brief'))
  const row = record(input.value, 'sourceSufficiency')
  exactKeys(row, [
    'schema', 'version', 'decision', 'adaptationStrategy', 'coverage', 'gaps',
    'privateAdditions', 'authorDecisionRequired',
  ], 'sourceSufficiency')
  if (row.schema !== 'storyforge.text-adventure-source-sufficiency-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_d925a2e090dd37078b9cde5d",'sourceSufficiency schema/version 无效'))
  }
  const allowed = new Set(input.allowedResourceKeys)
  const coverage = array(row.coverage, 'coverage', 1, TEXT_ADVENTURE_SOURCE_DOMAINS_V1.length)
    .map((value, index) => {
      const item = record(value, `coverage[${index}]`)
      exactKeys(item, ['domain', 'status', 'resourceKeys', 'rationale'], `coverage[${index}]`)
      const resourceKeys = keyArray(item.resourceKeys, `coverage[${index}].resourceKeys`, 0, 200)
      if (resourceKeys.some(resourceKey => !allowed.has(resourceKey))) {
        fail(((sfDetailP012)=>new SfProjectCopyText("/source_2526bc0daf6902af9052071b",`coverage[${sfDetailP012}] 引用未授权世界资源`,{p0:sfDetailP012}))(sfCopyParameter(index)))
      }
      return {
        domain: enumValue(item.domain, TEXT_ADVENTURE_SOURCE_DOMAINS_V1, `coverage[${index}].domain`),
        status: enumValue(item.status, ['sufficient', 'partial', 'missing', 'conflicting'], `coverage[${index}].status`),
        resourceKeys,
        rationale: text(item.rationale, `coverage[${index}].rationale`, 2_000),
      }
    })
  if (new Set(coverage.map(item => item.domain)).size !== coverage.length) fail(new SfProjectCopyText("/source_779cb665e8bdc9c68d783089",'coverage.domain 重复'))
  const gaps = array(row.gaps, 'gaps', 0, 100).map((value, index) => {
    const item = record(value, `gaps[${index}]`)
    exactKeys(item, ['key', 'severity', 'description', 'affectedStages'], `gaps[${index}]`)
    return {
      key: key(item.key, `gaps[${index}].key`),
      severity: enumValue(item.severity, ['warning', 'blocking'], `gaps[${index}].severity`),
      description: text(item.description, `gaps[${index}].description`, 2_000),
      affectedStages: keyArray(item.affectedStages, `gaps[${index}].affectedStages`, 1, 20),
    }
  })
  const privateAdditions = array(row.privateAdditions, 'privateAdditions', 0, 100).map((value, index) => {
    const item = record(value, `privateAdditions[${index}]`)
    exactKeys(item, ['key', 'kind', 'title', 'rationale'], `privateAdditions[${index}]`)
    return {
      key: key(item.key, `privateAdditions[${index}].key`),
      kind: enumValue(item.kind, ['character', 'location-detail', 'event', 'item', 'rule-detail'], `privateAdditions[${index}].kind`),
      title: text(item.title, `privateAdditions[${index}].title`, 300),
      rationale: text(item.rationale, `privateAdditions[${index}].rationale`, 2_000),
    }
  })
  if (new Set([...gaps.map(item => item.key), ...privateAdditions.map(item => item.key)]).size
    !== gaps.length + privateAdditions.length) fail(new SfProjectCopyText("/source_eb72ea425c7840f3478c1f7c",'gap/privateAddition key 重复'))
  const decision = enumValue(row.decision, ['ready', 'ready-with-private-additions', 'blocked'], 'decision')
  if (typeof row.authorDecisionRequired !== 'boolean') fail(new SfProjectCopyText("/source_f8f5e8758ae19ccaa9bde42a",'authorDecisionRequired 必须是 boolean'))
  const hasBlocking = gaps.some(gap => gap.severity === 'blocking')
    || coverage.some(item => item.status === 'conflicting')
  if ((decision === 'blocked') !== hasBlocking) fail(new SfProjectCopyText("/source_1d8380adba919b699c467e56",'decision 与 blocking 证据不一致'))
  if (decision === 'ready-with-private-additions' && privateAdditions.length === 0) {
    fail(new SfProjectCopyText("/source_842ca55e0f39abe0b687d866",'ready-with-private-additions 缺少补充提案'))
  }
  if ((decision !== 'ready') !== row.authorDecisionRequired) {
    fail(new SfProjectCopyText("/source_7561105168f03998cfb52e1b",'authorDecisionRequired 与来源决策不一致'))
  }
  return {
    schema: 'storyforge.text-adventure-source-sufficiency-artifact', version: 1,
    decision,
    adaptationStrategy: enumValue(
      row.adaptationStrategy,
      ['adapt-rich', 'expand-sparse', 'author-outline'],
      'adaptationStrategy',
    ),
    coverage, gaps, privateAdditions, authorDecisionRequired: row.authorDecisionRequired,
  }
}

export interface TextAdventureStoryBibleArtifactV1 {
  schema: 'storyforge.text-adventure-story-bible-artifact'
  version: 1
  title: string
  premise: string
  playerFantasy: string
  thematicQuestion: string
  emotionalPromise: string
  centralConflict: string
  canonFacts: string[]
  productPrivateFacts: string[]
  prohibitions: string[]
  setupPayoffs: Array<{
    key: string
    setup: string
    payoff: string
    introducedAct: number
    resolvedAct: number
  }>
  endings: Array<{
    key: string
    title: string
    dramaticAnswer: string
    requiredConsequences: string[]
  }>
}

export interface TextAdventureSourceDecisionArtifactV1 {
  schema: 'storyforge.text-adventure-source-decision-artifact'
  version: 1
  sourceAuditHash: string
  decision: 'not-required' | 'accept-product-private-expansion'
  acceptedPrivateAdditionKeys: string[]
  authorCommandId: string | null
  authorNote: string | null
}

export function parseTextAdventureSourceDecisionArtifactV1(input: {
  value: unknown
  sourceAudit: TextAdventureSourceSufficiencyArtifactV1
  sourceAuditHash: string
}): TextAdventureSourceDecisionArtifactV1 {
  const row = record(input.value, 'sourceDecision')
  exactKeys(row, [
    'schema', 'version', 'sourceAuditHash', 'decision', 'acceptedPrivateAdditionKeys',
    'authorCommandId', 'authorNote',
  ], 'sourceDecision')
  if (row.schema !== 'storyforge.text-adventure-source-decision-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_3ba37438892fc74458b6a8d0",'sourceDecision schema/version 无效'))
  }
  if (row.sourceAuditHash !== input.sourceAuditHash) fail(new SfProjectCopyText("/source_cc69fd97373b001d5ce454c5",'sourceDecision 未绑定当前来源审计'))
  const decision = enumValue(
    row.decision,
    ['not-required', 'accept-product-private-expansion'],
    'sourceDecision.decision',
  )
  const acceptedPrivateAdditionKeys = keyArray(
    row.acceptedPrivateAdditionKeys,
    'sourceDecision.acceptedPrivateAdditionKeys',
    0,
    100,
  )
  const proposedKeys = input.sourceAudit.privateAdditions.map(item => item.key).sort()
  if (decision === 'not-required') {
    if (input.sourceAudit.decision !== 'ready' || input.sourceAudit.authorDecisionRequired
      || acceptedPrivateAdditionKeys.length > 0 || row.authorCommandId !== null || row.authorNote !== null) {
      fail(new SfProjectCopyText("/source_b69750d78bb5ee674d5dd69d",'sourceDecision.not-required 与来源审计不一致'))
    }
  } else {
    if (input.sourceAudit.decision !== 'ready-with-private-additions'
      || !input.sourceAudit.authorDecisionRequired
      || acceptedPrivateAdditionKeys.length !== proposedKeys.length
      || acceptedPrivateAdditionKeys.slice().sort().some((value, index) => value !== proposedKeys[index])) {
      fail(new SfProjectCopyText("/source_e89b39482dee3f7b73d61b6b",'sourceDecision 未完整接受当前产品私域补充清单'))
    }
    if (typeof row.authorCommandId !== 'string' || !row.authorCommandId.trim()
      || typeof row.authorNote !== 'string' || !row.authorNote.trim()) {
      fail(new SfProjectCopyText("/source_10d19b20e420be9cd80bc63f",'sourceDecision 缺少作者命令证据'))
    }
  }
  return {
    schema: 'storyforge.text-adventure-source-decision-artifact', version: 1,
    sourceAuditHash: row.sourceAuditHash as string,
    decision,
    acceptedPrivateAdditionKeys,
    authorCommandId: row.authorCommandId as string | null,
    authorNote: row.authorNote as string | null,
  }
}

export function parseTextAdventureStoryBibleArtifactV1(
  value: unknown,
  brief: ProductProductionBriefV3,
): TextAdventureStoryBibleArtifactV1 {
  if (!brief.textAdventure) fail(new SfProjectCopyText("/source_d8cc88bb254e8afeff4d09a0",'故事圣经缺少文字冒险 Brief'))
  const row = record(value, 'storyBible')
  exactKeys(row, [
    'schema', 'version', 'title', 'premise', 'playerFantasy', 'thematicQuestion',
    'emotionalPromise', 'centralConflict', 'canonFacts', 'productPrivateFacts',
    'prohibitions', 'setupPayoffs', 'endings',
  ], 'storyBible')
  if (row.schema !== 'storyforge.text-adventure-story-bible-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_f01e29be0778e99a649e9829",'storyBible schema/version 无效'))
  }
  const setupPayoffs = array(row.setupPayoffs, 'setupPayoffs', 2, 40).map((value, index) => {
    const item = record(value, `setupPayoffs[${index}]`)
    exactKeys(item, ['key', 'setup', 'payoff', 'introducedAct', 'resolvedAct'], `setupPayoffs[${index}]`)
    const introducedAct = integer(item.introducedAct, `setupPayoffs[${index}].introducedAct`, 1, 20)
    const resolvedAct = integer(item.resolvedAct, `setupPayoffs[${index}].resolvedAct`, introducedAct, 20)
    return {
      key: key(item.key, `setupPayoffs[${index}].key`),
      setup: text(item.setup, `setupPayoffs[${index}].setup`, 2_000),
      payoff: text(item.payoff, `setupPayoffs[${index}].payoff`, 2_000),
      introducedAct, resolvedAct,
    }
  })
  const endingKeys = textAdventureNarrativeSkeletonV1(brief).endingKeys
  const endings = array(row.endings, 'endings', endingKeys.length, endingKeys.length).map((value, index) => {
    const item = record(value, `endings[${index}]`)
    exactKeys(item, ['key', 'title', 'dramaticAnswer', 'requiredConsequences'], `endings[${index}]`)
    const endingKey = key(item.key, `endings[${index}].key`)
    if (endingKey !== endingKeys[index]) fail(((sfDetailP013,sfDetailP13)=>new SfProjectCopyText("/source_38c48beadda069586d2a4312",`endings[${sfDetailP013}].key 必须为 ${sfDetailP13}`,{p0:sfDetailP013,p1:sfDetailP13}))(sfCopyParameter(index),sfCopyParameter(endingKeys[index])))
    return {
      key: endingKey,
      title: text(item.title, `endings[${index}].title`, 300),
      dramaticAnswer: text(item.dramaticAnswer, `endings[${index}].dramaticAnswer`, 2_000),
      requiredConsequences: textArray(item.requiredConsequences, `endings[${index}].requiredConsequences`, 2, 12),
    }
  })
  if (new Set(setupPayoffs.map(item => item.key)).size !== setupPayoffs.length
    || new Set(endings.map(item => item.key)).size !== endings.length) fail(new SfProjectCopyText("/source_a8ba04dcae322134c6a05cf8",'故事圣经稳定 key 重复'))
  return {
    schema: 'storyforge.text-adventure-story-bible-artifact', version: 1,
    title: text(row.title, 'title', 300), premise: text(row.premise, 'premise'),
    playerFantasy: text(row.playerFantasy, 'playerFantasy'),
    thematicQuestion: text(row.thematicQuestion, 'thematicQuestion'),
    emotionalPromise: text(row.emotionalPromise, 'emotionalPromise'),
    centralConflict: text(row.centralConflict, 'centralConflict'),
    canonFacts: textArray(row.canonFacts, 'canonFacts', 3, 100),
    productPrivateFacts: textArray(row.productPrivateFacts, 'productPrivateFacts', 0, 100),
    prohibitions: textArray(row.prohibitions, 'prohibitions', 1, 100),
    setupPayoffs, endings,
  }
}

export interface TextAdventureCastBibleArtifactV1 {
  schema: 'storyforge.text-adventure-cast-bible-artifact'
  version: 1
  characters: Array<{
    key: string
    role: 'player' | 'major-npc' | 'supporting-npc'
    sourceResourceKey: string | null
    name: string
    publicIdentity: string
    desire: string
    fear: string
    secret: string
    motivation: string
    voice: string
    initialKnowledge: string[]
    forbiddenKnowledge: string[]
    relationshipArc: string[]
    visualAnchor: string
  }>
}

export function parseTextAdventureCastBibleArtifactV1(input: {
  value: unknown
  brief: ProductProductionBriefV3
  allowedResourceKeys: readonly string[]
}): TextAdventureCastBibleArtifactV1 {
  if (!input.brief.textAdventure) fail(new SfProjectCopyText("/source_deedeea8057922dc2dc692fc",'角色圣经缺少文字冒险 Brief'))
  const row = record(input.value, 'castBible')
  exactKeys(row, ['schema', 'version', 'characters'], 'castBible')
  if (row.schema !== 'storyforge.text-adventure-cast-bible-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_f929383ecae5e6dc6b43ecce",'castBible schema/version 无效'))
  }
  const allowed = new Set(input.allowedResourceKeys)
  const minimumCharacters = input.brief.qualityProfile === 'commercial-candidate'
    ? Math.max(6, Math.ceil(input.brief.scale.targetPlayMinutes / 12) + 1)
    : 2
  const characters = array(row.characters, 'characters', minimumCharacters, 40).map((value, index) => {
    const item = record(value, `characters[${index}]`)
    exactKeys(item, [
      'key', 'role', 'sourceResourceKey', 'name', 'publicIdentity', 'desire', 'fear', 'secret',
      'motivation', 'voice', 'initialKnowledge', 'forbiddenKnowledge', 'relationshipArc', 'visualAnchor',
    ], `characters[${index}]`)
    const sourceResourceKey = nullableText(item.sourceResourceKey, `characters[${index}].sourceResourceKey`, 200)
    if (sourceResourceKey && (!STABLE_KEY.test(sourceResourceKey) || !allowed.has(sourceResourceKey))) {
      fail(((sfDetailP014)=>new SfProjectCopyText("/source_610abbf65c079ebc001eea7e",`characters[${sfDetailP014}].sourceResourceKey 未授权`,{p0:sfDetailP014}))(sfCopyParameter(index)))
    }
    const role = enumValue(item.role, ['player', 'major-npc', 'supporting-npc'], `characters[${index}].role`)
    return {
      key: key(item.key, `characters[${index}].key`),
      role,
      sourceResourceKey,
      name: text(item.name, `characters[${index}].name`, 200),
      publicIdentity: text(item.publicIdentity, `characters[${index}].publicIdentity`, 1_000),
      desire: text(item.desire, `characters[${index}].desire`, 1_000),
      fear: text(item.fear, `characters[${index}].fear`, 1_000),
      secret: text(item.secret, `characters[${index}].secret`, 1_000),
      motivation: text(item.motivation, `characters[${index}].motivation`, 1_000),
      voice: text(item.voice, `characters[${index}].voice`, 1_000),
      initialKnowledge: textArray(item.initialKnowledge, `characters[${index}].initialKnowledge`, 1, 30),
      // The player may legitimately start without an additional hidden-fact
      // denylist. NPC knowledge remains bounded by at least one fact they do
      // not know, preserving dialogue authority without manufacturing a fake
      // restriction for the player role.
      forbiddenKnowledge: textArray(
        item.forbiddenKnowledge, `characters[${index}].forbiddenKnowledge`, role === 'player' ? 0 : 1, 30,
      ),
      relationshipArc: textArray(item.relationshipArc, `characters[${index}].relationshipArc`, 2, 12),
      visualAnchor: text(item.visualAnchor, `characters[${index}].visualAnchor`, 2_000),
    }
  })
  if (new Set(characters.map(item => item.key)).size !== characters.length
    || new Set(characters.map(item => item.name)).size !== characters.length) fail(new SfProjectCopyText("/source_e95f8a7122d295ea9d8438e0",'角色 key/name 重复'))
  if (characters.filter(item => item.role === 'player').length !== 1) fail(new SfProjectCopyText("/source_43a3e202e394d6f977d133b7",'角色圣经必须恰好一个 player'))
  const minimumNpcs = input.brief.qualityProfile === 'commercial-candidate'
    ? Math.max(5, Math.ceil(input.brief.scale.targetPlayMinutes / 12)) : 1
  if (characters.filter(item => item.role !== 'player').length < minimumNpcs) fail(((sfDetailP015)=>new SfProjectCopyText("/source_5474db510b9428163cfd5fc9",`主要角色不足:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(minimumNpcs)))
  return { schema: 'storyforge.text-adventure-cast-bible-artifact', version: 1, characters }
}

export interface TextAdventureVisualBibleArtifactV1 {
  schema: 'storyforge.text-adventure-visual-bible-artifact'
  version: 1
  style: string
  palette: string[]
  compositionRules: string[]
  continuityRules: string[]
  characterAnchors: Array<{
    characterKey: string
    name: string
    role: TextAdventureCastBibleArtifactV1['characters'][number]['role']
    identity: string
    visualAnchor: string
    requirementArtifactKeys: string[]
    palette: string[]
    hardConstraints: string[]
  }>
  assetRequirements: Array<{
    artifactKey: string
    mediaKind: 'background' | 'character-pose' | 'character-expression' | 'cg' | 'ui'
    sceneTag: string
    beatKey: string
  }>
}

export function parseTextAdventureVisualBibleArtifactV1(input: {
  value: unknown
  cast: TextAdventureCastBibleArtifactV1
  expectedAssetKeys: readonly string[]
}): TextAdventureVisualBibleArtifactV1 {
  const row = record(input.value, 'visualBible')
  exactKeys(row, [
    'schema', 'version', 'style', 'palette', 'compositionRules', 'continuityRules',
    'characterAnchors', 'assetRequirements',
  ], 'visualBible')
  if (row.schema !== 'storyforge.text-adventure-visual-bible-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_9a96ba4b211236bfdf8c07c5",'visualBible schema/version 无效'))
  }
  const palette = textArray(row.palette, 'visualBible.palette', 3, 8)
  if (palette.some(color => !/^#[0-9a-fA-F]{6}$/.test(color))) fail(new SfProjectCopyText("/source_6bff47f4c8bb9ac9985586dd",'visualBible.palette 颜色无效'))
  const castByKey = new Map(input.cast.characters.map(character => [character.key, character]))
  const characterAnchors = array(
    row.characterAnchors, 'visualBible.characterAnchors', input.cast.characters.length, input.cast.characters.length,
  ).map((value, index) => {
    const item = record(value, `visualBible.characterAnchors[${index}]`)
    exactKeys(item, [
      'characterKey', 'name', 'role', 'identity', 'visualAnchor', 'requirementArtifactKeys',
      'palette', 'hardConstraints',
    ], `visualBible.characterAnchors[${index}]`)
    const characterKey = key(item.characterKey, `visualBible.characterAnchors[${index}].characterKey`)
    const character = castByKey.get(characterKey)
    if (!character || item.name !== character.name || item.role !== character.role
      || item.identity !== character.publicIdentity || item.visualAnchor !== character.visualAnchor) {
      fail(((sfDetailP016)=>new SfProjectCopyText("/source_94abbd683fa35496d08a4bbd",`visualBible 角色锚点未逐字绑定角色圣经:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(characterKey)))
    }
    const anchorPalette = textArray(item.palette, `visualBible.characterAnchors[${index}].palette`, 3, 8)
    if (anchorPalette.some(color => !/^#[0-9a-fA-F]{6}$/.test(color))) fail(new SfProjectCopyText("/source_3142c5a35526388212fd3f05",'visualBible 角色色板无效'))
    return {
      characterKey, name: character.name, role: character.role,
      identity: character.publicIdentity, visualAnchor: character.visualAnchor,
      requirementArtifactKeys: keyArray(
        item.requirementArtifactKeys,
        `visualBible.characterAnchors[${index}].requirementArtifactKeys`,
        0,
        input.expectedAssetKeys.length,
      ),
      palette: anchorPalette,
      hardConstraints: textArray(
        item.hardConstraints,
        `visualBible.characterAnchors[${index}].hardConstraints`,
        3,
        30,
      ),
    }
  })
  if (new Set(characterAnchors.map(item => item.characterKey)).size !== input.cast.characters.length) {
    fail(new SfProjectCopyText("/source_77af878dfe2831ca37df3d0a",'visualBible 未不重不漏覆盖角色圣经'))
  }
  const assetRequirements = array(
    row.assetRequirements, 'visualBible.assetRequirements',
    input.expectedAssetKeys.length, input.expectedAssetKeys.length,
  ).map((value, index) => {
    const item = record(value, `visualBible.assetRequirements[${index}]`)
    exactKeys(item, ['artifactKey', 'mediaKind', 'sceneTag', 'beatKey'], `visualBible.assetRequirements[${index}]`)
    return {
      artifactKey: key(item.artifactKey, `visualBible.assetRequirements[${index}].artifactKey`),
      mediaKind: enumValue(
        item.mediaKind,
        ['background', 'character-pose', 'character-expression', 'cg', 'ui'],
        `visualBible.assetRequirements[${index}].mediaKind`,
      ),
      sceneTag: key(item.sceneTag, `visualBible.assetRequirements[${index}].sceneTag`),
      beatKey: key(item.beatKey, `visualBible.assetRequirements[${index}].beatKey`),
    }
  })
  const actualAssetKeys = assetRequirements.map(item => item.artifactKey).sort()
  const expectedAssetKeys = [...input.expectedAssetKeys].sort()
  if (actualAssetKeys.some((value, index) => value !== expectedAssetKeys[index])) {
    fail(new SfProjectCopyText("/source_eb1a31859fa8aa864375070b",'visualBible 素材需求未精确绑定当前 Plan'))
  }
  const assetKeySet = new Set(expectedAssetKeys)
  if (characterAnchors.some(anchor => anchor.requirementArtifactKeys.some(value => !assetKeySet.has(value)))) {
    fail(new SfProjectCopyText("/source_2ce2ad9b65a9b3adfab172b7",'visualBible 角色锚点引用未知素材'))
  }
  return {
    schema: 'storyforge.text-adventure-visual-bible-artifact', version: 1,
    style: text(row.style, 'visualBible.style', 2_000), palette,
    compositionRules: textArray(row.compositionRules, 'visualBible.compositionRules', 2, 20),
    continuityRules: textArray(row.continuityRules, 'visualBible.continuityRules', 3, 30),
    characterAnchors, assetRequirements,
  }
}

export interface TextAdventureMediaAnchorDecisionArtifactV1 {
  schema: 'storyforge.text-adventure-media-anchor-decision-artifact'
  version: 1
  visualBibleHash: string
  decision: 'not-required-noncommercial' | 'confirm-character-anchors'
  confirmedCharacterKeys: string[]
  authorCommandId: string | null
  authorNote: string | null
}

export function parseTextAdventureMediaAnchorDecisionArtifactV1(input: {
  value: unknown
  visualBible: TextAdventureVisualBibleArtifactV1
  visualBibleHash: string
  confirmationRequired: boolean
}): TextAdventureMediaAnchorDecisionArtifactV1 {
  const row = record(input.value, 'mediaAnchorDecision')
  exactKeys(row, [
    'schema', 'version', 'visualBibleHash', 'decision', 'confirmedCharacterKeys',
    'authorCommandId', 'authorNote',
  ], 'mediaAnchorDecision')
  if (row.schema !== 'storyforge.text-adventure-media-anchor-decision-artifact' || row.version !== 1
    || row.visualBibleHash !== input.visualBibleHash) fail(new SfProjectCopyText("/source_56c6d1998dd251fd8abfcf58",'mediaAnchorDecision schema/version/hash 无效'))
  const decision = enumValue(
    row.decision,
    ['not-required-noncommercial', 'confirm-character-anchors'],
    'mediaAnchorDecision.decision',
  )
  const confirmedCharacterKeys = keyArray(
    row.confirmedCharacterKeys,
    'mediaAnchorDecision.confirmedCharacterKeys',
    0,
    input.visualBible.characterAnchors.length,
  )
  const expectedKeys = input.visualBible.characterAnchors.map(anchor => anchor.characterKey).sort()
  if (input.confirmationRequired) {
    if (decision !== 'confirm-character-anchors'
      || confirmedCharacterKeys.length !== expectedKeys.length
      || confirmedCharacterKeys.slice().sort().some((value, index) => value !== expectedKeys[index])
      || typeof row.authorCommandId !== 'string' || !row.authorCommandId.trim()
      || typeof row.authorNote !== 'string' || !row.authorNote.trim()) {
      fail(new SfProjectCopyText("/source_c5d4cfec65a18c27fc8ad7b7",'mediaAnchorDecision 缺少完整作者确认'))
    }
  } else if (decision !== 'not-required-noncommercial' || confirmedCharacterKeys.length > 0
    || row.authorCommandId !== null || row.authorNote !== null) {
    fail(new SfProjectCopyText("/source_3ec042d73ff4c8e7f72729d9",'mediaAnchorDecision 非商业自动回执无效'))
  }
  return {
    schema: 'storyforge.text-adventure-media-anchor-decision-artifact', version: 1,
    visualBibleHash: row.visualBibleHash as string, decision, confirmedCharacterKeys,
    authorCommandId: row.authorCommandId as string | null,
    authorNote: row.authorNote as string | null,
  }
}

export interface TextAdventureNarrativeArcPlanArtifactV1 {
  schema: 'storyforge.text-adventure-narrative-arc-plan-artifact'
  version: 1
  acts: Array<{
    key: string
    title: string
    targetMinutes: number
    goal: string
    irreversibleTurn: string
    sceneCards: Array<{
      key: string
      title: string
      locationOrdinal: number
      purpose: string
      conflict: string
      entryState: string
      exitState: string
      castKeys: string[]
      setupKeys: string[]
      payoffKeys: string[]
    }>
  }>
  decisions: Array<{
    key: string
    sceneKey: string
    prompt: string
    options: Array<{
      key: string
      label: string
      cost: string
      persistentEffectKey: string
      echoSceneKeys: string[]
      /** Optional for immutable legacy artifacts; when present covers every echo scene. */
      echoTextByScene?: Record<string, string>
    }>
  }>
  endings: Array<{ endingKey: string; sceneKey: string }>
}

export function parseTextAdventureNarrativeArcPlanArtifactV1(input: {
  value: unknown
  brief: ProductProductionBriefV3
  cast: TextAdventureCastBibleArtifactV1
  storyBible: TextAdventureStoryBibleArtifactV1
  locationTitles?: readonly string[]
}): TextAdventureNarrativeArcPlanArtifactV1 {
  if (!input.brief.textAdventure) fail(new SfProjectCopyText("/source_fd5718cc278a11cc54308118",'叙事弧缺少文字冒险 Brief'))
  const row = record(input.value, 'arcPlan')
  exactKeys(row, ['schema', 'version', 'acts', 'decisions', 'endings'], 'arcPlan')
  if (row.schema !== 'storyforge.text-adventure-narrative-arc-plan-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_718557648f611c7be3b6ec0c",'arcPlan schema/version 无效'))
  }
  const castKeys = new Set(input.cast.characters.map(item => item.key))
  const setupKeys = new Set(input.storyBible.setupPayoffs.map(item => item.key))
  const skeleton = textAdventureNarrativeSkeletonV1(input.brief)
  // Older frozen Plans did not hand the architecture artifact to every
  // downstream consumer. Those consumers may re-parse an already accepted
  // arc without the catalog, so retain the schema ceiling here; the producing
  // task and all current Plans pass locationTitles and enforce the exact map.
  const locationCount = input.locationTitles?.length ?? 48
  const locationPlan = planTextAdventureNarrativeLocationsV1(skeleton.sceneKeys.length, locationCount)
  const acts = array(row.acts, 'acts', 3, 3).map((value, actIndex) => {
    const item = record(value, `acts[${actIndex}]`)
    exactKeys(item, ['key', 'title', 'targetMinutes', 'goal', 'irreversibleTurn', 'sceneCards'], `acts[${actIndex}]`)
    const expectedSceneKeys = textAdventureActSceneKeysV1(input.brief, actIndex)
    const sceneCards = array(
      item.sceneCards,
      `acts[${actIndex}].sceneCards`,
      expectedSceneKeys.length,
      expectedSceneKeys.length,
    ).map((value, sceneIndex) => {
      const scene = record(value, `acts[${actIndex}].sceneCards[${sceneIndex}]`)
      exactKeys(scene, [
        'key', 'title', 'locationOrdinal', 'purpose', 'conflict', 'entryState', 'exitState',
        'castKeys', 'setupKeys', 'payoffKeys',
      ], `acts[${actIndex}].sceneCards[${sceneIndex}]`)
      const parsedCastKeys = keyArray(scene.castKeys, `sceneCards[${sceneIndex}].castKeys`, 0, 20)
      const parsedSetupKeys = keyArray(scene.setupKeys, `sceneCards[${sceneIndex}].setupKeys`, 0, 20)
      const parsedPayoffKeys = keyArray(scene.payoffKeys, `sceneCards[${sceneIndex}].payoffKeys`, 0, 20)
      const unknownCastKeys = parsedCastKeys.filter(value => !castKeys.has(value))
      if (unknownCastKeys.length > 0) {
        fail(((sfDetailP017,sfDetailP14)=>new SfProjectCopyText("/source_8cf68a3dcc28124b3fd5cd4a",`sceneCards[${sfDetailP017}] 引用未知角色:${sfDetailP14}`,{p0:sfDetailP017,p1:sfDetailP14}))(sfCopyParameter(sceneIndex),sfCopyParameter(unknownCastKeys.join(','))))
      }
      const unknownSetupPayoffKeys = [...parsedSetupKeys, ...parsedPayoffKeys]
        .filter(value => !setupKeys.has(value))
      if (unknownSetupPayoffKeys.length > 0) {
        fail(((sfDetailP018,sfDetailP15)=>new SfProjectCopyText("/source_b8d6cc28da5cb1f2b7b25ec0",`sceneCards[${sfDetailP018}] 引用未知铺垫回收:${sfDetailP15}`,{p0:sfDetailP018,p1:sfDetailP15}))(sfCopyParameter(sceneIndex),sfCopyParameter(unknownSetupPayoffKeys.join(','))))
      }
      const sceneKey = key(scene.key, `sceneCards[${sceneIndex}].key`)
      if (sceneKey !== expectedSceneKeys[sceneIndex]) {
        fail(((sfDetailP019,sfDetailP16,sfDetailP22)=>new SfProjectCopyText("/source_60ebd998ac4df98b3aa37c1a",`acts[${sfDetailP019}].sceneCards[${sfDetailP16}].key 必须为 ${sfDetailP22}`,{p0:sfDetailP019,p1:sfDetailP16,p2:sfDetailP22}))(sfCopyParameter(actIndex),sfCopyParameter(sceneIndex),sfCopyParameter(expectedSceneKeys[sceneIndex])))
      }
      const parsedLocationOrdinal = integer(
        scene.locationOrdinal,
        `sceneCards[${sceneIndex}].locationOrdinal`,
        1,
        locationCount,
      )
      if (input.locationTitles) {
        const globalSceneIndex = skeleton.sceneKeys.indexOf(sceneKey)
        const expectedLocationOrdinal = locationPlan[globalSceneIndex].locationOrdinal
        if (parsedLocationOrdinal !== expectedLocationOrdinal) {
          fail(
            ((sfDetailP020,sfDetailP17)=>new SfProjectCopyText("/source_0e7b80e9b47e34c92745edd6",`sceneCards[${sfDetailP020}].locationOrdinal 必须为冻结映射 ${sfDetailP17}`,{p0:sfDetailP020,p1:sfDetailP17}))(sfCopyParameter(sceneIndex),sfCopyParameter(expectedLocationOrdinal)),
          )
        }
      }
      const parsedTitle = text(scene.title, `sceneCards[${sceneIndex}].title`, 300)
      if (input.locationTitles) {
        const assignedLocationTitle = input.locationTitles[parsedLocationOrdinal - 1]
        if (assignedLocationTitle && !parsedTitle.includes(assignedLocationTitle)) {
          fail(((sfDetailP021,sfDetailP18)=>new SfProjectCopyText("/source_4b4d1a13361780ae4cd61dcc",`sceneCards[${sfDetailP021}].title 必须包含冻结地点 ${sfDetailP18}`,{p0:sfDetailP021,p1:sfDetailP18}))(sfCopyParameter(sceneIndex),sfCopyParameter(assignedLocationTitle)))
        }
      }
      return {
        key: sceneKey,
        title: parsedTitle,
        locationOrdinal: parsedLocationOrdinal,
        purpose: text(scene.purpose, `sceneCards[${sceneIndex}].purpose`, 2_000),
        conflict: text(scene.conflict, `sceneCards[${sceneIndex}].conflict`, 2_000),
        entryState: text(scene.entryState, `sceneCards[${sceneIndex}].entryState`, 2_000),
        exitState: text(scene.exitState, `sceneCards[${sceneIndex}].exitState`, 2_000),
        castKeys: parsedCastKeys, setupKeys: parsedSetupKeys, payoffKeys: parsedPayoffKeys,
      }
    })
    const actKey = key(item.key, `acts[${actIndex}].key`)
    if (actKey !== `act.${actIndex + 1}`) fail(((sfDetailP022,sfDetailP19)=>new SfProjectCopyText("/source_01a61b2f73cc9362a2e23b75",`acts[${sfDetailP022}].key 必须为 act.${sfDetailP19}`,{p0:sfDetailP022,p1:sfDetailP19}))(sfCopyParameter(actIndex),sfCopyParameter(actIndex + 1)))
    return {
      key: actKey,
      title: text(item.title, `acts[${actIndex}].title`, 300),
      targetMinutes: integer(item.targetMinutes, `acts[${actIndex}].targetMinutes`, 1, 120),
      goal: text(item.goal, `acts[${actIndex}].goal`, 2_000),
      irreversibleTurn: text(item.irreversibleTurn, `acts[${actIndex}].irreversibleTurn`, 2_000),
      sceneCards,
    }
  })
  const sceneKeys = new Set(acts.flatMap(act => act.sceneCards.map(scene => scene.key)))
  if (sceneKeys.size !== acts.reduce((sum, act) => sum + act.sceneCards.length, 0)) fail(new SfProjectCopyText("/source_eeafbdcf17c845e153457f50",'scene key 重复'))
  if (sceneKeys.size !== skeleton.sceneKeys.length) fail(new SfProjectCopyText("/source_1c32c061e5e293639616d1a0",'叙事弧场景卡没有精确覆盖 Brief 目标'))
  const totalMinutes = acts.reduce((sum, act) => sum + act.targetMinutes, 0)
  if (Math.abs(totalMinutes - input.brief.scale.targetPlayMinutes) > Math.max(5, input.brief.scale.targetPlayMinutes * 0.15)) {
    fail(new SfProjectCopyText("/source_7b4fbdeff1ebe67d719e00a3",'叙事弧各幕目标分钟与 Brief 不闭合'))
  }
  const decisionSceneKeys = skeleton.statefulDecisionSceneKeys
  const decisions = array(
    row.decisions,
    'decisions',
    decisionSceneKeys.length,
    decisionSceneKeys.length,
  ).map((value, index) => {
    const item = record(value, `decisions[${index}]`)
    exactKeys(item, ['key', 'sceneKey', 'prompt', 'options'], `decisions[${index}]`)
    const sceneKey = key(item.sceneKey, `decisions[${index}].sceneKey`)
    if (sceneKey !== decisionSceneKeys[index]) {
      fail(((sfDetailP023,sfDetailP110)=>new SfProjectCopyText("/source_04350315644bc1cb623c9bf2",`decisions[${sfDetailP023}].sceneKey 必须为 ${sfDetailP110}`,{p0:sfDetailP023,p1:sfDetailP110}))(sfCopyParameter(index),sfCopyParameter(decisionSceneKeys[index])))
    }
    const options = array(item.options, `decisions[${index}].options`, 2, 2).map((value, optionIndex) => {
      const option = record(value, `decisions[${index}].options[${optionIndex}]`)
      exactKeys(option, ['key', 'label', 'cost', 'persistentEffectKey', 'echoSceneKeys',
        ...(option.echoTextByScene === undefined ? [] : ['echoTextByScene'])], `decisions[${index}].options[${optionIndex}]`)
      const echoSceneKeys = keyArray(option.echoSceneKeys, `decisions[${index}].options[${optionIndex}].echoSceneKeys`, 2, 20)
      if (echoSceneKeys.some(value => !sceneKeys.has(value))) fail(((sfDetailP024)=>new SfProjectCopyText("/source_77bca55df43094eefffa57e5",`decisions[${sfDetailP024}] 回响场景不存在`,{p0:sfDetailP024}))(sfCopyParameter(index)))
      const decisionSceneIndex = skeleton.sceneKeys.indexOf(sceneKey)
      if (echoSceneKeys.some(value => skeleton.sceneKeys.indexOf(value) <= decisionSceneIndex)) {
        fail(((sfDetailP025)=>new SfProjectCopyText("/source_4dd69edd2e53dd2aec256b23",`decisions[${sfDetailP025}] 回响必须位于决定场景之后`,{p0:sfDetailP025}))(sfCopyParameter(index)))
      }
      const echoTextByScene = option.echoTextByScene === undefined ? undefined
        : record(option.echoTextByScene, `decisions[${index}].options[${optionIndex}].echoTextByScene`)
      if (echoTextByScene && (Object.keys(echoTextByScene).length !== echoSceneKeys.length
        || Object.keys(echoTextByScene).some(key => !echoSceneKeys.includes(key)))) {
        fail(((sfDetailP026)=>new SfProjectCopyText("/source_d7a3134e110b18cc62f97745",`decisions[${sfDetailP026}] 回响正文必须精确覆盖 echoSceneKeys`,{p0:sfDetailP026}))(sfCopyParameter(index)))
      }
      return {
        key: key(option.key, `decisions[${index}].options[${optionIndex}].key`),
        label: text(option.label, `decisions[${index}].options[${optionIndex}].label`, 120),
        cost: text(option.cost, `decisions[${index}].options[${optionIndex}].cost`, 1_000),
        persistentEffectKey: key(option.persistentEffectKey, `decisions[${index}].options[${optionIndex}].persistentEffectKey`),
        echoSceneKeys,
        ...(echoTextByScene ? { echoTextByScene: Object.fromEntries(echoSceneKeys.map(sceneKey => [
          sceneKey, text(echoTextByScene[sceneKey], `echoTextByScene.${sceneKey}`, 600),
        ])) } : {}),
      }
    })
    if (new Set(options.map(option => option.key)).size !== options.length
      || new Set(options.map(option => option.persistentEffectKey)).size !== options.length) {
      fail(((sfDetailP027)=>new SfProjectCopyText("/source_a77b3069c505e8b4f39ddcfb",`decisions[${sfDetailP027}] 选项 key/effect 重复`,{p0:sfDetailP027}))(sfCopyParameter(index)))
    }
    return {
      key: key(item.key, `decisions[${index}].key`), sceneKey,
      prompt: text(item.prompt, `decisions[${index}].prompt`, 1_000), options,
    }
  })
  const storyEndingKeys = new Set(input.storyBible.endings.map(item => item.key))
  const endings = array(row.endings, 'endings', skeleton.endingKeys.length, skeleton.endingKeys.length).map((value, index) => {
    const item = record(value, `endings[${index}]`)
    exactKeys(item, ['endingKey', 'sceneKey'], `endings[${index}]`)
    const endingKey = key(item.endingKey, `endings[${index}].endingKey`)
    const sceneKey = key(item.sceneKey, `endings[${index}].sceneKey`)
    if (endingKey !== skeleton.endingKeys[index] || !storyEndingKeys.has(endingKey)) {
      fail(((sfDetailP028,sfDetailP111)=>new SfProjectCopyText("/source_b271bc9868effe6ebdcda67b",`endings[${sfDetailP028}] 必须复用冻结结局 ${sfDetailP111}`,{p0:sfDetailP028,p1:sfDetailP111}))(sfCopyParameter(index),sfCopyParameter(skeleton.endingKeys[index])))
    }
    if (sceneKey !== skeleton.sceneKeys[skeleton.sceneKeys.length - 1]) {
      fail(((sfDetailP029)=>new SfProjectCopyText("/source_6a6d44ae979660f83776706b",`endings[${sfDetailP029}] 必须从终幕最后场景汇出`,{p0:sfDetailP029}))(sfCopyParameter(index)))
    }
    return { endingKey, sceneKey }
  })
  if (new Set(acts.map(item => item.key)).size !== acts.length
    || new Set(decisions.map(item => item.key)).size !== decisions.length
    || new Set(endings.map(item => item.endingKey)).size !== endings.length) fail(new SfProjectCopyText("/source_c1de038ed56f8be11b0cb5a9",'叙事弧稳定 key 重复'))
  return {
    schema: 'storyforge.text-adventure-narrative-arc-plan-artifact', version: 1,
    acts, decisions, endings,
  }
}

export interface TextAdventureEndingRoutePlanArtifactV1 {
  schema: 'storyforge.text-adventure-ending-route-plan-artifact'
  version: 1
  routes: Array<{
    endingKey: string
    requiredEffectKeys: string[]
    rationale: string
  }>
}

/**
 * Freezes a semantic, executable partition from prior decisions to endings.
 * Every possible combination of the referenced binary decisions must match
 * exactly one ending; this prevents both a dead final menu and a late choice
 * that silently discards the player's earlier route.
 */
export function parseTextAdventureEndingRoutePlanArtifactV1(input: {
  value: unknown
  arcPlan: TextAdventureNarrativeArcPlanArtifactV1
  storyBible: TextAdventureStoryBibleArtifactV1
}): TextAdventureEndingRoutePlanArtifactV1 {
  const row = record(input.value, 'endingRoutePlan')
  exactKeys(row, ['schema', 'version', 'routes'], 'endingRoutePlan')
  if (row.schema !== 'storyforge.text-adventure-ending-route-plan-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_37b846fbd6c5ad38dc1826e6",'endingRoutePlan schema/version 无效'))
  }
  const endings = input.storyBible.endings
  const effectOwner = new Map<string, string>()
  const optionsByDecision = new Map<string, string[]>()
  input.arcPlan.decisions.forEach(decision => {
    const effects = decision.options.map(option => option.persistentEffectKey)
    optionsByDecision.set(decision.key, effects)
    effects.forEach(effectKey => effectOwner.set(effectKey, decision.key))
  })
  const routes = array(row.routes, 'endingRoutePlan.routes', endings.length, endings.length)
    .map((value, index) => {
      const route = record(value, `endingRoutePlan.routes[${index}]`)
      exactKeys(route, ['endingKey', 'requiredEffectKeys', 'rationale'], `endingRoutePlan.routes[${index}]`)
      const endingKey = key(route.endingKey, `endingRoutePlan.routes[${index}].endingKey`)
      if (endingKey !== endings[index].key) {
        fail(((sfDetailP030,sfDetailP112)=>new SfProjectCopyText("/source_83a1d1a68bee01792862bf39",`endingRoutePlan.routes[${sfDetailP030}].endingKey 必须为 ${sfDetailP112}`,{p0:sfDetailP030,p1:sfDetailP112}))(sfCopyParameter(index),sfCopyParameter(endings[index].key)))
      }
      const requiredEffectKeys = keyArray(
        route.requiredEffectKeys,
        `endingRoutePlan.routes[${index}].requiredEffectKeys`,
        1,
        Math.min(12, input.arcPlan.decisions.length),
      )
      const unknownEffects = requiredEffectKeys.filter(effectKey => !effectOwner.has(effectKey))
      if (unknownEffects.length > 0) fail(((sfDetailP031)=>new SfProjectCopyText("/source_b930e6fe5b975beddcbe42a3",`结局路线引用未知决定效果:${sfDetailP031}`,{p0:sfDetailP031}))(sfCopyParameter(unknownEffects.join(','))))
      const ownerKeys = requiredEffectKeys.map(effectKey => effectOwner.get(effectKey)!)
      if (new Set(ownerKeys).size !== ownerKeys.length) {
        fail(((sfDetailP032)=>new SfProjectCopyText("/source_85f33f6b0edb027562770120",`结局路线 ${sfDetailP032} 同时要求同一决定的互斥选项`,{p0:sfDetailP032}))(sfCopyParameter(endingKey)))
      }
      return {
        endingKey,
        requiredEffectKeys,
        rationale: text(route.rationale, `endingRoutePlan.routes[${index}].rationale`, 2_000),
      }
    })
  const signatures = routes.map(route => [...route.requiredEffectKeys].sort().join('|'))
  if (new Set(signatures).size !== signatures.length) fail(new SfProjectCopyText("/source_cfe6e91d755eebee1a4e654b",'不同结局不能复用相同决定条件'))
  const referencedDecisionKeys = [...new Set(routes.flatMap(route => (
    route.requiredEffectKeys.map(effectKey => effectOwner.get(effectKey)!)
  )))]
  if (referencedDecisionKeys.length > 12) fail(new SfProjectCopyText("/source_bef0913e490d90be37780fba",'结局路线引用决定过多，无法有界验证'))
  const selected = new Set<string>()
  const routeMatchCounts = new Map(routes.map(route => [route.endingKey, 0]))
  const verifyCombination = (decisionIndex: number): void => {
    if (decisionIndex < referencedDecisionKeys.length) {
      const decisionKey = referencedDecisionKeys[decisionIndex]
      for (const effectKey of optionsByDecision.get(decisionKey) ?? []) {
        selected.add(effectKey)
        verifyCombination(decisionIndex + 1)
        selected.delete(effectKey)
      }
      return
    }
    const matches = routes.filter(route => route.requiredEffectKeys.every(effectKey => selected.has(effectKey)))
    if (matches.length !== 1) {
      fail(((sfDetailP033,sfDetailP113)=>new SfProjectCopyText("/source_baf9460d1a0005dcb3e33fb4",`结局路线没有形成互斥且完备的状态分区:选择=${sfDetailP033} 匹配=${sfDetailP113}`,{p0:sfDetailP033,p1:sfDetailP113}))(sfCopyParameter([...selected].join(',')),sfCopyParameter(matches.map(route => route.endingKey).join(',') || 'none')))
    }
    routeMatchCounts.set(matches[0].endingKey, (routeMatchCounts.get(matches[0].endingKey) ?? 0) + 1)
  }
  verifyCombination(0)
  const unreachable = routes.filter(route => (routeMatchCounts.get(route.endingKey) ?? 0) < 1)
  if (unreachable.length > 0) fail(((sfDetailP034)=>new SfProjectCopyText("/source_92bbbebb71aed89e963bfc95",`结局路线不可达:${sfDetailP034}`,{p0:sfDetailP034}))(sfCopyParameter(unreachable.map(route => route.endingKey).join(','))))
  return {
    schema: 'storyforge.text-adventure-ending-route-plan-artifact',
    version: 1,
    routes,
  }
}

export interface TextAdventureNarrativeArcScenesArtifactV1 {
  schema: 'storyforge.text-adventure-narrative-arc-scenes-artifact'
  version: 1
  acts: TextAdventureNarrativeArcPlanArtifactV1['acts']
  endings: TextAdventureNarrativeArcPlanArtifactV1['endings']
}

export interface TextAdventureNarrativeDecisionPlanArtifactV1 {
  schema: 'storyforge.text-adventure-narrative-decision-plan-artifact'
  version: 1
  decisions: TextAdventureNarrativeArcPlanArtifactV1['decisions']
}

function placeholderNarrativeDecisionsV1(brief: ProductProductionBriefV3) {
  const skeleton = textAdventureNarrativeSkeletonV1(brief)
  return skeleton.statefulDecisionSceneKeys.map((sceneKey, index) => {
    const decisionSceneIndex = skeleton.sceneKeys.indexOf(sceneKey)
    const echoes = skeleton.sceneKeys.slice(decisionSceneIndex + 1, decisionSceneIndex + 3)
    return {
      key: `decision.placeholder.${index + 1}`,
      sceneKey,
      prompt: '占位决定，仅用于分段工件协议校验。',
      options: [0, 1].map(optionIndex => ({
        key: `option.placeholder.${index + 1}.${optionIndex + 1}`,
        label: optionIndex === 0 ? '采取第一种行动' : '采取第二种行动',
        cost: optionIndex === 0 ? '承担第一种代价' : '承担第二种代价',
        persistentEffectKey: `flag.placeholder.${index + 1}.${optionIndex + 1}`,
        echoSceneKeys: echoes,
      })),
    }
  })
}

function placeholderNarrativeActsV1(input: {
  brief: ProductProductionBriefV3
  cast: TextAdventureCastBibleArtifactV1
  locationTitles?: readonly string[]
}) {
  const skeleton = textAdventureNarrativeSkeletonV1(input.brief)
  const locationCount = input.locationTitles?.length
    ?? input.brief.textAdventure!.narrative.targetLocationCount
  const locationPlan = planTextAdventureNarrativeLocationsV1(skeleton.sceneKeys.length, locationCount)
  const baseMinutes = Math.floor(input.brief.scale.targetPlayMinutes / 3)
  const playerKey = input.cast.characters.find(character => character.role === 'player')?.key
    ?? input.cast.characters[0].key
  return [0, 1, 2].map(actIndex => ({
    key: `act.${actIndex + 1}`,
    title: `第${actIndex + 1}幕占位`,
    targetMinutes: actIndex === 2
      ? input.brief.scale.targetPlayMinutes - baseMinutes * 2
      : baseMinutes,
    goal: '占位目标，仅用于分段工件协议校验。',
    irreversibleTurn: '占位转折，仅用于分段工件协议校验。',
    sceneCards: textAdventureActSceneKeysV1(input.brief, actIndex).map(sceneKey => {
      const sceneIndex = skeleton.sceneKeys.indexOf(sceneKey)
      const locationOrdinal = locationPlan[sceneIndex].locationOrdinal
      const locationTitle = input.locationTitles?.[locationOrdinal - 1]
      return {
        key: sceneKey,
        title: locationTitle ? `${locationTitle} · 占位` : `${sceneKey} 占位`,
        locationOrdinal,
        purpose: '占位目的。',
        conflict: '占位冲突。',
        entryState: '占位进入状态。',
        exitState: '占位退出状态。',
        castKeys: [playerKey],
        setupKeys: [],
        payoffKeys: [],
      }
    }),
  }))
}

export function parseTextAdventureNarrativeArcScenesArtifactV1(input: {
  value: unknown
  brief: ProductProductionBriefV3
  cast: TextAdventureCastBibleArtifactV1
  storyBible: TextAdventureStoryBibleArtifactV1
  locationTitles?: readonly string[]
}): TextAdventureNarrativeArcScenesArtifactV1 {
  const row = record(input.value, 'arcScenes')
  exactKeys(row, ['schema', 'version', 'acts', 'endings'], 'arcScenes')
  if (row.schema !== 'storyforge.text-adventure-narrative-arc-scenes-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_d78b41fd3c7d9cf41697bece",'arcScenes schema/version 无效'))
  }
  const parsed = parseTextAdventureNarrativeArcPlanArtifactV1({
    value: {
      schema: 'storyforge.text-adventure-narrative-arc-plan-artifact',
      version: 1,
      acts: row.acts,
      decisions: placeholderNarrativeDecisionsV1(input.brief),
      endings: row.endings,
    },
    brief: input.brief,
    cast: input.cast,
    storyBible: input.storyBible,
    locationTitles: input.locationTitles,
  })
  return {
    schema: 'storyforge.text-adventure-narrative-arc-scenes-artifact',
    version: 1,
    acts: parsed.acts,
    endings: parsed.endings,
  }
}

export function parseTextAdventureNarrativeDecisionPlanArtifactV1(input: {
  value: unknown
  brief: ProductProductionBriefV3
  cast: TextAdventureCastBibleArtifactV1
  storyBible: TextAdventureStoryBibleArtifactV1
  locationTitles?: readonly string[]
}): TextAdventureNarrativeDecisionPlanArtifactV1 {
  const row = record(input.value, 'decisionPlan')
  exactKeys(row, ['schema', 'version', 'decisions'], 'decisionPlan')
  if (row.schema !== 'storyforge.text-adventure-narrative-decision-plan-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_f4606664276ee54b58bdb394",'decisionPlan schema/version 无效'))
  }
  const skeleton = textAdventureNarrativeSkeletonV1(input.brief)
  const parsed = parseTextAdventureNarrativeArcPlanArtifactV1({
    value: {
      schema: 'storyforge.text-adventure-narrative-arc-plan-artifact',
      version: 1,
      acts: placeholderNarrativeActsV1(input),
      decisions: row.decisions,
      endings: skeleton.endingKeys.map(endingKey => ({
        endingKey,
        sceneKey: skeleton.sceneKeys[skeleton.sceneKeys.length - 1],
      })),
    },
    brief: input.brief,
    cast: input.cast,
    storyBible: input.storyBible,
    locationTitles: input.locationTitles,
  })
  return {
    schema: 'storyforge.text-adventure-narrative-decision-plan-artifact',
    version: 1,
    decisions: parsed.decisions,
  }
}

/** Project one model result using the same frozen upstream artifacts and task-specific checks. */
export function projectTextAdventureNarrativeDesignModelResultV1(input: {
  taskKey: 'content.narrative-arc-scenes' | 'content.narrative-decision-plan' | 'content.ending-route-plan'
  raw: unknown
  brief: ProductProductionBriefV3
  readArtifact: (key: 'content.story-bible' | 'content.cast-bible' | 'content.narrative-arc-plan') => unknown
  locationTitles: readonly string[]
}) {
  const { taskKey, raw, brief, readArtifact, locationTitles } = input
  const storyBible = parseTextAdventureStoryBibleArtifactV1(readArtifact('content.story-bible'), brief)
  const cast = parseTextAdventureCastBibleArtifactV1({
    value: readArtifact('content.cast-bible'),
    brief,
    allowedResourceKeys: brief.source.selection.resourceKeys,
  })
  if (taskKey === 'content.narrative-arc-scenes') {
    const arcScenes = parseTextAdventureNarrativeArcScenesArtifactV1({
      value: raw, brief, cast, storyBible, locationTitles,
    })
    return { payload: arcScenes, quality: {
      narrativeArcScenesVerified: true,
      sceneCardCount: arcScenes.acts.flatMap(act => act.sceneCards).length,
      endingCount: arcScenes.endings.length,
    } }
  }
  if (taskKey === 'content.narrative-decision-plan') {
    const decisionPlan = parseTextAdventureNarrativeDecisionPlanArtifactV1({
      value: raw, brief, cast, storyBible,
    })
    return { payload: decisionPlan, quality: {
      narrativeDecisionPlanVerified: true,
      meaningfulDecisionCount: decisionPlan.decisions.length,
    } }
  }
  const arcPlan = parseTextAdventureNarrativeArcPlanArtifactV1({
    value: readArtifact('content.narrative-arc-plan'),
    brief,
    cast,
    storyBible,
    locationTitles,
  })
  const endingRoutePlan = parseTextAdventureEndingRoutePlanArtifactV1({
    value: raw,
    arcPlan,
    storyBible,
  })
  return { payload: endingRoutePlan, quality: {
    endingRoutePlanVerified: true,
    routeCount: endingRoutePlan.routes.length,
    referencedEffectCount: new Set(
      endingRoutePlan.routes.flatMap(route => route.requiredEffectKeys),
    ).size,
  } }
}

export interface TextAdventureQuestPlanArtifactV1 {
  schema: 'storyforge.text-adventure-quest-plan-artifact'
  version: 1
  bundleKind: 'main' | 'side' | 'ambient'
  quests: Array<{
    key: string
    title: string
    description: string
    characterKeys: string[]
    stages: Array<{
      key: string
      title: string
      objectiveKeys: string[]
    }>
    objectives: Array<{
      key: string
      stageKey: string
      title: string
      narrativePurpose: string
      sceneKeys: string[]
      locationOrdinal: number
      alternatives: Array<{
        key: string
        actionKind: 'look' | 'move' | 'talk' | 'take' | 'give' | 'use' | 'inspect' | 'attempt' | 'rest' | 'quest-action'
        targetCharacterKey: string | null
        cost: string
        successConsequence: string
        failureForwardConsequence: string
        persistentEffectKeys: string[]
      }>
    }>
  }>
}

const TEXT_ADVENTURE_LOCATION_KIND_ALIASES_V1 = [
  '档案库', '观潮台', '灯塔', '酒馆', '祭坛', '渔村', '工坊', '观测站',
  '海井', '广场', '废墟', '遗址', '洞窟', '宫殿', '车站', '港口', '码头',
] as const

/**
 * Return player-visible aliases that point at a registered location other
 * than the objective's frozen location. Exact titles remain strongest, while
 * a small place-kind vocabulary catches natural shorthand such as
 * "档案库" for "议会档案库" and "灯塔顶端" for a different
 * registered lighthouse. An alias contained by the expected title is legal.
 */
export function textAdventureConflictingLocationAliasesV1(input: {
  text: string
  expectedLocation: string
  locationTitles: readonly string[]
}): string[] {
  // A portable document can name its origin without moving the objective.
  // Require an explicit reading/inspection verb and a document/mark noun;
  // any movement wording or a second unqualified occurrence still conflicts.
  const text = input.text
  const isPortableReference = (start: number, end: number): boolean => {
    const before = text.slice(Math.max(0, start - 24), start)
    const after = text.slice(end)
    return /(?:辨认|核对|阅读|查看|检查|比对|研究|解读|抄录)[^。！？；\n]*$/u.test(before)
      && !/(?:前往|抵达|进入|赶往|返回|回到|走向|去往|来到|赶到|走到|去|到)[^。！？；\n]*$/u.test(before)
      && /^(?:的)?(?:记号|徽记|印记|图纸|笔记|记录|航图)/u.test(after)
  }
  const portableTitleSpans = input.locationTitles.filter(Boolean).flatMap(title => {
    const spans: Array<{ start: number; end: number }> = []
    let offset = text.indexOf(title)
    while (offset >= 0) {
      if (isPortableReference(offset, offset + title.length)) {
        spans.push({ start: offset, end: offset + title.length })
      }
      offset = text.indexOf(title, offset + title.length)
    }
    return spans
  })
  const mentionsPlace = (alias: string): boolean => {
    let offset = text.indexOf(alias)
    while (offset >= 0) {
      const portableReference = portableTitleSpans.some(span => (
        offset >= span.start && offset + alias.length <= span.end
      )) || isPortableReference(offset, offset + alias.length)
      if (!portableReference) return true
      offset = text.indexOf(alias, offset + alias.length)
    }
    return false
  }
  const candidates = new Set<string>()
  for (const title of input.locationTitles) {
    if (!title || title === input.expectedLocation) continue
    if (mentionsPlace(title)) candidates.add(title)
    for (const alias of TEXT_ADVENTURE_LOCATION_KIND_ALIASES_V1) {
      if (!title.includes(alias)
        || input.expectedLocation.includes(alias)
        || !mentionsPlace(alias)) continue
      const qualifiedAlias = new RegExp(
        `${alias}(?:顶端|顶部|底部|内部|门口|入口|附近|地下|上层|深处)?`,
        'u',
      ).exec(input.text)?.[0]
      candidates.add(qualifiedAlias ?? alias)
    }
    // Registered multi-character suffixes are stable natural abbreviations.
    // Keep the floor at three CJK glyphs so character names or generic
    // one/two-character particles cannot be mistaken for places.
    const glyphs = Array.from(title)
    for (let length = glyphs.length - 1; length >= 3; length -= 1) {
      const suffix = glyphs.slice(glyphs.length - length).join('')
      if (!input.expectedLocation.includes(suffix) && mentionsPlace(suffix)) {
        candidates.add(suffix)
        break
      }
    }
  }
  return [...candidates].sort((left, right) => right.length - left.length || left.localeCompare(right))
}

export function parseTextAdventureQuestPlanArtifactV1(input: {
  value: unknown
  brief: ProductProductionBriefV3
  arcPlan: TextAdventureNarrativeArcPlanArtifactV1
  cast: TextAdventureCastBibleArtifactV1
  expectedKind: TextAdventureQuestPlanArtifactV1['bundleKind']
  expectedQuestCount: number
  locationCount?: number
  locationTitles?: readonly string[]
}): TextAdventureQuestPlanArtifactV1 {
  if (!input.brief.textAdventure) fail(new SfProjectCopyText("/source_af8ea8e19f800f4d1dacb4d6",'任务计划缺少文字冒险 Brief'))
  const row = record(input.value, `${input.expectedKind}QuestPlan`)
  exactKeys(row, ['schema', 'version', 'bundleKind', 'quests'], `${input.expectedKind}QuestPlan`)
  if (row.schema !== 'storyforge.text-adventure-quest-plan-artifact' || row.version !== 1
    || row.bundleKind !== input.expectedKind) fail(new SfProjectCopyText("/source_335bfca2a1039203160e3885",'任务计划 schema/version/kind 无效'))
  const minimumQuestCount = input.expectedKind === 'main' ? 1 : input.expectedQuestCount
  const sceneKeys = new Set(input.arcPlan.acts.flatMap(act => act.sceneCards.map(scene => scene.key)))
  const castKeys = new Set(input.cast.characters.map(character => character.key))
  const actionKinds = ['look', 'move', 'talk', 'take', 'give', 'use', 'inspect', 'attempt', 'rest', 'quest-action'] as const
  const quests = array(row.quests, 'quests', minimumQuestCount, 40).map((value, questIndex) => {
    const quest = record(value, `quests[${questIndex}]`)
    exactKeys(quest, ['key', 'title', 'description', 'characterKeys', 'stages', 'objectives'], `quests[${questIndex}]`)
    const characterKeys = keyArray(quest.characterKeys, `quests[${questIndex}].characterKeys`, 1, 20)
    if (characterKeys.some(value => !castKeys.has(value))) fail(((sfDetailP035)=>new SfProjectCopyText("/source_53ddb5e218c35e998a2bd9ef",`quests[${sfDetailP035}] 引用未知角色`,{p0:sfDetailP035}))(sfCopyParameter(questIndex)))
    const minimumStages = input.expectedKind === 'main' && input.brief.qualityProfile === 'commercial-candidate'
      ? Math.max(3, Math.ceil(input.brief.scale.targetPlayMinutes / 20))
      : input.expectedKind === 'side' && input.brief.qualityProfile === 'commercial-candidate' ? 2 : 1
    const stages = array(quest.stages, `quests[${questIndex}].stages`, minimumStages, 20).map((value, stageIndex) => {
      const stage = record(value, `quests[${questIndex}].stages[${stageIndex}]`)
      exactKeys(stage, ['key', 'title', 'objectiveKeys'], `quests[${questIndex}].stages[${stageIndex}]`)
      return {
        key: key(stage.key, `quests[${questIndex}].stages[${stageIndex}].key`),
        title: text(stage.title, `quests[${questIndex}].stages[${stageIndex}].title`, 300),
        objectiveKeys: keyArray(stage.objectiveKeys, `quests[${questIndex}].stages[${stageIndex}].objectiveKeys`, 1, 20),
      }
    })
    const minimumObjectives = input.expectedKind === 'main' && input.brief.qualityProfile === 'commercial-candidate'
      ? Math.max(8, Math.ceil(input.brief.scale.targetPlayMinutes / 7.5))
      : input.expectedKind === 'side' && input.brief.qualityProfile === 'commercial-candidate' ? 3 : 1
    const objectives = array(quest.objectives, `quests[${questIndex}].objectives`, minimumObjectives, 80)
      .map((value, objectiveIndex) => {
        const objective = record(value, `quests[${questIndex}].objectives[${objectiveIndex}]`)
        exactKeys(objective, [
          'key', 'stageKey', 'title', 'narrativePurpose', 'sceneKeys', 'locationOrdinal', 'alternatives',
        ], `quests[${questIndex}].objectives[${objectiveIndex}]`)
        const parsedSceneKeys = keyArray(objective.sceneKeys, `objectives[${objectiveIndex}].sceneKeys`, 1, 12)
        if (parsedSceneKeys.some(value => !sceneKeys.has(value))) fail(((sfDetailP036)=>new SfProjectCopyText("/source_6b988a058ae10dd061ae4c61",`objectives[${sfDetailP036}] 引用未知场景`,{p0:sfDetailP036}))(sfCopyParameter(objectiveIndex)))
        if (input.expectedKind === 'main' && parsedSceneKeys.length !== 1) {
          fail(((sfDetailP037)=>new SfProjectCopyText("/source_bd0e32c59e427a43f99f6f10",`objectives[${sfDetailP037}] 主线目标必须恰好绑定一个可结算场景`,{p0:sfDetailP037}))(sfCopyParameter(objectiveIndex)))
        }
        const locationOrdinal = integer(
          objective.locationOrdinal,
          `objectives[${objectiveIndex}].locationOrdinal`,
          1,
          input.locationTitles?.length
            ?? input.locationCount
            ?? input.brief.textAdventure!.narrative.targetLocationCount,
        )
        const sceneCards = input.arcPlan.acts.flatMap(act => act.sceneCards)
          .filter(scene => parsedSceneKeys.includes(scene.key))
        if (sceneCards.some(scene => scene.locationOrdinal !== locationOrdinal)) {
          fail(((sfDetailP038)=>new SfProjectCopyText("/source_6e23b659bd3ecf2f1cbca1e8",`objectives[${sfDetailP038}] 地点与引用场景不一致`,{p0:sfDetailP038}))(sfCopyParameter(objectiveIndex)))
        }
        // A wrong location is a narrative error, not a spelling alias to
        // rewrite. Preserve the candidate and let its owner revise it.
        // Purpose/consequences may refer to evidence from another location;
        // keyword matching cannot treat that reference as actual movement.
        const expectedLocation = input.locationTitles?.[locationOrdinal - 1]
        if (expectedLocation) for (const field of ['title'] as const) {
          if (typeof objective[field] === 'string' && textAdventureConflictingLocationAliasesV1({
            text: objective[field] as string, expectedLocation, locationTitles: input.locationTitles!,
          }).length > 0) fail(((sfDetailP039,sfDetailP114)=>new SfProjectCopyText("/source_e93e1a5fd876a773c2f4be98",`objectives[${sfDetailP039}].${sfDetailP114} 文案与冻结地点不一致`,{p0:sfDetailP039,p1:sfDetailP114}))(sfCopyParameter(objectiveIndex),sfCopyParameter(field)))
        }
        const alternatives = array(objective.alternatives, `objectives[${objectiveIndex}].alternatives`, 1, 5)
          .map((value, alternativeIndex) => {
            const alternative = record(value, `objectives[${objectiveIndex}].alternatives[${alternativeIndex}]`)
            exactKeys(alternative, [
              'key', 'actionKind', 'targetCharacterKey', 'cost', 'successConsequence', 'failureForwardConsequence',
              'persistentEffectKeys',
            ], `objectives[${objectiveIndex}].alternatives[${alternativeIndex}]`)
            const actionKind = enumValue(alternative.actionKind, actionKinds, `alternatives[${alternativeIndex}].actionKind`)
            const targetCharacterKey = nullableText(
              alternative.targetCharacterKey,
              `alternatives[${alternativeIndex}].targetCharacterKey`,
              200,
            )
            if (targetCharacterKey && (!STABLE_KEY.test(targetCharacterKey) || !characterKeys.includes(targetCharacterKey))) {
              fail(((sfDetailP040)=>new SfProjectCopyText("/source_3ffab28ae66afd92cacf3751",`alternatives[${sfDetailP040}].targetCharacterKey 未列入任务角色`,{p0:sfDetailP040}))(sfCopyParameter(alternativeIndex)))
            }
            const targetCharacter = input.cast.characters.find(character => character.key === targetCharacterKey)
            if (actionKind === 'talk' && (!targetCharacterKey || !targetCharacter || targetCharacter.role === 'player')) {
              fail(((sfDetailP041)=>new SfProjectCopyText("/source_743ccaac40a51be84c3e7818",`alternatives[${sfDetailP041}] talk 必须绑定非玩家角色`,{p0:sfDetailP041}))(sfCopyParameter(alternativeIndex)))
            }
            if (actionKind !== 'talk' && targetCharacterKey !== null) {
              fail(((sfDetailP042)=>new SfProjectCopyText("/source_412270d018dd5ffc215d212f",`alternatives[${sfDetailP042}] 非 talk 行动不得绑定角色`,{p0:sfDetailP042}))(sfCopyParameter(alternativeIndex)))
            }
            if (targetCharacterKey) {
              const availableInScene = parsedSceneKeys.some(sceneKey => input.arcPlan.acts.some(act => (
                act.sceneCards.some(scene => scene.key === sceneKey && scene.castKeys.includes(targetCharacterKey))
              )))
              if (!availableInScene) fail(((sfDetailP043)=>new SfProjectCopyText("/source_5a7ae3d320022d6c005dd755",`alternatives[${sfDetailP043}] talk 角色未出现在目标场景`,{p0:sfDetailP043}))(sfCopyParameter(alternativeIndex)))
            }
            return {
              key: key(alternative.key, `alternatives[${alternativeIndex}].key`),
              actionKind,
              targetCharacterKey,
              cost: text(alternative.cost, `alternatives[${alternativeIndex}].cost`, 1_000),
              successConsequence: text(alternative.successConsequence, `alternatives[${alternativeIndex}].successConsequence`, 2_000),
              failureForwardConsequence: text(alternative.failureForwardConsequence, `alternatives[${alternativeIndex}].failureForwardConsequence`, 2_000),
              persistentEffectKeys: keyArray(alternative.persistentEffectKeys, `alternatives[${alternativeIndex}].persistentEffectKeys`, 1, 12),
            }
          })
        if (new Set(alternatives.map(item => item.key)).size !== alternatives.length) fail(new SfProjectCopyText("/source_d918454dd3ad692ed558ecca",'alternative key 重复'))
        return {
          key: key(objective.key, `objectives[${objectiveIndex}].key`),
          stageKey: key(objective.stageKey, `objectives[${objectiveIndex}].stageKey`),
          title: text(objective.title, `objectives[${objectiveIndex}].title`, 300),
          narrativePurpose: text(objective.narrativePurpose, `objectives[${objectiveIndex}].narrativePurpose`, 2_000),
          sceneKeys: parsedSceneKeys,
          locationOrdinal,
          alternatives,
        }
      })
    const stageKeys = new Set(stages.map(stage => stage.key))
    const objectiveKeys = new Set(objectives.map(objective => objective.key))
    if (stageKeys.size !== stages.length || objectiveKeys.size !== objectives.length) fail(new SfProjectCopyText("/source_f22e4dae923a1d188f30954c",'stage/objective key 重复'))
    if (objectives.some(objective => !stageKeys.has(objective.stageKey))) fail(new SfProjectCopyText("/source_2582acf75ddc2bff5887d577",'objective 引用未知 stage'))
    const assignedObjectiveKeys = stages.flatMap(stage => stage.objectiveKeys)
    if (new Set(assignedObjectiveKeys).size !== assignedObjectiveKeys.length
      || assignedObjectiveKeys.some(value => !objectiveKeys.has(value))
      || assignedObjectiveKeys.length !== objectives.length) fail(new SfProjectCopyText("/source_8d69148c10eaf402eb6778ca",'stage.objectiveKeys 未精确覆盖 objectives'))
    for (const stage of stages) for (const objectiveKey of stage.objectiveKeys) {
      const objective = objectives.find(item => item.key === objectiveKey)!
      if (objective.stageKey !== stage.key) fail(((sfDetailP044)=>new SfProjectCopyText("/source_7de14a44d4c7dddf1d15cc50",`objective ${sfDetailP044} 的 stageKey 与阶段顺序不一致`,{p0:sfDetailP044}))(sfCopyParameter(objective.key)))
    }
    if (input.expectedKind === 'main') {
      const sceneOrder = new Map(input.arcPlan.acts.flatMap(act => act.sceneCards)
        .map((scene, index) => [scene.key, index] as const))
      const orderedObjectives = assignedObjectiveKeys.map(objectiveKey => (
        objectives.find(objective => objective.key === objectiveKey)!
      ))
      for (let index = 1; index < orderedObjectives.length; index += 1) {
        const previousOrder = sceneOrder.get(orderedObjectives[index - 1].sceneKeys[0])!
        const currentOrder = sceneOrder.get(orderedObjectives[index].sceneKeys[0])!
        if (currentOrder < previousOrder) fail(new SfProjectCopyText("/source_01361df406222e1851bfe821",'主线阶段/目标顺序不得逆穿已结束的叙事场景'))
      }
    }
    if (input.expectedKind === 'main' && input.brief.qualityProfile === 'commercial-candidate'
      && objectives.filter(objective => objective.alternatives.length >= 2).length < 2) {
      fail(new SfProjectCopyText("/source_74e28e562d23321a0ea137ad",'商业主线至少两个目标需要多种通用解法'))
    }
    if (input.expectedKind === 'main' && input.brief.qualityProfile === 'commercial-candidate') {
      const actionKinds = new Set(objectives.flatMap(objective => (
        objective.alternatives.map(alternative => alternative.actionKind)
      )))
      const missingActionKinds = ['talk', 'give', 'use'].filter(actionKind => !actionKinds.has(
        actionKind as TextAdventureQuestPlanArtifactV1['quests'][number]['objectives'][number]['alternatives'][number]['actionKind'],
      ))
      if (missingActionKinds.length) {
        fail(((sfDetailP045)=>new SfProjectCopyText("/source_f342d82d54cede5feeeecc82",`商业主线缺少正式交互行动:${sfDetailP045}`,{p0:sfDetailP045}))(sfCopyParameter(missingActionKinds.join(','))))
      }
    }
    return {
      key: key(quest.key, `quests[${questIndex}].key`),
      title: text(quest.title, `quests[${questIndex}].title`, 300),
      description: text(quest.description, `quests[${questIndex}].description`, 2_000),
      characterKeys, stages, objectives,
    }
  })
  if (input.expectedKind === 'main' && quests.length !== 1) fail(new SfProjectCopyText("/source_dfa0c9e83eb38319f555b8d2",'主线任务计划必须恰好一条主线'))
  if (new Set(quests.map(quest => quest.key)).size !== quests.length) fail(new SfProjectCopyText("/source_bcb12441b8e5121fd8b60a4e",'quest key 重复'))
  return {
    schema: 'storyforge.text-adventure-quest-plan-artifact', version: 1,
    bundleKind: input.expectedKind, quests,
  }
}

export interface TextAdventureQuestScriptArtifactV2 {
  schema: 'storyforge.text-adventure-quest-script-artifact'
  version: 2
  mainObjectiveScripts: Array<{
    objectiveKey: string
    sceneKey: string
    alternatives: Array<{
      alternativeKey: string
      resolution: {
        mode: 'automatic' | 'check'
        abilityKey: string | null
        difficulty: number | null
        costlySuccessFloor: number | null
      }
      timeCostMinutes: number
      successText: string
      costlySuccessText: string
      failureForwardText: string
    }>
  }>
  sideQuestScripts: TextAdventureSupplementalQuestScriptV2[]
  ambientEventScripts: TextAdventureSupplementalQuestScriptV2[]
}

export interface TextAdventureSupplementalQuestScriptV2 {
  entryKey: string
  stages: Array<{
    stageKey: string
    actionKind: 'inspect' | 'attempt' | 'use' | 'quest-action'
    abilityKey: string
    difficulty: number
    costlySuccessFloor: number
    timeCostMinutes: number
    successText: string
    costlySuccessText: string
    failureForwardText: string
  }>
}

function compactNarrativeAnchorV1(value: string): string {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

function longestSharedNarrativeSpanV1(left: string, right: string): number {
  const source = compactNarrativeAnchorV1(left)
  const target = compactNarrativeAnchorV1(right)
  const maximum = Math.min(16, source.length, target.length)
  for (let length = maximum; length >= 2; length -= 1) {
    for (let index = 0; index + length <= source.length; index += 1) {
      if (target.includes(source.slice(index, index + length))) return length
    }
  }
  return 0
}

function assertMainQuestScriptNarrativeAlignmentV1(input: {
  objective: TextAdventureQuestPlanArtifactV1['quests'][number]['objectives'][number]
  alternative: TextAdventureQuestPlanArtifactV1['quests'][number]['objectives'][number]['alternatives'][number]
  outcomeText: string
  outcomeLabel: string
  locationTitles: readonly string[]
}): void {
  const expectedLocation = input.locationTitles[input.objective.locationOrdinal - 1]
  if (!expectedLocation) fail(((sfDetailP046)=>new SfProjectCopyText("/source_ef5a44a83c61e2662c4e078c",`${sfDetailP046} 缺少冻结发生地`,{p0:sfDetailP046}))(sfCopyParameter(input.outcomeLabel)))
  const conflictingLocations = input.locationTitles.filter((title, titleIndex) => (
    titleIndex !== input.objective.locationOrdinal - 1
    && title !== expectedLocation
    && !expectedLocation.includes(title)
    && input.outcomeText.includes(title)
  ))
  if (conflictingLocations.length > 0) {
    fail(((sfDetailP047,sfDetailP115,sfDetailP23)=>new SfProjectCopyText("/source_7503b85315fb7391a530bf66",`${sfDetailP047} 绑定「${sfDetailP115}」却把行动写在「${sfDetailP23}」`,{p0:sfDetailP047,p1:sfDetailP115,p2:sfDetailP23}))(sfCopyParameter(input.outcomeLabel),sfCopyParameter(expectedLocation),sfCopyParameter([...new Set(conflictingLocations)].join('、'))))
  }
  const expectedSurfaces = input.outcomeLabel.endsWith('failureForwardText')
    ? [input.objective.title, input.alternative.failureForwardConsequence]
    : [input.objective.title, input.alternative.successConsequence]
  const requiredSpan = compactNarrativeAnchorV1(input.objective.title).length <= 4 ? 2 : 3
  const sharedSpan = Math.max(...expectedSurfaces.map(surface => (
    longestSharedNarrativeSpanV1(surface, input.outcomeText)
  )))
  if (sharedSpan < requiredSpan) {
    fail(((sfDetailP048,sfDetailP116)=>new SfProjectCopyText("/source_c461ae84527d4708000094b1",`${sfDetailP048} 偏离冻结目标「${sfDetailP116}」与对应后果`,{p0:sfDetailP048,p1:sfDetailP116}))(sfCopyParameter(input.outcomeLabel),sfCopyParameter(input.objective.title)))
  }
}

/**
 * The Quest Scripter does not invent runtime operations. It resolves authored
 * quest plans into a bounded rule/check script; the deterministic compiler
 * remains the only owner of state mutations and registered effect keys.
 */
export function parseTextAdventureQuestScriptArtifactV2(input: {
  value: unknown
  brief: ProductProductionBriefV3
  systems: TextAdventureSystemsArtifactV1
  mainQuestPlan: TextAdventureQuestPlanArtifactV1
  sideQuests: TextAdventureQuestBundleArtifactV2
  ambientEvents: TextAdventureQuestBundleArtifactV2
  locationTitles: readonly string[]
}): TextAdventureQuestScriptArtifactV2 {
  const row = record(input.value, 'questScript')
  exactKeys(row, [
    'schema', 'version', 'mainObjectiveScripts', 'sideQuestScripts', 'ambientEventScripts',
  ], 'questScript')
  if (row.schema !== 'storyforge.text-adventure-quest-script-artifact' || row.version !== 2) {
    fail(new SfProjectCopyText("/source_1f6494823ba73e434574e1b1",'questScript schema/version 无效'))
  }
  const abilityKeys = new Set(input.systems.abilities.map(ability => ability.key))
  const mainQuest = input.mainQuestPlan.quests[0]
  if (!mainQuest) fail(new SfProjectCopyText("/source_dc7bca9bc544680d467d7608",'questScript 缺少主线计划'))
  const objectiveByKey = new Map(mainQuest.objectives.map(objective => [objective.key, objective]))
  const mainObjectiveScripts = array(
    row.mainObjectiveScripts,
    'questScript.mainObjectiveScripts',
    mainQuest.objectives.length,
    mainQuest.objectives.length,
  ).map((value, objectiveIndex) => {
    const item = record(value, `mainObjectiveScripts[${objectiveIndex}]`)
    exactKeys(item, ['objectiveKey', 'sceneKey', 'alternatives'], `mainObjectiveScripts[${objectiveIndex}]`)
    const objectiveKey = key(item.objectiveKey, `mainObjectiveScripts[${objectiveIndex}].objectiveKey`)
    const objective = objectiveByKey.get(objectiveKey)
    if (!objective) fail(((sfDetailP049)=>new SfProjectCopyText("/source_6fbacc81e653337c5db71bea",`mainObjectiveScripts[${sfDetailP049}] 引用未知目标`,{p0:sfDetailP049}))(sfCopyParameter(objectiveIndex)))
    const sceneKey = key(item.sceneKey, `mainObjectiveScripts[${objectiveIndex}].sceneKey`)
    if (sceneKey !== objective.sceneKeys[0]) fail(((sfDetailP050)=>new SfProjectCopyText("/source_09c85c95035acab333925cf6",`mainObjectiveScripts[${sfDetailP050}] 场景不匹配主线计划`,{p0:sfDetailP050}))(sfCopyParameter(objectiveIndex)))
    const alternativeByKey = new Map(objective.alternatives.map(alternative => [alternative.key, alternative]))
    const alternatives = array(
      item.alternatives,
      `mainObjectiveScripts[${objectiveIndex}].alternatives`,
      objective.alternatives.length,
      objective.alternatives.length,
    ).map((value, alternativeIndex) => {
      const alternative = record(value, `mainObjectiveScripts[${objectiveIndex}].alternatives[${alternativeIndex}]`)
      exactKeys(alternative, [
        'alternativeKey', 'resolution', 'timeCostMinutes', 'successText', 'costlySuccessText', 'failureForwardText',
      ], `mainObjectiveScripts[${objectiveIndex}].alternatives[${alternativeIndex}]`)
      const alternativeKey = key(
        alternative.alternativeKey,
        `mainObjectiveScripts[${objectiveIndex}].alternatives[${alternativeIndex}].alternativeKey`,
      )
      if (!alternativeByKey.has(alternativeKey)) fail(((sfDetailP051)=>new SfProjectCopyText("/source_b774c29006696e445d0297de",`questScript 引用未知主线解法:${sfDetailP051}`,{p0:sfDetailP051}))(sfCopyParameter(alternativeKey)))
      const resolution = record(
        alternative.resolution,
        `mainObjectiveScripts[${objectiveIndex}].alternatives[${alternativeIndex}].resolution`,
      )
      exactKeys(resolution, [
        'mode', 'abilityKey', 'difficulty', 'costlySuccessFloor',
      ], `mainObjectiveScripts[${objectiveIndex}].alternatives[${alternativeIndex}].resolution`)
      const mode = enumValue(resolution.mode, ['automatic', 'check'], 'questScript.resolution.mode')
      const abilityKey = resolution.abilityKey === null ? null : key(resolution.abilityKey, 'questScript.resolution.abilityKey')
      const difficulty = resolution.difficulty === null
        ? null : integer(resolution.difficulty, 'questScript.resolution.difficulty', 2, 30)
      const costlySuccessFloor = resolution.costlySuccessFloor === null
        ? null : integer(resolution.costlySuccessFloor, 'questScript.resolution.costlySuccessFloor', 1, 29)
      if (mode === 'automatic' && (abilityKey !== null || difficulty !== null || costlySuccessFloor !== null)) {
        fail(new SfProjectCopyText("/source_2d06eadef0c9c54d041a360d",'automatic resolution 不得携带检查参数'))
      }
      if (mode === 'check' && (!abilityKey || !abilityKeys.has(abilityKey) || difficulty == null
        || costlySuccessFloor == null || costlySuccessFloor >= difficulty)) {
        fail(
          ((p0, p1, p2, p3, p4) => new SfProjectCopyText('/source_6b80f4b52356fa4a9ce6c2de', `mainObjectiveScripts[${p0}].alternatives[${p1}] check resolution ` + `必须绑定已登记能力与有效难度区间: abilityKey=${p2}, ` + `difficulty=${p3}, costlySuccessFloor=${p4}`, { p0, p1, p2, p3, p4 }))(sfCopyParameter(objectiveIndex), sfCopyParameter(alternativeIndex), sfCopyParameter(String(abilityKey)), sfCopyParameter(String(difficulty)), sfCopyParameter(String(costlySuccessFloor))),
        )
      }
      const parsed = {
        alternativeKey,
        resolution: { mode, abilityKey, difficulty, costlySuccessFloor },
        timeCostMinutes: integer(alternative.timeCostMinutes, 'questScript.timeCostMinutes', 1, 120),
        successText: text(
          alternative.successText,
          `mainObjectiveScripts[${objectiveIndex}].alternatives[${alternativeIndex}].successText`,
          4_000,
        ),
        costlySuccessText: text(
          alternative.costlySuccessText,
          `mainObjectiveScripts[${objectiveIndex}].alternatives[${alternativeIndex}].costlySuccessText`,
          4_000,
        ),
        failureForwardText: text(
          alternative.failureForwardText,
          `mainObjectiveScripts[${objectiveIndex}].alternatives[${alternativeIndex}].failureForwardText`,
          4_000,
        ),
      }
      const plannedAlternative = alternativeByKey.get(alternativeKey)!
      for (const [outcomeLabel, outcomeText] of [
        ['successText', parsed.successText],
        ['costlySuccessText', parsed.costlySuccessText],
        ['failureForwardText', parsed.failureForwardText],
      ] as const) {
        assertMainQuestScriptNarrativeAlignmentV1({
          objective,
          alternative: plannedAlternative,
          outcomeText,
          outcomeLabel: `mainObjectiveScripts[${objectiveIndex}].alternatives[${alternativeIndex}].${outcomeLabel}`,
          locationTitles: input.locationTitles,
        })
      }
      return parsed
    })
    if (new Set(alternatives.map(alternative => alternative.alternativeKey)).size !== alternativeByKey.size) {
      fail(((sfDetailP052)=>new SfProjectCopyText("/source_8bcece2883e290cbe9da157c",`questScript 未精确覆盖目标解法:${sfDetailP052}`,{p0:sfDetailP052}))(sfCopyParameter(objectiveKey)))
    }
    return { objectiveKey, sceneKey, alternatives }
  })
  if (new Set(mainObjectiveScripts.map(item => item.objectiveKey)).size !== objectiveByKey.size) {
    fail(new SfProjectCopyText("/source_63a8b3c394593682c0093a4e",'questScript 未精确覆盖主线目标'))
  }

  const parseSupplemental = (
    value: unknown,
    label: string,
    bundle: TextAdventureQuestBundleArtifactV2,
  ): TextAdventureSupplementalQuestScriptV2[] => {
    const entryByKey = new Map(bundle.entries.map(entry => [entry.key, entry]))
    const scripts = array(value, label, bundle.entries.length, bundle.entries.length).map((raw, index) => {
      const item = record(raw, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      exactKeys(item, ['entryKey', 'stages'], sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      const entryKey = key(item.entryKey, sfCopyPath(["","[","].entryKey"],[sfCopyParameter(label),sfCopyParameter(index)]))
      const source = entryByKey.get(entryKey)
      if (!source) fail(((sfDetailP053,sfDetailP117)=>new SfProjectCopyText("/source_e39019fc93731a55f0e1d038",`${sfDetailP053}[${sfDetailP117}] 引用未知任务条目`,{p0:sfDetailP053,p1:sfDetailP117}))(sfCopyParameter(label),sfCopyParameter(index)))
      const sourceStageByKey = new Map(source.stages.map(stage => [stage.key, stage]))
      const stages = array(
        item.stages,
        sfCopyPath(["","[","].stages"],[sfCopyParameter(label),sfCopyParameter(index)]),
        source.stages.length,
        source.stages.length,
      ).map((rawStage, stageIndex) => {
        const stage = record(rawStage, sfCopyPath(["","[","].stages[","]"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)]))
        exactKeys(stage, [
          'stageKey', 'actionKind', 'abilityKey', 'difficulty', 'costlySuccessFloor', 'timeCostMinutes',
          'successText', 'costlySuccessText', 'failureForwardText',
        ], sfCopyPath(["","[","].stages[","]"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)]))
        const stageKey = key(stage.stageKey, sfCopyPath(["","[","].stages[","].stageKey"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)]))
        const sourceStage = sourceStageByKey.get(stageKey)
        if (!sourceStage) fail(((sfDetailP054,sfDetailP118,sfDetailP24)=>new SfProjectCopyText("/source_5b902c73931117ef6372de6f",`${sfDetailP054}[${sfDetailP118}] 引用未知阶段:${sfDetailP24}`,{p0:sfDetailP054,p1:sfDetailP118,p2:sfDetailP24}))(sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageKey)))
        const actionKind = enumValue(
          stage.actionKind,
          ['inspect', 'attempt', 'use', 'quest-action'],
          sfCopyPath(["","[","].stages[","].actionKind"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)]),
        )
        const abilityKey = key(stage.abilityKey, sfCopyPath(["","[","].stages[","].abilityKey"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)]))
        if (!abilityKeys.has(abilityKey) || abilityKey !== sourceStage.abilityKey
          || actionKind !== sourceStage.actionKind) {
          fail(((sfDetailP055,sfDetailP119,sfDetailP25)=>new SfProjectCopyText("/source_97548c1ffce87ddcdd79a301",`${sfDetailP055}[${sfDetailP119}].stages[${sfDetailP25}] 未闭合系统与任务设计`,{p0:sfDetailP055,p1:sfDetailP119,p2:sfDetailP25}))(sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)))
        }
        const difficulty = integer(stage.difficulty, sfCopyPath(["","[","].stages[","].difficulty"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 2, 30)
        const costlySuccessFloor = integer(
          stage.costlySuccessFloor,
          sfCopyPath(["","[","].stages[","].costlySuccessFloor"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)]),
          1,
          29,
        )
        if (costlySuccessFloor >= difficulty) {
          fail(((sfDetailP056,sfDetailP120,sfDetailP26)=>new SfProjectCopyText("/source_31cedfb2f955d72aa01b45fa",`${sfDetailP056}[${sfDetailP120}].stages[${sfDetailP26}] costlySuccessFloor 必须小于 difficulty`,{p0:sfDetailP056,p1:sfDetailP120,p2:sfDetailP26}))(sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)))
        }
        return {
          stageKey,
          actionKind,
          abilityKey,
          difficulty,
          costlySuccessFloor,
          timeCostMinutes: integer(stage.timeCostMinutes, sfCopyPath(["","[","].stages[","].timeCostMinutes"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 1, 120),
          successText: text(stage.successText, sfCopyPath(["","[","].stages[","].successText"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 4_000),
          costlySuccessText: text(stage.costlySuccessText, sfCopyPath(["","[","].stages[","].costlySuccessText"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 4_000),
          failureForwardText: text(stage.failureForwardText, sfCopyPath(["","[","].stages[","].failureForwardText"],[sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 4_000),
        }
      })
      if (new Set(stages.map(stage => stage.stageKey)).size !== sourceStageByKey.size) {
        fail(((sfDetailP057,sfDetailP121)=>new SfProjectCopyText("/source_3d23bb70f4122f6ccc4bd53b",`${sfDetailP057}[${sfDetailP121}] 未精确覆盖任务阶段`,{p0:sfDetailP057,p1:sfDetailP121}))(sfCopyParameter(label),sfCopyParameter(index)))
      }
      return {
        entryKey,
        stages,
      }
    })
    if (new Set(scripts.map(script => script.entryKey)).size !== entryByKey.size) fail(((sfDetailP058)=>new SfProjectCopyText("/source_35bbe33f95fe8df94d3beb5d",`${sfDetailP058} 未精确覆盖任务条目`,{p0:sfDetailP058}))(sfCopyParameter(label)))
    return scripts
  }
  return {
    schema: 'storyforge.text-adventure-quest-script-artifact', version: 2,
    mainObjectiveScripts,
    sideQuestScripts: parseSupplemental(row.sideQuestScripts, 'questScript.sideQuestScripts', input.sideQuests),
    ambientEventScripts: parseSupplemental(row.ambientEventScripts, 'questScript.ambientEventScripts', input.ambientEvents),
  }
}
