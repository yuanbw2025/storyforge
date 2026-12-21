import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { STORY_CORE_PREVIOUS_SEEDS } from '../lib/ai/story-core-seed-history'
import { isRetiredPromptModuleKey } from '../lib/types/prompt'
import { GENRE_PACKS } from '../lib/ai/prompt-seeds-genre-packs'
import { create } from 'zustand'
import { getLang, t as i18nText, translate } from '../i18n'
import { LocalizedMessageError } from '../i18n/message-error'
import { BuiltinPromptIdentityError } from '../lib/ai/builtin-prompt-identity-error'
import { db } from '../lib/db/schema'
import type { PromptTemplate, PromptModuleKey } from '../lib/types/prompt'
import { SYSTEM_PROMPT_SEEDS } from '../lib/ai/prompt-seeds'
import { decodePromptTemplateExchange, readPromptTemplateContent } from '../lib/ai/prompt-template-exchange'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../i18n/builtin-prompts'
import type { LangCode } from '../i18n/catalog'
import { writeLocalAuthorAsset, type LocalAuthorAssetWrite } from './local-author-asset'

export type PromptTemplateWriteAuthority = LocalAuthorAssetWrite<PromptTemplate>
type PromptWriteOptions = { expectedModuleKey?: PromptModuleKey; authority?: PromptTemplateWriteAuthority }

interface PromptStore {
  templates: PromptTemplate[]
  genrePack: string
  loaded: boolean
  initializationIssue: 'identityConflict' | 'initializationFailed' | null

  /** 启动时调用一次：从 IndexedDB 加载，若空则注入系统 seed。 */
  init(): Promise<void>

  /** 同步获取某 moduleKey 当前激活的模板。
   *  正常情况从内存里取；若 store 未初始化或没找到，fallback 到 seed 数组兜底。
   */
  getActive(key: PromptModuleKey, locale?: LangCode): PromptTemplate
  resolveTemplate(template: PromptTemplate, locale?: LangCode): PromptTemplate

  /** 保存（新增或更新）一个模板，并刷新 in-memory 列表。 */
  saveTemplate(t: PromptTemplate, options?: PromptWriteOptions): Promise<number>

  /** Import a fully validated batch as new, inactive user templates. */
  importTemplates(json: string, authority?: PromptTemplateWriteAuthority): Promise<number>
  activateGenre(genreId: string, review: { expectedSnapshot: string } | PromptTemplateWriteAuthority): Promise<void>

  /** 从已有模板克隆一份给用户编辑（scope='user'，isActive=false）。 */
  cloneTemplate(id: number, newName?: string, authority?: PromptTemplateWriteAuthority): Promise<number>

  /** 把某模板设为对应 moduleKey 的激活模板（其他同 key 的取消激活）。 */
  setActive(id: number, options?: PromptWriteOptions): Promise<void>

  /** 删除一个模板并刷新列表（UI 层不得直接 db.delete，必须走这里）。 */
  deleteTemplate(id: number, authority?: PromptTemplateWriteAuthority): Promise<void>

  /** 强制重新从 DB 加载。 */
  reload(): Promise<void>
}

let initializing: Promise<void> | null = null

export function selectedPromptGenre() {
  try { return localStorage.getItem('sf-genre-pack') || 'general' } catch { return 'general' }
}

export function promptGenreSnapshot(rows: PromptTemplate[], current = selectedPromptGenre()) {
  return JSON.stringify([current, rows])
}

export function genreActivationTargets(rows: PromptTemplate[], genreId: string) {
  if (!GENRE_PACKS.some(entry => entry.id === genreId)) throw new SfProjectCopyError('/source_39bfccc87c5b5fccdf1dd7a2', '未找到题材包。')
  const seen = new Set<string>()
  return rows.filter(row => {
    if (isRetiredPromptModuleKey(row.moduleKey)) return false
    if (genreId !== 'general') return !row.isActive && row.genres?.includes(genreId)
    if (row.scope !== 'system' || (row.genres?.length && !row.genres.includes('general')) || seen.has(row.moduleKey)) return false
    seen.add(row.moduleKey)
    return !row.isActive
  })
}

async function activateTemplate(id: number, options?: PromptWriteOptions, operationId = options?.authority?.operationId) {
  const expectedModuleKey = options?.expectedModuleKey
  const now = Date.now()
  const target = await db.promptTemplates.get(id)
  if (!target) throw ((p0) => new SfProjectCopyError('/source_3a0ae0f61f2ce1392f7435c2', `template ${p0} not found`, { p0 }))(id)
  if (expectedModuleKey !== undefined && target.moduleKey !== expectedModuleKey) {
    throw new SfProjectCopyError("/source_0f0041035f856d09d6f60f96", '模板所属模块已在其他位置改变，激活未执行；请先核对当前模块。')
  }
  // Resolve the actual route and siblings in the same native transaction
  // that changes activation, including concurrent tabs and content saves.
  const siblings = await db.promptTemplates.where('moduleKey').equals(target.moduleKey).toArray()
  options?.authority?.assertCurrent(target, siblings)
  for (const s of siblings) {
    if (s.id === id) {
      await db.promptTemplates.update(s.id!, { isActive: true, updatedAt: now, lastAuthorOperationId: operationId })
    } else if (s.isActive) {
      await db.promptTemplates.update(s.id!, { isActive: false, updatedAt: now, lastAuthorOperationId: undefined })
    }
  }
}

export const usePromptStore = create<PromptStore>((set, get) => ({
  templates: [],
  genrePack: selectedPromptGenre(),
  loaded: false,
  initializationIssue: null,

  init: () => {
    if (get().loaded) return Promise.resolve()
    if (initializing) return initializing
    const work = (async () => {
      // Snapshot and hashes precede the native transaction. Concurrent author
      // edits are compared with this snapshot before any replacement is made.
      const existing = await db.promptTemplates.toArray()
      const [{ BUILTIN_PROMPT_REGISTRY }, { builtinPromptContentHash, builtinPromptContentSignature },
        { NOVEL_CONTENT_PROMPT_SEEDS }, { CRAFT_PROMPT_SEEDS }] = await Promise.all([
        import('../lib/ai/builtin-prompt-registry'), import('../lib/ai/builtin-prompt-content'),
        import('../lib/ai/prompt-seeds-novel'), import('../lib/ai/prompt-seeds-craft'),
      ])
      const seeds = [...SYSTEM_PROMPT_SEEDS, ...NOVEL_CONTENT_PROMPT_SEEDS, ...CRAFT_PROMPT_SEEDS]
      BUILTIN_PROMPT_REGISTRY.assertSeeds(seeds)
      const sourceRows = new Map([...existing.filter(row => row.scope === 'system'), ...seeds]
        .map(row => [builtinPromptContentSignature(row), row] as const))
      const sourceHashes = new Map(await Promise.all([...sourceRows].map(async ([signature, row]) =>
        [signature, await builtinPromptContentHash(row)] as const)))
      const hashOf = (row: PromptTemplate) => sourceHashes.get(builtinPromptContentSignature(row))
      const prior = BUILTIN_PROMPT_REGISTRY.index(existing, hashOf)
      const locale = getLang()
      await prepareBuiltinPromptLocale(locale)
      const now = Date.now()
      await db.transaction('rw', db.promptTemplates, async () => {
        const current = await db.promptTemplates.toArray()
        const currentById = new Map(current.map(row => [row.id, row]))
        const sourceById = new Map(seeds.map(seed => [seed.assetId, seed]))
        for (const [assetId, old] of prior) {
          const latest = currentById.get(old.id)
          const source = sourceById.get(assetId)!
          if (!latest || latest.scope !== 'system' || latest.moduleKey !== source.moduleKey
            || (JSON.stringify(latest) !== JSON.stringify(old)
              && builtinPromptContentSignature(latest) !== builtinPromptContentSignature(source))) {
            throw new LocalizedMessageError(getLang(), 'promptLibrary.concurrentChange')
          }
        }
        // Validate the complete current set before the first write. A second
        // tab may have already installed the same IDs while imports loaded.
        const byIdentity = BUILTIN_PROMPT_REGISTRY.index(current, hashOf)
        for (const seed of seeds) {
          const old = byIdentity.get(seed.assetId)
          if (!old) {
            const isActive = seed.isActive && !current.some(row => row.moduleKey === seed.moduleKey && row.isActive)
            const row = { ...seed, isActive, createdAt: now, updatedAt: now }
            const id = await db.promptTemplates.add(row)
            current.push({ ...row, id })
            continue
          }
          if (builtinPromptContentSignature(old) === builtinPromptContentSignature(seed)) {
            if (old.assetId !== seed.assetId) await db.promptTemplates.update(old.id!, { assetId: seed.assetId })
            continue
          }
          const snapshot = existing.find(row => row.id === old.id)
          if (!snapshot) throw new LocalizedMessageError(getLang(), 'promptLibrary.concurrentChange')
          const refreshed: Partial<PromptTemplate> = {
            name: seed.name, moduleKey: seed.moduleKey, description: seed.description,
            systemPrompt: seed.systemPrompt, userPromptTemplate: seed.userPromptTemplate,
            variables: seed.variables, promptType: seed.promptType, modelOverride: seed.modelOverride,
            isDefault: seed.isDefault, genres: seed.genres, parameters: seed.parameters,
            examples: seed.examples, lengthMode: seed.lengthMode, continuityMode: seed.continuityMode,
            assetId: seed.assetId, variableBindings: seed.variableBindings, applicability: seed.applicability,
            updatedAt: now,
          }
          if (seed.moduleKey === 'codex.extract') {
            // Keep the existing full-field history and inactive-history policy.
            const { id: _id, ...history } = old
            await db.promptTemplates.add({ ...history, scope: 'user',
              name: translate(locale, 'promptLibrary.upgradeHistory', { name: old.name }), isActive: false })
            await db.promptTemplates.update(old.id!, refreshed)
          } else if (seed.moduleKey === 'story.generate'
            && (old.systemPrompt !== seed.systemPrompt || old.userPromptTemplate !== seed.userPromptTemplate)) {
            const previous = STORY_CORE_PREVIOUS_SEEDS[seed.name]
            const authorEdited = !previous || old.systemPrompt !== previous.systemPrompt || old.userPromptTemplate !== previous.userPromptTemplate
              || JSON.stringify(old.parameters) !== JSON.stringify(seed.parameters)
              || JSON.stringify(old.modelOverride) !== JSON.stringify(seed.modelOverride)
              || JSON.stringify(old.examples) !== JSON.stringify(seed.examples)
            const { id: _id, ...history } = old
            await db.promptTemplates.add({ ...history, scope: 'user',
              name: translate(locale, authorEdited ? 'promptLibrary.authorVersion' : 'promptLibrary.upgradeHistory', { name: old.name }),
              isActive: authorEdited && old.isActive, updatedAt: now })
            await db.promptTemplates.update(old.id!, { ...refreshed, ...(authorEdited ? { isActive: false } : {}) })
          } else {
            const entry = BUILTIN_PROMPT_REGISTRY.get(seed.assetId)!
            const sourceHash = hashOf(old)
            if (sourceHash && entry.knownSourceHashes.includes(sourceHash)) {
              await db.promptTemplates.update(old.id!, refreshed)
            } else if (old.assetId !== seed.assetId) {
              // Unrecognized/author-edited content is never treated as a clean
              // built-in. Bind identity only; keep every original editable byte.
              await db.promptTemplates.update(old.id!, { assetId: seed.assetId })
            }
          }
        }
      })
      set({ templates: await db.promptTemplates.toArray(), loaded: true, initializationIssue: null })
    })().catch(async (error: unknown) => {
      const issue = error instanceof BuiltinPromptIdentityError ? 'identityConflict' : 'initializationFailed'
      let retained = get().templates
      try { retained = await db.promptTemplates.toArray() } catch { /* Keep the last readable originals. */ }
      set({ templates: retained, genrePack: selectedPromptGenre(), loaded: false, initializationIssue: issue })
      if (error instanceof BuiltinPromptIdentityError) error.message = i18nText('promptLibrary.identityConflict')
      throw error
    })
    const pending = work.finally(() => { if (initializing === pending) initializing = null })
    initializing = pending
    return pending
  },

  resolveTemplate: (template, locale = getLang()) => {
    if (initializing && !get().loaded) throw new LocalizedMessageError(locale, 'promptLibrary.loading')
    const issue = get().initializationIssue
    if (issue) throw new LocalizedMessageError(locale, `promptLibrary.${issue}`)
    return resolveBuiltinPrompt(template, locale)
  },

  getActive: (key: PromptModuleKey, locale = getLang()): PromptTemplate => {
    if (initializing && !get().loaded) throw new LocalizedMessageError(getLang(), 'promptLibrary.loading')
    const issue = get().initializationIssue
    if (issue) throw new LocalizedMessageError(getLang(), `promptLibrary.${issue}`)
    const list = get().templates
    // 优先用户激活的
    const userActive = list.find(t => t.moduleKey === key && t.scope === 'user' && t.isActive)
    if (userActive) return get().resolveTemplate(userActive, locale)
    // 其次系统激活的
    const sysActive = list.find(t => t.moduleKey === key && t.scope === 'system' && t.isActive)
    if (sysActive) return get().resolveTemplate(sysActive, locale)
    // 再次任意同 key 模板
    const any = list.find(t => t.moduleKey === key)
    if (any) return get().resolveTemplate(any, locale)
    // 最后兜底：seed 数组（store 未初始化时保命用）
    const seed = SYSTEM_PROMPT_SEEDS.find(s => s.moduleKey === key)
    if (seed) {
      const now = Date.now()
      return get().resolveTemplate({ ...seed, createdAt: now, updatedAt: now }, locale)
    }
    throw new LocalizedMessageError(getLang(), 'promptLibrary.missingModule', { module: key })
  },

  saveTemplate: async (t: PromptTemplate, options): Promise<number> => {
    const input = structuredClone(t)
    delete input.lastAuthorOperationId
    const content = readPromptTemplateContent(input)
    const { BUILTIN_PROMPT_REGISTRY } = await import('../lib/ai/builtin-prompt-registry')
    const expectedModuleKey = options?.expectedModuleKey ?? input.moduleKey
    const now = Date.now()
    const receipt = options?.authority ? { lastAuthorOperationId: options.authority.operationId } : {}
    const id = await writeLocalAuthorAsset(db.promptTemplates, options?.authority, async () => {
      if (input.id === undefined) {
        if (input.scope === 'system' && content.assetId && BUILTIN_PROMPT_REGISTRY.get(content.assetId)) {
          throw new LocalizedMessageError(getLang(), 'promptLibrary.identityConflict')
        }
        options?.authority?.assertCurrent(undefined)
        return db.promptTemplates.add({ ...input, ...content, ...receipt, updatedAt: now, createdAt: input.createdAt || now })
      }
      const current = await db.promptTemplates.get(input.id)
      if (!current) throw new LocalizedMessageError(getLang(), 'promptLibrary.deleted')
      if (current.moduleKey !== expectedModuleKey) {
        throw new LocalizedMessageError(getLang(), 'promptLibrary.moduleChangedSave')
      }
      options?.authority?.assertCurrent(current)
      const moved = current.moduleKey !== content.moduleKey
      if (current.scope === 'system' && current.assetId && BUILTIN_PROMPT_REGISTRY.get(current.assetId)
        && (content.assetId !== current.assetId || moved)) {
        throw new LocalizedMessageError(getLang(), 'promptLibrary.identityConflict')
      }
      await db.promptTemplates.put({
        ...current, ...content,
        // Content editing cannot restore a stale activation choice. A route
        // change needs a separate, explicit activation in the new module.
        isActive: moved ? false : current.isActive,
        lastAuthorOperationId: receipt.lastAuthorOperationId,
        updatedAt: now,
      })
      return input.id
    })
    await get().reload()
    return id
  },

  importTemplates: async (json: string, authority): Promise<number> => {
    const contents = decodePromptTemplateExchange(json)
    const now = Date.now()
    const rows: PromptTemplate[] = contents.map(content => ({
      ...content, scope: 'user', isActive: false, createdAt: now, updatedAt: now,
      ...(authority && { lastAuthorOperationId: authority.operationId }),
    }))
    await writeLocalAuthorAsset(db.promptTemplates, authority, async () => {
      if (rows.length) await db.promptTemplates.bulkAdd(rows)
    })
    await get().reload()
    return rows.length
  },

  cloneTemplate: async (id: number, newName?: string, authority?: PromptTemplateWriteAuthority): Promise<number> => {
    const locale = getLang()
    await prepareBuiltinPromptLocale(locale)
    const newId = await writeLocalAuthorAsset(db.promptTemplates, authority, async () => {
      const original = await db.promptTemplates.get(id)
      if (!original) throw new LocalizedMessageError(locale, 'promptLibrary.notFound', { id })
      authority?.assertCurrent(original)
      const src = resolveBuiltinPrompt(original, locale)
      const now = Date.now()
      const { id: _id, lastAuthorOperationId: _operation, ...rest } = src
      return db.promptTemplates.add({
        ...rest,
        scope: 'user',
        name: newName || translate(locale, 'promptLibrary.copyName', { name: src.name }),
        parentId: src.id,
        isActive: false,
        lastAuthorOperationId: authority?.operationId,
        createdAt: now,
        updatedAt: now,
      })
    })
    await get().reload()
    return newId as number
  },

  setActive: async (id: number, options): Promise<void> => {
    await writeLocalAuthorAsset(db.promptTemplates, options?.authority, () => activateTemplate(id, options))
    await get().reload()
  },

  activateGenre: async (genreId, review) => {
    const authority = 'expectedSnapshot' in review ? undefined : review
    await writeLocalAuthorAsset(db.promptTemplates, authority, async () => {
      const rows = await db.promptTemplates.toArray()
      // Compare the list the author saw before picking any current targets.
      if ('expectedSnapshot' in review) {
        if (promptGenreSnapshot(rows) !== review.expectedSnapshot) throw new SfProjectCopyError('/source_2e0ac240851432a70d088306', '提示词库或当前题材包已变化，请刷新后重新核对。')
      } else {
        review.assertCurrent(undefined, rows)
      }
      for (const row of genreActivationTargets(rows, genreId)) {
        await activateTemplate(row.id!, { expectedModuleKey: row.moduleKey }, authority?.operationId)
      }
    })
    await get().reload()
    authority?.assertAuthorized()
    try { localStorage.setItem('sf-genre-pack', genreId) } catch (error) {
      if (authority) throw error
    }
    set({ genrePack: genreId })
  },

  deleteTemplate: async (id: number, authority?: PromptTemplateWriteAuthority): Promise<void> => {
    await writeLocalAuthorAsset(db.promptTemplates, authority, async () => {
      if (authority) authority.assertCurrent(await db.promptTemplates.get(id))
      await db.promptTemplates.delete(id)
    })
    await get().reload()
  },

  reload: async () => {
    const all = await db.promptTemplates.toArray()
    set({ templates: all, genrePack: selectedPromptGenre() })
  },
}))
