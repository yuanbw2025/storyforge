import { expect, it } from 'vitest'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { compileAdventureModuleV1, compileInteractionModulesV1 } from '../../src/lib/product-production/product-module-compilers'
import { characterChatBaselineInput } from '../helpers/character-chat-baseline'

it('compiles native interaction frames while preserving authored voices, names, knowledge and frozen identities', async () => {
  await prepareProjectCopyLocale('en')
  const input = characterChatBaselineInput()
  const legacy = compileInteractionModulesV1(input)
  input.brief.instructionLocale = 'en'
  const original = structuredClone(input)
  const native = compileInteractionModulesV1(input)
  expect(input).toEqual(original)
  expect(native.profiles.map(profile => profile.name)).toEqual(legacy.profiles.map(profile => profile.name))
  expect(native.profiles.map(profile => profile.initialKnowledge)).toEqual(legacy.profiles.map(profile => profile.initialKnowledge))
  expect(native.profiles.map(profile => profile.characterKey)).toEqual(legacy.profiles.map(profile => profile.characterKey))
  expect(native.profiles[0].voiceRules).toContain(input.sourceCatalog!.characters![0].description)
  expect(native.profiles[0].voiceRules).toContain(input.brief.intent.contentBoundaries[0])
  expect(native.profiles.map(profile => profile.roleLabel)).not.toEqual(legacy.profiles.map(profile => profile.roleLabel))
  expect(JSON.stringify(native.profiles.map(profile => profile.relationshipDimensions))).not.toMatch(/\p{Script=Han}/u)
  expect(native.sceneTemplates.map(scene => scene.sceneKey)).toEqual(legacy.sceneTemplates.map(scene => scene.sceneKey))
})

it('compiles native legacy-adventure defaults without translating author nodes or changing action settlement', async () => {
  await prepareProjectCopyLocale('en')
  const input = characterChatBaselineInput()
  input.narrative.choices = [{ choiceKey: 'author.choice', sourceNodeKey: 'opening', targetNodeKey: 'end', text: '保留原文 / Keep this', description: 'Author choice', displayConditionJson: 'null', availableConditionJson: 'null', effectsJson: '[]', unavailableReason: '作者设定', tags: [], order: 0 }]
  const legacy = compileAdventureModuleV1(input)
  input.brief.instructionLocale = 'en'
  const original = structuredClone(input)
  const native = compileAdventureModuleV1(input)
  expect(input).toEqual(original)
  expect(native.quests.map(quest => quest.title)).toEqual(legacy.quests.map(quest => quest.title))
  expect(native.locations.map(location => location.title)).toEqual(legacy.locations.map(location => location.title))
  const settlement = (content: typeof native) => content.actions.map(action => ({
    key: action.key, kind: action.kind, locationKey: action.locationKey, targetKey: action.targetKey,
    requirements: action.requirements, rule: action.rule, successEffects: action.successEffects,
    costlySuccessEffects: action.costlySuccessEffects, failureEffects: action.failureEffects,
    repeatable: action.repeatable, narrativeChoiceKey: action.narrativeChoiceKey, interaction: action.interaction,
  }))
  expect(settlement(native)).toEqual(settlement(legacy))
  expect(native.actions.find(action => action.kind === 'look')!.label).toContain(input.narrative.nodes[0].title)
  expect(native.actions[0].failureText).toContain(input.narrative.choices[0].text)
  expect(native.actions.find(action => action.kind === 'look')!.failureText).not.toMatch(/\p{Script=Han}/u)
  expect(native.actions[0].failureText).not.toBe(legacy.actions[0].failureText)
  expect(native.actions.find(action => action.key === 'action.take.field-notes')!.successText)
    .not.toBe(legacy.actions.find(action => action.key === 'action.take.field-notes')!.successText)
})

it('keeps authored character identity overrides and rule authority while localizing only newly supplied sheet defaults', async () => {
  const { createCompleteTtrpgCharacterSheetV2 } = await import('../../src/lib/ttrpg/character-sheet')
  const { createRankLiteRulePackV1 } = await import('../../src/lib/ttrpg/rank-lite-rule-pack')
  const { evaluateRuleNumberExpressionV1 } = await import('../../src/lib/ttrpg/rule-pack')
  const rulePack = createRankLiteRulePackV1()
  const attributes = Object.fromEntries(rulePack.attributes.map(attribute => [attribute.key, attribute.defaultValue]))
  const template = {
    characterKey: 'author.hero', seatKey: 'seat.hero', name: '作者姓名 / Author name', description: 'Author 原始背景 / français',
    sourceRefs: ['character:author.hero'], role: 'player' as const, controller: 'human' as const, attributes,
    attributeMappings: Object.fromEntries(rulePack.attributes.map(attribute => [attribute.key, {
      value: attributes[attribute.key], derivationRule: 'Author 原始映射', sourceRefs: ['character:author.hero'], authorConfirmed: true,
    }])),
    skills: {}, resources: Object.fromEntries(rulePack.resources.map(resource => [resource.key, evaluateRuleNumberExpressionV1(resource.maximumFormula, attributes)])),
    itemKeys: [], actionKeys: rulePack.actions.map(action => action.key), portraitAssetKey: null,
    playerProfile: { privateGoal: 'I choose française 中文', secret: 'Author 私密内容', portrayal: '自由选择 / Play freely' }, gmProfile: null,
  }
  const identity = { age: '作者自定年龄', appearance: 'Author 原始外观', voice: 'Parler librement 原文', sampleLines: ['作者台词 / Author line'] }
  const input = { template, rulePack, identity }, before = structuredClone(input)
  const legacy = createCompleteTtrpgCharacterSheetV2(input)
  await prepareProjectCopyLocale('en')
  const native = createCompleteTtrpgCharacterSheetV2({ ...input, locale: 'en' })
  expect(input).toEqual(before)
  expect(native.identity).toMatchObject(identity)
  expect(native.identity.name).toBe(template.name)
  expect(native.identity.background).toBe(template.description)
  expect(native.identity.shortTermGoal).toBe(template.playerProfile.privateGoal)
  expect(native.identity.privateKnowledge).toEqual([template.playerProfile.secret])
  expect(native.identity.portrayal).toBe(template.playerProfile.portrayal)
  expect(native.identity.worldBindings).toEqual(legacy.identity.worldBindings)
  expect(native.rules).toEqual(legacy.rules)
  expect(native.gates).toEqual(legacy.gates)
  expect(legacy.identity.pronouns).toBe('由玩家在 Session Zero 确认')
  expect([native.identity.pronouns, native.identity.gender, native.identity.ancestry, native.authoring.rationale].join(' ')).not.toMatch(/\p{Script=Han}/u)
  expect(native.identity.publicKnowledge[0].split(template.name).join('')).not.toMatch(/\p{Script=Han}/u)
})
