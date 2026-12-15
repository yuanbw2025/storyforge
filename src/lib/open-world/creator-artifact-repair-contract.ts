import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ProductTaskBudgetReservationV1 } from '../types'
import { hashProductProductionValueV2, isSha256Hash } from '../product-production/hash'

const STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const MAXIMUM_TASKS = 128
const MAXIMUM_HANDOFFS = 32
const MAXIMUM_ARTIFACTS = 256

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_d008187c3bdfb2ad626df266", `[text-open-world-creator-repair] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_2a52cd0a556e5a8ec27b22e8",`${sfDetailP02} 字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function stableKey(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if (!STABLE_KEY.test(normalized)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP04} 不是稳定 key`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}

function sha(value: unknown, label: string | SfProjectCopyFragment): string {
  if (!isSha256Hash(value)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_3bee7b32593de19731b470a2",`${sfDetailP05} 不是 SHA-256`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}

function positiveInteger(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isSafeInteger(value) || Number(value) < 1) fail(((sfDetailP06)=>new SfProjectCopyText("/source_297411e126a7e0d1e12ac064",`${sfDetailP06} 必须是正整数`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return Number(value)
}

function nonNegativeInteger(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isSafeInteger(value) || Number(value) < 0) fail(((sfDetailP07)=>new SfProjectCopyText("/source_43288debe6f94314498df54f",`${sfDetailP07} 必须是非负整数`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return Number(value)
}

function optionalIdentity(value: unknown, label: string | SfProjectCopyFragment): string | null {
  if (value === null) return null
  if (typeof value !== 'string') fail(((sfDetailP08)=>new SfProjectCopyText("/source_153f0b7c2de424b736aba5f1",`${sfDetailP08} 必须是字符串或 null`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if (!normalized || normalized.length > 500) fail(((sfDetailP09)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP09} 为空或过长`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return normalized
}

function uniqueStableKeys(value: unknown, label: string | SfProjectCopyFragment, maximum = MAXIMUM_TASKS): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP010)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP010} 必须是有界数组`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  const parsed = value.map((item, index) => stableKey(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(parsed).size !== parsed.length) fail(((sfDetailP011)=>new SfProjectCopyText("/source_9925d755b5e1715e27a7ffea",`${sfDetailP011} 存在重复 key`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return parsed
}

function budget(value: unknown): ProductTaskBudgetReservationV1 {
  const row = record(value, 'estimatedRerunBudget')
  exact(row, [
    'modelCalls', 'inputTokens', 'outputTokens', 'mediaCalls', 'maximumCostUsd',
    'durationMs', 'storageBytes',
  ], 'estimatedRerunBudget')
  const integer = (key: keyof ProductTaskBudgetReservationV1) => nonNegativeInteger(
    row[key], `estimatedRerunBudget.${key}`,
  )
  const maximumCostUsd = row.maximumCostUsd === null
    ? null
    : (() => {
        if (typeof row.maximumCostUsd !== 'number' || !Number.isFinite(row.maximumCostUsd)
          || row.maximumCostUsd < 0) fail(new SfProjectCopyText("/source_57e20573991d369a29e153a5",'estimatedRerunBudget.maximumCostUsd 无效'))
        return row.maximumCostUsd
      })()
  return {
    modelCalls: integer('modelCalls'),
    inputTokens: integer('inputTokens'),
    outputTokens: integer('outputTokens'),
    mediaCalls: integer('mediaCalls'),
    maximumCostUsd,
    durationMs: integer('durationMs'),
    storageBytes: integer('storageBytes'),
  }
}

export interface TextOpenWorldCreatorRepairArtifactDeltaV1 {
  artifactKey: string
  baseContentHash: string
  contentHash: string
}

export interface TextOpenWorldCreatorRepairHandoffRefV1 {
  ownerTaskKey: string
  target: { artifactKey: string; entityIdentity: string | null }
  impactHandoffHash: string
  intentHash: string
  candidateHash: string
  terminalReceiptHash: string
  verificationReceiptHash: string
  baseGroupHash: string
  artifacts: TextOpenWorldCreatorRepairArtifactDeltaV1[]
}

export interface TextOpenWorldCreatorRepairImpactPlanV1 {
  schema: 'storyforge.text-open-world-creator-repair-impact-plan'
  version: 1
  portable: true
  productType: 'text-open-world'
  productionKey: string
  baseBuild: {
    buildNumber: number
    stateRevision: number
    controlEpoch: number
    briefRevision: number
    briefHash: string
    planHash: string
    manifestHash: string
    rootTerminalReceiptHash: string
  }
  targetBuildNumber: number
  handoffSetHash: string
  handoffs: TextOpenWorldCreatorRepairHandoffRefV1[]
  targetTaskKeys: string[]
  staleTaskKeys: string[]
  reuseTaskKeys: string[]
  estimatedRerunBudget: ProductTaskBudgetReservationV1
  impactPlanHash: string
}

export interface TextOpenWorldCreatorRepairAuthorizationV1 {
  schema: 'storyforge.text-open-world-creator-repair-authorization'
  version: 1
  portable: true
  impactPlan: TextOpenWorldCreatorRepairImpactPlanV1
  impactPlanHash: string
  targetPlanHash: string
  expectedStateRevision: number
  authorizationNonceHash: string
  authorizedAt: number
  authorizationHash: string
}

function parseArtifactDelta(value: unknown, label: string | SfProjectCopyFragment): TextOpenWorldCreatorRepairArtifactDeltaV1 {
  const row = record(value, label)
  exact(row, ['artifactKey', 'baseContentHash', 'contentHash'], label)
  const parsed = {
    artifactKey: stableKey(row.artifactKey, sfCopyPath(["",".artifactKey"],[sfCopyParameter(label)])),
    baseContentHash: sha(row.baseContentHash, sfCopyPath(["",".baseContentHash"],[sfCopyParameter(label)])),
    contentHash: sha(row.contentHash, sfCopyPath(["",".contentHash"],[sfCopyParameter(label)])),
  }
  return parsed
}

function parseHandoff(value: unknown, index: number): TextOpenWorldCreatorRepairHandoffRefV1 {
  const label = `handoffs[${index}]`
  const row = record(value, label)
  exact(row, [
    'ownerTaskKey', 'target', 'impactHandoffHash', 'intentHash', 'candidateHash',
    'terminalReceiptHash', 'verificationReceiptHash', 'baseGroupHash', 'artifacts',
  ], label)
  const target = record(row.target, sfCopyPath(["",".target"],[sfCopyParameter(label)]))
  exact(target, ['artifactKey', 'entityIdentity'], sfCopyPath(["",".target"],[sfCopyParameter(label)]))
  if (!Array.isArray(row.artifacts) || row.artifacts.length < 1
    || row.artifacts.length > MAXIMUM_ARTIFACTS) fail(((sfDetailP012)=>new SfProjectCopyText("/source_71e283ec74e2e9aa9553a166",`${sfDetailP012}.artifacts 必须是非空有界数组`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  const artifacts = row.artifacts.map((item, artifactIndex) => (
    parseArtifactDelta(item, sfCopyPath(["",".artifacts[","]"],[sfCopyParameter(label),sfCopyParameter(artifactIndex)]))
  ))
  if (new Set(artifacts.map(item => item.artifactKey)).size !== artifacts.length) {
    fail(((sfDetailP013)=>new SfProjectCopyText("/source_4146e25aae24200230d4a964",`${sfDetailP013}.artifacts 存在重复 key`,{p0:sfDetailP013}))(sfCopyParameter(label)))
  }
  // G5-06 deliberately rebuilds the complete owner sibling group. A patch may
  // change one target while byte-identically carrying its siblings, so only
  // the handoff as a whole must contain a real delta.
  if (!artifacts.some(item => item.baseContentHash !== item.contentHash)) {
    fail(((sfDetailP014)=>new SfProjectCopyText("/source_12b33c53c901d9871ed0d893",`${sfDetailP014}.artifacts 没有实际内容变化`,{p0:sfDetailP014}))(sfCopyParameter(label)))
  }
  return {
    ownerTaskKey: stableKey(row.ownerTaskKey, sfCopyPath(["",".ownerTaskKey"],[sfCopyParameter(label)])),
    target: {
      artifactKey: stableKey(target.artifactKey, sfCopyPath(["",".target.artifactKey"],[sfCopyParameter(label)])),
      entityIdentity: optionalIdentity(target.entityIdentity, sfCopyPath(["",".target.entityIdentity"],[sfCopyParameter(label)])),
    },
    impactHandoffHash: sha(row.impactHandoffHash, sfCopyPath(["",".impactHandoffHash"],[sfCopyParameter(label)])),
    intentHash: sha(row.intentHash, sfCopyPath(["",".intentHash"],[sfCopyParameter(label)])),
    candidateHash: sha(row.candidateHash, sfCopyPath(["",".candidateHash"],[sfCopyParameter(label)])),
    terminalReceiptHash: sha(row.terminalReceiptHash, sfCopyPath(["",".terminalReceiptHash"],[sfCopyParameter(label)])),
    verificationReceiptHash: sha(row.verificationReceiptHash, sfCopyPath(["",".verificationReceiptHash"],[sfCopyParameter(label)])),
    baseGroupHash: sha(row.baseGroupHash, sfCopyPath(["",".baseGroupHash"],[sfCopyParameter(label)])),
    artifacts,
  }
}

export async function parseTextOpenWorldCreatorRepairImpactPlanV1(
  value: unknown,
): Promise<TextOpenWorldCreatorRepairImpactPlanV1> {
  const row = record(typeof value === 'string' ? (() => {
    try { return JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_6649a1ee5d8761cd453705ab",'ImpactPlan 不是合法 JSON')) }
  })() : value, 'impactPlan')
  exact(row, [
    'schema', 'version', 'portable', 'productType', 'productionKey', 'baseBuild',
    'targetBuildNumber', 'handoffSetHash', 'handoffs', 'targetTaskKeys',
    'staleTaskKeys', 'reuseTaskKeys', 'estimatedRerunBudget', 'impactPlanHash',
  ], 'impactPlan')
  if (row.schema !== 'storyforge.text-open-world-creator-repair-impact-plan'
    || row.version !== 1 || row.portable !== true || row.productType !== 'text-open-world') {
    fail(new SfProjectCopyText("/source_0af271f7d5cb1e67441e7974",'ImpactPlan schema/version/product 无效'))
  }
  const base = record(row.baseBuild, 'impactPlan.baseBuild')
  exact(base, [
    'buildNumber', 'stateRevision', 'controlEpoch', 'briefRevision', 'briefHash',
    'planHash', 'manifestHash', 'rootTerminalReceiptHash',
  ], 'impactPlan.baseBuild')
  if (!Array.isArray(row.handoffs) || row.handoffs.length < 1
    || row.handoffs.length > MAXIMUM_HANDOFFS) fail(new SfProjectCopyText("/source_8567677a3fc4b9414ec287e4",'impactPlan.handoffs 必须是非空有界数组'))
  const handoffs = row.handoffs.map(parseHandoff)
  const targetTaskKeys = uniqueStableKeys(row.targetTaskKeys, 'impactPlan.targetTaskKeys')
  const staleTaskKeys = uniqueStableKeys(row.staleTaskKeys, 'impactPlan.staleTaskKeys')
  const reuseTaskKeys = uniqueStableKeys(row.reuseTaskKeys, 'impactPlan.reuseTaskKeys')
  if (!targetTaskKeys.length || targetTaskKeys.length !== handoffs.length
    || targetTaskKeys.some((key, index) => key !== handoffs[index]?.ownerTaskKey)
    || targetTaskKeys.some(key => !staleTaskKeys.includes(key))
    || staleTaskKeys.some(key => reuseTaskKeys.includes(key))) {
    fail(new SfProjectCopyText("/source_20679cedd3246a001dd52fe1",'ImpactPlan target/stale/reuse 分区不闭合'))
  }
  const parsed: TextOpenWorldCreatorRepairImpactPlanV1 = {
    schema: 'storyforge.text-open-world-creator-repair-impact-plan',
    version: 1,
    portable: true,
    productType: 'text-open-world',
    productionKey: stableKey(row.productionKey, 'impactPlan.productionKey'),
    baseBuild: {
      buildNumber: positiveInteger(base.buildNumber, 'impactPlan.baseBuild.buildNumber'),
      stateRevision: nonNegativeInteger(base.stateRevision, 'impactPlan.baseBuild.stateRevision'),
      controlEpoch: nonNegativeInteger(base.controlEpoch, 'impactPlan.baseBuild.controlEpoch'),
      briefRevision: positiveInteger(base.briefRevision, 'impactPlan.baseBuild.briefRevision'),
      briefHash: sha(base.briefHash, 'impactPlan.baseBuild.briefHash'),
      planHash: sha(base.planHash, 'impactPlan.baseBuild.planHash'),
      manifestHash: sha(base.manifestHash, 'impactPlan.baseBuild.manifestHash'),
      rootTerminalReceiptHash: sha(
        base.rootTerminalReceiptHash,
        'impactPlan.baseBuild.rootTerminalReceiptHash',
      ),
    },
    targetBuildNumber: positiveInteger(row.targetBuildNumber, 'impactPlan.targetBuildNumber'),
    handoffSetHash: sha(row.handoffSetHash, 'impactPlan.handoffSetHash'),
    handoffs,
    targetTaskKeys,
    staleTaskKeys,
    reuseTaskKeys,
    estimatedRerunBudget: budget(row.estimatedRerunBudget),
    impactPlanHash: sha(row.impactPlanHash, 'impactPlan.impactPlanHash'),
  }
  if (parsed.targetBuildNumber !== parsed.baseBuild.buildNumber + 1) {
    fail(new SfProjectCopyText("/source_df94bf545e7d419e1e4980f6",'ImpactPlan target Build 必须紧接 base Build'))
  }
  const { impactPlanHash, ...body } = parsed
  if (await hashProductProductionValueV2(body) !== impactPlanHash) fail(new SfProjectCopyText("/source_afa8b22b1910718f5e4b5816",'ImpactPlan Hash 不匹配'))
  return parsed
}

export async function parseTextOpenWorldCreatorRepairAuthorizationV1(
  value: unknown,
): Promise<TextOpenWorldCreatorRepairAuthorizationV1> {
  let candidate = value
  if (typeof candidate === 'string') {
    try { candidate = JSON.parse(candidate) } catch { fail(new SfProjectCopyText("/source_3f29412b26eb913a1ed3c0f4",'Authorization 不是合法 JSON')) }
  }
  const row = record(candidate, 'authorization')
  exact(row, [
    'schema', 'version', 'portable', 'impactPlan', 'impactPlanHash', 'targetPlanHash',
    'expectedStateRevision', 'authorizationNonceHash', 'authorizedAt', 'authorizationHash',
  ], 'authorization')
  if (row.schema !== 'storyforge.text-open-world-creator-repair-authorization'
    || row.version !== 1 || row.portable !== true) fail(new SfProjectCopyText("/source_ccb582b06f2511d992595a69",'Authorization schema/version 无效'))
  const impactPlan = await parseTextOpenWorldCreatorRepairImpactPlanV1(row.impactPlan)
  const parsed: TextOpenWorldCreatorRepairAuthorizationV1 = {
    schema: 'storyforge.text-open-world-creator-repair-authorization',
    version: 1,
    portable: true,
    impactPlan,
    impactPlanHash: sha(row.impactPlanHash, 'authorization.impactPlanHash'),
    targetPlanHash: sha(row.targetPlanHash, 'authorization.targetPlanHash'),
    expectedStateRevision: nonNegativeInteger(
      row.expectedStateRevision,
      'authorization.expectedStateRevision',
    ),
    authorizationNonceHash: sha(row.authorizationNonceHash, 'authorization.authorizationNonceHash'),
    authorizedAt: positiveInteger(row.authorizedAt, 'authorization.authorizedAt'),
    authorizationHash: sha(row.authorizationHash, 'authorization.authorizationHash'),
  }
  if (parsed.impactPlanHash !== impactPlan.impactPlanHash) fail(new SfProjectCopyText("/source_44567fd9ac80e64788043768",'Authorization ImpactPlan Hash 不一致'))
  const { authorizationHash, ...body } = parsed
  if (await hashProductProductionValueV2(body) !== authorizationHash) fail(new SfProjectCopyText("/source_10f26f0203ec1b75c6e756e1",'Authorization Hash 不匹配'))
  return parsed
}
