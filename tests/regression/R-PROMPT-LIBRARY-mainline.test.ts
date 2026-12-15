import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { CRAFT_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-craft'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { NOVEL_CONTENT_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-novel'
import { usePromptStore } from '../../src/stores/prompt'
import { CONTEXT_SOURCE_BY_KEY } from '../../src/lib/registry/context-sources'
import { assembleBoundPrompt, promptTemplateMatchesWork } from '../../src/lib/ai/prompt-variable-bindings'
import { prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { McpAttachments } from '../../src/lib/storyforge-mcp/attachments'
import { changeMcpPromptLibrary, inspectMcpPromptGenres, prepareMcpPromptLibraryChange } from '../../src/lib/storyforge-mcp/prompt-library'
import { changeMcpPromptAsset, listMcpPromptAssets, readMcpPromptAsset, recoverMcpPromptAssetChange } from '../../src/lib/storyforge-mcp/prompt-assets'
import { decodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
import type { PromptTemplate, Work } from '../../src/lib/types'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

describe('小说创作 Prompt 内容回归主模板体系', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    usePromptStore.setState({ templates: [], loaded: false })
  })

  afterEach(() => { vi.restoreAllMocks(); db.close() })

  it('MCP genre activation rejects an outdated library and applies only the newly reviewed version', async () => {
    const previous = localStorage.getItem('sf-genre-pack')
    try {
      localStorage.setItem('sf-genre-pack', 'general')
      const template = SYSTEM_PROMPT_SEEDS.find(seed => seed.moduleKey === 'worldview.dimension' && seed.isActive)!
      const base = { ...template, scope: 'system' as const, createdAt: 1, updatedAt: 1 }
      const active = await db.promptTemplates.add({ ...base, isActive: true, genres: ['general'] })
      const id = await db.promptTemplates.add({ ...base, name: '题材模板', isActive: false, genres: ['xianxia'] })
      await usePromptStore.getState().reload()
      const auth = { ...await prepareMcpGrant('device-prompt-assets'), signal: new AbortController().signal, expiresAt: Date.now() + 60_000 }
      const files = new McpAttachments()
      const review = async (requestKey: string) => {
        const { expectedRevision } = await inspectMcpPromptGenres(auth)
        const input = { requestKey, change: { kind: 'genre' as const, genreId: 'xianxia', expectedRevision } }
        const plan = await prepareMcpPromptLibraryChange(auth, input, files)
        return () => changeMcpPromptLibrary(auth, input, files, requestKey, plan.review)
      }
      const stale = await review('old-pack-approval')
      await db.promptTemplates.update(id, { systemPrompt: '作者的另一处编辑' })
      const before = await db.promptTemplates.toArray()
      await expect(stale()).rejects.toMatchObject({ state: 'conflict' })
      expect(await db.promptTemplates.toArray()).toEqual(before)
      expect(localStorage.getItem('sf-genre-pack')).toBe('general')
      const approved = await review('fresh-pack-approval')
      await expect(approved()).resolves.toMatchObject({ genreId: 'xianxia', activatedTemplateIds: [id] })
      expect(await db.promptTemplates.get(active)).toMatchObject({ isActive: false })
      expect(await db.promptTemplates.get(id)).toMatchObject({ isActive: true, systemPrompt: '作者的另一处编辑' })
      expect(usePromptStore.getState().genrePack).toBe('xianxia')
    } finally {
      if (previous == null) localStorage.removeItem('sf-genre-pack')
      else localStorage.setItem('sf-genre-pack', previous)
      await usePromptStore.getState().reload()
    }
  })

  it('MCP clones, exports and activates the native template under an exact module revision', async () => {
    const store = usePromptStore.getState()
    const builtin = SYSTEM_PROMPT_SEEDS.find(seed => seed.moduleKey === 'worldview.dimension' && seed.isActive)!
    // Only initialization installs registered system IDs. User saves cannot mint one.
    await store.init()
    const installed = store.getActive(builtin.moduleKey)
    expect(installed).toMatchObject({ assetId: builtin.assetId, scope: 'system', isActive: true })
    const defaultId = installed.id!
    const grant = await prepareMcpGrant('device-prompt-assets')
    const authFor = (signal: AbortSignal) => ({ ...grant, signal, expiresAt: Date.now() + 20_000 })
    const auth = authFor(new AbortController().signal)
    const list = () => listMcpPromptAssets(auth, { moduleKey: 'worldview.dimension' })
    const exact = (await list()).templates.find(row => row.templateId === defaultId)!
    expect(exact).toMatchObject({ templateId: defaultId, scope: 'system', active: true })
    expect(exact).not.toHaveProperty('systemPrompt')
    const clone = await changeMcpPromptAsset(auth, { requestKey: 'fixture-prompt-copy', change: {
      kind: 'clone', templateId: defaultId, expectedRevision: exact.expectedRevision, name: '作者副本',
    } }, 'fixture-prompt-clone')
    expect(clone).toMatchObject({ template: { parentTemplateId: defaultId, scope: 'user', active: false } })
    if (!('template' in clone)) throw new Error('缺少原生提示词副本')
    expect(await recoverMcpPromptAssetChange(auth, 'fixture-prompt-clone')).toEqual(clone)
    const revision = (await list()).templates.find(row => row.templateId === clone.template.templateId)!.expectedRevision
    const read = await readMcpPromptAsset(auth, { requestKey: 'fixture-prompt-read', templateId: clone.template.templateId, expectedRevision: revision })
    expect(decodePromptTemplateExchange(read.content)[0]).toMatchObject({ name: '作者副本', systemPrompt: builtin.systemPrompt })
    expect(read.content).not.toContain('lastAuthorOperationId')
    const activation = { requestKey: 'fixture-prompt-activate', change: {
      kind: 'activate' as const, templateId: clone.template.templateId, expectedRevision: revision,
    } }
    const controller = new AbortController()
    const revoke = () => controller.abort()
    db.promptTemplates.hook('updating', revoke)
    try {
      await expect(changeMcpPromptAsset(authFor(controller.signal), activation, 'fixture-prompt-cancelled')).rejects.toMatchObject({ state: 'not_available' })
    } finally { db.promptTemplates.hook('updating').unsubscribe(revoke) }
    expect((await list()).templates.filter(row => row.active).map(row => row.templateId)).toEqual([defaultId])
    await changeMcpPromptAsset(auth, activation, 'fixture-prompt-activated')
    expect(store.getActive('worldview.dimension').id).toBe(clone.template.templateId)
    await expect(changeMcpPromptAsset(auth, { requestKey: 'fixture-prompt-restore', change: {
      kind: 'restore-default', templateId: defaultId, expectedRevision: revision,
    } }, 'fixture-stale-restore')).rejects.toMatchObject({ state: 'conflict' })
  })

  it('完整纳入 118 条系统模板，且默认不抢占激活模板', () => {
    expect(NOVEL_CONTENT_PROMPT_SEEDS).toHaveLength(118)
    expect(new Set(NOVEL_CONTENT_PROMPT_SEEDS.map(seed => seed.name)).size).toBe(118)
    expect(NOVEL_CONTENT_PROMPT_SEEDS.every(seed => seed.scope === 'system')).toBe(true)
    expect(NOVEL_CONTENT_PROMPT_SEEDS.every(seed => seed.isActive === false)).toBe(true)
  })

  it('主线不携带实验版独立运行器标识', () => {
    const allSeeds = [...SYSTEM_PROMPT_SEEDS, ...NOVEL_CONTENT_PROMPT_SEEDS]
    expect(allSeeds.some(seed => seed.moduleKey === ('library.run' as never))).toBe(false)
    expect(allSeeds.some(seed => 'library' in seed)).toBe(false)
  })

  it('每条模板声明的变量与实际占位符一致', () => {
    for (const seed of NOVEL_CONTENT_PROMPT_SEEDS) {
      const source = `${seed.systemPrompt}\n${seed.userPromptTemplate}`
      const referenced = new Set(
        [...source.matchAll(/{{#?(?:if )?([A-Za-z0-9_.-]+)}}/g)].map(match => match[1]),
      )
      expect(referenced, seed.name).toEqual(new Set(seed.variables))
      expect(seed.variables, `${seed.name} 必须复用工作流现有的作者输入槽位`).toContain('userHint')
      const bindings = seed.variableBindings ?? []
      expect(new Set(bindings.map(binding => binding.variable)), seed.name)
        .toEqual(new Set(seed.variables.filter(variable => variable !== 'userHint')))
      for (const binding of bindings) {
        expect(
          Boolean(binding.manual || binding.workField || binding.sourceKeys?.length),
          `${seed.assetId}:${binding.variable} 没有输入来源`,
        ).toBe(true)
        for (const sourceKey of binding.sourceKeys ?? []) {
          expect(CONTEXT_SOURCE_BY_KEY.has(sourceKey), `${seed.assetId}:${binding.variable}:${sourceKey}`).toBe(true)
        }
      }
    }
  })

  it('正文类模板按语义读取章纲、正文、连续性、人物和规则字段', () => {
    const p11b = NOVEL_CONTENT_PROMPT_SEEDS.find(seed => seed.assetId === 'P11-B')!
    const sources = (variable: string) => p11b.variableBindings
      ?.find(binding => binding.variable === variable)?.sourceKeys ?? []
    expect(sources('task')).toEqual(expect.arrayContaining(['chapterOutline', 'detailedOutline']))
    expect(sources('continuity')).toEqual(expect.arrayContaining(['chapterContinuityHandoff', 'currentFacts', 'heldItems']))
    expect(sources('voices')).toEqual(expect.arrayContaining(['characters', 'characterRelations']))
    expect(sources('rules')).toEqual(expect.arrayContaining(['canonAssertions', 'worldview', 'worldRules', 'creativeRules']))

    const p12e = NOVEL_CONTENT_PROMPT_SEEDS.find(seed => seed.assetId === 'P12-E')!
    expect(p12e.variableBindings?.find(binding => binding.variable === 'text')?.sourceKeys).toContain('chapterContent')
    expect(p12e.variableBindings?.find(binding => binding.variable === 'plan')?.sourceKeys)
      .toEqual(expect.arrayContaining(['chapterOutline', 'detailedOutline']))
  })

  it('统一装配时项目事实只注入一次，必填手动字段会在调用前阻断', async () => {
    const source = NOVEL_CONTENT_PROMPT_SEEDS.find(seed => seed.assetId === 'P00-A')!
    const template: PromptTemplate = { ...source, createdAt: 1, updatedAt: 1 }
    const created = await seedCurrentWorkspace('绑定测试')
    const work: Work = {
      ...created.work,
      genres: ['kehuan'], status: 'ongoing',
      description: '测试描述', targetWordCount: 300_000,
    }
    const missing = await assembleBoundPrompt({ template, project: created.project, work })
    expect(missing.missingVariables).toContain('作者原始想法')

    const ready = await assembleBoundPrompt({
      template, project: created.project, work, manualValues: { raw_intent: '太空站上的身份危机' },
    })
    const finalText = ready.messages.map(message => message.content).join('\n')
    expect(finalText.match(/太空站上的身份危机/g)).toHaveLength(1)
    expect(ready.variables.length_mode).toBe('long')
    expect(ready.variables.serialization_mode).toBe('serial')
  })

  it('题材、篇幅和连载限定不会被当作所有项目通用模板', () => {
    const work = (overrides: Partial<Work> = {}): Work => ({
      id: 502, projectId: 1, worldId: 1,
      code: 'WORK-00000000-0000-4000-8000-000000000502',
      kind: 'novel', novelProfile: 'long', title: '适用性测试',
      genres: ['kehuan'], status: 'drafting', description: '',
      targetWordCount: 300_000, currentWordCount: 0,
      includeCultivationProgressInAI: false,
      activeCharacterDrivenPlanId: null, activeNarrativeModuleId: null,
      postAdoptionPolicy: 'suggest',
      postAdoptionTaskTypes: ['organization', 'memory', 'retrieval', 'consistency'],
      postAdoptionBudget: {
        maxModelCalls: 2, maxInputTokens: 48_000, maxOutputTokens: 16_000,
        maxCostUsd: 0.25, allowUnknownCost: false,
      },
      createdAt: 1, updatedAt: 1, ...overrides,
    })
    const asTemplate = (assetId: string): PromptTemplate => ({
      ...NOVEL_CONTENT_PROMPT_SEEDS.find(seed => seed.assetId === assetId)!, createdAt: 1, updatedAt: 1,
    })
    expect(promptTemplateMatchesWork(asTemplate('G-SCIFI-A'), work())).toBe(true)
    expect(promptTemplateMatchesWork(asTemplate('G-HISTORY-A'), work())).toBe(false)
    expect(promptTemplateMatchesWork(asTemplate('P09L-A'), work())).toBe(true)
    expect(promptTemplateMatchesWork(asTemplate('P09S-A'), work())).toBe(false)
    expect(promptTemplateMatchesWork(asTemplate('P09S-A'), work({ targetWordCount: 30_000 }))).toBe(false)
    expect(promptTemplateMatchesWork(asTemplate('P09S-A'), work({ novelProfile: 'short', targetWordCount: 30_000 }))).toBe(true)
  })

  it('复用原 Prompt store 增量写入，并保留已有模板的激活选择', async () => {
    const now = 1
    await db.promptTemplates.add({
      ...NOVEL_CONTENT_PROMPT_SEEDS[0],
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })

    await usePromptStore.getState().init()

    const templates = await db.promptTemplates.toArray()
    const migrated = templates.find(template => template.name === NOVEL_CONTENT_PROMPT_SEEDS[0].name)
    expect(templates).toHaveLength(SYSTEM_PROMPT_SEEDS.length + NOVEL_CONTENT_PROMPT_SEEDS.length + CRAFT_PROMPT_SEEDS.length)
    expect(migrated?.moduleKey).toBe('story.brief')
    expect(migrated?.isActive).toBe(true)
  })
  it('archives every overwritten codex system field as inactive history while preserving active IDs and user templates, idempotently', async () => {
    await usePromptStore.getState().init()
    const seed = (await db.promptTemplates.toArray()).find(row => row.moduleKey === 'codex.extract' && row.scope === 'system')!
    await db.promptTemplates.update(seed.id!, { systemPrompt: '作者旧规则：1-5条引文', description: '作者说明', isActive: false,
      parameters: [{ key: '旧参数', label: '旧参数', type: 'number', default: 0.25 }], examples: { good: [{ id: 'old-example', text: '旧输入与输出', source: 'user-marked', createdAt: 1 }] } })
    const old = (await db.promptTemplates.get(seed.id!))!
    const { id: _id, ...copy } = old
    const userId = await db.promptTemplates.add({ ...copy, name: '我的拆分', scope: 'user', isActive: true })
    const user = await db.promptTemplates.get(userId)
    usePromptStore.setState({ loaded: false })
    await usePromptStore.getState().init()
    const rows = await db.promptTemplates.toArray(), history = rows.filter(row => row.name === old.name + '（升级前历史）')
    expect(history).toHaveLength(1)
    expect(history[0]).toEqual({ ...copy, id: history[0].id, scope: 'user', name: old.name + '（升级前历史）', isActive: false })
    expect((await db.promptTemplates.get(seed.id!))?.isActive).toBe(false)
    expect(await db.promptTemplates.get(userId)).toEqual(user)
    expect(usePromptStore.getState().getActive('codex.extract').id).toBe(userId)
    usePromptStore.setState({ loaded: false }); await usePromptStore.getState().init()
    expect((await db.promptTemplates.toArray()).filter(row => row.name === old.name + '（升级前历史）')).toHaveLength(1)
    const builtIn = SYSTEM_PROMPT_SEEDS.find(row => row.moduleKey === 'codex.extract')!
    expect(builtIn.systemPrompt).not.toMatch(/2-5|1-5/)
  })

  it('rolls back codex refresh if history cannot commit, and refuses to overwrite a concurrently edited latest row', async () => {
    await usePromptStore.getState().init()
    const seed = (await db.promptTemplates.toArray()).find(row => row.moduleKey === 'codex.extract' && row.scope === 'system')!
    await db.promptTemplates.update(seed.id!, { systemPrompt: '旧稿，不能丢' })
    const old = await db.promptTemplates.get(seed.id!)
    const fail = vi.spyOn(db.promptTemplates, 'add').mockRejectedValueOnce(new Error('history write failed'))
    usePromptStore.setState({ loaded: false })
    await expect(usePromptStore.getState().init()).rejects.toThrow('history write failed')
    expect(await db.promptTemplates.get(seed.id!)).toEqual(old)
    fail.mockRestore()
    const original = db.promptTemplates.toArray.bind(db.promptTemplates)
    vi.spyOn(db.promptTemplates, 'toArray').mockImplementationOnce(() => original().then(stale =>
      db.promptTemplates.update(seed.id!, { systemPrompt: '并发作者最新稿' }).then(() => stale)))
    await expect(usePromptStore.getState().init()).rejects.toThrow('其他编辑修改')
    expect((await db.promptTemplates.get(seed.id!))?.systemPrompt).toBe('并发作者最新稿')
    expect((await original()).filter(row => row.name === seed.name + '（升级前历史）')).toHaveLength(0)
  })

})
