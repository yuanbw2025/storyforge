import { ProjectCopyError as SfProjectCopyError } from '../../i18n/project-copy-value'
import { parseProductProductionPlanV3 } from '../product-production/plan'
import { verifyProductRuntimeSource } from '../product-production/preview-source'
import { readProductProductionDetailsV1, type ProductProductionReviewArtifactV1 } from '../product-production/service'
import type { FrozenInteractionRuntimeV2, ProductRuntimePackageV1, WorkspaceScope } from '../types'
import type { ChatMediaBindingsV1 } from './media-contract'
import { parseChatSituationCandidatesV1, type ChatNarrativeProductionSourceV1 } from './narrative-production'
import { CHAT_OPENING_REVIEW_KEY, minimumChatOpeningReviewVersionV1, readChatOpeningReviewV1 } from './situation-production-review'

export async function readChatAuthorBuildV1(scope: WorkspaceScope, productionId: number) {
  const details = await readProductProductionDetailsV1(scope, productionId, ['character-interaction'])
  const build = details.build
  if (!build?.id || !build.previewManifestJson || !build.previewHash) return { details, preview: null }
  const verified = await verifyProductRuntimeSource({ scope, source: { kind: 'build', productBuildId: build.id, expectedPreviewHash: build.previewHash } })
  if (verified.runtimePackage.version !== 1 || verified.runtimePackage.productType !== 'character-interaction') {
    throw new SfProjectCopyError('/source_c51de580fe7ea970ab08058e', '当前版本不属于角色聊天作品。')
  }
  return { details, preview: { buildId: build.id, previewHash: build.previewHash, package: verified.runtimePackage } }
}

export function describeChatMediaUsesV1(interaction: FrozenInteractionRuntimeV2, bindings: ChatMediaBindingsV1, assetKey: string) {
  const characters = bindings.participants.flatMap(binding => {
    const name = interaction.profiles.find(profile => profile.participantKey === binding.participantKey)?.name ?? binding.participantKey
    return [
      ...(binding.avatarAssetKey === assetKey ? [{ kind: 'avatar' as const, subject: name }] : []),
      ...(binding.portraitAssetKey === assetKey ? [{ kind: 'portrait' as const, subject: name }] : []),
    ]
  })
  return [...characters, ...bindings.scenes.filter(scene => scene.backgroundAssetKey === assetKey)
    .map(scene => ({ kind: 'background' as const, subject: scene.location }))]
}

export function describeChatBuildMediaV1(pkg: ProductRuntimePackageV1) {
  const interaction = pkg.interaction
  const bindings = interaction?.chatMedia
  const assets = (pkg.presentation?.assets ?? []).map(asset => ({ asset,
    uses: interaction && bindings ? describeChatMediaUsesV1(interaction, bindings, asset.assetKey) : [] }))
  return { bindings: bindings ?? null, assets }
}

export function readChatBuildOpeningChoicesV1(artifacts: readonly ProductProductionReviewArtifactV1[], planJson?: string) {
  const sources = artifacts.filter(artifact => artifact.artifactKey === 'design.game')
  const candidates = artifacts.filter(artifact => artifact.artifactKey === 'content.chat-candidates')
  if (sources.length !== 1 || candidates.length !== 1) throw new SfProjectCopyError('/source_30fe05ac5a39865aae669a53', '情境候选尚未加载完整，请重新打开制作页。')
  const content = sources[0].payload as ChatNarrativeProductionSourceV1
  const parsed = parseChatSituationCandidatesV1(candidates[0].payload, content)
  const authorTask = planJson ? parseProductProductionPlanV3(planJson).tasks.find(task => task.taskKey === 'content.chat-author-gate') : null
  const minimumVersion = minimumChatOpeningReviewVersionV1(authorTask?.acceptanceGateIds ?? [])
  const required = minimumVersion > 1 || !!authorTask?.inputArtifactKeys.includes(CHAT_OPENING_REVIEW_KEY)
  const reports = artifacts.filter(artifact => artifact.artifactKey === CHAT_OPENING_REVIEW_KEY)
  if (reports.length > 1 || required && reports.length !== 1) throw new SfProjectCopyError('/source_ff43b4a20c39ddb977014b49', '开场叙事审查尚未完整加载，请重新打开制作页。')
  const sourceHash = sources[0].contentHash, candidatesHash = candidates[0].contentHash
  const review = reports.length ? readChatOpeningReviewV1(reports[0].payload, { source: content, candidates: parsed, sourceHash, candidatesHash }) : null
  if (review && review.version < minimumVersion) throw new SfProjectCopyError('/source_f0454b17695219efb1ae3613', '当前开场需要带行动与背景依据的新审查，请完成制作后再选择。')
  return { sourceHash, candidatesHash, content, options: parsed.options, review }
}
