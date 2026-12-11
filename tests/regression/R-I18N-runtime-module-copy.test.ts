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
