import { ProjectCopyError } from '../../i18n/project-copy-value'
import { comicChoiceTextV1 } from '../../i18n/comic-choice-labels'
import type { LangCode } from '../../i18n/catalog'
import { comicImageTextV1 } from '../../i18n/comic-image'
import { ComicMessageErrorV1, comicDiagnosticLabelV1 } from '../../i18n/comic-diagnostics'
import {claimComicImageRequestV1, readComicImageSubmissionV1} from './image-request-guard'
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
  if (!root?.id || root.medium !== 'comic' || root.projectId !== scope.projectId || root.worldId !== scope.worldId) throw new ComicMessageErrorV1('msg_9ff7ec5bec')
  if (requireEditable && root.status === 'complete') throw new ComicMessageErrorV1('msg_7ece4fe9b9')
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

function subjectStudyPlan(kind: ComicVisualSubject['kind'], locale: LangCode): string {
  if (kind === 'character') return comicImageTextV1(locale, 'msg_8e694cc89d')
  if (kind === 'location') return comicImageTextV1(locale, 'msg_1f253c0e42')
  if (kind === 'prop') return comicImageTextV1(locale, 'msg_4dbaaf784d')
  return comicImageTextV1(locale, 'msg_c08afdf4a0')
}

function subjectCandidateSize(kind: ComicVisualSubject['kind']): { width: 1024 | 1536; height: 1024 | 1536 } {
  return kind === 'character' ? { width: 1024, height: 1536 } : { width: 1536, height: 1024 }
}

function buildComicPanelImagePromptV2(input: {
  locale?: LangCode
  root: AdaptationProject
  pagePanels: ComicPanel[]
  panel: ComicPanel
  subjects: ComicVisualSubject[]
}): string {
  const locale = input.locale ?? 'en'
  const enumLabel = (value:string) => locale === 'en' ? value : comicChoiceTextV1(locale,value)
  if (!input.root.visualBible) throw new ComicMessageErrorV1('msg_78a022e887')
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
      `- ${enumLabel(subject.kind).toUpperCase()} ${subject.label} [${subject.stableKey}]`,
      comicImageTextV1(locale, 'msg_e59394b6d7', { p0: subject.design.description }),
      subject.design.silhouette ? comicImageTextV1(locale, 'msg_d6ad3a99be', { p0: subject.design.silhouette }) : '',
      subject.design.facialFeatures ? comicImageTextV1(locale, 'msg_2b5b4f6edb', { p0: subject.design.facialFeatures }) : '',
      subject.design.hairAndCostume ? comicImageTextV1(locale, 'msg_7d052a02cf', { p0: subject.design.hairAndCostume }) : '',
      promptList('  ' + comicImageTextV1(locale, 'msg_e8520013e4'), subject.design.distinguishingMarks),
      promptList('  ' + comicImageTextV1(locale, 'msg_afba1a0ce1'), subject.design.materials),
      promptList('  ' + comicImageTextV1(locale, 'msg_3b35bd8ed3'), subject.design.prohibitedChanges),
      state ? comicImageTextV1(locale, 'msg_902104b4df', { p0: state.costume || comicImageTextV1(locale, 'msg_0deeb8fa1d'), p1: state.condition || comicImageTextV1(locale, 'msg_aaa8d3c8d7'), p2: state.props.join(', ') || comicImageTextV1(locale, 'msg_140bedbf9c'), p3: state.position || comicImageTextV1(locale, 'msg_615f52e3cc') }) : '',
      continuity?.note ? comicImageTextV1(locale, 'msg_2b474d5014', { p0: continuity.note }) : '',
    ].filter(Boolean).join('\n')
  }).filter(Boolean)
  const protectedAreas = (input.panel.protectedAreas ?? []).map((frame, protectedIndex) => comicImageTextV1(locale, 'msg_07aebbae68', { p0: protectedIndex + 1, p1: frame.x.toFixed(3), p2: frame.y.toFixed(3), p3: frame.width.toFixed(3), p4: frame.height.toFixed(3) }))
  const prompt = [
    comicImageTextV1(locale, 'msg_054dc42203'),
    comicImageTextV1(locale, 'msg_238618d3a4'),
    '',
    comicImageTextV1(locale, 'msg_da676a0798'),
    comicImageTextV1(locale, 'msg_f144a6385a', { p0: input.panel.narrativeFunction || comicImageTextV1(locale, 'msg_4e1bb559f7') }),
    comicImageTextV1(locale, 'msg_3f5a51c716', { p0: input.panel.moment || input.panel.action }),
    comicImageTextV1(locale, 'msg_afb987a391', { p0: input.panel.action }),
    '',
    comicImageTextV1(locale, 'msg_3ff5629a1e'),
    comicImageTextV1(locale, 'msg_4974a90196', { p0: enumLabel(input.panel.shot.size), p1: enumLabel(input.panel.shot.angle), p2: enumLabel(input.panel.shot.movement) }),
    comicImageTextV1(locale, 'msg_6bf4452058', { p0: input.panel.shot.composition || comicImageTextV1(locale, 'msg_f7f131a42b') }),
    comicImageTextV1(locale, 'msg_11fb422905', { p0: (input.panel.frame.width / input.panel.frame.height).toFixed(3) }),
    comicImageTextV1(locale, 'msg_1b306e077d', { p0: input.root.targetSpec.readingDirection.toUpperCase() }),
    comicImageTextV1(locale, 'msg_1572296fe5', { p0: enumLabel(input.root.targetSpec.colorMode), p1: input.root.targetSpec.artStyleBrief }),
    '',
    comicImageTextV1(locale, 'msg_0247ee19ee'),
    comicImageTextV1(locale, 'msg_aa1c02477a', { p0: previous ? previous.moment || previous.action : comicImageTextV1(locale, 'msg_9f44dc3611') }),
    comicImageTextV1(locale, 'msg_c35de63204', { p0: next ? next.moment || next.action : comicImageTextV1(locale, 'msg_99d95de940') }),
    '',
    comicImageTextV1(locale, 'msg_a41d160a6c'),
    subjectBlocks.join('\n') || comicImageTextV1(locale, 'msg_9635b2787a'),
    '',
    comicImageTextV1(locale, 'msg_35d12ebd19'),
    protectedAreas.join('\n') || comicImageTextV1(locale, 'msg_a8c52be963'),
    protectedAreas.length ? comicImageTextV1(locale, 'msg_74fa11ffc1') : '',
    '',
    comicImageTextV1(locale, 'msg_95f5868eba'),
    comicImageTextV1(locale, 'msg_910c322843', { p0: input.root.visualBible.artDirection }),
    comicImageTextV1(locale, 'msg_2a98956ca5', { p0: input.root.visualBible.linework }),
    promptList(comicImageTextV1(locale, 'msg_85794effd6'), input.root.visualBible.palette),
    comicImageTextV1(locale, 'msg_77bbdc19e7', { p0: input.root.visualBible.lighting }),
    comicImageTextV1(locale, 'msg_a2027bd047', { p0: input.root.visualBible.periodAndMaterials }),
    promptList(comicImageTextV1(locale, 'msg_de147267c8'), input.root.visualBible.cameraLanguage),
    promptList(comicImageTextV1(locale, 'msg_189be513d9'), input.root.visualBible.prohibitedDepictions),
    input.panel.visualPrompt ? comicImageTextV1(locale, 'msg_44d9d80145', { p0: input.panel.visualPrompt }) : '',
    '',
    comicImageTextV1(locale, 'msg_3371b7a843'),
    comicImageTextV1(locale, 'msg_e791b3eb14'),
    comicImageTextV1(locale, 'msg_43bd17f7e9'),
    comicImageTextV1(locale, 'msg_0d7667c086'),
    input.panel.negativePrompt ? comicImageTextV1(locale, 'msg_ab5251f9b2', { p0: input.panel.negativePrompt }) : '',
  ].filter(line => line !== '').join('\n')
  return prompt
}

function assertComicPromptLengthV1(prompt: string, kind: 'panel' | 'subject'): void {
  if (prompt.length > 16_000) throw new ComicMessageErrorV1(kind === 'panel' ? 'msg_63c4a35507' : 'msg_f5c79c3ead')
}

export function compileComicPanelImagePromptV2(input: Parameters<typeof buildComicPanelImagePromptV2>[0]): string {
  const prompt = buildComicPanelImagePromptV2(input)
  assertComicPromptLengthV1(prompt, 'panel')
  return prompt
}

function buildComicSubjectReferencePromptV2(root: AdaptationProject, subject: ComicVisualSubject, locale: LangCode = 'en'): string {
  const enumLabel = (value:string) => locale === 'en' ? value : comicChoiceTextV1(locale,value)
  if (!root.visualBible) throw new ComicMessageErrorV1('msg_78a022e887')
  const prompt = [
    comicImageTextV1(locale, 'msg_caafd15b35'),
    comicImageTextV1(locale, 'msg_c02979131a', { p0: enumLabel(subject.kind), p1: subject.label }),
    subjectStudyPlan(subject.kind, locale),
    comicImageTextV1(locale, 'msg_081b08a133'),
    comicImageTextV1(locale, 'msg_7bdf85248a', { p0: subject.design.description }),
    subject.design.silhouette ? comicImageTextV1(locale, 'msg_e40d5ab333', { p0: subject.design.silhouette }) : '',
    subject.design.facialFeatures ? comicImageTextV1(locale, 'msg_8d94972a78', { p0: subject.design.facialFeatures }) : '',
    subject.design.hairAndCostume ? `${subject.kind === 'character' ? comicImageTextV1(locale, 'msg_59645c5c3d') : comicImageTextV1(locale, 'msg_1e4666fb3e')}: ${subject.design.hairAndCostume}` : '',
    promptList(comicImageTextV1(locale, 'msg_ec5680a515'), subject.design.palette),
    promptList(comicImageTextV1(locale, 'msg_fd10a146e9'), subject.design.materials),
    promptList(comicImageTextV1(locale, 'msg_42947d4aec'), subject.design.distinguishingMarks),
    promptList(comicImageTextV1(locale, 'msg_95b0ee5975'), subject.design.prohibitedChanges),
    comicImageTextV1(locale, 'msg_910c322843', { p0: root.visualBible.artDirection }),
    comicImageTextV1(locale, 'msg_1572296fe5', { p0: enumLabel(root.targetSpec.colorMode), p1: root.targetSpec.artStyleBrief }),
    comicImageTextV1(locale, 'msg_2a98956ca5', { p0: root.visualBible.linework }),
    comicImageTextV1(locale, 'msg_1fd819af87', { p0: root.visualBible.lighting }),
    comicImageTextV1(locale, 'msg_a2027bd047', { p0: root.visualBible.periodAndMaterials }),
    comicImageTextV1(locale, 'msg_3e84f047d6'),
    comicImageTextV1(locale, 'msg_2060fdbb67'),
  ].filter(Boolean).join('\n')
  return prompt
}

export function compileComicSubjectReferencePromptV2(root: AdaptationProject, subject: ComicVisualSubject, locale: LangCode = 'en'): string {
  const prompt = buildComicSubjectReferencePromptV2(root, subject, locale)
  assertComicPromptLengthV1(prompt, 'subject')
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
  if (input.rights.source !== 'author-upload') throw new ComicMessageErrorV1('msg_bb1746199c')
  if ((input.panelId == null) === (input.subjectId == null)) throw new ComicMessageErrorV1('msg_c962677b6a')
  const scope = await resolveScope({ scope: input.scope })
  const root = await requireComicRoot(scope, true)
  const image = await prepareMediaBlobV1(input.data)
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.comicMediaAssets, db.mediaBlobObjects, db.comicPages, db.comicPanels, db.comicVisualSubjects,
    ...(input.recordAsset ? [db.snapshots] : [])), async () => {
    if ((await requireComicRoot(scope, true)).id !== root.id) throw new ProjectCopyError('/source_f803e2d679437d11cc139295', '[media] 漫画改编归属已变化')
    const panel = input.panelId == null ? null : await db.comicPanels.get(input.panelId)
    const subject = input.subjectId == null ? null : await db.comicVisualSubjects.get(input.subjectId)
    if (panel && (panel.projectId !== scope.projectId || panel.workId !== scope.workId || panel.status === 'locked'
      || (await db.comicPages.get(panel.pageId))?.adaptationProjectId !== root.id)) throw new ComicMessageErrorV1('msg_95e7e8e320')
    if (subject && (subject.workId !== scope.workId || subject.adaptationProjectId !== root.id || subject.status === 'locked')) throw new ComicMessageErrorV1('msg_91629f8f85')
    const target = panel ?? subject
    if (!target) throw new ComicMessageErrorV1('msg_0e3774301b')
    if (input.expectedRevision !== undefined && target.revision !== input.expectedRevision) throw new ProjectCopyError('/source_050c4f7898af3f0830235fd0', '[media] 媒体绑定目标的修订已经变化')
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
  locale?: LangCode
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
  const locale = input.locale
  assertMediaRightsV1(input.rights)
  if (input.rights.source !== 'provider-generated') throw new ComicMessageErrorV1('msg_0da8a716b0')
  const scope = await resolveScope({ scope: input.scope })
  const [root, panel] = await Promise.all([requireComicRoot(scope, true), db.comicPanels.get(input.panelId)])
  if (!panel || panel.workId !== scope.workId || panel.revision !== input.expectedPanelRevision) throw new ComicMessageErrorV1('msg_45adae70f6')
  if (panel.status === 'locked') throw new ComicMessageErrorV1('msg_87394e0e1c')
  if ((await inspectAdaptationFreshness(root.id!)).status !== 'unchanged') throw new ComicMessageErrorV1('msg_114c2007c5')
  if (root.visualBibleSourceManifestVersion !== root.activeSourceManifestVersion || !root.visualBible) throw new ComicMessageErrorV1('msg_593f71caee')
  const page = await db.comicPages.get(panel.pageId)
  if (!page || page.adaptationProjectId !== root.id) throw new ComicMessageErrorV1('msg_d3a2081ed5')
  const subjects = await db.comicVisualSubjects.where('adaptationProjectId').equals(root.id!).toArray()
  const subjectByKey = new Map(subjects.map(subject => [subject.stableKey, subject]))
  const panelSubjectKeys = [...new Set([...(panel.subjectStates ?? []), ...(panel.continuityRefs ?? [])].map(ref => ref.subjectKey))]
  const continuitySubjects = panelSubjectKeys.map(key => subjectByKey.get(key)).filter(Boolean) as ComicVisualSubject[]
  if (continuitySubjects.some(subject => subject.status !== 'reviewed' && subject.status !== 'locked')) throw new ComicMessageErrorV1('msg_72fbc884fe')
  const requestedReferenceAssetKeys = continuitySubjects.flatMap(subject => subject.selectedMediaAssetKey ? [subject.selectedMediaAssetKey] : [])
  const binding = imageBindingFromAIConfigV1(input.aiConfig, input.imageModel)
  const capabilityWarnings: string[] = []
  if (root.targetSpec.imageCapabilityRequirement.commercialUseRequired && input.rights.commercialUse !== 'allowed') throw new ComicMessageErrorV1('msg_efe7251cda')
  if (root.targetSpec.imageCapabilityRequirement.referenceImage && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage) capabilityWarnings.push('目标规格要求参考图，但当前 provider 未声明参考图能力')
  if (root.targetSpec.imageCapabilityRequirement.deterministicSeed && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.deterministicSeed) capabilityWarnings.push('目标规格要求确定性 seed，但当前 provider 未声明 seed 能力')
  if (requestedReferenceAssetKeys.length && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage) capabilityWarnings.push('当前 provider 不支持参考图，角色/场景一致性能力有限')
  if (capabilityWarnings.length && !input.allowLimitedConsistency) throw new ComicMessageErrorV1('msg_4610740750', { p0: language => capabilityWarnings.map(comicDiagnosticLabelV1).map(format => format(language)).join(language === 'zh-CN' ? '；' : '; ') })
  // This transport currently sends text only. Never record requested references as transmitted evidence.
  const transmittedReferenceAssetKeys = OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage ? requestedReferenceAssetKeys : []
  const visualBibleHash = await hashCanonicalValue(root.visualBible)
  const pagePanels = await db.comicPanels.where('pageId').equals(page.id!).sortBy('order')
  const prompt = buildComicPanelImagePromptV2({ root, pagePanels, panel, subjects, locale })
  const promptHash = await hashCanonicalValue({ prompt })
  const requestIdentity = {
    version: 2, workId: scope.workId, panelStableKey: panel.stableKey, panelRevision: panel.revision,
    sourceManifestVersion: root.activeSourceManifestVersion, visualBibleHash, requestedReferenceAssetKeys, transmittedReferenceAssetKeys,
    provider: binding.provider, model: binding.model, count: input.count, promptHash,
    regenerateNonce: input.regenerateNonce?.trim() || null,
    ...(input.bindRightsToRequest ? { delivery: binding.baseUrl, rights: {
      attribution: input.rights.attribution, declaration: input.rights.declaration,
      commercialUse: input.rights.commercialUse, redistribution: input.rights.redistribution,
    } } : {}),
  }
  const requestHash = await hashCanonicalValue(requestIdentity)
  const logicalPromptHash = locale === undefined || locale === 'en' ? promptHash : await hashCanonicalValue({ prompt: buildComicPanelImagePromptV2({ root, pagePanels, panel, subjects }) })
  const logicalRequestHash = logicalPromptHash === promptHash ? requestHash : await hashCanonicalValue({ ...requestIdentity, promptHash: logicalPromptHash })
  const width = Math.max(256, Math.min(1536, Math.round(root.targetSpec.pageSize.width * panel.frame.width)))
  const height = Math.max(256, Math.min(1536, Math.round(root.targetSpec.pageSize.height * panel.frame.height)))
  const providerSize = resolveOpenAICompatibleImageSizeV1(width, height)

  return { scope, root, panel, providerSize, binding, capabilityWarnings, transmittedReferenceAssetKeys, requestedReferenceAssetKeys, prompt, promptHash, requestHash, requestIdentity, logicalRequestHash }
}

export async function generateComicPanelCandidatesV1(input: ComicPanelImageInputV1): Promise<ComicImageGenerationResultV1> {
  const { scope, root, panel, providerSize, binding, capabilityWarnings, transmittedReferenceAssetKeys, prompt, promptHash, requestHash, requestIdentity, logicalRequestHash } = await prepareComicPanelImage(input)
  if (input.expectedRequestHash !== undefined && input.expectedRequestHash !== requestHash) throw new ProjectCopyError('/source_f69f3b2e527e1431b640fc01', '[media] 作者确认的图片请求已经变化')
  const reuseRequestHash = (await readComicImageSubmissionV1(scope, logicalRequestHash)) ?? requestHash
  const existing = await db.comicMediaAssets.where('requestHash').equals(reuseRequestHash).toArray()
  if (existing.length) {
    const available = existing.filter(asset => asset.disposition === 'available').sort((left, right) => left.candidateIndex - right.candidateIndex)
    if (existing.length !== input.count || available.length !== input.count || new Set(available.map(asset => asset.candidateIndex)).size !== input.count || available.some((asset, index) => asset.candidateIndex !== index || asset.panelId !== panel.id || asset.subjectKey !== null || asset.role !== 'panel-render' || asset.workId !== scope.workId || asset.projectId !== scope.projectId || asset.adaptationProjectId !== root.id || asset.origin !== 'generated')) throw new ComicMessageErrorV1('msg_e7ac83564a')
    available.forEach(assertComicMediaAssetV1)
    if (available.some(asset => asset.promptHash !== available[0].promptHash || asset.providerReceipt?.provider !== binding.provider || asset.providerReceipt.model !== binding.model)
      || await hashCanonicalValue({ ...requestIdentity, promptHash: available[0].promptHash }) !== reuseRequestHash) throw new ComicMessageErrorV1('msg_e7ac83564a')
    return { assets: available, requestHash: reuseRequestHash, reused: true, capabilityWarnings }
  }
  assertComicPromptLengthV1(prompt, 'panel')
  await input.assertMayDispatch?.()
  await claimComicImageRequestV1(scope, logicalRequestHash, requestHash, input.locale, input.assertCommitAuthority)
  input.signal?.throwIfAborted()
  const response = await requestOpenAICompatibleImagesV1({ binding, prompt, count: input.count, ...providerSize, signal: input.signal })
  const prepared = await Promise.all(response.images.map(prepareMediaBlobV1))
  if (prepared.some(image => image.width < root.targetSpec.imageCapabilityRequirement.minimumWidth || image.height < root.targetSpec.imageCapabilityRequirement.minimumHeight)) throw new ComicMessageErrorV1('msg_26644d4e47')
  const receipt = await createMediaProviderReceiptV1({ binding, requestId: response.requestId })
  const assets = await db.transaction('rw', scopeTransactionTables(db.comicMediaAssets, db.mediaBlobObjects, db.comicPanels, db.adaptationProjects), async () => {
    const [currentRoot, currentPanel] = await Promise.all([db.adaptationProjects.get(root.id!), db.comicPanels.get(panel.id!)])
    if (!currentRoot || currentRoot.revision !== root.revision || currentRoot.activeSourceManifestHash !== root.activeSourceManifestHash || !currentPanel || currentPanel.revision !== panel.revision) throw new ComicMessageErrorV1('msg_74b5bc4478')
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
  const locale = input.locale
  assertMediaRightsV1(input.rights)
  if (input.rights.source !== 'provider-generated') throw new ComicMessageErrorV1('msg_0da8a716b0')
  const scope = await resolveScope({ scope: input.scope })
  const [root, subject] = await Promise.all([requireComicRoot(scope, true), db.comicVisualSubjects.get(input.subjectId)])
  if (!subject || subject.workId !== scope.workId || subject.adaptationProjectId !== root.id || subject.revision !== input.expectedSubjectRevision) throw new ComicMessageErrorV1('msg_dcc23ed38f')
  if (!['reviewed', 'locked'].includes(subject.status)) throw new ComicMessageErrorV1('msg_32d56dd1a3')
  if ((await inspectAdaptationFreshness(root.id!)).status !== 'unchanged') throw new ComicMessageErrorV1('msg_114c2007c5')
  if (root.visualBibleSourceManifestVersion !== root.activeSourceManifestVersion || !root.visualBible) throw new ComicMessageErrorV1('msg_593f71caee')
  const binding = imageBindingFromAIConfigV1(input.aiConfig, input.imageModel)
  const capabilityWarnings: string[] = []
  if (root.targetSpec.imageCapabilityRequirement.commercialUseRequired && input.rights.commercialUse !== 'allowed') throw new ComicMessageErrorV1('msg_efe7251cda')
  if (root.targetSpec.imageCapabilityRequirement.referenceImage && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage) capabilityWarnings.push('目标规格要求参考图，但当前 provider 未声明参考图能力')
  if (root.targetSpec.imageCapabilityRequirement.deterministicSeed && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.deterministicSeed) capabilityWarnings.push('目标规格要求确定性 seed，但当前 provider 未声明 seed 能力')
  const requestedReferenceAssetKeys = subject.selectedMediaAssetKey ? [subject.selectedMediaAssetKey] : []
  if (requestedReferenceAssetKeys.length && !OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage) capabilityWarnings.push('当前 provider 不支持参考图，新候选无法直接继承已选设定图')
  if (capabilityWarnings.length && !input.allowLimitedConsistency) throw new ComicMessageErrorV1('msg_4610740750', { p0: language => capabilityWarnings.map(comicDiagnosticLabelV1).map(format => format(language)).join(language === 'zh-CN' ? '；' : '; ') })
  const transmittedReferenceAssetKeys = OPENAI_COMPATIBLE_IMAGE_CAPABILITY_V1.referenceImage ? requestedReferenceAssetKeys : []
  const prompt = buildComicSubjectReferencePromptV2(root, subject, locale)
  const promptHash = await hashCanonicalValue({ prompt })
  const requestIdentity = {
    version: 2, workId: scope.workId, subjectStableKey: subject.stableKey, subjectRevision: subject.revision,
    sourceManifestVersion: root.activeSourceManifestVersion, visualBibleHash: await hashCanonicalValue(root.visualBible), requestedReferenceAssetKeys, transmittedReferenceAssetKeys,
    provider: binding.provider, model: binding.model, count: input.count, promptHash,
    regenerateNonce: input.regenerateNonce?.trim() || null,
    ...(input.bindRightsToRequest ? { delivery: binding.baseUrl, rights: {
      attribution: input.rights.attribution, declaration: input.rights.declaration,
      commercialUse: input.rights.commercialUse, redistribution: input.rights.redistribution,
    } } : {}),
  }
  const requestHash = await hashCanonicalValue(requestIdentity)
  const logicalPromptHash = locale === undefined || locale === 'en' ? promptHash : await hashCanonicalValue({ prompt: buildComicSubjectReferencePromptV2(root, subject) })
  const logicalRequestHash = logicalPromptHash === promptHash ? requestHash : await hashCanonicalValue({ ...requestIdentity, promptHash: logicalPromptHash })
  const providerSize = subjectCandidateSize(subject.kind)

  return { scope, root, subject, providerSize, binding, capabilityWarnings, transmittedReferenceAssetKeys, requestedReferenceAssetKeys, prompt, promptHash, requestHash, requestIdentity, logicalRequestHash }
}

export async function generateComicSubjectCandidatesV1(input: ComicSubjectImageInputV1): Promise<ComicImageGenerationResultV1> {
  const { scope, root, subject, providerSize, binding, capabilityWarnings, transmittedReferenceAssetKeys, prompt, promptHash, requestHash, requestIdentity, logicalRequestHash } = await prepareComicSubjectImage(input)
  if (input.expectedRequestHash !== undefined && input.expectedRequestHash !== requestHash) throw new ProjectCopyError('/source_f69f3b2e527e1431b640fc01', '[media] 作者确认的图片请求已经变化')
  const reuseRequestHash = (await readComicImageSubmissionV1(scope, logicalRequestHash)) ?? requestHash
  const existing = await db.comicMediaAssets.where('requestHash').equals(reuseRequestHash).toArray()
  if (existing.length) {
    const available = existing.filter(asset => asset.disposition === 'available').sort((left, right) => left.candidateIndex - right.candidateIndex)
    if (existing.length !== input.count || available.length !== input.count || new Set(available.map(asset => asset.candidateIndex)).size !== input.count || available.some((asset, index) => asset.candidateIndex !== index || asset.subjectKey !== subject.stableKey || asset.panelId !== null || asset.role !== roleForSubject(subject) || asset.workId !== scope.workId || asset.projectId !== scope.projectId || asset.adaptationProjectId !== root.id || asset.origin !== 'generated')) throw new ComicMessageErrorV1('msg_aa0b3ad43a')
    available.forEach(assertComicMediaAssetV1)
    if (available.some(asset => asset.promptHash !== available[0].promptHash || asset.providerReceipt?.provider !== binding.provider || asset.providerReceipt.model !== binding.model)
      || await hashCanonicalValue({ ...requestIdentity, promptHash: available[0].promptHash }) !== reuseRequestHash) throw new ComicMessageErrorV1('msg_aa0b3ad43a')
    return { assets: available, requestHash: reuseRequestHash, reused: true, capabilityWarnings }
  }
  assertComicPromptLengthV1(prompt, 'subject')
  await input.assertMayDispatch?.()
  await claimComicImageRequestV1(scope, logicalRequestHash, requestHash, input.locale, input.assertCommitAuthority)
  input.signal?.throwIfAborted()
  const response = await requestOpenAICompatibleImagesV1({ binding, prompt, count: input.count, ...providerSize, signal: input.signal })
  const prepared = await Promise.all(response.images.map(prepareMediaBlobV1))
  if (prepared.some(image => image.width < root.targetSpec.imageCapabilityRequirement.minimumWidth || image.height < root.targetSpec.imageCapabilityRequirement.minimumHeight)) throw new ComicMessageErrorV1('msg_8a9e4402d2')
  const receipt = await createMediaProviderReceiptV1({ binding, requestId: response.requestId })
  const assets = await db.transaction('rw', scopeTransactionTables(db.comicMediaAssets, db.mediaBlobObjects, db.comicVisualSubjects, db.adaptationProjects), async () => {
    const [currentRoot, currentSubject] = await Promise.all([db.adaptationProjects.get(root.id!), db.comicVisualSubjects.get(subject.id!)])
    if (!currentRoot || currentRoot.revision !== root.revision || currentRoot.activeSourceManifestHash !== root.activeSourceManifestHash || !currentSubject || currentSubject.revision !== subject.revision) throw new ComicMessageErrorV1('msg_3bd785175a')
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
  if ((input.panelId == null) === (input.subjectId == null)) throw new ComicMessageErrorV1('msg_4c20d1770c')
  const scope = await resolveScope({ scope: input.scope })
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.comicMediaAssets, db.comicPages, db.comicPanels, db.comicVisualSubjects,
    ...(input.recordSelection ? [db.snapshots] : []), ...(input.expectedContentHash ? [db.mediaBlobObjects] : [])), async () => {
    const root = await requireComicRoot(scope, true)
    const asset = await db.comicMediaAssets.where('[workId+stableKey]').equals([scope.workId, input.assetKey]).first()
    if (!asset || asset.disposition !== 'available' || asset.adaptationProjectId !== root.id) throw new ComicMessageErrorV1('msg_a964bc36ec')
    if (input.expectedContentHash) {
      const blob = await db.mediaBlobObjects.get(asset.blobObjectId)
      if (!blob || blob.disposition !== 'available' || blob.storageState !== 'ready' || blob.contentHash !== input.expectedContentHash) {
        throw new ProjectCopyError('/source_2d2c8af0c4cbe8d07c858f68', '[media] 图片原件已变化')
      }
    }
    if (input.panelId != null) {
      const panel = await db.comicPanels.get(input.panelId)
      if (!panel || panel.workId !== scope.workId || panel.status === 'locked' || panel.revision !== input.expectedRevision || asset.role !== 'panel-render' || asset.panelId !== panel.id || (await db.comicPages.get(panel.pageId))?.adaptationProjectId !== root.id) throw new ComicMessageErrorV1('msg_f8014fbad9')
      const nextRevision = panel.revision + 1
      const next = { ...panel, selectedMediaAssetKey: asset.stableKey, narrativeReviewRevision: panel.narrativeReviewRevision === panel.revision ? nextRevision : panel.narrativeReviewRevision, visualReviewRevision: null, visualReviewBasis: null, visualReviewedAt: null, revision: nextRevision, updatedAt: Date.now() }
      await db.comicPanels.put(next)
      await input.recordSelection?.(next, asset)
      return next
    }
    const subject = await db.comicVisualSubjects.get(input.subjectId!)
    if (!subject || subject.workId !== scope.workId || subject.status === 'locked' || subject.revision !== input.expectedRevision || asset.subjectKey !== subject.stableKey || asset.role !== roleForSubject(subject)) throw new ComicMessageErrorV1('msg_dc82035705')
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
    if (current.id !== root.id) throw new ComicMessageErrorV1('msg_f0d68ae4eb')
    await commit?.assertBeforeChange?.(transaction)
    const [blob] = await removeComicMediaRowsInTransactionV1({ scope, adaptationProjectId: root.id!,
      assetKeys: [command.assetKey], clearReferences: command.clearReferences })
    if (blob == null) throw new ComicMessageErrorV1('msg_33ecc37eed')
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
  if (!asset || asset.disposition !== 'available') throw new ComicMessageErrorV1('msg_f3473fc6eb')
  const blob = await readVerifiedMediaBlobV1({ scope, blobObjectId: asset.blobObjectId })
  if (blob.width !== asset.quality.width || blob.height !== asset.quality.height || blob.mimeType !== asset.quality.mimeType) throw new ComicMessageErrorV1('msg_ca5267482b')
  return { asset, dataUrl: await mediaBlobDataUrlV1({ scope, blobObjectId: blob.id }) }
}
