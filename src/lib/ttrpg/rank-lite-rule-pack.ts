import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText as sfRuleText } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { RuleNumberExpressionV1, RulePackV1 } from '../types'
import { parseRulePackV1, runRulePackFixturesV1 } from './rule-pack'

const constant = (value: number): RuleNumberExpressionV1 => ({ op: 'constant', value })
const attribute = (key: string): RuleNumberExpressionV1 => ({ op: 'attribute', key })
const add = (...values: RuleNumberExpressionV1[]): RuleNumberExpressionV1 => ({ op: 'add', values })
const multiply = (left: RuleNumberExpressionV1, right: RuleNumberExpressionV1): RuleNumberExpressionV1 => ({ op: 'multiply', left, right })
const unlimited = () => ({ mode: 'unlimited' as const, maximum: null, resourceKey: null, cost: null, sharedPoolKey: null, cooldownRounds: null, reset: [] })
const itemMechanics = (category: string) => ({ category, stackPolicy: 'unique' as const, maxStack: 1, weight: null, equipSlots: [], requiresAttunement: false, maximumCharges: null, maximumDurability: null })

export const TTRPG_RANK_LITE_TIERS_V2 = ['D', 'C', 'B', 'A'] as const
export type TtrpgRankLiteTierV2 = typeof TTRPG_RANK_LITE_TIERS_V2[number]

export function rankLiteTierForPowerV2(power: number): TtrpgRankLiteTierV2 {
  if (!Number.isInteger(power) || power < 1 || power > 4) throw new SfProjectCopyError("/source_032c868c0764c4ab96f05f02", '[rank-lite] rankPower 必须是 1～4')
  return TTRPG_RANK_LITE_TIERS_V2[power - 1]
}

export interface TtrpgRankLiteQuickCardV2 {
  tier: TtrpgRankLiteTierV2
  name: string
  description: string
  attributes: Record<'rankPower' | 'body' | 'mind' | 'presence', number>
  skills: string[]
  itemKeys: string[]
  actionKeys: string[]
}

function buildRankLiteRulePackV1(locale?: LangCode): RulePackV1 {
  return {
  schema: 'storyforge.rule-pack', version: 1,
  ruleSystemId: 'storyforge.rank-lite', ruleSystemVersion: '1.0.0',
  title: sfRuleText(locale, "/source_09981982799b14c35c957c3b", 'Rank Lite'),
  description: sfRuleText(locale, "/source_590b637774751c25868c4e68", '以 D/C/B/A 四阶能力、d20 核心检定、明确行动/反应、次数与冷却构成的 StoryForge 第一方快速跑团规则。'),
  license: {
    licenseId: 'storyforge-rank-lite-1.0', name: sfRuleText(locale, "/source_94d72032423d47d4d1d77907", 'StoryForge Rank Lite 第一方许可'),
    attribution: sfRuleText(locale, "/source_db8b53fb66b60f3a24fd1298", 'Rank Lite original rules; copyright StoryForge contributors.'),
    commercialUse: true, derivativesAllowed: true, sourceUrl: null,
  },
  attributes: [
    { key: 'rankPower', name: sfRuleText(locale, "/source_0c5d342f9054d4c9dcf8ddc5", '阶位'), description: sfRuleText(locale, "/source_f2c6f8bf88d0f97c290720f6", 'D=1、C=2、B=3、A=4；决定整体能力和招牌技次数。'), minimum: 1, maximum: 4, defaultValue: 2 },
    { key: 'body', name: sfRuleText(locale, "/source_5f9727eea22a2d18134581e7", '体魄'), description: sfRuleText(locale, "/source_9e3c2f5a4047cefc47112e40", '力量、耐力和危险行动。'), minimum: 0, maximum: 4, defaultValue: 1 },
    { key: 'mind', name: sfRuleText(locale, "/source_ac498cfc20c760683c0663f8", '心智'), description: sfRuleText(locale, "/source_bd919e06acfe33a1f5d46a3b", '调查、知识和精密行动。'), minimum: 0, maximum: 4, defaultValue: 1 },
    { key: 'presence', name: sfRuleText(locale, "/source_9e39f8203630f7204f9ea7e7", '风度'), description: sfRuleText(locale, "/source_4191b9181515134bcfe2b132", '交涉、意志和关系行动。'), minimum: 0, maximum: 4, defaultValue: 1 },
  ],
  derivedStats: [
    { key: 'defense', name: sfRuleText(locale, "/source_75ba7a572706c98eaf57aab1", '防御'), description: sfRuleText(locale, "/source_716a28bc5deb49d9ffca1850", '攻击行动的基础目标。'), formula: add(constant(7), attribute('body'), attribute('rankPower')), minimum: 8, maximum: 15 },
    { key: 'load', name: sfRuleText(locale, "/source_26594e5a6385e10997bbd82b", '负重'), description: sfRuleText(locale, "/source_463b56041254cc17fdbfee11", '便利携带的物品格。'), formula: add(constant(2), attribute('body'), attribute('rankPower')), minimum: 3, maximum: 10 },
  ],
  diceModels: [
    { key: 'rank-d20', name: sfRuleText(locale, "/source_ccf40860cc07e8bc037693c3", '核心 d20'), count: 1, sides: 20, keep: 'all' },
    { key: 'impact-d6', name: sfRuleText(locale, "/source_da9ca39b6780040d6e8c939d", '影响 d6'), count: 1, sides: 6, keep: 'all' },
  ],
  checks: [
    { key: 'standard', name: sfRuleText(locale, "/source_9eb3f961a70512510d26856e", '标准检定'), diceModelKey: 'rank-d20', attributeKeys: ['rankPower', 'body', 'mind', 'presence'], targetMode: 'meet-or-beat', defaultDifficulty: 12, criticalSuccessMargin: 8, criticalFailureMargin: 8 },
  ],
  resources: [
    { key: 'vigor', name: sfRuleText(locale, "/source_5ad0c596f2dc3f506247683f", '耐久'), description: sfRuleText(locale, "/source_fef72077b5638bef3bf9a17f", '伤势、劳累和危险代价。'), maximumFormula: add(constant(4), multiply(attribute('body'), constant(2)), attribute('rankPower')), initialMode: 'maximum', minimum: 0 },
    { key: 'momentum', name: sfRuleText(locale, "/source_b44ba0c03b215df51cb1b3ff", '势能'), description: sfRuleText(locale, "/source_3eb7313b70f2bac533133673", '协助和特殊行动所消耗的可恢复资源。'), maximumFormula: add(attribute('rankPower'), attribute('mind')), initialMode: 'maximum', minimum: 0 },
  ],
  conditions: [
    { key: 'hindered', name: sfRuleText(locale, "/source_973ea026221e6205651a333b", '受阻'), description: sfRuleText(locale, "/source_0568f6e03f7621eb12bb7d01", '检定 -2。'), stacking: 'replace', maximumStacks: 1, defaultDurationRounds: 1, checkModifier: -2 },
    { key: 'guarded', name: sfRuleText(locale, "/source_bea3d4d1b63bf9ee98093aae", '受护'), description: sfRuleText(locale, "/source_70aa71c30293c17bf9136195", '下一次相关检定 +2。'), stacking: 'replace', maximumStacks: 1, defaultDurationRounds: 1, checkModifier: 2 },
    { key: 'wounded', name: sfRuleText(locale, "/source_5566cea6bae2a5998b2ba4f8", '负伤'), description: sfRuleText(locale, "/source_9139068da6cbbfaea7293982", '持续伤势；由治疗或效果计划移除。'), stacking: 'stack', maximumStacks: 3, defaultDurationRounds: null, checkModifier: -1 },
  ],
  actions: [
    { key: 'investigate', name: sfRuleText(locale, "/source_cd69d24f7b529097dc1a1d19", '调查'), description: sfRuleText(locale, "/source_cb8047f7c50b5d547c9d0379", '观察、研究或重建事实。'), phase: 'action', target: 'scene', costResourceKey: null, costAmount: 0, usage: unlimited(), effects: [{ kind: 'check', checkKey: 'standard', attributeKey: 'mind' }] },
    { key: 'influence', name: sfRuleText(locale, "/source_985b61f771ba16f1b5a9c4ff", '交涉'), description: sfRuleText(locale, "/source_276a6ca99de5554a872912a9", '说服、欺骗、鼓舞或威慑。'), phase: 'action', target: 'single-enemy', costResourceKey: null, costAmount: 0, usage: unlimited(), effects: [{ kind: 'check', checkKey: 'standard', attributeKey: 'presence' }] },
    { key: 'overcome', name: sfRuleText(locale, "/source_61191b616cdbf6e3a6308fac", '突破'), description: sfRuleText(locale, "/source_34ee67be4d15e75f074f9449", '以体魄解决障碍。'), phase: 'action', target: 'scene', costResourceKey: null, costAmount: 0, usage: unlimited(), effects: [{ kind: 'check', checkKey: 'standard', attributeKey: 'body' }] },
    { key: 'strike', name: sfRuleText(locale, "/source_8226ca02ff365b0793dc16f8", '攻击'), description: sfRuleText(locale, "/source_e27b8dc60fdd7e4a02a74ed5", '命中后造成 d6 影响。'), phase: 'action', target: 'single-enemy', costResourceKey: null, costAmount: 0, usage: unlimited(), effects: [{ kind: 'check', checkKey: 'standard', attributeKey: 'body' }, { kind: 'damage', resourceKey: 'vigor', diceModelKey: 'impact-d6', modifierAttributeKey: 'rankPower' }] },
    { key: 'assist', name: sfRuleText(locale, "/source_25cf6ae88a4ec8886e4ef3a9", '协助'), description: sfRuleText(locale, "/source_91a8d24ba94c7c9079d85731", '消耗 1 势能使同伴受护。'), phase: 'action', target: 'single-ally', costResourceKey: null, costAmount: 0, usage: { mode: 'resource-cost', maximum: null, resourceKey: 'momentum', cost: 1, sharedPoolKey: null, cooldownRounds: null, reset: [] }, effects: [{ kind: 'condition', conditionKey: 'guarded', stacks: 1 }] },
    { key: 'protect', name: sfRuleText(locale, "/source_41ae3af021f943875ddc869e", '护援反应'), description: sfRuleText(locale, "/source_3e736cc466acb033d8847d22", '在他人回合为同伴提供掩护。'), phase: 'reaction', target: 'single-ally', costResourceKey: null, costAmount: 0, usage: unlimited(), effects: [{ kind: 'condition', conditionKey: 'guarded', stacks: 1 }] },
    { key: 'signature', name: sfRuleText(locale, "/source_8aa923a27f805a8300699ac3", '招牌技'), description: sfRuleText(locale, "/source_e3502d226f72ed74d5846778", '每场景两次的强力行动。'), phase: 'action', target: 'single-enemy', costResourceKey: null, costAmount: 0, usage: { mode: 'charges', maximum: 2, resourceKey: null, cost: null, sharedPoolKey: null, cooldownRounds: null, reset: ['scene', 'long-rest'] }, effects: [{ kind: 'check', checkKey: 'standard', attributeKey: 'rankPower' }, { kind: 'damage', resourceKey: 'vigor', diceModelKey: 'impact-d6', modifierAttributeKey: 'rankPower' }] },
    { key: 'recover', name: sfRuleText(locale, "/source_e08574120d3b42a0ce54472f", '休整'), description: sfRuleText(locale, "/source_78e80fb8be0d1b8cf421a140", '恢复耐久，冷却两轮。'), phase: 'downtime', target: 'self', costResourceKey: null, costAmount: 0, usage: { mode: 'cooldown', maximum: null, resourceKey: null, cost: null, sharedPoolKey: null, cooldownRounds: 2, reset: ['scene', 'long-rest'] }, effects: [{ kind: 'resource', resourceKey: 'vigor', delta: 2 }] },
  ],
  turnStructure: { initiativeDiceModelKey: 'rank-d20', initiativeAttributeKey: 'mind', phases: ['start', 'action', 'end'], actionsPerTurn: 1, reactionsPerRound: 1 },
  items: [
    { key: 'field-kit', name: sfRuleText(locale, "/source_b7a1325c5273bcaedb4221a4", '专业工具'), description: sfRuleText(locale, "/source_a26f186b3daea54135fbf366", '与角色专长相符的工具包。'), tags: ['tool'], grantedActionKeys: ['investigate'], mechanics: itemMechanics('tool') },
    { key: 'sidearm', name: sfRuleText(locale, "/source_2c94dcb779dfa85b2e021be3", '制式武器'), description: sfRuleText(locale, "/source_06dc4cd6536a8ee39de200ad", '用于危险冲突的基础装备。'), tags: ['weapon'], grantedActionKeys: ['strike'], mechanics: itemMechanics('weapon') },
    { key: 'protective-gear', name: sfRuleText(locale, "/source_46b41b32381e66f96b6051ca", '防护装具'), description: sfRuleText(locale, "/source_60643bc96275b610a5ac8251", '降低环境风险的基础装备。'), tags: ['armor'], grantedActionKeys: ['protect'], mechanics: itemMechanics('armor') },
  ],
  advancement: {
    currencyKey: 'xp', currencyName: sfRuleText(locale, "/source_00a2cc61b72e2e73ec7383c9", '成长点'), awardPerMilestone: 1,
    attributeIncreaseCost: 3, maximumAttributeValue: 4,
    progressionModel: 'rank', skillIncreaseCost: 2, maximumSkillValue: 6,
    levelIncreaseCost: 5, maximumLevel: 20, rankOrder: ['D', 'C', 'B', 'A'], rankIncreaseCost: 4,
  },
  characterSheetUi: { sections: [
    { key: 'identity', title: sfRuleText(locale, "/source_7faf3a251ab731d46bab43fe", '阶位与属性'), fieldKeys: ['rankPower', 'body', 'mind', 'presence'] },
    { key: 'derived', title: sfRuleText(locale, "/source_0193949ff79c32482f531446", '派生值'), fieldKeys: ['defense', 'load'] },
    { key: 'resources', title: sfRuleText(locale, "/source_daa6d02a55bc3de909f27179", '资源'), fieldKeys: ['vigor', 'momentum'] },
  ] },
  compendium: [
    { key: 'rank.tiers', title: sfRuleText(locale, "/source_c0b079bb94479213bf0ccc3f", 'D/C/B/A 阶位'), category: 'core', body: sfRuleText(locale, "/source_fff7e49cf03c0e3717b27cf6", 'D、C、B、A 对应阶位值 1～4。阶位参与核心检定、资源和招牌技效果，但不会覆盖具体属性专长。'), relatedKeys: ['rankPower'] },
    { key: 'rank.check', title: sfRuleText(locale, "/source_13ac6eac7e9c0b96eae47088", '核心检定'), category: 'check', body: sfRuleText(locale, "/source_2fd32b093ad027cd417b6528", '掷 d20，加对应属性与公开修正，达到难度即成功；超过或低于 8 形成关键结果。'), relatedKeys: ['rank-d20', 'standard'] },
    { key: 'rank.usage', title: sfRuleText(locale, "/source_c638d37e607601a24fd4f861", '次数与冷却'), category: 'core', body: sfRuleText(locale, "/source_3fc4779e37c8daa7e0efc7e7", '招牌技每场景 2 次；休整使用后冷却 2 轮；反应每轮恢复。所有变化进入事件账本。'), relatedKeys: ['signature', 'recover', 'protect'] },
    { key: 'rank.safety', title: sfRuleText(locale, "/source_edc919b4fbc920659c199874", '安全工具'), category: 'safety', body: sfRuleText(locale, "/source_1ca158d8ce865e9d5968f790", '任何参与者都可暂停、淡出或退出，无需解释私人边界。'), relatedKeys: [] },
  ],
  migrations: [],
  tests: [
    { fixtureKey: 'rank-d', attributes: { rankPower: 1, body: 1, mind: 1, presence: 1 }, expectedDerivedStats: { defense: 9, load: 4 }, expectedResourceMaximums: { vigor: 7, momentum: 2 } },
    { fixtureKey: 'rank-a', attributes: { rankPower: 4, body: 4, mind: 3, presence: 2 }, expectedDerivedStats: { defense: 15, load: 10 }, expectedResourceMaximums: { vigor: 16, momentum: 7 } },
  ],
}
}

export const RANK_LITE_RULE_PACK_V1: RulePackV1 = buildRankLiteRulePackV1();

export function createRankLiteRulePackV1(locale?: LangCode): RulePackV1 {
  const pack = parseRulePackV1(locale === undefined ? RANK_LITE_RULE_PACK_V1 : buildRankLiteRulePackV1(locale))
  runRulePackFixturesV1(pack)
  return pack
}

export function createRankLiteQuickCardsV2(locale?: LangCode): TtrpgRankLiteQuickCardV2[] {
  const cards: TtrpgRankLiteQuickCardV2[] = [
    { tier: 'D', name: sfRuleText(locale, "/source_89746324d46ba3f26296e3bc", 'D级新人'), description: sfRuleText(locale, "/source_42c3639e9e05abb7ce3ca59c", '均衡、易学，适合第一次参与。'), attributes: { rankPower: 1, body: 1, mind: 1, presence: 1 }, skills: [sfRuleText(locale, "/source_f262badacb76ab43faaefdb3", '观察'), sfRuleText(locale, "/source_1801730da3f73a3a7fddb64f", '求生')], itemKeys: ['field-kit'], actionKeys: ['investigate', 'overcome', 'assist', 'protect', 'signature', 'recover'] },
    { tier: 'C', name: sfRuleText(locale, "/source_9f389d7add9c97b89305c37e", 'C级专员'), description: sfRuleText(locale, "/source_e272596de417e40a325e7603", '擅长调查与现场判断。'), attributes: { rankPower: 2, body: 1, mind: 2, presence: 1 }, skills: [sfRuleText(locale, "/source_cd69d24f7b529097dc1a1d19", '调查'), sfRuleText(locale, "/source_2ce2847cbc4743b660109125", '知识')], itemKeys: ['field-kit', 'protective-gear'], actionKeys: ['investigate', 'influence', 'assist', 'protect', 'signature', 'recover'] },
    { tier: 'B', name: sfRuleText(locale, "/source_1f4dc9387421dd79ed86041a", 'B级行动者'), description: sfRuleText(locale, "/source_91c8adb87e0d0014163544c4", '在冲突和护援中可靠。'), attributes: { rankPower: 3, body: 3, mind: 1, presence: 1 }, skills: [sfRuleText(locale, "/source_6efa526f558bed42abaf79bb", '格斗'), sfRuleText(locale, "/source_a9d130d79595672c8023969d", '运动')], itemKeys: ['sidearm', 'protective-gear'], actionKeys: ['overcome', 'strike', 'assist', 'protect', 'signature', 'recover'] },
    { tier: 'A', name: sfRuleText(locale, "/source_25b7e31bc205c9097527f5c8", 'A级核心'), description: sfRuleText(locale, "/source_1bccb4c4169ba6a92d420ae0", '强大但仍受次数、资源和团队协作约束。'), attributes: { rankPower: 4, body: 2, mind: 3, presence: 2 }, skills: [sfRuleText(locale, "/source_815334824018f9a3dd1aca33", '统筹'), sfRuleText(locale, "/source_9d7407c8a36aac6cdd769c1f", '洞察')], itemKeys: ['field-kit', 'sidearm', 'protective-gear'], actionKeys: ['investigate', 'influence', 'overcome', 'strike', 'assist', 'protect', 'signature', 'recover'] },
  ]
  for (const card of cards) {
    if (rankLiteTierForPowerV2(card.attributes.rankPower) !== card.tier) throw new SfProjectCopyError("/source_814c046bbeeb14255408dc98", '[rank-lite] 快速卡阶位映射无效')
  }
  return structuredClone(cards)
}
