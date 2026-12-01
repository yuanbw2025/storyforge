import { afterEach, beforeEach, expect, it } from 'vitest'
import legacy from '../fixtures/i18n/product-direction-legacy-20261202.json'
import { productProductionText, productProductionUiDisplay } from '../../src/i18n/product-production'
import { db } from '../../src/lib/db/schema'
import { suggestProductStartingPoints, draftProductProductionBriefV3, productStartingPointContentV1 } from '../../src/lib/product-production/consultation'
import { parseProductProductionBriefV3 } from '../../src/lib/product-production/contracts'
import { createProductProductionWithBriefV1 } from '../../src/lib/product-production/service'
import { hashProductProductionValueV2 } from '../../src/lib/product-production/hash'
import { freezeWorldSourcePurposeV1 } from '../../src/lib/world-engine/source-purpose'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { seedCurrentProductWorld } from '../helpers/current-product-world'

beforeEach(async () => { await db.delete(); await db.open() })
afterEach(() => db.close())

it('keeps the legacy complete prompt exact and checks other columns without running business flows', () => {
  expect(productProductionText('zh-CN', 'direction59')).toBe(legacy.avgSystem)
  const original = '原文 e\u0301 {p0}\n{{settings}}'
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    const prompt = productProductionText(locale, 'direction59')
    expect(prompt).not.toMatch(/\p{Script=Han}/u)
    expect(prompt).toContain('"answer"')
    expect(prompt).toContain('"settings"')
    expect(prompt).toContain('version=1')
    expect(prompt).toContain('1–8')
    expect(prompt).toContain('1–900')
    const wrapper = productProductionText(locale, 'direction57', { p0: original, p1: original })
    expect(wrapper.split(original)).toHaveLength(3)
  }
})

it('freezes one English S2 brief and round-trips its locale without changing source identity or author text', async () => {
  const owned = await seedCurrentProductWorld('Original world e\u0301')
  const release = (await db.worldReleases.toArray()).find(row => row.projectId === owned.scope.projectId && row.worldId === owned.scope.worldId)!
  const base = { scope: owned.scope, worldReleaseId: release.id! }
  const english = await suggestProductStartingPoints({ ...base, locale: 'en' })
  const chinese = await suggestProductStartingPoints(base)
  expect(english.suggestions.map(item => item.suggestionKey)).toEqual(chinese.suggestions.map(item => item.suggestionKey))
  expect(english.selectionDefaults).toEqual(chinese.selectionDefaults)
  expect(english.sourceOptions).toEqual(chinese.sourceOptions)
  const selected = english.suggestions.find(item => item.kind === 'mainline')!
  const original = 'Author text e\u0301 {p0} 原文'
  const purpose = await freezeWorldSourcePurposeV1({ worldReleaseId: release.id!, expectedProjectId: owned.scope.projectId, expectedWorldId: owned.scope.worldId, purpose: 'avg' })
  const input: Parameters<typeof draftProductProductionBriefV3>[0] = {
    ...base, locale: 'en', sourcePurpose: purpose, suggestionKey: selected.suggestionKey,
    productType: 'avg', playerRole: original, visualLevel: 'none', audioLevel: 'none',
  }
  const pending = draftProductProductionBriefV3(input)
  input.locale = 'fr'
  const brief = await pending
  expect(brief.instructionLocale).toBe('en')
  // The existing Brief parser normalizes authored strings to NFC.
  expect(brief.intent.playerRole).toBe(original.normalize('NFC'))
  expect(brief.intent.tone).toEqual(['Immersive', 'Clear'])
  expect(brief.intent.openingSituation).toBe(productProductionUiDisplay(productStartingPointContentV1(selected, 'openingConflict'), 'en'))
  expect(brief.source.worldContentHash).toBe(release.contentHash)
  const { instructionLocale: ignored, ...legacyBrief } = brief
  expect(ignored).toBe('en')
  expect(Object.prototype.hasOwnProperty.call(parseProductProductionBriefV3(legacyBrief), 'instructionLocale')).toBe(false)
  for (const invalid of [undefined, null, 'ja', {}, 1]) {
    expect(() => parseProductProductionBriefV3({ ...brief, instructionLocale: invalid })).toThrow()
  }
  expect(await hashProductProductionValueV2({ ...brief, instructionLocale: 'fr' })).not.toBe(await hashProductProductionValueV2(brief))
  const productionId = await createProductProductionWithBriefV1({ ...base, title: original, brief })
  const stored = (await db.productProductionBriefs.toArray()).find(row => row.productionId === productionId)!
  expect(parseProductProductionBriefV3(stored.briefJson)).toEqual(brief)
  const restoredId = await importProjectJSON(await exportProjectJSON(owned.scope.projectId))
  const restored = await db.productProductionBriefs.where('projectId').equals(restoredId).first()
  const restoredBrief = parseProductProductionBriefV3(restored!.briefJson)
  expect(restoredBrief.instructionLocale).toBe('en')
  expect(restoredBrief.intent).toEqual(brief.intent)
  expect(restoredBrief.source.worldContentHash).toBe(release.contentHash)
  expect(restoredBrief.source.selection).toEqual(brief.source.selection)
  expect(await db.productBuilds.count()).toBe(0)
  expect(await db.agentRuns.count()).toBe(0)
})
