import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/**
 * ARCH-07B · StoryForge product entry catalog.
 *
 * This registry describes release maturity and cross-product ownership only.
 * Product-specific feature acceptance remains in each product contract; a page
 * or route existing in the bundle never upgrades its maturity automatically.
 */
import type { ProductionProductKindV1 } from '../types/product-identity'
import type { NovelWorkflowProfile, WorkKind } from '../types/world-ownership'

export const PRODUCT_RELEASE_STATUSES_V1 = [
  'experimental',
  'internal',
  'preview',
  'released',
] as const

export type ProductReleaseStatusV1 = typeof PRODUCT_RELEASE_STATUSES_V1[number]
export type ProductCatalogChannelV1 = 'local-development' | 'production' | 'test'

export const PRODUCT_SOURCE_POLICIES_V1 = [
  'world-engine-content',
  'independent-work',
  'world-release-required',
  'world-release-or-novel',
  'distribution-bundle',
] as const

export type ProductSourcePolicyV1 = typeof PRODUCT_SOURCE_POLICIES_V1[number]

export type StoryForgeProductIdV1 =
  | 'world-engine'
  | 'independent.longform'
  | 'independent.shortform'
  | 'independent.screenplay'
  | 'independent.comic'
  | 'independent.motion-drama'
  | 'authoring.nodes'
  | 'upper.ttrpg'
  | 'upper.character-interaction'
  | 'upper.ai-town'
  | 'upper.text-adventure'
  | 'upper.avg'
  | 'upper.text-open-world'
  | 'platform.marketplace'

export interface ProductCatalogEntryV1 {
  version: 1
  id: StoryForgeProductIdV1
  label: string
  family: 'world-engine' | 'independent-creation' | 'authoring-view' | 'upper-product' | 'platform'
  status: ProductReleaseStatusV1
  /** Governing charter phase; this is not a claim that the phase is complete. */
  charterPhase: 'B' | 'C' | 'D' | 'E' | 'F'
  /** The authoritative source families from which this product may be created. */
  sourcePolicy: ProductSourcePolicyV1
  /** Compatibility projection. Source selection must use sourcePolicy instead. */
  requiresWorldReference: boolean
  ownsRuntime: boolean
  ownsMedia: boolean
  /** Every non-released surface must state why it is not a production promise. */
  maturityNote: string
}

/**
 * One navigation surface may contain several independent products, but it may
 * never borrow the maturity of one representative product.  The surface
 * registry is therefore derived from explicit product identities and every
 * product is still checked again when the author enters or creates it.
 */
export type ProductSurfaceIdV1 =
  | 'world-engine'
  | 'independent-works'
  | 'node-authoring'
  | 'ttrpg'
  | 'character-interaction'
  | 'ai-town'
  | 'text-games'
  | 'marketplace'

export interface ProductSurfaceEntryV1 {
  version: 1
  id: ProductSurfaceIdV1
  label: string
  productIds: readonly StoryForgeProductIdV1[]
}

function entry(
  input: Omit<ProductCatalogEntryV1, 'version' | 'requiresWorldReference'>,
): ProductCatalogEntryV1 {
  return Object.freeze({
    version: 1,
    ...input,
    requiresWorldReference: input.sourcePolicy === 'world-release-required',
  })
}

function surface(input: Omit<ProductSurfaceEntryV1, 'version'>): ProductSurfaceEntryV1 {
  return Object.freeze({ version: 1, ...input, productIds: Object.freeze([...input.productIds]) })
}

export function productCatalogForLocaleV1(locale?: LangCode): readonly ProductCatalogEntryV1[] {
  return Object.freeze([
    entry({ id: 'world-engine', label: formatProjectCopyText(locale, '/source_dc56e026267bb90e51406c01', '世界引擎'), family: 'world-engine', status: 'released', charterPhase: 'D', sourcePolicy: 'world-engine-content', ownsRuntime: false, ownsMedia: false, maturityNote: formatProjectCopyText(locale, '/source_5b217b1dc10f44cbaee7c895', '语义编辑、显式派生、冻结版本与中立读取出口。') }),
    entry({ id: 'independent.longform', label: formatProjectCopyText(locale, '/source_ef141bee11f841b283924079', '分步骤长篇'), family: 'independent-creation', status: 'released', charterPhase: 'B', sourcePolicy: 'independent-work', ownsRuntime: false, ownsMedia: false, maturityNote: formatProjectCopyText(locale, '/source_7ef552d25da634819f9ad476', '工程主链已验收；文学质量继续增量研究。') }),
    entry({ id: 'independent.shortform', label: formatProjectCopyText(locale, '/source_53fab347ec4bf1e1ad0be8f9', '短篇小说'), family: 'independent-creation', status: 'released', charterPhase: 'C', sourcePolicy: 'independent-work', ownsRuntime: false, ownsMedia: false, maturityNote: formatProjectCopyText(locale, '/source_f82db35c35ca395ea2cf9203', '独立 Brief、故事设计、章节卡、逐章正文、审校、定向重写、冻结发布与三格式导出已形成闭环。') }),
    entry({ id: 'independent.screenplay', label: formatProjectCopyText(locale, '/source_881480be1980b2d218ecbf1e', '小说转剧本'), family: 'independent-creation', status: 'released', charterPhase: 'C', sourcePolicy: 'independent-work', ownsRuntime: false, ownsMedia: false, maturityNote: formatProjectCopyText(locale, '/source_1ffca62c3fc99787767e9a65', '来源冻结、十步专业改编、双重审查、定点修订、不可变版本与 Fountain/FDX/打印导出已形成闭环。') }),
    entry({ id: 'independent.comic', label: formatProjectCopyText(locale, '/source_7d5a83c331a59cca1f7c580b', '小说转漫画'), family: 'independent-creation', status: 'released', charterPhase: 'C', sourcePolicy: 'independent-work', ownsRuntime: false, ownsMedia: true, maturityNote: formatProjectCopyText(locale, '/source_a971b5afe10b377667be3d82', '十二步专业改编、页格与本地排字、双层审查、分镜/视觉不可变发布及 PNG/WebP/CBZ/PDF 导出已形成闭环；视觉版按 provider 实际能力和媒资权利严格放行。') }),
    entry({ id: 'independent.motion-drama', label: formatProjectCopyText(locale, '/source_fb775683a6e1b50ed9fd05b8', '漫剧素材'), family: 'independent-creation', status: 'released', charterPhase: 'C', sourcePolicy: 'independent-work', ownsRuntime: false, ownsMedia: true, maturityNote: formatProjectCopyText(locale, '/source_81f2769cd4d72ecf188da8f2', '一句话或小说来源冻结、系列与物料圣经、逐集剧本、分镜、双 Prompt IR、Seedance 逐镜执行包、Runway/LTX 适配包、质量门与不可变发布已形成闭环；不包含视频生成和成片制作。') }),
    entry({ id: 'authoring.nodes', label: formatProjectCopyText(locale, '/source_e8f2182c37586a27802ea44b', '节点创作'), family: 'authoring-view', status: 'preview', charterPhase: 'B', sourcePolicy: 'independent-work', ownsRuntime: false, ownsMedia: false, maturityNote: formatProjectCopyText(locale, '/source_fce4716c54aacea626640300', '已与分步骤领域后端同源；完整跨模式真实 UI 验收仍持续。') }),
    entry({ id: 'upper.ttrpg', label: formatProjectCopyText(locale, '/source_0f6269e3d60e6a02069ccd86', '跑团'), family: 'upper-product', status: 'preview', charterPhase: 'E', sourcePolicy: 'world-release-required', ownsRuntime: true, ownsMedia: true, maturityNote: formatProjectCopyText(locale, '/source_836ff039a4e204c841c815a6', '架构入口与既有功能可预览，玩法和多人体验尚未专项封板。') }),
    entry({ id: 'upper.character-interaction', label: formatProjectCopyText(locale, '/source_22b735e5c74bb1573b885323', '角色聊天'), family: 'upper-product', status: 'preview', charterPhase: 'E', sourcePolicy: 'world-release-required', ownsRuntime: true, ownsMedia: true, maturityNote: formatProjectCopyText(locale, '/source_e547479f1302d368b700dbd1', '冻结来源生产与运行纵切面可预览，完整长期体验待专项验收。') }),
    entry({ id: 'upper.ai-town', label: formatProjectCopyText(locale, '/source_97eb08285a3ab20069ed81e5', '后日谈 AI 小镇'), family: 'upper-product', status: 'preview', charterPhase: 'E', sourcePolicy: 'world-release-required', ownsRuntime: true, ownsMedia: true, maturityNote: formatProjectCopyText(locale, '/source_8427f12aed07e2fd56e6b7a4', '冻结来源生产、发布、单机运行与私域演化纵切面可预览；长期内容量与商业化媒资仍待专项验收。') }),
    entry({ id: 'upper.text-adventure', label: formatProjectCopyText(locale, '/source_fdd98c4e5429081e3775c316', '文字冒险'), family: 'upper-product', status: 'preview', charterPhase: 'E', sourcePolicy: 'world-release-required', ownsRuntime: true, ownsMedia: true, maturityNote: formatProjectCopyText(locale, '/source_350d9e42f9c4e5efab0720b0', '专业生产、媒资、发布与确定性运行纵切面可验证；真实模型内容质量、真人试玩和首个社区推荐成品仍待专项验收。') }),
    entry({ id: 'upper.avg', label: formatProjectCopyText(locale, '/source_249a90b07ed10bd0cd2bcc98', 'AVG'), family: 'upper-product', status: 'preview', charterPhase: 'E', sourcePolicy: 'world-release-required', ownsRuntime: true, ownsMedia: true, maturityNote: formatProjectCopyText(locale, '/source_7044629e8a56a10427e49f3f', '制作与运行基础可预览，真实视听资产和演出交付待专项验收。') }),
    entry({ id: 'upper.text-open-world', label: formatProjectCopyText(locale, '/source_78aae56382b0cb425ad90007', '文字开放世界'), family: 'upper-product', status: 'preview', charterPhase: 'E', sourcePolicy: 'world-release-required', ownsRuntime: true, ownsMedia: true, maturityNote: formatProjectCopyText(locale, '/source_6436a821524569eb9aca71c6', '正式生产引用封存世界版本；小说须先显式派生世界草稿、检查并封存。专属 Creator、确定性玩法、运行时 AI 与玩家端已有工程链路，仍待真实模型校准和真人双结局验收。') }),
    entry({ id: 'platform.marketplace', label: formatProjectCopyText(locale, '/source_80fffcfb010fe4af820375fa', '社区市场'), family: 'platform', status: 'experimental', charterPhase: 'F', sourcePolicy: 'distribution-bundle', ownsRuntime: false, ownsMedia: false, maturityNote: formatProjectCopyText(locale, '/source_de5b499fba02cc73e7c18595', '平台与商业化阶段后置，默认隐藏，仅允许本地显式研究。') }),
  ])
}

// Keep the canonical read model stable for headless callers and admission checks.
export const PRODUCT_CATALOG_V1 = productCatalogForLocaleV1()

export const PRODUCT_CATALOG_BY_ID_V1: ReadonlyMap<StoryForgeProductIdV1, ProductCatalogEntryV1> = new Map(
  PRODUCT_CATALOG_V1.map(item => [item.id, item] as const),
)

export function productSurfacesForLocaleV1(locale?: LangCode): readonly ProductSurfaceEntryV1[] {
  return Object.freeze([
    surface({ id: 'world-engine', label: formatProjectCopyText(locale, '/source_dc56e026267bb90e51406c01', '世界引擎'), productIds: ['world-engine'] }),
    surface({ id: 'independent-works', label: formatProjectCopyText(locale, '/source_564806e2aad1fc987356f525', '作品创作'), productIds: [
      'independent.longform', 'independent.shortform', 'independent.screenplay', 'independent.comic', 'independent.motion-drama',
    ] }),
    surface({ id: 'node-authoring', label: formatProjectCopyText(locale, '/source_e8f2182c37586a27802ea44b', '节点创作'), productIds: ['authoring.nodes'] }),
    surface({ id: 'ttrpg', label: formatProjectCopyText(locale, '/source_0f6269e3d60e6a02069ccd86', '跑团'), productIds: ['upper.ttrpg'] }),
    surface({ id: 'character-interaction', label: formatProjectCopyText(locale, '/source_1bf917721df977c38b607462', '角色互动'), productIds: ['upper.character-interaction'] }),
    surface({ id: 'ai-town', label: formatProjectCopyText(locale, '/source_97eb08285a3ab20069ed81e5', '后日谈 AI 小镇'), productIds: ['upper.ai-town'] }),
    surface({ id: 'text-games', label: formatProjectCopyText(locale, '/source_9733de2fab4031c455a6c5da', '文字游戏'), productIds: [
      'upper.text-adventure', 'upper.avg', 'upper.text-open-world',
    ] }),
    surface({ id: 'marketplace', label: formatProjectCopyText(locale, '/source_80fffcfb010fe4af820375fa', '社区市场'), productIds: ['platform.marketplace'] }),
  ])
}

// Keep the canonical read model stable for headless callers and admission checks.
export const PRODUCT_SURFACES_V1 = productSurfacesForLocaleV1()

export const PRODUCT_SURFACE_BY_ID_V1: ReadonlyMap<ProductSurfaceIdV1, ProductSurfaceEntryV1> = new Map(
  PRODUCT_SURFACES_V1.map(item => [item.id, item] as const),
)

export interface ProductEntryDecisionV1 {
  entry: ProductCatalogEntryV1
  channel: ProductCatalogChannelV1
  visible: boolean
  enterable: boolean
  badge: string | null
  blockers: string[]
}

export interface ProductSurfaceDecisionV1 {
  surface: ProductSurfaceEntryV1
  products: ProductEntryDecisionV1[]
  visible: boolean
  enterable: boolean
  badge: string | null
  blockers: string[]
}

export function evaluateProductEntryV1(input: {
  productId: StoryForgeProductIdV1
  channel: ProductCatalogChannelV1
  /** Explicit local opt-in is required for experimental research surfaces. */
  experimentalOptIn?: boolean
  locale?: LangCode
}): ProductEntryDecisionV1 {
  const entry = input.locale === undefined ? PRODUCT_CATALOG_BY_ID_V1.get(input.productId)
    : productCatalogForLocaleV1(input.locale).find(product => product.id === input.productId)
  if (!entry) throw ((sfErrorP017) => new SfProjectCopyError("/source_742fe3d5ba8e0d6406c9454f", `[product-catalog] 未登记产品：${sfErrorP017}`, {p0: sfErrorP017}))(`${(input.productId)}`)
  const local = input.channel === 'local-development' || input.channel === 'test'
  const released = entry.status === 'released'
  const experimentalAllowed = local && input.experimentalOptIn === true
  const visible = released
    || (local && (entry.status === 'preview' || entry.status === 'internal'))
    || (entry.status === 'experimental' && experimentalAllowed)
  const blockers = visible ? [] : [
    entry.status === 'experimental'
      ? formatProjectCopyText(input.locale, '/source_84e30f8314e7ae7926dbb209', '实验产品默认隐藏，需要本地显式启用。')
      : formatProjectCopyText(input.locale, '/source_d155635ac7518600802f7496', '该产品尚未发布，生产环境默认隐藏。'),
  ]
  return {
    entry,
    channel: input.channel,
    visible,
    enterable: visible,
    badge: released ? null : entry.status === 'preview' ? formatProjectCopyText(input.locale, '/source_619fb7e35e869bcdfa8e88d4', '预览') : entry.status === 'internal' ? formatProjectCopyText(input.locale, '/source_6f225eb36d6d4e6a281fa9dc', '内部') : formatProjectCopyText(input.locale, '/source_5e42855db36df8e95a65b4c8', '实验'),
    blockers,
  }
}

export function evaluateProductSurfaceV1(input: {
  surfaceId: ProductSurfaceIdV1
  channel: ProductCatalogChannelV1
  experimentalOptIn?: boolean
  locale?: LangCode
}): ProductSurfaceDecisionV1 {
  const surface = input.locale === undefined ? PRODUCT_SURFACE_BY_ID_V1.get(input.surfaceId)
    : productSurfacesForLocaleV1(input.locale).find(item => item.id === input.surfaceId)
  if (!surface) throw ((sfErrorP016) => new SfProjectCopyError("/source_48b85b6f24f4896745113dee", `[product-catalog] 未登记产品界面：${sfErrorP016}`, {p0: sfErrorP016}))(`${(input.surfaceId)}`)
  const products = surface.productIds.map(productId => evaluateProductEntryV1({
    productId,
    channel: input.channel,
    experimentalOptIn: input.experimentalOptIn,
    locale: input.locale,
  }))
  const visibleProducts = products.filter(item => item.visible)
  const nonReleasedVisible = visibleProducts.filter(item => item.entry.status !== 'released')
  return {
    surface,
    products,
    visible: visibleProducts.length > 0,
    enterable: visibleProducts.length > 0,
    badge: nonReleasedVisible.length === 0
      ? null
      : visibleProducts.length === 1
        ? nonReleasedVisible[0]?.badge ?? null
        : formatProjectCopyText(input.locale, '/source_21aa623d92018b3841c0cffd', `${nonReleasedVisible.length} 项预览`, { p0: nonReleasedVisible.length }),
    blockers: visibleProducts.length > 0
      ? []
      : products.flatMap(item => item.blockers),
  }
}

export function currentProductCatalogChannelV1(): ProductCatalogChannelV1 {
  if (typeof window === 'undefined') return 'test'
  const hostname = window.location.hostname.toLocaleLowerCase('en-US')
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]'
    ? 'local-development'
    : 'production'
}

export function currentExperimentalProductOptInV1(): boolean {
  if (typeof window === 'undefined') return false
  try { return window.localStorage.getItem('storyforge:experimental-products') === 'enabled' }
  catch { return false }
}

export function evaluateCurrentProductEntryV1(productId: StoryForgeProductIdV1, locale?: LangCode): ProductEntryDecisionV1 {
  return evaluateProductEntryV1({
    productId,
    channel: currentProductCatalogChannelV1(),
    locale,
    experimentalOptIn: currentExperimentalProductOptInV1(),
  })
}

/** A catalog admission never replaces owner, source, author or budget checks. */
export function assertCurrentProductEntryV1(productId: StoryForgeProductIdV1): ProductEntryDecisionV1 {
  const decision = evaluateCurrentProductEntryV1(productId)
  if (!decision.enterable) throw ((sfErrorP015, sfErrorP13) => new SfProjectCopyError("/source_02e1ef1e9561a2b137dd743c", `[product-catalog] ${sfErrorP015}：${sfErrorP13}`, {p0: sfErrorP015, p1: sfErrorP13}))(`${(productId)}`, `${(decision.blockers.join('；'))}`)
  return decision
}

/** Explicit identities only; a stored owner is not a maturity permission. */
export function productCatalogIdForWorkV1(work: {
  kind: WorkKind
  novelProfile: NovelWorkflowProfile | null
}): StoryForgeProductIdV1 {
  switch (work.kind) {
    case 'novel':
      if (work.novelProfile === 'long') return 'independent.longform'
      if (work.novelProfile === 'short') return 'independent.shortform'
      break
    case 'screenplay': return 'independent.screenplay'
    case 'comic': return 'independent.comic'
    case 'motion-drama': return 'independent.motion-drama'
    case 'avg': return 'upper.avg'
    case 'ttrpg': return 'upper.ttrpg'
    case 'ai-town': return 'upper.ai-town'
    case 'character-interaction': return 'upper.character-interaction'
  }
  throw ((sfErrorP014, sfErrorP12) => new SfProjectCopyError("/source_75c31102556dd5f86349a912", `[product-catalog] 未登记的作品分类：${sfErrorP014}/${sfErrorP12}`, {p0: sfErrorP014, p1: sfErrorP12}))(`${(work.kind)}`, `${(work.novelProfile)}`)
}

export function productCatalogIdForProductionV1(kind: ProductionProductKindV1): StoryForgeProductIdV1 {
  switch (kind) {
    case 'ttrpg': return 'upper.ttrpg'
    case 'character-interaction': return 'upper.character-interaction'
    case 'ai-town': return 'upper.ai-town'
    case 'text-adventure': return 'upper.text-adventure'
    case 'avg': return 'upper.avg'
    case 'text-open-world': return 'upper.text-open-world'
  }
  throw ((sfErrorP013) => new SfProjectCopyError("/source_c76dbcfda0551635fb82812a", `[product-catalog] 未登记的生产产品：${sfErrorP013}`, {p0: sfErrorP013}))(`${(String(kind))}`)
}

/** Navigation names are UI identities, never implicit catalog aliases. */
export function productCatalogIdForNavigationV1(id: string): StoryForgeProductIdV1 | null {
  switch (id) {
    case 'home': return null
    case 'world': return 'world-engine'
    case 'long': return 'independent.longform'
    case 'short': return 'independent.shortform'
    case 'script': return 'independent.screenplay'
    case 'comic': return 'independent.comic'
    case 'motion': return 'independent.motion-drama'
    case 'ttrpg': return 'upper.ttrpg'
    case 'chat': return 'upper.character-interaction'
    case 'town': return 'upper.ai-town'
    case 'adventure': return 'upper.text-adventure'
    case 'avg': return 'upper.avg'
    case 'openworld': return 'upper.text-open-world'
    case 'community': return 'platform.marketplace'
  }
  throw ((sfErrorP012) => new SfProjectCopyError("/source_b27dbd0c86814581d1dd353e", `[product-catalog] 未登记的导航产品：${sfErrorP012}`, {p0: sfErrorP012}))(`${(id)}`)
}

function validateProductCatalogV1(): void {
  const ids = new Set<string>()
  for (const item of PRODUCT_CATALOG_V1) {
    if (ids.has(item.id)) throw ((sfErrorP011) => new SfProjectCopyError("/source_39032cc9b0ad2f4fd43883ad", `[product-catalog] 重复产品 ID：${sfErrorP011}`, {p0: sfErrorP011}))(`${(item.id)}`)
    ids.add(item.id)
    if (!item.maturityNote.trim()) throw ((sfErrorP010) => new SfProjectCopyError("/source_e7ebf01a9a433e1d9d2691fe", `[product-catalog] ${sfErrorP010} 缺少成熟度边界说明`, {p0: sfErrorP010}))(`${(item.id)}`)
    if (item.family === 'world-engine' && (item.ownsRuntime || item.ownsMedia)) {
      throw new SfProjectCopyError("/source_0576e322b7f9cd83a23a3ef6", '[product-catalog] 世界引擎不得拥有 runtime 或产品媒资')
    }
    if (item.requiresWorldReference !== (item.sourcePolicy === 'world-release-required')) {
      throw ((sfErrorP09) => new SfProjectCopyError("/source_4561c34c8e5dbc98e4b48332", `[product-catalog] 来源策略与WorldReference投影不一致：${sfErrorP09}`, {p0: sfErrorP09}))(`${(item.id)}`)
    }
    if (item.family === 'world-engine' && item.sourcePolicy !== 'world-engine-content') {
      throw new SfProjectCopyError("/source_92626165f4a0756327f0e074", '[product-catalog] 世界引擎来源策略无效')
    }
    if ((item.family === 'independent-creation' || item.family === 'authoring-view')
      && item.sourcePolicy !== 'independent-work') {
      throw ((sfErrorP08) => new SfProjectCopyError("/source_95f1b5cd84522d269e7e5ffd", `[product-catalog] 独立创作来源策略无效：${sfErrorP08}`, {p0: sfErrorP08}))(`${(item.id)}`)
    }
    if (item.family === 'upper-product'
      && item.sourcePolicy !== 'world-release-required'
      && item.sourcePolicy !== 'world-release-or-novel') {
      throw ((sfErrorP07) => new SfProjectCopyError("/source_18bd89ebc64649f993305418", `[product-catalog] 上层产品来源策略无效：${sfErrorP07}`, {p0: sfErrorP07}))(`${(item.id)}`)
    }
    if (item.sourcePolicy === 'world-release-or-novel' && item.id !== 'upper.text-open-world') {
      throw ((sfErrorP06) => new SfProjectCopyError("/source_46f90ef865467caf3df473ba", `[product-catalog] 双来源策略只属于文字开放世界：${sfErrorP06}`, {p0: sfErrorP06}))(`${(item.id)}`)
    }
    if (item.family === 'platform' && item.sourcePolicy !== 'distribution-bundle') {
      throw ((sfErrorP05) => new SfProjectCopyError("/source_13c42bbb29f5c59a7d80d7a8", `[product-catalog] 平台来源策略无效：${sfErrorP05}`, {p0: sfErrorP05}))(`${(item.id)}`)
    }
  }
  const covered = new Set<StoryForgeProductIdV1>()
  for (const surface of PRODUCT_SURFACES_V1) {
    if (surface.productIds.length === 0) throw ((sfErrorP04) => new SfProjectCopyError("/source_13fd5f1ce77ca010f8caffea", `[product-catalog] ${sfErrorP04} 没有登记产品`, {p0: sfErrorP04}))(`${(surface.id)}`)
    for (const productId of surface.productIds) {
      if (!PRODUCT_CATALOG_BY_ID_V1.has(productId)) {
        throw ((sfErrorP03, sfErrorP1) => new SfProjectCopyError("/source_017575241bb11bb34e7269cf", `[product-catalog] ${sfErrorP03} 引用了未登记产品：${sfErrorP1}`, {p0: sfErrorP03, p1: sfErrorP1}))(`${(surface.id)}`, `${(productId)}`)
      }
      if (covered.has(productId)) throw ((sfErrorP02) => new SfProjectCopyError("/source_65f27e6ebeb03194a9c0c778", `[product-catalog] 产品被多个界面重复拥有：${sfErrorP02}`, {p0: sfErrorP02}))(`${(productId)}`)
      covered.add(productId)
    }
  }
  for (const item of PRODUCT_CATALOG_V1) {
    if (!covered.has(item.id)) throw ((sfErrorP0) => new SfProjectCopyError("/source_1ecb203f4c2a631929e8bcba", `[product-catalog] 产品没有界面归属：${sfErrorP0}`, {p0: sfErrorP0}))(`${(item.id)}`)
  }
}

validateProductCatalogV1()
