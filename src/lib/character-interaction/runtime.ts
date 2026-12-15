import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {chatTurnAudienceGuidanceV2} from './narrative-audience'
import {selectChatHistoryActorContextV1} from './history-actor-context'
import {validateFrozenChatSourceUnitsV1} from './source-unit-runtime'
import {assertChatResolutionEvidenceSourcesV1} from './resolution-evidence'
import {assertChatInquirySettlementSourcesV1} from './inquiry-settlement'
import {assertChatInquirySourcesV1} from './narrative-inquiry'
import {assertChatSceneTransitionSourcesV1} from './narrative-scene-transition'
import {assertChatPlayerPauseSourcesV1} from './narrative-player-pause'
import {chatMemoryCorrectionContextV1, type ChatMemoryCorrectionContextV1} from './memory-correction-context'
import {assertChatMemoryReconciliationSourcesV1} from './memory-reconciliation'
import {assertChatResponseRetrievableV1, isChatMessageRetrievableV1, requireChatRetrievalMessageV1, setChatMessageRetrievalV1} from './narrative-retrieval'
import {updateChatMessageEditDraftV1} from './narrative-edit-contract'
import {isChatPrivateCharacterKeyV1} from './private-character'
import type {
  FrozenInteractionCharacterProfile,
  FrozenInteractionSceneTemplate,
  InteractionRelationshipRule,
  InteractionMemoryKind,
  InteractionRuntimeKnowledge,
  InteractionRuntimeMemory,
  InteractionRuntimeMessage,
  InteractionRuntimeProfile,
  InteractionRuntimeRelationship,
  InteractionRuntimeScene,
  InteractionRuntimeSceneTemplate,
  InteractionRuntimeThread,
  InteractionRelationshipChange,
  RuntimeMemoryStatus,
  ProductRuntimeEvent,
  CharacterInteractionRuntimeState,
} from '../types'
import type { FrozenChatSourceProjectionV1 } from '../types/character-interaction'
import { isSha256Hash } from '../product-production/hash'
import type { FrozenChatNarrativeV1 } from '../types/chat-narrative'
import { chatNarrativeViewV1, createChatNarrativeStateV1, parseChatNarrativeStateV1, parseFrozenChatNarrativeV1, rebaseChatNarrativeStateV1, type ChatNarrativeViewV1 } from './narrative-contract'
import {assertChatControlHandoffSourcesV1} from './control-handoff-state'
import {applyReviewedChatControlHandoffV1} from './control-handoff-contract'
import { applyChatNarrativeActionV1, applyReviewedChatNarrativeActionV1, interruptChatNarrativeTriggerV1, requestChatNarrativeTriggerV1 } from './narrative-actions'
import { applyChatSituationV1 } from './narrative-situations'
import {chatRelationshipEvidenceV1} from './narrative-relationships'
import {selectChatContextWindowV1, supportsChatCorrectionContextV1, type ChatContextSelectionV1} from './context-selection'
import {interactionMessageVisibleTo as visibleTo} from './message-visibility'
import {hasChatMemoryContentReviewV1, interactionMemoryForContextV1, parseChatMemoryReceiptV1} from './memory-review-contract'
import {requiredChatCommitmentKeysV1} from './commitment-context'
import {assertChatCommitmentSourcesV1, chatVisibleCommitmentsV1} from './narrative-commitments'

type JsonObject = Record<string, unknown>

const MEMORY_KINDS = new Set<InteractionMemoryKind>([
  'scene-summary',
  'key-memory',
  'commitment',
  'secret',
  'conflict',
  'gift',
])
const MEMORY_STATUSES = new Set(['proposed', 'accepted', 'rejected', 'superseded', 'disabled', 'revoked'])
const KNOWLEDGE_STATUSES = new Set<RuntimeMemoryStatus>(['known', 'mistaken', 'forgotten'])

function isObject(value: unknown): value is JsonObject {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): string {
  const result = String(value ?? '').trim()
  if (!result || result.length > maximum) throw ((sfErrorP013) => new SfProjectCopyError("/source_2a545dbf835200608291dcec", `${sfErrorP013}无效。`, {p0: sfErrorP013}))(sfCopyParameter(label))
  return result
}

function nullableText(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): string | null {
  if (value == null) return null
  return text(value, label, maximum)
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) {
    throw ((sfErrorP012) => new SfProjectCopyError("/source_2a545dbf835200608291dcec", `${sfErrorP012}无效。`, {p0: sfErrorP012}))(sfCopyParameter(label))
  }
  return Number(value)
}

function finite(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isFinite(value) || Number(value) < minimum || Number(value) > maximum) {
    throw ((sfErrorP011) => new SfProjectCopyError("/source_2a545dbf835200608291dcec", `${sfErrorP011}无效。`, {p0: sfErrorP011}))(sfCopyParameter(label))
  }
  return Number(value)
}

function strings(value: unknown, label: string | SfProjectCopyFragment, maximum = 200): string[] {
  if (!Array.isArray(value)) throw ((sfErrorP010) => new SfProjectCopyError("/source_18c43e15943c0d027cbd979c", `${sfErrorP010}必须是数组。`, {p0: sfErrorP010}))(sfCopyParameter(label))
  const result = value.map(item => text(item, label, maximum))
  if (new Set(result).size !== result.length) throw ((sfErrorP09) => new SfProjectCopyError("/source_241e2fc2a68f2fa28708956a", `${sfErrorP09}不能重复。`, {p0: sfErrorP09}))(sfCopyParameter(label))
  return result
}

function optionalStrings(value: unknown, label: string | SfProjectCopyFragment, maximum = 200): string[] | null {
  return value == null ? null : strings(value, label, maximum)
}

function assertUnique(values: readonly string[], label: string | SfProjectCopyFragment): void {
  if (new Set(values).size !== values.length) throw ((sfErrorP08) => new SfProjectCopyError("/source_241e2fc2a68f2fa28708956a", `${sfErrorP08}不能重复。`, {p0: sfErrorP08}))(sfCopyParameter(label))
}

function profile(value: unknown): InteractionRuntimeProfile {
  if (!isObject(value)) throw new SfProjectCopyError("/source_29b75b26fd4919565602a75a", '互动角色快照必须是对象。')
  return {
    participantKey: text(value.participantKey, new SfProjectCopyText("/source_3512eef87b33dc41c991959e",'互动角色 key'), 160),
    // Portable WorldRelease resource keys include the release hash, semantic
    // coordinate and record hash; 160 bytes is too short for a valid identity.
    characterKey: text(value.characterKey, new SfProjectCopyText("/source_babe25d6a0acab9d552078ee",'互动角色实体 key'), 500),
    name: text(value.name, new SfProjectCopyText("/source_9b9556de598661b7f366f157",'互动角色名称'), 240),
    roleLabel: text(value.roleLabel, new SfProjectCopyText("/source_a389a6b119f50b426ddb3eb2",'互动角色定位'), 500),
    voiceRules: text(value.voiceRules, new SfProjectCopyText("/source_12f12ea1e21394bb49f667c9",'互动角色语气规则'), Number.POSITIVE_INFINITY),
    maxMemoryEntries: integer(value.maxMemoryEntries, new SfProjectCopyText("/source_e6bd56d60126f6564d39c2bb",'互动角色记忆上限'), 1, 500),
  }
}

function relationshipRule(value: unknown): InteractionRelationshipRule {
  if (!isObject(value)) throw new SfProjectCopyError("/source_db8e828768dfeee48c6e933b", '互动关系规则必须是对象。')
  const dimensionKey = text(value.dimensionKey, new SfProjectCopyText("/source_6a64bf8347b9bdfdeb5a26ec",'关系规则维度'), 160) as InteractionRelationshipRule['dimensionKey']
  if (!['trust', 'closeness', 'wariness', 'respect'].includes(dimensionKey)) {
    throw new SfProjectCopyError("/source_8f862bdb6041dfd9bc99740e", '关系规则维度无效。')
  }
  const delta = finite(value.delta, new SfProjectCopyText("/source_76cc5411e7d7c4550830ea8b",'关系规则变化量'), -1_000_000, 1_000_000)
  if (delta === 0) throw new SfProjectCopyError("/source_9636a5bd040c9d8b26d7afc2", '关系规则变化量不能为零。')
  return {
    ruleKey: text(value.ruleKey, new SfProjectCopyText("/source_408a582db0d62c5ded786684",'关系规则 key'), 160),
    label: text(value.label, new SfProjectCopyText("/source_551775ee0faf01d7207eb519",'关系规则名称'), 240),
    playerText: text(value.playerText, new SfProjectCopyText("/source_46e67cfd14514dc61495a045",'关系规则玩家选项'), 1_000),
    fromParticipantKey: text(value.fromParticipantKey, new SfProjectCopyText("/source_35b914ab5bc0bdaa4d2f272d",'关系规则来源角色'), 160),
    toParticipantKey: text(value.toParticipantKey, new SfProjectCopyText("/source_19cf48f1a5794754ef93716b",'关系规则目标角色'), 160),
    dimensionKey,
    delta,
    reason: text(value.reason, new SfProjectCopyText("/source_4281b3a68c7e7e6d0e589a85",'关系规则理由'), Number.POSITIVE_INFINITY),
    significantEventKey: nullableText(value.significantEventKey, new SfProjectCopyText("/source_17c95eb50912e8843c869962",'关系规则重大事件'), 160),
  }
}

function sceneTemplate(value: unknown): InteractionRuntimeSceneTemplate {
  if (!isObject(value)) throw new SfProjectCopyError("/source_e76acd5b86ed0401850a5610", '互动场景模板必须是对象。')
  const relationshipRules = Array.isArray(value.relationshipRules)
    ? value.relationshipRules.map(relationshipRule)
    : []
  assertUnique(relationshipRules.map(item => item.ruleKey), new SfProjectCopyText("/source_6c20cbb9ebb111699b34060f",'互动关系规则 key'))
  return {
    sceneKey: text(value.sceneKey, new SfProjectCopyText("/source_3ce6170c08a0947851f2cf63",'互动场景 key'), 160),
    title: text(value.title, new SfProjectCopyText("/source_2f0774a8465efab30a2da158",'互动场景标题'), 240),
    purpose: text(value.purpose, new SfProjectCopyText("/source_bf3d7690b69afa5ab0977320",'互动场景目的'), 4_000),
    location: text(value.location, new SfProjectCopyText("/source_97a80d4a9394f95055b95cfc",'互动场景地点'), 1_000),
    timeLabel: text(value.timeLabel, new SfProjectCopyText("/source_1b671e962e1c03d54f8997ee",'互动场景时间'), 1_000),
    participantKeys: strings(value.participantKeys, new SfProjectCopyText("/source_d061168b9f466c7d69722891",'互动场景参与者'), 160),
    publicKnowledgeKeys: strings(value.publicKnowledgeKeys, new SfProjectCopyText("/source_64b069925b860ee94a51c41d",'公开知识 key'), 160),
    goals: strings(value.goals, new SfProjectCopyText("/source_df642975bae00dbecfe547bc",'互动场景目标'), 2_000),
    endingConditions: strings(value.endingConditions, new SfProjectCopyText("/source_cd09036194028ff867a0cf93",'互动场景结束条件'), 2_000),
    safetyBoundaries: strings(value.safetyBoundaries, new SfProjectCopyText("/source_388a5a5bf191683b06b0d72c",'互动场景安全边界'), 2_000),
    relationshipRules,
    openingNodeKey: nullableText(value.openingNodeKey, new SfProjectCopyText("/source_f13a3f20d8430ff0fdb91460",'互动场景开场节点'), 160),
    endingNodeKey: nullableText(value.endingNodeKey, new SfProjectCopyText("/source_549a66c5366e2c1b693138f4",'互动场景结束节点'), 160),
    maxTurns: integer(value.maxTurns, new SfProjectCopyText("/source_5933d2e725f3839e28d30851",'互动场景最大回合'), 1, 10_000),
    directorBudget: integer(value.directorBudget, new SfProjectCopyText("/source_d3e6c3139a55519f4c768fd7",'互动场景导演预算'), 0, 1_000_000),
  }
}

function scene(value: unknown): InteractionRuntimeScene {
  if (!isObject(value)) throw new SfProjectCopyError("/source_038884bdc34078705de58b37", '互动场景状态必须是对象。')
  const template = sceneTemplate(value)
  const status = String(value.status ?? '')
  if (status !== 'active' && status !== 'ended') throw new SfProjectCopyError("/source_378ec9151dbde708c2b54faf", '互动场景状态无效。')
  return {
    ...template,
    sceneId: text(value.sceneId, new SfProjectCopyText("/source_4a325628c19e46037128bc1b",'互动场景 ID'), 200),
    status,
    activeParticipantKeys: strings(value.activeParticipantKeys, new SfProjectCopyText("/source_4fc519aeb27acd2f1f826345",'当前参与者'), 160),
    startedAtSequence: integer(value.startedAtSequence, new SfProjectCopyText("/source_c1074276764eb3f611bb6514",'场景开始序号'), Number.MIN_SAFE_INTEGER),
    endedAtSequence: value.endedAtSequence == null
      ? null
      : integer(value.endedAtSequence, new SfProjectCopyText("/source_73ba4b9fbd850cfa473c06f6",'场景结束序号'), Number.MIN_SAFE_INTEGER),
    playerTurns: integer(value.playerTurns, new SfProjectCopyText("/source_f5c96121c6cb0de1d3d859d0",'场景玩家回合'), 0, template.maxTurns),
  }
}

function message(value: unknown): InteractionRuntimeMessage {
  if (!isObject(value)) throw new SfProjectCopyError("/source_2ae8808fe8c5cd2b992cc2b5", '互动消息必须是对象。')
  const role = String(value.role ?? '')
  if (role !== 'player' && role !== 'character' && role !== 'system') throw new SfProjectCopyError("/source_9296c03b98c599a6838d1713", '互动消息角色无效。')
  if (value.playerConversation !== undefined && (role !== 'player' || value.playerConversation !== 'private' && value.playerConversation !== 'present' || !Array.isArray(value.audienceKeys))) throw new SfProjectCopyError("/source_e507b62f0d5c6f7fd6e842d4", '玩家对话范围标记无效。')
  return {
    messageId: text(value.messageId, new SfProjectCopyText("/source_ee5ae65a19cf3c4030b702b5",'互动消息 ID'), 200),
    eventSequence: integer(value.eventSequence, new SfProjectCopyText("/source_a6c7e475c6845ad5e581696a",'互动消息事件序号'), Number.MIN_SAFE_INTEGER),
    role,
    ...(value.playerConversation === undefined ? {} : {playerConversation: value.playerConversation as 'private' | 'present'}),
    speakerKey: text(value.speakerKey, new SfProjectCopyText("/source_3dfefd1d2581c8efe080cdc7",'互动消息说话者'), 160),
    audienceKeys: optionalStrings(value.audienceKeys, new SfProjectCopyText("/source_e5ab1938a8a00b270a7c1952",'互动消息听众'), 160),
    text: text(value.text, new SfProjectCopyText("/source_c0db6df399ae272d710b4849",'互动消息文本'), Number.POSITIVE_INFINITY),
    replyToSequence: value.replyToSequence == null
      ? null
      : integer(value.replyToSequence, new SfProjectCopyText("/source_8e3e30f41498bd393b151132",'互动回复目标序号'), Number.MIN_SAFE_INTEGER),
    supersededBySequence: value.supersededBySequence == null
      ? null
      : integer(value.supersededBySequence, new SfProjectCopyText("/source_43e030aeb2a7c7a09284427a",'互动消息替代序号'), Number.MIN_SAFE_INTEGER),
  }
}

function knowledge(value: unknown): InteractionRuntimeKnowledge {
  if (!isObject(value)) throw new SfProjectCopyError("/source_2e7fce7ea1112916ac12c0c0", '互动知识必须是对象。')
  const status = String(value.status ?? '') as RuntimeMemoryStatus
  if (!KNOWLEDGE_STATUSES.has(status)) throw new SfProjectCopyError("/source_612e183d3857d82fad5ca3a2", '互动知识状态无效。')
  return {
    knowledgeKey: text(value.knowledgeKey, new SfProjectCopyText("/source_f95701c08dc76ac021243360",'互动知识 key'), 160),
    participantKey: text(value.participantKey, new SfProjectCopyText("/source_ab239a2b382a4a591d663a8c",'互动知识角色'), 160),
    content: text(value.content, new SfProjectCopyText("/source_13f94d887ffb257246501555",'互动知识内容'), Number.POSITIVE_INFINITY),
    status,
    importance: integer(value.importance, new SfProjectCopyText("/source_df951eb5211732e785b788fd",'互动知识重要度'), 0, 100),
    sourceEventSequence: integer(value.sourceEventSequence, new SfProjectCopyText("/source_398f94f5d4ba0b4ee3af3d1e",'互动知识来源序号'), Number.MIN_SAFE_INTEGER),
  }
}

function memory(value: unknown): InteractionRuntimeMemory {
  if (!isObject(value)) throw new SfProjectCopyError("/source_54cd0c766067b6c587ca5367", '互动记忆必须是对象。')
  const kind = String(value.kind ?? '') as InteractionMemoryKind
  const status = String(value.status ?? '') as InteractionRuntimeMemory['status']
  if (!MEMORY_KINDS.has(kind)) throw new SfProjectCopyError("/source_8ba00ecf5d56bf67e4880559", '互动记忆类型无效。')
  if (!MEMORY_STATUSES.has(status)) throw new SfProjectCopyError("/source_6235ccb477a72934514a4f88", '互动记忆状态无效。')
  if (value.authorship !== undefined && value.authorship !== 'player-correction') throw new SfProjectCopyError("/source_d5fb580c4467921cba2a256c", '互动记忆内容来源无效。')
  if (value.playerPinned !== undefined && value.playerPinned !== true) throw new SfProjectCopyError("/source_a4f78e2acfa83a8f44ea3329", '记忆固定设置无效。')
  return {
    memoryId: text(value.memoryId, new SfProjectCopyText("/source_385005d22fd042ff2dfc0361",'互动记忆 ID'), 200),
    participantKey: text(value.participantKey, new SfProjectCopyText("/source_4cf2562aa6ad389e834f4153",'互动记忆角色'), 160),
    kind,
    content: text(value.content, new SfProjectCopyText("/source_1c5b5a3afd0a3d45346a8c5a",'互动记忆内容'), Number.POSITIVE_INFINITY),
    importance: integer(value.importance, new SfProjectCopyText("/source_52309de2a27bdf75a57e5267",'互动记忆重要度'), 0, 100),
    sourceEventSequences: strings(value.sourceEventSequences, new SfProjectCopyText("/source_61e5814a73a7e79fe595e3b2",'互动记忆来源序号'))
      .map(item => integer(Number(item), new SfProjectCopyText("/source_61e5814a73a7e79fe595e3b2",'互动记忆来源序号'), Number.MIN_SAFE_INTEGER)),
    evidenceExcerpt: text(value.evidenceExcerpt, new SfProjectCopyText("/source_e68e5d4586696e10a208b027",'互动记忆证据摘录'), Number.POSITIVE_INFINITY),
    status,
    proposalSequence: integer(value.proposalSequence, new SfProjectCopyText("/source_52592b19ef52d435de8a0939",'互动记忆提议序号'), Number.MIN_SAFE_INTEGER),
    decisionSequence: value.decisionSequence == null
      ? null
      : integer(value.decisionSequence, new SfProjectCopyText("/source_7b476b9146fde636b48be69b",'互动记忆决定序号'), Number.MIN_SAFE_INTEGER),
    supersededByMemoryId: nullableText(value.supersededByMemoryId, new SfProjectCopyText("/source_de3e421cbd600945ff81c6eb",'替代记忆 ID'), 200),
    ...(value.authorship === 'player-correction' ? {authorship: 'player-correction' as const} : {}),
    ...(value.contentReview === undefined ? {} : {contentReview: parseChatMemoryReceiptV1(value.contentReview)}),
    ...(value.playerPinned === true ? {playerPinned: true as const} : {}),
  }
}

function relationship(value: unknown): InteractionRuntimeRelationship {
  if (!isObject(value)) throw new SfProjectCopyError("/source_4ec695b7309869a53588b176", '互动关系必须是对象。')
  const minimum = finite(value.minimum, new SfProjectCopyText("/source_ba60516c5f3ea31aed83570e",'关系下限'), -1_000_000, 1_000_000)
  const maximum = finite(value.maximum, new SfProjectCopyText("/source_4269bbc1a3d3b949a8433f2e",'关系上限'), minimum, 1_000_000)
  return {
    fromParticipantKey: text(value.fromParticipantKey, new SfProjectCopyText("/source_d9ad2e9c559c0837f7b8abb3",'关系来源角色'), 160),
    toParticipantKey: text(value.toParticipantKey, new SfProjectCopyText("/source_fc44bae346b6b14c038f1d49",'关系目标角色'), 160),
    dimensionKey: text(value.dimensionKey, new SfProjectCopyText("/source_cd926d8cb8addca3596d3ddb",'关系维度 key'), 160),
    label: text(value.label, new SfProjectCopyText("/source_fb9aebde8fdfff6f4c314d66",'关系维度名称'), 240),
    minimum,
    maximum,
    value: finite(value.value, new SfProjectCopyText("/source_2a50f3ba0ebb2c47cff7f3dd",'关系值'), minimum, maximum),
    largeChangeThreshold: finite(value.largeChangeThreshold, new SfProjectCopyText("/source_f002a617591ff2944dcc4814",'关系大幅变化阈值'), 0, maximum - minimum),
    lastChangedSequence: integer(value.lastChangedSequence, new SfProjectCopyText("/source_a08577b01492e7bd48debfa9",'关系最后变化序号'), Number.MIN_SAFE_INTEGER),
  }
}

function relationshipChange(value: unknown): InteractionRelationshipChange {
  if (!isObject(value)) throw new SfProjectCopyError("/source_08c794c30f06dbd249094f92", '互动关系历史必须是对象。')
  return {
    eventSequence: integer(value.eventSequence, new SfProjectCopyText("/source_6c62982b591487da6a5d53a8",'关系变化序号'), Number.MIN_SAFE_INTEGER),
    fromParticipantKey: text(value.fromParticipantKey, new SfProjectCopyText("/source_98bb0d35282a612d4eab2e4d",'关系变化来源角色'), 160),
    toParticipantKey: text(value.toParticipantKey, new SfProjectCopyText("/source_48bb2d96c2520e21bada82d9",'关系变化目标角色'), 160),
    dimensionKey: text(value.dimensionKey, new SfProjectCopyText("/source_002e1d72aaad774b04342efd",'关系变化维度'), 160),
    before: finite(value.before, new SfProjectCopyText("/source_07cbe460b882da3bdeabf1a7",'关系变化前值'), -1_000_000, 1_000_000),
    after: finite(value.after, new SfProjectCopyText("/source_28c0ee365f956962fc07a839",'关系变化后值'), -1_000_000, 1_000_000),
    delta: finite(value.delta, new SfProjectCopyText("/source_c7d5d98a0ab3ec88f0d0949f",'关系变化量'), -1_000_000, 1_000_000),
    reason: text(value.reason, new SfProjectCopyText("/source_5179afe21341da5f077826d6",'关系变化理由'), Number.POSITIVE_INFINITY),
    ruleKey: text(value.ruleKey, new SfProjectCopyText("/source_dd727aa200d826212a1e3542",'关系变化规则'), 160),
    sourceEventSequence: integer(value.sourceEventSequence, new SfProjectCopyText("/source_2657980cb8ae3fc87bfcda5e",'关系变化来源序号'), Number.MIN_SAFE_INTEGER),
    significantEventKey: nullableText(value.significantEventKey, new SfProjectCopyText("/source_59867811935ce7d5cba8c2da",'重大事件 key'), 160),
  }
}

function thread(value: unknown): InteractionRuntimeThread {
  if (!isObject(value)) throw new SfProjectCopyError("/source_d90e84eb76146d31442e3da1", '互动线索必须是对象。')
  const status = String(value.status ?? '')
  if (status !== 'open' && status !== 'resolved') throw new SfProjectCopyError("/source_82ddb2bcb45c5a0baed8ad69", '互动线索状态无效。')
  return {
    threadKey: text(value.threadKey, new SfProjectCopyText("/source_a9eb7d5fc8f43068b205768f",'互动线索 key'), 160),
    title: text(value.title, new SfProjectCopyText("/source_953b2cfb3bba2b787204c132",'互动线索标题'), 1_000),
    status,
    openedSequence: integer(value.openedSequence, new SfProjectCopyText("/source_7f2d99c5d35f0dfa892cf544",'互动线索开启序号'), Number.MIN_SAFE_INTEGER),
    resolvedSequence: value.resolvedSequence == null
      ? null
      : integer(value.resolvedSequence, new SfProjectCopyText("/source_1e63ec871c15fbea42c93c92",'互动线索解决序号'), Number.MIN_SAFE_INTEGER),
  }
}

export function parseFrozenChatSourceV1(value: unknown, participantKeys: readonly string[], characterKeys: readonly string[]): FrozenChatSourceProjectionV1 {
  if (!isObject(value) || value.schema !== 'storyforge.chat-runtime-source' || (value.version !== 1 && value.version !== 2 && value.version !== 3 && value.version !== 4 && value.version !== 5 && value.version !== 6)
    || Object.keys(value).sort().join(',') !== (value.version === 6 ? 'backgroundSources,knowledge,playerCharacterSource,playerRole,privateCharacterSources,projectionHash,schema,sourceUnits,version,worldReleaseHash' : value.version === 5 ? 'backgroundSources,knowledge,playerCharacterSource,playerRole,privateCharacterSources,projectionHash,schema,version,worldReleaseHash' : value.version === 3 || value.version === 4 ? 'backgroundSources,knowledge,playerCharacterSource,playerRole,projectionHash,schema,version,worldReleaseHash' : value.version === 2 ? 'backgroundSources,knowledge,playerRole,projectionHash,schema,version,worldReleaseHash' : 'knowledge,playerRole,projectionHash,schema,version,worldReleaseHash')
    || !isSha256Hash(value.projectionHash) || !isSha256Hash(value.worldReleaseHash)
    || typeof value.playerRole !== 'string'
    || !Array.isArray(value.knowledge) || value.knowledge.length > 2000) throw new SfProjectCopyError("/source_b43d2faa76ed80f402e11412", '角色资料运行投影无效')
  const background = new Map<string, NonNullable<FrozenChatSourceProjectionV1['backgroundSources']>[number]>()
  const authored = new Map<string, string>()
  if (value.version === 5 || value.version === 6) {
    if (!Array.isArray(value.privateCharacterSources) || value.version === 5 && !value.privateCharacterSources.length || value.privateCharacterSources.length > 8) throw new SfProjectCopyError("/source_bb18496fe8ac76d153b23c6e", '体验新角色来源数量无效')
    for (const source of value.privateCharacterSources) {
      if (!isObject(source) || Object.keys(source).sort().join(',') !== 'resourceKey,sourceHash' || !isChatPrivateCharacterKeyV1(source.resourceKey)
        || !characterKeys.includes(source.resourceKey) || authored.has(source.resourceKey) || !isSha256Hash(source.sourceHash)) throw new SfProjectCopyError("/source_f29d5c641af6029fe391e18e", '体验新角色来源身份或证据无效')
      authored.set(source.resourceKey, source.sourceHash)
    }
  }
  if (characterKeys.some(key => isChatPrivateCharacterKeyV1(key) && !authored.has(key))) throw new SfProjectCopyError("/source_c593cf95c26ef397a857da3f", '体验新角色缺少独立来源身份')
  const playerSource = value.version === 3 || value.version === 4 || value.version === 5 || value.version === 6 ? value.playerCharacterSource : undefined
  if ((value.version === 3 || (value.version === 4 || value.version === 5 || value.version === 6) && playerSource !== null) && (!isObject(playerSource) || Object.keys(playerSource).sort().join(',') !== 'resourceKey,sourceHash'
    || typeof playerSource.resourceKey !== 'string' || !playerSource.resourceKey.trim() || playerSource.resourceKey.length > 500
    || isChatPrivateCharacterKeyV1(playerSource.resourceKey) || characterKeys.includes(playerSource.resourceKey) || !isSha256Hash(playerSource.sourceHash))) throw new SfProjectCopyError("/source_232426e4db972baaa4d3f702", '玩家人物来源身份或证据无效')
  const playerSourceKey = isObject(playerSource) ? String(playerSource.resourceKey) : undefined
  if (value.version === 2 || value.version === 3 || value.version === 4 || value.version === 5 || value.version === 6) {
    if (!Array.isArray(value.backgroundSources) || value.backgroundSources.length > 128) throw new SfProjectCopyError("/source_3dcc3ef1619993fbe235476f", '背景资料来源数量无效')
    for (const source of value.backgroundSources) {
      if (!isObject(source) || Object.keys(source).sort().join(',') !== (Object.prototype.hasOwnProperty.call(source, 'relatedResourceKeys') ? 'relatedResourceKeys,resourceKey,resourceKind,sourceHash' : 'resourceKey,resourceKind,sourceHash')
        || typeof source.resourceKey !== 'string' || !source.resourceKey || source.resourceKey.length > 500
        || isChatPrivateCharacterKeyV1(source.resourceKey) || background.has(source.resourceKey) || characterKeys.includes(source.resourceKey) || source.resourceKey === playerSourceKey || !isSha256Hash(source.sourceHash)
        || typeof source.resourceKind !== 'string' || !/^[a-z][a-z-]{0,63}$/.test(source.resourceKind)
        || ['character', 'world', 'world-link', 'codex-category'].includes(source.resourceKind)) throw new SfProjectCopyError("/source_ad8fa9dd3f7fe0c2709939c6", '背景资料来源身份或证据无效')
      if (Object.prototype.hasOwnProperty.call(source, 'relatedResourceKeys') && (!['character-relation', 'relation'].includes(source.resourceKind)
        || !Array.isArray(source.relatedResourceKeys) || !source.relatedResourceKeys.length || source.relatedResourceKeys.length > 2
        || source.relatedResourceKeys.some(key => typeof key !== 'string' || !key || key.length > 500)
        || new Set(source.relatedResourceKeys).size !== source.relatedResourceKeys.length)) throw new SfProjectCopyError("/source_d907d464b6af5943c41c96ce", '关系背景的便携来源端点无效')
      background.set(source.resourceKey, source as unknown as NonNullable<FrozenChatSourceProjectionV1['backgroundSources']>[number])
    }
  }
  const allowed = new Set(['player', ...participantKeys])
  const known = new Set<string>()
  const ranges = new Map<string, Array<{start: number; end: number}>>()
  for (const seed of value.knowledge) {
    if (!isObject(seed) || typeof seed.key !== 'string' || !seed.key || seed.key.length > 160 || known.has(seed.key)
      || Object.keys(seed).sort().join(',') !== ((value.version === 4 || value.version === 5 || value.version === 6) && Object.prototype.hasOwnProperty.call(seed, 'discovery') ? 'audienceKeys,content,discovery,key,source' : 'audienceKeys,content,key,source')
      || typeof seed.content !== 'string' || !seed.content
      || !Array.isArray(seed.audienceKeys) || !seed.audienceKeys.length && !(value.version === 6 && isObject(seed.source) && seed.source.unit) && !((value.version === 4 || value.version === 5 || value.version === 6) && seed.discovery)
      || seed.audienceKeys.some(key => typeof key !== 'string' || !allowed.has(key))
      || new Set(seed.audienceKeys).size !== seed.audienceKeys.length
      || !isObject(seed.source) || !characterKeys.includes(String(seed.source.resourceKey)) && !background.has(String(seed.source.resourceKey)) && seed.source.resourceKey !== playerSourceKey
      || Object.keys(seed.source).sort().join(',') !== (value.version === 6 && Object.prototype.hasOwnProperty.call(seed.source, 'unit') ? 'pointer,purpose,resourceKey,sourceHash,unit' : Object.prototype.hasOwnProperty.call(seed.source, 'textRange')
        ? 'pointer,purpose,resourceKey,sourceHash,textRange' : 'pointer,purpose,resourceKey,sourceHash')
      || !isSha256Hash(seed.source.sourceHash) || typeof seed.source.pointer !== 'string' || !seed.source.pointer.startsWith('/') || seed.source.pointer.length > 1000
      || !['identity', 'motivation', 'voice', 'knowledge'].includes(String(seed.source.purpose))) {
      throw new SfProjectCopyError("/source_0c3962d92670d6b7c547a144", '角色资料来源或可见性无效')
    }
    if (seed.source.unit !== undefined && (value.version !== 6 || !isObject(seed.source.unit) || Object.keys(seed.source.unit).sort().join(',') !== 'fragmentKey,unitKey'
      || typeof seed.source.unit.fragmentKey !== 'string' || !seed.source.unit.fragmentKey || seed.source.unit.fragmentKey.length > 1000
      || typeof seed.source.unit.unitKey !== 'string' || !/^[a-z][a-z0-9-]{0,79}$/.test(seed.source.unit.unitKey))) throw new SfProjectCopyError("/source_7a5cc0815b3f792d7aa64b09", '事实单位来源身份无效')
    if (seed.discovery !== undefined) {
      const rule = seed.discovery
      if (value.version !== 4 && value.version !== 5 && value.version !== 6 || seed.source.purpose !== 'knowledge' || !isObject(rule)
        || Object.keys(rule).sort().join(',') !== 'actorKeys,condition,prerequisiteKnowledgeKeys'
        || typeof rule.condition !== 'string' || !rule.condition.trim()
        || !Array.isArray(rule.actorKeys) || !rule.actorKeys.length || rule.actorKeys.length > 8
        || rule.actorKeys.some(key => typeof key !== 'string' || !participantKeys.includes(key) || (seed.audienceKeys as string[]).includes(key))
        || new Set(rule.actorKeys).size !== rule.actorKeys.length
        || !Array.isArray(rule.prerequisiteKnowledgeKeys) || !rule.prerequisiteKnowledgeKeys.length || rule.prerequisiteKnowledgeKeys.length > 200
        || rule.prerequisiteKnowledgeKeys.some(key => typeof key !== 'string' || !key || key.length > 160 || key === seed.key)
        || new Set(rule.prerequisiteKnowledgeKeys).size !== rule.prerequisiteKnowledgeKeys.length) throw new SfProjectCopyError("/source_1534620512cc62fbf2403cb7", '世界隐情发现来源授权无效')
    }
    if (authored.has(String(seed.source.resourceKey)) && authored.get(String(seed.source.resourceKey)) !== seed.source.sourceHash) throw new SfProjectCopyError("/source_7938a0d2596997a7a60d08e3", '体验新角色资料的来源证据不一致')
    if (background.has(String(seed.source.resourceKey)) && (seed.source.purpose !== 'knowledge'
      || background.get(String(seed.source.resourceKey))!.sourceHash !== seed.source.sourceHash)) throw new SfProjectCopyError("/source_b45e79ba37363bbd2f069a36", '背景资料不能替代人物身份且必须保持来源证据')
    if (seed.source.resourceKey === playerSourceKey && (!['identity', 'knowledge'].includes(String(seed.source.purpose))
      || (playerSource as Record<string, unknown>).sourceHash !== seed.source.sourceHash)) throw new SfProjectCopyError("/source_f5fbdd176143d39fc1c58d31", '玩家资料不能成为 AI 动机或口吻且必须保持来源证据')
    if (Object.prototype.hasOwnProperty.call(seed.source, 'textRange')) {
      const range = seed.source.textRange
      let original: unknown
      try { original = JSON.parse(seed.content) } catch { throw new SfProjectCopyError("/source_6d0f948d4c7f7cd84a061520", '角色原文片段不是合法文本') }
      if (!isObject(range) || Object.keys(range).sort().join(',') !== 'end,start'
        || !Number.isSafeInteger(range.start) || !Number.isSafeInteger(range.end)
        || Number(range.start) < 0 || Number(range.end) <= Number(range.start)
        || typeof original !== 'string' || original.length !== Number(range.end) - Number(range.start)) {
        throw new SfProjectCopyError("/source_6d6e45473df0b283135c6bee", '角色原文片段范围与正文不一致')
      }
      const groupKey = JSON.stringify([seed.source.resourceKey, seed.source.pointer])
      const previous = ranges.get(groupKey) ?? []
      const current = {start: Number(range.start), end: Number(range.end)}
      if (previous.some(r => current.start < r.end && current.end > r.start)) throw new SfProjectCopyError("/source_1d71641aca2bc310a8846295", '角色原文片段范围重复或重叠')
      ranges.set(groupKey, [...previous, current])
    }
    known.add(seed.key)
  }
  for (const seed of value.knowledge) if (seed.discovery) {
    for (const key of seed.discovery.prerequisiteKnowledgeKeys) {
      const prerequisite = value.knowledge.find(item => item.key === key)
      if (!prerequisite || prerequisite.source.purpose !== 'knowledge'
        || seed.discovery.actorKeys.some((actor: string) => !prerequisite.audienceKeys.includes(actor))) throw new SfProjectCopyError("/source_3309147dfc62a6d8263b077a", '世界隐情的发现前提缺少角色可知原文依据')
    }
  }
  if (value.version === 6) validateFrozenChatSourceUnitsV1(value as unknown as FrozenChatSourceProjectionV1, participantKeys, characterKeys)
  return structuredClone(value) as unknown as FrozenChatSourceProjectionV1
}

function chatRelationSubjects(keys: readonly string[] | undefined, participants: readonly string[], characters: readonly string[]) {
  return keys?.map(key => {const participant = participants[characters.indexOf(key)]; return participant ? `${participant}（${key}）` : key})
}

function formatChatSourceKnowledge(seed: FrozenChatSourceProjectionV1['knowledge'][number], subjectKey?: string, relatedResourceKeys?: readonly string[]): string {
  const labels = {identity: '身份资料', motivation: '目标和动机（意愿，不代表已经发生）', voice: '语言资料', knowledge: '已知资料'}
  // The audience owns the knowledge; the subject owns the described trait.
  // Keeping these distinct prevents public facts about B becoming A's identity.
  const range = seed.source.textRange
  return `【${labels[seed.source.purpose]}；${subjectKey ? `所属角色=${subjectKey}${isChatPrivateCharacterKeyV1(seed.source.resourceKey) ? '；来源=本体验新角色' : ''}` : `世界背景来源=${seed.source.resourceKey}${relatedResourceKeys?.length ? `；关联人物来源=${relatedResourceKeys.join('、')}` : ''}`}；字段=${seed.source.pointer}${range ? `；原文区间=[${range.start},${range.end})` : ''}】${seed.content}`
}

/** Build the only release-entry projection for character interaction. */
export function createInitialInteractionState(input: {
  playerKey?: string
  profiles: readonly FrozenInteractionCharacterProfile[]
  sceneTemplates: readonly FrozenInteractionSceneTemplate[]
  chatSource?: FrozenChatSourceProjectionV1
  chatNarrative?: FrozenChatNarrativeV1
}): CharacterInteractionRuntimeState {
  const playerKey = input.playerKey?.trim() || 'player'
  if (input.chatNarrative !== undefined && playerKey !== 'player') throw new SfProjectCopyError("/source_4c350d05d37d0d9ef23ff2ac", '叙事情境的玩家身份标识必须为 player')
  const profiles: InteractionRuntimeProfile[] = input.profiles.map(item => ({
    participantKey: item.participantKey,
    characterKey: item.characterKey,
    name: item.name,
    roleLabel: item.roleLabel,
    voiceRules: item.voiceRules,
    maxMemoryEntries: item.maxMemoryEntries,
  }))
  const participantKeys = new Set(profiles.map(item => item.participantKey))
  if (participantKeys.has(playerKey)) throw new SfProjectCopyError("/source_5d9e582b8132b53c0f86fb9d", '玩家 key 不能与互动角色重复。')
  const sceneTemplates: InteractionRuntimeSceneTemplate[] = input.sceneTemplates.map(item => ({
    ...structuredClone(item),
    relationshipRules: structuredClone(item.relationshipRules ?? []),
  }))
  const knowledgeByParticipant = new Map<string, InteractionRuntimeKnowledge>()
  const contentByKey = new Map<string, string>()
  const remember = (knowledgeKey: string, targetKey: string, content: string, importance: number) => {
    const knownContent = contentByKey.get(knowledgeKey)
    if (knownContent != null && knownContent !== content) {
      throw ((sfErrorP07) => new SfProjectCopyError("/source_c1c44208ce312b648e03818f", `初始知识 ${sfErrorP07} 内容冲突。`, {p0: sfErrorP07}))(`${(knowledgeKey)}`)
    }
    contentByKey.set(knowledgeKey, content)
    const mapKey = `${knowledgeKey}\u0000${targetKey}`
    const current = knowledgeByParticipant.get(mapKey)
    knowledgeByParticipant.set(mapKey, {
      knowledgeKey,
      participantKey: targetKey,
      content,
      status: 'known',
      importance: Math.max(current?.importance ?? 0, importance),
      sourceEventSequence: 0,
    })
  }
  for (const source of input.profiles) {
    for (const seed of source.initialKnowledge) {
      const targets = seed.visibility === 'public'
        ? [playerKey, ...participantKeys]
        : [source.participantKey]
      for (const target of targets) remember(seed.key, target, seed.content, seed.importance)
    }
  }
  if (input.chatSource) {
    const projected = parseFrozenChatSourceV1(input.chatSource, [...participantKeys], profiles.map(p => p.characterKey))
    for (const scene of sceneTemplates) for (const knowledgeKey of scene.publicKnowledgeKeys) {
      const source = projected.knowledge.find(k => k.key === knowledgeKey)
      if (source && [playerKey, ...scene.participantKeys].some(viewer => !source.audienceKeys.includes(viewer))) {
        throw new SfProjectCopyError("/source_9ebd6c96cc12b188edf0aac9", '场景公开知识不能扩大已确认资料的知情范围。')
      }
    }
    for (const seed of projected.knowledge) for (const target of seed.audienceKeys) {
      const subject = profiles.find(item => item.characterKey === seed.source.resourceKey)
      const mappedPlayer = projected.playerCharacterSource
      remember(seed.key, target, formatChatSourceKnowledge(seed, seed.source.resourceKey === mappedPlayer?.resourceKey ? 'player' : subject?.participantKey,
        chatRelationSubjects(projected.backgroundSources?.find(source => source.resourceKey === seed.source.resourceKey)?.relatedResourceKeys,
          [...participantKeys, ...(mappedPlayer ? ['player'] : [])], [...profiles.map(p => p.characterKey), ...(mappedPlayer ? [mappedPlayer.resourceKey] : [])])), 100)
    }
    if (!input.chatNarrative && projected.playerRole.trim()) for (const target of [playerKey, ...participantKeys]) {
      remember('chat.player-role', target, `玩家确认的虚构角色身份：${projected.playerRole}`, 100)
    }
  }
  const state: CharacterInteractionRuntimeState = {
    schema: 'storyforge.character-interaction',
    version: 1,
    playerKey,
    profiles,
    sceneTemplates,
    activeScene: null,
    sceneHistory: [],
    messages: [],
    knowledge: [...knowledgeByParticipant.values()],
    memories: [],
    relationships: input.profiles.flatMap(item => item.relationshipDimensions.map(dimension => ({
      fromParticipantKey: item.participantKey,
      toParticipantKey: playerKey,
      dimensionKey: dimension.key,
      label: dimension.label,
      minimum: dimension.minimum,
      maximum: dimension.maximum,
      value: dimension.initial,
      largeChangeThreshold: dimension.largeChangeThreshold,
      lastChangedSequence: 0,
    }))),
    relationshipHistory: [],
    threads: [],
    totalPlayerTurns: 0,
    remainingDirectorBudget: 0,
  }
  if (input.chatNarrative !== undefined) {
    if (!input.chatSource) throw new SfProjectCopyError("/source_8990436687248eaf1c924318", '主动叙事情境需要已确认的角色资料投影')
    const content = parseFrozenChatNarrativeV1(input.chatNarrative, {source: input.chatSource,
      participantKeys: profiles.map(p => p.participantKey), characterKeys: profiles.map(p => p.characterKey), sceneKeys: sceneTemplates.map(s => s.sceneKey)})
    state.chatNarrative = createChatNarrativeStateV1(content)
  }
  return parseInteractionState(state)!
}

export function parseInteractionState(value: unknown): CharacterInteractionRuntimeState | null {
  if (value == null) return null
  if (!isObject(value) || value.schema !== 'storyforge.character-interaction' || value.version !== 1) {
    throw new SfProjectCopyError("/source_32932f457693a70ae643baef", '不支持的角色互动状态。')
  }
  if (!Array.isArray(value.profiles) || !Array.isArray(value.sceneTemplates)
    || !Array.isArray(value.sceneHistory) || !Array.isArray(value.messages)
    || !Array.isArray(value.knowledge) || !Array.isArray(value.memories)
    || !Array.isArray(value.relationships) || !Array.isArray(value.relationshipHistory)
    || !Array.isArray(value.threads)) {
    throw new SfProjectCopyError("/source_400a430650d31176a741ddfa", '角色互动状态集合无效。')
  }
  const result: CharacterInteractionRuntimeState = {
    schema: 'storyforge.character-interaction',
    version: 1,
    playerKey: text(value.playerKey, new SfProjectCopyText("/source_062ddd36f54c01ec3dae8d62",'玩家 key'), 160),
    profiles: value.profiles.map(profile),
    sceneTemplates: value.sceneTemplates.map(sceneTemplate),
    activeScene: value.activeScene == null ? null : scene(value.activeScene),
    sceneHistory: value.sceneHistory.map(scene),
    messages: value.messages.map(message),
    knowledge: value.knowledge.map(knowledge),
    memories: value.memories.map(memory),
    relationships: value.relationships.map(relationship),
    relationshipHistory: value.relationshipHistory.map(relationshipChange),
    threads: value.threads.map(thread),
    totalPlayerTurns: integer(value.totalPlayerTurns, new SfProjectCopyText("/source_99c94a41eabcb8a8e11b83ae",'互动总玩家回合'), 0),
    remainingDirectorBudget: integer(value.remainingDirectorBudget, new SfProjectCopyText("/source_7575ebb020574398337388ec",'互动导演剩余预算'), 0),
  }
  assertUnique(result.profiles.map(item => item.participantKey), new SfProjectCopyText("/source_3512eef87b33dc41c991959e",'互动角色 key'))
  assertUnique(result.sceneTemplates.map(item => item.sceneKey), new SfProjectCopyText("/source_dabfa649bbfd3f8d21085a79",'互动场景模板 key'))
  assertUnique(result.messages.map(item => item.messageId), new SfProjectCopyText("/source_ee5ae65a19cf3c4030b702b5",'互动消息 ID'))
  assertUnique(result.memories.map(item => item.memoryId), new SfProjectCopyText("/source_385005d22fd042ff2dfc0361",'互动记忆 ID'))
  assertUnique(result.threads.map(item => item.threadKey), new SfProjectCopyText("/source_a9eb7d5fc8f43068b205768f",'互动线索 key'))
  assertUnique(result.relationships.map(relationshipKey), new SfProjectCopyText("/source_6f2b5d90c93176a58b1e2c51",'互动关系维度'))
  if (value.chatNarrative !== undefined) {
    if (result.playerKey !== 'player') throw new SfProjectCopyError("/source_4c350d05d37d0d9ef23ff2ac", '叙事情境的玩家身份标识必须为 player')
    result.chatNarrative = parseChatNarrativeStateV1(value.chatNarrative, {
      participantKeys: result.profiles.map(p => p.participantKey), characterKeys: result.profiles.map(p => p.characterKey), sceneKeys: result.sceneTemplates.map(s => s.sceneKey),
    })
  }
  for (const id of result.chatNarrative?.excludedMessageIds ?? []) requireChatRetrievalMessageV1(result, id)
  assertChatPlayerPauseSourcesV1(result)
  assertChatSceneTransitionSourcesV1(result)
  assertChatCommitmentSourcesV1(result)
  assertChatMemoryReconciliationSourcesV1(result)
  assertChatInquirySourcesV1(result)
  assertChatInquirySettlementSourcesV1(result)
  assertChatResolutionEvidenceSourcesV1(result)
  assertChatControlHandoffSourcesV1(result)
  return result
}

function relationshipKey(value: Pick<InteractionRuntimeRelationship, 'fromParticipantKey' | 'toParticipantKey' | 'dimensionKey'>): string {
  return `${value.fromParticipantKey}\u0000${value.toParticipantKey}\u0000${value.dimensionKey}`
}

function payload(event: ProductRuntimeEvent): JsonObject {
  const parsed: unknown = JSON.parse(event.payloadJson)
  if (!isObject(parsed)) throw ((sfErrorP06) => new SfProjectCopyError("/source_0579f37d1c36e160ea9cdd30", `互动事件 ${sfErrorP06} 载荷必须是对象。`, {p0: sfErrorP06}))(`${(event.type)}`)
  return parsed
}

function verifyEnvelope(event: ProductRuntimeEvent, body: JsonObject): void {
  const commandId = text(body.commandId, new SfProjectCopyText("/source_ba4fdb59686f4cde07608881",'互动命令 ID'), 200)
  const baseSequence = integer(body.baseSequence, new SfProjectCopyText("/source_3d2fdb4cac561aa6213a3a69",'互动命令基线序号'), 0)
  const baseStateHash = text(body.baseStateHash, new SfProjectCopyText("/source_f85fbec7a942553e40c52f80",'互动命令状态哈希'), 64)
  if (!/^[a-zA-Z0-9._:-]+$/.test(commandId) || !/^[a-f0-9]{64}$/.test(baseStateHash)) {
    throw new SfProjectCopyError("/source_ca4027773db6404933a7bd83", '互动命令信封无效。')
  }
  if (event.commandId !== commandId || event.baseSequence !== baseSequence
    || event.baseStateHash !== baseStateHash || baseSequence !== event.sequence - 1) {
    throw new SfProjectCopyError("/source_cebf7adf77da518f33b2029a", '互动命令信封与事件位置不一致。')
  }
}

function requireInteraction(state: CharacterInteractionRuntimeState | null): CharacterInteractionRuntimeState {
  if (!state) throw new SfProjectCopyError("/source_5bc13dffd300b3fd3353ce9d", '当前会话没有角色互动状态。')
  return state
}

function requireScene(state: CharacterInteractionRuntimeState): InteractionRuntimeScene {
  if (!state.activeScene || state.activeScene.status !== 'active') throw new SfProjectCopyError("/source_5150dc2098fbd467dce7b045", '当前没有进行中的互动场景。')
  return state.activeScene
}

function requireParticipant(state: CharacterInteractionRuntimeState, participantKey: string): InteractionRuntimeProfile {
  const result = state.profiles.find(item => item.participantKey === participantKey)
  if (!result) throw ((sfErrorP05) => new SfProjectCopyError("/source_e8754927a5e01aaab253dafa", `互动角色不存在: ${sfErrorP05}`, {p0: sfErrorP05}))(`${(participantKey)}`)
  return result
}

function requireEvidence(
  state: CharacterInteractionRuntimeState,
  participantKey: string,
  sourceEventSequences: number[],
  evidenceExcerpt: string,
): InteractionRuntimeMessage[] {
  if (sourceEventSequences.length === 0) throw new SfProjectCopyError("/source_569e3d788570665c4708518f", '互动事实必须引用至少一条真实消息。')
  const sources = sourceEventSequences.map(sequence => {
    const source = state.messages.find(item => item.eventSequence === sequence)
    if (!source || source.supersededBySequence != null || !visibleTo(source, participantKey)) {
      throw new SfProjectCopyError("/source_593a0028b048fb3ea52894ea", '互动事实引用了不存在、已替代或角色不可见的消息。')
    }
    return source
  })
  if (!sources.some(source => source.text.includes(evidenceExcerpt))) {
    throw new SfProjectCopyError("/source_50e1f2e2b5bf474758ede0b9", '互动事实证据摘录无法在引用消息中验证。')
  }
  return sources
}

function parseAudience(value: unknown, state: CharacterInteractionRuntimeState): string[] | null {
  const audience = optionalStrings(value, new SfProjectCopyText("/source_e5ab1938a8a00b270a7c1952",'互动消息听众'), 160)
  if (audience == null) return null
  for (const key of audience) {
    if (key !== state.playerKey) requireParticipant(state, key)
  }
  return audience
}

/** New narrative player messages freeze their actual audience at the event
 * boundary. Old events retain their original null/public semantics; replay
 * must never reinterpret already saved model inputs or checkpoint hashes. */
function playerMessageAudience(body: Record<string, unknown>, state: CharacterInteractionRuntimeState): string[] | null {
  if (body.playerAudienceVersion !== undefined && body.playerAudienceVersion !== 1 && body.playerAudienceVersion !== 2) throw new SfProjectCopyError("/source_80cc975a27d5c83a3877ccef", '玩家消息听众版本不受支持。')
  const audience = parseAudience(body.audienceKeys, state)
  if (!state.chatNarrative || body.playerAudienceVersion === undefined) return audience
  const active = requireScene(state).activeParticipantKeys
  if (audience?.some(key => key !== state.playerKey && !active.includes(key))) throw new SfProjectCopyError("/source_2140f79f4974861f0a6cd1ba", '玩家消息只能发送给当前在场角色；离场角色不会自动听见。')
  return [...new Set([state.playerKey, ...(audience ?? active)])]
}

function applyKnowledgeDisclosure(input: {
  state: CharacterInteractionRuntimeState
  knowledgeKey: string
  fromParticipantKey: string
  toParticipantKeys: string[]
  sourceEventSequence: number
  evidenceExcerpt: string
  sourceMessage: InteractionRuntimeMessage
}): void {
  const source = input.state.knowledge.find(item => item.knowledgeKey === input.knowledgeKey
    && item.participantKey === input.fromParticipantKey && item.status === 'known')
  if (!source) throw new SfProjectCopyError("/source_fc86ee165dc739731c16991d", '告知者并不知道要共享的知识。')
  if (input.sourceMessage.speakerKey !== input.fromParticipantKey
    || !input.sourceMessage.text.includes(input.evidenceExcerpt)) {
    throw new SfProjectCopyError("/source_af234f8803bc563decb55fa0", '知识共享必须引用告知者真实说出的内容。')
  }
  for (const targetKey of input.toParticipantKeys) {
    if (targetKey !== input.state.playerKey) requireParticipant(input.state, targetKey)
    if (!visibleTo(input.sourceMessage, targetKey)) throw ((sfErrorP04) => new SfProjectCopyError("/source_f12d27eec4d6cef609aa35a2", `知识共享消息对接收者不可见: ${sfErrorP04}`, {p0: sfErrorP04}))(`${(targetKey)}`)
    const existing = input.state.knowledge.find(item => item.knowledgeKey === input.knowledgeKey
      && item.participantKey === targetKey)
    if (existing) {
      existing.content = source.content
      existing.status = 'known'
      existing.importance = source.importance
      existing.sourceEventSequence = input.sourceEventSequence
    } else {
      input.state.knowledge.push({
        ...source,
        participantKey: targetKey,
        sourceEventSequence: input.sourceEventSequence,
      })
    }
  }
}

export function applyInteractionEvent(
  stateValue: CharacterInteractionRuntimeState | null,
  event: ProductRuntimeEvent,
): CharacterInteractionRuntimeState | null {
  if (!event.type.startsWith('interaction.')) return stateValue
  const state = requireInteraction(stateValue)
  const body = payload(event)
  if (body.inquiryEvidenceVersion !== undefined && event.type !== 'interaction.narrative.situation.committed') throw new SfProjectCopyError("/source_b71ddf2ba9cd993f07b5f355", '询问前提证据只能用于已审查情境事件')
  verifyEnvelope(event, body)
  if (body.actionChoiceVersion !== undefined && event.type !== 'interaction.narrative.action-reviewed.committed') throw new SfProjectCopyError("/source_89b97bcd222ea3c33b1699f0", '行动选择额度只能随已审查角色行动提交')

  switch (event.type) {
    // The composition root validates the frozen target and portable receipt.
    // An upgrade records a copy; it never advances or rewrites the fiction.
    case 'interaction.release.upgraded': return state
    case 'interaction.scene.started': {
      if (state.activeScene) throw new SfProjectCopyError("/source_c3cca70a550a81e29df6613f", '结束当前互动场景后才能开始新场景。')
      const sceneId = text(body.sceneId, new SfProjectCopyText("/source_4a325628c19e46037128bc1b",'互动场景 ID'), 200)
      const sceneKey = text(body.sceneKey, new SfProjectCopyText("/source_3ce6170c08a0947851f2cf63",'互动场景 key'), 160)
      if (state.sceneHistory.some(item => item.sceneId === sceneId)) throw new SfProjectCopyError("/source_4e29d3ed399f7f342433ebbc", '互动场景 ID 已使用。')
      const template = state.sceneTemplates.find(item => item.sceneKey === sceneKey)
      if (!template) throw ((sfErrorP03) => new SfProjectCopyError("/source_53d5253ef4cf77ee9a5ec184", `互动场景模板不存在: ${sfErrorP03}`, {p0: sfErrorP03}))(`${(sceneKey)}`)
      for (const participantKey of template.participantKeys) requireParticipant(state, participantKey)
      state.activeScene = {
        ...structuredClone(template),
        sceneId,
        status: 'active',
        activeParticipantKeys: [...template.participantKeys],
        startedAtSequence: event.sequence,
        endedAtSequence: null,
        playerTurns: 0,
      }
      // A completed visit belongs to this instance. Reopening its scene does
      // not teleport back to the release template. Old events without visit
      // history retain their exact historical behavior.
      if (state.chatNarrative?.sceneTransitions?.length && state.chatNarrative.situation.sceneKey === sceneKey) {
        const current = state.chatNarrative.situation
        state.activeScene.title = current.title
        state.activeScene.location = current.location
        state.activeScene.timeLabel = current.timeLabel
      }
      for (const knowledgeKey of template.publicKnowledgeKeys) {
        const sources = state.knowledge.filter(item => item.knowledgeKey === knowledgeKey && item.status === 'known')
        if (!sources.length || new Set(sources.map(item => item.content)).size !== 1) {
          throw ((sfErrorP02) => new SfProjectCopyError("/source_3ce28c90c511dbe661b26dbc", `场景公开知识缺失或内容冲突: ${sfErrorP02}`, {p0: sfErrorP02}))(`${(knowledgeKey)}`)
        }
        const source = sources[0]
        for (const participantKey of [state.playerKey, ...template.participantKeys]) {
          const current = state.knowledge.find(item => item.knowledgeKey === knowledgeKey
            && item.participantKey === participantKey)
          if (current) {
            current.content = source.content
            current.status = 'known'
            current.importance = Math.max(current.importance, source.importance)
            current.sourceEventSequence = event.sequence
          } else {
            state.knowledge.push({ ...source, participantKey, sourceEventSequence: event.sequence })
          }
        }
      }
      state.remainingDirectorBudget = template.directorBudget
      break
    }
    case 'interaction.scene.ended': {
      const active = requireScene(state)
      if (text(body.sceneId, new SfProjectCopyText("/source_4a325628c19e46037128bc1b",'互动场景 ID'), 200) !== active.sceneId) throw new SfProjectCopyError("/source_9d2a3fa272d78d6bc4fc9a1c", '互动场景已经变化。')
      text(body.reason, new SfProjectCopyText("/source_8e7325b7ce7cd9d48a468f3e",'互动场景结束理由'), Number.POSITIVE_INFINITY)
      interruptChatNarrativeTriggerV1(state, event.sequence)
      active.status = 'ended'
      active.endedAtSequence = event.sequence
      state.sceneHistory.push(structuredClone(active))
      state.activeScene = null
      state.remainingDirectorBudget = 0
      break
    }
    case 'interaction.participant.joined': {
      const active = requireScene(state)
      const participantKey = text(body.participantKey, new SfProjectCopyText("/source_3c261821fa4e046c5031d721",'加入角色 key'), 160)
      requireParticipant(state, participantKey)
      if (active.activeParticipantKeys.includes(participantKey)) throw new SfProjectCopyError("/source_6f2144033ace74282d0c3a9c", '角色已经在当前场景中。')
      active.activeParticipantKeys.push(participantKey)
      break
    }
    case 'interaction.participant.left': {
      const active = requireScene(state)
      const participantKey = text(body.participantKey, new SfProjectCopyText("/source_84330362436943ab1cc47b26",'离场角色 key'), 160)
      if (!active.activeParticipantKeys.includes(participantKey)) throw new SfProjectCopyError("/source_5071574865ed3a735d0ce6e0", '角色不在当前场景中。')
      active.activeParticipantKeys = active.activeParticipantKeys.filter(key => key !== participantKey)
      break
    }
    case 'interaction.player.message.committed': {
      const active = requireScene(state)
      if (active.playerTurns >= active.maxTurns) throw new SfProjectCopyError("/source_537dfa63a3db0ba8e936afac", '当前互动场景已达到最大玩家回合数。')
      const messageId = text(body.messageId, new SfProjectCopyText("/source_ee5ae65a19cf3c4030b702b5",'互动消息 ID'), 200)
      if (state.messages.some(item => item.messageId === messageId)) throw new SfProjectCopyError("/source_bdca6fb9e0be9367ff30b00f", '互动消息 ID 已使用。')
      state.messages.push({
        messageId,
        eventSequence: event.sequence,
        role: 'player',
        ...(state.chatNarrative && body.playerAudienceVersion === 2 ? {playerConversation: body.audienceKeys == null ? 'present' as const : 'private' as const} : {}),
        speakerKey: state.playerKey,
        audienceKeys: playerMessageAudience(body, state),
        text: text(body.text, new SfProjectCopyText("/source_0b96522d40593ad305230313",'玩家互动消息'), Number.POSITIVE_INFINITY),
        replyToSequence: null,
        supersededBySequence: null,
      })
      active.playerTurns += 1
      state.totalPlayerTurns += 1
      interruptChatNarrativeTriggerV1(state, event.sequence, true)
      break
    }
    case 'interaction.narrative.message-retrieval.changed':
      return setChatMessageRetrievalV1(state, {sequence: event.sequence, messageId: body.messageId, excluded: body.excluded})
    case 'interaction.narrative.edit.requested':
    case 'interaction.narrative.edit.cancelled':
      return updateChatMessageEditDraftV1(state, {sequence: event.sequence, text: body.text, cancel: event.type === 'interaction.narrative.edit.cancelled'})
    case 'interaction.narrative.trigger.requested':
      return requestChatNarrativeTriggerV1(state, {sequence: event.sequence, kind: body.kind, sourceEventSequence: body.sourceEventSequence, seed: body.seed, direction: body.direction})
    case 'interaction.narrative.situation.committed':
      if (body.resolutionEvidenceVersion !== undefined) throw new SfProjectCopyError("/source_1627281635e2c3f6ea44dd6f", '情境事件不能写入角色行动的收束依据')
      return applyChatSituationV1(state, {sequence: event.sequence, triggerSequence: body.triggerSequence, draft: body.draft, review: body.review, factEvidenceVersion: body.factEvidenceVersion, inquiryEvidenceVersion: body.inquiryEvidenceVersion})
    case 'interaction.narrative.action-reviewed.committed':
      return applyReviewedChatNarrativeActionV1(state, {sequence: event.sequence, triggerSequence: body.triggerSequence, actorKey: body.actorKey, messageId: body.messageId, action: body.action, review: body.review, factEvidenceVersion: body.factEvidenceVersion, resolutionEvidenceVersion: body.resolutionEvidenceVersion, actionChoiceVersion: body.actionChoiceVersion})
    case 'interaction.narrative.control-handoff.committed':
      if (Object.keys(body).sort().join(',') !== 'actorKey,baseSequence,baseStateHash,commandId,handoff,review,triggerSequence'
        || event.actorKey !== body.actorKey || typeof body.actorKey !== 'string' || typeof body.triggerSequence !== 'number') throw new SfProjectCopyError("/source_35ea320ae659f3324acaa5a5", '交还控制事件载荷无效')
      return applyReviewedChatControlHandoffV1(state, {sequence: event.sequence, triggerSequence: body.triggerSequence, actorKey: body.actorKey, handoff: body.handoff, review: body.review})
    case 'interaction.narrative.action.committed':
      return applyChatNarrativeActionV1(state, {sequence: event.sequence, triggerSequence: body.triggerSequence, actorKey: body.actorKey, messageId: body.messageId, action: body.action, factEvidenceVersion: body.factEvidenceVersion, resolutionEvidenceVersion: body.resolutionEvidenceVersion})
    case 'interaction.character.reply.committed': {
      if (state.chatNarrative) throw new SfProjectCopyError("/source_88c7d2464c0451e058a2d623", '叙事情境中的角色表达必须与后果通过行动候选一起提交。')
      const active = requireScene(state)
      const speakerKey = text(body.speakerKey, new SfProjectCopyText("/source_da774802eefdb6cb7deac729",'回复角色 key'), 160)
      if (!active.activeParticipantKeys.includes(speakerKey)) throw new SfProjectCopyError("/source_df3b37ab4349d59640ec5099", '回复角色不在当前场景中。')
      const replyToSequence = integer(body.replyToSequence, new SfProjectCopyText("/source_ec02d00b18cc89bed5bae043",'回复目标序号'), Number.MIN_SAFE_INTEGER, event.sequence - 1)
      const target = state.messages.find(item => item.eventSequence === replyToSequence)
      if (!target || target.supersededBySequence != null || !visibleTo(target, speakerKey)) {
        throw new SfProjectCopyError("/source_6caadb097993127cd73884fe", '角色回复目标不存在、已替代或对角色不可见。')
      }
      const messageId = text(body.messageId, new SfProjectCopyText("/source_ee5ae65a19cf3c4030b702b5",'互动消息 ID'), 200)
      if (state.messages.some(item => item.messageId === messageId)) throw new SfProjectCopyError("/source_bdca6fb9e0be9367ff30b00f", '互动消息 ID 已使用。')
      const supersedesSequence = body.supersedesSequence == null
        ? null
        : integer(body.supersedesSequence, new SfProjectCopyText("/source_38f22e7391da888262cf8e65",'替代回复序号'), Number.MIN_SAFE_INTEGER, event.sequence - 1)
      const activeReplies = state.messages.filter(item => item.role === 'character'
        && item.speakerKey === speakerKey && item.replyToSequence === replyToSequence
        && item.supersededBySequence == null)
      if (activeReplies.length > 0 && !activeReplies.some(item => item.eventSequence === supersedesSequence)) {
        throw new SfProjectCopyError("/source_cbfc161bed048cffd17ffed2", '该角色已有当前回复；重试必须明确替代原回复。')
      }
      if (supersedesSequence != null) {
        const superseded = activeReplies.find(item => item.eventSequence === supersedesSequence)
        if (!superseded) throw new SfProjectCopyError("/source_82b9b048ca2323582e8de266", '待替代的角色回复无效。')
        superseded.supersededBySequence = event.sequence
      }
      const budgetCost = integer(body.budgetCost ?? 0, new SfProjectCopyText("/source_f2e2f7bda899be9290178acd",'互动回复预算消耗'), 0, 1_000_000)
      if (budgetCost > state.remainingDirectorBudget) throw new SfProjectCopyError("/source_6faa7696fd1c023d7ae8c343", '互动场景导演预算不足。')
      state.remainingDirectorBudget -= budgetCost
      const committed: InteractionRuntimeMessage = {
        messageId,
        eventSequence: event.sequence,
        role: 'character',
        speakerKey,
        audienceKeys: parseAudience(body.audienceKeys, state),
        text: text(body.text, new SfProjectCopyText("/source_a794216a2bfc443a00da3649",'角色互动回复'), Number.POSITIVE_INFINITY),
        replyToSequence,
        supersededBySequence: null,
      }
      state.messages.push(committed)
      if (body.disclosures != null) {
        if (!Array.isArray(body.disclosures)) throw new SfProjectCopyError("/source_49705a414025c9345fbb1bfa", '角色回复知识披露必须是数组。')
        for (const raw of body.disclosures) {
          if (!isObject(raw)) throw new SfProjectCopyError("/source_7bf68c8b3f208eff111d51e1", '角色回复知识披露必须是对象。')
          const knowledgeKey = text(raw.knowledgeKey, new SfProjectCopyText("/source_6666a526552babfb4b449128",'披露知识 key'), 160)
          const toParticipantKeys = strings(raw.toParticipantKeys, new SfProjectCopyText("/source_77da4374fa9e7ab5ed99de11",'披露知识接收者'), 160)
          if (toParticipantKeys.length === 0) throw new SfProjectCopyError("/source_288f0d209c8193bc34e6455c", '知识披露至少需要一名接收者。')
          applyKnowledgeDisclosure({
            state,
            knowledgeKey,
            fromParticipantKey: speakerKey,
            toParticipantKeys,
            sourceEventSequence: event.sequence,
            evidenceExcerpt: text(raw.evidenceExcerpt, new SfProjectCopyText("/source_0672d7669f81d276eea73a4c",'披露知识证据摘录'), Number.POSITIVE_INFINITY),
            sourceMessage: committed,
          })
        }
      }
      break
    }
    case 'interaction.memory.proposed': {
      const participantKey = text(body.participantKey, new SfProjectCopyText("/source_e7cd8a9e9cfa530d90bb5565",'记忆角色 key'), 160)
      requireParticipant(state, participantKey)
      const memoryId = text(body.memoryId, new SfProjectCopyText("/source_385005d22fd042ff2dfc0361",'互动记忆 ID'), 200)
      if (state.memories.some(item => item.memoryId === memoryId)) throw new SfProjectCopyError("/source_de955e9e106be39d26f37b82", '互动记忆 ID 已使用。')
      const kind = text(body.kind, new SfProjectCopyText("/source_19a46df884a1f304ea1ff7b5",'互动记忆类型'), 40) as InteractionMemoryKind
      if (!MEMORY_KINDS.has(kind)) throw new SfProjectCopyError("/source_8ba00ecf5d56bf67e4880559", '互动记忆类型无效。')
      const sourceEventSequences = strings(body.sourceEventSequences, new SfProjectCopyText("/source_61e5814a73a7e79fe595e3b2",'互动记忆来源序号'))
        .map(item => integer(Number(item), new SfProjectCopyText("/source_61e5814a73a7e79fe595e3b2",'互动记忆来源序号'), Number.MIN_SAFE_INTEGER, event.sequence - 1))
      const evidenceExcerpt = text(body.evidenceExcerpt, new SfProjectCopyText("/source_e68e5d4586696e10a208b027",'互动记忆证据摘录'), Number.POSITIVE_INFINITY)
      requireEvidence(state, participantKey, sourceEventSequences, evidenceExcerpt)
      const proposed: InteractionRuntimeMemory = {
        memoryId,
        participantKey,
        kind,
        content: text(body.content, new SfProjectCopyText("/source_1c5b5a3afd0a3d45346a8c5a",'互动记忆内容'), Number.POSITIVE_INFINITY),
        importance: integer(body.importance, new SfProjectCopyText("/source_52309de2a27bdf75a57e5267",'互动记忆重要度'), 0, 100),
        sourceEventSequences,
        evidenceExcerpt,
        status: 'proposed',
        proposalSequence: event.sequence,
        decisionSequence: null,
        supersededByMemoryId: null,
        ...(body.contentReview === undefined ? {} : {contentReview: parseChatMemoryReceiptV1(body.contentReview)}),
      }
      if (proposed.contentReview && !hasChatMemoryContentReviewV1(state, proposed)) throw new SfProjectCopyError("/source_0be3d9866265c0f24676de9c", '记忆审查凭据与正文或来源不一致。')
      state.memories.push(proposed)
      break
    }
    case 'interaction.narrative.memory-control.changed':
    case 'interaction.narrative.memory.corrected': {
      if (event.actorKey !== state.playerKey) throw new SfProjectCopyError("/source_a31e61fbccb8424c0d2e2613", '记忆管理需要玩家明确操作。')
      const memoryId = text(body.memoryId, new SfProjectCopyText("/source_385005d22fd042ff2dfc0361",'互动记忆 ID'), 200)
      const target = state.memories.find(item => item.memoryId === memoryId)
      const allowedStatuses = event.type === 'interaction.narrative.memory.corrected' ? ['accepted', 'disabled', 'proposed'] : ['accepted', 'disabled']
      if (!target || !allowedStatuses.includes(target.status) || target.supersededByMemoryId != null) throw new SfProjectCopyError("/source_f0ee81521f532ed75634c782", '这条记忆已变化，不能继续本次管理操作。')
      // A player may stop using a memory whose old message was superseded,
      // but cannot inspect or manipulate another role's private sources.
      if (!target.sourceEventSequences.length || target.sourceEventSequences.some(sequence => {
        const source = state.messages.find(item => item.eventSequence === sequence)
        return !source || !visibleTo(source, state.playerKey) || !visibleTo(source, target.participantKey)
      })) throw new SfProjectCopyError("/source_6bbf6aeda8085f72b22ffe0d", '玩家不能管理来源不可见的角色记忆。')
      text(body.reason, new SfProjectCopyText("/source_f2507c035a2a968b57ab8eb0",'记忆调整原因'), Number.POSITIVE_INFINITY)
      if (event.type === 'interaction.narrative.memory-control.changed') {
        const action = body.action
        if ((action === 'pin' || action === 'unpin') && !state.chatNarrative) throw new SfProjectCopyError("/source_52b322d8e93f38c7c74ccb1f", '固定检索需要主动叙事聊天。')
        if (action === 'pin' && !target.playerPinned) {
          requireEvidence(state, target.participantKey, target.sourceEventSequences, target.evidenceExcerpt)
          if (target.authorship !== 'player-correction' && !hasChatMemoryContentReviewV1(state, target)) throw new SfProjectCopyError("/source_1b488b760c4624d14bd604fb", '旧摘要尚未检查，请先依据原消息修正后再固定。')
          target.playerPinned = true
        } else if (action === 'unpin' && target.playerPinned) delete target.playerPinned
        else if (action === 'disable' && target.status === 'accepted') target.status = 'disabled'
        else if (action === 'revoke') target.status = 'revoked'
        else if (action === 'enable' && target.status === 'disabled') {
          requireEvidence(state, target.participantKey, target.sourceEventSequences, target.evidenceExcerpt)
          const max = requireParticipant(state, target.participantKey).maxMemoryEntries
          if (state.memories.filter(item => item.participantKey === target.participantKey && item.status === 'accepted').length >= max) throw new SfProjectCopyError("/source_2d6fd41e539b4f7bbfa6ec03", '角色持久记忆已达上限，不能恢复这条记忆。')
          target.status = 'accepted'
        } else throw new SfProjectCopyError("/source_ea2fbc2bc4a03ce246c45965", '记忆状态不支持本次调整。')
        target.decisionSequence = event.sequence
      } else {
        const replacementId = text(body.replacementMemoryId, new SfProjectCopyText("/source_86d37eab9d2ac5d5d056342a",'修正记忆 ID'), 200)
        if (state.memories.some(item => item.memoryId === replacementId)) throw new SfProjectCopyError("/source_f8c0d81e89f6ddf6e52d6976", '修正记忆 ID 已使用。')
        const sourceEventSequences = strings(body.sourceEventSequences, new SfProjectCopyText("/source_694305315b6916e136802c46",'修正记忆来源序号'))
          .map(item => integer(Number(item), new SfProjectCopyText("/source_694305315b6916e136802c46",'修正记忆来源序号'), Number.MIN_SAFE_INTEGER, event.sequence - 1))
        const evidenceExcerpt = text(body.evidenceExcerpt, new SfProjectCopyText("/source_2b1d83cf3b0a21e0b0ae1dea",'修正记忆证据摘录'), Number.POSITIVE_INFINITY)
        const sources = requireEvidence(state, target.participantKey, sourceEventSequences, evidenceExcerpt)
        if (sources.some(source => !visibleTo(source, state.playerKey))) throw new SfProjectCopyError("/source_78e02b6ea38b66203ca82518", '修正记忆不能引用玩家不可见的消息。')
        if (target.status === 'proposed') {
          const max = requireParticipant(state, target.participantKey).maxMemoryEntries
          if (state.memories.filter(item => item.participantKey === target.participantKey && item.status === 'accepted').length >= max) throw new SfProjectCopyError("/source_89da28a0199656f808745470", '角色持久记忆已达上限，请先停用或撤回其他记忆。')
        }
        // One event replaces the active entry at capacity. A disabled entry
        // stays disabled; correction is not an implicit re-enable operation.
        const {contentReview: _oldReview, ...prior} = target
        state.memories.push({...prior, memoryId: replacementId, content: text(body.content, new SfProjectCopyText("/source_24dfae0cf5933b1619af1f5e",'修正记忆内容'), Number.POSITIVE_INFINITY), status: target.status === 'proposed' ? 'accepted' : target.status,
          sourceEventSequences, evidenceExcerpt, proposalSequence: event.sequence, decisionSequence: event.sequence,
          supersededByMemoryId: null, authorship: 'player-correction'})
        target.status = 'superseded'
        target.decisionSequence = event.sequence
        target.supersededByMemoryId = replacementId
      }
      break
    }
    case 'interaction.memory.accepted':
    case 'interaction.memory.rejected': {
      const memoryId = text(body.memoryId, new SfProjectCopyText("/source_385005d22fd042ff2dfc0361",'互动记忆 ID'), 200)
      const target = state.memories.find(item => item.memoryId === memoryId)
      if (!target || target.status !== 'proposed') throw new SfProjectCopyError("/source_f2a35e3e05ccfe1b8d57f43b", '待处理的互动记忆提议不存在。')
      if (event.type === 'interaction.memory.accepted') {
        const maxEntries = requireParticipant(state, target.participantKey).maxMemoryEntries
        const activeCount = state.memories.filter(item => item.participantKey === target.participantKey
          && item.status === 'accepted').length
        if (activeCount >= maxEntries) throw new SfProjectCopyError("/source_c127e5475ef93db58cc8303a", '角色持久记忆已达上限，请先替代旧记忆。')
        target.status = 'accepted'
      } else {
        target.status = 'rejected'
      }
      target.decisionSequence = event.sequence
      break
    }
    case 'interaction.memory.superseded': {
      const memoryId = text(body.memoryId, new SfProjectCopyText("/source_ef32e5aa641039756801bcc0",'旧互动记忆 ID'), 200)
      const supersededByMemoryId = text(body.supersededByMemoryId, new SfProjectCopyText("/source_ec82ed67053122bf4f822cb1",'新互动记忆 ID'), 200)
      const target = state.memories.find(item => item.memoryId === memoryId)
      const replacement = state.memories.find(item => item.memoryId === supersededByMemoryId)
      if (!target || target.status !== 'accepted' || !replacement || replacement.status !== 'accepted'
        || target.participantKey !== replacement.participantKey || memoryId === supersededByMemoryId) {
        throw new SfProjectCopyError("/source_5370e1a6d23e1d324739b034", '互动记忆替代关系无效。')
      }
      target.status = 'superseded'
      target.decisionSequence = event.sequence
      target.supersededByMemoryId = supersededByMemoryId
      break
    }
    case 'interaction.knowledge.shared': {
      const knowledgeKey = text(body.knowledgeKey, new SfProjectCopyText("/source_3c2901ef432f697857720c03",'共享知识 key'), 160)
      const fromParticipantKey = text(body.fromParticipantKey, new SfProjectCopyText("/source_92339505a514f70f9cf02671",'知识告知者'), 160)
      const toParticipantKeys = strings(body.toParticipantKeys, new SfProjectCopyText("/source_d5d59e8aa76ff076f2f3df8f",'知识接收者'), 160)
      if (toParticipantKeys.length === 0) throw new SfProjectCopyError("/source_c7148fbe1058d0eb9ad58360", '知识共享至少需要一名接收者。')
      const sourceEventSequence = integer(body.sourceEventSequence, new SfProjectCopyText("/source_88fd9c6a7f0af5941f50792a",'知识共享来源序号'), Number.MIN_SAFE_INTEGER, event.sequence - 1)
      const evidenceExcerpt = text(body.evidenceExcerpt, new SfProjectCopyText("/source_2364a97d68e8a6c4c19db531",'知识共享证据摘录'), Number.POSITIVE_INFINITY)
      const sourceMessages = requireEvidence(state, fromParticipantKey, [sourceEventSequence], evidenceExcerpt)
      const sourceMessage = sourceMessages[0]
      applyKnowledgeDisclosure({
        state,
        knowledgeKey,
        fromParticipantKey,
        toParticipantKeys,
        sourceEventSequence: event.sequence,
        evidenceExcerpt,
        sourceMessage,
      })
      break
    }
    case 'interaction.relationship.changed': {
      const fromParticipantKey = text(body.fromParticipantKey, new SfProjectCopyText("/source_d9ad2e9c559c0837f7b8abb3",'关系来源角色'), 160)
      const toParticipantKey = text(body.toParticipantKey, new SfProjectCopyText("/source_fc44bae346b6b14c038f1d49",'关系目标角色'), 160)
      const dimensionKey = text(body.dimensionKey, new SfProjectCopyText("/source_cd926d8cb8addca3596d3ddb",'关系维度 key'), 160)
      requireParticipant(state, fromParticipantKey)
      if (toParticipantKey !== state.playerKey) requireParticipant(state, toParticipantKey)
      const target = state.relationships.find(item => relationshipKey(item)
        === relationshipKey({ fromParticipantKey, toParticipantKey, dimensionKey }))
      if (!target) throw new SfProjectCopyError("/source_ec5d241c19f912bafd392812", '待变化的关系维度不存在。')
      const delta = finite(body.delta, new SfProjectCopyText("/source_c7d5d98a0ab3ec88f0d0949f",'关系变化量'), -1_000_000, 1_000_000)
      if (delta === 0) throw new SfProjectCopyError("/source_7b02c574ea727b5273852d20", '关系变化量不能为零。')
      const sourceEventSequence = integer(body.sourceEventSequence, new SfProjectCopyText("/source_2657980cb8ae3fc87bfcda5e",'关系变化来源序号'), Number.MIN_SAFE_INTEGER, event.sequence - 1)
      const source = state.messages.find(item => item.eventSequence === sourceEventSequence)
      if (!source || source.supersededBySequence != null || !visibleTo(source, fromParticipantKey)) {
        throw new SfProjectCopyError("/source_296e04df4c2617a30f5abcff", '关系变化缺少该角色可见的真实互动依据。')
      }
      const significantEventKey = nullableText(body.significantEventKey, new SfProjectCopyText("/source_59867811935ce7d5cba8c2da",'重大事件 key'), 160)
      if (Math.abs(delta) > target.largeChangeThreshold && !significantEventKey) {
        throw new SfProjectCopyError("/source_86aaddd59d9710c2efdde318", '大幅关系变化必须绑定明确的重大事件。')
      }
      const before = target.value
      const after = Math.min(target.maximum, Math.max(target.minimum, before + delta))
      const actualDelta = after - before
      if (actualDelta === 0) throw new SfProjectCopyError("/source_5dd0b2025a1a506699bb5400", '关系值已在边界，当前变化不会产生状态差异。')
      target.value = after
      target.lastChangedSequence = event.sequence
      state.relationshipHistory.push({
        eventSequence: event.sequence,
        fromParticipantKey,
        toParticipantKey,
        dimensionKey,
        before,
        after,
        delta: actualDelta,
        reason: text(body.reason, new SfProjectCopyText("/source_5179afe21341da5f077826d6",'关系变化理由'), Number.POSITIVE_INFINITY),
        ruleKey: text(body.ruleKey, new SfProjectCopyText("/source_dd727aa200d826212a1e3542",'关系变化规则'), 160),
        sourceEventSequence,
        significantEventKey,
      })
      break
    }
    case 'interaction.thread.opened': {
      const threadKey = text(body.threadKey, new SfProjectCopyText("/source_a9eb7d5fc8f43068b205768f",'互动线索 key'), 160)
      if (state.threads.some(item => item.threadKey === threadKey)) throw new SfProjectCopyError("/source_6b4259f61b24d54aded58479", '互动线索 key 已使用。')
      state.threads.push({
        threadKey,
        title: text(body.title, new SfProjectCopyText("/source_953b2cfb3bba2b787204c132",'互动线索标题'), 1_000),
        status: 'open',
        openedSequence: event.sequence,
        resolvedSequence: null,
      })
      break
    }
    case 'interaction.thread.resolved': {
      const threadKey = text(body.threadKey, new SfProjectCopyText("/source_a9eb7d5fc8f43068b205768f",'互动线索 key'), 160)
      const target = state.threads.find(item => item.threadKey === threadKey)
      if (!target || target.status !== 'open') throw new SfProjectCopyError("/source_db5d88e77aa71a7267f558e3", '待解决的互动线索不存在。')
      text(body.resolution, new SfProjectCopyText("/source_9a2f7fc5925296786b97d8ec",'互动线索解决说明'), 2_000)
      target.status = 'resolved'
      target.resolvedSequence = event.sequence
      break
    }
    default:
      throw ((sfErrorP0) => new SfProjectCopyError("/source_0df81bf0cfb4d75faa2274d3", `未知角色互动事件: ${sfErrorP0}`, {p0: sfErrorP0}))(`${(event.type)}`)
  }
  return state
}

export interface InteractionVisibilityView {
  participantKey: string
  activeScene: InteractionRuntimeScene | null
  messages: InteractionRuntimeMessage[]
  knowledge: InteractionRuntimeKnowledge[]
  memories: InteractionRuntimeMemory[]
  relationships: InteractionRuntimeRelationship[]
  threads: InteractionRuntimeThread[]
  chatNarrative?: ChatNarrativeViewV1
  relationshipEvidence?: InteractionRelationshipChange[]
  /** Other actors' spoken promises only; never their associated private goals. */
  sharedCommitments?: ReturnType<typeof chatVisibleCommitmentsV1>
  /** Versioned model input only, never part of the ordinary visibility hash. */
  memoryCorrections?: ChatMemoryCorrectionContextV1
}

export function interactionVisibilityView(
  stateValue: CharacterInteractionRuntimeState,
  participantKey: string,
): InteractionVisibilityView {
  const state = requireInteraction(parseInteractionState(stateValue))
  if (participantKey !== state.playerKey) requireParticipant(state, participantKey)
  const sharedCommitments = chatVisibleCommitmentsV1(state, participantKey).filter(c => c.actorKey !== participantKey)
  return {
    participantKey,
    activeScene: state.activeScene ? structuredClone(state.activeScene) : null,
    messages: state.messages.filter(item => item.supersededBySequence == null && visibleTo(item, participantKey)),
    knowledge: state.knowledge.filter(item => item.participantKey === participantKey && item.status !== 'forgotten'),
    memories: state.memories.filter(item => item.participantKey === participantKey && item.status === 'accepted').map(interactionMemoryForContextV1),
    relationships: state.relationships.filter(item => item.fromParticipantKey === participantKey),
    threads: state.threads.filter(item => item.status === 'open'),
    ...(state.chatNarrative ? {chatNarrative: chatNarrativeViewV1(state.chatNarrative, participantKey), relationshipEvidence: chatRelationshipEvidenceV1(state, participantKey)} : {}),
    ...(sharedCommitments.length ? {sharedCommitments} : {}),
  }
}

/** Model retrieval keeps the visibility boundary and only omits user-selected
 * dialogue. The ordinary visibility view still supports reading the full log. */
export function interactionRetrievalView(state: CharacterInteractionRuntimeState, participantKey: string) {
  const view = interactionVisibilityView(state, participantKey)
  const all = view.messages
  view.messages = all.filter(m => isChatMessageRetrievableV1(state, m))
  return {...view, ...(all.length !== view.messages.length ? {excludedMessageCount: all.length - view.messages.length} : {})}
}

export interface InteractionContextWindow extends InteractionVisibilityView {
  /** Projection-only format marker; never persisted into narrative state. */
  messageIdentityVersion?: 1
  historyContext?: {version: 1; policy: string; resolutions: ReturnType<import('./history-selection').ChatHistoryPlanV1['resolutions']>; omitted: {facts: number; goals: number; threads: number}}
  selection?: ChatContextSelectionV1
  excludedMessageCount?: number
  omittedMessageCount: number
  characterCount: number
}

export function buildInteractionContextWindow(
  state: CharacterInteractionRuntimeState,
  participantKey: string,
  options: {locale?: LangCode;  maxCharacters?: number; maxRecentMessages?: number; retrievalVersion?: import('./context-selection').ChatRetrievalVersion } = {},
): InteractionContextWindow {
  if (state.chatNarrative && state.activeScene && state.chatNarrative.situation.sceneKey !== state.activeScene.sceneKey) {
    throw new SfProjectCopyError("/source_8f7e0ff3db2027e338aabb5d", '当前场景尚未衔接叙事情境，请完成情境切换后继续')
  }
  const maxCharacters = Math.max(2_000, Math.min(options.maxCharacters ?? 24_000, 100_000))
  const maxRecentMessages = Math.max(4, Math.min(options.maxRecentMessages ?? 32, 200))
  assertChatResponseRetrievableV1(state)
  const visible = interactionRetrievalView(state, participantKey)
  if (state.chatNarrative && options.retrievalVersion !== 'legacy') {
    const profile = state.profiles.find(p => p.participantKey === participantKey)
    if (!profile) throw new SfProjectCopyError("/source_7a22a79da4cf6060bb0a489c", '缺少角色视角，无法选择来源资料')
    if (supportsChatCorrectionContextV1(options.retrievalVersion ?? 'chat-relevance-v10')) visible.memoryCorrections = chatMemoryCorrectionContextV1(state, participantKey)
    if ((options.retrievalVersion === 'chat-relevance-v12' || (options.retrievalVersion === 'chat-relevance-v13' || options.retrievalVersion === 'chat-relevance-v14')) && visible.chatNarrative) {
      visible.chatNarrative = {...visible.chatNarrative, ...chatTurnAudienceGuidanceV2(state.chatNarrative.triggers.slice(-1)[0]?.direction)}
    }
    if (options.retrievalVersion === 'chat-relevance-v11' || options.retrievalVersion === 'chat-relevance-v12' || (options.retrievalVersion === 'chat-relevance-v13' || options.retrievalVersion === 'chat-relevance-v14')) return selectChatHistoryActorContextV1(state, visible, profile, {locale: options.locale, maxCharacters, maxRecentMessages, optionalMaxCharacters: 18_000, optionalMaxTokens: 6000, relationshipHistory: true, messageIdentities: true, ...((options.retrievalVersion === 'chat-relevance-v13' || options.retrievalVersion === 'chat-relevance-v14') ? {followupEvidence: true} : {}), ...(options.retrievalVersion === 'chat-relevance-v14' ? {recentDialogue: true} : {})})
    if ((options.retrievalVersion ?? 'chat-relevance-v10') === 'chat-relevance-v10') return selectChatHistoryActorContextV1(state, visible, profile, {locale: options.locale, maxCharacters, maxRecentMessages, optionalMaxCharacters: 18_000, optionalMaxTokens: 6000, relationshipHistory: true})
    if (options.retrievalVersion === 'chat-relevance-v9') return selectChatHistoryActorContextV1(state, visible, profile, {locale: options.locale, maxCharacters, maxRecentMessages, optionalMaxCharacters: 18_000, optionalMaxTokens: 6000})
    if (options.retrievalVersion === 'chat-relevance-v8') return selectChatHistoryActorContextV1(state, visible, profile, {locale: options.locale, maxCharacters, maxRecentMessages})
    return selectChatContextWindowV1(visible, profile, {locale: options.locale, maxCharacters, maxRecentMessages, retrievalVersion: options.retrievalVersion ?? 'chat-relevance-v10',
      requiredCommitmentKeys: requiredChatCommitmentKeysV1(state.chatNarrative!.situation.goals)})
  }
  const allMessages = visible.messages
  visible.messages = allMessages.slice(-maxRecentMessages)
  visible.memories.sort((left, right) => right.importance - left.importance || left.proposalSequence - right.proposalSequence)
  visible.knowledge.sort((left, right) => right.importance - left.importance || left.knowledgeKey.localeCompare(right.knowledgeKey))
  const result: InteractionContextWindow = {
    ...visible,
    omittedMessageCount: allMessages.length - visible.messages.length,
    characterCount: 0,
  }
  const size = () => JSON.stringify({ ...result, characterCount: 0 }).length
  result.characterCount = size()
  return result
}

/**
 * A child SIM starts its own event sequence at 1. Pre-branch references therefore
 * move into a negative, immutable prehistory range so new events cannot collide.
 */
export function rebaseInteractionStateForBranch(
  stateValue: CharacterInteractionRuntimeState,
  parentThroughSequence: number,
): CharacterInteractionRuntimeState {
  const state = requireInteraction(parseInteractionState(stateValue))
  const rebase = (sequence: number | null): number | null => {
    if (sequence == null || sequence === 0) return sequence
    if (sequence > parentThroughSequence) throw new SfProjectCopyError("/source_4493f4eded15f2168b64a9be", '互动分支状态包含目标序号之后的引用。')
    // Shift older prehistory too: otherwise a branch of a branch can alias an
    // old negative reference with a newly rebased event of the child session.
    const next = sequence - parentThroughSequence - 1
    if (!Number.isSafeInteger(next)) throw new SfProjectCopyError("/source_a3f5cd3c988810ae645d00a5", '互动分支事件引用超出安全范围。')
    return next
  }
  for (const item of state.messages) {
    item.eventSequence = rebase(item.eventSequence)!
    item.replyToSequence = rebase(item.replyToSequence)
    item.supersededBySequence = rebase(item.supersededBySequence)
  }
  for (const item of state.knowledge) item.sourceEventSequence = rebase(item.sourceEventSequence)!
  for (const item of state.memories) {
    item.sourceEventSequences = item.sourceEventSequences.map(sequence => rebase(sequence)!)
    item.proposalSequence = rebase(item.proposalSequence)!
    item.decisionSequence = rebase(item.decisionSequence)
  }
  for (const item of state.relationships) item.lastChangedSequence = rebase(item.lastChangedSequence)!
  for (const item of state.relationshipHistory) {
    item.eventSequence = rebase(item.eventSequence)!
    item.sourceEventSequence = rebase(item.sourceEventSequence)!
  }
  for (const item of state.threads) {
    item.openedSequence = rebase(item.openedSequence)!
    item.resolvedSequence = rebase(item.resolvedSequence)
  }
  if (state.chatNarrative) rebaseChatNarrativeStateV1(state.chatNarrative, value => rebase(value)!)
  const scenes = [...state.sceneHistory, ...(state.activeScene ? [state.activeScene] : [])]
  for (const item of scenes) {
    item.startedAtSequence = rebase(item.startedAtSequence)!
    item.endedAtSequence = rebase(item.endedAtSequence)
  }
  return state
}
