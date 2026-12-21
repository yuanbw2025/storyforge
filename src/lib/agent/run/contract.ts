import { ProjectCopyText as SfForwardedCopy2, captureProjectCopyParameter as sfForwardedParameter } from "../../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { SUPPORTED_LOCALES } from '../../../i18n/catalog'
import { CONTEXT_SOURCE_BY_KEY } from '../../registry/context-sources'
import { FIELD_BY_TARGET } from '../../registry/field-registry'
import { ADOPTION_EXTENSIONS } from '../../registry/adoption-schema'
import { REGISTRY_BY_NAME } from '../../registry/project-tables'
import type {
  AcceptedAgentRunContract,
  AcceptedAgentRunContractV1,
  AcceptedAgentRunContractV2,
  AcceptedAgentRunContractV3,
  AgentRunAcceptanceCriterionV1,
  AgentRunAcceptanceKind,
  AgentRunContract,
  AgentRunContractV1,
  AgentRunContractV2,
  AgentRunContractV3,
  AgentExecutionBoundaryV1,
  AgentRunParentLineageV1,
  AgentRunStepExecutionBindingV2,
  AgentRunVerificationKind,
  AgentRunVerificationStepV1,
  AgentRunWorkflowKind,
  AgentRunStepExecutionBindingV1,
  AgentRunWriteMode,
  AgentRunWriteTargetV1,
  RunBudgetAllocationV2,
} from '../../types/agent-run'
import { canonicalStringify, hashCanonicalValue } from './hash'
import { readAgentRunContractJsonV1 } from './checkpoint-contract'
import { assertAgentSkillExecutionBindingIntegrityV2, parseTaskRequestBindingV2 } from '../execution-binding'
import {
  assertExactKeys,
  assertUnique,
  failSchema,
  readArray,
  readBoolean,
  readEnum,
  readHash,
  readInteger,
  readNonNegativeNumber,
  readRecord,
  readString,
} from './schema-utils'

const WORKFLOW_KINDS: readonly AgentRunWorkflowKind[] = [
  'direct-generation',
  'read-only-audit',
  'plan-execute',
  'generate-verify-revise',
  'multi-domain-sequential',
  'fan-out-synthesize',
  'long-running-resumable',
]
const EXECUTION_BOUNDARIES: readonly AgentExecutionBoundaryV1[] = [
  'formal',
  'evaluation',
  'product-runtime',
  'experimental',
]

const WRITE_MODES: readonly AgentRunWriteMode[] = ['none', 'candidate-only', 'author-confirmed']
const ACCEPTANCE_KINDS: readonly AgentRunAcceptanceKind[] = [
  'output-present',
  'gate-passed',
  'author-confirmed',
  'adoption-committed',
  'post-state-matches',
  'deterministic-check',
  'semantic-review',
]
const VERIFICATION_KINDS: readonly AgentRunVerificationKind[] = [
  'protocol',
  'scope',
  'freshness',
  'adoption',
  'deterministic',
  'semantic',
  'terminal',
]

function readIdArray(value: unknown, path: string): number[] | undefined {
  if (value === undefined) return undefined
  const result = readArray(value, path).map((item, index) => readInteger(item, `${path}[${index}]`, { min: 1 }))
  if (new Set(result).size !== result.length) failSchema('duplicate_value', path, new SfForwardedCopy("/source_1aef068f3075d13d9f8c6652",'不得包含重复 ID'))
  return result
}

function readWriteTarget(value: unknown, path: string): AgentRunWriteTargetV1 {
  const record = readRecord(value, path)
  assertExactKeys(record, ['table', 'fields', 'mode', 'adoptionExtension'], ['table', 'fields', 'mode'], path)
  const table = readString(record.table, `${path}.table`, { max: 100 })
  if (!REGISTRY_BY_NAME.has(table)) failSchema('unknown_table', `${path}.table`, ((sfForwardedP0) => new SfForwardedCopy2("/source_f530ce22ed7d102b75e8e23a",`未登记的数据表 ${sfForwardedP0}`,{p0:sfForwardedP0}))(sfForwardedParameter(table)))
  const fields = readArray(record.fields, `${path}.fields`).map((item, index) => (
    readString(item, `${path}.fields[${index}]`, { max: 100 })
  ))
  assertUnique(fields, `${path}.fields`)
  const mode = readEnum(record.mode, WRITE_MODES, `${path}.mode`)
  const adoptionExtension = record.adoptionExtension === undefined
    ? undefined
    : readString(record.adoptionExtension, `${path}.adoptionExtension`, { max: 120 })
  const extension = adoptionExtension
    ? ADOPTION_EXTENSIONS.find(item => item.id === adoptionExtension)
    : undefined
  if (adoptionExtension && (!extension || extension.target !== table)) {
    failSchema(
      'unknown_adoption_extension',
      `${path}.adoptionExtension`,
      ((sfForwardedP02) => new SfForwardedCopy2("/source_4467c450a5b85d57a860dae7",`未登记或与目标表不匹配的采纳扩展 ${sfForwardedP02}`,{p0:sfForwardedP02}))(sfForwardedParameter(adoptionExtension)),
    )
  }
  if (mode === 'none' && fields.length > 0) {
    failSchema('invalid_permission', path, new SfForwardedCopy("/source_d7a5283616010aaacb40d863",'mode=none 时不得声明可写字段'))
  }
  if (mode !== 'none' && fields.length === 0 && !adoptionExtension) {
    failSchema('invalid_permission', path, new SfForwardedCopy("/source_bbb6224eafd6d24410acfd42",'可写目标必须声明至少一个字段'))
  }
  const registeredFields = new Set((FIELD_BY_TARGET.get(table) ?? []).map(field => field.field))
  for (const field of fields) {
    if (!registeredFields.has(field)) {
      failSchema('unknown_write_field', `${path}.fields`, ((sfForwardedP03,sfForwardedP1) => new SfForwardedCopy2("/source_7bbf03033b02d3a3bb02b8c1",`${sfForwardedP03}.${sfForwardedP1} 未在 FIELD_REGISTRY 登记`,{p0:sfForwardedP03,p1:sfForwardedP1}))(sfForwardedParameter(table),sfForwardedParameter(field)))
    }
  }
  return {
    table,
    fields,
    mode,
    ...(adoptionExtension ? { adoptionExtension } : {}),
  }
}

function readAcceptance(value: unknown, path: string): AgentRunAcceptanceCriterionV1 {
  const record = readRecord(value, path)
  assertExactKeys(record, ['id', 'kind', 'required'], ['id', 'kind', 'required'], path)
  return {
    id: readString(record.id, `${path}.id`, { max: 120 }),
    kind: readEnum(record.kind, ACCEPTANCE_KINDS, `${path}.kind`),
    required: readBoolean(record.required, `${path}.required`),
  }
}

function readVerificationStep(value: unknown, path: string): AgentRunVerificationStepV1 {
  const record = readRecord(value, path)
  assertExactKeys(record, ['id', 'kind', 'verifier', 'criterionIds'], ['id', 'kind', 'verifier', 'criterionIds'], path)
  const criterionIds = readArray(record.criterionIds, `${path}.criterionIds`).map((item, index) => (
    readString(item, `${path}.criterionIds[${index}]`, { max: 120 })
  ))
  assertUnique(criterionIds, `${path}.criterionIds`)
  if (criterionIds.length === 0) failSchema('invalid_verification', `${path}.criterionIds`, new SfForwardedCopy("/source_b10c03f6d04ed054099ac4b8",'不得为空'))
  return {
    id: readString(record.id, `${path}.id`, { max: 120 }),
    kind: readEnum(record.kind, VERIFICATION_KINDS, `${path}.kind`),
    verifier: readString(record.verifier, `${path}.verifier`, { max: 160 }),
    criterionIds,
  }
}

function readExecutionBinding(value: unknown, path: string): AgentRunStepExecutionBindingV1 {
  const record = readRecord(value, path)
  const keys = [
    'stepId',
    'version',
    'skillId',
    'skillVersion',
    'promptVersion',
    'toolSchemaVersion',
    'toolSchemaHash',
    'instructionLocale',
    'styleLearningHeadings',
    'promptExecution',
    'formalEntry',
  ] as const
  assertExactKeys(record, keys, keys.filter(key => !['instructionLocale', 'styleLearningHeadings', 'promptExecution', 'formalEntry'].includes(key)), path)
  if (record.version !== 1 || record.skillVersion !== 1) {
    failSchema('unsupported_version', path, new SfForwardedCopy("/source_2eef27198fadd35b74003c05",'仅支持 execution binding v1 / Skill v1'))
  }
  let styleLearningHeadings: string[] | undefined
  if (record.styleLearningHeadings !== undefined) {
    const values = readArray(record.styleLearningHeadings, `${path}.styleLearningHeadings`)
    styleLearningHeadings = values.map((value, index) => readString(value, `${path}.styleLearningHeadings[${index}]`, { max: 160 }))
    if (record.skillId !== 'prose.style-learn' || record.instructionLocale === undefined
      || styleLearningHeadings.length !== 6 || new Set(styleLearningHeadings).size !== 6
      || styleLearningHeadings.some((heading, index) => heading !== values[index] || /[\r\n\u0000]/.test(heading))) {
      failSchema('invalid_execution_binding', `${path}.styleLearningHeadings`, 'STYLE_LEARNING_HEADINGS_INVALID')
    }
  }
  let promptExecution: AgentRunStepExecutionBindingV1['promptExecution']
  if (record.promptExecution !== undefined) {
    const prompt = readRecord(record.promptExecution, `${path}.promptExecution`)
    const promptKeys = [
      'version', 'moduleKey', 'templateId', 'templateName', 'templateScope',
      'templateUpdatedAt', 'templateHash', 'parameterValuesHash', 'overridesHash',
    ] as const
    assertExactKeys(prompt, promptKeys, promptKeys, `${path}.promptExecution`)
    if (prompt.version !== 1) failSchema('unsupported_version', `${path}.promptExecution.version`, new SfForwardedCopy("/source_195575eb1bce30dc012c0d86",'仅支持 v1'))
    if (prompt.templateScope !== 'system' && prompt.templateScope !== 'user') {
      failSchema('invalid_value', `${path}.promptExecution.templateScope`, new SfForwardedCopy("/source_edecdee40d0da909cc588d4e",'必须是 system 或 user'))
    }
    promptExecution = {
      version: 1,
      moduleKey: readString(prompt.moduleKey, `${path}.promptExecution.moduleKey`, { max: 160 }),
      templateId: prompt.templateId === null
        ? null
        : readInteger(prompt.templateId, `${path}.promptExecution.templateId`, { min: 1 }),
      templateName: readString(prompt.templateName, `${path}.promptExecution.templateName`, { max: 500 }),
      templateScope: prompt.templateScope,
      templateUpdatedAt: readInteger(prompt.templateUpdatedAt, `${path}.promptExecution.templateUpdatedAt`),
      templateHash: readHash(prompt.templateHash, `${path}.promptExecution.templateHash`),
      parameterValuesHash: readHash(prompt.parameterValuesHash, `${path}.promptExecution.parameterValuesHash`),
      overridesHash: readHash(prompt.overridesHash, `${path}.promptExecution.overridesHash`),
    }
  }
  let formalEntry: AgentRunStepExecutionBindingV1['formalEntry']
  if (record.formalEntry !== undefined) {
    const entry = readRecord(record.formalEntry, `${path}.formalEntry`)
    const entryKeys = ['version', 'entryId', 'bindingJson', 'bindingHash'] as const
    assertExactKeys(entry, entryKeys, entryKeys, `${path}.formalEntry`)
    if (entry.version !== 1) failSchema('unsupported_version', `${path}.formalEntry.version`, new SfForwardedCopy("/source_195575eb1bce30dc012c0d86",'仅支持 v1'))
    formalEntry = {
      version: 1,
      entryId: readString(entry.entryId, `${path}.formalEntry.entryId`, { max: 160 }),
      bindingJson: readString(entry.bindingJson, `${path}.formalEntry.bindingJson`, { max: 100_000 }),
      bindingHash: readHash(entry.bindingHash, `${path}.formalEntry.bindingHash`),
    }
  }
  return {
    stepId: readString(record.stepId, `${path}.stepId`, { max: 160 }),
    version: 1,
    skillId: readString(record.skillId, `${path}.skillId`, { max: 160 }),
    skillVersion: 1,
    promptVersion: readString(record.promptVersion, `${path}.promptVersion`, { max: 160 }),
    toolSchemaVersion: readString(record.toolSchemaVersion, `${path}.toolSchemaVersion`, { max: 160 }),
    toolSchemaHash: readHash(record.toolSchemaHash, `${path}.toolSchemaHash`),
    ...(record.instructionLocale === undefined ? {} : {
      instructionLocale: readEnum(record.instructionLocale, SUPPORTED_LOCALES, `${path}.instructionLocale`),
    }),
    ...(styleLearningHeadings ? { styleLearningHeadings } : {}),
    ...(promptExecution ? { promptExecution } : {}),
    ...(formalEntry ? { formalEntry } : {}),
  }
}

function readExecutionBindingV2(value: unknown, path: string): AgentRunStepExecutionBindingV2 {
  const record = readRecord(value, path)
  const keys = [
    'stepId',
    'version',
    'skillId',
    'skillVersion',
    'skillDefinitionJson',
    'skillDefinitionHash',
    'contextAccessPolicyHash',
    'promptVersion',
    'toolSchemaVersion',
    'toolSchemaHash',
    'contextSourceKeys',
    'optionalContextActivations',
    'writeTargets',
    'maxOutputTokens',
    'formalEntry',
    'taskRequest',
    'instructionLocale',
  ] as const
  assertExactKeys(record, keys, keys.filter(key => !['formalEntry','taskRequest','instructionLocale'].includes(key)), path)
  if (record.version !== 2 || record.skillVersion !== 2) {
    failSchema('unsupported_version', path, new SfForwardedCopy("/source_5f89031f16654784d028fa8e",'仅支持 execution binding v2 / Skill snapshot v2'))
  }
  const contextSourceKeys = readArray(record.contextSourceKeys, `${path}.contextSourceKeys`)
    .map((item, index) => readString(item, `${path}.contextSourceKeys[${index}]`, { max: 160 }))
  assertUnique(contextSourceKeys, `${path}.contextSourceKeys`)
  for (const sourceKey of contextSourceKeys) {
    if (!CONTEXT_SOURCE_BY_KEY.has(sourceKey)) {
      failSchema('unknown_context_source', `${path}.contextSourceKeys`, ((sfForwardedP04) => new SfForwardedCopy2("/source_7047457ea7982d476ed8a37e",`未登记的上下文源 ${sfForwardedP04}`,{p0:sfForwardedP04}))(sfForwardedParameter(sourceKey)))
    }
  }
  const optionalContextActivations = readArray(
    record.optionalContextActivations,
    `${path}.optionalContextActivations`,
  ).map((item, index) => {
    const activationPath = `${path}.optionalContextActivations[${index}]`
    const activation = readRecord(item, activationPath)
    assertExactKeys(
      activation,
      ['sourceKey', 'reasonCode', 'boundaryHash'],
      ['sourceKey', 'reasonCode'],
      activationPath,
    )
    return {
      sourceKey: readString(activation.sourceKey, `${activationPath}.sourceKey`, { max: 160 }),
      reasonCode: readEnum(
        activation.reasonCode,
        ['perspective-character', 'prior-outline-candidate', 'explicit-runtime-boundary'],
        `${activationPath}.reasonCode`,
      ),
      ...(activation.boundaryHash === undefined ? {} : {
        boundaryHash: readHash(activation.boundaryHash, `${activationPath}.boundaryHash`),
      }),
    }
  })
  assertUnique(optionalContextActivations.map(item => item.sourceKey), `${path}.optionalContextActivations`)
  for (const activation of optionalContextActivations) {
    if (!contextSourceKeys.includes(activation.sourceKey)) {
      failSchema('invalid_execution_binding', path, ((sfForwardedP05) => new SfForwardedCopy2("/source_7fbca778859e52fc3f71b31a",`激活来源 ${sfForwardedP05} 未进入实际上下文集合`,{p0:sfForwardedP05}))(sfForwardedParameter(activation.sourceKey)))
    }
  }
  const writeTargets = readArray(record.writeTargets, `${path}.writeTargets`)
    .map((item, index) => readWriteTarget(item, `${path}.writeTargets[${index}]`))
  assertUnique(
    writeTargets.map(item => `${item.table}:${item.adoptionExtension ?? ''}`),
    `${path}.writeTargets`,
  )
  const formalEntry = record.formalEntry === undefined
    ? undefined
    : readExecutionBinding({
      stepId: record.stepId,
      version: 1,
      skillId: record.skillId,
      skillVersion: 1,
      promptVersion: record.promptVersion,
      toolSchemaVersion: record.toolSchemaVersion,
      toolSchemaHash: record.toolSchemaHash,
      formalEntry: record.formalEntry,
    }, `${path}.formalEntryCarrier`).formalEntry
  return {
    stepId: readString(record.stepId, `${path}.stepId`, { max: 160 }),
    version: 2,
    skillId: readString(record.skillId, `${path}.skillId`, { max: 160 }),
    skillVersion: 2,
    skillDefinitionJson: readString(record.skillDefinitionJson, `${path}.skillDefinitionJson`, { max: 100_000 }),
    skillDefinitionHash: readHash(record.skillDefinitionHash, `${path}.skillDefinitionHash`),
    contextAccessPolicyHash: readHash(record.contextAccessPolicyHash, `${path}.contextAccessPolicyHash`),
    promptVersion: readString(record.promptVersion, `${path}.promptVersion`, { max: 160 }),
    toolSchemaVersion: readString(record.toolSchemaVersion, `${path}.toolSchemaVersion`, { max: 160 }),
    toolSchemaHash: readHash(record.toolSchemaHash, `${path}.toolSchemaHash`),
    contextSourceKeys,
    optionalContextActivations,
    writeTargets,
    maxOutputTokens: record.taskRequest !== undefined
      ? readInteger(record.maxOutputTokens, `${path}.maxOutputTokens`, { min: 0 })
      : record.maxOutputTokens === null && ['inspiration.reference-summary', 'inspiration.reference-characters', 'inspiration.reference-analysis-private-chunk', 'prose.organize.v2', 'prose.memory.v2'].includes(String(record.skillId))
      ? null : readInteger(record.maxOutputTokens, `${path}.maxOutputTokens`, { min: 1 }),
    ...(formalEntry ? { formalEntry } : {}),
    ...(record.taskRequest === undefined ? {} : { taskRequest: parseTaskRequestBindingV2(record.taskRequest, String(record.skillId)) }),
    ...(record.instructionLocale === undefined ? {} : {
      instructionLocale: readEnum(record.instructionLocale, SUPPORTED_LOCALES, `${path}.instructionLocale`),
    }),
  }
}

function readParentLineage(value: unknown, path: string): AgentRunParentLineageV1 {
  const record = readRecord(value, path)
  assertExactKeys(
    record,
    ['runId', 'receiptHash', 'relation', 'artifactHash'],
    ['runId', 'receiptHash', 'relation'],
    path,
  )
  return {
    runId: readInteger(record.runId, `${path}.runId`, { min: 1 }),
    receiptHash: readHash(record.receiptHash, `${path}.receiptHash`),
    relation: readString(record.relation, `${path}.relation`, { max: 120 }),
    ...(record.artifactHash === undefined ? {} : {
      artifactHash: readHash(record.artifactHash, `${path}.artifactHash`),
    }),
  }
}

function parseAgentRunContractV1Base(
  value: unknown,
  bindingCarriedBySkillSnapshot: boolean,
  adaptiveAllocation?: RunBudgetAllocationV2,
): AgentRunContractV1 {
  const record = readRecord(value, 'contract')
  assertExactKeys(
    record,
    ['version', 'objective', 'workflowKind', 'ownership', 'lineage', 'scope', 'permissions', 'runtimeBindingHash', 'executionBindings', 'dependencyReceiptPolicy', 'candidateSemanticReviewPolicy', 'automationAuthorization', 'budget', 'acceptance', 'verificationPlan', 'failurePolicy'],
    ['version', 'objective', 'workflowKind', 'scope', 'permissions', 'budget', 'acceptance', 'verificationPlan', 'failurePolicy'],
    'contract',
  )
  if (record.version !== 1) failSchema('unsupported_version', 'contract.version', new SfForwardedCopy("/source_fcc0d81f51095919213873ce",'仅支持版本 1'))

  let ownership: AgentRunContractV1['ownership']
  if (record.ownership !== undefined) {
    const ownershipRecord = readRecord(record.ownership, 'contract.ownership')
    assertExactKeys(ownershipRecord, ['parentRunId', 'relation'], ['parentRunId', 'relation'], 'contract.ownership')
    ownership = {
      parentRunId: readInteger(ownershipRecord.parentRunId, 'contract.ownership.parentRunId', { min: 1 }),
      relation: readString(ownershipRecord.relation, 'contract.ownership.relation', { max: 220 }),
    }
  }

  let lineage: AgentRunContractV1['lineage']
  if (record.lineage !== undefined) {
    const lineageRecord = readRecord(record.lineage, 'contract.lineage')
    assertExactKeys(lineageRecord, ['parent'], ['parent'], 'contract.lineage')
    lineage = { parent: readParentLineage(lineageRecord.parent, 'contract.lineage.parent') }
  }
  if (ownership && lineage) {
    failSchema('invalid_parent_relation', 'contract', new SfForwardedCopy("/source_640382c3a3d4b4239b256175",'ownership 与 lineage 互斥'))
  }

  const scopeRecord = readRecord(record.scope, 'contract.scope')
  assertExactKeys(
    scopeRecord,
    ['projectId', 'worldId', 'worldGroupId', 'chapterIds', 'outlineNodeIds', 'runtime', 'productProduction'],
    ['projectId', 'worldGroupId'],
    'contract.scope',
  )
  const worldGroupId = scopeRecord.worldGroupId === null
    ? null
    : readInteger(scopeRecord.worldGroupId, 'contract.scope.worldGroupId', { min: 1 })
  if (scopeRecord.worldId !== undefined && (scopeRecord.runtime !== undefined || scopeRecord.productProduction !== undefined
    || readIdArray(scopeRecord.chapterIds, 'contract.scope.chapterIds')?.length || readIdArray(scopeRecord.outlineNodeIds, 'contract.scope.outlineNodeIds')?.length)) {
    failSchema('invalid_world_scope', 'contract.scope', new SfForwardedCopy("/source_68b5326a083b7d9745d18b20",'World 作者合同不能混入作品章节、大纲、实例或 Build'))
  }
  let runtime: AgentRunContractV1['scope']['runtime']
  if (scopeRecord.runtime !== undefined) {
    const runtimeRecord = readRecord(scopeRecord.runtime, 'contract.scope.runtime')
    assertExactKeys(
      runtimeRecord,
      ['productRuntimeSessionId', 'baseSequence', 'stateHash', 'visibilityHash', 'releaseHash'],
      ['productRuntimeSessionId', 'baseSequence', 'stateHash', 'visibilityHash', 'releaseHash'],
      'contract.scope.runtime',
    )
    runtime = {
      productRuntimeSessionId: readInteger(runtimeRecord.productRuntimeSessionId, 'contract.scope.runtime.productRuntimeSessionId', { min: 1 }),
      baseSequence: readInteger(runtimeRecord.baseSequence, 'contract.scope.runtime.baseSequence', { min: 0 }),
      stateHash: readHash(runtimeRecord.stateHash, 'contract.scope.runtime.stateHash'),
      visibilityHash: readHash(runtimeRecord.visibilityHash, 'contract.scope.runtime.visibilityHash'),
      releaseHash: readHash(runtimeRecord.releaseHash, 'contract.scope.runtime.releaseHash'),
    }
  }
  let productProduction: AgentRunContractV1['scope']['productProduction']
  if (scopeRecord.productProduction !== undefined) {
    const productionRecord = readRecord(scopeRecord.productProduction, 'contract.scope.productProduction')
    assertExactKeys(
      productionRecord,
      ['productBuildId', 'buildNumber', 'controlEpoch', 'planHash', 'taskKey'],
      ['productBuildId', 'buildNumber', 'controlEpoch', 'planHash', 'taskKey'],
      'contract.scope.productProduction',
    )
    productProduction = {
      productBuildId: readInteger(productionRecord.productBuildId, 'contract.scope.productProduction.productBuildId', { min: 1 }),
      buildNumber: readInteger(productionRecord.buildNumber, 'contract.scope.productProduction.buildNumber', { min: 1 }),
      controlEpoch: readInteger(productionRecord.controlEpoch, 'contract.scope.productProduction.controlEpoch', { min: 0 }),
      planHash: readHash(productionRecord.planHash, 'contract.scope.productProduction.planHash'),
      taskKey: readString(productionRecord.taskKey, 'contract.scope.productProduction.taskKey', { max: 200 }),
    }
  }
  if (runtime && productProduction) {
    failSchema('invalid_scope', 'contract.scope', new SfForwardedCopy("/source_9ea438fb3b8d1c95014f7d52",'runtime 与 productProduction 运行边界互斥'))
  }

  const permissionsRecord = readRecord(record.permissions, 'contract.permissions')
  assertExactKeys(
    permissionsRecord,
    ['contextSourceKeys', 'writeTargets'],
    ['contextSourceKeys', 'writeTargets'],
    'contract.permissions',
  )
  const contextSourceKeys = readArray(
    permissionsRecord.contextSourceKeys,
    'contract.permissions.contextSourceKeys',
  ).map((item, index) => readString(item, `contract.permissions.contextSourceKeys[${index}]`, { max: 120 }))
  const toolOnly = !adaptiveAllocation && readRecord(record.budget, 'contract.budget').maxModelCalls === 0 && readRecord(record.budget, 'contract.budget').serviceCapacityOnly !== true
  if (contextSourceKeys.length === 0 && !toolOnly) {
    failSchema('invalid_permission', 'contract.permissions.contextSourceKeys', new SfForwardedCopy("/source_b10c03f6d04ed054099ac4b8",'不得为空'))
  }
  assertUnique(contextSourceKeys, 'contract.permissions.contextSourceKeys')
  for (const sourceKey of contextSourceKeys) {
    if (!CONTEXT_SOURCE_BY_KEY.has(sourceKey)) {
      failSchema('unknown_context_source', 'contract.permissions.contextSourceKeys', ((sfForwardedP06) => new SfForwardedCopy2("/source_7047457ea7982d476ed8a37e",`未登记的上下文源 ${sfForwardedP06}`,{p0:sfForwardedP06}))(sfForwardedParameter(sourceKey)))
    }
  }
  const writeTargets = readArray(
    permissionsRecord.writeTargets,
    'contract.permissions.writeTargets',
  ).map((item, index) => readWriteTarget(item, `contract.permissions.writeTargets[${index}]`))
  assertUnique(writeTargets.map(target => target.table), 'contract.permissions.writeTargets')
  if (toolOnly && (contextSourceKeys.length || writeTargets.length || (Array.isArray(record.executionBindings) && record.executionBindings.length))) failSchema('invalid_permission', 'contract.permissions', new SfForwardedCopy("/source_918a37e9a5f1f39e53ca7beb",'零模型工具运行不得授予上下文、正式写回或模型执行绑定'))
  const executionBindings = record.executionBindings === undefined
    ? undefined
    : readArray(record.executionBindings, 'contract.executionBindings')
        .map((item, index) => readExecutionBinding(item, `contract.executionBindings[${index}]`))
  if (executionBindings?.length === 0) {
    failSchema('invalid_execution_binding', 'contract.executionBindings', new SfForwardedCopy("/source_ff77a5c204ec6972c3dda463",'存在字段时不得为空'))
  }
  if (executionBindings) assertUnique(executionBindings.map(item => item.stepId), 'contract.executionBindings')
  if (!bindingCarriedBySkillSnapshot && record.runtimeBindingHash === undefined && executionBindings === undefined) {
    failSchema(
      'missing_execution_binding',
      'contract',
      new SfForwardedCopy("/source_ee2b784163a3bef2a9be44b5",'当前 RunContract 必须冻结 runtimeBindingHash 或 executionBindings'),
    )
  }

  let dependencyReceiptPolicy: AgentRunContractV1['dependencyReceiptPolicy']
  if (record.dependencyReceiptPolicy !== undefined) {
    const policy = readRecord(record.dependencyReceiptPolicy, 'contract.dependencyReceiptPolicy')
    assertExactKeys(
      policy,
      ['requiredForJoin', 'verifierSetVersion'],
      ['requiredForJoin', 'verifierSetVersion'],
      'contract.dependencyReceiptPolicy',
    )
    if (policy.requiredForJoin !== true) {
      failSchema(
        'invalid_value',
        'contract.dependencyReceiptPolicy.requiredForJoin',
        new SfForwardedCopy("/source_7a914db311ddbdf99b6c14a9",'存在策略时必须启用 join 回执'),
      )
    }
    dependencyReceiptPolicy = {
      requiredForJoin: true,
      verifierSetVersion: readString(
        policy.verifierSetVersion,
        'contract.dependencyReceiptPolicy.verifierSetVersion',
        { max: 160 },
      ),
    }
  }

  let candidateSemanticReviewPolicy: AgentRunContractV1['candidateSemanticReviewPolicy']
  if (record.candidateSemanticReviewPolicy !== undefined) {
    const policy = readRecord(
      record.candidateSemanticReviewPolicy,
      'contract.candidateSemanticReviewPolicy',
    )
    assertExactKeys(
      policy,
      ['requiredForJoin', 'verifierSetVersion', 'taskIds'],
      ['requiredForJoin', 'verifierSetVersion', 'taskIds'],
      'contract.candidateSemanticReviewPolicy',
    )
    if (policy.requiredForJoin !== true) {
      failSchema(
        'invalid_value',
        'contract.candidateSemanticReviewPolicy.requiredForJoin',
        new SfForwardedCopy("/source_da9d766e63784e2d2eb7dcb6",'存在策略时必须启用语义终验 join'),
      )
    }
    const taskIds = readArray(policy.taskIds, 'contract.candidateSemanticReviewPolicy.taskIds')
      .map((item, index) => readString(
        item,
        `contract.candidateSemanticReviewPolicy.taskIds[${index}]`,
        { max: 80 },
      ))
    if (taskIds.length === 0) {
      failSchema('invalid_value', 'contract.candidateSemanticReviewPolicy.taskIds', new SfForwardedCopy("/source_b10c03f6d04ed054099ac4b8",'不得为空'))
    }
    assertUnique(taskIds, 'contract.candidateSemanticReviewPolicy.taskIds')
    candidateSemanticReviewPolicy = {
      requiredForJoin: true,
      verifierSetVersion: readString(
        policy.verifierSetVersion,
        'contract.candidateSemanticReviewPolicy.verifierSetVersion',
        { max: 160 },
      ),
      taskIds,
    }
    if (!dependencyReceiptPolicy) {
      failSchema(
        'invalid_value',
        'contract.candidateSemanticReviewPolicy',
        new SfForwardedCopy("/source_c623c048ef9252f89cdc863f",'语义终验 join 必须建立在候选确定性回执策略之上'),
      )
    }
  }

  let automationAuthorization: AgentRunContractV1['automationAuthorization']
  if (record.automationAuthorization !== undefined) {
    const authorization = readRecord(record.automationAuthorization, 'contract.automationAuthorization')
    assertExactKeys(
      authorization,
      ['version', 'mode', 'policy', 'taskKey', 'settingsHash', 'sourceTextHash', 'taskTypes', 'modelRoutes', 'maxCostUsd', 'allowUnknownCost', 'estimate'],
      ['version', 'mode', 'policy', 'taskKey', 'settingsHash', 'sourceTextHash', 'taskTypes', 'maxCostUsd', 'allowUnknownCost', 'estimate'],
      'contract.automationAuthorization',
    )
    if (authorization.version !== 1) {
      failSchema('unsupported_version', 'contract.automationAuthorization.version', new SfForwardedCopy("/source_fcc0d81f51095919213873ce",'仅支持版本 1'))
    }
    const taskTypes = readArray(authorization.taskTypes, 'contract.automationAuthorization.taskTypes')
      .map((item, index) => readEnum(
        item,
        ['organization', 'memory', 'retrieval', 'consistency'] as const,
        `contract.automationAuthorization.taskTypes[${index}]`,
      ))
    if (taskTypes.length === 0) {
      failSchema('invalid_value', 'contract.automationAuthorization.taskTypes', new SfForwardedCopy("/source_b10c03f6d04ed054099ac4b8",'不得为空'))
    }
    assertUnique(taskTypes, 'contract.automationAuthorization.taskTypes')
    const modelRoutes = authorization.modelRoutes === undefined
      ? undefined
      : readArray(authorization.modelRoutes, 'contract.automationAuthorization.modelRoutes').map((item, index) => {
        const route = readRecord(item, `contract.automationAuthorization.modelRoutes[${index}]`)
        assertExactKeys(
          route,
          ['taskType', 'provider', 'model'],
          ['taskType', 'provider', 'model'],
          `contract.automationAuthorization.modelRoutes[${index}]`,
        )
        return {
          taskType: readEnum(route.taskType, ['organization', 'memory'], `contract.automationAuthorization.modelRoutes[${index}].taskType`),
          provider: readString(route.provider, `contract.automationAuthorization.modelRoutes[${index}].provider`),
          model: readString(route.model, `contract.automationAuthorization.modelRoutes[${index}].model`),
        }
      })
    if (modelRoutes) assertUnique(modelRoutes.map(route => route.taskType), 'contract.automationAuthorization.modelRoutes')
    const estimate = readRecord(authorization.estimate, 'contract.automationAuthorization.estimate')
    assertExactKeys(
      estimate,
      ['modelCalls', 'inputTokensMin', 'inputTokensMax', 'outputTokensMin', 'outputTokensMax', 'costUsdMin', 'costUsdMax'],
      ['modelCalls', 'inputTokensMin', 'inputTokensMax', 'outputTokensMin', 'outputTokensMax', 'costUsdMin', 'costUsdMax'],
      'contract.automationAuthorization.estimate',
    )
    const nullableCost = (value: unknown, path: string) => value === null
      ? null
      : readNonNegativeNumber(value, path)
    automationAuthorization = {
      version: 1,
      mode: readEnum(authorization.mode, ['author-confirmed', 'preauthorized'], 'contract.automationAuthorization.mode'),
      policy: readEnum(authorization.policy, ['suggest', 'auto-with-budget'], 'contract.automationAuthorization.policy'),
      taskKey: readHash(authorization.taskKey, 'contract.automationAuthorization.taskKey'),
      settingsHash: readHash(authorization.settingsHash, 'contract.automationAuthorization.settingsHash'),
      sourceTextHash: readHash(authorization.sourceTextHash, 'contract.automationAuthorization.sourceTextHash'),
      taskTypes,
      ...(modelRoutes ? { modelRoutes } : {}),
      maxCostUsd: readNonNegativeNumber(authorization.maxCostUsd, 'contract.automationAuthorization.maxCostUsd'),
      allowUnknownCost: readBoolean(authorization.allowUnknownCost, 'contract.automationAuthorization.allowUnknownCost'),
      estimate: {
        modelCalls: readInteger(estimate.modelCalls, 'contract.automationAuthorization.estimate.modelCalls', { min: 0 }),
        inputTokensMin: readInteger(estimate.inputTokensMin, 'contract.automationAuthorization.estimate.inputTokensMin', { min: 0 }),
        inputTokensMax: readInteger(estimate.inputTokensMax, 'contract.automationAuthorization.estimate.inputTokensMax', { min: 0 }),
        outputTokensMin: readInteger(estimate.outputTokensMin, 'contract.automationAuthorization.estimate.outputTokensMin', { min: 0 }),
        outputTokensMax: readInteger(estimate.outputTokensMax, 'contract.automationAuthorization.estimate.outputTokensMax', { min: 0 }),
        costUsdMin: nullableCost(estimate.costUsdMin, 'contract.automationAuthorization.estimate.costUsdMin'),
        costUsdMax: nullableCost(estimate.costUsdMax, 'contract.automationAuthorization.estimate.costUsdMax'),
      },
    }
  }

  const budgetRecord = readRecord(record.budget, 'contract.budget')
  const requiredBudgetKeys = ['maxModelCalls', 'maxToolCalls', 'maxInputTokens', 'maxOutputTokens', 'maxAttemptsPerStep'] as const
  const budgetKeys = [...requiredBudgetKeys, 'maxReplans', 'maxToolResultTokens', 'maxProtocolErrors', 'capacityPolicy', 'serviceCapacityOnly'] as const
  assertExactKeys(budgetRecord, budgetKeys, requiredBudgetKeys, 'contract.budget')
  const serviceManaged = budgetRecord.capacityPolicy === 'service'
  if (budgetRecord.capacityPolicy !== undefined && (!serviceManaged
    || budgetRecord.serviceCapacityOnly !== undefined
    || contextSourceKeys.length !== 1
    || !['referenceDerivedBaseline', 'referenceAnalysisPrivateChunk'].includes(contextSourceKeys[0])
    || !(bindingCarriedBySkillSnapshot || executionBindings?.every(binding => ['inspiration.reference-summary', 'inspiration.reference-characters', 'inspiration.reference-analysis-private-chunk'].includes(binding.skillId))))) {
    failSchema('invalid_budget', 'contract.budget.capacityPolicy', new SfForwardedCopy("/source_0c17a361ef67421859456e3d",'服务容量策略仅用于已登记的拆书任务'))
  }
  if (serviceManaged) {
    const privateSource = contextSourceKeys[0] === 'referenceAnalysisPrivateChunk'
    const fields = writeTargets.flatMap(target => target.fields)
    const validDerivedWrites = writeTargets.length === 2
      && writeTargets.every(target => ['referenceAnalysisRuns', 'references'].includes(target.table)
        && target.fields.length === 1 && target.mode === 'author-confirmed')
      && new Set(writeTargets.map(target => target.table)).size === 2
      && fields.every(field => field === fields[0]) && ['analysisSummary', 'mergedCharacters'].includes(fields[0])
    if (budgetRecord.maxToolCalls !== 0 || (privateSource ? writeTargets.length !== 0 : !validDerivedWrites)) {
      failSchema('invalid_permission', 'contract.permissions', new SfForwardedCopy("/source_fc900a8b50f99d2c325f0167",'拆书服务容量策略不扩张工具或正式写回权限'))
    }
  }
  const readCeiling = (value: unknown, path: string, min: number, zeroForToolOnly = true) => {
    if (serviceManaged && value === null) return null
    if (serviceManaged) failSchema('invalid_budget', path, new SfForwardedCopy("/source_b66d1c8bd83f9187d0c7d19a",'服务容量任务不得携带应用层固定额度'))
    return readInteger(value, path, { min: adaptiveAllocation ? 0 : min, ...(toolOnly && zeroForToolOnly ? { max: 0 } : {}) })
  }


  if (budgetRecord.serviceCapacityOnly !== undefined && budgetRecord.serviceCapacityOnly !== true) failSchema('invalid_budget', 'contract.budget.serviceCapacityOnly', new SfForwardedCopy("/source_54f97dc0681dfda3f77d4986",'只能为 true'))

  const acceptance = readArray(record.acceptance, 'contract.acceptance')
    .map((item, index) => readAcceptance(item, `contract.acceptance[${index}]`))
  if (acceptance.length === 0) failSchema('invalid_acceptance', 'contract.acceptance', new SfForwardedCopy("/source_b10c03f6d04ed054099ac4b8",'不得为空'))
  assertUnique(acceptance.map(item => item.id), 'contract.acceptance')

  const verificationPlan = readArray(record.verificationPlan, 'contract.verificationPlan')
    .map((item, index) => readVerificationStep(item, `contract.verificationPlan[${index}]`))
  if (verificationPlan.length === 0) failSchema('invalid_verification', 'contract.verificationPlan', new SfForwardedCopy("/source_b10c03f6d04ed054099ac4b8",'不得为空'))
  assertUnique(verificationPlan.map(item => item.id), 'contract.verificationPlan')
  if (!verificationPlan.some(item => item.kind === 'terminal')) {
    failSchema('missing_terminal_verifier', 'contract.verificationPlan', new SfForwardedCopy("/source_d9600f4ff145f35920f6d10a",'必须包含 terminal verifier'))
  }
  const criterionIds = new Set(acceptance.map(item => item.id))
  const coveredCriterionIds = new Set<string>()
  for (const step of verificationPlan) {
    for (const criterionId of step.criterionIds) {
      if (!criterionIds.has(criterionId)) {
        failSchema('unknown_criterion', 'contract.verificationPlan', ((sfForwardedP07) => new SfForwardedCopy2("/source_4e3e7903c2b7586d50145851",`引用了未知验收项 ${sfForwardedP07}`,{p0:sfForwardedP07}))(sfForwardedParameter(criterionId)))
      }
      coveredCriterionIds.add(criterionId)
    }
  }
  for (const criterion of acceptance) {
    if (criterion.required && !coveredCriterionIds.has(criterion.id)) {
      failSchema('unverified_criterion', 'contract.verificationPlan', ((sfForwardedP08) => new SfForwardedCopy2("/source_140780a8d3d34e46bf47d9ca",`必需验收项 ${sfForwardedP08} 未被验证`,{p0:sfForwardedP08}))(sfForwardedParameter(criterion.id)))
    }
  }

  const failureRecord = readRecord(record.failurePolicy, 'contract.failurePolicy')
  assertExactKeys(
    failureRecord,
    ['onProtocolError', 'onVerificationFailure', 'onStaleInput'],
    ['onProtocolError', 'onVerificationFailure', 'onStaleInput'],
    'contract.failurePolicy',
  )

  const workflowKind = readEnum(record.workflowKind, WORKFLOW_KINDS, 'contract.workflowKind')
  if (workflowKind === 'read-only-audit' && writeTargets.length > 0) {
    failSchema('invalid_permission', 'contract.permissions.writeTargets', new SfForwardedCopy("/source_fff125fe9556fd2331e3380f",'只读任务的写集合必须为空'))
  }

  return {
    version: 1,
    objective: readString(record.objective, 'contract.objective', { max: 4000 }),
    workflowKind,
    ...(ownership ? { ownership } : {}),
    ...(lineage ? { lineage } : {}),
    scope: {
      projectId: readInteger(scopeRecord.projectId, 'contract.scope.projectId', { min: 1 }),
      ...(scopeRecord.worldId === undefined ? {} : { worldId: readInteger(scopeRecord.worldId, 'contract.scope.worldId', { min: 1 }) }),
      worldGroupId,
      chapterIds: readIdArray(scopeRecord.chapterIds, 'contract.scope.chapterIds'),
      outlineNodeIds: readIdArray(scopeRecord.outlineNodeIds, 'contract.scope.outlineNodeIds'),
      ...(runtime ? { runtime } : {}),
      ...(productProduction ? { productProduction } : {}),
    },
    permissions: { contextSourceKeys, writeTargets },
    ...(record.runtimeBindingHash === undefined ? {} : {
      runtimeBindingHash: readHash(record.runtimeBindingHash, 'contract.runtimeBindingHash'),
    }),
    ...(executionBindings ? { executionBindings } : {}),
    ...(dependencyReceiptPolicy ? { dependencyReceiptPolicy } : {}),
    ...(candidateSemanticReviewPolicy ? { candidateSemanticReviewPolicy } : {}),
    ...(automationAuthorization ? { automationAuthorization } : {}),
    budget: {
      ...(budgetRecord.serviceCapacityOnly === true ? { serviceCapacityOnly: true as const } : {}),
      ...(serviceManaged ? { capacityPolicy: 'service' as const } : {}),
      maxModelCalls: readCeiling(budgetRecord.maxModelCalls, 'contract.budget.maxModelCalls', 0, false),
      maxToolCalls: readInteger(budgetRecord.maxToolCalls, 'contract.budget.maxToolCalls', { min: toolOnly ? 1 : 0 }),
      maxInputTokens: readCeiling(budgetRecord.maxInputTokens, 'contract.budget.maxInputTokens', toolOnly || budgetRecord.serviceCapacityOnly === true ? 0 : 1),
      maxOutputTokens: readCeiling(budgetRecord.maxOutputTokens, 'contract.budget.maxOutputTokens', toolOnly || budgetRecord.serviceCapacityOnly === true ? 0 : 1),
      maxAttemptsPerStep: readInteger(budgetRecord.maxAttemptsPerStep, 'contract.budget.maxAttemptsPerStep', { min: 1 }),
      ...(budgetRecord.maxReplans === undefined ? {} : {
        maxReplans: readInteger(budgetRecord.maxReplans, 'contract.budget.maxReplans', { min: 0 }),
      }),
      ...(budgetRecord.maxToolResultTokens === undefined ? {} : {
        maxToolResultTokens: readInteger(
          budgetRecord.maxToolResultTokens,
          'contract.budget.maxToolResultTokens',
          { min: 1 },
        ),
      }),
      ...(budgetRecord.maxProtocolErrors === undefined ? {} : {
        maxProtocolErrors: readInteger(
          budgetRecord.maxProtocolErrors,
          'contract.budget.maxProtocolErrors',
          { min: 0 },
        ),
      }),
    },
    acceptance,
    verificationPlan,
    failurePolicy: {
      onProtocolError: readEnum(failureRecord.onProtocolError, ['retry', 'fail'], 'contract.failurePolicy.onProtocolError'),
      onVerificationFailure: readEnum(
        failureRecord.onVerificationFailure,
        ['revise', 'replan', 'fail'],
        'contract.failurePolicy.onVerificationFailure',
      ),
      onStaleInput: readEnum(
        failureRecord.onStaleInput,
        ['restart-step', 'pause-for-author'],
        'contract.failurePolicy.onStaleInput',
      ),
    },
  }
}

export function parseAgentRunContractV1(value: unknown): AgentRunContractV1 {
  const contract = parseAgentRunContractV1Base(value, false)
  readAgentRunContractJsonV1(canonicalStringify(contract), 'contract')
  return contract
}

export async function acceptAgentRunContractV1(value: unknown): Promise<AcceptedAgentRunContractV1> {
  const contract = parseAgentRunContractV1(value)
  return { contract, contractHash: await hashCanonicalValue(contract) }
}

function writePermissionSignatures(targets: readonly AgentRunWriteTargetV1[]): string[] {
  const signatures: string[] = []
  for (const target of targets) {
    if (target.fields.length === 0) {
      signatures.push(`${target.table}:${target.adoptionExtension ?? ''}:${target.mode}:#extension`)
      continue
    }
    for (const field of target.fields) {
      signatures.push(`${target.table}:${target.adoptionExtension ?? ''}:${target.mode}:${field}`)
    }
  }
  return [...new Set(signatures)].sort()
}

function parseSkillBoundContract(
  value: unknown,
  expectedVersion: 2 | 3,
): {
  base: AgentRunContractV1
  executionBindings: AgentRunStepExecutionBindingV2[]
  record: Record<string, unknown>
} {
  const record = readRecord(value, 'contract')
  const allowedKeys = [
    'version',
    'objective',
    'workflowKind',
    'lineage',
    'scope',
    'permissions',
    'runtimeBindingHash',
    'executionBindings',
    'dependencyReceiptPolicy',
    'candidateSemanticReviewPolicy',
    'automationAuthorization',
    'budget',
    'acceptance',
    'verificationPlan',
    'failurePolicy',
    ...(expectedVersion === 3 ? ['executionBoundary'] as const : []),
  ] as const
  assertExactKeys(record, allowedKeys, [
    'version',
    'objective',
    'workflowKind',
    'scope',
    'permissions',
    'executionBindings',
    'budget',
    'acceptance',
    'verificationPlan',
    'failurePolicy',
    ...(expectedVersion === 3 ? ['executionBoundary'] as const : []),
  ], 'contract')
  if (record.version !== expectedVersion) {
    failSchema('unsupported_version', 'contract.version', ((sfForwardedP09) => new SfForwardedCopy2("/source_e7cc7474bf4ae5f8bad253d6",`仅支持版本 ${sfForwardedP09}`,{p0:sfForwardedP09}))(sfForwardedParameter(expectedVersion)))
  }
  const executionBindings = readArray(record.executionBindings, 'contract.executionBindings')
    .map((item, index) => readExecutionBindingV2(item, `contract.executionBindings[${index}]`))
  if (executionBindings.length === 0) {
    failSchema('invalid_execution_binding', 'contract.executionBindings', new SfForwardedCopy("/source_d490c9f2ebcaff32d6a87ca1",'V2 正式契约必须包含 Skill 派生绑定'))
  }
  assertUnique(executionBindings.map(item => item.stepId), 'contract.executionBindings')

  const baseShape = { ...record, version: 1 } as Record<string, unknown>
  delete baseShape.executionBindings
  if (expectedVersion === 3) delete baseShape.executionBoundary
  const budgetRecord = readRecord(record.budget, 'contract.budget')
  const allocation = budgetRecord.allocation === undefined ? undefined : parseTaskRunBudgetAllocationV2(budgetRecord.allocation)
  if (allocation) {
    if (budgetRecord.capacityPolicy !== undefined || budgetRecord.serviceCapacityOnly !== undefined
      || record.runtimeBindingHash === undefined || executionBindings.length !== 1
      || executionBindings.some(binding => !['world-origin.codex-extract.v2', 'world-origin.worldview-field.v2', 'prose.generate.v2', 'prose.continue.v2'].includes(binding.skillId)
        || binding.taskRequest?.planHash !== allocation.planHash)) failSchema('invalid_budget', 'contract.budget.allocation', new SfForwardedCopy("/source_7d5057ea274b2086ca581970",'完整请求预算必须绑定准确新Skill和plan，不能混入旧服务模式'))
    const { allocation: _allocation, ...legacyFields } = budgetRecord
    baseShape.budget = legacyFields
  } else if (executionBindings.some(binding => binding.taskRequest !== undefined)) {
    failSchema('invalid_budget', 'contract.budget', new SfForwardedCopy("/source_7403bdfd264e5b3daa2a88a2",'完整请求绑定缺少同一plan预算语义'))
  }
  const base = parseAgentRunContractV1Base(baseShape, true, allocation)
  if (allocation) base.budget = { ...base.budget, allocation }
  const permissionSources = [...new Set(base.permissions.contextSourceKeys)].sort()
  const bindingSources = [...new Set(executionBindings.flatMap(binding => binding.contextSourceKeys))].sort()
  if (JSON.stringify(permissionSources) !== JSON.stringify(bindingSources)) {
    failSchema(
      'invalid_execution_binding',
      'contract.permissions.contextSourceKeys',
      new SfForwardedCopy("/source_09d104ab53383bc4edbec64f",'V2 Run permissions 必须等于所有 Skill binding 的实际来源并集'),
    )
  }
  const permissionWrites = writePermissionSignatures(base.permissions.writeTargets)
  const bindingWrites = writePermissionSignatures(executionBindings.flatMap(binding => binding.writeTargets))
  if (JSON.stringify(permissionWrites) !== JSON.stringify(bindingWrites)) {
    failSchema(
      'invalid_execution_binding',
      'contract.permissions.writeTargets',
      new SfForwardedCopy("/source_5d8e7574560f9aadcd570ebd",'V2 Run permissions 必须等于所有 Skill binding 的实际写目标并集'),
    )
  }
  if (base.budget.capacityPolicy === 'service' && executionBindings.some(binding =>
    !['inspiration.reference-summary', 'inspiration.reference-characters', 'inspiration.reference-analysis-private-chunk'].includes(binding.skillId))) {
    failSchema('invalid_budget', 'contract.budget.capacityPolicy', new SfForwardedCopy("/source_96ad831f07fbbd541543a927",'服务容量策略仅用于已登记拆书 Skill'))
  }

  return { base, executionBindings, record }
}

export function parseAgentRunContractV2(value: unknown): AgentRunContractV2 {
  const { base, executionBindings } = parseSkillBoundContract(value, 2)
  const contract: AgentRunContractV2 = { ...base, version: 2, executionBindings }
  readAgentRunContractJsonV1(canonicalStringify(contract), 'contract')
  return contract
}

export function parseAgentRunContractV3(value: unknown): AgentRunContractV3 {
  const { base, executionBindings, record } = parseSkillBoundContract(value, 3)
  const contract: AgentRunContractV3 = {
    ...base,
    version: 3,
    executionBoundary: readEnum(
      record.executionBoundary,
      EXECUTION_BOUNDARIES,
      'contract.executionBoundary',
    ),
    executionBindings,
  }
  readAgentRunContractJsonV1(canonicalStringify(contract), 'contract')
  return contract
}

export function parseAgentRunContract(value: unknown): AgentRunContract {
  const record = readRecord(value, 'contract')
  if (record.version === 1) return parseAgentRunContractV1(value)
  if (record.version === 2) return parseAgentRunContractV2(value)
  if (record.version === 3) return parseAgentRunContractV3(value)
  failSchema('unsupported_version', 'contract.version', new SfForwardedCopy("/source_ab4e3595efbe4c6ceaf6c314",'仅支持版本 1、2 或 3'))
}

export async function acceptAgentRunContractV2(value: unknown): Promise<AcceptedAgentRunContractV2> {
  const contract = parseAgentRunContractV2(value)
  for (const binding of contract.executionBindings) {
    const { stepId: _stepId, ...skillBinding } = binding
    await assertAgentSkillExecutionBindingIntegrityV2(skillBinding, ((p0) => new SfForwardedCopy2('/source_739a826583eb816e0ddf99ad', `Run step ${p0}`, { p0 }))(sfForwardedParameter(binding.stepId)))
  }
  return { contract, contractHash: await hashCanonicalValue(contract) }
}

export async function acceptAgentRunContractV3(value: unknown): Promise<AcceptedAgentRunContractV3> {
  const contract = parseAgentRunContractV3(value)
  for (const binding of contract.executionBindings) {
    const { stepId: _stepId, ...skillBinding } = binding
    await assertAgentSkillExecutionBindingIntegrityV2(skillBinding, ((p0) => new SfForwardedCopy2('/source_739a826583eb816e0ddf99ad', `Run step ${p0}`, { p0 }))(sfForwardedParameter(binding.stepId)))
  }
  return { contract, contractHash: await hashCanonicalValue(contract) }
}

export async function acceptAgentRunContract(value: unknown): Promise<AcceptedAgentRunContract> {
  const record = readRecord(value, 'contract')
  if (record.version === 1) return acceptAgentRunContractV1(value)
  if (record.version === 2) return acceptAgentRunContractV2(value)
  if (record.version === 3) return acceptAgentRunContractV3(value)
  failSchema('unsupported_version', 'contract.version', new SfForwardedCopy("/source_ab4e3595efbe4c6ceaf6c314",'仅支持版本 1、2 或 3'))
}

/** Structure only. Runtime also verifies exact plan/material membership and its
 * numeric forecast before dispatch; a profile string is never an authority. */
export function parseTaskRunBudgetAllocationV2(value: unknown): RunBudgetAllocationV2 {
  const row = readRecord(value, 'budget.allocation')
  const keys = ['version','mode','planHash','inputBasis','outputBasis','modelCallsBasis','hardConstraints']
  assertExactKeys(row, keys, keys, 'budget.allocation')
  if (row.version !== 'task-budget-allocation-v2' || row.mode !== 'adaptive-plan') failSchema('invalid_budget', 'budget.allocation', new SfForwardedCopy("/source_65c8e7c0ca5f46ae73e4cb5d",'预算分派版本无效'))
  let hardConstraints: RunBudgetAllocationV2['hardConstraints'] = null
  if (row.hardConstraints !== null) {
    const hard = readRecord(row.hardConstraints, 'budget.allocation.hardConstraints')
    const hardKeys = ['version','sourceEvidenceHash','maxModelCalls','maxInputTokens','maxOutputTokens','maxCostUsd']
    assertExactKeys(hard, hardKeys, hardKeys, 'budget.allocation.hardConstraints')
    if (hard.version !== 'explicit-author-consumption-v2') failSchema('invalid_budget', 'budget.allocation.hardConstraints', new SfForwardedCopy("/source_2ac4ab7d103d67ecc053e609",'缺少明确作者消费约束身份'))
    const integer = (key: string) => hard[key] === null ? null : readInteger(hard[key], `budget.allocation.hardConstraints.${key}`, { min: 0 })
    hardConstraints = { version: 'explicit-author-consumption-v2', sourceEvidenceHash: readHash(hard.sourceEvidenceHash, 'hardConstraints.sourceEvidenceHash'),
      maxModelCalls: integer('maxModelCalls'), maxInputTokens: integer('maxInputTokens'), maxOutputTokens: integer('maxOutputTokens'),
      maxCostUsd: hard.maxCostUsd === null ? null : readNonNegativeNumber(hard.maxCostUsd, 'hardConstraints.maxCostUsd') }
  }
  return { version: 'task-budget-allocation-v2', mode: 'adaptive-plan', planHash: readHash(row.planHash, 'budget.allocation.planHash'),
    inputBasis: readString(row.inputBasis, 'budget.allocation.inputBasis', { max: 500 }),
    outputBasis: readString(row.outputBasis, 'budget.allocation.outputBasis', { max: 500 }),
    modelCallsBasis: readString(row.modelCallsBasis, 'budget.allocation.modelCallsBasis', { max: 500 }), hardConstraints }
}
export function readRunBudgetSemanticsV2(contract: AgentRunContract):
  | { mode: 'adaptive-plan'; allocation: RunBudgetAllocationV2 }
  | { mode: 'reference-service' }
  | { mode: 'existing-service-capacity-only' }
  | { mode: 'legacy-fixed' } {
  if (contract.budget.allocation !== undefined) {
    const allocation = parseTaskRunBudgetAllocationV2(contract.budget.allocation)
    if (contract.version === 1 || contract.budget.capacityPolicy !== undefined || contract.budget.serviceCapacityOnly !== undefined
      || contract.executionBindings.length !== 1 || !['world-origin.codex-extract.v2', 'world-origin.worldview-field.v2', 'prose.generate.v2', 'prose.continue.v2'].includes(contract.executionBindings[0].skillId)
      || contract.executionBindings[0].taskRequest?.planHash !== allocation.planHash) throw new SfProjectCopyError("/source_a53bb3dd92c571c567ca7ca2", '新预算语义与执行绑定不匹配。')
    return { mode: 'adaptive-plan', allocation }
  }
  if (contract.budget.capacityPolicy === 'service') return { mode: 'reference-service' }
  if (contract.budget.serviceCapacityOnly === true) return { mode: 'existing-service-capacity-only' }
  return { mode: 'legacy-fixed' }
}
