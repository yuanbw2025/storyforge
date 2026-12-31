import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { createHash } from 'node:crypto'
import longform from '../fixtures/i18n/longform-prompt-revision-v1.json'
import historyExtension from '../fixtures/i18n/builtin-history-identity-extension-v1.json'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { NOVEL_CONTENT_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-novel'
import { CRAFT_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-craft'
import { builtinPromptContentHash, builtinPromptContentSignature } from '../../src/lib/ai/builtin-prompt-content'
import { BUILTIN_PROMPT_REGISTRY, createBuiltinPromptRegistry } from '../../src/lib/ai/builtin-prompt-registry'
import identities from '../../src/lib/ai/builtin-prompt-identities.json'
import { usePromptStore } from '../../src/stores/prompt'
import { setLang, translate } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import type { PromptTemplate } from '../../src/lib/types/prompt'

prepareLanguageSwitches()

const seeds = [...SYSTEM_PROMPT_SEEDS, ...NOVEL_CONTENT_PROMPT_SEEDS, ...CRAFT_PROMPT_SEEDS]
const asRow = (index = 0): PromptTemplate => ({ ...structuredClone(seeds[index]!), createdAt: 1, updatedAt: 2 })
function legacy(row: PromptTemplate) { const { assetId: _id, ...result } = row; return result }

describe('stable built-in prompt identities and legacy evidence', () => {
  it('does not require Web Crypto to recognize local built-ins', async () => {
    const expected = await builtinPromptContentHash(asRow())
    vi.stubGlobal('crypto', undefined)
    try { expect(await builtinPromptContentHash(asRow())).toBe(expected) }
    finally { vi.unstubAllGlobals() }
  })
  it('covers all 251 seeds, retains existing novel/craft IDs and checks exact registered source versions', async () => {
    expect(seeds).toHaveLength(251)
    expect(new Set(seeds.map(seed => seed.assetId)).size).toBe(seeds.length)
    expect(NOVEL_CONTENT_PROMPT_SEEDS[0]!.assetId).toBe('P00-A')
    expect(CRAFT_PROMPT_SEEDS[0]!.assetId).toBe('CRAFT-IDEA')
    const prior = identities.identities.filter(row => !historyExtension.newHistoryIds.includes(row.assetId))
    expect(prior).toHaveLength(historyExtension.originalIdentities)
    // Reconstruct the previous array by peeling off only the reviewed additions.
    const revisions = new Map(Object.entries(longform.revisions))
    const previous = prior.map(row => {
      const appended = revisions.get(row.assetId)
      if (!appended) return row
      expect(row.knownSourceHashes[row.knownSourceHashes.length - 1]).toBe(appended)
      revisions.delete(row.assetId)
      return { ...row, knownSourceHashes: row.knownSourceHashes.slice(0, -1) }
    })
    expect(revisions.size).toBe(0)
    expect(createHash('sha256').update(JSON.stringify(previous)).digest('hex')).toBe(historyExtension.originalIdentityArraySHA256)
    expect(identities.identities.filter(row => historyExtension.newHistoryIds.includes(row.assetId)).map(row => row.assetId)).toEqual(historyExtension.newHistoryIds)
    BUILTIN_PROMPT_REGISTRY.assertSeeds(seeds)
    for (const seed of seeds) {
      expect(BUILTIN_PROMPT_REGISTRY.get(seed.assetId)?.knownSourceHashes, seed.assetId)
        .toContain(await builtinPromptContentHash(seed))
    }
  })

  it('uses stable IDs after renaming, ignores user-row provenance and refuses ID/module contradictions', () => {
    const source = asRow()
    expect(BUILTIN_PROMPT_REGISTRY.resolve({ ...source, name: 'Renamed template' })?.assetId).toBe(source.assetId)
    expect(BUILTIN_PROMPT_REGISTRY.resolve({ ...source, scope: 'user' })).toBeUndefined()
    expect(() => BUILTIN_PROMPT_REGISTRY.resolve({ ...source, moduleKey: 'chapter.continue' })).toThrow('I18N_PROMPT_ID_MODULE_MISMATCH')
    expect(() => BUILTIN_PROMPT_REGISTRY.resolve({ ...source, assetId: 'unregistered' })).toThrow('I18N_PROMPT_ID_UNKNOWN')
    expect(BUILTIN_PROMPT_REGISTRY.resolve({ ...source, assetId: 'unregistered', name: 'Original unknown row' })).toBeUndefined()
    expect(BUILTIN_PROMPT_REGISTRY.resolve({ ...source, name: 'toString', assetId: 'toString' })).toBeUndefined()
  })

  it('resolves the two same-name historical templates only with exact source evidence', async () => {
    const historical = seeds.filter(seed => seed.name === '历史包-章节正文')
    expect(historical).toHaveLength(2)
    expect(historical[0]!.assetId).not.toBe(historical[1]!.assetId)
    for (const seed of historical) {
      const row = legacy({ ...seed, createdAt: 1, updatedAt: 1 })
      expect(BUILTIN_PROMPT_REGISTRY.resolve(row, await builtinPromptContentHash(row))?.assetId).toBe(seed.assetId)
      expect(() => BUILTIN_PROMPT_REGISTRY.resolve(row)).toThrow('I18N_PROMPT_LEGACY_AMBIGUOUS')
    }
  })

  it('rejects duplicate/invalid manifests, missing seed IDs and incomplete seed sets', () => {
    const entry = identities.identities[0]!
    expect(() => createBuiltinPromptRegistry({ version: 1, identities: [entry, entry] })).toThrow('I18N_PROMPT_ID_DUPLICATE')
    for (const patch of [{ moduleKey: 'unknown' }, { knownSourceHashes: ['invalid'] }, { legacyNames: [] }, { version: 2 }]) {
      const value = 'version' in patch ? { ...identities, ...patch } : { version: 1, identities: [{ ...entry, ...patch }] }
      expect(() => createBuiltinPromptRegistry(value)).toThrow('I18N_PROMPT_MANIFEST_INVALID')
    }
    expect(() => BUILTIN_PROMPT_REGISTRY.assertSeeds(seeds.slice(1))).toThrow('I18N_PROMPT_SEED_SET_MISMATCH')
    expect(() => BUILTIN_PROMPT_REGISTRY.assertSeeds([...seeds, seeds[0]!])).toThrow('I18N_PROMPT_ID_DUPLICATE')
    expect(() => BUILTIN_PROMPT_REGISTRY.assertSeeds([{ ...seeds[0]!, assetId: undefined as never }])).toThrow('I18N_PROMPT_SEED_ID_MISSING')
  })

  it('keeps content fingerprints independent of local identities, activation and object key order', async () => {
    const source = asRow()
    const reordered = Object.fromEntries(Object.entries(source).reverse()) as unknown as PromptTemplate
    expect(builtinPromptContentSignature(source)).toBe(builtinPromptContentSignature(reordered))
    expect(await builtinPromptContentHash({ ...source, id: 9, isActive: !source.isActive, updatedAt: 999, assetId: 'other', scope: 'user', parentId: 8 }))
      .toBe(await builtinPromptContentHash(source))
    expect(await builtinPromptContentHash({ ...source, systemPrompt: source.systemPrompt + ' author edit' })).not.toBe(await builtinPromptContentHash(source))
  })
})

describe('atomic prompt identity installation without rewriting author data', () => {
  beforeEach(async () => {
    await db.delete(); await db.open()
    usePromptStore.setState({ templates: [], loaded: false })
    window.history.replaceState(null, '', '/?i18nPreview=1')
    setLang('zh-CN')
  })
  afterEach(() => {
    vi.restoreAllMocks()
    setLang('zh-CN')
    window.history.replaceState(null, '', '/')
    db.close()
  })

  it('installs once for concurrent callers and leaves persisted rows unchanged on all six locale switches', async () => {
    const first = usePromptStore.getState().init(), second = usePromptStore.getState().init()
    expect(first).toBe(second)
    await Promise.all([first, second])
    const before = await db.promptTemplates.toArray()
    expect(before).toHaveLength(251)
    for (const locale of SUPPORTED_LOCALES) {
      setLang(locale)
      usePromptStore.setState({ loaded: false })
      await usePromptStore.getState().init()
      expect(await db.promptTemplates.toArray()).toEqual(before)
    }
  })

  it('backfills exact old names including both historical variants while preserving IDs, parent links and activation', async () => {
    const old = [asRow(), ...seeds.filter(seed => seed.name === '历史包-章节正文').map(seed => ({ ...seed, createdAt: 1, updatedAt: 2 }))]
    const originals: PromptTemplate[] = []
    for (const [index, source] of old.entries()) {
      const row = { ...legacy(source), isActive: index === 1, ...(index === 2 ? { parentId: 1 } : {}) }
      const id = await db.promptTemplates.add(row)
      originals.push({ ...row, id })
    }
    await usePromptStore.getState().init()
    for (const [index, row] of originals.entries()) {
      expect(await db.promptTemplates.get(row.id!)).toEqual({ ...row, assetId: old[index]!.assetId })
    }
    expect(await db.promptTemplates.count()).toBe(251)
    usePromptStore.setState({ loaded: false }); await usePromptStore.getState().init()
    expect(await db.promptTemplates.count()).toBe(251)
  })

  it('preserves edited ordinary built-ins and user-owned copies byte for byte apart from binding a missing system ID', async () => {
    const edited = { ...legacy(asRow()), systemPrompt: '作者原有规则 {原文}', name: seeds[0]!.name,
      parameters: [{ key: 'custom', type: 'text' as const, label: '作者参数', default: '不能丢' }], isActive: true }
    const id = await db.promptTemplates.add(edited)
    const user = { ...asRow(), scope: 'user' as const, name: '我的副本', parentId: id, isActive: false }
    const userId = await db.promptTemplates.add(user)
    for (let attempt = 0; attempt < 2; attempt++) {
      usePromptStore.setState({ loaded: false }); await usePromptStore.getState().init()
      expect(await db.promptTemplates.get(id)).toEqual({ ...edited, id, assetId: seeds[0]!.assetId })
      expect(await db.promptTemplates.get(userId)).toEqual({ ...user, id: userId })
    }
  })

  it('keeps unknown activated originals and does not let newly installed defaults replace their selection', async () => {
    const old = { ...asRow(), assetId: 'unknown-old-system', name: 'Unknown original', isActive: true }
    const id = await db.promptTemplates.add(old)
    await usePromptStore.getState().init()
    expect(await db.promptTemplates.get(id)).toEqual({ ...old, id })
    expect(usePromptStore.getState().getActive(old.moduleKey).id).toBe(id)
    expect((await db.promptTemplates.toArray()).filter(row => row.moduleKey === old.moduleKey && row.isActive)).toHaveLength(1)
  })

  it('refuses changing a registered system identity or minting a duplicate while user copies retain editable provenance', async () => {
    await usePromptStore.getState().init()
    const builtin = usePromptStore.getState().getActive(seeds[0]!.moduleKey)
    for (const patch of [{ assetId: 'replacement' }, { moduleKey: 'chapter.continue' as const }]) {
      await expect(usePromptStore.getState().saveTemplate({ ...builtin, ...patch }, { expectedModuleKey: builtin.moduleKey })).rejects.toThrow(translate('zh-CN', 'promptLibrary.identityConflict'))
      expect(await db.promptTemplates.get(builtin.id!)).toEqual(builtin)
    }
    const { id: _id, ...duplicate } = builtin
    await expect(usePromptStore.getState().saveTemplate(duplicate)).rejects.toThrow(translate('zh-CN', 'promptLibrary.identityConflict'))
    const userId = await usePromptStore.getState().saveTemplate({ ...duplicate, scope: 'user' })
    const user = (await db.promptTemplates.get(userId))!
    await usePromptStore.getState().saveTemplate({ ...user, moduleKey: 'chapter.continue', assetId: 'custom-provenance' }, { expectedModuleKey: user.moduleKey })
    expect(await db.promptTemplates.get(userId)).toMatchObject({ scope: 'user', moduleKey: 'chapter.continue', assetId: 'custom-provenance' })
  })

  it.each(['ambiguous legacy', 'duplicate stable ID'] as const)('refuses %s before any write and retains the whole original library', async problem => {
    if (problem === 'ambiguous legacy') {
      const seed = seeds.find(row => row.name === '历史包-章节正文')!
      await db.promptTemplates.add({ ...legacy({ ...seed, createdAt: 1, updatedAt: 1 }), systemPrompt: '无法判定属于哪一份的作者修改' })
    } else {
      await db.promptTemplates.bulkAdd([asRow(), asRow()])
    }
    const before = await db.promptTemplates.toArray()
    setLang('de')
    await expect(usePromptStore.getState().init()).rejects.toThrow(translate('de', 'promptLibrary.identityConflict'))
    expect(await db.promptTemplates.toArray()).toEqual(before)
    expect(usePromptStore.getState().loaded).toBe(false)
    expect(usePromptStore.getState().templates).toEqual(before)
    expect(() => usePromptStore.getState().getActive('chapter.continue')).toThrow(translate('de', 'promptLibrary.identityConflict'))
  })

  it('blocks fallback while loading and clears the retained fault only after a successful retry', async () => {
    const first = usePromptStore.getState().init()
    expect(() => usePromptStore.getState().getActive('chapter.continue')).toThrow(translate('zh-CN', 'promptLibrary.loading'))
    await first
    const original = usePromptStore.getState().getActive(seeds[0]!.moduleKey)
    const { id: _id, ...duplicate } = original
    const duplicateId = await db.promptTemplates.add(duplicate)
    usePromptStore.setState({ loaded: false })
    await expect(usePromptStore.getState().init()).rejects.toThrow(translate('zh-CN', 'promptLibrary.identityConflict'))
    expect(usePromptStore.getState().initializationIssue).toBe('identityConflict')
    await db.promptTemplates.delete(duplicateId) // Explicit fixture repair; production never deletes originals automatically.
    await usePromptStore.getState().init()
    expect(usePromptStore.getState().initializationIssue).toBeNull()
    expect(usePromptStore.getState().getActive(seeds[0]!.moduleKey).id).toBe(original.id)
  })

  it('detects an author change after the initial read and retains the latest draft', async () => {
    const id = await db.promptTemplates.add(legacy(asRow()))
    const original = db.promptTemplates.toArray.bind(db.promptTemplates)
    vi.spyOn(db.promptTemplates, 'toArray').mockImplementationOnce(() => original().then(stale =>
      db.promptTemplates.update(id, { systemPrompt: '并发作者最新稿' }).then(() => stale)))
    await expect(usePromptStore.getState().init()).rejects.toThrow(translate('zh-CN', 'promptLibrary.concurrentChange'))
    expect((await db.promptTemplates.get(id))?.systemPrompt).toBe('并发作者最新稿')
    expect(await db.promptTemplates.count()).toBe(1)
  })

  it('reuses a complete installation committed by another tab after its empty snapshot', async () => {
    const original = db.promptTemplates.toArray.bind(db.promptTemplates)
    vi.spyOn(db.promptTemplates, 'toArray').mockImplementationOnce(() => original().then(stale =>
      db.promptTemplates.bulkAdd(seeds.map(seed => ({ ...seed, createdAt: 3, updatedAt: 3 }))).then(() => stale)))
    await usePromptStore.getState().init()
    expect(await db.promptTemplates.count()).toBe(251)
    expect((await original()).every(row => row.createdAt === 3 && row.updatedAt === 3)).toBe(true)
  })

  it('rolls back identity backfills and all partial additions together if a later write fails', async () => {
    const old = legacy(asRow()), id = await db.promptTemplates.add(old)
    const original = db.promptTemplates.add.bind(db.promptTemplates)
    let additions = 0
    vi.spyOn(db.promptTemplates, 'add').mockImplementation(row => {
      additions++
      if (additions === 12) return Promise.reject(new Error('controlled install failure')) as ReturnType<typeof original>
      return original(row)
    })
    await expect(usePromptStore.getState().init()).rejects.toThrow('controlled install failure')
    expect(await db.promptTemplates.toArray()).toEqual([{ ...old, id }])
    expect(usePromptStore.getState().loaded).toBe(false)
  })
})
