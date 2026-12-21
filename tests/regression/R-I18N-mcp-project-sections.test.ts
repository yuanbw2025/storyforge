import { expect, it, vi } from 'vitest'
import * as language from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { listMcpProjectSections, resolveMcpProjectSection } from '../../src/lib/storyforge-mcp/project-sections'
import type { WorkspaceOwnershipResolution } from '../../src/lib/workspace/ownership'

const products = ['long', 'short', 'screenplay', 'comic', 'motion-drama', 'avg', 'ttrpg', 'ai-town', 'character-interaction', 'world-engine']

it('uses native labels per invocation and keeps the same MCP ids and links in every product', async () => {
  const current = vi.spyOn(language, 'getLang')
  const routes = new Map<string, string[][]>()
  try {
    for (const locale of SUPPORTED_LOCALES) {
      await prepareProjectCopyLocale(locale)
      current.mockReturnValue(locale)
      for (const product of products) {
        const novel = ['short', 'long', 'world-engine'].includes(product)
        const owner = {
          scope: { projectId: 31, worldId: 32, workId: 33 },
          project: { workspacePurpose: product === 'world-engine' ? 'world-engine' : undefined, enableMultiWorld: true },
          work: { kind: novel ? 'novel' : product, novelProfile: novel ? (product === 'short' ? 'short' : 'long') : null },
        } as WorkspaceOwnershipResolution
        const { sections } = listMcpProjectSections(owner)
        const links = sections.map(({id, path}) => [id, path])
        expect(links.length, product).toBeGreaterThan(0)
        if (!routes.has(product)) routes.set(product, links)
        expect(links).toEqual(routes.get(product))
        expect(resolveMcpProjectSection(owner, sections[0].id)).toEqual(sections[0])
        for (const { id, label } of sections) {
          expect(label.trim(), product + '/' + id).not.toBe('')
          if (locale !== 'zh-CN') expect(label, product + '/' + id).not.toMatch(/\p{Script=Han}/u)
        }
      }
    }
  } finally {
    current.mockRestore()
  }
})
