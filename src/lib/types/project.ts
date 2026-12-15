/** 作品创作状态。状态属于 Work，不属于 LocalWorkspace。 */
export type WorkStatus = 'drafting' | 'ongoing' | 'paused' | 'completed'

/** 作品状态标签 */
export const WORK_STATUS_LABELS: Record<WorkStatus, string> = {
  drafting:  '构思中',
  ongoing:   '连载中',
  paused:    '暂停',
  completed: '已完结',
}

/**
 * 流派标签（多选字符串）
 * 参考起点、纵横、晋江分类体系
 */
export const GENRE_OPTIONS = [
  // 玄幻
  { group: '玄幻', value: 'xuanhuan',       label: '玄幻' },
  { group: '玄幻', value: 'dongfang',       label: '东方玄幻' },
  { group: '玄幻', value: 'yishi',          label: '异世大陆' },
  { group: '玄幻', value: 'wangchao',       label: '王朝争霸' },
  { group: '玄幻', value: 'gaowu',          label: '高武世界' },
  // 仙侠
  { group: '仙侠', value: 'xianxia',        label: '仙侠' },
  { group: '仙侠', value: 'xiuzhen',        label: '修真文明' },
  { group: '仙侠', value: 'huanxiu',        label: '幻想修仙' },
  { group: '仙侠', value: 'gudian',         label: '古典仙侠' },
  // 武侠
  { group: '武侠', value: 'wuxia',          label: '武侠' },
  { group: '武侠', value: 'chuantong',      label: '传统武侠' },
  { group: '武侠', value: 'xiandaiwu',      label: '现代武侠' },
  // 科幻
  { group: '科幻', value: 'kehuan',         label: '科幻' },
  { group: '科幻', value: 'xingji',         label: '星际战争' },
  { group: '科幻', value: 'weilai',         label: '未来世界' },
  { group: '科幻', value: 'shikong',        label: '时空穿梭' },
  { group: '科幻', value: 'chaoji',         label: '超级科技' },
  { group: '科幻', value: 'moshi',          label: '末世危机' },
  // 奇幻
  { group: '奇幻', value: 'qihuan',         label: '奇幻' },
  { group: '奇幻', value: 'xifang',         label: '西方魔幻' },
  { group: '奇幻', value: 'shishi',         label: '史诗奇幻' },
  { group: '奇幻', value: 'heian',          label: '黑暗奇幻' },
  // 都市
  { group: '都市', value: 'dushi',          label: '都市' },
  { group: '都市', value: 'dushenghuo',     label: '都市生活' },
  { group: '都市', value: 'duyineng',       label: '都市异能' },
  { group: '都市', value: 'yule',           label: '娱乐明星' },
  { group: '都市', value: 'shangzhan',      label: '商战职场' },
  { group: '都市', value: 'yishu',          label: '异术超能' },
  // 历史
  { group: '历史', value: 'lishi',          label: '历史' },
  { group: '历史', value: 'jiakong',        label: '架空历史' },
  { group: '历史', value: 'zhuanji',        label: '历史传记' },
  { group: '历史', value: 'songmingqing',   label: '两宋元明' },
  { group: '历史', value: 'qinhan',         label: '秦汉三国' },
  // 游戏
  { group: '游戏', value: 'youxi',          label: '游戏' },
  { group: '游戏', value: 'youxiyijie',     label: '游戏异界' },
  { group: '游戏', value: 'dianjing',       label: '电子竞技' },
  { group: '游戏', value: 'xuni',           label: '虚拟网游' },
  // 轻小说
  { group: '轻小说', value: 'qingxiaoshuo', label: '轻小说' },
  { group: '轻小说', value: 'riben',        label: '日系轻小说' },
  { group: '轻小说', value: 'xueyuan',      label: '校园青春' },
  // 其他
  { group: '其他', value: 'xuanyi',         label: '悬疑灵异' },
  { group: '其他', value: 'zhentan',        label: '侦探推理' },
  { group: '其他', value: 'kongbu',         label: '恐怖惊悚' },
  { group: '其他', value: 'other',          label: '其他' },
] as const

export type { CommunityWorldLicense, CommunityWorldOrigin } from './world-sharing'

/**
 * ARCH-01: the product purpose of a LocalWorkspace.
 *
 * A workspace may contain an internal World row for ownership/scoping without
 * being a user-visible world-engine product.  Product identity must therefore
 * never be inferred from the mere existence of that row.
 */
export type WorkspacePurpose = 'independent-work' | 'world-engine'

/**
 * MASTER-0: project-owned rollout consent. These flags are deliberately part
 * of the portable project root so an export/import never silently widens or
 * loses the author's experimental capability choices.
 */
export interface ProductPlatformProjectOptInsV1 {
  productProductionV3?: boolean
  ttrpgAiGmExperimental?: boolean
}

/**
 * 本地工作区壳。
 *
 * 这里只保存稳定身份、产品目的、活动根指针和工作区级开关。作品标题、
 * 流派、状态、字数、封面、文风等内容只属于 Work，禁止在这里镜像。
 */
export interface Project {
  id?: number
  /** MEMORY-1: immutable portable identity for this LocalWorkspace. */
  workspaceUid: string
  /** ARCH-01: explicit product identity. */
  workspacePurpose: WorkspacePurpose
  /** 工作区显示名；切换或编辑 Work 不会改写它。 */
  name: string
  /** 是否启用多世界模式（默认 false） */
  enableMultiWorld?: boolean

  /** 当前 World/Work 指针；世界身份和版本只存在于 World/WorldRelease。 */
  activeWorldId: number | null
  activeWorkId: number | null

  /** 游戏平台的项目级显式授权；缺失与 false 等价。 */
  productPlatformOptIns?: ProductPlatformProjectOptInsV1

  createdAt: number        // timestamp
  updatedAt: number        // timestamp
}

export type WorkspaceDeletionTargetV1 = { kind: 'workspace' } | { kind: 'work'; workId: number }

export type WorkspaceDeletionBackupV1 =
  | { decision: 'downloaded'; sourceSha256: string; size: number }
  | { decision: 'already-backed-up' | 'confirmed-without-backup' | 'continued-after-download-failed' }

/** Local proof retained briefly after the deleted owner's data has gone. */
export interface WorkspaceDeletionReceiptV1 {
  id?: number
  operationId: string
  actorKey: string
  projectId: number
  workspaceUid: string
  target: WorkspaceDeletionTargetV1
  deleted: 'workspace' | 'work'
  activeWorkId: number | null
  detachedAdaptationCount?: number
  reviewedRevision: string
  backup: WorkspaceDeletionBackupV1
  committedAt: number
  expiresAt: number
}

/** A local proof of which native World Work became active in a confirmed change. */
export interface WorldWorkSelectionReceiptV1 {
  id?: number
  operationId: string
  actorKey: string
  projectId: number
  workspaceUid: string
  worldId: number
  worldCode: string
  previousWorkId: number
  action: 'create' | 'activate'
  work: Pick<import('./world-ownership').Work, 'code' | 'title' | 'kind' | 'status' | 'updatedAt'> & { id: number }
  committedAt: number
  expiresAt: number
}

export interface LibraryOpenItemV1 {
  itemType: 'work' | 'world'
  itemId: number
  projectId: number
  workspaceUid: string
  kind: string
  title: string
  updatedAt: number
  path: string
  worldCode?: string
  status?: WorkStatus
  currentVersion?: number
}

/** The project selection and the author window's navigation acknowledge separately. */
export interface LibraryOpenReceiptV1 {
  id?: number
  action: 'library-open'
  operationId: string
  actorKey: string
  item: LibraryOpenItemV1
  worldId: number
  worldCode: string
  workId: number
  workCode: string
  committedAt: number
  openedAt?: number
  expiresAt: number
}

export type NativeWorkSelectionReceiptV1 = WorldWorkSelectionReceiptV1 | LibraryOpenReceiptV1

/**
 * 创建工作区时一次性收集工作区和初始 Work 的输入；创建边界会把字段分别
 * 写入各自 owner，绝不把 Work 字段复制到 Project。
 */
export interface CreateWorkspaceInput {
  workspaceUid?: string
  workspacePurpose?: WorkspacePurpose
  name: string
  genres: string[]
  customGenre?: string
  status: WorkStatus
  description: string
  targetWordCount: number
  coverImage?: string
  writingStyleId?: string
  methodologyId?: string
  enableMultiWorld?: boolean
  includeCultivationProgressInAI?: boolean
  activeCharacterDrivenPlanId?: number | null
  productPlatformOptIns?: ProductPlatformProjectOptInsV1
}
