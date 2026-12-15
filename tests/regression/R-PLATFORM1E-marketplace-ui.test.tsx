import { evaluateProductPlatformCapabilityV1, productPlatformCapabilityViewV1, type ProductPlatformCapabilityContextV1 } from '../../src/lib/product-platform/capability-status'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MarketplacePanel from '../../src/components/community/MarketplacePanel'
import { db } from '../../src/lib/db/schema'
import type { CommercialListingV1 } from '../../src/lib/commercial/authority'
import type { ProductDistributionBundleV1 } from '../../src/lib/product-platform/distribution-bundle'
import type { TextAdventureCommunityPackageV1 } from '../../src/lib/adventure/community-package'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

const RELEASE = 'a'.repeat(64)
const listing: CommercialListingV1 = {
  listingId: 'listing.market-ui', releaseHash: RELEASE, creatorId: 'user.creator',
  productType: 'avg', title: '市场短篇', summary: '严格客户端可发现的完整作品', contentWarnings: [],
  license: {
    licenseId: 'license.ui', licenseVersion: '1.0.0', allowOfflineExport: true,
    allowRemix: false, commercialReuse: false, requiresAttribution: false,
    termsUrl: 'https://storyforge.example/licenses/ui',
  },
  currency: 'CNY', amountMinor: 2_900, creatorShareBps: 8_000,
  status: 'published', rightsConfirmed: true, reviewedBy: 'user.publisher', reviewReasonCode: null, createdAt: 1, updatedAt: 1,
}

function textAdventureCandidate(bundle: ProductDistributionBundleV1): TextAdventureCommunityPackageV1 {
  return {
    schema: 'storyforge.text-adventure-community-package', version: 1,
    distributionBundle: bundle as never,
    dossier: {
      schema: 'storyforge.text-adventure-community-candidate-dossier', version: 1,
      status: 'eligible-for-community-submission', title: '潮钟群岛',
      releaseContentHash: RELEASE, releaseIdentityHash: 'c'.repeat(64), runtimePackageHash: 'd'.repeat(64),
      distributionBundleHash: 'b'.repeat(64), sourceWorldHash: 'e'.repeat(64), buildNumber: 1,
      metrics: {
        routeCount: 6, reachableEndingCount: 3, minimumRouteTextUnits: 12_000,
        maximumRouteTextUnits: 15_000, totalPlayableTextUnits: 26_000,
        estimatedMinimumRouteMinutes: 60, minimumRouteDialogueTurns: 30,
        minimumRouteNarrativeChoices: 12, minimumRouteStatefulDecisions: 6,
        authoredNpcCount: 5, talkActionCount: 8, mainQuestStageCount: 4,
        mainQuestObjectiveCount: 8, minimumMainProgressActions: 20,
      },
      systems: {
        regions: 2, areas: 8, locations: 16, scenes: 24, mainQuests: 1, sideQuests: 4,
        storylets: 8, items: 12, equipmentItems: 4, abilities: 8, resources: 6, mediaAssets: 9,
      },
      evidence: {
        buildManifestHash: 'f'.repeat(64), qualityReportHash: '1'.repeat(64),
        autoplayArtifactHash: '2'.repeat(64), gateReceiptHashes: ['3'.repeat(64)],
        mediaAuditHash: '4'.repeat(64), visualReviewHash: '5'.repeat(64),
        authorMainRouteEndingKey: 'ending.home', authorMainRouteChoiceCount: 12,
      },
      offlineFallback: 'text-only',
    },
    evidence: {} as never, candidatePackageHash: '6'.repeat(64),
  }
}

function client() {
  return {
    discover: vi.fn().mockResolvedValue([listing]),
    acquire: vi.fn().mockResolvedValue({
      order: {
        orderId: 'order.ui', listingId: listing.listingId, releaseHash: RELEASE,
        buyerId: 'user.buyer', creatorId: 'user.creator', currency: 'CNY', amountMinor: 2_900,
        creatorShareMinor: 2_320, platformShareMinor: 580, status: 'pending', providerReference: null,
        createdAt: 1, updatedAt: 1,
      },
      entitlement: null,
      checkout: {
        checkoutSessionId: 'checkout.ui', orderId: 'order.ui',
        checkoutUrl: 'https://pay.storyforge.example/checkout/ui', expiresAt: Date.now() + 60_000,
      },
    }),
    downloadRelease: vi.fn(),
    createListing: vi.fn().mockResolvedValue({ ...listing, status: 'draft', amountMinor: 0 }),
    registerRelease: vi.fn().mockResolvedValue({ releaseHash: RELEASE, bundleHash: 'b'.repeat(64), duplicate: false }),
    submitListing: vi.fn().mockResolvedValue({ ...listing, status: 'submitted', amountMinor: 0 }),
    myListings: vi.fn().mockResolvedValue([{ ...listing, status: 'submitted', amountMinor: 0 }]),
    reviewQueue: vi.fn().mockResolvedValue([{ ...listing, status: 'submitted', amountMinor: 0 }]),
    publishListing: vi.fn().mockResolvedValue(listing),
    requestListingChanges: vi.fn().mockResolvedValue({ ...listing, status: 'changes-requested', reviewReasonCode: 'catalog.fix' }),
    reviseListing: vi.fn().mockResolvedValue({ ...listing, status: 'draft', reviewReasonCode: null }),
    suspendListing: vi.fn().mockResolvedValue({ ...listing, status: 'suspended' }),
    withdrawListing: vi.fn().mockResolvedValue({ ...listing, status: 'withdrawn' }),
    reviewTextAdventureCandidate: vi.fn(),
  }
}

function button(host: ParentNode, label: string): HTMLButtonElement {
  const result = [...host.querySelectorAll('button')].find(item => item.textContent?.includes(label))
  if (!result) throw new Error(`找不到按钮:${label}`)
  return result
}

function setInput(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function setTextarea(input: HTMLTextAreaElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function labeledInput(host: ParentNode, label: string): HTMLInputElement {
  const wrapper = [...host.querySelectorAll('label')].find(item => item.textContent?.includes(label))
  const input = wrapper?.querySelector<HTMLInputElement>('input')
  if (!input) throw new Error(`找不到输入框:${label}`)
  return input
}

async function settle(): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, 0))
}

async function waitFor(assertion: () => void | Promise<void>): Promise<void> {
  const started = Date.now(); let last: unknown
  while (Date.now() - started < 5_000) {
    try { await act(async () => { await assertion() }); return }
    catch (cause) { last = cause; await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) }) }
  }
  throw last
}

describe('PLATFORM-1E · Marketplace product UI', () => {
  let host: HTMLDivElement
  let root: ReturnType<typeof createRoot>

  beforeEach(async () => {
    localStorage.clear()
    window.location.href = 'http://localhost:4178/storyforge/'
    localStorage.setItem('storyforge:experimental-products', 'enabled')
    await db.delete(); await db.open()
    host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  })
  afterEach(async () => { await act(async () => root.unmount()); host.remove(); await changeLanguage('zh-CN'); vi.unstubAllGlobals() })
  afterAll(() => db.close())

  it('keeps production availability fixed and displays localized platform notices without reconnecting', async () => {
    const context: ProductPlatformCapabilityContextV1 = {
      environment: 'production', experimentalProject: false, authorOptIn: false,
      onlineServiceConfigured: false, aiGmBetaGatePassed: false,
    }
    const original = evaluateProductPlatformCapabilityV1('release-catalog', context)
    const network = vi.fn(() => { throw Error('UNEXPECTED_NETWORK') })
    vi.stubGlobal('fetch', network)
    vi.stubEnv('MODE', 'production')
    vi.stubEnv('PROD', true)
    vi.stubEnv('DEV', false)
    try {
      await changeLanguage('en')
      await act(async () => root.render(createElement(MarketplacePanel, {})))
      const panel = host.querySelector('[data-testid="marketplace-rollout-blocked"]')!
      expect(panel.textContent).toContain('Environment production is not authorized')
      for (const locale of SUPPORTED_LOCALES) {
        await act(async () => { await changeLanguage(locale) })
        const copy = getProjectCopy()
        expect(host.querySelector('[data-testid="marketplace-rollout-blocked"]')).toBe(panel)
        expect(panel.textContent).toContain(copy.text('/source_5f309e92115a939028c334b2'))
        expect(panel.textContent).toContain(copy.text('/source_c077a43a31878b6a3f4d851d'))
        expect(panel.textContent).not.toContain(copy.text('/source_6f2a470a9171430200af45dc'))
        if (locale !== 'zh-CN') expect(panel.textContent).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
        for (const id of ['release-catalog', 'online-authoritative-room', 'product-production-v3', 'ttrpg-ai-gm', 'commerce-payments'] as const) {
          const view = productPlatformCapabilityViewV1(locale, id, context)
          expect(view.enabled).toBe(evaluateProductPlatformCapabilityV1(id, context).enabled)
          expect(view.hasNotice).toBe(true)
          if (locale !== 'zh-CN') expect(view.notice).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
        }
        const local = productPlatformCapabilityViewV1(locale, 'release-catalog', { ...context, environment: 'development' })
        expect(local).toMatchObject({ enabled: false, hasNotice: false, notice: '' })
      }
      expect(evaluateProductPlatformCapabilityV1('release-catalog', context)).toEqual(original)
      expect(network).not.toHaveBeenCalled()
    } finally { vi.unstubAllEnvs() }
  }, 25_000)

  it('keeps a rejected English download and original catalog/input while its project warning switches display languages', async () => {
    history.replaceState(null, '', '/?i18nPreview=1')
    await changeLanguage('en')
    const network = vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }); vi.stubGlobal('fetch', network)
    const fake = client(), importBundle = vi.fn(), original = JSON.stringify(listing)
    fake.downloadRelease.mockRejectedValue(Object.assign(new Error('original server diagnostic'), { code: 'entitlement_required' }))
    await act(async () => { root.render(createElement(MarketplacePanel, { client: fake as never, scope: { projectId: 1, worldId: 2, workId: 3 }, importBundle })); await settle() })
    const input = host.querySelector<HTMLInputElement>('input[type="password"]')!
    await act(async () => setInput(input, 'token-ui-example-only'))
    const refresh = [...host.querySelectorAll('button')].find(node => node.textContent?.includes(getProjectCopy().text('/source_6e57afd2070814d2db6d10ce', { p0: '' }).trim()))
    const downloadText = getProjectCopy().text('/source_a8badd531a755b56569b18b7', { p0: '' }).trim()
    expect(refresh).toBeDefined()
    await act(async () => { refresh!.click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain(listing.title))
    const download = [...host.querySelectorAll('button')].find(node => node.textContent?.includes(downloadText))!
    await act(async () => { download.click(); await settle() })
    await waitFor(() => expect(fake.downloadRelease).toHaveBeenCalledOnce())
    const reads = fake.discover.mock.calls.length, originalInput = input.value
    for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(host.textContent).toContain(getProjectCopy().text('/source_0aff434889c36772d244edd4'))
      expect(host.textContent).toContain(listing.title); expect(input.isConnected).toBe(true); expect(input.value).toBe(originalInput)
    }
    expect(fake.downloadRelease).toHaveBeenCalledOnce(); expect(fake.acquire).not.toHaveBeenCalled(); expect(importBundle).not.toHaveBeenCalled(); expect(fake.discover).toHaveBeenCalledTimes(reads)
    expect(JSON.stringify(listing)).toBe(original); expect(network).not.toHaveBeenCalled()
  })

  it('发现付费发行物、以内存凭据建单，并只把 HTTPS 结账链接交给显式用户点击', async () => {
    const fake = client()
    await act(async () => { root.render(createElement(MarketplacePanel, { client: fake as never })); await settle() })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-buyer-12345678901'))
    await act(async () => { button(host, '刷新').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('市场短篇'))
    await act(async () => { button(host, '创建支付订单').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('前往支付'))
    const payment = [...host.querySelectorAll('a')].find(item => item.textContent?.includes('前往支付'))!
    expect(payment.href).toBe('https://pay.storyforge.example/checkout/ui')
    expect(payment.rel).toBe('noopener noreferrer')
    expect(fake.acquire).toHaveBeenCalledWith(expect.objectContaining({
      accessToken: 'token-buyer-12345678901', listingId: listing.listingId,
      requestId: expect.stringMatching(/^acquire\./),
    }))
    expect(JSON.stringify(localStorage)).not.toContain('token-buyer')
  })

  it('分页市场允许跳过空证明页加载更多，筛选变化立即废弃旧 cursor', async () => {
    const fake = client() as ReturnType<typeof client> & {
      discoverPage: ReturnType<typeof vi.fn>
    }
    fake.discoverPage = vi.fn()
      .mockResolvedValueOnce({ items: [], nextCursor: 'cursor.page-1' })
      .mockResolvedValueOnce({ items: [listing], nextCursor: null })
      .mockResolvedValueOnce({ items: [], nextCursor: null })
    await act(async () => {
      root.render(createElement(MarketplacePanel, { client: fake as never }))
      await settle()
    })
    await act(async () => { button(host, '刷新').click(); await settle() })
    await waitFor(() => expect(button(host, '加载更多')).toBeTruthy())
    expect(host.textContent).not.toContain('市场短篇')
    await act(async () => { button(host, '加载更多').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('市场短篇'))
    expect(fake.discoverPage).toHaveBeenNthCalledWith(2, {
      productType: undefined, query: '', cursor: 'cursor.page-1',
    })

    const search = host.querySelector<HTMLInputElement>('input[placeholder="搜索战役或文字游戏"]')!
    await act(async () => setInput(search, '新筛选'))
    expect(host.textContent).not.toContain('市场短篇')
    expect([...host.querySelectorAll('button')].some(item => item.textContent?.includes('加载更多'))).toBe(false)
    await act(async () => { button(host, '刷新').click(); await settle() })
    await waitFor(() => expect(fake.discoverPage).toHaveBeenCalledTimes(3))
    expect(fake.discoverPage).toHaveBeenLastCalledWith({
      productType: undefined, query: '新筛选', cursor: undefined,
    })
  })

  it('创作者对本地正式 Release 依次执行冻结、建目录、上传和提交审核', async () => {
    await db.productReleases.add({
      projectId: 1, worldId: 1, workId: 1, worldReleaseId: 1,
      productionKey: 'market-ui-local', productType: 'avg', version: 1, label: '本地短篇 v1',
      manifestJson: JSON.stringify({
        productType: 'avg', runtimePackage: { productType: 'avg', definition: { title: '本地短篇' } },
      }),
      contentHash: RELEASE, createdAt: 1,
    })
    const fake = client()
    const bundle = {
      productRelease: { contentHash: RELEASE }, bundleHash: 'b'.repeat(64),
    } as unknown as ProductDistributionBundleV1
    const exportBundle = vi.fn().mockResolvedValue(bundle)
    await act(async () => {
      root.render(createElement(MarketplacePanel, {
        client: fake as never, scope: { projectId: 1, worldId: 1, workId: 1 }, exportBundle,
      }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-creator-123456789'))
    await act(async () => { button(host, '创作者提交').click(); await settle() })
    await waitFor(() => expect([...host.querySelectorAll('input')].some(input => input.value === '本地短篇')).toBe(true))
    await act(async () => { button(host, '冻结、上传并提交审核').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('完整发行物已提交审核'))
    expect(exportBundle).toHaveBeenCalledWith({
      scope: { projectId: 1, worldId: 1, workId: 1 }, productReleaseId: expect.any(Number),
    })
    expect(fake.createListing).toHaveBeenCalledWith(expect.objectContaining({ releaseHash: RELEASE }))
    expect(fake.registerRelease).toHaveBeenCalledWith(expect.objectContaining({ bundle }))
    expect(fake.submitListing).toHaveBeenCalledWith(expect.objectContaining({ listingId: listing.listingId }))
    expect(host.textContent).toContain('submitted')
  })

  it('文字冒险必须先通过专属候选档案复验，才允许上传通用发行内层', async () => {
    await db.productReleases.add({
      projectId: 1, worldId: 1, workId: 1, worldReleaseId: 1,
      productionKey: 'market-ui-adventure', productType: 'text-adventure', version: 1,
      label: '潮钟群岛 v1', manifestJson: JSON.stringify({
        productType: 'text-adventure',
        runtimePackage: { productType: 'text-adventure', definition: { title: '潮钟群岛' } },
      }), contentHash: RELEASE, createdAt: 2,
    })
    const fake = client()
    const bundle = {
      productRelease: { contentHash: RELEASE }, bundleHash: 'b'.repeat(64),
    } as unknown as ProductDistributionBundleV1
    const exportTextAdventureCandidate = vi.fn().mockResolvedValue(textAdventureCandidate(bundle))
    await act(async () => {
      root.render(createElement(MarketplacePanel, {
        client: fake as never, scope: { projectId: 1, worldId: 1, workId: 1 },
        exportTextAdventureCandidate,
      }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-creator-123456789'))
    await act(async () => { button(host, '创作者提交').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('文字冒险需先完成本地候选复验'))
    expect(button(host, '冻结、上传并提交审核').disabled).toBe(true)
    await act(async () => { button(host, '复验社区候选资格').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('文字冒险社区候选资格已通过'))
    expect(host.textContent).toContain('60.0 分钟')
    expect(button(host, '冻结、上传并提交审核').disabled).toBe(false)
    await act(async () => { button(host, '冻结、上传并提交审核').click(); await settle() })
    await waitFor(() => expect(fake.submitListing).toHaveBeenCalledOnce())
    expect(exportTextAdventureCandidate).toHaveBeenCalledTimes(2)
    expect(fake.registerRelease).toHaveBeenCalledWith(expect.objectContaining({
      bundle,
      listingId: listing.listingId,
      textAdventureCandidate: expect.objectContaining({
        schema: 'storyforge.text-adventure-community-submission', version: 1,
        candidateHash: '6'.repeat(64),
        dossier: expect.objectContaining({ releaseContentHash: RELEASE }),
      }),
    }))
    expect(fake.createListing.mock.invocationCallOrder[0])
      .toBeLessThan(fake.registerRelease.mock.invocationCallOrder[0])
    expect(fake.registerRelease.mock.invocationCallOrder[0])
      .toBeLessThan(fake.submitListing.mock.invocationCallOrder[0])
  })

  it('有权限的发行审核员读取 submitted 队列并显式批准发布', async () => {
    const fake = client()
    await act(async () => {
      root.render(createElement(MarketplacePanel, { client: fake as never }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-catalog-reviewer-123'))
    await act(async () => { button(host, '发行审核').click(); await settle() })
    await act(async () => { button(host, '加载待审').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('市场短篇'))
    await act(async () => { button(host, '审核发布').click(); await settle() })
    await waitFor(() => expect(fake.publishListing).toHaveBeenCalledWith(expect.objectContaining({
      accessToken: 'token-catalog-reviewer-123', listingId: listing.listingId,
      requestId: expect.stringMatching(/^approve:listing\.market-ui\./),
    })))
    expect(host.textContent).toContain('已审核发布')
  })

  it('文字冒险审核员必须读取同一 Release 的服务端候选证据后才能发布', async () => {
    const textListing = {
      ...listing, productType: 'text-adventure' as const, status: 'submitted' as const,
      title: '潮钟群岛', amountMinor: 0,
    }
    const fake = client()
    const bundle = {
      productRelease: { contentHash: RELEASE }, bundleHash: 'b'.repeat(64),
    } as unknown as ProductDistributionBundleV1
    const dossier = textAdventureCandidate(bundle).dossier
    fake.reviewQueue.mockResolvedValue([textListing])
    fake.reviewTextAdventureCandidate.mockResolvedValue({
      schema: 'storyforge.commercial-text-adventure-review-projection', version: 1,
      status: 'pending-review', listingId: textListing.listingId,
      releaseHash: textListing.releaseHash, bundleHash: 'b'.repeat(64),
      candidateHash: '6'.repeat(64), recordHash: '7'.repeat(64), verifiedAt: 2,
      dossier, evidenceSummary: dossier.evidence,
    })
    fake.publishListing.mockResolvedValue({ ...textListing, status: 'published' })
    await act(async () => {
      root.render(createElement(MarketplacePanel, { client: fake as never }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-catalog-reviewer-123'))
    await act(async () => { button(host, '发行审核').click(); await settle() })
    await act(async () => { button(host, '加载待审').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('潮钟群岛'))
    expect(button(host, '审核发布').disabled).toBe(true)
    await act(async () => { button(host, '查看候选证据').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('服务端候选证据已复验'))
    expect(host.textContent).toContain(`候选 ${'6'.repeat(64)} · 记录 ${'7'.repeat(64)}`)
    expect(button(host, '审核发布').disabled).toBe(false)
    await act(async () => { button(host, '审核发布').click(); await settle() })
    await waitFor(() => expect(fake.publishListing).toHaveBeenCalledOnce())
  })

  it('市场详情公开展示聚合分数，并只通过社区服务提交已验证权益评价', async () => {
    const fake = client()
    let published = false
    const review = {
      reviewId: `review.release.user.buyer.${RELEASE}`, authorId: 'user.buyer', subjectType: 'release' as const,
      releaseHash: RELEASE, postId: null, rating: 5 as const, title: '规则清楚', body: '索引和回放都很完整。',
      tags: ['规则清楚'], containsSpoilers: false, verification: 'entitlement' as const,
      status: 'published' as const, creatorResponse: null, responseBy: null, responseAt: null, createdAt: 1, updatedAt: 1,
    }
    const community = {
      listReviews: vi.fn(async () => ({
        reviews: published ? [review] : [],
        aggregate: {
          subjectType: 'release' as const, releaseHash: RELEASE, postId: null,
          count: published ? 1 : 0, average: published ? 5 : null,
          histogram: { '1': 0, '2': 0, '3': 0, '4': 0, '5': published ? 1 : 0 },
          tagCounts: published ? [{ tag: '规则清楚', count: 1 }] : [],
        },
      })),
      reviewCapabilities: vi.fn(async () => ({ ownReviewId: published ? review.reviewId : null, respondableReviewIds: [] })),
      upsertReview: vi.fn(async () => { published = true; return review }),
      withdrawReview: vi.fn(), respondToReview: vi.fn(),
    }
    await act(async () => {
      root.render(createElement(MarketplacePanel, { client: fake as never, communityClient: community as never }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-buyer-review-123456'))
    await act(async () => { button(host, '刷新').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('市场短篇'))
    await act(async () => { button(host, '评价与评分').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('暂无已验证评价'))
    await act(async () => {
      setInput(host.querySelector<HTMLInputElement>('[aria-label="评价标题"]')!, '规则清楚')
      setTextarea(host.querySelector<HTMLTextAreaElement>('[aria-label="评价正文"]')!, '索引和回放都很完整。')
    })
    await act(async () => { button(host, '发布已验证评价').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('已发布已验证权益评价'))
    expect(community.upsertReview).toHaveBeenCalledWith(expect.objectContaining({
      accessToken: 'token-buyer-review-123456', subjectType: 'release', releaseHash: RELEASE,
      rating: 5, title: '规则清楚', body: '索引和回放都很完整。',
    }))
    expect(host.textContent).toContain('已验证权益')
    expect(host.textContent).toContain('5.00')
  })

  it('收藏、订阅与关注关系由账号社区服务保存并即时投影', async () => {
    const fake = client()
    const community = {
      mySocialEdges: vi.fn().mockResolvedValue([]),
      setSocialEdge: vi.fn(async input => ({
        edgeId: `edge.${input.kind}.user.buyer.${input.targetId}`, kind: input.kind,
        actorId: 'user.buyer', targetId: input.targetId, active: input.active, createdAt: 1, updatedAt: 1,
      })),
    }
    await act(async () => {
      root.render(createElement(MarketplacePanel, { client: fake as never, communityClient: community as never }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-social-buyer-12345'))
    await act(async () => { button(host, '刷新').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('市场短篇'))
    await act(async () => { button(host, '收藏').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('已收藏'))
    expect(community.setSocialEdge).toHaveBeenCalledWith(expect.objectContaining({
      accessToken: 'token-social-buyer-12345', kind: 'favorite-listing', targetId: listing.listingId, active: true,
    }))
    await act(async () => { button(host, '已收藏').click(); await settle() })
    await waitFor(() => expect(button(host, '收藏')).toBeTruthy())
    await act(async () => { button(host, '收藏').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('已收藏'))
    const favorites = community.setSocialEdge.mock.calls.map(([input]) => input)
    expect(favorites.map(input => input.active)).toEqual([true, false, true])
    expect(new Set(favorites.map(input => input.requestId)).size).toBe(3)
    await act(async () => { button(host, '订阅更新').click(); await settle() })
    await waitFor(() => expect(button(host, '已订阅更新').getAttribute('aria-pressed')).toBe('true'))
    await act(async () => { button(host, '关注创作者').click(); await settle() })
    expect(community.setSocialEdge).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'follow-creator', targetId: listing.creatorId, active: true,
    }))
  })


  function deferred<T>() {
    let resolve!: (value: T) => void
    let reject!: (reason: Error) => void
    const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail })
    return { promise, resolve, reject }
  }

  function syntheticSocialService() {
    type Input = Parameters<import('../../src/lib/community/http-client').CommunityHttpClientV1['setSocialEdge']>[0]
    const edges = new Map<string, import('../../src/lib/community/authority').CommunitySocialEdgeV1>()
    const save = (input: Input) => {
      const edgeId = [input.accessToken, input.kind, input.targetId].join('/')
      const edge = { edgeId, actorId: input.accessToken, kind: input.kind, targetId: input.targetId, active: input.active, createdAt: 1, updatedAt: 2 }
      if (edge.active) edges.set(edgeId, edge)
      else edges.delete(edgeId)
      return edge
    }
    return {
      save,
      mySocialEdges: vi.fn(async (token: string) => [...edges.values()].filter(edge => edge.actorId === token)),
      setSocialEdge: vi.fn(async (input: Input) => save(input)),
    }
  }

  const accountA = 'synthetic-account-a'
  const accountB = 'synthetic-account-b'
  const credential = (token: string) => act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, token))
  const clickSocial = (label: string) => act(async () => { button(host, label).click(); await settle() })
  const expectFavorite = (label: string) => waitFor(() => expect(button(host, '收藏').textContent).toBe(label))
  async function openSocial(community: ReturnType<typeof syntheticSocialService>, fake = client()) {
    await act(async () => { root.render(createElement(MarketplacePanel, { client: fake as never, communityClient: community as never })); await settle() })
    await credential(accountA)
    await clickSocial('刷新')
    await expectFavorite('收藏')
    return fake
  }

  it('切换 A→B→A 只显示当前账号关系，未知关系只读取，按钮按已读状态写入', async () => {
    const service = syntheticSocialService()
    await openSocial(service)
    await clickSocial('收藏')
    await expectFavorite('已收藏')
    await credential(accountB)
    await expectFavorite('读取收藏状态')
    await clickSocial('读取收藏状态')
    await expectFavorite('收藏')
    expect(service.setSocialEdge).toHaveBeenCalledTimes(1)
    await clickSocial('收藏')
    await expectFavorite('已收藏')
    await credential(accountA)
    await clickSocial('读取收藏状态')
    await expectFavorite('已收藏')
    await clickSocial('已收藏')
    await expectFavorite('收藏')
    expect(service.setSocialEdge.mock.calls.map(([op]) => [op.accessToken, op.active])).toEqual([
      [accountA, true], [accountB, true], [accountA, false],
    ])
  })

  it('切回相同账号或更换服务后拒收旧关系列表与晚到操作', async () => {
    const first = syntheticSocialService()
    const fake = await openSocial(first)
    const previousRead = deferred<Awaited<ReturnType<typeof first.mySocialEdges>>>()
    first.mySocialEdges.mockImplementationOnce(() => previousRead.promise)
    await clickSocial('刷新')
    await credential(accountB)
    await credential(accountA)
    await clickSocial('读取收藏状态')
    await expectFavorite('收藏')
    await clickSocial('收藏')
    await expectFavorite('已收藏')
    await act(async () => { previousRead.resolve([]); await settle() })
    await expectFavorite('已收藏')

    const previousWrite = deferred<Awaited<ReturnType<typeof first.setSocialEdge>>>()
    first.setSocialEdge.mockImplementationOnce(() => previousWrite.promise)
    await clickSocial('已收藏')
    const second = syntheticSocialService()
    await act(async () => { root.render(createElement(MarketplacePanel, { client: fake as never, communityClient: second as never })); await settle() })
    await clickSocial('读取收藏状态')
    await expectFavorite('收藏')
    await clickSocial('收藏')
    await expectFavorite('已收藏')
    await act(async () => { previousWrite.resolve(first.save(first.setSocialEdge.mock.calls[1][0])); await settle() })
    await expectFavorite('已收藏')
    expect(second.setSocialEdge.mock.calls.map(([op]) => [op.accessToken, op.active])).toEqual([[accountA, true]])
  })

  it('跨账号保留未知结果的原 UUID，已确认反向操作后不重放旧收藏', async () => {
    const service = syntheticSocialService()
    await openSocial(service)
    const firstWrite = deferred<Awaited<ReturnType<typeof service.setSocialEdge>>>()
    service.setSocialEdge.mockImplementationOnce(() => firstWrite.promise)
    await clickSocial('收藏')
    await waitFor(() => expect(service.setSocialEdge).toHaveBeenCalledTimes(1))
    const id = service.setSocialEdge.mock.calls[0][0].requestId
    await credential(accountB)
    await clickSocial('读取收藏状态')
    await clickSocial('收藏')
    await expectFavorite('已收藏')
    await act(async () => { firstWrite.reject(new Error('先前账号的请求失败')); await settle() })
    expect(host.textContent).not.toContain('先前账号的请求失败')
    await credential(accountA)
    await clickSocial('读取收藏状态')
    service.setSocialEdge.mockImplementationOnce(async input => { service.save(input); throw new Error('回复未送达') })
    await clickSocial('收藏')
    await waitFor(() => expect(host.textContent).toContain('回复未送达'))
    expect(service.setSocialEdge.mock.calls[2][0].requestId).toBe(id)
    await clickSocial('刷新')
    await expectFavorite('已收藏')
    await clickSocial('已收藏')
    await expectFavorite('收藏')
    await clickSocial('收藏')
    await expectFavorite('已收藏')
    expect(service.setSocialEdge.mock.calls.map(([op]) => op.active)).toEqual([true, true, true, false, true])
    expect(service.setSocialEdge.mock.calls[4][0].requestId).not.toBe(id)
  })

  it('安全中心提交举报并允许处罚主体发起独立申诉', async () => {
    const fake = client()
    const reportId = 'report.ui-safety'
    const reporterView = {
      reportId, relation: 'reporter' as const, subjectType: 'lfg' as const, subjectId: 'lfg.unsafe',
      category: 'harassment' as const, details: '事实说明', status: 'open' as const,
      action: null, reasonCode: null, createdAt: 1, updatedAt: 1,
    }
    const subjectView = {
      ...reporterView, relation: 'subject' as const, subjectType: 'profile' as const,
      subjectId: 'user.subject', details: null, status: 'actioned' as const,
      action: 'suspend' as const, reasonCode: 'safety.harassment',
    }
    const community = {
      createReport: vi.fn().mockResolvedValue(reporterView),
      myReports: vi.fn().mockResolvedValue([reporterView]), myAppeals: vi.fn().mockResolvedValue([]),
      createAppeal: vi.fn().mockResolvedValue({
        appealId: 'appeal.ui', reportId, appellantId: 'user.subject', statement: '请求复核',
        status: 'open', reviewedBy: null, createdAt: 2, updatedAt: 2,
      }),
    }
    await act(async () => {
      root.render(createElement(MarketplacePanel, { client: fake as never, communityClient: community as never }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-safety-subject-12345'))
    await act(async () => { button(host, '安全与申诉').click(); await settle() })
    await act(async () => {
      setInput(host.querySelector<HTMLInputElement>('[aria-label="举报对象 ID"]')!, 'lfg.unsafe')
      const details = [...host.querySelectorAll('label')].find(label => label.textContent?.includes('事实说明'))?.querySelector('textarea')
      setTextarea(details!, '事实说明')
    })
    await act(async () => { button(host, '提交举报').click(); await settle() })
    await waitFor(() => expect(community.createReport).toHaveBeenCalledWith(expect.objectContaining({
      accessToken: 'token-safety-subject-12345', subjectId: 'lfg.unsafe', details: '事实说明',
    })))
    community.myReports.mockResolvedValue([subjectView])
    await act(async () => { button(host, '刷新').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('对此处罚申诉'))
    await act(async () => { button(host, '对此处罚申诉').click(); await settle() })
    await act(async () => setTextarea(host.querySelector<HTMLTextAreaElement>('[aria-label="申诉陈述"]')!, '请求复核'))
    await act(async () => { button(host, '提交独立复核').click(); await settle() })
    await waitFor(() => expect(community.createAppeal).toHaveBeenCalledWith(expect.objectContaining({
      accessToken: 'token-safety-subject-12345', reportId, statement: '请求复核',
    })))
  })

  it('组团中心先建立社区资料，再公开发现并提交私密申请', async () => {
    const fake = client()
    const startsAt = Date.now() + 3_600_000
    const community = {
      upsertProfile: vi.fn().mockResolvedValue({
        userId: 'user.player', handle: 'player', displayName: '玩家', bio: '', locale: 'zh-CN',
        timeZone: 'Asia/Shanghai', ageBand: 'adult', status: 'active', createdAt: 1, updatedAt: 1,
      }),
      discoverLfg: vi.fn().mockResolvedValue([{
        post: {
          postId: 'lfg.ui', creatorId: 'user.host', releaseHash: RELEASE, title: '雾港周末团',
          summary: '使用 X-card', locale: 'zh-CN', timeZone: 'Asia/Shanghai', startsAt,
          durationMinutes: 180, playerCapacity: 4, waitlistCapacity: 2, audience: 'all-ages',
          safetyTags: ['X-card'], status: 'open', createdAt: 1, updatedAt: 1,
        },
        accepted: 0, waitlisted: 0, availableSeats: 4,
      }]),
      myApplications: vi.fn().mockResolvedValue([]),
      myParticipation: vi.fn().mockResolvedValue([]),
      applyToLfg: vi.fn().mockResolvedValue({
        applicationId: 'application.ui', postId: 'lfg.ui', userId: 'user.player',
        characterPreference: '', note: '', status: 'pending', createdAt: 1, updatedAt: 1,
      }),
      createLfg: vi.fn(), applicationsForPost: vi.fn(), decideApplication: vi.fn(), closeLfg: vi.fn(),
      attendanceForPost: vi.fn(), markAttendance: vi.fn(), promoteWaitlist: vi.fn(),
      bindRoomHandoffs: vi.fn(), claimRoomHandoff: vi.fn(), listReviews: vi.fn(), upsertReview: vi.fn(),
      withdrawReview: vi.fn(), respondToReview: vi.fn(),
    }
    await act(async () => {
      root.render(createElement(MarketplacePanel, {
        client: fake as never, communityClient: community as never,
      }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-community-player-123'))
    await act(async () => { button(host, '组团中心').click(); await settle() })
    await act(async () => {
      setInput(labeledInput(host, '公开 handle'), 'player')
      setInput(labeledInput(host, '显示名称'), '玩家')
    })
    await act(async () => { button(host, '保存社区资料').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('已连接 @player'))
    await act(async () => { button(host, '刷新招募').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('雾港周末团'))
    await act(async () => { button(host, '申请加入').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('等待主持人处理'))
    expect(community.applyToLfg).toHaveBeenCalledWith(expect.objectContaining({
      accessToken: 'token-community-player-123', postId: 'lfg.ui',
      requestId: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i),
    }))
  })

  it('已接受申请领取自己的密钥交接，并把账号凭据以内存载荷交给跑团入口', async () => {
    const fake = client()
    const application = {
      applicationId: 'application.accepted', postId: 'lfg.accepted', userId: 'user.player',
      characterPreference: '调查员', note: '', status: 'accepted' as const, createdAt: 1, updatedAt: 2,
    }
    const community = {
      upsertProfile: vi.fn(), discoverLfg: vi.fn().mockResolvedValue([]),
      myApplications: vi.fn().mockResolvedValue([application]), applyToLfg: vi.fn(), createLfg: vi.fn(),
      myParticipation: vi.fn().mockResolvedValue([]),
      applicationsForPost: vi.fn(), decideApplication: vi.fn(), closeLfg: vi.fn(), bindRoomHandoffs: vi.fn(),
      attendanceForPost: vi.fn(), markAttendance: vi.fn(), promoteWaitlist: vi.fn(),
      listReviews: vi.fn(), upsertReview: vi.fn(), withdrawReview: vi.fn(), respondToReview: vi.fn(),
      claimRoomHandoff: vi.fn().mockResolvedValue({
        applicationId: application.applicationId, roomId: 'room.accepted', releaseHash: RELEASE,
        actorKey: 'investigator.chen', inviteId: 'invite.accepted', inviteToken: 'secret.invite',
        displayName: '玩家', expiresAt: Date.now() + 60_000,
      }),
    }
    const onRoomHandoff = vi.fn().mockResolvedValue(undefined)
    await act(async () => {
      root.render(createElement(MarketplacePanel, {
        client: fake as never, communityClient: community as never, onRoomHandoff,
      }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-community-player-accepted'))
    await act(async () => { button(host, '组团中心').click(); await settle() })
    await act(async () => { button(host, '刷新招募').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('进入在线房间'))
    await act(async () => { button(host, '进入在线房间').click(); await settle() })
    await waitFor(() => expect(onRoomHandoff).toHaveBeenCalledTimes(1))
    expect(community.claimRoomHandoff).toHaveBeenCalledWith({
      accessToken: 'token-community-player-accepted', applicationId: application.applicationId,
    })
    expect(onRoomHandoff).toHaveBeenCalledWith(expect.objectContaining({
      roomId: 'room.accepted', releaseHash: RELEASE, actorKey: 'investigator.chen',
      inviteToken: 'secret.invite', memberAccessToken: 'token-community-player-accepted',
    }))
    expect(JSON.stringify(localStorage)).not.toContain('secret.invite')
  })

  it('已确认出席的历史场次显示实际参团评价入口', async () => {
    const fake = client()
    const closedPost = {
      postId: 'lfg.closed', creatorId: 'user.host', releaseHash: RELEASE, title: '已完成周末团', summary: '完成',
      locale: 'zh-CN', timeZone: 'Asia/Shanghai', startsAt: Date.now() - 3_600_000, durationMinutes: 180,
      playerCapacity: 4, waitlistCapacity: 2, audience: 'all-ages' as const, safetyTags: ['X-card'],
      status: 'closed' as const, createdAt: 1, updatedAt: 2,
    }
    const application = {
      applicationId: 'application.closed', postId: closedPost.postId, userId: 'user.player',
      characterPreference: '调查员', note: '', status: 'accepted' as const, createdAt: 1, updatedAt: 2,
    }
    const attendance = {
      attendanceId: 'attendance.application.closed', postId: closedPost.postId,
      applicationId: application.applicationId, userId: application.userId, status: 'confirmed' as const,
      replacementApplicationId: null, markedBy: 'user.host', createdAt: 1, updatedAt: 2,
    }
    const community = {
      discoverLfg: vi.fn().mockResolvedValue([]), myApplications: vi.fn().mockResolvedValue([application]),
      myParticipation: vi.fn().mockResolvedValue([{ post: closedPost, application, attendance }]),
      listReviews: vi.fn().mockResolvedValue({
        reviews: [], aggregate: { subjectType: 'actual-play', releaseHash: RELEASE, postId: closedPost.postId, count: 0, average: null, histogram: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 }, tagCounts: [] },
      }),
      reviewCapabilities: vi.fn().mockResolvedValue({ ownReviewId: null, respondableReviewIds: [] }),
      upsertReview: vi.fn(), withdrawReview: vi.fn(), respondToReview: vi.fn(), upsertProfile: vi.fn(),
      applyToLfg: vi.fn(), createLfg: vi.fn(), applicationsForPost: vi.fn(), decideApplication: vi.fn(), closeLfg: vi.fn(),
      attendanceForPost: vi.fn(), markAttendance: vi.fn(), promoteWaitlist: vi.fn(), bindRoomHandoffs: vi.fn(), claimRoomHandoff: vi.fn(),
    }
    await act(async () => {
      root.render(createElement(MarketplacePanel, { client: fake as never, communityClient: community as never }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-attended-player-123'))
    await act(async () => { button(host, '组团中心').click(); await settle() })
    await act(async () => { button(host, '刷新招募').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('评价实际场次'))
    await act(async () => { button(host, '评价实际场次').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('实际参团评价 · 已完成周末团'))
    expect(host.textContent).toContain('仅该场次已确认出席的正式成员可评价')
  })

  it('主持人只为已接受申请填写唯一角色后分配权威房间', async () => {
    const fake = client()
    const startsAt = Date.now() + 3_600_000
    const post = {
      postId: 'lfg.host', creatorId: 'user.host', releaseHash: RELEASE, title: '主持人周末团',
      summary: '安全开团', locale: 'zh-CN', timeZone: 'Asia/Shanghai', startsAt,
      durationMinutes: 180, playerCapacity: 4, waitlistCapacity: 2, audience: 'all-ages' as const,
      safetyTags: ['X-card'], status: 'open' as const, createdAt: 1, updatedAt: 1,
    }
    const accepted = {
      applicationId: 'application.host-ui', postId: post.postId, userId: 'user.player',
      characterPreference: '记者', note: '偏调查', status: 'accepted' as const, createdAt: 1, updatedAt: 2,
    }
    const profileReply = deferred<void>()
    const community = {
      upsertProfile: vi.fn(async () => {
        await profileReply.promise
        return {
          userId: 'user.host', handle: 'host', displayName: '主持人', bio: '', locale: 'zh-CN',
          timeZone: 'Asia/Shanghai', ageBand: 'adult', status: 'active', createdAt: 1, updatedAt: 1,
        }
      }),
      discoverLfg: vi.fn().mockResolvedValue([{ post, accepted: 1, waitlisted: 0, availableSeats: 3 }]),
      myApplications: vi.fn().mockResolvedValue([]), applyToLfg: vi.fn(), createLfg: vi.fn(),
      myParticipation: vi.fn().mockResolvedValue([]),
      applicationsForPost: vi.fn().mockResolvedValue([accepted]), decideApplication: vi.fn(), closeLfg: vi.fn(),
      attendanceForPost: vi.fn().mockResolvedValue([]), markAttendance: vi.fn().mockResolvedValue({
        attendanceId: `attendance.${accepted.applicationId}`, postId: post.postId, applicationId: accepted.applicationId,
        userId: accepted.userId, status: 'confirmed', replacementApplicationId: null, markedBy: 'user.host', createdAt: 1, updatedAt: 2,
      }), promoteWaitlist: vi.fn(),
      listReviews: vi.fn(), upsertReview: vi.fn(), withdrawReview: vi.fn(), respondToReview: vi.fn(),
      claimRoomHandoff: vi.fn(), bindRoomHandoffs: vi.fn().mockResolvedValue([{
        schema: 'storyforge.lfg-room-handoff', version: 1, applicationId: accepted.applicationId,
        postId: post.postId, applicantId: accepted.userId, roomId: 'room.hosted', releaseHash: RELEASE,
        actorKey: 'investigator.reporter', expiresAt: Date.now() + 60_000, createdAt: 1,
      }]),
    }
    await act(async () => {
      root.render(createElement(MarketplacePanel, { client: fake as never, communityClient: community as never }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-community-host-12345'))
    await act(async () => { button(host, '组团中心').click(); await settle() })
    await act(async () => {
      setInput(labeledInput(host, '公开 handle'), 'host')
      setInput(labeledInput(host, '显示名称'), '主持人')
    })
    await act(async () => { button(host, '保存社区资料').click(); await settle() })
    await waitFor(() => expect(community.upsertProfile).toHaveBeenCalledOnce())
    expect(button(host, '刷新招募').disabled).toBe(true)
    await act(async () => { button(host, '刷新招募').click(); await settle() })
    expect(community.discoverLfg).not.toHaveBeenCalled()
    await act(async () => { profileReply.resolve() })
    await waitFor(() => {
      expect(host.textContent).toContain('已连接 @host')
      expect(button(host, '刷新招募').disabled).toBe(false)
    })
    await act(async () => button(host, '刷新招募').click())
    await waitFor(() => expect(host.textContent).toContain('主持人周末团'))
    await act(async () => { button(host, '管理申请').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('偏调查'))
    await act(async () => {
      setInput(host.querySelector<HTMLInputElement>('[aria-label="角色席位 application.host-ui"]')!, 'investigator.reporter')
      setInput(host.querySelector<HTMLInputElement>('[aria-label="交接在线房间 ID"]')!, 'room.hosted')
    })
    await act(async () => { button(host, '分配在线席位').click(); await settle() })
    await waitFor(() => expect(host.textContent).toContain('已为 1 个正式席位绑定在线房间'))
    expect(community.bindRoomHandoffs).toHaveBeenCalledTimes(1)
    expect(community.bindRoomHandoffs).toHaveBeenCalledWith(expect.objectContaining({
      accessToken: 'token-community-host-12345', postId: post.postId, roomId: 'room.hosted',
      releaseHash: RELEASE,
      bindings: [{ applicationId: accepted.applicationId, actorKey: 'investigator.reporter' }],
    }))
    await act(async () => { button(host, '确认出席').click(); await settle() })
    await waitFor(() => expect(community.markAttendance).toHaveBeenCalledWith(expect.objectContaining({
      accessToken: 'token-community-host-12345', applicationId: accepted.applicationId, status: 'confirmed',
    })))
  })

  it('支持与结算页读取公开状态并创建只向请求者可见的客服工单', async () => {
    const fake = client()
    const operations = {
      status: vi.fn().mockResolvedValue([]), myTickets: vi.fn().mockResolvedValue([]),
      openTicket: vi.fn().mockResolvedValue({
        ticketId: 'ticket.ui', requesterId: 'user.player', category: 'technical', subject: '在线房间断线',
        orderId: null, status: 'waiting-support', priority: 'normal', assignedTo: null,
        messages: [{ messageId: 'message.ui', authorId: 'user.player', visibility: 'requester', body: '反复断线。', createdAt: 1 }],
        createdAt: 1, updatedAt: 1,
      }), replyTicket: vi.fn(), myPayoutAccounts: vi.fn().mockResolvedValue([]),
      registerPayoutAccount: vi.fn(), balance: vi.fn().mockResolvedValue(0), myPayouts: vi.fn().mockResolvedValue([]),
      requestPayout: vi.fn(), myDeletions: vi.fn().mockResolvedValue([]), requestDeletion: vi.fn(),
    }
    await act(async () => {
      root.render(createElement(MarketplacePanel, { client: fake as never, operationsClient: operations as never }))
      await settle()
    })
    await act(async () => setInput(host.querySelector<HTMLInputElement>('input[type="password"]')!, 'token-operations-player-123'))
    await act(async () => { button(host, '支持与结算').click(); await settle() })
    await waitFor(() => expect(operations.status).toHaveBeenCalledTimes(1))
    await act(async () => { button(host, '客户支持').click(); await settle() })
    await act(async () => {
      setInput(host.querySelector<HTMLInputElement>('[aria-label="工单主题"]')!, '在线房间断线')
      setTextarea(host.querySelector<HTMLTextAreaElement>('[aria-label="工单正文"]')!, '反复断线。')
    })
    await act(async () => { button(host, '提交工单').click(); await settle() })
    await waitFor(() => expect(operations.openTicket).toHaveBeenCalledWith(expect.objectContaining({
      accessToken: 'token-operations-player-123', subject: '在线房间断线', body: '反复断线。',
    })))
    expect(host.textContent).toContain('正文只对你和客服可见')
  })
})
