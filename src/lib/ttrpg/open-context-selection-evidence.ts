import { instructionBodySourceV1, instructionBudgetRowV1 } from './open-context-instructions'
import type { ResourcePresentationEvidenceV1 } from '../context-gateway/resource-presentation'
import { ttrpgOpenRuntimeFixedInstructionV1, type TtrpgOpenFixedInstructionKindV1 } from './open-runtime-messages'
import { isLangCode, type LangCode } from '../../i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../i18n/project-copy'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { hashProductProductionValueV2 } from '../product-production/hash'
import { estimateTokens } from '../ai/context-budget'
/** Verify P7 against the exact retained request and actual reads, never a caller's copied hash. */
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { parseTtrpgContextBudgetReceiptV1 } from './context-budget'
import { ttrpgOpenContextConsumerForPurposeV1, ttrpgOpenModelPurposeForSkillV1 } from './open-model-purpose-contract'
import type { TtrpgOpenInputEvidenceV1 } from './open-input-evidence'
import type { AgentRunSnapshotV1 } from '../agent/run/event-store'
import type { WorkspaceScope } from '../types'
import type { TtrpgOpenModelCallV1 } from './open-model-calls'
import { readProductRuntimeState } from '../product/runtime-core'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { loadTtrpgOpenModelContextV1 } from './open-model-purpose'
import { CONTEXT_SOURCE_BY_KEY } from '../registry/context-sources'
import { projectFrozenAgentSkillDefinitionV1 } from '../agent/execution-binding'
import { selectTtrpgOpenContextResourcesV1 } from './open-context-selection'
import { ttrpgOpenPublicSituationMessagesV1 } from './open-public-situation-prompt'
import { ttrpgOpenEntityModelMessagesV1, reviewTtrpgOpenEntityModelDeliveryV1, TTRPG_OPEN_ENTITY_MODEL_INPUT_V1 } from './open-entity-model-contract'
import { selectTtrpgOpenCommonOracleInventoryV1, ttrpgOpenCommonOracleMessagesV1 } from './open-common-oracle-delivery'
import { TTRPG_OPEN_COMMON_ORACLE_INPUT_V1 } from './open-common-oracle-request'

/** Decode the known project message frame, keeping arbitrary author text verbatim. */
export function readTtrpgOpenRuntimeUserInputV1(message: string, packet: string, locale?: LangCode): string | undefined {
  let prefix = '【真人输入】\n', suffix = `\n\n【角色授权上下文】\n${packet}`
  if (locale !== undefined) {
    const parts = projectCopyTranslator(locale).parts('/source_8a92f34c4b8c9734f94893cb', {p0: '', p1: packet})
    const slots = parts.flatMap((part, index) => part.kind === 'parameter' && part.name === 'p0' ? [index] : [])
    if (slots.length !== 1) throw new Error('I18N_TTRPG_MESSAGE_FRAME_INVALID')
    prefix = parts.slice(0, slots[0]).map(part => part.text).join('')
    suffix = parts.slice(slots[0] + 1).map(part => part.text).join('')
  }
  return message.length >= prefix.length + suffix.length && message.startsWith(prefix) && message.endsWith(suffix)
    ? message.slice(prefix.length, suffix.length ? -suffix.length : undefined) : undefined
}

export async function verifyTtrpgOpenContextSelectionEvidenceV1(input: {
  scope: WorkspaceScope; sessionId: number; actorKey: string; skillId: string; stepId: string
  evidence: TtrpgOpenInputEvidenceV1; snapshot: AgentRunSnapshotV1; bodies: Readonly<Record<string, string>>
  sourceKeys: readonly string[]; mode: 'reserve' | 'dispatch' | 'finish'; call?: TtrpgOpenModelCallV1
}) {
  const e = input.evidence, receipt = e.contextSelection
  const modern = input.sourceKeys.some(key => /Context$/.test(key) || key === 'ttrpgOpenCommonOracleInput' || key === 'ttrpgOpenEntityInput' || key === 'ttrpgOpenBriefInput' || key === 'ttrpgOpenSituationInput' || key === 'ttrpgOpenPublicSituationInput')
  const rendered = JSON.parse(input.bodies[e.preflight.promptHash]) as { contextSelection?: unknown; instructionLocale?: LangCode; messages: Array<{ role: string; content: string }> }
  const locale = rendered.instructionLocale
  if (locale !== undefined) {
    if (!isLangCode(locale)) throw new Error('I18N_TTRPG_INSTRUCTION_LOCALE_INVALID')
    await prepareProjectCopyLocale(locale)
  }
  if (!modern) {
    if (receipt !== undefined || e.contextAssembly !== undefined || rendered.contextSelection !== undefined) throw new SfProjectCopyError("/source_3c7254b90cee352e95b485c8", '[ttrpg-context] 历史协议不可伪装新情境回执')
    return
  }
  if (!receipt || canonicalStringify(rendered.contextSelection) !== canonicalStringify(receipt)) throw new SfProjectCopyError("/source_fc1751d6af31c286a445369d", '[ttrpg-context] 情境回执没有绑定原始请求字节')
  if (canonicalStringify(e.contextAssembly) !== canonicalStringify({ schema: 'storyforge.ttrpg-context-assembly', version: 1,
    eventType: 'ttrpg.context.assembled', receiptHash: receipt.receiptHash })) throw new SfProjectCopyError("/source_da30ebbce8c591719247eaaa", '[ttrpg-context] E14 装配记录与原请求回执不一致')
  const { receiptHash, ...body } = receipt
  const definition = ttrpgOpenModelPurposeForSkillV1(input.skillId), binding = input.snapshot.contract.executionBindings?.find(binding => binding.stepId === input.stepId)
  if (binding?.instructionLocale !== undefined && binding.instructionLocale !== locale) throw new Error('I18N_TTRPG_INSTRUCTION_LOCALE_INVALID')
  if (definition.purpose === 'common-oracle-interpret' && canonicalStringify(rendered.messages) !== canonicalStringify(ttrpgOpenCommonOracleMessagesV1(e.preflight.contextPacket.content, locale))) throw new SfProjectCopyError("/source_1ee75462a96d8b5cbccc9c98", '共同事实原消息夹带登记共同资料之外的文本')
  if (definition.purpose === 'entity-proposal') {
    if (!input.call?.entityProposal || canonicalStringify(rendered.messages) !== canonicalStringify(ttrpgOpenEntityModelMessagesV1(e.preflight.contextPacket.content, locale))) throw new SfProjectCopyError("/source_377fdef832b83060f02470b4", '[ttrpg-entity] 原实体请求夹带登记资料之外的消息')
    reviewTtrpgOpenEntityModelDeliveryV1(input.call.entityProposal, e.preflight.artifacts.filter(ref => ref.role === 'source-snapshot').map(ref => {
      const wrapper = JSON.parse(input.bodies[ref.contentHash]) as { content: string }
      return { sourceKey: ref.sourceKey, resourceKey: ref.resourceKey, content: wrapper.content }
    }))
  }
  if (definition.purpose === 'public-situation-proposal'
    && canonicalStringify(rendered.messages) !== canonicalStringify(ttrpgOpenPublicSituationMessagesV1(e.preflight.contextPacket.content, locale))) {
    throw new SfProjectCopyError("/source_9ea6840d13126a645d851000", '[ttrpg-public-situation] 原始公开请求夹带登记资料之外的消息')
  }
  const baseline = input.snapshot.contract.scope.runtime
  if (receipt.schema !== 'storyforge.ttrpg-open-context-selection' || receipt.version !== 1
    || receiptHash !== await hashCanonicalValue(body) || receipt.consumer !== ttrpgOpenContextConsumerForPurposeV1(definition.purpose)
    || receipt.baseSequence !== baseline?.baseSequence || receipt.baseStateHash !== baseline?.stateHash
    || !Number.isSafeInteger(receipt.budgetTokens) || receipt.budgetTokens < 1
    || !binding || binding.version !== 2) throw new SfProjectCopyError("/source_fd92cbb6aba935d5d3633ab7", '[ttrpg-context] 情境回执、目的或冻结进度不一致')
  parseTtrpgContextBudgetReceiptV1(receipt.tokenBudget); parseTtrpgContextBudgetReceiptV1(receipt.resourceCountBudget)
  const selected = e.selector.selected.map(row => ({ resourceKey: row.resourceKey, sourceKey: row.sourceKey, contentHash: row.contentHash }))
  const expected = receipt.selected.map(({ resourceKey, sourceKey, contentHash }) => ({ resourceKey, sourceKey, contentHash }))
  const sort = (rows: typeof selected) => rows.sort((a, b) => a.resourceKey < b.resourceKey ? -1 : a.resourceKey > b.resourceKey ? 1 : 0)
  if (canonicalStringify(sort(selected)) !== canonicalStringify(sort(expected)) || new Set(expected.map(row => row.resourceKey)).size !== expected.length) throw new SfProjectCopyError("/source_d7e5cc3542e14d7f5fc1664f", '[ttrpg-context] 情境计划与真实读取或硬预算不一致')
  const translatedSources = new Set<string>()
  for (const row of receipt.selected) {
    const ref = e.preflight.artifacts.find(ref => ref.role === 'source-snapshot' && ref.sourceKey === row.sourceKey && ref.resourceKey === row.resourceKey)
    if (!ref) throw new SfProjectCopyError("/source_1a9a118e7c9f3230b11325f7", '[ttrpg-context] 情境条目缺少真实读取工件')
    const wrapper = JSON.parse(input.bodies[ref.contentHash]) as { content: string; presentation?: ResourcePresentationEvidenceV1 }
    const display = wrapper.presentation?.read
    if (display && display.contentHash !== display.canonicalReadHash) {
      if (display.locale !== locale || display.canonicalReadHash !== row.contentHash || !instructionBodySourceV1(row.sourceKey)) {
        throw new Error('I18N_TTRPG_INSTRUCTION_LOCALE_INVALID')
      }
      translatedSources.add(row.sourceKey)
    }
    if (estimateTokens(wrapper.content) !== row.tokens) throw new SfProjectCopyError("/source_bc34113133a5d70f85eca64e", '[ttrpg-context] 情境条目的实际 token 证据不一致')
  }
  if (input.mode === 'finish') return
  const runtime = parseTtrpgRuntimeStateV2((await readProductRuntimeState(input.sessionId)).ttrpg)
  if (!runtime?.openRun) throw new SfProjectCopyError("/source_aeda16834c90330f826b2322", '[ttrpg-context] 原团局已关闭')
  const context = await loadTtrpgOpenModelContextV1({ ...input, skillId: input.skillId })
  const user = rendered.messages.filter(message => message.role === 'user')
  let rawInput: string
  if (definition.purpose === 'common-oracle-interpret') rawInput = TTRPG_OPEN_COMMON_ORACLE_INPUT_V1
  else if (definition.purpose === 'entity-proposal') rawInput = TTRPG_OPEN_ENTITY_MODEL_INPUT_V1
  else if (definition.purpose === 'public-situation-proposal') {
    const grant = runtime.openRun.coordination.epochs.find(e => e.epochKey === runtime.openRun!.coordination.activeEpochKey)?.publicSituation
    if (!grant || canonicalStringify(rendered.messages) !== canonicalStringify(ttrpgOpenPublicSituationMessagesV1(e.preflight.contextPacket.content, locale))) {
      throw new SfProjectCopyError("/source_ea1a37568b9d37644a7c7e68", '[ttrpg-public-situation] 消息不得附加登记资料之外的私域输入')
    }
    rawInput = grant.basis.sharedRequest.text
  } else {
    const originalInput = user.length === 1 ? readTtrpgOpenRuntimeUserInputV1(user[0].content, e.preflight.contextPacket.content, locale) : undefined
    if (originalInput === undefined) throw new SfProjectCopyError("/source_0608f277b36c2c1a0e37ea86", '[ttrpg-context] 原始模型消息与实际 Gateway 内容不一致')
    const fixedKind: TtrpgOpenFixedInstructionKindV1 | undefined = input.call?.oracleInterpretation?.runtimeReferencePolicy ? 'oracle-instance'
      : input.call?.supportSlot?.runtimeReferencePolicy ? 'normalization-instance' : undefined
    if (fixedKind && originalInput !== ttrpgOpenRuntimeFixedInstructionV1(fixedKind, locale)) throw new Error('I18N_TTRPG_INSTRUCTION_INPUT_MISMATCH')
    rawInput = fixedKind ? ttrpgOpenRuntimeFixedInstructionV1(fixedKind) : originalInput
  }
  const inventory = []
  for (const sourceKey of input.sourceKeys) {
    const provider = CONTEXT_SOURCE_BY_KEY.get(sourceKey)?.resources
    if (!provider) throw new SfProjectCopyError("/source_e0e91760e1d65361a78d7fac", '[ttrpg-context] 正式情境来源已缺失')
    let cursor: string | undefined
    do {
      // Recompute only presentations in the frozen request. Earlier calls
      // retain their original token counts even after the UI switches.
      const page = await provider.listMetadata({ scope: { ...input.scope, productRuntimeSessionId: input.sessionId,
        runtimeActorKey: input.actorKey }, limit: 1000, cursor, locale: translatedSources.has(sourceKey) ? locale : undefined })
      inventory.push(...page.items.map(instructionBudgetRowV1))
      cursor = page.nextCursor ?? undefined
    } while (cursor)
  }
  const oracleSourceRef = input.call?.commonOracle?.oracleSourceRef ?? input.call?.oracleInterpretation?.oracleSourceRef ?? input.call?.supportSlot?.oracleSourceRef
  if (definition.purpose === 'common-oracle-interpret') {
    const grant = runtime.openRun.coordination.epochs.find(row => row.epochKey === input.call?.authorizationEpochKey)?.commonOracle
    if (!grant) throw new SfProjectCopyError("/source_03e2ab85b2e75a232d006c47", '共同事实情境缺少准确原授权')
    const selected = await selectTtrpgOpenCommonOracleInventoryV1(inventory, grant.basis)
    inventory.splice(0, inventory.length, ...selected)
  }
  if (definition.purpose === 'entity-proposal') {
    if (!('epochInputRevision' in context) || !input.call?.entityProposal) throw new SfProjectCopyError("/source_61a6b2935aae95e8c104726d", '[ttrpg-entity] 缺少原实体来源选择')
    const selected = (await import('./open-entity-context')).selectTtrpgOpenEntityModelResourcesV1(context, inventory, input.call.entityProposal)
    inventory.splice(0, inventory.length, ...selected)
  }
  if (definition.actorRole === 'gm' && definition.purpose !== 'common-oracle-interpret' && definition.purpose !== 'entity-proposal' && definition.purpose !== 'kp-narration' && definition.purpose !== 'stage-brief' && definition.purpose !== 'situation-proposal' && definition.purpose !== 'public-situation-proposal') {
    const oracleSuffix = `:oracle.${await hashProductProductionValueV2(oracleSourceRef)}`
    // The runtime owner already validates the exact Oracle/review hash and slot.
    const reviewSuffix = input.call?.supportSlot ? `:review.${await hashProductProductionValueV2(input.call.supportSlot.sourceRef)}` : null
    const filtered = inventory.filter(row => row.sourceKey !== 'ttrpgOpenGmOracleInput' || row.priority === 'must-read'
      || row.resourceKey.endsWith(oracleSuffix) || reviewSuffix && row.resourceKey.endsWith(reviewSuffix))
    inventory.splice(0, inventory.length, ...filtered.map(row => row.sourceKey === 'ttrpgOpenGmOracleInput' ? { ...row, priority: 'must-read' as const } : row))
  }
  const recomputed = await selectTtrpgOpenContextResourcesV1({ ...input, purpose: definition.purpose, runtime, context, inventory, rawInput,
    oracleSourceRef, skill: projectFrozenAgentSkillDefinitionV1(binding), budgetTokens: receipt.budgetTokens })
  const toolVersion = /^agent-read-tools-v(\d+)/.exec(binding.toolSchemaVersion ?? '')
  const legacyTokenSelection = toolVersion !== null && Number(toolVersion[1]) < 25
  // A retained request keeps its exact selected bytes and quota-era receipt.
  // Revalidate its current owner/source hashes below, without replanning those
  // old bytes using the newly uncapped selector. Trigger and purpose checks stay exact.
  const normalize = (value: typeof receipt) => ({ ...value, receiptHash: '', baseSequence: 0, baseStateHash: '',
    ...(legacyTokenSelection ? {selected: receipt.selected, tokenBudget: receipt.tokenBudget, resourceCountBudget: receipt.resourceCountBudget} : {}),
  })
  if (canonicalStringify(normalize(recomputed.receipt)) !== canonicalStringify(normalize(receipt))) throw ((sfErrorP0) => new SfProjectCopyError("/source_d2f3f18c440969098881a5e6", `[ttrpg-context] 情境触发、预算或派发历史已经 stale: ${sfErrorP0}`, {p0: sfErrorP0}))(`${(Object.keys(normalize(receipt)).filter(key => canonicalStringify(Reflect.get(normalize(receipt), key)) !== canonicalStringify(Reflect.get(normalize(recomputed.receipt), key))).join(','))}`)
}
