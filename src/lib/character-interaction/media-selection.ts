import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {FrozenInteractionRuntimeV2, FrozenRuntimeMediaAssetV2} from '../types'
import {canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash} from '../product-production/hash'
import {freezeProductMediaAsset} from '../product-production/media-contracts'
import {createInitialInteractionState} from './runtime'
import {parseChatMediaBindingsV1, parseChatMediaBindingShapeV1, type ChatMediaBindingsV1} from './media-contract'

/** Author inspection input only. This includes private narrative content and
 * must not become an image-provider prompt or a player-readable artifact. */
export interface ChatMediaReviewSourceV1 {
  schema: 'storyforge.chat-media-review-source'
  version: 1
  interaction: FrozenInteractionRuntimeV2
  assets: FrozenRuntimeMediaAssetV2[]
}
export interface ChatMediaSelectionV1 {
  schema: 'storyforge.chat-media-selection'
  version: 1
  sourceHash: string
  bindings: ChatMediaBindingsV1
  authorCommandId: string
}
export interface ChatMediaSelectionRequestV1 {sourceHash: string; bindings: ChatMediaBindingsV1}
export interface ChatMediaProductionDecisionV1 extends ChatMediaSelectionRequestV1 {buildNumber: number; controlEpoch: number}
function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_1c5aa9f330fa8b97f47f0dbf", `[chat-media-selection] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
function exact(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join(',') !== [...keys].sort().join(',')) fail(new SfProjectCopyText("/source_fb750c63bf620eaf155039bf",'图片确认字段无效'))
  return value as Record<string, unknown>
}
function commandId(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim() || value.length > 200) fail(new SfProjectCopyText("/source_2d7671093e6bcf1363d4cc18",'缺少明确的作者确认命令'))
}
export function parseChatMediaSelectionRequestV1(value: unknown): ChatMediaSelectionRequestV1 {
  const row = exact(value, ['sourceHash', 'bindings'])
  if (!isSha256Hash(row.sourceHash)) fail(new SfProjectCopyText("/source_2a673677a637b8e3493e8d08",'图片选择需要精确的来源 hash'))
  return {sourceHash: row.sourceHash, bindings: parseChatMediaBindingShapeV1(row.bindings)}
}
export function parseChatMediaProductionDecisionV1(value: unknown): ChatMediaProductionDecisionV1 {
  const row = exact(value, ['buildNumber', 'controlEpoch', 'sourceHash', 'bindings'])
  if (!Number.isSafeInteger(row.buildNumber) || Number(row.buildNumber) < 1
    || !Number.isSafeInteger(row.controlEpoch) || Number(row.controlEpoch) < 0) fail(new SfProjectCopyText("/source_b4defffb0d11189c065656ab",'图片确认需要当前制作版本与运行轮次'))
  return {buildNumber: Number(row.buildNumber), controlEpoch: Number(row.controlEpoch),
    ...parseChatMediaSelectionRequestV1({sourceHash: row.sourceHash, bindings: row.bindings})}
}

/** The native review proposes uses for the exact production images. The author still confirms the bindings. */
export function suggestChatMediaBindingsV1(source: ChatMediaReviewSourceV1) {
  return parseChatMediaBindingsV1({schema: 'storyforge.chat-media', version: 1,
    participants: source.interaction.profiles.flatMap(profile => {
      const assets = source.assets.filter(asset => ['character-pose', 'character-expression'].includes(asset.kind)
        && [profile.characterKey, profile.participantKey].includes(asset.characterTag))
      if (!assets.length) return []
      if (assets.length !== 1) throw new SfProjectCopyError('/source_5e82bfa6f6e0865cb149aa61', '同一角色有多张图片，需要重新检查当前制作')
      return [{participantKey: profile.participantKey, avatarAssetKey: assets[0].assetKey, portraitAssetKey: assets[0].assetKey}]
    }),
    scenes: source.interaction.sceneTemplates.flatMap(scene => {
      const assets = source.assets.filter(asset => asset.kind === 'background' && asset.sceneTag === scene.sceneKey)
      if (!assets.length) return []
      if (assets.length !== 1) throw new SfProjectCopyError('/source_ded06c9405016212be55fa47', '同一场景有多张背景，需要重新检查当前制作')
      return [{sceneKey: scene.sceneKey, location: scene.location, backgroundAssetKey: assets[0].assetKey}]
    }),
  }, source.interaction, source.assets)
}

/** Build/epoch, artifact acceptance, original bytes and permission are checked
 * by the existing production command boundary; a hash is not authorization. */
export function createChatMediaReviewSourceV1(interaction: FrozenInteractionRuntimeV2, assets: readonly FrozenRuntimeMediaAssetV2[]): ChatMediaReviewSourceV1 {
  createInitialInteractionState(interaction)
  if (!assets.length || assets.length > 256) fail(new SfProjectCopyText("/source_7f67475953a5c55e30b69f32",'待确认图片数量无效'))
  const catalog = assets.map(asset => {
    const frozen = {...freezeProductMediaAsset(asset), blobContentHash: asset.blobContentHash}
    if (!isSha256Hash(asset.blobContentHash) || asset.contentHash !== asset.blobContentHash
      || canonicalProductProductionJsonV2(asset) !== canonicalProductProductionJsonV2(frozen)) fail(new SfProjectCopyText("/source_cbe0f549eab99f8aa1babf2a",'图片目录与原始字节标识不一致'))
    if (!['character-pose', 'character-expression', 'background'].includes(asset.kind)
      || !['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'].includes(asset.mimeType)
      || !asset.source || !asset.license || !asset.altText
      || !Number.isSafeInteger(asset.width) || !Number.isSafeInteger(asset.height) || asset.width! < 1 || asset.height! < 1
      || asset.byteSize < 1 || asset.durationMs !== null) fail(new SfProjectCopyText("/source_1a721a326ae63499a14c223f",'待确认图片缺少有效类型、尺寸、说明或许可'))
    return frozen
  }).sort((a, b) => a.assetKey < b.assetKey ? -1 : a.assetKey > b.assetKey ? 1 : 0)
  if (new Set(catalog.map(a => a.assetKey)).size !== catalog.length) fail(new SfProjectCopyText("/source_ceb51b65ba1495e8f4945233",'待确认图片标识重复'))
  // A replacement confirmation binds the current content/catalog rather than
  // recursively binding a previous presentation decision.
  const {chatMedia: _previousBinding, ...content} = interaction
  return structuredClone({schema: 'storyforge.chat-media-review-source', version: 1, interaction: content, assets: catalog})
}

/** Call only after an explicit author command. Merely reading the source or
 * rendering previews cannot produce this selection. No DB writes occur here. */
export async function confirmChatMediaSelectionV1(input: {
  source: ChatMediaReviewSourceV1; submitted: {sourceHash: string; bindings: unknown}; authorCommandId: string
}): Promise<ChatMediaSelectionV1> {
  commandId(input.authorCommandId)
  const submitted = parseChatMediaSelectionRequestV1(input.submitted), authorCommandId = input.authorCommandId
  const source = parseChatMediaReviewSourceV1(input.source)
  if (!isSha256Hash(submitted.sourceHash) || await hashProductProductionValueV2(source) !== submitted.sourceHash) fail(new SfProjectCopyText("/source_1359d92718395b23bb40149e",'人物、场景、图片或许可已变化，请重新查看并确认'))
  return {schema: 'storyforge.chat-media-selection', version: 1, sourceHash: submitted.sourceHash,
    bindings: parseChatMediaBindingsV1(submitted.bindings, source.interaction, source.assets), authorCommandId}
}
export function parseChatMediaReviewSourceV1(value: unknown): ChatMediaReviewSourceV1 {
  const row = exact(value, ['schema', 'version', 'interaction', 'assets'])
  if (row.schema !== 'storyforge.chat-media-review-source' || row.version !== 1 || !Array.isArray(row.assets)) fail(new SfProjectCopyText("/source_040a445e8ada0b3805a73722",'图片审查来源无效'))
  const source = createChatMediaReviewSourceV1(row.interaction as FrozenInteractionRuntimeV2, row.assets as FrozenRuntimeMediaAssetV2[])
  if (canonicalProductProductionJsonV2(source) !== canonicalProductProductionJsonV2(value)) fail(new SfProjectCopyText("/source_024f28f3730a4154ed2a87d1",'图片审查来源不是冻结的标准目录'))
  return source
}

/** Assembly must supply the exact original request from its verified durable
 * command evidence, not from this candidate. An ID alone cannot bind choices. */
export async function readConfirmedChatMediaV1(value: unknown, source: ChatMediaReviewSourceV1, expectedAuthorCommand: {
  commandId: string; submitted: ChatMediaSelectionRequestV1
}): Promise<ChatMediaBindingsV1> {
  const row = exact(value, ['schema', 'version', 'sourceHash', 'bindings', 'authorCommandId'])
  exact(expectedAuthorCommand, ['commandId', 'submitted']); commandId(expectedAuthorCommand.commandId)
  const submitted = parseChatMediaSelectionRequestV1({sourceHash: row.sourceHash, bindings: row.bindings})
  if (row.schema !== 'storyforge.chat-media-selection' || row.version !== 1 || row.authorCommandId !== expectedAuthorCommand.commandId
    || canonicalProductProductionJsonV2(submitted) !== canonicalProductProductionJsonV2(parseChatMediaSelectionRequestV1(expectedAuthorCommand.submitted))) fail(new SfProjectCopyText("/source_80012a8cd3b8f8cf9be163d1",'图片确认与作者命令不一致'))
  const confirmed = await confirmChatMediaSelectionV1({source, submitted, authorCommandId: expectedAuthorCommand.commandId})
  return structuredClone(confirmed.bindings)
}
