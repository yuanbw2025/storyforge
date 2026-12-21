import { expect, it, vi } from 'vitest'
import * as language from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareBuiltinWorkflowLocale, resolveBuiltinWorkflow } from '../../src/i18n/builtin-workflows'
import { SYSTEM_WORKFLOW_SEEDS } from '../../src/lib/ai/workflow-seeds'
import { workflowDisplayName } from '../../src/lib/storyforge-mcp/prompt-workflows'

it('MCP and the workflow runner resolve the same built-ins and keep author edits verbatim', async () => {
  const current = vi.spyOn(language, 'getLang')
  try {
    for (const locale of SUPPORTED_LOCALES) {
      await prepareBuiltinWorkflowLocale(locale)
      current.mockReturnValue(locale)
      for (const seed of SYSTEM_WORKFLOW_SEEDS) {
        const row = { ...seed, id: 1, createdAt: 1, updatedAt: 2 }
        const raw = JSON.stringify(row)
        const name = workflowDisplayName(row)
        expect(name).toBe(resolveBuiltinWorkflow(row, locale).name)
        if (locale !== 'zh-CN') expect(name).not.toBe(seed.name)
        expect(workflowDisplayName({ ...row, scope: 'user' })).toBe(seed.name)
        expect(workflowDisplayName({ ...row, description: seed.description + '!' })).toBe(seed.name)
        expect(JSON.stringify(row)).toBe(raw)
      }
    }
  } finally {
    current.mockRestore()
  }
})
