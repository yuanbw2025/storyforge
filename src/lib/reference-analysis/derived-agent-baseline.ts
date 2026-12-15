import type { LangCode } from '../../i18n/catalog'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { referenceDimensionLabel } from '../../i18n/reference-dimensions'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import type {
  AnalysisDimension,
  Reference,
  ReferenceAnalysisRun,
  ReferenceChunkAnalysis,
  WorkspaceScope,
} from '../types'
import { ANALYSIS_DIMENSIONS, DIMENSION_LABELS, HISTORY_DIMENSIONS } from '../types/reference'
import { assertRecordInScope } from '../workspace/scope'
import {
  collectCharacterCraftTexts,
} from './merge-analysis'

export type ReferenceDerivedModeV1 = 'summary' | 'characters'

export interface ReferenceDerivedReferenceSnapshotV1 {
  id: number
  projectId: number
  workId: number | null
  title: string
  author: string
  type: Reference['type']
}

export interface ReferenceDerivedRunSnapshotV1 {
  id: number
  projectId: number
  workId: number | null
  referenceId: number
  version: number
  status: ReferenceAnalysisRun['status']
  depth: ReferenceAnalysisRun['depth']
  sourceFilename: string
  fileHash: string
  totalChars: number
  sourceKind: ReferenceAnalysisRun['sourceKind']
  usageScope: ReferenceAnalysisRun['usageScope']
  rightsNote: string
  rightsConfirmed: boolean
  rightsDeclaredAt: number
  expectedChunks: number
  completedChunks: number
  progress: number
  completedAt: number | null
  activatedAt: number | null
}

export interface ReferenceDerivedOutputSnapshotV1 {
  field: 'analysisSummary' | 'mergedCharacters'
  runPresent: boolean
  runValue: string | null
  referencePresent: boolean
  referenceValue: string | null
}

export interface ReferenceSummaryInputV1 {
  kind: 'summary'
  dimensions: Array<{
    dimension: AnalysisDimension
    label: string
    samples: string[]
  }>
}

export interface ReferenceCharacterInputV1 {
  kind: 'characters'
  craftTexts: string[]
}

export interface ReferenceDerivedBaselineV1 {
  version: 1
  mode: ReferenceDerivedModeV1
  reference: ReferenceDerivedReferenceSnapshotV1
  run: ReferenceDerivedRunSnapshotV1
  input: ReferenceSummaryInputV1 | ReferenceCharacterInputV1
  output: ReferenceDerivedOutputSnapshotV1
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function nullableText(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function snapshotOutput(
  mode: ReferenceDerivedModeV1,
  reference: Reference,
  run: ReferenceAnalysisRun,
): ReferenceDerivedOutputSnapshotV1 {
  const field = mode === 'summary' ? 'analysisSummary' : 'mergedCharacters'
  return {
    field,
    runPresent: Object.prototype.hasOwnProperty.call(run, field),
    runValue: nullableText(run[field]),
    referencePresent: Object.prototype.hasOwnProperty.call(reference, field),
    referenceValue: nullableText(reference[field]),
  }
}

function summaryInput(
  chunks: ReferenceChunkAnalysis[],
  isHistorical: boolean,
): ReferenceSummaryInputV1 {
  const sorted = [...chunks].sort((a, b) => a.chunkIndex - b.chunkIndex)
  return {
    kind: 'summary',
    dimensions: ANALYSIS_DIMENSIONS
      .filter(dimension => isHistorical || !HISTORY_DIMENSIONS.includes(dimension as typeof HISTORY_DIMENSIONS[number]))
      .map(dimension => ({
        dimension,
        label: DIMENSION_LABELS[dimension],
        samples: sorted.flatMap(chunk => {
          const value = chunk[dimension]?.trim()
          return value && value !== '本块未涉及'
            ? [`【块 ${chunk.chunkIndex + 1}${chunk.label ? ` · ${chunk.label}` : ''}】\n${value}`]
            : []
        }),
      })).filter(dimension => dimension.samples.length > 0),
  }
}

export async function readReferenceDerivedBaselineV1(input: {
  scope: WorkspaceScope
  runId: number
  mode: ReferenceDerivedModeV1
  transaction?: Transaction
}): Promise<ReferenceDerivedBaselineV1> {
  if (!Number.isInteger(input.runId) || input.runId <= 0) throw new SfProjectCopyError("/source_03321f2bdf98d7cba2495786", '参考派生 Agent 版本 ID 无效。')
  const { scope, transaction } = input
  const references = transaction?.table<Reference, number>(db.references.name) ?? db.references
  const runs = transaction?.table<ReferenceAnalysisRun, number>(db.referenceAnalysisRuns.name) ?? db.referenceAnalysisRuns
  const chunks = transaction?.table<ReferenceChunkAnalysis, number>(db.referenceChunkAnalysis.name) ?? db.referenceChunkAnalysis
  const run = await runs.get(input.runId)
  if (!run?.id || !['ready', 'active', 'superseded'].includes(run.status) || !await assertRecordInScope(scope, 'referenceAnalysisRuns', run, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_e801ac2bc9b38ba85b2e2ca8", '参考分析版本不存在、未完成或不属于当前 Work。')
  }
  const [reference, rows] = await Promise.all([references.get(run.referenceId),
    chunks.where('analysisRunId').equals(run.id).filter(row => row.referenceId === run.referenceId).sortBy('chunkIndex')])
  if (!reference?.id || !await assertRecordInScope(scope, 'references', reference, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_6225170bca1e5934daee9294", '参考分析版本的来源资料不存在或不属于当前 Work。')
  }
  const chunkOwners = await Promise.all(rows.map(row => assertRecordInScope(scope, 'referenceChunkAnalysis', row, { owner: 'work' })))
  const runChunks = rows.filter((_, index) => chunkOwners[index])
  if (!runChunks.length) throw new SfProjectCopyError("/source_ba326a7d18a8b845f0d65954", '参考分析版本没有可用分块结果。')
  const derivedInput = input.mode === 'summary'
    ? summaryInput(runChunks, reference.type === 'historical')
    : { kind: 'characters' as const, craftTexts: collectCharacterCraftTexts(runChunks) }
  if (input.mode === 'summary' && derivedInput.kind === 'summary' && !derivedInput.dimensions.length) {
    throw new SfProjectCopyError("/source_7205371b742933fe66bf5988", '参考分析版本没有可总结的维度。')
  }
  if (input.mode === 'characters' && derivedInput.kind === 'characters' && !derivedInput.craftTexts.length) {
    throw new SfProjectCopyError("/source_240c80753e27c48dcb6c85fa", '参考分析版本没有人物塑造分析可供整理。')
  }
  return {
    version: 1,
    mode: input.mode,
    reference: {
      id: reference.id,
      projectId: reference.projectId,
      workId: reference.workId ?? null,
      title: reference.title,
      author: reference.author,
      type: reference.type,
    },
    run: {
      id: run.id,
      projectId: run.projectId,
      workId: run.workId ?? null,
      referenceId: run.referenceId,
      version: run.version,
      status: run.status,
      depth: run.depth,
      sourceFilename: run.sourceFilename,
      fileHash: run.fileHash,
      totalChars: run.totalChars,
      sourceKind: run.sourceKind,
      usageScope: run.usageScope,
      rightsNote: text(run.rightsNote),
      rightsConfirmed: run.rightsConfirmed,
      rightsDeclaredAt: run.rightsDeclaredAt,
      expectedChunks: run.expectedChunks,
      completedChunks: run.completedChunks,
      progress: run.progress,
      completedAt: typeof run.completedAt === 'number' ? run.completedAt : null,
      activatedAt: typeof run.activatedAt === 'number' ? run.activatedAt : null,
    },
    input: derivedInput,
    output: snapshotOutput(input.mode, reference, run),
  }
}

function sourceStatement(baseline: ReferenceDerivedBaselineV1, locale: LangCode): string[] {
  const copy = readPreparedProjectCopy(locale)
  const run = baseline.run
  return [
    copy.text('/source_b795ec29e6c14f02f76e998f', { p0: baseline.reference.title }),
    copy.text('/source_3bd2c9fdc49b880fb4f7d7ad', { p0: baseline.reference.author || copy.text('/source_f1632d9b47563ba85c183880') }),
    copy.text('/source_a88fabb2174f189b8c632263', { p0: baseline.reference.type }),
    copy.text('/source_fa5d38a1eea6f4b2b365624c', { p0: run.version, p1: run.status, p2: run.depth }),
    copy.text('/source_7e7f875cc0cffcaf825bdba3', { p0: run.sourceFilename }),
    copy.text('/source_7347ea9cd39ff7b7a38cf31e', { p0: run.fileHash }),
    copy.text('/source_32fd1e40e83274119ca0777a', { p0: run.sourceKind, p1: run.usageScope, p2: run.rightsConfirmed ? copy.text('/source_d91004e5dddcc3c956e39b25') : copy.text('/source_aa33a9fb2a56b1b4027c939a') }),
    copy.text('/source_2da5a87041a46d3a4ec43eb9', { p0: run.rightsNote || copy.text('/source_0193b9e6f777d7fa3d073be9') }),
  ]
}

/** Exact registered model input. Existing AI-derived outputs are deliberately excluded. */
export function formatReferenceDerivedBaselineV1(baseline: ReferenceDerivedBaselineV1, locale: LangCode = 'zh-CN'): string {
  const copy = readPreparedProjectCopy(locale)
  const body = baseline.input.kind === 'summary'
    ? baseline.input.dimensions.flatMap(dimension => [
        `【${referenceDimensionLabel(locale, dimension.dimension)} / ${dimension.dimension}】`,
        ...dimension.samples.map((sample, index) => copy.text('/source_25370ec945681c8b7b9c31d0', { p0: index + 1, p1: sample })),
        '',
      ])
    : baseline.input.craftTexts.flatMap((craft, index) => [
        copy.text('/source_b3ac20a638a56850f529f32c', { p0: index + 1 }),
        craft,
        '',
      ])
  return [
    copy.text('/source_3f3ef5f3aadd624689bb5b31'),
    copy.text('/source_02d902c880cd1a9b3d312f1b', { p0: baseline.mode === 'summary' ? copy.text('/source_a5b9db40e2bde0d478772be8') : copy.text('/source_74e40ea6ce134b664441e1b0') }),
    ...sourceStatement(baseline, locale),
    '',
    ...body,
  ].join('\n').trimEnd()
}

export async function readReferenceDerivedBaselineContextV1(input: {
  locale?: LangCode
  scope: WorkspaceScope
  runId: number
  mode: ReferenceDerivedModeV1
}): Promise<string> {
  return formatReferenceDerivedBaselineV1(await readReferenceDerivedBaselineV1(input), input.locale)
}
