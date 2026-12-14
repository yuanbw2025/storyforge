import { getProjectCopy } from '../../i18n/project-copy-browser'
import { projectUiFailure, projectUiMessageText, type ProjectUiMessage } from '../../i18n/project-message-state'
import { projectCapabilityIssueTextV1 } from '../../i18n/capability-readiness-copy'
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import type { MessageParams } from '../../i18n/types'
import { useTranslation } from '../../i18n'
import {
  aiTownDefaultText, productProductionText, productProductionVisualLabel, productProductionLaneLabel, productProductionCommandLabel, type ProductProductionKey, productProductionMediaActionMessage, productProductionMediaModeLabel, productProductionMessage as notice,
  productProductionUiDisplay, productProductionFailureDisplay, productProductionOriginalDiagnostic, ProductProductionUiError, type ProductProductionUiText, productProductionLabels, productProductionSourceFacets,
  productProductionSourceSummary, productProductionStatusLabel, productProductionArtifactLabel, productProductionTaskPresentation,
} from '../../i18n/product-production'
import { listLocalWorldReferenceChoicesV1 } from '../../lib/world-engine/reference-cache'
import { DeleteTextAdventureDraftButton } from './ProductDeleteButton'
import { freezeWorldSourcePurposeV1, revalidateWorldSourcePurposeV1 } from '../../lib/world-engine/source-purpose-actions'
import { type WorldSourcePurposeProofV1 } from '../../lib/world-engine/source-purpose-contract'
import { assertCurrentProductEntryV1, evaluateCurrentProductEntryV1, productCatalogIdForProductionV1 } from '../../lib/product/product-catalog'
import MediaSelection from '../character-interaction/MediaSelection'
import {chatVisualMediaProfileV1} from '../../lib/character-interaction/visual-intent'
import type {ChatMediaProductionDecisionV1} from '../../lib/character-interaction/media-selection'
import type { ChatAuthoringSettings } from '../../lib/character-interaction/authoring-contract'
import SituationSelection from '../character-interaction/SituationSelection'
import { ttrpgOpenOriginalBookingSummaryV1 } from '../../lib/ttrpg/open-original-response-review-service'
import { readTextOpenWorldSceneScriptsRepairCandidatesV1, readTextOpenWorldCraftingEconomyRepairCandidatesV1, readTextOpenWorldNpcRuntimeRepairCandidatesV1, type TextOpenWorldCatalogRepairCandidatePageV1 } from '../../lib/open-world/catalog-author-repair'
import { SCENE_SCRIPTS_REPAIR_SECTIONS_V1, type SceneScriptsRepairSectionV1 } from '../../lib/open-world/scene-scripts-production'
import { CRAFTING_ECONOMY_REPAIR_SECTIONS_V1, type CraftingEconomyRepairSectionV1 } from '../../lib/open-world/crafting-economy-catalog-production'
import { NPC_RUNTIME_REPAIR_SECTIONS_V1, type NpcRuntimeRepairSectionV1 } from '../../lib/open-world/npc-runtime-catalog-production'
import { readTextOpenWorldItemRewardRepairCandidatesV1, type TextOpenWorldItemRewardRepairCandidatePageV1 } from '../../lib/open-world/item-reward-author-repair'
import { ITEM_REWARD_REPAIR_SECTIONS_V1, type ItemRewardRepairSectionV1 } from '../../lib/open-world/item-reward-catalog-production'
import { readTextOpenWorldQuestFinalizeRepairCandidatesV1, type TextOpenWorldQuestFinalizeRepairCandidatePageV1 } from '../../lib/open-world/quest-finalize-author-repair'
import { QUEST_FINALIZE_REPAIR_SECTIONS_V1, type QuestFinalizeRepairSectionV1 } from '../../lib/open-world/quest-finalize-production'
import { canReviseTextContentBuildV1 } from '../../lib/product-production/text-content-revision'
import { productProductionFailureNeedsProviderAccountingV1 } from '../../lib/product-production/scheduler'
import { supportsProductProductionLocalRequestV1 } from '../../lib/product-production/local-request'
import TextAdventureContentRevisionPanel from './TextAdventureContentRevisionPanel'
import type { AvgAuthoringSettingsV1 } from '../../lib/avg/authoring-contract'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, Archive, ArchiveRestore, CheckCircle2, CirclePause, FileCheck2, Gamepad2, Loader2,
  Download, GitBranch, Lock, PackageCheck, Play, Plus, RefreshCw, Rocket, ShieldCheck, Sparkles,
  Square, Unlock, Upload,
} from 'lucide-react'
import {
  authorizeProductProductionStartV1,
  archiveProductProductionV1,
  beginProductProductionEvolutionV1,
  productStartingPointContentV1,
  canRecoverTextAdventureProductionBudgetV1,
  canRepairTextAdventureRuntimeCopyV1,
  canRepairTextAdventureVisualContractV1,
  canUpgradeTextAdventureProductionPlanV1,
  canRetryProductProductionBlockerV1,
  compileProductProductionBriefV3,
  consultProductProductionStartV1,
  createProductProductionWithBriefV1,
  draftTextAdventureCommunityCandidateRepairV1,
  evaluateProductProductionAuthorizationReadinessV1,
  inspectProductProductionCapabilityReadinessV1,
  isTextAdventureCommunityCandidateRepairRequiredV1,
  isTextAdventureMediaAnchorBlockerV1,
  isTextAdventureSourceDecisionBlockerV1,
  isChatSituationDecisionBlockerV1,
  confirmChatSituationDecisionV1,
  isChatMediaDecisionBlockerV1,
  confirmChatMediaDecisionV1,
  listProductProductionReviewArtifactsV1,
  listTextAdventureMediaAssetsV1,
  listProductProductionWorkspaceV1,
  publishProductProductionV1,
  readProductProductionDetailsV1,
  readProductProductionProgressV1,
  recoverImportedProductProductionProofsV1,
  readProductProductionTaskEvidenceV1,
  regenerateTextAdventureMediaAssetsV1,
  reviseTextAdventureMediaAssetV1,
  reviseTextAdventureContentV1,
  retryTextAdventureSourceReviewV1,
  retryProductProductionBlockerV1,
  resolveTextAdventureMediaAnchorDecisionV1,
  resolveTextAdventureSourceDecisionV1,
  restoreArchivedProductProductionV1,
  runAuthorizedProductProductionV1,
  saveStoppedProductProductionBriefRevisionV1,
  setProductProductionPausedV1,
  startProductProductionPreviewV1,
  stopProductProductionV1,
  upgradeTextAdventureProductionPlanV1,
  type ProductProductionDetailsV1,
  type ProductProductionProgressV1,
  type ProductProductionReviewArtifactV1,
  type TextAdventureMediaAssetV1,
} from '../../lib/product-production/service'
import type {
  ProductBuildCompatibilityReportV1, ProductEvolutionAffectedLaneV1, ProductProductionBriefV3, ProductProductionRecordV1,
  ProductProductionScaleV1, ProductProductionSourceOptionsV1, ProductProductionSourceSelectionV1,
  ProductStartingPointSuggestionV1, ProductionProductKindV1, TtrpgCampaignProposalSectionV2, WorkspaceScope,
  ProductProductionHandoffV1, WorldReferenceCatalogEntry,
  AiTownBriefSettingsV1,
} from '../../lib/types'
import { PRODUCT_BROWSER_PERFORMANCE_POLICY_V1 } from '../../lib/product-production/browser-performance'
import type {
  CompletedProductBuildPlaythroughV1,
  VerifiedProductBrowserPerformanceGateV1,
  VerifiedProductMainRoutePlaythroughGateV1,
  VerifiedProductMediaRuntimeGateV1,
  VerifiedTextAdventureHumanPlaytestGateV1,
  VerifiedTextAdventureHumanVisualReviewGateV1,
} from '../../lib/product-production/quality-receipts'
import type { InAppBrowserPerformanceLabProgressV1 } from '../../lib/product-production/in-app-browser-performance-lab'
import { parseProductProductionHandoffV1 } from '../../lib/product-production/handoff'
import { createDefaultTtrpgProductionWizardValueV2, type TtrpgProductionWizardValueV2 } from '../../lib/ttrpg/authoring-settings'
import TtrpgCampaignProposalSelector from '../ttrpg/TtrpgCampaignProposalSelector'
import TextAdventureProductionWizard, {
  createDefaultTextAdventureProductionWizardValueV1,
  toTextAdventureProductionBriefDraftV1,
  type TextAdventureProductionWizardValueV1,
} from '../text-game/TextAdventureProductionWizard'
import { minimumTextAdventureCommercialImageCountV1 } from '../../lib/adventure/production-brief'
import { useAIConfigStore } from '../../stores/ai-config'
import { resolveRequestConfig } from '../../lib/ai/client'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import {
  exportCommunityPrototypeDistributionBundleV2,
  exportProductDistributionBundleV2,
} from '../../lib/product-platform/distribution-bundle'
import { downloadTextFile } from '../../lib/export/text-export'
import { hashProductProductionValueV2 } from '../../lib/product-production/hash'
import { isTextOpenWorldBudgetRecoveryFailureV1 } from '../../lib/open-world/creator-budget-recovery-policy'
import { readTextOpenWorldProductionSourceKindV1 } from '../../lib/open-world/source-admission'

type RepairCandidateSectionV1 = SceneScriptsRepairSectionV1 | QuestFinalizeRepairSectionV1 | ItemRewardRepairSectionV1 | CraftingEconomyRepairSectionV1 | NpcRuntimeRepairSectionV1

import {
  inspectProductProductionBuildRecoveryPolicyV1,
  readProductProductionRecoveryTaskKeyV1,
} from '../../lib/product-production/recovery-policy'
import TextOpenWorldCreatorArtifactBrowser from '../text-game/TextOpenWorldCreatorArtifactBrowser'
import TextOpenWorldResponsibilityOverview from '../text-game/TextOpenWorldResponsibilityOverview'
import {
  TextAdventureMediaEvidence, TextAdventureMediaThumbnail, mediaRequirementDisplay,
  mediaArtifactPurposeLabel, mediaVisualReviewDisplay, visualReviewRepairTargets,
} from './TextAdventureMediaReview'
import TextOpenWorldCreatorMediaStudio from '../text-game/TextOpenWorldCreatorMediaStudio'
import TextOpenWorldVisualReview from '../text-game/TextOpenWorldVisualReview'
import TextOpenWorldCreatorQualityStudio from '../text-game/TextOpenWorldCreatorQualityStudio'
import TextOpenWorldCreatorReleaseStudio from '../text-game/TextOpenWorldCreatorReleaseStudio'
import { canReviseStoppedTextOpenWorldCreatorBriefV1 } from '../../lib/open-world/creator-brief-lifecycle'
export { TextAdventureMediaThumbnail, visualReviewRepairTargets } from './TextAdventureMediaReview'

type SupportedProduct = ProductionProductKindV1

import { DEFAULT_AI_TOWN_SETTINGS } from '../../lib/ai-town/authoring-contract'

interface CommandActivityV1 {
  label: ProductProductionUiText
  status: 'pending' | 'succeeded' | 'conflict'
  detail: ProductProductionUiText
}

const loadProductQualityReceiptsV1 = () => import('../../lib/product-production/quality-receipts')
const loadTtrpgProductionWizardV2 = () => import('../ttrpg/TtrpgProductionWizard')
const TtrpgProductionWizard = lazy(loadTtrpgProductionWizardV2)
const TtrpgOpenProductionReview = lazy(() => import('../ttrpg/TtrpgOpenProductionReview'))
const TtrpgOpenOriginalResponseHandoff = lazy(() => import('../ttrpg/TtrpgOpenOriginalResponseHandoff'))
const TtrpgOpenProductionBudgetRevision = lazy(() => import('../ttrpg/TtrpgOpenProductionBudgetRevision'))
const TtrpgOpenContentRevision = lazy(() => import('../ttrpg/TtrpgOpenContentRevision'))
const TextAdventurePackagePanel = lazy(() => import('./TextAdventurePackagePanel'))
const TextOpenWorldPausedTaskRevision = lazy(() => import('../text-game/TextOpenWorldPausedTaskRevision'))
const TextOpenWorldBudgetRecovery = lazy(() => import('../text-game/TextOpenWorldBudgetRecovery'))

function compactHash(value: string): string {
  return value ? `${value.slice(0, 10)}…${value.slice(-6)}` : '—'
}

function formatBytes(value: number): string {
  return value >= 1024 * 1024 ? `${(value / 1024 / 1024).toFixed(1)} MiB`
    : value >= 1024 ? `${(value / 1024).toFixed(1)} KiB` : `${value} B`
}

function formatDurationMs(value: number): string {
  const totalSeconds = Math.max(0, Math.floor(value / 1000))
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`
}

function nonEmptyLines(value: string): string[] {
  return [...new Set(value.split(/\r?\n/).map(line => line.trim()).filter(Boolean))]
}

function downloadJson(value: unknown, filename: string): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value)], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

function buildFailureSummary(value: string): string {
  try {
    const parsed = JSON.parse(value) as { taskKey?: unknown; detail?: unknown; code?: unknown }
    const task = typeof parsed.taskKey === 'string' ? parsed.taskKey : ''
    const detail = typeof parsed.detail === 'string' ? parsed.detail : typeof parsed.code === 'string' ? parsed.code : ''
    return [task, detail].filter(Boolean).join(' · ')
  } catch { return '' }
}

interface SourceDecisionDisplayV1 {
  decision: 'ready-with-private-additions' | 'blocked'
  gaps: string[]
  privateAdditions: Array<{ key: string; title: string; rationale: string }>
}

function sourceDecisionDisplay(
  artifacts: ProductProductionReviewArtifactV1[],
): SourceDecisionDisplayV1 | null {
  const artifact = artifacts.find(item => item.artifactKey === 'content.source-sufficiency')
  if (!artifact?.payload || typeof artifact.payload !== 'object' || Array.isArray(artifact.payload)) return null
  const row = artifact.payload as Record<string, unknown>
  if (row.decision !== 'ready-with-private-additions' && row.decision !== 'blocked') return null
  const gaps = Array.isArray(row.gaps) ? row.gaps.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const gap = value as Record<string, unknown>
    return typeof gap.description === 'string' ? [gap.description] : []
  }) : []
  const privateAdditions = Array.isArray(row.privateAdditions) ? row.privateAdditions.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const addition = value as Record<string, unknown>
    return typeof addition.key === 'string' && typeof addition.title === 'string'
      && typeof addition.rationale === 'string'
      ? [{ key: addition.key, title: addition.title, rationale: addition.rationale }]
      : []
  }) : []
  return { decision: row.decision, gaps, privateAdditions }
}

interface MediaAnchorDisplayV1 {
  style: string
  palette: string[]
  compositionRules: string[]
  continuityRules: string[]
  characterAnchors: Array<{
    characterKey: string
    name: string
    role: string
    identity: string
    visualAnchor: string
    palette: string[]
    requirementArtifactKeys: string[]
    hardConstraints: string[]
  }>
  assetRequirements: Array<{
    artifactKey: string
    mediaKind: string
    sceneTag: string
    beatKey: string
  }>
}

function mediaAnchorDisplay(
  artifacts: ProductProductionReviewArtifactV1[],
): MediaAnchorDisplayV1 | null {
  const artifact = artifacts.find(item => item.artifactKey === 'media.visual-bible')
  if (!artifact?.payload || typeof artifact.payload !== 'object' || Array.isArray(artifact.payload)) return null
  const row = artifact.payload as Record<string, unknown>
  if (typeof row.style !== 'string' || !Array.isArray(row.palette)
    || !Array.isArray(row.compositionRules) || !Array.isArray(row.continuityRules)
    || !Array.isArray(row.characterAnchors) || !Array.isArray(row.assetRequirements)) return null
  const characterAnchors = row.characterAnchors.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const anchor = value as Record<string, unknown>
    return typeof anchor.characterKey === 'string' && typeof anchor.name === 'string'
      && typeof anchor.role === 'string' && typeof anchor.identity === 'string'
      && typeof anchor.visualAnchor === 'string' && Array.isArray(anchor.palette)
      && Array.isArray(anchor.requirementArtifactKeys) && Array.isArray(anchor.hardConstraints)
      ? [{
          characterKey: anchor.characterKey,
          name: anchor.name,
          role: anchor.role,
          identity: anchor.identity,
          visualAnchor: anchor.visualAnchor,
          palette: anchor.palette.filter((color): color is string => typeof color === 'string'),
          requirementArtifactKeys: anchor.requirementArtifactKeys.filter((key): key is string => typeof key === 'string'),
          hardConstraints: anchor.hardConstraints.filter((rule): rule is string => typeof rule === 'string'),
        }]
      : []
  })
  const assetRequirements = row.assetRequirements.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const requirement = value as Record<string, unknown>
    return typeof requirement.artifactKey === 'string' && typeof requirement.mediaKind === 'string'
      && typeof requirement.sceneTag === 'string' && typeof requirement.beatKey === 'string'
      ? [{
          artifactKey: requirement.artifactKey, mediaKind: requirement.mediaKind,
          sceneTag: requirement.sceneTag, beatKey: requirement.beatKey,
        }] : []
  })
  return {
    style: row.style,
    palette: row.palette.filter((color): color is string => typeof color === 'string'),
    compositionRules: row.compositionRules.filter((rule): rule is string => typeof rule === 'string'),
    continuityRules: row.continuityRules.filter((rule): rule is string => typeof rule === 'string'),
    characterAnchors,
    assetRequirements,
  }
}

function buildFailureCode(value: string | undefined): string | null {
  if (!value) return null
  try {
    const parsed = JSON.parse(value) as { code?: unknown }
    return typeof parsed.code === 'string' ? parsed.code : null
  } catch { return null }
}

function budgetLedgerHasOutstandingReservations(value: string | undefined): boolean {
  if (!value || value === '{}') return false
  try {
    const parsed = JSON.parse(value) as { version?: unknown; attempts?: unknown }
    if (parsed.version !== 2 || !Array.isArray(parsed.attempts)) return true
    return parsed.attempts.some(attempt => {
      if (!attempt || typeof attempt !== 'object' || Array.isArray(attempt)) return true
      const row = attempt as Record<string, unknown>
      return row.usageKnown === false && row.usage != null
    })
  } catch { return true }
}

function compatibilityReport(value: string | undefined): ProductBuildCompatibilityReportV1 | null {
  if (!value) return null
  try {
    const parsed = JSON.parse(value) as Partial<ProductBuildCompatibilityReportV1>
    return parsed.schema === 'storyforge.product-build-compatibility' && parsed.version === 1
      && ['compatible', 'restart-recommended', 'breaking'].includes(parsed.level ?? '')
      ? parsed as ProductBuildCompatibilityReportV1 : null
  } catch { return null }
}

export function shouldAutoContinueProductProductionV1(input: {
  productionStatus: string | null
  buildStatus: string | null
  running: boolean
}): boolean {
  return !input.running && input.productionStatus === 'producing'
    && input.buildStatus != null && ['authorized', 'building'].includes(input.buildStatus)
}

export function productProductionRecoveryCheckDelayV1(
  progress: ProductProductionProgressV1,
  now = Date.now(),
): number | null {
  const recoveryTimes = progress.tasks.flatMap(task => (
    task.status === 'running' && task.recoveryCheckAt != null ? [task.recoveryCheckAt] : []
  ))
  if (progress.buildStatus !== 'building' || recoveryTimes.length === 0) return null
  return Math.max(250, Math.min(...recoveryTimes) - now + 50)
}

export default function ProductProductionStudio(props: {
  scope: WorkspaceScope
  worldGroupId?: number | null
  allowedProducts: readonly SupportedProduct[]
  initialProduct?: SupportedProduct
  /** Open an already-created Production instead of choosing the newest row. */
  initialProductionId?: number | null
  /** Embedded continuation used by product-specific creator workflows. */
  productionOnly?: boolean
  onReviseCreatorBrief?: (productionId: number) => Promise<void>
  initialSource?: ProductProductionHandoffV1 | null
  managedCreation?: boolean
  embedded?: boolean
  chatSetup?: {settings:ChatAuthoringSettings;title:string;worldReleaseId:number|null;sourcePurpose?:WorldSourcePurposeProofV1}
  avgSetup?: { settings: AvgAuthoringSettingsV1; title: string; worldReleaseId: number | null; sourcePurpose?: WorldSourcePurposeProofV1 }
  onProductionSelected?: (id: number | null) => void
  authorOptIn?: boolean
  view?: 'confirm' | 'production' | 'review' | 'release'
  onProductSelected?: (productType: SupportedProduct) => void
  onPublished?: (productType: SupportedProduct) => void
  onPreviewStarted?: (productType: SupportedProduct, sessionId: number) => void
}) {
  if (props.allowedProducts.length === 0) {
    throw new ProductProductionUiError(notice('upperProductProductionNoProducibleProductIs160'))
  }
  const { lang, t } = useTranslation()
  const productText = useCallback((key: ProductProductionKey, params?: MessageParams) => productProductionText(lang, key, params), [lang])
  const PRODUCT_LABELS = productProductionLabels(lang)
  const SOURCE_SELECTION_FACETS = productProductionSourceFacets(lang)
  const statusLabel = (value: string) => productProductionStatusLabel(value, lang)
  const reviewArtifactLabel = (key: string) => productProductionArtifactLabel(key, lang)
  const productionTaskPresentation = useCallback((key: string) => productProductionTaskPresentation(key, lang), [lang])
  const frozenSourceFacetSummary = (draft: ProductProductionBriefV3, options: ProductProductionSourceOptionsV1 | null) => productProductionSourceSummary(draft, options, lang)
  const initialProduct = props.initialProduct && props.allowedProducts.includes(props.initialProduct)
    ? props.initialProduct : props.allowedProducts[0]
  const [releases, setReleases] = useState<WorldReferenceCatalogEntry[]>([])
  const [productions, setProductions] = useState<ProductProductionRecordV1[]>([])
  const [selectedProductionId, setSelectedProductionId] = useState<number | null>(null)
  const [details, setDetails] = useState<ProductProductionDetailsV1 | null>(null)
  const [worldReleaseId, setWorldReleaseId] = useState<number | null>(props.chatSetup?.worldReleaseId ?? props.avgSetup?.worldReleaseId ?? null)
  const [purposeChoices, setPurposeChoices] = useState<Awaited<ReturnType<typeof listLocalWorldReferenceChoicesV1>>>([])
  const [pickedSource, setPickedSource] = useState<{ releaseId: number; declarationHash?: string; key: string; useSetupPurpose?: boolean } | null>(null)
  const [suggestions, setSuggestions] = useState<ProductStartingPointSuggestionV1[]>([])
  const [suggestionKey, setSuggestionKey] = useState('')
  const [sourceOptions, setSourceOptions] = useState<ProductProductionSourceOptionsV1 | null>(null)
  const [selectionDefaults, setSelectionDefaults] = useState<Record<string, ProductProductionSourceSelectionV1>>({})
  const [sourceSelection, setSourceSelection] = useState<ProductProductionSourceSelectionV1 | null>(null)
  const [title, setTitle] = useState(props.chatSetup?.title ?? props.avgSetup?.title ?? '')
  const [openingSituation, setOpeningSituation] = useState(props.chatSetup?.settings.openingSituation ?? props.avgSetup?.settings.openingSituation ?? '')
  const [playerRole, setPlayerRole] = useState(props.chatSetup?.settings.playerRole ?? props.avgSetup?.settings.playerRole ?? '')
  const [scale, setScale] = useState<ProductProductionScaleV1['scope']>(
    initialProduct === 'text-adventure' ? 'short-arc' : 'scene',
  )
  const [requiredFactsText, setRequiredFactsText] = useState('')
  const [forbiddenChangesText, setForbiddenChangesText] = useState('')
  // Only unedited software defaults follow the display language. An explicit empty value is also input.
  const [contentBoundariesTextInput, setContentBoundariesText] = useState<string | null>(null)
  const contentBoundariesText = contentBoundariesTextInput ?? productText('doNotGenerateUnauthorizedExplicitOrHateful161')
  const [productType, setProductType] = useState<SupportedProduct>(initialProduct)
  const [qualityProfile, setQualityProfile] = useState<ProductProductionBriefV3['qualityProfile']>(props.chatSetup?.settings.qualityProfile ?? props.avgSetup?.settings.qualityProfile ?? 'prototype')
  const [visualLevel, setVisualLevel] = useState<'none' | 'key-scenes' | 'illustrated'>(
    props.avgSetup?.settings.visualLevel
      ?? (initialProduct === 'character-interaction' && props.chatSetup?.settings.version === 3 && props.chatSetup.settings.visuals?.version === 2 ? 'key-scenes' : initialProduct === 'avg' || initialProduct === 'ai-town' || initialProduct === 'text-adventure'
        ? 'key-scenes' : 'none'),
  )
  const [audioLevel, setAudioLevel] = useState<'none' | 'music-sfx'>(props.avgSetup?.settings.audioLevel ?? (initialProduct === 'avg' ? 'music-sfx' : 'none'))
  const [confirmTtrpgDefaultMappings, setConfirmTtrpgDefaultMappings] = useState(false)
  const [tabletopInputs, setTtrpgWizard] = useState<TtrpgProductionWizardValueV2 | null>(null)
  const ttrpgWizard = useMemo(() => productType === 'ttrpg'
    ? tabletopInputs ?? createDefaultTtrpgProductionWizardValueV2(lang)
    : null, [lang, productType, tabletopInputs])
  const [textAdventureWizard, setTextAdventureWizard] = useState<TextAdventureProductionWizardValueV1>(
    () => createDefaultTextAdventureProductionWizardValueV1(initialProduct === 'text-adventure' ? 'short-arc' : 'scene'),
  )
  const [townInputs, setAiTownSettings] = useState<Partial<AiTownBriefSettingsV1>>({})
  const aiTownSettings: AiTownBriefSettingsV1 = { ...DEFAULT_AI_TOWN_SETTINGS, ...aiTownDefaultText(lang), ...townInputs }
  const [draft, setDraft] = useState<ProductProductionBriefV3 | null>(null)
  const [briefRepairDraft, setBriefRepairDraft] = useState<{
    productionId: number
    brief: ProductProductionBriefV3
  } | null>(null)
  const [commandBusy, setBusy] = useState(false)
  const [progressReadState, setProgressReadState] = useState<'ready' | 'loading' | 'error'>('ready')
  const progressReadReadyRef = useRef(true)
  const progressReadBlocked = progressReadState !== 'ready'
  const [ttrpgBudgetBusyOwner, setTtrpgBudgetBusyOwner] = useState<string | null>(null)
  const [ttrpgContentBusyOwner, setTtrpgContentBusyOwner] = useState<string | null>(null)
  const ttrpgBudgetBusyKey = JSON.stringify([props.scope.projectId, props.scope.worldId, props.scope.workId, details?.production.id ?? null])
  const busy = commandBusy || progressReadState === 'loading'
    || ttrpgBudgetBusyOwner === ttrpgBudgetBusyKey || ttrpgContentBusyOwner === ttrpgBudgetBusyKey
  const [productionRunning, setProductionRunning] = useState(false)
  const [campaignProposalRunning, setCampaignProposalRunning] = useState(false)
  const [progress, setProgress] = useState<ProductProductionProgressV1 | null>(null)
  const [taskEvidence, setTaskEvidence] = useState<{ taskKey: string; text: ProductProductionUiText } | null>(null)
  const [responsibilityArtifactFocus, setResponsibilityArtifactFocus] = useState<{
    productionId: number; artifactKey: string; requestId: number
  } | null>(null)
  const [repairNote, setRepairNote] = useState('')
  const [authorDraftJson, setAuthorDraftJson] = useState('')
  const [originalResponseDraftSource, setOriginalResponseDraftSource] = useState<{ ownerKey: string;
    source: import('../../lib/ttrpg/open-original-response-review-service').TtrpgOpenOriginalResponseRefV1 } | null>(null)
  const [originalHandoffBusyOwner, setOriginalHandoffBusyOwner] = useState<string | null>(null)
  const [repairCandidatePage, setRepairCandidatePage] = useState<((TextOpenWorldQuestFinalizeRepairCandidatePageV1 | TextOpenWorldItemRewardRepairCandidatePageV1 | TextOpenWorldCatalogRepairCandidatePageV1) & { taskKey: string; presentationLocale?: typeof lang }) | null>(null)
  const [repairCandidateSection, setRepairCandidateSection] = useState<RepairCandidateSectionV1>('objectives')
  const [contentRevision, setContentRevision] = useState<import('../../lib/types').TextAdventureContentRevisionV1 | null>(null)
  const [unknownResultDisposition, setUnknownResultDisposition] = useState<
    '' | 'confirmed-not-charged' | 'charge-reservation-upper-bound'
  >('')
  const recoveryDraftScopeRef = useRef<{
    scopeKey: string | null; productionId: number | null; buildId: number | null; controlEpoch: number | null
    taskKey: string | null; runId: number | null; attempt: number | null
  }>({ scopeKey: null, productionId: null, buildId: null, controlEpoch: null, taskKey: null, runId: null, attempt: null })
  const recoveryDraftControlEpoch = progress?.productionId === selectedProductionId
    ? progress.controlEpoch
    : details?.production.id === selectedProductionId
      ? details.build?.controlEpoch ?? null
      : null
  const recoveryDraftTaskKey = details?.build ? readProductProductionRecoveryTaskKeyV1(details.build.failureJson) : null
  const recoveryDraftTask = progress?.productionId === selectedProductionId && progress.buildId === details?.build?.id
    && progress.controlEpoch === recoveryDraftControlEpoch
    ? progress.tasks.find(task => task.taskKey === recoveryDraftTaskKey) : undefined
  const recoveryDraftIdentity = JSON.stringify({ scopeKey: JSON.stringify([props.scope.projectId, props.scope.worldId, props.scope.workId]),
    productionId: selectedProductionId, buildId: details?.build?.id ?? null, controlEpoch: recoveryDraftControlEpoch,
    taskKey: recoveryDraftTaskKey, runId: recoveryDraftTask?.runId ?? null, attempt: recoveryDraftTask?.attempt ?? null })
  useEffect(() => {
    const previous = recoveryDraftScopeRef.current
    const incoming: typeof previous = JSON.parse(recoveryDraftIdentity)
    const changed = previous.scopeKey !== incoming.scopeKey || previous.productionId !== incoming.productionId
      || (['buildId', 'controlEpoch', 'taskKey', 'runId', 'attempt'] as const)
        .some(key => previous[key] != null && incoming[key] != null && previous[key] !== incoming[key])
    // Filling the first async progress snapshot is not an owner change. Keep
    // the original behavior for authors who already typed while it was loading.
    recoveryDraftScopeRef.current = changed ? incoming : {
      ...incoming, buildId: incoming.buildId ?? previous.buildId, controlEpoch: incoming.controlEpoch ?? previous.controlEpoch,
      taskKey: incoming.taskKey ?? previous.taskKey, runId: incoming.runId ?? previous.runId, attempt: incoming.attempt ?? previous.attempt,
    }
    if (!changed) return
    setTaskEvidence(null)
    setOriginalResponseDraftSource(null)
    setOriginalHandoffBusyOwner(null)
    setRepairCandidatePage(null)
    setRepairNote('')
    setAuthorDraftJson('')
    setContentRevision(null)
    setUnknownResultDisposition('')
  }, [recoveryDraftIdentity])
  const [performanceGate, setPerformanceGate] = useState<VerifiedProductBrowserPerformanceGateV1 | null>(null)
  const [performanceGateErrorMessage, setPerformanceGateError] = useState<ProjectUiMessage>('')
  const performanceGateError = projectUiMessageText(performanceGateErrorMessage, lang)
  const [performanceLabRunning, setPerformanceLabRunning] = useState(false)
  const [performanceLabProgress, setPerformanceLabProgress] = useState<InAppBrowserPerformanceLabProgressV1 | null>(null)
  const [playthroughGate, setPlaythroughGate] = useState<VerifiedProductMainRoutePlaythroughGateV1 | null>(null)
  const [playthroughGateErrors, setPlaythroughGateErrors] = useState<ProjectUiMessage[]>([])
  const playthroughGateError = playthroughGateErrors.map(value => projectUiMessageText(value, lang)).filter(Boolean).join(lang === 'zh-CN' ? '；' : '; ')
  const [humanPlaytestGate, setHumanPlaytestGate] = useState<VerifiedTextAdventureHumanPlaytestGateV1 | null>(null)
  const [humanPlaytestGateErrorMessage, setHumanPlaytestGateError] = useState<ProjectUiMessage>('')
  const humanPlaytestGateError = projectUiMessageText(humanPlaytestGateErrorMessage, lang)
  const [humanPlaytestSessionId, setHumanPlaytestSessionId] = useState<number | null>(null)
  const [humanPlaytestRole, setHumanPlaytestRole] = useState<'author' | 'independent-player'>('author')
  const [humanPlaytestParticipantLabelInput, setHumanPlaytestParticipantLabel] = useState<string | null>(null)
  const humanPlaytestParticipantLabel = humanPlaytestParticipantLabelInput ?? productText('author162')
  const [humanPlaytestIndependenceConfirmed, setHumanPlaytestIndependenceConfirmed] = useState(false)
  const [humanPlaytestRatings, setHumanPlaytestRatings] = useState({
    comprehension: 0, pacing: 0, agency: 0, emotionalImpact: 0,
  })
  const [humanPlaytestFeedback, setHumanPlaytestFeedback] = useState({
    comprehensionObstacles: '', boringMoments: '', errors: '', choiceExperience: '', endingFeedback: '',
  })
  const [humanPlaytestBlockingIssues, setHumanPlaytestBlockingIssues] = useState('')
  const [humanPlaytestNote, setHumanPlaytestNote] = useState('')
  const [mediaRuntimeGate, setMediaRuntimeGate] = useState<VerifiedProductMediaRuntimeGateV1 | null>(null)
  const [mediaRuntimeGateErrorMessage, setMediaRuntimeGateError] = useState<ProjectUiMessage>('')
  const mediaRuntimeGateError = projectUiMessageText(mediaRuntimeGateErrorMessage, lang)
  const [humanVisualGate, setHumanVisualGate] = useState<VerifiedTextAdventureHumanVisualReviewGateV1 | null>(null)
  const [humanVisualGateErrorMessage, setHumanVisualGateError] = useState<ProjectUiMessage>('')
  const humanVisualGateError = projectUiMessageText(humanVisualGateErrorMessage, lang)
  const [humanVisualReviewReadyBuildId, setHumanVisualReviewReadyBuildId] = useState<number | null>(null)
  const [humanVisualDecisions, setHumanVisualDecisions] = useState<Record<string, 'approved' | 'rejected' | null>>({})
  const [humanVisualNotes, setHumanVisualNotes] = useState<Record<string, string>>({})
  const [mediaAnchorConfirmationNote, setMediaAnchorConfirmationNote] = useState('')
  const [mediaAnchorRevisionNote, setMediaAnchorRevisionNote] = useState('')
  const [completedPlaythroughs, setCompletedPlaythroughs] = useState<CompletedProductBuildPlaythroughV1[]>([])
  const [reviewArtifacts, setReviewArtifacts] = useState<ProductProductionReviewArtifactV1[]>([])
  const [mediaAssets, setMediaAssets] = useState<TextAdventureMediaAssetV1[]>([])
  const [mediaLicenseInput, setMediaLicense] = useState<string | null>(null)
  const mediaLicense = mediaLicenseInput ?? productText('originalWorkByTheAuthorLicensedFor163')
  const [mediaDeclarationInput, setMediaDeclaration] = useState<string | null>(null)
  const mediaDeclaration = mediaDeclarationInput ?? productText('iConfirmThatIHoldTheNecessary164')
  const [mediaCommercialUse, setMediaCommercialUse] = useState(false)
  const [mediaRedistribution, setMediaRedistribution] = useState(false)
  const [message, setMessage] = useState<ProductProductionUiText>('')
  const [error, setError] = useState<ProductProductionUiText>('')
  const [lockedProductionUnavailable, setLockedProductionUnavailable] = useState(false)
  const [commandActivity, setCommandActivity] = useState<CommandActivityV1 | null>(null)
  const [evolutionGoal, setEvolutionGoal] = useState('')
  const [evolutionLanes, setEvolutionLanes] = useState<ProductEvolutionAffectedLaneV1[]>([
    'content', 'product', 'visual', 'audio',
  ])
  const productionAbort = useRef<AbortController | null>(null)
  const productionRecoveryTimer = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null)
  const performanceLabAbort = useRef<AbortController | null>(null)
  const performanceLabHost = useRef<HTMLDivElement | null>(null)
  const productionRunningRef = useRef(false)
  const startCurrentProductionRef = useRef<(productionId: number) => Promise<void>>(async () => undefined)
  const queuedProductionIdRef = useRef<number | null>(null)
  const selectedProductionIdRef = useRef<number | null>(null)
  selectedProductionIdRef.current = selectedProductionId
  const workspaceReadKey = `${props.scope.projectId}:${props.scope.worldId}:${props.scope.workId}:${props.initialProductionId ?? null}:${props.allowedProducts.join(',')}`
  const workspaceReadKeyRef = useRef(workspaceReadKey)
  workspaceReadKeyRef.current = workspaceReadKey
  const workspaceReadGeneration = useRef(0)
  const mountedRef = useRef(false)
  useLayoutEffect(() => {
    const readGeneration = workspaceReadGeneration
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      readGeneration.current++
    }
  }, [])
  const briefSaveView = {
    ownerKey: JSON.stringify([props.scope.projectId, props.scope.worldId, props.scope.workId,
      props.allowedProducts, props.initialProduct ?? null, props.productionOnly ?? false]),
    setupKey: JSON.stringify([props.initialSource ?? null, props.chatSetup ?? null, props.avgSetup ?? null]),
    initialProductionId: props.initialProductionId ?? null,
    selectedProductionId, productType, worldReleaseId, sourceChoiceKey: pickedSource?.key ?? null, title, draft,
  }
  const briefSaveViewRef = useRef(briefSaveView)
  briefSaveViewRef.current = briefSaveView
  const commandUiGeneration = useRef(0)
  const invalidateCommandUi = useCallback(() => {
    commandUiGeneration.current++
    setBusy(false)
    setCommandActivity(null)
    setError('')
    setMessage('')
  }, [])
  useLayoutEffect(() => {
    invalidateCommandUi()
  }, [briefSaveView.ownerKey, briefSaveView.setupKey, briefSaveView.sourceChoiceKey, productType, worldReleaseId, invalidateCommandUi])
  const sourceAdmissionKey = `${props.scope.projectId}:${props.scope.worldId}:${props.scope.workId}:${selectedProductionId}:${details?.production.id ?? null}:${details?.production.stateRevision ?? null}:${details?.brief?.briefHash ?? ''}`
  const sourceAdmissionKeyRef = useRef(sourceAdmissionKey)
  sourceAdmissionKeyRef.current = sourceAdmissionKey
  const [sourceAdmission, setSourceAdmission] = useState<{
    key: string; kind: 'checking' | 'world-release' | 'novel' | 'not-applicable' | 'error'; error?: ProjectUiMessage
  }>({ key: '', kind: 'checking' })
  const selectedSourceBelongsToScope = details?.production.id === selectedProductionId
    && details?.production.projectId === props.scope.projectId
    && details?.production.worldId === props.scope.worldId && details?.production.workId === props.scope.workId
  const sourceNewWorkAllowed = details == null || (selectedSourceBelongsToScope
    && (details.production.productType !== 'text-open-world' || (sourceAdmission.key === sourceAdmissionKey
      && ['world-release', 'not-applicable'].includes(sourceAdmission.kind))))
  const sourceNewWorkBlocked = !sourceNewWorkAllowed
  const catalogEntry = evaluateCurrentProductEntryV1(productCatalogIdForProductionV1(details?.production.productType ?? productType))
  const historicalNovelReadOnly = sourceAdmission.key === sourceAdmissionKey && sourceAdmission.kind === 'novel'
  useEffect(() => {
    let active = true
    if (details?.production.productType !== 'text-open-world' || selectedProductionId == null
      || !selectedSourceBelongsToScope) return
    setSourceAdmission({ key: sourceAdmissionKey, kind: 'checking' })
    void readTextOpenWorldProductionSourceKindV1({ scope: {
      projectId: props.scope.projectId, worldId: props.scope.worldId, workId: props.scope.workId,
    }, productionId: selectedProductionId })
      .then(kind => {
        if (active && sourceAdmissionKeyRef.current === sourceAdmissionKey) setSourceAdmission({ key: sourceAdmissionKey, kind })
      }).catch(cause => {
        if (active && sourceAdmissionKeyRef.current === sourceAdmissionKey) setSourceAdmission({ key: sourceAdmissionKey,
          kind: 'error', error: projectUiFailure(cause) })
      })
    return () => { active = false }
  }, [sourceAdmissionKey, selectedSourceBelongsToScope, details?.production.productType, selectedProductionId,
    props.scope.projectId, props.scope.worldId, props.scope.workId])
  const aiConfig = useAIConfigStore((state) => state.config)
  const {
    allowedProducts,
    initialSource,
    onProductSelected,
    scope,
  } = props

  const {chatSetup, avgSetup, onProductionSelected} = props
  const refreshWorkspace = useCallback(async (preferredId?: number | null, acceptsResult: () => boolean = () => true) => {
    // A stale closure must not invalidate a newer owner's in-flight read.
    if (!mountedRef.current || workspaceReadKeyRef.current !== workspaceReadKey || !acceptsResult()) return false
    const generation = ++workspaceReadGeneration.current
    const isCurrent = () => mountedRef.current && workspaceReadKeyRef.current === workspaceReadKey
      && workspaceReadGeneration.current === generation && acceptsResult()
    setHumanVisualReviewReadyBuildId(null)
    const { worldReleases: nextReleases, productions: nextProductions } = await listProductProductionWorkspaceV1(
      scope,
      allowedProducts,
      { narrativePreview: import.meta.env.DEV && new URLSearchParams(window.location.search).has('narrative-preview') },
    )
    if (!isCurrent()) return false
    setReleases(nextReleases)
    setProductions(nextProductions)
    const parsedInitialSource = initialSource ? parseProductProductionHandoffV1(initialSource) : null
    const handedOffRelease = parsedInitialSource
      ? nextReleases.find(release => release.reference.localReleaseRecordId === parsedInitialSource.worldReleaseId
        && release.reference.releaseHash === parsedInitialSource.worldContentHash)
      : null
    if (parsedInitialSource && (!handedOffRelease || !allowedProducts.includes(parsedInitialSource.productType))) {
      setError(notice('theWorldreleaseHandedOffByTheWorld165'))
    }
    setWorldReleaseId(current => parsedInitialSource
      ? handedOffRelease?.reference.localReleaseRecordId ?? null
      : chatSetup ? chatSetup.worldReleaseId : avgSetup ? avgSetup.worldReleaseId : current ?? nextReleases[0]?.reference.localReleaseRecordId ?? null)
    const lockedProduction = props.productionOnly
      ? props.initialProductionId == null
        ? null
        : nextProductions.find(row => row.id === props.initialProductionId) ?? null
      : null
    const lockedTargetMissing = props.productionOnly === true && lockedProduction == null
    setLockedProductionUnavailable(lockedTargetMissing)
    if (lockedTargetMissing) {
      queuedProductionIdRef.current = null
      productionAbort.current?.abort('locked-product-production-unavailable')
      setError(props.initialProductionId == null
        ? notice('theEmbeddedProductionEntryHasNoLocked166')
        : notice('lockedProductionDoesNotExistIsInvalid167', { p0: props.initialProductionId }))
    }
    const desired = props.productionOnly
      ? lockedProduction?.id ?? null
      : preferredId !== undefined
        ? preferredId
        : selectedProductionIdRef.current != null
            && nextProductions.some(row => row.id === selectedProductionIdRef.current)
          ? selectedProductionIdRef.current
          : props.initialProductionId != null
              && nextProductions.some(row => row.id === props.initialProductionId)
            ? props.initialProductionId
            : nextProductions[0]?.id ?? null
    selectedProductionIdRef.current = desired
    setSelectedProductionId(desired)
    onProductionSelected?.(desired)
    if (desired == null) {
      progressReadReadyRef.current = true
      setProgressReadState('ready')
      setDetails(null)
      setProgress(null)
      setPerformanceGate(null)
      setPerformanceGateError('')
      setPlaythroughGate(null)
      setPlaythroughGateErrors([])
      setMediaRuntimeGate(null)
      setMediaRuntimeGateError('')
      setHumanVisualGate(null)
      setHumanVisualGateError('')
      setHumanVisualDecisions({})
      setHumanVisualNotes({})
      setCompletedPlaythroughs([])
      setReviewArtifacts([])
      setMediaAssets([])
      return true
    }
    const nextDetails = await readProductProductionDetailsV1(scope, desired, allowedProducts)
    if (!isCurrent() || selectedProductionIdRef.current !== desired) return false
    const needsProgress = !!nextDetails.build && nextDetails.brief?.status === 'authorized'
    progressReadReadyRef.current = !needsProgress
    setProgressReadState(needsProgress ? 'loading' : 'ready')
    setProductType(nextDetails.production.productType)
    onProductSelected?.(nextDetails.production.productType)
    setDetails(nextDetails)
    setProgress(null)
    let nextProgress: ProductProductionProgressV1 | null = null
    try {
      if (needsProgress) nextProgress = await readProductProductionProgressV1({ scope, productionId: desired })
    } catch (cause) {
      if (!isCurrent() || selectedProductionIdRef.current !== desired) return false
      setProgressReadState('error')
      throw cause
    }
    if (!isCurrent() || selectedProductionIdRef.current !== desired) return false
    progressReadReadyRef.current = true
    setProgressReadState('ready')
    setProgress(nextProgress)
    if (nextDetails.build) {
      const qualityReceipts = await loadProductQualityReceiptsV1()
      setReviewArtifacts(await listProductProductionReviewArtifactsV1({
        scope,
        buildId: nextDetails.build.id!,
      }))
      const nextMediaAssets = nextDetails.production.productType === 'text-adventure'
        ? await listTextAdventureMediaAssetsV1({ scope, buildId: nextDetails.build.id! })
        : []
      setMediaAssets(nextMediaAssets)
      try {
        setPerformanceGate(await qualityReceipts.readLatestProductBrowserPerformanceGateV1({
          scope, productBuildId: nextDetails.build.id!,
        }))
        setPerformanceGateError('')
      } catch (cause) {
        setPerformanceGate(null)
        setPerformanceGateError(projectUiFailure(cause))
      }
      try {
        setMediaRuntimeGate(await qualityReceipts.readLatestProductMediaRuntimeGateV1({
          scope, productBuildId: nextDetails.build.id!,
        }))
        setMediaRuntimeGateError('')
      } catch (cause) {
        setMediaRuntimeGate(null)
        setMediaRuntimeGateError(projectUiFailure(cause))
      }
      const nextPlaythroughErrors: ProjectUiMessage[] = []
      try {
        setPlaythroughGate(await qualityReceipts.readLatestProductBuildMainRouteGateV1({
          scope, productBuildId: nextDetails.build.id!,
        }))
      } catch (cause) {
        setPlaythroughGate(null)
        nextPlaythroughErrors.push(projectUiFailure(cause))
      }
      let nextCompletedPlaythroughs: CompletedProductBuildPlaythroughV1[] = []
      try {
        nextCompletedPlaythroughs = await qualityReceipts.listCompletedProductBuildPlaythroughsV1({
          scope, productBuildId: nextDetails.build.id!,
        })
        setCompletedPlaythroughs(nextCompletedPlaythroughs)
        setHumanPlaytestSessionId(current => current != null
          && nextCompletedPlaythroughs.some(item => item.sessionId === current)
          ? current : nextCompletedPlaythroughs[0]?.sessionId ?? null)
      } catch (cause) {
        setCompletedPlaythroughs([])
        nextPlaythroughErrors.push(projectUiFailure(cause))
      }
      setPlaythroughGateErrors(nextPlaythroughErrors)
      let nextBrief: ProductProductionBriefV3 | null = null
      try { nextBrief = nextDetails.brief ? JSON.parse(nextDetails.brief.briefJson) as ProductProductionBriefV3 : null }
      catch { nextBrief = null }
      if (nextDetails.production.productType === 'text-adventure'
        && nextBrief?.qualityProfile === 'commercial-candidate') {
        try {
          setHumanPlaytestGate(await qualityReceipts.readLatestTextAdventureHumanPlaytestGateV1({
            scope, productBuildId: nextDetails.build.id!,
          }))
          setHumanPlaytestGateError('')
        } catch (cause) {
          setHumanPlaytestGate(null)
          setHumanPlaytestGateError(projectUiFailure(cause))
        }
      } else {
        setHumanPlaytestGate(null)
        setHumanPlaytestGateError('')
      }
      const humanVisualRequired = nextDetails.production.productType === 'text-adventure'
        && nextBrief?.qualityProfile === 'commercial-candidate'
        && nextMediaAssets.length > 0
        && ['preview-ready', 'release-ready'].includes(nextDetails.build.status)
      if (humanVisualRequired) {
        try {
          const nextHumanVisualGate = await qualityReceipts.readLatestTextAdventureHumanVisualReviewGateV1({
            scope, productBuildId: nextDetails.build.id!,
          })
          setHumanVisualGate(nextHumanVisualGate)
          setHumanVisualGateError('')
          setHumanVisualDecisions(Object.fromEntries(nextMediaAssets.map(asset => [
            asset.artifactKey,
            nextHumanVisualGate?.evidence.assets.find(item => item.artifactKey === asset.artifactKey)?.decision ?? null,
          ])))
          setHumanVisualNotes(Object.fromEntries(nextMediaAssets.map(asset => [
            asset.artifactKey,
            nextHumanVisualGate?.evidence.assets.find(item => item.artifactKey === asset.artifactKey)?.note ?? '',
          ])))
        } catch (cause) {
          setHumanVisualGate(null)
          setHumanVisualGateError(projectUiFailure(cause))
          setHumanVisualDecisions(Object.fromEntries(nextMediaAssets.map(asset => [asset.artifactKey, null])))
          setHumanVisualNotes(Object.fromEntries(nextMediaAssets.map(asset => [asset.artifactKey, ''])))
        }
      } else {
        setHumanVisualGate(null)
        setHumanVisualGateError('')
        setHumanVisualDecisions(Object.fromEntries(nextMediaAssets.map(asset => [asset.artifactKey, null])))
        setHumanVisualNotes(Object.fromEntries(nextMediaAssets.map(asset => [asset.artifactKey, ''])))
      }
      setHumanVisualReviewReadyBuildId(nextDetails.build.id!)
    } else {
      setPerformanceGate(null)
      setPerformanceGateError('')
      setPlaythroughGate(null)
      setPlaythroughGateErrors([])
      setHumanPlaytestGate(null)
      setHumanPlaytestGateError('')
      setHumanPlaytestSessionId(null)
      setMediaRuntimeGate(null)
      setMediaRuntimeGateError('')
      setHumanVisualGate(null)
      setHumanVisualGateError('')
      setHumanVisualDecisions({})
      setHumanVisualNotes({})
      setHumanVisualReviewReadyBuildId(null)
      setCompletedPlaythroughs([])
      setReviewArtifacts([])
      setMediaAssets([])
    }
    return isCurrent()
  }, [allowedProducts, initialSource, onProductSelected, props.initialProductionId, props.productionOnly, scope, chatSetup, avgSetup, onProductionSelected, workspaceReadKey])
  const refreshWorkspaceRef = useRef(refreshWorkspace)
  refreshWorkspaceRef.current = refreshWorkspace
  const refresh = useCallback(async (preferredId?: number | null) => {
    await refreshWorkspace(preferredId)
  }, [refreshWorkspace])

  useEffect(() => {
    let active = true
    void refresh().catch(cause => {
      if (active) setError(cause instanceof Error ? cause : new Error(String(cause)))
    })
    return () => { active = false }
  }, [refresh])
  useEffect(() => () => {
    queuedProductionIdRef.current = null
    if (productionRecoveryTimer.current != null) globalThis.clearTimeout(productionRecoveryTimer.current)
    productionAbort.current?.abort('product-production-studio-unmounted')
    performanceLabAbort.current?.abort('product-production-studio-unmounted')
  }, [])
  useEffect(() => () => {
    performanceLabAbort.current?.abort('product-production-build-changed')
  }, [details?.build?.id])

  const stillOwnsSourceChoice = (origin: typeof briefSaveView) => {
    const current = briefSaveViewRef.current
    return mountedRef.current && current.ownerKey === origin.ownerKey && current.setupKey === origin.setupKey
      && current.productType === origin.productType && current.worldReleaseId === origin.worldReleaseId
      && current.sourceChoiceKey === origin.sourceChoiceKey
  }

  const run = async (action: () => Promise<void | false>, label: ProductProductionUiText = notice('governedOperation168'), mode: 'new-work' | 'maintenance' = 'new-work') => {
    const generation = ++commandUiGeneration.current
    const origin = briefSaveViewRef.current
    // Parent selection of this run's first new intent is not a different user
    // choice. Explicit navigation invalidates only its transient UI ownership.
    const ownsUi = () => {
      return commandUiGeneration.current === generation && stillOwnsSourceChoice(origin)
    }
    setBusy(true); setError(''); setMessage('')
    const activity: CommandActivityV1 = { label, status: 'pending', detail: notice('waitingForADurableReceipt169') }
    setCommandActivity(activity)
    try {
      if (mode === 'new-work') assertCurrentProductEntryV1(productCatalogIdForProductionV1(details?.production.productType ?? productType))
      if (mode === 'new-work' && !progressReadReadyRef.current) throw new ProductProductionUiError(notice('productionProgressHasNotBeenVerifiedYet170'))
      if (mode === 'new-work' && (sourceNewWorkBlocked || sourceAdmissionKeyRef.current !== sourceAdmissionKey)) {
        throw new ProductProductionUiError(historicalNovelReadOnly ? notice('historicalWorldSourceRequired') : notice('productionSourcesHaveNotBeenVerifiedYet171'))
      }
      const applied = await action()
      if (!ownsUi()) return
      if (applied === false) {
        setCommandActivity(current => current === activity ? null : current)
        return
      }
      setCommandActivity({ label, status: 'succeeded', detail: notice('stateReverifiedAgainstThePersistedProjection172') })
    } catch (cause) {
      if (!ownsUi()) return
      const failure = cause instanceof Error ? cause : new Error(String(cause))
      const detail = failure.message
      setError(failure)
      setCommandActivity({
        label, status: 'conflict',
        detail: /conflict|revision|过期|stale/i.test(detail) ? notice('concurrentStateConflictDetected173', { p0: failure }) : failure,
      })
    }
    finally { if (ownsUi()) setBusy(false) }
  }

  const verifyPurpose = async (releaseId: number) => {
    const setup = props.chatSetup ?? props.avgSetup
    const carried = (!pickedSource || pickedSource.useSetupPurpose) && setup?.worldReleaseId === releaseId
      ? setup.sourcePurpose : undefined
    const purposeInput = { worldReleaseId: releaseId, expectedProjectId: props.scope.projectId,
      expectedWorldId: props.scope.worldId, purpose: productType }
    return carried ? revalidateWorldSourcePurposeV1({ ...purposeInput, proof: carried })
      : freezeWorldSourcePurposeV1({ ...purposeInput, sourceDeclarationHash: pickedSource?.releaseId === releaseId ? pickedSource.declarationHash : undefined })
  }

  const consult = () => run(async () => {
    if (worldReleaseId == null) throw new ProductProductionUiError(notice('publishAWorldreleaseFirst174'))
    const sourceChoice = briefSaveViewRef.current
    await verifyPurpose(worldReleaseId)
    const result = await consultProductProductionStartV1({ scope: props.scope, worldReleaseId, productType, locale: lang })
    if (!stillOwnsSourceChoice(sourceChoice)) return false
    setSuggestions(result.suggestions)
    setSourceOptions(result.sourceOptions)
    setSelectionDefaults(result.selectionDefaults)
    const preferred = result.suggestions.find(item => item.recommendedProductTypes.includes(productType)) ?? result.suggestions[0]
    setSuggestionKey(preferred?.suggestionKey ?? '')
    setSourceSelection(preferred ? structuredClone(result.selectionDefaults[preferred.suggestionKey]) : null)
    // 起点建议只补空值。作者在分析前已输入的标题、主角、规模和目标是本轮
    // 生产的最高优先级指令，不能被“推荐项”静默替换。
    setTitle(current => current.trim() ? current : preferred?.title ? productText('game175', { p0: productProductionUiDisplay(productStartingPointContentV1(preferred, 'title'), lang) }) : productText('newWorldGame176'))
    setOpeningSituation(current => current.trim() ? current : preferred ? productProductionUiDisplay(productStartingPointContentV1(preferred, 'openingConflict'), lang) : '')
    setPlayerRole(current => current.trim()
      ? current
      : preferred?.protagonistRefs.length ? productText('playTheSelectedProtagonist177') : productText('playAnActorInTheWorld178'))
    setDraft(null)
    setMessage(notice('traceableStartingPointsGeneratedThroughTheNeutral179', { p0: result.suggestions.length }))
  }, notice('analyzeWorldAndSuggestStartingPoints180'))

  useEffect(() => {
    setPickedSource(null)
  }, [props.scope.projectId, props.scope.worldId, props.scope.workId, props.initialSource?.worldReleaseId,
    props.chatSetup?.sourcePurpose?.evidenceHash, props.avgSetup?.sourcePurpose?.evidenceHash])

  useEffect(() => {
    let alive = true
    const narrativeProductType = productType === 'avg' || productType === 'character-interaction' ? productType : undefined
    void listLocalWorldReferenceChoicesV1({ purpose: productType, narrativeProductType, scope: { projectId: props.scope.projectId, worldId: props.scope.worldId } })
      .then(choices => { if (alive) setPurposeChoices(choices) })
      .catch(() => { if (alive) setPurposeChoices([]) })
    return () => { alive = false }
  }, [productType, props.scope.projectId, props.scope.worldId])

  const compileBrief = () => run(async () => {
    if (worldReleaseId == null || !suggestionKey) throw new ProductProductionUiError(notice('selectAWorldreleaseAndAGameStarting181'))
    if (productType === 'ttrpg' && !ttrpgWizard) throw new ProductProductionUiError(notice('theTtrpgCreationWizardIsStillLoading182'))
    const ttrpgWizardModule = productType === 'ttrpg' ? await loadTtrpgProductionWizardV2() : null
    const sourceChoice = briefSaveViewRef.current
    const sourcePurpose = await verifyPurpose(worldReleaseId)
    const next = await compileProductProductionBriefV3({
      scope: props.scope, worldReleaseId, sourcePurpose, suggestionKey, productType, qualityProfile, locale: lang,
      scale, visualLevel, audioLevel, playerRole, openingSituation,
      ...(productType === "character-interaction" && props.chatSetup ? {characterChat:{...props.chatSetup.settings,playerRole,openingSituation,qualityProfile}} : {}),
      ...(productType === 'avg' && props.avgSetup ? { avg: {...props.avgSetup.settings,playerRole,openingSituation,visualLevel: visualLevel === 'illustrated' ? 'key-scenes' : visualLevel,audioLevel,qualityProfile} } : {}),
      coreExperience: props.chatSetup ? [props.chatSetup.settings.experience].filter(v=>v.trim()) : props.avgSetup ? [props.avgSetup.settings.experience,props.avgSetup.settings.routes && productText('characterRoutes183', { p0: String(props.avgSetup.settings.routes) }),props.avgSetup.settings.variables && productText('variableGoals184', { p0: String(props.avgSetup.settings.variables) }),props.avgSetup.settings.endings && productText('endingDirections185', { p0: String(props.avgSetup.settings.endings) }),props.avgSetup.settings.choiceBoundaries && productText('choiceBoundaries186', { p0: String(props.avgSetup.settings.choiceBoundaries) })].filter(Boolean) : openingSituation ? [productText('consequentialChoices187'), openingSituation] : undefined,
      requiredFacts: nonEmptyLines(requiredFactsText),
      forbiddenChanges: nonEmptyLines(forbiddenChangesText),
      contentBoundaries: nonEmptyLines(props.chatSetup?.settings.contentBoundaries ?? contentBoundariesText),
      confirmTtrpgDefaultMappings: productType === 'ttrpg' && confirmTtrpgDefaultMappings,
      ttrpg: productType === 'ttrpg' && ttrpgWizard && ttrpgWizardModule ? ttrpgWizardModule.toTtrpgProductionBriefDraftInputV2({
        value: ttrpgWizard,
        sourceOptions,
        sourceSelection,
        openingSituation,
      }, lang) : undefined,
      aiTown: productType === 'ai-town' ? aiTownSettings : undefined,
      textAdventure: productType === 'text-adventure'
        ? toTextAdventureProductionBriefDraftV1(textAdventureWizard)
        : undefined,
      sourceSelection: sourceSelection ?? undefined,
    })
    if (!stillOwnsSourceChoice(sourceChoice)) return false
    setDraft(next)
    setMessage(next.unresolvedDecisionKeys.length
      ? notice('theBriefStillNeedsAuthorDecisions188', { p0: next.unresolvedDecisionKeys.length })
      : notice('strictBriefGeneratedCheckScopeMediaAnd189'))
  }, notice('compileBrief190'))

  const generateAiCampaignProposals = (sections?: TtrpgCampaignProposalSectionV2[]) => run(async () => {
    if (!draft?.ttrpg || draft.intent.productType !== 'ttrpg') throw new ProductProductionUiError(notice('compileTheTtrpgBriefFirst191'))
    const sourceHash = draft.source.worldContentHash
    const sourceChoice = briefSaveViewRef.current
    const sourcePurposeHash = draft.source.sourcePurpose?.evidenceHash
    setCampaignProposalRunning(true)
    try {
      const { generateTtrpgCampaignProposalCandidateV2 } = await import('../../lib/ttrpg/campaign-proposal-harness')
      const result = await generateTtrpgCampaignProposalCandidateV2({
        scope: props.scope,
        worldReleaseId: draft.source.worldReleaseId,
        sourcePurpose: draft.source.sourcePurpose,
        objective: draft.ttrpg.naturalLanguageInstruction,
        seed: {
          title: draft.ttrpg.campaign.title,
          background: draft.ttrpg.campaign.background,
          coreConflict: draft.ttrpg.campaign.coreConflict,
          opening: draft.ttrpg.story.openingScene,
          structure: draft.ttrpg.story.structure,
        },
        aiConfig,
        priorDesign: draft.ttrpg.campaignDesign,
        regenerateSections: sections,
      })
      if (!stillOwnsSourceChoice(sourceChoice)) return false
      setDraft(current => {
        if (!current?.ttrpg || current.source.worldContentHash !== sourceHash
          || current.source.sourcePurpose?.evidenceHash !== sourcePurposeHash) return current
        return {
          ...current,
          ttrpg: { ...current.ttrpg, campaignDesign: result.design },
          unresolvedDecisionKeys: [...new Set([
            ...current.unresolvedDecisionKeys.filter(key => key !== 'ttrpg-campaign-proposal-selection'),
            'ttrpg-campaign-proposal-selection',
          ])],
        }
      })
      setMessage(notice('aiHasPreservingSectionsRunReviewAnd192', { p0: sections?.length ? notice('regeneratedTheSelectedSections193', { p0: sections.flatMap((section, index) => index ? [notice('listSeparator'), section] : [section]) }) : notice('regeneratedAllUnlockedSections194'), p1: result.candidate.preservedSections.length, p2: result.candidate.runId }))
    } finally {
      setCampaignProposalRunning(false)
    }
  }, notice('generateAiCampaignProposal195'))

  const saveBrief = () => run(async () => {
    if (!draft || worldReleaseId == null || !title.trim()) throw new ProductProductionUiError(notice('generateABriefAndEnterTheGame196'))
    const request = briefSaveViewRef.current
    const productionId = await createProductProductionWithBriefV1({
      scope: props.scope, worldReleaseId, title, brief: draft,
    })
    const acceptsResult = () => {
      const current = briefSaveViewRef.current
      return stillOwnsSourceChoice(request)
        && current.title === request.title && current.draft === request.draft
        && (current.initialProductionId === request.initialProductionId || current.initialProductionId === productionId)
        && (current.selectedProductionId === request.selectedProductionId || current.selectedProductionId === productionId)
    }
    if (!acceptsResult()) return false
    // The parent may already have selected this exact new intent while its
    // Brief was being saved. Read through the current closure after the commit.
    const applied = await refreshWorkspaceRef.current(productionId, acceptsResult)
    if (!applied || !acceptsResult()) return false
    setSuggestions([]); setDraft(null)
    setMessage(notice('productionAndBriefRevisionSavedNoBuild197'))
  }, notice('saveBriefRevision198'))

  const exportCommunityGame = () => run(async () => {
    const productReleaseId = details?.production.currentProductReleaseId
    if (!productReleaseId) throw new ProductProductionUiError(notice('publishAVerifiedGameVersionFirst199'))
    const bundle = await exportProductDistributionBundleV2({ scope: props.scope, productReleaseId })
    await downloadTextFile(JSON.stringify(bundle), `${details.production.productionKey}.game.json`, 'application/json')
    setMessage(notice('completeGamePackageExportedAfterHashVerification200'))
  }, notice('exportCommunityGamePackage201'), 'maintenance')

  const prepareCommunityCandidateBriefRepair = () => run(async () => {
    if (!details?.production.id) throw new ProductProductionUiError(notice('thereIsNoProductionToRevise202'))
    const repaired = draftTextAdventureCommunityCandidateRepairV1(details)
    setBriefRepairDraft({ productionId: details.production.id, brief: repaired })
    setMessage(notice('briefRCandidateGeneratedFrozenWorldAnd203', { p0: (details.brief?.revision ?? 0) + 1 }))
  }, notice('generateCommunityCandidateBriefRevision204'))

  const saveCommunityCandidateBriefRepair = () => run(async () => {
    if (!details?.production.id || briefRepairDraft?.productionId !== details.production.id) {
      throw new ProductProductionUiError(notice('theCommunityCandidateBriefRevisionIsMissing205'))
    }
    const productionId = details.production.id
    await saveStoppedProductProductionBriefRevisionV1({
      scope: props.scope,
      details,
      brief: briefRepairDraft.brief,
    })
    setBriefRepairDraft(null)
    await refresh(productionId)
    setMessage(notice('revisedBriefSavedToTheSameProduction206'))
  }, notice('saveCommunityCandidateBriefRevision207'))

  const startProduction = async (productionId: number) => {
    if (!catalogEntry.enterable || !progressReadReadyRef.current || sourceNewWorkBlocked || sourceAdmissionKeyRef.current !== sourceAdmissionKey
      || selectedProductionIdRef.current !== productionId) return
    const currentRequest = () => sourceAdmissionKeyRef.current === sourceAdmissionKey
      && selectedProductionIdRef.current === productionId
    if (productionRunningRef.current) {
      queuedProductionIdRef.current = productionId
      return
    }
    productionRunningRef.current = true
    if (productionRecoveryTimer.current != null) {
      globalThis.clearTimeout(productionRecoveryTimer.current)
      productionRecoveryTimer.current = null
    }
    const controller = new AbortController()
    productionAbort.current = controller
    setProductionRunning(true); setError(''); setMessage(notice('reusingTheGlobalAiConfigurationInSettings208'))
    setCommandActivity({ label: notice('executeBuildDag209'), status: 'pending', detail: notice('theSchedulerIsSavingCheckpointsAndTask210') })
    try {
      const result = await runAuthorizedProductProductionV1({
        scope: props.scope, productionId, signal: controller.signal,
        onProgress: next => {
          if (currentRequest()) setProgress(next)
        },
      })
      if (currentRequest()) {
        setProgress(result)
        await refresh(productionId)
        setCommandActivity({ label: notice('executeBuildDag209'), status: 'succeeded', detail: notice('buildPersistedProjectionReverified211', { p0: result.buildStatus }) })
        const recoveryDelay = productProductionRecoveryCheckDelayV1(result)
        if (recoveryDelay != null) {
          const waitSeconds = Math.max(1, Math.ceil(recoveryDelay / 1_000))
          setMessage(notice('anInProgressTaskFromAnotherExecutor212', { p0: waitSeconds }))
          productionRecoveryTimer.current = globalThis.setTimeout(() => {
            productionRecoveryTimer.current = null
            if (!currentRequest()) return
            if (productionRunningRef.current) queuedProductionIdRef.current = productionId
            else void startProduction(productionId)
          }, recoveryDelay)
        } else setMessage(result.buildStatus === 'release-ready'
          ? notice('automaticProductionFinishedTheBuildPassedHard213')
          : result.buildStatus === 'preview-ready'
            ? notice('automaticProductionFinishedAndTheBuildIs214')
            : notice('schedulingStoppedAtARecoverableBoundaryCheck215'))
      }
    } catch (cause) {
      if (currentRequest()) {
        if (!controller.signal.aborted) {
          const detail = cause instanceof Error ? cause : new Error(String(cause))
          setError(detail)
          setCommandActivity({ label: notice('executeBuildDag209'), status: 'conflict', detail })
        }
        await refresh(productionId).catch(() => undefined)
      }
    } finally {
      if (productionAbort.current === controller) productionAbort.current = null
      productionRunningRef.current = false
      setProductionRunning(false)
      const queuedProductionId = queuedProductionIdRef.current
      queuedProductionIdRef.current = null
      if (queuedProductionId != null) queueMicrotask(() => { void startCurrentProductionRef.current(queuedProductionId) })
    }
  }

  startCurrentProductionRef.current = startProduction

  // “开始制作”是持续有效的作者命令，不是只存在于当前组件生命周期的点击事件。
  // 切页、刷新或浏览器崩溃后，只要 durable Production/Build 仍处于可执行态，
  // 工作台就从 checkpoint 自动续跑；pause/stop 会先改变持久状态和 epoch，因而不会命中这里。
  useEffect(() => {
    const productionId = details?.production.id
    const productionStatus = details?.production.status
    const buildStatus = details?.build?.status
    if (!catalogEntry.enterable || progressReadState !== 'ready' || sourceNewWorkBlocked || productionId == null || !shouldAutoContinueProductProductionV1({
      productionStatus: productionStatus ?? null,
      buildStatus: buildStatus ?? null,
      running: productionRunningRef.current,
    })) return
    void startProduction(productionId)
  }, [details?.production.id, details?.production.status, details?.build?.status, sourceNewWorkBlocked, sourceAdmissionKey, progressReadState, catalogEntry.enterable]) // eslint-disable-line react-hooks/exhaustive-deps

  const authorize = () => run(async () => {
    if (props.authorOptIn === false) throw new ProductProductionUiError(notice('confirmThatAutomaticProductionIsEnabledFor216'))
    if (!details) throw new ProductProductionUiError(notice('theCurrentProductionIsMissing217'))
    const productionId = details.production.id!
    await authorizeProductProductionStartV1({ scope: props.scope, details, locale: lang })
    await refresh(productionId)
    setMessage(notice('authorAuthorizationRecordedAndBuildCreatedProduction218'))
  }, notice('authorizeAndStartProduction219'))

  const build = () => {
    if (!details?.production.id) throw new ProductProductionUiError(notice('productionIsMissing220'))
    void startProduction(details.production.id)
  }

  const pauseOrResume = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    if (details.production.status !== 'paused') {
      queuedProductionIdRef.current = null
      if (productionRecoveryTimer.current != null) globalThis.clearTimeout(productionRecoveryTimer.current)
      productionRecoveryTimer.current = null
      productionAbort.current?.abort('author-paused')
    }
    const result = await setProductProductionPausedV1({
      scope: props.scope,
      production: details.production,
      build: details.build,
      ...(unknownResultDisposition
        ? { pausedReservationDisposition: unknownResultDisposition }
        : {}),
    })
    if (result === 'resumed') setUnknownResultDisposition('')
    await refresh(details.production.id)
    setMessage(result === 'resumed'
      ? notice('buildResumedRequestsStillInFlightAt221')
      : notice('buildPausedAndControlEpochIncrementedAny222'))
  }, details?.production.status === 'paused' ? notice('resumeProduction223') : notice('pauseProduction224'), details?.production.status === 'paused' ? 'new-work' : 'maintenance')

  const resumeWithContentRevision = () => run(async () => {
    if (!details || !contentRevision) throw new ProductProductionUiError(notice('loadTheContentPlanToReviseFirst225'))
    await setProductProductionPausedV1({
      scope: props.scope, production: details.production, build: details.build,
      contentRevision,
      ...(unknownResultDisposition ? { pausedReservationDisposition: unknownResultDisposition } : {}),
    })
    setContentRevision(null)
    setUnknownResultDisposition('')
    await refresh(details.production.id)
    setMessage(notice('contentRevisionSavedTheOriginalIsKept226'))
  }, notice('saveContentRevisionAndContinue227'))

  const resumeWithOpenWorldRevision = (revision: import('../../lib/types').TextOpenWorldContentRevisionV1) => void run(async () => {
    if (!details) throw new ProductProductionUiError(notice('theCurrentProductionRecordIsMissing228'))
    await setProductProductionPausedV1({ scope: props.scope, production: details.production, build: details.build,
      openWorldContentRevision: revision,
      ...(unknownResultDisposition ? { pausedReservationDisposition: unknownResultDisposition } : {}),
    })
    setUnknownResultDisposition('')
    await refresh(details.production.id)
    setMessage(notice('revisionAuthorizationSavedTheOriginalAndCall229'))
  }, notice('saveOpenWorldContentRevisionAndContinue230'))

  const stop = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    queuedProductionIdRef.current = null
    if (productionRecoveryTimer.current != null) globalThis.clearTimeout(productionRecoveryTimer.current)
    productionRecoveryTimer.current = null
    productionAbort.current?.abort('author-stopped')
    await stopProductProductionV1({ scope: props.scope, production: details.production })
    await refresh(details.production.id)
    setMessage(notice('productionStoppedUnreleasedArtifactsAreRetainedFor231'))
  }, notice('stopProduction232'), 'maintenance')

  const archiveOrRestore = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const restoring = details.production.status === 'archived'
    if (restoring) await restoreArchivedProductProductionV1({ scope: props.scope, production: details.production })
    else await archiveProductProductionV1({ scope: props.scope, production: details.production })
    await refresh(details.production.id)
    setMessage(restoring
      ? notice('productionRestoredFromArchiveMetadataOldBuild233')
      : notice('productionArchivedInARecoverableStateBuilds234'))
  }, details?.production.status === 'archived' ? notice('restoreArchive235') : notice('archiveProduction236'), 'maintenance')

  const publish = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const { prepared, receipt } = await publishProductProductionV1({
      scope: props.scope, productionId: details.production.id!,
    })
    await refresh(details.production.id)
    setMessage(notice('productreleaseVPublishedAtomicallyPlayersReadThe237', { p0: receipt.releaseVersion }))
    props.onPublished?.(prepared.productType as SupportedProduct)
  }, notice('publishAtomically238'))

  const exportCommunityPrototype = () => run(async () => {
    if (!details?.production.id || !details.build) throw new ProductProductionUiError(notice('noExportableBuild239'))
    const bundle = await exportCommunityPrototypeDistributionBundleV2({
      scope: props.scope,
      productionId: details.production.id,
    })
    downloadJson(
      bundle,
      `storyforge-${details.production.productType}-community-prototype-b${details.build.buildNumber}.json`,
    )
    setMessage(notice('communityPrototypePackageVerifiedAndExportedIt240', { p0: compactHash(bundle.bundleHash) }))
  }, notice('exportCommunityPrototypePackage241'), 'maintenance')

  const inspectTaskEvidence = (taskKey: string) => run(async () => {
    if (!details?.production.id) throw new ProductProductionUiError(notice('theCurrentProductionIsMissing217'))
    const rows = await readProductProductionTaskEvidenceV1({
      scope: props.scope,
      productionId: details.production.id,
      taskKey,
    })
    setTaskEvidence({
      taskKey,
      text: rows.length > 0 ? JSON.stringify(rows, null, 2) : notice('thisTaskHasNoFrozenEvidenceTo242'),
    })
  }, notice('readTaskEvidence243'), 'maintenance')

  const inspectOriginalLocalRequest = (taskKey: string, runId: number, attempt: number) => run(async () => {
    if (!details?.production.id || !details.build?.id) throw new ProductProductionUiError(notice('theCurrentProductionTaskIsMissing244'))
    const { readProductProductionOriginalLocalReceiptV1 } = await import('../../lib/product-production/local-request')
    const receipt = await readProductProductionOriginalLocalReceiptV1({ scope: props.scope,
      productionId: details.production.id, buildId: details.build.id, taskKey, runId, attempt })
    setTaskEvidence({ taskKey, text: receipt.status === 'unbound'
      ? notice('theOriginalTaskHasNoLocalRequest245')
      : [notice('readOnlyOriginalRequestLookup246', { p0: receipt.status, p1: receipt.source === 'owner' ? notice('savedOriginalWorkText247') : notice('originalLocalReceipt248') }),
        notice('thisLookupDidNotRegenerateSettleOr249'),
        notice('requestModelActualUsage250', { p0: receipt.requestId, p1: receipt.model, p2: JSON.stringify(receipt.usage), p3: receipt.text })] })
  }, notice('lookUpOriginalLocalRequest251'), 'maintenance')

  const preview = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const opened = await startProductProductionPreviewV1({
      scope: props.scope, productionId: details.production.id!, worldGroupId: props.worldGroupId ?? null,
    })
    setMessage(notice('createdASeparatePreviewSaveFromUnreleased252', { p0: details.build?.buildNumber }))
    props.onPreviewStarted?.(opened.productType, opened.sessionId)
  }, notice('startBuildPreview253'), 'maintenance')

  const recoverImportedProofs = () => run(async () => {
    if (!details?.production.id) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const recovered = await recoverImportedProductProductionProofsV1({
      scope: props.scope,
      productionId: details.production.id,
    })
    setProgress(recovered)
    setMessage(recovered.terminal
      ? notice('importedRunsArtifactsMediaAndTheBuild254')
      : notice('importedProofsForCompletedTasksWereReverified255'))
    await refresh(details.production.id)
  }, notice('reverifyImportedProductionProofs256'), 'maintenance')

  const confirmMainRoutePlaythrough = () => run(async () => {
    if (!details?.build) throw new ProductProductionUiError(notice('theCurrentBuildIsMissing257'))
    const candidate = completedPlaythroughs[0]
    if (!candidate) throw new ProductProductionUiError(notice('playTheCurrentUnreleasedBuildAndReach258'))
    const userAgent = navigator.userAgent || 'unknown-browser'
    const browserName = /Edg\//.test(userAgent) ? 'edge'
      : /Chrome\//.test(userAgent) ? 'chromium'
        : /Firefox\//.test(userAgent) ? 'firefox'
          : /Safari\//.test(userAgent) ? 'safari' : 'browser'
    const qualityReceipts = await loadProductQualityReceiptsV1()
    await qualityReceipts.recordProductBuildMainRoutePlaythroughV1({
      scope: props.scope,
      productBuildId: details.build.id!,
      productRuntimeSessionId: candidate.sessionId,
      authorConfirmation: 'author-confirmed-main-route',
      environment: {
        browserName,
        browserVersion: userAgent,
        platform: navigator.platform || 'desktop',
        viewport: {
          width: Math.max(1, window.innerWidth),
          height: Math.max(1, window.innerHeight),
        },
      },
    })
    await refresh(details.production.id)
    setMessage(notice('mainRoutePlaythroughConfirmedChoicesEndingThe259', { p0: candidate.choiceCount, p1: candidate.endingKey }))
  }, notice('confirmMainRoutePlaythrough260'))

  const recordHumanPlaytest = () => run(async () => {
    if (!details?.build || details.production.productType !== 'text-adventure') {
      throw new ProductProductionUiError(notice('theCurrentCommercialTextAdventureBuildIs261'))
    }
    const candidate = completedPlaythroughs.find(item => item.sessionId === humanPlaytestSessionId)
    if (!candidate) throw new ProductProductionUiError(notice('selectAPlaytestSessionOfThisBuild262'))
    if (Object.values(humanPlaytestRatings).some(score => score < 1 || score > 5)) {
      throw new ProductProductionUiError(notice('rateComprehensionPacingAgencyAndEmotionalImpact263'))
    }
    if (Object.values(humanPlaytestFeedback).some(value => !value.trim())) {
      throw new ProductProductionUiError(notice('fillInComprehensionBarriersDullMomentsErrors264'))
    }
    const userAgent = navigator.userAgent || 'unknown-browser'
    const environment = {
      browserName: /Edg\//.test(userAgent) ? 'edge'
        : /Chrome\//.test(userAgent) ? 'chromium'
          : /Firefox\//.test(userAgent) ? 'firefox'
            : /Safari\//.test(userAgent) ? 'safari' : 'browser',
      browserVersion: userAgent,
      platform: navigator.platform || 'desktop',
      viewport: { width: Math.max(1, window.innerWidth), height: Math.max(1, window.innerHeight) },
    }
    const qualityReceipts = await loadProductQualityReceiptsV1()
    if (humanPlaytestRole === 'author' && playthroughGate?.gateReceipt.status !== 'passed') {
      await qualityReceipts.recordProductBuildMainRoutePlaythroughV1({
        scope: props.scope, productBuildId: details.build.id!, productRuntimeSessionId: candidate.sessionId,
        authorConfirmation: 'author-confirmed-main-route', environment,
      })
    }
    const result = await qualityReceipts.recordTextAdventureHumanPlaytestV1({
      scope: props.scope, productBuildId: details.build.id!, productRuntimeSessionId: candidate.sessionId,
      participantRole: humanPlaytestRole,
      participantLabel: humanPlaytestParticipantLabel,
      participantDeclaration: humanPlaytestRole === 'author'
        ? 'author-self-attestation' : 'not-involved-in-production',
      environment,
      assessment: {
        ratings: humanPlaytestRatings,
        blockingIssues: humanPlaytestBlockingIssues.split('\n').map(item => item.trim()).filter(Boolean),
        feedback: humanPlaytestFeedback,
        note: humanPlaytestNote,
      },
    })
    await refresh(details.production.id)
    setMessage(result.gateReceipt.status === 'passed'
      ? notice('theAuthorAndIndependentPlayerBothPassed265')
      : result.gateReceipt.status === 'failed'
        ? notice('humanPlaytestEvidenceFrozenButDurationInteraction266')
        : notice('thisHumanPlaytestEvidenceIsFrozenThe267'))
  }, notice('freezeHumanPlaytestReceipt268'))

  const confirmHumanVisualReview = () => run(async () => {
    if (!details?.build || details.production.productType !== 'text-adventure') {
      throw new ProductProductionUiError(notice('theCurrentTextAdventureBuildIsMissing269'))
    }
    const decisions = mediaAssets.map(asset => ({
      assetKey: asset.assetKey,
      decision: humanVisualDecisions[asset.artifactKey],
      note: humanVisualNotes[asset.artifactKey] ?? '',
    }))
    if (decisions.some(item => item.decision == null)) throw new ProductProductionUiError(notice('acceptOrReturnEveryImageInThe270'))
    const qualityReceipts = await loadProductQualityReceiptsV1()
    const verified = await qualityReceipts.recordTextAdventureHumanVisualReviewV1({
      scope: props.scope,
      productBuildId: details.build.id!,
      decisions: decisions.map(item => ({
        assetKey: item.assetKey,
        decision: item.decision as 'approved' | 'rejected',
        note: item.note,
      })),
    })
    await refresh(details.production.id)
    setMessage(verified.evidence.passed
      ? notice('authorReviewConfirmedForFrozenImagesAesthetic271', { p0: verified.evidence.assets.length })
      : notice('imagesReturnedByTheAuthorTheCurrent272', { p0: verified.evidence.assets.filter(asset => asset.decision === 'rejected').length }))
  }, notice('freezePerImageReviewReceipt273'))

  const startBrowserPerformanceLab = async () => {
    if (!catalogEntry.enterable) { setError(notice('newProductionAcceptanceIsNotAvailableFor274')); return }
    if (!details?.build || !performanceLabHost.current) {
      setError(notice('theCurrentBuildOrPerformanceSamplingStage275'))
      return
    }
    const productionId = details.production.id!
    const buildId = details.build.id!
    const controller = new AbortController()
    performanceLabAbort.current?.abort('new-performance-run')
    performanceLabAbort.current = controller
    setPerformanceLabRunning(true); setPerformanceLabProgress(null); setError(''); setMessage('')
    setCommandActivity({ label: notice('thirtyMinuteBrowserPerformanceAcceptance276'), status: 'pending', detail: notice('warmingUpRealBuildMediaAndThe277') })
    try {
      const { runInAppBrowserPerformanceLabV1 } = await import('../../lib/product-production/in-app-browser-performance-lab')
      const measurement = await runInAppBrowserPerformanceLabV1({
        scope: props.scope, productBuildId: buildId, host: performanceLabHost.current,
        signal: controller.signal, onProgress: setPerformanceLabProgress,
      })
      const qualityReceipts = await loadProductQualityReceiptsV1()
      const verified = await qualityReceipts.recordProductBrowserPerformanceMeasurementV1({
        scope: props.scope, productBuildId: buildId, measurement,
      })
      await refresh(productionId)
      if (verified.gateReceipt.status !== 'passed') {
        const failures = verified.evidence.receipt.failures.join(productText('listSeparator')) || 'unknown'
        setCommandActivity({ label: notice('thirtyMinuteBrowserPerformanceAcceptance276'), status: 'conflict', detail: notice('realMeasurementFailed278', { p0: failures }) })
        setMessage(notice('browserPerformanceReceiptFrozenButFailed279', { p0: failures }))
      } else {
        setCommandActivity({ label: notice('thirtyMinuteBrowserPerformanceAcceptance276'), status: 'succeeded', detail: notice('theRealBrowserReceiptWasSavedTo280') })
        setMessage(notice('thirtyMinuteBrowserPerformanceAcceptancePassedScene281'))
      }
    } catch (cause) {
      if (controller.signal.aborted) {
        setCommandActivity({ label: notice('thirtyMinuteBrowserPerformanceAcceptance276'), status: 'conflict', detail: notice('acceptanceStoppedByTheUserNoPassing282') })
        setMessage(notice('browserPerformanceAcceptanceStoppedTheCurrentBuild283'))
      } else {
        const detail = cause instanceof Error ? cause : new Error(String(cause))
        setError(detail)
        setCommandActivity({ label: notice('thirtyMinuteBrowserPerformanceAcceptance276'), status: 'conflict', detail })
      }
    } finally {
      if (performanceLabAbort.current === controller) performanceLabAbort.current = null
      setPerformanceLabRunning(false)
    }
  }

  const stopBrowserPerformanceLab = () => {
    performanceLabAbort.current?.abort('author-stopped-performance-lab')
  }

  const evolve = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const created = await beginProductProductionEvolutionV1({
      scope: props.scope, productionId: details.production.id!, userText: evolutionGoal,
      affectedLanes: evolutionLanes,
    })
    setEvolutionGoal('')
    await refresh(details.production.id)
    setMessage(notice('evolutionGoalCompiledIntoBriefRReview284', { p0: created.briefRevision }))
  }, notice('createEvolutionBrief285'))

  const recoverProductionBudget = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const created = await beginProductProductionEvolutionV1({
      scope: props.scope,
      productionId: details.production.id!,
      userText: productText('theCurrentBuildReachedItsFrozenProduction286'),
      affectedLanes: ['production-budget'],
    })
    await refresh(details.production.id)
    setMessage(notice('continuationBudgetFormedAsBriefRReview287', { p0: created.briefRevision }))
  }, notice('createContinuationBudgetBrief288'))

  const upgradeExecutionPlan = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const created = await upgradeTextAdventureProductionPlanV1({
      scope: props.scope,
      productionId: details.production.id!,
    })
    await refresh(details.production.id)
    setMessage(notice('theOldBuildRemainsImmutableExecutionPlan289', { p0: created.briefRevision }))
  }, notice('createExecutionPlanUpgradeBrief290'))

  const repairVisualContract = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const created = await beginProductProductionEvolutionV1({
      scope: props.scope,
      productionId: details.production.id!,
      userText: productText('reviseTheCurrentTextAdventureArtRequirements291'),
      affectedLanes: ['visual'],
    })
    await refresh(details.production.id)
    setMessage(notice('visualContractRepairFormedAsBriefR292', { p0: created.briefRevision }))
  }, notice('createVisualContractRepairBrief293'))

  const repairRuntimeCopy = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const created = await beginProductProductionEvolutionV1({
      scope: props.scope,
      productionId: details.production.id!,
      userText: productText('repairPlayerVisibleProductDescriptionsAndCharacter294'),
      affectedLanes: ['runtime'],
    })
    await refresh(details.production.id)
    setMessage(notice('publicCopyRepairFormedAsBriefR295', { p0: created.briefRevision }))
  }, notice('createPublicCopyRepairBrief296'))

  const reviseMediaAsset = (
    asset: TextAdventureMediaAssetV1,
    action: 'upload-replacement' | 'regenerate' | 'lock' | 'unlock',
    file?: File,
  ) => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('theCurrentTextAdventureProductionIsMissing297'))
    if (action === 'upload-replacement' && (!mediaLicense.trim() || !mediaDeclaration.trim())) {
      throw new ProductProductionUiError(notice('enterTheLicenseAndRightsDeclarationBefore298'))
    }
    const rejectedEvidence = action === 'regenerate'
      ? humanVisualGate?.evidence.assets.find(item => item.artifactKey === asset.artifactKey
        && item.contentHash === asset.contentHash && item.decision === 'rejected')
      : null
    if (action === 'regenerate' && (!humanVisualGate || !rejectedEvidence)) {
      throw new ProductProductionUiError(notice('firstFreezeTheAuthorSPerImage299'))
    }
    const result = await reviseTextAdventureMediaAssetV1({
      scope: props.scope, details, asset, action,
      repairFeedback: humanVisualGate && rejectedEvidence ? {
        sourceGateReceiptHash: humanVisualGate.gateReceipt.receiptHash,
        sourceEvidenceHash: await hashProductProductionValueV2(humanVisualGate.evidence),
        priorContentHash: rejectedEvidence.contentHash,
        note: rejectedEvidence.note,
      } : undefined,
      upload: file ? {
        file,
        altText: String(asset.metadata.altText ?? asset.metadata.name ?? file.name),
        license: mediaLicense,
        commercialUse: mediaCommercialUse,
        redistribution: mediaRedistribution,
        declaration: mediaDeclaration,
        attribution: productText('noAttributionRequired300'),
      } : undefined,
    })
    await refresh(details.production.id)
    setMessage(notice('imageBuildRemainsImmutableNewBuildWill301', { p0: asset.artifactKey, p1: productProductionMediaActionMessage(action), p2: result.parentBuildNumber, p3: result.buildNumber }))
  }, notice('reviseImage302', { p0: productProductionMediaActionMessage(action) }))

  const regenerateAuthorRejectedImages = () => run(async () => {
    if (!details || !humanVisualGate || humanVisualGate.evidence.passed) {
      throw new ProductProductionUiError(notice('theCurrentBuildSFrozenPerImage303'))
    }
    const assets = mediaAssets.filter(asset => authorRejectedAssetKeys.has(asset.artifactKey))
    const result = await regenerateTextAdventureMediaAssetsV1({
      scope: props.scope, details, assets,
      authorReview: {
        sourceGateReceiptHash: humanVisualGate.gateReceipt.receiptHash,
        sourceEvidenceHash: await hashProductProductionValueV2(humanVisualGate.evidence),
      },
    })
    await refresh(details.production.id)
    setMessage(notice('authorReturnedImagesSentForTargetedRepair304', { p0: result.artifactKeys.length, p1: result.buildNumber }))
  }, notice('batchRepairAuthorReturnedImages305'))

  const regenerateVisualReviewFailures = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('theCurrentTextAdventureProductionIsMissing297'))
    const visualReview = reviewArtifacts.find(artifact => artifact.artifactKey === 'quality.visual-review')
    const repairKeys = new Set(visualReviewRepairTargets(visualReview).map(target => target.artifactKey))
    const repairAssets = mediaAssets.filter(asset => repairKeys.has(asset.artifactKey))
    if (!repairAssets.length || repairAssets.length !== repairKeys.size) {
      throw new ProductProductionUiError(notice('visualQaReturnEvidenceDoesNotFully306'))
    }
    const result = await regenerateTextAdventureMediaAssetsV1({
      scope: props.scope, details, assets: repairAssets,
    })
    await refresh(details.production.id)
    setMessage(notice('visualQaReturnedImagesNowInGoverned307', { p0: result.artifactKeys.length, p1: result.parentBuildNumber, p2: result.buildNumber }))
  }, notice('batchRepairVisualQaFindings308'))

  const inspectRepairCandidates = (page = 0, reset = false) => run(async () => {
    if (!details?.production.id || !details.build) throw new ProductProductionUiError(notice('theCurrentProductionVersionIsMissing309'))
    if (!repairCandidateSections.length || !blockerTaskKey) throw new ProductProductionUiError(notice('thisTaskHasNoRegisteredRevisionCandidate310'))
    const selectors = {
      scope: props.scope, productionId: details.production.id,
      expectedBuildId: details.build.id!, expectedControlEpoch: details.build.controlEpoch,
      page, ...(!reset && currentRepairCandidatePage
        ? { expectedContextSelectionHash: currentRepairCandidatePage.contextSelectionHash } : {}),
    }
    const result = blockerTaskKey === 'p8.catalog.items-rewards'
      ? await readTextOpenWorldItemRewardRepairCandidatesV1({ ...selectors, section: activeRepairCandidateSection as ItemRewardRepairSectionV1 })
      : blockerTaskKey === 'p8.catalog.crafting-economy'
        ? await readTextOpenWorldCraftingEconomyRepairCandidatesV1({ ...selectors, section: activeRepairCandidateSection as CraftingEconomyRepairSectionV1 })
        : blockerTaskKey === 'p8.catalog.npc-runtime'
          ? await readTextOpenWorldNpcRuntimeRepairCandidatesV1({ ...selectors, section: activeRepairCandidateSection as NpcRuntimeRepairSectionV1 })
          : blockerTaskKey === 'p9.scene-scripts'
            ? await readTextOpenWorldSceneScriptsRepairCandidatesV1({ ...selectors, section: activeRepairCandidateSection as SceneScriptsRepairSectionV1, locale: lang })
            : await readTextOpenWorldQuestFinalizeRepairCandidatesV1({ ...selectors, section: activeRepairCandidateSection as QuestFinalizeRepairSectionV1 })
    setRepairCandidatePage({ ...result, taskKey: blockerTaskKey, presentationLocale: lang })
  }, notice('readCurrentRevisionCandidates311'), 'maintenance')

  const retryBlocker = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const productionId = details.production.id!
    let boundDraft = authorDraftJson.trim() || undefined
    if (boundDraft && repairCandidateSections.length) {
      if (!currentRepairCandidatePage) throw new ProductProductionUiError(notice('readTheCurrentRevisionCandidatesFirst312'))
      const draft: unknown = JSON.parse(boundDraft)
      if (!draft || typeof draft !== 'object' || Array.isArray(draft)) throw new ProductProductionUiError(notice('theAuthorRevisionMustBeAComplete313'))
      boundDraft = JSON.stringify({ ...draft, authorContextSelectionHash: currentRepairCandidatePage.contextSelectionHash })
    }
    const unknownResultAccounting = await retryProductProductionBlockerV1({
      scope: props.scope,
      details,
      ...(recoveryPolicy?.repairNoteAllowed ? { repairNote } : {}),
      ...(recoveryPolicy?.authorDraftAllowed ? { authorDraftJson: boundDraft } : {}),
      ...(activeOriginalResponseSource ? { originalResponseSource: activeOriginalResponseSource } : unknownResultDisposition ? { unknownResultDisposition } : {}),
    })
    setOriginalResponseDraftSource(null)
    setRepairNote('')
    setAuthorDraftJson('')
    setUnknownResultDisposition('')
    await refresh(productionId)
    setMessage(notice('retryConfirmedByTheAuthorUnaffectedCompleted314'))
    setMessage(activeOriginalResponseSource ? notice('theCompleteOriginalResponseWasSubmittedWith315')
      : unknownResultAccounting === 'provider-actual-charge'
      ? notice('retryContinuedActualProviderUsageArrivedWhen316')
      : unknownResultAccounting === 'author-charged-reservation-upper-bound'
        ? notice('retryContinuedTheOldRequestWasSettled317')
        : unknownResultAccounting === 'author-confirmed-not-charged'
          ? notice('retryContinuedTheOldRequestWasRecorded318')
          : notice('retryConfirmedByTheAuthorCompletedArtifacts319'))
  }, notice('retryBlockedTask320'))

  const selectChatSituation = (selection: {candidatesHash: string; sourceHash: string; selectedOptionKey: string}) => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionRecordMissing321'))
    await confirmChatSituationDecisionV1({scope: props.scope, details, ...selection})
    await refresh(details.production.id!)
    setMessage(notice('openingSituationSelectedProductionIsContinuingCharacters322'))
  }, notice('selectOpeningSituation323'))

  const selectChatMedia = (decision: ChatMediaProductionDecisionV1) => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionRecordMissing321'))
    await confirmChatMediaDecisionV1({scope: props.scope, details, decision})
    await refresh(details.production.id!)
    setMessage(notice('imagesAndTheirUsesConfirmedAssemblingA324'))
  }, notice('confirmChatImages325'))

  const resolveSourceDecision = (
    action: 'accept-product-private-expansion' | 'cancel',
  ) => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const productionId = details.production.id!
    await resolveTextAdventureSourceDecisionV1({
      scope: props.scope,
      details,
      action,
      note: action === 'accept-product-private-expansion'
        ? productText('theAuthorReviewedAndAcceptedEveryItem326')
        : productText('theAuthorRejectedTheCurrentSourcePlan327'),
    })
    await refresh(productionId)
    setMessage(action === 'accept-product-private-expansion'
      ? notice('productPrivateAdditionsExplicitlyAcceptedByThe328')
      : notice('currentBuildCancelledWorldVersionOldBuilds329'))
  }, notice('resolveAuthorSourceDecision330'), action === 'cancel' ? 'maintenance' : 'new-work')

  const retrySourceReview = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const productionId = details.production.id!
    await retryTextAdventureSourceReviewV1({ scope: props.scope, details })
    await refresh(productionId)
    setMessage(notice('theAuthorReturnedTheCurrentBlockerAttribution331'))
  }, notice('reviewSourceAssessmentAgain332'))

  const resolveMediaAnchorDecision = (
    action: 'confirm-character-anchors' | 'cancel',
  ) => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    if (action === 'confirm-character-anchors' && !mediaAnchorConfirmationNote.trim()) {
      throw new ProductProductionUiError(notice('enterAReviewExplanationBeforeConfirmingCharacter333'))
    }
    const productionId = details.production.id!
    await resolveTextAdventureMediaAnchorDecisionV1({
      scope: props.scope,
      details,
      action,
      note: action === 'confirm-character-anchors'
        ? mediaAnchorConfirmationNote.trim()
        : productText('theAuthorRejectedTheFrozenVisualBaseline334'),
    })
    await refresh(productionId)
    setMediaAnchorConfirmationNote('')
    setMessage(action === 'confirm-character-anchors'
      ? notice('characterVisualAnchorsConfirmedByTheAuthor335')
      : notice('currentBuildCancelledTheFrozenVisualBaseline336'))
  }, notice('resolveCharacterVisualAnchorDecision337'), action === 'cancel' ? 'maintenance' : 'new-work')

  const requestMediaAnchorRevision = () => run(async () => {
    if (!details) throw new ProductProductionUiError(notice('productionIsMissing220'))
    const revisionNote = mediaAnchorRevisionNote.trim().normalize('NFC')
    if (!revisionNote) throw new ProductProductionUiError(notice('describeTheVisualStyleCharacterAnchorsOr338'))
    const productionId = details.production.id!
    await resolveTextAdventureMediaAnchorDecisionV1({
      scope: props.scope, details, action: 'cancel',
      note: productText('theAuthorRejectedTheFrozenVisualBaseline339', { p0: String(revisionNote) }),
    })
    const created = await beginProductProductionEvolutionV1({
      scope: props.scope, productionId,
      userText: productText('reviseOnlyTheTextAdventureVisualLane340', { p0: String(revisionNote) }),
      affectedLanes: ['visual'],
    })
    setMediaAnchorRevisionNote('')
    await refresh(productionId)
    setMessage(notice('currentBuildCancelledAsAnImmutableAudit341', { p0: created.briefRevision }))
  }, notice('submitCharacterAnchorVisualRevision342'))

  const selectedSuggestion = suggestions.find(item => item.suggestionKey === suggestionKey) ?? null
  const isTextOpenWorldCreator = details?.brief?.briefKind === 'text-open-world-creator-v1'
  const importedProofRecoveryRequired = !!details?.build && progress != null
    && (progress.importedProofRecoveryRequired === true
      || ['preview-ready', 'release-ready', 'released'].includes(details.build.status) && !progress.terminal)
  const canPause = details && ['producing', 'preview-ready'].includes(details.production.status)
    && details.build && !['released', 'cancelled', 'failed', 'archived', 'paused'].includes(details.build.status)
  const canRepairVisualContract = !!details && canRepairTextAdventureVisualContractV1(details)
  const canRepairRuntimeCopy = !!details && canRepairTextAdventureRuntimeCopyV1(details)
  const canRetryBlocker = !!details && ['producing', 'failed'].includes(details.production.status)
    && canRetryProductProductionBlockerV1(details)
    && (!canRepairVisualContract || !!details.build
      && (readProductProductionRecoveryTaskKeyV1(details.build.failureJson) === 'media.requirements'
        || readProductProductionRecoveryTaskKeyV1(details.build.failureJson) === 'integration.package'
        || readProductProductionRecoveryTaskKeyV1(details.build.failureJson)?.startsWith('media.visual-quality-review')
        || JSON.parse(details.build.planJson).tasks.some((task: { taskKey: string; executionMode: string }) =>
          task.taskKey === readProductProductionRecoveryTaskKeyV1(details.build!.failureJson) && task.executionMode === 'human-import')))
  const canUpgradeExecutionPlan = !!details && canUpgradeTextAdventureProductionPlanV1(details)
  const sourceDecisionBlocker = !!details && isTextAdventureSourceDecisionBlockerV1(details)
  const sourceDecision = useMemo(
    () => sourceDecisionBlocker ? sourceDecisionDisplay(reviewArtifacts) : null,
    [reviewArtifacts, sourceDecisionBlocker],
  )
  const mediaAnchorBlocker = !!details && isTextAdventureMediaAnchorBlockerV1(details)
  const mediaAnchor = useMemo(
    () => mediaAnchorBlocker ? mediaAnchorDisplay(reviewArtifacts) : null,
    [mediaAnchorBlocker, reviewArtifacts],
  )
  const canEvolve = details && !isTextOpenWorldCreator
    && !['brief-ready', 'consulting', 'producing', 'paused'].includes(details.production.status)
    && (details.production.status === 'released'
      || !!details.build && ['preview-ready', 'release-ready', 'released'].includes(details.build.status))
  const canArchive = !!details && !['producing', 'paused', 'archived'].includes(details.production.status)
  const buildHashRows = useMemo(() => details?.build ? [
    [productText('briefHeading'), details.build.briefHash], [productText('planHeading'), details.build.planHash], [productText('packageHeading'), details.build.packageHash],
    [productText('manifestHeading'), details.build.manifestHash], [productText('previewHeading'), details.build.previewHash], [productText('qualityHeading'), details.build.qualityReportHash],
  ] : [], [details?.build, productText])
  const laneProgress = useMemo(() => {
    const lanes = new Map<string, { completed: number; total: number; running: number; blocked: number }>()
    for (const task of progress?.tasks ?? []) {
      const current = lanes.get(task.lane) ?? { completed: 0, total: 0, running: 0, blocked: 0 }
      current.total += 1
      if (task.status === 'completed') current.completed += 1
      if (task.status === 'running') current.running += 1
      if (task.status === 'blocked') current.blocked += 1
      lanes.set(task.lane, current)
    }
    return [...lanes.entries()].map(([lane, value]) => ({ lane, ...value }))
  }, [progress])
  const overallTaskProgress = useMemo(() => {
    const tasks = progress?.tasks ?? []
    const completed = tasks.filter(task => task.status === 'completed').length
    const active = tasks.filter(task => task.status === 'running' || task.status === 'retry-ready')
      .map(task => productionTaskPresentation(task.taskKey).label)
    const visual = tasks.filter(task => /^media\.visual\.\d{3}$/.test(task.taskKey))
    const completedVisual = visual.filter(task => task.status === 'completed').length
    return {
      completed,
      total: tasks.length,
      percent: tasks.length ? Math.round(completed / tasks.length * 100) : 0,
      active,
      completedVisual,
      totalVisual: visual.length,
    }
  }, [progress, productionTaskPresentation])
  const blockerSummary = canRetryBlocker && details?.build
    ? buildFailureSummary(details.build.failureJson) : ''
  const blockerTaskKey = details?.build?.status === 'recovery-required'
    ? readProductProductionRecoveryTaskKeyV1(details.build.failureJson) : null
  const itemRepair = blockerTaskKey === 'p8.catalog.items-rewards'
  const economyRepair = blockerTaskKey === 'p8.catalog.crafting-economy'
  const npcRepair = blockerTaskKey === 'p8.catalog.npc-runtime'
  const sceneRepair = blockerTaskKey === 'p9.scene-scripts'
  const repairCandidateSections: readonly RepairCandidateSectionV1[] = itemRepair ? ITEM_REWARD_REPAIR_SECTIONS_V1
    : economyRepair ? CRAFTING_ECONOMY_REPAIR_SECTIONS_V1 : npcRepair ? NPC_RUNTIME_REPAIR_SECTIONS_V1
      : sceneRepair ? SCENE_SCRIPTS_REPAIR_SECTIONS_V1 : blockerTaskKey === 'p8f.quest-finalize' ? QUEST_FINALIZE_REPAIR_SECTIONS_V1 : []
  const repairCandidateTestId = itemRepair ? 'item-reward-repair-candidates' : economyRepair ? 'crafting-economy-repair-candidates'
    : npcRepair ? 'npc-runtime-repair-candidates' : sceneRepair ? 'scene-scripts-repair-candidates' : 'quest-finalize-repair-candidates'
  const repairCandidateLabel = itemRepair ? productText('itemsAndRewards343') : economyRepair ? productText('recipesAndEconomy344') : npcRepair ? productText('characterRuntime345') : sceneRepair ? productText('sceneText346') : productText('questFulfillment347')
  const activeRepairCandidateSection = repairCandidateSections.includes(repairCandidateSection)
    ? repairCandidateSection : repairCandidateSections[0]!
  const currentRepairCandidatePage = repairCandidatePage?.taskKey === blockerTaskKey
    && repairCandidatePage?.buildId === details?.build?.id
    && repairCandidatePage?.controlEpoch === details?.build?.controlEpoch ? repairCandidatePage : null
  const repairCandidateProductionId = details?.production.id
  useEffect(() => {
    const page = currentRepairCandidatePage
    if (!page || repairCandidateProductionId == null || page.taskKey !== 'p9.scene-scripts' || page.presentationLocale === lang) return
    let cancelled = false
    void readTextOpenWorldSceneScriptsRepairCandidatesV1({
      scope: props.scope, productionId: repairCandidateProductionId,
      expectedBuildId: page.buildId, expectedControlEpoch: page.controlEpoch,
      expectedContextSelectionHash: page.contextSelectionHash, page: page.page,
      section: page.section as SceneScriptsRepairSectionV1, locale: lang,
    }).then(result => {
      if (!cancelled) setRepairCandidatePage(current => current === page
        ? { ...result, taskKey: page.taskKey, presentationLocale: lang } : current)
    }).catch(cause => {
      if (!cancelled) setError(cause instanceof Error ? cause : new Error(String(cause)))
    })
    return () => { cancelled = true }
  }, [currentRepairCandidatePage, lang, props.scope, repairCandidateProductionId])
  const providerReservationFailureCode = details?.build
    && (details.build.status === 'recovery-required'
      || (details.production.status === 'paused' && details.build.status === 'paused'))
    ? buildFailureCode(details.build.failureJson) : ''
  const unknownResultBlocked = !!details?.build && providerReservationFailureCode !== ''
    && providerReservationFailureCode !== 'provider-response-uncheckpointed'
    && productProductionFailureNeedsProviderAccountingV1(details.build)
  const observedUncheckpointedResponseBlocked = providerReservationFailureCode === 'provider-response-uncheckpointed'
  const pausedProviderReservationBlocked = details?.production.status === 'paused'
    && providerReservationFailureCode === 'pause-provider-result-unknown'
    && budgetLedgerHasOutstandingReservations(details.build?.budgetLedgerJson)
  const providerReservationBlocked = unknownResultBlocked
    || observedUncheckpointedResponseBlocked
    || pausedProviderReservationBlocked
  const recoveryPolicy = useMemo(() => {
    if (!details?.build || details.build.status !== 'recovery-required' || !blockerTaskKey) return null
    try {
      return inspectProductProductionBuildRecoveryPolicyV1({
        productType: details.production.productType,
        planJson: details.build.planJson,
        taskKey: blockerTaskKey,
      })
    } catch {
      return null
    }
  }, [blockerTaskKey, details?.build, details?.production.productType])
  const compatibility = useMemo(
    () => compatibilityReport(details?.build?.compatibilityJson),
    [details?.build?.compatibilityJson],
  )
  const selectedBrief = useMemo(() => {
    try {
      return details?.executionBrief
        ?? (details?.brief?.briefKind !== 'text-open-world-creator-v1'
          ? JSON.parse(details?.brief?.briefJson ?? 'null') as ProductProductionBriefV3 | null
          : null)
    }
    catch { return null }
  }, [details?.brief, details?.executionBrief])
  const ttrpgBudgetRevisionView: Omit<import('../../lib/ttrpg/open-production-budget-revision').TtrpgOpenProductionBudgetOwnerV1, 'ledgerHash' | 'failureHash'> | null = details?.production.productType === 'ttrpg'
    && selectedBrief?.ttrpgOpen && details.production.status === 'stopped' && details.build?.status === 'cancelled' && details.build.id && details.brief
    && details.production.projectId === props.scope.projectId && details.production.worldId === props.scope.worldId && details.production.workId === props.scope.workId
    ? { scope: props.scope, productionId: details.production.id!, buildId: details.build.id, buildNumber: details.build.buildNumber,
      controlEpoch: details.build.controlEpoch, expectedStateRevision: details.production.stateRevision,
      briefRevision: details.brief.revision, briefHash: details.brief.briefHash } : null
  const ttrpgContentRevisionView: import('../../lib/ttrpg/open-production-content-revision-service').TtrpgOpenContentRevisionViewV1 | null = details?.production.productType === 'ttrpg'
    && selectedBrief?.ttrpgOpen && details.production.status === 'paused' && details.build?.status === 'paused' && details.build.id
    && ['building', 'recovery-required'].includes(details.build.resumeState ?? '') && details.build.releasedProductReleaseId == null
    && details.production.projectId === props.scope.projectId && details.production.worldId === props.scope.worldId && details.production.workId === props.scope.workId
    ? { scope: props.scope, productionId: details.production.id!, buildId: details.build.id,
      controlEpoch: details.build.controlEpoch, expectedStateRevision: details.production.stateRevision, planHash: details.build.planHash } : null
  const ttrpgOriginalOwner: import('../../lib/ttrpg/open-original-response-review-service').TtrpgOpenOriginalResponseOwnerV1 | null = details?.production.productType === 'ttrpg' && selectedBrief?.ttrpgOpen
    && details.production.projectId === props.scope.projectId && details.production.worldId === props.scope.worldId && details.production.workId === props.scope.workId
    && details.build?.id && canRetryBlocker && recoveryPolicy?.authorDraftAllowed && blockerTaskKey && supportsProductProductionLocalRequestV1(blockerTaskKey)
    && progress?.buildId === details.build.id && progress.controlEpoch === details.build.controlEpoch && progress.planHash === details.build.planHash
    && recoveryDraftTask?.runId && recoveryDraftTask.attempt > 0
    ? { scope: props.scope, productionId: details.production.id!, buildId: details.build.id, controlEpoch: details.build.controlEpoch,
      planHash: details.build.planHash, taskKey: blockerTaskKey, runId: recoveryDraftTask.runId, attempt: recoveryDraftTask.attempt } : null
  const originalOwnerKey = ttrpgOriginalOwner ? JSON.stringify(ttrpgOriginalOwner) : ''
  const originalBooking = ttrpgOriginalOwner && details ? ttrpgOpenOriginalBookingSummaryV1(details, ttrpgOriginalOwner) : null
  const activeOriginalResponseSource = originalResponseDraftSource && originalResponseDraftSource.ownerKey === originalOwnerKey && authorDraftJson.trim()
    ? originalResponseDraftSource.source : null
  const originalSourceDraftReady = !!activeOriginalResponseSource && originalBooking?.blocked === false
    && originalBooking.captureRunId === activeOriginalResponseSource.captureRunId && originalBooking.captureReceiptHash === activeOriginalResponseSource.captureReceiptHash
  const originalHandoffBusy = originalOwnerKey !== '' && originalHandoffBusyOwner === originalOwnerKey
  const ttrpgReviewOwner: import('../../lib/ttrpg/open-production-review-service').TtrpgOpenProductionReviewOwnerV1 | null = details?.production.productType === 'ttrpg' && selectedBrief?.ttrpgOpen
    && details.build?.id && canRetryBlocker && recoveryPolicy?.authorDraftAllowed && (!providerReservationBlocked || originalSourceDraftReady)
    && (blockerTaskKey === 'ttrpg.open.source-facts' || blockerTaskKey === 'ttrpg.open.rule-system')
    && progress?.buildId === details.build.id && progress.controlEpoch === details.build.controlEpoch
    && recoveryDraftTask?.runId && recoveryDraftTask.attempt > 0
    ? { scope: props.scope, productionId: details.production.id!, buildId: details.build.id,
      controlEpoch: details.build.controlEpoch, planHash: details.build.planHash, taskKey: blockerTaskKey,
      runId: recoveryDraftTask.runId, attempt: recoveryDraftTask.attempt } : null
  const modelBudgetExhausted = !!progress && !!selectedBrief
    && progress.budget.usage.modelCalls >= selectedBrief.productionBudget.maximumModelCalls
  const canRecoverProductionBudget = !!details && canRecoverTextAdventureProductionBudgetV1(details)
  const canRecoverCreatorBudget = isTextOpenWorldCreator && details?.production.status === 'producing'
    && details?.build?.status === 'recovery-required'
    && isTextOpenWorldBudgetRecoveryFailureV1(details.build.failureJson)
  // Any authoritative budget refusal suppresses another model request, even
  // when its historical detail cannot prove eligibility for a child Build.
  const creatorModelBudgetBlocked = isTextOpenWorldCreator
    && (providerReservationFailureCode === 'task-budget-exceeded' || canRecoverCreatorBudget)
  const canSubmitCreatorDraftWithoutModel = isTextOpenWorldCreator
    && recoveryPolicy?.authorDraftAllowed === true && authorDraftJson.trim().length > 0
    && (modelBudgetExhausted || creatorModelBudgetBlocked)
  const commercialPerformanceRequired = selectedBrief?.qualityProfile === 'commercial-candidate'
  const commercialTextAdventureImageMinimum = selectedBrief?.qualityProfile === 'commercial-candidate'
    && selectedBrief.intent.productType === 'text-adventure' && selectedBrief.textAdventure
    ? minimumTextAdventureCommercialImageCountV1(selectedBrief.textAdventure.media.mode) : 0
  const commercialTextAdventureMediaPlanReady = (selectedBrief?.media?.imageCount ?? 0)
    >= commercialTextAdventureImageMinimum
  const communityCandidateRepairAvailable = details
    ? isTextAdventureCommunityCandidateRepairRequiredV1(details) : false
  const activeBriefRepairDraft = briefRepairDraft && briefRepairDraft.productionId === details?.production.id
    ? briefRepairDraft.brief : null
  const commercialPerformancePassed = performanceGate?.gateReceipt.status === 'passed'
    && performanceGate.evidence.receipt.passed
  const commercialPlaythroughPassed = playthroughGate?.gateReceipt.status === 'passed'
  const commercialHumanPlaytestRequired = commercialPerformanceRequired
    && selectedBrief?.intent.productType === 'text-adventure'
  const commercialHumanPlaytestPassed = !commercialHumanPlaytestRequired
    || humanPlaytestGate?.gateReceipt.status === 'passed' && humanPlaytestGate.evidence.passed
  const selectedHumanPlaytest = completedPlaythroughs.find(item => item.sessionId === humanPlaytestSessionId) ?? null
  const humanPlaytestAuthor = humanPlaytestGate?.evidence.sessions.find(item =>
    item.sessionEvidenceHash === humanPlaytestGate.evidence.authorSessionEvidenceHash) ?? null
  const humanPlaytestIndependent = humanPlaytestGate?.evidence.sessions.find(item =>
    item.sessionEvidenceHash === humanPlaytestGate.evidence.independentPlayerSessionEvidenceHash) ?? null
  const selectedHumanPlaytestClaimedByOtherRole = selectedHumanPlaytest != null
    && humanPlaytestGate?.evidence.sessions.some(item => item.eventStreamHash === selectedHumanPlaytest.eventStreamHash
      && item.participantRole !== humanPlaytestRole) === true
  const humanPlaytestFormComplete = Object.values(humanPlaytestRatings).every(score => score >= 1 && score <= 5)
    && Object.values(humanPlaytestFeedback).every(value => value.trim().length > 0)
    && humanPlaytestParticipantLabel.trim().length > 0
    && (humanPlaytestRole === 'author' || humanPlaytestIndependenceConfirmed)
  const commercialMediaRuntimeRequired = commercialPerformanceRequired
    && (selectedBrief?.media?.requiredMediaKinds?.length ?? 0) > 0
  const commercialMediaRuntimePassed = !commercialMediaRuntimeRequired
    || mediaRuntimeGate?.gateReceipt.status === 'passed' && mediaRuntimeGate.evidence.passed
  const visualReviewArtifact = reviewArtifacts.find(artifact => artifact.artifactKey === 'quality.visual-review')
  const mediaAuditArtifact = reviewArtifacts.find(artifact => artifact.artifactKey === 'media.audit')
  const mediaRequirementByKey = useMemo(() => mediaRequirementDisplay(reviewArtifacts), [reviewArtifacts])
  const mediaVisualReviewByKey = useMemo(() => mediaVisualReviewDisplay(reviewArtifacts), [reviewArtifacts])
  const visionPreflightArtifact = reviewArtifacts.find(artifact => artifact.artifactKey === 'media.vision-preflight')
  const visionPreflightPassed = !!visionPreflightArtifact?.payload
    && typeof visionPreflightArtifact.payload === 'object' && !Array.isArray(visionPreflightArtifact.payload)
    && (visionPreflightArtifact.payload as Record<string, unknown>).schema
      === 'storyforge.text-adventure-vision-capability-preflight'
    && (visionPreflightArtifact.payload as Record<string, unknown>).passed === true
    && (visionPreflightArtifact.payload as Record<string, unknown>).buildNumber === details?.build?.buildNumber
  const visualReviewStatus = visualReviewArtifact?.payload && typeof visualReviewArtifact.payload === 'object'
    && !Array.isArray(visualReviewArtifact.payload)
    ? String((visualReviewArtifact.payload as Record<string, unknown>).status ?? '')
    : ''
  const visualRepairTargets = useMemo(
    () => visualReviewRepairTargets(visualReviewArtifact),
    [visualReviewArtifact],
  )
  const visualRepairAssetKeys = useMemo(
    () => new Set(visualRepairTargets.map(target => target.artifactKey)),
    [visualRepairTargets],
  )
  const visualRepairAssets = useMemo(
    () => mediaAssets.filter(asset => visualRepairAssetKeys.has(asset.artifactKey)),
    [mediaAssets, visualRepairAssetKeys],
  )
  const canUploadMediaReplacement = details?.production.status === 'preview-ready'
    || details?.production.status === 'producing' && details.build?.status === 'recovery-required'
      && blockerTaskKey === 'integration.package'
      && (visualReviewStatus === 'revision-required' || visualReviewStatus === 'human-review-required')
  const mediaAuditPassed = !!mediaAuditArtifact?.payload && typeof mediaAuditArtifact.payload === 'object'
    && !Array.isArray(mediaAuditArtifact.payload)
    && (mediaAuditArtifact.payload as Record<string, unknown>).passed === true
  const commercialHumanVisualRequired = commercialPerformanceRequired
    && selectedBrief?.intent.productType === 'text-adventure' && mediaAssets.length > 0
  const commercialHumanVisualPassed = !commercialHumanVisualRequired
    || humanVisualGate?.gateReceipt.status === 'passed' && humanVisualGate.evidence.passed
  const authorRejectedAssetKeys = useMemo(() => new Set((humanVisualGate?.evidence.assets ?? [])
    .filter(item => item.decision === 'rejected'
      && mediaAssets.some(asset => asset.artifactKey === item.artifactKey
        && asset.contentHash === item.contentHash))
    .map(item => item.artifactKey)), [humanVisualGate, mediaAssets])
  const humanVisualDecisionsComplete = mediaAssets.length > 0 && mediaAssets.every(asset => {
    const decision = humanVisualDecisions[asset.artifactKey]
    return decision === 'approved' || decision === 'rejected' && !!humanVisualNotes[asset.artifactKey]?.trim()
  })
  const humanVisualReviewReady = humanVisualReviewReadyBuildId === details?.build?.id
  const commercialQualityPassed = commercialPerformancePassed
    && commercialPlaythroughPassed && commercialHumanPlaytestPassed
    && commercialMediaRuntimePassed && commercialHumanVisualPassed
  const capabilityReadiness = inspectProductProductionCapabilityReadinessV1({
    projectId: props.scope.projectId,
  })
  const chatVisualAvailability = (() => {
    try {return {count: chatVisualMediaProfileV1(props.chatSetup?.settings, 'key-scenes').imageCount, issue: ''}}
    catch (cause) {return {count: 0, issue: projectUiMessageText(projectUiFailure(cause), lang).replace(/^\[chat-visual-intent\] /, '')}}
  })()
  const requestedImageReady = (qualityProfile !== 'commercial-candidate' && productType !== 'character-interaction')
    || !['avg', 'ttrpg', 'ai-town', 'text-adventure', 'character-interaction'].includes(productType)
    || (productType === 'ttrpg' ? ttrpgWizard?.maximumGeneratedAssets === 0 : visualLevel === 'none')
    || capabilityReadiness.image.ready || capabilityReadiness.mediaRelayReady
  const requestedCommercialAudioReady = qualityProfile !== 'commercial-candidate'
    || (productType !== 'avg' && productType !== 'ai-town') || audioLevel === 'none' || capabilityReadiness.mediaRelayReady
  const authorizationReadiness = useMemo(() => {
    if (!details?.brief) return null
    // Creator authorization is completed by its dedicated G5-03/G5-04
    // preflight + frozen-plan flow before this embedded production view opens.
    if (details.brief.briefKind === 'text-open-world-creator-v1') return null
    try {
      const brief = JSON.parse(details.brief.briefJson) as ProductProductionBriefV3
      return evaluateProductProductionAuthorizationReadinessV1({ brief, readiness: capabilityReadiness })
    } catch {
      return {
        ready: false,
        blockerCode: 'capability-unbound' as const,
        blockerMessages: [productText('theCurrentBriefCannotBeParsedProduction348')],
        requiredMediaRequirementKeys: [],
      }
    }
  }, [capabilityReadiness, details?.brief, productText])

  const repairCandidateSectionLabels = { scenes: productText('production579'), actions: productText('production580'), vendors: productText('production581'), locations: productText('locations8'), factions: productText('production582'), actors: productText('production583'), contract: productText('production584'), sources: productText('production585'), rewards: productText('production586'), ordinaryDeliveries: productText('production587'), requirements: productText('production588'), objectives: productText('production589'), objectiveDescriptions: productText('production590'), interactions: productText('production591'), items: productText('production592'), acquisitions: productText('production593'), endings: productText('production594'), recognition: productText('production595'), consequences: productText('production596'), knowledge: productText('production597'), achievements: productText('production598'), quests: productText('production599'), recipes: productText('production600'), events: productText('production601'), templates: productText('production602'), regions: productText('production603') }

  const productionDirectory = <>
      <div className="flex items-center justify-between gap-2"><div><small className="font-mono text-[9px] text-accent">{productText('productionHeading')}</small><h2 className="font-serif text-base">{props.embedded ? productText('characterChatProduction349') : productText('gameProduction350')}</h2></div><button aria-label={productText('refreshProductionList351')} onClick={() => void refresh()} className="rounded border border-border p-2 text-text-muted"><RefreshCw className="h-3.5 w-3.5" /></button></div>
      {!props.managedCreation && <button disabled={!catalogEntry.enterable} onClick={() => { invalidateCommandUi(); const nextScale = initialProduct === 'text-adventure' ? 'short-arc' : 'scene'; workspaceReadGeneration.current++; setSelectedProductionId(null); setDetails(null); progressReadReadyRef.current = true; setProgressReadState('ready'); setBriefRepairDraft(null); setProductType(initialProduct); setScale(nextScale); setTextAdventureWizard(createDefaultTextAdventureProductionWizardValueV1(nextScale)); props.onProductSelected?.(initialProduct); setSuggestions([]); setSourceOptions(null); setSelectionDefaults({}); setSourceSelection(null); setDraft(null); setMessage(''); setError('') }} className="mt-4 flex w-full items-center justify-center gap-2 rounded border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-accent"><Plus className="h-3.5 w-3.5" />{props.embedded ? productText('createProductionVersion352') : productText('newProduction353')}</button>}
      <div className="mt-4 grid gap-2">{productions.map(row => <button key={row.id} onClick={() => { if (selectedProductionIdRef.current !== row.id) invalidateCommandUi(); void refresh(row.id) }} className={`rounded border p-3 text-left ${selectedProductionId === row.id ? 'border-accent bg-accent/10' : 'border-border bg-bg-base'}`}><strong className="block truncate text-xs">{row.title}</strong><span className="mt-1 flex items-center justify-between text-[9px] text-text-muted"><code>{row.productionKey}</code><em className="not-italic text-accent">{statusLabel(row.status)}</em></span></button>)}{productions.length === 0 && <p className="rounded border border-dashed border-border p-4 text-[10px] leading-relaxed text-text-muted">{productText('noProductionYetConsultationOnlyReadsA354')}</p>}</div></>
  return <div className={`grid min-h-[720px] grid-cols-1 bg-bg-base text-text-primary ${(props.embedded || props.productionOnly) ? 'content-start' : 'lg:grid-cols-[260px_minmax(0,1fr)]'}`} data-testid="product-production-studio">
    {props.productionOnly ? null : props.embedded
      ? <details className="border-b border-border p-5"><summary className="cursor-pointer text-sm">{productText('productionRecordsAndNewVersions355')}</summary><div className="mt-4">{productionDirectory}</div></details>
      : <aside className="border-b border-border bg-bg-surface p-4 lg:border-b-0 lg:border-r">{productionDirectory}</aside>}
    <main className="min-w-0 p-5 md:p-8">
      {!catalogEntry.enterable && <p role="status" className="mb-5 rounded border border-border p-3 text-xs text-text-muted">{productText('creationIsNotYetAvailableForThis356')}</p>}
      {(message || error) && <div role={error ? 'alert' : 'status'} aria-live={error ? 'assertive' : 'polite'} className={`mb-5 flex items-start gap-2 rounded border p-3 text-xs ${error ? 'border-error/30 bg-error/5 text-error' : 'border-success/30 bg-success/5 text-success'}`}>{error ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}<div className="min-w-0 flex-1">{error ? productProductionFailureDisplay(error, lang) : productProductionUiDisplay(message, lang)}{error && productProductionOriginalDiagnostic(error, lang) && <details className="mt-2"><summary>{t('startup.diagnostics')}</summary><pre data-i18n-original-diagnostic="product-production" className="whitespace-pre-wrap break-words">{productProductionOriginalDiagnostic(error, lang)}</pre></details>}</div></div>}
      {commandActivity && <div role="status" aria-live="polite" data-testid="product-production-command-activity" className={`mb-5 rounded border p-3 text-[10px] ${commandActivity.status === 'succeeded' ? 'border-success/30 bg-success/5 text-success' : commandActivity.status === 'conflict' ? 'border-error/30 bg-error/5 text-error' : 'border-accent/30 bg-accent/5 text-accent'}`}><strong>{productProductionUiDisplay(commandActivity.label, lang)} · {productText(commandActivity.status === 'pending' ? 'commandPending' : commandActivity.status === 'succeeded' ? 'commandSucceeded' : 'commandFailed')}</strong><span className="mt-1 block">{productProductionUiDisplay(commandActivity.detail, lang)}</span></div>}
      {(busy || productionRunning) && <div role="status" aria-live="polite" aria-busy="true" className="mb-5 flex items-center gap-2 text-xs text-accent"><Loader2 className="h-4 w-4 animate-spin" />{progressReadState === 'loading' ? productText('verifyingProductionProgressLocalRevisionDraftsWill357') : productionRunning ? productText('contentVisualsAudioAssemblyAndQualityChecks358') : productText('executingAGovernedProductionStep359')}</div>}
      {(details?.production.productType ?? productType) === 'text-adventure' && <Suspense fallback={<section className="mb-5 rounded border border-border bg-bg-elevated p-5 text-xs text-text-muted">{productText('loadingTheTextAdventurePackageValidator360')}</section>}><TextAdventurePackagePanel
        scope={props.scope}
        productReleaseId={details?.production.productType === 'text-adventure'
          ? details.production.currentProductReleaseId : null}
        onImported={() => props.onPublished?.('text-adventure')}
        onDeleted={() => props.onPublished?.('text-adventure')}
      /></Suspense>}
      {!details && props.productionOnly
        ? lockedProductionUnavailable
          ? <section role="alert" data-testid="product-production-locked-target-unavailable" className="rounded border border-error/30 bg-error/5 p-5 text-sm text-error">
              {productText('theLockedTextOpenWorldProductionIs361')}</section>
          : <section role="status" className="rounded border border-border bg-bg-elevated p-5 text-sm text-text-muted">
              <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />{productText('restoringTheExistingTextOpenWorldProduction362')}</section>
        : !details ? <>
        <header className="mb-6 border-b border-border pb-5"><small className="font-mono text-[9px] tracking-widest text-accent">{productText('creationStages')}</small><h1 className="mt-2 font-serif text-2xl">{productText('startProductionFromAFrozenWorldVersion363')}</h1><p className="mt-2 max-w-3xl text-xs leading-6 text-text-muted">{productText('chooseASourceAndStartingPointTo364')}</p></header>
        <fieldset disabled={!catalogEntry.enterable} style={{minWidth: 0, margin: 0, padding: 0, border: 0}} className="grid gap-4 rounded border border-border bg-bg-elevated p-5 md:grid-cols-2">
          <label className="grid gap-2 text-[10px] text-text-muted">{productText('frozenWorldrelease365')}<select aria-label={productText('frozenWorldrelease365')} value={pickedSource?.key ?? worldReleaseId ?? ''} onChange={event => {
              const key = event.target.value
              const choice = purposeChoices.find(row => row.sourceDeclarationHash && row.choiceKey === key)
              const releaseId = choice?.id ?? (Number(key) || null)
              const setup = props.chatSetup ?? props.avgSetup
              const hasNativeChoice = purposeChoices.some(row => row.id === releaseId && !row.sourceDeclarationHash && row.purposeAllowed)
              const useSetupPurpose = !choice && !hasNativeChoice && setup?.worldReleaseId === releaseId && Boolean(setup?.sourcePurpose)
              setWorldReleaseId(releaseId)
              setPickedSource(releaseId == null ? null : { releaseId, declarationHash: choice?.sourceDeclarationHash, key, useSetupPurpose })
              setSuggestions([]); setSourceOptions(null); setSelectionDefaults({}); setSourceSelection(null); setDraft(null)
            }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary">
              {releases.flatMap(release => {
                const id = release.reference.localReleaseRecordId
                const candidates = purposeChoices.filter(choice => choice.id === id)
                const native = candidates.find(choice => !choice.sourceDeclarationHash && choice.purposeAllowed)
                const keptFromSetup = (props.chatSetup ?? props.avgSetup)?.worldReleaseId === id && Boolean((props.chatSetup ?? props.avgSetup)?.sourcePurpose)
                return [<option key={id} value={id} disabled={candidates.length > 0 && !native && !keptFromSetup}><SfProjectMessage id="/source_2dc80ed9ff3265c295d1d02e" params={{p0: (release.reference.releaseVersion), p1: (release.label), p2: (!native && keptFromSetup ? productText('confirmedSource366') : !native && candidates.length ? productText('selectTheOriginalPackageDeclaration367') : '')}} /></option>, ...candidates.filter(choice => choice.sourceDeclarationHash).map(choice =>
                  <option key={choice.choiceKey} value={choice.choiceKey} disabled={!choice.purposeAllowed}><SfProjectMessage id="/source_47a39bd849e7f137392697a6" params={{p0: (release.reference.releaseVersion), p1: (release.label), p2: (choice.authorName), p3: (choice.license), p4: (choice.attribution), p5: (choice.purposeAllowed ? '' : productText('notAllowedForThisPurpose368'))}} /></option>)]
              })}
            </select>
            {purposeChoices.find(row => row.choiceKey === pickedSource?.key)?.contentWarnings?.map((warning, index) => <span key={index}>{warning}</span>)}
          </label>
          <label className="grid gap-2 text-[10px] text-text-muted">{productText('productType369')}<select aria-label={productText('productType369')} disabled={props.allowedProducts.length === 1} value={productType} onChange={event => { const next = event.target.value as SupportedProduct; if (!props.allowedProducts.includes(next)) return; const nextScale = next === 'text-adventure' ? 'short-arc' : 'scene'; setProductType(next); setPickedSource(null); setScale(nextScale); setTextAdventureWizard(createDefaultTextAdventureProductionWizardValueV1(nextScale)); props.onProductSelected?.(next); setVisualLevel(next === 'avg' || next === 'ttrpg' || next === 'ai-town' || next === 'text-adventure' ? 'key-scenes' : 'none'); setAudioLevel(next === 'avg' ? 'music-sfx' : 'none'); setConfirmTtrpgDefaultMappings(false); setTtrpgWizard(null); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary disabled:opacity-70">{props.allowedProducts.map(kind => <option key={kind} value={kind}>{PRODUCT_LABELS[kind]}</option>)}</select><span>{productType === 'ttrpg' ? productText('ttrpgUsesItsOwnRequirementsAdapterRules370') : productType === 'text-adventure' ? productText('textAdventureOwnsItsNarrativeRulesMedia371') : productText('eachProductUsesItsOwnRequirementsAdapter372')}</span></label>
          <label className="grid gap-2 text-[10px] text-text-muted">{productText('productionQuality373')}<select value={qualityProfile} onChange={event => { setQualityProfile(event.target.value as ProductProductionBriefV3['qualityProfile']); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"><option value="prototype">{productType === 'character-interaction' ? productText('technicalPreviewRealImages374') : productText('prototypeBuiltInPlaceholders375')}</option><option value="internal">{productType === 'character-interaction' ? productText('internalReview376') : productText('internalReviewGenerateImagesIfAgnesIs377')}</option><option value="commercial-candidate">{productType === 'character-interaction' ? productText('commercialCandidateCompleteQualityGates378') : productText('commercialCandidateProductionImagesAndCompleteQuality379')}</option></select><span>{productText('textUsesTheGlobalOrTaskRouted380')}</span></label>
          <label className="grid gap-2 text-[10px] text-text-muted">{productType === 'character-interaction' ? productText('workTitle381') : productText('gameTitle382')}<input value={title} onChange={event => setTitle(event.target.value)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" placeholder={productText('youCanEditThisAfterConsultation383')} /></label>
          <div className={`rounded border p-3 text-[10px] leading-5 md:col-span-2 ${capabilityReadiness.text.ready && requestedImageReady && requestedCommercialAudioReady ? 'border-success/30 bg-success/5 text-success' : 'border-error/30 bg-error/5 text-error'}`} data-testid="product-production-capability-readiness"><strong className="block text-xs">{capabilityReadiness.text.ready ? productText('textGenerationIsReady384') : productText('textGenerationIsNotReady385')}</strong><span>{capabilityReadiness.text.ready ? productText('reusingDirectlyNoNeedToEnterYour386', { p0: String(capabilityReadiness.text.provider), p1: String(capabilityReadiness.text.model) }) : projectCapabilityIssueTextV1(lang, capabilityReadiness.text.issue ?? '')}</span>{['avg', 'ttrpg', 'ai-town', 'text-adventure', 'character-interaction'].includes(productType) && (productType === 'ttrpg' ? (ttrpgWizard?.maximumGeneratedAssets ?? 0) > 0 : visualLevel !== 'none') && <span className="block">{productType === 'ai-town' && qualityProfile === 'internal' && capabilityReadiness.authoredImagePackReady ? productText('originalMediaPackReadySha256Mime387', { p0: String(capabilityReadiness.authoredImagePackManifestPath) }) : capabilityReadiness.image.ready ? productText('imageGenerationReadyReusesTheSameAgnes388', { p0: String(capabilityReadiness.image.model) }) : capabilityReadiness.mediaRelayReady ? productText('agnesImagesAreUnavailableTheConnectedMedia389', { p0: String(capabilityReadiness.mediaRelayOrigin ? `：${capabilityReadiness.mediaRelayOrigin}` : '') }) : projectCapabilityIssueTextV1(lang, capabilityReadiness.image.issue ?? '')}</span>}{(productType === 'avg' || productType === 'ai-town') && audioLevel !== 'none' && <span className="block">{capabilityReadiness.mediaRelayReady ? productText('musicAndSoundEffectsCapabilityConnected390', { p0: String(capabilityReadiness.mediaRelayOrigin ? `：${capabilityReadiness.mediaRelayOrigin}` : '') }) : productText('agnesCurrentlyHasNoSeparateMusicSfx391')}</span>}</div>
          <label className="grid gap-2 text-[10px] text-text-muted">{productText('playerRoleProtagonist392')}<input value={playerRole} maxLength={300} onChange={event => { setPlayerRole(event.target.value); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" placeholder={productText('forExampleAHarborLighthouseKeeperOr393')} /></label>
          <label className="grid gap-2 text-[10px] text-text-muted">{productText('gameScope394')}<select aria-label={productText('gameScope394')} value={scale} onChange={event => { const nextScale = event.target.value as ProductProductionScaleV1['scope']; setScale(nextScale); if (productType === 'text-adventure') setTextAdventureWizard(current => ({ ...current, targetPlayMinutes: nextScale === 'chapter' ? 60 : nextScale === 'short-arc' ? 45 : 20 })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"><option value="scene">{productText('singleSceneAbout20Minutes395')}</option><option value="short-arc">{productText('shortSideStory396')}</option><option value="chapter">{productText('fullChapter397')}</option>{productType !== 'text-adventure' && <><option value="multi-chapter">{productText('multipleChapters398')}</option><option value="campaign">{productText('longCampaign399')}</option></>}</select></label>
          <label className="grid gap-2 text-[10px] text-text-muted md:col-span-2">{productText('yourOpeningActAndMainGoal400')}<textarea value={openingSituation} maxLength={2000} rows={4} onChange={event => { setOpeningSituation(event.target.value); setDraft(null) }} className="rounded border border-border bg-bg-base p-3 text-xs text-text-primary" placeholder={productText('forExampleBeforeTheHarborIsSealed401')} /><span>{productText('thisIsTheUserGoalSharedBy402')}</span></label>
          {productType === 'ai-town' && <fieldset className="grid gap-3 rounded border border-accent/30 bg-accent/5 p-4 md:col-span-2 md:grid-cols-3" data-testid="ai-town-production-settings">
            <legend className="px-2 text-xs font-semibold text-accent">{productText('epilogueTownSettings403')}</legend>
            <label className="grid gap-1 text-[10px] text-text-muted">{productText('playerRole404')}<select value={aiTownSettings.playerRole} onChange={event => { setAiTownSettings(current => ({ ...current, playerRole: event.target.value as AiTownBriefSettingsV1['playerRole'] })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"><option value="new-resident">{productText('newResident405')}</option><option value="caretaker">{productText('communityCaretaker406')}</option></select></label>
            <label className="grid gap-1 text-[10px] text-text-muted">{productText('playerName407')}<input value={aiTownSettings.playerName} maxLength={100} onChange={event => { setAiTownSettings(current => ({ ...current, playerName: event.target.value })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /></label>
            <label className="grid gap-1 text-[10px] text-text-muted">{productText('townName408')}<input value={aiTownSettings.townTitle} maxLength={200} onChange={event => { setAiTownSettings(current => ({ ...current, townTitle: event.target.value })); setDraft(null) }} placeholder={productText('leaveBlankToGenerateFromTheEnding409')} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /></label>
            <label className="grid gap-1 text-[10px] text-text-muted md:col-span-2">{productText('playerHomeConcept410')}<input value={aiTownSettings.homeConcept} maxLength={500} onChange={event => { setAiTownSettings(current => ({ ...current, homeConcept: event.target.value })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /></label>
            <label className="grid gap-1 text-[10px] text-text-muted">{productText('daysSinceTheOriginalEnding411')}<input type="number" min={1} max={100000} value={aiTownSettings.elapsedDays} onChange={event => { setAiTownSettings(current => ({ ...current, elapsedDays: Number(event.target.value) })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /></label>
            <label className="grid gap-1 text-[10px] text-text-muted">{productText('residentCount412')}<input type="number" min={4} max={8} value={aiTownSettings.residentTarget} onChange={event => { setAiTownSettings(current => ({ ...current, residentTarget: Number(event.target.value) })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /></label>
            <label className="grid gap-1 text-[10px] text-text-muted">{productText('mainLocations413')}<input type="number" min={4} max={12} value={aiTownSettings.majorLocationTarget} onChange={event => { setAiTownSettings(current => ({ ...current, majorLocationTarget: Number(event.target.value) })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /></label>
            <label className="grid gap-1 text-[10px] text-text-muted">{productText('proactiveActionsPerDay414')}<input type="number" min={1} max={6} value={aiTownSettings.actionsPerDay} onChange={event => { setAiTownSettings(current => ({ ...current, actionsPerDay: Number(event.target.value) })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /></label>
            <label className="grid gap-1 text-[10px] text-text-muted">{productText('romance415')}<select value={aiTownSettings.romance} onChange={event => { setAiTownSettings(current => ({ ...current, romance: event.target.value as AiTownBriefSettingsV1['romance'] })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"><option value="off">{productText('off416')}</option><option value="canon-only">{productText('continueTheOriginalOnly417')}</option><option value="opt-in">{productText('enableAfterExplicitPlayerChoice418')}</option></select></label>
            <label className="grid gap-1 text-[10px] text-text-muted">{productText('maximumOfflineProgression419')}<input type="number" min={1} max={3} disabled={!aiTownSettings.offlineEnabled} value={aiTownSettings.offlineMaximumDays} onChange={event => { setAiTownSettings(current => ({ ...current, offlineMaximumDays: Number(event.target.value) })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary disabled:opacity-50" /></label>
            <label className="flex items-center gap-2 rounded border border-border bg-bg-base p-2 text-[10px] text-text-muted"><input type="checkbox" checked={aiTownSettings.offlineEnabled} onChange={event => { setAiTownSettings(current => ({ ...current, offlineEnabled: event.target.checked })); setDraft(null) }} />{productText('allowDeterministicOfflineEvolution420')}</label>
            <label className="grid gap-1 text-[10px] text-text-muted">{productText('startingCurrency421')}<input type="number" min={0} max={1000000000} value={aiTownSettings.startingMoney} onChange={event => { setAiTownSettings(current => ({ ...current, startingMoney: Number(event.target.value) })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /></label>
            <label className="grid gap-1 text-[10px] text-text-muted md:col-span-2">{productText('resourceKeys13CommaSeparated422')}<input value={aiTownSettings.resourceKeys.join(', ')} onChange={event => { setAiTownSettings(current => ({ ...current, resourceKeys: event.target.value.split(/[,，]/).map(value => value.trim()).filter(Boolean).slice(0, 3) })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /></label>
            <label className="grid gap-1 text-[10px] text-text-muted md:col-span-3">{productText('sharedConstructionGoal423')}<input value={aiTownSettings.sharedProjectConcept} maxLength={4000} onChange={event => { setAiTownSettings(current => ({ ...current, sharedProjectConcept: event.target.value })); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /></label>
            <div className="flex flex-wrap gap-3 text-[10px] text-text-muted md:col-span-3"><span>{productText('frozenMediaIntent424')}</span>{([['portraits', productText('residentPortraits425')], ['expressions', productText('expressionVariants426')], ['locationCards', productText('locationCards427')], ['ambientAudio', productText('ambientAudio428')]] as const).map(([key, label]) => <label key={key} className="flex items-center gap-1"><input type="checkbox" checked={aiTownSettings[key]} onChange={event => { setAiTownSettings(current => ({ ...current, [key]: event.target.checked })); setDraft(null) }} />{label}</label>)}<span className="text-accent">{productText('semanticMapAlwaysEnabled429')}</span></div>
            <p className="text-[9px] leading-5 text-text-muted md:col-span-3">{productText('majorDeathsPermanentDeparturesMarriageOrChildbirth430')}</p>
          </fieldset>}
          <label className="grid gap-2 text-[10px] text-text-muted">{productText('visualTarget431')}<select aria-label={productText('visualTarget431')} disabled={!['avg', 'ttrpg', 'ai-town', 'text-adventure'].includes(productType) && !(productType === 'character-interaction' && chatVisualAvailability.count > 0)} value={visualLevel} onChange={event => { setVisualLevel(event.target.value as 'none' | 'key-scenes' | 'illustrated'); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary disabled:opacity-50"><option value="none">{productText('textOnly432')}</option><option value="key-scenes">{productType === 'character-interaction' ? productText('characterAndOpeningImagesImages433', { p0: String(chatVisualAvailability.count) }) : productText('keyScenesAndCharacterAssets434')}</option>{productType === 'text-adventure' && <option value="illustrated">{productText('richIllustrations435')}</option>}</select><span>{productType === 'character-interaction' ? (chatVisualAvailability.issue || productText('designCharactersAndScenesConsistentlyFromThe436')) : productType === 'avg' || productType === 'ttrpg' || productType === 'ai-town' || productType === 'text-adventure' ? qualityProfile === 'prototype' ? productText('contentWorkDerivesTheArtRequirementsThe437') : productText('afterContentDerivesTheRequirementsTheGlobal438') : productText('thisProductPrimarilyUsesADedicatedText439')}</span></label>
          <label className="grid gap-2 text-[10px] text-text-muted">{productText('audioTarget440')}<select disabled={productType !== 'avg' && productType !== 'ai-town'} value={audioLevel} onChange={event => { setAudioLevel(event.target.value as 'none' | 'music-sfx'); setDraft(null) }} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary disabled:opacity-50"><option value="none">{productText('silent441')}</option><option value="music-sfx">{productType === 'ai-town' ? productText('townAmbience442') : productText('themeMusicAndKeySoundEffects443')}</option></select><span>{productType === 'character-interaction' ? productText('chatSupportsDeviceSpeechInputAndCharacter444') : audioLevel === 'music-sfx' ? qualityProfile === 'commercial-candidate' ? productText('musicAndSoundEffectsRequireASeparate445') : productText('audioIsProducedAlongsideContentAndArt446') : productText('noAudioProductionTheProductRemainsFully447')}</span></label>
          {productType === 'ttrpg' && ttrpgWizard && <Suspense fallback={<p role="status" className="text-xs text-text-muted md:col-span-2">{productText('loadingTheTtrpgProductionWizard448')}</p>}><TtrpgProductionWizard scope={props.scope} value={ttrpgWizard} sourceOptions={sourceOptions} sourceSelection={sourceSelection} onChange={next => { setTtrpgWizard(next); setConfirmTtrpgDefaultMappings(next.confirmAll); setDraft(null) }} /><label className="flex items-start gap-2 rounded border border-border bg-bg-base p-3 text-[10px] leading-5 text-text-muted md:col-span-2"><input type="checkbox" checked={confirmTtrpgDefaultMappings} onChange={event => { setConfirmTtrpgDefaultMappings(event.target.checked); setTtrpgWizard(current => current ? ({ ...current, confirmAll: event.target.checked }) : current); setDraft(null) }} className="mt-1" /><span><strong className="block text-xs text-text-primary">{productText('confirmFirstPartyRuleDefaults449')}</strong>{productText('alsoConfirmTheWorldBoundariesRuleLicenses450')}</span></label></Suspense>}
          {productType === 'text-adventure' && <TextAdventureProductionWizard value={textAdventureWizard} onChange={next => { setTextAdventureWizard(next); setDraft(null) }} />}
          <details className="rounded border border-border bg-bg-base p-3 text-[10px] text-text-muted md:col-span-2"><summary className="cursor-pointer text-xs text-text-primary">{productText('contentBoundariesAndWorldConstraintsOptional451')}</summary><div className="mt-3 grid gap-3 md:grid-cols-3"><label className="grid gap-1">{productText('factsToPreserve452')}<textarea rows={3} value={requiredFactsText} onChange={event => { setRequiredFactsText(event.target.value); setDraft(null) }} placeholder={productText('oneItemPerLine453')} className="rounded border border-border bg-bg-elevated p-2" /></label><label className="grid gap-1">{productText('forbiddenChanges454')}<textarea rows={3} value={forbiddenChangesText} onChange={event => { setForbiddenChangesText(event.target.value); setDraft(null) }} placeholder={productText('oneItemPerLine453')} className="rounded border border-border bg-bg-elevated p-2" /></label><label className="grid gap-1">{productText('contentBoundaries455')}<textarea rows={3} value={contentBoundariesText} onInput={event => { setContentBoundariesText(event.currentTarget.value); setDraft(null) }} placeholder={productText('oneItemPerLine453')} className="rounded border border-border bg-bg-elevated p-2" /></label></div></details>
          <div className="flex flex-wrap gap-2 md:col-span-2"><button disabled={(busy || worldReleaseId == null) || (!catalogEntry.enterable)} onClick={consult} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><Sparkles className="h-3.5 w-3.5" />{productText('analyzePlayableStartingPoints456')}</button>{suggestionKey && <button disabled={(busy || !openingSituation.trim() || !playerRole.trim()) || (!catalogEntry.enterable)} onClick={compileBrief} className="flex items-center gap-2 rounded border border-accent/40 bg-accent/10 px-4 py-2 text-xs text-accent disabled:opacity-40"><FileCheck2 className="h-3.5 w-3.5" />{productText('generateStrictBrief457')}</button>}{draft && <button disabled={(busy || !title.trim()) || (!catalogEntry.enterable)} onClick={saveBrief} className="flex items-center gap-2 rounded border border-success/40 bg-success/10 px-4 py-2 text-xs text-success"><ShieldCheck className="h-3.5 w-3.5" />{productText('saveBriefRevision198')}</button>}</div>
        </fieldset>
        {suggestions.length > 0 && <section className="mt-5">
          <h2 className="mb-3 text-sm font-semibold">{productText('traceableStartingPoints458')}</h2>
          <div className="grid gap-3 md:grid-cols-2">{suggestions.map(item => <button key={item.suggestionKey} onClick={() => {
            setSuggestionKey(item.suggestionKey)
            setSourceSelection(structuredClone(selectionDefaults[item.suggestionKey]))
            setOpeningSituation(current => current.trim() ? current : productProductionUiDisplay(productStartingPointContentV1(item, 'openingConflict'), lang))
            setPlayerRole(current => current.trim() ? current : item.protagonistRefs.length ? productText('playTheSelectedProtagonist177') : productText('playAnActorInTheWorld178'))
            setDraft(null)
            setTitle(current => current.trim() ? current : productText('game175', { p0: productProductionUiDisplay(productStartingPointContentV1(item, 'title'), lang) }))
          }} className={`rounded border p-4 text-left ${item.suggestionKey === suggestionKey ? 'border-accent bg-accent/10' : 'border-border bg-bg-elevated'}`}><span className="flex justify-between gap-2"><strong className="text-sm">{productProductionUiDisplay(productStartingPointContentV1(item, 'title'), lang)}</strong><code className="text-[9px] text-accent">{item.kind}</code></span><p className="mt-2 text-[10px] leading-5 text-text-muted">{productProductionUiDisplay(productStartingPointContentV1(item, 'rationale'), lang)}</p><small className="mt-2 block text-[9px] text-text-muted">{productText('source459')}{item.sourceRefs.join(productText('listSeparator')) || productText('custom460')} {productText('suggestedScope461')}{item.scale}</small></button>)}</div>
          {sourceOptions && sourceSelection && <details className="mt-4 rounded border border-border bg-bg-elevated p-4" data-testid="product-production-source-selector">
            <summary className="cursor-pointer text-xs font-semibold">{productText('editTheFrozenMaterialsForThisGame462')}</summary>
            <p className="mt-2 text-[10px] leading-5 text-text-muted">{productText('youCanSelectOnlySemanticResourcesExposed463')}</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">{SOURCE_SELECTION_FACETS.map(([optionField, selectionField, label]) => {
              const options = sourceOptions[optionField]
              if (options.length === 0) return null
              const selectedIds = new Set(sourceSelection[selectionField])
              return <fieldset disabled={!catalogEntry.enterable} key={selectionField} className="rounded border border-border bg-bg-base p-3">
                <legend className="px-1 text-[10px] font-semibold">{label} · {selectedIds.size}/{options.length}</legend>
                <div className="mt-2 max-h-44 space-y-2 overflow-auto">{options.map(option => <label key={option.resourceKey} className="flex items-start gap-2 text-[10px] text-text-muted" title={option.summary}>
                  <input type="checkbox" checked={selectedIds.has(option.resourceKey)} onChange={event => {
                    const checked = event.currentTarget.checked
                    setSourceSelection(current => {
                      if (!current) return current
                      const ids = new Set(current[selectionField])
                      if (checked) ids.add(option.resourceKey)
                      else ids.delete(option.resourceKey)
                      return { ...current, [selectionField]: [...ids].sort() }
                    })
                    setDraft(null)
                  }} className="mt-0.5" />
                  <span><strong className="block text-text-primary">{option.label}</strong>{option.summary && <small className="line-clamp-2">{option.summary}</small>}</span>
                </label>)}</div>
              </fieldset>
            })}</div>
            <button type="button" onClick={() => { setSourceSelection(structuredClone(selectionDefaults[suggestionKey])); setDraft(null) }} className="mt-4 rounded border border-border px-3 py-2 text-[10px] text-text-muted">{productText('restoreThisStartingPointSRecommendedMaterials464')}</button>
          </details>}
        </section>}
        {draft && <section className="mt-5 rounded border border-border bg-bg-elevated p-5">
          <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">{productText('briefV3ReviewSummary465')}</h2><code className="text-[9px] text-accent">{draft.intent.productType} / {draft.qualityProfile}</code></div>
          <div className="mt-4 grid gap-3 text-[10px] md:grid-cols-3" data-testid="product-production-brief-summary">
            <article className="rounded bg-bg-base p-3"><strong className="block text-xs">{productText('summaryExperience')}</strong><p className="mt-1 text-text-muted">{draft.intent.openingSituation}</p></article>
            <article className="rounded bg-bg-base p-3"><strong className="block text-xs">{productText('summaryScope')}</strong><p className="mt-1 text-text-muted">{draft.aiTown ? productText('summaryTownScale', { residents: draft.aiTown.town.residentTarget, locations: draft.aiTown.town.majorLocationTarget }) : productText('summaryGameScale', { minutes: draft.scale.targetPlayMinutes, endings: draft.scale.targetEndingCount })}</p>{draft.textAdventure && <p className="mt-1 text-text-muted">{productText('summaryGeography', { regions: draft.textAdventure.narrative.targetRegionCount, areas: draft.textAdventure.narrative.targetAreaCount, locations: draft.textAdventure.narrative.targetLocationCount, scenes: draft.textAdventure.narrative.targetSceneCount })}</p>}</article>
            <article className="rounded bg-bg-base p-3"><strong className="block text-xs">{productText('summaryCompletion')}</strong><p className="mt-1 text-text-muted">{productText('summaryCompletionBody', { coverage: Math.round(draft.completionContract.minimumMediaCoverage * 100), images: draft.media.imageCount })}</p>{draft.textAdventure && <p className="mt-1 text-text-muted">{productText('summaryQuests', { sideQuests: draft.textAdventure.narrative.targetSideQuestCount, events: draft.textAdventure.narrative.targetAmbientEventCount, mediaMode: productProductionMediaModeLabel(draft.textAdventure.media.mode, lang) })}</p>}</article>
          </div>
          {draft.aiTown && <div className="mt-3 grid gap-2 text-[10px] md:grid-cols-3" data-testid="ai-town-brief-summary"><span className="rounded bg-bg-base p-2">{productText('summaryTownTime', { days: draft.aiTown.continuity.elapsedDays, actions: draft.aiTown.clock.actionsPerDay })}</span><span className="rounded bg-bg-base p-2">{productText('summaryOffline', { status: draft.aiTown.autonomy.offlineEnabled ? productText('summaryOfflineDays', { count: draft.aiTown.autonomy.offlineMaximumDays }) : productText('off416') })}</span><span className="rounded bg-bg-base p-2">{productText('summaryTownBoundaries')}</span></div>}
          {selectedSuggestion && <p className="mt-4 text-[10px] text-text-muted">{productText('summaryConflict', { conflict: productProductionUiDisplay(productStartingPointContentV1(selectedSuggestion, 'openingConflict'), lang) })}</p>}
          <p className="mt-2 text-[10px] text-text-muted" data-testid="product-production-source-selection-summary">{productText('summaryFrozenSources', { count: draft.source.selection.resourceKeys.length, facets: frozenSourceFacetSummary(draft, sourceOptions) })}</p>
          {draft.unresolvedDecisionKeys.length > 0 && <p className="mt-2 rounded border border-error/30 bg-error/5 p-2 text-[10px] text-error">{productText('summaryPending', { decisions: draft.unresolvedDecisionKeys.join(productText('listSeparator')) })}</p>}
        </section>}
        {draft?.ttrpg?.campaignDesign && <TtrpgCampaignProposalSelector
          value={draft.ttrpg.campaignDesign}
          aiGenerating={campaignProposalRunning}
          aiReady={isAIConfigReady(resolveRequestConfig(aiConfig, {
            category: 'authoring.ttrpg-campaign', projectId: props.scope.projectId,
          }).config)}
          onGenerateAi={(sections) => void generateAiCampaignProposals(sections)}
          onChange={(campaignDesign) => setDraft(current => current?.ttrpg ? {
          ...current,
          ttrpg: { ...current.ttrpg, campaignDesign },
          unresolvedDecisionKeys: campaignDesign.selection.confirmed
            ? current.unresolvedDecisionKeys.filter(key => key !== 'ttrpg-campaign-proposal-selection')
            : [...new Set([...current.unresolvedDecisionKeys, 'ttrpg-campaign-proposal-selection'])],
        } : current)} />}
      </> : <>
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div><small className="font-mono text-[9px] tracking-widest text-accent">{details.production.productionKey}</small><h1 className="mt-2 font-serif text-2xl">{details.production.title}</h1><p className="mt-2 text-xs text-text-muted">{productText('productionHeader', { p0: statusLabel(details.production.status), p1: details.production.stateRevision, p2: details.production.controlEpoch })}</p></div>
          <div className="flex flex-wrap gap-2">
            <button aria-label={productText('production490')} disabled={busy} onClick={() => void refresh(details.production.id)} className="rounded border border-border p-2 text-text-muted"><RefreshCw className="h-4 w-4" /></button>
            <DeleteTextAdventureDraftButton scope={props.scope} production={details.production} disabled={busy}
              onDeleted={() => refresh(null)} />
            {details.production.status === 'paused' && <button disabled={(sourceNewWorkBlocked || progressReadBlocked || busy || (pausedProviderReservationBlocked && !unknownResultDisposition)) || (!catalogEntry.enterable && details?.production.status === 'paused')} onClick={pauseOrResume} className="flex items-center gap-2 rounded border border-accent/40 px-3 py-2 text-xs text-accent disabled:opacity-40"><Play className="h-3.5 w-3.5" />{pausedProviderReservationBlocked ? productText('production491') : productText('production492')}</button>}
            {canPause && <button disabled={(busy) || (!catalogEntry.enterable && details?.production.status === 'paused')} onClick={pauseOrResume} title={productText('production493')} className="flex items-center gap-2 rounded border border-border px-3 py-2 text-xs"><CirclePause className="h-3.5 w-3.5" />{productText('production494')}</button>}
            {details.production.status !== 'archived' && details.build && !['released', 'cancelled'].includes(details.build.status) && <button disabled={busy} onClick={stop} title={productText('production495')} className="flex items-center gap-2 rounded border border-error/30 px-3 py-2 text-xs text-error"><Square className="h-3.5 w-3.5" />{productText('production496')}</button>}
            {details.production.status === 'archived' ? <button disabled={busy} onClick={archiveOrRestore} className="flex items-center gap-2 rounded border border-accent/40 px-3 py-2 text-xs text-accent"><ArchiveRestore className="h-3.5 w-3.5" />{productText('restoreArchive235')}</button> : canArchive && <button disabled={busy} onClick={archiveOrRestore} title={productText('production497')} className="flex items-center gap-2 rounded border border-border px-3 py-2 text-xs text-text-muted"><Archive className="h-3.5 w-3.5" />{productText('production498')}</button>}
          </div>
        </header>
        <section className="mt-5 grid gap-3 md:grid-cols-4"><article className="rounded border border-border bg-bg-elevated p-4"><small className="text-[9px] text-text-muted">{productText('briefHeading')}</small><strong className="mt-1 block text-sm">{details.brief ? `r${details.brief.revision} · ${statusLabel(details.brief.status)}` : productText('production499')}</strong></article><article className="rounded border border-border bg-bg-elevated p-4"><small className="text-[9px] text-text-muted">{productText('buildHeading')}</small><strong className="mt-1 block text-sm">{details.build ? `#${details.build.buildNumber} · ${statusLabel(details.build.status)}` : productText('production500')}</strong></article><article className="rounded border border-border bg-bg-elevated p-4"><small className="text-[9px] text-text-muted">{productText('artifactsHeading')}</small><strong className="mt-1 block text-sm">{productText('artifactVersions', { p0: details.artifactCount })}</strong></article><article className="rounded border border-border bg-bg-elevated p-4"><small className="text-[9px] text-text-muted">{productText('releaseHeading')}</small><strong className="mt-1 block text-sm">{details.production.currentProductReleaseId ? `#${details.production.currentProductReleaseId}` : productText('production502')}</strong></article></section>
        <section className="mt-5 rounded border border-border bg-bg-elevated p-5">
          <h2 className="text-sm font-semibold">{historicalNovelReadOnly ? productText('production503') : productText('production504')}</h2>
          {progressReadState === 'error' && <p role="status" data-testid="product-production-progress-read-error" className="mt-3 rounded border border-warning/40 bg-warning/5 p-3 text-xs leading-6">{productText('production505')}</p>}
          {sourceNewWorkBlocked && <p role="status" data-testid="text-open-world-source-admission-notice" className="mt-3 rounded border border-warning/40 bg-warning/5 p-3 text-xs leading-6">{historicalNovelReadOnly
            ? productText('historicalWorldSourceRequired')
            : sourceAdmission.key === sourceAdmissionKey && sourceAdmission.kind === 'error'
              ? productText('production506', { p0: projectUiMessageText(sourceAdmission.error ?? '', lang) })
              : productText('production507')} {productText('production508')}</p>}
          {historicalNovelReadOnly && details.production.currentProductReleaseId != null && <button type="button" disabled={busy}
            onClick={exportCommunityGame} className="mt-3 rounded border border-border px-3 py-2 text-xs">{productText('production509')}</button>}
          <p className="mt-2 text-[10px] leading-5 text-text-muted">{productText('production510')}</p>
          {!sourceNewWorkBlocked && isTextOpenWorldCreator && props.onReviseCreatorBrief
            && canReviseStoppedTextOpenWorldCreatorBriefV1(details.production, details.build)
            && <div className="mt-3 rounded border border-border bg-bg-base p-3 text-xs" data-testid="text-open-world-creator-brief-revision">
              <p className="leading-5 text-text-muted">{productText('production511')}</p>
              <button disabled={(busy) || (!catalogEntry.enterable)} onClick={() => void run(async () => {
                await props.onReviseCreatorBrief!(details.production.id!)
              }, notice('production512'))} className="mt-3 rounded bg-accent px-4 py-2 text-white disabled:opacity-40">{productText('production512')}</button>
            </div>}
          {!sourceNewWorkBlocked && isTextOpenWorldCreator && details.build && ['preview-ready', 'release-ready', 'released'].includes(details.build.status) && <p className="mt-3 rounded border border-border bg-bg-base p-3 text-[10px] leading-5 text-text-muted" data-testid="text-open-world-creator-release-stage-notice">{details.build.status === 'released' ? productText('production513') : productText('production514')}</p>}
          {importedProofRecoveryRequired && <div className="mt-3 rounded border border-warning/40 bg-warning/5 p-3 text-[10px] leading-5 text-text-muted" data-testid="product-production-import-proof-recovery"><strong className="block text-text-main">{productText('production515')}</strong><span>{productText('production516')}</span></div>}
          {details.production.status === 'brief-ready' && authorizationReadiness && !authorizationReadiness.ready && <div className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-[10px] text-error" data-testid="product-production-authorization-blocker"><strong className="block">{productText('production517')}</strong><span className="mt-1 block">{authorizationReadiness.blockerMessages.map(message => projectCapabilityIssueTextV1(lang, message)).join(productText('listSeparator'))}</span></div>}
          {isChatSituationDecisionBlockerV1(details) && <SituationSelection artifacts={reviewArtifacts} planJson={details.build!.planJson} disabled={busy || productionRunning} onSelect={selectChatSituation}/>}
          {isChatMediaDecisionBlockerV1(details) && <MediaSelection scope={props.scope} build={details.build!} disabled={busy || productionRunning} onConfirm={selectChatMedia}/>}

          {sourceDecisionBlocker && <div className="mt-3 rounded border border-accent/40 bg-accent/5 p-4 text-[10px] text-text-primary" data-testid="text-adventure-source-decision-blocker"><strong className="block text-xs">{productText('production518')}</strong>{sourceDecision?.decision === 'ready-with-private-additions' ? <><p className="mt-2 leading-5 text-text-muted">{productText('production519')}</p><ul className="mt-2 grid gap-2">{sourceDecision.privateAdditions.map(item => <li key={item.key} className="rounded bg-bg-base p-2"><strong>{item.title}</strong><span className="ml-2 text-text-muted">{item.rationale}</span></li>)}</ul></> : <><p className="mt-2 leading-5 text-error">{productText('production520')}</p><ul className="mt-2 grid gap-1 text-text-muted">{sourceDecision?.gaps.map(gap => <li key={gap}>· {gap}</li>)}</ul></>}<p className="mt-3 text-text-muted">{productText('production521')}</p></div>}
          {mediaAnchorBlocker && <div className="mt-3 rounded border border-accent/40 bg-accent/5 p-4 text-[10px] text-text-primary" data-testid="text-adventure-media-anchor-blocker">
            <strong className="block text-xs">{productText('production522')}</strong>
            <p className="mt-2 leading-5 text-text-muted">{productText('production523')}</p>
            {!commercialTextAdventureMediaPlanReady && <p className="mt-2 rounded border border-error/30 bg-error/5 p-3 text-error" data-testid="text-adventure-media-plan-blocker">{productText('plannedImageMinimum', { p0: selectedBrief?.media.imageCount ?? 0, p1: commercialTextAdventureImageMinimum })}</p>}
            {!visionPreflightPassed && <p className="mt-2 rounded border border-error/30 bg-error/5 p-3 text-error" data-testid="text-adventure-vision-preflight-blocker">{productText('production527')}</p>}
            {mediaAnchor ? <div className="mt-2 grid gap-3" data-testid="text-adventure-media-anchor-contract">
              <div className="rounded bg-bg-base p-3"><strong>{productText('production528')}</strong>{mediaAnchor.style}<span className="mt-2 flex flex-wrap gap-1" aria-label={productText('production529')}>{mediaAnchor.palette.map(color => <i key={color} title={color} className="h-5 w-5 rounded border border-border" style={{ backgroundColor: color }} />)}</span></div>
              <div className="grid gap-2 md:grid-cols-2"><article className="rounded border border-border bg-bg-base p-3"><strong>{productText('production530')}</strong><ul className="mt-2 grid gap-1 text-text-muted">{mediaAnchor.compositionRules.map(rule => <li key={rule}>· {rule}</li>)}</ul></article><article className="rounded border border-border bg-bg-base p-3"><strong>{productText('production531')}</strong><ul className="mt-2 grid gap-1 text-text-muted">{mediaAnchor.continuityRules.map(rule => <li key={rule}>· {rule}</li>)}</ul></article></div>
              <ul className="grid gap-2">{mediaAnchor.characterAnchors.map(anchor => <li key={anchor.characterKey} className="rounded border border-border bg-bg-base p-3"><span className="flex flex-wrap items-center gap-2"><strong>{anchor.name}</strong><em className="not-italic text-accent">{anchor.role}</em><span className="text-text-muted">{anchor.identity}</span></span><p className="mt-1 leading-5 text-text-muted">{anchor.visualAnchor}</p><span className="mt-2 flex gap-1" aria-label={productText('production532', { p0: anchor.name })}>{anchor.palette.map(color => <i key={color} title={color} className="h-4 w-4 rounded border border-border" style={{ backgroundColor: color }} />)}</span><p className="mt-2"><strong>{productText('production533')}</strong>{anchor.requirementArtifactKeys.join(productText('listSeparator')) || productText('production534')}</p><ul className="mt-1 grid gap-1 text-text-muted">{anchor.hardConstraints.map(rule => <li key={rule}>· {rule}</li>)}</ul></li>)}</ul>
              <div className="rounded border border-border bg-bg-base p-3"><strong>{productText('imageResponsibilities', { p0: mediaAnchor.assetRequirements.length })}</strong><ol className="mt-2 grid gap-2 md:grid-cols-2">{mediaAnchor.assetRequirements.map(requirement => <li key={requirement.artifactKey} className="rounded bg-bg-surface p-2"><strong>{requirement.artifactKey} · {mediaArtifactPurposeLabel(requirement.artifactKey, lang)}</strong><span className="mt-1 block text-text-muted">{productText('requirementLocationBeat', { p0: productProductionVisualLabel(requirement.mediaKind, lang), p1: requirement.sceneTag, p2: requirement.beatKey })}</span></li>)}</ol></div>
              <label className="grid gap-1 rounded border border-success/30 bg-success/5 p-3"><span className="font-semibold">{productText('production539')}</span><textarea value={mediaAnchorConfirmationNote} onChange={event => setMediaAnchorConfirmationNote(event.target.value)} maxLength={2000} rows={2} placeholder={productText('production540')} className="rounded border border-border bg-bg-base p-2" /></label>
              <label className="grid gap-1 rounded border border-error/30 bg-error/5 p-3"><span className="font-semibold text-error">{productText('production541')}</span><textarea value={mediaAnchorRevisionNote} onChange={event => setMediaAnchorRevisionNote(event.target.value)} maxLength={2000} rows={3} placeholder={productText('production542')} className="rounded border border-border bg-bg-base p-2" /></label>
            </div> : <p className="mt-2 text-error">{productText('production543')}</p>}
            <p className="mt-3 text-text-muted">{productText('production544')}</p>
          </div>}
          {communityCandidateRepairAvailable && <div className="mt-3 rounded border border-accent/40 bg-accent/5 p-4 text-[10px] leading-5 text-text-primary" data-testid="text-adventure-commercial-media-repair">
            <strong className="block text-xs">{productText('production545')}</strong>
            <p className="mt-2 text-text-muted">{productText('production546')}</p>
            {details.build?.status === 'cancelled' && <p className="mt-2 rounded border border-success/30 bg-success/5 p-2 text-success">{productText('production547')}</p>}
            {activeBriefRepairDraft && <div className="mt-3 grid gap-2 sm:grid-cols-3" data-testid="text-adventure-commercial-media-repair-diff">
              <span className="rounded bg-bg-base p-2">{productText('production548')}{selectedBrief?.scale.targetPlayMinutes ?? 0} → <strong>{activeBriefRepairDraft.scale.targetPlayMinutes} {productText('production549')}</strong></span>
              <span className="rounded bg-bg-base p-2">{productText('production550')}{selectedBrief?.scale.targetWordCount ?? 0} → <strong>{activeBriefRepairDraft.scale.targetWordCount} {productText('production551')}</strong></span>
              <span className="rounded bg-bg-base p-2">{productText('production552')}{selectedBrief?.productionBudget.maximumModelCalls ?? 0} → <strong>{activeBriefRepairDraft.productionBudget.maximumModelCalls}</strong></span>
              <span className="rounded bg-bg-base p-2">{productText('production553')}{selectedBrief?.productionBudget.maximumOutputTokens ?? 0} → <strong><SfProjectMessage id="/source_61356a1259984590cf5a9f45" params={{p0: (activeBriefRepairDraft.productionBudget.maximumOutputTokens)}} /></strong></span>
              <span className="rounded bg-bg-base p-2">{productText('production554')}{selectedBrief?.media?.imageCount ?? 0} → <strong>{activeBriefRepairDraft.media.imageCount}</strong></span>
              <span className="rounded bg-bg-base p-2">{productText('production555')}<strong>{productText('production556')}</strong></span>
              <span className="rounded bg-bg-base p-2">{productText('production557')}<strong>{productText('production558')}</strong></span>
            </div>}
          </div>}
          {ttrpgBudgetRevisionView && <Suspense fallback={<p>{productText('production559')}</p>}><TtrpgOpenProductionBudgetRevision key={JSON.stringify(ttrpgBudgetRevisionView)}
            view={ttrpgBudgetRevisionView} disabled={progressReadBlocked || busy || productionRunning}
            onBusy={value => setTtrpgBudgetBusyOwner(previous => value ? ttrpgBudgetBusyKey : previous === ttrpgBudgetBusyKey ? null : previous)}
            onSaved={result => { setDetails(result.details); setProgress(null);
              setProductions(previous => previous.map(row => row.id === result.details.production.id ? result.details.production : row));
              setMessage(notice('production560')) }}
          /></Suspense>}
          {ttrpgContentRevisionView && <Suspense fallback={<p>{productText('production561')}</p>}><TtrpgOpenContentRevision key={JSON.stringify(ttrpgContentRevisionView)}
            view={ttrpgContentRevisionView} disabled={progressReadBlocked || busy || productionRunning}
            onBusy={value => setTtrpgContentBusyOwner(previous => value ? ttrpgBudgetBusyKey : previous === ttrpgBudgetBusyKey ? null : previous)}
            onAccounted={result => { setDetails(result.details); setProgress(null);
              setProductions(previous => previous.map(row => row.id === result.details.production.id ? result.details.production : row));
              setMessage(notice('production562')) }}
            onSubmitted={result => { setDetails(result.details); setProgress(null);
              setProductions(previous => previous.map(row => row.id === result.details.production.id ? result.details.production : row));
              setMessage(notice('production563')) }}
          /></Suspense>}
          {canRetryBlocker && selectedBrief?.ttrpgOpen && <p className="my-3 text-xs text-text-muted">{productText('production564')}</p>}
          {canRetryBlocker && selectedBrief?.ttrpgOpen && <details className="mt-3 rounded border border-border p-3 text-xs text-text-muted" data-testid="ttrpg-open-budget-revision-help">
            <summary className="cursor-pointer">{productText('production565')}</summary>
            <p className="mt-2 leading-5">{productText('production566')}</p>
          </details>}
          {canRetryBlocker && <div className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-[10px] text-error"><strong className="block">{productText('production567')}</strong><span className="mt-1 block">{blockerSummary || productText('production568')}</span></div>}
          {!sourceNewWorkBlocked && canRetryBlocker && recoveryPolicy?.repairNoteAllowed && <label className="mt-3 block text-xs text-text-muted">{productText('production569')}<textarea aria-label={productText('production570')} maxLength={4000} value={repairNote} onChange={event => setRepairNote(event.target.value)} className="mt-2 block min-h-24 w-full rounded border border-border bg-bg-base p-3 text-text-main" placeholder={productText('production571')} /></label>}
          {ttrpgOriginalOwner && (providerReservationBlocked || originalBooking) && <Suspense fallback={<p>{productText('production572')}</p>}><TtrpgOpenOriginalResponseHandoff key={originalOwnerKey}
            owner={ttrpgOriginalOwner} expectedStateRevision={details.production.stateRevision} booking={originalBooking}
            value={authorDraftJson} disabled={progressReadBlocked || busy || productionRunning}
            onBusy={value => setOriginalHandoffBusyOwner(previous => value ? originalOwnerKey : previous === originalOwnerKey ? null : previous)}
            onBooked={result => { setDetails(result.details); setProgress(result.progress); setUnknownResultDisposition('');
              setProductions(previous => previous.map(row => row.id === result.details.production.id ? result.details.production : row)) }}
            onDraft={(value, source) => { setAuthorDraftJson(value); setOriginalResponseDraftSource({ ownerKey: originalOwnerKey, source }); setUnknownResultDisposition('') }}
          /></Suspense>}
          {ttrpgReviewOwner && selectedBrief?.ttrpgOpen && <Suspense fallback={<p>{productText('production573')}</p>}><TtrpgOpenProductionReview key={JSON.stringify(ttrpgReviewOwner)}
            owner={ttrpgReviewOwner} brief={selectedBrief.ttrpgOpen} value={authorDraftJson} onChange={setAuthorDraftJson} disabled={progressReadBlocked || busy || productionRunning || originalHandoffBusy} /></Suspense>}
          {!sourceNewWorkBlocked && canRetryBlocker && recoveryPolicy?.authorDraftAllowed && <details className="mt-3 text-xs text-text-muted"><summary className="cursor-pointer">{productText('production574')}</summary><p className="my-2">{productText('production575')}</p>{repairCandidateSections.length > 0 && <div className="my-3 rounded border border-border p-3" data-testid={repairCandidateTestId}>
              <p>{productText('production576')}</p>
              <label className="my-2 block">{productText('production577')}<select aria-label={productText('production578', { p0: repairCandidateLabel })} value={activeRepairCandidateSection}
                onChange={event => setRepairCandidateSection(event.target.value as RepairCandidateSectionV1)} className="ml-2 rounded border border-border bg-bg-base p-1">
                {repairCandidateSections.map(section => <option key={section} value={section}>{repairCandidateSectionLabels[section]}</option>)}
              </select></label>
              <div className="flex gap-3"><button type="button" disabled={busy} onClick={() => inspectRepairCandidates()}>{productText('production604')}</button><button type="button" disabled={busy} onClick={() => inspectRepairCandidates(0, true)}>{productText('production605')}</button></div>
              {currentRepairCandidatePage && <><p className="my-2 break-all">{productText('candidatePage', { p0: currentRepairCandidatePage.contextSelectionHash, p1: repairCandidateSectionLabels[currentRepairCandidatePage.section], p2: currentRepairCandidatePage.page + 1, p3: Math.max(1, Math.ceil(currentRepairCandidatePage.total / currentRepairCandidatePage.pageSize)), p4: currentRepairCandidatePage.total })}</p>
                <pre className="max-h-80 overflow-auto whitespace-pre-wrap text-[10px]" aria-label={productText('production611', { p0: repairCandidateLabel })}>{currentRepairCandidatePage.taskKey === 'p9.scene-scripts' && currentRepairCandidatePage.presentationLocale !== lang ? '' : JSON.stringify(currentRepairCandidatePage.rows, null, 2)}</pre>
                <div className="mt-2 flex gap-3"><button type="button" disabled={busy || activeRepairCandidateSection !== currentRepairCandidatePage.section || currentRepairCandidatePage.page === 0} onClick={() => inspectRepairCandidates(currentRepairCandidatePage.page - 1)}>{productText('production612')}</button><button type="button" disabled={busy || activeRepairCandidateSection !== currentRepairCandidatePage.section || (currentRepairCandidatePage.page + 1) * currentRepairCandidatePage.pageSize >= currentRepairCandidatePage.total} onClick={() => inspectRepairCandidates(currentRepairCandidatePage.page + 1)}>{productText('production613')}</button></div></>}
            </div>}<textarea aria-label={productText('production614')} maxLength={120000} value={authorDraftJson} onChange={event => setAuthorDraftJson(event.target.value)} className="min-h-60 w-full rounded border border-border bg-bg-base p-3 font-mono text-text-main" /></details>}
          {providerReservationBlocked && !originalBooking && <fieldset className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-xs text-text-muted" data-testid="product-production-unknown-result-disposition"><legend className="px-1 font-medium text-error">{productText('production615')}</legend><p className="mb-2 text-[10px] leading-5">{pausedProviderReservationBlocked ? productText('production616') : observedUncheckpointedResponseBlocked ? productText('production617') : productText('production618')}</p>{!observedUncheckpointedResponseBlocked && <label className="mr-4 inline-flex items-center gap-2"><input type="radio" name="unknown-result-disposition" checked={unknownResultDisposition === 'confirmed-not-charged'} onChange={() => setUnknownResultDisposition('confirmed-not-charged')} />{productText('production619')}</label>}<label className="inline-flex items-center gap-2"><input type="radio" name="unknown-result-disposition" checked={unknownResultDisposition === 'charge-reservation-upper-bound'} onChange={() => setUnknownResultDisposition('charge-reservation-upper-bound')} />{pausedProviderReservationBlocked ? productText('production620') : observedUncheckpointedResponseBlocked ? productText('production621') : productText('production622')}</label></fieldset>}
          {!sourceNewWorkBlocked && canRetryBlocker && !recoveryPolicy?.repairNoteAllowed && <p className="mt-3 rounded border border-border bg-bg-base p-3 text-xs text-text-muted" data-testid="product-production-retry-only">{productText('production623')}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {details.production.status === 'brief-ready' && <button disabled={(sourceNewWorkBlocked || progressReadBlocked || busy || productionRunning || authorizationReadiness?.ready !== true) || (!catalogEntry.enterable)} onClick={authorize} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><ShieldCheck className="h-3.5 w-3.5" />{productText('production624')}</button>}
            {details.build && ['authorized', 'building'].includes(details.build.status) && !productionRunning && <button disabled={(sourceNewWorkBlocked || progressReadBlocked || busy || importedProofRecoveryRequired) || (!catalogEntry.enterable)} onClick={build} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white"><PackageCheck className="h-3.5 w-3.5" />{productText('production625')}</button>}
            {sourceDecision?.decision === 'ready-with-private-additions' && <button disabled={(busy || productionRunning) || (!catalogEntry.enterable)} onClick={() => resolveSourceDecision('accept-product-private-expansion')} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><ShieldCheck className="h-3.5 w-3.5" />{productText('production626')}</button>}
            {sourceDecision?.decision === 'blocked' && <button disabled={(busy || productionRunning) || (!catalogEntry.enterable)} onClick={retrySourceReview} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><RefreshCw className="h-3.5 w-3.5" />{productText('production627')}</button>}
            {sourceDecisionBlocker && <button disabled={busy || productionRunning} onClick={() => resolveSourceDecision('cancel')} className="flex items-center gap-2 rounded border border-error/40 px-4 py-2 text-xs text-error disabled:opacity-40"><Square className="h-3.5 w-3.5" />{productText('production628')}</button>}
            {mediaAnchorBlocker && mediaAnchor && <button disabled={(busy || productionRunning || !commercialTextAdventureMediaPlanReady || !visionPreflightPassed || !mediaAnchorConfirmationNote.trim()) || (!catalogEntry.enterable)} onClick={() => resolveMediaAnchorDecision('confirm-character-anchors')} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><ShieldCheck className="h-3.5 w-3.5" />{productText('confirmCharacterAnchorsAndStartImageGeneration629')}</button>}
            {mediaAnchorBlocker && <button disabled={(busy || productionRunning || !mediaAnchorRevisionNote.trim()) || (!catalogEntry.enterable)} onClick={requestMediaAnchorRevision} className="flex items-center gap-2 rounded border border-error/40 px-4 py-2 text-xs text-error disabled:opacity-40"><GitBranch className="h-3.5 w-3.5" />{productText('createVisualRevisionBriefFromFeedback630')}</button>}
            {mediaAnchorBlocker && <button disabled={busy || productionRunning} onClick={() => resolveMediaAnchorDecision('cancel')} className="flex items-center gap-2 rounded border border-border px-4 py-2 text-xs text-text-muted disabled:opacity-40"><Square className="h-3.5 w-3.5" />{productText('rejectAndCancelBuild631')}</button>}
            {communityCandidateRepairAvailable && !activeBriefRepairDraft && <button disabled={(busy || productionRunning) || (!catalogEntry.enterable)} onClick={prepareCommunityCandidateBriefRepair} className="flex items-center gap-2 rounded border border-accent/40 bg-accent/10 px-4 py-2 text-xs text-accent disabled:opacity-40"><FileCheck2 className="h-3.5 w-3.5" />{commercialTextAdventureImageMinimum > 0 ? productText('generateImageRevisionBrief632', { p0: String(commercialTextAdventureImageMinimum) }) : productText('generateCommunityCandidateRevisionBrief633')}</button>}
            {communityCandidateRepairAvailable && activeBriefRepairDraft && <button disabled={(busy || productionRunning) || (!catalogEntry.enterable)} onClick={saveCommunityCandidateBriefRepair} className="flex items-center gap-2 rounded bg-success px-4 py-2 text-xs text-white disabled:opacity-40"><ShieldCheck className="h-3.5 w-3.5" />{productText('saveAsBriefR634')}{(details.brief?.revision ?? 0) + 1}</button>}
            {canRecoverProductionBudget && <button disabled={(busy || productionRunning) || (!catalogEntry.enterable)} onClick={recoverProductionBudget} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white"><RefreshCw className="h-3.5 w-3.5" />{productText('extendBudgetInAChildBuild635')}</button>}
            {canUpgradeExecutionPlan && <button disabled={(busy || productionRunning) || (!catalogEntry.enterable)} onClick={upgradeExecutionPlan} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white"><GitBranch className="h-3.5 w-3.5" />{productText('generateExecutionPlanUpgradeBrief636')}</button>}
            {canRepairVisualContract && <button disabled={(busy || productionRunning) || (!catalogEntry.enterable)} onClick={repairVisualContract} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white"><GitBranch className="h-3.5 w-3.5" />{productText('rebuildMediaPlanningBrief637')}</button>}
            {canRepairRuntimeCopy && <button disabled={(busy || productionRunning) || (!catalogEntry.enterable)} onClick={repairRuntimeCopy} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white"><GitBranch className="h-3.5 w-3.5" />{productText('rebuildPublicCopyRuntimePackage638')}</button>}
            {canRetryBlocker && (canSubmitCreatorDraftWithoutModel || ((!modelBudgetExhausted || originalSourceDraftReady) && !canRecoverProductionBudget && !creatorModelBudgetBlocked)) && !canUpgradeExecutionPlan && !canRepairRuntimeCopy && <button disabled={(sourceNewWorkBlocked || progressReadBlocked || busy || productionRunning || importedProofRecoveryRequired || originalHandoffBusy || originalBooking?.blocked === true || (providerReservationBlocked && !originalSourceDraftReady && !unknownResultDisposition)) || (!catalogEntry.enterable)} onClick={retryBlocker} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><RefreshCw className="h-3.5 w-3.5" />{canSubmitCreatorDraftWithoutModel ? productText('validateRevisionAndContinue639') : recoveryPolicy?.repairNoteAllowed ? productText('continueProductionAfterCorrection640') : productText('retryFailedTask641')}</button>}
            {importedProofRecoveryRequired && <button disabled={busy || productionRunning} onClick={recoverImportedProofs} data-testid="product-production-recover-import-proof" className="flex items-center gap-2 rounded border border-warning/50 bg-warning/10 px-4 py-2 text-xs text-text-main disabled:opacity-40"><ShieldCheck className="h-3.5 w-3.5" />{productText('reverifyImportedProductionProofs256')}</button>}
            {details.build && ['preview-ready', 'release-ready', 'released'].includes(details.build.status) && <button disabled={sourceNewWorkBlocked || progressReadBlocked || busy || productionRunning || importedProofRecoveryRequired} onClick={preview} className="flex items-center gap-2 rounded border border-accent/40 bg-accent/10 px-4 py-2 text-xs text-accent"><Play className="h-3.5 w-3.5" />{details.build.status === 'released' ? productText('playtestThisBuild642') : productText('playtestUnreleasedBuild643')}</button>}
            {details.build?.status === 'release-ready' && !isTextOpenWorldCreator && <button disabled={(sourceNewWorkBlocked || progressReadBlocked || busy || productionRunning || (commercialPerformanceRequired && !commercialQualityPassed)) || (!catalogEntry.enterable)} onClick={publish} className="flex items-center gap-2 rounded bg-success px-4 py-2 text-xs text-white disabled:opacity-40"><Rocket className="h-3.5 w-3.5" />{productText('reverifyAndPublishAtomically644')}</button>}
            {details.production.productType === 'text-adventure' && details.build?.status === 'release-ready' && <button disabled={busy || productionRunning} onClick={exportCommunityPrototype} className="flex items-center gap-2 rounded border border-accent/40 bg-accent/10 px-4 py-2 text-xs text-accent disabled:opacity-40"><Download className="h-3.5 w-3.5" />{productText('exportCommunityPrototypePackage241')}</button>}
            {details.production.productType === 'text-adventure' && details.production.currentProductReleaseId && <button disabled={busy || productionRunning} onClick={exportCommunityGame} className="flex items-center gap-2 rounded border border-success/40 bg-success/10 px-4 py-2 text-xs text-success disabled:opacity-40"><Download className="h-3.5 w-3.5" />{productText('exportOfficialCommunityGamePackage645')}</button>}
            {details.production.status === 'released' && <button disabled={busy} onClick={() => props.onPublished?.(details.production.productType)} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white"><Gamepad2 className="h-3.5 w-3.5" />{productText('enterPlayerMode646')}</button>}
          </div>
        </section>
        {details.production.productType === 'ttrpg' && details.production.currentProductReleaseId && <section className="mt-5 rounded border border-border bg-bg-elevated p-5">
          <h2 className="text-sm font-semibold">{productText('production647')}</h2>
          <p className="mt-2 text-xs text-text-muted">{productText('production648')}</p>
          <button disabled={busy || productionRunning} onClick={exportCommunityGame} className="mt-3 flex items-center gap-2 rounded border border-accent/40 px-4 py-2 text-xs text-accent"><Download className="h-4 w-4" />{productText('exportCommunityGamePackage201')}</button>
        </section>}
        {!sourceNewWorkBlocked && canRecoverCreatorBudget && details.build?.id && <Suspense fallback={null}>
          <TextOpenWorldBudgetRecovery key={`${details.build.id}:${details.production.stateRevision}`}
            scope={props.scope} productionId={details.production.id!} buildId={details.build.id}
            disabled={progressReadBlocked || busy || productionRunning || importedProofRecoveryRequired}
            onAuthorized={() => refresh(details.production.id)} />
        </Suspense>}
        {isTextOpenWorldCreator && details.build && <TextOpenWorldResponsibilityOverview
          scope={props.scope} productionId={selectedProductionId!} buildId={details.build.id!}
          refreshToken={`${details.build.id}:${details.build.stateRevision}:${progress?.controlEpoch ?? 0}:${progress?.tasks.map(task => `${task.taskKey}:${task.status}:${task.attempt}`).join('|') ?? ''}`}
          onInspectTask={taskKey => {
            void inspectTaskEvidence(taskKey)
            document.getElementById('open-world-task-evidence')?.scrollIntoView({ block: 'start' })
          }}
          onInspectArtifact={artifactKey => {
            setResponsibilityArtifactFocus(current => ({ productionId: selectedProductionId!,
              artifactKey, requestId: (current?.requestId ?? 0) + 1 }))
            const browser = document.getElementById('open-world-artifact-browser')
            browser?.scrollIntoView({ block: 'start' })
            browser?.focus({ preventScroll: true })
          }}
        />}
        {progress && progress.tasks.length > 0 && <section id="open-world-task-evidence" aria-live="polite" className="mt-5 rounded border border-border bg-bg-elevated p-5">
          <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{productText('production649')}</h2><code className="text-[9px] text-text-muted">{productText('buildEpoch', { p0: progress.buildNumber, p1: progress.controlEpoch })}</code></div>
          <div className="mt-4 rounded border border-border bg-bg-base p-3" data-testid="product-production-overall-progress"><span className="flex items-center justify-between gap-3 text-[10px]"><strong>{productText('production650')}{overallTaskProgress.percent}%</strong><span className="text-text-muted">{productText('durableTaskCount', { p0: overallTaskProgress.completed, p1: overallTaskProgress.total })}</span></span><progress aria-label={productText('production652')} className="mt-2 w-full" max={100} value={overallTaskProgress.percent}>{overallTaskProgress.percent}%</progress><p className="mt-2 text-[9px] text-text-muted">{overallTaskProgress.active.length > 0 ? productText('production653', { p0: overallTaskProgress.active.join(productText('listSeparator')) }) : progress.terminal ? productText('production654') : productText('production655')}{overallTaskProgress.totalVisual > 0 ? productText('production656', { p0: overallTaskProgress.completedVisual, p1: overallTaskProgress.totalVisual }) : ''}</p></div>
          <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3" data-testid="product-production-lane-progress">{laneProgress.map(lane => {
            const percent = lane.total ? Math.round(lane.completed / lane.total * 100) : 0
            return <article key={lane.lane} className="rounded border border-border bg-bg-base p-3">
              <span className="flex items-center justify-between text-[10px]"><strong>{productProductionLaneLabel(lane.lane, lang)}</strong><em className="not-italic text-text-muted">{lane.completed}/{lane.total}</em></span>
              <progress aria-label={productText('production657', { p0: productProductionLaneLabel(lane.lane, lang) })} className="mt-2 w-full" max={100} value={percent}>{percent}%</progress>
              <p className="mt-1 text-[9px] text-text-muted">{productText('laneActivity', { p0: lane.running, p1: lane.blocked })}</p>
            </article>
          })}</div>
          <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-4" data-testid="product-production-budget-usage">
            <article className="rounded bg-bg-base p-3 text-[10px]"><span className="text-text-muted">{productText('production660')}</span><strong className="mt-1 block">{progress.budget.usage.modelCalls} / {progress.budget.limits.maximumModelCalls}</strong></article>
            <article className="rounded bg-bg-base p-3 text-[10px]"><span className="text-text-muted">{productText('production661')}</span><strong className="mt-1 block">{progress.budget.usage.mediaCalls} / {progress.budget.limits.maximumMediaCalls}</strong></article>
            <article className="rounded bg-bg-base p-3 text-[10px]"><span className="text-text-muted">{productText('production662')}</span><strong className="mt-1 block">{progress.budget.usage.costUsd == null ? productText('production663') : `$${progress.budget.usage.costUsd.toFixed(4)}`} / {progress.budget.limits.maximumCostUsd == null ? productText('production664') : `$${progress.budget.limits.maximumCostUsd.toFixed(2)}`}</strong></article>
            <article className="rounded bg-bg-base p-3 text-[10px]"><span className="text-text-muted">{productText('production665')}</span><strong className="mt-1 block">{formatBytes(progress.budget.usage.storageBytes)} / {formatBytes(progress.budget.limits.maximumStorageBytes)}</strong></article>
          </div>
          <p className="mt-2 text-[10px] text-text-muted">{productText('production666')}</p>
          <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">{progress.tasks.map(task => {
            const presentation = productionTaskPresentation(task.taskKey)
            return <article key={task.taskKey} className="rounded border border-border bg-bg-base p-3"><span className="flex items-center justify-between gap-2"><strong className="text-[10px]">{presentation.label}</strong><em className={`not-italic text-[9px] ${task.status === 'completed' ? 'text-success' : task.status === 'blocked' ? 'text-error' : 'text-accent'}`}>{statusLabel(task.status)}</em></span><p className="mt-1 text-[9px] text-text-muted">{presentation.owner}</p><code className="mt-1 block text-[8px] text-text-muted">{task.taskKey}</code><p className="mt-2 text-[9px] text-text-muted">{productText('taskAttempt', { p0: productProductionLaneLabel(task.lane, lang), p1: task.attempt || '—' })}{task.blocker ? productText('production667', { p0: task.status === 'verification-required' ? getProjectCopy(lang).text('/source_dda329f0097d0e493dd2e0a4') : task.blocker }) : ''}</p>{task.latestDurableBoundary && <p className="mt-1 text-[9px] text-text-muted">{productText('production668')}{task.latestDurableBoundary.eventType} #{task.latestDurableBoundary.sequence}</p>}{task.checkpoint && <p className="mt-1 text-[9px] text-text-muted">{productText('checkpointLabel')}{task.checkpoint.status} · {task.checkpoint.resumeKind}</p>}{task.runId && <button type="button" disabled={busy} onClick={() => inspectTaskEvidence(task.taskKey)} className="mt-2 rounded border border-border px-2 py-1 text-[9px] text-text-muted disabled:opacity-40">{productText('production669')}</button>}{selectedBrief?.ttrpgOpen && task.runId && task.attempt > 0 && supportsProductProductionLocalRequestV1(task.taskKey) && <button type="button" disabled={busy} onClick={() => inspectOriginalLocalRequest(task.taskKey, task.runId!, task.attempt)} className="ml-2 mt-2 rounded border border-border px-2 py-1 text-[9px] text-text-muted disabled:opacity-40">{productText('lookUpOriginalLocalRequest251')}</button>}</article>
          })}</div>
          {taskEvidence && <div className="mt-4 rounded border border-border bg-bg-base p-3" data-testid="product-production-task-evidence"><div className="flex items-center justify-between gap-2"><strong className="text-[10px]">{taskEvidence.taskKey} {productText('production670')}</strong><button type="button" onClick={() => setTaskEvidence(null)} className="text-[9px] text-text-muted">{productText('closeEvidence')}</button></div><pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap text-[9px] leading-5 text-text-muted">{productProductionUiDisplay(taskEvidence.text, lang)}</pre></div>}
        </section>}
        {details?.production.productType === 'text-adventure' && reviewArtifacts.length > 0 && <section className="mt-5 rounded border border-border bg-bg-elevated p-5" data-testid="text-adventure-author-workbench">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-semibold">{productText('production671')}</h2><p className="mt-1 text-[10px] leading-5 text-text-muted">{productText('production672')}</p></div><span className="rounded bg-accent/10 px-2 py-1 text-[9px] text-accent">{productText('reviewArtifactCount', { p0: reviewArtifacts.length, p1: details.build?.buildNumber ?? 0 })}</span></div>
          {canReviseTextContentBuildV1(details.production, details.build) && details.build
            && <TextAdventureContentRevisionPanel key={details.build.buildNumber} buildNumber={details.build.buildNumber}
              artifacts={reviewArtifacts} imageCount={mediaAssets.length} busy={progressReadBlocked || busy || productionRunning}
              onSubmit={revisions => { void run(async () => {
                const result = await reviseTextAdventureContentV1({ scope: props.scope, details, revisions, assets: mediaAssets })
                await refresh(details.production.id)
                setMessage(notice('production674', { p0: result.buildNumber }))
              }, notice('production675')) }} />}
          <div className="mt-4 grid gap-2">{reviewArtifacts.map(artifact => <details key={`${artifact.artifactKey}:${artifact.version}`} className="rounded border border-border bg-bg-base p-3">
            <summary className="cursor-pointer list-none"><span className="flex flex-wrap items-center justify-between gap-2"><strong className="text-xs">{reviewArtifactLabel(artifact.artifactKey)}</strong><span className="text-[9px] text-text-muted"><SfProjectMessage id="/source_786cd28ff5ba93e9fee33d13" params={{p0: (artifact.version), p1: (artifact.status === 'carried-forward' ? productText('production676') : productText('production677')), p2: (formatBytes(artifact.byteSize))}} /></span></span><span className="mt-1 block font-mono text-[9px] text-text-muted">{artifact.artifactKey} · {compactHash(artifact.contentHash)}</span></summary>
            <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded border border-border bg-bg-surface p-3 text-[9px] leading-5 text-text-muted">{JSON.stringify(artifact.payload, null, 2)}</pre>
          </details>)}</div>
          <p className="mt-3 text-[10px] leading-5 text-text-muted">{productText('production678')}</p>
        </section>}
        {details?.production.productType === 'text-adventure' && details.production.status === 'paused'
          && details.build && ['building', 'recovery-required'].includes(details.build.resumeState ?? '') && details.build.releasedProductReleaseId == null
          && <section className="mt-5 rounded border border-border bg-bg-elevated p-5" data-testid="text-adventure-content-revision">
            <h2 className="text-sm font-semibold">{productText('production679')}</h2>
            <p className="mt-2 text-xs text-text-muted">{productText('production680')}</p>
            {!contentRevision && <div className="mt-3 flex flex-wrap gap-2">{(['content.product-module', 'content.story-bible', 'content.cast-bible', 'content.adventure-architecture', 'content.narrative-arc-scenes', 'content.narrative-decision-plan', 'content.ending-route-plan', 'content.main-quest-plan', 'content.adventure-side-quests', 'content.adventure-ambient-events', 'content.scene-script.act-1.part-1', 'content.scene-script.act-1.part-2', 'content.scene-script.act-2.part-1', 'content.scene-script.act-2.part-2', 'content.scene-script.act-3.part-1', 'content.scene-script.act-3.part-2', 'content.dialogue-pass.act-1', 'content.dialogue-pass.act-2', 'content.dialogue-pass.act-3', 'content.quest-script.main.act-1.single', 'content.quest-script.main.act-1.multi', 'content.quest-script.main.act-2.single', 'content.quest-script.main.act-2.multi', 'content.quest-script.main.act-3.single', 'content.quest-script.main.act-3.multi', 'content.quest-script.supplemental'] as const).filter(artifactKey => details.build?.resumeState === 'building' || artifactKey === 'content.product-module'
              || /^content\.dialogue-pass\.act-[123]$/.test(artifactKey)).map(artifactKey =>
              <button key={artifactKey} disabled={busy || productionRunning || !reviewArtifacts.some(row => row.artifactKey === artifactKey)}
                onClick={() => {
                  const original = reviewArtifacts.filter(row => row.artifactKey === artifactKey).sort((a, b) => b.version - a.version)[0]
                  if (original) setContentRevision({ artifactKey, expectedArtifactVersion: original.version,
                    expectedArtifactHash: original.contentHash, authorDraftJson: JSON.stringify(original.payload, null, 2), note: '' })
                }} className="rounded border border-border px-3 py-2 text-xs disabled:opacity-40">{{ 'content.product-module': productText('production681'), 'content.story-bible': productText('production682'), 'content.cast-bible': productText('production683'), 'content.adventure-architecture': productText('production684'), 'content.narrative-arc-scenes': productText('production685'), 'content.narrative-decision-plan': productText('production686'), 'content.ending-route-plan': productText('production687'), 'content.main-quest-plan': productText('production688'), 'content.adventure-side-quests': productText('production689'), 'content.adventure-ambient-events': productText('production690'), 'content.scene-script.act-1.part-1': productText('production691'), 'content.scene-script.act-1.part-2': productText('production692'), 'content.scene-script.act-2.part-1': productText('production693'), 'content.scene-script.act-2.part-2': productText('production694'), 'content.scene-script.act-3.part-1': productText('production695'), 'content.scene-script.act-3.part-2': productText('production696'), 'content.dialogue-pass.act-1': productText('production697'), 'content.dialogue-pass.act-2': productText('production698'), 'content.dialogue-pass.act-3': productText('production699'), 'content.quest-script.main.act-1.single': productText('production700'), 'content.quest-script.main.act-1.multi': productText('production701'), 'content.quest-script.main.act-2.single': productText('production702'), 'content.quest-script.main.act-2.multi': productText('production703'), 'content.quest-script.main.act-3.single': productText('production704'), 'content.quest-script.main.act-3.multi': productText('production705'), 'content.quest-script.supplemental': productText('production706') }[artifactKey]}</button>
            )}</div>}
            {contentRevision && <>
              <label className="mt-3 grid gap-2 text-xs">{productText('production707')}<textarea aria-label={productText('production708')} value={contentRevision.note} maxLength={2000}
                onChange={event => setContentRevision(current => current ? { ...current, note: event.target.value } : null)}
                className="rounded border border-border bg-bg-base p-3" /></label>
              <label className="mt-3 grid gap-2 text-xs">{productText('production709')}<textarea aria-label={productText('production710')} value={contentRevision.authorDraftJson} maxLength={120000}
                onChange={event => setContentRevision(current => current ? { ...current, authorDraftJson: event.target.value } : null)}
                className="min-h-80 rounded border border-border bg-bg-base p-3 font-mono" /></label>
              <button disabled={(busy || productionRunning || !contentRevision.note.trim() || !contentRevision.authorDraftJson.trim()) || (!catalogEntry.enterable)}
                onClick={resumeWithContentRevision} className="mt-3 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40">{productText('saveContentRevisionAndContinue227')}</button>
            </>}
          </section>}
        {details?.production.productType === 'text-open-world' && details.production.status === 'paused'
          && details.build && ['building', 'recovery-required'].includes(details.build.resumeState ?? '')
          && details.build.releasedProductReleaseId == null && details.build.rootTerminalReceiptHash == null
          && <Suspense fallback={<p className="text-xs text-text-muted">{productText('production711')}</p>}><TextOpenWorldPausedTaskRevision
            key={`${details.production.id}:${details.build.controlEpoch}`} scope={props.scope} productionId={details.production.id!}
            controlEpoch={details.build.controlEpoch} busy={busy || productionRunning || importedProofRecoveryRequired}
            onSubmit={resumeWithOpenWorldRevision}
          /></Suspense>}
        {details?.production.productType === 'text-adventure' && mediaAssets.length > 0 && <section className="mt-5 rounded border border-border bg-bg-elevated p-5" data-testid="text-adventure-media-authoring">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-semibold">{productText('production712')}</h2><p className="mt-1 max-w-3xl text-[10px] leading-5 text-text-muted">{productText('production713')}</p></div><span className="rounded bg-accent/10 px-2 py-1 text-[9px] text-accent">{productText('frozenImageCount', { p0: mediaAssets.length })}</span></div>
          {commercialHumanVisualRequired && <div className="mt-4 grid gap-2 text-[10px] md:grid-cols-3" data-testid="text-adventure-visual-review-layers">
            <div className={`rounded border p-3 ${mediaAuditPassed ? 'border-success/30 bg-success/5 text-success' : 'border-error/30 bg-error/5 text-error'}`}><strong>{productText('production715')}</strong><span className="mt-1 block">{mediaAuditPassed ? productText('production716') : productText('production717')}</span></div>
            <div className={`rounded border p-3 ${visualReviewStatus === 'passed' ? 'border-success/30 bg-success/5 text-success' : 'border-error/30 bg-error/5 text-error'}`}><strong>{productText('production718')}</strong><span className="mt-1 block">{visualReviewStatus === 'passed' ? productText('production719') : visualReviewStatus ? statusLabel(visualReviewStatus) : productText('production717')}</span></div>
            <div className={`rounded border p-3 ${commercialHumanVisualPassed ? 'border-success/30 bg-success/5 text-success' : 'border-accent/30 bg-accent/5 text-accent'}`}><strong>{productText('production720')}</strong><span className="mt-1 block">{commercialHumanVisualPassed ? productText('production721') : productText('production722')}</span></div>
          </div>}
          {visualRepairTargets.length > 0 && visualReviewStatus !== 'passed' && <div className="mt-4 rounded border border-error/30 bg-error/5 p-4 text-[10px]" data-testid="text-adventure-visual-repair">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><strong className="text-xs text-error">{productText('visualRejectedCount', { p0: visualRepairTargets.length })}</strong><p className="mt-1 max-w-3xl leading-5 text-text-muted">{productText('production724')}</p></div><button type="button" disabled={(busy || productionRunning || visualRepairAssets.length !== visualRepairTargets.length) || (!catalogEntry.enterable)} onClick={regenerateVisualReviewFailures} className="flex items-center gap-2 rounded border border-error/40 bg-error/10 px-4 py-2 text-xs text-error disabled:opacity-40"><RefreshCw className="h-3.5 w-3.5" />{productText('production725')}</button></div>
            <ul className="mt-3 grid gap-2 md:grid-cols-2">{visualRepairTargets.map(target => <li key={target.artifactKey} className="rounded border border-border bg-bg-base p-3"><span className="flex items-center justify-between gap-2"><strong>{target.artifactKey}</strong><em className="not-italic text-error">{productProductionVisualLabel(target.verdict, lang)}</em></span>{target.issues.length > 0 ? <ul className="mt-2 grid gap-1 text-text-muted">{target.issues.map((issue, index) => <li key={`${target.artifactKey}:${index}`}><strong className={issue.severity === 'blocking' ? 'text-error' : 'text-accent'}>{issue.severity === 'blocking' ? productText('blockingIssue') : productText('production726')}{productText('labelSeparator')}</strong>{issue.detail}<span className="block pl-8">{productText('production727')}{issue.recommendation}</span></li>)}</ul> : <p className="mt-2 text-text-muted">{productText('production728')}</p>}</li>)}</ul>
          </div>}
          <div className="mt-4 grid gap-3 rounded border border-border bg-bg-base p-3 text-[10px] md:grid-cols-2">
            <label className="grid gap-1"><span>{productText('authorImageLicense729')}</span><input value={mediaLicense} onInput={event => setMediaLicense(event.currentTarget.value)} maxLength={500} className="rounded border border-border bg-bg-surface px-3 py-2" /></label>
            <label className="grid gap-1"><span>{productText('rightsDeclaration730')}</span><input value={mediaDeclaration} onInput={event => setMediaDeclaration(event.currentTarget.value)} maxLength={4000} className="rounded border border-border bg-bg-surface px-3 py-2" /></label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={mediaCommercialUse} onChange={event => setMediaCommercialUse(event.target.checked)} />{productText('iConfirmCommercialUseIsPermitted731')}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={mediaRedistribution} onChange={event => setMediaRedistribution(event.target.checked)} />{productText('iConfirmRedistributionWithExportedPackagesAnd732')}</label>
          </div>
          {authorRejectedAssetKeys.size > 0 && <button type="button" disabled={(busy || productionRunning || !humanVisualReviewReady || details.production.status !== 'preview-ready') || (!catalogEntry.enterable)} onClick={regenerateAuthorRejectedImages} className="mt-3 rounded border border-error/40 bg-error/10 px-4 py-2 text-xs text-error disabled:opacity-40">{productText('authorRegenerateCount', { p0: authorRejectedAssetKeys.size })}</button>}
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{mediaAssets.map(asset => <article key={`${asset.artifactKey}:${asset.version}`} className="overflow-hidden rounded border border-border bg-bg-base">
            <TextAdventureMediaThumbnail scope={props.scope} asset={asset} />
            <div className="p-3 text-[10px]"><span className="flex items-center justify-between gap-2"><strong className="text-xs">{String(asset.metadata.name ?? asset.artifactKey)}</strong><em className={`not-italic ${asset.locked ? 'text-accent' : 'text-text-muted'}`}>{asset.locked ? productText('production735') : productText('production736')}</em></span><p className="mt-1 text-text-muted">{asset.assetKey} · {asset.artifactKey} · {asset.mimeType} · {formatBytes(asset.byteSize)}</p><p className="mt-1 text-text-muted">{String(asset.metadata.source ?? 'unknown')} · {String(asset.metadata.license ?? asset.rights.license ?? productText('production737'))}</p><code className="mt-1 block text-[9px]" title={asset.contentHash}>{compactHash(asset.contentHash)}</code>
              <TextAdventureMediaEvidence asset={asset} requirement={mediaRequirementByKey.get(asset.artifactKey)}
                visualReview={mediaVisualReviewByKey.get(asset.artifactKey)} />
              <div className="mt-3 flex flex-wrap gap-2"><label className={`flex cursor-pointer items-center gap-1 rounded border border-accent/40 px-2 py-1 text-accent ${(busy || productionRunning || !canUploadMediaReplacement) ? 'pointer-events-none opacity-40' : ''}`}><Upload className="h-3 w-3" />{productText('production738')}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy || productionRunning || !canUploadMediaReplacement} onChange={event => { const file = event.target.files?.[0]; event.currentTarget.value = ''; if (file) void reviseMediaAsset(asset, 'upload-replacement', file) }} /></label>{asset.locked ? <button disabled={(busy || productionRunning || details.production.status !== 'preview-ready') || (!catalogEntry.enterable)} onClick={() => reviseMediaAsset(asset, 'unlock')} className="flex items-center gap-1 rounded border border-border px-2 py-1 disabled:opacity-40"><Unlock className="h-3 w-3" />{productText('production739')}</button> : <><button disabled={(busy || productionRunning || details.production.status !== 'preview-ready') || (!catalogEntry.enterable)} onClick={() => reviseMediaAsset(asset, 'lock')} className="flex items-center gap-1 rounded border border-border px-2 py-1 disabled:opacity-40"><Lock className="h-3 w-3" />{productText('production740')}</button><button disabled={(busy || productionRunning || details.production.status !== 'preview-ready' || !authorRejectedAssetKeys.has(asset.artifactKey)) || (!catalogEntry.enterable)} title={authorRejectedAssetKeys.has(asset.artifactKey) ? productText('production741') : productText('production742')} onClick={() => reviseMediaAsset(asset, 'regenerate')} className="flex items-center gap-1 rounded border border-border px-2 py-1 disabled:opacity-40"><RefreshCw className="h-3 w-3" />{productText('production743')}</button></>}</div>
              {commercialHumanVisualRequired && <fieldset disabled={!humanVisualReviewReady} className="mt-3 rounded border border-border bg-bg-surface p-3 disabled:opacity-50" data-testid={`text-adventure-human-visual-${asset.artifactKey}`}><legend className="px-1 font-semibold">{productText('production744')}</legend><div className="flex gap-2"><button type="button" aria-pressed={humanVisualDecisions[asset.artifactKey] === 'approved'} onClick={() => setHumanVisualDecisions(current => ({ ...current, [asset.artifactKey]: 'approved' }))} className={`rounded border px-3 py-1 ${humanVisualDecisions[asset.artifactKey] === 'approved' ? 'border-success bg-success/10 text-success' : 'border-border'}`}>{productText('production745')}</button><button type="button" aria-pressed={humanVisualDecisions[asset.artifactKey] === 'rejected'} onClick={() => setHumanVisualDecisions(current => ({ ...current, [asset.artifactKey]: 'rejected' }))} className={`rounded border px-3 py-1 ${humanVisualDecisions[asset.artifactKey] === 'rejected' ? 'border-error bg-error/10 text-error' : 'border-border'}`}>{productText('production746')}</button></div><label className="mt-2 grid gap-1"><span>{productText('production747')}{humanVisualDecisions[asset.artifactKey] === 'rejected' ? productText('production748') : productText('production749')}</span><textarea value={humanVisualNotes[asset.artifactKey] ?? ''} onChange={event => setHumanVisualNotes(current => ({ ...current, [asset.artifactKey]: event.target.value }))} maxLength={2000} rows={2} placeholder={productText('production750')} className="rounded border border-border bg-bg-base p-2" /></label></fieldset>}
            </div>
          </article>)}</div>
          {commercialHumanVisualRequired && <div className="mt-4 rounded border border-border bg-bg-base p-4 text-[10px]" data-testid="text-adventure-human-visual-review"><strong className="block">{productText('production751')}</strong><p className="mt-1 leading-5 text-text-muted">{productText('production752')}</p>{!humanVisualReviewReady && <p className="mt-2 text-accent">{productText('production753')}</p>}{humanVisualGateError && <p className="mt-2 text-error">{productText('production754')}{humanVisualGateError}</p>}{humanVisualGate && <p className={`mt-2 ${humanVisualGate.evidence.passed ? 'text-success' : 'text-error'}`}>{productText('production755')}{humanVisualGate.evidence.passed ? productText('production756') : productText('production757', { p0: humanVisualGate.evidence.assets.filter(asset => asset.decision === 'rejected').length })} · {compactHash(humanVisualGate.gateReceipt.receiptHash)}</p>}<button disabled={(busy || productionRunning || !humanVisualReviewReady || visualReviewStatus !== 'passed' || !mediaAuditPassed || !humanVisualDecisionsComplete) || (!catalogEntry.enterable)} onClick={confirmHumanVisualReview} className="mt-3 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40">{productText('production758')}</button></div>}
        </section>}
        {canEvolve && <section className="mt-5 rounded border border-border bg-bg-elevated p-5"><div className="flex items-center gap-2"><GitBranch className="h-4 w-4 text-accent" /><h2 className="text-sm font-semibold">{productText('production759')}</h2></div><p className="mt-2 text-[10px] leading-5 text-text-muted">{productText('production760')}</p><textarea value={evolutionGoal} onChange={event => setEvolutionGoal(event.target.value)} maxLength={2000} rows={4} placeholder={productText('production761')} className="mt-4 w-full rounded border border-border bg-bg-base p-3 text-xs text-text-primary" /><fieldset className="mt-3 flex flex-wrap gap-3 text-[10px] text-text-muted"><legend className="mb-2">{productText('production762')}</legend>{([['content', productText('production763')], ['product', productText('production764')], ['visual', productText('production765')], ['audio', productText('production766')], ['runtime', productText('production767')]] as const).map(([lane, label]) => <label key={lane} className="flex items-center gap-1.5"><input type="checkbox" checked={evolutionLanes.includes(lane)} onChange={event => setEvolutionLanes(current => event.target.checked ? [...new Set([...current, lane])] : current.filter(item => item !== lane))} />{label}</label>)}</fieldset><button disabled={(busy || productionRunning || !evolutionGoal.trim() || evolutionLanes.length === 0) || (!catalogEntry.enterable)} onClick={evolve} className="mt-3 flex items-center gap-2 rounded border border-accent/40 bg-accent/10 px-4 py-2 text-xs text-accent disabled:opacity-40"><GitBranch className="h-3.5 w-3.5" />{productText('production768')}</button></section>}
        {isTextOpenWorldCreator && details.build && <fieldset id="open-world-artifact-browser" tabIndex={-1} disabled={progressReadBlocked} className="min-w-0 border-0 p-0"><TextOpenWorldCreatorArtifactBrowser
          scope={props.scope}
          productionId={selectedProductionId!}
          readOnly={sourceNewWorkBlocked}
          focusArtifact={responsibilityArtifactFocus?.productionId === selectedProductionId ? responsibilityArtifactFocus : null}
          refreshToken={`${details.build.id}:${details.build.stateRevision}:${progress?.controlEpoch ?? 0}:${progress?.tasks.map(task => `${task.taskKey}:${task.status}:${task.attempt}`).join('|') ?? ''}`}
          onRepairBuildCreated={() => refresh(details.production.id)}
        /></fieldset>}
        {!sourceNewWorkBlocked && isTextOpenWorldCreator && details.build
          && details.production.status === 'preview-ready'
          && ['preview-ready', 'release-ready'].includes(details.build.status)
          && <><TextOpenWorldCreatorMediaStudio
            scope={props.scope}
            productionId={selectedProductionId!}
            buildId={details.build.id!}
            disabled={progressReadBlocked || busy || productionRunning}
            onChanged={() => refresh(details.production.id)}
          /><TextOpenWorldVisualReview scope={props.scope} productionId={selectedProductionId!}
            buildId={details.build.id!} disabled={progressReadBlocked || busy || productionRunning}
            onChanged={() => refresh(details.production.id)} /></>}
        {!sourceNewWorkBlocked && isTextOpenWorldCreator && details.build
          && ((details.production.status === 'preview-ready'
            && ['preview-ready', 'release-ready'].includes(details.build.status))
            || (details.production.status === 'released' && details.build.status === 'released'))
          && <TextOpenWorldCreatorQualityStudio
            scope={props.scope}
            productionId={selectedProductionId!}
            buildId={details.build.id!}
            refreshToken={`${details.build.id}:${details.build.stateRevision}:${details.production.stateRevision}`}
            disabled={progressReadBlocked || busy || productionRunning}
            onPreview={() => void preview()}
            onChanged={() => refresh(details.production.id)}
          />}
        {!sourceNewWorkBlocked && isTextOpenWorldCreator && details.build
          && details.production.status === 'preview-ready'
          && details.build.status === 'release-ready'
          && <TextOpenWorldCreatorReleaseStudio
            scope={props.scope}
            productionId={selectedProductionId!}
            buildId={details.build.id!}
            refreshToken={`${details.build.id}:${details.build.stateRevision}:${details.production.stateRevision}`}
            disabled={progressReadBlocked || busy || productionRunning}
            onPublished={async receipt => {
              await refresh(details.production.id)
              setMessage(notice('productreleaseVPublishedAtomicallyPlayersReadThe237', { p0: receipt.releaseVersion }))
              props.onPublished?.('text-open-world')
            }}
          />}
        {compatibility && <section className="mt-5 rounded border border-border bg-bg-elevated p-5" data-testid="product-production-compatibility"><div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{productText('production769')}</h2><strong className={`text-[10px] ${compatibility.level === 'compatible' ? 'text-success' : compatibility.level === 'breaking' ? 'text-error' : 'text-accent'}`}>{compatibility.level === 'compatible' ? productText('production770') : compatibility.level === 'breaking' ? productText('production771') : productText('production772')}</strong></div><p className="mt-2 text-[10px] leading-5 text-text-muted">{compatibility.fromBuildNumber == null ? productText('production773') : `Build #${compatibility.fromBuildNumber} → #${compatibility.toBuildNumber} · ${compatibility.migrationPolicy}`}</p><ul className="mt-3 grid gap-1 text-[10px] text-text-muted">{compatibility.reasons.map(reason => <li key={reason}>· {reason}</li>)}</ul>{compatibility.level === 'breaking' && <p className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-[10px] text-error">{productText('production774')}</p>}</section>}
        <section className="mt-5 rounded border border-border bg-bg-elevated p-5" data-testid="product-production-version-history">
          <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{productText('production775')}</h2><span className="text-[9px] text-text-muted">{productText('production776')}</span></div>
          <div className="mt-4 grid gap-2 lg:grid-cols-2">
            <div><h3 className="text-[10px] font-semibold">{productText('lineageHeading')}</h3><div className="mt-2 grid gap-2">{details.buildHistory.map(buildRow => <article key={buildRow.id} className="rounded bg-bg-base p-3 text-[10px]"><span className="flex items-center justify-between"><strong><SfProjectMessage id="/source_6af06334a966e1e6e415cf55" params={{p0: (buildRow.buildNumber)}} /></strong><em className="not-italic text-accent">{statusLabel(buildRow.status)}</em></span><p className="mt-1 text-text-muted">{productText('briefRevision', { p0: buildRow.briefRevision })} {productText('parentLabel')} {buildRow.parentBuildNumber == null ? '—' : `#${buildRow.parentBuildNumber}`} · {productText('releaseHeading')} {buildRow.releasedProductReleaseId == null ? '—' : `#${buildRow.releasedProductReleaseId}`}</p><code className="mt-1 block" title={buildRow.packageHash}>{compactHash(buildRow.packageHash)}</code></article>)}</div></div>
            <div><h3 className="text-[10px] font-semibold">{productText('production777')}</h3><div className="mt-2 grid gap-2">{details.recentCommands.map(command => <article key={command.id} className="rounded bg-bg-base p-3 text-[10px]"><span className="flex items-center justify-between"><strong title={command.type}>{productProductionCommandLabel(command.type, lang)}</strong><em className={`not-italic ${command.status === 'succeeded' ? 'text-success' : command.status === 'claimed' ? 'text-accent' : 'text-error'}`}>{productText(command.status === 'claimed' ? 'commandPending' : command.status === 'succeeded' ? 'commandSucceeded' : 'commandFailed')}</em></span><code className="mt-1 block text-text-muted" title={command.commandId}>{command.commandId}</code>{command.errorCode && <p className="mt-1 text-error">{command.errorCode}</p>}</article>)}{details.recentCommands.length === 0 && <p className="rounded border border-dashed border-border p-3 text-[10px] text-text-muted">{productText('production778')}</p>}</div></div>
          </div>
        </section>
        {details.build && <section className="mt-5 rounded border border-border bg-bg-elevated p-5"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold">{productText('production779')}</h2><span className="flex items-center gap-1 text-[9px] text-success"><ShieldCheck className="h-3.5 w-3.5" />{productText('canonicalJson')}</span></div><p className="mt-3 text-[9px] leading-5 text-text-muted">{productText('browserPolicy', { p0: PRODUCT_BROWSER_PERFORMANCE_POLICY_V1.maximumCachedSceneP95Ms, p1: PRODUCT_BROWSER_PERFORMANCE_POLICY_V1.maximumChoiceInputP95Ms, p2: Math.round(PRODUCT_BROWSER_PERFORMANCE_POLICY_V1.maximumDesktopHeapBytes / 1024 / 1024), p3: Math.round(PRODUCT_BROWSER_PERFORMANCE_POLICY_V1.maximumLongRunGrowthRatio * 100) })}</p>{performanceGateError ? <p className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-[10px] text-error">{productText('production785')}{performanceGateError}</p> : performanceGate ? <div className={`mt-3 rounded border p-3 text-[10px] ${performanceGate.gateReceipt.status === 'passed' ? 'border-success/30 bg-success/5 text-success' : 'border-error/30 bg-error/5 text-error'}`} data-testid="product-production-performance-receipt"><strong>{performanceGate.gateReceipt.status === 'passed' ? productText('production786') : productText('production787')}</strong><p className="mt-1">{productText('browserMetrics', { p0: performanceGate.evidence.receipt.metrics.cachedSceneP95Ms?.toFixed(1) ?? '—', p1: performanceGate.evidence.receipt.metrics.choiceInputP95Ms?.toFixed(1) ?? '—', p2: performanceGate.evidence.receipt.metrics.peakUsedHeapBytes == null ? '—' : `${(performanceGate.evidence.receipt.metrics.peakUsedHeapBytes / 1024 / 1024).toFixed(1)}MiB`, p3: (performanceGate.evidence.receipt.metrics.longRunDurationMs / 60_000).toFixed(1) })}</p>{performanceGate.evidence.receipt.failures.length > 0 && <p className="mt-1">{productText('production792')}{performanceGate.evidence.receipt.failures.join(productText('listSeparator'))}</p>}<code className="mt-1 block">{compactHash(performanceGate.gateReceipt.receiptHash)}</code></div> : <p className="mt-3 rounded border border-border bg-bg-base p-3 text-[10px] text-text-muted">{productText('production793')}</p>}<div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">{buildHashRows.map(([label, hash]) => <div key={label} className="flex items-center justify-between rounded bg-bg-base p-3 text-[10px]"><span className="text-text-muted">{label}</span><code title={hash}>{compactHash(hash)}</code></div>)}</div>{details.build.rootTerminalReceiptHash && <p className="mt-4 text-[10px] text-text-muted">{productText('production794')}<code>{compactHash(details.build.rootTerminalReceiptHash)}</code></p>}</section>}
        {commercialPerformanceRequired && details.build && <section className="mt-5 rounded border border-border bg-bg-elevated p-5"><h2 className="text-sm font-semibold">{productText('production795')}</h2><p className="mt-2 text-[10px] leading-5 text-text-muted">{productText('production796')}</p>{playthroughGateError ? <p className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-[10px] text-error">{productText('production797')}{playthroughGateError}</p> : playthroughGate ? <div className="mt-3 rounded border border-success/30 bg-success/5 p-3 text-[10px] text-success" data-testid="product-production-playthrough-receipt"><strong className="block">{productText('production798')}</strong><span className="mt-1 block">{productText('mainRouteSummary', { p0: playthroughGate.evidence.endingKey, p1: playthroughGate.evidence.choiceCount, p2: compactHash(playthroughGate.evidence.eventStreamHash) })}</span><code className="mt-1 block">{compactHash(playthroughGate.gateReceipt.receiptHash)}</code></div> : <p className="mt-3 rounded border border-border bg-bg-base p-3 text-[10px] text-text-muted">{completedPlaythroughs.length > 0 ? productText('production801', { p0: completedPlaythroughs.length }) : productText('production802')}</p>}</section>}
        {commercialHumanPlaytestRequired && details.build && <section className="mt-5 rounded border border-border bg-bg-elevated p-5" data-testid="text-adventure-human-playtest-review">
          <h2 className="text-sm font-semibold">{productText('production803')}</h2>
          <p className="mt-2 text-[10px] leading-5 text-text-muted">{productText('production804')}</p>
          {humanPlaytestGateError && <p className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-[10px] text-error">{productText('production805')}{humanPlaytestGateError}</p>}
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {([[productText('author162'), humanPlaytestAuthor], [productText('production806'), humanPlaytestIndependent]] as const).map(([label, session]) => <article key={label} className={`rounded border p-3 text-[10px] ${session?.passed ? 'border-success/30 bg-success/5 text-success' : session ? 'border-error/30 bg-error/5 text-error' : 'border-border bg-bg-base text-text-muted'}`}><strong>{label}</strong><span className="mt-1 block">{session ? productText('production807', { p0: Math.round(session.elapsedMs / 60_000), p1: session.choiceCount, p2: session.meaningfulActionCount, p3: session.actionCount, p4: session.dialogueActionCount, p5: session.passed ? productText('production808') : productText('production809') }) : productText('production810')}</span>{session && <code className="mt-1 block">{compactHash(session.sessionEvidenceHash)}</code>}</article>)}
          </div>
          {humanPlaytestGate && <p className={`mt-3 rounded border p-3 text-[10px] ${humanPlaytestGate.evidence.passed ? 'border-success/30 bg-success/5 text-success' : 'border-accent/30 bg-accent/5 text-accent'}`}>{productText('production811')}{humanPlaytestGate.evidence.passed ? productText('production812') : humanPlaytestGate.gateReceipt.status === 'failed' ? productText('production813') : productText('production814')} {productText('receiptLabel')} {compactHash(humanPlaytestGate.gateReceipt.receiptHash)}</p>}
          <div className="mt-4 grid gap-3 text-[10px] md:grid-cols-2">
            <label className="grid gap-1"><span>{productText('production815')}</span><select value={humanPlaytestSessionId ?? ''} onChange={event => setHumanPlaytestSessionId(event.target.value ? Number(event.target.value) : null)} className="rounded border border-border bg-bg-base p-2"><option value="">{productText('production816')}</option>{completedPlaythroughs.map(item => <option key={item.sessionId} value={item.sessionId}>{productText('playtestOption', { p0: item.sessionId, p1: Math.round(item.elapsedMs / 60_000), p2: item.choiceCount, p3: item.meaningfulActionCount, p4: item.actionCount, p5: item.endingKey })}</option>)}</select></label>
            <label className="grid gap-1"><span>{productText('production821')}</span><select value={humanPlaytestRole} onChange={event => { const role = event.target.value as 'author' | 'independent-player'; setHumanPlaytestRole(role); setHumanPlaytestParticipantLabel(role === 'author' ? null : ''); setHumanPlaytestIndependenceConfirmed(false) }} className="rounded border border-border bg-bg-base p-2"><option value="author">{productText('author162')}</option><option value="independent-player">{productText('production822')}</option></select></label>
          </div>
          <label className="mt-3 grid gap-1 text-[10px]"><span>{productText('production823')}</span><input value={humanPlaytestParticipantLabel} onInput={event => setHumanPlaytestParticipantLabel(event.currentTarget.value)} maxLength={200} className="rounded border border-border bg-bg-base p-2" /></label>
          {humanPlaytestRole === 'independent-player' && <label className="mt-3 flex items-start gap-2 rounded border border-border bg-bg-base p-3 text-[10px]"><input type="checkbox" checked={humanPlaytestIndependenceConfirmed} onChange={event => setHumanPlaytestIndependenceConfirmed(event.target.checked)} /><span>{productText('production824')}</span></label>}
          {selectedHumanPlaytest && <p className="mt-3 rounded border border-border bg-bg-base p-3 text-[10px] text-text-muted">{productText('measuredPlaytest', { p0: Math.round(selectedHumanPlaytest.elapsedMs / 60_000), p1: Math.round(selectedBrief!.scale.targetPlayMinutes * 0.75), p2: Math.round(selectedBrief!.scale.targetPlayMinutes * 1.25), p3: selectedHumanPlaytest.choiceCount, p4: Math.max(2, Math.ceil(selectedBrief!.scale.targetPlayMinutes / 6)), p5: selectedHumanPlaytest.meaningfulActionCount, p6: Math.max(6, Math.ceil(selectedBrief!.scale.targetPlayMinutes / 4)), p7: selectedHumanPlaytest.actionCount, p8: selectedHumanPlaytest.dialogueActionCount })}</p>}
          {selectedHumanPlaytestClaimedByOtherRole && <p className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-[10px] text-error">{productText('production830')}</p>}
          <fieldset className="mt-4"><legend className="font-semibold">{productText('production831')}</legend><div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{([['comprehension', productText('production832')], ['pacing', productText('production833')], ['agency', productText('production834')], ['emotionalImpact', productText('production835')]] as const).map(([key, label]) => <label key={key} className="grid gap-1"><span>{label}</span><select aria-label={label} value={humanPlaytestRatings[key]} onChange={event => setHumanPlaytestRatings(current => ({ ...current, [key]: Number(event.target.value) }))} className="rounded border border-border bg-bg-base p-2"><option value={0}>{productText('production816')}</option>{[1, 2, 3, 4, 5].map(score => <option key={score} value={score}>{productText('ratingScore', { p0: score })}</option>)}</select></label>)}</div></fieldset>
          <div className="mt-4 grid gap-3 md:grid-cols-2">{([['comprehensionObstacles', productText('production837')], ['boringMoments', productText('production838')], ['errors', productText('production839')], ['choiceExperience', productText('production840')], ['endingFeedback', productText('production841')]] as const).map(([key, label]) => <label key={key} className="grid gap-1 text-[10px]"><span>{label}{productText('production842')}</span><textarea value={humanPlaytestFeedback[key]} onChange={event => setHumanPlaytestFeedback(current => ({ ...current, [key]: event.target.value }))} rows={2} maxLength={2000} className="rounded border border-border bg-bg-base p-2" /></label>)}</div>
          <label className="mt-3 grid gap-1 text-[10px]"><span>{productText('production843')}</span><textarea value={humanPlaytestBlockingIssues} onChange={event => setHumanPlaytestBlockingIssues(event.target.value)} rows={2} maxLength={4000} className="rounded border border-border bg-bg-base p-2" /></label>
          <label className="mt-3 grid gap-1 text-[10px]"><span>{productText('production844')}</span><textarea value={humanPlaytestNote} onChange={event => setHumanPlaytestNote(event.target.value)} rows={2} maxLength={4000} className="rounded border border-border bg-bg-base p-2" /></label>
          <button disabled={(busy || productionRunning || !selectedHumanPlaytest || !humanPlaytestFormComplete || selectedHumanPlaytestClaimedByOtherRole) || (!catalogEntry.enterable)} onClick={recordHumanPlaytest} className="mt-4 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40">{productText('production845')}</button>
        </section>}
        {commercialPerformanceRequired && details.build?.status === 'preview-ready' && !commercialPerformancePassed && <section className="mt-5 rounded border border-error/30 bg-error/5 p-4 text-[10px] text-error" data-testid="product-production-performance-blocker">
          <strong className="block">{productText('production846')}</strong>
          <span className="mt-1 block">{performanceGateError || (performanceGate ? productText('production847', { p0: performanceGate.evidence.receipt.failures.join(productText('listSeparator')) || 'unknown' }) : productText('production793'))}</span>
          <p className="mt-2 leading-5 text-text-muted">{productText('production848')}</p>
          <div ref={performanceLabHost} className={`mt-3 ${performanceLabRunning ? 'block' : 'hidden'}`} data-testid="product-production-performance-lab-surface" />
          {performanceLabProgress && <div className="mt-3 rounded border border-border bg-bg-base p-3 text-text-muted" data-testid="product-production-performance-lab-progress">
            <span className="flex items-center justify-between gap-2"><strong>{performanceLabProgress.phase === 'preparing' ? productText('production849') : performanceLabProgress.phase === 'warmup' ? productText('production850') : performanceLabProgress.phase === 'recording' ? productText('production851') : productText('production852')}</strong><code>{formatDurationMs(performanceLabProgress.elapsedMs)} / {formatDurationMs(performanceLabProgress.durationMs)}</code></span>
            <progress aria-label={productText('production853')} className="mt-2 w-full" max={performanceLabProgress.durationMs} value={Math.min(performanceLabProgress.elapsedMs, performanceLabProgress.durationMs)} />
            <span className="mt-2 block">{productText('performanceSamples', { p0: performanceLabProgress.sceneSamples, p1: performanceLabProgress.inputSamples, p2: performanceLabProgress.memorySamples, p3: performanceLabProgress.latestSceneLatencyMs?.toFixed(1) ?? '—', p4: performanceLabProgress.latestInputLatencyMs?.toFixed(1) ?? '—', p5: performanceLabProgress.latestHeapBytes == null ? '—' : `${(performanceLabProgress.latestHeapBytes / 1024 / 1024).toFixed(1)}MiB` })}</span>
          </div>}
          <div className="mt-3 flex flex-wrap gap-2">{performanceLabRunning
            ? <button onClick={stopBrowserPerformanceLab} className="rounded border border-error/40 bg-bg-base px-4 py-2 text-xs text-error">{productText('production857')}</button>
            : <button disabled={(busy || productionRunning) || (!catalogEntry.enterable)} onClick={() => void startBrowserPerformanceLab()} className="rounded bg-error px-4 py-2 text-xs text-white disabled:opacity-40">{productText('production858')}</button>}</div>
        </section>}
        {commercialPerformanceRequired && details.build?.status === 'preview-ready' && !commercialPlaythroughPassed && <section className="mt-5 rounded border border-error/30 bg-error/5 p-4 text-[10px] text-error" data-testid="product-production-playthrough-blocker"><strong className="block">{productText('production859')}</strong><span className="mt-1 block">{playthroughGateError || (completedPlaythroughs.length > 0 ? productText('production860', { p0: completedPlaythroughs[0].endingKey, p1: Math.round(completedPlaythroughs[0].elapsedMs / 60_000), p2: completedPlaythroughs[0].choiceCount, p3: completedPlaythroughs[0].actionCount, p4: completedPlaythroughs[0].dialogueActionCount, p5: commercialHumanPlaytestRequired ? productText('production861') : productText('production862') }) : productText('production863'))}</span>{completedPlaythroughs.length > 0 && !playthroughGateError && !commercialHumanPlaytestRequired && <button disabled={(busy || productionRunning) || (!catalogEntry.enterable)} onClick={confirmMainRoutePlaythrough} className="mt-3 rounded bg-error px-4 py-2 text-xs text-white disabled:opacity-40">{productText('production864')}</button>}</section>}
        {commercialHumanPlaytestRequired && details.build?.status === 'preview-ready' && !commercialHumanPlaytestPassed && <section className="mt-5 rounded border border-error/30 bg-error/5 p-4 text-[10px] text-error" data-testid="text-adventure-human-playtest-blocker"><strong className="block">{productText('production865')}</strong><span className="mt-1 block">{humanPlaytestGateError || (humanPlaytestGate?.gateReceipt.status === 'failed' ? productText('production866') : productText('production867', { p0: humanPlaytestAuthor?.passed ? productText('production716') : productText('production717'), p1: humanPlaytestIndependent?.passed ? productText('production716') : productText('production717') }))}</span></section>}
        {commercialHumanVisualRequired && details.build?.status === 'preview-ready' && !commercialHumanVisualPassed && <section className="mt-5 rounded border border-error/30 bg-error/5 p-4 text-[10px] text-error" data-testid="text-adventure-human-visual-blocker"><strong className="block">{productText('production868')}</strong><span className="mt-1 block">{humanVisualGateError || (humanVisualGate ? productText('production869', { p0: humanVisualGate.evidence.assets.filter(asset => asset.decision === 'rejected').length }) : productText('production870'))}</span></section>}
        {commercialMediaRuntimeRequired && details.build && <section className="mt-5 rounded border border-border bg-bg-elevated p-5" data-testid="product-production-media-runtime-receipt"><h2 className="text-sm font-semibold">{productText('production871')}</h2><p className="mt-2 text-[10px] leading-5 text-text-muted">{productText('production872')}</p>{mediaRuntimeGateError ? <p className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-[10px] text-error">{productText('production873')}{mediaRuntimeGateError}</p> : mediaRuntimeGate ? <div className={`mt-3 rounded border p-3 text-[10px] ${mediaRuntimeGate.evidence.passed ? 'border-success/30 bg-success/5 text-success' : 'border-error/30 bg-error/5 text-error'}`}><strong className="block">{mediaRuntimeGate.evidence.passed ? productText('production874') : productText('production875')}</strong><span className="mt-1 block">{productText('production808')}{mediaRuntimeGate.evidence.assets.filter(asset => asset.status === 'decoded' && asset.policyFailures.length === 0).length}/{mediaRuntimeGate.evidence.assets.length} {productText('receiptLabel')} {compactHash(mediaRuntimeGate.gateReceipt.receiptHash)}</span>{!mediaRuntimeGate.evidence.passed && <span className="mt-1 block">{productText('production876')}{mediaRuntimeGate.evidence.assets.filter(asset => asset.status === 'failed' || asset.policyFailures.length > 0).map(asset => `${asset.assetKey}:${asset.failureCode ?? asset.policyFailures.join('+')}`).join(productText('listSeparator'))}</span>}</div> : <p className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-[10px] text-error">{productText('mediaAcceptanceMissing', { p0: PRODUCT_LABELS[selectedBrief.intent.productType] })}</p>}</section>}
      </>}
    </main>
  </div>
}
