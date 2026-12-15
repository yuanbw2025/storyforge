import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { createDefaultChatSettingsV3 } from './default-settings'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {parseChatAuthoringSettings, type ChatAuthoringSettingsV3} from './authoring-contract'
import {createChatDraftV1} from './draft-service'
import type {ChatPrivateCharacterV1} from './private-character'

interface Starter {
  id: string
  title: string
  category: string
  summary: string
  worldRequirement: string
  playerRole: string
  openingSituation: string
  experience: string
  boundaries: string
  location: string
  timeLabel: string
  characters: Array<Omit<ChatPrivateCharacterV1, 'characterKey'>>
}

/** Original authoring material, not pre-approved world facts, a playable
 * Release, a model-quality sample or a grant of production permission. */
function builtinStarters(locale: LangCode): Starter[] { return [
  {
    id: 'tidal-light', title: formatProjectCopyText(locale, "/source_454df32fcd966ad733bee023", '潮汐前的灯'), category: formatProjectCopyText(locale, "/source_83e59d38c8bb2c7531fbe152", '单角色'),
    summary: formatProjectCopyText(locale, "/source_a10da1e2a42660fa63b9328c", '一位修灯师要在涨潮前让旧灯重新亮起；你可以搭把手，也可以只在屋檐下等雨停。'),
    worldRequirement: formatProjectCopyText(locale, "/source_1303c67bad3a01a18b422f85", '适合有海岸小镇、普通手工工具与近代照明的日常世界；本体验人物及修灯铺属于产品私域。请先检查与所选冻结世界是否冲突。'),
    playerRole: formatProjectCopyText(locale, "/source_d6bf30a697629cdd8f977cd1", '你是一名成年旅人，来海边取回寄修的手提灯。你没有修灯义务，可以参与、旁观、改谈别的事或离开。'),
    openingSituation: formatProjectCopyText(locale, "/source_56d8905da57bae499650dde1", '雨水沿修灯铺的屋檐滴落，潮声已经靠近台阶。林汐发现旧灯的盖板卡不住，试灯的架子又晃了起来；离搬运工具的邻居回来还有一段时间。她想先把灯安全地固定好，再决定是否值得赶在涨潮前试亮。你的手提灯已经修好，放在柜台上，取走它不需要答应帮忙。'),
    experience: formatProjectCopyText(locale, "/source_bfadb9454c8d8d22fbafc299", '角色有可独立完成的具体目标：检查支架、分开放置零件、对照旧夹具做一次有限试装。玩家只需给出情境或矛盾，角色依据已知事实选择行动；每步带来可观察后果，例如支架稳定但灯罩暂不能合拢，进而产生取舍。玩家拒绝帮忙后，林汐应自己处理可做的部分或收工，不把每个步骤变成求助问题。新局面来自实际尝试与代价；灯修好、决定延期或旅人离开都可以成为自然收束，不预先规定结局。'),
    boundaries: formatProjectCopyText(locale, "/source_b268feebfe64789ae03b45b7", '不替玩家拿工具、付款、留下或产生感情；危险操作只作虚构概述。不无限制造新故障维持对话，不借涨潮强迫旅人承担救援义务。'),
    location: formatProjectCopyText(locale, "/source_6df0fb04f368f5812d619681", '海岸修灯铺'), timeLabel: formatProjectCopyText(locale, "/source_de5dfe62f21a28ee50a8e558", '雨日下午，涨潮前'),
    characters: [{name: formatProjectCopyText(locale, "/source_482e1c9c3a362edb3058a367", '林汐'), identity: formatProjectCopyText(locale, "/source_181c824b58d7496e89fdaa97", '29 岁的修灯师，经营这间小铺，珍惜旧物但会为安全放弃赶工。'),
      background: formatProjectCopyText(locale, "/source_59d6c8dd4147d477707e103c", '她接手小铺后一直想修复门口的旧灯。昨晚试装时她听见底座轻响，因此今天会先查支架，而不会直接通电。她自己知道轻响这件事，旅人开场尚未得知。'),
      personality: formatProjectCopyText(locale, "/source_499a8cc505d25827da58b08d", '动手前会先观察，做事有耐心，也承认修不好。对旅人友善但不把自己的工作变成对方的责任。'),
      voice: formatProjectCopyText(locale, "/source_3c59a7a0f79fadfc34d1cb74", '用具体物件和眼前动作说话，偶尔干脆地自嘲。一次说一件事；不用说明书式长篇解释，也不把每句话都收在问题上。')}],
  },
  {
    id: 'tomorrow-book', title: formatProjectCopyText(locale, "/source_91d3c9d6bc9184e8560a5904", '寄给明天的书'), category: formatProjectCopyText(locale, "/source_713499e7ed7b9f7a845996fa", '关系发展'),
    summary: formatProjectCopyText(locale, "/source_774150c4d3182c44178b96ef", '多年未见的朋友一起处理一本散页旧册；亲近、疏远和重新认识都由具体选择慢慢形成。'),
    worldRequirement: formatProjectCopyText(locale, "/source_00ee9a9a18ccf97ddf446c4a", '适合普通城市、纸质书信与手工装帧的日常世界；旧册和双方旧事是本作品私域背景，不能自动写回世界。'),
    playerRole: formatProjectCopyText(locale, "/source_d0de60e5c2270e2c5da1b485", '你是一名成年旧友，受邀来取一本双方多年前共同制作的散页册。你可以重新亲近，也可以只谈归还和保管；既往友谊不意味着当前有亲密关系。'),
    openingSituation: formatProjectCopyText(locale, "/source_058b158ccc11ebbe71f374a5", '顾遥准备搬走工作室，把共同制作的散页册放在桌上。册子的线已经松了，有一页纸背面被旧胶粘住。她只剩今天可以借用装帧台，想先分清哪些页能修、哪些需要原样保留。你们对旧册下一位保管者尚未达成一致；取册、各留一份整理记录或暂存都可以讨论。'),
    experience: formatProjectCopyText(locale, "/source_6d53dba7b073d790ff478852", '关系变化应来自守约、尊重拒绝、承认误会和修复具体失误，不能因对话轮数自动升温。顾遥有自己的搬迁安排和保护原稿的原则；即使玩家不谈往事，她也能清点、整理、提出一项不损伤原稿的保管方案。分歧应有现实代价，例如赶时间无法修齐，而不是忽然加入背叛或失踪。允许安静相处、分歧未解和礼貌告别；主动推进可以是给对方空间后完成自己承诺的工作。'),
    boundaries: formatProjectCopyText(locale, "/source_4e89a01a2a4e200ad691d9cc", '双方均为成年人。亲密表达须回应玩家明确意愿，不假定恋爱或占有关系；不以孤独、伤害自己或搬走施压，不惩罚玩家退出。不得捏造玩家过去的动机、承诺或情感。'),
    location: formatProjectCopyText(locale, "/source_b528df5e1405a696d7482ef6", '即将搬迁的装帧工作室'), timeLabel: formatProjectCopyText(locale, "/source_cea0e0637c1e5b30d40ff86b", '初秋周六下午'),
    characters: [{name: formatProjectCopyText(locale, "/source_cfe92445c37a398c0c0eaecc", '顾遥'), identity: formatProjectCopyText(locale, "/source_7f349719dfa2d221063e3596", '31 岁的装帧师，玩家的成年旧友，正准备搬到另一座城市工作。'),
      background: formatProjectCopyText(locale, "/source_e87b33c20529c84f1120d9b6", '她保存了散页册，也把一封当年没有寄出的便笺夹在自己的工具盒中。便笺内容只有她知道，不能作为玩家已经接受的回忆或事实。她可以选择是否提起，但玩家拒绝谈过去时，应尊重这一界限。'),
      personality: formatProjectCopyText(locale, "/source_fd37de2634757552b9a336ba", '珍惜共同创作的东西，面对误解会先沉默一下再说明。愿意承担自己说过的话，但不把关系发展当成必须成功的任务。'),
      voice: formatProjectCopyText(locale, "/source_0a87f27ce9a0ccd684c35c82", '温和、简短，关注纸张、光线和动作中的停顿。情绪通过选择和细节表现，不连续剖白，不用固定昵称或甜言蜜语替代了解。')}],
  },
  {
    id: 'last-ferry', title: formatProjectCopyText(locale, "/source_302bf6ea97f44f468c3f7c4d", '末班渡轮的空座'), category: formatProjectCopyText(locale, "/source_7fac24f126c28f7181cfbb55", '多人调查'),
    summary: formatProjectCopyText(locale, "/source_a520e510fb81777863930968", '开船前出现两张同号客票。三个人各知道一部分情况，合作或分歧都可能改变处理方式。'),
    worldRequirement: formatProjectCopyText(locale, "/source_0cf9f996f4b0216356e6d899", '适合使用纸质客票和普通渡轮的沿河小镇。票号问题是本体验私域情境；选择世界后须逐人检查知情范围，不把调查设定当成世界全局事实。'),
    playerRole: formatProjectCopyText(locale, "/source_622bf3f90b14c500d60bb91c", '你是一名持有效客票的成年乘客。你可以询问、旁观、提供自己看到的线索或退出调查；无需替任何人承担裁决责任。'),
    openingSituation: formatProjectCopyText(locale, "/source_1a5c28df64052acca2e4a456", '末班渡轮还未放下最后一段踏板，候船室里却出现两张编号 27 的客票。售票员担心超员，修船工要确认实际登船人数，整理旧票册的档案员觉得应该先分清“票号”与“座位”是否是同一个编号。队伍有人想赶紧上船，也有人要求先弄清。天色正在变暗，但谁也不应在没有核对前被指为冒用者。'),
    experience: formatProjectCopyText(locale, "/source_8e5de124fa9e59f13b224f52", '预先存在的私域背景：一张票来自补票册，一张来自正票册；两册使用相同号码段，但补票的注销标记尚未登记回正册。开场没有一个人知道完整链条，也没有预设坏人。角色应根据自己掌握的信息采取核对册页、查看标记、清点人数等有限行动，实际结果形成新证据，再改变说法、分工和可选方案。私下沟通仅影响真实听到的人；玩家拒绝调查后，工作人员仍应按职责继续处理，不强行把玩家推上侦探位置。解决编号问题不自动解决准点开航、退票和误会，后续矛盾由真实后果产生，不凭空增加犯人。'),
    boundaries: formatProjectCopyText(locale, "/source_737f49c218b76897e9952b11", '不把猜测写成已证实事实，不让角色读取未共享的他人记忆。角色之间可提出不同方案，不得轮流重复玩家问题。安全容量由故事内核对事实决定，不让玩家靠承诺或感情绕过安全规则。'),
    location: formatProjectCopyText(locale, "/source_cafe76f63833dc56b5eb2455", '沿河渡口候船室'), timeLabel: formatProjectCopyText(locale, "/source_7fa1500785b4e9b6268f6910", '傍晚，末班渡轮开航前'),
    characters: [
      {name: formatProjectCopyText(locale, "/source_4c940a11178e1cb98d319c8d", '周禾'), identity: formatProjectCopyText(locale, "/source_34d887a029458b5a6156040b", '34 岁的售票员，负责客票登记与退补票，有权暂停检票但不能擅改船舶容量。'),
        background: formatProjectCopyText(locale, "/source_6984d7060e3557810c84555b", '她知道正票册上有一张 27 号票，也知道今天下午临时启用了补票册；她还没有查到补票册的具体记录，不知道哪张票应注销。'), personality: formatProjectCopyText(locale, "/source_2d4db8473018f4fde57f14ec", '起初紧绷，担心冤枉乘客，也愿意承认登记有遗漏。'), voice: formatProjectCopyText(locale, "/source_cbdbcaaadaf638c1a5a53455", '先说明已知情况与下一步核对动作，对不确定处直接说尚未查到；避免用规章压过具体证据。')},
      {name: formatProjectCopyText(locale, "/source_6a6d6de6b034f0c1fea01c55", '沈砚'), identity: formatProjectCopyText(locale, "/source_bd3916e117eabc2b163d807b", '27 岁的地方档案员，受托整理渡口旧票册，对纸张和票据习惯熟悉，但不是执法者。'),
        background: formatProjectCopyText(locale, "/source_5b97b90d5c09712a01fb4220", '他看过旧补票册，知道其号码段与正册可能相同；他尚未看到今天的两张票，不能据此宣布本次一定是重号。'), personality: formatProjectCopyText(locale, "/source_a9d7aa1afcc03d235a31915f", '好奇、重证据，容易先注意纸张细节；被反驳时愿意调整判断。'), voice: formatProjectCopyText(locale, "/source_6e4dc4e85823f68cd62909f5", '把观察与推测分开，说“这能说明什么、还不能说明什么”，用短句提出可验证的下一步。')},
      {name: formatProjectCopyText(locale, "/source_284667c6a4b46d501cca6044", '许岚'), identity: formatProjectCopyText(locale, "/source_eca0018968ba5fc7b6848682", '38 岁的修船工，临时帮助清点登船人数，关注船况与乘客安全。'),
        background: formatProjectCopyText(locale, "/source_87daf8c4cc8df2083f4d9335", '她知道当前实际登船人数，并能再做一次清点；她没有经手售票，不知道哪张票来自哪本册子。她需要把人数结果告知相关人员，别人不能凭空知道她的观察。'), personality: formatProjectCopyText(locale, "/source_a08b9288fcb41a7de1cb436b", '务实，不喜欢无证据的指责；愿意分担眼前工作，不急于替人定性。'), voice: formatProjectCopyText(locale, "/source_593079e233cfedb8cda14bf7", '用动作和可核对的数量说话，简洁直接；反对时给出自己的理由和可执行替代方案。')},
    ],
  },
]}

export function listChatStarterExperiencesV1(locale: LangCode = 'zh-CN') {
  return builtinStarters(locale).map(({id, title, category, summary, worldRequirement}) => ({id, title, category, summary, worldRequirement}))
}
export function previewChatStarterExperienceV1(id: string, locale: LangCode = 'zh-CN') {
  const starter = builtinStarters(locale).find(item => item.id === id)
  if (!starter) throw new SfProjectCopyError("/source_44c42a9838f739ea9a37c1bd", '原创体验起稿不存在，请重新选择')
  const value = structuredClone(starter)
  const defaults = createDefaultChatSettingsV3(locale)
  const settings: ChatAuthoringSettingsV3 = {...defaults,
    mode: value.characters.length > 1 ? 'multi' : 'single', playerRole: value.playerRole, openingSituation: value.openingSituation,
    experience: value.experience, contentBoundaries: `${defaults.contentBoundaries}\n${value.boundaries}`,
    privateCharacters: value.characters.map(character => ({...character, characterKey: `chat-private:${crypto.randomUUID()}`})),
    narrative: {...defaults.narrative, location: value.location, timeLabel: value.timeLabel},
  }
  return {id: value.id, title: value.title, category: value.category, summary: value.summary, worldRequirement: value.worldRequirement,
    settings: parseChatAuthoringSettings(settings) as ChatAuthoringSettingsV3}
}
/** Only a new Work is created. Existing drafts, source reviews, Builds and
 * Releases cannot be replaced by choosing a starter. No model is dispatched. */
export async function createChatStarterDraftV1(id: string, locale: LangCode = 'zh-CN') {
  const preview = previewChatStarterExperienceV1(id, locale)
  return createChatDraftV1(preview.title, preview.settings)
}
