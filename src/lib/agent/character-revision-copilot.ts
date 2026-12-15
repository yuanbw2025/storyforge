import { withModelDispatchCheckV1 } from '../ai/model-dispatch-check'
import Dexie from 'dexie'
import { useAIConfigStore } from '../../stores/ai-config'
import { usePromptStore } from '../../stores/prompt'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { appendLanguageOutputConstraint, appendUserConstraint } from '../ai/adapters/prompt-guards'
import type { LangCode } from '../../i18n/catalog'
import { outlineRulesGenerationTranslator, outlineRulesInputGuidance } from '../../i18n/outline-rules-generation'
import { captureOutlineRulesPromptV1, prepareCapturedOutlineRulesPromptV1, freezeOutlineRulesPromptV1, outlineRulesDispatchGuardV1, type OutlineRulesPromptRuntimeV1 } from './outline-rules-prompt'
import type { PromptExecutionOptionsV1, PromptExecutionEvidenceV1 } from './prompt-execution'
import { renderPrompt } from '../ai/prompt-engine'
import { db } from '../db/schema'
import type {
  GenerationGateIssue,
  GenerationNode,
  PreparedGenerationNode,
} from '../generation/generation-node'
import { prepareGenerationNode } from '../generation/generation-node'
import { adopt } from '../registry/adopt'
import { assembleContext } from '../registry/assemble-context'
import { canonicalStringify, hashCanonicalValue } from './run/hash'
import {
  buildCharacterRevisionSnapshot,
  effectiveProtectedThrough,
  formatCharacterRevisionScope,
  parseCharacterRevisionOutput,
  type CharacterRevisionPlan,
  type CharacterRevisionScopeInput,
  type CharacterRevisionSnapshot,
  type CharacterRevisionStrategy,
} from '../story-planning/character-revision'
import type {
  AIConfig,
  Character,
  Chapter,
  CharacterDrivenPlan,
  ChatMessage,
  WorkspaceScope,
} from '../types'
import { parseCharacterDrivenPlanArcs } from '../types'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveReadScopeLike,
} from '../workspace/scope'
import {
  attachAgentContextInputStateV1,
  mergeContextEvidence,
  resolveAgentContextPolicy,
  type AgentContextEvidence,
  type AgentContextProfile,
} from './context-policy'
import {
  createAgentContextCompressionSessionV1,
  type AgentContextCompressionRuntimeV1,
} from './context-compression'
import {
  buildAgentSkillInputGuidanceV1,
  resolveAgentSkillInputStateV1,
  resolveAgentSkillV1,
  type AgentSkillId,
} from './skill-registry'
import { OutlineRulesCopilotErrorV1, parseOutlineRulesStructuredOutputV1, outlineCopilotGateIssueV1, outlineCopilotLabelV1, outlineCopilotPathV1, type OutlineCopilotLabelInputV1 } from './outline-rules-errors'
import { captureOutlineRulesContentV1, type OutlineRulesContentSnapshotV1 } from '../../i18n/outline-rules-content-source'
import { carryStructuredOutputEvidenceV1 } from './structured-output-pipeline'

const CHANGE_TYPES = ['add-character', 'revise-arc', 'revise-ending', 'remove-or-demote'] as const
const STRATEGIES = ['light', 'balanced', 'deep'] as const
const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const
const RECOMMENDATIONS = ['protect', 'manual-review', 'optional-draft'] as const
const MAX_CANDIDATE_CHARS = 240_000
const MAX_TEXT_CHARS = 8_000
const MAX_SHORT_TEXT_CHARS = 500
const MAX_ARRAY_ITEMS = 100

export interface CharacterRevisionTaskInputV1 extends CharacterRevisionScopeInput {
  planId: number | null
}

export interface CharacterRevisionDecisionV1 {
  optionId: string
  outlineNodeIds: number[]
}

export interface CharacterRevisionCandidateV1 {
  version: 1
  plan: CharacterRevisionPlan
  decision: CharacterRevisionDecisionV1 | null
}

export interface CharacterRevisionCopilotSnapshotV1 {
  serialized: string
  revision: CharacterRevisionSnapshot
  request: CharacterRevisionTaskInputV1
  planId: number | null
  recoveryEvidenceHash?: string
}

interface CharacterRevisionCopilotInputV1 extends OutlineRulesPromptRuntimeV1 {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  inputGuidance: string
  assembled: Awaited<ReturnType<typeof assembleContext>>
  snapshot: CharacterRevisionCopilotSnapshotV1
  config: AIConfig
  routingCategory: string
  generationOverrides?: { temperature?: number; maxTokens?: number }
  signal?: AbortSignal
}

export interface PreparedCharacterRevisionCopilotV1 {
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  node: GenerationNode<
    CharacterRevisionCopilotInputV1,
    CharacterRevisionCandidateV1,
    { appliedOutlineNodeIds: number[]; alreadyAppliedOutlineNodeIds: number[] }
  >
  prepared: PreparedGenerationNode
  input: CharacterRevisionCopilotInputV1
  contextSources: string[]
  contextEvidence: AgentContextEvidence
  snapshot: CharacterRevisionCopilotSnapshotV1
  label: string
  runRaw: (messages: ChatMessage[], result?: ChatResult) => Promise<string>
}

interface CharacterRevisionCopilotDependenciesV1 {
  runAI?: (messages: ChatMessage[]) => Promise<string>
  readCurrent?: () => Promise<CharacterRevisionCopilotSnapshotV1>
}

export class CharacterRevisionCopilotStaleError extends OutlineRulesCopilotErrorV1 {
  constructor() {
    super('revisionStale')
    this.name = 'CharacterRevisionCopilotStaleError'
  }
}

function record(value: unknown, label: OutlineCopilotLabelInputV1): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new OutlineRulesCopilotErrorV1('object', { label })
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: OutlineCopilotLabelInputV1): void {
  const allowed = new Set(keys)
  const missing = keys.filter(key => !Object.prototype.hasOwnProperty.call(value, key))
  const unknown = Object.keys(value).filter(key => !allowed.has(key))
  if (missing.length) throw new OutlineRulesCopilotErrorV1('missingFields', { label, fields: missing })
  if (unknown.length) throw new OutlineRulesCopilotErrorV1('unknownFields', { label, fields: unknown })
}

function text(value: unknown, label: OutlineCopilotLabelInputV1, _max = MAX_TEXT_CHARS, allowEmpty = false): string {
  if (typeof value !== 'string') throw new OutlineRulesCopilotErrorV1('string', { label })
  const result = value.trim()
  if (!allowEmpty && !result) throw new OutlineRulesCopilotErrorV1('empty', { label })
  return result
}

function integer(value: unknown, label: OutlineCopilotLabelInputV1, min: number, max: number): number {
  if (!Number.isInteger(value) || Number(value) < min || Number(value) > max) {
    throw new OutlineRulesCopilotErrorV1('integer', { label, min, max })
  }
  return Number(value)
}

function nullableId(value: unknown, label: OutlineCopilotLabelInputV1): number | null {
  if (value === null) return null
  return integer(value, label, 1, Number.MAX_SAFE_INTEGER)
}

function array(value: unknown, label: OutlineCopilotLabelInputV1, max = MAX_ARRAY_ITEMS): unknown[] {
  if (!Array.isArray(value) || value.length > max) throw new OutlineRulesCopilotErrorV1('arrayMax', { label, max })
  return value
}

function stringArray(value: unknown, label: OutlineCopilotLabelInputV1, max = MAX_ARRAY_ITEMS): string[] {
  return array(value, label, max).map((item, index) => text(
    item,
    outlineCopilotPathV1(label, `[${index}]`),
    MAX_TEXT_CHARS,
    true,
  )).filter(Boolean)
}

function enumValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: OutlineCopilotLabelInputV1,
): T {
  if (!allowed.includes(value as T)) throw new OutlineRulesCopilotErrorV1('enum', { label })
  return value as T
}

export function parseCharacterRevisionTaskInputV1(value: unknown): CharacterRevisionTaskInputV1 {
  const source = record(value, outlineCopilotLabelV1('revisionTask'))
  exactKeys(source, [
    'planId',
    'changeType',
    'characterId',
    'characterName',
    'changeDescription',
    'protectedThroughOrdinal',
    'transitionChapterCount',
    'strategy',
    'anchorNodeIds',
    'extraRequirements',
  ], outlineCopilotLabelV1('revisionTask'))
  const anchorNodeIds = [...new Set(array(source.anchorNodeIds, 'anchorNodeIds', 100).map(
    (item, index) => integer(item, `anchorNodeIds[${index}]`, 1, Number.MAX_SAFE_INTEGER),
  ))]
  return {
    planId: nullableId(source.planId, 'planId'),
    changeType: enumValue(source.changeType, CHANGE_TYPES, 'changeType'),
    characterId: nullableId(source.characterId, 'characterId'),
    characterName: text(source.characterName, 'characterName', MAX_SHORT_TEXT_CHARS, true),
    changeDescription: text(source.changeDescription, 'changeDescription', 4_000),
    protectedThroughOrdinal: integer(source.protectedThroughOrdinal, 'protectedThroughOrdinal', 0, 1_000_000),
    transitionChapterCount: integer(source.transitionChapterCount, 'transitionChapterCount', 0, 50),
    strategy: enumValue(source.strategy, STRATEGIES, 'strategy'),
    anchorNodeIds,
    extraRequirements: text(source.extraRequirements, 'extraRequirements', 4_000, true),
  }
}

function assertPlanShape(root: Record<string, unknown>): void {
  exactKeys(root, [
    'changeSummary',
    'scopeSummary',
    'affectedWrittenChapters',
    'immutableFacts',
    'conflicts',
    'foreshadowSuggestions',
    'mainPlotSuggestion',
    'options',
    'warnings',
  ], outlineCopilotLabelV1('revisionCandidate'))
  text(root.changeSummary, 'changeSummary')
  text(root.scopeSummary, 'scopeSummary')
  text(root.mainPlotSuggestion, 'mainPlotSuggestion', MAX_TEXT_CHARS, true)
  stringArray(root.warnings, 'warnings')
  array(root.affectedWrittenChapters, 'affectedWrittenChapters').forEach((item, index) => {
    const row = record(item, `affectedWrittenChapters[${index}]`)
    exactKeys(row, ['ordinal', 'title', 'severity', 'reason', 'evidenceQuotes', 'recommendation'], `affectedWrittenChapters[${index}]`)
    integer(row.ordinal, `affectedWrittenChapters[${index}].ordinal`, 1, 1_000_000)
    text(row.title, `affectedWrittenChapters[${index}].title`, MAX_SHORT_TEXT_CHARS)
    enumValue(row.severity, SEVERITIES, `affectedWrittenChapters[${index}].severity`)
    text(row.reason, `affectedWrittenChapters[${index}].reason`)
    stringArray(row.evidenceQuotes, `affectedWrittenChapters[${index}].evidenceQuotes`)
    enumValue(row.recommendation, RECOMMENDATIONS, `affectedWrittenChapters[${index}].recommendation`)
  })
  array(root.immutableFacts, 'immutableFacts').forEach((item, index) => {
    const row = record(item, `immutableFacts[${index}]`)
    exactKeys(row, ['statement', 'sourceChapterOrdinal', 'evidenceQuote'], `immutableFacts[${index}]`)
    text(row.statement, `immutableFacts[${index}].statement`)
    if (row.sourceChapterOrdinal !== null) {
      integer(row.sourceChapterOrdinal, `immutableFacts[${index}].sourceChapterOrdinal`, 1, 1_000_000)
    }
    text(row.evidenceQuote, `immutableFacts[${index}].evidenceQuote`, MAX_TEXT_CHARS, true)
  })
  array(root.conflicts, 'conflicts').forEach((item, index) => {
    const row = record(item, `conflicts[${index}]`)
    exactKeys(row, ['severity', 'source', 'title', 'reason', 'evidenceQuote'], `conflicts[${index}]`)
    enumValue(row.severity, SEVERITIES, `conflicts[${index}].severity`)
    text(row.source, `conflicts[${index}].source`, MAX_SHORT_TEXT_CHARS)
    text(row.title, `conflicts[${index}].title`, MAX_SHORT_TEXT_CHARS)
    text(row.reason, `conflicts[${index}].reason`)
    text(row.evidenceQuote, `conflicts[${index}].evidenceQuote`, MAX_TEXT_CHARS, true)
  })
  array(root.foreshadowSuggestions, 'foreshadowSuggestions').forEach((item, index) => {
    const row = record(item, `foreshadowSuggestions[${index}]`)
    exactKeys(row, ['chapterOrdinal', 'title', 'suggestion'], `foreshadowSuggestions[${index}]`)
    integer(row.chapterOrdinal, `foreshadowSuggestions[${index}].chapterOrdinal`, 1, 1_000_000)
    text(row.title, `foreshadowSuggestions[${index}].title`, MAX_SHORT_TEXT_CHARS)
    text(row.suggestion, `foreshadowSuggestions[${index}].suggestion`)
  })
  const options = array(root.options, 'options', 3)
  if (options.length !== 3) throw new OutlineRulesCopilotErrorV1('revisionTiers')
  const intensities = new Set<CharacterRevisionStrategy>()
  const ids = new Set<string>()
  options.forEach((item, index) => {
    const row = record(item, `options[${index}]`)
    exactKeys(row, ['id', 'intensity', 'label', 'summary', 'risks', 'patches'], `options[${index}]`)
    const id = text(row.id, `options[${index}].id`, 120)
    if (ids.has(id)) throw new OutlineRulesCopilotErrorV1('revisionOptionDuplicate')
    ids.add(id)
    const intensity = enumValue(row.intensity, STRATEGIES, `options[${index}].intensity`)
    if (intensities.has(intensity)) throw new OutlineRulesCopilotErrorV1('revisionIntensityDuplicate')
    intensities.add(intensity)
    text(row.label, `options[${index}].label`, MAX_SHORT_TEXT_CHARS)
    text(row.summary, `options[${index}].summary`)
    stringArray(row.risks, `options[${index}].risks`)
    array(row.patches, `options[${index}].patches`).forEach((patch, patchIndex) => {
      const value = record(patch, `options[${index}].patches[${patchIndex}]`)
      exactKeys(value, ['outlineNodeId', 'proposedTitle', 'proposedSummary', 'reason'], `options[${index}].patches[${patchIndex}]`)
      integer(value.outlineNodeId, `options[${index}].patches[${patchIndex}].outlineNodeId`, 1, Number.MAX_SAFE_INTEGER)
      text(value.proposedTitle, `options[${index}].patches[${patchIndex}].proposedTitle`, MAX_SHORT_TEXT_CHARS)
      text(value.proposedSummary, `options[${index}].patches[${patchIndex}].proposedSummary`)
      text(value.reason, `options[${index}].patches[${patchIndex}].reason`)
    })
  })
  if (STRATEGIES.some(value => !intensities.has(value))) {
    throw new OutlineRulesCopilotErrorV1('revisionTierMissing')
  }
}

export function parseCharacterRevisionPlanDraftV1(
  draft: string,
  snapshot: CharacterRevisionSnapshot,
  request: CharacterRevisionTaskInputV1,
  language: LangCode | OutlineRulesContentSnapshotV1 = 'zh-CN',
  sourceKind: 'model-output' | 'saved-candidate' = 'model-output',
): CharacterRevisionPlan {
  return parseOutlineRulesStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: 'character-revision-plan.v1',
      target: `character-revision:${request.characterId ?? request.characterName ?? 'unresolved'}`,
      root: 'object',
      maxChars: MAX_CANDIDATE_CHARS,
      allowedRootFields: [
        'changeSummary', 'scopeSummary', 'affectedWrittenChapters', 'immutableFacts',
        'conflicts', 'foreshadowSuggestions', 'mainPlotSuggestion', 'options', 'warnings',
      ],
      requiredRootFields: [
        'changeSummary', 'scopeSummary', 'affectedWrittenChapters', 'immutableFacts',
        'conflicts', 'foreshadowSuggestions', 'mainPlotSuggestion', 'options', 'warnings',
      ],
      unknownRootFieldMessage: new OutlineRulesCopilotErrorV1('revisionUnknownRoot').message,
    },
    parse: value => {
      const root = record(value, outlineCopilotLabelV1('revisionCandidate'))
      assertPlanShape(root)
      const parsed = parseCharacterRevisionOutput(JSON.stringify(root), snapshot, request, language, sourceKind)
      if (!parsed || parsed.options.length !== 3) throw new OutlineRulesCopilotErrorV1('revisionUnsafe')
      return parsed
    },
  })
}

export function serializeCharacterRevisionCandidateV1(candidate: CharacterRevisionCandidateV1): string {
  return JSON.stringify({
    version: 1,
    plan: {
      ...candidate.plan,
      foreshadowSuggestions: candidate.plan.foreshadowSuggestions.map(({
        writtenRegion: _writtenRegion,
        ...suggestion
      }) => suggestion),
      options: candidate.plan.options.map(option => ({
        ...option,
        patches: option.patches.map(({
          ordinal: _ordinal,
          title: _title,
          currentTitle: _currentTitle,
          currentSummary: _currentSummary,
          anchorProtected: _anchorProtected,
          ...patch
        }) => patch),
      })),
    },
    decision: candidate.decision,
  }, null, 2)
}

export function parseCharacterRevisionCandidateDraftV1(
  draft: string,
  snapshot: CharacterRevisionCopilotSnapshotV1,
  locale: LangCode = 'zh-CN',
): CharacterRevisionCandidateV1 {
  return parseOutlineRulesStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: 'character-revision-candidate.v1',
      target: `character-revision:${snapshot.request.characterId ?? snapshot.request.characterName ?? 'unresolved'}`,
      root: 'object',
      maxChars: MAX_CANDIDATE_CHARS,
      allowedRootFields: ['version', 'plan', 'decision'],
      requiredRootFields: ['version', 'plan', 'decision'],
      unknownRootFieldMessage: new OutlineRulesCopilotErrorV1('revisionPersistentUnknown').message,
    },
    parse: value => {
      const root = record(value, outlineCopilotLabelV1('revisionPersistent'))
      exactKeys(root, ['version', 'plan', 'decision'], outlineCopilotLabelV1('revisionPersistent'))
      if (root.version !== 1) throw new OutlineRulesCopilotErrorV1('revisionVersion')
      const plan = parseCharacterRevisionPlanDraftV1(JSON.stringify(root.plan), snapshot.revision, snapshot.request, locale, 'saved-candidate')
      if (root.decision === null) return { version: 1, plan, decision: null }
      const decision = record(root.decision, outlineCopilotLabelV1('revisionDecision'))
      exactKeys(decision, ['optionId', 'outlineNodeIds'], outlineCopilotLabelV1('revisionDecision'))
      const optionId = text(decision.optionId, outlineCopilotLabelV1('revisionDecision', {}, '.optionId'), 120)
      const option = plan.options.find(item => item.id === optionId)
      if (!option) throw new OutlineRulesCopilotErrorV1('revisionUnknownOption')
      const allowed = new Set(option.patches.map(patch => patch.outlineNodeId))
      const outlineNodeIds = [...new Set(array(decision.outlineNodeIds, outlineCopilotLabelV1('revisionDecision', {}, '.outlineNodeIds'), 100).map(
        (item, index) => integer(item, outlineCopilotLabelV1('revisionDecision', {}, `.outlineNodeIds[${index}]`), 1, Number.MAX_SAFE_INTEGER),
      ))]
      if (!outlineNodeIds.length) throw new OutlineRulesCopilotErrorV1('revisionEmptyDecision')
      if (outlineNodeIds.some(id => !allowed.has(id))) throw new OutlineRulesCopilotErrorV1('revisionForeignPatch')
      return { version: 1, plan, decision: { optionId, outlineNodeIds } }
    },
  })
}

export function decideCharacterRevisionCandidateV1(
  candidate: CharacterRevisionCandidateV1,
  optionId: string,
  outlineNodeIds: number[],
): CharacterRevisionCandidateV1 {
  const option = candidate.plan.options.find(item => item.id === optionId)
  if (!option) throw new OutlineRulesCopilotErrorV1('revisionChooseOption')
  const allowed = new Set(option.patches.map(patch => patch.outlineNodeId))
  const selected = [...new Set(outlineNodeIds)]
  if (!selected.length || selected.some(id => !allowed.has(id))) {
    throw new OutlineRulesCopilotErrorV1('revisionChoosePatch')
  }
  return { ...candidate, decision: { optionId, outlineNodeIds: selected } }
}

function formatPlan(plan: CharacterDrivenPlan | null, locale: LangCode = 'zh-CN'): string {
  const t = outlineRulesGenerationTranslator(locale)
  if (!plan) return t('revisionPlanNone')
  const lines = [t('revisionPlanHeader', { name: plan.name, version: String(plan.version), status: String(plan.status) })]
  if (plan.userHint.trim()) lines.push(t('planHint', { text: plan.userHint.trim() }))
  for (const arc of parseCharacterDrivenPlanArcs(plan.arcs)) {
    lines.push(t('planArc', { identity: arc.name, role: arc.role || t('roleUnspecified'), initial: arc.initialState || t('unfilled'), target: arc.targetState || t('unfilled') }))
  }
  return lines.join('\n')
}

async function readSnapshot(input: {
  projectId: number
  scope?: WorkspaceScope
  request: CharacterRevisionTaskInputV1
}, locale: LangCode = 'zh-CN'): Promise<{ snapshot: CharacterRevisionCopilotSnapshotV1; manualSourceText: string }> {
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const scope = readScope
  const revision = await buildCharacterRevisionSnapshot(scope)
  if (!revision.plannedChapterCount) throw new OutlineRulesCopilotErrorV1('revisionNoOutline')
  let plan: CharacterDrivenPlan | null = null
  if (input.request.planId != null) {
    const row = await db.characterDrivenPlans.get(input.request.planId) as CharacterDrivenPlan | undefined
    if (!row || !await assertRecordInScope(readScope, 'characterDrivenPlans', row, { owner: 'work' })) {
      throw new OutlineRulesCopilotErrorV1('revisionPlanMissing')
    }
    plan = row
  }
  let character: Character | null = null
  if (input.request.characterId != null) {
    const rows = await readOwnedRows<Character>(readScope, 'characters', { owner: 'world' })
    character = rows.find(item => item.id === input.request.characterId) ?? null
    if (!character) throw new OutlineRulesCopilotErrorV1('revisionCharacterMissing')
  }
  const request = parseCharacterRevisionTaskInputV1({
    ...input.request,
    characterName: character?.name ?? input.request.characterName,
    protectedThroughOrdinal: effectiveProtectedThrough(revision, input.request.protectedThroughOrdinal),
  })
  const futureNodeIds = new Set(revision.chapters
    .filter(chapter => chapter.ordinal > request.protectedThroughOrdinal && !chapter.written)
    .map(chapter => chapter.outlineNodeId))
  if (request.anchorNodeIds.some(id => !futureNodeIds.has(id))) {
    throw new OutlineRulesCopilotErrorV1('revisionAnchorScope')
  }
  const planSnapshot = plan == null ? null : {
    id: plan.id,
    arcs: plan.arcs,
    userHint: plan.userHint,
    status: plan.status,
    version: plan.version,
    updatedAt: plan.updatedAt,
  }
  const serialized = JSON.stringify({
    revision,
    request,
    plan: planSnapshot,
    character: character == null ? null : {
      id: character.id,
      name: character.name,
      updatedAt: character.updatedAt,
    },
  })
  return {
    snapshot: { serialized, revision, request, planId: plan?.id ?? null },
    manualSourceText: [formatPlan(plan, locale), formatCharacterRevisionScope(revision, request, locale)].join('\n\n'),
  }
}

export async function captureCharacterRevisionSourceV1(scope: WorkspaceScope, request: CharacterRevisionTaskInputV1) {
  return (await readSnapshot({ projectId: scope.projectId, scope, request })).snapshot
}

export async function assertCharacterRevisionCandidateSourceV1(scope: WorkspaceScope, worldGroupId: number | null, original: CharacterRevisionCopilotSnapshotV1) {
  const current = await captureCharacterRevisionSourceV1(scope, original.request)
  if (current.serialized !== original.serialized || (original.recoveryEvidenceHash
    && await recoveryEvidenceHash(scope, worldGroupId, current.revision) !== original.recoveryEvidenceHash)) throw new CharacterRevisionCopilotStaleError()
}

function buildMessages(input: CharacterRevisionCopilotInputV1): ChatMessage[] {
  if (input.frozenPromptMessages) return input.frozenPromptMessages.map(message => ({ ...message }))
  const locale = input.instructionLocale ?? 'zh-CN', t = outlineRulesGenerationTranslator(locale)
  const template = usePromptStore.getState().getActive('plot.character-revision', locale)
  const rendered = renderPrompt(template, { revisionContext: input.assembled.text }, { locale }).messages
  return appendLanguageOutputConstraint(appendUserConstraint(rendered, [
    input.inputGuidance,
    t('revision_request', { request: input.authorRequest }),
    t('revision_hard'),
  ].join('\n\n')), locale, input.instructionLocale === undefined && input.instructionResourceVersion === undefined)
}

function candidateIssues(candidate: CharacterRevisionCandidateV1): GenerationGateIssue[] {
  const issues: GenerationGateIssue[] = []
  if (candidate.plan.options.length !== 3) {
    issues.push(outlineCopilotGateIssueV1('character-revision-options', new OutlineRulesCopilotErrorV1('revisionOptionsIncomplete')))
  }
  const writable = candidate.plan.options.reduce((sum, option) => sum + option.patches.length, 0)
  if (writable === 0) {
    issues.push(outlineCopilotGateIssueV1('character-revision-no-safe-patch', new OutlineRulesCopilotErrorV1('revisionNoSafePatch')))
  }
  return issues
}

function selectedPatches(candidate: CharacterRevisionCandidateV1) {
  if (!candidate.decision) throw new OutlineRulesCopilotErrorV1('revisionSelectionNeeded')
  const option = candidate.plan.options.find(item => item.id === candidate.decision!.optionId)
  if (!option) throw new OutlineRulesCopilotErrorV1('revisionSelectionInvalid')
  const selected = new Set(candidate.decision.outlineNodeIds)
  const patches = option.patches.filter(patch => selected.has(patch.outlineNodeId))
  if (patches.length !== selected.size || !patches.length) throw new OutlineRulesCopilotErrorV1('revisionPatchInvalid')
  return patches
}

async function recoveryEvidenceHash(
  scope: WorkspaceScope,
  worldGroupId: number | null,
  snapshot: CharacterRevisionSnapshot,
): Promise<string> {
  const skill = resolveAgentSkillV1('outline', 'outline.character-revision')
  const writtenIds = new Set(snapshot.chapters.filter(chapter => chapter.written).map(chapter => chapter.chapterId))
  const [context, chapters] = await Promise.all([
    assembleContext({
      scope, projectId: scope.projectId, worldGroupId, chapterId: snapshot.lastWrittenChapterId,
      sourceKeys: skill.contextSourceKeys.filter(key => key !== 'manualText'),
    }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
  ])
  const written = chapters.filter(chapter => writtenIds.has(chapter.id ?? null))
    .sort((left, right) => left.id! - right.id!)
    .map(({ id, content, summary, continuityHandoff }) => ({ id, content, summary, continuityHandoff }))
  const hash = hashCanonicalValue({
    context: context.sourceEvidence,
    segments: context.segments.map(({ label, content }) => ({ label, content })),
    written,
  })
  return Dexie.currentTransaction ? Dexie.waitFor(hash) : hash
}

async function applyCandidate(input: {
  projectId: number
  scope?: WorkspaceScope
  snapshot: CharacterRevisionCopilotSnapshotV1
  candidate: CharacterRevisionCandidateV1
  recovery: boolean
  worldGroupId?: number | null
}): Promise<{ appliedOutlineNodeIds: number[]; alreadyAppliedOutlineNodeIds: number[] }> {
  const patches = selectedPatches(input.candidate)
  const fresh = await buildCharacterRevisionSnapshot(input.scope ?? input.projectId)
  if (!input.recovery) {
    const current = await readSnapshot({ projectId: input.projectId, scope: input.scope, request: input.snapshot.request })
    if (current.snapshot.serialized !== input.snapshot.serialized) throw new CharacterRevisionCopilotStaleError()
  }
  const currentByNode = new Map(fresh.chapters.map(chapter => [chapter.outlineNodeId, chapter]))
  const protectedThrough = effectiveProtectedThrough(fresh, input.snapshot.request.protectedThroughOrdinal)
  const anchors = new Set(input.snapshot.request.anchorNodeIds)
  const alreadyAppliedOutlineNodeIds: number[] = []
  for (const patch of patches) {
    const current = currentByNode.get(patch.outlineNodeId)
    if (!current || current.written || current.ordinal <= protectedThrough) throw new CharacterRevisionCopilotStaleError()
    if (anchors.has(patch.outlineNodeId) && patch.proposedTitle !== current.title) {
      throw new OutlineRulesCopilotErrorV1('revisionAnchorRename')
    }
    if (current.title === patch.proposedTitle && current.summary === patch.proposedSummary) {
      alreadyAppliedOutlineNodeIds.push(patch.outlineNodeId)
      continue
    }
    if (current.title !== patch.currentTitle || current.summary !== patch.currentSummary) {
      throw new CharacterRevisionCopilotStaleError()
    }
  }
  if (input.recovery) {
    const scope = input.scope ?? await resolveReadScopeLike(input.projectId)
    const current = (await readSnapshot({ projectId: input.projectId, scope, request: input.snapshot.request })).snapshot
    const originalByNode = new Map(input.snapshot.revision.chapters.map(chapter => [chapter.outlineNodeId, chapter]))
    const writtenByThisIntent = new Set(alreadyAppliedOutlineNodeIds)
    const projected = {
      ...current.revision,
      chapters: current.revision.chapters.map(chapter => {
        const original = originalByNode.get(chapter.outlineNodeId)
        return original && writtenByThisIntent.has(chapter.outlineNodeId)
          ? { ...chapter, title: original.title, summary: original.summary, outlineUpdatedAt: original.outlineUpdatedAt }
          : chapter
      }),
    }
    const expected = JSON.parse(input.snapshot.serialized)
    const actual = { ...JSON.parse(current.serialized), revision: projected }
    if (canonicalStringify(actual) !== canonicalStringify(expected)
      || !input.snapshot.recoveryEvidenceHash
      || await recoveryEvidenceHash(scope, input.worldGroupId ?? null, current.revision) !== input.snapshot.recoveryEvidenceHash) {
      throw new CharacterRevisionCopilotStaleError()
    }
    // Check all linked titles before writing any outline row.
    for (const patch of patches) {
      const chapterId = currentByNode.get(patch.outlineNodeId)?.chapterId
      if (chapterId == null || patch.proposedTitle === patch.currentTitle) continue
      const chapter = await db.chapters.get(chapterId)
      if (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })
        || (chapter.title !== patch.currentTitle && chapter.title !== patch.proposedTitle)) {
        throw new CharacterRevisionCopilotStaleError()
      }
    }
  }
  const appliedOutlineNodeIds: number[] = []
  for (const patch of patches) {
    if (alreadyAppliedOutlineNodeIds.includes(patch.outlineNodeId)) continue
    const current = currentByNode.get(patch.outlineNodeId)!
    const result = await adopt({
      projectId: input.projectId,
      scope: input.scope,
      worldGroupId: current.worldGroupId,
      target: 'outlineNodes',
      recordId: patch.outlineNodeId,
      mode: 'replace',
      data: { title: patch.proposedTitle, summary: patch.proposedSummary },
    })
    if (result.written.length !== 1 || result.skipped.length || result.unknown.length || result.typeErrors.length || result.fkErrors.length) {
      throw new OutlineRulesCopilotErrorV1('revisionNodeWrite', { id: patch.outlineNodeId })
    }
    appliedOutlineNodeIds.push(patch.outlineNodeId)
  }
  for (const patch of patches) {
    const current = currentByNode.get(patch.outlineNodeId)!
    if (current.chapterId == null || patch.proposedTitle === patch.currentTitle) continue
    const chapter = await db.chapters.get(current.chapterId)
    if (!chapter || chapter.projectId !== input.projectId) throw new CharacterRevisionCopilotStaleError()
    if (chapter.title === patch.proposedTitle) continue
    if (chapter.title !== patch.currentTitle) throw new CharacterRevisionCopilotStaleError()
    const chapterResult = await adopt({
      projectId: input.projectId,
      scope: input.scope,
      target: 'chapters',
      recordId: current.chapterId,
      mode: 'replace',
      data: { title: patch.proposedTitle },
    })
    if (chapterResult.written.length !== 1) throw new OutlineRulesCopilotErrorV1('revisionChapterSync', { id: current.chapterId })
  }
  return { appliedOutlineNodeIds, alreadyAppliedOutlineNodeIds }
}

export async function adoptRestoredCharacterRevisionCandidateV1(input: {
  projectId: number
  scope?: WorkspaceScope
  snapshot: CharacterRevisionCopilotSnapshotV1
  draft: string
}) {
  return applyCandidate({
    ...input,
    candidate: parseCharacterRevisionCandidateDraftV1(input.draft, input.snapshot),
    recovery: false,
  })
}

export async function repairPartialCharacterRevisionAdoptionV1(input: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId?: number | null
  snapshot: CharacterRevisionCopilotSnapshotV1
  draft: string
}) {
  return applyCandidate({
    ...input,
    candidate: parseCharacterRevisionCandidateDraftV1(input.draft, input.snapshot),
    recovery: true,
  })
}

export async function characterRevisionCandidateMatchesBusinessStateV1(input: {
  scope: WorkspaceScope
  snapshot: CharacterRevisionCopilotSnapshotV1
  draft: string
}): Promise<boolean> {
  const candidate = parseCharacterRevisionCandidateDraftV1(input.draft, input.snapshot)
  const patches = selectedPatches(candidate)
  const outlines = await readOwnedRows<any>(input.scope, 'outlineNodes', { owner: 'work' })
  const chapters = await readOwnedRows<any>(input.scope, 'chapters', { owner: 'work' })
  const outlineById = new Map(outlines.map(row => [row.id, row]))
  const chapterByOutline = new Map(chapters.map(row => [row.outlineNodeId, row]))
  return patches.every(patch => {
    const outline = outlineById.get(patch.outlineNodeId)
    if (!outline || outline.title !== patch.proposedTitle || outline.summary !== patch.proposedSummary) return false
    const original = input.snapshot.revision.chapters.find(item => item.outlineNodeId === patch.outlineNodeId)
    const chapter = chapterByOutline.get(patch.outlineNodeId)
    return original?.chapterId == null || patch.proposedTitle === original.title || chapter?.title === patch.proposedTitle
  })
}

export async function prepareCharacterRevisionCopilotV1(
  input: {
    locale?: LangCode
    promptExecution?: PromptExecutionOptionsV1
    projectId: number
    scope?: WorkspaceScope
    worldGroupId: number | null
    request: CharacterRevisionTaskInputV1
    authorRequest: string
    skillId?: AgentSkillId
    routingCategory?: string
    contextProfile?: AgentContextProfile
    configOverride?: AIConfig
    generationOverrides?: { temperature?: number; maxTokens?: number }
    contextCompressionRuntime?: AgentContextCompressionRuntimeV1
    signal?: AbortSignal
  },
  dependencies: CharacterRevisionCopilotDependenciesV1 = {},
): Promise<PreparedCharacterRevisionCopilotV1> {
  const prompt = captureOutlineRulesPromptV1('plot.character-revision', input)
  input = { ...input, ...(input.scope ? { scope: { ...input.scope } } : {}), ...(input.generationOverrides ? { generationOverrides: { ...input.generationOverrides } } : {}) }
  const locale = prompt.locale, t = outlineRulesGenerationTranslator(locale)
  const authorRequest = text(input.authorRequest, outlineCopilotLabelV1('revisionGoal'), 1_000)
  const request = parseCharacterRevisionTaskInputV1(input.request)
  const skill = resolveAgentSkillV1('outline', input.skillId ?? 'outline.character-revision')
  if (skill.executionMode !== 'character-revision') {
    throw new OutlineRulesCopilotErrorV1('revisionSkill')
  }
  await prepareCapturedOutlineRulesPromptV1(prompt)
  const project = await db.projects.get(input.projectId)
  if (!project) throw new OutlineRulesCopilotErrorV1('projectMissing')
  if (project.enableMultiWorld && input.worldGroupId == null) {
    throw new OutlineRulesCopilotErrorV1('revisionWorld')
  }
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const scope = readScope
  const before = await readSnapshot({ projectId: input.projectId, scope, request }, locale)
  const routingCategory = input.routingCategory ?? 'agent.outline.character-revision'
  const config = input.configOverride ?? resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory },
  ).config
  const contextProfile = input.contextProfile ?? 'balanced'
  const contextPolicy = resolveAgentContextPolicy(skill.contextTaskKind, contextProfile)
  const compression = input.contextCompressionRuntime
    ? createAgentContextCompressionSessionV1({
        locale,
        policy: skill.contextCompression,
        config,
        projectId: input.projectId,
        authorRequest,
        routingCategory,
        signal: input.signal,
        runtime: input.contextCompressionRuntime,
      })
    : undefined
  const worldGroupId = project.enableMultiWorld ? input.worldGroupId : null
  const frozenRecoveryEvidence = await recoveryEvidenceHash(scope, worldGroupId, before.snapshot.revision)
  const assembled = await assembleContext({
    locale,
    projectId: input.projectId,
    scope,
    worldGroupId: project.enableMultiWorld ? input.worldGroupId : null,
    chapterId: before.snapshot.revision.lastWrittenChapterId,
    subjectCharacterName: before.snapshot.request.characterName,
    modelConfig: config, provider: config.provider,
    model: config.model,
    sourceKeys: [...skill.contextSourceKeys],
    manualSourceText: before.manualSourceText,
    inputBudgetMaxTokens: contextPolicy.maxInputTokens,
    sourceBudgetScale: contextPolicy.sourceBudgetScale,
    sourceTransformer: compression?.sourceTransformer,
  })
  const after = await readSnapshot({ projectId: input.projectId, scope, request: before.snapshot.request }, locale)
  const verifiedRecoveryEvidence = await recoveryEvidenceHash(scope, worldGroupId, after.snapshot.revision)
  if (before.snapshot.serialized !== after.snapshot.serialized || frozenRecoveryEvidence !== verifiedRecoveryEvidence) {
    throw new CharacterRevisionCopilotStaleError()
  }
  after.snapshot.recoveryEvidenceHash = verifiedRecoveryEvidence
  const inputState = resolveAgentSkillInputStateV1(skill, [assembled])
  const contextEvidence = attachAgentContextInputStateV1(
    mergeContextEvidence(contextProfile, [assembled]),
    inputState,
  )
  const nodeInput: CharacterRevisionCopilotInputV1 = {
    ...(locale === 'zh-CN' ? {} : { instructionLocale: locale }),
    projectId: input.projectId,
    scope,
    worldGroupId: project.enableMultiWorld ? input.worldGroupId : null,
    authorRequest,
    inputGuidance: outlineRulesInputGuidance(locale, skill, inputState, () => buildAgentSkillInputGuidanceV1(skill, inputState)),
    assembled,
    snapshot: after.snapshot,
    config,
    routingCategory,
    generationOverrides: input.generationOverrides,
    signal: input.signal,
  }
  Object.assign(nodeInput, await freezeOutlineRulesPromptV1(prompt, {
    context: { revisionContext: nodeInput.assembled.text }, hardSystem: [nodeInput.inputGuidance, t('revision_hard')].join('\n\n'),
    authorInstruction: authorRequest, generationOverrides: input.generationOverrides, defaultTemperature: 0.25,
  }))
  const runRaw: PreparedCharacterRevisionCopilotV1['runRaw'] = dependencies.runAI
    ?? ((messages, result) => runCharacterRevisionModelV1(nodeInput, messages, result))
  const node = createCharacterRevisionCopilotNodeV1(nodeInput, { ...dependencies, runAI: runRaw })
  return {
    node,
    prepared: prepareGenerationNode(node, nodeInput),
    input: nodeInput,
    contextSources: contextEvidence.included,
    contextEvidence,
    snapshot: after.snapshot,
    label: t('labelRevision'),
    ...(nodeInput.promptExecutionEvidence ? { promptExecutionEvidence: nodeInput.promptExecutionEvidence } : {}),
    runRaw,
  }
}

function runCharacterRevisionModelV1(input: CharacterRevisionCopilotInputV1, messages: ChatMessage[], result?: ChatResult) {
  const receipt = withModelDispatchCheckV1(result, outlineRulesDispatchGuardV1('plot.character-revision', input))
  return chat(messages, input.config, {
    category: input.routingCategory,
    projectId: input.projectId,
    // B20a: only an explicit author limit caps the wire output; without one,
    // dispatch follows the bound connection's evidenced capacity (the old
    // fixed 12k application quota is gone).
    configOverrides: {
      ...(input.generationOverrides?.maxTokens != null
        ? { maxTokens: input.generationOverrides.maxTokens }
        : {}),
      temperature: input.generationOverrides?.temperature ?? 0.25,
    },
    contextOverflowPolicy: 'reject',
  }, input.signal, receipt)
}

export function createCharacterRevisionCopilotNodeV1(
  input: CharacterRevisionCopilotInputV1,
  dependencies: CharacterRevisionCopilotDependenciesV1 = {},
): PreparedCharacterRevisionCopilotV1['node'] {
  const content = captureOutlineRulesContentV1(input.instructionLocale ?? 'zh-CN')
  const beforeDispatch = outlineRulesDispatchGuardV1('plot.character-revision', input)
  const readCurrent = dependencies.readCurrent ?? (async () => (
    await readSnapshot({ projectId: input.projectId, scope: input.scope, request: input.snapshot.request })
  ).snapshot)
  const runAI = dependencies.runAI ?? (messages => runCharacterRevisionModelV1(input, messages))
  return {
    id: `agent.outline.character-revision:${input.projectId}:${input.snapshot.serialized.length}`,
    kind: 'outline.character-revision',
    editableInput: true,
    assembleInput: buildMessages,
    run: async messages => {
      await beforeDispatch?.()
      return parseCharacterRevisionModelReplyV1(await runAI(messages), input.snapshot, content)
    },
    gate: output => {
      const issues = candidateIssues(output)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: async output => {
      const current = await readCurrent()
      if (current.serialized !== input.snapshot.serialized) throw new CharacterRevisionCopilotStaleError()
      return applyCandidate({
        projectId: input.projectId,
        scope: input.scope,
        snapshot: input.snapshot,
        candidate: output,
        recovery: false,
      })
    },
  }
}

export function parseCharacterRevisionModelReplyV1(
  raw: string, snapshot: CharacterRevisionCopilotSnapshotV1, content: LangCode | OutlineRulesContentSnapshotV1 = 'zh-CN',
): CharacterRevisionCandidateV1 {
  const plan = parseCharacterRevisionPlanDraftV1(raw, snapshot.revision, snapshot.request, content)
  return carryStructuredOutputEvidenceV1(plan, { version: 1 as const, plan, decision: null })
}
