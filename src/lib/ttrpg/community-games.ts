import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import { importCommunityProductDistributionV1, verifyProductDistributionBundleV2, type ProductDistributionBundleV2 } from '../product-platform/distribution-bundle'
import { createWorkspaceForProductDistributionV1 } from '../product-platform/workspace-install'
import { createProductRuntimeInstance } from '../product/runtime-instances'
import { resolveScope } from '../workspace/scope'

export interface CommunityTtrpgGameV1 {
  key: string; title: string; tagline: string; description: string; coverPath: string | null;
  bundlePath: string; bundleHash: string; minutes: number; playerCount: string; version: string;
}
export function parseCommunityTtrpgCatalogV1(value: unknown): CommunityTtrpgGameV1[] {
  const row = value as { schema?: string; version?: number; games?: CommunityTtrpgGameV1[] }
  if (!row || row.schema !== 'storyforge.community-ttrpg-catalog' || row.version !== 1 || !Array.isArray(row.games) || row.games.length > 100)
    throw new SfProjectCopyError("/source_92b240dd314055d67f09aa14", '社区游戏目录无效')
  const keys = new Set<string>()
  for (const game of row.games) {
    if (!/^[a-z0-9][a-z0-9.-]{0,99}$/.test(game.key) || keys.has(game.key) || !/^[a-f0-9]{64}$/.test(game.bundleHash)
      || !/^games\/[a-z0-9./-]+\.json$/.test(game.bundlePath) || game.bundlePath.includes('..')
      || (game.coverPath !== null && (!/^games\/[a-z0-9./-]+\.(png|webp|jpg)$/.test(game.coverPath) || game.coverPath.includes('..')))
      || !Number.isSafeInteger(game.minutes) || game.minutes < 5 || game.minutes > 1000
      || [game.title, game.tagline, game.description, game.playerCount, game.version].some(value => typeof value !== 'string' || !value.trim() || value.length > 4000))
      throw new SfProjectCopyError("/source_11eadf1b07a2a82115804256", '社区游戏的版本、地址或说明无效')
    keys.add(game.key)
  }
  return structuredClone(row.games)
}
export async function readCommunityTtrpgCatalogV1(signal?: AbortSignal) {
  const response = await fetch(`${import.meta.env.BASE_URL}games/catalog.json`, { signal })
  if (!response.ok) throw new SfProjectCopyError("/source_42e03ba7239a614987d0dfd7", '暂时无法读取社区游戏目录')
  const raw = await response.text()
  if (raw.length > 500_000) throw new SfProjectCopyError("/source_eec0851d5b64cda39862dddf", '社区游戏目录超出大小限制')
  return parseCommunityTtrpgCatalogV1(JSON.parse(raw))
}
export async function readCommunityTtrpgBundleV1(game: CommunityTtrpgGameV1, signal?: AbortSignal): Promise<ProductDistributionBundleV2> {
  game = structuredClone(game)
  const response = await fetch(`${import.meta.env.BASE_URL}${game.bundlePath}`, { signal })
  if (!response.ok) throw new SfProjectCopyError("/source_bcd63afd5e08d100d784ed21", '游戏内容暂时不可用，请稍后重试')
  const raw = await response.text()
  if (raw.length > 64_000_000) throw new SfProjectCopyError("/source_b04f4d8745aa9e317ea59183", '社区游戏超过当前入口的 64MB 限制')
  const bundle = await verifyProductDistributionBundleV2(JSON.parse(raw))
  if (bundle.bundleHash !== game.bundleHash || bundle.productRelease.manifest.productType !== 'ttrpg') throw new SfProjectCopyError("/source_4de381ce0493502c8cc76288", '游戏内容与目录中的冻结版本不一致')
  return bundle
}
const starts = new Map<string, Promise<number>>()
/** The click creates a product-owned local copy and a separate runtime; no authored world is imported. */
export async function startCommunityTtrpgGameV1(game: CommunityTtrpgGameV1, bundle: ProductDistributionBundleV2): Promise<number> {
  game = structuredClone(game)
  bundle = structuredClone(bundle)
  if (starts.has(game.key)) return starts.get(game.key)!
  const start = async () => {
    const verified = await verifyProductDistributionBundleV2(bundle)
    if (verified.bundleHash !== game.bundleHash || verified.productRelease.manifest.productType !== 'ttrpg') throw new SfProjectCopyError("/source_f24b3fbc01f460c049da476f", '社区游戏版本不匹配')
    let release = await db.productReleases.where('contentHash').equals(verified.productRelease.contentHash)
      .filter(row => row.distributionProvenance?.source === 'community-bundle').first()
    const scope = release ? await resolveScope({ scope: { projectId: release.projectId, workId: release.workId, worldId: release.worldId } })
      : (await createWorkspaceForProductDistributionV1({ name: getProjectCopy().text('/source_660af84ac2e353f0a718b17e', { p0: String(game.title) }), description: getProjectCopy().text('/source_3adfff92ea21734999bef1ea'), genres: ['interactive-fiction'],
        status: 'drafting', targetWordCount: 1 }, { bundle: verified, expectedBundleHash: game.bundleHash, expectedProductType: 'ttrpg' })).workspace.scope
    release ??= await importCommunityProductDistributionV1({ scope, bundle: verified, catalogKey: game.key,
      license: { licenseId: 'MIT', licenseVersion: '1', allowOfflineExport: true, allowRemix: true, commercialReuse: true,
        requiresAttribution: true, termsUrl: 'https://github.com/yuanbw2025/storyforge/blob/main/LICENSE' }, attribution: ['StoryForge 社区原创游戏'] })
    const session = await createProductRuntimeInstance({ scope, kind: 'ttrpg', title: `${game.title} · ${new Date().toLocaleDateString('zh-CN')}`,
      productSource: { kind: 'release', productReleaseId: release.id! } })
    return session.id!
  }
  const promise = (async () => typeof navigator !== 'undefined' && navigator.locks?.request
    ? await navigator.locks.request(`storyforge-community-start-${game.key}`, start) : await start())()
  starts.set(game.key, promise)
  try { return await promise } finally { starts.delete(game.key) }
}
