import type { LangCode } from '../../i18n/catalog'
import { productProductionText, productProductionUiDisplay, productProductionMessage as notice, ProductProductionUiError, parseProductInstructionLocaleV1, type ProductProductionKey, type ProductProductionUiText } from '../../i18n/product-production'
import type { MessageParams } from '../../i18n/types'
import { type WorldSourcePurposeProofV1 } from '../world-engine/source-purpose-contract'
import {chatVisualMediaProfileV1} from '../character-interaction/visual-intent'
import { parseChatAuthoringSettings, type ChatAuthoringSettings } from '../character-interaction/authoring-contract'
import { readPreparedChatSourceProjectionViewV1 } from '../character-interaction/source-projection'
import {readChatRoleProfilesV1} from '../character-interaction/role-profile-store'
import {readChatSourceUnitSetV1} from '../character-interaction/source-unit-store'
import {validateChatSourceUnitSetForProjectionV1} from '../character-interaction/source-unit-authorization'
import {validateChatRoleProfilesForSourceV1} from '../character-interaction/role-profile'
import { parseProductWorldSourceSelection } from './runtime-package'
import { parseAvgAuthoringSettingsV1, type AvgAuthoringSettingsV1 } from '../avg/authoring-contract'
import type {
  ProductionProductKindV1,
  ProductProductionBriefV3,
  ProductProductionMediaProfileV1,
  ProductProductionScaleV1,
  ProductProductionSourceOptionsV1,
  ProductProductionSourceSelectionV1,
  ProductStartingPointSuggestionV1,
  WorkspaceScope,
  AiTownBriefSettingsV1,
  AiTownProductionBriefV1,
} from '../types'
import { resolveScope } from '../workspace/scope'
import { compileUpperProductWorldRoleBindingsV1 } from '../product/world-requirement-adapters'
import { hashProductProductionValueV2 } from './hash'
import { parseProductProductionBriefV3 } from './contracts'
import { freezeAiTownWorldSourceSelectionV1, loadAiTownWorldSourceCatalogV1 } from '../ai-town/world-source'
import {
  loadProductProductionConsultationSourceV2,
  loadProductProductionWorldSourceCatalogV2,
  type ProductProductionConsultationSourceV2,
} from './world-source'
import {
  compileTtrpgProductionBriefV2,
  type TtrpgProductionBriefDraftInputV2,
  unresolvedTtrpgProductionBriefDecisionsV2,
} from '../ttrpg/production-brief'
import {
  compileTextAdventureProductionBriefV1,
  minimumTextAdventureCommercialImageCountV1,
  type TextAdventureProductionBriefDraftV1,
  unresolvedTextAdventureProductionBriefDecisionsV1,
} from '../adventure/production-brief'
import { DEFAULT_TEXT_OPEN_WORLD_CALIBRATION_V1 } from '../open-world/product-config'

type ConsultationSourceV1 = ProductProductionConsultationSourceV2

function stableSlug(value: string): string {
  return value.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 80) || 'option'
}

function sourceRefDiscriminator(sourceRefs: readonly string[]): string {
  return sourceRefs.map(sourceRef => {
    const segments = sourceRef.split(':')
    const coordinateHash = segments[segments.length - 1] ?? sourceRef
    return coordinateHash.replace(/[^A-Za-z0-9]/g, '').toLowerCase().slice(0, 32)
  }).filter(Boolean).join('-') || 'source'
}

type SuggestionCopy = {
  title: ProductProductionUiText
  rationale: ProductProductionUiText
  openingConflict: ProductProductionUiText
  risks: ProductProductionUiText[]
}
// Presentation stays transient: DTOs, hashes and frozen source records contain strings only.
const suggestionCopies = new WeakMap<ProductStartingPointSuggestionV1, SuggestionCopy>()
export function productStartingPointContentV1(item: ProductStartingPointSuggestionV1, field: 'title' | 'rationale' | 'openingConflict'): ProductProductionUiText {
  return suggestionCopies.get(item)?.[field] ?? item[field]
}
function suggestion(input: Omit<ProductStartingPointSuggestionV1, 'suggestionKey' | keyof SuggestionCopy> & SuggestionCopy, locale: LangCode, identityLabel = ''): ProductStartingPointSuggestionV1 {
  const sourceDiscriminator = input.sourceRefs.length ? `:${sourceRefDiscriminator(input.sourceRefs)}` : ''
  // Legacy Chinese wrappers contain no ASCII letters: their old slug is exactly
  // the source label slug. Keep it independent of every translation column.
  const canonicalTitle = identityLabel
  const result: ProductStartingPointSuggestionV1 = {
    ...input,
    suggestionKey: `${input.kind}:${stableSlug(canonicalTitle)}${sourceDiscriminator}`,
    title: productProductionUiDisplay(input.title, locale),
    rationale: productProductionUiDisplay(input.rationale, locale),
    openingConflict: productProductionUiDisplay(input.openingConflict, locale),
    risks: input.risks.map(value => productProductionUiDisplay(value, locale)),
  }
  suggestionCopies.set(result, { title: input.title, rationale: input.rationale, openingConflict: input.openingConflict, risks: input.risks })
  return result
}

function productFit(kind: ProductStartingPointSuggestionV1['kind']): ProductionProductKindV1[] {
  if (kind === 'character') return ['character-interaction', 'ai-town', 'avg', 'text-adventure', 'ttrpg']
  if (kind === 'history') return ['ai-town', 'text-open-world', 'text-adventure', 'ttrpg']
  if (kind === 'branch') return ['text-adventure', 'text-open-world', 'ttrpg']
  if (kind === 'custom') return ['text-adventure', 'avg', 'text-open-world', 'ttrpg']
  return ['ai-town', 'text-adventure', 'avg', 'ttrpg']
}

export interface ProductConsultationSuggestionSetV1 {
  schema: 'storyforge.product-starting-point-suggestions'
  version: 1
  worldContentHash: string
  suggestions: ProductStartingPointSuggestionV1[]
  sourceOptions: ProductProductionSourceOptionsV1
  selectionDefaults: Record<string, ProductProductionSourceSelectionV1>
  suggestionSetHash: string
}

const SCALE_DEFAULTS: Record<ProductProductionScaleV1['scope'], Omit<ProductProductionScaleV1, 'scope'>> = {
  scene: { targetPlayMinutes: 20, targetWordCount: 3_000, targetEndingCount: 2 },
  'short-arc': { targetPlayMinutes: 60, targetWordCount: 10_000, targetEndingCount: 3 },
  chapter: { targetPlayMinutes: 120, targetWordCount: 20_000, targetEndingCount: 3 },
  'multi-chapter': { targetPlayMinutes: 300, targetWordCount: 50_000, targetEndingCount: 4 },
  campaign: { targetPlayMinutes: 900, targetWordCount: 120_000, targetEndingCount: 5 },
}

/** The chosen starting point must constrain the actual semantic resource set. */
function selectionForStartingPoint(
  source: ConsultationSourceV1,
  selected: ProductStartingPointSuggestionV1,
): ConsultationSourceV1['selectionCatalog'] {
  const refs = new Set([...selected.sourceRefs, ...selected.protagonistRefs])
  const next = structuredClone(source.selectionCatalog)
  const optionFields: Array<[keyof ProductProductionSourceOptionsV1, keyof ProductProductionSourceSelectionV1]> = [
    ['storySources', 'storyResourceKeys'],
    ['characters', 'characterResourceKeys'],
    ['importantLocations', 'importantLocationResourceKeys'],
    ['artifacts', 'artifactResourceKeys'],
    ['codexEntries', 'codexEntryResourceKeys'],
    ['storyArcs', 'storyArcResourceKeys'],
  ]
  for (const [optionField, selectionField] of optionFields) {
    const selectedKeys = source.selectionOptions[optionField]
      .map(option => option.resourceKey).filter(key => refs.has(key))
    if (selectedKeys.length) next[selectionField] = selectedKeys.sort()
  }
  return next
}

const AUTHOR_SELECTION_FIELDS = [
  'storyResourceKeys',
  'characterResourceKeys',
  'importantLocationResourceKeys',
  'artifactResourceKeys',
  'codexEntryResourceKeys',
  'storyArcResourceKeys',
] as const satisfies readonly (keyof ProductProductionSourceSelectionV1)[]

function editableSelection(
  catalog: ConsultationSourceV1['selectionCatalog'],
): ProductProductionSourceSelectionV1 {
  return Object.fromEntries(
    AUTHOR_SELECTION_FIELDS.map(field => [field, [...catalog[field]]]),
  ) as unknown as ProductProductionSourceSelectionV1
}

function normalizeAuthorSelection(input: {
  source: ConsultationSourceV1
  selected: ProductStartingPointSuggestionV1
  authorSelection?: ProductProductionSourceSelectionV1
}): ConsultationSourceV1['selectionCatalog'] {
  const startingSelection = selectionForStartingPoint(input.source, input.selected)
  if (!input.authorSelection) return startingSelection
  const next = structuredClone(startingSelection)
  for (const field of AUTHOR_SELECTION_FIELDS) {
    const submitted = input.authorSelection[field]
    if (!Array.isArray(submitted)) throw new ProductProductionUiError(notice('direction0', { p0: field }))
    if (submitted.some(value => typeof value !== 'string' || (input.source.worldReference.version === 2
      ? !/^world-narrative:[a-f0-9]{64}$/.test(value) : !value.startsWith('world-release:')))) {
      throw new ProductProductionUiError(notice('direction1', { p0: field }))
    }
    if (new Set(submitted).size !== submitted.length) {
      throw new ProductProductionUiError(notice('direction2', { p0: field }))
    }
    const allowed = new Set(input.source.selectionCatalog[field])
    if (submitted.some(value => !allowed.has(value))) {
      throw new ProductProductionUiError(notice('direction3', { p0: field }))
    }
    next[field] = [...submitted].sort()
  }
  return next
}

function mediaProfile(input: {
  productType: ProductionProductKindV1
  visualLevel: ProductProductionMediaProfileV1['visualLevel']
  audioLevel: ProductProductionMediaProfileV1['audioLevel']
  aiTown?: Pick<AiTownBriefSettingsV1,
    'residentTarget' | 'majorLocationTarget' | 'portraits' | 'expressions' | 'locationCards' | 'ambientAudio'>
  qualityProfile: ProductProductionBriefV3['qualityProfile']
  characterChat?: ChatAuthoringSettings
}): ProductProductionMediaProfileV1 {
  if (input.productType === 'character-interaction') {
    const visual = chatVisualMediaProfileV1(input.characterChat, input.visualLevel)
    return {...visual, visualLevel: visual.imageCount ? 'key-scenes' : 'none', audioLevel: 'none', musicTrackCount: 0, sfxCount: 0, voiceLineCount: 0}
  }
  // Each presentation product owns its own count/profile while sharing the
  // content-addressed media transport and release integrity primitives.
  const presentationEnabled = ['avg', 'ttrpg', 'ai-town', 'text-adventure', 'text-open-world'].includes(input.productType)
  const townImages = input.productType === 'ai-town' && input.visualLevel !== 'none'
    ? (input.aiTown?.locationCards === false ? 0 : input.aiTown?.majorLocationTarget ?? 4)
      + (input.aiTown?.portraits === false ? 0 : input.aiTown?.residentTarget ?? 6)
      + (input.aiTown?.expressions === false ? 0 : input.aiTown?.residentTarget ?? 6)
    : 0
  const textAdventureMode = input.visualLevel === 'none'
    ? 'text-only' : input.visualLevel === 'illustrated' ? 'rich-illustrations' : 'key-illustrations'
  const images = !presentationEnabled || input.visualLevel === 'none' ? 0
    : input.productType === 'ai-town' ? Math.min(28, townImages)
      : input.productType === 'text-adventure' && input.qualityProfile === 'commercial-candidate'
        ? minimumTextAdventureCommercialImageCountV1(textAdventureMode)
      : input.visualLevel === 'key-scenes' ? 2 : 8
  const townAudio = input.productType === 'ai-town' && input.aiTown?.ambientAudio === true && input.audioLevel !== 'none'
  const audioEnabled = input.productType === 'avg' || input.productType === 'ttrpg'
    || input.productType === 'text-open-world'
  const music = !audioEnabled || input.audioLevel === 'none' ? 0 : 1
  const sfx = input.productType === 'ai-town' ? (townAudio ? 1 : 0)
    : !audioEnabled || input.audioLevel === 'none' ? 0 : input.audioLevel === 'music-sfx' ? 3 : 8
  const requiredMediaKinds: ProductProductionMediaProfileV1['requiredMediaKinds'] = []
  if (input.productType === 'ai-town') {
    if (images > 0 && input.aiTown?.locationCards !== false) requiredMediaKinds.push('background')
    if (images > 0 && input.aiTown?.portraits !== false) requiredMediaKinds.push('character-pose')
    if (images > 0 && input.aiTown?.expressions !== false) requiredMediaKinds.push('character-expression')
  } else if (images > 0) {
    requiredMediaKinds.push('background', 'character-pose')
  }
  if (music > 0) requiredMediaKinds.push('bgm')
  if (sfx > 0) requiredMediaKinds.push(townAudio ? 'ambience' : 'sfx')
  return {
    visualLevel: images > 0 ? input.visualLevel : 'none',
    audioLevel: music + sfx > 0 ? input.audioLevel : 'none', imageCount: images,
    musicTrackCount: music, sfxCount: sfx, voiceLineCount: 0, requiredMediaKinds,
  }
}

async function capabilityRequirement(input: {
  requirementKey: string
  mediaClass: 'text' | 'image' | 'music' | 'sfx'
  required: boolean
  allowedDataClasses?: string[]
}) {
  const basis = {
    requirementKey: input.requirementKey,
    mediaClass: input.mediaClass,
    operation: 'generate',
    adapterFamily: input.mediaClass === 'text' ? 'configured-text' : 'configured-media',
    minimumCapabilityVersion: '1',
    allowedDataClasses: input.allowedDataClasses ?? ['world-selection'],
    maximumRequestCost: null,
    maximumTotalCost: null,
    rightsPolicyVersion: 'storyforge-rights-v1',
    required: input.required,
  }
  return { ...basis, capabilityHash: await hashProductProductionValueV2(basis) }
}

/**
 * Registered-context-only starting point suggestions. It makes no production
 * call and writes no Build; the user still chooses or supplies a custom start.
 */
export async function suggestProductStartingPoints(input: {
  scope: WorkspaceScope
  worldReleaseId: number
  productType?: string
  locale?: LangCode
}): Promise<ProductConsultationSuggestionSetV1> {
  const locale = parseProductInstructionLocaleV1(input.locale === undefined ? 'zh-CN' : input.locale)
  const scope = await resolveScope({ scope: input.scope })
  let source: ConsultationSourceV1
  try {
    source = await loadProductProductionConsultationSourceV2({ scope, worldReleaseId: input.worldReleaseId, productType: input.productType })
  } catch (cause) {
    const detail = cause instanceof Error ? cause : new Error(String(cause))
    throw new ProductProductionUiError(notice('direction4', { p0: detail }), detail)
  }
  const result: ProductStartingPointSuggestionV1[] = []
  const main = source.opportunities.storySources[0]
  if (main) result.push(suggestion({
    kind: 'mainline', title: notice('direction5', { p0: main.label }),
    rationale: notice('direction6'),
    sourceRefs: [main.resourceKey], protagonistRefs: [],
    openingConflict: notice('direction7', { p0: main.label }),
    recommendedProductTypes: productFit('mainline'), scale: 'chapter',
    risks: [notice('direction8')],
  }, locale, main.label))
  const branch = source.opportunities.storyArcs[0]
    ?? source.opportunities.storySources.find(item => item.resourceKey !== main?.resourceKey)
  if (branch) result.push(suggestion({
    kind: 'branch', title: notice('direction9', { p0: branch.label }),
    rationale: branch.summary || notice('direction10'),
    sourceRefs: [branch.resourceKey],
    protagonistRefs: [], openingConflict: notice('direction11', { p0: branch.label }),
    recommendedProductTypes: productFit('branch'), scale: 'short-arc',
    risks: [notice('direction12')],
  }, locale, branch.label))
  else if (main) result.push(suggestion({
    kind: 'branch', title: notice('direction13', { p0: main.label }),
    rationale: notice('direction14'),
    sourceRefs: [main.resourceKey], protagonistRefs: [],
    openingConflict: notice('direction15'),
    recommendedProductTypes: productFit('branch'), scale: 'short-arc',
    risks: [notice('direction16')],
  }, locale, main.label))
  for (const character of source.opportunities.characters.slice(0, 2)) result.push(suggestion({
    kind: 'character', title: notice('direction17', { p0: character.label }),
    rationale: character.summary || notice('direction18'),
    sourceRefs: [character.resourceKey], protagonistRefs: [character.resourceKey],
    openingConflict: notice('direction19', { p0: character.label }),
    recommendedProductTypes: productFit('character'), scale: 'short-arc',
    risks: [notice('direction20')],
  }, locale, character.label))
  const history = source.opportunities.historicalTimelineEvents[0]
  if (history && result.length < 5) result.push(suggestion({
    kind: 'history', title: notice('direction21', { p0: history.label }),
    rationale: history.summary || notice('direction22'),
    sourceRefs: [history.resourceKey], protagonistRefs: [],
    openingConflict: notice('direction23', { p0: history.label }),
    recommendedProductTypes: productFit('history'), scale: 'chapter',
    risks: [notice('direction24')],
  }, locale, history.label))
  result.push(suggestion({
    kind: 'custom', title: notice('direction25'),
    rationale: notice('direction26'),
    sourceRefs: [], protagonistRefs: [], openingConflict: notice('direction27'),
    recommendedProductTypes: productFit('custom'), scale: 'scene',
    risks: [notice('direction28')],
  }, locale, ''))
  const suggestions = result.slice(0, 6)
  if (source.worldReference.version === 2) for (const item of suggestions) {
    item.recommendedProductTypes = item.recommendedProductTypes.filter(type => type === 'character-interaction' || type === 'avg')
  }
  const selectionDefaults = Object.fromEntries(suggestions.map(item => [
    item.suggestionKey,
    editableSelection(selectionForStartingPoint(source, item)),
  ]))
  const base = {
    schema: 'storyforge.product-starting-point-suggestions' as const,
    version: 1 as const,
    worldContentHash: source.release.contentHash,
    suggestions,
    sourceOptions: source.selectionOptions,
    selectionDefaults,
  }
  return { ...base, suggestionSetHash: await hashProductProductionValueV2(base) }
}

/**
 * Build a strict, reviewable Brief from user-facing choices. This is a
 * deterministic form compiler: it makes no model/provider call and does not
 * authorize production.
 */
export interface ProductProductionBriefDraftInputV3 {
  locale?: LangCode
  scope: WorkspaceScope
  worldReleaseId: number
  sourcePurpose?: WorldSourcePurposeProofV1
  suggestionKey: string
  productType: ProductionProductKindV1
  qualityProfile?: ProductProductionBriefV3['qualityProfile']
  scale?: ProductProductionScaleV1['scope']
  visualLevel?: ProductProductionMediaProfileV1['visualLevel']
  audioLevel?: ProductProductionMediaProfileV1['audioLevel']
  playerRole?: string
  openingSituation?: string
  coreExperience?: string[]
  tone?: string[]
  requiredFacts?: string[]
  forbiddenChanges?: string[]
  contentBoundaries?: string[]
  confirmTtrpgDefaultMappings?: boolean
  ttrpg?: TtrpgProductionBriefDraftInputV2
  aiTown?: AiTownBriefSettingsV1
  characterChat?: ChatAuthoringSettings
  avg?: AvgAuthoringSettingsV1
  textAdventure?: TextAdventureProductionBriefDraftV1
  sourceSelection?: ProductProductionSourceSelectionV1
}

export async function draftProductProductionBriefV3(input: ProductProductionBriefDraftInputV3): Promise<ProductProductionBriefV3> {
  return parseProductProductionBriefV3(await draftProductProductionBriefValueV3(input, false))
}

/** In-memory S2 draft only; the open product must add its validated content before any save/start. */
export async function draftTtrpgOpenProductionCommonBriefV3(
  input: Omit<ProductProductionBriefDraftInputV3, 'productType' | 'ttrpg' | 'aiTown' | 'avg' | 'characterChat' | 'textAdventure'>,
): Promise<Omit<ProductProductionBriefV3, 'ttrpg' | 'ttrpgOpen'>> {
  return draftProductProductionBriefValueV3({ ...input, productType: 'ttrpg' }, true)
}

async function draftProductProductionBriefValueV3(
  input: ProductProductionBriefDraftInputV3, openMode: boolean,
): Promise<ProductProductionBriefV3> {
  const locale = parseProductInstructionLocaleV1(input.locale === undefined ? 'zh-CN' : input.locale)
  const productText = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)
  const scope = await resolveScope({ scope: input.scope })
  // Only the author's existing product-specific selection can supply D
  // implicitly here. A library/catalog lookup never chooses a declaration.
  let sourcePurpose = input.sourcePurpose
  if (!sourcePurpose && input.productType === 'avg') {
    const { readAvgDraftV1 } = await import('../avg/draft-service')
    const selected = await readAvgDraftV1(scope).catch(() => undefined)
    if (selected?.worldReleaseId === input.worldReleaseId) sourcePurpose = selected.sourcePurpose
  } else if (!sourcePurpose && input.productType === 'character-interaction') {
    const { readChatDraftV1 } = await import('../character-interaction/draft-service')
    const selected = await readChatDraftV1(scope).catch(() => undefined)
    if (selected?.worldReleaseId === input.worldReleaseId) sourcePurpose = selected.sourcePurpose
  }
  const suggestions = await suggestProductStartingPoints({ scope, worldReleaseId: input.worldReleaseId, productType: input.productType, locale })
  const selected = suggestions.suggestions.find(item => item.suggestionKey === input.suggestionKey)
  if (!selected) throw new ProductProductionUiError(notice('direction29'))
  const source = await loadProductProductionConsultationSourceV2({
    scope,
    worldReleaseId: input.worldReleaseId,
    productType: input.productType,
  })
  if (source.release.contentHash !== suggestions.worldContentHash) {
    throw new ProductProductionUiError(notice('direction30'))
  }
  const selectedScale = input.scale ?? selected.scale
  const qualityProfile = input.qualityProfile ?? 'prototype'
  const characterChat = input.characterChat ? parseChatAuthoringSettings(input.characterChat) : undefined
  const characterChatProfiles = characterChat && characterChat.version !== 1 ? await readChatRoleProfilesV1(scope) : undefined
  const characterChatSourceUnits = characterChat?.version === 3 ? await readChatSourceUnitSetV1(scope) : undefined
  if(characterChat && input.productType !== 'character-interaction') throw new ProductProductionUiError(notice('direction31'))
  const avg = input.avg ? parseAvgAuthoringSettingsV1(input.avg) : undefined
  if (avg && input.productType !== 'avg') throw new ProductProductionUiError(notice('direction32'))
  const scale = { scope: selectedScale, ...SCALE_DEFAULTS[selectedScale], ...(avg ? { targetPlayMinutes: avg.targetPlayMinutes, targetEndingCount: avg.targetEndingCount } : {}), ...(characterChat ? {targetPlayMinutes: characterChat.targetPlayMinutes} : {}) }
  if (openMode) scale.targetEndingCount = 0
  const selectedCatalog = normalizeAuthorSelection({
    source, selected, authorSelection: input.sourceSelection,
  })
  if (characterChat) {
    const keys = characterChat.characters.map(c => c.sourceKey)
    const castCount = keys.length + (characterChat.version === 3 ? characterChat.privateCharacters?.length ?? 0 : 0)
    if (!castCount || (characterChat.mode === 'single' && castCount !== 1)) {
      throw new ProductProductionUiError(notice('direction33'))
    }
    const available = new Set(source.selectionOptions.characters.map(c => c.resourceKey))
    if (keys.some(key => !available.has(key))) throw new ProductProductionUiError(notice('direction34'))
    if (characterChat.version === 3 && characterChat.narrative.playerCharacterKey && !available.has(characterChat.narrative.playerCharacterKey)) throw new ProductProductionUiError(notice('direction35'))
    selectedCatalog.characterResourceKeys = keys
  }
  if (input.productType === 'ai-town') {
    const residentTarget = input.aiTown?.residentTarget ?? 6
    const majorLocationTarget = input.aiTown?.majorLocationTarget ?? 4
    if (!Number.isInteger(residentTarget) || residentTarget < 4 || residentTarget > 8) throw new ProductProductionUiError(notice('direction36'))
    if (!Number.isInteger(majorLocationTarget) || majorLocationTarget < 4 || majorLocationTarget > 12) throw new ProductProductionUiError(notice('direction37'))
    selectedCatalog.characterResourceKeys = selectedCatalog.characterResourceKeys.slice(0, residentTarget)
    selectedCatalog.importantLocationResourceKeys = selectedCatalog.importantLocationResourceKeys.slice(0, majorLocationTarget)
    if (selectedCatalog.characterResourceKeys.length < 4) {
      throw new ProductProductionUiError(notice('direction38'))
    }
    if (selectedCatalog.storyResourceKeys.length + selectedCatalog.storyArcResourceKeys.length < 1) {
      throw new ProductProductionUiError(notice('direction39'))
    }
  }
  const media = mediaProfile({
    productType: input.productType,
    visualLevel: input.visualLevel ?? (input.productType === 'character-interaction' ? 'none' : 'key-scenes'),
    characterChat: characterChat ?? undefined,
    audioLevel: input.audioLevel ?? 'none',
    aiTown: input.productType === 'ai-town' ? {
      residentTarget: selectedCatalog.characterResourceKeys.length,
      majorLocationTarget: input.aiTown?.majorLocationTarget ?? 4,
      portraits: input.aiTown?.portraits ?? true,
      expressions: input.aiTown?.expressions ?? true,
      locationCards: input.aiTown?.locationCards ?? true,
      ambientAudio: input.aiTown?.ambientAudio ?? false,
    } : undefined,
    qualityProfile,
  })
  const roleBindings = compileUpperProductWorldRoleBindingsV1(input.productType, selectedCatalog)
  const backgroundKeys = characterChat && characterChat.version !== 1 ? characterChat.backgroundResourceKeys ?? [] : []
  if (backgroundKeys.length) roleBindings.chatBackground = [...backgroundKeys]
  const playerKeys = characterChat?.version === 3 && characterChat.narrative.playerCharacterKey ? [characterChat.narrative.playerCharacterKey] : []
  if (playerKeys.length) roleBindings.chatPlayer = playerKeys
  const selection = parseProductWorldSourceSelection({
    schema: 'storyforge.product-world-source-selection', version: source.worldReference.version,
    productType: input.productType,
    worldReferenceHash: source.worldReference.referenceHash,
    resourceKeys: [...new Set([...Object.values(selectedCatalog).flat(), ...backgroundKeys, ...playerKeys])].sort(),
    roleBindings,
  })
  if (characterChat && characterChat.version !== 1) {
    if (!characterChat.sourceReview) throw new ProductProductionUiError(notice('direction40'))
    const catalog = await loadProductProductionWorldSourceCatalogV2({scope, worldReleaseId: input.worldReleaseId, selection, chatSourceReview: true,
      chatPrivateCharacters: characterChat.version === 3 ? characterChat.privateCharacters : undefined})
    if (!catalog.chatSourceProjection) throw new ProductProductionUiError(notice('direction41'))
    readPreparedChatSourceProjectionViewV1({draft: catalog.chatSourceProjection, review: characterChat.sourceReview, viewerKey: 'player'})
    if (characterChatProfiles) validateChatRoleProfilesForSourceV1(characterChatProfiles, catalog.chatSourceProjection, characterChat.sourceReview)
    if (characterChatSourceUnits) validateChatSourceUnitSetForProjectionV1(characterChatSourceUnits, catalog.chatSourceProjection, characterChat.sourceReview)
  }
  const scriptedTabletop = input.productType === 'ttrpg' && !openMode
  if ((scriptedTabletop || input.productType === 'text-adventure') && locale !== 'zh-CN') {
    await (await import('../../i18n/project-copy')).prepareProjectCopyLocale(locale)
  }
  const ttrpg = scriptedTabletop ? await compileTtrpgProductionBriefV2({
    locale: locale === 'zh-CN' ? undefined : locale,
    scope, selection, worldContentHash: source.release.contentHash,
    title: input.ttrpg?.campaign?.title ?? selected.title,
    premise: input.openingSituation?.trim() || selected.openingConflict,
    tone: input.tone?.length ? input.tone : [productText('direction42'), productText('direction43')],
    scale,
    contentBoundaries: input.contentBoundaries?.length ? input.contentBoundaries : [productText('direction44')],
    confirmDefaultMappings: input.confirmTtrpgDefaultMappings === true,
    draft: input.ttrpg,
  }) : null
  const aiTown = input.productType === 'ai-town' ? await (async (): Promise<AiTownProductionBriefV1> => {
    const settings = input.aiTown
    const townCatalog = await loadAiTownWorldSourceCatalogV1({ scope, worldReleaseId: input.worldReleaseId })
    const sourceSelection = await freezeAiTownWorldSourceSelectionV1({
      catalog: townCatalog,
      endingResourceKeys: [...selectedCatalog.storyResourceKeys, ...selectedCatalog.storyArcResourceKeys].sort(),
      residentResourceKeys: [...selectedCatalog.characterResourceKeys].sort(),
      locationResourceKeys: [...selectedCatalog.importantLocationResourceKeys].sort(),
      ruleAndLoreResourceKeys: [...selectedCatalog.codexEntryResourceKeys].sort(),
      artifactResourceKeys: [...selectedCatalog.artifactResourceKeys].sort(),
    })
    return {
      schema: 'storyforge.ai-town-production-brief' as const,
      version: 1 as const,
      sourceSelection,
      player: { role: settings?.playerRole ?? 'new-resident' as const, name: settings?.playerName.trim() || input.playerRole?.trim() || productText('direction45'), homeConcept: settings?.homeConcept.trim() || productText('direction46') },
      continuity: { mode: 'strict-post-canon' as const, elapsedDays: settings?.elapsedDays ?? 90, romance: settings?.romance ?? 'off' as const },
      town: { title: settings?.townTitle.trim() || productText('direction47', { p0: selected.title }), premise: input.openingSituation?.trim() || productText('direction48'), majorLocationTarget: settings?.majorLocationTarget ?? 4, residentTarget: selectedCatalog.characterResourceKeys.length },
      clock: { slots: ['morning', 'late-morning', 'noon', 'afternoon', 'evening', 'midnight'], actionsPerDay: settings?.actionsPerDay ?? 3 },
      autonomy: { level: 'observational-high' as const, offlineEnabled: settings?.offlineEnabled ?? true, offlineMaximumDays: settings?.offlineMaximumDays ?? 3 },
      management: { resourceKeys: settings?.resourceKeys ?? ['materials', 'food', 'care'], startingMoney: settings?.startingMoney ?? 200, sharedProjectConcept: settings?.sharedProjectConcept.trim() || productText('direction49') },
      safety: { boundaries: [...new Set(input.contentBoundaries?.length ? input.contentBoundaries : [productText('direction44')])], majorChangeConfirmation: true as const, privateMindPlayerAccess: 'none' as const },
      media: { portraits: settings?.portraits ?? true, expressions: settings?.expressions ?? true, locationCards: settings?.locationCards ?? true, map: true as const, ambientAudio: settings?.ambientAudio ?? false },
      authorConfirmed: true,
    }
  })() : null
  const textAdventure = input.productType === 'text-adventure'
    ? compileTextAdventureProductionBriefV1({ scale, media, draft: input.textAdventure, locale: locale === 'zh-CN' ? undefined : locale })
    : null
  const requirements = [await capabilityRequirement({
    // The built-in deterministic compiler provides a no-provider vertical
    // slice. External text generation is an optional quality upgrade and may
    // never become an implicit prerequisite for an authorized local Build.
    requirementKey: 'text.runtime-package', mediaClass: 'text', required: openMode,
    allowedDataClasses: [
      'world-selection',
      ...(input.productType === 'text-adventure' && media.imageCount > 0 ? ['product-owned-media'] : []),
    ],
  })]
  if (media.imageCount > 0) requirements.push(await capabilityRequirement({
    requirementKey: 'media.visual', mediaClass: 'image', required: qualityProfile === 'commercial-candidate' || input.productType === 'character-interaction',
    ...(input.productType === 'character-interaction' ? {allowedDataClasses: ['author-intent']} : {}),
  }))
  if (media.musicTrackCount > 0) requirements.push(await capabilityRequirement({
    requirementKey: 'media.music', mediaClass: 'music', required: qualityProfile === 'commercial-candidate',
  }))
  if (media.sfxCount > 0) requirements.push(await capabilityRequirement({
    requirementKey: 'media.sfx', mediaClass: 'sfx', required: qualityProfile === 'commercial-candidate',
  }))
  const explicitPlayerRole = input.playerRole?.trim() ?? ''
  const explicitOpeningSituation = input.openingSituation?.trim() ?? ''
  const unresolvedDecisionKeys: string[] = []
  if (input.productType === 'character-interaction'
    && selected.protagonistRefs.length === 0
    && !explicitPlayerRole) {
    unresolvedDecisionKeys.push('player-character-or-counterpart')
  }
  if (input.productType === 'text-adventure'
    && (selection.roleBindings.locations?.length ?? 0) === 0
    && !explicitOpeningSituation) {
    unresolvedDecisionKeys.push('adventure-starting-location')
  }
  if (input.productType === 'ttrpg' && !openMode) {
    // An explicit product-authored opening may introduce a campaign location
    // without requiring the author to write runtime design back into the world.
    const authoredOpening = input.ttrpg?.naturalLanguageInstruction?.trim()
      && input.ttrpg.story?.openingScene?.trim()
    if ((selection.roleBindings.locations?.length ?? 0) === 0 && !authoredOpening) {
      unresolvedDecisionKeys.push('ttrpg-starting-location')
    }
    unresolvedDecisionKeys.push(...unresolvedTtrpgProductionBriefDecisionsV2(ttrpg!))
  }
  if (textAdventure) unresolvedDecisionKeys.push(...unresolvedTextAdventureProductionBriefDecisionsV1(textAdventure))
  const textAdventureModelTaskCount = textAdventure
    ? (() => {
        const baseScenesPerAct = Math.floor(textAdventure.narrative.targetSceneCount / 3)
        const extraScenes = textAdventure.narrative.targetSceneCount % 3
        const scenePacketCount = [0, 1, 2].reduce((sum, actIndex) => {
          const sceneCount = baseScenesPerAct + (actIndex < extraScenes ? 1 : 0)
          return sum + (sceneCount <= 1 ? 1 : 2)
        }, 0)
        // Visual QA owns one provider Run per frozen image. Count every Run
        // in the author-visible production envelope instead of treating the
        // whole illustrated release as one hidden model call.
        // Four bounded narrative-quality Runs (structure + three acts) replace
        // the former whole-product review, adding three first-attempt model
        // calls. Keep author-visible Brief authorization aligned with the Plan
        // floor so a newly created Build can admit its complete professional DAG.
        const visualRunCount = media.imageCount > 0 ? Math.max(1, media.imageCount) : 0
        // A real, bounded image-input preflight is its own professional Run.
        // It must be authorized in the Brief before any paid image task exists.
        return 29 + scenePacketCount + visualRunCount + Number(visualRunCount > 0)
      })()
    : 0
  const productionModelCalls = textAdventure
    // The professional pipeline owns one first-attempt Run per specialist and
    // per frozen image review. A live flagship rehearsal exhausted its former
    // envelope before late quality roles began, so the governed default keeps
    // explicit bounded recovery headroom, matching the Plan floor.
    ? Math.max(
        textAdventureModelTaskCount + Math.max(48, Math.ceil(textAdventureModelTaskCount * 1.5)),
        28 + textAdventure.narrative.targetSceneCount + scale.targetEndingCount,
      )
    : 16
  const productionInputTokens = textAdventure
    // Formal production now preserves exact registered context per task. Keep
    // this aligned with the Plan floor so late narrative and quality roles do
    // not fail solely because their governed source packet is larger than the
    // former generic-product estimate.
    ? Math.max(300_000, productionModelCalls * 32_000)
    : 180_000
  const productionOutputTokens = textAdventure
      ? Math.max(
        100_000,
        scale.targetWordCount * 8 + 60_000,
        scale.targetPlayMinutes * 2_000 + 40_000,
        // Provider completion receipts include hidden reasoning. The 200k
        // envelope was exhausted during act prose even though the visible
        // story was still incomplete; 8k per admitted attempt is the measured
        // commercial lifetime floor, not a per-response generation target.
        productionModelCalls * 8_000,
      )
    : 60_000
  const openWorldBudget = DEFAULT_TEXT_OPEN_WORLD_CALIBRATION_V1.aiBudget.production
  const productionBudget = textAdventure
    ? {
        maximumModelCalls: productionModelCalls,
        maximumInputTokens: productionInputTokens,
        maximumOutputTokens: productionOutputTokens,
        maximumCostUsd: null,
        maximumMediaCalls: Math.max(1, media.imageCount + media.musicTrackCount + media.sfxCount),
        maximumDurationMs: 18_000_000,
        maximumStorageBytes: 200_000_000,
      }
    : input.productType === 'text-open-world'
    ? {
        maximumModelCalls: openWorldBudget.maximumCalls,
        maximumInputTokens: openWorldBudget.maximumInputTokens,
        maximumOutputTokens: openWorldBudget.maximumOutputTokens,
        maximumCostUsd: openWorldBudget.maximumEstimatedCostUsd,
        maximumMediaCalls: Math.max(1, media.imageCount + media.musicTrackCount + media.sfxCount),
        maximumDurationMs: 7_200_000,
        maximumStorageBytes: 200_000_000,
      }
    : {
        maximumModelCalls: 16,
        maximumInputTokens: 180_000,
        maximumOutputTokens: 60_000,
        maximumCostUsd: null,
        maximumMediaCalls: Math.max(1, media.imageCount + media.musicTrackCount + media.sfxCount),
        maximumDurationMs: 3_600_000,
        maximumStorageBytes: 200_000_000,
      }
  if (openMode) {
    // This is a proposed S2 envelope, never a runtime increase of an authorized budget.
    const contextLaneCount = 4 + Number(media.imageCount > 0)
      + Number(media.musicTrackCount + media.sfxCount + media.voiceLineCount > 0)
    productionBudget.maximumInputTokens = Math.max(productionBudget.maximumInputTokens, contextLaneCount * 48_000)
  }
  const value: ProductProductionBriefV3 = {
    schema: 'storyforge.product-production-brief', version: 3,
    ...(locale === 'zh-CN' ? {} : { instructionLocale: locale }),
    ...(avg ? { avg } : {}),
    ...(characterChat ? { characterChat } : {}),
    ...(characterChatProfiles ? {characterChatProfiles} : {}),
    ...(characterChatSourceUnits ? {characterChatSourceUnits} : {}),
    source: {
      worldReleaseId: input.worldReleaseId, worldContentHash: source.release.contentHash, selection,
      ...(sourcePurpose ? { sourcePurpose } : {}),
      startingPoint: {
        kind: selected.kind, title: selected.title, summary: selected.rationale,
        sourceRefs: selected.sourceRefs, protagonistRefs: selected.protagonistRefs,
        openingConflict: selected.openingConflict,
      },
    },
    intent: {
      productType: input.productType,
      playerRole: explicitPlayerRole || (selected.protagonistRefs.length ? productText('direction50') : productText('direction51')),
      protagonistRefs: selected.protagonistRefs,
      openingSituation: explicitOpeningSituation || selected.openingConflict,
      coreExperience: [...new Set(input.coreExperience?.length
        ? input.coreExperience : [productText('direction52'), productText('direction53')])],
      requiredFacts: [...new Set(input.requiredFacts ?? [])],
      forbiddenChanges: [...new Set(input.forbiddenChanges ?? [])],
      contentBoundaries: [...new Set(input.contentBoundaries?.length ? input.contentBoundaries : [productText('direction44')])],
      tone: [...new Set(input.tone?.length ? input.tone : [productText('direction42'), productText('direction43')])],
    },
    scale,
    media,
    consultationBudget: {
      maximumModelCalls: 3, maximumInputTokens: 30_000, maximumOutputTokens: 8_000, maximumCostUsd: null,
    },
    productionBudget,
    qualityProfile,
    capabilityRequirements: requirements,
    externalDataPolicy: {
      allowedDataClasses: ['world-selection', ...(input.productType === 'character-interaction' && media.imageCount > 0 ? ['author-intent'] : [])], forbiddenDataClasses: ['api-key', 'private-note'],
      allowReferenceImages: false, allowVoiceScripts: false,
    },
    fallbackPolicy: {
      allowTextOnly: qualityProfile !== 'commercial-candidate', allowExistingProjectMedia: true,
      allowProceduralAudio: qualityProfile !== 'commercial-candidate',
      onRequiredCapabilityMissing: 'pause',
    },
    completionContract: {
      requiresPlayablePreview: true,
      requiredGateIds: [
        'runtime.package.valid', 'runtime.playable', 'narrative.graph.valid', 'rights.complete',
        ...(input.productType === 'text-adventure' ? [
          'product.adventure.world-actions',
          'product.adventure.progression',
          'product.adventure.v2-capabilities',
          'product.adventure.v2-space',
          'product.adventure.v2-character-system',
          'product.adventure.v2-equipment',
          'product.adventure.v2-quest-time-storylets-endings',
          'product.adventure.v2-offline-fallback',
          'product.adventure.v2-production-targets',
          'product.adventure.v2-choice-bridge',
          'product.adventure.v2-fail-forward',
          'product.adventure.v2-media-binding',
          'product.adventure.narrative-depth',
          'product.adventure.content-volume',
          ...(qualityProfile === 'commercial-candidate' ? [
            'product.adventure.recommendation-analysis-complete',
            'product.adventure.recommendation-route-volume',
            'product.adventure.recommendation-total-volume',
            'product.adventure.recommendation-dialogue-and-cast',
            'product.adventure.recommendation-decisions',
            'product.adventure.recommendation-main-quest',
            'product.adventure.recommendation-endings',
            'product.adventure.recommendation-copy',
            'product.adventure.recommendation-media-composition',
          ] : []),
        ] : []),
      ],
      minimumMediaCoverage: media.requiredMediaKinds.length
        ? qualityProfile === 'commercial-candidate' ? 1 : 0.5
        : 0,
      allowSoftWaivers: !(input.productType === 'text-adventure' && qualityProfile === 'commercial-candidate'),
    },
    unresolvedDecisionKeys,
    ...(ttrpg ? { ttrpg } : {}),
    ...(aiTown ? { aiTown } : {}),
    ...(textAdventure ? { textAdventure } : {}),
    ...(input.productType === 'ttrpg' && !openMode ? {
      authorConfirmations: { ttrpgDefaultRuleMappings: input.confirmTtrpgDefaultMappings === true },
    } : {}),
  }
  return value
}
