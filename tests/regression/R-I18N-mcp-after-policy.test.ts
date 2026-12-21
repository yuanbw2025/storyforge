import { expect, it, vi } from 'vitest'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { ProjectCopyFragment } from '../../src/i18n/project-copy-value'
import { getMcpChapterAfterSettings, prepareMcpChapterAfterSettings } from '../../src/lib/storyforge-mcp/chapter-after-settings'

vi.mock('../../src/lib/storyforge-mcp/chapters', () => ({ assertMcpNarrativeWorkbenchOwner: vi.fn() }))

it('keeps the original title, task and financial constraints when the approval language changes', async () => {
  const title = '七域候选 {p0} · XXX'
  const owner = { work: { id: 1, title, code: 'A' } } as Parameters<typeof getMcpChapterAfterSettings>[0]
  const before = getMcpChapterAfterSettings(owner)
  const input = {
    requestKey: 'chapter-preview', expectedRevision: before.expectedRevision,
    settings: { ...before.settings, policy: 'auto-with-budget' as const,
      budget: { ...before.settings.budget, maxModelCalls: 5, maxCostUsd: 0.37, allowUnknownCost: false } },
  }
  const fields = prepareMcpChapterAfterSettings(owner, input)
  expect(fields).toHaveLength(3)
  const original = String(fields[2].proposed)
  const labels = new Set<string>()
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const native = (part: unknown) => part instanceof ProjectCopyFragment ? part.formatNative(locale) : String(part)
    expect(native(fields[0].label)).toContain(title)
    const budget = native(fields[2].proposed)
    expect(budget).toContain('0.37')
    expect(budget).toContain('USD')
    expect(budget.split('\n')).toHaveLength(5)
    if (locale !== 'zh-CN') expect(budget + native(fields[1].proposed)).not.toMatch(/\p{Script=Han}|\/source_/u)
    labels.add(native(fields[2].label))
    expect(String(fields[2].proposed)).toBe(original)
    expect(getMcpChapterAfterSettings(owner)).toEqual(before)
  }
  expect(labels.size).toBe(6)
  expect(() => prepareMcpChapterAfterSettings(owner, { ...input, expectedRevision: '0'.repeat(64) })).toThrow()
})
