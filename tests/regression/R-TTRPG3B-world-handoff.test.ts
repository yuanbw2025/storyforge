import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { parseProductProductionHandoffV1, worldProductionHandoffPathV1 } from '../../src/lib/product-production/handoff'

describe('TTRPG-3B · WorldRelease to TTRPG production handoff', () => {
  it('交接冻结产品类型、release ID 与 hash，拒绝字段注入和损坏 hash', () => {
    const valid = {
      schema: 'storyforge.product-production-handoff', version: 1,
      productType: 'ttrpg', worldReleaseId: 17, worldContentHash: 'a'.repeat(64),
    } as const
    expect(parseProductProductionHandoffV1(valid)).toEqual(valid)
    expect(() => parseProductProductionHandoffV1({ ...valid, worldContentHash: 'changed' })).toThrow('无效')
    expect(() => parseProductProductionHandoffV1({ ...valid, fallbackProduct: 'avg' })).toThrow('字段不精确')
  })

  it('世界引擎正式按钮只携带跑团身份与冻结 release 进入产品制作页', async () => {
    const source = (relative: string) => readFileSync(path.resolve(process.cwd(), relative), 'utf8')
    const releasePanel = source('src/components/world-engine/WorldNarrativeReleasePanel.tsx')
    const buttons = [
      ['ttrpg', '/source_a916de1edc5a3b1ca1bcfc20', '交给跑团', '/ttrpg/source'],
      ['text-adventure', '/source_70b5725e75c1cbe5778dbdae', '交给文字冒险', '/adventure/runtime'],
      ['text-open-world', '/source_40aa24f2d23e0218880f2aa6', '交给文字开放世界', '/openworld/runtime'],
    ] as const
    for (const [productType, key, , path] of buttons) {
      expect(releasePanel).toContain(`onClick={() => handoff('${productType}')} disabled={!selectedRelease?.id}><SfProjectMessage id="${key}"`)
      const handoff = { schema: 'storyforge.product-production-handoff', version: 1, productType,
        worldReleaseId: 17, worldContentHash: 'a'.repeat(64) } as const
      const url = new URL(worldProductionHandoffPathV1(handoff), 'http://localhost')
      expect(url.pathname).toBe(path)
      expect(parseProductProductionHandoffV1(JSON.parse(url.searchParams.get('worldHandoff')!))).toEqual(handoff)
    }
    for (const locale of SUPPORTED_LOCALES) {
      await prepareProjectCopyLocale(locale)
      const labels = buttons.map(([, key]) => projectCopyTranslator(locale).text(key, { p0: '' }).trim())
      expect(new Set(labels).size).toBe(buttons.length)
      if (locale === 'zh-CN') expect(labels).toEqual(buttons.map(([, , label]) => label))
      else for (const label of labels) expect(label).toMatch(/^[^\p{Script=Han}]+$/u)
    }
    expect(releasePanel).toContain('if (!selectedRelease?.id) return')
    expect(releasePanel).toContain('productType,')
    expect(releasePanel).toContain('worldReleaseId: selectedRelease.id')
    expect(releasePanel).toContain('worldContentHash: selectedRelease.contentHash')
    const currentPage = source('src/pages/TtrpgPage.tsx')
    expect(currentPage).toContain('parseProductProductionHandoffV1')
    expect(currentPage).toContain('worldContentHash')
    expect(currentPage).toContain('worldReleaseId')
    expect(source('src/pages/WorldEnginePage.tsx')).toContain('worldProductionHandoffPathV1(value)')
  }, 15_000)

  it('文字开放世界交接继续使用同一冻结 release ID 与 hash 契约', () => {
    const handoff = {
      schema: 'storyforge.product-production-handoff', version: 1,
      productType: 'text-open-world', worldReleaseId: 31, worldContentHash: 'b'.repeat(64),
    } as const
    expect(parseProductProductionHandoffV1(handoff)).toEqual(handoff)
    const url = new URL(worldProductionHandoffPathV1(handoff), 'http://localhost')
    expect(url.pathname).toBe('/openworld/runtime')
    expect(parseProductProductionHandoffV1(JSON.parse(url.searchParams.get('worldHandoff')!))).toEqual(handoff)
  })
})
