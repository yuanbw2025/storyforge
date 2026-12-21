import { ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import { flushSync } from 'react-dom'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { contentRevisionTableSpecsV1, verifyWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { db } from '../db/schema'
import { adoptChapterOutlineWorkshopResult } from '../outline/adopt-workshop'
import { findOutlineWorkshop, findOutlineWorkshopView, type OutlineWorkshopSnapshot } from '../outline/mounted-outline-workshop'
import { OUTLINE_WORKSHOP_STAGE_META, OUTLINE_WORKSHOP_STAGES, outlineWorkshopModelCategory } from '../outline/workshop'
import type { Character, Foreshadow } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readWorkContentRevisionRowsInTransactionV1, scopeTransactionTables } from '../workspace/scope'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpEditableNovel, mcpChapterEditorPath } from './chapters'
import { assertMcpActualModel, assertMcpModelUnchanged, type McpCapturedModel } from './model'
import type { McpResult } from './receipts'
import { getMcpSceneOutline, loadSceneOutline } from './scene-outline'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_work_scene_outline_workshop_generate']
type Read = McpToolArguments['storyforge_work_scene_outline_workshop_read']
type Change = McpToolArguments['storyforge_work_scene_outline_workshop_change']
type Operation = { id: string; expiresAt: number }

const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_cf6e807f68bbec1a222732d6', 'The native outline workshop, chapter or its saved sources changed.'))
const invalid = () => new McpActionError('invalid_input', new ProjectCopyText('/source_b0b92c893e7e166800058e86', 'This action is unavailable at the current native workshop step.'))

function textParts(snapshot: OutlineWorkshopSnapshot) {
  const stage = snapshot.stage
  const parts: { kind: Read['part']['kind']; stage: OutlineWorkshopSnapshot['stage']; index?: number; content: string }[] = []
  if (snapshot.draft) parts.push({ kind: 'draft', stage, content: snapshot.draft })
  if (snapshot.prompt) parts.push({ kind: 'prompt', stage, content: JSON.stringify(snapshot.prompt.messages) })
  for (const step of OUTLINE_WORKSHOP_STAGES) {
    const confirmed = snapshot.artifacts[step]
    if (confirmed !== undefined) parts.push({ kind: 'confirmed', stage: step, content: confirmed })
    snapshot.attempts[step]?.forEach((content, index) => parts.push({ kind: 'attempt', stage: step, index, content }))
  }
  return parts.map(({ content, ...identity }) => ({ content, ...identity, hash: hash({ ...identity, content }) }))
}

function readMounted(owner: Owner, outline: Awaited<ReturnType<typeof getMcpSceneOutline>>) {
  const { nodeId } = outline
  const view = findOutlineWorkshopView(owner.scope, nodeId)
  const session = view && findOutlineWorkshop(owner.scope, nodeId)
  const snapshot = session?.read()
  const parts = snapshot ? textParts(snapshot) : []
  const { expectedRevision: savedRevision, chapterTitle, detailId } = outline
  const summary = { nodeId, chapterTitle, path: mcpChapterEditorPath(owner, nodeId), detailId, mounted: Boolean(view),
    savedRevision, workshop: snapshot && session ? { id: session.instanceId, stage: snapshot.stage, ready: snapshot.ready,
      initializing: snapshot.initializing, busy: snapshot.busy, transparent: snapshot.transparent, quality: snapshot.quality,
      failed: snapshot.failure, sourceRevision: snapshot.source?.vectorHash ?? null,
      parts: parts.map(({ content: _content, ...part }) => part) } : null }
  return { view, session, snapshot, parts, summary: { ...summary, revision: hash({ view: view?.instanceId, summary }) } }
}

export async function getMcpOutlineWorkshop(owner: Owner, nodeId: number) {
  return readMounted(owner, await getMcpSceneOutline(owner, nodeId)).summary
}

async function checked(owner: Owner, input: { nodeId: number; expectedRevision: string }) {
  const outline = await getMcpSceneOutline(owner, input.nodeId)
  const view = readMounted(owner, outline)
  if (view.summary.revision !== input.expectedRevision) throw conflict()
  if (!view.view) throw new McpActionError('conflict', new ProjectCopyText('/source_b118a37502ca8772fb3768cf', 'Open the original chapter editor in the authorizing StoryForge window.'))
  return { ...view, outline, view: view.view }
}

export async function readMcpOutlineWorkshopPart(owner: Owner, input: Read) {
  const { parts, summary } = await checked(owner, input)
  const part = parts.find(item => item.kind === input.part.kind && item.hash === input.part.hash)
  if (!part) throw mcpUnavailable()
  return { title: summary.chapterTitle, part }
}

export async function prepareMcpOutlineWorkshopGeneration(owner: Owner, input: Generate) {
  const current = await checked(owner, input)
  const { session, snapshot } = current
  if (!session || !snapshot?.ready || !snapshot.source || snapshot.busy || snapshot.transparent && !snapshot.prompt) throw invalid()
  const prepared = snapshot.prompt ?? session.prepare()
  const edits = input.messageEdits
  if (edits && (!snapshot.prompt || edits.length !== prepared.messages.length || edits.some(text => !text.trim()))) throw invalid()
  const messages = edits ? prepared.messages.map((message, index) => ({ ...message, content: edits[index] })) : prepared.messages
  return { current, session, snapshot, prepared, messages,
    promptHash: hash({ prepared, messages }), category: outlineWorkshopModelCategory(snapshot.stage),
    fields: messages.map((message, index) => ({ label: `${OUTLINE_WORKSHOP_STAGE_META[snapshot.stage].title} · ${message.role} ${index + 1}`,
      value: prepared.messages[index].content, ...(edits && { proposed: message.content }) })) }
}

export async function runMcpOutlineWorkshop(owner: Owner, auth: McpAuthorization, input: Generate, promptHash: string,
  model: McpCapturedModel | undefined, stop: AbortSignal): Promise<McpResult> {
  if (stop.aborted) return { state: 'cancelled' }
  const prepared = await prepareMcpOutlineWorkshopGeneration(owner, input)
  const { session, snapshot, category } = prepared
  if (prepared.promptHash !== promptHash) throw conflict()
  await assertMcpModelUnchanged(model)
  const current = await checked(await readAuthorizedWorkspace(auth), input)
  if (current.session !== session) throw conflict()
  let dispatchError: unknown
  const signal = AbortSignal.any([auth.signal, stop])
  const state = await session.generate(prepared.prepared, prepared.messages, { signal, async beforeDispatch(actual) {
    try {
      await assertMcpActualModel([model], actual, category)
      await assertWorkspaceCommitAuthority(auth)
      if (findOutlineWorkshop(owner.scope, input.nodeId) !== session || !snapshot.source
        || !(await verifyWorkspaceContentRevisionV1(snapshot.source, { scope: owner.scope, worldGroupId: snapshot.worldGroupId })).fresh) {
        throw conflict()
      }
      if (findOutlineWorkshop(owner.scope, input.nodeId) !== session || session.read().stage !== snapshot.stage) throw conflict()
      assertMcpAuthorization(auth)
    } catch (error) { dispatchError = error; throw error }
  } })
  if (dispatchError && !signal.aborted) throw dispatchError
  if (state !== 'candidate_ready') return { state, result: { nodeId: input.nodeId, stage: snapshot.stage },
    ...(state === 'needs_verification' && { message: 'The original native model call may have been sent. Review the same workshop before starting another.' }) }
  const result = await getMcpOutlineWorkshop(await readAuthorizedWorkspace(auth), input.nodeId)
  if (result.workshop?.id !== session.instanceId || !result.workshop.parts.some(item => item.kind === 'draft')) {
    return { state: 'needs_verification', result }
  }
  return { state, result }
}

const labels: Record<Change['change']['kind'], ProjectCopyText> = {
  open: new ProjectCopyText('/source_b13968cf9e8dd717f25173b7', '打开五阶段章纲工坊'), close: new ProjectCopyText('/source_8bc670883edcabd01eeba9c3', '关闭工坊并丢弃本次会话的临时产物'),
  'retry-source': new ProjectCopyText('/source_b30135f6f529dbb4db44ad3b', '按当前章节重新读取工坊证据'), 'preview-prompt': new ProjectCopyText('/source_47d933d0c94c8a5691689ec0', '预览本步最终消息'), 'dismiss-prompt': new ProjectCopyText('/source_fbe7fa2954487d278229c2c0', '返回当前步骤'),
  'confirm-step': new ProjectCopyText('/source_c9d788e13059f51569c3ec90', '确认本步并进入下一步'), stop: new ProjectCopyText('/source_dedd17bacecb4b772bc24003', '停止本步'), adopt: new ProjectCopyText('/source_048e6a23cebedaa3a1489f1a', '采纳最终场景卡与不可写约束'),
  'set-transparent': new ProjectCopyText('/source_d6e9d2f650dd4a387d9b9e02', '逐步预览最终消息'), 'edit-draft': new ProjectCopyText('/source_e34021829a4d89dbe2d16fb0', '编辑本步草稿'), 'restore-attempt': new ProjectCopyText('/source_c4025de7111f93d345c2cd11', '采用原尝试继续编辑'), rewind: new ProjectCopyText('/source_dfba442212dbb0e07504f650', '回到之前的步骤'),
}

export async function prepareMcpOutlineWorkshopChange(owner: Owner, input: Change) {
  const current = await checked(owner, input)
  const { change } = input
  const { snapshot, session, summary } = current
  const kind = change.kind
  if (kind === 'open' ? session : !session || !snapshot) throw invalid()
  const label = labels[kind]
  if (kind === 'adopt') {
    if (!snapshot?.source || !session?.canAdopt()) throw invalid()
    const { detail } = await loadSceneOutline(owner, input.nodeId)
    return { current, field: { label, value: JSON.stringify({ scenes: detail?.scenes ?? [], prohibitions: detail?.prohibitions ?? [] }, null, 2),
      proposed: snapshot.draft } }
  }
  const showDraft = kind === 'confirm-step' || kind === 'edit-draft' || kind === 'restore-attempt'
  const proposed = kind === 'edit-draft' ? change.text : kind === 'restore-attempt' ? snapshot?.attempts[snapshot.stage]?.[change.index]
    : kind === 'rewind' ? OUTLINE_WORKSHOP_STAGE_META[change.stage].title : kind === 'set-transparent' ? change.enabled ? new ProjectCopyText('/source_8da97ddda990e7c4a3388944', '开启') : new ProjectCopyText('/source_49d87c0ac9f440b68c6d14f1', '关闭') : undefined
  return { current, field: { label, value: showDraft ? snapshot?.draft : summary.chapterTitle, proposed, currentView: true as const } }
}

export type McpOutlineWorkshopAdoption = {
  change: 'adopt-outline-workshop'; nodeId: number; detailId: number; expectedRevision: string;
  candidateHash: string; sceneCount: number; prohibitionCount: number
}

export async function recoverMcpOutlineWorkshopAdoption(auth: McpAuthorization, operationId: string) {
  const result = await recoverMcpWorkEdit(auth, operationId)
  return result?.change === 'adopt-outline-workshop' ? result : undefined
}

async function adoptWorkshop(owner: Owner, auth: McpAuthorization, input: Change, operation: Operation) {
  const { scope } = owner
  return applyMcpWorkEditWithReceipt(() => recoverMcpOutlineWorkshopAdoption(auth, operation.id), async () => {
    const { session, snapshot, view, outline } = await checked(owner, input)
    const candidate = snapshot && textParts(snapshot).find(part => part.kind === 'draft')
    if (!session || !snapshot?.source || !candidate || !flushSync(() => session.beginAdoption())) throw invalid()
    const frozen = snapshot.source
    const verifyMounted = () => {
      assertMcpAuthorization(auth)
      if (findOutlineWorkshop(scope, input.nodeId) !== session || session.read().draft !== snapshot.draft) throw conflict()
    }
    try {
      const tables = scopeTransactionTables(...contentRevisionTableSpecsV1().map(spec => spec.table), db.worldGroups, db.outlineNodes,
        db.detailedOutlines, db.characters, db.foreshadows, db.workNoteOperationReceipts)
      await db.transaction('rw', tables, async transaction => {
        guardMcpTransaction(auth, transaction)
        await assertMcpEditableNovel(auth, owner, transaction)
        const { meta, node } = await loadSceneOutline(owner, input.nodeId)
        if (meta.expectedRevision !== outline.expectedRevision
          || !(await verifyWorkspaceContentRevisionV1(frozen, { scope, worldGroupId: snapshot.worldGroupId, transaction })).fresh) throw conflict()
        const [characters, foreshadows] = await Dexie.Promise.all([
          readWorkContentRevisionRowsInTransactionV1<Character>(transaction, scope, 'characters'),
          readWorkContentRevisionRowsInTransactionV1<Foreshadow>(transaction, scope, 'foreshadows', { owner: 'work' }),
        ])
        verifyMounted()
        const result = await adoptChapterOutlineWorkshopResult({ raw: snapshot.draft, projectId: scope.projectId, scope,
          outlineNodeId: input.nodeId, chapterSummary: node.summary || '',
          validCharacterIds: new Set(characters.flatMap(row => row.id == null ? [] : [row.id])),
          validForeshadowIds: new Set(foreshadows.flatMap(row => row.id == null ? [] : [row.id])),
        }, { transaction, async record(adopted) {
          if (adopted.unknown.length || adopted.typeErrors.length || adopted.fkErrors.length || adopted.skipped.length) throw invalid()
          const { detail, meta: saved } = await loadSceneOutline(owner, input.nodeId)
          if (detail?.id == null || !detail.scenes.length || !adopted.written.some(item => item.id === detail.id)) throw conflict()
          verifyMounted()
          await recordMcpWorkEdit(auth, transaction, operation, { change: 'adopt-outline-workshop', nodeId: input.nodeId, detailId: detail.id,
            expectedRevision: saved.expectedRevision, candidateHash: candidate.hash, sceneCount: detail.scenes.length,
            prohibitionCount: detail.prohibitions?.length ?? 0 })
        } })
        if (!result.ok) throw invalid()
        verifyMounted()
      })
      if (findOutlineWorkshop(scope, input.nodeId) === session) {
        flushSync(() => view.setOpen(false))
        await view.refresh()
      }
    } finally {
      if (findOutlineWorkshop(scope, input.nodeId) === session) flushSync(() => session.endAdoption())
    }
  })
}

export async function changeMcpOutlineWorkshop(owner: Owner, auth: McpAuthorization, input: Change, operation: Operation): Promise<McpResult> {
  const { change } = input
  if (change.kind === 'adopt') return { state: 'committed', result: await adoptWorkshop(owner, auth, input, operation) }
  const { view, session } = await checked(owner, input)
  assertMcpAuthorization(auth)
  if (change.kind === 'open' || change.kind === 'close') {
    if (Boolean(session) === (change.kind === 'open')) throw invalid()
    flushSync(() => view.setOpen(change.kind === 'open'))
  } else if (!session || !flushSync(() => session.apply(change))) throw invalid()
  const result = await getMcpOutlineWorkshop(await readAuthorizedWorkspace(auth), input.nodeId)
  if (change.kind === 'preview-prompt' && !result.workshop?.parts.some(part => part.kind === 'prompt')) throw invalid()
  return { state: 'completed', result }
}
