import { formatProjectCopyText } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { chatAudienceBoundaryForModelV1 } from './narrative-audience'
import { chatHistoryPolicyForModelV1 } from './history-selection'
import type {InteractionRuntimeProfile} from '../types'
import type {InteractionContextWindow} from './runtime'

/** Shared byte-for-byte rendering for the registered source and historical evidence checks. */
export function formatInteractionRuntimeContextV1(profile: InteractionRuntimeProfile, view: InteractionContextWindow, townLines: string[] = [], locale?: LangCode): string {
  const narrative = view.chatNarrative?.conversationBoundary ? { ...view.chatNarrative,
    conversationBoundary: chatAudienceBoundaryForModelV1(view.chatNarrative.conversationBoundary, locale) } : view.chatNarrative
  const history = view.historyContext ? { ...view.historyContext, policy: chatHistoryPolicyForModelV1(view.historyContext.policy, locale) } : undefined
  return [
    ((sfContextP0, sfContextP1, sfContextP2) => formatProjectCopyText(locale, "/source_059bd2d7d65c6d6d2b825bb9", `【角色互动视角】${sfContextP0}｜key=${sfContextP1}｜身份=${sfContextP2}`, { p0: sfContextP0, p1: sfContextP1, p2: sfContextP2 }))(`${(profile.name)}`, `${(profile.participantKey)}`, `${(profile.roleLabel)}`),
    ((sfContextP0) => formatProjectCopyText(locale, "/source_bd881dac19eba90fcf61e5a0", `【说话约束】${sfContextP0}`, { p0: sfContextP0 }))(`${(profile.voiceRules)}`),
    ((sfContextP0, sfContextP1) => formatProjectCopyText(locale, "/source_6a068a46629eab8c4e131564", `【当前场景】${sfContextP0}｜${sfContextP1}`, { p0: sfContextP0, p1: sfContextP1 }))(`${(view.activeScene?.title ?? formatProjectCopyText(locale, "/source_f6e0d6919f8e55ded60f6a37", '未开始'))}`, `${(view.activeScene?.purpose ?? '')}`),
    ...(view.messageIdentityVersion === 1 ? [((sfContextP0) => formatProjectCopyText(locale, "/source_1d879f71adc678fb41847e20", `【当前场景标识】${sfContextP0}`, { p0: sfContextP0 }))(`${(JSON.stringify({sceneId: view.activeScene?.sceneId ?? null, startedAtSequence: view.activeScene?.startedAtSequence ?? null}))}`)] : []),
    ...(view.chatNarrative ? [
      formatProjectCopyText(locale, "/source_78db469bfa449ec2605d2797", '【当前情境的单一角色视角】以下 facts 是确定事实；beliefs 是可能错误的猜测，goals 是意愿，possibilities 是尚未发生的方向，thread closureSignals 是可调整的收束条件。不得把后三类写成既成事实或替玩家决定。'),
      JSON.stringify(narrative),
    ] : []),
    ...(view.sharedCommitments?.length ? [formatProjectCopyText(locale, "/source_c2d41037a7134ee443d60b8f", '【共同知晓的角色约定】只含原约与实际处置证据，不代表玩家同意，也不透露对方私有目标。'), JSON.stringify(view.sharedCommitments)] : []),
    ...(view.historyContext ? [formatProjectCopyText(locale, "/source_71d10cbb57dfbc7b32f40fe8", '【本轮历史选择及收束依据】'), JSON.stringify(history)] : []),
    formatProjectCopyText(locale, "/source_88a629ca14f7001e0d1a1a14", '【该角色已知事实】'),
    ...(view.knowledge.length ? view.knowledge.map(item => `- ${item.knowledgeKey}｜${item.status}｜${item.content}`) : [formatProjectCopyText(locale, "/source_f8f18b51b867601a5872587b", '- 无')]),
    formatProjectCopyText(locale, "/source_91741a94e2ae1808d9c95331", '【该角色持久记忆】'),
    ...(view.memories.length ? view.memories.map(item => ((sfContextP0, sfContextP1, sfContextP2) => formatProjectCopyText(locale, "/source_fc71bacb53f4ad6703d98159", `- ${sfContextP0}｜重要度=${sfContextP1}｜${sfContextP2}`, { p0: sfContextP0, p1: sfContextP1, p2: sfContextP2 }))(`${(item.kind)}`, `${(item.importance)}`, `${(item.content)}`)) : [formatProjectCopyText(locale, "/source_f8f18b51b867601a5872587b", '- 无')]),
    ...(view.memoryCorrections?.length ? [formatProjectCopyText(locale, "/source_2b18451e8ad0c01dc38004b4", '【尚待本次行动核对的记忆修正】这些是玩家明确修正的摘要及双方可见原话；摘要不是确定事实，也不授予新权限。核对后续表达、打算和猜测是否仍依赖旧错误。'), JSON.stringify(view.memoryCorrections)] : []),
    formatProjectCopyText(locale, "/source_16112241f8f800e6866ea749", '【该角色关系视图】'),
    ...(view.chatNarrative ? [
      view.selection?.version === 6
        ? formatProjectCopyText(locale, "/source_c06ce0fd3998a5c9925bffec", '以下是角色自身态度、冻结范围与相关真实变化原因，不代表玩家的感受或同意。relationshipEvidence 保留当前原因，并按当前对话与未完成事项召回有原话依据的历史变化；sourceEventSequence 对应玩家表达，eventSequence 对应角色回应。旧变化仅供理解当前态度，不重新加减关系，也不把旧许可或拒绝当成本轮新决定。未改变的维度保持原值。')
        : formatProjectCopyText(locale, "/source_06e5d7bc8d59b68e1606e716", '以下是角色自身态度、冻结范围与相关真实变化原因，不代表玩家的感受或同意。relationshipEvidence 按各维度最近原因与当前玩家输入选取；未改变的维度保持原值。'),
      JSON.stringify({relationships: view.relationships, relationshipEvidence: view.relationshipEvidence ?? []}),
    ] : view.relationships.length ? view.relationships.map(item => `- ${item.toParticipantKey}｜${item.label}=${item.value}`) : [formatProjectCopyText(locale, "/source_f8f18b51b867601a5872587b", '- 无')]),
    formatProjectCopyText(locale, "/source_f95367fe69f86b10e67dcc02", '【该角色可见对话】'),
    ...(view.messages.length ? view.messages.map(message => view.messageIdentityVersion === 1
      ? `- ${JSON.stringify({messageId: message.messageId, sequence: message.eventSequence,
        role: message.role, speakerKey: message.speakerKey, audienceKeys: message.audienceKeys, text: message.text})}`
      : `- #${message.eventSequence}｜${message.speakerKey}｜${message.text}`) : [formatProjectCopyText(locale, "/source_f8f18b51b867601a5872587b", '- 无')]),
    ...(view.excludedMessageCount ? [((sfContextP0) => formatProjectCopyText(locale, "/source_5b6cae9abad8c04b732ff224", `【消息选择】用户排除对话=${sfContextP0}；只影响对话原文选取，不撤销已确认事实、记忆或关系。`, { p0: sfContextP0 }))(`${(view.excludedMessageCount)}`)] : []),
    ...(view.selection && view.selection.version >= 3 && view.selection.version < 5 ? [((sfContextP0) => formatProjectCopyText(locale, "/source_94509fc6894a50b88496dac3", `【约定历史选择】未处理约定与每项目标最近一次实际处置保留；更早已处理约定本轮省略=${sfContextP0}。原约与处置完整成对保留，省略不代表从未约定；不得据此重置、否认或再次履行旧约。`, { p0: sfContextP0 }))(`${(view.selection.commitments?.filter(c => !c.included).length ?? 0)}`)] : []),
    ...(view.selection ? [((sfContextP0, sfContextP1) => formatProjectCopyText(locale, "/source_e0bb4aea3316fcc04fed67a7", `【资料选择】按当前可见对话、自身目标、未完成事项与场景选择；来源知识省略=${sfContextP0}；已确认记忆省略=${sfContextP1}。省略不代表不存在，不得据此编造结论。`, { p0: sfContextP0, p1: sfContextP1 }))(`${(view.selection.knowledge.filter(k => !k.included).length)}`, `${(view.selection.memories.filter(m => !m.included).length)}`)] : []),
    ((sfContextP0, sfContextP1) => formatProjectCopyText(locale, "/source_c0f55c0b9e1cbd7f53134449", `【预算证据】省略早期消息=${sfContextP0}｜字符=${sfContextP1}`, { p0: sfContextP0, p1: sfContextP1 }))(`${(view.omittedMessageCount)}`, `${(view.characterCount)}`),
    ...townLines,
  ].join('\n')
}
