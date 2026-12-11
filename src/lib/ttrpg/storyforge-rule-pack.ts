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
const multiply = (
  left: RuleNumberExpressionV1,
  right: RuleNumberExpressionV1,
): RuleNumberExpressionV1 => ({ op: "multiply", left, right });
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

/** StoryForge-owned, commercially usable first-party narrative TTRPG rules. */
function buildStoryforgeRulePackV1(locale?: LangCode): RulePackV1 {
  return {
  schema: "storyforge.rule-pack",
  version: 1,
  ruleSystemId: "storyforge.narrative",
  ruleSystemVersion: "2.0.0",
  title: sfRuleText(locale, "/source_2c9db908ca2e850dc4a6d1e9", "StoryForge 叙事 2d6"),
  description:
    sfRuleText(locale, "/source_132b67180020ddfe9c180a62", "面向调查、冒险和人物抉择的完整 2d6 规则：10+ 成功、7–9 部分成功并承担代价、6- 失败前进。所有数值由确定性规则引擎裁决，叙事不能改写骰点。"),
  license: {
    licenseId: "storyforge-first-party-1.0",
    name: sfRuleText(locale, "/source_ade827f7e9e0c5b564a5906d", "StoryForge 第一方内容许可"),
    attribution:
      sfRuleText(locale, "/source_16be9451d6124192ce29aec0", "StoryForge original rules; copyright StoryForge contributors."),
    commercialUse: true,
    derivativesAllowed: true,
    sourceUrl: null,
  },
  attributes: [
    {
      key: "body",
      name: sfRuleText(locale, "/source_5f9727eea22a2d18134581e7", "体魄"),
      description: sfRuleText(locale, "/source_67710d32d590a121c97d89d0", "力量、耐力和直接行动。"),
      minimum: -1,
      maximum: 4,
      defaultValue: 1,
    },
    {
      key: "mind",
      name: sfRuleText(locale, "/source_ac498cfc20c760683c0663f8", "心智"),
      description: sfRuleText(locale, "/source_4e326f220111f07fd1eaf7e6", "观察、推理和知识。"),
      minimum: -1,
      maximum: 4,
      defaultValue: 1,
    },
    {
      key: "presence",
      name: sfRuleText(locale, "/source_9e39f8203630f7204f9ea7e7", "风度"),
      description: sfRuleText(locale, "/source_ff9479e775a76a427cea7d45", "交涉、意志和影响。"),
      minimum: -1,
      maximum: 4,
      defaultValue: 1,
    },
  ],
  derivedStats: [
    {
      key: "defense",
      name: sfRuleText(locale, "/source_75ba7a572706c98eaf57aab1", "防御"),
      description: sfRuleText(locale, "/source_3fa9e355f96351a884075649", "避免直接攻击的目标值。"),
      formula: add(constant(7), attribute("body")),
      minimum: 6,
      maximum: 12,
    },
    {
      key: "load",
      name: sfRuleText(locale, "/source_26594e5a6385e10997bbd82b", "负重"),
      description: sfRuleText(locale, "/source_a7dc7aa99881f437341ab363", "能够便利携带的物品数量。"),
      formula: add(constant(3), attribute("body")),
      minimum: 2,
      maximum: 7,
    },
  ],
  diceModels: [
    { key: "core-2d6", name: sfRuleText(locale, "/source_31436cb4b034f168fb6ba233", "核心 2d6"), count: 2, sides: 6, keep: "all" },
    { key: "impact-d6", name: sfRuleText(locale, "/source_da9ca39b6780040d6e8c939d", "影响 d6"), count: 1, sides: 6, keep: "all" },
  ],
  checks: [
    {
      key: "standard",
      name: sfRuleText(locale, "/source_9eb3f961a70512510d26856e", "标准检定"),
      diceModelKey: "core-2d6",
      attributeKeys: ["body", "mind", "presence"],
      resolver: {
        mode: "total-vs-target",
        defaultDifficulty: 10,
        criticalSuccessMargin: 4,
        criticalFailureMargin: 6,
        partialSuccessWindow: 3,
      },
    },
  ],
  resources: [
    {
      key: "vigor",
      name: sfRuleText(locale, "/source_59dde6608d1a47174c65a6f3", "活力"),
      description: sfRuleText(locale, "/source_085b20fe3071e30e85fa51bf", "承受伤害和劳累的能力。"),
      maximumFormula: add(
        constant(6),
        multiply(attribute("body"), constant(2)),
      ),
      initialMode: "maximum",
      minimum: 0,
    },
    {
      key: "focus",
      name: sfRuleText(locale, "/source_41d42ade41e87ef578050949", "专注"),
      description: sfRuleText(locale, "/source_52f1e7d3699516479b5bae18", "推动调查、协助和特殊行动。"),
      maximumFormula: add(constant(2), attribute("mind")),
      initialMode: "maximum",
      minimum: 0,
    },
  ],
  conditions: [
    {
      key: "hindered",
      name: sfRuleText(locale, "/source_973ea026221e6205651a333b", "受阻"),
      description: sfRuleText(locale, "/source_cb204ac5f98d595caf31bee8", "相关检定 -1。"),
      stacking: "replace",
      maximumStacks: 1,
      defaultDurationRounds: 1,
      checkModifier: -1,
    },
    {
      key: "exposed",
      name: sfRuleText(locale, "/source_7012d74bb768ba0fbea3392a", "暴露"),
      description: sfRuleText(locale, "/source_8664524f8fd2355bfa126e6f", "下一次承受的影响更严重。"),
      stacking: "replace",
      maximumStacks: 1,
      defaultDurationRounds: 1,
      checkModifier: 0,
    },
    {
      key: "inspired",
      name: sfRuleText(locale, "/source_67cbf2377909f865ee97e443", "振奋"),
      description: sfRuleText(locale, "/source_4db50e4c96593db5aa0b4a09", "下一次相关检定 +1。"),
      stacking: "replace",
      maximumStacks: 1,
      defaultDurationRounds: 1,
      checkModifier: 1,
    },
  ],
  actions: [
    {
      key: "investigate",
      name: sfRuleText(locale, "/source_cd69d24f7b529097dc1a1d19", "调查"),
      description:
        sfRuleText(locale, "/source_191c44ed154b1c5acabf6fd5", "观察现场、研究资料或追问细节；部分成功会取得信息但消耗专注。"),
      phase: "action",
      target: "scene",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [
        { kind: "check", checkKey: "standard", attributeKey: "mind" },
        {
          kind: "resource",
          resourceKey: "focus",
          delta: -1,
          targetScope: "actor",
          appliesOnDegrees: ["partial-success"],
        },
        {
          kind: "condition",
          conditionKey: "hindered",
          stacks: 1,
          targetScope: "actor",
          appliesOnDegrees: ["failure", "critical-failure"],
        },
      ],
    },
    {
      key: "influence",
      name: sfRuleText(locale, "/source_dfdcd4e5e7bb21697af2dd78", "影响"),
      description: sfRuleText(locale, "/source_c0eaf653a35b14a6e1539ea9", "说服、欺骗、鼓舞或威慑一个目标；部分成功会暴露自己的诉求。"),
      phase: "action",
      target: "single-enemy",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [
        { kind: "check", checkKey: "standard", attributeKey: "presence" },
        {
          kind: "condition",
          conditionKey: "exposed",
          stacks: 1,
          targetScope: "actor",
          appliesOnDegrees: ["partial-success"],
        },
        {
          kind: "condition",
          conditionKey: "hindered",
          stacks: 1,
          targetScope: "actor",
          appliesOnDegrees: ["failure", "critical-failure"],
        },
      ],
    },
    {
      key: "overcome",
      name: sfRuleText(locale, "/source_f5e0a3147eb5bb4aa26912bf", "克服"),
      description: sfRuleText(locale, "/source_bd62e5a93e0a4020630ce4f6", "用直接行动突破物理障碍；部分成功会付出活力代价。"),
      phase: "action",
      target: "scene",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [
        { kind: "check", checkKey: "standard", attributeKey: "body" },
        {
          kind: "resource",
          resourceKey: "vigor",
          delta: -1,
          targetScope: "actor",
          appliesOnDegrees: ["partial-success"],
        },
        {
          kind: "condition",
          conditionKey: "hindered",
          stacks: 1,
          targetScope: "actor",
          appliesOnDegrees: ["failure", "critical-failure"],
        },
      ],
    },
    {
      key: "strike",
      name: sfRuleText(locale, "/source_8226ca02ff365b0793dc16f8", "攻击"),
      description: sfRuleText(locale, "/source_32f96983ddd6ffdbc189cf58", "对一个敌对目标造成影响；部分成功仍命中，但行动者会暴露。"),
      phase: "action",
      target: "single-enemy",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [
        { kind: "check", checkKey: "standard", attributeKey: "body" },
        {
          kind: "damage",
          resourceKey: "vigor",
          diceModelKey: "impact-d6",
          modifierAttributeKey: null,
          appliesOnDegrees: [
            "partial-success",
            "success",
            "hard-success",
            "extreme-success",
            "critical-success",
          ],
        },
        {
          kind: "condition",
          conditionKey: "exposed",
          stacks: 1,
          targetScope: "actor",
          appliesOnDegrees: ["partial-success"],
        },
      ],
    },
    {
      key: "assist",
      name: sfRuleText(locale, "/source_25cf6ae88a4ec8886e4ef3a9", "协助"),
      description: sfRuleText(locale, "/source_fabc500a3000736a0e94e9f2", "花费专注，让一名同伴获得振奋。"),
      phase: "action",
      target: "single-ally",
      costResourceKey: null,
      costAmount: 0,
      usage: {
        mode: "resource-cost",
        maximum: null,
        resourceKey: "focus",
        cost: 1,
        sharedPoolKey: null,
        cooldownRounds: null,
        reset: [],
      },
      effects: [{ kind: "condition", conditionKey: "inspired", stacks: 1 }],
    },
    {
      key: "guard",
      name: sfRuleText(locale, "/source_96b6a8445aaf713c7761ddf6", "护援"),
      description: sfRuleText(locale, "/source_31749906b77af8e1d10bda56", "在他人的行动中及时掩护一名同伴。"),
      phase: "reaction",
      target: "single-ally",
      costResourceKey: null,
      costAmount: 0,
      usage: unlimited(),
      effects: [{ kind: "condition", conditionKey: "inspired", stacks: 1 }],
    },
    {
      key: "recover",
      name: sfRuleText(locale, "/source_e08574120d3b42a0ce54472f", "休整"),
      description: sfRuleText(locale, "/source_e258d08cc4cec808dcbecb83", "在安全的幕间恢复一点活力；再次使用前需要等待。"),
      phase: "downtime",
      target: "self",
      costResourceKey: null,
      costAmount: 0,
      usage: {
        mode: "cooldown",
        maximum: null,
        resourceKey: null,
        cost: null,
        sharedPoolKey: null,
        cooldownRounds: 2,
        reset: ["scene", "session", "long-rest"],
      },
      effects: [{ kind: "resource", resourceKey: "vigor", delta: 1 }],
    },
  ],
  turnStructure: {
    initiativeDiceModelKey: "core-2d6",
    initiativeAttributeKey: "mind",
    phases: ["start", "action", "end"],
    actionsPerTurn: 1,
    reactionsPerRound: 1,
  },
  items: [
    {
      key: "field-kit",
      name: sfRuleText(locale, "/source_ab75e3b9c6db62f88ec894a5", "调查工具包"),
      description: sfRuleText(locale, "/source_919926a3e8cfd9d6cd79ea6c", "记录、取样和现场检查所需的轻便工具。"),
      tags: ["tool", "investigation"],
      grantedActionKeys: ["investigate"],
      mechanics: itemMechanics("tool"),
    },
    {
      key: "protective-gear",
      name: sfRuleText(locale, "/source_c9c58623e1a73c873309323a", "防护装备"),
      description: sfRuleText(locale, "/source_122435c2c864470c53c576cc", "适合危险现场的基础防护。"),
      tags: ["armor"],
      grantedActionKeys: [],
      mechanics: itemMechanics("armor"),
    },
  ],
  advancement: {
    currencyKey: "growth",
    currencyName: sfRuleText(locale, "/source_00a2cc61b72e2e73ec7383c9", "成长点"),
    awardPerMilestone: 1,
    attributeIncreaseCost: 3,
    maximumAttributeValue: 4,
    progressionModel: "point-buy",
    skillIncreaseCost: 2,
    maximumSkillValue: 6,
    levelIncreaseCost: 5,
    maximumLevel: 20,
    rankOrder: [],
    rankIncreaseCost: 4,
  },
  characterSheetUi: {
    sections: [
      {
        key: "attributes",
        title: sfRuleText(locale, "/source_86de52d178203799951d818b", "属性"),
        fieldKeys: ["body", "mind", "presence"],
      },
      { key: "derived", title: sfRuleText(locale, "/source_0193949ff79c32482f531446", "派生值"), fieldKeys: ["defense", "load"] },
      { key: "resources", title: sfRuleText(locale, "/source_daa6d02a55bc3de909f27179", "资源"), fieldKeys: ["vigor", "focus"] },
    ],
  },
  compendium: [
    {
      key: "rules.checks",
      title: sfRuleText(locale, "/source_c32cc81bb69bee6ee98901c8", "如何检定"),
      category: "check",
      body: sfRuleText(locale, "/source_f7ec876ac95f6f54a28fa7c9", "掷 2d6，加上所选属性和公开修正：10+ 成功，7–9 部分成功并承担规则化代价，6- 失败但故事继续；14+ 为关键成功，4- 为关键失败。"),
      relatedKeys: ["standard", "core-2d6"],
    },
    {
      key: "rules.partial-success",
      title: sfRuleText(locale, "/source_dea000a03396a67cd6e21aa5", "部分成功与代价"),
      category: "core",
      body: sfRuleText(locale, "/source_e7f1a46d0f8ad1da406fc3c4", "部分成功必须同时给出所得与代价。规则效果先结算资源或状态，KP 再依据 ActionReceipt 描述角色反应、场景变化和下一步选择。"),
      relatedKeys: ["standard", "hindered", "exposed"],
    },
    {
      key: "rules.fail-forward",
      title: sfRuleText(locale, "/source_0976843617f6f776556e613a", "失败也推进"),
      category: "core",
      body: sfRuleText(locale, "/source_eb082d10c344d38c404e5e4d", "关键线索不能因单次失败永久消失。失败会带来代价、时间推进、危险或较弱信息。"),
      relatedKeys: ["investigate"],
    },
    {
      key: "rules.safety",
      title: sfRuleText(locale, "/source_edc919b4fbc920659c199874", "安全工具"),
      category: "safety",
      body: sfRuleText(locale, "/source_3aa71153cb3d0ca83117f559", "任何玩家都可暂停、淡出或离场；主持人不得要求解释私人边界。"),
      relatedKeys: [],
    },
  ],
  migrations: [],
  tests: [
    {
      fixtureKey: "baseline",
      attributes: { body: 1, mind: 1, presence: 1 },
      expectedDerivedStats: { defense: 8, load: 4 },
      expectedResourceMaximums: { vigor: 8, focus: 3 },
    },
    {
      fixtureKey: "specialist",
      attributes: { body: 3, mind: 2, presence: 0 },
      expectedDerivedStats: { defense: 10, load: 6 },
      expectedResourceMaximums: { vigor: 12, focus: 4 },
    },
  ],
};
}

export const STORYFORGE_RULE_PACK_V1: RulePackV1 = buildStoryforgeRulePackV1();

/** Parses and runs fixtures so callers never receive an unverified built-in pack. */
export function createStoryForgeRulePackV1(locale?: LangCode): RulePackV1 {
  const parsed = parseRulePackV1(locale === undefined ? STORYFORGE_RULE_PACK_V1 : buildStoryforgeRulePackV1(locale));
  runRulePackFixturesV1(parsed);
  return parsed;
}
