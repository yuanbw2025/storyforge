import { communityStateLabel } from '../../i18n/community-status'
import { displayCommunitySharing } from '../../i18n/community-sharing'
import { getProjectCopy as getSfPanelCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfPanelText } from "../../i18n/project-copy-value"
import { preserveProjectUiMessage as preserveSfPanelMessage, type ProjectUiMessage as SfPanelUiMessage } from "../../i18n/project-message-state"
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { getLang as getSfDisplayLocale, useTranslation } from "../../i18n"
import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { assertCurrentProductEntryV1, evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Bell, Download, ExternalLink, Heart, KeyRound, Loader2, PackageCheck, RefreshCw, Search, Send, ShieldAlert, ShoppingBag, Upload, UserPlus,
} from 'lucide-react'
import { db } from '../../lib/db/schema'
import {
  CommercialHttpClientV1,
  type CommercialHttpErrorV1,
} from '../../lib/commercial/http-client'
import { CommunityHttpClientV1 } from '../../lib/community/http-client'
import { createCommunityRequestIntentsV1 } from '../../lib/community/request-intent'
import { CommercialOperationsHttpClientV1 } from '../../lib/commercial/operations-http-client'
import type { CommercialListingV1 } from '../../lib/commercial/authority'
import type { CommunitySocialEdgeV1 } from '../../lib/community/authority'
import { exportProductDistributionBundleV2, importMarketplaceProductDistributionV2 } from '../../lib/product-platform/distribution-bundle'
import type { ProductDistributionBundleV2, MarketplaceImportProvenanceV2 } from '../../lib/product-platform/distribution-bundle'
import {
  createTextAdventureCommunitySubmissionV1,
  exportTextAdventureCommunityPackageV1,
  type TextAdventureCommunityCandidateDossierV1,
  type TextAdventureCommunityPackageV1,
} from '../../lib/adventure/community-package'
import type { CommercialTextAdventureReviewProjectionV1 } from '../../lib/commercial/release-delivery'
import {
  isProductionProductKindV1,
  type ProductionProductKindV1,
  type ProductRelease,
  type WorkspaceScope,
} from '../../lib/types'
import type { OnlineRoomJoinHandoffV1 } from '../../lib/online/http-transport'
import LfgCenterPanel from './LfgCenterPanel'
import CommunityReviewPanel from './CommunityReviewPanel'
import CommunitySafetyPanel from './CommunitySafetyPanel'
import CommercialOperationsPanel from './CommercialOperationsPanel'
import {
  currentProductPlatformEnvironmentV1,
  productPlatformCapabilityViewV1,
} from '../../lib/product-platform/capability-status'

type MarketplaceClientV1 = Pick<CommercialHttpClientV1,
  'discover' | 'acquire' | 'downloadRelease' | 'createListing' | 'registerRelease' | 'submitListing'
  | 'myListings' | 'reviewQueue' | 'publishListing' | 'requestListingChanges' | 'reviseListing'
  | 'suspendListing' | 'withdrawListing' | 'reviewTextAdventureCandidate'> & {
    /** Optional for injected legacy clients; those clients still receive a safe first page via discover(). */
    discoverPage?: CommercialHttpClientV1['discoverPage']
  }

interface LocalReleaseView {
  row: ProductRelease
  productType: ProductionProductKindV1
  title: string
}

const PRODUCT_OPTIONS: Array<{ value: '' | ProductionProductKindV1; label: string }> = [
  { value: '', get label() { return getSfPanelCopy().text("/source_474fdad251a8e86dfaf313b7") } }, { value: 'ttrpg', get label() { return getSfPanelCopy().text("/source_3076438c9a44d4619c3c9cc0") } },
  { value: 'character-interaction', get label() { return getSfPanelCopy().text("/source_1bf917721df977c38b607462") } },
  { value: 'ai-town', get label() { return getSfPanelCopy().text("/source_97eb08285a3ab20069ed81e5") } },
  { value: 'text-adventure', get label() { return getSfPanelCopy().text("/source_fdd98c4e5429081e3775c316") } }, { value: 'avg', get label() { return getSfPanelCopy().text("/source_c5c843abba1b80128e2e29f3") } },
  { value: 'text-open-world', get label() { return getSfPanelCopy().text("/source_78aae56382b0cb425ad90007") } },
]

function releaseView(row: ProductRelease): LocalReleaseView | null {
  try {
    const manifest = JSON.parse(row.manifestJson) as {
      productType?: ProductionProductKindV1
      runtimePackage?: { definition?: { title?: string } }
      definition?: { title?: string }
    }
    if (row.productType !== manifest.productType
      || !isProductionProductKindV1(row.productType)) return null
    return {
      row, productType: row.productType,
      title: manifest.runtimePackage?.definition?.title || manifest.definition?.title || row.label,
    }
  } catch { return null }
}

function price(listing: CommercialListingV1): string {
  if (listing.amountMinor === 0) return getSfHelperCopy().text("/source_649a0fc7237ed893d2414811")
  return new Intl.NumberFormat(getSfDisplayLocale(), {
    style: 'currency', currency: listing.currency,
  }).format(listing.amountMinor / 100)
}

function messageOf(error: unknown): SfPanelUiMessage {
  const typed = error as Partial<CommercialHttpErrorV1>
  if (typed.code === 'entitlement_required') return new SfPanelText("/source_0aff434889c36772d244edd4", "当前账号尚未拥有这个发行物，请先领取或完成支付。")
  if (typed.code === 'release_delivery_missing') return new SfPanelText("/source_e1594e30812e5b4dae255756", "发行物仍在处理或尚未上传，请稍后重试。")
  return preserveSfPanelMessage(error, error instanceof Error ? error.message.replace(/^\[[^\]]+\]\s*/, '') : String(error))
}

export default function MarketplacePanel(props: {
  scope?: WorkspaceScope
  client?: MarketplaceClientV1
  communityClient?: CommunityHttpClientV1
  operationsClient?: CommercialOperationsHttpClientV1
  initialServiceUrl?: string
  onImported?: (release: ProductRelease) => void | Promise<void>
  onRoomHandoff?: (handoff: OnlineRoomJoinHandoffV1) => void | Promise<void>
  exportBundle?: (input: { scope: WorkspaceScope; productReleaseId: number }) => Promise<ProductDistributionBundleV2>
  exportTextAdventureCandidate?: (input: {
    scope: WorkspaceScope
    productReleaseId: number
  }) => Promise<TextAdventureCommunityPackageV1>
  importBundle?: (input: {
    scope: WorkspaceScope
    bundle: unknown
    provenance: MarketplaceImportProvenanceV2
  }) => Promise<ProductRelease>
}) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const canCreate = evaluateCurrentProductEntryV1('platform.marketplace').enterable
  const [serviceUrl, setServiceUrl] = useState(props.initialServiceUrl ?? import.meta.env.VITE_STORYFORGE_PLATFORM_SERVICE_URL ?? '')
  const [accessToken, setAccessToken] = useState('')
  const [mode, setMode] = useState<'discover' | 'groups' | 'creator' | 'review' | 'safety' | 'operations'>('discover')
  const [query, setQuery] = useState('')
  const [productType, setProductType] = useState<'' | ProductionProductKindV1>('')
  const [listings, setListings] = useState<CommercialListingV1[]>([])
  const [nextDiscoveryCursor, setNextDiscoveryCursor] = useState<string | null>(null)
  const [localReleases, setLocalReleases] = useState<LocalReleaseView[]>([])
  const [selectedReleaseId, setSelectedReleaseId] = useState<number | null>(null)
  const [creatorTitle, setCreatorTitle] = useState('')
  const [creatorSummary, setCreatorSummary] = useState('')
  const [amountMinor, setAmountMinor] = useState(0)
  const [allowRemix, setAllowRemix] = useState(false)
  const [requiresAttribution, setRequiresAttribution] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useSfProjectMessageState('')
  const [error, setError] = useSfProjectMessageState('')
  const [checkout, setCheckout] = useState<{ listingId: string; url: string } | null>(null)
  const [reviewListingId, setReviewListingId] = useState<string | null>(null)
  const [socialEdges, setSocialEdges] = useState<CommunitySocialEdgeV1[] | null>(null)
  const [creatorListings, setCreatorListings] = useState<CommercialListingV1[]>([])
  const [reviewQueue, setReviewQueue] = useState<CommercialListingV1[]>([])
  const [reviewCandidates, setReviewCandidates] = useState<Record<string, CommercialTextAdventureReviewProjectionV1>>({})
  const [reviewReasonCode, setReviewReasonCode] = useState('catalog.changes-required')
  const [revisionListingId, setRevisionListingId] = useState<string | null>(null)
  const [textAdventureCandidate, setTextAdventureCandidate] = useState<TextAdventureCommunityCandidateDossierV1 | null>(null)
  const acquisitionIds = useRef(new Map<string, string>())
  const [socialRequests] = useState(createCommunityRequestIntentsV1)
  const socialIntentOwners = useRef(new Map<string, CommunityHttpClientV1>())
  const operationRequestIds = useRef(new Map<string, string>())
  const submission = useRef<{
    fingerprint: string
    createRequestId: string
    reviseRequestId: string
    uploadRequestId: string
    submitRequestId: string
  } | null>(null)
  const discoveryEpoch = useRef(0)

  const generatedClient = useMemo(() => {
    if (props.client || !serviceUrl.trim()) return null
    try { return new CommercialHttpClientV1({ baseUrl: serviceUrl, timeoutMs: 180_000 }) } catch { return null }
  }, [props.client, serviceUrl])
  const generatedOperationsClient = useMemo(() => {
    if (props.operationsClient || !serviceUrl.trim()) return null
    try { return new CommercialOperationsHttpClientV1({ baseUrl: serviceUrl }) } catch { return null }
  }, [props.operationsClient, serviceUrl])
  const operationsClient = props.operationsClient ?? generatedOperationsClient
  const client = props.client ?? generatedClient
  const generatedCommunityClient = useMemo(() => {
    if (props.communityClient || !serviceUrl.trim()) return null
    try { return new CommunityHttpClientV1({ baseUrl: serviceUrl, timeoutMs: 60_000 }) } catch { return null }
  }, [props.communityClient, serviceUrl])
  const communityClient = props.communityClient ?? generatedCommunityClient

  const socialToken = accessToken.trim()
  const socialOwner = useMemo(() => ({ client: communityClient, token: socialToken, current: false, revision: 0 }), [communityClient, socialToken])
  useLayoutEffect(() => {
    socialOwner.current = true
    setSocialEdges(null)
    setBusy(previous => previous?.startsWith('social:') ? null : previous)
    setMessage(''); setError('')
    return () => { socialOwner.current = false }
  }, [socialOwner, setMessage, setError])

  const refreshSocial = async () => {
    if (!socialOwner.current || !socialOwner.client || !socialOwner.token) return
    const revision = ++socialOwner.revision
    try {
      const edges = await socialOwner.client.mySocialEdges(socialOwner.token)
      if (socialOwner.current && socialOwner.revision === revision) setSocialEdges(edges)
    } catch (cause) {
      if (socialOwner.current && socialOwner.revision === revision) {
        setSocialEdges(null)
        setError(messageOf(cause))
      }
    }
  }

  useEffect(() => {
    discoveryEpoch.current += 1
    setListings([])
    setNextDiscoveryCursor(null)
  }, [client])

  const refreshLocal = useCallback(async () => {
    if (!props.scope) { setLocalReleases([]); return }
    const rows = await db.productReleases.where('workId').equals(props.scope.workId).toArray()
    const views = rows.flatMap(row => {
      const view = releaseView(row)
      return view ? [view] : []
    }).sort((left, right) => right.row.createdAt - left.row.createdAt)
    setLocalReleases(views)
    setSelectedReleaseId(current => current ?? views[0]?.row.id ?? null)
  }, [props.scope])

  useEffect(() => { void refreshLocal() }, [refreshLocal])
  useEffect(() => {
    const selected = localReleases.find(item => item.row.id === selectedReleaseId)
    if (!selected) return
    setTextAdventureCandidate(null)
    setCreatorTitle(selected.title)
    setCreatorSummary(getSfPanelCopy().text("/source_e48c235ad79969aefd5617a9", {p0: selected.title}))
    submission.current = null
  }, [localReleases, selectedReleaseId])

  const run = async (key: string, operation: () => Promise<void>, owner?: typeof socialOwner) => {
    setBusy(key); setMessage(''); setError('')
    try { await operation() } catch (cause) { if (!owner || owner.current) setError(messageOf(cause)) }
    finally { if (!owner || owner.current) setBusy(null) }
  }
  const operationRequestId = (key: string) => {
    const prior = operationRequestIds.current.get(key)
    if (prior) return prior
    const created = `${key}.${crypto.randomUUID()}`
    operationRequestIds.current.set(key, created)
    return created
  }

  const invalidateDiscovery = () => {
    discoveryEpoch.current += 1
    setListings([])
    setNextDiscoveryCursor(null)
  }

  const discover = (append = false) => run(append ? 'discover-more' : 'discover', async () => {
    if (!client) throw new SfProjectCopyError("/source_fbaa5990dec60af2a90ae686", '请先配置市场服务地址。')
    const epoch = append ? discoveryEpoch.current : discoveryEpoch.current + 1
    if (!append) {
      discoveryEpoch.current = epoch
      setListings([])
      setNextDiscoveryCursor(null)
    }
    const cursor = append ? nextDiscoveryCursor : null
    if (append && (!cursor || typeof client.discoverPage !== 'function')) return
    const page = typeof client.discoverPage === 'function'
      ? await client.discoverPage({ productType: productType || undefined, query, cursor: cursor ?? undefined })
      : { items: await client.discover({ productType: productType || undefined, query }), nextCursor: null }
    if (discoveryEpoch.current !== epoch) return
    if (cursor && page.nextCursor === cursor) throw new SfProjectCopyError("/source_ef6e29ab7a2fae9f89a549f1", '市场服务返回了未推进的分页游标。')
    setListings(current => append
      ? [...new Map([...current, ...page.items].map(item => [item.listingId, item])).values()]
      : page.items)
    setNextDiscoveryCursor(page.nextCursor)
    if (!append) void refreshSocial()
  })

  const toggleSocial = (kind: CommunitySocialEdgeV1['kind'], targetId: string) => run(`social:${kind}:${targetId}`, async () => {
    if (!communityClient) throw new SfProjectCopyError("/source_88cfbbce23bfc2cb81c62a01", '请先配置社区服务地址。')
    if (!accessToken.trim()) throw new SfProjectCopyError("/source_c3f2962892f21bcb1aa1b48e", '请输入当前账号的访问凭据。')
    if (!socialOwner.current) return
    if (socialEdges === null) { await refreshSocial(); return }
    const prior = socialEdges.find(edge => edge.kind === kind && edge.targetId === targetId)
    const active = !prior?.active
    const token = socialOwner.token
    const revision = ++socialOwner.revision
    const body = { kind, targetId, active }
    // Returning to a configured endpoint can create a new transport for the same outstanding command.
    const intentOwner = props.communityClient ?? socialIntentOwners.current.get(communityClient.baseUrl) ?? communityClient
    if (!props.communityClient) socialIntentOwners.current.set(communityClient.baseUrl, intentOwner)
    const edge = await socialRequests.send(intentOwner, token, 'social.edge', body, ({ requestId }) =>
      communityClient.setSocialEdge({ accessToken: token, requestId, ...body }), { ...body, active: !active })
    if (!socialOwner.current || revision !== socialOwner.revision) return
    setSocialEdges(current => {
      const remaining = (current ?? []).filter(item => item.edgeId !== edge.edgeId)
      return edge.active ? [edge, ...remaining] : remaining
    })
    setMessage(active ? new SfFeedbackText("/source_f087581042a0919b365a453b", '社区关系已保存到账号。') : new SfFeedbackText("/source_1e1efc0f592ae39495b31188", '社区关系已取消。'))
  }, socialOwner)

  const download = async (listing: CommercialListingV1) => {
    if (!client) throw new SfProjectCopyError("/source_fbaa5990dec60af2a90ae686", '请先配置市场服务地址。')
    if (!accessToken.trim()) throw new SfProjectCopyError("/source_c3f2962892f21bcb1aa1b48e", '请输入当前账号的访问凭据。')
    if (!props.scope) throw new SfProjectCopyError("/source_b35c9ce103643c7b7f2f8a92", '请选择一个已完成 World/Work 初始化的本地工作区。')
    const payload = await client.downloadRelease({ accessToken: accessToken.trim(), releaseHash: listing.releaseHash })
    const release = await (props.importBundle ?? importMarketplaceProductDistributionV2)({
      scope: props.scope, bundle: payload.bundle, provenance: payload.provenance,
    })
    await refreshLocal()
    await props.onImported?.(release)
    setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_9a4f3c901065636e02946112", `《${sfFeedbackP0}》已校验并导入当前 Work；本地副本不会因后续退款指令被远程删除。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(listing.title)))
  }

  const acquire = (listing: CommercialListingV1) => run(`acquire:${listing.listingId}`, async () => {
    assertCurrentProductEntryV1('platform.marketplace')
    if (!client) throw new SfProjectCopyError("/source_fbaa5990dec60af2a90ae686", '请先配置市场服务地址。')
    if (!accessToken.trim()) throw new SfProjectCopyError("/source_c3f2962892f21bcb1aa1b48e", '请输入当前账号的访问凭据。')
    const requestId = acquisitionIds.current.get(listing.listingId) ?? `acquire.${crypto.randomUUID()}`
    acquisitionIds.current.set(listing.listingId, requestId)
    const result = await client.acquire({ accessToken: accessToken.trim(), requestId, listingId: listing.listingId })
    if (result.checkout) {
      setCheckout({ listingId: listing.listingId, url: result.checkout.checkoutUrl })
      setMessage(new SfProjectCopyText("/source_46b16521568b43d5abc165af", '订单已创建。请在支付页完成支付，收到确认后点击“下载已拥有版本”。'))
      return
    }
    await download(listing)
  })

  const submitRelease = () => run('submit', async () => {
    assertCurrentProductEntryV1('platform.marketplace')
    if (!client) throw new SfProjectCopyError("/source_fbaa5990dec60af2a90ae686", '请先配置市场服务地址。')
    if (!accessToken.trim()) throw new SfProjectCopyError("/source_e0dda61f182f54b3cf4886a3", '请输入创作者账号访问凭据。')
    if (!props.scope || selectedReleaseId == null) throw new SfProjectCopyError("/source_438fdb17b4dec04193763fa4", '当前 Work 没有可提交的正式 ProductRelease。')
    const selected = localReleases.find(item => item.row.id === selectedReleaseId)
    if (!selected) throw new SfProjectCopyError("/source_0b839f93060b8642c47c153e", '所选 Release 已不存在。')
    const candidate = selected.productType === 'text-adventure'
      ? await (props.exportTextAdventureCandidate ?? exportTextAdventureCommunityPackageV1)({
          scope: props.scope, productReleaseId: selectedReleaseId,
        })
      : null
    if (candidate) setTextAdventureCandidate(candidate.dossier)
    const fingerprint = JSON.stringify({
      releaseId: selectedReleaseId, title: creatorTitle.trim(), summary: creatorSummary.trim(),
      amountMinor, allowRemix, requiresAttribution, revisionListingId,
      candidateHash: candidate?.candidatePackageHash ?? null,
    })
    if (submission.current?.fingerprint !== fingerprint) {
      submission.current = {
        fingerprint,
        createRequestId: `listing.${crypto.randomUUID()}`,
        reviseRequestId: `listing-revise.${crypto.randomUUID()}`,
        uploadRequestId: `upload.${crypto.randomUUID()}`,
        submitRequestId: `submit.${crypto.randomUUID()}`,
      }
    }
    const ids = submission.current
    const bundle = candidate?.distributionBundle ?? await (props.exportBundle ?? exportProductDistributionBundleV2)({
      scope: props.scope, productReleaseId: selectedReleaseId,
    })
    const listingInput = {
      releaseHash: bundle.productRelease.contentHash,
      title: creatorTitle.trim(), summary: creatorSummary.trim(), contentWarnings: [] as string[],
      license: {
        licenseId: 'storyforge.creator-standard', licenseVersion: '1.0.0', allowOfflineExport: true,
        allowRemix, commercialReuse: false, requiresAttribution,
        termsUrl: 'https://storyforge.example/licenses/creator-standard-1',
      },
      currency: 'CNY', amountMinor, creatorShareBps: 8_000,
    }
    assertCurrentProductEntryV1('platform.marketplace')
    const listing = revisionListingId
      ? await client.reviseListing({
          accessToken: accessToken.trim(), requestId: ids.reviseRequestId,
          listingId: revisionListingId, ...listingInput,
        })
      : await client.createListing({
          accessToken: accessToken.trim(), requestId: ids.createRequestId,
          productType: selected.productType, ...listingInput,
        })
    assertCurrentProductEntryV1('platform.marketplace')
    await client.registerRelease({
      accessToken: accessToken.trim(), requestId: ids.uploadRequestId, bundle,
      ...(candidate ? {
        listingId: listing.listingId,
        textAdventureCandidate: createTextAdventureCommunitySubmissionV1(candidate),
      } : {}),
    })
    assertCurrentProductEntryV1('platform.marketplace')
    await client.submitListing({
      accessToken: accessToken.trim(), requestId: ids.submitRequestId, listingId: listing.listingId,
    })
    setCreatorListings(await client.myListings(accessToken.trim()))
    setRevisionListingId(null)
    setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_42c97a280d96af31327e1bc5", `《${sfFeedbackP0}》及完整发行物已提交审核；审核通过后才会出现在公开发现页。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(listing.title)))
  })

  const verifyTextAdventureCandidate = () => run('text-adventure-candidate', async () => {
    if (!props.scope || selectedReleaseId == null) throw new SfProjectCopyError("/source_eb61bd15854eea2aa0502e5a", '请先选择正式文字冒险 Release。')
    const selected = localReleases.find(item => item.row.id === selectedReleaseId)
    if (selected?.productType !== 'text-adventure') throw new SfProjectCopyError("/source_4cc88c62a5bf8715726441b0", '当前选择不是文字冒险 Release。')
    const candidate = await (props.exportTextAdventureCandidate ?? exportTextAdventureCommunityPackageV1)({
      scope: props.scope, productReleaseId: selectedReleaseId,
    })
    setTextAdventureCandidate(candidate.dossier)
    setMessage(new SfProjectCopyText("/source_36735ef011fc0357e65cc27e", '本地社区候选资格已通过；远程提交后仍需人工审核。'))
  })

  const loadCreatorListings = () => run('creator-listings', async () => {
    if (!client || !accessToken.trim()) throw new SfProjectCopyError("/source_e0dda61f182f54b3cf4886a3", '请输入创作者账号访问凭据。')
    setCreatorListings(await client.myListings(accessToken.trim()))
  })
  const loadReviewQueue = () => run('review-queue', async () => {
    if (!client || !accessToken.trim()) throw new SfProjectCopyError("/source_8193638694663e7db7c9b24b", '请输入审核账号访问凭据。')
    setReviewQueue(await client.reviewQueue(accessToken.trim()))
    setReviewCandidates({})
  })
  const loadTextAdventureReview = (listing: CommercialListingV1) => run(`review-candidate:${listing.listingId}`, async () => {
    if (!client || !accessToken.trim()) throw new SfProjectCopyError("/source_8193638694663e7db7c9b24b", '请输入审核账号访问凭据。')
    const review = await client.reviewTextAdventureCandidate({
      accessToken: accessToken.trim(), listingId: listing.listingId,
    })
    if (review.releaseHash !== listing.releaseHash) throw new SfProjectCopyError("/source_58e13a7c40e4c11b4319d624", '服务端候选证据与当前待审 Release 不一致。')
    setReviewCandidates(current => ({
      ...current, [`${listing.listingId}\u0000${listing.releaseHash}`]: review,
    }))
    setMessage(new SfProjectCopyText("/source_582f6bd1311c6735f5ccb720", '已读取服务端重新验证并冻结的文字冒险候选证据。'))
  })
  const approveListing = (listingId: string) => run(`approve:${listingId}`, async () => {
    assertCurrentProductEntryV1('platform.marketplace')
    if (!client) throw new SfProjectCopyError("/source_fbaa5990dec60af2a90ae686", '请先配置市场服务地址。')
    const listing = await client.publishListing({
      accessToken: accessToken.trim(), requestId: operationRequestId(`approve:${listingId}`), listingId,
    })
    setReviewQueue(current => current.filter(item => item.listingId !== listing.listingId))
    setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_3b8174066b7c0ba14f2d2f8c", `《${sfFeedbackP0}》已审核发布。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(listing.title)))
  })
  const rejectListing = (listingId: string) => run(`reject:${listingId}`, async () => {
    if (!client) throw new SfProjectCopyError("/source_fbaa5990dec60af2a90ae686", '请先配置市场服务地址。')
    const listing = await client.requestListingChanges({
      accessToken: accessToken.trim(), requestId: operationRequestId(`changes:${listingId}:${reviewReasonCode.trim()}`),
      listingId, reasonCode: reviewReasonCode.trim(),
    })
    setReviewQueue(current => current.filter(item => item.listingId !== listing.listingId))
    setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_b3795a5504430fe4d42e9c78", `《${sfFeedbackP0}》已退回修改；创作者修订后可重新提交审核。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(listing.title)))
  })
  const beginRevision = (listing: CommercialListingV1) => {
    const matchingRelease = localReleases.find(item => item.row.contentHash === listing.releaseHash)
    setRevisionListingId(listing.listingId)
    setSelectedReleaseId(matchingRelease?.row.id ?? null)
    setCreatorTitle(listing.title)
    setCreatorSummary(listing.summary)
    setAmountMinor(listing.amountMinor)
    setAllowRemix(listing.license.allowRemix)
    setRequiresAttribution(listing.license.requiresAttribution)
    submission.current = null
    setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_c4357c46b90212a33175687c", `正在修订《${sfFeedbackP0}》；请选择修正后的正式 ProductRelease，再重新提交。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(listing.title)))
  }
  const withdrawRemoteListing = (listingId: string) => run(`withdraw:${listingId}`, async () => {
    if (!client) throw new SfProjectCopyError("/source_fbaa5990dec60af2a90ae686", '请先配置市场服务地址。')
    const listing = await client.withdrawListing({
      accessToken: accessToken.trim(), requestId: operationRequestId(`withdraw:${listingId}`), listingId,
    })
    setCreatorListings(current => current.map(item => item.listingId === listing.listingId ? listing : item))
    setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_c1b99c9aef6bb8c8f10fa8bd", `《${sfFeedbackP0}》已撤回；已合法导出的本地副本不会被远程删除。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(listing.title)))
  })

  const catalogDecision = productPlatformCapabilityViewV1(lang, 'release-catalog', {
    environment: currentProductPlatformEnvironmentV1(), experimentalProject: false, authorOptIn: false,
    onlineServiceConfigured: client != null, aiGmBetaGatePassed: false,
  })
  const selectedLocalRelease = localReleases.find(item => item.row.id === selectedReleaseId) ?? null
  const textAdventureCandidateReady = selectedLocalRelease?.productType !== 'text-adventure'
    || textAdventureCandidate?.releaseContentHash === selectedLocalRelease.row.contentHash
  if (catalogDecision.hasNotice) {
    return <section className="m-5 rounded-lg border border-warning/40 bg-warning/5 p-6" data-testid="marketplace-rollout-blocked">
      <div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_20ebd0f6db8875d1b676269a" params={{p0: (<ShieldAlert className="h-4 w-4 text-warning" />)}} /></div>
      <p className="mt-2 max-w-3xl text-xs leading-6 text-text-secondary">{sfProjectCopy.text('/source_5f309e92115a939028c334b2')}</p>
      <p className="mt-2 text-[10px] text-warning">{catalogDecision.notice}</p>
      <p className="mt-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_bec1ff819a17b2b32e22fef8" /></p>
    </section>
  }

  return <div className="space-y-5 p-5" data-testid="community-marketplace">
    <section className="rounded-lg border border-border bg-bg-elevated p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><div className="text-[10px] uppercase tracking-[0.18em] text-accent"><SfProjectMessage id="/source_afd4815259922e7706633eb2" /></div><h2 className="mt-1 text-base font-semibold text-text-primary"><SfProjectMessage id="/source_f5e89d854f72ecbcc98d899a" /></h2><p className="mt-2 max-w-3xl text-xs leading-6 text-text-muted"><SfProjectMessage id="/source_258b0e19125e83e30706ef2e" /></p></div>
        {busy && <Loader2 className="h-5 w-5 animate-spin text-accent" />}
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.7fr)]">
        {!props.client && <label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_8e51d893ab687cb9980aa23d" params={{p0: (<input value={serviceUrl} onChange={event => { invalidateDiscovery(); setServiceUrl(event.target.value) }} placeholder="https://market.example.com" className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label>}
        <label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_29bbd56aafb87d412d944022" params={{p0: (<span className="flex items-center gap-2 rounded border border-border bg-bg-base px-2"><KeyRound className="h-4 w-4" /><input type="password" value={accessToken} onChange={event => setAccessToken(event.target.value)} onBlur={() => { if (listings.length && socialEdges === null) void refreshSocial() }} autoComplete="off" className="min-w-0 flex-1 bg-transparent py-2 text-xs text-text-primary outline-none" /></span>)}} /></label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2"><button onClick={() => setMode('discover')} className={`rounded px-3 py-2 text-xs ${mode === 'discover' ? 'bg-accent text-white' : 'border border-border text-text-primary'}`}><SfProjectMessage id="/source_0ad34e75bb53d970042a9eb1" params={{p0: (<ShoppingBag className="mr-2 inline h-4 w-4" />)}} /></button><button onClick={() => setMode('groups')} className={`rounded px-3 py-2 text-xs ${mode === 'groups' ? 'bg-accent text-white' : 'border border-border text-text-primary'}`}><SfProjectMessage id="/source_a07a4620869c2622d2e764b3" params={{p0: (<PackageCheck className="mr-2 inline h-4 w-4" />)}} /></button><button onClick={() => setMode('creator')} className={`rounded px-3 py-2 text-xs ${mode === 'creator' ? 'bg-accent text-white' : 'border border-border text-text-primary'}`}><SfProjectMessage id="/source_71ff08948ce26b44ea53bc48" params={{p0: (<Upload className="mr-2 inline h-4 w-4" />)}} /></button><button onClick={() => setMode('review')} className={`rounded px-3 py-2 text-xs ${mode === 'review' ? 'bg-accent text-white' : 'border border-border text-text-primary'}`}><SfProjectMessage id="/source_9ce99aeb4b1d195a4b1c69ca" params={{p0: (<PackageCheck className="mr-2 inline h-4 w-4" />)}} /></button><button onClick={() => setMode('safety')} className={`rounded px-3 py-2 text-xs ${mode === 'safety' ? 'bg-accent text-white' : 'border border-border text-text-primary'}`}><SfProjectMessage id="/source_51a83ecb2818a5d4bb6041b2" params={{p0: (<ShieldAlert className="mr-2 inline h-4 w-4" />)}} /></button><button onClick={() => setMode('operations')} className={`rounded px-3 py-2 text-xs ${mode === 'operations' ? 'bg-accent text-white' : 'border border-border text-text-primary'}`}><SfProjectMessage id="/source_4fd9e50ce8e504c4b08bf1e5" params={{p0: (<KeyRound className="mr-2 inline h-4 w-4" />)}} /></button></div>
    </section>

    {mode === 'discover' ? <section className="rounded-lg border border-border bg-bg-elevated p-5">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
        <label className="flex items-center gap-2 rounded border border-border bg-bg-base px-3">
          <Search className="h-4 w-4 text-text-muted" />
          <input value={query} onChange={event => { invalidateDiscovery(); setQuery(event.target.value) }} onKeyDown={event => { if (event.key === 'Enter') void discover() }} placeholder={sfProjectCopy.text("/source_0a305765f2e41245b72006cc")} className="min-w-0 flex-1 bg-transparent py-2 text-xs outline-none" />
        </label>
        <select value={productType} onChange={event => { invalidateDiscovery(); setProductType(event.target.value as typeof productType) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary">
          {PRODUCT_OPTIONS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <button disabled={busy != null || !client} onClick={() => void discover()} className="flex items-center justify-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_6e57afd2070814d2db6d10ce" params={{p0: (<RefreshCw className="h-4 w-4" />)}} /></button>
      </div>
      <div className="mt-5 grid gap-3 lg:grid-cols-2">{listings.map(listing => {
        const favorite = socialEdges?.some(edge => edge.kind === 'favorite-listing' && edge.targetId === listing.listingId)
        const subscribed = socialEdges?.some(edge => edge.kind === 'subscribe-listing' && edge.targetId === listing.listingId)
        const followed = socialEdges?.some(edge => edge.kind === 'follow-creator' && edge.targetId === listing.creatorId)
        return <article key={listing.listingId} className="rounded border border-border bg-bg-base p-4">
          <div className="flex items-start gap-3"><PackageCheck className="mt-0.5 h-5 w-5 text-accent" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-text-primary">{listing.title}</h3><span className="rounded bg-accent/10 px-2 py-0.5 text-[10px] text-accent">{PRODUCT_OPTIONS.find(item => item.value === listing.productType)?.label}</span><strong className="ml-auto text-xs text-text-primary">{price(listing)}</strong></div><p className="mt-2 text-xs leading-5 text-text-muted">{listing.summary}</p><p className="mt-2 break-all font-mono text-[9px] text-text-muted"><SfProjectMessage id="/source_e62f9faf20b60c5d0dcfaada" params={{p0: (listing.releaseHash)}} /></p><p className="mt-1 font-mono text-[9px] text-text-muted"><SfProjectMessage id="/source_f51abeecaf471eda45a21457" params={{p0: (listing.listingId), p1: (listing.creatorId)}} /></p>
            <div className="mt-3 flex flex-wrap gap-2"><button disabled={busy != null || !canCreate} onClick={() => void acquire(listing)} className="rounded bg-accent px-3 py-2 text-xs text-white">{listing.amountMinor === 0 ? <SfProjectMessage2 id="/source_7dc1f6e9263ce94b13514cb3" /> : <SfProjectMessage2 id="/source_e041b11480ec7e31a00c7683" />}</button><button disabled={busy != null} onClick={() => void run(`download:${listing.listingId}`, () => download(listing))} className="flex items-center gap-2 rounded border border-border px-3 py-2 text-xs text-text-primary"><SfProjectMessage id="/source_a8badd531a755b56569b18b7" params={{p0: (<Download className="h-4 w-4" />)}} /></button><button onClick={() => setReviewListingId(current => current === listing.listingId ? null : listing.listingId)} className="rounded border border-border px-3 py-2 text-xs text-text-primary"><SfProjectMessage id="/source_c3d595cd4e3f4d2df10b301e" /></button>{checkout?.listingId === listing.listingId && <a href={checkout.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded border border-warning px-3 py-2 text-xs text-warning"><SfProjectMessage id="/source_e8f0308c5b2e44a4c6505893" params={{p0: (<ExternalLink className="h-4 w-4" />)}} /></a>}</div>
            <div className="mt-2 flex flex-wrap gap-2"><button aria-pressed={favorite ?? 'mixed'} disabled={busy != null || !communityClient} onClick={() => void toggleSocial('favorite-listing', listing.listingId)} className={`flex items-center gap-1 rounded border px-2 py-1 text-[10px] ${favorite ? 'border-accent text-accent' : 'border-border text-text-muted'}`}><Heart className="h-3 w-3" />{favorite === undefined && socialToken ? <SfProjectMessage2 id="/source_f72f53ce46377eb1d19003f2" /> : favorite ? <SfProjectMessage2 id="/source_471dd4d7f86954d0a5140fc8" /> : <SfProjectMessage2 id="/source_60a53514eb9228a2cee1e691" />}</button><button aria-pressed={subscribed ?? 'mixed'} disabled={busy != null || !communityClient} onClick={() => void toggleSocial('subscribe-listing', listing.listingId)} className={`flex items-center gap-1 rounded border px-2 py-1 text-[10px] ${subscribed ? 'border-accent text-accent' : 'border-border text-text-muted'}`}><Bell className="h-3 w-3" />{subscribed === undefined && socialToken ? <SfProjectMessage2 id="/source_267a66d043b7ee3f2f356c03" /> : subscribed ? <SfProjectMessage2 id="/source_a57eeb927fa741e133e44a36" /> : <SfProjectMessage2 id="/source_b2e9090ef4ff49e92c4fe959" />}</button><button aria-pressed={followed ?? 'mixed'} disabled={busy != null || !communityClient} onClick={() => void toggleSocial('follow-creator', listing.creatorId)} className={`flex items-center gap-1 rounded border px-2 py-1 text-[10px] ${followed ? 'border-accent text-accent' : 'border-border text-text-muted'}`}><UserPlus className="h-3 w-3" />{followed === undefined && socialToken ? <SfProjectMessage2 id="/source_5d894dcbf6b89388e3a57da5" /> : followed ? <SfProjectMessage2 id="/source_eb239e984a3fb3ea941b9638" /> : <SfProjectMessage2 id="/source_322b7416e12c188576807d97" />}</button></div>
          </div></div>
        </article>
      })}{listings.length === 0 && <div className="rounded border border-dashed border-border p-8 text-center text-xs text-text-muted lg:col-span-2"><SfProjectMessage id="/source_0a3c94bba76fe89d4cb274f5" /></div>}</div>
      {nextDiscoveryCursor && typeof client?.discoverPage === 'function' && <div className="mt-4 flex justify-center">
        <button disabled={busy != null} onClick={() => void discover(true)} className="rounded border border-accent/50 px-4 py-2 text-xs text-accent disabled:opacity-40">{busy === 'discover-more' ? <SfProjectMessage2 id="/source_21bd738e0d7191a79734e976" /> : <SfProjectMessage2 id="/source_af90a08fec8ee28d12d84969" />}</button>
      </div>}
      {reviewListingId && (() => { const listing = listings.find(item => item.listingId === reviewListingId); return listing ? <div className="mt-5"><CommunityReviewPanel client={communityClient} accessToken={accessToken} subjectType="release" releaseHash={listing.releaseHash} heading={sfProjectCopy.text("/source_ad0cbd0f3f219f50da13702a", { p0: `${(listing.title)}` })} /></div> : null })()}
    </section> : mode === 'groups' ? <LfgCenterPanel
      client={communityClient}
      accessToken={accessToken}
      releases={localReleases.map(item => ({ releaseHash: item.row.contentHash, title: item.title }))}
      onRoomHandoff={props.onRoomHandoff}
    /> : mode === 'review' ? <section className="rounded-lg border border-border bg-bg-elevated p-5" data-testid="commercial-review-queue">
      <div className="flex flex-wrap items-center gap-2"><PackageCheck className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_f61829c924e45c4c212b7898" /></h3><button disabled={busy != null || !client || !accessToken.trim()} onClick={() => void loadReviewQueue()} className="ml-auto flex items-center gap-1 rounded border border-border px-3 py-2 text-xs text-text-primary disabled:opacity-40"><SfProjectMessage id="/source_eb478c3b59d7b709761b2904" params={{p0: (<RefreshCw className="h-3.5 w-3.5" />)}} /></button></div>
      <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_b718c77f3e35e93eb4bbbbd8" /></p>
      <label className="mt-4 grid max-w-md gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_7822b200b5c279133c818816" params={{p0: (<input aria-label={sfProjectCopy.text("/source_c36d0bbc7aae6adf0f38ae80")} value={reviewReasonCode} onChange={event => setReviewReasonCode(event.target.value)} className="rounded border border-border bg-bg-base p-2 font-mono text-[10px] text-text-primary" />)}} /></label>
      <div className="mt-4 space-y-2">{reviewQueue.map(listing => {
        const candidateReview = reviewCandidates[`${listing.listingId}\u0000${listing.releaseHash}`]
        return <article key={listing.listingId} className="rounded border border-border bg-bg-base p-4">
          <div className="flex flex-wrap items-center gap-2"><strong className="text-sm text-text-primary">{listing.title}</strong><span className="text-[10px] text-text-muted">{PRODUCT_OPTIONS.find(item => item.value === listing.productType)?.label} · {listing.creatorId}</span><span className="ml-auto font-mono text-[9px] text-text-muted">{listing.listingId}</span></div>
          <p className="mt-2 text-xs leading-5 text-text-muted">{listing.summary}</p><p className="mt-1 break-all font-mono text-[9px] text-text-muted">{listing.releaseHash}</p>
          {candidateReview && <div className="mt-3 rounded border border-success/30 bg-success/5 p-3 text-[10px] text-success" data-testid={`marketplace-review-candidate-${listing.listingId}`}>
            <strong className="block"><SfProjectMessage id="/source_bdf2e7773fa8e6113937c22b" /></strong>
            <span className="mt-1 block"><SfProjectMessage id="/source_c4dc09e70246c29d0563b62b" params={{p0: (candidateReview.dossier.metrics.estimatedMinimumRouteMinutes.toFixed(1)), p1: (candidateReview.dossier.metrics.minimumRouteDialogueTurns), p2: (candidateReview.dossier.metrics.reachableEndingCount)}} /></span>
            <span className="mt-1 block break-all font-mono"><SfProjectMessage id="/source_03a496165355d5e12402c3df" params={{p0: (candidateReview.candidateHash), p1: (candidateReview.recordHash)}} /></span>
          </div>}
          <div className="mt-3 flex flex-wrap gap-2">{listing.productType === 'text-adventure' && <button disabled={busy != null} onClick={() => void loadTextAdventureReview(listing)} className="rounded border border-accent/50 px-3 py-2 text-xs text-accent"><SfProjectMessage id="/source_3a6c2550ece21cc242e44a20" /></button>}<button disabled={busy != null || !canCreate || (listing.productType === 'text-adventure' && !candidateReview)} onClick={() => void approveListing(listing.listingId)} className="rounded bg-success px-3 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_ffaa61a067a724a05eb7d6ea" /></button><button disabled={busy != null || !reviewReasonCode.trim()} onClick={() => void rejectListing(listing.listingId)} className="rounded border border-warning/50 px-3 py-2 text-xs text-warning"><SfProjectMessage id="/source_d7496aeeb259c884de88d2a9" /></button></div>
        </article>
      })}{reviewQueue.length === 0 && <p className="rounded border border-dashed border-border p-6 text-center text-xs text-text-muted"><SfProjectMessage id="/source_303412836bf56673fe07c980" /></p>}</div>
    </section> : mode === 'safety' ? <CommunitySafetyPanel client={communityClient} accessToken={accessToken} /> : mode === 'operations' ? <CommercialOperationsPanel client={operationsClient} accessToken={accessToken} /> : <>
    <section className="rounded-lg border border-border bg-bg-elevated p-5">
      <div className="flex items-center gap-2"><Send className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-text-primary">{revisionListingId ? <SfProjectMessage2 id="/source_61aab919249d14be53d433f8" /> : <SfProjectMessage2 id="/source_d27e63320148e94f2c3a525a" />}</h3>{revisionListingId && <button onClick={() => { setRevisionListingId(null); submission.current = null }} className="ml-auto rounded border border-border px-2 py-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_a7e7680f74d1b9cc6b6ae5fb" /></button>}</div>
      <div className="mt-4 grid gap-3 md:grid-cols-2"><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_ee20ed9906eebc4b7866e8b4" params={{p0: (<select value={selectedReleaseId ?? ''} onChange={event => { setSelectedReleaseId(Number(event.target.value) || null); setTextAdventureCandidate(null); submission.current = null }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"><option value=""><SfProjectMessage id="/source_071c3a4b9cb6663e0a2099ae" /></option>{localReleases.map(item => <option key={item.row.id} value={item.row.id}><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (item.title), p1: (item.row.version), p2: (PRODUCT_OPTIONS.find(option => option.value === item.productType)?.label ?? item.productType)}} /></option>)}</select>)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_2287e10c2ef14583a1975ed5" params={{p0: (<input type="number" min={0} step={1} value={amountMinor} onChange={event => { setAmountMinor(Math.max(0, Number(event.target.value) || 0)); submission.current = null }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_864b6fabe76ed7cad6c9cff4" params={{p0: (<input value={creatorTitle} onChange={event => { setCreatorTitle(event.target.value); submission.current = null }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_c220c55405ea4a1f1c7f28ec" params={{p0: (<input value={creatorSummary} onChange={event => { setCreatorSummary(event.target.value); submission.current = null }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label></div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-text-secondary"><label className="flex items-center gap-2"><SfProjectMessage id="/source_49ee8e2cb55133f4ad694430" params={{p0: (<input type="checkbox" checked={allowRemix} onChange={event => { setAllowRemix(event.target.checked); submission.current = null }} />)}} /></label><label className="flex items-center gap-2"><SfProjectMessage id="/source_bbc97ca574fa9fd3e90a91a8" params={{p0: (<input type="checkbox" checked={requiresAttribution} onChange={event => { setRequiresAttribution(event.target.checked); submission.current = null }} />)}} /></label></div>
      <p className="mt-4 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_d79e9cb39840a2ebd46d3f36" /></p>
      {selectedLocalRelease?.productType === 'text-adventure' && <div className={`mt-4 rounded border p-4 text-[10px] ${textAdventureCandidateReady ? 'border-success/30 bg-success/5 text-success' : 'border-warning/40 bg-warning/5 text-warning'}`} data-testid="marketplace-text-adventure-candidate-gate">
        <strong className="block text-xs">{textAdventureCandidateReady ? <SfProjectMessage2 id="/source_9b16429e5b29ca4a24d1e29b" /> : <SfProjectMessage2 id="/source_a5fb72ca3337b8f3c0ac8a78" />}</strong>
        {textAdventureCandidateReady && textAdventureCandidate
          ? <span className="mt-1 block"><SfProjectMessage id="/source_782aa0c88b9f43bba3ca2c9d" params={{p0: (textAdventureCandidate.metrics.estimatedMinimumRouteMinutes.toFixed(1)), p1: (textAdventureCandidate.metrics.minimumRouteDialogueTurns), p2: (textAdventureCandidate.metrics.minimumRouteStatefulDecisions), p3: (textAdventureCandidate.metrics.reachableEndingCount)}} /></span>
          : <span className="mt-1 block"><SfProjectMessage id="/source_43fe58c39d396c379e37fc50" /></span>}
        <button disabled={busy != null || selectedReleaseId == null} onClick={() => void verifyTextAdventureCandidate()} className="mt-3 rounded border border-current px-3 py-2 text-xs disabled:opacity-40">{textAdventureCandidateReady ? <SfProjectMessage2 id="/source_1e677a418bbb5962f58301db" /> : <SfProjectMessage2 id="/source_ad37a5e381797b33f311d47b" />}</button>
      </div>}
      <button disabled={busy != null || !canCreate || !client || selectedReleaseId == null || !creatorTitle.trim() || !creatorSummary.trim() || !textAdventureCandidateReady} onClick={() => void submitRelease()} className="mt-4 flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><Upload className="h-4 w-4" />{revisionListingId ? <SfProjectMessage2 id="/source_07a1a6e76ebf8cad0ca8801b" /> : <SfProjectMessage2 id="/source_53f2830189d86d6f90617e87" />}</button>
    </section>
    <section className="rounded-lg border border-border bg-bg-elevated p-5"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_4f884926189539951315cca5" /></h3><button disabled={busy != null || !client || !accessToken.trim()} onClick={() => void loadCreatorListings()} className="ml-auto flex items-center gap-1 rounded border border-border px-3 py-2 text-xs text-text-primary disabled:opacity-40"><SfProjectMessage id="/source_b9101e711f49f7026da81fc8" params={{p0: (<RefreshCw className="h-3.5 w-3.5" />)}} /></button></div><div className="mt-4 space-y-2">{creatorListings.map(listing => <article key={listing.listingId} className="flex flex-wrap items-center gap-3 rounded border border-border bg-bg-base p-3"><div className="min-w-0 flex-1"><strong className="text-xs text-text-primary">{listing.title}</strong><p className="mt-1 font-mono text-[9px] text-text-muted">{listing.listingId} · {communityStateLabel(lang, listing.status)}{listing.reviewedBy ? ` · ${displayCommunitySharing(lang, 'reviewedByName', { name: listing.reviewedBy })}` : ''}</p>{listing.reviewReasonCode && <p className="mt-1 text-[10px] text-warning"><SfProjectMessage id="/source_eee7810679d1630fbf0dfdbc" params={{p0: (listing.reviewReasonCode)}} /></p>}</div>{listing.status === 'changes-requested' && <button disabled={busy != null || !canCreate} onClick={() => beginRevision(listing)} className="rounded border border-accent/50 px-3 py-1.5 text-xs text-accent"><SfProjectMessage id="/source_c8c35b7ed47752e3b09b900a" /></button>}{!['withdrawn', 'suspended'].includes(listing.status) && <button disabled={busy != null} onClick={() => void withdrawRemoteListing(listing.listingId)} className="rounded border border-warning/40 px-3 py-1.5 text-xs text-warning"><SfProjectMessage id="/source_6bf59e00aca7814e077127e5" /></button>}</article>)}{creatorListings.length === 0 && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_65304fb672f4bf99c7a246c3" /></p>}</div></section>
    </>}

    {message && <p className="rounded border border-success/30 bg-success/10 p-3 text-xs text-success">{message}</p>}
    {error && <p className="rounded border border-danger/30 bg-danger/10 p-3 text-xs text-danger">{error}</p>}
  </div>
}
