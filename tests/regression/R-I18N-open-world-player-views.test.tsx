import { act, createElement, Fragment } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage, prepareLocale, useTranslation } from '../../src/i18n'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import TextOpenWorldCharacterPanel from '../../src/components/text-game/TextOpenWorldCharacterPanel'
import TextOpenWorldCraftingEconomyPanel from '../../src/components/text-game/TextOpenWorldCraftingEconomyPanel'
import { createTextOpenWorldActionRegistryV1 } from '../../src/lib/open-world/action-registry'
import { createTextOpenWorldPreflightFeedbackV1 } from '../../src/lib/open-world/feedback'
import { projectTextOpenWorldPlayerCharacterV1 } from '../../src/lib/open-world/player-character'
import { projectTextOpenWorldPlayerInventoryV1 } from '../../src/lib/open-world/player-inventory'
import { projectTextOpenWorldPlayerWorldRecordV1 } from '../../src/lib/open-world/player-world-record'
import { projectTextOpenWorldPlayerQuestLogV1 } from '../../src/lib/open-world/player-quest-log'
import { projectTextOpenWorldPlayerEndingV1 } from '../../src/lib/open-world/player-ending'
import { projectTextOpenWorldPlayerMapScreenV1 } from '../../src/lib/open-world/player-map'
import { projectTextOpenWorldPlayerCraftingEconomyV1, projectTextOpenWorldPlayerCraftingEconomyReceiptV1,
  presentTextOpenWorldPlayerCraftingEconomyReceiptV1,
  type TextOpenWorldPlayerCraftingEconomyExecuteRequestV1,
  type TextOpenWorldPlayerCraftingEconomyReceiptV1,
} from '../../src/lib/open-world/player-crafting-economy'
import { createInitialTextOpenWorldSessionProjectionV1, deriveTextOpenWorldContextsV1 } from '../../src/lib/open-world/session-projection'
import { createTextOpenWorldVNextFixture } from '../helpers/text-open-world-vnext-fixture'
import type { TextOpenWorldParsedModulesV1 } from '../../src/lib/types'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
beforeAll(async () => { for (const locale of ['zh-CN', 'en', 'fr'] as const) await prepareLocale(locale) }, 20_000)

function snapshot() {
  const runtime = createTextOpenWorldVNextFixture()
  const knowledge = runtime.modules.knowledge.payload as TextOpenWorldParsedModulesV1['knowledge']
  knowledge.entries.push({ ...knowledge.entries[0], key: 'knowledge.i18n-clue', kind: 'quest-clue' })
  const value = createInitialTextOpenWorldSessionProjectionV1(runtime)
  value.state.inventory.stackQuantities['item.salt-crystal'] = 4
  for (const entry of knowledge.entries) if (entry.kind === 'quest-clue') value.state.knowledge.visibilityByKey[entry.key] = 'known'
  return value
}

it('uses English for every readonly player view while preserving author content, operation identities and original state', () => {
  const projection = snapshot(), before = JSON.stringify(projection)
  const character = projectTextOpenWorldPlayerCharacterV1(projection, 'en')
  const originalCharacter = projectTextOpenWorldPlayerCharacterV1(projection)
  expect(character.identity).toEqual(originalCharacter.identity)
  expect(character.progression).toEqual(originalCharacter.progression)
  expect(character.derivedStats.map(row => [row.semantic, row.value])).toEqual(originalCharacter.derivedStats.map(row => [row.semantic, row.value]))
  expect(character.derivedStats.map(row => row.label).join(' ')).not.toMatch(/\p{Script=Han}/u)
  expect(character.skills.map(row => [row.title, row.activation, row.learned, row.resourceCost, row.cooldownRemainingTurns]))
    .toEqual(originalCharacter.skills.map(row => [row.title, row.activation, row.learned, row.resourceCost, row.cooldownRemainingTurns]))
  expect(character.skills.map(row => [row.activationLabel, row.stateLabel, row.targetLabel].join(' ')).join(' ')).not.toMatch(/\p{Script=Han}/u)
  const inventory = projectTextOpenWorldPlayerInventoryV1(projection, 'en')
  const originalInventory = projectTextOpenWorldPlayerInventoryV1(projection)
  expect(inventory.summary).toEqual(originalInventory.summary)
  expect(inventory.items.map(item => [item.operationTargetKey, item.title, item.quantity, item.equippedQuantity, item.removableQuantity]))
    .toEqual(originalInventory.items.map(item => [item.operationTargetKey, item.title, item.quantity, item.equippedQuantity, item.removableQuantity]))
  expect(inventory.categories.map(row => row.label).join(' ')).not.toMatch(/\p{Script=Han}/u)
  const world = projectTextOpenWorldPlayerWorldRecordV1({ sessionId: 71, projection, events: [] }, 'en')
  expect(world.encyclopedia.categories.find(row => row.kind === 'clues')?.label).toBe('Clues')
  expect(world.encyclopedia.categories.map(row => row.label).join(' ')).not.toMatch(/\p{Script=Han}/u)
  const quests = projectTextOpenWorldPlayerQuestLogV1({ sessionId: 71, projection, events: [] }, 'en')
  const originalQuests = projectTextOpenWorldPlayerQuestLogV1({ sessionId: 71, projection, events: [] })
  expect(quests.facets).toEqual(originalQuests.facets)
  expect(quests.entries.map(row => [row.instanceKey, row.title, row.status, row.tracking, row.reward.claimable]))
    .toEqual(originalQuests.entries.map(row => [row.instanceKey, row.title, row.status, row.tracking, row.reward.claimable]))
  const ending = projectTextOpenWorldPlayerEndingV1({ projection, sessionStatus: 'active' }, 'en')
  expect(ending.statistics.worldTimeLabel).toMatch(/^Day /)
  expect(ending.statistics.timePeriodLabel).toBe(projectTextOpenWorldPlayerEndingV1({ projection, sessionStatus: 'active' }).statistics.timePeriodLabel)
  expect(projectTextOpenWorldPlayerMapScreenV1(projection, 'en').locations.flatMap(row => row.ordinaryTravelOptions.map(option => option.actionKey)))
    .toEqual(projectTextOpenWorldPlayerMapScreenV1(projection).locations.flatMap(row => row.ordinaryTravelOptions.map(option => option.actionKey)))
  const crafting = projectTextOpenWorldPlayerCraftingEconomyV1({ sessionId: 71, runtimeEventSequence: 0, projection }, 'en')
  const originalCrafting = projectTextOpenWorldPlayerCraftingEconomyV1({ sessionId: 71, runtimeEventSequence: 0, projection })
  expect(crafting.operationIdentity).toEqual(originalCrafting.operationIdentity)
  expect(crafting.crafting.learnedRecipes.map(row => [row.title, row.available, row.maximumQuantity]))
    .toEqual(originalCrafting.crafting.learnedRecipes.map(row => [row.title, row.available, row.maximumQuantity]))
  expect(crafting.crafting.lockedPlaceholder.title).not.toMatch(/\p{Script=Han}/u)
  expect(JSON.stringify(projection)).toBe(before)
})

it('keeps active-skill cooldown display and an existing rejection receipt current across an English/French UI switch without another request', async () => {
  const oldUrl = location.href, projection = snapshot(), before = JSON.stringify(projection)
  history.replaceState(null, '', '/?i18nPreview=1')
  const host = document.createElement('div'), root = createRoot(host)
  document.body.append(host)
  let receipt: TextOpenWorldPlayerCraftingEconomyReceiptV1 | undefined
  let receiptBefore: string | undefined
  const onExecute = vi.fn(async (request: TextOpenWorldPlayerCraftingEconomyExecuteRequestV1) => {
    const availability = createTextOpenWorldActionRegistryV1(projection.runtimePackage)
      .project(deriveTextOpenWorldContextsV1(projection).action).find(row => row.action.key === request.actionKey)!
    // A real preflight rejection is sufficient: this display check never commits an Action.
    const raw = await createTextOpenWorldPreflightFeedbackV1({
      sessionId: request.sessionId, targetKey: request.targetKey, baseSequence: request.expectedBaseSequence, confirmed: true,
      availability: { ...availability, available: false, unavailableReasons: [{ code: 'condition-failed', conditionKey: null, message: 'Original condition changed' }] },
    })
    receipt = projectTextOpenWorldPlayerCraftingEconomyReceiptV1({
      projection, runtimeEventSequence: 0, request, receipt: raw,
    }, 'en')
    receiptBefore = JSON.stringify(receipt)
    return receipt
  })
  function View() {
    const { lang } = useTranslation()
    return createElement(Fragment, null,
      createElement(TextOpenWorldCharacterPanel, { projection }),
      createElement(TextOpenWorldCraftingEconomyPanel, {
        sessionKey: 'player-views-language',
        projection: projectTextOpenWorldPlayerCraftingEconomyV1({ sessionId: 71, runtimeEventSequence: 0, projection }, lang),
        busy: false, onExecute,
      }),
    )
  }
  try {
    await changeLanguage('en')
    await act(async () => root.render(createElement(View)))
    const cooldown = '/source_fca2731847feaa8238780905'
    expect(host.querySelector('[data-testid="text-open-world-character-skills"]')?.textContent)
      .toContain(projectCopyTranslator('en').text(cooldown))
    const quantity = host.querySelector<HTMLInputElement>('[data-testid="text-open-world-crafting-economy-quantity"]')!
    const submit = host.querySelector<HTMLButtonElement>('[data-testid="text-open-world-craft-submit"]')!
    expect(submit.disabled).toBe(false)
    await act(async () => submit.click())
    await act(async () => host.querySelector<HTMLButtonElement>('[data-testid="text-open-world-crafting-economy-confirm-submit"]')!.click())
    expect(onExecute).toHaveBeenCalledTimes(1)
    await act(async () => { await onExecute.mock.results[0].value })
    expect(receipt).toBeTruthy()
    const feedback = host.querySelector('[data-testid="text-open-world-crafting-economy-feedback"]')!
    expect(feedback.textContent).toContain(receipt!.message)
    await act(async () => { expect(await changeLanguage('fr')).toBe(true) })
    const french = presentTextOpenWorldPlayerCraftingEconomyReceiptV1(receipt!, 'fr')
    expect(feedback.textContent).toContain(french.message)
    expect(french.message).not.toBe(receipt!.message)
    expect(host.querySelector('[data-testid="text-open-world-character-skills"]')?.textContent)
      .toContain(projectCopyTranslator('fr').text(cooldown))
    expect(host.querySelector('[data-testid="text-open-world-crafting-economy-quantity"]')).toBe(quantity)
    expect(onExecute).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(receipt)).toBe(receiptBefore)
    expect(JSON.stringify(projection)).toBe(before)
    const external = { ...receipt!, message: 'Author 原字 {p0}' }
    expect(presentTextOpenWorldPlayerCraftingEconomyReceiptV1(external, 'fr')).toBe(external)
  } finally {
    await act(async () => root.unmount())
    host.remove()
    await changeLanguage('zh-CN')
    history.replaceState(null, '', oldUrl)
  }
})
