import { afterEach, describe, expect, it } from 'vitest'
import { listMcpTools, parseMcpTool } from '../../scripts/storyforge-mcp/catalog.mjs'
import { prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { describeMcpAppearance, previewMcpAppearance, readMcpMemoryPreference, setMcpAppearance,
  setMcpMemoryPreference } from '../../src/lib/storyforge-mcp/appearance'
import { INPUT_AREA_STORAGE_KEY_V1, loadInputAreaBoxV1, onInputAreaResizeV1 } from '../../src/lib/input-area-layout'
import { MEMORY_ENGINEERING_RUNTIME_STORAGE_KEY_V1, isMemoryEngineeringRuntimeEnabledV1, onMemoryEngineeringRuntimeChangeV1 } from '../../src/lib/memory/runtime'

const grant = async (scope: 'device-appearance' | 'device-memory-workspace') =>
  ({ ...await prepareMcpGrant(scope), signal: new AbortController().signal, expiresAt: Date.now() + 60_000 })

describe('MCP local device preferences', () => {
  afterEach(() => {
    localStorage.removeItem(MEMORY_ENGINEERING_RUNTIME_STORAGE_KEY_V1)
    localStorage.removeItem(INPUT_AREA_STORAGE_KEY_V1)
  })

  it('separates the device-wide memory switch from folder access and rejects stale changes', async () => {
    const scope = 'device-memory-workspace'
    const tools = listMcpTools(scope).map(tool => tool.name)
    expect(tools.filter(name => !name.startsWith('storyforge_operation_'))).toEqual([
      'storyforge_device_memory_workspace_get', 'storyforge_device_memory_workspace_set',
    ])
    const { revision, enabled } = await readMcpMemoryPreference()
    const args = { requestKey: 'memory-setting', expectedRevision: revision, enabled: !enabled }
    expect(parseMcpTool('device-appearance', 'storyforge_device_memory_workspace_set', args).ok).toBe(false)
    const auth = await grant(scope)
    const seen: boolean[] = []
    const unwatch = onMemoryEngineeringRuntimeChangeV1(value => seen.push(value))
    try {
      const actual = await setMcpMemoryPreference(auth, args)
      expect(actual.enabled).toBe(!enabled)
      expect(isMemoryEngineeringRuntimeEnabledV1()).toBe(!enabled)
      await expect(setMcpMemoryPreference(auth, args)).rejects.toThrow()
      expect(seen).toEqual([!enabled])
    } finally { unwatch() }
  })

  it('notifies the registered field and resets only its numeric size, preserving unknown storage', async () => {
    const auth = await grant('device-appearance')
    const { revision } = await describeMcpAppearance()
    const key = 'story.logline/current'
    const args = { requestKey: 'input-area', expectedRevision: revision,
      change: { setting: 'inputArea' as const, key, value: { width: 486, height: 124 } } }
    const seen: string[] = []
    const unwatch = onInputAreaResizeV1(name => seen.push(name))
    try {
      await expect(previewMcpAppearance({ ...args, change: { ...args.change, key: 'other/key' } })).rejects.toThrow()
      const saved = await setMcpAppearance(auth, args)
      expect(loadInputAreaBoxV1(key)).toEqual(args.change.value)
      await expect(setMcpAppearance(auth, args)).rejects.toThrow()
      await setMcpAppearance(auth, { ...args, expectedRevision: saved.revision, change: { ...args.change, value: null } })
      expect(loadInputAreaBoxV1(key)).toBeNull()
      expect(seen).toEqual([key, key])
      localStorage.setItem(INPUT_AREA_STORAGE_KEY_V1, 'future format')
      const current = await describeMcpAppearance()
      await expect(setMcpAppearance(auth, { ...args, expectedRevision: current.revision })).rejects.toThrow()
      expect(localStorage.getItem(INPUT_AREA_STORAGE_KEY_V1)).toBe('future format')
    } finally { unwatch() }
  })
})
