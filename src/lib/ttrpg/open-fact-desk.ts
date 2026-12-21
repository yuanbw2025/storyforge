import { ProjectCopyDiagnosticError as DeskError } from '../../i18n/project-copy-value'
import { joinProjectCopyMessages, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import { ttrpgFactAudienceCopy, ttrpgFactPredicateCopy, ttrpgFactReferenceCopy, ttrpgFactScalarCopy } from '../../i18n/ttrpg-fact-copy'
import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyText as NativeText, captureProjectCopyParameter, formatProjectCopyText as localText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Human-GM fact desk; all writes delegate to the existing formal fact/Oracle commands. */
import type { TtrpgOpenDeskAuthorityV1 } from './open-request-cancellation'
import type { FormalTtrpgCommandEnvelope } from './runtime-commands'
type CommitAuthority = FormalTtrpgCommandEnvelope['assertCurrentCommit']
import type { WorkspaceScope } from '../types'
import { db } from '../db/schema'
import { loadTtrpgOpenMemoryReadStateV1 } from './open-memory-read-state'
import { readTtrpgSessionParticipantsV2 } from './participants'
import { verifyTtrpgOpenOracleJournalV1, type TtrpgOpenOracleReceiptV1 } from './open-oracle-contract'
import { verifyTtrpgOpenOracleReviewHashesV1 } from './open-oracle-review'
import { verifyTtrpgOpenFactLedger,
  ttrpgOpenSessionFactsV1, hashTtrpgOpenOracleFactCandidateV1, parseTtrpgOpenOracleFactProposalV1, type TtrpgOpenOracleFactProposalV1 } from './open-fact-ledger'
import { isTtrpgOpenPassiveEpochV1, assertTtrpgOpenSituationWindowEventV1, parseTtrpgOpenSourceRefV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import { ttrpgOpenEntityIdentityCatalogV1 } from './open-entity-catalog'
import { startTtrpgOpenEpochV1, consultTtrpgOracleV1, closeTtrpgOpenEpochV1, previewTtrpgOpenHumanFactCommandV1,
  commitTtrpgOpenOracleFactV1, commitTtrpgOpenOracleRuntimeEntityFactV1, retireTtrpgOpenSessionFactV1 } from './runtime-commands'
import { hashProductProductionValueV2 as hash } from '../product-production/hash'
import { canonicalStringify as stable } from '../agent/run/hash'
import { parseTtrpgOpenFactDeskReviewV1,
  type TtrpgOpenFactDeskChangeV1, type TtrpgOpenFactDeskReviewV1 } from './open-fact-desk-contract'
import * as p from './open-contract-parse'

export interface TtrpgOpenFactDeskInputV1 extends TtrpgOpenDeskAuthorityV1 { scope: WorkspaceScope; sessionId: number; viewerKey: string }
type Loaded = Awaited<ReturnType<typeof loadTtrpgOpenMemoryReadStateV1>>
const submission = (value: string) => { if (!/^[A-Za-z0-9._-]{1,96}$/.test(value)) p.fail(new SfForwardedCopy("/source_83010ef8a82e19a8e63679d1",'事实操作标识无效')); return value }
export async function loadTtrpgOpenFactDeskOwnerV1(input: TtrpgOpenFactDeskInputV1) {
  const loaded = await loadTtrpgOpenMemoryReadStateV1({ ...input, reader: { kind: 'human', viewerKey: input.viewerKey } })
  if (!loaded.humanHost || loaded.seat?.role !== 'gm' || loaded.seat.controller === 'ai') return null
  const { runtime, content, source } = loaded, run = runtime.openRun!
  await verifyTtrpgOpenOracleJournalV1({ receipts: run.oracleReceipts ?? [], rulePack: content.rulePack.content, sessionKey: runtime.sessionKey,
    seed: loaded.session.seed, ancestors: runtime.branchLineage?.ancestors ?? [] })
  await verifyTtrpgOpenFactLedger({ ledger: run.factLedger, content, runtimeSourceHash: source.runtimeSourceHash,
    oracleReceipts: run.oracleReceipts ?? [], entityOperations: run.entityOperations, storyFacts: runtime.product.effectLedger.storyFacts })
  await verifyTtrpgOpenOracleReviewHashesV1(run.oracleReviews ?? [])
  await loaded.assertCurrent()
  return loaded
}
async function human(input: TtrpgOpenFactDeskInputV1) { return await loadTtrpgOpenFactDeskOwnerV1(input) ?? p.fail(new SfForwardedCopy("/source_c8388a2d75ca995918b8bb52",'事实确认面板仅允许当前本人真人 GM；兼任主持不取得私域资料')) }
function envelope(loaded: Loaded, commandId: string) { return { sessionId: loaded.session.id!, commandId, baseSequence: loaded.state.lastSequence, baseStateHash: loaded.stateHash } }
type DisplayText = string | ProjectCopyFragment
type DisplayRow = { label: DisplayText; value: DisplayText }
const reviewText = new WeakMap<TtrpgOpenFactDeskReviewV1, DisplayRow[]>()

function display(text: DisplayText, locale?: LangCode) {
  return typeof text !== 'string' && locale ? text.formatNative(locale) : String(text)
}

// The hash, exact change and original review rows are checked on confirmation.
// Never derive display text by matching a name, quotation or user-supplied value.
export function factReviewRows(review: TtrpgOpenFactDeskReviewV1, locale: LangCode) {
  const messages = reviewText.get(review)
  if (!messages || messages.length !== review.rows.length
    || messages.some((m, i) => String(m.label) !== review.rows[i].label || String(m.value) !== review.rows[i].value)) return review.rows
  return messages.map(m => ({ label: display(m.label, locale), value: display(m.value, locale) }))
}

function name(loaded: Loaded, ref: string) { return loaded.state.entities[ref]?.name ?? ref }
function sourceLabel(loaded: Loaded, key: string) {
  const current = loaded.runtime.openRun!.factLedger?.entries.find(row => row.fact.factKey === key)
  if (current) return current.fact.detail
  const original = loaded.content.campaign.frozenWorldPredicateIndex.entries.find(row => row.factKey === key)
  return original ? ttrpgFactReferenceCopy(name(loaded, original.subjectRef), original.predicateKey, original.canonicalValue) : key
}
function oracleLabel(loaded: Loaded, oracle: TtrpgOpenOracleReceiptV1) {
  const result = oracle.resolution.outcome.rawResult, table = loaded.content.rulePack.content.oracles.find(row => row.oracleKey === oracle.resolution.outcome.oracleKey)!
  return typeof result === 'string' ? ({ yes: new NativeText('/source_d808f124af1f005a2bb4b9a8', '是'), 'yes-but': new NativeText('/source_c1f1b5a674a95786ef9e8d58', '是，但是…'), 'no-but': new NativeText('/source_f88864339e4e271e6901d036', '否，但是…'), no: new NativeText('/source_9186c19174b82230df4ed7c8', '否') }[result]) : table.entries?.find(row => row.entryKey === result.entryKey)?.text ?? new NativeText('/source_70a634df855860f067c19863', '原结果已保存')
}
function available(loaded: Loaded, input: TtrpgOpenFactDeskInputV1) {
  const run = loaded.runtime.openRun!, epoch = run.coordination.epochs.find(row => row.epochKey === run.coordination.activeEpochKey)
  const active = run.stage.status === 'open' && loaded.runtime.product.safety.status === 'active'
  const idle = !run.operations.some(row => ['awaiting-approval', 'executing'].includes(row.status)) && !run.entityOperations?.some(row => !row.resolution)
    && !run.coordination.calls.some(row => row.authorizationEpochKey === epoch?.epochKey && ['prepared', 'dispatched', 'unknown'].includes(row.status))
    && !loaded.runtime.branchLineage?.recoveryTasks.some(row => !['completed', 'withdrawn'].includes(row.status))
  const own = Boolean(epoch && epoch.status === 'active' && epoch.viewerKey === input.viewerKey && !isTtrpgOpenPassiveEpochV1(epoch))
  const canPrepare = active && idle && own
  return { epoch, canPrepare, canStart: active && idle && !epoch,
    canConsult: canPrepare && run.consultedThisWorldTurn < 2,
    canClose: canPrepare && !epoch!.reservedCalls && !run.coordination.calls.some(row => row.authorizationEpochKey === epoch!.epochKey),
    unavailable: !active ? new NativeText('/source_3b1d4206539eb3317d1d9f7c', '请先恢复冒险并进入进行中的阶段。') : !idle ? new NativeText('/source_a8fd4ec1337f2c6856a715ce', '请先处理当前实体、行动、原请求或继承恢复。')
      : !own ? new NativeText('/source_1f21344b1b5ae03829de2ecb', '请先明确开始本人的普通咨询；局势或复盘窗口不能确认事实。') : '' }
}
export async function readTtrpgOpenFactDeskV1(input: TtrpgOpenFactDeskInputV1, locale?: LangCode) {
  const loaded = await loadTtrpgOpenFactDeskOwnerV1(input)
  if (!loaded) return null
  const { runtime, content } = loaded, run = runtime.openRun!, flags = available(loaded, input)
  const entriesByKey = new Map(run.factLedger?.entries.map(row => [row.fact.factKey, row])), oraclesByRef = new Map(run.oracleReceipts?.map(row => [stable(row.sourceRef), row]))
  const facts = ttrpgOpenSessionFactsV1(run.factLedger).map(fact => {
    const entry = entriesByKey.get(fact.factKey)!, oracle = oraclesByRef.get(stable(entry.oracleSourceRef))!
    return { fact, subjectName: name(loaded, fact.subjectRef), objectName: fact.objectRef ? name(loaded, fact.objectRef) : null,
      origin: entry.modelCandidate ? 'model' as const : 'human' as const, sourceRef: entry.sourceRef, oracleSourceRef: entry.oracleSourceRef,
      question: oracle.resolution.outcome.question, retirementReason: run.factLedger!.retirements.find(row => row.factKey === fact.factKey)?.reason ?? null }
  })
  await loaded.assertCurrent()
  return { sequence: loaded.state.lastSequence, canPrepare: flags.canPrepare, canStart: flags.canStart, canConsult: flags.canConsult,
    canClose: flags.canClose, unavailable: display(flags.unavailable, locale), epochKey: flags.epoch?.epochKey ?? null,
    entities: ttrpgOpenEntityIdentityCatalogV1(content, run.entityOperations ?? []).map(row => ({ key: row.entityKey, name: name(loaded, row.entityKey),
      kind: row.kind, dynamic: row.dynamic, audience: row.audience, recipientActorKeys: row.recipientActorKeys })),
    predicates: content.rulePack.content.factPolicy.filter(row => row.authority.session === 'semantic-fact').map(row => ({ ...row, label: display(ttrpgFactPredicateCopy(row.predicateKey), locale) })),
    recipients: runtime.authorization!.selectedActorKeys.map(key => ({ key, name: name(loaded, key) })), facts,
    sources: [...content.campaign.frozenWorldPredicateIndex.entries.map(row => ({ key: row.factKey, label: display(ttrpgFactReferenceCopy(name(loaded, row.subjectRef), row.predicateKey, row.canonicalValue), locale) })),
      ...facts.filter(row => !row.fact.retired).map(row => ({ key: row.fact.factKey, label: row.fact.detail }))],
    oracles: [...(run.oracleReceipts ?? [])].reverse().map(row => ({ sourceRef: row.sourceRef, question: row.resolution.outcome.question,
      result: display(oracleLabel(loaded, row), locale), audience: row.audience, worldTurn: row.worldTurn })),
    tables: content.rulePack.content.oracles.map(row => ({ key: row.oracleKey, title: row.title, tiers: row.likelihood?.tiers.map(tier => ({ key: tier.tierKey, label: tier.label })) ?? [] })) }
}
async function prepare(loaded: Loaded, input: TtrpgOpenFactDeskInputV1, commandId: string, change: TtrpgOpenFactDeskChangeV1): Promise<TtrpgOpenFactDeskReviewV1> {
  const flags = available(loaded, input)
  if (!flags.canPrepare) throw new DeskError(flags.unavailable)
  const original = envelope(loaded, commandId)
  assertTtrpgOpenSituationWindowEventV1(loaded.runtime, change.kind === 'assert' ? 'ttrpg.fact.asserted' : 'ttrpg.fact.retired')
  await previewTtrpgOpenHumanFactCommandV1({ state: loaded.state, session: loaded.session, sequence: loaded.state.lastSequence + 1,
    ttrpgContent: loaded.content, participants: await readTtrpgSessionParticipantsV2(input.sessionId) }, { viewerKey: input.viewerKey,
    action: change.kind === 'retire' ? change : { ...change, baseStateHash: original.baseStateHash, referencePolicy: change.referencePolicy === 'release-only-v1' ? undefined : change.referencePolicy } })
  const rows: TtrpgOpenFactDeskReviewV1['rows'] = []
  const messages: DisplayRow[] = []
  const add = (label: DisplayText, value: DisplayText) => {
    messages.push({ label, value })
    rows.push({ label: String(label), value: String(value) })
  }
  if (change.kind === 'assert') {
    const fact = change.proposal, oracle = loaded.runtime.openRun!.oracleReceipts!.find(row => stable(row.sourceRef) === stable(change.oracleSourceRef))!
    add(new NativeText('/source_3ca7f17512ba29d232b7b85a', '本次操作'), fact.supersedes ? new NativeText('/source_d30636f038b89d2a8f6b18d1', '以新记录替代旧事实，保留原历史') : new NativeText('/source_f38f70f2795e3736dd3eaace', '确认一条新的本局语义事实'))
    add(new NativeText('/source_5b5aec924ee26fbfaae131aa', '咨询依据'), ((p0, p1) => new NativeText('/source_2b1d6137f9a2debda5d1401e', `${p0}；原结果：${p1}`, { p0, p1 }))(captureProjectCopyParameter(oracle.resolution.outcome.question), captureProjectCopyParameter(oracleLabel(loaded, oracle))))
    add(new NativeText('/source_1807afeb6f8ae44d04587aca', '主体与含义'), joinProjectCopyMessages([name(loaded, fact.subjectRef), ttrpgFactPredicateCopy(fact.predicateKey), ...(fact.objectRef ? [name(loaded, fact.objectRef)] : [])], ' · '))
    add(new NativeText('/source_5b6b29815d69b92ff05b4642', '准确取值'), loaded.content.rulePack.content.factPolicy.find(row => row.predicateKey === fact.predicateKey)?.valueType === 'entity-ref' ? name(loaded, String(fact.canonicalValue)) : ttrpgFactScalarCopy(fact.canonicalValue)); add(new NativeText('/source_d0fc9285355ae11452041f01', '事实全文'), fact.detail)
    add(new NativeText('/source_bdef2fb796f2e8cc7663f120', '来源'), joinProjectCopyMessages(fact.sourceFactRefs.map(key => sourceLabel(loaded, key)), '；') || new NativeText('/source_a20a7221bfef90bb5bec5d6a', '仅原咨询依据'))
    add(new NativeText('/source_89c28df7140f8ea3c209d999', '受众'), ttrpgFactAudienceCopy(fact.audience)); add(new NativeText('/source_9b41b72c4e0161d0cf8982d0', '实际接收者'), fact.knownByActorKeys.map(key => name(loaded, key)).join('、') || (fact.audience === 'public' ? new NativeText('/source_7a73baf0ce9abe54e3b5011d', '公开') : new NativeText('/source_9ab8b5dd3c9df866756d2b86', '仅主持')))
    add(new NativeText('/source_2f8b003c7961d7064fe0c415', '对象引用'), change.referencePolicy === 'release-only-v1' ? new NativeText('/source_2f6ec60cbe2eea356d8de75d', '仅原冻结对象') : new NativeText('/source_7e7e8cfb5a12e3d52d6a4e5c', '包含已实际创建的本局对象；保留原创建和接收者证据'))
    if (fact.supersedes) add(new NativeText('/source_7df71a13d01d9c5743cd33a7', '替代理由'), fact.supersedeReason!)
  } else {
    const fact = ttrpgOpenSessionFactsV1(loaded.runtime.openRun!.factLedger).find(row => row.factKey === change.factKey)!
    add(new NativeText('/source_3ca7f17512ba29d232b7b85a', '本次操作'), new NativeText('/source_f578f24dec0efc4aa33f9585', '退休本条事实，保留原记录和依据')); add(new NativeText('/source_9408f8f18e348360f8741ddc', '原事实全文'), fact.detail); add(new NativeText('/source_b03fb4cc51ba870f9115dbd7', '退休理由'), change.reason)
    add(new NativeText('/source_0a701d1635032bc4f714f71e', '原受众'), ttrpgFactAudienceCopy(fact.audience)); add(new NativeText('/source_19ceb94270ab8f6763239485', '原接收者'), fact.knownBy.map(key => name(loaded, key)).join('、') || new NativeText('/source_80ec3baef8859631a82daaf7', '按原公开或主持范围'))
  }
  // Only the canonical original validator above determines validity; no domain payload is exposed by this desk.
  const body = { schema: 'storyforge.ttrpg-open-human-fact-review' as const, version: 1 as const, scope: { ...input.scope }, sessionId: input.sessionId,
    sessionKey: loaded.runtime.sessionKey, viewerKey: input.viewerKey, runtimeSourceHash: loaded.source.runtimeSourceHash,
    envelope: { commandId: original.commandId, baseSequence: original.baseSequence, baseStateHash: original.baseStateHash }, change, rows }
  await loaded.assertCurrent()
  const verified = parseTtrpgOpenFactDeskReviewV1({ ...body, reviewHash: await hash(body) })
  reviewText.set(verified, messages)
  return verified
}
export async function prepareTtrpgOpenFactDeskAssertionV1(input: TtrpgOpenFactDeskInputV1 & { submissionKey: string; proposal: TtrpgOpenOracleFactProposalV1;
  oracleSourceRef: TtrpgOpenSourceRefV1; includeRuntimeEntities: boolean }) {
  const loaded = await human(input), proposal = parseTtrpgOpenOracleFactProposalV1(input.proposal), oracleSourceRef = parseTtrpgOpenSourceRefV1(input.oracleSourceRef)
  if (typeof input.includeRuntimeEntities !== 'boolean') p.fail(new SfForwardedCopy("/source_1375c16b9b99de9fa91f312c",'请明确选择本次对象引用范围'))
  const candidateHash = await hashTtrpgOpenOracleFactCandidateV1({ proposal, oracleSourceRef, runtimeSourceHash: loaded.source.runtimeSourceHash,
    viewerKey: input.viewerKey, baseStateHash: loaded.stateHash })
  const needsRuntimeReferences = [proposal.subjectRef, proposal.objectRef].some(ref => ref !== null
    && !loaded.content.campaign.entityBindings.some(binding => binding.bindingKey === ref))
  return prepare(loaded, input, 'fact.desk.assert.' + submission(input.submissionKey), { kind: 'assert', proposal, oracleSourceRef, candidateHash,
    referencePolicy: input.includeRuntimeEntities && needsRuntimeReferences ? 'committed-runtime-entities-v1' : 'release-only-v1' })
}
export async function prepareTtrpgOpenFactDeskRetirementV1(input: TtrpgOpenFactDeskInputV1 & { submissionKey: string; factKey: string; reason: string }) {
  return prepare(await human(input), input, 'fact.desk.retire.' + submission(input.submissionKey), { kind: 'retire', factKey: p.key(input.factKey, new SfForwardedCopy3("/source_ab622ced5f1443d9696d2376",'retired fact')), reason: p.text(input.reason, new SfForwardedCopy2("/source_c9c24894bd3b242489217a8a",'retirement reason'), 1000) })
}
export async function confirmTtrpgOpenFactDeskV1(input: TtrpgOpenFactDeskInputV1 & { review: TtrpgOpenFactDeskReviewV1; decision: 'confirm-this-exact-fact-change' }, assertCurrentCommit?: CommitAuthority) {
  if (input.decision !== 'confirm-this-exact-fact-change') p.fail(new SfForwardedCopy("/source_6f06fef44fa6afeab839a4d0",'请先完整审阅并明确确认本版本事实变更'))
  const loaded = await human(input), review = parseTtrpgOpenFactDeskReviewV1(input.review), { reviewHash, ...body } = review
  if (stable(review.scope) !== stable(input.scope) || review.sessionId !== input.sessionId || review.viewerKey !== input.viewerKey
    || review.sessionKey !== loaded.runtime.sessionKey || review.runtimeSourceHash !== loaded.source.runtimeSourceHash || reviewHash !== await hash(body)) p.fail(new SfForwardedCopy("/source_f9ded49b0847112fb80248da",'本次事实审阅不属于准确本人、作用域、来源或原版本'))
  const prior = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId, review.envelope.commandId]).first()
  if (!prior) {
    if (review.envelope.baseSequence !== loaded.state.lastSequence || review.envelope.baseStateHash !== loaded.stateHash) p.fail(new SfForwardedCopy("/source_c97078c061482969337f0b2c",'事实审阅基线已变化，请重新准备并审阅'))
    if (stable(await prepare(loaded, input, review.envelope.commandId, review.change)) !== stable(review)) p.fail(new SfForwardedCopy("/source_8475139599f385edae050069",'事实显示内容不是当前准确原版本'))
  }
  const command = { assertCurrentCommit, ...review.envelope, sessionId: input.sessionId, viewerKey: input.viewerKey }, change = review.change
  const event = change.kind === 'retire' ? await retireTtrpgOpenSessionFactV1({ ...command, factKey: change.factKey, reason: change.reason })
    : change.referencePolicy === 'release-only-v1' ? await commitTtrpgOpenOracleFactV1({ ...command, ...change })
      : await commitTtrpgOpenOracleRuntimeEntityFactV1({ ...command, ...change, referencePolicy: change.referencePolicy })
  return { sequence: event.sequence }
}
export async function startTtrpgOpenFactDeskConsultationV1(input: TtrpgOpenFactDeskInputV1 & { submissionKey: string; decision: 'start-this-fact-consultation' }, assertCurrentCommit?: CommitAuthority, locale?: LangCode) {
  const loaded = await human(input)
  if (input.decision !== 'start-this-fact-consultation' || !available(loaded, input).canStart) p.fail(new SfForwardedCopy("/source_5983660cd0d8c66b2fd631ca",'请在空闲且未暂停时明确开始本次事实咨询'))
  const event = await startTtrpgOpenEpochV1({ assertCurrentCommit, ...envelope(loaded, 'fact.desk.start.' + submission(input.submissionKey)), viewerKey: input.viewerKey,
    triggerKind: 'continue-host', rawInput: localText(locale, '/source_2d8256652935d4fcc41a966e', '真人 GM 明确开始本次 Oracle 咨询与事实审阅') })
  return { sequence: event.sequence }
}
export async function consultTtrpgOpenFactDeskV1(input: TtrpgOpenFactDeskInputV1 & { submissionKey: string; oracleKey: string; question: string; likelihoodTierKey: string | null; decision: 'consult-this-once' }, assertCurrentCommit?: CommitAuthority) {
  const loaded = await human(input)
  if (input.decision !== 'consult-this-once' || !available(loaded, input).canConsult) p.fail(new SfForwardedCopy("/source_59b945573d8ca0ce0fd2e55d",'当前不能进行新的事实咨询，请保留原结果'))
  const event = await consultTtrpgOracleV1({ assertCurrentCommit, ...envelope(loaded, 'fact.desk.oracle.' + submission(input.submissionKey)), viewerKey: input.viewerKey,
    oracleKey: input.oracleKey, question: input.question, likelihoodTierKey: input.likelihoodTierKey, askedBy: 'gm' })
  return { sequence: event.sequence }
}
export async function closeTtrpgOpenFactDeskV1(input: TtrpgOpenFactDeskInputV1 & { submissionKey: string; decision: 'close-this-fact-consultation' }, assertCurrentCommit?: CommitAuthority, locale?: LangCode) {
  const loaded = await human(input), flags = available(loaded, input)
  if (input.decision !== 'close-this-fact-consultation' || !flags.canClose) p.fail(new SfForwardedCopy("/source_489ee750c2b029c97bbdee83",'请先处理原行动或模型请求，并在原请求面板完成收尾'))
  const event = await closeTtrpgOpenEpochV1({ assertCurrentCommit, ...envelope(loaded, 'fact.desk.close.' + submission(input.submissionKey)), viewerKey: input.viewerKey,
    epochKey: flags.epoch!.epochKey, reason: localText(locale, '/source_5f74d5520ac20ff398c6ddcd', '真人 GM 明确结束本次事实咨询与审阅，保留已确认记录') })
  return { sequence: event.sequence }
}
