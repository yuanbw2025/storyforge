import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment, ProjectCopyDiagnosticError } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertAvgPrototypeBuildWriteEnabledV1 } from '../avg/prototype-write-guard'
import { avgRuntimeStage } from '../avg/executable-module'
import { classifyAvgAuthorPrototypeBriefV1, avgPrototypeTechnicalQualitySatisfiedV1 } from '../avg/prototype-contract'
import { parseProductBuildQualityReportV1 } from './quality-contract'
import { db } from '../db/schema'
import type {
  ProductBuildArtifactRecordV1,
  ProductBuildRecordV1,
  ProductProductionBriefV3,
  ProductQualityGateReceiptRecordV1,
  ProductQualityGateReceiptStatusV1,
  ProductRuntimeEvent,
  ProductRuntimeKind,
  ProductRuntimeSession,
  WorkspaceScope,
} from '../types'
import { PRODUCT_RUNTIME_KINDS } from '../types'
import { readProductRuntimeState } from '../product/runtime-api'
import { assertRecordInScope, resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import {
  createProductBrowserPerformanceReceiptV1,
  PRODUCT_BROWSER_PERFORMANCE_POLICY_V1,
  type ProductBrowserPerformanceMeasurementV1,
  type ProductBrowserPerformanceReceiptV1,
} from './browser-performance'
import { parseProductProductionBriefV3 } from './contracts'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from './hash'
import {
  assertProductFirstInteractiveMeasurementV1,
  createProductFirstInteractiveResourcePlanV1,
} from './first-interactive-resources'
import { verifyProductBuildPreviewManifestV1, verifyProductBuildPreviewManifest } from './preview-manifest'
import {
  evaluateProductMediaCommercialPolicyV2,
  PRODUCT_COMMERCIAL_MEDIA_POLICY_V2,
} from './media-quality-policy'
import { readMediaBlobObjectData } from './media-blob-store'

export const PRODUCT_BROWSER_PERFORMANCE_GATE_ID_V1 = 'browser.performance.desktop'
export const PRODUCT_MAIN_ROUTE_PLAYTHROUGH_GATE_ID_V1 = 'playthrough.main-route'
export const PRODUCT_MAIN_ROUTE_PLAYTHROUGH_POLICY_ID_V1 = 'storyforge.product-main-route-playthrough.v1'
export const TEXT_ADVENTURE_HUMAN_PLAYTEST_GATE_ID_V1 = 'text-adventure.playtest.human-coverage'
export const TEXT_ADVENTURE_HUMAN_PLAYTEST_POLICY_ID_V1 = 'storyforge.text-adventure-human-playtest.v1'
export const PRODUCT_MEDIA_RUNTIME_GATE_ID_V1 = 'media.runtime.decode'
export const PRODUCT_MEDIA_RUNTIME_POLICY_ID_V1 = 'storyforge.product-media-runtime.v2'
export const TEXT_ADVENTURE_HUMAN_VISUAL_REVIEW_GATE_ID_V1 = 'text-adventure.visual.author-approval'
export const TEXT_ADVENTURE_HUMAN_VISUAL_REVIEW_POLICY_ID_V1 = 'storyforge.text-adventure-human-visual-review.v1'

export interface ProductQualityGateReceiptV1 {
  schema: 'storyforge.product-quality-gate-receipt'
  version: 1
  gateId: string
  gateVersion: string
  verifierId: string
  verifierVersion: string
  verifierKind: 'deterministic' | 'browser-runtime' | 'provider-review' | 'human-evidence'
  inputHashes: string[]
  environmentHash: string | null
  measuredJson: string
  status: ProductQualityGateReceiptStatusV1
  thresholdProfileId: string
  thresholdProfileVersion: string
  evidenceRefs: string[]
  receiptHash: string
  createdAt: number
}

export interface ProductBrowserPerformanceEvidenceV1 {
  schema: 'storyforge.product-browser-performance-evidence'
  version: 1
  measurement: ProductBrowserPerformanceMeasurementV1
  receipt: ProductBrowserPerformanceReceiptV1
}

export interface VerifiedProductBrowserPerformanceGateV1 {
  row: ProductQualityGateReceiptRecordV1
  gateReceipt: ProductQualityGateReceiptV1
  evidence: ProductBrowserPerformanceEvidenceV1
}

export interface ProductPlaythroughBrowserEnvironmentV1 {
  browserName: string
  browserVersion: string
  platform: string
  viewport: { width: number; height: number }
}

export interface ProductMainRouteEventEvidenceV1 {
  kind: 'started' | 'choice' | 'ending'
  sequence: number
  nodeKey: string | null
  fromNodeKey: string | null
  choiceKey: string | null
  toNodeKey: string | null
  endingKey: string | null
  payloadHash: string
  createdAt: number
}

export interface ProductMainRoutePlaythroughEvidenceV1 {
  schema: 'storyforge.product-main-route-playthrough-evidence'
  version: 1
  packageHash: string
  previewHash: string
  runtimeSourceHash: string
  sessionKind: ProductRuntimeKind
  routeEvents: ProductMainRouteEventEvidenceV1[]
  eventStreamHash: string
  choiceCount: number
  endingKey: string
  environment: ProductPlaythroughBrowserEnvironmentV1
  confirmation: { kind: 'author-confirmed-main-route'; confirmedAt: number }
}

export interface VerifiedProductMainRoutePlaythroughGateV1 {
  row: ProductQualityGateReceiptRecordV1
  gateReceipt: ProductQualityGateReceiptV1
  evidence: ProductMainRoutePlaythroughEvidenceV1
}

export type TextAdventureHumanPlaytestParticipantRoleV1 = 'author' | 'independent-player'

export interface TextAdventureHumanPlaytestActionEvidenceV1 {
  sequence: number
  commandId: string
  actionKey: string
  kind: 'look' | 'move' | 'talk' | 'take' | 'give' | 'use' | 'inspect' | 'attempt' | 'rest' | 'quest-action'
  outcome: 'success' | 'costly-success' | 'failure' | 'not-attempted'
  payloadHash: string
  createdAt: number
}

export interface TextAdventureHumanPlaytestAssessmentV1 {
  ratings: {
    comprehension: number
    pacing: number
    agency: number
    emotionalImpact: number
  }
  blockingIssues: string[]
  feedback: {
    comprehensionObstacles: string
    boringMoments: string
    errors: string
    choiceExperience: string
    endingFeedback: string
  }
  note: string
}

export interface TextAdventureHumanPlaytestSessionEvidenceV1 {
  participantRole: TextAdventureHumanPlaytestParticipantRoleV1
  participant: {
    label: string
    declaration: 'author-self-attestation' | 'not-involved-in-production'
  }
  sessionKind: 'text-adventure'
  routeEvents: ProductMainRouteEventEvidenceV1[]
  actionEvents: TextAdventureHumanPlaytestActionEvidenceV1[]
  eventStreamHash: string
  endingKey: string
  startedAt: number
  completedAt: number
  elapsedMs: number
  choiceCount: number
  actionCount: number
  meaningfulActionCount: number
  dialogueActionCount: number
  thresholds: {
    targetPlayMinutes: number
    minimumElapsedMs: number
    maximumElapsedMs: number
    minimumChoiceCount: number
    minimumActionCount: number
  }
  environment: ProductPlaythroughBrowserEnvironmentV1
  assessment: TextAdventureHumanPlaytestAssessmentV1
  confirmedAt: number
  passed: boolean
  sessionEvidenceHash: string
}

export interface TextAdventureHumanPlaytestCoverageEvidenceV1 {
  schema: 'storyforge.text-adventure-human-playtest-coverage-evidence'
  version: 1
  buildNumber: number
  packageHash: string
  previewHash: string
  briefHash: string
  sessions: TextAdventureHumanPlaytestSessionEvidenceV1[]
  authorSessionEvidenceHash: string | null
  independentPlayerSessionEvidenceHash: string | null
  passed: boolean
}

export interface VerifiedTextAdventureHumanPlaytestGateV1 {
  row: ProductQualityGateReceiptRecordV1
  gateReceipt: ProductQualityGateReceiptV1
  evidence: TextAdventureHumanPlaytestCoverageEvidenceV1
}

export interface ProductMediaRuntimeAssetEvidenceV1 {
  assetKey: string
  contentHash: string
  mimeType: string
  mediaClass: 'image' | 'audio' | 'unsupported'
  status: 'decoded' | 'failed'
  decodedWidth: number | null
  decodedHeight: number | null
  decodedDurationMs: number | null
  decodedHasAlpha: boolean | null
  decodedChannelCount: number | null
  decodedSampleRateHz: number | null
  integratedLufs: number | null
  truePeakDbtp: number | null
  loopSeamDbfs: number | null
  policyFailures: string[]
  failureCode: string | null
}

export interface ProductMediaRuntimeMeasurementV1 {
  assets: ProductMediaRuntimeAssetEvidenceV1[]
  environment: ProductPlaythroughBrowserEnvironmentV1
  measuredAt: number
}

export interface ProductMediaRuntimeEvidenceV1 extends ProductMediaRuntimeMeasurementV1 {
  schema: 'storyforge.product-media-runtime-evidence'
  version: 2
  packageHash: string
  previewHash: string
  briefHash: string
  qualityProfile: 'prototype' | 'internal' | 'commercial-candidate'
  passed: boolean
}

export interface VerifiedProductMediaRuntimeGateV1 {
  row: ProductQualityGateReceiptRecordV1
  gateReceipt: ProductQualityGateReceiptV1
  evidence: ProductMediaRuntimeEvidenceV1
}

export interface TextAdventureHumanVisualDecisionV1 {
  assetKey: string
  decision: 'approved' | 'rejected'
  note: string
}

export interface TextAdventureHumanVisualReviewEvidenceV1 {
  schema: 'storyforge.text-adventure-human-visual-review-evidence'
  version: 1
  buildNumber: number
  packageHash: string
  previewHash: string
  briefHash: string
  mediaAuditHash: string
  visualReviewHash: string
  assets: Array<{
    assetKey: string
    artifactKey: string
    contentHash: string
    blobContentHash: string
    mimeType: string
    decision: 'approved' | 'rejected'
    note: string
  }>
  confirmedAt: number
  passed: boolean
}

export interface VerifiedTextAdventureHumanVisualReviewGateV1 {
  row: ProductQualityGateReceiptRecordV1
  gateReceipt: ProductQualityGateReceiptV1
  evidence: TextAdventureHumanVisualReviewEvidenceV1
}

export interface CompletedProductBuildPlaythroughV1 {
  sessionId: number
  sessionKind: ProductRuntimeKind
  endingKey: string
  choiceCount: number
  actionCount: number
  meaningfulActionCount: number
  dialogueActionCount: number
  startedAt: number
  completedAt: number
  elapsedMs: number
  eventStreamHash: string
}

export interface PortableProductQualityGateBindingV1 {
  buildNumber: number
  packageHash: string
  previewHash: string
  briefHash: string
  targetPlayMinutes: number
  humanVisual?: {
    mediaAuditHash: string
    visualReviewHash: string
    assets: Array<{
      assetKey: string
      artifactKey: string
      contentHash: string
      blobContentHash: string
      mimeType: string
      byteSize: number
    }>
  }
}

export interface VerifiedPortableProductQualityGateV1 {
  gateReceipt: ProductQualityGateReceiptV1
  evidence: ProductBrowserPerformanceEvidenceV1
    | ProductMainRoutePlaythroughEvidenceV1
    | TextAdventureHumanPlaytestCoverageEvidenceV1
    | ProductMediaRuntimeEvidenceV1
    | TextAdventureHumanVisualReviewEvidenceV1
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_ce7b8112d64d84bff93d81a6", `[product-quality-receipt] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_bed33038436238695fbf0a28",`${sfDetailP02} 字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function boundedText(value: unknown, label: string | SfProjectCopyFragment, maximum = 500): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function hashArray(value: unknown, label: string | SfProjectCopyFragment, maximum = 100): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  const hashes = value.map(item => {
    if (typeof item !== 'string' || !isSha256Hash(item)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_7bb4ba249feb8fb4a1f5a09c",`${sfDetailP05} 含无效 hash`,{p0:sfDetailP05}))(sfCopyParameter(label)))
    return item
  })
  if (new Set(hashes).size !== hashes.length) fail(((sfDetailP06)=>new SfProjectCopyText("/source_d02bd29b797e58f877f62b2f",`${sfDetailP06} 不能重复`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return hashes
}

function textArray(value: unknown, label: string | SfProjectCopyFragment, maximum = 100): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP07)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP07} 无效`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  const values = value.map(item => boundedText(item, label, 2_000))
  if (new Set(values).size !== values.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_d02bd29b797e58f877f62b2f",`${sfDetailP08} 不能重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return values
}

function positiveInteger(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isInteger(value) || Number(value) < 1) fail(((sfDetailP09)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP09} 无效`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return Number(value)
}

function nullableStableText(value: unknown, label: string | SfProjectCopyFragment): string | null {
  return value == null ? null : boundedText(value, label, 500)
}

function optionalBoundedText(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000): string {
  if (typeof value !== 'string' || value.length > maximum) fail(((sfDetailP010)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP010} 无效`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function boundedInteger(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP011)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP011} 无效`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return Number(value)
}

function parsePlaythroughEnvironment(value: unknown): ProductPlaythroughBrowserEnvironmentV1 {
  const row = record(value, 'playthrough.environment')
  exactKeys(row, ['browserName', 'browserVersion', 'platform', 'viewport'], 'playthrough.environment')
  const viewport = record(row.viewport, 'playthrough.environment.viewport')
  exactKeys(viewport, ['width', 'height'], 'playthrough.environment.viewport')
  return {
    browserName: boundedText(row.browserName, 'browserName', 200),
    browserVersion: boundedText(row.browserVersion, 'browserVersion', 500),
    platform: boundedText(row.platform, 'platform', 200),
    viewport: {
      width: positiveInteger(viewport.width, 'viewport.width'),
      height: positiveInteger(viewport.height, 'viewport.height'),
    },
  }
}

function nullablePositiveInteger(value: unknown, label: string | SfProjectCopyFragment): number | null {
  if (value == null) return null
  return positiveInteger(value, label)
}

function nullableFiniteNumber(value: unknown, label: string | SfProjectCopyFragment): number | null {
  if (value == null) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1_000_000) fail(((sfDetailP012)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP012} 无效`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  return value
}

function parseMediaRuntimeEvidence(value: string | unknown): ProductMediaRuntimeEvidenceV1 {
  let raw: unknown = value
  if (typeof value === 'string') {
    try { raw = JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_5883030a441d0a4a65eeaf74",'媒资运行 measuredJson 不是合法 JSON')) }
  }
  const row = record(raw, new SfProjectCopyText("/source_cc6f4649d8132f3c69d8ff57",'media runtime evidence'))
  exactKeys(row, [
    'schema', 'version', 'packageHash', 'previewHash', 'briefHash', 'qualityProfile',
    'assets', 'environment', 'measuredAt', 'passed',
  ], new SfProjectCopyText("/source_cc6f4649d8132f3c69d8ff57",'media runtime evidence'))
  if (row.schema !== 'storyforge.product-media-runtime-evidence' || row.version !== 2
    || !isSha256Hash(row.packageHash) || !isSha256Hash(row.previewHash) || !isSha256Hash(row.briefHash)
    || !['prototype', 'internal', 'commercial-candidate'].includes(String(row.qualityProfile))
    || !Array.isArray(row.assets) || row.assets.length < 1 || row.assets.length > 10_000
    || typeof row.passed !== 'boolean') fail(new SfProjectCopyText("/source_05b0e8f169e078e1848f66f3",'媒资运行 evidence 基础字段无效'))
  const assets: ProductMediaRuntimeAssetEvidenceV1[] = row.assets.map((value, index) => {
    const item = record(value, `media.assets[${index}]`)
    exactKeys(item, [
      'assetKey', 'contentHash', 'mimeType', 'mediaClass', 'status', 'decodedWidth',
      'decodedHeight', 'decodedDurationMs', 'decodedHasAlpha', 'decodedChannelCount',
      'decodedSampleRateHz', 'integratedLufs', 'truePeakDbtp', 'loopSeamDbfs',
      'policyFailures', 'failureCode',
    ], `media.assets[${index}]`)
    if (!isSha256Hash(item.contentHash)
      || !['image', 'audio', 'unsupported'].includes(String(item.mediaClass))
      || !['decoded', 'failed'].includes(String(item.status))) fail(((sfDetailP013)=>new SfProjectCopyText("/source_63a7369bcc96503ad7c82e58",`media.assets[${sfDetailP013}] 基础字段无效`,{p0:sfDetailP013}))(sfCopyParameter(index)))
    const mediaClass = item.mediaClass as ProductMediaRuntimeAssetEvidenceV1['mediaClass']
    const status = item.status as ProductMediaRuntimeAssetEvidenceV1['status']
    const decodedWidth = nullablePositiveInteger(item.decodedWidth, `media.assets[${index}].decodedWidth`)
    const decodedHeight = nullablePositiveInteger(item.decodedHeight, `media.assets[${index}].decodedHeight`)
    const decodedDurationMs = nullablePositiveInteger(item.decodedDurationMs, `media.assets[${index}].decodedDurationMs`)
    const decodedHasAlpha = item.decodedHasAlpha == null ? null : item.decodedHasAlpha
    if (decodedHasAlpha != null && typeof decodedHasAlpha !== 'boolean') fail(((sfDetailP014)=>new SfProjectCopyText("/source_7e7d86ce5638398e95506f27",`media.assets[${sfDetailP014}].decodedHasAlpha 无效`,{p0:sfDetailP014}))(sfCopyParameter(index)))
    const decodedChannelCount = nullablePositiveInteger(item.decodedChannelCount, `media.assets[${index}].decodedChannelCount`)
    const decodedSampleRateHz = nullablePositiveInteger(item.decodedSampleRateHz, `media.assets[${index}].decodedSampleRateHz`)
    const integratedLufs = nullableFiniteNumber(item.integratedLufs, `media.assets[${index}].integratedLufs`)
    const truePeakDbtp = nullableFiniteNumber(item.truePeakDbtp, `media.assets[${index}].truePeakDbtp`)
    const loopSeamDbfs = nullableFiniteNumber(item.loopSeamDbfs, `media.assets[${index}].loopSeamDbfs`)
    const policyFailures = textArray(item.policyFailures, `media.assets[${index}].policyFailures`, 30).sort()
    const failureCode = item.failureCode == null ? null : boundedText(item.failureCode, `media.assets[${index}].failureCode`, 100)
    if (status === 'decoded' && (failureCode != null
      || mediaClass === 'unsupported'
      || mediaClass === 'image' && (decodedWidth == null || decodedHeight == null || decodedDurationMs != null
        || decodedHasAlpha == null || decodedChannelCount != null || decodedSampleRateHz != null
        || integratedLufs != null || truePeakDbtp != null || loopSeamDbfs != null)
      || mediaClass === 'audio' && (decodedDurationMs == null || decodedWidth != null || decodedHeight != null
        || decodedHasAlpha != null || decodedChannelCount == null || decodedSampleRateHz == null
        || integratedLufs == null || truePeakDbtp == null || loopSeamDbfs == null))) {
      fail(((sfDetailP015)=>new SfProjectCopyText("/source_8a0af62322730a04af7b5ce4",`media.assets[${sfDetailP015}] decoded 证据不闭合`,{p0:sfDetailP015}))(sfCopyParameter(index)))
    }
    if (status === 'failed' && (!failureCode || policyFailures.length > 0
      || decodedWidth != null || decodedHeight != null || decodedDurationMs != null || decodedHasAlpha != null
      || decodedChannelCount != null || decodedSampleRateHz != null || integratedLufs != null
      || truePeakDbtp != null || loopSeamDbfs != null)) {
      fail(((sfDetailP016)=>new SfProjectCopyText("/source_136da0ae0a77d6ea528e2df2",`media.assets[${sfDetailP016}] failed 证据不闭合`,{p0:sfDetailP016}))(sfCopyParameter(index)))
    }
    return {
      assetKey: boundedText(item.assetKey, `media.assets[${index}].assetKey`, 500),
      contentHash: item.contentHash,
      mimeType: boundedText(item.mimeType, `media.assets[${index}].mimeType`, 200).toLowerCase(),
      mediaClass, status, decodedWidth, decodedHeight, decodedDurationMs, decodedHasAlpha,
      decodedChannelCount, decodedSampleRateHz, integratedLufs, truePeakDbtp, loopSeamDbfs,
      policyFailures, failureCode,
    }
  })
  if (new Set(assets.map(asset => asset.assetKey)).size !== assets.length
    || [...assets].sort((left, right) => left.assetKey.localeCompare(right.assetKey))
      .some((asset, index) => asset.assetKey !== assets[index].assetKey)) fail(new SfProjectCopyText("/source_109dd73e5992d777856ca167",'媒资运行 evidence 必须按唯一 assetKey 排序'))
  const passed = assets.every(asset => asset.status === 'decoded' && asset.policyFailures.length === 0)
  if (row.passed !== passed) fail(new SfProjectCopyText("/source_68b809ac63c0c532bdc19c5e",'媒资运行 evidence passed 与逐项结果不一致'))
  return {
    schema: 'storyforge.product-media-runtime-evidence', version: 2,
    packageHash: row.packageHash, previewHash: row.previewHash, briefHash: row.briefHash,
    qualityProfile: row.qualityProfile as ProductMediaRuntimeEvidenceV1['qualityProfile'],
    assets, environment: parsePlaythroughEnvironment(row.environment),
    measuredAt: positiveInteger(row.measuredAt, 'media.measuredAt'), passed,
  }
}

export function parseTextAdventureHumanVisualReviewEvidenceV1(
  value: string | unknown,
): TextAdventureHumanVisualReviewEvidenceV1 {
  let raw: unknown = value
  if (typeof value === 'string') {
    try { raw = JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_dd390f2a858ff55b96dfdc2d",'文字冒险人工审图 measuredJson 不是合法 JSON')) }
  }
  const row = record(raw, new SfProjectCopyText("/source_cdafdd4278dd023a23fed59d",'text adventure human visual review evidence'))
  exactKeys(row, [
    'schema', 'version', 'buildNumber', 'packageHash', 'previewHash', 'briefHash',
    'mediaAuditHash', 'visualReviewHash', 'assets', 'confirmedAt', 'passed',
  ], new SfProjectCopyText("/source_cdafdd4278dd023a23fed59d",'text adventure human visual review evidence'))
  if (row.schema !== 'storyforge.text-adventure-human-visual-review-evidence' || row.version !== 1
    || !isSha256Hash(row.packageHash) || !isSha256Hash(row.previewHash) || !isSha256Hash(row.briefHash)
    || !isSha256Hash(row.mediaAuditHash) || !isSha256Hash(row.visualReviewHash)
    || !Array.isArray(row.assets) || row.assets.length < 1 || row.assets.length > 200
    || typeof row.passed !== 'boolean') fail(new SfProjectCopyText("/source_c2f34880a6411c2b70c5fbac",'文字冒险人工审图 evidence 基础字段无效'))
  const assets: TextAdventureHumanVisualReviewEvidenceV1['assets'] = row.assets.map((value, index) => {
    const item = record(value, `humanVisual.assets[${index}]`)
    exactKeys(item, [
      'assetKey', 'artifactKey', 'contentHash', 'blobContentHash', 'mimeType', 'decision', 'note',
    ], `humanVisual.assets[${index}]`)
    if (!isSha256Hash(item.contentHash) || !isSha256Hash(item.blobContentHash)
      || item.contentHash !== item.blobContentHash
      || !['approved', 'rejected'].includes(String(item.decision))
      || typeof item.note !== 'string' || item.note.length > 2_000) {
      fail(((sfDetailP017)=>new SfProjectCopyText("/source_d26d0e4859c57ff107ccca7e",`humanVisual.assets[${sfDetailP017}] 无效`,{p0:sfDetailP017}))(sfCopyParameter(index)))
    }
    const note = item.note.trim().normalize('NFC')
    const decision = item.decision as 'approved' | 'rejected'
    if (decision === 'rejected' && !note) fail(((sfDetailP018)=>new SfProjectCopyText("/source_ba033bdc28ccf2af4674c45b",`humanVisual.assets[${sfDetailP018}] 退回时必须说明原因`,{p0:sfDetailP018}))(sfCopyParameter(index)))
    const mimeType = boundedText(item.mimeType, `humanVisual.assets[${index}].mimeType`, 200).toLowerCase()
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) {
      fail(((sfDetailP019)=>new SfProjectCopyText("/source_87b5486523c7fd6ae0994bf9",`humanVisual.assets[${sfDetailP019}].mimeType 不是可审查图片`,{p0:sfDetailP019}))(sfCopyParameter(index)))
    }
    return {
      assetKey: boundedText(item.assetKey, `humanVisual.assets[${index}].assetKey`, 500),
      artifactKey: boundedText(item.artifactKey, `humanVisual.assets[${index}].artifactKey`, 500),
      contentHash: item.contentHash,
      blobContentHash: item.blobContentHash,
      mimeType,
      decision,
      note,
    }
  })
  if (new Set(assets.map(asset => asset.assetKey)).size !== assets.length
    || new Set(assets.map(asset => asset.artifactKey)).size !== assets.length
    || [...assets].sort((left, right) => left.assetKey.localeCompare(right.assetKey))
      .some((asset, index) => canonicalProductProductionJsonV2(asset) !== canonicalProductProductionJsonV2(assets[index]))) {
    fail(new SfProjectCopyText("/source_366211dec57eb4b8280816ec",'文字冒险人工审图图片必须唯一并按 assetKey 排序'))
  }
  const passed = assets.every(asset => asset.decision === 'approved')
  if (row.passed !== passed) fail(new SfProjectCopyText("/source_20684b4156728e4ac52f3ca4",'文字冒险人工审图 passed 不是由逐图决定派生'))
  return {
    schema: 'storyforge.text-adventure-human-visual-review-evidence', version: 1,
    buildNumber: positiveInteger(row.buildNumber, 'humanVisual.buildNumber'),
    packageHash: row.packageHash, previewHash: row.previewHash, briefHash: row.briefHash,
    mediaAuditHash: row.mediaAuditHash, visualReviewHash: row.visualReviewHash,
    assets, confirmedAt: positiveInteger(row.confirmedAt, 'humanVisual.confirmedAt'), passed,
  }
}

function parseRouteEvents(value: unknown): ProductMainRouteEventEvidenceV1[] {
  if (!Array.isArray(value) || value.length < 3 || value.length > 10_000) fail(new SfProjectCopyText("/source_51e423d017624d7b2ec92312",'routeEvents 数量无效'))
  const events = value.map((candidate, index) => {
    const row = record(candidate, `routeEvents[${index}]`)
    exactKeys(row, [
      'kind', 'sequence', 'nodeKey', 'fromNodeKey', 'choiceKey', 'toNodeKey',
      'endingKey', 'payloadHash', 'createdAt',
    ], `routeEvents[${index}]`)
    if (!['started', 'choice', 'ending'].includes(String(row.kind)) || !isSha256Hash(row.payloadHash)) {
      fail(((sfDetailP020)=>new SfProjectCopyText("/source_af157f5dbd47316d9346bd13",`routeEvents[${sfDetailP020}] 基础字段无效`,{p0:sfDetailP020}))(sfCopyParameter(index)))
    }
    return {
      kind: row.kind as ProductMainRouteEventEvidenceV1['kind'],
      sequence: positiveInteger(row.sequence, `routeEvents[${index}].sequence`),
      nodeKey: nullableStableText(row.nodeKey, `routeEvents[${index}].nodeKey`),
      fromNodeKey: nullableStableText(row.fromNodeKey, `routeEvents[${index}].fromNodeKey`),
      choiceKey: nullableStableText(row.choiceKey, `routeEvents[${index}].choiceKey`),
      toNodeKey: nullableStableText(row.toNodeKey, `routeEvents[${index}].toNodeKey`),
      endingKey: nullableStableText(row.endingKey, `routeEvents[${index}].endingKey`),
      payloadHash: row.payloadHash,
      createdAt: positiveInteger(row.createdAt, `routeEvents[${index}].createdAt`),
    }
  })
  if (events.some((event, index) => index > 0 && event.sequence <= events[index - 1].sequence)) {
    fail(new SfProjectCopyText("/source_9794d9a8f26de5fbbd5c9c7b",'routeEvents sequence 必须严格递增'))
  }
  if (events[0].kind !== 'started' || !events[0].nodeKey
    || events[0].fromNodeKey != null || events[0].choiceKey != null
    || events[0].toNodeKey != null || events[0].endingKey != null) fail(new SfProjectCopyText("/source_8ab1051d65b328ef3961ffa6",'routeEvents 起点无效'))
  const ending = events[events.length - 1]
  if (ending.kind !== 'ending' || !ending.endingKey
    || ending.nodeKey != null || ending.fromNodeKey != null || ending.choiceKey != null
    || ending.toNodeKey != null) fail(new SfProjectCopyText("/source_abd69b4ba8a28495a035af2f",'routeEvents 结局无效'))
  let currentNodeKey = events[0].nodeKey
  for (const [index, event] of events.slice(1, -1).entries()) {
    if (event.kind !== 'choice' || event.nodeKey != null || event.endingKey != null
      || !event.fromNodeKey || !event.choiceKey || !event.toNodeKey
      || event.fromNodeKey !== currentNodeKey) fail(((sfDetailP021)=>new SfProjectCopyText("/source_197cf8a166d9889e172d8d02",`routeEvents 选择链断裂:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(index + 1)))
    currentNodeKey = event.toNodeKey
  }
  if (ending.endingKey !== currentNodeKey) fail(new SfProjectCopyText("/source_0d1206f0bcf75c7fa8b641b1",'routeEvents 结局与最后选择不一致'))
  return events
}

function parsePlaythroughEvidence(value: string | unknown): ProductMainRoutePlaythroughEvidenceV1 {
  let raw: unknown = value
  if (typeof value === 'string') {
    try { raw = JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_6bf3bc76557279346954e269",'主路线 measuredJson 不是合法 JSON')) }
  }
  const row = record(raw, new SfProjectCopyText("/source_7899b1fc508b23f4ea21fcbc",'playthrough evidence'))
  exactKeys(row, [
    'schema', 'version', 'packageHash', 'previewHash', 'runtimeSourceHash', 'sessionKind',
    'routeEvents', 'eventStreamHash', 'choiceCount', 'endingKey', 'environment', 'confirmation',
  ], new SfProjectCopyText("/source_7899b1fc508b23f4ea21fcbc",'playthrough evidence'))
  const sessionKinds = new Set<ProductRuntimeKind>(PRODUCT_RUNTIME_KINDS)
  if (row.schema !== 'storyforge.product-main-route-playthrough-evidence' || row.version !== 1
    || !isSha256Hash(row.packageHash) || !isSha256Hash(row.previewHash)
    || !isSha256Hash(row.runtimeSourceHash) || !isSha256Hash(row.eventStreamHash)
    || typeof row.sessionKind !== 'string'
    || !sessionKinds.has(row.sessionKind as ProductRuntimeKind)) fail(new SfProjectCopyText("/source_48b23787e094de30df5b7a84",'主路线 evidence 基础字段无效'))
  const routeEvents = parseRouteEvents(row.routeEvents)
  const confirmation = record(row.confirmation, 'playthrough.confirmation')
  exactKeys(confirmation, ['kind', 'confirmedAt'], 'playthrough.confirmation')
  if (confirmation.kind !== 'author-confirmed-main-route') fail(new SfProjectCopyText("/source_2f01a513ce892585edb9562a",'主路线缺少作者明确确认'))
  const choiceCount = positiveInteger(row.choiceCount, 'playthrough.choiceCount')
  if (choiceCount !== routeEvents.filter(event => event.kind === 'choice').length) fail(new SfProjectCopyText("/source_86b3ddcb4a034403b6414e6c",'choiceCount 与路线事件不一致'))
  const endingKey = boundedText(row.endingKey, 'playthrough.endingKey')
  if (routeEvents[routeEvents.length - 1].endingKey !== endingKey) fail(new SfProjectCopyText("/source_b411450c9bb1776eec14e57b",'endingKey 与路线事件不一致'))
  return {
    schema: 'storyforge.product-main-route-playthrough-evidence', version: 1,
    packageHash: row.packageHash, previewHash: row.previewHash,
    runtimeSourceHash: row.runtimeSourceHash, sessionKind: row.sessionKind as ProductRuntimeKind,
    routeEvents, eventStreamHash: row.eventStreamHash, choiceCount, endingKey,
    environment: parsePlaythroughEnvironment(row.environment),
    confirmation: {
      kind: 'author-confirmed-main-route',
      confirmedAt: positiveInteger(confirmation.confirmedAt, 'playthrough.confirmation.confirmedAt'),
    },
  }
}

function parseHumanPlaytestActionEvents(value: unknown): TextAdventureHumanPlaytestActionEvidenceV1[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 10_000) fail(new SfProjectCopyText("/source_a9b1bce466f4e1242f902dd5",'human playtest actionEvents 无效'))
  const kinds = new Set(['look', 'move', 'talk', 'take', 'give', 'use', 'inspect', 'attempt', 'rest', 'quest-action'])
  const outcomes = new Set(['success', 'costly-success', 'failure', 'not-attempted'])
  const actions = value.map((item, index) => {
    const row = record(item, ((sfDetailP022)=>new SfProjectCopyText("/source_aa355e6710385f96db36b892",`human playtest actionEvents[${sfDetailP022}]`,{p0:sfDetailP022}))(sfCopyParameter(index)))
    exactKeys(row, [
      'sequence', 'commandId', 'actionKey', 'kind', 'outcome', 'payloadHash', 'createdAt',
    ], ((sfDetailP023)=>new SfProjectCopyText("/source_aa355e6710385f96db36b892",`human playtest actionEvents[${sfDetailP023}]`,{p0:sfDetailP023}))(sfCopyParameter(index)))
    if (!kinds.has(String(row.kind)) || !outcomes.has(String(row.outcome)) || !isSha256Hash(row.payloadHash)) {
      fail(((sfDetailP024)=>new SfProjectCopyText("/source_ef8f370b8656d398fadb3d30",`human playtest actionEvents[${sfDetailP024}] 基础字段无效`,{p0:sfDetailP024}))(sfCopyParameter(index)))
    }
    return {
      sequence: positiveInteger(row.sequence, ((sfDetailP025)=>new SfProjectCopyText("/source_9c656c8c27d732d346590453",`human playtest actionEvents[${sfDetailP025}].sequence`,{p0:sfDetailP025}))(sfCopyParameter(index))),
      commandId: boundedText(row.commandId, ((sfDetailP026)=>new SfProjectCopyText("/source_7c491f94c871c4534a5a0ef9",`human playtest actionEvents[${sfDetailP026}].commandId`,{p0:sfDetailP026}))(sfCopyParameter(index)), 500),
      actionKey: boundedText(row.actionKey, ((sfDetailP027)=>new SfProjectCopyText("/source_a95dbfa30cb20845200b58a0",`human playtest actionEvents[${sfDetailP027}].actionKey`,{p0:sfDetailP027}))(sfCopyParameter(index)), 500),
      kind: row.kind as TextAdventureHumanPlaytestActionEvidenceV1['kind'],
      outcome: row.outcome as TextAdventureHumanPlaytestActionEvidenceV1['outcome'],
      payloadHash: row.payloadHash as string,
      createdAt: positiveInteger(row.createdAt, ((sfDetailP028)=>new SfProjectCopyText("/source_f15e901a40ee13e88b5fb7eb",`human playtest actionEvents[${sfDetailP028}].createdAt`,{p0:sfDetailP028}))(sfCopyParameter(index))),
    }
  })
  if (actions.some((action, index) => index > 0 && action.sequence <= actions[index - 1].sequence)) {
    fail(new SfProjectCopyText("/source_3bff57a81f2bafdbca27d314",'human playtest actionEvents sequence 必须严格递增'))
  }
  return actions
}

function parseHumanPlaytestAssessment(value: unknown): TextAdventureHumanPlaytestAssessmentV1 {
  const row = record(value, new SfProjectCopyText("/source_6a803d65ded2d8bcd308b1fd",'human playtest assessment'))
  exactKeys(row, ['ratings', 'blockingIssues', 'feedback', 'note'], new SfProjectCopyText("/source_6a803d65ded2d8bcd308b1fd",'human playtest assessment'))
  const ratings = record(row.ratings, new SfProjectCopyText("/source_a6b94ccb6276d0b4bb10471d",'human playtest ratings'))
  exactKeys(ratings, ['comprehension', 'pacing', 'agency', 'emotionalImpact'], new SfProjectCopyText("/source_a6b94ccb6276d0b4bb10471d",'human playtest ratings'))
  const feedback = record(row.feedback, new SfProjectCopyText("/source_766b7a511f3ef198b3a5f3c9",'human playtest feedback'))
  exactKeys(feedback, [
    'comprehensionObstacles', 'boringMoments', 'errors', 'choiceExperience', 'endingFeedback',
  ], new SfProjectCopyText("/source_766b7a511f3ef198b3a5f3c9",'human playtest feedback'))
  return {
    ratings: {
      comprehension: boundedInteger(ratings.comprehension, 'ratings.comprehension', 1, 5),
      pacing: boundedInteger(ratings.pacing, 'ratings.pacing', 1, 5),
      agency: boundedInteger(ratings.agency, 'ratings.agency', 1, 5),
      emotionalImpact: boundedInteger(ratings.emotionalImpact, 'ratings.emotionalImpact', 1, 5),
    },
    blockingIssues: textArray(row.blockingIssues, new SfProjectCopyText("/source_b21b07dbbc21606ae15e57d5",'human playtest blockingIssues'), 50),
    feedback: {
      comprehensionObstacles: boundedText(feedback.comprehensionObstacles, 'feedback.comprehensionObstacles', 2_000),
      boringMoments: boundedText(feedback.boringMoments, 'feedback.boringMoments', 2_000),
      errors: boundedText(feedback.errors, 'feedback.errors', 2_000),
      choiceExperience: boundedText(feedback.choiceExperience, 'feedback.choiceExperience', 2_000),
      endingFeedback: boundedText(feedback.endingFeedback, 'feedback.endingFeedback', 2_000),
    },
    note: optionalBoundedText(row.note, new SfProjectCopyText("/source_135d0047c1a5ca79f901def5",'human playtest note'), 4_000),
  }
}

function humanPlaytestSessionPassed(
  session: Pick<TextAdventureHumanPlaytestSessionEvidenceV1,
    'elapsedMs' | 'choiceCount' | 'meaningfulActionCount' | 'thresholds' | 'assessment'>,
): boolean {
  return session.elapsedMs >= session.thresholds.minimumElapsedMs
    && session.elapsedMs <= session.thresholds.maximumElapsedMs
    && session.choiceCount >= session.thresholds.minimumChoiceCount
    && session.meaningfulActionCount >= session.thresholds.minimumActionCount
    && Object.values(session.assessment.ratings).every(score => score >= 3)
    && session.assessment.blockingIssues.length === 0
}

function parseHumanPlaytestSession(value: unknown, index: number): TextAdventureHumanPlaytestSessionEvidenceV1 {
  const label = `human playtest sessions[${index}]`
  const row = record(value, label)
  exactKeys(row, [
    'participantRole', 'participant', 'sessionKind', 'routeEvents', 'actionEvents', 'eventStreamHash', 'endingKey',
    'startedAt', 'completedAt', 'elapsedMs', 'choiceCount', 'actionCount', 'meaningfulActionCount', 'dialogueActionCount',
    'thresholds', 'environment', 'assessment', 'confirmedAt', 'passed', 'sessionEvidenceHash',
  ], label)
  if (!['author', 'independent-player'].includes(String(row.participantRole))
    || row.sessionKind !== 'text-adventure' || !isSha256Hash(row.eventStreamHash)
    || !isSha256Hash(row.sessionEvidenceHash) || typeof row.passed !== 'boolean') fail(((sfDetailP029)=>new SfProjectCopyText("/source_0ea42e5acd9225618d0fc37e",`${sfDetailP029} 基础字段无效`,{p0:sfDetailP029}))(sfCopyParameter(label)))
  const routeEvents = parseRouteEvents(row.routeEvents)
  const actionEvents = parseHumanPlaytestActionEvents(row.actionEvents)
  const participantRow = record(row.participant, sfCopyPath(["",".participant"],[sfCopyParameter(label)]))
  exactKeys(participantRow, ['label', 'declaration'], sfCopyPath(["",".participant"],[sfCopyParameter(label)]))
  const participant = {
    label: boundedText(participantRow.label, sfCopyPath(["",".participant.label"],[sfCopyParameter(label)]), 200),
    declaration: participantRow.declaration as TextAdventureHumanPlaytestSessionEvidenceV1['participant']['declaration'],
  }
  if (participant.declaration !== (row.participantRole === 'author'
    ? 'author-self-attestation' : 'not-involved-in-production')) fail(((sfDetailP030)=>new SfProjectCopyText("/source_98197fec9600c7fe24908ea1",`${sfDetailP030} 身份声明与角色不一致`,{p0:sfDetailP030}))(sfCopyParameter(label)))
  const thresholdsRow = record(row.thresholds, sfCopyPath(["",".thresholds"],[sfCopyParameter(label)]))
  exactKeys(thresholdsRow, [
    'targetPlayMinutes', 'minimumElapsedMs', 'maximumElapsedMs', 'minimumChoiceCount', 'minimumActionCount',
  ], sfCopyPath(["",".thresholds"],[sfCopyParameter(label)]))
  const thresholds = {
    targetPlayMinutes: boundedInteger(thresholdsRow.targetPlayMinutes, sfCopyPath(["",".targetPlayMinutes"],[sfCopyParameter(label)]), 1, 100_000),
    minimumElapsedMs: positiveInteger(thresholdsRow.minimumElapsedMs, sfCopyPath(["",".minimumElapsedMs"],[sfCopyParameter(label)])),
    maximumElapsedMs: positiveInteger(thresholdsRow.maximumElapsedMs, sfCopyPath(["",".maximumElapsedMs"],[sfCopyParameter(label)])),
    minimumChoiceCount: positiveInteger(thresholdsRow.minimumChoiceCount, sfCopyPath(["",".minimumChoiceCount"],[sfCopyParameter(label)])),
    minimumActionCount: positiveInteger(thresholdsRow.minimumActionCount, sfCopyPath(["",".minimumActionCount"],[sfCopyParameter(label)])),
  }
  if (thresholds.maximumElapsedMs < thresholds.minimumElapsedMs) fail(((sfDetailP031)=>new SfProjectCopyText("/source_b6412079cf520a3bcb128d5e",`${sfDetailP031} 时长阈值顺序无效`,{p0:sfDetailP031}))(sfCopyParameter(label)))
  const expectedThresholds = {
    targetPlayMinutes: thresholds.targetPlayMinutes,
    minimumElapsedMs: Math.max(60_000, Math.round(thresholds.targetPlayMinutes * 60_000 * 0.75)),
    maximumElapsedMs: Math.max(60_000, Math.round(thresholds.targetPlayMinutes * 60_000 * 1.25)),
    minimumChoiceCount: Math.max(2, Math.ceil(thresholds.targetPlayMinutes / 6)),
    minimumActionCount: Math.max(6, Math.ceil(thresholds.targetPlayMinutes / 4)),
  }
  if (canonicalProductProductionJsonV2(thresholds) !== canonicalProductProductionJsonV2(expectedThresholds)) {
    fail(((sfDetailP032)=>new SfProjectCopyText("/source_d718511cacdd77875d928692",`${sfDetailP032} 阈值不是策略确定性派生值`,{p0:sfDetailP032}))(sfCopyParameter(label)))
  }
  const startedAt = positiveInteger(row.startedAt, sfCopyPath(["",".startedAt"],[sfCopyParameter(label)]))
  const completedAt = positiveInteger(row.completedAt, sfCopyPath(["",".completedAt"],[sfCopyParameter(label)]))
  const elapsedMs = boundedInteger(row.elapsedMs, sfCopyPath(["",".elapsedMs"],[sfCopyParameter(label)]), 1, Number.MAX_SAFE_INTEGER)
  const choiceCount = positiveInteger(row.choiceCount, sfCopyPath(["",".choiceCount"],[sfCopyParameter(label)]))
  const actionCount = positiveInteger(row.actionCount, sfCopyPath(["",".actionCount"],[sfCopyParameter(label)]))
  const meaningfulActionCount = positiveInteger(row.meaningfulActionCount, sfCopyPath(["",".meaningfulActionCount"],[sfCopyParameter(label)]))
  const dialogueActionCount = boundedInteger(row.dialogueActionCount, sfCopyPath(["",".dialogueActionCount"],[sfCopyParameter(label)]), 0, 10_000)
  const endingKey = boundedText(row.endingKey, sfCopyPath(["",".endingKey"],[sfCopyParameter(label)]), 500)
  const assessment = parseHumanPlaytestAssessment(row.assessment)
  const session: TextAdventureHumanPlaytestSessionEvidenceV1 = {
    participantRole: row.participantRole as TextAdventureHumanPlaytestParticipantRoleV1,
    participant, sessionKind: 'text-adventure', routeEvents, actionEvents,
    eventStreamHash: row.eventStreamHash as string, endingKey,
    startedAt, completedAt, elapsedMs, choiceCount, actionCount, meaningfulActionCount, dialogueActionCount,
    thresholds, environment: parsePlaythroughEnvironment(row.environment), assessment,
    confirmedAt: positiveInteger(row.confirmedAt, sfCopyPath(["",".confirmedAt"],[sfCopyParameter(label)])),
    passed: row.passed as boolean, sessionEvidenceHash: row.sessionEvidenceHash as string,
  }
  if (completedAt <= startedAt || elapsedMs !== completedAt - startedAt || session.confirmedAt < completedAt
    || routeEvents[0].createdAt !== startedAt || routeEvents[routeEvents.length - 1].createdAt !== completedAt
    || routeEvents[routeEvents.length - 1].endingKey !== endingKey
    || choiceCount !== routeEvents.filter(event => event.kind === 'choice').length
    || actionCount !== actionEvents.length
    || meaningfulActionCount !== new Set(actionEvents.filter(event => event.outcome !== 'not-attempted')
      .map(event => event.actionKey)).size
    || dialogueActionCount !== actionEvents.filter(event => event.kind === 'talk').length
    || new Set([...routeEvents, ...actionEvents].map(event => event.sequence)).size !== routeEvents.length + actionEvents.length
    || [...routeEvents, ...actionEvents].some(event => event.createdAt < startedAt || event.createdAt > completedAt)
    || row.passed !== humanPlaytestSessionPassed(session)) fail(((sfDetailP033)=>new SfProjectCopyText("/source_4c31f47ca92c1f96c26a5b39",`${sfDetailP033} 计数、时序或通过判定不一致`,{p0:sfDetailP033}))(sfCopyParameter(label)))
  return session
}

function latestHumanSession(
  sessions: TextAdventureHumanPlaytestSessionEvidenceV1[],
  role: TextAdventureHumanPlaytestParticipantRoleV1,
): TextAdventureHumanPlaytestSessionEvidenceV1 | null {
  return [...sessions].filter(session => session.participantRole === role)
    .sort((left, right) => right.confirmedAt - left.confirmedAt
      || right.sessionEvidenceHash.localeCompare(left.sessionEvidenceHash))[0] ?? null
}

function humanCoverageStatus(evidence: TextAdventureHumanPlaytestCoverageEvidenceV1): ProductQualityGateReceiptStatusV1 {
  const author = latestHumanSession(evidence.sessions, 'author')
  const independent = latestHumanSession(evidence.sessions, 'independent-player')
  if (author?.passed && independent?.passed && author.eventStreamHash !== independent.eventStreamHash) return 'passed'
  if (author && !author.passed || independent && !independent.passed) return 'failed'
  return 'needs-human'
}

export function parseTextAdventureHumanPlaytestCoverageEvidenceV1(
  value: string | unknown,
): TextAdventureHumanPlaytestCoverageEvidenceV1 {
  let raw: unknown = value
  if (typeof value === 'string') {
    try { raw = JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_5d15d9339aad8ef8cd776c8a",'真人试玩 measuredJson 不是合法 JSON')) }
  }
  const row = record(raw, new SfProjectCopyText("/source_50057d02155ed5379317672c",'human playtest coverage evidence'))
  exactKeys(row, [
    'schema', 'version', 'buildNumber', 'packageHash', 'previewHash', 'briefHash', 'sessions',
    'authorSessionEvidenceHash', 'independentPlayerSessionEvidenceHash', 'passed',
  ], new SfProjectCopyText("/source_50057d02155ed5379317672c",'human playtest coverage evidence'))
  if (row.schema !== 'storyforge.text-adventure-human-playtest-coverage-evidence' || row.version !== 1
    || !isSha256Hash(row.packageHash) || !isSha256Hash(row.previewHash) || !isSha256Hash(row.briefHash)
    || !Array.isArray(row.sessions) || row.sessions.length < 1 || row.sessions.length > 20
    || typeof row.passed !== 'boolean') fail(new SfProjectCopyText("/source_594237fa0b81ad4914cb5296",'真人试玩 coverage 基础字段无效'))
  const sessions = row.sessions.map(parseHumanPlaytestSession)
  if (new Set(sessions.map(session => session.sessionEvidenceHash)).size !== sessions.length
    || sessions.some((session, index) => index > 0 && (session.confirmedAt < sessions[index - 1].confirmedAt
      || session.confirmedAt === sessions[index - 1].confirmedAt
        && session.sessionEvidenceHash.localeCompare(sessions[index - 1].sessionEvidenceHash) <= 0))) {
    fail(new SfProjectCopyText("/source_374ab4776fa5ceaac6a4e2b8",'真人试玩 sessions 必须按确认时间和 hash 唯一排序'))
  }
  const author = latestHumanSession(sessions, 'author')
  const independent = latestHumanSession(sessions, 'independent-player')
  const authorHash = row.authorSessionEvidenceHash == null ? null : row.authorSessionEvidenceHash
  const independentHash = row.independentPlayerSessionEvidenceHash == null ? null : row.independentPlayerSessionEvidenceHash
  if ((authorHash != null && !isSha256Hash(authorHash)) || (independentHash != null && !isSha256Hash(independentHash))
    || authorHash !== (author?.sessionEvidenceHash ?? null)
    || independentHash !== (independent?.sessionEvidenceHash ?? null)) fail(new SfProjectCopyText("/source_5889f76aa98e622cf58544eb",'真人试玩最新角色会话指针无效'))
  const evidence: TextAdventureHumanPlaytestCoverageEvidenceV1 = {
    schema: 'storyforge.text-adventure-human-playtest-coverage-evidence', version: 1,
    buildNumber: positiveInteger(row.buildNumber, new SfProjectCopyText("/source_7e0ae218043ac7e285dfb369",'human playtest buildNumber')),
    packageHash: row.packageHash as string, previewHash: row.previewHash as string, briefHash: row.briefHash as string,
    sessions, authorSessionEvidenceHash: authorHash, independentPlayerSessionEvidenceHash: independentHash,
    passed: row.passed as boolean,
  }
  const expectedPassed = humanCoverageStatus(evidence) === 'passed'
  if (evidence.passed !== expectedPassed) fail(new SfProjectCopyText("/source_7423995908d2f834e31115f0",'真人试玩 coverage passed 派生不一致'))
  return evidence
}

export function parseProductQualityGateReceiptV1(value: string | unknown): ProductQualityGateReceiptV1 {
  let raw: unknown = value
  if (typeof value === 'string') {
    try { raw = JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_47fdb16063f392992ea7c93d",'receipt 不是合法 JSON')) }
  }
  const row = record(raw, 'receipt')
  exactKeys(row, [
    'schema', 'version', 'gateId', 'gateVersion', 'verifierId', 'verifierVersion', 'verifierKind',
    'inputHashes', 'environmentHash', 'measuredJson', 'status', 'thresholdProfileId',
    'thresholdProfileVersion', 'evidenceRefs', 'receiptHash', 'createdAt',
  ], 'receipt')
  const verifierKinds = new Set(['deterministic', 'browser-runtime', 'provider-review', 'human-evidence'])
  const statuses = new Set(['passed', 'failed', 'needs-human', 'waived', 'skipped'])
  if (row.schema !== 'storyforge.product-quality-gate-receipt' || row.version !== 1
    || !verifierKinds.has(String(row.verifierKind)) || !statuses.has(String(row.status))
    || (row.environmentHash != null && (typeof row.environmentHash !== 'string' || !isSha256Hash(row.environmentHash)))
    || typeof row.measuredJson !== 'string' || row.measuredJson.length < 2 || row.measuredJson.length > 5_000_000
    || typeof row.receiptHash !== 'string' || !isSha256Hash(row.receiptHash)
    || !Number.isInteger(row.createdAt) || Number(row.createdAt) < 1) fail(new SfProjectCopyText("/source_0a005c70c3aa8e2c96232181",'receipt 基础字段无效'))
  return {
    schema: 'storyforge.product-quality-gate-receipt', version: 1,
    gateId: boundedText(row.gateId, 'gateId'), gateVersion: boundedText(row.gateVersion, 'gateVersion'),
    verifierId: boundedText(row.verifierId, 'verifierId'), verifierVersion: boundedText(row.verifierVersion, 'verifierVersion'),
    verifierKind: row.verifierKind as ProductQualityGateReceiptV1['verifierKind'],
    inputHashes: hashArray(row.inputHashes, 'inputHashes'),
    environmentHash: row.environmentHash as string | null,
    measuredJson: row.measuredJson,
    status: row.status as ProductQualityGateReceiptStatusV1,
    thresholdProfileId: boundedText(row.thresholdProfileId, 'thresholdProfileId'),
    thresholdProfileVersion: boundedText(row.thresholdProfileVersion, 'thresholdProfileVersion'),
    evidenceRefs: textArray(row.evidenceRefs, 'evidenceRefs'),
    receiptHash: row.receiptHash,
    createdAt: Number(row.createdAt),
  }
}

async function verifyGateReceiptHash(receipt: ProductQualityGateReceiptV1): Promise<void> {
  const { receiptHash, ...body } = receipt
  if (await hashProductProductionValueV2(body) !== receiptHash) fail(new SfProjectCopyText("/source_6ba5ea3d2de5d37c7efb5bb6",'receiptHash 校验失败'))
}

/**
 * Replays the same verifier-specific checks used by local Build adoption, but
 * without Dexie ids. Community packages use this to prove their receipts in a
 * fresh browser before any import write occurs.
 */
export async function verifyPortableProductQualityGateReceiptV1(input: {
  receipt: string | unknown
  binding: PortableProductQualityGateBindingV1
}): Promise<VerifiedPortableProductQualityGateV1> {
  const gateReceipt = parseProductQualityGateReceiptV1(input.receipt)
  await verifyGateReceiptHash(gateReceipt)
  if (gateReceipt.status !== 'passed') fail(((sfDetailP034)=>new SfProjectCopyText("/source_8504b68c0bf064880af0c85c",`候选包质量回执未通过:${sfDetailP034}`,{p0:sfDetailP034}))(sfCopyParameter(gateReceipt.gateId)))
  const row = {
    projectId: 0, worldId: 0, workId: 0, buildId: 0,
    gateId: gateReceipt.gateId, gateVersion: gateReceipt.gateVersion,
    verifierId: gateReceipt.verifierId, verifierVersion: gateReceipt.verifierVersion,
    status: gateReceipt.status, receiptJson: canonicalProductProductionJsonV2(gateReceipt),
    receiptHash: gateReceipt.receiptHash, createdAt: gateReceipt.createdAt,
  } satisfies ProductQualityGateReceiptRecordV1
  if (gateReceipt.gateId === PRODUCT_BROWSER_PERFORMANCE_GATE_ID_V1) {
    const verified = await verifyBrowserGateReceipt(row, {
      buildId: 0, packageHash: input.binding.packageHash, previewHash: input.binding.previewHash,
    })
    return { gateReceipt, evidence: verified.evidence }
  }
  if (gateReceipt.gateId === PRODUCT_MAIN_ROUTE_PLAYTHROUGH_GATE_ID_V1) {
    const verified = await verifyPlaythroughGateReceipt(row, {
      buildId: 0, packageHash: input.binding.packageHash, previewHash: input.binding.previewHash,
    })
    return { gateReceipt, evidence: verified.evidence }
  }
  if (gateReceipt.gateId === TEXT_ADVENTURE_HUMAN_PLAYTEST_GATE_ID_V1) {
    const evidence = parseTextAdventureHumanPlaytestCoverageEvidenceV1(gateReceipt.measuredJson)
    const verified = await verifyTextAdventureHumanPlaytestGateReceiptV1(row, {
      buildId: 0, buildNumber: input.binding.buildNumber,
      packageHash: input.binding.packageHash, previewHash: input.binding.previewHash,
      briefHash: input.binding.briefHash, targetPlayMinutes: input.binding.targetPlayMinutes,
    })
    if (!evidence.passed) fail(new SfProjectCopyText("/source_7575da0fb16068190569bb1d",'候选包文字冒险真人试玩覆盖未通过'))
    return { gateReceipt, evidence: verified.evidence }
  }
  if (gateReceipt.gateId === PRODUCT_MEDIA_RUNTIME_GATE_ID_V1) {
    const verified = await verifyMediaRuntimeGateReceipt(row, {
      buildId: 0, packageHash: input.binding.packageHash,
      previewHash: input.binding.previewHash, briefHash: input.binding.briefHash,
    })
    return { gateReceipt, evidence: verified.evidence }
  }
  if (gateReceipt.gateId === TEXT_ADVENTURE_HUMAN_VISUAL_REVIEW_GATE_ID_V1) {
    const visual = input.binding.humanVisual
    if (!visual) fail(new SfProjectCopyText("/source_c8fe693a8ca569cb38c0549e",'候选包逐图人工回执缺少媒资审查绑定'))
    const resolved: ResolvedTextAdventureHumanVisualInputsV1 = {
      build: { id: 0, buildNumber: input.binding.buildNumber } as ProductBuildRecordV1,
      briefHash: input.binding.briefHash,
      packageHash: input.binding.packageHash,
      previewHash: input.binding.previewHash,
      mediaAuditHash: visual.mediaAuditHash,
      visualReviewHash: visual.visualReviewHash,
      assets: visual.assets.map((asset, index) => ({
        ...asset, artifactId: index + 1, blobObjectId: index + 1,
      })),
    }
    const verified = await verifyTextAdventureHumanVisualReviewGateV1(row, resolved)
    return { gateReceipt, evidence: verified.evidence }
  }
  fail(((sfDetailP035)=>new SfProjectCopyText("/source_ac73d6eb7c24165f26956176",`候选包包含未登记的 portable gate:${sfDetailP035}`,{p0:sfDetailP035}))(sfCopyParameter(gateReceipt.gateId)))
}

/**
 * Product-neutral integrity check used at the portable backup boundary.
 * Product-specific readers still own the meaning of measuredJson, thresholds
 * and evidence refs; this verifier guarantees that no malformed or re-indexed
 * receipt can cross export/import and only fail much later at release time.
 */
export async function verifyProductQualityGateReceiptRecordV1(
  row: Pick<ProductQualityGateReceiptRecordV1,
    | 'gateId'
    | 'gateVersion'
    | 'verifierId'
    | 'verifierVersion'
    | 'status'
    | 'receiptJson'
    | 'receiptHash'
    | 'createdAt'
  >,
): Promise<ProductQualityGateReceiptV1> {
  const receipt = parseProductQualityGateReceiptV1(row.receiptJson)
  await verifyGateReceiptHash(receipt)
  try { JSON.parse(receipt.measuredJson) } catch { fail(new SfProjectCopyText("/source_fd43d1fbcc2768053dba5d8a",'measuredJson 不是合法 JSON')) }
  if (row.gateId !== receipt.gateId
    || row.gateVersion !== receipt.gateVersion
    || row.verifierId !== receipt.verifierId
    || row.verifierVersion !== receipt.verifierVersion
    || row.status !== receipt.status
    || row.receiptHash !== receipt.receiptHash
    || row.createdAt !== receipt.createdAt) {
    fail(new SfProjectCopyText("/source_6e26377d5604f0b0b2d43185",'数据库索引字段与不可变 receipt 不一致'))
  }
  return receipt
}

function parseBrowserEvidence(value: string): ProductBrowserPerformanceEvidenceV1 {
  let raw: unknown
  try { raw = JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_7152ca44ce4e66c38c42338b",'浏览器性能 measuredJson 不是合法 JSON')) }
  const row = record(raw, new SfProjectCopyText("/source_e8f04584b20124a6d2f2b78a",'browser evidence'))
  exactKeys(row, ['schema', 'version', 'measurement', 'receipt'], new SfProjectCopyText("/source_e8f04584b20124a6d2f2b78a",'browser evidence'))
  if (row.schema !== 'storyforge.product-browser-performance-evidence' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_fe0b24cd1a52461b779fff0b",'浏览器性能 evidence schema/version 无效'))
  }
  return {
    schema: 'storyforge.product-browser-performance-evidence', version: 1,
    measurement: row.measurement as ProductBrowserPerformanceMeasurementV1,
    receipt: row.receipt as ProductBrowserPerformanceReceiptV1,
  }
}

async function verifyBrowserGateReceipt(
  row: ProductQualityGateReceiptRecordV1,
  expected: { buildId: number; packageHash: string; previewHash: string },
): Promise<VerifiedProductBrowserPerformanceGateV1> {
  const gateReceipt = parseProductQualityGateReceiptV1(row.receiptJson)
  await verifyGateReceiptHash(gateReceipt)
  if (row.buildId !== expected.buildId || row.gateId !== PRODUCT_BROWSER_PERFORMANCE_GATE_ID_V1
    || row.gateId !== gateReceipt.gateId || row.gateVersion !== gateReceipt.gateVersion
    || row.verifierId !== gateReceipt.verifierId || row.verifierVersion !== gateReceipt.verifierVersion
    || row.status !== gateReceipt.status || row.receiptHash !== gateReceipt.receiptHash
    || gateReceipt.verifierKind !== 'browser-runtime'
    || gateReceipt.thresholdProfileId !== PRODUCT_BROWSER_PERFORMANCE_POLICY_V1.policyId
    || gateReceipt.thresholdProfileVersion !== '1'
    || canonicalProductProductionJsonV2(gateReceipt.inputHashes) !== canonicalProductProductionJsonV2([
      expected.packageHash, expected.previewHash,
    ])) fail(new SfProjectCopyText("/source_d34d9f0c9fa49e8517235dc2",'浏览器性能 gate 与 Build/索引绑定不一致'))
  const evidence = parseBrowserEvidence(gateReceipt.measuredJson)
  const recreated = await createProductBrowserPerformanceReceiptV1(evidence.measurement)
  if (canonicalProductProductionJsonV2(recreated) !== canonicalProductProductionJsonV2(evidence.receipt)
    || recreated.packageHash !== expected.packageHash || recreated.previewHash !== expected.previewHash
    || gateReceipt.status !== (recreated.passed ? 'passed' : 'failed')
    || gateReceipt.environmentHash !== await hashProductProductionValueV2(recreated.environment)
    || canonicalProductProductionJsonV2(gateReceipt.evidenceRefs) !== canonicalProductProductionJsonV2([recreated.receiptHash])) {
    fail(new SfProjectCopyText("/source_153d8c83e888d0253020c324",'浏览器性能原始测量、聚合回执与 gate receipt 不一致'))
  }
  return { row, gateReceipt, evidence }
}

async function verifyMediaRuntimeGateReceipt(
  row: ProductQualityGateReceiptRecordV1,
  expected: { buildId: number; packageHash: string; previewHash: string; briefHash: string },
): Promise<VerifiedProductMediaRuntimeGateV1> {
  const gateReceipt = parseProductQualityGateReceiptV1(row.receiptJson)
  await verifyGateReceiptHash(gateReceipt)
  const evidence = parseMediaRuntimeEvidence(gateReceipt.measuredJson)
  const evidenceHashes = [...new Set(evidence.assets.map(asset => asset.contentHash))].sort()
  if (row.buildId !== expected.buildId || row.gateId !== PRODUCT_MEDIA_RUNTIME_GATE_ID_V1
    || row.gateId !== gateReceipt.gateId || row.gateVersion !== gateReceipt.gateVersion
    || row.verifierId !== gateReceipt.verifierId || row.verifierVersion !== gateReceipt.verifierVersion
    || row.status !== gateReceipt.status || row.receiptHash !== gateReceipt.receiptHash
    || gateReceipt.verifierKind !== 'browser-runtime'
    || gateReceipt.thresholdProfileId !== PRODUCT_MEDIA_RUNTIME_POLICY_ID_V1
    || gateReceipt.thresholdProfileVersion !== PRODUCT_COMMERCIAL_MEDIA_POLICY_V2.policyVersion
    || gateReceipt.gateVersion !== '2' || gateReceipt.verifierVersion !== '2'
    || evidence.packageHash !== expected.packageHash || evidence.previewHash !== expected.previewHash
    || evidence.briefHash !== expected.briefHash
    || gateReceipt.status !== (evidence.passed ? 'passed' : 'failed')
    || gateReceipt.environmentHash !== await hashProductProductionValueV2(evidence.environment)
    || canonicalProductProductionJsonV2(gateReceipt.inputHashes) !== canonicalProductProductionJsonV2([
      expected.packageHash, expected.previewHash, expected.briefHash, ...evidenceHashes,
    ])
    || canonicalProductProductionJsonV2(gateReceipt.evidenceRefs) !== canonicalProductProductionJsonV2(evidenceHashes)
    || gateReceipt.createdAt !== evidence.measuredAt) fail(new SfProjectCopyText("/source_663ac65dd12e8ff5bc3425ba",'媒资运行 gate 与 Build/原始测量绑定不一致'))
  return { row, gateReceipt, evidence }
}

function eventPayload(event: ProductRuntimeEvent): Record<string, unknown> {
  try { return record(JSON.parse(event.payloadJson), ((sfDetailP036)=>new SfProjectCopyText("/source_264ee3336c4dc3034da72745",`openWorldEvolution event ${sfDetailP036}`,{p0:sfDetailP036}))(sfCopyParameter(event.sequence))) }
  catch (cause) {
    if (cause instanceof Error && cause.message.startsWith('[product-quality-receipt]')) throw cause
    fail(((sfDetailP037)=>new SfProjectCopyText("/source_7b79344452cdc88d7129f279",`openWorldEvolution event ${sfDetailP037} payload 不是合法 JSON`,{p0:sfDetailP037}))(sfCopyParameter(event.sequence)))
  }
}

async function createRouteEvidence(events: ProductRuntimeEvent[]): Promise<ProductMainRouteEventEvidenceV1[]> {
  const routeEvents: ProductMainRouteEventEvidenceV1[] = []
  for (const event of [...events].sort((left, right) => left.sequence - right.sequence)) {
    if (!['narrative.started', 'narrative.choice.committed', 'narrative.ending.reached'].includes(event.type)) continue
    const payload = eventPayload(event)
    const payloadHash = await hashProductProductionValueV2(payload)
    if (event.type === 'narrative.started') {
      routeEvents.push({
        kind: 'started', sequence: event.sequence,
        nodeKey: boundedText(payload.entryNodeKey, 'narrative.started.entryNodeKey'),
        fromNodeKey: null, choiceKey: null, toNodeKey: null, endingKey: null,
        payloadHash, createdAt: event.createdAt,
      })
    } else if (event.type === 'narrative.choice.committed') {
      routeEvents.push({
        kind: 'choice', sequence: event.sequence, nodeKey: null,
        fromNodeKey: boundedText(payload.fromNodeKey, 'narrative.choice.fromNodeKey'),
        choiceKey: boundedText(payload.choiceKey, 'narrative.choice.choiceKey'),
        toNodeKey: boundedText(payload.toNodeKey, 'narrative.choice.toNodeKey'),
        endingKey: null, payloadHash, createdAt: event.createdAt,
      })
    } else {
      routeEvents.push({
        kind: 'ending', sequence: event.sequence, nodeKey: null,
        fromNodeKey: null, choiceKey: null, toNodeKey: null,
        endingKey: boundedText(payload.endingKey, 'narrative.ending.endingKey'),
        payloadHash, createdAt: event.createdAt,
      })
    }
  }
  return parseRouteEvents(routeEvents)
}

async function createHumanPlaytestActionEvidence(
  events: ProductRuntimeEvent[],
): Promise<TextAdventureHumanPlaytestActionEvidenceV1[]> {
  const actions: TextAdventureHumanPlaytestActionEvidenceV1[] = []
  for (const event of [...events].sort((left, right) => left.sequence - right.sequence)) {
    if (event.type !== 'adventure.action.committed') continue
    const payload = eventPayload(event)
    actions.push({
      sequence: event.sequence,
      commandId: boundedText(payload.commandId, 'adventure.action.commandId', 500),
      actionKey: boundedText(payload.actionKey, 'adventure.action.actionKey', 500),
      kind: boundedText(payload.kind, 'adventure.action.kind', 100) as TextAdventureHumanPlaytestActionEvidenceV1['kind'],
      outcome: boundedText(payload.outcome, 'adventure.action.outcome', 100) as TextAdventureHumanPlaytestActionEvidenceV1['outcome'],
      payloadHash: await hashProductProductionValueV2(payload),
      createdAt: event.createdAt,
    })
  }
  return parseHumanPlaytestActionEvents(actions)
}

async function verifyPlaythroughGateReceipt(
  row: ProductQualityGateReceiptRecordV1,
  expected: { buildId: number; packageHash: string; previewHash: string },
): Promise<VerifiedProductMainRoutePlaythroughGateV1> {
  const gateReceipt = parseProductQualityGateReceiptV1(row.receiptJson)
  await verifyGateReceiptHash(gateReceipt)
  if (row.buildId !== expected.buildId || row.gateId !== PRODUCT_MAIN_ROUTE_PLAYTHROUGH_GATE_ID_V1
    || row.gateId !== gateReceipt.gateId || row.gateVersion !== gateReceipt.gateVersion
    || row.verifierId !== gateReceipt.verifierId || row.verifierVersion !== gateReceipt.verifierVersion
    || row.status !== 'passed' || gateReceipt.status !== 'passed' || row.receiptHash !== gateReceipt.receiptHash
    || gateReceipt.verifierKind !== 'human-evidence'
    || gateReceipt.thresholdProfileId !== PRODUCT_MAIN_ROUTE_PLAYTHROUGH_POLICY_ID_V1
    || gateReceipt.thresholdProfileVersion !== '1') fail(new SfProjectCopyText("/source_3c5bbba6d5f57a037369d508",'主路线 gate 与 Build/索引绑定不一致'))
  const evidence = parsePlaythroughEvidence(gateReceipt.measuredJson)
  if (evidence.packageHash !== expected.packageHash || evidence.previewHash !== expected.previewHash
    || evidence.runtimeSourceHash !== expected.packageHash
    || evidence.eventStreamHash !== await hashProductProductionValueV2(evidence.routeEvents)
    || gateReceipt.environmentHash !== await hashProductProductionValueV2(evidence.environment)
    || canonicalProductProductionJsonV2(gateReceipt.inputHashes) !== canonicalProductProductionJsonV2([
      expected.packageHash, expected.previewHash, evidence.eventStreamHash,
    ])
    || canonicalProductProductionJsonV2(gateReceipt.evidenceRefs) !== canonicalProductProductionJsonV2([
      evidence.eventStreamHash,
    ])
    || gateReceipt.createdAt !== evidence.confirmation.confirmedAt) {
    fail(new SfProjectCopyText("/source_e23ec4054f3456258a7c65b0",'主路线原始事件、作者确认与 gate receipt 不一致'))
  }
  return { row, gateReceipt, evidence }
}

function humanPlaytestEventStreamProjection(
  routeEvents: ProductMainRouteEventEvidenceV1[],
  actionEvents: TextAdventureHumanPlaytestActionEvidenceV1[],
): Array<{ stream: 'route' | 'action'; sequence: number; event: ProductMainRouteEventEvidenceV1 | TextAdventureHumanPlaytestActionEvidenceV1 }> {
  return [
    ...routeEvents.map(event => ({ stream: 'route' as const, sequence: event.sequence, event })),
    ...actionEvents.map(event => ({ stream: 'action' as const, sequence: event.sequence, event })),
  ].sort((left, right) => left.sequence - right.sequence || left.stream.localeCompare(right.stream))
}

async function humanPlaytestSessionEvidenceHash(
  session: Omit<TextAdventureHumanPlaytestSessionEvidenceV1, 'sessionEvidenceHash'>,
): Promise<string> {
  return hashProductProductionValueV2(session)
}

async function verifyTextAdventureHumanPlaytestGateReceiptV1(
  row: ProductQualityGateReceiptRecordV1,
  expected: {
    buildId: number
    buildNumber: number
    packageHash: string
    previewHash: string
    briefHash: string
    targetPlayMinutes: number
  },
): Promise<VerifiedTextAdventureHumanPlaytestGateV1> {
  const gateReceipt = parseProductQualityGateReceiptV1(row.receiptJson)
  await verifyGateReceiptHash(gateReceipt)
  if (row.buildId !== expected.buildId || row.gateId !== TEXT_ADVENTURE_HUMAN_PLAYTEST_GATE_ID_V1
    || row.gateId !== gateReceipt.gateId || row.gateVersion !== gateReceipt.gateVersion
    || row.verifierId !== gateReceipt.verifierId || row.verifierVersion !== gateReceipt.verifierVersion
    || row.status !== gateReceipt.status || row.receiptHash !== gateReceipt.receiptHash
    || gateReceipt.verifierKind !== 'human-evidence'
    || gateReceipt.thresholdProfileId !== TEXT_ADVENTURE_HUMAN_PLAYTEST_POLICY_ID_V1
    || gateReceipt.thresholdProfileVersion !== '1') fail(new SfProjectCopyText("/source_d034a3d43f0443f27d7328a8",'文字冒险真人试玩 gate 与 Build/索引绑定不一致'))
  const evidence = parseTextAdventureHumanPlaytestCoverageEvidenceV1(gateReceipt.measuredJson)
  const expectedStatus = humanCoverageStatus(evidence)
  if (evidence.buildNumber !== expected.buildNumber || evidence.packageHash !== expected.packageHash
    || evidence.previewHash !== expected.previewHash || evidence.briefHash !== expected.briefHash
    || evidence.sessions.some(session => session.thresholds.targetPlayMinutes !== expected.targetPlayMinutes)
    || gateReceipt.status !== expectedStatus) fail(new SfProjectCopyText("/source_cd11c683bdbef9d7f8660a32",'文字冒险真人试玩 evidence 与 Build 或状态不一致'))
  for (const session of evidence.sessions) {
    const expectedEventStreamHash = await hashProductProductionValueV2(
      humanPlaytestEventStreamProjection(session.routeEvents, session.actionEvents),
    )
    const { sessionEvidenceHash, ...sessionBody } = session
    if (session.eventStreamHash !== expectedEventStreamHash
      || sessionEvidenceHash !== await humanPlaytestSessionEvidenceHash(sessionBody)) {
      fail(((sfDetailP038)=>new SfProjectCopyText("/source_f076c3e38a5bbc288f922aba",`文字冒险真人试玩会话 hash 校验失败:${sfDetailP038}`,{p0:sfDetailP038}))(sfCopyParameter(session.participantRole)))
    }
  }
  const sessionHashes = evidence.sessions.map(session => session.sessionEvidenceHash)
  const expectedEnvironmentHash = await hashProductProductionValueV2(evidence.sessions.map(session => ({
    participantRole: session.participantRole,
    sessionEvidenceHash: session.sessionEvidenceHash,
    environment: session.environment,
  })))
  if (gateReceipt.environmentHash !== expectedEnvironmentHash
    || canonicalProductProductionJsonV2(gateReceipt.inputHashes) !== canonicalProductProductionJsonV2([
      expected.packageHash, expected.previewHash, expected.briefHash, ...sessionHashes,
    ])
    || canonicalProductProductionJsonV2(gateReceipt.evidenceRefs) !== canonicalProductProductionJsonV2(sessionHashes)
    || gateReceipt.createdAt !== Math.max(...evidence.sessions.map(session => session.confirmedAt))) {
    fail(new SfProjectCopyText("/source_8c34efaa3259bfc57415e3a7",'文字冒险真人试玩原始会话、环境与 gate receipt 不一致'))
  }
  return { row, gateReceipt, evidence }
}

export async function recordProductBrowserPerformanceMeasurementV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  measurement: ProductBrowserPerformanceMeasurementV1
  expectedPriorReceiptHash?: string | null
}, authority?: ProductQualityGateCommitAuthorityV1): Promise<VerifiedProductBrowserPerformanceGateV1> {
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  if (!['preview-ready', 'release-ready', 'released'].includes(build.status)) fail(new SfProjectCopyText("/source_0aa500c00b8f982e4d84dcb9",'Build 尚未达到浏览器验收状态'))
  if (input.measurement.packageHash !== build.packageHash || input.measurement.previewHash !== build.previewHash) {
    fail(new SfProjectCopyText("/source_03ef99bfa5bb969e79eecf6b",'测量输入 hash 与 Build Preview 不一致'))
  }
  // Measurements emitted by registered browser verifiers must carry the exact
  // deterministic first-interaction resource set. Unmarked legacy evidence is
  // kept compatible; the current UI and Playwright gate paths are registered
  // explicitly and cannot submit an arbitrary byte count.
  if (input.measurement.runtimeVerifier != null) {
    const preview = await verifyProductBuildPreviewManifestV1(build.previewManifestJson)
    if (preview.packageHash !== build.packageHash || preview.previewHash !== build.previewHash) {
      fail(new SfProjectCopyText("/source_70f3033395088b9f6704d30c",'首次可交互资源计划与 Build Preview hash 不一致'))
    }
    assertProductFirstInteractiveMeasurementV1({
      firstInteractiveBytes: input.measurement.firstInteractiveBytes,
      firstInteractiveAssetKeys: input.measurement.firstInteractiveAssetKeys,
      expected: createProductFirstInteractiveResourcePlanV1({
        previewManifestJson: build.previewManifestJson,
        runtimePackage: preview.runtimePackage,
      }),
    })
  }
  const briefRow = await db.productProductionBriefs
    .where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first()
  if (!briefRow || !await assertRecordInScope(scope, 'productProductionBriefs', briefRow, { owner: 'work' })
    || briefRow.briefHash !== build.briefHash) fail(new SfProjectCopyText("/source_086155d273a74627366972b5",'Build 对应 Brief 不存在或 hash 不一致'))
  const brief = parseProductProductionBriefV3(briefRow.briefJson)
  if (await hashProductProductionValueV2(brief) !== briefRow.briefHash) fail(new SfProjectCopyText("/source_fb9bb4d888b4d8f69e0d02fd",'Build 对应 Brief hash 校验失败'))
  const now = Date.now()
  if (input.measurement.measuredAt < build.createdAt || input.measurement.measuredAt > now + 5 * 60 * 1000) {
    fail(new SfProjectCopyText("/source_3bfbdf4b4b577a50c115d120",'测量时间早于 Build 或超出允许时钟偏差'))
  }
  const browserReceipt = await createProductBrowserPerformanceReceiptV1(input.measurement)
  const verifierId = input.measurement.runtimeVerifier === 'in-app-browser-lab'
    ? 'storyforge.in-app-browser-performance-lab'
    : 'storyforge.playwright-browser-runtime'
  const evidence: ProductBrowserPerformanceEvidenceV1 = {
    schema: 'storyforge.product-browser-performance-evidence', version: 1,
    measurement: structuredClone(input.measurement), receipt: browserReceipt,
  }
  // The verifier's measuredAt is the immutable evidence time. Using it here
  // also makes re-submission of the exact same measurement idempotent.
  const createdAt = input.measurement.measuredAt
  const body = {
    schema: 'storyforge.product-quality-gate-receipt' as const, version: 1 as const,
    gateId: PRODUCT_BROWSER_PERFORMANCE_GATE_ID_V1, gateVersion: '1',
    verifierId, verifierVersion: '1',
    verifierKind: 'browser-runtime' as const,
    inputHashes: [build.packageHash, build.previewHash],
    environmentHash: await hashProductProductionValueV2(browserReceipt.environment),
    measuredJson: canonicalProductProductionJsonV2(evidence),
    status: (browserReceipt.passed ? 'passed' : 'failed') as ProductQualityGateReceiptStatusV1,
    thresholdProfileId: PRODUCT_BROWSER_PERFORMANCE_POLICY_V1.policyId,
    thresholdProfileVersion: '1', evidenceRefs: [browserReceipt.receiptHash], createdAt,
  }
  const gateReceipt: ProductQualityGateReceiptV1 = {
    ...body, receiptHash: await hashProductProductionValueV2(body),
  }
  const pendingRow = stampNewRecord(scope, 'productQualityGateReceipts', {
    projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
    buildId: build.id!, gateId: gateReceipt.gateId, gateVersion: gateReceipt.gateVersion,
    verifierId: gateReceipt.verifierId, verifierVersion: gateReceipt.verifierVersion,
    status: gateReceipt.status, receiptJson: canonicalProductProductionJsonV2(gateReceipt),
    receiptHash: gateReceipt.receiptHash, createdAt, ...(authority && { authorOperationId: authority.operationId }),
  } satisfies ProductQualityGateReceiptRecordV1, { owner: 'work' })
  const row = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productBuilds, db.productProductionBriefs, db.productQualityGateReceipts,
  ), async () => {
    const current = await db.productBuilds.get(build.id!)
    if (!current || current.packageHash !== build.packageHash || current.previewHash !== build.previewHash) {
      fail(new SfProjectCopyText("/source_b138a4a9e9ce75e750c0e939",'Build 在写入性能回执前已变化'))
    }
    const currentBrief = await db.productProductionBriefs
      .where('[productionId+revision]').equals([current.productionId, current.briefRevision]).first()
    if (!currentBrief || currentBrief.briefHash !== current.briefHash
      || currentBrief.briefHash !== briefRow.briefHash) fail(new SfProjectCopyText("/source_7af40ca1e1b72c586a91c93b",'Build 对应 Brief 在写入回执前已变化'))
    if (input.expectedPriorReceiptHash !== undefined) {
      const prior = await readLatestProductBrowserPerformanceGateV1({ scope, productBuildId: build.id! })
      if ((prior?.gateReceipt.receiptHash ?? null) !== input.expectedPriorReceiptHash
        || prior && createdAt < prior.gateReceipt.createdAt) fail(new SfProjectCopyText('/source_7fe0e374b52d9c2712a0dddf', '浏览器性能回执在审核后已变化'))
    }
    await authority?.assertMayCommit()
    let stored = await db.productQualityGateReceipts
      .where('[buildId+gateId+receiptHash]').equals([
        current.id!, gateReceipt.gateId, gateReceipt.receiptHash,
      ]).first()
    if (stored) {
      if (authority && stored.authorOperationId !== authority.operationId) fail(new SfProjectCopyText('/source_9eea7d231841a7c0c8c18629', '浏览器性能回执已由另一操作保存'))
    } else {
      const id = await db.productQualityGateReceipts.add(pendingRow) as number
      stored = { ...pendingRow, id }
    }
    await authority?.assertMayCommit()
    return stored
  })
  const verified = await verifyBrowserGateReceipt(row, {
    buildId: build.id!, packageHash: build.packageHash, previewHash: build.previewHash,
  })
  await reconcileCommercialProductBuildReadinessV1({ scope, productBuildId: build.id! })
  return verified
}

export async function readLatestProductBrowserPerformanceGateV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  authorOperationId?: string
}): Promise<VerifiedProductBrowserPerformanceGateV1 | null> {
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  const rows = await db.productQualityGateReceipts
    .where('[buildId+gateId]').equals([build.id!, PRODUCT_BROWSER_PERFORMANCE_GATE_ID_V1])
    .filter(row => input.authorOperationId === undefined || row.authorOperationId === input.authorOperationId).toArray()
  if (input.authorOperationId !== undefined && rows.length > 1) fail(new SfProjectCopyText('/source_57684cd8e9af628df294b625', '浏览器性能操作对应多个回执'))
  rows.sort((left, right) => right.createdAt - left.createdAt || (right.id ?? 0) - (left.id ?? 0))
  const latest = rows[0]
  if (!latest) return null
  if (!await assertRecordInScope(scope, 'productQualityGateReceipts', latest, { owner: 'work' })) fail(new SfProjectCopyText("/source_3ab801f03d181b9ed5a312fa",'质量回执跨 Work'))
  return verifyBrowserGateReceipt(latest, {
    buildId: build.id!, packageHash: build.packageHash, previewHash: build.previewHash,
  })
}

/** Commercial publish hard gate: latest receipt must be a complete real-browser pass. */
export async function requirePassedProductBrowserPerformanceGateV1(input: {
  scope: WorkspaceScope
  productBuildId: number
}): Promise<VerifiedProductBrowserPerformanceGateV1> {
  const latest = await readLatestProductBrowserPerformanceGateV1(input)
  if (!latest) fail(new SfProjectCopyText("/source_87c2c622bfca348085ea3a89",'商业候选缺少真实浏览器性能回执'))
  if (latest.gateReceipt.status !== 'passed' || !latest.evidence.receipt.passed) {
    fail(((sfDetailP039)=>new SfProjectCopyText("/source_d14d89caf92405a6c2bdacbc",`商业候选浏览器性能未通过:${sfDetailP039}`,{p0:sfDetailP039}))(sfCopyParameter(latest.evidence.receipt.failures.join(',') || 'unknown')))
  }
  return latest
}

export interface ProductQualityGateCommitAuthorityV1 {
  operationId: string
  assertMayCommit: () => Promise<void>
}

export class ProductMediaRuntimeReceiptChangedV1 extends ProjectCopyDiagnosticError {}

export async function recordProductMediaRuntimeMeasurementV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  measurement: ProductMediaRuntimeMeasurementV1
  expectedPriorReceiptHash?: string | null
  signal?: AbortSignal
}, authority?: ProductQualityGateCommitAuthorityV1): Promise<VerifiedProductMediaRuntimeGateV1> {
  input.signal?.throwIfAborted()
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  if (!['preview-ready', 'release-ready', 'released'].includes(build.status)) fail(new SfProjectCopyText("/source_b0e7badc01c2c9ae802a5d3b",'Build 尚未达到媒资运行验收状态'))
  const preview = await verifyProductBuildPreviewManifest(build.previewManifestJson)
  if (preview.packageHash !== build.packageHash || preview.previewHash !== build.previewHash) {
    fail(new SfProjectCopyText("/source_4c7a09b1a6a6abcf969e4025",'Preview hash 与 Build 不一致'))
  }
  const expectedAssets = [...(avgRuntimeStage(preview.runtimePackage)?.assets ?? [])]
    .sort((left, right) => left.assetKey.localeCompare(right.assetKey))
  if (!expectedAssets.length) fail(new SfProjectCopyText("/source_bf4e4d352282b0bc43df37b1",'当前 Build 没有需要浏览器验收的媒资'))
  const briefRow = await db.productProductionBriefs
    .where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first()
  if (!briefRow || !await assertRecordInScope(scope, 'productProductionBriefs', briefRow, { owner: 'work' })
    || briefRow.briefHash !== build.briefHash) fail(new SfProjectCopyText("/source_086155d273a74627366972b5",'Build 对应 Brief 不存在或 hash 不一致'))
  const brief = parseProductProductionBriefV3(briefRow.briefJson)
  if (await hashProductProductionValueV2(brief) !== briefRow.briefHash) fail(new SfProjectCopyText("/source_fb9bb4d888b4d8f69e0d02fd",'Build 对应 Brief hash 校验失败'))
  const now = Date.now()
  if (input.measurement.measuredAt < build.createdAt || input.measurement.measuredAt > now + 5 * 60 * 1000) {
    fail(new SfProjectCopyText("/source_fd5f5834a216cbcf955e1f3e",'媒资测量时间早于 Build 或超出允许时钟偏差'))
  }
  await assertAvgPrototypeBuildWriteEnabledV1(scope, build.id!, brief)
  if(brief.qualityProfile==='commercial-candidate'&&preview.runtimePackage.version!==1)fail(new SfProjectCopyText("/source_82ae2eab380222d963691302",'当前 V2 商业媒资策略尚未登记'))
  const measuredAssets = structuredClone(input.measurement.assets).map(asset => ({
    ...asset,
    policyFailures: brief.qualityProfile === 'commercial-candidate' && preview.runtimePackage.version === 1
      ? evaluateProductMediaCommercialPolicyV2({ runtimePackage: preview.runtimePackage, probe: asset })
      : [],
  }))
  const evidence = parseMediaRuntimeEvidence({
    schema: 'storyforge.product-media-runtime-evidence', version: 2,
    packageHash: build.packageHash, previewHash: build.previewHash,
    briefHash: build.briefHash, qualityProfile: brief.qualityProfile,
    assets: measuredAssets,
    environment: structuredClone(input.measurement.environment),
    measuredAt: input.measurement.measuredAt,
    passed: measuredAssets.every(asset => asset.status === 'decoded' && asset.policyFailures.length === 0),
  })
  if (evidence.assets.length !== expectedAssets.length) fail(new SfProjectCopyText("/source_3b70d224281277556b9a1428",'媒资运行测量未完整覆盖 Preview 资产'))
  for (const [index, expected] of expectedAssets.entries()) {
    const measured = evidence.assets[index]
    if (measured.assetKey !== expected.assetKey || measured.contentHash !== expected.blobContentHash
      || measured.mimeType !== expected.mimeType.toLowerCase()) fail(((sfDetailP040)=>new SfProjectCopyText("/source_9690b5f8a0aa29695f5f6f62",`媒资运行测量与 Preview 不一致:${sfDetailP040}`,{p0:sfDetailP040}))(sfCopyParameter(expected.assetKey)))
    if (measured.status !== 'decoded') continue
    if (measured.mediaClass === 'image'
      && (measured.decodedWidth !== expected.width || measured.decodedHeight !== expected.height)) {
      fail(((sfDetailP041)=>new SfProjectCopyText("/source_b45a90088e26ac6b78bbe642",`图片浏览器解码尺寸与冻结资产不一致:${sfDetailP041}`,{p0:sfDetailP041}))(sfCopyParameter(expected.assetKey)))
    }
    if (measured.mediaClass === 'audio' && expected.durationMs != null
      && Math.abs(measured.decodedDurationMs! - expected.durationMs) > Math.max(2_000, expected.durationMs * 0.2)) {
      fail(((sfDetailP042)=>new SfProjectCopyText("/source_10d5a8eb2be21313b019ffbe",`音频浏览器解码时长与冻结资产偏差过大:${sfDetailP042}`,{p0:sfDetailP042}))(sfCopyParameter(expected.assetKey)))
    }
  }
  const evidenceHashes = [...new Set(evidence.assets.map(asset => asset.contentHash))].sort()
  const createdAt = evidence.measuredAt
  const body = {
    schema: 'storyforge.product-quality-gate-receipt' as const, version: 1 as const,
    gateId: PRODUCT_MEDIA_RUNTIME_GATE_ID_V1, gateVersion: '2',
    verifierId: 'storyforge.browser-media-runtime', verifierVersion: '2',
    verifierKind: 'browser-runtime' as const,
    inputHashes: [build.packageHash, build.previewHash, build.briefHash, ...evidenceHashes],
    environmentHash: await hashProductProductionValueV2(evidence.environment),
    measuredJson: canonicalProductProductionJsonV2(evidence),
    status: (evidence.passed ? 'passed' : 'failed') as ProductQualityGateReceiptStatusV1,
    thresholdProfileId: PRODUCT_MEDIA_RUNTIME_POLICY_ID_V1,
    thresholdProfileVersion: PRODUCT_COMMERCIAL_MEDIA_POLICY_V2.policyVersion,
    evidenceRefs: evidenceHashes, createdAt,
  }
  const gateReceipt: ProductQualityGateReceiptV1 = {
    ...body, receiptHash: await hashProductProductionValueV2(body),
  }
  const pendingRow = stampNewRecord(scope, 'productQualityGateReceipts', {
    projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
    buildId: build.id!, gateId: gateReceipt.gateId, gateVersion: gateReceipt.gateVersion,
    verifierId: gateReceipt.verifierId, verifierVersion: gateReceipt.verifierVersion,
    status: gateReceipt.status, receiptJson: canonicalProductProductionJsonV2(gateReceipt),
    receiptHash: gateReceipt.receiptHash, createdAt, ...(authority && { authorOperationId: authority.operationId }),
  } satisfies ProductQualityGateReceiptRecordV1, { owner: 'work' })
  const row = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productBuilds, db.productProductionBriefs, db.productBuildArtifacts, db.productQualityGateReceipts,
  ), async () => {
    const current = await db.productBuilds.get(build.id!)
    if (!current || current.packageHash !== build.packageHash || current.previewHash !== build.previewHash) {
      fail(new SfProjectCopyText("/source_afc3eef673151d03d1d5d7b7",'Build 在写入媒资运行回执前已变化'))
    }
    const currentBrief = await db.productProductionBriefs
      .where('[productionId+revision]').equals([current.productionId, current.briefRevision]).first()
    if (!currentBrief || currentBrief.briefHash !== briefRow.briefHash) fail(new SfProjectCopyText("/source_7af40ca1e1b72c586a91c93b",'Build 对应 Brief 在写入回执前已变化'))
    await assertAvgPrototypeBuildWriteEnabledV1(scope, build.id!, brief)
    if (input.expectedPriorReceiptHash !== undefined) {
      const prior = await readLatestProductMediaRuntimeGateV1({ scope, productBuildId: build.id! })
      if ((prior?.gateReceipt.receiptHash ?? null) !== input.expectedPriorReceiptHash
        || prior && createdAt < prior.gateReceipt.createdAt) throw new ProductMediaRuntimeReceiptChangedV1(new SfProjectCopyText('/source_718f802a6632900952afe71e', '媒资运行回执在审核后已变化'))
    }
    input.signal?.throwIfAborted()
    await authority?.assertMayCommit()
    let stored = await db.productQualityGateReceipts
      .where('[buildId+gateId+receiptHash]').equals([
        current.id!, gateReceipt.gateId, gateReceipt.receiptHash,
      ]).first()
    if (stored) {
      if (authority && stored.authorOperationId !== authority.operationId) throw new ProductMediaRuntimeReceiptChangedV1(new SfProjectCopyText('/source_2d53218c252bb24cbcf8dca9', '媒资运行回执已由另一操作保存'))
    } else {
      const id = await db.productQualityGateReceipts.add(pendingRow) as number
      stored = { ...pendingRow, id }
    }
    await authority?.assertMayCommit()
    input.signal?.throwIfAborted()
    return stored
  })
  const verified = await verifyMediaRuntimeGateReceipt(row, {
    buildId: build.id!, packageHash: build.packageHash, previewHash: build.previewHash, briefHash: build.briefHash,
  })
  await reconcileCommercialProductBuildReadinessV1({ scope, productBuildId: build.id! })
  return verified
}

export async function readLatestProductMediaRuntimeGateV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  authorOperationId?: string
  receiptHash?: string
}): Promise<VerifiedProductMediaRuntimeGateV1 | null> {
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  const rows = await db.productQualityGateReceipts
    .where('[buildId+gateId]').equals([build.id!, PRODUCT_MEDIA_RUNTIME_GATE_ID_V1]).toArray()
  const currentRows = rows.filter(row => row.gateVersion === '2' &&
    (input.authorOperationId === undefined || row.authorOperationId === input.authorOperationId) &&
    (input.receiptHash === undefined || row.receiptHash === input.receiptHash))
  if (input.authorOperationId !== undefined && currentRows.length > 1) fail(new SfProjectCopyText('/source_a6b0735828103794cdfa0037', '媒资验收操作对应多个回执'))
  currentRows.sort((left, right) => right.createdAt - left.createdAt || (right.id ?? 0) - (left.id ?? 0))
  const latest = currentRows[0]
  if (!latest) return null
  if (!await assertRecordInScope(scope, 'productQualityGateReceipts', latest, { owner: 'work' })) fail(new SfProjectCopyText("/source_3ab801f03d181b9ed5a312fa",'质量回执跨 Work'))
  return verifyMediaRuntimeGateReceipt(latest, {
    buildId: build.id!, packageHash: build.packageHash, previewHash: build.previewHash, briefHash: build.briefHash,
  })
}

/** Commercial publish hard gate: every frozen media byte must decode in the real preview browser. */
export async function requirePassedProductMediaRuntimeGateV1(input: {
  scope: WorkspaceScope
  productBuildId: number
}): Promise<VerifiedProductMediaRuntimeGateV1> {
  const latest = await readLatestProductMediaRuntimeGateV1(input)
  if (!latest) fail(new SfProjectCopyText("/source_27860313bc63345ed5f46130",'商业候选缺少真实浏览器媒资解码回执'))
  if (latest.gateReceipt.status !== 'passed' || !latest.evidence.passed) {
    const failures = latest.evidence.assets.filter(asset => asset.status === 'failed' || asset.policyFailures.length > 0)
      .map(asset => `${asset.assetKey}:${asset.failureCode ?? (asset.policyFailures.join('+') || 'unknown')}`)
    fail(((sfDetailP043)=>new SfProjectCopyText("/source_c25ad9b5cc97684a07533bb3",`商业候选媒资浏览器解码未通过:${sfDetailP043}`,{p0:sfDetailP043}))(sfCopyParameter(failures.join(',') || 'unknown')))
  }
  return latest
}

interface ResolvedTextAdventureHumanVisualInputsV1 {
  build: ProductBuildRecordV1
  briefHash: string
  packageHash: string
  previewHash: string
  mediaAuditHash: string
  visualReviewHash: string
  assets: Array<{
    assetKey: string
    artifactKey: string
    contentHash: string
    blobContentHash: string
    mimeType: string
    byteSize: number
    artifactId: number
    blobObjectId: number
  }>
}

function parseArtifactPayload(row: ProductBuildArtifactRecordV1, label: string | SfProjectCopyFragment): unknown {
  try { return JSON.parse(row.payloadJson) as unknown }
  catch { fail(((sfDetailP044)=>new SfProjectCopyText("/source_b5fddcd3e6c8d61b74c2d6a2",`${sfDetailP044} payload 不是合法 JSON`,{p0:sfDetailP044}))(sfCopyParameter(label))) }
}

async function assertJsonArtifactHash(row: ProductBuildArtifactRecordV1, label: string | SfProjectCopyFragment): Promise<unknown> {
  const payload = parseArtifactPayload(row, label)
  if (await hashProductProductionValueV2(payload) !== row.contentHash) fail(((sfDetailP045)=>new SfProjectCopyText("/source_16c187e758c39da558facc16",`${sfDetailP045} contentHash 不一致`,{p0:sfDetailP045}))(sfCopyParameter(label)))
  return payload
}

interface HumanVisualRequirementProjectionV1 {
  artifactKeys: string[]
}

interface HumanVisualMediaAuditProjectionV1 {
  assets: Array<{
    artifactKey: string
    status: 'fulfilled' | 'text-fallback'
    assetKey: string | null
    contentHash: string
    mimeType: string | null
  }>
}

interface HumanVisualQualityProjectionV1 {
  status: 'passed' | 'revision-required' | 'human-review-required'
  providerReviewCompleted: boolean
  reviews: Array<{
    artifactKey: string
    contentHash: string
    verdict: 'accept' | 'revise' | 'replace' | 'human-review' | 'not-applicable-text-fallback'
    reviewSource: 'multimodal-model' | 'deterministic-fallback'
  }>
}

function parseHumanVisualRequirementProjectionV1(
  value: unknown,
  expectedImageCount: number,
): HumanVisualRequirementProjectionV1 {
  const row = record(value, new SfProjectCopyText("/source_35a920ed7089015356062465",'human visual media requirements'))
  exactKeys(row, ['schema', 'version', 'visual', 'audio'], new SfProjectCopyText("/source_35a920ed7089015356062465",'human visual media requirements'))
  if (row.schema !== 'storyforge.product-media-requirements-artifact' || row.version !== 2
    || !Array.isArray(row.visual) || !Array.isArray(row.audio) || row.visual.length !== expectedImageCount) {
    fail(new SfProjectCopyText("/source_5eaadaf0cf2b196d9c811c2e",'人工审图媒资需求合同无效'))
  }
  const artifactKeys = row.visual.map((value, index) => {
    const item = record(value, ((sfDetailP046)=>new SfProjectCopyText("/source_e190459a2ba5efe33cbbfe81",`human visual requirement[${sfDetailP046}]`,{p0:sfDetailP046}))(sfCopyParameter(index)))
    exactKeys(item, [
      'artifactKey', 'mediaKind', 'sceneTag', 'beatKey', 'prompt', 'altText', 'width', 'height', 'palette',
      'characterAnchorRefs', 'hardConstraints',
    ], ((sfDetailP047)=>new SfProjectCopyText("/source_e190459a2ba5efe33cbbfe81",`human visual requirement[${sfDetailP047}]`,{p0:sfDetailP047}))(sfCopyParameter(index)))
    return boundedText(item.artifactKey, ((sfDetailP048)=>new SfProjectCopyText("/source_c973baa7946f4fdd4d253867",`human visual requirement[${sfDetailP048}].artifactKey`,{p0:sfDetailP048}))(sfCopyParameter(index)), 500)
  }).sort()
  const expected = Array.from({ length: expectedImageCount }, (_, index) => (
    `media.visual.${String(index + 1).padStart(3, '0')}`
  ))
  if (canonicalProductProductionJsonV2(artifactKeys) !== canonicalProductProductionJsonV2(expected)) {
    fail(new SfProjectCopyText("/source_7314545933620266fcc37ec1",'人工审图媒资需求与 Brief 图片数量不一致'))
  }
  return { artifactKeys }
}

function parseHumanVisualMediaAuditProjectionV1(input: {
  value: unknown
  buildNumber: number
  requirementsHash: string
  visualBibleHash: string
  artifactKeys: string[]
}): HumanVisualMediaAuditProjectionV1 {
  const row = record(input.value, new SfProjectCopyText("/source_bdaf79b2c241f67abf2a0e0f",'human visual media audit'))
  exactKeys(row, [
    'schema', 'version', 'buildNumber', 'requirementsHash', 'visualBibleHash', 'assets', 'passed',
  ], new SfProjectCopyText("/source_bdaf79b2c241f67abf2a0e0f",'human visual media audit'))
  if (row.schema !== 'storyforge.text-adventure-media-audit-artifact' || row.version !== 1
    || row.buildNumber !== input.buildNumber || row.requirementsHash !== input.requirementsHash
    || row.visualBibleHash !== input.visualBibleHash || row.passed !== true
    || !Array.isArray(row.assets) || row.assets.length !== input.artifactKeys.length) {
    fail(new SfProjectCopyText("/source_78cce207518044b783754c32",'人工审图 media.audit 与当前 Build 不一致'))
  }
  const assets: HumanVisualMediaAuditProjectionV1['assets'] = row.assets.map((value, index) => {
    const item = record(value, ((sfDetailP049)=>new SfProjectCopyText("/source_7a741534a6b9300c23cd27cd",`human visual media audit asset[${sfDetailP049}]`,{p0:sfDetailP049}))(sfCopyParameter(index)))
    const hasRequirementBinding = Object.prototype.hasOwnProperty.call(item, 'sourceRequirementHash')
      || Object.prototype.hasOwnProperty.call(item, 'requirementBinding')
    exactKeys(item, [
      'artifactKey', 'status', 'assetKey', 'requirementHash', 'contentHash', 'mimeType', 'width', 'height',
      'source', 'license', 'rightsComplete', 'fallbackReason',
      ...(hasRequirementBinding ? ['sourceRequirementHash', 'requirementBinding'] : []),
    ], ((sfDetailP050)=>new SfProjectCopyText("/source_7a741534a6b9300c23cd27cd",`human visual media audit asset[${sfDetailP050}]`,{p0:sfDetailP050}))(sfCopyParameter(index)))
    const status = item.status === 'fulfilled' ? 'fulfilled' : item.status === 'text-fallback' ? 'text-fallback' : null
    if (!status || !isSha256Hash(item.requirementHash) || !isSha256Hash(item.contentHash)
      || item.rightsComplete !== true) fail(((sfDetailP051)=>new SfProjectCopyText("/source_e22cf470f9d31687983e5997",`人工审图 media.audit 图片无效:${sfDetailP051}`,{p0:sfDetailP051}))(sfCopyParameter(index)))
    const artifactKey = boundedText(item.artifactKey, ((sfDetailP052)=>new SfProjectCopyText("/source_8cde87fd99a998f5b53ecc5a",`human visual media audit asset[${sfDetailP052}].artifactKey`,{p0:sfDetailP052}))(sfCopyParameter(index)), 500)
    if (status === 'fulfilled') {
      const sourceRequirementHash = hasRequirementBinding ? item.sourceRequirementHash : item.requirementHash
      const requirementBinding = hasRequirementBinding ? item.requirementBinding : 'generated-for-requirement'
      const assetKey = boundedText(item.assetKey, sfCopyPath(["",".assetKey"],[sfCopyParameter(artifactKey)]), 500)
      const mimeType = boundedText(item.mimeType, sfCopyPath(["",".mimeType"],[sfCopyParameter(artifactKey)]), 200).toLowerCase()
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(mimeType)
        || !isSha256Hash(sourceRequirementHash)
        || !['generated-for-requirement', 'revalidated-reuse'].includes(String(requirementBinding))
        || (requirementBinding === 'generated-for-requirement') !== (sourceRequirementHash === item.requirementHash)
        || !Number.isInteger(item.width) || Number(item.width) < 1
        || !Number.isInteger(item.height) || Number(item.height) < 1
        || typeof item.source !== 'string' || !item.source.trim()
        || typeof item.license !== 'string' || !item.license.trim() || item.fallbackReason !== null) {
        fail(((sfDetailP053)=>new SfProjectCopyText("/source_cecd00ccf122ca0fc6c60d40",`人工审图 media.audit 图片合同无效:${sfDetailP053}`,{p0:sfDetailP053}))(sfCopyParameter(artifactKey)))
      }
      return { artifactKey, status, assetKey, contentHash: item.contentHash, mimeType }
    }
    if (hasRequirementBinding
      && (item.sourceRequirementHash !== null || item.requirementBinding !== 'text-fallback')) {
      fail(((sfDetailP054)=>new SfProjectCopyText("/source_3f1e068c16c34ed094930088",`人工审图 media.audit 纯文字降级需求绑定无效:${sfDetailP054}`,{p0:sfDetailP054}))(sfCopyParameter(artifactKey)))
    }
    if (item.assetKey !== null || item.mimeType !== null || item.width !== null || item.height !== null
      || item.source !== null || item.license !== null
      || typeof item.fallbackReason !== 'string' || !item.fallbackReason.trim()) {
      fail(((sfDetailP055)=>new SfProjectCopyText("/source_c31a1dddde014515dd058a8e",`人工审图 media.audit 纯文字降级合同无效:${sfDetailP055}`,{p0:sfDetailP055}))(sfCopyParameter(artifactKey)))
    }
    return { artifactKey, status, assetKey: null, contentHash: item.contentHash, mimeType: null }
  })
  const keys = assets.map(asset => asset.artifactKey).sort()
  if (canonicalProductProductionJsonV2(keys) !== canonicalProductProductionJsonV2([...input.artifactKeys].sort())
    || new Set(assets.flatMap(asset => asset.assetKey ? [asset.assetKey] : [])).size
      !== assets.filter(asset => asset.assetKey).length) {
    fail(new SfProjectCopyText("/source_fc8df00e9b4c2d240ce3dd88",'人工审图 media.audit 图片覆盖不完整或 assetKey 重复'))
  }
  return { assets }
}

function parseHumanVisualQualityProjectionV1(input: {
  value: unknown
  buildNumber: number
  mediaAuditHash: string
  auditAssets: HumanVisualMediaAuditProjectionV1['assets']
}): HumanVisualQualityProjectionV1 {
  const row = record(input.value, new SfProjectCopyText("/source_27928d0a25d1b1a596d02c9b",'human visual quality review'))
  exactKeys(row, [
    'schema', 'version', 'buildNumber', 'mediaAuditHash', 'status', 'reviews',
    'blockingIssueCount', 'providerReviewCompleted',
  ], new SfProjectCopyText("/source_27928d0a25d1b1a596d02c9b",'human visual quality review'))
  if (row.schema !== 'storyforge.text-adventure-visual-quality-review-artifact' || row.version !== 1
    || row.buildNumber !== input.buildNumber || row.mediaAuditHash !== input.mediaAuditHash
    || !['passed', 'revision-required', 'human-review-required'].includes(String(row.status))
    || !Array.isArray(row.reviews) || row.reviews.length !== input.auditAssets.length
    || !Number.isInteger(row.blockingIssueCount) || Number(row.blockingIssueCount) < 0
    || typeof row.providerReviewCompleted !== 'boolean') fail(new SfProjectCopyText("/source_16899b3bb01d5850de038d7a",'人工审图 quality.visual-review 合同无效'))
  let derivedBlockingIssues = 0
  const reviews: HumanVisualQualityProjectionV1['reviews'] = row.reviews.map((value, index) => {
    const item = record(value, ((sfDetailP056)=>new SfProjectCopyText("/source_474eb77069b67eab4d261d70",`human visual quality review[${sfDetailP056}]`,{p0:sfDetailP056}))(sfCopyParameter(index)))
    exactKeys(item, [
      'artifactKey', 'contentHash', 'verdict', 'scores', 'issues', 'reviewSource',
    ], ((sfDetailP057)=>new SfProjectCopyText("/source_474eb77069b67eab4d261d70",`human visual quality review[${sfDetailP057}]`,{p0:sfDetailP057}))(sfCopyParameter(index)))
    const verdicts = ['accept', 'revise', 'replace', 'human-review', 'not-applicable-text-fallback'] as const
    const verdict = verdicts.find(candidate => candidate === item.verdict)
    const reviewSource = item.reviewSource === 'multimodal-model'
      ? 'multimodal-model' : item.reviewSource === 'deterministic-fallback' ? 'deterministic-fallback' : null
    if (!verdict || !reviewSource || !isSha256Hash(item.contentHash) || !Array.isArray(item.issues)) {
      fail(((sfDetailP058)=>new SfProjectCopyText("/source_e7e8fb8828634b75d06567a3",`人工审图 quality.visual-review 图片无效:${sfDetailP058}`,{p0:sfDetailP058}))(sfCopyParameter(index)))
    }
    for (const [issueIndex, issueValue] of item.issues.entries()) {
      const issue = record(issueValue, ((sfDetailP059,sfDetailP12)=>new SfProjectCopyText("/source_df2bcc2d5b33e6b460a8a5bc",`human visual issue[${sfDetailP059}][${sfDetailP12}]`,{p0:sfDetailP059,p1:sfDetailP12}))(sfCopyParameter(index),sfCopyParameter(issueIndex)))
      exactKeys(issue, ['severity', 'category', 'detail', 'recommendation'], ((sfDetailP060,sfDetailP13)=>new SfProjectCopyText("/source_df2bcc2d5b33e6b460a8a5bc",`human visual issue[${sfDetailP060}][${sfDetailP13}]`,{p0:sfDetailP060,p1:sfDetailP13}))(sfCopyParameter(index),sfCopyParameter(issueIndex)))
      if (!['warning', 'blocking'].includes(String(issue.severity))
        || typeof issue.detail !== 'string' || !issue.detail.trim()
        || typeof issue.recommendation !== 'string' || !issue.recommendation.trim()) {
        fail(((sfDetailP061)=>new SfProjectCopyText("/source_11af9be153745d86a01c04f0",`人工审图 quality.visual-review 问题无效:${sfDetailP061}`,{p0:sfDetailP061}))(sfCopyParameter(index)))
      }
      if (issue.severity === 'blocking') derivedBlockingIssues += 1
    }
    if (reviewSource === 'multimodal-model') {
      const scores = record(item.scores, ((sfDetailP062)=>new SfProjectCopyText("/source_f1fe46b917f6b2eaaf0bab78",`human visual scores[${sfDetailP062}]`,{p0:sfDetailP062}))(sfCopyParameter(index)))
      exactKeys(scores, [
        'requirementFit', 'identityContinuity', 'styleContinuity', 'composition', 'technicalCleanliness',
      ], ((sfDetailP063)=>new SfProjectCopyText("/source_f1fe46b917f6b2eaaf0bab78",`human visual scores[${sfDetailP063}]`,{p0:sfDetailP063}))(sfCopyParameter(index)))
      if (Object.values(scores).some(score => !Number.isInteger(score) || Number(score) < 1 || Number(score) > 5)) {
        fail(((sfDetailP064)=>new SfProjectCopyText("/source_bbe54040b93d7ec9d45810f8",`人工审图 quality.visual-review 评分无效:${sfDetailP064}`,{p0:sfDetailP064}))(sfCopyParameter(index)))
      }
    } else if (item.scores !== null) fail(((sfDetailP065)=>new SfProjectCopyText("/source_bfd73094a99cf81cffa1eebd",`人工审图 quality.visual-review fallback 不应有评分:${sfDetailP065}`,{p0:sfDetailP065}))(sfCopyParameter(index)))
    return {
      artifactKey: boundedText(item.artifactKey, ((sfDetailP066)=>new SfProjectCopyText("/source_65bc651f57b4b19354e424f8",`human visual quality review[${sfDetailP066}].artifactKey`,{p0:sfDetailP066}))(sfCopyParameter(index)), 500),
      contentHash: item.contentHash, verdict, reviewSource,
    }
  })
  const expected = new Map(input.auditAssets.map(asset => [asset.artifactKey, asset]))
  if (new Set(reviews.map(review => review.artifactKey)).size !== reviews.length
    || reviews.some(review => {
      const audit = expected.get(review.artifactKey)
      return !audit || review.contentHash !== audit.contentHash
        || (audit.status === 'fulfilled' ? review.verdict !== 'accept' : review.verdict !== 'not-applicable-text-fallback')
    })) fail(new SfProjectCopyText("/source_041d9238a13689c0e4602f6c",'人工审图 quality.visual-review 未逐项接受当前 audit 图片'))
  const status = row.status as HumanVisualQualityProjectionV1['status']
  const derivedPassed = reviews.every(review => ['accept', 'not-applicable-text-fallback'].includes(review.verdict))
    && derivedBlockingIssues === 0
  if (Number(row.blockingIssueCount) !== derivedBlockingIssues
    || (status === 'passed') !== derivedPassed
    || row.providerReviewCompleted !== reviews.every(review => (
      review.reviewSource === 'multimodal-model' || review.verdict === 'not-applicable-text-fallback'
    ))) fail(new SfProjectCopyText("/source_a9ef335c0184c8b7128e20f2",'人工审图 quality.visual-review 汇总结论无效'))
  return { status, providerReviewCompleted: row.providerReviewCompleted, reviews }
}

async function resolveTextAdventureHumanVisualInputsV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1
}): Promise<ResolvedTextAdventureHumanVisualInputsV1> {
  const { scope, build } = input
  const briefRow = await db.productProductionBriefs
    .where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first()
  if (!briefRow || !await assertRecordInScope(scope, 'productProductionBriefs', briefRow, { owner: 'work' })
    || briefRow.briefHash !== build.briefHash) fail(new SfProjectCopyText("/source_be0679bd008728edf8214f96",'人工审图对应 Brief 不存在或 hash 不一致'))
  const brief = parseProductProductionBriefV3(briefRow.briefJson)
  if (brief.intent.productType !== 'text-adventure' || !brief.textAdventure
    || brief.qualityProfile !== 'commercial-candidate') {
    fail(new SfProjectCopyText("/source_cb944a5f3f0e259b00505498",'逐图人工回执只用于商业候选文字冒险 Build'))
  }
  if (await hashProductProductionValueV2(brief) !== briefRow.briefHash) fail(new SfProjectCopyText("/source_b19e44ebb58849c794ae4927",'人工审图对应 Brief hash 校验失败'))
  const preview = await verifyProductBuildPreviewManifestV1(build.previewManifestJson)
  if (preview.productionKey === '' || preview.buildNumber !== build.buildNumber
    || preview.packageHash !== build.packageHash || preview.previewHash !== build.previewHash
    || preview.runtimePackage.productType !== 'text-adventure') fail(new SfProjectCopyText("/source_32b40b23ab24f62f0dca056c",'人工审图 Preview 与 Build 不一致'))
  const runtimeImages = [...(preview.runtimePackage.presentation?.assets ?? [])]
    .filter(asset => asset.mimeType.startsWith('image/'))
    .sort((left, right) => left.assetKey.localeCompare(right.assetKey))
  if (!runtimeImages.length) fail(new SfProjectCopyText("/source_55c3db3e71750d12db381e9c",'当前文字冒险 Build 没有需要逐图确认的图片'))

  const rows = (await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray())
    .filter(row => row.status === 'accepted' || row.status === 'carried-forward')
  if (rows.some(row => !artifactScopeMatches(row, scope))) fail(new SfProjectCopyText("/source_e560a97558420f9ee663cbde",'人工审图 Artifact 作用域不一致'))
  const byKey = new Map<string, ProductBuildArtifactRecordV1>()
  for (const row of rows) {
    if (row.controlEpoch !== build.controlEpoch) fail(((sfDetailP067)=>new SfProjectCopyText("/source_226c78f2e097e2b61b1efc64",`人工审图 Artifact 来自旧 epoch:${sfDetailP067}`,{p0:sfDetailP067}))(sfCopyParameter(row.artifactKey)))
    if (byKey.has(row.artifactKey)) fail(((sfDetailP068)=>new SfProjectCopyText("/source_5689972c2897b80d0296afeb",`人工审图 Artifact key 重复:${sfDetailP068}`,{p0:sfDetailP068}))(sfCopyParameter(row.artifactKey)))
    byKey.set(row.artifactKey, row)
  }
  const requiredArtifact = (artifactKey: string) => {
    const row = byKey.get(artifactKey)
    if (!row) fail(((sfDetailP069)=>new SfProjectCopyText("/source_16a45a5614a6bdd7e16592e7",`人工审图缺少 Artifact:${sfDetailP069}`,{p0:sfDetailP069}))(sfCopyParameter(artifactKey)))
    return row
  }
  const requirementsRow = requiredArtifact('media.requirements')
  const visualBibleRow = requiredArtifact('media.visual-bible')
  const auditRow = requiredArtifact('media.audit')
  const visualReviewRow = requiredArtifact('quality.visual-review')
  const requirements = parseHumanVisualRequirementProjectionV1(
    await assertJsonArtifactHash(requirementsRow, 'media.requirements'), brief.media.imageCount,
  )
  await assertJsonArtifactHash(visualBibleRow, 'media.visual-bible')
  const audit = parseHumanVisualMediaAuditProjectionV1({
    value: await assertJsonArtifactHash(auditRow, 'media.audit'),
    buildNumber: build.buildNumber, requirementsHash: requirementsRow.contentHash,
    visualBibleHash: visualBibleRow.contentHash, artifactKeys: requirements.artifactKeys,
  })
  const visualReview = parseHumanVisualQualityProjectionV1({
    value: await assertJsonArtifactHash(visualReviewRow, 'quality.visual-review'),
    buildNumber: build.buildNumber, mediaAuditHash: auditRow.contentHash, auditAssets: audit.assets,
  })
  if (visualReview.status !== 'passed' || !visualReview.providerReviewCompleted) {
    fail(((sfDetailP070)=>new SfProjectCopyText("/source_cd145fdffbcfc0f59369aa8e",`独立 Visual QA 尚未通过:${sfDetailP070}`,{p0:sfDetailP070}))(sfCopyParameter(visualReview.status)))
  }
  const auditByAssetKey = new Map(audit.assets.flatMap(item => item.assetKey ? [[item.assetKey, item] as const] : []))
  const reviewByArtifactKey = new Map(visualReview.reviews.map(item => [item.artifactKey, item]))
  const bindingByAssetKey = new Map(preview.mediaBindings.map(item => [item.assetKey, item]))
  const assets: ResolvedTextAdventureHumanVisualInputsV1['assets'] = []
  for (const runtimeAsset of runtimeImages) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(runtimeAsset.mimeType)) {
      fail(((sfDetailP071)=>new SfProjectCopyText("/source_384d6afb0d70d6192a435587",`人工审图不接受未受支持的图片格式:${sfDetailP071}`,{p0:sfDetailP071}))(sfCopyParameter(runtimeAsset.assetKey)))
    }
    const binding = bindingByAssetKey.get(runtimeAsset.assetKey)
    const auditAsset = auditByAssetKey.get(runtimeAsset.assetKey)
    const artifact = binding ? byKey.get(binding.artifactKey) : null
    const review = binding ? reviewByArtifactKey.get(binding.artifactKey) : null
    if (!binding || !auditAsset || auditAsset.status !== 'fulfilled' || !artifact || !review
      || review.verdict !== 'accept' || artifact.id == null || artifact.blobObjectId == null
      || artifact.kind !== 'image' || artifact.contentHash !== runtimeAsset.contentHash
      || runtimeAsset.contentHash !== runtimeAsset.blobContentHash
      || binding.blobContentHash !== runtimeAsset.blobContentHash
      || auditAsset.artifactKey !== artifact.artifactKey || auditAsset.contentHash !== artifact.contentHash
      || review.contentHash !== artifact.contentHash || artifact.mimeType !== runtimeAsset.mimeType
      || auditAsset.mimeType !== runtimeAsset.mimeType || artifact.byteSize !== runtimeAsset.byteSize) {
      fail(((sfDetailP072)=>new SfProjectCopyText("/source_3abb0a30090b20dbbba76617",`人工审图图片未与 Audit/Visual QA/Runtime 闭合:${sfDetailP072}`,{p0:sfDetailP072}))(sfCopyParameter(runtimeAsset.assetKey)))
    }
    await readMediaBlobObjectData({
      scope, blobObjectId: artifact.blobObjectId,
      expected: {
        contentHash: artifact.contentHash,
        mimeType: artifact.mimeType,
        byteSize: artifact.byteSize,
      },
    })
    assets.push({
      assetKey: runtimeAsset.assetKey, artifactKey: artifact.artifactKey,
      contentHash: artifact.contentHash, blobContentHash: runtimeAsset.blobContentHash,
      mimeType: runtimeAsset.mimeType, byteSize: runtimeAsset.byteSize,
      artifactId: artifact.id, blobObjectId: artifact.blobObjectId,
    })
  }
  if (assets.length !== audit.assets.filter(item => item.status === 'fulfilled').length
    || assets.length !== visualReview.reviews.filter(item => item.verdict !== 'not-applicable-text-fallback').length) {
    fail(new SfProjectCopyText("/source_7fc8d3248962a60071d2f2c5",'人工审图图片数量与 Audit/Visual QA 不闭合'))
  }
  return {
    build, briefHash: build.briefHash, packageHash: build.packageHash, previewHash: build.previewHash,
    mediaAuditHash: auditRow.contentHash, visualReviewHash: visualReviewRow.contentHash, assets,
  }
}

function artifactScopeMatches(row: ProductBuildArtifactRecordV1, scope: WorkspaceScope): boolean {
  return row.projectId === scope.projectId && row.worldId === scope.worldId && row.workId === scope.workId
}

async function verifyTextAdventureHumanVisualReviewGateV1(
  row: ProductQualityGateReceiptRecordV1,
  resolved: ResolvedTextAdventureHumanVisualInputsV1,
): Promise<VerifiedTextAdventureHumanVisualReviewGateV1> {
  const gateReceipt = await verifyProductQualityGateReceiptRecordV1(row)
  const evidence = parseTextAdventureHumanVisualReviewEvidenceV1(gateReceipt.measuredJson)
  const expectedAssets = resolved.assets.map(asset => ({
    assetKey: asset.assetKey, artifactKey: asset.artifactKey,
    contentHash: asset.contentHash, blobContentHash: asset.blobContentHash, mimeType: asset.mimeType,
  }))
  if (row.buildId !== resolved.build.id || row.gateId !== TEXT_ADVENTURE_HUMAN_VISUAL_REVIEW_GATE_ID_V1
    || row.gateVersion !== '1' || row.verifierId !== 'storyforge.author-visual-confirmation'
    || row.verifierVersion !== '1' || row.status !== gateReceipt.status || row.receiptHash !== gateReceipt.receiptHash
    || gateReceipt.gateId !== TEXT_ADVENTURE_HUMAN_VISUAL_REVIEW_GATE_ID_V1 || gateReceipt.gateVersion !== '1'
    || gateReceipt.verifierId !== 'storyforge.author-visual-confirmation' || gateReceipt.verifierVersion !== '1'
    || gateReceipt.verifierKind !== 'human-evidence' || gateReceipt.environmentHash !== null
    || gateReceipt.thresholdProfileId !== TEXT_ADVENTURE_HUMAN_VISUAL_REVIEW_POLICY_ID_V1
    || gateReceipt.thresholdProfileVersion !== '1'
    || canonicalProductProductionJsonV2(gateReceipt.inputHashes) !== canonicalProductProductionJsonV2([
      resolved.packageHash, resolved.previewHash, resolved.briefHash,
      resolved.mediaAuditHash, resolved.visualReviewHash,
      ...[...new Set(resolved.assets.map(asset => asset.contentHash))].sort(),
    ])
    || canonicalProductProductionJsonV2(gateReceipt.evidenceRefs) !== canonicalProductProductionJsonV2([
      resolved.mediaAuditHash, resolved.visualReviewHash,
      ...[...new Set(resolved.assets.map(asset => asset.contentHash))].sort(),
    ])
    || evidence.buildNumber !== resolved.build.buildNumber || evidence.packageHash !== resolved.packageHash
    || evidence.previewHash !== resolved.previewHash || evidence.briefHash !== resolved.briefHash
    || evidence.mediaAuditHash !== resolved.mediaAuditHash || evidence.visualReviewHash !== resolved.visualReviewHash
    || canonicalProductProductionJsonV2(evidence.assets.map(asset => ({
      assetKey: asset.assetKey, artifactKey: asset.artifactKey, contentHash: asset.contentHash,
      blobContentHash: asset.blobContentHash, mimeType: asset.mimeType,
    }))) !== canonicalProductProductionJsonV2(expectedAssets)
    || gateReceipt.createdAt !== evidence.confirmedAt
    || gateReceipt.status !== (evidence.passed ? 'passed' : 'failed')) {
    fail(new SfProjectCopyText("/source_c9f3a425ff78ca6d47fddad7",'文字冒险人工审图 evidence、Build 或 gate receipt 不一致'))
  }
  return { row, gateReceipt, evidence }
}

/**
 * Verifies one exact immutable author-visual receipt against the Build's
 * current Preview, Audit, independent Visual QA, Artifact and Blob closure.
 * Mutation commands use this instead of partially re-parsing receipt JSON.
 */
export async function verifyTextAdventureHumanVisualReviewReceiptV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  receiptHash: string
}): Promise<VerifiedTextAdventureHumanVisualReviewGateV1> {
  if (!isSha256Hash(input.receiptHash)) fail(new SfProjectCopyText("/source_baa45a7613c3a44450660c81",'人工审图 receiptHash 无效'))
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) {
    fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  }
  const rows = await db.productQualityGateReceipts
    .where('[buildId+gateId+receiptHash]')
    .equals([build.id!, TEXT_ADVENTURE_HUMAN_VISUAL_REVIEW_GATE_ID_V1, input.receiptHash])
    .toArray()
  if (rows.length !== 1
    || !await assertRecordInScope(scope, 'productQualityGateReceipts', rows[0], { owner: 'work' })) {
    fail(new SfProjectCopyText("/source_36e503cc15b45e353389c005",'人工审图回执不存在、重复或跨 Work'))
  }
  const resolved = await resolveTextAdventureHumanVisualInputsV1({ scope, build })
  return verifyTextAdventureHumanVisualReviewGateV1(rows[0], resolved)
}

async function latestTextAdventureVisualReviewRow(buildId: number, authorOperationId?: string) {
  const rows = (await db.productQualityGateReceipts
    .where('[buildId+gateId]').equals([buildId, TEXT_ADVENTURE_HUMAN_VISUAL_REVIEW_GATE_ID_V1]).toArray())
    .filter(row => row.gateVersion === '1' && (authorOperationId === undefined || row.authorOperationId === authorOperationId))
  if (authorOperationId !== undefined && rows.length > 1) fail(new SfProjectCopyText('/source_472d4daf541d948920e708ce', '逐图审查操作对应多个回执'))
  return rows.sort((left, right) => right.createdAt - left.createdAt || (right.id ?? 0) - (left.id ?? 0))[0]
}

export async function readTextAdventureHumanVisualReviewWorkspaceV1(input: { scope: WorkspaceScope; productBuildId: number }) {
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText('/source_c2bcd22febfe76cb0b4104fc', 'Build 不存在或跨 Work'))
  const resolved = await resolveTextAdventureHumanVisualInputsV1({ scope, build })
  const latest = await latestTextAdventureVisualReviewRow(build.id!)
  if (latest && !await assertRecordInScope(scope, 'productQualityGateReceipts', latest, { owner: 'work' })) fail(new SfProjectCopyText('/source_4c9bfe56a7c75838a4b0ef08', '人工审图回执跨 Work'))
  const receipt = latest ? await verifyTextAdventureHumanVisualReviewGateV1(latest, resolved) : null
  return { ...resolved, receipt }
}

export async function recordTextAdventureHumanVisualReviewV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  decisions: TextAdventureHumanVisualDecisionV1[]
  authority?: { operationId: string; priorReceiptHash: string | null; assertMayCommit: () => Promise<void> }
}): Promise<VerifiedTextAdventureHumanVisualReviewGateV1> {
  const { authority } = input
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  if (!['preview-ready', 'release-ready'].includes(build.status)) fail(new SfProjectCopyText("/source_73b6af76f321e82da5d0125a",'Build 尚未达到逐图人工审查状态'))
  const resolved = await resolveTextAdventureHumanVisualInputsV1({ scope, build })
  if (!Array.isArray(input.decisions) || input.decisions.length !== resolved.assets.length) {
    fail(new SfProjectCopyText("/source_07a32932400c2510a89fcb52",'逐图决定未完整覆盖当前 Build 图片'))
  }
  const decisions = input.decisions.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)
      || Object.keys(value).sort().join(',') !== 'assetKey,decision,note'
      || !['approved', 'rejected'].includes(value.decision)
      || typeof value.note !== 'string' || value.note.length > 2_000) fail(((sfDetailP073)=>new SfProjectCopyText("/source_6be4d97c1e21fc2a93eae20c",`逐图决定无效:${sfDetailP073}`,{p0:sfDetailP073}))(sfCopyParameter(index)))
    const assetKey = boundedText(value.assetKey, `decisions[${index}].assetKey`, 500)
    const note = value.note.trim().normalize('NFC')
    if (value.decision === 'rejected' && !note) fail(((sfDetailP074)=>new SfProjectCopyText("/source_cd131a850ee9b4d08eebfe35",`逐图退回必须填写原因:${sfDetailP074}`,{p0:sfDetailP074}))(sfCopyParameter(assetKey)))
    return { assetKey, decision: value.decision, note }
  }).sort((left, right) => left.assetKey.localeCompare(right.assetKey))
  if (new Set(decisions.map(item => item.assetKey)).size !== decisions.length
    || decisions.some((item, index) => item.assetKey !== resolved.assets[index].assetKey)) {
    fail(new SfProjectCopyText("/source_39a642c42e3eca9a42101759",'逐图决定存在遗漏、重复或未知 assetKey'))
  }
  const confirmedAt = Math.max(Date.now(), build.createdAt)
  const evidence = parseTextAdventureHumanVisualReviewEvidenceV1({
    schema: 'storyforge.text-adventure-human-visual-review-evidence', version: 1,
    buildNumber: build.buildNumber, packageHash: resolved.packageHash, previewHash: resolved.previewHash,
    briefHash: resolved.briefHash, mediaAuditHash: resolved.mediaAuditHash,
    visualReviewHash: resolved.visualReviewHash,
    assets: resolved.assets.map((asset, index) => ({
      assetKey: asset.assetKey, artifactKey: asset.artifactKey,
      contentHash: asset.contentHash, blobContentHash: asset.blobContentHash,
      mimeType: asset.mimeType, decision: decisions[index].decision, note: decisions[index].note,
    })),
    confirmedAt,
    passed: decisions.every(item => item.decision === 'approved'),
  })
  const body = {
    schema: 'storyforge.product-quality-gate-receipt' as const, version: 1 as const,
    gateId: TEXT_ADVENTURE_HUMAN_VISUAL_REVIEW_GATE_ID_V1, gateVersion: '1',
    verifierId: 'storyforge.author-visual-confirmation', verifierVersion: '1',
    verifierKind: 'human-evidence' as const,
    inputHashes: [
      resolved.packageHash, resolved.previewHash, resolved.briefHash,
      resolved.mediaAuditHash, resolved.visualReviewHash,
      ...[...new Set(resolved.assets.map(asset => asset.contentHash))].sort(),
    ],
    environmentHash: null,
    measuredJson: canonicalProductProductionJsonV2(evidence),
    status: (evidence.passed ? 'passed' : 'failed') as ProductQualityGateReceiptStatusV1,
    thresholdProfileId: TEXT_ADVENTURE_HUMAN_VISUAL_REVIEW_POLICY_ID_V1,
    thresholdProfileVersion: '1',
    evidenceRefs: [
      resolved.mediaAuditHash, resolved.visualReviewHash,
      ...[...new Set(resolved.assets.map(asset => asset.contentHash))].sort(),
    ],
    createdAt: confirmedAt,
  }
  const gateReceipt: ProductQualityGateReceiptV1 = {
    ...body, receiptHash: await hashProductProductionValueV2(body),
  }
  const pendingRow = stampNewRecord(scope, 'productQualityGateReceipts', {
    projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
    buildId: build.id!, gateId: gateReceipt.gateId, gateVersion: gateReceipt.gateVersion,
    verifierId: gateReceipt.verifierId, verifierVersion: gateReceipt.verifierVersion,
    status: gateReceipt.status, receiptJson: canonicalProductProductionJsonV2(gateReceipt),
    receiptHash: gateReceipt.receiptHash, createdAt: confirmedAt, ...(authority && { authorOperationId: authority.operationId }),
  } satisfies ProductQualityGateReceiptRecordV1, { owner: 'work' })
  const row = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productBuilds, db.productBuildArtifacts, db.mediaBlobObjects, db.productQualityGateReceipts,
  ), async () => {
    const current = await db.productBuilds.get(build.id!)
    if (!current || current.buildNumber !== build.buildNumber || current.controlEpoch !== build.controlEpoch
      || current.packageHash !== resolved.packageHash || current.previewHash !== resolved.previewHash
      || current.briefHash !== resolved.briefHash || !['preview-ready', 'release-ready'].includes(current.status)
      || current.releasedProductReleaseId != null) fail(new SfProjectCopyText("/source_368916d9dfc0cc798b261ed0",'Build 在写入人工审图回执前已变化'))
    for (const expected of resolved.assets) {
      const [artifact, blob] = await Promise.all([
        db.productBuildArtifacts.get(expected.artifactId),
        db.mediaBlobObjects.get(expected.blobObjectId),
      ])
      if (!artifact || !artifactScopeMatches(artifact, scope)
        || !['accepted', 'carried-forward'].includes(artifact.status)
        || artifact.buildId !== build.id || artifact.controlEpoch !== build.controlEpoch
        || artifact.artifactKey !== expected.artifactKey || artifact.contentHash !== expected.contentHash
        || artifact.blobObjectId !== expected.blobObjectId || artifact.mimeType !== expected.mimeType
        || artifact.byteSize !== expected.byteSize
        || !blob || blob.projectId !== scope.projectId || blob.worldId !== scope.worldId || blob.workId !== scope.workId
        || blob.storageState !== 'ready' || blob.contentHash !== expected.blobContentHash
        || blob.mimeType !== expected.mimeType || blob.byteSize !== expected.byteSize) {
        fail(((sfDetailP075)=>new SfProjectCopyText("/source_bdcb2560b5ddd92372575bbf",`图片在写入人工审图回执前已变化:${sfDetailP075}`,{p0:sfDetailP075}))(sfCopyParameter(expected.assetKey)))
      }
    }
    for (const [artifactKey, contentHash] of [
      ['media.audit', resolved.mediaAuditHash], ['quality.visual-review', resolved.visualReviewHash],
    ] as const) {
      const artifact = await db.productBuildArtifacts.where('[buildId+artifactKey]')
        .equals([build.id!, artifactKey]).filter(item => item.status === 'accepted' || item.status === 'carried-forward').first()
      if (!artifact || artifact.contentHash !== contentHash || artifact.controlEpoch !== build.controlEpoch) {
        fail(((sfDetailP076)=>new SfProjectCopyText("/source_658a06147bbaba3274e495c6",`${sfDetailP076} 在写入人工审图回执前已变化`,{p0:sfDetailP076}))(sfCopyParameter(artifactKey)))
      }
    }
    await authority?.assertMayCommit()
    const latest = await latestTextAdventureVisualReviewRow(build.id!)
    if (authority && (latest?.receiptHash ?? null) !== authority.priorReceiptHash) fail(new SfProjectCopyText('/source_bf28be7bed4416da19a6d54d', '前一份人工审图回执已变化'))
    if (latest) {
      if (!await assertRecordInScope(scope, 'productQualityGateReceipts', latest, { owner: 'work' })) {
        fail(new SfProjectCopyText("/source_4c9bfe56a7c75838a4b0ef08",'人工审图回执跨 Work'))
      }
      const verifiedLatest = await verifyTextAdventureHumanVisualReviewGateV1(latest, resolved)
      const latestDecisions = verifiedLatest.evidence.assets.map(asset => ({
        assetKey: asset.assetKey, decision: asset.decision, note: asset.note,
      }))
      if (canonicalProductProductionJsonV2(latestDecisions) === canonicalProductProductionJsonV2(decisions)) {
        if (authority && latest.authorOperationId !== authority.operationId) fail(new SfProjectCopyText('/source_ac08b0daa3b66ff0a3daf1de', '人工审图决定已经保存'))
        await authority?.assertMayCommit()
        return latest
      }
    }
    const existing = await db.productQualityGateReceipts
      .where('[buildId+gateId+receiptHash]').equals([build.id!, gateReceipt.gateId, gateReceipt.receiptHash]).first()
    if (existing) {
      if (authority && existing.authorOperationId !== authority.operationId) fail(new SfProjectCopyText('/source_f3c81ec4ce6bce820b8113f1', '人工审图回执与另一操作重复'))
      await authority?.assertMayCommit()
      return existing
    }
    const id = await db.productQualityGateReceipts.add(pendingRow) as number
    await authority?.assertMayCommit()
    return { ...pendingRow, id }
  })
  const verified = await verifyTextAdventureHumanVisualReviewGateV1(row, resolved)
  await reconcileCommercialProductBuildReadinessV1({ scope, productBuildId: build.id! })
  return verified
}

export async function readLatestTextAdventureHumanVisualReviewGateV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  authorOperationId?: string
}): Promise<VerifiedTextAdventureHumanVisualReviewGateV1 | null> {
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  const latest = await latestTextAdventureVisualReviewRow(build.id!, input.authorOperationId)
  if (!latest) return null
  if (!await assertRecordInScope(scope, 'productQualityGateReceipts', latest, { owner: 'work' })) fail(new SfProjectCopyText("/source_4c9bfe56a7c75838a4b0ef08",'人工审图回执跨 Work'))
  const resolved = await resolveTextAdventureHumanVisualInputsV1({ scope, build })
  return verifyTextAdventureHumanVisualReviewGateV1(latest, resolved)
}

export async function requirePassedTextAdventureHumanVisualReviewGateV1(input: {
  scope: WorkspaceScope
  productBuildId: number
}): Promise<VerifiedTextAdventureHumanVisualReviewGateV1> {
  const latest = await readLatestTextAdventureHumanVisualReviewGateV1(input)
  if (!latest) fail(new SfProjectCopyText("/source_9ae899b31ba0bc8c5446c239",'商业候选缺少作者逐图确认回执'))
  if (latest.gateReceipt.status !== 'passed' || !latest.evidence.passed) {
    const rejected = latest.evidence.assets.filter(asset => asset.decision === 'rejected')
      .map(asset => `${asset.assetKey}:${asset.note}`)
    fail(((sfDetailP077)=>new SfProjectCopyText("/source_f50edc179898f151d86d9ba1",`商业候选逐图确认未通过:${sfDetailP077}`,{p0:sfDetailP077}))(sfCopyParameter(rejected.join(',') || 'unknown')))
  }
  return latest
}

export async function listCompletedProductBuildPlaythroughsV1(input: {
  scope: WorkspaceScope
  productBuildId: number
}): Promise<CompletedProductBuildPlaythroughV1[]> {
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  const sessions = await db.productRuntimeSessions.where('productBuildId').equals(build.id!).toArray()
  const completed: CompletedProductBuildPlaythroughV1[] = []
  for (const session of sessions) {
    if (session.projectId !== scope.projectId || session.worldId !== scope.worldId || session.workId !== scope.workId
      || session.productReleaseId != null || session.runtimeSourceHash !== build.packageHash) continue
    const state = await readProductRuntimeState(session.id!)
    if (!state.narrative?.completed || !state.narrative.endingKey
      || state.narrative.contentHash !== build.packageHash) continue
    const events = await db.productRuntimeEvents.where('sessionId').equals(session.id!).toArray()
    const routeEvents = await createRouteEvidence(events)
    const actionEvents = session.kind === 'text-adventure'
      ? await createHumanPlaytestActionEvidence(events) : []
    const ending = routeEvents[routeEvents.length - 1]
    const started = routeEvents[0]
    const committedActions = events.filter(event => event.type === 'adventure.action.committed')
    const dialogueActionCount = committedActions.filter(event => {
      const payload = eventPayload(event)
      return payload.kind === 'talk'
    }).length
    const meaningfulActionCount = new Set(committedActions.filter(event => {
      const payload = eventPayload(event)
      return payload.outcome !== 'not-attempted'
    }).map(event => boundedText(eventPayload(event).actionKey, 'adventure.action.actionKey', 500))).size
    completed.push({
      sessionId: session.id!, sessionKind: session.kind, endingKey: ending.endingKey!,
      choiceCount: routeEvents.filter(event => event.kind === 'choice').length,
      actionCount: committedActions.length, meaningfulActionCount, dialogueActionCount,
      startedAt: started.createdAt, completedAt: ending.createdAt,
      elapsedMs: Math.max(0, ending.createdAt - started.createdAt),
      eventStreamHash: await hashProductProductionValueV2(
        humanPlaytestEventStreamProjection(routeEvents, actionEvents),
      ),
    })
  }
  return completed.sort((left, right) => right.completedAt - left.completedAt || right.sessionId - left.sessionId)
}

async function prepareMainRouteReceipt(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1
  session: Pick<ProductRuntimeSession, 'runtimeSourceHash' | 'kind'>
  routeEvents: ProductMainRouteEventEvidenceV1[]
  environment: ProductPlaythroughBrowserEnvironmentV1
  confirmedAt: number
}, authority?: ProductQualityGateCommitAuthorityV1) {
  const { scope, build, session, routeEvents, environment, confirmedAt } = input
  const endingKey = routeEvents[routeEvents.length - 1].endingKey!
  const eventStreamHash = await hashProductProductionValueV2(routeEvents)
  const evidence: ProductMainRoutePlaythroughEvidenceV1 = {
    schema: 'storyforge.product-main-route-playthrough-evidence', version: 1,
    packageHash: build.packageHash, previewHash: build.previewHash,
    runtimeSourceHash: session.runtimeSourceHash!, sessionKind: session.kind,
    routeEvents, eventStreamHash,
    choiceCount: routeEvents.filter(event => event.kind === 'choice').length,
    endingKey, environment,
    confirmation: { kind: 'author-confirmed-main-route', confirmedAt },
  }
  const body = {
    schema: 'storyforge.product-quality-gate-receipt' as const, version: 1 as const,
    gateId: PRODUCT_MAIN_ROUTE_PLAYTHROUGH_GATE_ID_V1, gateVersion: '1',
    verifierId: 'storyforge.author-main-route-confirmation', verifierVersion: '1',
    verifierKind: 'human-evidence' as const,
    inputHashes: [build.packageHash, build.previewHash, eventStreamHash],
    environmentHash: await hashProductProductionValueV2(environment),
    measuredJson: canonicalProductProductionJsonV2(evidence),
    status: 'passed' as const,
    thresholdProfileId: PRODUCT_MAIN_ROUTE_PLAYTHROUGH_POLICY_ID_V1,
    thresholdProfileVersion: '1', evidenceRefs: [eventStreamHash], createdAt: confirmedAt,
  }
  const gateReceipt: ProductQualityGateReceiptV1 = { ...body, receiptHash: await hashProductProductionValueV2(body) }
  return stampNewRecord(scope, 'productQualityGateReceipts', {
    projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
    buildId: build.id!, gateId: gateReceipt.gateId, gateVersion: gateReceipt.gateVersion,
    verifierId: gateReceipt.verifierId, verifierVersion: gateReceipt.verifierVersion,
    status: gateReceipt.status, receiptJson: canonicalProductProductionJsonV2(gateReceipt),
    receiptHash: gateReceipt.receiptHash, createdAt: confirmedAt, ...(authority && { authorOperationId: authority.operationId }),
  } satisfies ProductQualityGateReceiptRecordV1, { owner: 'work' })
}

export async function recordProductBuildMainRoutePlaythroughV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  productRuntimeSessionId: number
  expectedReviewedStreamHash?: string
  expectedPriorReceiptHash?: string | null
  authorConfirmation: 'author-confirmed-main-route'
  environment: ProductPlaythroughBrowserEnvironmentV1
}, authority?: ProductQualityGateCommitAuthorityV1): Promise<VerifiedProductMainRoutePlaythroughGateV1> {
  if (input.authorConfirmation !== 'author-confirmed-main-route') fail(new SfProjectCopyText("/source_19cc0bead51dcddf7881f920",'必须由作者明确确认已完成主路线试玩'))
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  if (!['preview-ready', 'release-ready'].includes(build.status)) fail(new SfProjectCopyText("/source_b4ebdf3d5e423c3fa12f820d",'Build 尚未达到可试玩验收状态'))
  const briefRow = await db.productProductionBriefs
    .where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first()
  if (!briefRow || !await assertRecordInScope(scope, 'productProductionBriefs', briefRow, { owner: 'work' })
    || briefRow.briefHash !== build.briefHash) fail(new SfProjectCopyText("/source_086155d273a74627366972b5",'Build 对应 Brief 不存在或 hash 不一致'))
  const brief = parseProductProductionBriefV3(briefRow.briefJson)
  if (await hashProductProductionValueV2(brief) !== briefRow.briefHash) fail(new SfProjectCopyText("/source_fb9bb4d888b4d8f69e0d02fd",'Build 对应 Brief hash 校验失败'))
  if (brief.qualityProfile !== 'commercial-candidate' && !classifyAvgAuthorPrototypeBriefV1(brief)) fail(new SfProjectCopyText("/source_354f42ef2d3cb8d3ebcad1c8",'主路线人工回执仅用于已登记的商业候选或 AVG 作者原型'))
  await assertAvgPrototypeBuildWriteEnabledV1(scope, build.id!, brief)
  const session = await db.productRuntimeSessions.get(input.productRuntimeSessionId)
  const expectedSessionKind: ProductRuntimeKind = brief.intent.productType
  if (!session || session.projectId !== scope.projectId || session.worldId !== scope.worldId
    || session.workId !== scope.workId || session.productBuildId !== build.id || session.productReleaseId != null
    || session.runtimeSourceHash !== build.packageHash || session.kind !== expectedSessionKind) {
    fail(new SfProjectCopyText("/source_d3df22242d3b4ed73008ef7a",'试玩会话未绑定当前 Build/packageHash/产品类型'))
  }
  const [state, events] = await Promise.all([
    readProductRuntimeState(session.id!),
    db.productRuntimeEvents.where('sessionId').equals(session.id!).toArray(),
  ])
  if (!state.narrative?.completed || !state.narrative.endingKey
    || state.narrative.contentHash !== build.packageHash) fail(new SfProjectCopyText("/source_a38eeb8cd4a22247038ccf5e",'试玩尚未到达当前 Build 的冻结叙事结局'))
  for (const event of events) {
    if (event.projectId !== scope.projectId || event.sessionId !== session.id
      || (event.worldGroupId ?? null) !== (session.worldGroupId ?? null)) fail(new SfProjectCopyText("/source_4f8291fb4cffb8ac77fa4d66",'试玩事件作用域不一致'))
  }
  const routeEvents = await createRouteEvidence(events)
  const endingKey = routeEvents[routeEvents.length - 1].endingKey!
  if (endingKey !== state.narrative.endingKey) fail(new SfProjectCopyText("/source_b5d6f1c8c7c2ff9985c7aeeb",'事件路线与重放终态结局不一致'))
  const environment = parsePlaythroughEnvironment(input.environment)
  const confirmedAt = Math.max(Date.now(), routeEvents[routeEvents.length - 1].createdAt)
  if (input.expectedReviewedStreamHash !== undefined) {
    const actionEvents = session.kind === 'text-adventure' ? await createHumanPlaytestActionEvidence(events) : []
    const reviewedHash = await hashProductProductionValueV2(humanPlaytestEventStreamProjection(routeEvents, actionEvents))
    if (reviewedHash !== input.expectedReviewedStreamHash) fail(new SfProjectCopyText('/source_c2d016da02e7cb821d4f1359', '试玩路线与作者审核版本不一致'))
  }
  const pendingRow = await prepareMainRouteReceipt({ scope, build, session, routeEvents, environment, confirmedAt }, authority)
  const row = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productBuilds, db.productProductionBriefs, db.productRuntimeSessions,
    db.productRuntimeEvents, db.productBuildArtifacts, db.productQualityGateReceipts,
  ), async () => {
    const [currentBuild, currentBrief, currentSession] = await Promise.all([
      db.productBuilds.get(build.id!),
      db.productProductionBriefs.where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first(),
      db.productRuntimeSessions.get(session.id!),
    ])
    if (!currentBuild || currentBuild.packageHash !== build.packageHash || currentBuild.previewHash !== build.previewHash
      || !currentBrief || currentBrief.briefHash !== briefRow.briefHash
      || !currentSession || currentSession.productBuildId !== build.id
      || currentSession.runtimeSourceHash !== build.packageHash) fail(new SfProjectCopyText("/source_94c77a7ce142392e87e7867d",'Build/Brief/试玩会话在写入回执前已变化'))
    const currentEvents = await db.productRuntimeEvents.where('sessionId').equals(session.id!).toArray()
    const currentRouteEvents = currentEvents
      .filter(event => ['narrative.started', 'narrative.choice.committed', 'narrative.ending.reached'].includes(event.type))
      .sort((left, right) => left.sequence - right.sequence)
    if (currentRouteEvents.length !== routeEvents.length
      || currentRouteEvents.some((event, index) => event.sequence !== routeEvents[index].sequence)) {
      fail(new SfProjectCopyText("/source_a3825da20adbfadaaa67ab39",'试玩路线在写入回执前已变化'))
    }
    if (input.expectedReviewedStreamHash !== undefined) {
      const currentActionEvidence = session.kind === 'text-adventure' ? await createHumanPlaytestActionEvidence(currentEvents) : []
      const currentStream = humanPlaytestEventStreamProjection(await createRouteEvidence(currentRouteEvents), currentActionEvidence)
      if (await hashProductProductionValueV2(currentStream) !== input.expectedReviewedStreamHash) fail(new SfProjectCopyText('/source_a3825da20adbfadaaa67ab39', '试玩路线在写入回执前已变化'))
    }
    await assertAvgPrototypeBuildWriteEnabledV1(scope, build.id!, brief)
    if (input.expectedPriorReceiptHash !== undefined) {
      const prior = await readLatestProductBuildMainRouteGateV1({ scope, productBuildId: build.id! })
      if ((prior?.gateReceipt.receiptHash ?? null) !== input.expectedPriorReceiptHash) fail(new SfProjectCopyText('/source_2d888bc976c0c84a66e07cd0', '主路线回执在审核后已变化'))
    }
    await authority?.assertMayCommit()
    const existing = await db.productQualityGateReceipts
      .where('[buildId+gateId+receiptHash]').equals([
        build.id!, pendingRow.gateId, pendingRow.receiptHash,
      ]).first()
    if (existing) {
      if (authority && existing.authorOperationId !== authority.operationId) fail(new SfProjectCopyText('/source_67d6be497c32750dbd1d4a04', '试玩路线回执已由另一操作保存'))
      return existing
    }
    const id = await db.productQualityGateReceipts.add(pendingRow) as number
    await authority?.assertMayCommit()
    return { ...pendingRow, id }
  })
  const verified = await verifyPlaythroughGateReceipt(row, {
    buildId: build.id!, packageHash: build.packageHash, previewHash: build.previewHash,
  })
  await reconcileCommercialProductBuildReadinessV1({ scope, productBuildId: build.id! })
  return verified
}

export async function readLatestProductBuildMainRouteGateV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  authorOperationId?: string
}): Promise<VerifiedProductMainRoutePlaythroughGateV1 | null> {
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  const rows = await db.productQualityGateReceipts
    .where('[buildId+gateId]').equals([build.id!, PRODUCT_MAIN_ROUTE_PLAYTHROUGH_GATE_ID_V1])
    .filter(row => input.authorOperationId === undefined || row.authorOperationId === input.authorOperationId).toArray()
  if (input.authorOperationId !== undefined && rows.length > 1) fail(new SfProjectCopyText('/source_c727ac85963bacd7c51b06f7', '试玩验收操作对应多个回执'))
  rows.sort((left, right) => right.createdAt - left.createdAt || (right.id ?? 0) - (left.id ?? 0))
  const latest = rows[0]
  if (!latest) return null
  if (!await assertRecordInScope(scope, 'productQualityGateReceipts', latest, { owner: 'work' })) fail(new SfProjectCopyText("/source_3ab801f03d181b9ed5a312fa",'质量回执跨 Work'))
  return verifyPlaythroughGateReceipt(latest, {
    buildId: build.id!, packageHash: build.packageHash, previewHash: build.previewHash,
  })
}

export async function requirePassedProductBuildMainRouteGateV1(input: {
  scope: WorkspaceScope
  productBuildId: number
}): Promise<VerifiedProductMainRoutePlaythroughGateV1> {
  const latest = await readLatestProductBuildMainRouteGateV1(input)
  if (!latest) fail(new SfProjectCopyText("/source_42e5d7798385d4cead49f3bd",'商业候选缺少作者确认的真实主路线试玩回执'))
  if (latest.gateReceipt.status !== 'passed') fail(new SfProjectCopyText("/source_60c1fd7e6f3ea1e5daf2852f",'商业候选主路线试玩回执未通过'))
  return latest
}

export async function recordTextAdventureHumanPlaytestV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  productRuntimeSessionId: number
  expectedReviewedStreamHash?: string
  expectedPriorReceiptHash?: string | null
  confirmMainRoute?: boolean
  participantRole: TextAdventureHumanPlaytestParticipantRoleV1
  participantLabel: string
  participantDeclaration: 'author-self-attestation' | 'not-involved-in-production'
  assessment: TextAdventureHumanPlaytestAssessmentV1
  environment: ProductPlaythroughBrowserEnvironmentV1
}, authority?: ProductQualityGateCommitAuthorityV1): Promise<VerifiedTextAdventureHumanPlaytestGateV1> {
  if (!['author', 'independent-player'].includes(input.participantRole)) fail(new SfProjectCopyText("/source_ff8fd8430263e65cb8c9337f",'真人试玩参与者角色无效'))
  if (input.confirmMainRoute && input.participantRole !== 'author') fail(new SfProjectCopyText('/source_667580be3245bd5bc9417712', '只有作者可以确认主路线试玩'))
  const participant = {
    label: boundedText(input.participantLabel, new SfProjectCopyText("/source_5c9f95323e296e564648992d",'真人试玩参与者标识'), 200),
    declaration: input.participantDeclaration,
  }
  if (participant.declaration !== (input.participantRole === 'author'
    ? 'author-self-attestation' : 'not-involved-in-production')) fail(new SfProjectCopyText("/source_5b3f9f64e149190df3afe220",'真人试玩身份声明与角色不一致'))
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  if (!['preview-ready', 'release-ready'].includes(build.status)) fail(new SfProjectCopyText("/source_b4ebdf3d5e423c3fa12f820d",'Build 尚未达到可试玩验收状态'))
  const briefRow = await db.productProductionBriefs
    .where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first()
  if (!briefRow || !await assertRecordInScope(scope, 'productProductionBriefs', briefRow, { owner: 'work' })
    || briefRow.briefHash !== build.briefHash) fail(new SfProjectCopyText("/source_086155d273a74627366972b5",'Build 对应 Brief 不存在或 hash 不一致'))
  const brief = parseProductProductionBriefV3(briefRow.briefJson)
  if (await hashProductProductionValueV2(brief) !== briefRow.briefHash) fail(new SfProjectCopyText("/source_fb9bb4d888b4d8f69e0d02fd",'Build 对应 Brief hash 校验失败'))
  if (brief.intent.productType !== 'text-adventure' || brief.qualityProfile !== 'commercial-candidate') {
    fail(new SfProjectCopyText("/source_ea8e640d14343dac3a9a3c24",'双角色真人试玩回执只用于商业候选文字冒险 Build'))
  }
  const session = await db.productRuntimeSessions.get(input.productRuntimeSessionId)
  if (!session || session.projectId !== scope.projectId || session.worldId !== scope.worldId
    || session.workId !== scope.workId || session.productBuildId !== build.id || session.productReleaseId != null
    || session.runtimeSourceHash !== build.packageHash || session.kind !== 'text-adventure') {
    fail(new SfProjectCopyText("/source_fc809fe31470c2521cb50109",'真人试玩会话未绑定当前文字冒险 Build/packageHash'))
  }
  const [state, events] = await Promise.all([
    readProductRuntimeState(session.id!),
    db.productRuntimeEvents.where('sessionId').equals(session.id!).toArray(),
  ])
  if (!state.narrative?.completed || !state.narrative.endingKey
    || state.narrative.contentHash !== build.packageHash) fail(new SfProjectCopyText("/source_43e1e403ff9419ed04296187",'真人试玩尚未到达当前 Build 的冻结叙事结局'))
  for (const event of events) {
    if (event.projectId !== scope.projectId || event.sessionId !== session.id
      || (event.worldGroupId ?? null) !== (session.worldGroupId ?? null)) fail(new SfProjectCopyText("/source_d9f85b39e594a34268dfa790",'真人试玩事件作用域不一致'))
  }
  const [routeEvents, actionEvents] = await Promise.all([
    createRouteEvidence(events), createHumanPlaytestActionEvidence(events),
  ])
  const preview = await verifyProductBuildPreviewManifestV1(build.previewManifestJson)
  if (preview.previewHash !== build.previewHash || preview.packageHash !== build.packageHash
    || preview.runtimePackage.productType !== 'text-adventure' || preview.runtimePackage.adventure?.version !== 2) {
    fail(new SfProjectCopyText("/source_fd94bf87b1ce12db476d92f6",'真人试玩 Build Preview 不是当前冻结 Adventure V2 包'))
  }
  let routeNodeKey = preview.runtimePackage.narrative.entryNodeKey
  if (routeEvents[0].nodeKey !== routeNodeKey) fail(new SfProjectCopyText("/source_af7f9a9267561fc84f19a657",'真人试玩起点与当前 Build 不一致'))
  for (const event of routeEvents.slice(1, -1)) {
    const choice = preview.runtimePackage.narrative.choices.find(item => item.choiceKey === event.choiceKey)
    if (!choice || choice.sourceNodeKey !== routeNodeKey || event.fromNodeKey !== routeNodeKey
      || choice.targetNodeKey !== event.toNodeKey) fail(((sfDetailP078)=>new SfProjectCopyText("/source_e145d694d57a8f096b6d6bb8",`真人试玩选择不属于当前 Build:${sfDetailP078}`,{p0:sfDetailP078}))(sfCopyParameter(event.choiceKey ?? 'missing')))
    routeNodeKey = choice.targetNodeKey
  }
  if (routeNodeKey !== routeEvents[routeEvents.length - 1].endingKey
    || preview.runtimePackage.narrative.nodes.find(node => node.key === routeNodeKey)?.kind !== 'ending') {
    fail(new SfProjectCopyText("/source_72e2242fecabf73955273062",'真人试玩结局不属于当前 Build'))
  }
  const buildActions = new Map(preview.runtimePackage.adventure.actions.map(action => [action.key, action.kind]))
  if (actionEvents.some(event => buildActions.get(event.actionKey) !== event.kind)) {
    fail(new SfProjectCopyText("/source_1053df78f417de371ee2a58b",'真人试玩包含不属于当前 Build 的行动'))
  }
  const startedAt = routeEvents[0].createdAt
  const completedAt = routeEvents[routeEvents.length - 1].createdAt
  if (completedAt <= startedAt) fail(new SfProjectCopyText("/source_25c6ed5463d5854dbfee1d49",'真人试玩缺少可计时的真实起止间隔'))
  const endingKey = routeEvents[routeEvents.length - 1].endingKey!
  if (endingKey !== state.narrative.endingKey) fail(new SfProjectCopyText("/source_8412e30e77f83c65c6402861",'真人试玩路线与重放终态结局不一致'))
  const targetPlayMinutes = Math.round(brief.scale.targetPlayMinutes)
  const thresholds = {
    targetPlayMinutes,
    minimumElapsedMs: Math.max(60_000, Math.round(targetPlayMinutes * 60_000 * 0.75)),
    maximumElapsedMs: Math.max(60_000, Math.round(targetPlayMinutes * 60_000 * 1.25)),
    minimumChoiceCount: Math.max(2, Math.ceil(targetPlayMinutes / 6)),
    minimumActionCount: Math.max(6, Math.ceil(targetPlayMinutes / 4)),
  }
  const environment = parsePlaythroughEnvironment(input.environment)
  const assessment = parseHumanPlaytestAssessment(input.assessment)
  const eventStreamHash = await hashProductProductionValueV2(
    humanPlaytestEventStreamProjection(routeEvents, actionEvents),
  )
  if (input.expectedReviewedStreamHash !== undefined && eventStreamHash !== input.expectedReviewedStreamHash) {
    fail(new SfProjectCopyText('/source_c2efa7d4c897a21286f0e387', '真人试玩路线与审核版本不一致'))
  }
  const address = { scope, productBuildId: build.id! }
  const prior = await readLatestTextAdventureHumanPlaytestGateV1(address)
  if (input.expectedPriorReceiptHash !== undefined && (prior?.gateReceipt.receiptHash ?? null) !== input.expectedPriorReceiptHash) {
    fail(new SfProjectCopyText('/source_218283329596b4503b7ef43f', '真人试玩回执在审核后已变化'))
  }
  const needsMainRoute = input.confirmMainRoute && !await readLatestProductBuildMainRouteGateV1(address)
  const confirmedAt = Math.max(Date.now(), completedAt, prior?.gateReceipt.createdAt ?? 0)
  const sessionWithoutHash: Omit<TextAdventureHumanPlaytestSessionEvidenceV1, 'sessionEvidenceHash'> = {
    participantRole: input.participantRole, participant, sessionKind: 'text-adventure', routeEvents, actionEvents,
    eventStreamHash, endingKey, startedAt, completedAt, elapsedMs: completedAt - startedAt,
    choiceCount: routeEvents.filter(event => event.kind === 'choice').length,
    actionCount: actionEvents.length,
    meaningfulActionCount: new Set(actionEvents.filter(event => event.outcome !== 'not-attempted')
      .map(event => event.actionKey)).size,
    dialogueActionCount: actionEvents.filter(event => event.kind === 'talk').length,
    thresholds, environment, assessment, confirmedAt, passed: false,
  }
  sessionWithoutHash.passed = humanPlaytestSessionPassed(sessionWithoutHash)
  const candidateSession: TextAdventureHumanPlaytestSessionEvidenceV1 = {
    ...sessionWithoutHash,
    sessionEvidenceHash: await humanPlaytestSessionEvidenceHash(sessionWithoutHash),
  }
  const priorSameStream = prior?.evidence.sessions.find(item => item.eventStreamHash === eventStreamHash) ?? null
  if (priorSameStream && priorSameStream.participantRole !== input.participantRole) {
    fail(new SfProjectCopyText("/source_83413497d91ba659953c1243",'同一个事件流不能同时冒充作者与独立玩家试玩'))
  }
  if (!needsMainRoute && priorSameStream && canonicalProductProductionJsonV2({
    ...priorSameStream, confirmedAt: 0, sessionEvidenceHash: '',
  }) === canonicalProductProductionJsonV2({
    ...candidateSession, confirmedAt: 0, sessionEvidenceHash: '',
  })) {
    if (authority && prior?.row.authorOperationId !== authority.operationId) fail(new SfProjectCopyText('/source_d4612cb0e17964e48eb1e17e', '该真人试玩评价已保存'))
    return prior!
  }
  const sessions = [
    ...(prior?.evidence.sessions.filter(item => item.eventStreamHash !== eventStreamHash) ?? []),
    candidateSession,
  ].sort((left, right) => left.confirmedAt - right.confirmedAt
    || left.sessionEvidenceHash.localeCompare(right.sessionEvidenceHash))
  if (sessions.length > 20) fail(new SfProjectCopyText("/source_84a7860463e5464bf0b3874a",'真人试玩回执最多保留 20 个完整会话；请生成新 Build 收口历史'))
  const author = latestHumanSession(sessions, 'author')
  const independent = latestHumanSession(sessions, 'independent-player')
  const evidence: TextAdventureHumanPlaytestCoverageEvidenceV1 = {
    schema: 'storyforge.text-adventure-human-playtest-coverage-evidence', version: 1,
    buildNumber: build.buildNumber, packageHash: build.packageHash, previewHash: build.previewHash,
    briefHash: build.briefHash, sessions,
    authorSessionEvidenceHash: author?.sessionEvidenceHash ?? null,
    independentPlayerSessionEvidenceHash: independent?.sessionEvidenceHash ?? null,
    passed: Boolean(author?.passed && independent?.passed && author.eventStreamHash !== independent.eventStreamHash),
  }
  const status = humanCoverageStatus(evidence)
  const sessionHashes = sessions.map(item => item.sessionEvidenceHash)
  const body = {
    schema: 'storyforge.product-quality-gate-receipt' as const, version: 1 as const,
    gateId: TEXT_ADVENTURE_HUMAN_PLAYTEST_GATE_ID_V1, gateVersion: '1',
    verifierId: 'storyforge.text-adventure-human-playtest-coverage', verifierVersion: '1',
    verifierKind: 'human-evidence' as const,
    inputHashes: [build.packageHash, build.previewHash, build.briefHash, ...sessionHashes],
    environmentHash: await hashProductProductionValueV2(sessions.map(item => ({
      participantRole: item.participantRole,
      sessionEvidenceHash: item.sessionEvidenceHash,
      environment: item.environment,
    }))),
    measuredJson: canonicalProductProductionJsonV2(evidence), status,
    thresholdProfileId: TEXT_ADVENTURE_HUMAN_PLAYTEST_POLICY_ID_V1,
    thresholdProfileVersion: '1', evidenceRefs: sessionHashes,
    createdAt: Math.max(...sessions.map(item => item.confirmedAt)),
  }
  const gateReceipt: ProductQualityGateReceiptV1 = {
    ...body, receiptHash: await hashProductProductionValueV2(body),
  }
  const pendingRow = stampNewRecord(scope, 'productQualityGateReceipts', {
    projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
    buildId: build.id!, gateId: gateReceipt.gateId, gateVersion: gateReceipt.gateVersion,
    verifierId: gateReceipt.verifierId, verifierVersion: gateReceipt.verifierVersion,
    status: gateReceipt.status, receiptJson: canonicalProductProductionJsonV2(gateReceipt),
    receiptHash: gateReceipt.receiptHash, createdAt: gateReceipt.createdAt,
    ...(authority && { authorOperationId: authority.operationId }),
  } satisfies ProductQualityGateReceiptRecordV1, { owner: 'work' })
  const mainRouteRow = needsMainRoute
    ? await prepareMainRouteReceipt({ scope, build, session, routeEvents, environment, confirmedAt }, authority) : null
  const relevantEventTypes = ['narrative.started', 'narrative.choice.committed', 'narrative.ending.reached', 'adventure.action.committed']
  const snapshotRelevantEvents = (source: ProductRuntimeEvent[]) => source.filter(event => relevantEventTypes.includes(event.type))
    .map(event => ({ sequence: event.sequence, type: event.type, payloadJson: event.payloadJson, createdAt: event.createdAt }))
    .sort((left, right) => left.sequence - right.sequence)
  const frozenRelevantEvents = snapshotRelevantEvents(events)
  const row = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productBuilds, db.productProductionBriefs, db.productRuntimeSessions,
    db.productRuntimeEvents, db.productQualityGateReceipts,
  ), async () => {
    const [currentBuild, currentBrief, currentSession] = await Promise.all([
      db.productBuilds.get(build.id!),
      db.productProductionBriefs.where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first(),
      db.productRuntimeSessions.get(session.id!),
    ])
    if (!currentBuild || currentBuild.packageHash !== build.packageHash || currentBuild.previewHash !== build.previewHash
      || !['preview-ready', 'release-ready'].includes(currentBuild.status)
      || !currentBrief || currentBrief.briefHash !== briefRow.briefHash
      || !currentSession || currentSession.productBuildId !== build.id
      || currentSession.runtimeSourceHash !== build.packageHash || currentSession.productReleaseId != null
      || currentSession.projectId !== scope.projectId || currentSession.worldId !== scope.worldId
      || currentSession.workId !== scope.workId) fail(new SfProjectCopyText("/source_1286beace2167bf391676a95",'Build/Brief/真人试玩会话在写入回执前已变化'))
    const currentRelevantEvents = snapshotRelevantEvents(await db.productRuntimeEvents.where('sessionId').equals(session.id!).toArray())
    if (canonicalProductProductionJsonV2(currentRelevantEvents) !== canonicalProductProductionJsonV2(frozenRelevantEvents)) {
      fail(new SfProjectCopyText("/source_eb21c31e5ea06d96e3a99e87",'真人试玩事件流在写入回执前已变化'))
    }
    const latest = await latestTextAdventureHumanPlaytestRow(build.id!)
    if (latest?.receiptJson !== prior?.row.receiptJson) fail(new SfProjectCopyText('/source_0d47f0f86a8e95e9ab343a08', '真人试玩回执在写入前已变化'))
    await authority?.assertMayCommit()
    if (mainRouteRow && !await readLatestProductBuildMainRouteGateV1(address)) {
      await db.productQualityGateReceipts.add(mainRouteRow)
    }
    const id = await db.productQualityGateReceipts.add(pendingRow) as number
    await authority?.assertMayCommit()
    return { ...pendingRow, id }
  })
  const verified = await verifyTextAdventureHumanPlaytestGateReceiptV1(row, {
    buildId: build.id!, buildNumber: build.buildNumber, packageHash: build.packageHash,
    previewHash: build.previewHash, briefHash: build.briefHash, targetPlayMinutes,
  })
  await reconcileCommercialProductBuildReadinessV1({ scope, productBuildId: build.id! })
  return verified
}

async function latestTextAdventureHumanPlaytestRow(buildId: number, authorOperationId?: string) {
  const rows = await db.productQualityGateReceipts
    .where('[buildId+gateId]').equals([buildId, TEXT_ADVENTURE_HUMAN_PLAYTEST_GATE_ID_V1])
    .filter(row => authorOperationId === undefined || row.authorOperationId === authorOperationId).toArray()
  if (authorOperationId !== undefined && rows.length > 1) fail(new SfProjectCopyText('/source_ddd5a81e34705f6684326d7e', '真人试玩操作对应多个回执'))
  return rows.sort((left, right) => right.createdAt - left.createdAt || (right.id ?? 0) - (left.id ?? 0))[0]
}

export async function readLatestTextAdventureHumanPlaytestGateV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  authorOperationId?: string
}): Promise<VerifiedTextAdventureHumanPlaytestGateV1 | null> {
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  const briefRow = await db.productProductionBriefs
    .where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first()
  if (!briefRow || !await assertRecordInScope(scope, 'productProductionBriefs', briefRow, { owner: 'work' })
    || briefRow.briefHash !== build.briefHash) fail(new SfProjectCopyText("/source_086155d273a74627366972b5",'Build 对应 Brief 不存在或 hash 不一致'))
  const brief = parseProductProductionBriefV3(briefRow.briefJson)
  if (await hashProductProductionValueV2(brief) !== build.briefHash) fail(new SfProjectCopyText("/source_fb9bb4d888b4d8f69e0d02fd",'Build 对应 Brief hash 校验失败'))
  const latest = await latestTextAdventureHumanPlaytestRow(build.id!, input.authorOperationId)
  if (!latest) return null
  if (!await assertRecordInScope(scope, 'productQualityGateReceipts', latest, { owner: 'work' })) fail(new SfProjectCopyText("/source_3ab801f03d181b9ed5a312fa",'质量回执跨 Work'))
  return verifyTextAdventureHumanPlaytestGateReceiptV1(latest, {
    buildId: build.id!, buildNumber: build.buildNumber, packageHash: build.packageHash,
    previewHash: build.previewHash, briefHash: build.briefHash,
    targetPlayMinutes: Math.round(brief.scale.targetPlayMinutes),
  })
}

export async function requirePassedTextAdventureHumanPlaytestGateV1(input: {
  scope: WorkspaceScope
  productBuildId: number
}): Promise<VerifiedTextAdventureHumanPlaytestGateV1> {
  const latest = await readLatestTextAdventureHumanPlaytestGateV1(input)
  if (!latest) fail(new SfProjectCopyText("/source_49ee46efe44980f506a7cabf",'商业文字冒险缺少作者与独立玩家双角色真人试玩回执'))
  if (latest.gateReceipt.status !== 'passed' || !latest.evidence.passed) {
    fail(new SfProjectCopyText("/source_0cb93b3b990b7249f1b941c9",'商业文字冒险真人试玩尚未由作者与独立玩家分别通过'))
  }
  return latest
}

/**
 * Build.status is a recoverable projection of immutable commercial receipts.
 * It is promoted only when browser performance, author-confirmed main route,
 * exact-asset browser decoding and (for illustrated text adventures) the
 * independent author visual approval receipt all pass.
 * A newer failure in any required gate downgrades the recoverable projection.
 */
/** Post-preview technical qualification. The frozen pre-preview QA remains
 * unchanged; this projection requires actual author-confirmed route evidence
 * and full frozen-catalog decode evidence, never a caller-ready flag. */
async function reconcileAvgAuthorPrototypeReadinessV1(scope:WorkspaceScope,build:ProductBuildRecordV1&{id:number},brief:ProductProductionBriefV3) {
  const preview=await verifyProductBuildPreviewManifest(build.previewManifestJson)
  if(preview.packageHash!==build.packageHash||preview.previewHash!==build.previewHash)fail(new SfProjectCopyText("/source_1a27ad818f420c4cc1c0cad8",'AVG 原型预览与 Build 不一致'))
  const quality=parseProductBuildQualityReportV1(build.qualityReportJson)
  const technical=await hashProductProductionValueV2(quality)===build.qualityReportHash
    &&avgPrototypeTechnicalQualitySatisfiedV1({brief,runtimePackage:preview.runtimePackage,quality,buildNumber:build.buildNumber,packageHash:build.packageHash})
  const mediaRequired=(avgRuntimeStage(preview.runtimePackage)?.assets.length??0)>0
  const [route,media]=await Promise.all([readLatestProductBuildMainRouteGateV1({scope,productBuildId:build.id}),
    mediaRequired?readLatestProductMediaRuntimeGateV1({scope,productBuildId:build.id}):Promise.resolve(null)])
  const nextStatus=technical&&route?.gateReceipt.status==='passed'&&(!mediaRequired||media?.gateReceipt.status==='passed'&&media.evidence.passed)?'release-ready' as const:'preview-ready' as const
  return db.transaction('rw',scopeTransactionTables(db.productBuilds,db.productProductionBriefs,db.productBuildArtifacts,db.productQualityGateReceipts),async()=>{
    const current=await db.productBuilds.get(build.id)
    if(!current||current.packageHash!==build.packageHash||current.previewHash!==build.previewHash||current.briefHash!==build.briefHash
      ||current.controlEpoch!==build.controlEpoch||current.qualityReportHash!==build.qualityReportHash||current.qualityReportJson!==build.qualityReportJson)fail(new SfProjectCopyText("/source_26cbee5f5774ce94de372907",'AVG 原型在刷新技术门状态前已变化'))
    if(current.status==='released')return 'released' as const
    if(!['preview-ready','release-ready'].includes(current.status))fail(new SfProjectCopyText("/source_a9d53a04c19419f00831c8ea",'AVG 原型当前状态不允许刷新技术门'))
    const currentBrief=await db.productProductionBriefs.where('[productionId+revision]').equals([current.productionId,current.briefRevision]).first()
    if(!currentBrief||currentBrief.status!=='authorized'||currentBrief.briefHash!==build.briefHash)fail(new SfProjectCopyText("/source_3b7429e31e1e4e606b72daf3",'AVG 原型方案授权已变化'))
    for(const [gateId,version,expected] of [[PRODUCT_MAIN_ROUTE_PLAYTHROUGH_GATE_ID_V1,'1',route?.row??null],
      ...(mediaRequired?[[PRODUCT_MEDIA_RUNTIME_GATE_ID_V1,'2',media?.row??null] as const]:[])] as const){
      const rows=await db.productQualityGateReceipts.where('[buildId+gateId]').equals([build.id,gateId]).filter(row=>row.gateVersion===version).toArray()
      rows.sort((a,b)=>b.createdAt-a.createdAt||(b.id??0)-(a.id??0))
      if(canonicalProductProductionJsonV2(rows[0]??null)!==canonicalProductProductionJsonV2(expected))fail(new SfProjectCopyText("/source_9e0114fe838e00c430583681",'AVG 原型质量回执在刷新状态前已变化'))
    }
    await assertAvgPrototypeBuildWriteEnabledV1(scope, build.id!, brief)
    if(current.status!==nextStatus)await db.productBuilds.update(current.id!,{status:nextStatus,stateRevision:current.stateRevision+1,updatedAt:Date.now()})
    return nextStatus
  })
}

export async function reconcileCommercialProductBuildReadinessV1(input: {
  scope: WorkspaceScope
  productBuildId: number
}): Promise<'preview-ready' | 'release-ready' | 'released'> {
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  if (build.status === 'released') return 'released'
  const briefRow = await db.productProductionBriefs
    .where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first()
  if (!briefRow || briefRow.briefHash !== build.briefHash) fail(new SfProjectCopyText("/source_086155d273a74627366972b5",'Build 对应 Brief 不存在或 hash 不一致'))
  const brief = parseProductProductionBriefV3(briefRow.briefJson)
  if (await hashProductProductionValueV2(brief) !== briefRow.briefHash) fail(new SfProjectCopyText("/source_fb9bb4d888b4d8f69e0d02fd",'Build 对应 Brief hash 校验失败'))
  await assertAvgPrototypeBuildWriteEnabledV1(scope, build.id!, brief)
  if(classifyAvgAuthorPrototypeBriefV1(brief))return reconcileAvgAuthorPrototypeReadinessV1(scope,{...build,id:build.id!},brief)
  if (brief.qualityProfile !== 'commercial-candidate') {
    return build.status === 'release-ready' ? 'release-ready' : 'preview-ready'
  }
  const mediaRequired = brief.media.requiredMediaKinds.length > 0
  const humanPlaytestRequired = brief.intent.productType === 'text-adventure'
  const humanVisualRequired = brief.intent.productType === 'text-adventure' && mediaRequired
  const [performance, playthrough, humanPlaytest, mediaRuntime, humanVisual] = await Promise.all([
    readLatestProductBrowserPerformanceGateV1({ scope, productBuildId: build.id! }),
    readLatestProductBuildMainRouteGateV1({ scope, productBuildId: build.id! }),
    humanPlaytestRequired
      ? readLatestTextAdventureHumanPlaytestGateV1({ scope, productBuildId: build.id! })
      : Promise.resolve(null),
    mediaRequired
      ? readLatestProductMediaRuntimeGateV1({ scope, productBuildId: build.id! })
      : Promise.resolve(null),
    humanVisualRequired
      ? readLatestTextAdventureHumanVisualReviewGateV1({ scope, productBuildId: build.id! })
      : Promise.resolve(null),
  ])
  const nextStatus = performance?.gateReceipt.status === 'passed'
    && performance.evidence.receipt.passed
    && playthrough?.gateReceipt.status === 'passed'
    && (!humanPlaytestRequired || humanPlaytest?.gateReceipt.status === 'passed' && humanPlaytest.evidence.passed)
    && (!mediaRequired || mediaRuntime?.gateReceipt.status === 'passed' && mediaRuntime.evidence.passed)
    && (!humanVisualRequired || humanVisual?.gateReceipt.status === 'passed' && humanVisual.evidence.passed)
    ? 'release-ready' as const : 'preview-ready' as const
  return db.transaction('rw', scopeTransactionTables(db.productBuilds, db.productQualityGateReceipts), async () => {
    const current = await db.productBuilds.get(build.id!)
    if (!current || current.packageHash !== build.packageHash || current.previewHash !== build.previewHash) {
      fail(new SfProjectCopyText("/source_acb8d6f04dc4cd3025bed27c",'Build 在刷新商业门状态前已变化'))
    }
    const latestFor = async (gateId: string, gateVersion?: string) => {
      let rows = await db.productQualityGateReceipts.where('[buildId+gateId]').equals([build.id!, gateId]).toArray()
      if (gateVersion) rows = rows.filter(row => row.gateVersion === gateVersion)
      rows.sort((left, right) => right.createdAt - left.createdAt || (right.id ?? 0) - (left.id ?? 0))
      return rows[0] ?? null
    }
    const [currentPerformance, currentPlaythrough, currentHumanPlaytest, currentMediaRuntime, currentHumanVisual] = await Promise.all([
      latestFor(PRODUCT_BROWSER_PERFORMANCE_GATE_ID_V1),
      latestFor(PRODUCT_MAIN_ROUTE_PLAYTHROUGH_GATE_ID_V1),
      humanPlaytestRequired
        ? latestFor(TEXT_ADVENTURE_HUMAN_PLAYTEST_GATE_ID_V1, '1')
        : Promise.resolve(null),
      mediaRequired ? latestFor(PRODUCT_MEDIA_RUNTIME_GATE_ID_V1, '2') : Promise.resolve(null),
      humanVisualRequired
        ? latestFor(TEXT_ADVENTURE_HUMAN_VISUAL_REVIEW_GATE_ID_V1, '1')
        : Promise.resolve(null),
    ])
    if ((currentPerformance?.receiptHash ?? null) !== (performance?.row.receiptHash ?? null)
      || (currentPlaythrough?.receiptHash ?? null) !== (playthrough?.row.receiptHash ?? null)
      || (currentHumanPlaytest?.receiptHash ?? null) !== (humanPlaytest?.row.receiptHash ?? null)
      || (currentMediaRuntime?.receiptHash ?? null) !== (mediaRuntime?.row.receiptHash ?? null)
      || (currentHumanVisual?.receiptHash ?? null) !== (humanVisual?.row.receiptHash ?? null)) {
      fail(new SfProjectCopyText("/source_2934dc5c9eefa93647b2971a",'质量回执在刷新 Build 状态前已变化'))
    }
    if (current.status !== nextStatus) {
      await db.productBuilds.update(current.id!, {
        status: nextStatus, stateRevision: current.stateRevision + 1, updatedAt: Date.now(),
      })
    }
    return nextStatus
  })
}
