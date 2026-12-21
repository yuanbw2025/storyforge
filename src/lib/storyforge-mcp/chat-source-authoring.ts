import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readAgentRunV1 } from '../agent/run/event-store'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { adoptChatRoleProfileCandidateV1, cancelChatRoleProfileRunV1, generateChatRoleProfileCandidateV1, readChatRoleProfileAdoptionV1,
  readChatRoleProfileRunV1, readLatestChatRoleProfileRunV1, recoverChatRoleProfileRunV1 } from '../character-interaction/role-profile-harness'
import { commitChatRoleProfileWriteV1, prepareChatRoleProfileWriteV1, removeChatRoleProfileV1 } from '../character-interaction/role-profile-store'
import { parseChatRoleProfileCandidateV1, parseChatRoleProfileSetV1 } from '../character-interaction/role-profile'
import { readChatSourceReviewContextV1, type ChatSourceReviewContextV1 } from '../character-interaction/source-review-context'
import { cancelChatSourceReviewRunV1, generateChatSourceReviewSuggestionsV1, readChatSourceReviewRunV1,
  readLatestChatSourceReviewRunV1, recoverChatSourceReviewRunV1 } from '../character-interaction/source-review-harness'
import { parseChatSourceUnitPermissionsV1, parseChatSourceUnitSetV1 } from '../character-interaction/source-unit-authorization'
import { readChatSourceUnitConfirmationContextV1 } from '../character-interaction/source-unit-confirmation-context'
import { adoptChatSourceUnitConfirmationV1, cancelChatSourceUnitConfirmationV1, readChatSourceUnitAdoptionV1,
  readChatSourceUnitConfirmationRunV1, readLatestChatSourceUnitConfirmationRunV1, recoverChatSourceUnitConfirmationV1,
  reviewChatSourceUnitConfirmationV1 } from '../character-interaction/source-unit-confirmation-harness'
import { removeChatSourceUnitBundleV1 } from '../character-interaction/source-unit-store'
import { readChatSourceUnitsContextV1, readChatSourceUnitsReviewContextV1 } from '../character-interaction/source-units-context'
import { cancelChatSourceUnitsReviewRunV1, cancelChatSourceUnitsRunV1, generateChatSourceUnitsV1, readChatSourceUnitsReviewRunV1,
  readChatSourceUnitsRunV1, readLatestChatSourceUnitsReviewRunV1, readLatestChatSourceUnitsRunV1, recoverChatSourceUnitsReviewRunV1,
  recoverChatSourceUnitsRunV1, reviewChatSourceUnitsV1 } from '../character-interaction/source-units-harness'
import { parseChatSourceUnitsCandidateV1 } from '../character-interaction/source-units'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorldSourcePurposeCasV1, prepareWorldSourcePurposeCasV1, worldSourcePurposeTransactionTablesV1 } from '../world-engine/source-purpose'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { prepareMcpChatDraftCommit, readMcpChatAuthoring, recoverMcpChatAuthoring } from './chat-authoring'
import { assertMcpActualModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Get = McpToolArguments['storyforge_chat_authoring_source_run_get']
type Task = Get['task']
type Start = McpToolArguments['storyforge_chat_authoring_source_run_start']
type Read = McpToolArguments['storyforge_chat_authoring_source_run_read']
type Control = McpToolArguments['storyforge_chat_authoring_source_run_control']
type ReadState = McpToolArguments['storyforge_chat_authoring_source_state_read']
type Edit = McpToolArguments['storyforge_chat_authoring_source_edit']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_e26027b5d00f22e79101f018', 'Read the current character chat draft and original source analysis again.'))
const invalidSource = () => new McpActionError('invalid_input', new ProjectCopyText('/source_a747138f0e3f3592373acc92', 'The exact text, perspective, citations or author permissions do not match this saved draft.'))
const terminal = new Set(['completed', 'failed', 'cancelled'])

const tasks = {
  'source-suggestions': {
    label: new ProjectCopyText('/source_43cd6761a0dbc0432607ea9d', '原文整理建议'), read: readChatSourceReviewRunV1, latest: readLatestChatSourceReviewRunV1,
    recover: recoverChatSourceReviewRunV1, cancel: cancelChatSourceReviewRunV1,
  },
  'role-profile': {
    label: new ProjectCopyText('/source_a8cd67c22e33f4f1ccb6f730', '人物整理'), read: readChatRoleProfileRunV1, latest: readLatestChatRoleProfileRunV1,
    recover: recoverChatRoleProfileRunV1, cancel: cancelChatRoleProfileRunV1,
  },
  'source-units': {
    label: new ProjectCopyText('/source_ee9e5c3bbbb0b59f30e19872', '事实拆分'), read: readChatSourceUnitsRunV1, latest: readLatestChatSourceUnitsRunV1,
    recover: recoverChatSourceUnitsRunV1, cancel: cancelChatSourceUnitsRunV1,
  },
  'source-units-review': {
    label: new ProjectCopyText('/source_a32bb6530a6902bc98125254', '事实独立复核'), read: readChatSourceUnitsReviewRunV1, latest: readLatestChatSourceUnitsReviewRunV1,
    recover: recoverChatSourceUnitsReviewRunV1, cancel: cancelChatSourceUnitsReviewRunV1,
  },
  'source-unit-confirmation': {
    label: new ProjectCopyText('/source_ee78c962347ff0fd5c9673fa', '事实与知情范围复核'), read: readChatSourceUnitConfirmationRunV1, latest: readLatestChatSourceUnitConfirmationRunV1,
    recover: recoverChatSourceUnitConfirmationV1, cancel: cancelChatSourceUnitConfirmationV1,
  },
} satisfies Record<Task, object>

function nativeTask(task: Task) { return task === 'source-suggestions' ? 'source-review' : task }

export function mcpChatSourceModelCategory(task: Task) { return `authoring.chat-${nativeTask(task)}` }

async function readRun(owner: Owner, task: Task, runId: number, expectedSequence?: number) {
  const scope = owner.scope
  const snapshot = await readAgentRunV1(scope, runId).catch(() => { throw mcpUnavailable() })
  const binding = snapshot.contract.executionBindings?.[0]
  const name = nativeTask(task)
  if (snapshot.run.productRuntimeSessionId != null || snapshot.run.productBuildId != null || binding?.stepId !== `chat:${name}`
    || binding.skillId !== `chat.${name}.v1`) throw mcpUnavailable()
  const { state: runState, lastSequence, terminalReceiptHash } = snapshot.projection
  if (expectedSequence !== undefined && expectedSequence !== lastSequence) throw changed()
  const view = await tasks[task].read(scope, runId)
  if (lastSequence !== (await readAgentRunV1(scope, runId)).projection.lastSequence) throw changed()
  const resultHash = view.result && await hashCanonicalValue(view.result)
  const candidateHash = snapshot.events.some(event => event.type === 'candidate.persisted' && event.payload.candidateHash === resultHash) ? resultHash : null
  const original = view.result?.artifact.originalText
  const summary = { task, runId, runState, lastSequence, status: view.status, candidateHash,
    responseHash: original === undefined ? null : await sha256Text(original),
    failureHash: view.failure ? await sha256Text(canonicalStringify(view.failure)) : null, receiptHash: terminalReceiptHash ?? null }
  return { snapshot, view, original, summary }
}

export async function getMcpChatSourceRun(owner: Owner, task: Task, runId?: number): Promise<McpResult> {
  const { summary: draft } = await readMcpChatAuthoring(owner)
  const selectedId = runId ?? (await tasks[task].latest(owner.scope))?.runId
  if (selectedId === undefined) return { state: 'available', result: { task, runId: null, expectedRevision: draft.expectedRevision } }
  const { summary } = await readRun(owner, task, selectedId)
  const result = { ...summary, expectedRevision: draft.expectedRevision }
  if (summary.runState === 'cancelled' || summary.runState === 'failed') return { state: summary.runState, result }
  if (summary.status === 'adopted') return { state: 'committed', result }
  if (summary.status === 'ready' && summary.candidateHash) return { state: 'candidate_ready', result }
  return { state: 'needs_verification', result }
}

async function prepareStart(owner: Owner, input: Start) {
  const { draft, summary } = await readMcpChatAuthoring(owner, input)
  const { action } = input
  const source = { ...action.source, draftRevision: draft.revision }
  const scope = owner.scope
  switch (action.task) {
    case 'source-suggestions':
    case 'role-profile': {
      const context = await readChatSourceReviewContextV1(scope, source)
      if (action.task === 'role-profile' && !context.fragments.some(fragment => fragment.resourceKey === context.perspective?.actorKey)) throw invalidSource()
      return { task: action.task, source, context, summary } as const
    }
    case 'source-units':
      return { task: action.task, source, context: await readChatSourceUnitsContextV1(scope, source), summary } as const
    case 'source-units-review': {
      const request = { source, candidate: parseChatSourceUnitsCandidateV1(action.candidate) }
      return { task: action.task, request, context: await readChatSourceUnitsReviewContextV1(scope, request), summary } as const
    }
    case 'source-unit-confirmation': {
      const candidate = parseChatSourceUnitsCandidateV1(action.candidate)
      const request = { source, candidate, permissions: parseChatSourceUnitPermissionsV1(action.permissions, candidate) }
      return { task: action.task, request, context: await readChatSourceUnitConfirmationContextV1(scope, request), summary } as const
    }
  }
}

function selectedText(context: ChatSourceReviewContextV1) {
  return { projectionHash: context.projectionHash, actorKey: context.perspective?.actorKey,
    fragments: context.fragments.map(({ fragmentKey, valueJson }) => ({ fragmentKey, original: JSON.parse(valueJson) })) }
}

export async function previewMcpChatSourceStart(owner: Owner, input: Start) {
  const prepared = await prepareStart(owner, input).catch(cause => { if (cause instanceof McpActionError) throw cause; throw invalidSource() })
  const latest = await tasks[prepared.task].latest(owner.scope)
  if (latest && !terminal.has((await readAgentRunV1(owner.scope, latest.runId)).projection.state)) throw changed()
  // The native fact editor keeps generation and its independent review in one working selection.
  const counterpart = prepared.task === 'source-units' ? 'source-units-review' : prepared.task === 'source-units-review' ? 'source-units' : null
  const other = counterpart && await tasks[counterpart].latest(owner.scope)
  if (other && (other.status === 'pending' || other.status === 'unknown')) throw changed()
  const { context, summary } = prepared
  const review = 'source' in context ? { ...selectedText(context.source), candidate: context.candidate,
    ...('permissions' in context && { permissions: context.permissions, prerequisites: context.prerequisites.map(({ fragmentKey, valueJson }) => ({ fragmentKey, original: JSON.parse(valueJson) })) }) }
    : selectedText(context)
  return { prepared, title: summary.title, label: tasks[prepared.task].label, review, contextHash: await hashCanonicalValue(context) }
}

export async function startMcpChatSourceRun(owner: Owner, auth: McpAuthorization, input: Start, contextHash: string,
  model: McpCapturedModel | undefined, onRun: (id: number) => Promise<void>) {
  const review = await previewMcpChatSourceStart(owner, input)
  if (review.contextHash !== contextHash) throw changed()
  const { prepared } = review
  const category = mcpChatSourceModelCategory(prepared.task)
  const config = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_4fec6824e78aea4940ca7097', 'Configure a usable character chat model in StoryForge.'))
  const options: Omit<Parameters<typeof generateChatSourceReviewSuggestionsV1>[0], 'request'> = {
    scope: owner.scope, config, signal: auth.signal,
    onBoundary: async (point, runId) => { if (point === 'prepared') await onRun(runId) },
    assertDispatch: async actual => {
      const current = await prepareStart(await readAuthorizedWorkspace(auth), input)
      if (await hashCanonicalValue(current.context) !== contextHash) throw changed()
      await assertMcpActualModel([model], actual, category)
      await assertWorkspaceCommitAuthority(auth)
    },
  }
  const run = await (async () => {
    switch (prepared.task) {
      case 'source-suggestions': return generateChatSourceReviewSuggestionsV1({ ...options, request: prepared.source })
      case 'role-profile': return generateChatRoleProfileCandidateV1({ ...options, request: prepared.source })
      case 'source-units': return generateChatSourceUnitsV1({ ...options, request: prepared.source })
      case 'source-units-review': return reviewChatSourceUnitsV1({ ...options, request: prepared.request })
      case 'source-unit-confirmation': return reviewChatSourceUnitConfirmationV1({ ...options, request: prepared.request })
    }
  })()
  return getMcpChatSourceRun(await readAuthorizedWorkspace(auth), prepared.task, run.runId)
}

export async function readMcpChatSourceOutput(owner: Owner, input: Read) {
  const { summary: draft } = await readMcpChatAuthoring(owner)
  const { summary, view, original } = await readRun(owner, input.task, input.runId, input.expectedLastSequence)
  const hash = input.output === 'response' ? summary.responseHash : input.output === 'failure' ? summary.failureHash : summary.candidateHash
  if (hash !== input.expectedHash) throw changed()
  let value: string
  if (input.output === 'response' && original !== undefined) value = original
  else if (input.output === 'failure' && view.failure) value = canonicalStringify(view.failure)
  else if (input.output === 'candidate' && view.result) {
    const { artifact, ...structured } = view.result
    const context = view.context
    const reviewed = context && 'candidate' in context ? { submittedCandidate: context.candidate,
      ...('permissions' in context && { submittedPermissions: context.permissions }) } : {}
    value = canonicalStringify({ task: input.task, runId: input.runId, candidateHash: hash, ...structured, ...reviewed,
      status: artifact.status, issues: artifact.issues, evidence: artifact.callEvidence })
  } else throw mcpUnavailable()
  return { title: draft.title, label: tasks[input.task].label, value, summary,
    mime: input.output === 'response' ? 'text/plain;charset=utf-8' : 'application/json',
    filename: `storyforge-chat-${input.task}-${input.runId}-${input.output}.${input.output === 'response' ? 'txt' : 'json'}` }
}

export async function previewMcpChatSourceControl(owner: Owner, input: Control) {
  const { summary: draft } = await readMcpChatAuthoring(owner)
  const run = await readRun(owner, input.task, input.runId, input.expectedLastSequence)
  const adopted = run.snapshot.events.some(event => event.type === 'adoption.committed')
  if (terminal.has(run.summary.runState) || (input.action === 'end' ? adopted
    : !adopted && (run.summary.status !== 'pending' || run.original === undefined && !run.view.failure))) throw changed()
  return { title: draft.title, label: tasks[input.task].label, review: run.summary }
}

function endReason(operationId: string) { return getProjectCopy().text('/source_9fb161cbb5643af537c3ce2b', { p0: operationId }) }

export async function controlMcpChatSourceRun(owner: Owner, auth: McpAuthorization, input: Control, operationId: string) {
  await previewMcpChatSourceControl(owner, input)
  const { expectedLastSequence } = input
  const task = tasks[input.task]
  if (input.action === 'recover') await task.recover(owner.scope, input.runId, { expectedLastSequence, assertCurrent: () => assertWorkspaceCommitAuthority(auth) })
  else await task.cancel(owner.scope, input.runId, { expectedLastSequence, reason: endReason(operationId),
    assertCommit: transaction => assertWorkspaceCommitAuthority(auth, transaction) })
  return getMcpChatSourceRun(await readAuthorizedWorkspace(auth), input.task, input.runId)
}

export async function recoverMcpChatSourceEnd(owner: Owner, task: Task, runId: number, operationId: string) {
  const run = await readRun(owner, task, runId)
  if (run.summary.runState === 'cancelled' && run.snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.reason === endReason(operationId))) {
    const { summary: draft } = await readMcpChatAuthoring(owner)
    return { state: 'cancelled' as const, result: { ...run.summary, expectedRevision: draft.expectedRevision } }
  }
}

export async function readMcpChatSourceState(owner: Owner, input: ReadState) {
  const { draft, summary } = await readMcpChatAuthoring(owner, input)
  const value = (input.kind === 'role-profiles' ? draft.roleProfilesJson : draft.sourceUnitsJson) ?? 'null'
  const parsed: unknown = JSON.parse(value)
  if (parsed !== null) {
    if (input.kind === 'role-profiles') parseChatRoleProfileSetV1(parsed)
    else parseChatSourceUnitSetV1(parsed)
  }
  return { title: summary.title, value, revision: draft.revision, hash: await sha256Text(value), kind: input.kind }
}

export function mcpChatSourceEditTask(action: Edit['action']) {
  if (action.kind === 'adopt-role-profile') return 'role-profile'
  if (action.kind === 'adopt-source-units') return 'source-unit-confirmation'
}

export async function previewMcpChatSourceEdit(owner: Owner, input: Edit) {
  const current = await readMcpChatAuthoring(owner, input)
  const { draft, summary } = current
  const { action } = input
  switch (action.kind) {
    case 'confirm-role-profile': {
      const candidate = parseChatRoleProfileCandidateV1(action.candidate)
      const prepared = await prepareChatRoleProfileWriteV1(owner.scope, { ...action.source, draftRevision: draft.revision }, candidate)
        .catch(() => { throw invalidSource() })
      return { current, kind: action.kind, title: summary.title, label: new ProjectCopyText('/source_a6bee28af0ec8ae734da0743', '确认手工人物整理'), review: { source: action.source, candidate }, prepared } as const
    }
    case 'remove-role-profile': {
      const profiles = draft.roleProfilesJson && parseChatRoleProfileSetV1(JSON.parse(draft.roleProfilesJson)).profiles
      const profile = profiles && profiles.find(item => item.actorKey === action.actorKey)
      if (!profile) throw mcpUnavailable()
      return { current, kind: action.kind, title: summary.title, label: new ProjectCopyText('/source_d5e45859b0548444973d4aee', '移除已保存的人物整理'), review: profile, actorKey: action.actorKey } as const
    }
    case 'remove-source-units': {
      const keys = canonicalStringify([...action.fragmentKeys].sort())
      const bundles = draft.sourceUnitsJson && parseChatSourceUnitSetV1(JSON.parse(draft.sourceUnitsJson)).bundles
      const bundle = bundles && bundles.find(item => canonicalStringify(item.candidate.fragments.map(row => row.fragmentKey).sort()) === keys)
      if (!bundle) throw mcpUnavailable()
      return { current, kind: action.kind, title: summary.title, label: new ProjectCopyText('/source_8fb8a49bbeb787cb792056cb', '移除已保存的事实整理'), review: bundle, fragmentKeys: action.fragmentKeys } as const
    }
    case 'adopt-role-profile':
    case 'adopt-source-units': {
      const task = mcpChatSourceEditTask(action)!
      const run = await readRun(owner, task, action.runId, action.expectedLastSequence)
      if (run.summary.status !== 'ready' || run.summary.runState !== 'awaiting_confirmation' || run.summary.candidateHash !== action.candidateHash) throw changed()
      if (action.kind === 'adopt-role-profile') {
        const view = await readChatRoleProfileRunV1(owner.scope, action.runId)
        const { context } = view
        if (!context?.perspective || !view.result?.candidate || view.candidateHash !== action.candidateHash) throw changed()
        const candidate = parseChatRoleProfileCandidateV1(action.candidate)
        await prepareChatRoleProfileWriteV1(owner.scope, { draftRevision: context.draftRevision, projectionHash: context.projectionHash,
          actorKey: context.perspective.actorKey, fragmentKeys: context.fragments.map(fragment => fragment.fragmentKey) }, candidate)
          .catch(() => { throw invalidSource() })
        return { current, kind: action.kind, title: summary.title, label: new ProjectCopyText('/source_6ea58a7b4d9bc47280ecb2cf', '确认原生人物整理候选'), action, candidate,
          review: { runId: action.runId, actorKey: context.perspective.actorKey, originalCandidate: view.result.candidate, candidate } } as const
      }
      const view = await readChatSourceUnitConfirmationRunV1(owner.scope, action.runId)
      if (!view.context || !view.result?.passed || view.candidateHash !== action.candidateHash) throw changed()
      const { candidate, permissions } = view.context
      return { current, kind: action.kind, title: summary.title, label: new ProjectCopyText('/source_1c97acfd4f9743975b0d3928', '确认保存事实和知情范围'), action, candidate, permissions,
        review: { runId: action.runId, candidate, permissions, independentReview: view.result.report } } as const
    }
  }
}

export async function recoverMcpChatSourceAdoption(owner: Owner, task: Task, runId: number, operationId: string) {
  await readRun(owner, task, runId)
  const proof = task === 'role-profile' ? await readChatRoleProfileAdoptionV1(owner.scope, runId)
    : task === 'source-unit-confirmation' ? await readChatSourceUnitAdoptionV1(owner.scope, runId) : undefined
  if (proof?.operationId !== operationId) return undefined
  const { operationId: _, ...result } = proof
  return { runId, task, ...result }
}

export async function editMcpChatSource(owner: Owner, auth: McpAuthorization, input: Edit, operationId: string) {
  const prepared = await previewMcpChatSourceEdit(owner, input)
  const { draft, summary } = prepared.current
  const { scope } = owner
  const removing = prepared.kind === 'remove-role-profile' || prepared.kind === 'remove-source-units'
  const world = removing || draft.worldReleaseId == null ? undefined : await prepareWorldSourcePurposeCasV1({
    worldReleaseId: draft.worldReleaseId, expectedProjectId: scope.projectId, expectedWorldId: scope.worldId,
    purpose: 'character-interaction', proof: draft.sourcePurpose,
  })
  if (prepared.kind === 'adopt-role-profile' || prepared.kind === 'adopt-source-units') {
    const { runId, expectedLastSequence, candidateHash } = prepared.action
    const authority = { operationId, expectedLastSequence, tables: world ? worldSourcePurposeTransactionTablesV1() : [],
      assertCommit: async (transaction: Transaction) => {
        if (world) await Dexie.waitFor(assertWorldSourcePurposeCasV1(world, transaction))
        await assertWorkspaceCommitAuthority(auth, transaction)
      } }
    if (prepared.kind === 'adopt-role-profile') await adoptChatRoleProfileCandidateV1({ scope, runId, expectedCandidateHash: candidateHash, candidate: prepared.candidate, authority })
    else await adoptChatSourceUnitConfirmationV1({ scope, runId, expectedCandidateHash: candidateHash,
      candidate: prepared.candidate, permissions: prepared.permissions, authority })
    const actual = await recoverMcpChatSourceAdoption(await readAuthorizedWorkspace(auth), mcpChatSourceEditTask(prepared.action)!, runId, operationId)
    if (!actual) throw new ProjectCopyError('/source_32ef7cb3eaafb32dc6e45726', 'The original source or role adoption receipt could not be verified.')
    return actual
  }
  const { authority, snapshotId } = await prepareMcpChatDraftCommit(owner, auth, summary, operationId, 1, world)
  switch (prepared.kind) {
    case 'confirm-role-profile': await commitChatRoleProfileWriteV1(prepared.prepared, authority); break
    case 'remove-role-profile': await removeChatRoleProfileV1(scope, draft.revision, prepared.actorKey, authority); break
    case 'remove-source-units': await removeChatSourceUnitBundleV1(scope, draft.revision, prepared.fragmentKeys, authority); break
  }
  const actual = await recoverMcpChatAuthoring(await readAuthorizedWorkspace(auth), operationId)
  if (!actual || actual.snapshotId !== snapshotId) throw new ProjectCopyError('/source_c903817c1d1af73ac7129e81', 'The original source or role edit receipt could not be verified.')
  return actual
}
