import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { confirmTextOpenWorldCreatorBriefV1, parseTextOpenWorldCreatorBriefDraftV1, readTextOpenWorldCreatorBriefAuthorOperationV1,
  readTextOpenWorldCreatorBriefSessionV1, readTextOpenWorldCreatorOriginalBriefV1, recoverLatestTextOpenWorldCreatorBriefSessionV1,
  saveTextOpenWorldCreatorBriefDraftV1, startTextOpenWorldCreatorBriefSessionV1, TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1,
  type TextOpenWorldCreatorBriefAcknowledgementsV1 } from '../open-world/creator-brief'
import { assertTextOpenWorldCreatorBriefLifecycleV1 } from '../open-world/creator-brief-lifecycle'
import { inspectTextOpenWorldCreatorWorldSourceV1, listTextOpenWorldCreatorProtagonistChoicesV1, listTextOpenWorldCreatorWorldSourcesV1 } from '../open-world/creator-source'
import { isTextOpenWorldCreatorEndingCountV1, TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_ERROR_V1 } from '../open-world/creator-ending-count'
import type { TextOpenWorldCreatorBriefDraftV1, TextOpenWorldCreatorSourceSelectionV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type World = McpToolArguments['storyforge_open_world_creator_source_inspect']
type Draft = McpToolArguments['storyforge_open_world_creator_draft_read']
type Save = McpToolArguments['storyforge_open_world_creator_draft_save']

function assertCreatorWorkspace(owner: Owner) {
  if (owner.project.workspacePurpose !== 'world-engine' || !evaluateCurrentProductEntryV1('upper.text-open-world').enterable) throw mcpUnavailable()
}

export async function listMcpOpenWorldCreatorSources(owner: Owner) {
  assertCreatorWorkspace(owner)
  return { sources: await listTextOpenWorldCreatorWorldSourcesV1(owner.scope) }
}

export async function getMcpOpenWorldCreatorSource(owner: Owner, input: World) {
  const { sources } = await listMcpOpenWorldCreatorSources(owner)
  const source = sources.find(entry => entry.worldReference.localReleaseRecordId === input.worldReleaseId)
  if (!source) throw mcpUnavailable()
  if (source.worldReference.releaseHash !== input.releaseHash) throw new McpActionError('conflict', new ProjectCopyText('/source_c2d0735eb0d790d3775ea0b5', 'Choose the exact immutable WorldRelease for the Creator.'))
  return source
}

async function readCreatorSource(owner: Owner, input: World) {
  const source = await getMcpOpenWorldCreatorSource(owner, input)
  if (!source.purposeAllowed || !source.sourcePurpose) throw mcpUnavailable()
  if (source.readiness === 'blocked') throw new McpActionError('conflict', new ProjectCopyText('/source_278f658c262d6e2177b8fc77', 'Resolve the blocking gaps in the native Creator source before starting.'))
  const preview = await inspectTextOpenWorldCreatorWorldSourceV1({ scope: owner.scope, localReleaseRecordId: input.worldReleaseId,
    expectedReleaseHash: input.releaseHash, sourcePurpose: source.sourcePurpose })
  const selection: TextOpenWorldCreatorSourceSelectionV1 = { sourceKind: 'world-release', sourceScope: owner.scope,
    localReleaseRecordId: input.worldReleaseId, expectedReleaseHash: input.releaseHash, preview }
  return { source, selection }
}

export async function previewMcpOpenWorldCreatorStart(owner: Owner, input: World) {
  const { source } = await readCreatorSource(owner, input)
  return { label: source.label, worldName: source.worldName, releaseHash: input.releaseHash, license: source.sourceLicense,
    warnings: [...(source.sourceWarnings ?? []), ...source.gaps.map(gap => gap.title)] }
}

export async function recoverMcpOpenWorldCreatorEdit(owner: Owner, operationId: string) {
  assertCreatorWorkspace(owner)
  return readTextOpenWorldCreatorBriefAuthorOperationV1(owner.scope, operationId)
}

export async function startMcpOpenWorldCreator(owner: Owner, auth: McpAuthorization, input: World, operationId: string) {
  const { selection } = await readCreatorSource(owner, input)
  const session = await startTextOpenWorldCreatorBriefSessionV1({ selection, sessionKey: 'primary' },
    { operationId, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  const authorized = await readAuthorizedWorkspace(auth)
  const original = await recoverMcpOpenWorldCreatorEdit(authorized, operationId)
  if (original && original.kind === 'opened' && original.conversationId === session.conversation.id) return { state: 'committed' as const, result: original }
  return { state: 'completed' as const, result: (await readMcpOpenWorldCreator(authorized, session.conversation.id)).summary }
}

export async function readMcpOpenWorldCreator(owner: Owner, conversationId: number) {
  assertCreatorWorkspace(owner)
  const session = await readTextOpenWorldCreatorBriefSessionV1(owner.scope, conversationId)
  if (!session) throw mcpUnavailable()
  const { production, sourceSummary, sourceBindingHash, sourceIssue, draft, lastEventSequence } = session
  return { session, summary: { conversationId, productionId: production.id, productionStatus: production.status, title: draft.gameTitle,
    sourceSummary, sourceBindingHash, sourceIssue, draftHash: await hashCanonicalValue(draft), sequence: lastEventSequence,
    confirmedBriefRevision: production.currentBriefRevision ?? null, confirmedBriefHash: session.confirmedBrief?.briefHash ?? null,
    candidateRunId: session.candidateRunId } }
}

export async function readLatestMcpOpenWorldCreator(owner: Owner) {
  assertCreatorWorkspace(owner)
  const current = await recoverLatestTextOpenWorldCreatorBriefSessionV1([owner.scope])
  return { session: current ? (await readMcpOpenWorldCreator(owner, current.conversation.id)).summary : null }
}

export async function listMcpOpenWorldCreatorProtagonists(owner: Owner, conversationId: number) {
  const { session } = await readMcpOpenWorldCreator(owner, conversationId)
  if (session.selection?.sourceKind !== 'world-release' || session.sourceIssue) throw mcpUnavailable()
  return { sourceBindingHash: session.sourceBindingHash, options: await listTextOpenWorldCreatorProtagonistChoicesV1(session.selection) }
}

export async function readMcpOpenWorldCreatorDraft(owner: Owner, input: Omit<Draft, 'requestKey'>) {
  const current = await readMcpOpenWorldCreator(owner, input.conversationId)
  if (current.summary.draftHash !== input.draftHash || current.summary.sequence !== input.sequence) throw new McpActionError('conflict', new ProjectCopyText('/source_d0e962fbff69db07cc049350', 'Refresh the native Creator draft before selecting it.'))
  return current
}

export async function previewMcpOpenWorldCreatorDraftEdit(owner: Owner, input: Save) {
  const current = await readMcpOpenWorldCreatorDraft(owner, input)
  if (current.session.sourceIssue || current.session.selection?.sourceKind !== 'world-release') throw mcpUnavailable()
  let draft: TextOpenWorldCreatorBriefDraftV1
  try { draft = parseTextOpenWorldCreatorBriefDraftV1(input.draft) }
  catch (error) { throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_2d9702c98527aab2977d14a2', 'Use the native Creator draft schema.')) }
  if (!isTextOpenWorldCreatorEndingCountV1(draft.scale.endings)) throw new McpActionError('invalid_input', TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_ERROR_V1)
  const changes = [...new Set([...Object.keys(current.session.draft), ...Object.keys(draft)])].filter(key => {
    const field = key as keyof typeof draft
    return JSON.stringify(current.session.draft[field]) !== JSON.stringify(draft[field])
  })
  return { ...current, draft, changes, proposedHash: await hashCanonicalValue(draft) }
}

export async function saveMcpOpenWorldCreatorDraft(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
  const { session, draft, proposedHash } = await previewMcpOpenWorldCreatorDraftEdit(owner, input)
  await saveTextOpenWorldCreatorBriefDraftV1({ session, draft },
    { operationId, expectedSequence: input.sequence, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  const actual = await recoverMcpOpenWorldCreatorEdit(await readAuthorizedWorkspace(auth), operationId)
  if (!actual || actual.kind !== 'draft-saved' || actual.conversationId !== input.conversationId || actual.draftHash !== proposedHash) {
    throw new ProjectCopyError('/source_714388d15d3563d2f777d6f5', 'The original native Creator draft save could not be verified.')
  }
  return actual
}

export async function previewMcpOpenWorldCreatorConfirmation(owner: Owner, input: Draft) {
  const { session, summary } = await readMcpOpenWorldCreatorDraft(owner, input)
  if (session.sourceIssue || session.selection?.sourceKind !== 'world-release') throw mcpUnavailable()
  if (session.draft.unresolvedQuestions.length) throw new McpActionError('conflict', new ProjectCopyText('/source_5d2544736ed5f5ab8d1f90b8', 'Resolve the open questions in this native draft before confirming the Brief.'))
  if (!isTextOpenWorldCreatorEndingCountV1(session.draft.scale.endings)) throw new McpActionError('conflict', TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_ERROR_V1)
  await assertTextOpenWorldCreatorBriefLifecycleV1({ scope: session.scope, production: session.production, phase: 'revise' })
  return { session, summary, productBoundary: TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1 }
}

export async function confirmMcpOpenWorldCreatorBrief(owner: Owner, auth: McpAuthorization, input: Draft, operationId: string,
  acknowledgements: TextOpenWorldCreatorBriefAcknowledgementsV1) {
  const { session } = await previewMcpOpenWorldCreatorConfirmation(owner, input)
  const confirmed = await confirmTextOpenWorldCreatorBriefV1({ session, draft: session.draft, acknowledgements },
    { operationId, expectedSequence: input.sequence, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  const actual = await recoverMcpOpenWorldCreatorEdit(await readAuthorizedWorkspace(auth), operationId)
  if (!actual || actual.kind !== 'brief-confirmed' || actual.conversationId !== input.conversationId || actual.briefHash !== confirmed.confirmedBrief?.briefHash) {
    throw new ProjectCopyError('/source_f080166cf4a0cb45df95a89a', 'The original native Creator Brief confirmation could not be verified.')
  }
  return actual
}

export async function readMcpOpenWorldCreatorOriginalBrief(owner: Owner, input: McpToolArguments['storyforge_open_world_creator_brief_read']) {
  const { session } = await readMcpOpenWorldCreator(owner, input.conversationId)
  const { brief, row } = await readTextOpenWorldCreatorOriginalBriefV1(session, input.revision, input.briefHash)
    .catch(() => { throw mcpUnavailable() })
  return { brief, row }
}
