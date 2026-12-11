import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText as sfRuleText } from '../../i18n/project-copy-value'
import type { RuleNumberExpressionV1, RulePackV1 } from "../types";
import { parseRulePackV1, runRulePackFixturesV1 } from "./rule-pack";

const constant = (value: number): RuleNumberExpressionV1 => ({
  op: "constant",
  value,
});
const attribute = (key: string): RuleNumberExpressionV1 => ({
  op: "attribute",
  key,
});
const add = (...values: RuleNumberExpressionV1[]): RuleNumberExpressionV1 => ({
  op: "add",
  values,
});
const floorDivide = (
  value: RuleNumberExpressionV1,
  divisor: number,
): RuleNumberExpressionV1 => ({ op: "floor-divide", value, divisor });
const unlimited = () => ({
  mode: "unlimited" as const,
  maximum: null,
  resourceKey: null,
  cost: null,
  sharedPoolKey: null,
  cooldownRounds: null,
  reset: [],
});
const itemMechanics = (category: string) => ({
  category,
  stackPolicy: "unique" as const,
  maxStack: 1,
  weight: null,
  equipSlots: [],
  requiresAttunement: false,
  maximumCharges: null,
  maximumDurability: null,
});

const PERCENT_TRAITS = [
  "investigation",
  "observation",
  "influence",
  "agility",
  "force",
  "resolve",
] as const;

/** StoryForge-owned d100 investigation rules; no third-party setting text. */
function buildStoryforgeD100InvestigationRulePackV1(locale?: LangCode): RulePackV1 {
  return {
  schema: "storyforge.rule-pack",
  version: 1,
  ruleSystemId: "storyforge.d100-investigation",
  ruleSystemVersion: "1.0.0",
  title: sfRuleText(locale, "/source_e150a114c28c021f7c99e4dc", "StoryForge d100 调查规则"),
  description:
    sfRuleText(locale, "/source_ceac3c8e0b7157c2b5141f10", "面向悬疑、犯罪、惊险与关系调查的第一方百分骰规则。每项关键行动以 1d100 对照角色能力，完整区分大成功、极难成功、困难成功、成功、失败和大失败。"),
  license: {
    licenseId: "storyforge-d100-first-party-1.0",
    name: sfRuleText(locale, "/source_7865f7fa831aebdd2b417c16", "StoryForge d100 第一方内容许可"),
    attribution:
      sfRuleText(locale, "/source_7630b1c4688a44c8f6604256", "StoryForge d100 Investigation original rules; copyright StoryForge contributors."),
    commercialUse: true,
    derivativesAllowed: true,
    sourceUrl: null,
  },
  attributes: [
    {
      key: "investigation",
      name: sfRuleText(locale, "/source_cd69d24f7b529097dc1a1d19", "调查"),
      description: sfRuleText(locale, "/source_2239ec6efbc13a4314e44610", "搜证、研究、复原事件与发现关联。"),
      minimum: 1,
      maximum: 99,
      defaultValue: 50,
    },
    {
      key: "observation",
      name: sfRuleText(locale, "/source_f262badacb76ab43faaefdb3", "观察"),
      description: sfRuleText(locale, "/source_5ca10429078b642b12fb853a", "察觉异常、读取环境与判断他人反应。"),
      minimum: 1,
      maximum: 99,
      defaultValue: 50,
    },
    {
      key: "influence",
      name: sfRuleText(locale, "/source_dfdcd4e5e7bb21697af2dd78", "影响"),
      description: sfRuleText(locale, "/source_db2be4946488728f68953108", "说服、欺瞒、安抚、威慑与建立信任。"),
      minimum: 1,
      maximum: 99,
      defaultValue: 50,
    },
    {
      key: "agility",
      name: sfRuleText(locale, "/source_ff1d8cb95582c06ebf6b8ba4", "灵巧"),
      description: sfRuleText(locale, "/source_60e05238cbe0af88caffa93a", "潜行、闪避、追逐、驾驶与精密操作。"),
      minimum: 1,
      maximum: 99,
      defaultValue: 50,
    },
    {
      key: "force",
      name: sfRuleText(locale, "/source_5f9727eea22a2d18134581e7", "体魄"),
      description: sfRuleText(locale, "/source_e7dee00af4d33a10480e38b5", "力量、耐力、格斗与承受伤害。"),
      minimum: 1,
      maximum: 99,
      defaultValue: 50,
    },
    {
      key: "resolve",
      name: sfRuleText(locale, "/source_70b6b26c920c0aaa57cacff1", "定力"),
      description: sfRuleText(locale, "/source_369648a32ae1c5e5ad7226bf", "面对恐惧、压力、诱惑和长期消耗时保持自我。"),
      minimum: 1,
      maximum: 99,
      defaultValue: 50,
    },
  ],
  derivedStats: [
    {
      key: "initiative",
      name: sfRuleText(locale, "/source_0e5a2dde7e94b6a951bbe338", "先机"),
      description: sfRuleText(locale, "/source_27e8af9c3e6b7a0281b9a6c4", "以灵巧的十分之一决定行动先后。"),
      formula: floorDivide(attribute("agility"), 10),
      minimum: 0,
      maximum: 9,
    },
    {
      key: "defense",
      name: sfRuleText(locale, "/source_92d50bd5dfcc72a2b4ed9ec5", "防护"),
      description: sfRuleText(locale, "/source_26f082c7ecf24add63a9206e", "面对直接危险时的简化防护值。"),
      formula: add(constant(5), floorDivide(attribute("agility"), 10)),
      minimum: 5,
      maximum: 14,
    },
    {
      key: "load",
      name: sfRuleText(locale, "/source_de5d80f837fe4cd7a18de28b", "负重格"),
      description: sfRuleText(locale, "/source_75ca9a220d91cc78d34d3f39", "可便利携带的重要物品数量。"),
      formula: add(constant(2), floorDivide(attribute("force"), 10)),
      minimum: 2,
      maximum: 11,
    },
  ],
  diceModels: [
    {
      key: "percentile",
      name: sfRuleText(locale, "/source_5c9b852af1c688c2b8a6235c", "百分骰 d100"),
      count: 1,
      sides: 100,
      keep: "all",
    },
    { key: "impact-d6", name: sfRuleText(locale, "/source_da9ca39b6780040d6e8c939d", "影响 d6"), count: 1, sides: 6, keep: "all" },
  ],
  checks: [
    {
      key: "percent-check",
      name: sfRuleText(locale, "/source_ce03d45913ed850a83e4443e", "百分能力检定"),
      diceModelKey: "percentile",
      attributeKeys: [...PERCENT_TRAITS],
      resolver: {
        mode: "roll-under",
        defaultDifficulty: null,
        hardDivisor: 2,
        extremeDivisor: 5,
        criticalSuccessMaximum: 1,
        criticalFailureMinimum: 96,
      },
    },
  ],
  resources: [
    {
      key: "vigor",
      name: sfRuleText(locale, "/source_d6d2aa99fd698da376bfe5da", "体力"),
      description: sfRuleText(locale, "/source_ff1565bf5f8267247f7d69b4", "伤势、疲劳与追逐消耗。"),
      maximumFormula: add(constant(8), floorDivide(attribute("force"), 10)),
      initialMode: "maximum",
      minimum: 0,
    },
    {
      key: "composure",
      name: sfRuleText(locale, "/source_3845b6f882b0e8d3be618fc2", "镇定"),
      description: sfRuleText(locale, "/source_3ff9d8a875595cbf3c50374b", "承受恐惧、压力与关系冲击的能力。"),
      maximumFormula: add(constant(8), floorDivide(attribute("resolve"), 10)),
      initialMode: "maximum",
      minimum: 0,
    },
    {
      key: "insight",
      name: sfRuleText(locale, "/source_640a6dc6010c95c9be22bad2", "洞见"),
      description: sfRuleText(locale, "/source_c534609d03399dfb9765c126", "推动线索串联、协助和重构假说的稀缺资源。"),
      maximumFormula: add(
        constant(1),
        floorDivide(attribute("investigation"), 25),
      ),
      initialMode: "maximum",
      minimum: 0,
    },
  ],
  conditions: [
    {
      key: "prepared",
      name: sfRuleText(locale, "/source_412ce5ff45e7ac360e7f8a4e", "准备充分"),
      description: sfRuleText(locale, "/source_3e0bd9af5daffe8ec617308c", "相关百分检定阈值 +10。"),
      stacking: "replace",
      maximumStacks: 1,
      defaultDurationRounds: 1,
      checkModifier: 10,
    },
    {
      key: "pressured",
      name: sfRuleText(locale, "/source_062a4aa494000648df0ad48f", "承压"),
      description: sfRuleText(locale, "/source_3cb2e23da6fbd4b8147aae67", "相关百分检定阈值 -10。"),
      stacking: "replace",
      maximumStacks: 1,
      defaultDurationRounds: 1,
      checkModifier: -10,
    },
    {
      key: "shaken",
      name: sfRuleText(locale, "/source_190f1146d8f4fda220f0b58e", "动摇"),
      description: sfRuleText(locale, "/source_e5bd8e5a8afe3f09fdd6b968", "持续心理压力；可叠加，直到安全休整或效果移除。"),
      stacking: "stack",
      maximumStacks: 3,
      defaultDurationRounds: null,
      checkModifier: -5,
    },
  ],
  actions: [
    {
      key: "investigate",
      name: sfRuleText(locale, "/source_df1dbe3e2716486ba56fbb21", "搜证与研究"),
      description: sfRuleText(locale, "/source_d4fc575cbd96e092bcaa98e3", "检查现场、比对资料或重构事件。关键线索遵循失败推进。"),
      phase: "action",
      target: "scene",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [
        {
          kind: "check",
          checkKey: "percent-check",
          attributeKey: "investigation",
        },
      ],
    },
    {
      key: "observe",
      name: sfRuleText(locale, "/source_69e246e305f4019e3d3a4a43", "观察与洞察"),
      description: sfRuleText(locale, "/source_79f3dc40f359495d5ca2a410", "发现异常、尾随迹象或他人的情绪变化。"),
      phase: "action",
      target: "scene",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [
        {
          kind: "check",
          checkKey: "percent-check",
          attributeKey: "observation",
        },
      ],
    },
    {
      key: "influence",
      name: sfRuleText(locale, "/source_001d60fa15205589e4e3d60e", "接触与交涉"),
      description: sfRuleText(locale, "/source_3671b01f4c6341b5bb4142ab", "建立信任、套取信息、施压或平息冲突。"),
      phase: "action",
      target: "single-enemy",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [
        { kind: "check", checkKey: "percent-check", attributeKey: "influence" },
      ],
    },
    {
      key: "evade",
      name: sfRuleText(locale, "/source_202d7d40c55c5c1017f82660", "闪避与追逐"),
      description: sfRuleText(locale, "/source_7c288996e67e6944c98a55f8", "脱离危险、潜行穿越或在追逐中夺取位置。"),
      phase: "action",
      target: "scene",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [
        { kind: "check", checkKey: "percent-check", attributeKey: "agility" },
      ],
    },
    {
      key: "force",
      name: sfRuleText(locale, "/source_71832bd575c9a372366ae03e", "强行突破"),
      description: sfRuleText(locale, "/source_e65d57a371d49ab654a99418", "以体魄突破障碍、搬运重物或承受环境伤害。"),
      phase: "action",
      target: "scene",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [
        { kind: "check", checkKey: "percent-check", attributeKey: "force" },
      ],
    },
    {
      key: "steady",
      name: sfRuleText(locale, "/source_bbeb31059fbf2e8451f70e9f", "稳住心神"),
      description: sfRuleText(locale, "/source_c15eda0a44a29d15cbf7b2a0", "面对恐惧、压力或诱导时保持判断。"),
      phase: "action",
      target: "self",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [
        { kind: "check", checkKey: "percent-check", attributeKey: "resolve" },
      ],
    },
    {
      key: "confront",
      name: sfRuleText(locale, "/source_1d1b6876064af89d2540c216", "正面冲突"),
      description: sfRuleText(locale, "/source_b72edff8c1bb8ccd71dca95f", "体魄检定成功后造成 d6 体力伤害。"),
      phase: "action",
      target: "single-enemy",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [
        { kind: "check", checkKey: "percent-check", attributeKey: "force" },
        {
          kind: "damage",
          resourceKey: "vigor",
          diceModelKey: "impact-d6",
          modifierAttributeKey: null,
        },
      ],
    },
    {
      key: "connect-clues",
      name: sfRuleText(locale, "/source_76e5ee88e0c4dfe59c2c5e79", "串联线索"),
      description: sfRuleText(locale, "/source_ffc8190e5d5ca9ca763365c0", "消耗 1 洞见，将已有证据组织成可验证的新假说。"),
      phase: "action",
      target: "scene",
      costResourceKey: null,
      costAmount: 0,
      usage: {
        mode: "resource-cost",
        maximum: null,
        resourceKey: "insight",
        cost: 1,
        sharedPoolKey: null,
        cooldownRounds: null,
        reset: [],
      },
      effects: [],
    },
    {
      key: "assist",
      name: sfRuleText(locale, "/source_0efef853a8e796faf68ea8b4", "准备协助"),
      description: sfRuleText(locale, "/source_555a466d8629a65c11387272", "用行动让一名同伴在下一次相关检定中准备充分。"),
      phase: "action",
      target: "single-ally",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [{ kind: "condition", conditionKey: "prepared", stacks: 1 }],
    },
    {
      key: "warn",
      name: sfRuleText(locale, "/source_7a9bcfa23c5348c11c7b5942", "及时警告"),
      description: sfRuleText(locale, "/source_59519928c34b5b9fc6d6916a", "以反应提醒同伴，使其获得短暂准备。"),
      phase: "reaction",
      target: "single-ally",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [{ kind: "condition", conditionKey: "prepared", stacks: 1 }],
    },
    {
      key: "recover",
      name: sfRuleText(locale, "/source_d42f35c3009e6d6470288733", "安全休整"),
      description: sfRuleText(locale, "/source_2a761731ab28d86d38e05d5e", "在安全幕间恢复 2 点体力和 2 点镇定；每场景一次。"),
      phase: "downtime",
      target: "self",
      costResourceKey: null,
      costAmount: 0,
      usage: {
        mode: "charges",
        maximum: 1,
        resourceKey: null,
        cost: null,
        sharedPoolKey: null,
        cooldownRounds: null,
        reset: ["scene", "long-rest"],
      },
      effects: [
        { kind: "resource", resourceKey: "vigor", delta: 2 },
        { kind: "resource", resourceKey: "composure", delta: 2 },
      ],
    },
  ],
  turnStructure: {
    initiativeDiceModelKey: "percentile",
    initiativeAttributeKey: "initiative",
    phases: ["start", "action", "end"],
    actionsPerTurn: 1,
    reactionsPerRound: 1,
  },
  items: [
    {
      key: "field-kit",
      name: sfRuleText(locale, "/source_9d623df2fa58223dafd2e35f", "现场调查箱"),
      description: sfRuleText(locale, "/source_21d01de4fea63d3fc23f5fda", "取样、记录、照明与基础检测工具。"),
      tags: ["tool", "investigation"],
      grantedActionKeys: ["investigate", "observe", "connect-clues"],
      mechanics: itemMechanics("tool"),
    },
    {
      key: "recording-device",
      name: sfRuleText(locale, "/source_48a1b465e83f0bfb9b8dc339", "记录设备"),
      description: sfRuleText(locale, "/source_29bc59f27795903a6b3d030f", "保存访谈、环境与时间线证据的便携设备。"),
      tags: ["tool", "evidence"],
      grantedActionKeys: ["observe", "influence"],
      mechanics: itemMechanics("evidence"),
    },
    {
      key: "protective-gear",
      name: sfRuleText(locale, "/source_c9c58623e1a73c873309323a", "防护装备"),
      description: sfRuleText(locale, "/source_0327c8634f3019f504b76ed0", "用于危险现场的基础防护与急救用品。"),
      tags: ["armor", "medical"],
      grantedActionKeys: ["force", "confront", "recover"],
      mechanics: itemMechanics("armor"),
    },
  ],
  advancement: {
    currencyKey: "growth",
    currencyName: sfRuleText(locale, "/source_00a2cc61b72e2e73ec7383c9", "成长点"),
    awardPerMilestone: 2,
    attributeIncreaseCost: 2,
    maximumAttributeValue: 99,
    progressionModel: "classless",
    skillIncreaseCost: 1,
    maximumSkillValue: 99,
    levelIncreaseCost: 5,
    maximumLevel: 20,
    rankOrder: [],
    rankIncreaseCost: 4,
  },
  characterSheetUi: {
    sections: [
      { key: "percent", title: sfRuleText(locale, "/source_13ee6b212ff6adcdc32a98fe", "百分能力"), fieldKeys: [...PERCENT_TRAITS] },
      {
        key: "derived",
        title: sfRuleText(locale, "/source_0193949ff79c32482f531446", "派生值"),
        fieldKeys: ["initiative", "defense", "load"],
      },
      {
        key: "resources",
        title: sfRuleText(locale, "/source_daa6d02a55bc3de909f27179", "资源"),
        fieldKeys: ["vigor", "composure", "insight"],
      },
    ],
  },
  compendium: [
    {
      key: "d100.core",
      title: sfRuleText(locale, "/source_fe992366b88c6a27b0f568ca", "百分检定"),
      category: "check",
      body: sfRuleText(locale, "/source_0abe21c26c4f6bea1b0d2caa", "掷 1d100；结果不高于当前能力阈值即成功。公开修正改变阈值而不改写骰点，阈值始终限制在 1～100。"),
      relatedKeys: ["percentile", "percent-check"],
    },
    {
      key: "d100.degrees",
      title: sfRuleText(locale, "/source_1fb01dd9677e6336a08cbd1f", "成功等级"),
      category: "check",
      body: sfRuleText(locale, "/source_b872c411986ac2860d807700", "不高于阈值的二分之一为困难成功，不高于五分之一为极难成功，结果 1 为大成功；高位失败可形成大失败。"),
      relatedKeys: ["percent-check"],
    },
    {
      key: "d100.clues",
      title: sfRuleText(locale, "/source_9ebe45ef4eaee95f183b7e93", "失败也推进调查"),
      category: "core",
      body: sfRuleText(locale, "/source_40b9c161ef6c3c6ca07b0cd5", "关键线索不可被单次失败永久锁死。失败会让角色获得不完整信息、付出资源、推进危险时钟或暴露位置。"),
      relatedKeys: ["investigate", "connect-clues"],
    },
    {
      key: "d100.pressure",
      title: sfRuleText(locale, "/source_5648541005be9460e707017d", "体力与镇定"),
      category: "condition",
      body: sfRuleText(locale, "/source_a2905ea517eef9415ee2de5c", "身体后果进入体力，心理与关系压力进入镇定；归零触发场景后果，但不允许叙事层跳过账本。"),
      relatedKeys: ["vigor", "composure", "shaken"],
    },
    {
      key: "d100.growth",
      title: sfRuleText(locale, "/source_fa8ace29c09bb10ace08afdf", "无职业成长"),
      category: "advancement",
      body: sfRuleText(locale, "/source_6156f67e94e5d83dcdce6b97", "里程碑奖励成长点，玩家可以提高已有能力或技能，所有花费、上限和选择进入成长账本。"),
      relatedKeys: [...PERCENT_TRAITS],
    },
    {
      key: "d100.safety",
      title: sfRuleText(locale, "/source_81277af5969a7aad9842d74b", "调查题材安全"),
      category: "safety",
      body: sfRuleText(locale, "/source_7c0f5db705c3022eaa8b92b9", "在 Session Zero 中明确禁区、淡出项和内容警告；任何玩家都可暂停或离桌，无需解释私人原因。"),
      relatedKeys: [],
    },
  ],
  migrations: [],
  tests: [
    {
      fixtureKey: "balanced-investigator",
      attributes: {
        investigation: 50,
        observation: 50,
        influence: 50,
        agility: 50,
        force: 50,
        resolve: 50,
      },
      expectedDerivedStats: { initiative: 5, defense: 10, load: 7 },
      expectedResourceMaximums: { vigor: 13, composure: 13, insight: 3 },
    },
    {
      fixtureKey: "specialist-investigator",
      attributes: {
        investigation: 80,
        observation: 70,
        influence: 35,
        agility: 45,
        force: 30,
        resolve: 65,
      },
      expectedDerivedStats: { initiative: 4, defense: 9, load: 5 },
      expectedResourceMaximums: { vigor: 11, composure: 14, insight: 4 },
    },
  ],
};
}

export const STORYFORGE_D100_INVESTIGATION_RULE_PACK_V1: RulePackV1 = buildStoryforgeD100InvestigationRulePackV1();

export function createD100InvestigationRulePackV1(locale?: LangCode): RulePackV1 {
  const pack = parseRulePackV1(locale === undefined ? STORYFORGE_D100_INVESTIGATION_RULE_PACK_V1 : buildStoryforgeD100InvestigationRulePackV1(locale));
  runRulePackFixturesV1(pack);
  return pack;
}
