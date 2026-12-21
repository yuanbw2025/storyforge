import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** A confirmed opening retains its exact content and approval basis for replay. */
import type { TtrpgRuntimeContentV2 } from './content-version'
import type { TtrpgOpenNextStagePlanV1 } from './open-stage-opening-plan'
import { parseTtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenSituationFrozenContentV1 } from './open-situation-runtime'
import { TTRPG_OPEN_GATE_KEYS } from './open-gates'
import { hashProductProductionValueV2 as hash } from '../product-production/hash'
import * as p from './open-contract-parse'

export interface TtrpgOpenStageOpeningReceiptV1 {
  plan: TtrpgOpenNextStagePlanV1
  frozenContent: TtrpgRuntimeContentV2
}
export function parseTtrpgOpenStageOpeningReceiptV1(value: unknown): TtrpgOpenStageOpeningReceiptV1 {
  const receipt = p.record(value, ['plan', 'frozenContent'], new SfForwardedCopy2("/source_df53735c98952664a17d5f78",'stage opening receipt'))
  const r = p.record(receipt.plan, ['schema', 'version', 'commandId', 'sessionKey', 'viewerKey', 'authorizationRevision',
    'basisSequence', 'basisStateHash', 'runtimeSourceHash', 'frozenContentHash', 'previousClosureRef', 'plannedSourceRef',
    'atWorldTurn', 'openingKey', 'stageRevision', 'selected', 'humanChecks', 'gateBasisHash', 'stateWithoutOpeningReceiptHash', 'planHash'], new SfForwardedCopy2("/source_5e9a071295d44fe02f751cf4",'stage opening plan'))
  const sessionKey = p.key(r.sessionKey, new SfForwardedCopy3("/source_2dc0753269492ab9b9b0cbf1",'stage session')), openingKey = p.hash(r.openingKey, new SfForwardedCopy2("/source_1e346b1b39dfb2e64b43b6ec",'stage opening key'))
  const basisSequence = p.integer(r.basisSequence, new SfForwardedCopy2("/source_d36774488e69a00b0908aa8b",'stage basis sequence'), 0, Number.MAX_SAFE_INTEGER - 1)
  const plannedSourceRef = parseTtrpgOpenSourceRefV1(r.plannedSourceRef)
  if (plannedSourceRef.sessionKey !== sessionKey || plannedSourceRef.sequence !== basisSequence + 1
    || r.stageRevision !== `stage.opening.${openingKey}`) p.fail(new SfForwardedCopy("/source_7791e4093499600e0638c519",'新阶段必须绑定当前团局的唯一真实事件'))
  const selected = p.list(r.selected, new SfForwardedCopy4("/source_673a21d969face7bd21baa92",'selected opening situations'), value => {
    const s = p.record(value, ['templateKey', 'definitionHash', 'instanceKey', 'transition', 'origin'], new SfForwardedCopy2("/source_ad1a159a88bc105eb328103b",'selected opening'))
    const o = p.record(s.origin, ['kind', 'proofHash', 'sourceRef'], new SfForwardedCopy2("/source_50799b3f7675e0a80d5df4b6",'opening origin'))
    const kind = p.oneOf(o.kind, ['frozen-campaign', 'adopted-session'], new SfForwardedCopy2("/source_615b1fe2b300e68c34d480a9",'opening origin kind'))
    const sourceRef = o.sourceRef === null ? null : parseTtrpgOpenSourceRefV1(o.sourceRef)
    if ((kind === 'frozen-campaign') !== (sourceRef === null)) p.fail(new SfForwardedCopy("/source_a1e712146cbdc73201e81f7a",'开局素材必须保留准确发布或会话来源'))
    return { templateKey: p.key(s.templateKey, new SfForwardedCopy3("/source_72443c19b696a38cf0f7cbaa",'opening template')), definitionHash: p.hash(s.definitionHash, new SfForwardedCopy2("/source_52ff37f1344c7d5c28425f06",'opening definition')),
      instanceKey: p.key(s.instanceKey, new SfForwardedCopy3("/source_8ba0344c50bc4d02cf77c104",'opening instance')), transition: p.oneOf(s.transition, ['activated', 'continued', 'promoted'], new SfForwardedCopy2("/source_dc9bb5ae40c896e60014e96e",'opening transition')),
      origin: { kind, sourceRef, proofHash: p.hash(o.proofHash, new SfForwardedCopy2("/source_a6290973f78a8a90f0ec2c84",'opening proof')) } }
  }, 20, 1)
  if (new Set(selected.map(s => s.templateKey)).size !== selected.length || new Set(selected.map(s => s.instanceKey)).size !== selected.length) p.fail(new SfForwardedCopy("/source_e1199c6218e1bd12d3f436eb",'开局局势不能重复'))
  const humanChecks = p.list(r.humanChecks, new SfForwardedCopy4("/source_09bb915ffc7278b7702f4ebd",'opening human checks'), value => {
    const h = p.record(value, ['actorKey', 'viewerKey', 'evaluationHash', 'allApplicablePassed', 'checks'], new SfForwardedCopy2("/source_ace802ff0b001c8cac3982d9",'opening human check'))
    const checks = p.list(h.checks, new SfForwardedCopy4("/source_0c5eae11a6bc62f1b1318d83",'opening gate verdicts'), value => {
      const c = p.record(value, ['gateKey', 'applicable', 'passed'], new SfForwardedCopy2("/source_41dcb11f11fbda034ca3b7a7",'opening gate verdict'))
      const applicable = p.bool(c.applicable, new SfForwardedCopy2("/source_34e3ec7ab3906e1f8b4a5dfe",'gate applicability')), passed = c.passed === null ? null : p.bool(c.passed, new SfForwardedCopy2("/source_45338dca45b1a75b7b94aec3",'gate passed'))
      if (applicable ? passed !== true : passed !== null) p.fail(new SfForwardedCopy("/source_764dacb68aeca1598d9f25f1",'已确认新阶段不得保留失败或伪造的四门结果'))
      return { gateKey: p.oneOf(c.gateKey, TTRPG_OPEN_GATE_KEYS, new SfForwardedCopy2("/source_cafe3f188c2b3362b5713be9",'opening gate')), applicable, passed }
    }, TTRPG_OPEN_GATE_KEYS.length, TTRPG_OPEN_GATE_KEYS.length)
    if (checks.map(c => c.gateKey).join(',') !== TTRPG_OPEN_GATE_KEYS.join(',')
      || checks.some(c => ['exit-exists', 'hypothesis-formable'].includes(c.gateKey) && !c.applicable)) p.fail(new SfForwardedCopy("/source_e26256e8ddef088264115ce6",'新开局必须实际检查每位真人的 G1/G2'))
    return { actorKey: p.key(h.actorKey, new SfForwardedCopy3("/source_cbae530651d032c10a5d6b62",'opening actor')), viewerKey: p.key(h.viewerKey, new SfForwardedCopy3("/source_d30005f49a5ebdbc8047e217",'opening viewer')),
      evaluationHash: p.hash(h.evaluationHash, new SfForwardedCopy2("/source_95344fc9f9dc84da39009adf",'opening evaluation')), allApplicablePassed: p.literal(h.allApplicablePassed, true, new SfForwardedCopy2("/source_75f780d6b93931db25e0febc",'opening gates passed')), checks }
  }, 1000, 1)
  if (new Set(humanChecks.map(h => h.actorKey)).size !== humanChecks.length || new Set(humanChecks.map(h => h.viewerKey)).size !== humanChecks.length) p.fail(new SfForwardedCopy("/source_ce0e9ce96beb664add5201c6",'新阶段玩家检查重复'))
  return { frozenContent: parseTtrpgOpenSituationFrozenContentV1(receipt.frozenContent), plan: {
    schema: p.literal(r.schema, 'storyforge.ttrpg-open-next-stage-plan', new SfForwardedCopy2("/source_9018b8d218f4cb2376a0042e",'opening schema')), version: p.literal(r.version, 1, new SfForwardedCopy2("/source_066ed198a837e5dbac55c7d1",'opening version')),
    commandId: p.key(r.commandId, new SfForwardedCopy3("/source_bde2d9d65a2f183c009ffb99",'opening command')), sessionKey, viewerKey: p.key(r.viewerKey, new SfForwardedCopy3("/source_bc6733b303314bee8c595764",'opening approver')),
    authorizationRevision: p.integer(r.authorizationRevision, new SfForwardedCopy2("/source_cb58748458a11f005992c931",'opening authorization revision'), 1, Number.MAX_SAFE_INTEGER),
    basisSequence, basisStateHash: p.hash(r.basisStateHash, new SfForwardedCopy2("/source_af561a687b8c986a57d06680",'opening state hash')), runtimeSourceHash: p.hash(r.runtimeSourceHash, new SfForwardedCopy2("/source_973a4322db30966e6232f023",'opening runtime source')),
    frozenContentHash: p.hash(r.frozenContentHash, new SfForwardedCopy2("/source_273b0ebac4efb25278804eeb",'opening content hash')), previousClosureRef: parseTtrpgOpenSourceRefV1(r.previousClosureRef),
    plannedSourceRef, atWorldTurn: p.integer(r.atWorldTurn, new SfForwardedCopy2("/source_53139d73e5b1720f0dd22dc6",'opening world turn')), openingKey, stageRevision: `stage.opening.${openingKey}`,
    selected, humanChecks, gateBasisHash: p.hash(r.gateBasisHash, new SfForwardedCopy2("/source_3f4fd3ccbfde7f5d5f6fd097",'opening gate basis')),
    stateWithoutOpeningReceiptHash: p.hash(r.stateWithoutOpeningReceiptHash, new SfForwardedCopy2("/source_9e4ae62764d9809237356eef",'opening proposed state')), planHash: p.hash(r.planHash, new SfForwardedCopy2("/source_83f64512ae73137ab27f6690",'opening plan hash')),
  } }
}

export async function verifyTtrpgOpenStageOpeningReceiptsV1(receipts: readonly TtrpgOpenStageOpeningReceiptV1[]): Promise<void> {
  for (const value of receipts) {
    const { plan, frozenContent } = parseTtrpgOpenStageOpeningReceiptV1(value)
    const { planHash, ...body } = plan
    const expectedOpeningKey = await hash({ commandId: plan.commandId, sessionKey: plan.sessionKey, viewerKey: plan.viewerKey, authorizationRevision: plan.authorizationRevision,
      basisSequence: plan.basisSequence, basisStateHash: plan.basisStateHash, runtimeSourceHash: plan.runtimeSourceHash, frozenContentHash: plan.frozenContentHash,
      previousClosureRef: plan.previousClosureRef, templateKeys: plan.selected.map(s => s.templateKey) })
    if (expectedOpeningKey !== plan.openingKey || await hash(body) !== planHash || await hash(frozenContent) !== plan.frozenContentHash
      || plan.selected.some(s => s.origin.kind === 'frozen-campaign' && s.origin.proofHash !== plan.frozenContentHash)) p.fail(new SfForwardedCopy("/source_5e25cf4afbcaa500c174553d",'阶段开局回执或冻结来源 hash 不一致'))
    for (const selected of plan.selected.filter(s => s.origin.kind === 'frozen-campaign')) {
      const definition = frozenContent.campaign.situationTemplates.find(t => t.templateKey === selected.templateKey)
      if (!definition || await hash(definition) !== selected.definitionHash) p.fail(new SfForwardedCopy("/source_25249fdf99986a779a49855a",'阶段开局发布素材不匹配'))
    }
  }
}
