import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { findMountedChapterEditor, type ChapterEditorHistoryAction, type ChapterEditorSurfaceState,
  type MountedChapterInsertion, type MountedChapterPosition, type MountedChapterReplacement } from '../editor/mounted-chapter-editor'
import type { ChapterEditorFormat } from '../editor/rich-editor-format'
import { normalizeRichEditorHTMLV1 } from '../editor/rich-editor-schema'
import { editorSelectionMatchesSavedChapterV1, readSavedSelectionRangeV1 } from '../editor/selection-edit-document'
import { completeUtf16 } from '../editor/utf16'
import { readShortNovelProductionV1 } from '../short-novel/service'
import type { Chapter } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { waitForMcpChapterEditor } from './chapter-opening'
import { assertMcpNovelOwner, describeMcpChapter } from './chapters'
import { readMcpReceipt, type McpResult } from './receipts'

type SelectionInput = McpToolArguments['storyforge_work_editor_read_selection']
type ContextInput = McpToolArguments['storyforge_work_editor_context_read']
type HistoryInput = McpToolArguments['storyforge_work_editor_history']
type ReplacementInput = McpToolArguments['storyforge_work_editor_replace_selection']
type InsertionInput = McpToolArguments['storyforge_work_editor_insert_text']
type FormatInput = McpToolArguments['storyforge_work_editor_format']
type ModeInput = McpToolArguments['storyforge_work_editor_mode_change']
type PositionInput = McpToolArguments['storyforge_work_editor_position_change']
type EditorEditInput = HistoryInput | ReplacementInput | FormatInput | InsertionInput
type EditorEditAction = ChapterEditorHistoryAction | 'replace' | 'format' | 'insert'
type Owner = WorkspaceOwnershipResolution
const hash = hashCanonicalValueInTransactionV1
const editorObjects = new WeakMap<object, string>()

export interface McpEditorSaveIntent {
  chapterId: number
  resourceUid?: string
  action: EditorEditAction
  format?: ChapterEditorFormat
  mode: ChapterEditorSurfaceState['mode']
  contentHash: string
  savedEditorResult?: ReturnType<typeof editorStatus> & { action: ChapterEditorHistoryAction; chapterId: number; contentHash: string; saved: true }
  savedChapter?: Awaited<ReturnType<typeof describeMcpChapter>>
}

export interface McpSavedEditorSelection {
  chapterId: number
  savedChapterRevision: string
  sourceContentHash: string
  textHash: string
  from: number
  to: number
}

function objectId(value: object) {
  let id = editorObjects.get(value)
  if (!id) { id = crypto.randomUUID(); editorObjects.set(value, id) }
  return id
}

function changedEditor() {
  return new McpActionError('conflict', new ProjectCopyText('/source_69c4e7e647f33bedaf6f5c37', 'The native chapter editor changed or is busy. Read its current state and request a new review.'))
}

async function readOwnedChapter(auth: McpAuthorization, owner: Owner, chapterId: number) {
  assertMcpNovelOwner(owner)
  assertMcpAuthorization(auth)
  const chapter = await db.chapters.get(chapterId)
  if (!chapter || !await assertRecordInScope(owner.scope, 'chapters', chapter, { owner: 'work' })) throw mcpUnavailable()
  assertMcpAuthorization(auth)
  return chapter
}

function editorStatus(state: ChapterEditorSurfaceState) {
  const ranges = state.ranges.map(({ anchor, head }) => ({ anchor, head }))
  const revision = hash({ instance: objectId(state.instance), document: objectId(state.document), mode: state.mode,
    sourceRevision: state.sourceRevision, baselineEpoch: state.baselineEpoch, undo: state.undoDepth, redo: state.redoDepth, ranges })
  return { mode: state.mode, revision, selection: state.selection?.text ? 'available' : ranges.some(range => range.anchor !== range.head) ? 'unsupported' : 'none',
    caret: state.caret ? 'available' : 'none', canUndo: state.undoDepth > 0, canRedo: state.redoDepth > 0 }
}

function isSavedEditorState(state: ChapterEditorSurfaceState, chapter: Chapter) {
  return state.html === chapter.content || state.mode === 'richtext' && normalizeRichEditorHTMLV1(chapter.content) === state.html
}

export async function captureEditor(auth: McpAuthorization, owner: Owner, chapterId?: number) {
  assertMcpAuthorization(auth)
  const surface = findMountedChapterEditor(owner.scope)
  if (!surface || chapterId !== undefined && surface.chapterId !== chapterId) throw mcpUnavailable()
  if (auth.product === 'independent.shortform') {
    const production = await readShortNovelProductionV1(owner.scope)
    if (!production || production.phase === 'complete') throw mcpUnavailable()
  }
  const chapter = await readOwnedChapter(auth, owner, surface.chapterId)
  const detail = await describeMcpChapter(chapter)
  assertMcpAuthorization(auth)
  if (findMountedChapterEditor(owner.scope) !== surface) throw changedEditor()
  const state = surface.read()
  if (!state) throw changedEditor()
  const saved = isSavedEditorState(state, chapter)
  const status = { ...editorStatus(state), chapterId: surface.chapterId, title: chapter.title, saved,
    availableModes: surface.switchMode ? ['richtext', 'preview', 'source'] as const : [state.mode],
    ...(saved && { savedChapterRevision: detail.expectedRevision }) }
  return { surface, state, status, chapter }
}

export async function readMcpLiveChapterEditor(auth: McpAuthorization, owner: Owner) {
  return (await captureEditor(auth, owner)).status
}

type EditorRequest = SelectionInput | ContextInput | EditorEditInput | ModeInput | PositionInput

async function captureReviewedEditor(auth: McpAuthorization, owner: Owner, input: EditorRequest) {
  const captured = await captureEditor(auth, owner, input.chapterId)
  if (captured.status.revision !== input.expectedEditorRevision) throw changedEditor()
  if ('mode' in input) {
    if (!captured.surface.switchMode) throw mcpUnavailable()
    if (input.mode === captured.state.mode) throw new McpActionError('invalid_input', new ProjectCopyText('/source_5902a954efd660a693419a82', 'The native chapter editor already uses this mode.'))
  } else if ('target' in input) {
    if (input.target.kind === 'quote' && !completeUtf16(input.target.text)) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_1afbc9a2441114cc71d84d0b', 'The quote contains an incomplete Unicode character.'))
    }
  } else if ('action' in input) {
    if (input.action === 'undo' ? !captured.status.canUndo : !captured.status.canRedo) throw changedEditor()
  } else if ('format' in input) {
    if (captured.state.mode !== 'richtext') throw mcpUnavailable()
  } else if ('text' in input) {
    if (!captured.state.caret) throw mcpUnavailable()
  } else if (!('operation' in input) && !captured.state.selection?.text) throw mcpUnavailable()
  return captured
}

async function captureContextPreview(auth: McpAuthorization, owner: Owner, input: ContextInput,
  { surface, status }: Awaited<ReturnType<typeof captureReviewedEditor>>) {
  const assembly = await surface.readContextPreview(input.operation, auth.signal)
  const observed = await captureReviewedEditor(auth, owner, input)
  if (!assembly || observed.surface !== surface) throw changedEditor()
  return { operation: input.operation, chapterId: status.chapterId, packet: assembly.contextGatewayExecution.contextPacket }
}

export async function prepareMcpLiveChapterEditor(auth: McpAuthorization, owner: Owner, input: EditorRequest) {
  const captured = await captureReviewedEditor(auth, owner, input)
  const { chapter, state, status, surface } = captured
  const savedContentHash = hash(chapter.content)
  if ('operation' in input) {
    const context = await captureContextPreview(auth, owner, input, captured)
    return { savedContentHash, review: { action: 'context' as const, title: status.title, mode: status.mode,
      saved: status.saved, selection: null, context } }
  }
  if ('mode' in input) {
    return { savedContentHash, review: { action: 'mode' as const, title: status.title, mode: status.mode,
      saved: status.saved, selection: null, targetMode: input.mode } }
  }
  if ('target' in input) {
    let position: MountedChapterPosition | null
    try { position = surface.preparePosition(input.target, auth.signal) }
    catch { position = null }
    if (!position) throw new McpActionError('invalid_input',
      new ProjectCopyText('/source_2db078a676e6a07928bc5afa', 'This position could not be located in the native editor. Use an exact visible quote, specify its occurrence if repeated, or use rich text for protected content.'))
    const { kind, placement } = input.target
    return { savedContentHash, position, review: { action: 'position' as const, title: status.title, mode: status.mode,
      saved: status.saved, selection: null, position: { kind, placement, quote: position.quote } } }
  }
  if ('format' in input) {
    const planned = surface.prepareFormat(input.format, auth.signal)
    if (!planned) throw new McpActionError('invalid_input', new ProjectCopyText('/source_78b664619037d89cedafaf33', 'This format does not change the current rich text. Select text for inline formatting or choose an applicable paragraph command.'))
    return { savedContentHash, plannedFormatHash: hash(planned.html), review: { action: 'format' as const,
      title: status.title, mode: status.mode, saved: status.saved, selection: null,
      format: { command: input.format, ...planned.preview } } }
  }
  if ('text' in input) {
    if (!state.caret) throw mcpUnavailable()
    if (!completeUtf16(input.text)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_395834d1cfc3fa2481a114b2', 'The insertion contains an incomplete Unicode character.'))
    let plannedInsertion: MountedChapterInsertion | null
    try { plannedInsertion = await surface.prepareInsertion(input.text, auth.signal) }
    catch {
      await captureReviewedEditor(auth, owner, input)
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_512b6af9cfc072337fdc93bc', 'The native editor could not insert this text at the caret. Use an editable position in the chapter.'))
    }
    if ((await captureReviewedEditor(auth, owner, input)).surface !== surface) throw changedEditor()
    if (!plannedInsertion || plannedInsertion.previewHtml === state.html) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_dec638fff9e1b120e3f9831e', 'The insertion makes no change at this location in the native editor.'))
    }
    return { savedContentHash, plannedInsertion, review: { action: 'insert' as const, title: status.title,
      mode: status.mode, saved: status.saved, selection: null, insertion: { ...state.caret, text: input.text } } }
  }
  const action: EditorEditAction | 'selection' = 'action' in input ? input.action : 'replacement' in input ? 'replace' : 'selection'
  return { savedContentHash, review: { action, title: status.title, mode: status.mode,
    saved: status.saved, selection: 'action' in input ? null : state.selection,
    ...('replacement' in input && { replacement: input.replacement }) } }
}

export type PreparedMcpLiveChapterEditor = Awaited<ReturnType<typeof prepareMcpLiveChapterEditor>>

export async function readMcpLiveChapterContext(auth: McpAuthorization, owner: Owner, input: ContextInput,
  approved: PreparedMcpLiveChapterEditor) {
  const context = await captureContextPreview(auth, owner, input, await captureReviewedEditor(auth, owner, input))
  if (context.packet.packetHash !== approved.review.context?.packet.packetHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_b6197e5991522d69c847a9a3', 'The native context preview changed after author review. Request a new preview.'))
  }
  return context
}

export async function applyMcpLiveChapterPosition(auth: McpAuthorization, owner: Owner, input: PositionInput,
  approved: PreparedMcpLiveChapterEditor): Promise<McpResult> {
  const { surface, state, status, chapter } = await captureReviewedEditor(auth, owner, input)
  const position = approved.position
  if (!position || hash(chapter.content) !== approved.savedContentHash && !status.saved) throw changedEditor()
  assertMcpAuthorization(auth)
  if (!position.apply()) throw changedEditor()
  const observed = surface.read(), range = observed?.ranges[0]
  if (!observed || observed.instance !== state.instance || observed.document !== state.document || observed.html !== state.html
    || observed.ranges.length !== 1 || range?.anchor !== position.anchor || range.head !== position.head) {
    return { state: 'needs_verification', message: 'Read the current native chapter selection before retrying.' }
  }
  return { state: 'completed', result: { ...editorStatus(observed), chapterId: input.chapterId,
    windowLocal: true, target: { kind: input.target.kind, placement: input.target.placement } } }
}

export async function applyMcpLiveChapterMode(auth: McpAuthorization, owner: Owner, input: ModeInput,
  approved: PreparedMcpLiveChapterEditor): Promise<McpResult> {
  const { surface, status, chapter } = await captureReviewedEditor(auth, owner, input)
  const switchMode = surface.switchMode
  if (!switchMode || approved.review.targetMode !== input.mode) throw mcpUnavailable()
  if (hash(chapter.content) !== approved.savedContentHash && !status.saved) throw changedEditor()

  let savedBeforeSwitch: string | undefined
  const outcome = await switchMode(input.mode, async () => {
    const currentOwner = await readAuthorizedWorkspace(auth)
    const saved = await readOwnedChapter(auth, currentOwner, input.chapterId)
    const detail = await describeMcpChapter(saved)
    assertMcpAuthorization(auth)
    const current = surface.read()
    if (saved.ragDocumentId !== chapter.ragDocumentId || !current || editorStatus(current).revision !== input.expectedEditorRevision
      || !isSavedEditorState(current, saved)) throw changedEditor()
    savedBeforeSwitch = detail.expectedRevision
  })
  if (outcome === 'save_failed') {
    return { state: 'failed', message: 'The chapter draft could not be saved. The author window retained the draft and its original mode.' }
  }
  if (outcome !== 'switched') throw changedEditor()

  const matchingWindow = () => {
    const current = findMountedChapterEditor(owner.scope)
    return !auth.signal.aborted && (!current || current.switchMode === switchMode && current.chapterId === input.chapterId)
  }
  const mounted = await waitForMcpChapterEditor(owner, input.chapterId, matchingWindow, input.mode)
  const unverified = { state: 'needs_verification' as const, message: getProjectCopy().text('/source_65d010f3ae73b344c0d8b08b') }
  if (!mounted || !savedBeforeSwitch) return unverified
  const observed = await captureEditor(auth, await readAuthorizedWorkspace(auth), input.chapterId)
  if (observed.surface.switchMode !== switchMode || observed.status.mode !== input.mode) return unverified
  return { state: 'completed', result: { ...observed.status, previousMode: status.mode, savedBeforeSwitch,
    windowLocal: true } }
}

export async function readMcpLiveChapterSelection(auth: McpAuthorization, owner: Owner, input: SelectionInput) {
  const { state, status, chapter } = await captureReviewedEditor(auth, owner, input)
  if (!state.selection) throw mcpUnavailable()
  const { from, to, text } = state.selection
  const savedChapterRevision = status.savedChapterRevision
  let savedSelection: McpSavedEditorSelection | undefined
  if (savedChapterRevision && auth.capability === 'workspace-author') {
    const projected = state.mode === 'richtext' ? state.document : state.html
    if (editorSelectionMatchesSavedChapterV1(chapter.content, projected, state.selection)) {
      savedSelection = { chapterId: status.chapterId, savedChapterRevision, sourceContentHash: hash(chapter.content), textHash: hash(text), from, to }
    }
  }
  return { text, from, to, chapterId: status.chapterId, mode: status.mode, saved: status.saved,
    sourceContentHash: hash(state.html), savedChapterRevision, savedSelection }
}

export async function readMcpApprovedEditorSelection(auth: McpAuthorization, operationId: string, chapter: Chapter, chapterRevision: string) {
  assertMcpAuthorization(auth)
  const operation = await readMcpReceipt(auth.scopeKey, operationId)
  assertMcpAuthorization(auth)
  if (operation?.name !== 'storyforge_work_editor_read_selection' || operation.state !== 'completed') throw mcpUnavailable()
  const proof = operation.nativeEditorSelection
  if (!proof || proof.chapterId !== chapter.id || proof.savedChapterRevision !== chapterRevision || proof.sourceContentHash !== hash(chapter.content)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e8a4d9f9f4d8a01d8d9ed098', 'Share the editor selection from this saved chapter revision before requesting a model edit.'))
  }
  const selection = readSavedSelectionRangeV1(chapter.content, proof)
  if (hash(selection.text) !== proof.textHash) throw mcpUnavailable()
  return selection
}

export async function recoverMcpLiveChapterEdit(auth: McpAuthorization, owner: Owner, intent: McpEditorSaveIntent) {
  const chapter = await readOwnedChapter(auth, owner, intent.chapterId)
  if (chapter.ragDocumentId !== intent.resourceUid) return undefined
  if (intent.savedEditorResult) return intent.savedEditorResult
  const saved = intent.savedChapter ?? await readSavedEditorChapter(auth, chapter, intent)
  return saved && { action: intent.action, ...(intent.format && { format: intent.format }), mode: intent.mode,
    contentHash: intent.contentHash, chapter: saved }
}

async function readSavedEditorChapter(auth: McpAuthorization, chapter: Chapter, intent: McpEditorSaveIntent) {
  if (chapter.ragDocumentId !== intent.resourceUid || hash(chapter.content) !== intent.contentHash) return undefined
  const detail = await describeMcpChapter(chapter)
  assertMcpAuthorization(auth)
  return detail
}

export async function applyMcpLiveChapterEdit(auth: McpAuthorization, owner: Owner, input: EditorEditInput,
  approved: PreparedMcpLiveChapterEditor, record: (intent: McpEditorSaveIntent) => Promise<void>): Promise<McpResult> {
  const capture = async () => {
    const current = await captureReviewedEditor(auth, owner, input)
    if (hash(current.chapter.content) !== approved.savedContentHash && !current.status.saved) throw changedEditor()
    return current
  }
  const { surface, state, status, chapter } = await capture()
  const format = 'format' in input ? input.format : undefined
  const action = 'action' in input ? input.action : 'format' in input ? 'format' : 'text' in input ? 'insert' : 'replace'
  assertMcpAuthorization(auth)
  if ('replacement' in input) {
    let replacement: MountedChapterReplacement | null
    try { replacement = await surface.prepareReplacement(input.replacement, auth.signal) }
    catch {
      await capture()
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_7c46babb3dd0b1646e490435', 'The native editor could not replace this range with the requested text.'))
    }
    if ((await capture()).surface !== surface || !replacement) throw changedEditor()
    if (replacement.html === state.html) throw new McpActionError('invalid_input', new ProjectCopyText('/source_1dc2f43d04d81b3f3150a2b6', 'The replacement makes no change to the saved chapter format.'))
    if (!replacement.apply()) throw changedEditor()
  } else if ('format' in input) {
    const planned = surface.prepareFormat(input.format, auth.signal)
    if (!planned || hash(planned.html) !== approved.plannedFormatHash || !planned.apply()) throw changedEditor()
  } else if ('text' in input) {
    if (!approved.plannedInsertion?.apply()) throw changedEditor()
  } else if (!surface.applyHistory(input.action)) throw changedEditor()
  const after = surface.read()
  if (!after || after.instance !== state.instance) throw new ProjectCopyError('/source_2ecee9fcdb7381e53dd671a1', 'Native editor outcome is unavailable.')
  const nextStatus = editorStatus(after)
  if (nextStatus.revision === status.revision) throw changedEditor()
  const contentHash = hash(after.html)
  if (format && contentHash !== approved.plannedFormatHash) {
    return { state: 'needs_verification', message: 'The native editor result differs from the reviewed format. Inspect the chapter in StoryForge.',
      result: { action, format, chapterId: input.chapterId, ...nextStatus, contentHash } }
  }
  if (action === 'insert' && approved.plannedInsertion?.previewHtml !== undefined && after.html !== approved.plannedInsertion.previewHtml) {
    return { state: 'needs_verification', message: 'The native editor result differs from the reviewed insertion. Inspect the chapter in StoryForge.',
      result: { action, chapterId: input.chapterId, ...nextStatus, contentHash } }
  }
  const savedEditorResult = 'action' in input && chapter.content === after.html
    ? { action: input.action, chapterId: input.chapterId, ...nextStatus, contentHash, saved: true as const } : undefined
  const intent: McpEditorSaveIntent = { chapterId: input.chapterId, resourceUid: chapter.ragDocumentId,
    action, ...(format && { format }), mode: after.mode, contentHash, ...(savedEditorResult && { savedEditorResult }) }
  if (action === 'replace' || action === 'format' || action === 'insert') {
    // Start the normal Save flush before yielding so it claims the staged edit.
    const save = surface.flushDrafts().catch(() => undefined)
    await record(intent)
    await save
    const savedChapter = await readSavedEditorChapter(auth, await readOwnedChapter(auth, owner, intent.chapterId), intent)
    if (savedChapter) {
      await record({ ...intent, savedChapter })
      return { state: 'committed', result: { action, ...(format && { format }), mode: intent.mode, contentHash, chapter: savedChapter } }
    }
  } else await record(intent)
  if (savedEditorResult) return { state: 'completed', result: savedEditorResult }
  return { state: 'needs_verification', message: 'The native editor changed. Check this operation for StoryForge’s normal save result.',
    result: { action, ...(format && { format }), chapterId: input.chapterId, ...nextStatus, contentHash } }
}
