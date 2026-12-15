import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText as sfRuntimeText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  RulePackV1,
  TtrpgCharacterAuthoringModeV2,
  TtrpgCharacterProgressionModelV2,
  TtrpgCharacterSheetV2,
  TtrpgCharacterTemplateV1,
} from '../types'

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
type CharacterSheetTemplateV2 = Omit<TtrpgCharacterTemplateV1, 'characterSheet' | 'controller'> & {
  controller: TtrpgCharacterTemplateV1['controller'] | 'hybrid'
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_da3fc7d8e01f05d44cec5add", `[ttrpg-character-sheet] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_2a52cd0a556e5a8ec27b22e8",`${sfDetailP02} 字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if (!normalized || normalized.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP04} 为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}
function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = text(value, label, 200)
  if (!KEY.test(result)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP05} 不是稳定 key`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return result
}
function stringList(value: unknown, label: string | SfProjectCopyFragment, maximum = 100, allowEmpty = true): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP06)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP06} 必须是有界数组`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  const result = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 2_000))
  if (!allowEmpty && result.length === 0) fail(((sfDetailP07)=>new SfProjectCopyText("/source_96eca5170efc9cd1f27e8a00",`${sfDetailP07} 不得为空`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  if (new Set(result).size !== result.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP08} 不允许重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return result
}
function keyList(value: unknown, label: string | SfProjectCopyFragment, maximum = 256): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP09)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP09} 必须是有界数组`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  const result = value.map((item, index) => key(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(result).size !== result.length) fail(((sfDetailP010)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP010} 不允许重复`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  return result
}
function numericRecord(value: unknown, label: string | SfProjectCopyFragment, minimum = 0): Record<string, number> {
  const row = record(value, label)
  if (Object.keys(row).length > 256) fail(((sfDetailP011)=>new SfProjectCopyText("/source_07832c2cc1b885a334539e76",`${sfDetailP011} 字段过多`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return Object.fromEntries(Object.entries(row).map(([entryKey, raw]) => {
    key(entryKey, sfCopyPath(["",".key"],[sfCopyParameter(label)]))
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < minimum || raw > 1_000_000) {
      fail(((sfDetailP012,sfDetailP12)=>new SfProjectCopyText("/source_d92a145034363e31fbcdb239",`${sfDetailP012}.${sfDetailP12} 数值无效`,{p0:sfDetailP012,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(entryKey)))
    }
    return [entryKey, raw]
  }))
}
function sameRecord(left: Record<string, number>, right: Record<string, number>): boolean {
  const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].sort()
  return keys.every(entryKey => left[entryKey] === right[entryKey])
}
function sameKeys(left: string[], right: string[]): boolean {
  return [...left].sort().join('\u0000') === [...right].sort().join('\u0000')
}

export function resolveTtrpgCharacterProgressionV2(input: {
  rulePack: RulePackV1
  attributes: Record<string, number>
}): TtrpgCharacterSheetV2['rules']['progression'] {
  const declaredModel = input.rulePack.advancement.progressionModel
  if (declaredModel === 'rank' || input.rulePack.ruleSystemId === 'storyforge.rank-lite') {
    const power = input.attributes.rankPower
    const order = input.rulePack.advancement.rankOrder?.length ? input.rulePack.advancement.rankOrder : ['D', 'C', 'B', 'A']
    const rankKey = Number.isInteger(power) ? order[Number(power) - 1] ?? null : order[0] ?? null
    if (!rankKey) fail(new SfProjectCopyText("/source_ff3f8233bf20d8b7c7e13fba",'阶位角色必须具有合法初始阶位'))
    return { model: 'rank', level: null, rankKey, experience: 0, unspentPoints: 0 }
  }
  if (declaredModel === 'numeric-level') {
    return { model: 'numeric-level', level: 1, rankKey: null, experience: 0, unspentPoints: 0 }
  }
  return { model: declaredModel ?? 'point-buy', level: null, rankKey: null, experience: 0, unspentPoints: 0 }
}

export function createCompleteTtrpgCharacterSheetV2(input: {
  locale?: LangCode
  template: CharacterSheetTemplateV2
  rulePack: RulePackV1
  authoringMode?: TtrpgCharacterAuthoringModeV2
  identity?: Partial<TtrpgCharacterSheetV2['identity']>
  progression?: TtrpgCharacterSheetV2['rules']['progression']
}): TtrpgCharacterSheetV2 {
  const template = input.template
  const privateGoal = template.playerProfile?.privateGoal ?? template.gmProfile?.objective ?? sfRuntimeText(input.locale, "/source_4d5958f40fb2be437e4b7e18", '在当前战役中完成自己的目标。')
  const secret = template.playerProfile?.secret ?? template.gmProfile?.secret ?? sfRuntimeText(input.locale, "/source_12fc23ee915b38c759d13e02", '由主持人在满足揭示条件后公开的角色秘密。')
  const portrayal = template.playerProfile?.portrayal ?? template.gmProfile?.portrayal ?? sfRuntimeText(input.locale, "/source_bc91058a08f4abc4b60bfa01", '依据角色目标、知识边界和当前处境一致行动。')
  const sourceGrounded = template.sourceRefs.some(ref => ref.startsWith('character:') || ref.startsWith('release-character:'))
  const defaults: TtrpgCharacterSheetV2['identity'] = {
    name: template.name,
    pronouns: sfRuntimeText(input.locale, "/source_0d123df06149eaf920979ad2", '由玩家在 Session Zero 确认'),
    gender: sfRuntimeText(input.locale, "/source_0d123df06149eaf920979ad2", '由玩家在 Session Zero 确认'),
    age: sfRuntimeText(input.locale, "/source_0d123df06149eaf920979ad2", '由玩家在 Session Zero 确认'),
    ancestry: sourceGrounded ? sfRuntimeText(input.locale, "/source_f01ddcb13cfdfc7eb2879b30", '继承冻结世界角色设定') : sfRuntimeText(input.locale, "/source_0d123df06149eaf920979ad2", '由玩家在 Session Zero 确认'),
    occupation: template.role === 'npc' ? sfRuntimeText(input.locale, "/source_165c09faeaf50fb8f6dd0df3", '战役关键人物') : sfRuntimeText(input.locale, "/source_4b067bc9e34c3f45e03b98be", '调查与行动成员'),
    appearance: sourceGrounded ? sfRuntimeText(input.locale, "/source_c65a19dc0dd6b8db3f19aceb", '外观遵循冻结世界角色资料，由玩家与主持人在 Session Zero 确认。') : sfRuntimeText(input.locale, "/source_d6425480fd9fc86f68c27a36", '外观由玩家在 Session Zero 确认。'),
    origin: sourceGrounded ? sfRuntimeText(input.locale, "/source_63b2be6c6314266b5d9eafea", '冻结世界资料') : sfRuntimeText(input.locale, "/source_276202cbe747d907732c4620", '本战役原创'),
    background: template.description,
    personalityTraits: [sfRuntimeText(input.locale, "/source_2a98b5d3d707a3867cba357f", '会依据既定动机和当前处境作出选择')],
    beliefs: [sfRuntimeText(input.locale, "/source_1f3d140f1a76b7bae3d2c2b3", '行动应当产生真实后果，且不替其他玩家角色作决定')],
    flaws: [sfRuntimeText(input.locale, "/source_53b7c915c4a9f33b805cab33", '在压力下会暴露自身局限')],
    fears: [sfRuntimeText(input.locale, "/source_8d65431cc0de660ce366f8cd", '失去重要的人、关系或目标')],
    desires: [privateGoal],
    boundaries: [sfRuntimeText(input.locale, "/source_a4f3f5df2e0290d5b0465e9b", '服从 Session Zero 已确认的边界、帷幕和暂停信号')],
    shortTermGoal: privateGoal,
    longTermGoal: sfRuntimeText(input.locale, "/source_3aab15ef7f61fa1a93514915", '让角色在战役推进、关系变化和代价选择中完成可追踪的成长弧线。'),
    publicKnowledge: [((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(input.locale, "/source_e86ffb35e871519f51a52255", `${sfRuntimeP0} 是当前战役中的${sfRuntimeP1}。`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(template.name)}`,`${(template.role === 'player' ? sfRuntimeText(input.locale, "/source_4d9fb9f3e16c900b96f9aa86", '玩家角色') : sfRuntimeText(input.locale, "/source_4316a9648dd13024f61b111e", '非玩家角色'))}`)],
    privateKnowledge: [secret],
    safetyNotes: [sfRuntimeText(input.locale, "/source_27c62ceaed9420bd4ccb5fac", '不得用角色秘密绕过玩家同意或安全工具。')],
    portrayal,
    voice: sfRuntimeText(input.locale, "/source_4178691a64cf98f5452fcd55", '用符合角色背景、关系和情绪状态的语言表达，不泄露角色未知信息。'),
    sampleLines: [sfRuntimeText(input.locale, "/source_8ee0c3a1cedaf180437d51d4", '我先确认现场，再决定要付出什么代价。')],
    relationships: [],
    worldBindings: template.sourceRefs.map((ref, index) => ({
      kind: ref.startsWith('character:') || ref.startsWith('release-character:') ? 'character' : 'custom',
      key: `binding.${index + 1}`,
      label: ref,
      sourceRefs: [ref],
    })),
  }
  const identity = { ...defaults, ...structuredClone(input.identity ?? {}) }
  const sheet: TtrpgCharacterSheetV2 = {
    schema: 'storyforge.ttrpg-character-sheet',
    version: 2,
    characterKey: template.characterKey,
    identity,
    rules: {
      progression: structuredClone(input.progression
        ?? resolveTtrpgCharacterProgressionV2({ rulePack: input.rulePack, attributes: template.attributes })),
      attributes: structuredClone(template.attributes),
      skills: structuredClone(template.skills),
      resourceKeys: Object.keys(template.resources).sort(),
      defenseKeys: input.rulePack.derivedStats.map(item => item.key),
      proficiencyKeys: [],
      abilityKeys: [...template.actionKeys],
      itemKeys: [...template.itemKeys],
      currency: { [input.rulePack.advancement.currencyKey]: 0 },
    },
    authoring: {
      mode: input.authoringMode ?? (sourceGrounded ? 'world-conversion' : 'guided'),
      rationale: sourceGrounded
        ? sfRuntimeText(input.locale, "/source_ffac2d6fe59314bc6d561280", '叙事身份由冻结世界资料约束；数值、能力和物品由冻结 RulePack 单独校验。')
        : sfRuntimeText(input.locale, "/source_a5a57f5e6b7f51aa8cacfebc", '以战役席位需求和冻结 RulePack 创建，任何数值权限均来自规则层。'),
      sourceRefs: [...template.sourceRefs],
      license: input.rulePack.license.name,
      lockedFields: ['characterKey', 'rules.resourceKeys', 'rules.defenseKeys'],
    },
    gates: {
      characterComplete: true,
      ruleLegal: true,
      playableRole: true,
      secretScope: true,
      validatedAgainst: `${input.rulePack.ruleSystemId}@${input.rulePack.ruleSystemVersion}`,
    },
  }
  return parseTtrpgCharacterSheetV2(sheet, template, input.rulePack)
}

export function parseTtrpgCharacterSheetV2(
  value: unknown,
  template: CharacterSheetTemplateV2,
  rulePack: RulePackV1,
): TtrpgCharacterSheetV2 {
  const root = record(value, 'characterSheet')
  exact(root, ['schema', 'version', 'characterKey', 'identity', 'rules', 'authoring', 'gates'], 'characterSheet')
  if (root.schema !== 'storyforge.ttrpg-character-sheet' || root.version !== 2) fail(new SfProjectCopyText("/source_bfa0c1136baa7be790e1f4df",'schema/version 无效'))
  if (key(root.characterKey, 'characterSheet.characterKey') !== template.characterKey) fail(new SfProjectCopyText("/source_230ab04c06d9ab555fd33abc",'characterKey 与角色模板不一致'))

  const identity = record(root.identity, 'characterSheet.identity')
  exact(identity, [
    'name', 'pronouns', 'gender', 'age', 'ancestry', 'occupation', 'appearance', 'origin', 'background',
    'personalityTraits', 'beliefs', 'flaws', 'fears', 'desires', 'boundaries', 'shortTermGoal', 'longTermGoal',
    'publicKnowledge', 'privateKnowledge', 'safetyNotes', 'portrayal', 'voice', 'sampleLines', 'relationships', 'worldBindings',
  ], 'characterSheet.identity')
  const requiredIdentityTexts = [
    'name', 'pronouns', 'gender', 'age', 'ancestry', 'occupation', 'appearance', 'origin', 'background',
    'shortTermGoal', 'longTermGoal', 'portrayal', 'voice',
  ] as const
  for (const field of requiredIdentityTexts) text(identity[field], `characterSheet.identity.${field}`)
  if (text(identity.name, 'characterSheet.identity.name', 300) !== template.name) fail(new SfProjectCopyText("/source_2f435aa4cb504bbac8739b6b",'身份姓名与角色模板不一致'))
  for (const field of ['personalityTraits', 'beliefs', 'flaws', 'fears', 'desires', 'boundaries', 'publicKnowledge', 'privateKnowledge', 'safetyNotes', 'sampleLines'] as const) {
    stringList(identity[field], `characterSheet.identity.${field}`, 100, true)
  }
  const publicKnowledge = stringList(identity.publicKnowledge, 'characterSheet.identity.publicKnowledge')
  const privateKnowledge = stringList(identity.privateKnowledge, 'characterSheet.identity.privateKnowledge')
  if (privateKnowledge.some(item => publicKnowledge.includes(item))) fail(new SfProjectCopyText("/source_b719abdc585f81f9a15281d4",'同一知识不能同时标为公开和私密'))
  if (!Array.isArray(identity.relationships) || identity.relationships.length > 100) fail(new SfProjectCopyText("/source_3321172b9dacb133c9b86ae0",'relationships 必须是有界数组'))
  const relationshipKeys = identity.relationships.map((raw, index) => {
    const row = record(raw, `relationships[${index}]`)
    exact(row, ['targetRef', 'label', 'bond', 'visibility'], `relationships[${index}]`)
    const targetRef = text(row.targetRef, 'relationship.targetRef', 300)
    const label = text(row.label, 'relationship.label', 300)
    text(row.bond, 'relationship.bond', 2_000)
    if (!['public', 'private', 'gm-only'].includes(String(row.visibility))) fail(new SfProjectCopyText("/source_e66f2dc85edbc5afd8564bc7",'relationship.visibility 无效'))
    return `${targetRef}\u0000${label}`
  })
  if (new Set(relationshipKeys).size !== relationshipKeys.length) fail(new SfProjectCopyText("/source_5814c33ee52e3be1984b56f8",'relationships 不允许重复'))
  if (!Array.isArray(identity.worldBindings) || identity.worldBindings.length > 100) fail(new SfProjectCopyText("/source_b2e0ce54a311e59d1fd56c9c",'worldBindings 必须是有界数组'))
  identity.worldBindings.forEach((raw, index) => {
    const row = record(raw, `worldBindings[${index}]`)
    exact(row, ['kind', 'key', 'label', 'sourceRefs'], `worldBindings[${index}]`)
    if (!['character', 'location', 'faction', 'artifact', 'event', 'lore', 'custom'].includes(String(row.kind))) fail(new SfProjectCopyText("/source_93597ed6f0412a57048b91ea",'worldBinding.kind 无效'))
    key(row.key, 'worldBinding.key')
    text(row.label, 'worldBinding.label', 500)
    keyList(row.sourceRefs, 'worldBinding.sourceRefs', 100)
  })

  const rules = record(root.rules, 'characterSheet.rules')
  exact(rules, ['progression', 'attributes', 'skills', 'resourceKeys', 'defenseKeys', 'proficiencyKeys', 'abilityKeys', 'itemKeys', 'currency'], 'characterSheet.rules')
  const attributes = numericRecord(rules.attributes, 'characterSheet.rules.attributes', -1_000_000)
  const skills = numericRecord(rules.skills, 'characterSheet.rules.skills')
  if (!sameRecord(attributes, template.attributes)) fail(new SfProjectCopyText("/source_613673a0cd3371890974f839",'角色卡属性与角色模板机械权限不一致'))
  if (!sameRecord(skills, template.skills)) fail(new SfProjectCopyText("/source_ac35383c9a7ddea7e4b148ff",'角色卡技能与角色模板机械权限不一致'))
  const resourceKeys = keyList(rules.resourceKeys, 'characterSheet.rules.resourceKeys')
  const defenseKeys = keyList(rules.defenseKeys, 'characterSheet.rules.defenseKeys')
  const proficiencyKeys = keyList(rules.proficiencyKeys, 'characterSheet.rules.proficiencyKeys')
  const abilityKeys = keyList(rules.abilityKeys, 'characterSheet.rules.abilityKeys')
  const itemKeys = keyList(rules.itemKeys, 'characterSheet.rules.itemKeys')
  if (!sameKeys(resourceKeys, Object.keys(template.resources))) fail(new SfProjectCopyText("/source_8950e6a372705602a80fef3b",'角色卡资源与角色模板不一致'))
  if (defenseKeys.some(entryKey => !rulePack.derivedStats.some(item => item.key === entryKey))) fail(new SfProjectCopyText("/source_deaf7d43eda92f60a9cb3671",'角色卡引用未知防御/派生值'))
  if (!sameKeys(abilityKeys, template.actionKeys)) fail(new SfProjectCopyText("/source_69738f1623f7c07a2213d244",'角色卡能力权限与角色模板不一致'))
  if (!sameKeys(itemKeys, template.itemKeys)) fail(new SfProjectCopyText("/source_96ca4ac0bf321c122e40f0f2",'角色卡物品权限与角色模板不一致'))
  proficiencyKeys.forEach(entryKey => key(entryKey, 'proficiencyKey'))
  const currency = numericRecord(rules.currency, 'characterSheet.rules.currency')
  if (Object.keys(currency).length !== 1 || currency[rulePack.advancement.currencyKey] == null) fail(new SfProjectCopyText("/source_a907bca0164cd2116c3990bc",'角色卡成长货币与 RulePack 不一致'))
  const progression = record(rules.progression, 'characterSheet.rules.progression')
  exact(progression, ['model', 'level', 'rankKey', 'experience', 'unspentPoints'], 'characterSheet.rules.progression')
  const model = String(progression.model) as TtrpgCharacterProgressionModelV2
  if (!['numeric-level', 'rank', 'point-buy', 'classless'].includes(model)) fail(new SfProjectCopyText("/source_eb51f1e782c185c8209ba58b",'progression.model 无效'))
  if (!Number.isInteger(progression.experience) || Number(progression.experience) < 0
    || !Number.isInteger(progression.unspentPoints) || Number(progression.unspentPoints) < 0) fail(new SfProjectCopyText("/source_6f801f8c261bba1a3d5529fd",'成长点必须是非负整数'))
  if (model === 'numeric-level') {
    if (!Number.isInteger(progression.level) || Number(progression.level) < 1 || progression.rankKey !== null) fail(new SfProjectCopyText("/source_f760017db8b1a74b119bdac4",'等级制成长字段无效'))
  } else if (model === 'rank') {
    const rankOrder = rulePack.advancement.rankOrder?.length ? rulePack.advancement.rankOrder : ['D', 'C', 'B', 'A']
    if (progression.level !== null || !rankOrder.includes(String(progression.rankKey))) fail(new SfProjectCopyText("/source_b2407981c124d4b582cef7ba",'阶位制成长字段无效'))
  } else if (progression.level !== null || progression.rankKey !== null) fail(new SfProjectCopyText("/source_87a2e1fee6963bf4980c2d0f",'无等级成长不能携带 level/rankKey'))

  const authoring = record(root.authoring, 'characterSheet.authoring')
  exact(authoring, ['mode', 'rationale', 'sourceRefs', 'license', 'lockedFields'], 'characterSheet.authoring')
  if (!['manual', 'guided', 'ai', 'world-conversion'].includes(String(authoring.mode))) fail(new SfProjectCopyText("/source_2e0b3b3e4e0d5cd9d48ba387",'authoring.mode 无效'))
  text(authoring.rationale, 'authoring.rationale')
  text(authoring.license, 'authoring.license', 500)
  const sourceRefs = keyList(authoring.sourceRefs, 'authoring.sourceRefs', 100)
  if (template.sourceRefs.some(ref => !sourceRefs.includes(ref))) fail(new SfProjectCopyText("/source_230b918e6994e170ee2daf87",'角色卡缺少模板来源引用'))
  stringList(authoring.lockedFields, 'authoring.lockedFields', 100)

  const gates = record(root.gates, 'characterSheet.gates')
  exact(gates, ['characterComplete', 'ruleLegal', 'playableRole', 'secretScope', 'validatedAgainst'], 'characterSheet.gates')
  if (gates.characterComplete !== true || gates.ruleLegal !== true || gates.playableRole !== true || gates.secretScope !== true) {
    fail(new SfProjectCopyText("/source_4541bad61def85b5d7dc94f1",'角色卡四项发布门未全部通过'))
  }
  if (text(gates.validatedAgainst, 'gates.validatedAgainst', 300) !== `${rulePack.ruleSystemId}@${rulePack.ruleSystemVersion}`) {
    fail(new SfProjectCopyText("/source_debdc8fae04edd9777c98392",'角色卡没有绑定当前冻结 RulePack'))
  }
  return structuredClone(root) as unknown as TtrpgCharacterSheetV2
}
