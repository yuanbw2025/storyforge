import {claimComicImageRequestV1} from './image-request-guard'
import { nanoid } from 'nanoid'
import { inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import type {
  AdaptationProject,
  AIConfig,
  ComicMediaAsset,
  ComicMediaAssetRole,
  ComicPanel,
  ComicVisualSubject,
  MediaRightsV1,
  WorkspaceScope,
} from '../types'
import { resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { assertComicMediaAssetV1 } from './contracts'
import { imageBindingFromAIConfigV1, createMediaProviderReceiptV1, OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1, resolveOpenAICompatibleImageSizeV1 } from '../media/capability'
import {
  finalizePendingMediaBlobDeletionV1,
  markUnreferencedMediaBlobForDeletionV1,
  mediaBlobDataUrlV1,
  prepareMediaBlobV1,
  putPreparedMediaBlobV1,
  readVerifiedMediaBlobV1,
} from '../media/blob-store'
import { requestOpenAICompatibleImagesV1 } from '../media/transport'
import { comicMediaRemovalTransactionTablesV1, removeComicMediaRowsInTransactionV1 } from './media-lifecycle'
import type { ComicEditorCommitV1 } from './service'
import { assertMediaRightsV1 } from '../media/rights'

async function requireComicRoot(scope: WorkspaceScope, requireEditable = false) {
  const root = await db.adaptationProjects.where('workId').equals(scope.workId).first()
  if (!root?.id || root.medium !== 'comic' || root.projectId !== scope.projectId || root.worldId !== scope.worldId) throw new Error('[media] 当前 Work 不是有效漫画改编')
  if (requireEditable && root.status === 'complete') throw new Error('[media] 漫画已正式完稿；请先重新打开审校')
  return root
}

function roleForSubject(subject: ComicVisualSubject): ComicMediaAssetRole {
  if (subject.kind === 'character') return 'character-sheet'
  if (subject.kind === 'location') return 'location-sheet'
  if (subject.kind === 'prop') return 'prop-sheet'
  return 'style-reference'
}

function promptList(label: string, values: string[]): string {
  return values.length ? `${label}: ${values.join(', ')}` : ''
}

function subjectStudyPlan(kind: ComicVisualSubject['kind']): string {
  if (kind === 'character') return 'Show the exact same character in front, three-quarter, profile, and full-body turnaround views, plus two controlled expression or identifying-detail studies.'
  if (kind === 'location') return 'Show the exact same location in an establishing view, reverse view, key approach, functional interior angle, and material or landmark detail. Preserve one coherent floor plan, scale, entrances, and landmarks across every view.'
  if (kind === 'prop') return 'Show the exact same prop in front, side, rear, and three-quarter orthographic views, plus one in-use scale view and one construction or mechanism detail.'
  return 'Show one coherent visual language applied to the same neutral narrative motif at wide, medium, and close-up scale, plus line, value, texture, and palette studies. Preserve one consistent finish rather than unrelated samples.'
}

function subjectCandidateSize(kind: ComicVisualSubject['kind']): { width: 1024 | 1536; height: 1024 | 1536 } {
  return kind === 'character' ? { width: 1024, height: 1536 } : { width: 1536, height: 1024 }
}

export function compileComicPanelImagePromptV2(input: {
  root: AdaptationProject
  pagePanels: ComicPanel[]
  panel: ComicPanel
  subjects: ComicVisualSubject[]
}): string {
  if (!input.root.visualBible) throw new Error('[media] 缺少已确认视觉圣经')
  const sorted = [...input.pagePanels].sort((left, right) => left.order - right.order)
  const index = sorted.findIndex(row => row.stableKey === input.panel.stableKey)
  const previous = index > 0 ? sorted[index - 1] : null
  const next = index >= 0 ? sorted[index + 1] ?? null : null
  const subjectKeys = new Set([
    ...(input.panel.subjectStates ?? []).map(row => row.subjectKey),
    ...(input.panel.continuityRefs ?? []).map(row => row.subjectKey),
  ])
  const subjectByKey = new Map(input.subjects.map(subject => [subject.stableKey, subject]))
  const subjectBlocks = [...subjectKeys].map(key => {
    const subject = subjectByKey.get(key)
    const state = input.panel.subjectStates?.find(row => row.subjectKey === key)
    const continuity = input.panel.continuityRefs?.find(row => row.subjectKey === key)
    if (!subject) return ''
    return [
      `- ${subject.kind.toUpperCase()} ${subject.label} [${subject.stableKey}]`,
      `  identity: ${subject.design.description}`,
      subject.design.silhouette ? `  silhouette: ${subject.design.silhouette}` : '',
      subject.design.facialFeatures ? `  face: ${subject.design.facialFeatures}` : '',
      subject.design.hairAndCostume ? `  canonical hair/costume: ${subject.design.hairAndCostume}` : '',
      promptList('  distinguishing marks', subject.design.distinguishingMarks),
      promptList('  materials', subject.design.materials),
      promptList('  never change', subject.design.prohibitedChanges),
      state ? `  this panel state: costume=${state.costume || 'canonical'}; condition=${state.condition || 'unchanged'}; props=${state.props.join(', ') || 'none'}; position=${state.position || 'as composed'}` : '',
      continuity?.note ? `  continuity lock: ${continuity.note}` : '',
    ].filter(Boolean).join('\n')
  }).filter(Boolean)
  const protectedAreas = (input.panel.protectedAreas ?? []).map((frame, protectedIndex) => `- area ${protectedIndex + 1}: x=${frame.x.toFixed(3)}, y=${frame.y.toFixed(3)}, width=${frame.width.toFixed(3)}, height=${frame.height.toFixed(3)}`)
  const prompt = [
    'PRODUCTION TASK: FINISHED SEQUENTIAL ART COMIC PANEL',
    'Create one polished, publication-ready comic panel, not a concept sheet, storyboard collage, poster, cover, or multi-panel page.',
    '',
    'FROZEN STORY MOMENT',
    `Narrative function: ${input.panel.narrativeFunction || 'story progression'}`,
    `Depict exactly one frozen instant: ${input.panel.moment || input.panel.action}`,
    `Visible action: ${input.panel.action}`,
    '',
    'CAMERA AND COMPOSITION',
    `Shot: ${input.panel.shot.size}; angle: ${input.panel.shot.angle}; camera energy: ${input.panel.shot.movement}`,
    `Composition contract: ${input.panel.shot.composition || 'clear focal hierarchy with readable silhouettes'}`,
    `Panel aspect ratio: ${(input.panel.frame.width / input.panel.frame.height).toFixed(3)}:1; compose for this exact crop, with foreground, midground, and background separation where appropriate.`,
    `Reading direction: ${input.root.targetSpec.readingDirection.toUpperCase()}. Lead the eye toward the next panel without adding arrows or interface graphics.`,
    `Target finish: ${input.root.targetSpec.colorMode}; ${input.root.targetSpec.artStyleBrief}.`,
    '',
    'PANEL SEQUENCE CONTEXT — continuity only, do not combine moments',
    `Previous panel: ${previous ? previous.moment || previous.action : 'page opening'}`,
    `Next panel: ${next ? next.moment || next.action : 'page ending'}`,
    '',
    'LOCKED SUBJECT IDENTITIES',
    subjectBlocks.join('\n') || '- No registered subject; follow the frozen story moment.',
    '',
    'LETTERING SAFE AREAS',
    protectedAreas.join('\n') || '- No reserved lettering area.',
    protectedAreas.length ? 'Keep these normalized regions calm and low-detail for local lettering, but do not draw empty balloons or boxes.' : '',
    '',
    'STYLE BIBLE',
    `Art direction: ${input.root.visualBible.artDirection}`,
    `Linework: ${input.root.visualBible.linework}`,
    promptList('Palette', input.root.visualBible.palette),
    `Lighting: ${input.root.visualBible.lighting}`,
    `Period and materials: ${input.root.visualBible.periodAndMaterials}`,
    promptList('Camera language', input.root.visualBible.cameraLanguage),
    promptList('Forbidden depictions', input.root.visualBible.prohibitedDepictions),
    input.panel.visualPrompt ? `Panel-specific direction: ${input.panel.visualPrompt}` : '',
    '',
    'OUTPUT RULES',
    'Professional finished sequential art, decisive values, readable silhouette at thumbnail size, controlled detail, coherent anatomy, natural acting, stable faces and costumes, cinematic depth, clean crop.',
    'Include only story-required subjects. Do not duplicate named characters or props. Keep important faces, hands, and story clues clear of crop edges and lettering-safe regions.',
    'No text, no letters, no speech balloons, no captions, no sound-effect typography, no watermark, no signature, no logo, no UI, no panel border, no contact sheet, no split screen, no collage.',
    input.panel.negativePrompt ? `Additional negative constraints: ${input.panel.negativePrompt}` : '',
  ].filter(line => line !== '').join('\n')
  if (prompt.length > 16_000) throw new Error('[media] 编译后的漫画格 Prompt 超过 provider 上限')
  return prompt
}

export function compileComicSubjectReferencePromptV2(root: AdaptationProject, subject: ComicVisualSubject): string {
  if (!root.visualBible) throw new Error('[media] 缺少已确认视觉圣经')
  const prompt = [
    'PRODUCTION TASK: PROFESSIONAL COMIC VISUAL DEVELOPMENT SHEET',
    `Create one clean reference sheet for the exact same ${subject.kind}: ${subject.label}.`,
    subjectStudyPlan(subject.kind),
    'This is a reusable production reference, not a dramatic story scene, cover, poster, or unrelated image collection.',
    `Identity: ${subject.design.description}`,
    subject.design.silhouette ? `Silhouette: ${subject.design.silhouette}` : '',
    subject.design.facialFeatures ? `Facial features: ${subject.design.facialFeatures}` : '',
    subject.design.hairAndCostume ? `${subject.kind === 'character' ? 'Canonical hair and costume' : 'Canonical construction and appearance'}: ${subject.design.hairAndCostume}` : '',
    promptList('Subject palette', subject.design.palette),
    promptList('Materials', subject.design.materials),
    promptList('Distinguishing marks', subject.design.distinguishingMarks),
    promptList('Never change', subject.design.prohibitedChanges),
    `Art direction: ${root.visualBible.artDirection}`,
    `Target finish: ${root.targetSpec.colorMode}; ${root.targetSpec.artStyleBrief}.`,
    `Linework: ${root.visualBible.linework}`,
    `Lighting: neutral studio lighting that preserves ${root.visualBible.lighting} as a style cue without changing identity.`,
    `Period and materials: ${root.visualBible.periodAndMaterials}`,
    'Plain unobtrusive background, consistent scale and design logic in every view, generous spacing between studies, no cropped studies.',
    'No text, no labels, no letters, no watermark, no signature, no logo, no UI, no speech balloons, no unrelated subjects, no unrequested design variants.',
  ].filter(Boolean).join('\n')
  if (prompt.length > 16_000) throw new Error('[media] 编译后的视觉设定 Prompt 超过 provider 上限')
  return prompt
}

export async function listComicMediaAssets(scopeInput: WorkspaceScope): Promise<ComicMediaAsset[]> {
  const scope = await resolveScope({ scope: scopeInput })
  const root = await requireComicRoot(scope)
  return (await db.comicMediaAssets.where('adaptationProjectId').equals(root.id!).toArray()).filter(asset => asset.projectId === scope.projectId && asset.workId === scope.workId)
}

export async function commitUploadedComicAssetV1(input: {
  scope: WorkspaceScope
  data: ArrayBuffer
  panelId?: number
  subjectId?: number
  rights: MediaRightsV1
  expectedRevision?: number
  recordAsset?: (asset: ComicMediaAsset & { id: number }, contentHash: string) => Promise<void>
}): Promise<ComicMediaAsset> {
  assertMediaRightsV1(input.rights)
  if (input.rights.source !== 'author-upload') throw new Error('[media] 上传图片 rights.source 必须是 author-upload')
  if ((input.panelId == null) === (input.subjectId == null)) throw new Error('[media] 上传图片必须且只能绑定一个格或视觉条目')
  const scope = await resolveScope({ scope: input.scope })
  const root = await requireComicRoot(scope, true)
  const image = await prepareMediaBlobV1(input.data)
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.comicMediaAssets, db.mediaBlobObjects, db.comicPages, db.comicPanels, db.comicVisualSubjects,
    ...(input.recordAsset ? [db.snapshots] : [])), async () => {
    if ((await requireComicRoot(scope, true)).id !== root.id) throw new Error('[media] 漫画改编归属已变化')
    const panel = input.panelId == null ? null : await db.comicPanels.get(input.panelId)
    const subject = input.subjectId == null ? null : await db.comicVisualSubjects.get(input.subjectId)
    if (panel && (panel.projectId !== scope.projectId || panel.workId !== scope.workId || panel.status === 'locked'
      || (await db.comicPages.get(panel.pageId))?.adaptationProjectId !== root.id)) throw new Error('[media] 格越界或已锁定')
    if (subject && (subject.workId !== scope.workId || subject.adaptationProjectId !== root.id || subject.status === 'locked')) throw new Error('[media] 视觉条目越界或已锁定')
    const target = panel ?? subject
    if (!target) throw new Error('[media] 媒体 owner 不存在')
    if (input.expectedRevision !== undefined && target.revision !== input.expectedRevision) throw new Error('[media] 媒体绑定目标的修订已经变化')
    const blob = await putPreparedMediaBlobV1(scope, image)
    const now = Date.now()
    const role: ComicMediaAssetRole = panel ? 'panel-render' : roleForSubject(subject!)
    const asset: ComicMediaAsset = stampNewRecord(scope, 'comicMediaAssets', {
      projectId: scope.projectId, workId: scope.workId, adaptationProjectId: root.id!, stableKey: `upload_${nanoid(20)}`,
      role, panelId: panel?.id ?? null, subjectKey: subject?.stableKey ?? null, blobObjectId: blob.id,
      origin: 'uploaded', candidateIndex: 0, requestHash: null, promptHash: null, referenceAssetKeys: [], providerReceipt: null,
      rights: structuredClone(input.rights), quality: { width: blob.width, height: blob.height, mimeType: blob.mimeType, hasTextWarning: false, continuityWarnings: [], cropWarnings: [] },
      disposition: 'available', createdAt: now, updatedAt: now,
    }, { owner: 'work' })
    assertComicMediaAssetV1(asset)
    const id = await db.comicMediaAssets.add(asset) as number
    const saved = { ...asset, id }
    await input.recordAsset?.(saved, blob.contentHash)
    return saved
  })
}

interface ComicImageGenerationInputV1 {
  scope: WorkspaceScope
  aiConfig: AIConfig
  imageModel?: string
  count: 2 | 3 | 4
  rights: MediaRightsV1
  allowLimitedConsistency?: boolean
  regenerateNonce?: string
  signal?: AbortSignal
  expectedRequestHash?: string
  bindRightsToRequest?: boolean
  assertMayDispatch?: () => Promise<void>
  assertCommitAuthority?: () => Promise<void>
}
type ComicPanelImageInputV1 = ComicImageGenerationInputV1 & { panelId: number; expectedPanelRevision: number }
type ComicSubjectImageInputV1 = ComicImageGenerationInputV1 & { subjectId: number; expectedSubjectRevision: number }
type ComicImageGenerationResultV1 = {
  assets: ComicMediaAsset[]
  requestHash: string
  reused: boolean
  capabilityWarnings: string[]
}

async function prepareComicPanelImage(input: ComicPanelImageInputV1) {
  assertMediaRightsV1(input.rights)
  if (input.rights.source !== 'provider-generated') throw new Error('[media] 生成图片 rights.source 必须是 provider-generated')
  const scope = await resolveScope({ scope: input.scope })
  const [root, panel] = await Promise.all([requireComicRoot(scope, true), db.comicPanels.get(input.panelId)])
  if (!panel || panel.workId !== scope.workId || panel.revision !== input.expectedPanelRevision) throw new Error('[media] 格不存在、越界或已变化')
  if (panel.status === 'locked') throw new Error('[media] 锁定格不能生成新候选')
  if ((await inspectAdaptationFreshness(root.id!)).status !== 'unchanged') throw new Error('[media] 来源 stale 时不能生成新图片')
  if (root.visualBibleSourceManifestVersion !== root.activeSourceManifestVersion || !root.visualBible) throw new Error('[media] 当前来源版本的视觉圣经尚未确认')
  const page = await db.comicPages.get(panel.pageId)
  if (!page || page.adaptationProjectId !== root.id) throw new Error('[media] 格的父页不存在')
  const subjects = await db.comicVisualSubjects.where('adaptationProjectId').equals(root.id!).toArray()
  const subjectByKey = new Map(subjects.map(subject => [subject.stableKey, subject]))
  const panelSubjectKeys = [...new Set([...(panel.subjectStates ?? []), ...(panel.continuityRefs ?? [])].map(ref => ref.subjectKey))]
  const continuitySubjects = panelSubjectKeys.map(key => subjectByKey.get(key)).filter(Boolean) as ComicVisualSubject[]
  if (continuitySubjects.some(subject => subject.status !== 'reviewed' && subject.status !== 'locked')) throw new Error('[media] 连续性视觉条目尚未审定')
  const requestedReferenceAssetKeys = continuitySubjects.flatMap(subject => subject.selectedMediaAssetKey ? [subject.selectedMediaAssetKey] : [])
  const binding = imageBindingFromAIConfigV1(input.aiConfig, input.imageModel)
  const capabilityWarnings: string[] = []
  if (root.targetSpec.imageCapabilityRequirement.commercialUseRequired && input.rights.commercialUse !== 'allowed') throw new Error('[media] 目标规格要求可商用权利声明')
  if (root.targetSpec.imageCapabilityRequirement.referenceImage && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage) capabilityWarnings.push('目标规格要求参考图，但当前 provider 未声明参考图能力')
  if (root.targetSpec.imageCapabilityRequirement.deterministicSeed && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.deterministicSeed) capabilityWarnings.push('目标规格要求确定性 seed，但当前 provider 未声明 seed 能力')
  if (requestedReferenceAssetKeys.length && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage) capabilityWarnings.push('当前 provider 不支持参考图，角色/场景一致性能力有限')
  if (capabilityWarnings.length && !input.allowLimitedConsistency) throw new Error(`[media] ${capabilityWarnings.join('；')}；请显式确认后继续`)
  // This transport currently sends text only. Never record requested references as transmitted evidence.
  const transmittedReferenceAssetKeys = OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage ? requestedReferenceAssetKeys : []
  const visualBibleHash = await hashCanonicalValue(root.visualBible)
  const pagePanels = await db.comicPanels.where('pageId').equals(page.id!).sortBy('order')
  const prompt = compileComicPanelImagePromptV2({ root, pagePanels, panel, subjects })
  const promptHash = await hashCanonicalValue({ prompt })
  const requestHash = await hashCanonicalValue({
    version: 2, workId: scope.workId, panelStableKey: panel.stableKey, panelRevision: panel.revision,
    sourceManifestVersion: root.activeSourceManifestVersion, visualBibleHash, requestedReferenceAssetKeys, transmittedReferenceAssetKeys,
    provider: binding.provider, model: binding.model, count: input.count, promptHash,
    regenerateNonce: input.regenerateNonce?.trim() || null,
    ...(input.bindRightsToRequest ? { delivery: binding.baseUrl, rights: {
      attribution: input.rights.attribution, declaration: input.rights.declaration,
      commercialUse: input.rights.commercialUse, redistribution: input.rights.redistribution,
    } } : {}),
  })
  const width = Math.max(256, Math.min(1536, Math.round(root.targetSpec.pageSize.width * panel.frame.width)))
  const height = Math.max(256, Math.min(1536, Math.round(root.targetSpec.pageSize.height * panel.frame.height)))
  const providerSize = resolveOpenAICompatibleImageSizeV1(width, height)

  return { scope, root, panel, providerSize, binding, capabilityWarnings, transmittedReferenceAssetKeys, requestedReferenceAssetKeys, prompt, promptHash, requestHash }
}

export async function generateComicPanelCandidatesV1(input: ComicPanelImageInputV1): Promise<ComicImageGenerationResultV1> {
  const { scope, root, panel, providerSize, binding, capabilityWarnings, transmittedReferenceAssetKeys, prompt, promptHash, requestHash } = await prepareComicPanelImage(input)
  if (input.expectedRequestHash !== undefined && input.expectedRequestHash !== requestHash) throw new Error('[media] 作者确认的图片请求已经变化')
  const existing = await db.comicMediaAssets.where('requestHash').equals(requestHash).toArray()
  if (existing.length) {
    const available = existing.filter(asset => asset.disposition === 'available').sort((left, right) => left.candidateIndex - right.candidateIndex)
    if (available.length !== input.count || available.some(asset => asset.panelId !== panel.id || asset.workId !== scope.workId)) throw new Error('[media] 同 requestHash 候选集不完整或越界')
    return { assets: available, requestHash, reused: true, capabilityWarnings }
  }
  await input.assertMayDispatch?.()
  await claimComicImageRequestV1(scope, requestHash, input.assertCommitAuthority)
  input.signal?.throwIfAborted()
  const response = await requestOpenAICompatibleImagesV1({ binding, prompt, count: input.count, ...providerSize, signal: input.signal })
  const prepared = await Promise.all(response.images.map(prepareMediaBlobV1))
  if (prepared.some(image => image.width < root.targetSpec.imageCapabilityRequirement.minimumWidth || image.height < root.targetSpec.imageCapabilityRequirement.minimumHeight)) throw new Error('[media] provider 图片低于目标规格最小尺寸，候选不落库')
  const receipt = await createMediaProviderReceiptV1({ binding, requestId: response.requestId })
  const assets = await db.transaction('rw', scopeTransactionTables(db.comicMediaAssets, db.mediaBlobObjects, db.comicPanels, db.adaptationProjects), async () => {
    const [currentRoot, currentPanel] = await Promise.all([db.adaptationProjects.get(root.id!), db.comicPanels.get(panel.id!)])
    if (!currentRoot || currentRoot.revision !== root.revision || currentRoot.activeSourceManifestHash !== root.activeSourceManifestHash || !currentPanel || currentPanel.revision !== panel.revision) throw new Error('[media] 图片返回后目标格或改编根已变化，候选不落库')
    const concurrent = await db.comicMediaAssets.where('requestHash').equals(requestHash).toArray()
    if (concurrent.length) return concurrent.sort((left, right) => left.candidateIndex - right.candidateIndex)
    const now = Date.now(); const rows: ComicMediaAsset[] = []
    for (const [candidateIndex, image] of prepared.entries()) {
      const blob = await putPreparedMediaBlobV1(scope, image)
      const asset: ComicMediaAsset = stampNewRecord(scope, 'comicMediaAssets', {
        projectId: scope.projectId, workId: scope.workId, adaptationProjectId: root.id!,
        stableKey: `render_${requestHash.slice(0, 32)}_${candidateIndex}`, role: 'panel-render', panelId: panel.id!, subjectKey: null,
        blobObjectId: blob.id, origin: 'generated', candidateIndex, requestHash, promptHash, referenceAssetKeys: transmittedReferenceAssetKeys,
        providerReceipt: receipt, rights: structuredClone(input.rights),
        quality: { width: blob.width, height: blob.height, mimeType: blob.mimeType, hasTextWarning: false, continuityWarnings: capabilityWarnings, cropWarnings: [] },
        disposition: 'available', createdAt: now, updatedAt: now,
      }, { owner: 'work' })
      assertComicMediaAssetV1(asset); rows.push(asset)
    }
    const ids = await db.comicMediaAssets.bulkAdd(rows, { allKeys: true }) as number[]
    await input.assertCommitAuthority?.()
    return rows.map((row, index) => ({ ...row, id: ids[index] }))
  })
  return { assets, requestHash, reused: false, capabilityWarnings }
}

async function prepareComicSubjectImage(input: ComicSubjectImageInputV1) {
  assertMediaRightsV1(input.rights)
  if (input.rights.source !== 'provider-generated') throw new Error('[media] 生成图片 rights.source 必须是 provider-generated')
  const scope = await resolveScope({ scope: input.scope })
  const [root, subject] = await Promise.all([requireComicRoot(scope, true), db.comicVisualSubjects.get(input.subjectId)])
  if (!subject || subject.workId !== scope.workId || subject.adaptationProjectId !== root.id || subject.revision !== input.expectedSubjectRevision) throw new Error('[media] 视觉条目不存在、越界或已变化')
  if (!['reviewed', 'locked'].includes(subject.status)) throw new Error('[media] 视觉条目须先审定，再生成设定图候选')
  if ((await inspectAdaptationFreshness(root.id!)).status !== 'unchanged') throw new Error('[media] 来源 stale 时不能生成新图片')
  if (root.visualBibleSourceManifestVersion !== root.activeSourceManifestVersion || !root.visualBible) throw new Error('[media] 当前来源版本的视觉圣经尚未确认')
  const binding = imageBindingFromAIConfigV1(input.aiConfig, input.imageModel)
  const capabilityWarnings: string[] = []
  if (root.targetSpec.imageCapabilityRequirement.commercialUseRequired && input.rights.commercialUse !== 'allowed') throw new Error('[media] 目标规格要求可商用权利声明')
  if (root.targetSpec.imageCapabilityRequirement.referenceImage && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage) capabilityWarnings.push('目标规格要求参考图，但当前 provider 未声明参考图能力')
  if (root.targetSpec.imageCapabilityRequirement.deterministicSeed && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.deterministicSeed) capabilityWarnings.push('目标规格要求确定性 seed，但当前 provider 未声明 seed 能力')
  const requestedReferenceAssetKeys = subject.selectedMediaAssetKey ? [subject.selectedMediaAssetKey] : []
  if (requestedReferenceAssetKeys.length && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage) capabilityWarnings.push('当前 provider 不支持参考图，新候选无法直接继承已选设定图')
  if (capabilityWarnings.length && !input.allowLimitedConsistency) throw new Error(`[media] ${capabilityWarnings.join('；')}；请显式确认后继续`)
  const transmittedReferenceAssetKeys = OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage ? requestedReferenceAssetKeys : []
  const prompt = compileComicSubjectReferencePromptV2(root, subject)
  const promptHash = await hashCanonicalValue({ prompt })
  const requestHash = await hashCanonicalValue({
    version: 2, workId: scope.workId, subjectStableKey: subject.stableKey, subjectRevision: subject.revision,
    sourceManifestVersion: root.activeSourceManifestVersion, visualBibleHash: await hashCanonicalValue(root.visualBible), requestedReferenceAssetKeys, transmittedReferenceAssetKeys,
    provider: binding.provider, model: binding.model, count: input.count, promptHash,
    regenerateNonce: input.regenerateNonce?.trim() || null,
    ...(input.bindRightsToRequest ? { delivery: binding.baseUrl, rights: {
      attribution: input.rights.attribution, declaration: input.rights.declaration,
      commercialUse: input.rights.commercialUse, redistribution: input.rights.redistribution,
    } } : {}),
  })
  const providerSize = subjectCandidateSize(subject.kind)

  return { scope, root, subject, providerSize, binding, capabilityWarnings, transmittedReferenceAssetKeys, requestedReferenceAssetKeys, prompt, promptHash, requestHash }
}

export async function generateComicSubjectCandidatesV1(input: ComicSubjectImageInputV1): Promise<ComicImageGenerationResultV1> {
  const { scope, root, subject, providerSize, binding, capabilityWarnings, transmittedReferenceAssetKeys, prompt, promptHash, requestHash } = await prepareComicSubjectImage(input)
  if (input.expectedRequestHash !== undefined && input.expectedRequestHash !== requestHash) throw new Error('[media] 作者确认的图片请求已经变化')
  const existing = await db.comicMediaAssets.where('requestHash').equals(requestHash).toArray()
  if (existing.length) {
    const available = existing.filter(asset => asset.disposition === 'available').sort((left, right) => left.candidateIndex - right.candidateIndex)
    if (available.length !== input.count || available.some(asset => asset.subjectKey !== subject.stableKey || asset.workId !== scope.workId)) throw new Error('[media] 同 requestHash 设定图候选集不完整或越界')
    return { assets: available, requestHash, reused: true, capabilityWarnings }
  }
  await input.assertMayDispatch?.()
  await claimComicImageRequestV1(scope, requestHash, input.assertCommitAuthority)
  input.signal?.throwIfAborted()
  const response = await requestOpenAICompatibleImagesV1({ binding, prompt, count: input.count, ...providerSize, signal: input.signal })
  const prepared = await Promise.all(response.images.map(prepareMediaBlobV1))
  if (prepared.some(image => image.width < root.targetSpec.imageCapabilityRequirement.minimumWidth || image.height < root.targetSpec.imageCapabilityRequirement.minimumHeight)) throw new Error('[media] provider 设定图低于目标规格最小尺寸，候选不落库')
  const receipt = await createMediaProviderReceiptV1({ binding, requestId: response.requestId })
  const assets = await db.transaction('rw', scopeTransactionTables(db.comicMediaAssets, db.mediaBlobObjects, db.comicVisualSubjects, db.adaptationProjects), async () => {
    const [currentRoot, currentSubject] = await Promise.all([db.adaptationProjects.get(root.id!), db.comicVisualSubjects.get(subject.id!)])
    if (!currentRoot || currentRoot.revision !== root.revision || currentRoot.activeSourceManifestHash !== root.activeSourceManifestHash || !currentSubject || currentSubject.revision !== subject.revision) throw new Error('[media] 图片返回后视觉条目或改编根已变化，候选不落库')
    const concurrent = await db.comicMediaAssets.where('requestHash').equals(requestHash).toArray()
    if (concurrent.length) return concurrent.sort((left, right) => left.candidateIndex - right.candidateIndex)
    const now = Date.now(); const rows: ComicMediaAsset[] = []
    for (const [candidateIndex, image] of prepared.entries()) {
      const blob = await putPreparedMediaBlobV1(scope, image)
      const asset: ComicMediaAsset = stampNewRecord(scope, 'comicMediaAssets', {
        projectId: scope.projectId, workId: scope.workId, adaptationProjectId: root.id!,
        stableKey: `render_${requestHash.slice(0, 32)}_${candidateIndex}`, role: roleForSubject(subject), panelId: null, subjectKey: subject.stableKey,
        blobObjectId: blob.id, origin: 'generated', candidateIndex, requestHash, promptHash, referenceAssetKeys: transmittedReferenceAssetKeys,
        providerReceipt: receipt, rights: structuredClone(input.rights),
        quality: { width: blob.width, height: blob.height, mimeType: blob.mimeType, hasTextWarning: false, continuityWarnings: capabilityWarnings, cropWarnings: [] },
        disposition: 'available', createdAt: now, updatedAt: now,
      }, { owner: 'work' })
      assertComicMediaAssetV1(asset); rows.push(asset)
    }
    const ids = await db.comicMediaAssets.bulkAdd(rows, { allKeys: true }) as number[]
    await input.assertCommitAuthority?.()
    return rows.map((row, index) => ({ ...row, id: ids[index] }))
  })
  return { assets, requestHash, reused: false, capabilityWarnings }
}

export async function previewComicImageGenerationV1(input: ComicPanelImageInputV1 | ComicSubjectImageInputV1) {
  const prepared = await ('panelId' in input ? prepareComicPanelImage(input) : prepareComicSubjectImage(input))
  const { requestHash, capabilityWarnings, requestedReferenceAssetKeys, transmittedReferenceAssetKeys, providerSize } = prepared
  return { requestHash, targetKey: 'panel' in prepared ? prepared.panel.stableKey : prepared.subject.stableKey,
    capabilityWarnings, requestedReferenceAssetKeys, transmittedReferenceAssetKeys, providerSize }
}

export async function selectComicMediaAssetV1(input: { scope: WorkspaceScope; assetKey: string; panelId?: number; subjectId?: number; expectedRevision: number; expectedContentHash?: string
  recordSelection?: (item: ComicPanel | ComicVisualSubject, asset: ComicMediaAsset) => Promise<void> }): Promise<ComicPanel | ComicVisualSubject> {
  if ((input.panelId == null) === (input.subjectId == null)) throw new Error('[media] 选择图片必须且只能指定格或视觉条目')
  const scope = await resolveScope({ scope: input.scope })
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.comicMediaAssets, db.comicPages, db.comicPanels, db.comicVisualSubjects,
    ...(input.recordSelection ? [db.snapshots] : []), ...(input.expectedContentHash ? [db.mediaBlobObjects] : [])), async () => {
    const root = await requireComicRoot(scope, true)
    const asset = await db.comicMediaAssets.where('[workId+stableKey]').equals([scope.workId, input.assetKey]).first()
    if (!asset || asset.disposition !== 'available' || asset.adaptationProjectId !== root.id) throw new Error('[media] 候选不存在、已拒绝或越界')
    if (input.expectedContentHash) {
      const blob = await db.mediaBlobObjects.get(asset.blobObjectId)
      if (!blob || blob.disposition !== 'available' || blob.storageState !== 'ready' || blob.contentHash !== input.expectedContentHash) {
        throw new Error('[media] 图片原件已变化')
      }
    }
    if (input.panelId != null) {
      const panel = await db.comicPanels.get(input.panelId)
      if (!panel || panel.workId !== scope.workId || panel.status === 'locked' || panel.revision !== input.expectedRevision || asset.role !== 'panel-render' || asset.panelId !== panel.id || (await db.comicPages.get(panel.pageId))?.adaptationProjectId !== root.id) throw new Error('[media] 候选不属于当前格、格已变化或已锁定')
      const nextRevision = panel.revision + 1
      const next = { ...panel, selectedMediaAssetKey: asset.stableKey, narrativeReviewRevision: panel.narrativeReviewRevision === panel.revision ? nextRevision : panel.narrativeReviewRevision, visualReviewRevision: null, visualReviewBasis: null, visualReviewedAt: null, revision: nextRevision, updatedAt: Date.now() }
      await db.comicPanels.put(next)
      await input.recordSelection?.(next, asset)
      return next
    }
    const subject = await db.comicVisualSubjects.get(input.subjectId!)
    if (!subject || subject.workId !== scope.workId || subject.status === 'locked' || subject.revision !== input.expectedRevision || asset.subjectKey !== subject.stableKey || asset.role !== roleForSubject(subject)) throw new Error('[media] 候选不属于当前视觉条目、条目已变化或已锁定')
    const next = { ...subject, selectedMediaAssetKey: asset.stableKey, revision: subject.revision + 1, updatedAt: Date.now() }
    await db.comicVisualSubjects.put(next)
    await input.recordSelection?.(next, asset)
    return next
  })
}

export async function removeComicMediaAssetV1(input: { scope: WorkspaceScope; assetKey: string; clearReferences?: boolean }, commit?: ComicEditorCommitV1): Promise<{ blobObjectId: number; blobDeleted: boolean }> {
  const command = { scope: { ...input.scope }, assetKey: input.assetKey, clearReferences: input.clearReferences === true }
  const scope = await resolveScope({ scope: command.scope })
  const root = await requireComicRoot(scope, true)
  const tables = scopeTransactionTables(...comicMediaRemovalTransactionTablesV1(), ...commit?.commitTables ?? [])
  const blobObjectId = await db.transaction('rw', tables, async transaction => {
    const current = await requireComicRoot(scope, true)
    if (current.id !== root.id) throw new Error('[media] 改编根已变化，请刷新')
    await commit?.assertBeforeChange?.(transaction)
    const [blob] = await removeComicMediaRowsInTransactionV1({ scope, adaptationProjectId: root.id!,
      assetKeys: [command.assetKey], clearReferences: command.clearReferences })
    if (blob == null) throw new Error('[media] 图片缺少可清理的 Blob 身份')
    await commit?.assertCommitAuthority?.(transaction)
    return blob
  })
  const remaining = await db.comicMediaAssets.where('blobObjectId').equals(blobObjectId).count()
  if (remaining) return { blobObjectId, blobDeleted: false }
  const pending = await markUnreferencedMediaBlobForDeletionV1({ scope, blobObjectId })
  if (!pending?.deleteReceiptHash) return { blobObjectId, blobDeleted: false }
  return {
    blobObjectId,
    blobDeleted: await finalizePendingMediaBlobDeletionV1({ scope, blobObjectId, receiptHash: pending.deleteReceiptHash }),
  }
}

export async function readComicAssetDataUrlV1(input: { scope: WorkspaceScope; assetKey: string }): Promise<{ asset: ComicMediaAsset; dataUrl: string }> {
  const scope = await resolveScope({ scope: input.scope })
  const asset = await db.comicMediaAssets.where('[workId+stableKey]').equals([scope.workId, input.assetKey]).first()
  if (!asset || asset.disposition !== 'available') throw new Error('[media] asset 不存在、已拒绝或越界')
  const blob = await readVerifiedMediaBlobV1({ scope, blobObjectId: asset.blobObjectId })
  if (blob.width !== asset.quality.width || blob.height !== asset.quality.height || blob.mimeType !== asset.quality.mimeType) throw new Error('[media] asset 与 Blob 质量元数据不一致')
  return { asset, dataUrl: await mediaBlobDataUrlV1({ scope, blobObjectId: blob.id }) }
}
