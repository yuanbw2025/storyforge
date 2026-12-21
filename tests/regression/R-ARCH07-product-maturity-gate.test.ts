import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { describe, expect, it } from 'vitest'
import {
  PRODUCT_CATALOG_V1, PRODUCT_SURFACES_V1,
  productCatalogForLocaleV1, productSurfacesForLocaleV1, evaluateProductSurfaceV1,
  evaluateProductEntryV1,
} from '../../src/lib/product/product-catalog'

describe('ARCH-07 · 世界能力边界与产品成熟度入口', () => {
  it('产品身份唯一，世界引擎只拥有语义内容，上层产品自有运行态与媒资', () => {
    expect(new Set(PRODUCT_CATALOG_V1.map(item => item.id)).size).toBe(PRODUCT_CATALOG_V1.length)

    const world = PRODUCT_CATALOG_V1.find(item => item.id === 'world-engine')!
    expect(world).toMatchObject({
      family: 'world-engine',
      sourcePolicy: 'world-engine-content',
      requiresWorldReference: false,
      ownsRuntime: false,
      ownsMedia: false,
    })

    const upperProducts = PRODUCT_CATALOG_V1.filter(item => item.family === 'upper-product')
    expect(upperProducts.length).toBeGreaterThan(0)
    expect(upperProducts.every(item => item.ownsRuntime && item.ownsMedia)).toBe(true)

    const openWorld = PRODUCT_CATALOG_V1.find(item => item.id === 'upper.text-open-world')!
    expect(openWorld).toMatchObject({
      sourcePolicy: 'world-release-required',
      requiresWorldReference: true,
    })
    expect(upperProducts.filter(item => item.id !== openWorld.id).every(item => (
      item.sourcePolicy === 'world-release-required' && item.requiresWorldReference
    ))).toBe(true)

    const independentProducts = PRODUCT_CATALOG_V1.filter(item => item.family === 'independent-creation')
    expect(independentProducts.every(item => (
      item.sourcePolicy === 'independent-work' && !item.requiresWorldReference
    ))).toBe(true)
    expect(PRODUCT_CATALOG_V1.find(item => item.id === 'authoring.nodes')?.sourcePolicy).toBe('independent-work')
    expect(PRODUCT_CATALOG_V1.find(item => item.id === 'platform.marketplace')?.sourcePolicy).toBe('distribution-bundle')
  })

  it('生产环境只开放 released，预览和内部入口只在本地/测试可见', () => {
    for (const product of PRODUCT_CATALOG_V1) {
      const decision = evaluateProductEntryV1({
        productId: product.id,
        channel: 'production',
        experimentalOptIn: true,
      })
      expect(decision.visible, product.id).toBe(product.status === 'released')
      expect(decision.enterable, product.id).toBe(decision.visible)
    }

    for (const product of PRODUCT_CATALOG_V1.filter(item => item.status === 'preview' || item.status === 'internal')) {
      const decision = evaluateProductEntryV1({ productId: product.id, channel: 'local-development' })
      expect(decision.visible, product.id).toBe(true)
      expect(decision.badge, product.id).not.toBeNull()
    }
  })

  it('实验入口即使在本地也必须显式启用，不能因代码存在而自动升级为产品承诺', () => {
    for (const product of PRODUCT_CATALOG_V1.filter(item => item.status === 'experimental')) {
      const hidden = evaluateProductEntryV1({
        productId: product.id,
        channel: 'local-development',
        experimentalOptIn: false,
      })
      expect(hidden.visible, product.id).toBe(false)
      expect(hidden.blockers.length, product.id).toBeGreaterThan(0)

      const enabled = evaluateProductEntryV1({
        productId: product.id,
        channel: 'local-development',
        experimentalOptIn: true,
      })
      expect(enabled).toMatchObject({ visible: true, enterable: true, badge: '实验' })
    }
  })
})

it('localizes product descriptions without changing release policy, ownership or opt-in', async () => {
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const localized = productCatalogForLocaleV1(locale)
    expect(localized.map(entry => entry.id)).toEqual(PRODUCT_CATALOG_V1.map(entry => entry.id))
    for (const [i, item] of localized.entries()) {
      const base = PRODUCT_CATALOG_V1[i]
      expect({ ...item, label: base.label, maturityNote: base.maturityNote }).toEqual(base)
      expect(Object.isFrozen(item)).toBe(true)
      const decision = evaluateProductEntryV1({ productId: item.id, channel: 'production', locale })
      expect(decision.entry).toEqual(item)
      expect(decision.enterable).toBe(item.status === 'released')
      if (locale === 'zh-CN') expect(item).toEqual(base)
      else expect([item.label, item.maturityNote, decision.badge, ...decision.blockers].join('')).not.toMatch(/\p{Script=Han}/u)
    }
    const surfaces = productSurfacesForLocaleV1(locale)
    expect(surfaces).toHaveLength(PRODUCT_SURFACES_V1.length)
    for (const [i, surface] of surfaces.entries()) {
      const base = PRODUCT_SURFACES_V1[i]
      expect({ ...surface, label: base.label }).toEqual(base)
      const decision = evaluateProductSurfaceV1({ surfaceId: surface.id, channel: 'local-development', locale })
      expect(decision.surface).toEqual(surface)
      expect(decision.products.map(product => product.entry.id)).toEqual(surface.productIds)
      if (locale !== 'zh-CN') expect([surface.label, decision.badge, ...decision.blockers].join('')).not.toMatch(/\p{Script=Han}/u)
    }
  }
})
