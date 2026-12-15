import { WorkshopUiErrorV1 } from '../../i18n/outline-workshop-ui-source'
import { withWorkshopIssuePresentationV1, withWorkshopDefaultCategoryV1 } from './workshop-presentation'
import { outlineWorkshopTranslatorV1, type OutlineWorkshopInstructionsV1 } from '../../i18n/outline-workshop-source'
import type { UseAIStreamReturn } from '../../hooks/useAIStream'
import {
  checkHeldItemAcquisition,
  type HeldItemProjection,
} from '../consistency/held-items'
import type {
  GenerationGateIssue,
  GenerationGateResult,
  GenerationNode,
} from '../generation/generation-node'
import {
  checkCognitionBoundary,
  parseCognitionReferences,
  type CognitionAuditSnapshot,
} from '../knowledge-ledger/knowledge-ledger'
import {
  normalizeConstitutionValue,
} from '../fact-ledger/setting-assertions'
import type { AssembleContextResult } from '../registry/types'
import type { ChatMessage, TemporalFact } from '../types'

export const OUTLINE_WORKSHOP_STAGES = [
  'scan',
  'motivation',
  'collision',
  'quality',
  'scenes',
] as const

export type OutlineWorkshopStage = typeof OUTLINE_WORKSHOP_STAGES[number]

export const OUTLINE_WORKSHOP_STAGE_META: Record<OutlineWorkshopStage, {
  title: string
  description: string
  calls: number
}> = {
  scan: { title: '现状扫描', description: '找出本章必须承接的状态、伏笔和边界', calls: 1 },
  motivation: { title: '动机推演', description: '逐角色明确此刻欲望、恐惧与认知限制', calls: 1 },
  collision: { title: '碰撞预演', description: '让动机自然相撞，形成至少三步反应链', calls: 1 },
  quality: { title: '质量闸门', description: '软性反套路审查 + 物品/认知/宪法闭集硬查', calls: 1 },
  scenes: { title: '场景卡', description: '收敛为可采纳场景卡与不可写清单', calls: 1 },
}

export type OutlineWorkshopArtifacts = Partial<Record<OutlineWorkshopStage, string>>

export function confirmWorkshopArtifact(
  artifacts: OutlineWorkshopArtifacts,
  stage: OutlineWorkshopStage,
  output: string,
): {
  artifacts: OutlineWorkshopArtifacts
  nextStage: OutlineWorkshopStage | null
} {
  const index = OUTLINE_WORKSHOP_STAGES.indexOf(stage)
  for (const required of OUTLINE_WORKSHOP_STAGES.slice(0, index)) {
    if (!artifacts[required]?.trim()) {
      throw new WorkshopUiErrorV1('errorPrerequisite', { stage: required })
    }
  }
  if (!output.trim()) throw new WorkshopUiErrorV1('errorNoArtifact')
  return {
    artifacts: { ...artifacts, [stage]: output.trim() },
    nextStage: OUTLINE_WORKSHOP_STAGES[index + 1] ?? null,
  }
}

export function rewindWorkshopArtifacts(
  artifacts: OutlineWorkshopArtifacts,
  stage: OutlineWorkshopStage,
): OutlineWorkshopArtifacts {
  const index = OUTLINE_WORKSHOP_STAGES.indexOf(stage)
  return Object.fromEntries(
    OUTLINE_WORKSHOP_STAGES
      .slice(0, index)
      .flatMap(key => artifacts[key]?.trim() ? [[key, artifacts[key]!.trim()]] : []),
  )
}

export interface OutlineWorkshopNodeInput {
  chapterTitle: string
  chapterSummary: string
  assembled: AssembleContextResult
  artifacts: OutlineWorkshopArtifacts
  cognitionCatalog: string
  canonCatalog: string
}

function contextFor(
  assembled: AssembleContextResult,
  keys: string[],
  fallbackToFull = false,
): string {
  const selected = keys.flatMap(key => {
    const index = assembled.included.indexOf(key)
    const content = index >= 0 ? assembled.segments[index]?.content?.trim() : ''
    return content ? [content] : []
  })
  if (selected.length > 0) return selected.join('\n\n')
  return fallbackToFull ? assembled.text : ''
}

function confirmedArtifacts(
  artifacts: OutlineWorkshopArtifacts,
  stages: OutlineWorkshopStage[],
  t: ReturnType<typeof outlineWorkshopTranslatorV1>,
): string {
  return stages.flatMap(stage => {
    const text = artifacts[stage]?.trim()
    return text ? [t('confirmed', { stage: t(`stage_${stage}`), text })] : []
  }).join('\n\n')
}

export function buildOutlineWorkshopMessages(
  stage: OutlineWorkshopStage,
  input: OutlineWorkshopNodeInput,
  instructions?: OutlineWorkshopInstructionsV1,
): ChatMessage[] {
  const t = outlineWorkshopTranslatorV1(instructions)
  const heading = t('heading', { title: input.chapterTitle, summary: input.chapterSummary || t('none') })
  let user: string
  if (stage === 'scan') {
    user = t('scanUser', { heading, context: contextFor(input.assembled, [
      'chapterOutline', 'storyCore', 'characters', 'foreshadows', 'storyArcs', 'storylineProgress',
      'worldRules', 'canonAssertions', 'characterKnowledge', 'heldItems', 'locations',
    ], true) })
  } else if (stage === 'motivation') {
    user = t('motivationUser', { heading, artifacts: confirmedArtifacts(input.artifacts, ['scan'], t),
      context: contextFor(input.assembled, ['characters', 'characterKnowledge']) || t('noContext') })
  } else if (stage === 'collision') {
    user = t('collisionUser', { heading, artifacts: confirmedArtifacts(input.artifacts, ['scan', 'motivation'], t) })
  } else if (stage === 'quality') {
    user = t('qualityUser', { heading, artifacts: confirmedArtifacts(input.artifacts, ['scan', 'motivation', 'collision'], t),
      cognition: input.cognitionCatalog || t('cognitionEmpty'), canon: input.canonCatalog || t('canonEmpty') })
  } else {
    user = t('scenesUser', { heading, artifacts: confirmedArtifacts(input.artifacts, ['scan', 'motivation', 'collision', 'quality'], t),
      context: contextFor(input.assembled, ['characters', 'foreshadows', 'locations', 'canonAssertions', 'characterKnowledge', 'heldItems']),
      cognition: input.cognitionCatalog || t('cognitionEmpty'), canon: input.canonCatalog || t('canonEmpty') })
  }
  return [{ role: 'system', content: t(`system_${stage}`) }, { role: 'user', content: user }]
}

export interface WorkshopAdvisory {
  category: string
  quote: string
  reason: string
  suggestion: string
}

export interface WorkshopCanonClaim {
  factId: number
  proposedValue: string
  quote: string
}

export interface WorkshopQualityEvaluation {
  gate: GenerationGateResult
  advisories: WorkshopAdvisory[]
}

function parseObject(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const value = JSON.parse(raw.slice(start, end + 1))
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value as Record<string, unknown>
      : null
  } catch {
    return null
  }
}

/**
 * 最终场景卡的硬校验只审“实际会写进剧情”的叙事字段。
 * 不可写清单与 cognition/canon 审计元数据不能反过来充当剧情证据，
 * 否则“不能再次获得钥匙”会被误判成真的再次获得，quote 字段也会自证。
 */
export function extractWorkshopSceneNarrative(raw: string): string {
  const parsed = parseObject(raw)
  if (!parsed) return ''
  const values: unknown[] = [
    parsed.openingHook,
    parsed.endingCliffhanger,
    parsed.sceneLocation,
  ]
  if (Array.isArray(parsed.scenes)) {
    for (const scene of parsed.scenes) {
      if (!scene || typeof scene !== 'object' || Array.isArray(scene)) continue
      const row = scene as Record<string, unknown>
      values.push(row.title, row.summary, row.location, row.conflict)
    }
  }
  return values
    .filter((value): value is string => typeof value === 'string' && Boolean(value.trim()))
    .map(value => value.trim())
    .join('\n')
}

export function formatWorkshopCanonCatalog(facts: TemporalFact[], heading = '【世界宪法闭集】'): string {
  if (!facts.length) return ''
  return [
    heading,
    ...facts.slice(0, 80).map(fact =>
      `- factId=${fact.id ?? 0} | ${fact.subjectName} | ${fact.predicate} | ${fact.value}`),
  ].join('\n')
}

export function parseWorkshopCanonClaims(
  raw: string,
  generatedDraft: string,
  facts: TemporalFact[],
): WorkshopCanonClaim[] {
  const parsed = parseObject(raw)
  if (!parsed || !Array.isArray(parsed.canonClaims)) return []
  const allowed = new Set(facts.filter(fact => fact.id != null).map(fact => fact.id!))
  return parsed.canonClaims.flatMap((value): WorkshopCanonClaim[] => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const row = value as Record<string, unknown>
    const factId = Number(row.factId)
    const proposedValue = String(row.proposedValue ?? '').trim()
    const quote = String(row.quote ?? '').trim()
    if (!allowed.has(factId) || !proposedValue || !quote || !generatedDraft.includes(quote)) return []
    return [{ factId, proposedValue, quote }]
  })
}

function parseAdvisories(raw: string, generatedDraft: string): WorkshopAdvisory[] {
  const parsed = parseObject(raw)
  if (!parsed || !Array.isArray(parsed.advisories)) return []
  return parsed.advisories.flatMap((value): WorkshopAdvisory[] => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const row = value as Record<string, unknown>
    const quote = String(row.quote ?? '').trim()
    const reason = String(row.reason ?? '').trim()
    if (!quote || !reason || !generatedDraft.includes(quote)) return []
    return [withWorkshopDefaultCategoryV1({
      category: String(row.category ?? '其它').trim() || '其它',
      quote,
      reason,
      suggestion: String(row.suggestion ?? '').trim(),
    }, !String(row.category ?? '').trim())]
  })
}

export function evaluateWorkshopQuality(input: {
  raw: string
  generatedDraft: string
  heldItems: HeldItemProjection[]
  knownCharacterNames: string[]
  cognition: CognitionAuditSnapshot
  canonFacts: TemporalFact[]
}): WorkshopQualityEvaluation {
  const issues: GenerationGateIssue[] = []
  const heldFindings = checkHeldItemAcquisition(
    input.generatedDraft,
    input.heldItems,
    [],
    input.knownCharacterNames,
  )
  heldFindings.forEach((finding, index) => issues.push(withWorkshopIssuePresentationV1({
    code: `held-item:${index}`,
    message: `${finding.reason} 引文：“${finding.quote}”`,
  }, { kind: 'consistency', finding })))

  const cognitionReferences = parseCognitionReferences(
    input.raw,
    input.generatedDraft,
    input.cognition.catalog,
  )
  checkCognitionBoundary(
    input.generatedDraft,
    cognitionReferences,
    input.cognition.projected,
  ).forEach((finding, index) => issues.push(withWorkshopIssuePresentationV1({
    code: `cognition:${index}`,
    message: `${finding.reason} 引文：“${finding.quote}”`,
  }, { kind: 'consistency', finding })))

  const canonById = new Map(
    input.canonFacts.filter(fact => fact.id != null).map(fact => [fact.id!, fact]),
  )
  parseWorkshopCanonClaims(input.raw, input.generatedDraft, input.canonFacts)
    .forEach((claim, index) => {
      const fact = canonById.get(claim.factId)
      if (!fact) return
      if (
        normalizeConstitutionValue(claim.proposedValue)
        !== normalizeConstitutionValue(fact.value)
      ) {
        issues.push(withWorkshopIssuePresentationV1({
          code: `canon:${index}`,
          message: `草案采用“${claim.proposedValue}”，与作者确认的“${fact.subjectName}｜${fact.predicate}：${fact.value}”冲突。引文：“${claim.quote}”`,
        }, { kind: 'canon', proposedValue: claim.proposedValue, subject: fact.subjectName, predicate: fact.predicate, value: fact.value, quote: claim.quote }))
      }
    })

  return {
    gate: {
      status: issues.length > 0 ? 'blocked' : 'pass',
      issues,
    },
    advisories: parseAdvisories(input.raw, input.generatedDraft),
  }
}

type WorkshopAI = Pick<UseAIStreamReturn, 'start'>
type WorkshopDispatch = readonly [
  resolution: NonNullable<Parameters<WorkshopAI['start']>[3]>,
  result: NonNullable<Parameters<WorkshopAI['start']>[4]>,
]

export function outlineWorkshopModelCategory(stage: OutlineWorkshopStage) {
  return stage === 'quality' ? 'review.outline-workshop' : `outline.workshop.${stage}` as const
}

export function createOutlineWorkshopNode(input: {
  stage: OutlineWorkshopStage
  projectId: number
  chapterIdentity: number
  ai: WorkshopAI
  prepareDispatch?: () => WorkshopDispatch
  qualityGate?: (output: string) => GenerationGateResult
  instructions?: OutlineWorkshopInstructionsV1
}): GenerationNode<OutlineWorkshopNodeInput, string> {
  const { stage, projectId, chapterIdentity, ai, prepareDispatch, qualityGate } = input
  const instructions = input.instructions
  const dispatchResult = instructions ? { beforeModelDispatch: () => instructions.assertCurrent() } : undefined
  const run = async (messages: ChatMessage[]) => {
    await instructions?.assertCurrent()
    const [resolution, approvedResult] = prepareDispatch?.() ?? []
    const result = approvedResult ?? dispatchResult
    if (approvedResult && instructions) {
      const authorize = approvedResult.beforeModelDispatch
      approvedResult.beforeModelDispatch = async () => {
        await instructions.assertCurrent()
        await authorize?.()
      }
    }
    const meta = { projectId, ...(prepareDispatch && { transportRetryPolicy: 'none' as const }) }
    switch (stage) {
      case 'scan':
        return ai.start(messages, undefined, { ...meta, formalEntryId: 'outline.workshop.scan', category: 'outline.workshop.scan' }, resolution, result)
      case 'motivation':
        return ai.start(messages, undefined, { ...meta, formalEntryId: 'outline.workshop.motivation', category: 'outline.workshop.motivation' }, resolution, result)
      case 'collision':
        return ai.start(messages, undefined, { ...meta, formalEntryId: 'outline.workshop.collision', category: 'outline.workshop.collision' }, resolution, result)
      case 'quality':
        return ai.start(messages, undefined, { ...meta, formalEntryId: 'outline.workshop.quality', category: 'review.outline-workshop' }, resolution, result)
      case 'scenes':
        return ai.start(messages, undefined, { ...meta, formalEntryId: 'outline.workshop.scenes', category: 'outline.workshop.scenes' }, resolution, result)
    }
  }
  return {
    id: `outline.workshop.${stage}:${chapterIdentity}`,
    kind: `outline.workshop.${stage}`,
    editableInput: true,
    assembleInput: nodeInput => buildOutlineWorkshopMessages(stage, nodeInput, input.instructions),
    run,
    gate: stage === 'quality' && qualityGate ? qualityGate : undefined,
  }
}
