import { joinIssues } from '../../i18n/validation-issues'
import { ProjectCopyDiagnosticError } from '../../i18n/project-copy-value'
import { ProjectCopyError } from '../../i18n/project-copy-value'
import { getLang } from '../../i18n'
import { powerTranslator } from '../../i18n/power-authoring'
import type { Transaction } from 'dexie'
import type { WorkspaceScope } from '../types'
import { cultivationStageTiers, stringifyCultivationStages, validateCultivationStages, type CultivationStage, type CultivationSystem } from '../types/cultivation'
import { decodePowerStagesStrictV1, preparePowerAuthoringEditV1, type PowerStageFieldV1 } from './power-authoring-contract'

export interface PowerRecordWriteAuthorityV1 {
  assertCurrent: (transaction: Transaction) => Promise<void>
  record: (recordId: number, transaction: Transaction) => Promise<void>
}

function writeGraph(stages: CultivationStage[]) {
  const validation = validateCultivationStages(stages)
  if (!validation.valid) throw new ProjectCopyDiagnosticError(joinIssues(validation.errors))
  return stringifyCultivationStages(stages)
}

export function addCultivationStageV1(current: string, stageId = 'stage-' + crypto.randomUUID(), locale = getLang()) {
  const stages = decodePowerStagesStrictV1(current), tiers = cultivationStageTiers(stages)
  const deepest = [...stages].sort((left, right) => (tiers.get(right.id) ?? 0) - (tiers.get(left.id) ?? 0))[0]
  const next: CultivationStage = { id: stageId, name: powerTranslator(locale)('newStage'), features: '', breakthrough: '', parentStageIds: deepest ? [deepest.id] : [], branchLabel: '' }
  return { stageId, stages: writeGraph([...stages, next]) }
}

export function removeCultivationStageV1(current: string, stageId: string) {
  const stages = decodePowerStagesStrictV1(current)
  if (!stages.some(stage => stage.id === stageId)) throw new ProjectCopyError('/source_68a2eb0dfcb544674ca913b3', '原境界不存在。')
  return writeGraph(stages.filter(stage => stage.id !== stageId).map(stage => ({ ...stage,
    parentStageIds: stage.parentStageIds.filter(parent => parent !== stageId),
  })))
}

export function editCultivationStageV1(scope: WorkspaceScope, record: CultivationSystem, stageId: string, patch: Partial<Pick<CultivationStage, PowerStageFieldV1>>) {
  const fields = Object.entries(patch)
  if (!fields.length || record.id == null) throw new ProjectCopyError('/source_f28546b658dd302f3c570995', '阶段更新必须指定原境界和修改字段。')
  let stages = record.stages
  for (const [stageField, value] of fields) {
    stages = preparePowerAuthoringEditV1({
      scope: { ...scope, worldGroupId: record.worldGroupId ?? null },
      target: { table: 'cultivationSystems', recordId: record.id, field: 'stages', stageId, stageField: stageField as PowerStageFieldV1 },
      snapshot: { table: 'cultivationSystems', record: { ...record, worldId: scope.worldId, stages } }, value,
    }).patch.stages
  }
  return stages
}
