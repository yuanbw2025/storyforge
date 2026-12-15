import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import legacy from '../fixtures/i18n/text-adventure-prompts-20261202.json'
import executionLegacy from '../fixtures/i18n/text-adventure-execution-prompts-20261202.json'
import retryLegacy from '../fixtures/i18n/text-adventure-language-retry-20261202.json'
import repairLegacy from '../fixtures/i18n/text-adventure-retry-instructions-20261202.json'
import { parseProductProductionBriefV3 } from '../../src/lib/product-production/contracts'
import { productProductionTaskSystemV1, planTextAdventureMainQuestIdentityV1, textAdventureRepairBaselineDirectiveV1, textAdventureSceneVolumeRetryDirectiveV1 } from '../../src/lib/product-production/production-executor'
import { PRODUCT_PRODUCTION_MESSAGES, productProductionText, type ProductProductionKey } from '../../src/i18n/product-production'

const brief = parseProductProductionBriefV3(legacy.brief)
function prompt(task: string, locale?: 'en' | 'fr' | 'de' | 'it' | 'es') {
  return productProductionTaskSystemV1(task, { ...brief, ...(locale ? { instructionLocale: locale } : {}) },
    1, legacy.locations, legacy.cast, 'Ari', legacy.setups, legacy.scenes)
}
function originalStrings(value: unknown): string[] {
  if (typeof value === 'string') return /\p{Script=Han}/u.test(value) ? [value] : []
  if (!value || typeof value !== 'object') return []
  return Object.values(value).flatMap(originalStrings)
}
// Read protocol examples from the complete rendered message, with JSON string
// escapes respected. No model, database, provider or browser calls are needed.
function schemas(text: string): unknown[] {
  const found: unknown[] = []
  let offset = 0
  while ((offset = text.indexOf('{"schema":', offset)) >= 0) {
    let depth = 0, quoted = false, escaped = false, end = offset
    for (; end < text.length; end++) {
      const c = text[end]
      if (quoted) {
        if (escaped) escaped = false
        else if (c === '\\') escaped = true
        else if (c === '"') quoted = false
      } else if (c === '"') quoted = true
      else if (c === '{') depth++
      else if (c === '}' && --depth === 0) break
    }
    found.push(JSON.parse(text.slice(offset, end + 1)))
    offset = end + 1
  }
  return found
}
function compareProtocol(original: unknown, translated: unknown) {
  if (typeof original === 'string' && /\p{Script=Han}/u.test(original)) {
    expect(typeof translated).toBe('string')
    expect(translated).not.toMatch(/\p{Script=Han}/u)
    return
  }
  if (Array.isArray(original)) {
    expect(Array.isArray(translated)).toBe(true)
    expect((translated as unknown[]).length).toBe(original.length)
    original.forEach((v, i) => compareProtocol(v, (translated as unknown[])[i]))
  } else if (original && typeof original === 'object') {
    expect(translated).toBeTruthy()
    expect(Object.keys(translated as object)).toEqual(Object.keys(original))
    for (const [key, value] of Object.entries(original)) compareProtocol(value, (translated as Record<string, unknown>)[key])
  } else expect(translated).toBe(original)
}

// The frozen fixtures predate removal of the output language mandate.
// Reconstruct the old bytes only for comparison with their original hashes.
function checkRetiredInstruction(task: string, current: string, hash: string) {
  const prefix = productProductionText('zh-CN', 'executor444')
  const retired = productProductionText('zh-CN', 'executor445')
  expect(current, task).not.toContain(retired)
  expect(current.split(prefix), task).toHaveLength(2)
  let historical = current.replace(prefix, () => prefix + retired)
  if (task === 'content.main-quest-plan') {
    const currentRule = productProductionText('zh-CN', 'executor527')
    expect(current).toContain(currentRule)
    historical = historical.replace(currentRule, () => retryLegacy.historicalSource['527'])
  }
  if (task.startsWith('content.scene-script.')) {
    const [left, right] = productProductionText('zh-CN', 'executor313', { p0: '{p0}' }).split('{p0}')
    const count = current.split(left)[1]?.split(right)[0]
    expect(count).toMatch(/^\d+$/)
    historical = historical.replace(left + count + right, () => retryLegacy.historicalSource['313'].replace('{p0}', count))
  }
  expect(createHash('sha256').update(historical).digest('hex'), task).toBe(hash)
}

it('pins the revised count, value and consequence constraints to the change that removed language restrictions', () => {
  for (const id of ['313', '335', '527'] as const) {
    const source = PRODUCT_PRODUCTION_MESSAGES['zh-CN'][`executor${id}`]
    expect(createHash('sha256').update(String(source)).digest('hex')).toBe(retryLegacy.languageNeutralHashes[id])
  }
})

it('checks thirteen historical task prompts without the retired language rules and verifies all translations', () => {
  const originals = originalStrings(brief)
  for (const [task, hash] of Object.entries(legacy.hashes)) {
    const chinese = prompt(task)
    checkRetiredInstruction(task, chinese, hash)
    const protocol = schemas(chinese)
    expect(protocol.length, task).toBeGreaterThan(0)
    for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
      const translated = prompt(task, locale)
      expect(translated, task).not.toContain(productProductionText(locale, 'executor445'))
      // Historical Brief values remain original even in a translated view.
      const ownedText = originals.reduce((text, value) => text.split(value).join('[original]'), translated)
      expect(ownedText, locale + ':' + task).not.toMatch(/\p{Script=Han}/u)
      const translatedProtocol = schemas(translated)
      expect(translatedProtocol.length, locale + ':' + task).toBe(protocol.length)
      protocol.forEach((schema, i) => compareProtocol(schema, translatedProtocol[i]))
    }
  }
})

it('translates schema examples and preserves complete-message interpolation as data', () => {
  const original = 'Original e\u0301 {p0} “作者原文”\n<registered-context>'
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    expect(productProductionText(locale, 'executor453', { p0: original })).toContain(original)
    expect(productProductionText(locale, 'executor486', { p0: 17 })).toContain('17')
    for (const key of ['executor476', 'executor480', 'executor498', 'executor504'] as const satisfies ProductProductionKey[]) {
      expect(productProductionText(locale, key)).not.toMatch(/\p{Script=Han}/u)
    }
    for (const [key, source] of Object.entries(PRODUCT_PRODUCTION_MESSAGES['zh-CN'])) {
      if (!/^executor(?:45[3-9]|46[0-5]|469|47[0-9]|48[0-9]|49[0-9]|5[0-2][0-9]|53[0-3])$/.test(key)) continue
      expect(PRODUCT_PRODUCTION_MESSAGES[locale][key as ProductProductionKey]).toBeTruthy()
      expect(source).toBeTruthy()
    }
  }
})

it('preserves remaining execution prompts and checks native scene, script, review and playtest columns', () => {
  const identity = planTextAdventureMainQuestIdentityV1(brief, legacy.scenes)
  expect(identity).toEqual(executionLegacy.identity)
  const original = originalStrings(brief)
  const render = (task: string, locale?: 'en' | 'fr' | 'de' | 'it' | 'es') => productProductionTaskSystemV1(task,
    { ...brief, ...(locale ? { instructionLocale: locale } : {}) }, 1, legacy.locations, legacy.cast,
    'Ari', legacy.setups, legacy.scenes, identity, executionLegacy.scripts, [], ['ability.observe'], executionLegacy.endingContracts)
  for (const [task, expected] of Object.entries(executionLegacy.hashes)) {
    const chinese = render(task)
    checkRetiredInstruction(task, chinese, expected)
    const protocol = schemas(chinese)
    expect(protocol.length, task).toBeGreaterThan(0)
    for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
      const native = render(task, locale)
      expect(native, task).not.toContain(productProductionText(locale, 'executor445'))
      expect(original.reduce((text, value) => text.split(value).join('[original]'), native), locale + ':' + task).not.toMatch(/\p{Script=Han}/u)
      const translated = schemas(native)
      expect(translated.length).toBe(protocol.length)
      protocol.forEach((schema, i) => compareProtocol(schema, translated[i]))
      if (task.startsWith('content.scene-script.')) {
        expect(native).not.toContain('sealed')
        expect(native).not.toContain('selectively')
        expect(native).toContain('speakerKey=null')
        expect(native).toContain('beats0MustStartWith')
      }
    }
  }
})

it('never applies the retired Latin-word repair, even to an old failure in the selected task', () => {
  const task = 'content.scene-script.act-1.part-1'
  const feedback = { schema: 'storyforge.text-adventure-repair-feedback', version: 1, targetTaskKey: task,
    blockingIssues: [], lastTaskFailures: [{ taskKey: task,
      detail: '文字冒险玩家可见字段混入未本地化外语:scenes[0].beats[0].text:sealed',
    }],
  }
  const expected = retryLegacy['315'].replace('{p0}', JSON.stringify([{ path: 'scenes[0].beats[0].text', tokens: ['sealed'] }])) + retryLegacy['316'] + retryLegacy['317']
  const render = (locale?: 'en', targetTaskKey = task) => productProductionTaskSystemV1(task,
    { ...brief, ...(locale ? { instructionLocale: locale } : {}) }, 2, legacy.locations, legacy.cast,
    'Ari', legacy.setups, legacy.scenes, undefined, undefined, [], [], [], [], JSON.stringify({ ...feedback, targetTaskKey }))
  expect(render()).not.toContain(expected)
  expect(render()).not.toContain('把所列拉丁词改写')
  expect(render('en')).not.toContain(expected)
  expect(render('en')).not.toContain('把所列拉丁词改写')
  expect(render(undefined, 'content.scene-script.act-2.part-1')).not.toContain(expected)
})


it('preserves the original repair instructions and routes English through the same bounded field protocol', () => {
  for (const [id, hash] of Object.entries(repairLegacy.messageHashes)) {
    const key = ('executor' + id) as ProductProductionKey
    const source = PRODUCT_PRODUCTION_MESSAGES['zh-CN'][key]
    if (typeof source !== 'string') throw new Error('A complete repair instruction must be a string')
    const params = Object.fromEntries([...source.matchAll(/\{p\d+\}/g)].map(([token]) => [token.slice(1, -1), token]))
    const original = productProductionText('zh-CN', key, params)
    const historical = key === 'executor335' ? retryLegacy.historicalSource['335'] : original
    expect(createHash('sha256').update(historical).digest('hex'), key).toBe(hash)
    const native = productProductionText('en', key, params)
    expect(native, key).not.toMatch(/\p{Script=Han}/u)
    schemas(original).forEach((protocol, index) => compareProtocol(protocol, schemas(native)[index]))
  }
  const task = 'content.scene-script.act-1.part-1'
  const feedback = (extra: object) => JSON.stringify({ schema: 'storyforge.text-adventure-repair-feedback',
    version: 1, targetTaskKey: task, ...extra })
  const volume = feedback({ lastTaskFailures: [{ taskKey: task,
    detail: '[text-adventure-scene-script] 第 1 幕有效对白不足:3/4' }] })
  const directive = textAdventureSceneVolumeRetryDirectiveV1(task, volume, 'en')
  expect(directive).toContain('"scope":"Act 1","received":3,"acceptanceFloor":4,"retryTarget":5')
  expect(directive).not.toMatch(/\p{Script=Han}/u)
  const rendered = productProductionTaskSystemV1(task, { ...brief, instructionLocale: 'en' }, 2,
    legacy.locations, legacy.cast, 'Ari', legacy.setups, legacy.scenes,
    undefined, undefined, [], [], [], [], volume)
  expect(rendered).toContain(directive)
  const originalText = 'Original e\u0301 {p0} 作者原文'
  const baseline = { scenes: [{ sceneKey: 'scene.001', title: originalText,
    beats: [{ beatKey: 'beat.001', text: originalText }] }], choices: [], endings: [] }
  const baselineSnapshot = structuredClone(baseline)
  const patch = textAdventureRepairBaselineDirectiveV1(task, feedback({
    baselineArtifact: { artifactKey: task, contentHash: 'a'.repeat(64), payload: baseline },
    blockingIssues: [{ repairTaskKeys: [task], detail: 'scene.001', recommendation: 'Repair this scene.' }],
    lastTaskFailures: [],
  }), 'en')
  expect(patch).toContain('scene.001 and its beats')
  expect(patch).toContain('"issueIndexes":[0]')
  expect(patch).toContain('storyforge.text-adventure-scene-repair-patch-artifact')
  expect(patch).not.toMatch(/\p{Script=Han}/u)
  expect(baseline).toEqual(baselineSnapshot)
  expect(textAdventureRepairBaselineDirectiveV1('content.scene-script.act-2.part-1', feedback({
    baselineArtifact: { artifactKey: task, contentHash: 'a'.repeat(64), payload: baseline },
  }), 'en')).toBe('')
})
