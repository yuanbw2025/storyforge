import { STORY_CORE_PREVIOUS_SEEDS } from '../lib/ai/story-core-seed-history'
import { isRetiredPromptModuleKey } from '../lib/types/prompt'
import { GENRE_PACKS } from '../lib/ai/prompt-seeds-genre-packs'
import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { PromptTemplate, PromptModuleKey } from '../lib/types/prompt'
import { SYSTEM_PROMPT_SEEDS } from '../lib/ai/prompt-seeds'
import { decodePromptTemplateExchange, readPromptTemplateContent } from '../lib/ai/prompt-template-exchange'
import { writeLocalAuthorAsset, type LocalAuthorAssetWrite } from './local-author-asset'

export type PromptTemplateWriteAuthority = LocalAuthorAssetWrite<PromptTemplate>
type PromptWriteOptions = { expectedModuleKey?: PromptModuleKey; authority?: PromptTemplateWriteAuthority }

interface PromptStore {
  templates: PromptTemplate[]
  genrePack: string
  loaded: boolean

  /** 启动时调用一次：从 IndexedDB 加载，若空则注入系统 seed。 */
  init(): Promise<void>

  /** 同步获取某 moduleKey 当前激活的模板。
   *  正常情况从内存里取；若 store 未初始化或没找到，fallback 到 seed 数组兜底。
   */
  getActive(key: PromptModuleKey): PromptTemplate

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

export function selectedPromptGenre() {
  try { return localStorage.getItem('sf-genre-pack') || 'general' } catch { return 'general' }
}

export function promptGenreSnapshot(rows: PromptTemplate[], current = selectedPromptGenre()) {
  return JSON.stringify([current, rows])
}

export function genreActivationTargets(rows: PromptTemplate[], genreId: string) {
  if (!GENRE_PACKS.some(entry => entry.id === genreId)) throw new Error('未找到题材包。')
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
  if (!target) throw new Error(`template ${id} not found`)
  if (expectedModuleKey !== undefined && target.moduleKey !== expectedModuleKey) {
    throw new Error('模板所属模块已在其他位置改变，激活未执行；请先核对当前模块。')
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

  init: async () => {
    if (get().loaded) return
    const existing = await db.promptTemplates.toArray()
    const now = Date.now()
    const { NOVEL_CONTENT_PROMPT_SEEDS } = await import('../lib/ai/prompt-seeds-novel')
    const { CRAFT_PROMPT_SEEDS } = await import('../lib/ai/prompt-seeds-craft')
    const allSystemSeeds = [...SYSTEM_PROMPT_SEEDS, ...NOVEL_CONTENT_PROMPT_SEEDS, ...CRAFT_PROMPT_SEEDS]

    if (existing.length === 0) {
      // 全新库：注入全部 seed
      const rows: PromptTemplate[] = allSystemSeeds.map(seed => ({
        ...seed,
        createdAt: now,
        updatedAt: now,
      }))
      await db.promptTemplates.bulkAdd(rows)
    } else {
      // 已有库：补缺 seed + 更新现有 system seed 的内容（保留用户的 isActive 选择）
      // Phase 13: 同一 moduleKey 下可能有多套 seed（不同 genre），用 name 作为唯一键
      const existingSystemMap = new Map(
        existing.filter(t => t.scope === 'system').map(t => [t.name, t])
      )

      for (const seed of allSystemSeeds) {
        const old = existingSystemMap.get(seed.name)
        if (!old) {
          // 缺 → 补
          await db.promptTemplates.add({ ...seed, createdAt: now, updatedAt: now })
        } else {
          // 已有 → 用代码里的最新内容刷新（除了 isActive，保留用户的激活选择）
          const refreshed: Partial<PromptTemplate> = {
            name: seed.name,
            moduleKey: seed.moduleKey,
            description: seed.description,
            systemPrompt: seed.systemPrompt,
            userPromptTemplate: seed.userPromptTemplate,
            variables: seed.variables,
            promptType: seed.promptType,
            modelOverride: seed.modelOverride,
            isDefault: seed.isDefault,
            genres: seed.genres,
            parameters: seed.parameters,
            examples: seed.examples,
            lengthMode: seed.lengthMode,
            continuityMode: seed.continuityMode,
            assetId: seed.assetId,
            variableBindings: seed.variableBindings,
            applicability: seed.applicability,
            updatedAt: now,
          }
          if (seed.moduleKey === 'codex.extract') {
            // Archive every overwritten seed-owned field, not just prompt text.
            // Latest-row comparison makes concurrent init idempotent; a user
            // edit since our read is a CAS failure, never silently overwritten.
            const keys = (Object.keys(refreshed) as Array<keyof PromptTemplate>).filter(key => key !== 'updatedAt')
            const same = (row: PromptTemplate, expected: Partial<PromptTemplate>) => keys.every(key => JSON.stringify(row[key]) === JSON.stringify(expected[key]))
            await db.transaction('rw', db.promptTemplates, async () => {
              const latest = await db.promptTemplates.get(old.id!)
              if (!latest || latest.scope !== 'system' || latest.name !== old.name || latest.moduleKey !== old.moduleKey) throw new Error('拆分模板已变化；原模板保留，请重新载入。')
              if (same(latest, refreshed)) return
              if (JSON.stringify(latest) !== JSON.stringify(old)) throw new Error('拆分模板被其他编辑修改；未覆盖，请重新载入。')
              const { id: _id, ...history } = latest
              await db.promptTemplates.add({ ...history, scope: 'user', name: `${latest.name}（升级前历史）`, isActive: false })
              // isActive is intentionally absent: preserve the exact selection.
              await db.promptTemplates.update(latest.id!, refreshed)
            })
          } else if (seed.moduleKey === 'story.generate' && (old.systemPrompt !== seed.systemPrompt || old.userPromptTemplate !== seed.userPromptTemplate)) {
            const previous = STORY_CORE_PREVIOUS_SEEDS[seed.name]
            const authorEdited = !previous || old.systemPrompt !== previous.systemPrompt || old.userPromptTemplate !== previous.userPromptTemplate
              || JSON.stringify(old.parameters) !== JSON.stringify(seed.parameters)
              || JSON.stringify(old.modelOverride) !== JSON.stringify(seed.modelOverride)
              || JSON.stringify(old.examples) !== JSON.stringify(seed.examples)
            // Preserve the exact prior template as a user-owned version. Edited
            // built-ins keep their activation; untouched built-ins upgrade in place.
            await db.transaction('rw', db.promptTemplates, async () => {
              const latest = await db.promptTemplates.get(old.id!)
              if (latest?.systemPrompt === seed.systemPrompt && latest.userPromptTemplate === seed.userPromptTemplate) return
              const { id: _id, ...history } = old
              await db.promptTemplates.add({ ...history, scope: 'user', name: `${old.name}（${authorEdited ? '保留的作者版本' : '升级前历史'}）`, isActive: authorEdited && old.isActive, updatedAt: now })
              await db.promptTemplates.update(old.id!, { ...refreshed, ...(authorEdited ? { isActive: false } : {}) })
            })
          } else {
            await db.promptTemplates.update(old.id!, refreshed)
          }
        }
      }
    }

    const reloaded = await db.promptTemplates.toArray()
    set({ templates: reloaded, genrePack: selectedPromptGenre(), loaded: true })
  },

  getActive: (key: PromptModuleKey): PromptTemplate => {
    const list = get().templates
    // 优先用户激活的
    const userActive = list.find(t => t.moduleKey === key && t.scope === 'user' && t.isActive)
    if (userActive) return userActive
    // 其次系统激活的
    const sysActive = list.find(t => t.moduleKey === key && t.scope === 'system' && t.isActive)
    if (sysActive) return sysActive
    // 再次任意同 key 模板
    const any = list.find(t => t.moduleKey === key)
    if (any) return any
    // 最后兜底：seed 数组（store 未初始化时保命用）
    const seed = SYSTEM_PROMPT_SEEDS.find(s => s.moduleKey === key)
    if (seed) {
      const now = Date.now()
      return { ...seed, createdAt: now, updatedAt: now }
    }
    throw new Error(`[prompt-store] no template found for moduleKey: ${key}`)
  },

  saveTemplate: async (t: PromptTemplate, options): Promise<number> => {
    const input = structuredClone(t)
    delete input.lastAuthorOperationId
    const content = readPromptTemplateContent(input)
    const expectedModuleKey = options?.expectedModuleKey ?? input.moduleKey
    const now = Date.now()
    const receipt = options?.authority ? { lastAuthorOperationId: options.authority.operationId } : {}
    const id = await writeLocalAuthorAsset(db.promptTemplates, options?.authority, async () => {
      if (input.id === undefined) {
        options?.authority?.assertCurrent(undefined)
        return db.promptTemplates.add({ ...input, ...content, ...receipt, updatedAt: now, createdAt: input.createdAt || now })
      }
      const current = await db.promptTemplates.get(input.id)
      if (!current) throw new Error('模板已删除，未保存的编辑仍保留；请另存为新模板。')
      if (current.moduleKey !== expectedModuleKey) {
        throw new Error('模板所属模块已在其他位置改变，未保存的编辑仍保留；请重新选择模板后核对。')
      }
      options?.authority?.assertCurrent(current)
      const moved = current.moduleKey !== content.moduleKey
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
    const newId = await writeLocalAuthorAsset(db.promptTemplates, authority, async () => {
      const src = await db.promptTemplates.get(id)
      if (!src) throw new Error(`template ${id} not found`)
      authority?.assertCurrent(src)
      const now = Date.now()
      const { id: _id, lastAuthorOperationId: _operation, ...rest } = src
      return db.promptTemplates.add({
        ...rest,
        scope: 'user',
        name: newName || `${src.name} (副本)`,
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
        if (promptGenreSnapshot(rows) !== review.expectedSnapshot) throw new Error('提示词库或当前题材包已变化，请刷新后重新核对。')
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
