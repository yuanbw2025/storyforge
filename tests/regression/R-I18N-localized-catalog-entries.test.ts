import { describe, expect, it } from 'vitest'
import { LOCALE_CATALOG } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { MASTER_WORKFLOWS, masterWorkflows } from '../../src/lib/agent/workflow-catalog'
import { antiAiDimensionLabels, extractHighFreqWords } from '../../src/lib/ai/adapters/anti-ai-adapter'
import { readabilityDimensionLabels } from '../../src/lib/ai/adapters/readability-adapter'
import { getProductPlatformCapabilityStatusV1 as status } from '../../src/lib/product-platform/capability-status'
import { STORY_STRUCTURES, storyStructures } from '../../src/lib/types/outline'

describe('catalog metadata in the requested locale', () => {
  for (const { code } of LOCALE_CATALOG) {
    it(`keeps domain IDs, policy, and author words intact in ${code}`, async () => {
      await prepareProjectCopyLocale(code)
      const copy = projectCopyTranslator(code)
      const outline = storyStructures(code)
      expect(Object.keys(outline)).toEqual(Object.keys(STORY_STRUCTURES))
      expect(outline['three-act'].label).toEqual(copy.text('/source_4f5ccb58e2ecee012a2b99db'))
      expect(outline['three-act'].blocks).toHaveLength(3)
      expect(outline.custom.blocks).toEqual([])
      const workflows = masterWorkflows(code)
      expect(workflows.map(w => w.id)).toEqual(MASTER_WORKFLOWS.map(w => w.id))
      expect(workflows[0].label).toEqual(copy.text('/source_1727920a50790531cd494b50'))
      const capability = status('commerce-payments', code)
      expect(capability).toStrictEqual({
        ...status('commerce-payments'),
        userLabel: copy.text('/source_71028f378b06e584c4a73972'),
        reason: copy.text('/source_48e01cc79db848f0b2dee656'),
      })
      expect(antiAiDimensionLabels(code).vocabulary).toBe(copy.text('/source_587cc1910402e43931915abf'))
      expect(readabilityDimensionLabels(code).pacing?.label).toBe(copy.text('/source_34735535a52e9adce7f9f91b'))
      expect(extractHighFreqWords('微微 微微 心中', 2, code)).toEqual([
        copy.text('/source_f1f0acec3e0e68502e323d34', { p0: '微微', p1: '2' }),
      ])
      expect(extractHighFreqWords('微微 微微 心中', 2)).toEqual(['微微(2次)'])
    })
  }
})
