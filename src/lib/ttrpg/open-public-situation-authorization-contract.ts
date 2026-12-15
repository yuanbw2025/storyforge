import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** One immutable human decision tied to an already-created original Run. No live rights from parsing. */
import { parseTtrpgOpenPublicSituationRequestBasisV1 } from './open-public-situation-request'
import * as p from './open-contract-parse'

export const TTRPG_OPEN_PUBLIC_SITUATION_SKILL_V1 = 'prose.ttrpg-open-public-situation-propose'
export const TTRPG_OPEN_PUBLIC_SITUATION_STEP_V1 = 'ttrpg.open.public-situation-propose'
export const TTRPG_OPEN_PUBLIC_SITUATION_ENTRY_V1 = 'ttrpg.open.public-situation-propose'
export const TTRPG_OPEN_PUBLIC_SITUATION_TRIGGER_V1 = 'request-public-situation'
export function ttrpgOpenPublicSituationObjectiveV1(basisHash: string, commandId: string) {
  return `共同局势原请求 ${p.hash(basisHash, new SfForwardedCopy2("/source_3f72e1da2c9192a794e5f5ed",'public basis hash'))} ${p.key(commandId, new SfForwardedCopy3("/source_91dd75a45246184aa36418f4",'public authorization command'))}`
}
export function readTtrpgOpenPublicSituationObjectiveV1(value: string) {
  const match = /^共同局势原请求 ([a-f0-9]{64}) ([A-Za-z0-9][A-Za-z0-9._:-]{0,199})$/.exec(value)
  return match ? { basisHash: match[1], authorizationCommandId: match[2] } : null
}

export function parseTtrpgOpenPublicSituationAuthorizationV1(value: unknown) {
  const r = p.record(value, ['schema', 'version', 'basis', 'basisHash', 'inputArtifactHash', 'admissionStateHash',
    'run', 'modelIdentity', 'budget', 'authorizationCommandId', 'reservationCommandId'], new SfForwardedCopy2("/source_134383ae6ea0cff9cb32992d",'public situation authorization'))
  const run = p.record(r.run, ['runId', 'contractHash', 'contractJson'], new SfForwardedCopy2("/source_49fcfaa356cfe8e7a5b79941",'original public situation Run'))
  const model = p.record(r.modelIdentity, ['provider', 'model'], new SfForwardedCopy2("/source_9354a403e1b4ae285b1c57ae",'public model identity'))
  const budget = p.record(r.budget, ['maximumInputTokens', 'maximumOutputTokens', 'maximumCostUsd'], new SfForwardedCopy2("/source_277fb963cf1831c5be3dfd6e",'public request budget'))
  if (typeof model.provider !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(model.provider)) p.fail(new SfForwardedCopy("/source_c5d3e157453b28938cb30e20",'public model provider: 无效身份'))
  if (typeof run.contractJson !== 'string' || !run.contractJson || run.contractJson.length > 1_000_000) p.fail(new SfForwardedCopy("/source_bc4ac11d30c597635589cd74",'public original contract: 字节为空或过长'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-public-situation-authorization', new SfForwardedCopy2("/source_cd6ad68bbbaf53767ab037ea",'public authorization schema')),
    version: p.literal(r.version, 1, new SfForwardedCopy2("/source_31b563ab0f56163de9044f2e",'public authorization version')), basis: parseTtrpgOpenPublicSituationRequestBasisV1(r.basis),
    basisHash: p.hash(r.basisHash, new SfForwardedCopy2("/source_3f72e1da2c9192a794e5f5ed",'public basis hash')), inputArtifactHash: p.hash(r.inputArtifactHash, new SfForwardedCopy2("/source_28d822448c9fc382687d179a",'public input artifact')),
    admissionStateHash: p.hash(r.admissionStateHash, new SfForwardedCopy2("/source_afa12f9ad7bf0ff85f650e95",'public admission state')),
    run: { runId: p.integer(run.runId, new SfForwardedCopy2("/source_c0042332f246647990ae7017",'original public Run id'), 1, Number.MAX_SAFE_INTEGER),
      contractHash: p.hash(run.contractHash, new SfForwardedCopy2("/source_c4342b9c1c6163f5867f3e55",'original public Run hash')), contractJson: run.contractJson },
    modelIdentity: { provider: model.provider, model: p.text(model.model, new SfForwardedCopy2("/source_b50f072b44db3d8d1ab91955",'public model'), 200) },
    budget: { maximumInputTokens: p.integer(budget.maximumInputTokens, new SfForwardedCopy2("/source_8bd75353be5b8caff515264b",'public input budget'), 1, Number.MAX_SAFE_INTEGER),
      maximumOutputTokens: p.integer(budget.maximumOutputTokens, new SfForwardedCopy2("/source_79667df7efa175ed5da30ed6",'public output budget'), 1, Number.MAX_SAFE_INTEGER),
      maximumCostUsd: p.number(budget.maximumCostUsd, new SfForwardedCopy2("/source_75e11255cd9d7dadd01e749b",'public cost limit'), 0, 1000) },
    authorizationCommandId: p.key(r.authorizationCommandId, new SfForwardedCopy3("/source_91dd75a45246184aa36418f4",'public authorization command')),
    reservationCommandId: p.key(r.reservationCommandId, new SfForwardedCopy3("/source_2004f0e72cc78240deb8499f",'public reservation command')) }
}
export type TtrpgOpenPublicSituationAuthorizationV1 = ReturnType<typeof parseTtrpgOpenPublicSituationAuthorizationV1>

/** Original physical ids are immutable provenance across backup remapping. Pure replay
 * checks them against the original contract; live commands separately require the current
 * actual scope, exact local Run, authority and original artifact/transaction evidence. */
export function assertTtrpgOpenPublicSituationOriginalScopeV1(grant: TtrpgOpenPublicSituationAuthorizationV1, sessionKey: string) {
  const contract = p.object(p.json(grant.run.contractJson), new SfForwardedCopy2("/source_f76f491a0c0888e1b3dc7f7b",'original public contract'))
  const scope = p.object(contract.scope, new SfForwardedCopy2("/source_fde297426b3fa34e1d7a09a0",'original public contract scope')), runtime = p.object(scope.runtime, new SfForwardedCopy2("/source_23f5e0b346ee2bfae739734d",'original public runtime scope'))
  const basis = grant.basis
  if (basis.sessionKey !== sessionKey || scope.projectId !== basis.scope.projectId || runtime.productRuntimeSessionId !== basis.scope.sessionId
    || runtime.baseSequence !== basis.readEvidence.sequence || runtime.stateHash !== basis.readEvidence.stateHash
    || runtime.releaseHash !== basis.runtimeSourceHash || runtime.visibilityHash !== basis.sourceVisibilityHash) p.fail(new SfForwardedCopy("/source_4e321ad4a0d66aecf6e4df0b",'共同局势原始作用域与原契约不一致'))
}

/** The exact original input artifact. Runtime identity/contract are bound after this body is hashed. */
export function ttrpgOpenPublicSituationAuthorizationInputV1(grant: Omit<TtrpgOpenPublicSituationAuthorizationV1, 'inputArtifactHash' | 'run' | 'schema' | 'version'>) {
  return { schema: 'storyforge.ttrpg-open-public-situation-authorization-input', version: 1,
    basis: grant.basis, basisHash: grant.basisHash, admissionStateHash: grant.admissionStateHash,
    modelIdentity: grant.modelIdentity, budget: grant.budget,
    authorizationCommandId: grant.authorizationCommandId, reservationCommandId: grant.reservationCommandId }
}
