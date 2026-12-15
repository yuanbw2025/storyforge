import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import {db} from '../db/schema'
import {resolveScope, assertRecordInScope} from '../workspace/scope'
import {assertProductReleaseUnchanged, parseInteractionProductReleaseManifest} from '../product/releases'
import {exportProductDistributionBundleV2, importLocalProductBundleV1, verifyProductDistributionBundleV2,
  type LocalProductBundleInstallAuthorityV1, type ProductDistributionBundleV2} from '../product-platform/distribution-bundle'
import type {CharacterInteractionProductRuntimePackageV1, WorkspaceScope} from '../types'
import {chatReleasePreviewV1} from './release-preview'

export const CHAT_EXPERIENCE_FILE_LIMIT = 384 * 1024 * 1024
type Summary = ReturnType<typeof describeChatExperienceV1>
export interface ChatExperiencePackagePreviewV1 {
  title: string
  description: string
  bundleHash: string
  releaseHash: string
  releaseVersion: number
  summary: Summary
  existing: Array<{releaseId: number; localVersion: number; releaseHash: string; sameContent: boolean; summary: Summary | null; error: string | null}>
}
const previews = new WeakMap<ChatExperiencePackagePreviewV1, {scope: WorkspaceScope; bundle: ProductDistributionBundleV2; fingerprint: string}>()

// The preview fingerprint includes these original strings. Format them only at display time.
const story = new ProjectCopyText('/source_f9745f42fab109b41af500a5', '剧情互动')
const casual = new ProjectCopyText('/source_a47810ff83aaa3199fc949b0', '轻松伴聊')
const standard = new ProjectCopyText('/source_e4bf7df95192432d33b5a2c1', '普通互动')
export const packageIntegrityIssue = new ProjectCopyText('/source_d24369edbf9c3fe4c59ab889', '这个本地版本未通过完整性检查；安装不会覆盖它或它的存档')

export function chatPackageKindCopy(summary: Summary) {
  return [story, casual, standard].find(kind => kind.original === summary.kind)
}

export function describeChatExperienceV1(pkg: CharacterInteractionProductRuntimePackageV1) {
  const narrative = pkg.interaction.chatNarrative, permissions = narrative?.permissions
  return {
    opening: chatReleasePreviewV1(pkg),
    experienceInfo: pkg.interaction.chatExperienceInfo ?? null,
    kind: narrative ? permissions!.mode === 'story' ? story.original : casual.original : standard.original,
    actors: pkg.interaction.profiles.map(profile => ({key: profile.characterKey, name: profile.name})),
    media: (pkg.presentation?.assets ?? []).map(asset => ({name: asset.name, kind: asset.kind, license: asset.license, bytes: asset.byteSize})),
    credits: pkg.interaction.chatCardCredits?.characters.map(credit => ({
      name: pkg.interaction.profiles.find(profile => profile.participantKey === credit.participantKey)!.name,
      creator: credit.creator, version: credit.characterVersion,
    })) ?? [],
    triggers: permissions?.triggers ?? [],
    maxActions: permissions?.maxActionsPerTrigger ?? 0,
    newSituations: permissions?.allowActorSituationExpansion === true,
  }
}

async function chatScope(input: WorkspaceScope) {
  const scope = await resolveScope({scope: {...input}})
  if ((await db.works.get(scope.workId))?.kind !== 'character-interaction') throw new SfProjectCopyError("/source_deca537e80de3285fb15140d", '请选择角色聊天作品来安装体验包')
  return scope
}

/** Verify every byte locally, then expose only a player-safe description.
 * The hidden immutable package is retained only while this preview is alive. */
export async function previewChatExperiencePackageV1(input: {scope: WorkspaceScope; bytes: ArrayBuffer}): Promise<ChatExperiencePackagePreviewV1> {
  if (!input.bytes.byteLength || input.bytes.byteLength > CHAT_EXPERIENCE_FILE_LIMIT) throw new SfProjectCopyError("/source_8c085be5dabe10c3338af9bd", '体验包为空或超过 384 MiB')
  let value: unknown
  try {value = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(input.bytes))}
  catch {throw new SfProjectCopyError("/source_9fec17619315d6dcf2b78678", '体验包不是有效的 UTF-8 JSON 文件')}
  const scope = await chatScope(input.scope)
  const bundle = await verifyProductDistributionBundleV2(value)
  const manifest = bundle.productRelease.manifest
  const pkg = parseInteractionProductReleaseManifest(JSON.stringify(manifest))
  const releases = (await db.productReleases.where('workId').equals(scope.workId).toArray())
    .filter(row => row.productType === 'character-interaction' && row.productionKey === manifest.productionProvenance.productionKey)
    .sort((a, b) => b.version - a.version)
  const existing: ChatExperiencePackagePreviewV1['existing'] = []
  for (const row of releases) {
    if (!await assertRecordInScope(scope, 'productReleases', row, {owner: 'work'})) throw new SfProjectCopyError("/source_65b9a2a26ff4dca7bbb24149", '本地版本越过当前作品')
    let summary: Summary | null = null, error: string | null = null
    try {
      const verified = await assertProductReleaseUnchanged(row.id!)
      const manifest = JSON.parse(verified.manifestJson)
      if (verified.version !== manifest.lineage.releaseVersion || verified.productionKey !== manifest.productionProvenance.productionKey) {
        throw new SfProjectCopyError("/source_c4ef7fd6ee4d663ab4fb6758", '本机发行身份与冻结清单不一致')
      }
      summary = describeChatExperienceV1(parseInteractionProductReleaseManifest(verified.manifestJson))
    }
    catch {error = packageIntegrityIssue.original}
    existing.push({releaseId: row.id!, localVersion: row.version, releaseHash: row.contentHash, sameContent: row.contentHash === bundle.productRelease.contentHash, summary, error})
  }
  const preview = {title: pkg.definition.title, description: pkg.definition.description, bundleHash: bundle.bundleHash,
    releaseHash: bundle.productRelease.contentHash, releaseVersion: manifest.lineage.releaseVersion, summary: describeChatExperienceV1(pkg), existing}
  previews.set(preview, {scope, bundle, fingerprint: JSON.stringify(preview)})
  return preview
}

export async function installChatExperiencePackageV1(preview: ChatExperiencePackagePreviewV1, authority?: LocalProductBundleInstallAuthorityV1) {
  const saved = previews.get(preview)
  if (!saved || saved.fingerprint !== JSON.stringify(preview)) throw new SfProjectCopyError("/source_85a1b64f449b4e0524c4ef19", '安装预览已变化，请重新选择原体验包')
  const scope = await chatScope(saved.scope)
  return importLocalProductBundleV1({scope, bundle: saved.bundle, productType: 'character-interaction', authority})
}

export async function exportChatExperiencePackageV1(input: {scope: WorkspaceScope; productReleaseId: number}) {
  const releaseId = input.productReleaseId, scope = await chatScope(input.scope)
  const release = await assertProductReleaseUnchanged(releaseId)
  if (!await assertRecordInScope(scope, 'productReleases', release, {owner: 'work'}) || release.productType !== 'character-interaction') {
    throw new SfProjectCopyError("/source_95db670332d4b8f5a460e0da", '所选版本不属于当前角色聊天作品')
  }
  return exportProductDistributionBundleV2({scope, productReleaseId: releaseId})
}
