import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import {
  FORMAL_AI_ENTRY_REGISTRY_V1,
  assertFormalAIEntryCallV1,
  parseFormalAIEntryRegistryV1,
  freezeFormalAIEntryBindingV1,
  assertFormalAIEntrySnapshotIntegrityV1,
  executeFrozenFormalAudioEntryV1,
  executeFrozenFormalImagePreviewV1,
  executeFrozenFormalAIEntryV1,
  executeRegisteredAIEntryV1,
  streamRegisteredAIEntryV1,
} from '../../src/lib/agent/formal-ai-entry'
import { getAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import { hashCanonicalValue, canonicalStringify } from '../../src/lib/agent/run/hash'

interface Entry {
  entryId: string
  skillId: string
  entryKind: 'formal' | 'auxiliary' | 'evaluation' | 'experimental'
  adoptAllowed: boolean
  adoptionTargets?: string[]
  allowedCallers: string[]
}

const registry = JSON.parse(readFileSync('src/lib/agent/ai-entry-registry.json', 'utf8')) as {
  version: number
  entries: Entry[]
  offlineDevelopment: typeof import('../../src/lib/agent/ai-entry-registry.json').offlineDevelopment
}

describe('R-HARNESS59 / WEH-0H · 正式 AI 入口机器绑定', () => {
  it('临时地图图片入口绑定冻结 caller，拒绝采纳、错误入口和取消，不改旧文本绑定', async () => {
    const entry = await freezeFormalAIEntryBindingV1('world.map.paint-preview')
    const skill = getAgentSkillV1('world-origin.map-config')
    const caller = 'src/lib/world-map/atlas/paint-preview.ts'
    const meta = { category: 'geography.world-map-paint' }
    let calls = 0
    const invoke = async () => { calls++; return 'image-bytes' }
    expect(await assertFormalAIEntrySnapshotIntegrityV1(entry)).toMatchObject({ outputModality: 'image', executionBoundary: 'authoring-draft', adoptAllowed: false })
    await expect(executeFrozenFormalImagePreviewV1('world.map.paint-preview', entry, skill, 'other.ts', invoke, meta)).rejects.toThrow(/caller/)
    await expect(executeFrozenFormalImagePreviewV1('world.map.paint-preview', entry, skill, caller, invoke, { category: 'other' })).rejects.toThrow()
    const controller = new AbortController(); controller.abort()
    await expect(executeFrozenFormalImagePreviewV1('world.map.paint-preview', entry, skill, caller, invoke, meta, controller.signal)).rejects.toThrow()
    expect(calls).toBe(0)
    expect(await executeFrozenFormalImagePreviewV1('world.map.paint-preview', entry, skill, caller, invoke, meta)).toBe('image-bytes')
    expect(calls).toBe(1)
    for (const patch of [{ adoptAllowed: true }, { executionBoundary: 'durable-run' }, { entryKind: 'formal' }]) {
      const value = structuredClone(registry)
      Object.assign(value.entries.find(row => row.entryId === 'world.map.paint-preview')!, patch)
      expect(() => parseFormalAIEntryRegistryV1(value)).toThrow()
    }
  })
  it('音频模式显式冻结，旧文本绑定没有新增默认字段或改变 hash', async () => {
    const old = await freezeFormalAIEntryBindingV1('ttrpg.open.kp'), oldBody = JSON.parse(old.bindingJson)
    expect(oldBody).not.toHaveProperty('outputModality')
    expect(old.bindingHash).toBe(await hashCanonicalValue(oldBody))
    expect(canonicalStringify(oldBody)).toBe(old.bindingJson)
    expect(await assertFormalAIEntrySnapshotIntegrityV1(old)).not.toHaveProperty('outputModality')
    const audio = await freezeFormalAIEntryBindingV1('ttrpg.open.local-voice')
    expect(await assertFormalAIEntrySnapshotIntegrityV1(audio)).toMatchObject({ outputModality: 'audio', adoptAllowed: false })
    for (const patch of [{ outputModality: null }, { outputModality: 'video' }, { outputModality: 'audio', adoptAllowed: true }, { outputModality: 'audio', entryKind: 'evaluation' }]) {
      const value = JSON.parse(JSON.stringify(registry)), row = value.entries.find((e: Entry) => e.entryId === 'ttrpg.open.local-voice')
      Object.assign(row, patch); expect(() => parseFormalAIEntryRegistryV1(value)).toThrow()
    }
  })
  it('冻结音频执行先校验 Skill/caller/category/模式和取消，回调没有重试或采用权', async () => {
    const entry = await freezeFormalAIEntryBindingV1('ttrpg.open.local-voice'), skill = getAgentSkillV1('prose.ttrpg-open-local-voice')
    let calls = 0
    const invoke = async () => { calls++; return 'raw-only' }, caller = 'src/lib/ttrpg/open-voice-execution.ts', meta = { category: 'runtime.ttrpg-open.local-voice' }
    await expect(executeFrozenFormalAudioEntryV1('ttrpg.open.local-voice', entry, skill, 'another.ts', invoke, meta)).rejects.toThrow(/caller/)
    await expect(executeFrozenFormalAudioEntryV1('ttrpg.open.local-voice', entry, skill, caller, invoke, { category: 'runtime.ttrpg-open.kp' })).rejects.toThrow(/category/)
    await expect(executeFrozenFormalAudioEntryV1('ttrpg.open.local-voice', { ...entry, bindingHash: '0'.repeat(64) }, skill, caller, invoke, meta)).rejects.toThrow(/hash/)
    const controller = new AbortController(); controller.abort()
    await expect(executeFrozenFormalAudioEntryV1('ttrpg.open.local-voice', entry, skill, caller, invoke, meta, controller.signal)).rejects.toThrow()
    const text = await freezeFormalAIEntryBindingV1('ttrpg.open.kp')
    await expect(executeFrozenFormalAudioEntryV1('ttrpg.open.kp', text, getAgentSkillV1('prose.ttrpg-open-kp'), 'src/lib/ttrpg/open-intent-harness.ts', invoke, { category: 'runtime.ttrpg-open.kp' })).rejects.toThrow(/音频入口/)
    expect(calls).toBe(0)
    expect(await executeFrozenFormalAudioEntryV1('ttrpg.open.local-voice', entry, skill, caller, invoke, meta)).toBe('raw-only'); expect(calls).toBe(1)
    await expect(executeRegisteredAIEntryV1('ttrpg.open.local-voice', [], {} as never, meta)).rejects.toThrow(/文本模型/)
    await expect(executeFrozenFormalAIEntryV1('ttrpg.open.local-voice', entry, skill, caller, [], {} as never, meta)).rejects.toThrow(/文本模型/)
    await expect(streamRegisteredAIEntryV1([], {} as never, { ...meta, formalEntryId: 'ttrpg.open.local-voice' }).next()).rejects.toThrow(/文本模型/)
  })
  it('AST 守卫证明实际 member/alias/wrapper 调用均携带登记 entryId', () => {
    const output = execFileSync(process.execPath, ['scripts/check-ai-entry-registry.mjs'], { encoding: 'utf8' })
    // H17 compression and generation share a governed dispatch site.
    // SFQA-022/044 added the two governed import candidate entries and the
    // auxiliary private reference analysis entry; every registry row still has
    // one real AST binding. B01 adds one formal V2 Codex binding and call.
    // 048 and 061 each add one original-Master formal binding and one dispatch site.
    // The shared detailed-outline runners retain both original bindings and add two call sites.
    // The one-click longform draft adds a plan binding and a chapter binding.
    // Full-book design and writing add two formal bindings and two dispatch sites.
    // Include the native concept map, consistency review and the shared registered callers.
    expect(output).toContain('91 bindings / 98 calls')
    expect(output).toContain('formal 66, auxiliary 18, evaluation 6, experimental 1')
  })

  it('B02 binds its sole physical durable caller and refuses the old helper path or an unprepared request without a POST', async () => {
    const entry = await freezeFormalAIEntryBindingV1('world.worldview-field.v2')
    const skill = getAgentSkillV1('world-origin.worldview-field.v2')
    const caller = 'src/lib/agent/run/worldview-field-v2-durable.ts'
    expect((await assertFormalAIEntrySnapshotIntegrityV1(entry)).allowedCallers).toEqual([caller])
    expect(readFileSync('scripts/check-ai-entry-registry.mjs', 'utf8')).toContain(`'${caller}'`)
    const source = readFileSync(caller, 'utf8')
    expect(source).toContain("executeFrozenFormalAIEntryV1('world.worldview-field.v2'")
    expect(readFileSync('src/lib/agent/worldview-field-copilot.ts', 'utf8')).not.toContain('executePreparedWorldviewFieldV2')
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('unexpected transport'))
    try {
      const meta = { category: 'agent.world-origin.worldview-field.v2' }
      await expect(executeFrozenFormalAIEntryV1('world.worldview-field.v2', entry, skill,
        'src/lib/agent/worldview-field-copilot.ts', [], {} as never, meta)).rejects.toThrow(/权限不匹配/)
      await expect(executeFrozenFormalAIEntryV1('world.worldview-field.v2', entry, skill,
        caller, [], {} as never, meta)).rejects.toThrow(/准确的冻结完整请求/)
      expect(fetch).not.toHaveBeenCalled()
    } finally { fetch.mockRestore() }
  })

  it('唯一注册表严格解析且每项连接 Skill、执行器、候选和调用方', () => {
    expect(registry.version).toBe(2)
    expect(FORMAL_AI_ENTRY_REGISTRY_V1.entries).toHaveLength(91)
    for (const retiredId of ['world.setting.lookup.qa', 'world.setting.lookup.extract']) {
      expect(FORMAL_AI_ENTRY_REGISTRY_V1.entries.some(entry => entry.entryId === retiredId)).toBe(false)
    }
    for (const entry of FORMAL_AI_ENTRY_REGISTRY_V1.entries) {
      expect(entry.skillId).not.toBe('')
      expect(entry.runContractBuilderId).not.toBe('')
      expect(entry.candidateKind).not.toBe('')
      expect(entry.allowedCallers.length).toBeGreaterThan(0)
    }
    expect(FORMAL_AI_ENTRY_REGISTRY_V1.entries.find(entry => entry.entryId === 'world.power-authoring')).toMatchObject({
      skillId: 'world-origin.power-authoring', executionBoundary: 'durable-run', entryKind: 'formal', adoptAllowed: true,
      adoptionTargets: ['worldviews', 'powerSystems', 'cultivationSystems'], allowedCallers: ['src/lib/agent/power-authoring-copilot.ts'],
    })
    expect(FORMAL_AI_ENTRY_REGISTRY_V1.entries.find(entry => entry.entryId === 'world.codex.extract.v2')).toMatchObject({
      skillId: 'world-origin.codex-extract.v2', runContractBuilderId: 'codex-extraction-durable-v2',
      executionBoundary: 'durable-run', entryKind: 'formal', candidateKind: 'codex-extraction-candidate-v2',
      categories: ['codex.extract'], adoptAllowed: true, adoptionTargets: ['codexEntries'],
      allowedCallers: ['src/lib/agent/run/codex-extraction-v2-runtime.ts'],
    })
  })

  it('跑团七个正式入口仅通过唯一 Harness 输出候选，没有模型自行采纳权限', () => {
    for (const purpose of ['intent', 'companion', 'kp', 'oracle-interpret', 'fact-normalize', 'brief', 'situation-propose']) {
      const entry = FORMAL_AI_ENTRY_REGISTRY_V1.entries.find(entry => entry.entryId === `ttrpg.open.${purpose}`)!
      expect(entry).toMatchObject({ entryKind: 'formal', executionBoundary: 'product-runtime', adoptAllowed: false,
        categories: [`runtime.ttrpg-open.${purpose}`], allowedCallers: ['src/lib/ttrpg/open-intent-harness.ts'] })
      expect(entry.adoptionTargets).toEqual([])
      expect(entry.skillId).toBe(`prose.ttrpg-open-${purpose}`)
      expect(entry.candidateKind).toBe(['intent', 'companion'].includes(purpose) ? 'storyforge.ttrpg-open-intent-candidate' : purpose === 'kp' ? 'storyforge.ttrpg-open-kp-candidate' : purpose === 'brief' ? 'storyforge.ttrpg-open-brief-candidate' : purpose === 'situation-propose' ? 'storyforge.ttrpg-open-situation-candidate' : 'storyforge.ttrpg-open-oracle-candidate')
    }
  })
  it('新增共同局势和实体入口仍仅输出各自候选，不继承机械采用权限', () => {
    for (const [purpose, candidateKind] of [['public-situation-propose', 'storyforge.ttrpg-open-public-situation-candidate'], ['entity-propose', 'storyforge.ttrpg-open-entity-candidate']]) {
      const entry = FORMAL_AI_ENTRY_REGISTRY_V1.entries.find(e => e.entryId === `ttrpg.open.${purpose}`)
      expect(entry).toMatchObject({ skillId: `prose.ttrpg-open-${purpose}`, candidateKind,
        entryKind: 'formal', executionBoundary: 'product-runtime', adoptAllowed: false, adoptionTargets: [],
        categories: [`runtime.ttrpg-open.${purpose}`], allowedCallers: ['src/lib/ttrpg/open-intent-harness.ts'] })
    }
  })
  it('共同 Oracle 解释使用自己的只读候选入口，不能借用私域解释或作者采纳权限', () => {
    const entry = FORMAL_AI_ENTRY_REGISTRY_V1.entries.find(e => e.entryId === 'ttrpg.open.common-oracle-interpret')
    expect(entry).toMatchObject({ skillId: 'prose.ttrpg-open-common-oracle-interpret', candidateKind: 'storyforge.ttrpg-open-common-oracle-candidate',
      entryKind: 'formal', executionBoundary: 'product-runtime', adoptAllowed: false, adoptionTargets: [],
      categories: ['runtime.ttrpg-open.common-oracle-interpret'], allowedCallers: ['src/lib/ttrpg/open-intent-harness.ts'] })
    expect(() => assertFormalAIEntryCallV1({ formalEntryId: 'ttrpg.open.common-oracle-interpret', category: 'runtime.ttrpg-open.oracle-interpret' })).toThrow(/不允许 category/)
  })

  it('文档导入分块解析的两个正式入口只产出候选，私域参考入口与普通导入分开登记', () => {
    for (const entryId of ['import.document-chunk.parse', 'import.reference-chunk.parse.private']) {
      expect(FORMAL_AI_ENTRY_REGISTRY_V1.entries.find(entry => entry.entryId === entryId)).toMatchObject({
        skillId: 'inspiration.document-import-parse', categories: ['import.parse-chunk'],
        runContractBuilderId: 'document-import-chunk-durable', executionBoundary: 'durable-run',
        entryKind: 'formal', candidateKind: 'document-import-chunk-candidate', adoptAllowed: false,
        adoptionTargets: [], allowedCallers: ['src/lib/import/document-parse-durable.ts'],
      })
    }
    expect(() => assertFormalAIEntryCallV1({ formalEntryId: 'import.document-chunk.parse', category: 'chapter.content' })).toThrow(/不允许 category/)
    // The import transport must stay under the AST gate instead of drifting out of the scan list.
    expect(readFileSync('scripts/check-ai-entry-registry.mjs', 'utf8'))
      .toContain("'src/lib/import/document-parse-durable.ts'")
  })

  it('辅助、评测和实验入口由机器权限证明不可采纳', () => {
    const nonFormal = registry.entries.filter(entry => entry.entryKind !== 'formal')
    expect(nonFormal.length).toBeGreaterThan(0)
    expect(nonFormal.every(entry => entry.adoptAllowed === false)).toBe(true)
    expect(nonFormal.every(entry => (entry.adoptionTargets?.length ?? 0) === 0)).toBe(true)
  })

  it('有限语音扩展不进入正式执行器，旧冻结注册表仍可严格解析', () => {
    const full = JSON.parse(JSON.stringify(registry))
    expect(() => parseFormalAIEntryRegistryV1(full)).not.toThrow()
    expect(FORMAL_AI_ENTRY_REGISTRY_V1.entries.some((entry) => entry.entryId.startsWith('longform.voice'))).toBe(false)
    delete full.limitedTransports
    expect(parseFormalAIEntryRegistryV1(full).entries).toHaveLength(91)
    const laterEntries = new Set([
      'prose.selection.execute', 'prose.selection.audit',
      'ttrpg.open.local-voice', 'ttrpg.open.brief', 'ttrpg.open.situation-propose', 'ttrpg.open.public-situation-propose',
      'ttrpg.open.entity-propose', 'ttrpg.open.common-oracle-interpret', 'ttrpg.open.authoring-design', 'ttrpg.open.authoring-design.full',
      'world.power-authoring', 'world.history-text', 'world.history-events', 'world.history-event-refine',
      'world.history-keyword-suggestions', 'world.history-keyword-content', 'world.history-keyword-refine',
      'world.codex.extract.v2', 'world.worldview-field.v2', 'prose.chapter.generate.v2', 'prose.chapter.continue.v2',
      'work-cover.image.generate', 'prose.chapter.memory.manual.v2', 'longform.draft.plan', 'longform.draft.chapter',
      'longform.book.design', 'longform.book.prose',
    ])
    const legacy = { ...full, entries: full.entries.filter((entry: Entry) => !laterEntries.has(entry.entryId)) }
    // The historical fixture predates the V2 product entries as well as the eight TTRPG entries.
    expect(parseFormalAIEntryRegistryV1(legacy).entries).toHaveLength(64)
    expect(legacy.entries.some((entry: Entry) => entry.entryId === 'world.codex.extract.v2')).toBe(false)
    expect(legacy.entries.some((entry: Entry) => entry.entryId === 'world.worldview-field.v2')).toBe(false)
    expect(legacy.entries.some((entry: Entry) => entry.entryId.startsWith('ttrpg.open.authoring-design'))).toBe(false)
    for (const patch of [{ adoptAllowed: true }, { adoptionTargets: ['chapters'] }, { boundary: 'durable-run' }]) {
      const invalid = JSON.parse(JSON.stringify(registry))
      Object.assign(invalid.limitedTransports[0], patch)
      expect(() => parseFormalAIEntryRegistryV1(invalid)).toThrow(/有限语音/)
    }
  })

  it('unknown entry 和错配 category 在发起 provider 请求前 fail closed', () => {
    expect(() => assertFormalAIEntryCallV1({
      formalEntryId: 'unknown.entry',
      category: 'chapter.content',
    })).toThrow(/未登记正式 AI 入口/)
    expect(() => assertFormalAIEntryCallV1({
      formalEntryId: 'prose.chapter.generate',
      category: 'chapter.continue',
    })).toThrow(/不允许 category/)
  })

  it('离线评测只作有限登记，不获得正式执行或采纳权限，旧注册表保持兼容', () => {
    const full = JSON.parse(JSON.stringify(registry))
    expect(() => parseFormalAIEntryRegistryV1(full)).not.toThrow()
    const entryId = full.offlineEvaluations[0].entryId
    expect(FORMAL_AI_ENTRY_REGISTRY_V1.entries.some(entry => entry.entryId === entryId)).toBe(false)
    expect(() => assertFormalAIEntryCallV1({ formalEntryId: entryId, category: 'chapter.content' })).toThrow(/未登记正式/)
    delete full.offlineEvaluations
    expect(parseFormalAIEntryRegistryV1(full).entries).toEqual(FORMAL_AI_ENTRY_REGISTRY_V1.entries)
    for (const patch of [{ adoptAllowed: true }, { adoptionTargets: ['chapters'] }, { boundary: 'durable-run' },
      { caller: 'src/lib/agent/formal-ai-entry.ts' }, { transport: 'openai' }, { contract: '../escape.mjs' }]) {
      const invalid = JSON.parse(JSON.stringify(registry))
      Object.assign(invalid.offlineEvaluations[0], patch)
      expect(() => parseFormalAIEntryRegistryV1(invalid)).toThrow(/离线评测/)
    }
    const duplicate = JSON.parse(JSON.stringify(registry))
    duplicate.offlineEvaluations.push(duplicate.offlineEvaluations[0])
    expect(() => parseFormalAIEntryRegistryV1(duplicate)).toThrow(/重复/)
  })

  it('development translation stays limited to its exact script and contract without entering creative bindings', () => {
    const full = JSON.parse(JSON.stringify(registry))
    const entryId = 'development.i18n.source-translation'
    expect(full.offlineDevelopment).toHaveLength(2)
    expect(full.offlineDevelopment[0]).toMatchObject({ entryId, boundary: 'development-only', adoptAllowed: false,
      caller: 'scripts/i18n/run-source-translation.mjs', contract: 'scripts/i18n/translate-source-table.mjs', transport: 'local-codex-subscription' })
    expect(parseFormalAIEntryRegistryV1(full).entries).toEqual(FORMAL_AI_ENTRY_REGISTRY_V1.entries)
    expect(() => assertFormalAIEntryCallV1({ formalEntryId: entryId, category: 'chapter.content' })).toThrow(/未登记正式/)
    const legacy = structuredClone(full)
    delete legacy.offlineDevelopment
    expect(parseFormalAIEntryRegistryV1(legacy).entries).toEqual(FORMAL_AI_ENTRY_REGISTRY_V1.entries)
    const originalOnly = structuredClone(full)
    originalOnly.offlineDevelopment.splice(1)
    expect(parseFormalAIEntryRegistryV1(originalOnly).entries).toEqual(FORMAL_AI_ENTRY_REGISTRY_V1.entries)
    for (const patch of [{ entryId: 'development.other' }, { boundary: 'eval-only' }, { boundary: 'durable-run' },
      { adoptAllowed: true }, { adoptionTargets: [] }, { adoptionTargets: ['works'] },
      { caller: 'scripts/evaluate-reference-quality.mjs' }, { caller: 'src/lib/agent/formal-ai-entry.ts' },
      { allowedCallers: ['scripts/i18n/run-source-translation.mjs'] }, { contract: 'scripts/other-contract.mjs' },
      { transport: 'configured-chat-text-v1' }, { transport: 'configured-chat-audio-input-v1' }, { reason: '' }, { reason: 1 }]) {
      const invalid = structuredClone(full)
      Object.assign(invalid.offlineDevelopment[0], patch)
      expect(() => parseFormalAIEntryRegistryV1(invalid)).toThrow(/OFFLINE_DEVELOPMENT/)
    }
    for (const declarations of [[], [full.offlineDevelopment[0], full.offlineDevelopment[0]], {}]) {
      const invalid = { ...full, offlineDevelopment: declarations }
      expect(() => parseFormalAIEntryRegistryV1(invalid)).toThrow(/OFFLINE_DEVELOPMENT/)
    }
    const collision = structuredClone(full)
    collision.entries.push({ ...collision.entries[0], entryId })
    expect(() => parseFormalAIEntryRegistryV1(collision)).toThrow(/OFFLINE_DEVELOPMENT_IDENTITY_COLLISION/)
    const callerAlias = structuredClone(full)
    callerAlias.entries[0].allowedCallers.push(full.offlineDevelopment[0].caller)
    expect(() => parseFormalAIEntryRegistryV1(callerAlias)).toThrow(/OFFLINE_DEVELOPMENT_IDENTITY_COLLISION/)
  })

  it('configured development translation has no creative binding and rejects changed permissions, aliases and duplicates', () => {
    const full = structuredClone(registry)
    const entryId = 'development.i18n.configured-source-translation'
    expect(full.offlineDevelopment[1]).toMatchObject({ entryId, boundary: 'development-only', adoptAllowed: false,
      caller: 'scripts/i18n/run-configured-source-translation.mjs', contract: 'scripts/i18n/translate-source-table.mjs', transport: 'configured-chat-text-v1' })
    expect(() => assertFormalAIEntryCallV1({ formalEntryId: entryId, category: 'chapter.content' })).toThrow(/未登记正式/)
    for (const patch of [{ entryId: 'development.other' }, { boundary: 'durable-run' }, { adoptAllowed: true },
      { adoptionTargets: ['works'] }, { allowedCallers: ['src/main.tsx'] }, { caller: 'src/main.tsx' },
      { contract: 'scripts/other-contract.mjs' }, { transport: 'local-codex-subscription' }, { reason: '' }]) {
      const invalid = structuredClone(full)
      Object.assign(invalid.offlineDevelopment[1], patch)
      expect(() => parseFormalAIEntryRegistryV1(invalid)).toThrow(/OFFLINE_DEVELOPMENT/)
    }
    const duplicate = structuredClone(full)
    duplicate.offlineDevelopment[0] = duplicate.offlineDevelopment[1]
    expect(() => parseFormalAIEntryRegistryV1(duplicate)).toThrow(/OFFLINE_DEVELOPMENT/)
    const collision = structuredClone(full)
    collision.entries[0].allowedCallers.push(full.offlineDevelopment[1].caller)
    expect(() => parseFormalAIEntryRegistryV1(collision)).toThrow(/OFFLINE_DEVELOPMENT_IDENTITY_COLLISION/)
  })

  it('显式音频评测传输保持脚本、只读和零采纳边界，不进入正式创作执行器', () => {
    const full = JSON.parse(JSON.stringify(registry))
    const entry = { entryId: 'eval.avg.audio-input-test', boundary: 'eval-only', adoptAllowed: false,
      caller: 'scripts/evaluate-avg-audio-input.mjs', contract: 'scripts/avg-audio-input-contract.mjs',
      transport: 'configured-chat-audio-input-v1', reason: '仅显式工程WAV/静音对照；不读作者数据库、不采纳、不发布。' }
    full.offlineEvaluations.push(entry)
    expect(parseFormalAIEntryRegistryV1(full).entries).toEqual(FORMAL_AI_ENTRY_REGISTRY_V1.entries)
    expect(() => assertFormalAIEntryCallV1({ formalEntryId: entry.entryId, category: 'chapter.content' })).toThrow(/未登记正式/)
    for (const patch of [{ adoptAllowed: true }, { adoptionTargets: ['productBuildArtifacts'] }, { boundary: 'durable-run' },
      { caller: 'src/lib/avg/assembly-service.ts' }, { contract: '../outside.mjs' }, { transport: 'unrestricted-http' }]) {
      const bad = structuredClone(full)
      Object.assign(bad.offlineEvaluations.at(-1), patch)
      expect(() => parseFormalAIEntryRegistryV1(bad)).toThrow(/离线评测/)
    }
  })

  it('删除 Skill 绑定、非法开放辅助采纳和未知 schema 字段均被拒绝', () => {
    const base = JSON.parse(JSON.stringify(registry)) as typeof registry
    const unknownSkill = JSON.parse(JSON.stringify(base)) as typeof registry
    unknownSkill.entries[0].skillId = 'missing.skill'
    expect(() => parseFormalAIEntryRegistryV1(unknownSkill)).toThrow(/未知 Skill/)

    const auxiliaryWrite = JSON.parse(JSON.stringify(base)) as typeof registry
    const auxiliary = auxiliaryWrite.entries.find(entry => entry.entryKind === 'auxiliary')!
    auxiliary.adoptAllowed = true
    auxiliary.adoptionTargets = ['chapters']
    expect(() => parseFormalAIEntryRegistryV1(auxiliaryWrite)).toThrow(/不得开放采纳/)

    const unknownField = JSON.parse(JSON.stringify(base)) as typeof registry & { surprise?: boolean }
    unknownField.surprise = true
    expect(() => parseFormalAIEntryRegistryV1(unknownField)).toThrow(/未知或缺失字段/)
  })

  it('正式写入口的 adoptionTargets 与 Skill 写集合机验一致', () => {
    const writable = FORMAL_AI_ENTRY_REGISTRY_V1.entries.filter(entry => entry.adoptAllowed)
    expect(writable.map(entry => entry.entryId)).toEqual(expect.arrayContaining([
      'prose.chapter.generate',
      'outline.volume.generate',
      'outline.detail.scene',
    ]))
    expect(writable.every(entry => entry.adoptionTargets.length > 0)).toBe(true)
  })
})
