import { useTranslation } from '../../i18n'
import { preserveProjectUiMessage, renderProjectUiMessage, type ProjectUiMessage } from '../../i18n/project-message-state'
import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import {useEffect, useRef, useState} from 'react'
import type {WorkspaceScope, ChatComposerDraftV1} from '../../lib/types'
import {readChatComposerDraftV1, saveChatComposerDraftV1, type ChatComposerSendBindingV1} from '../../lib/character-interaction/runtime-api'
import type { ChatComposerDraftAuthorizationV1 } from '../../lib/character-interaction/runtime-commands'
import {ChatComposerConflictError, chatComposerContentEqualV1} from '../../lib/character-interaction/composer-draft-contract'

type Entry = {
  scope: WorkspaceScope; sessionId: number; text: string; saved: ChatComposerDraftV1 | null
  audienceKeys?: string[] | null
  loading: boolean; pending: number; sending: boolean; reviewedWrite?: boolean; error: ProjectUiMessage
  conflict: ChatComposerDraftV1 | null | undefined; queue: Promise<void>; writeEpoch: number
}
const message = (cause: unknown) => preserveProjectUiMessage(cause, cause instanceof Error ? cause.message
  : new ProjectCopyText('/source_c907191cb9d0c95e198bf4f2', '草稿保存失败，请保留页面中的文字后重试。'))

/** UI cache only. Every durable write uses the session-owned CAS boundary. */
export function useChatComposerDraft(scope: WorkspaceScope | undefined, sessionId: number | null) {
  useTranslation()
  const entries = useRef(new Map<string, Entry>()).current
  const mounted = useRef(false)
  const [, redraw] = useState(0)
  const key = scope && sessionId != null ? `${scope.projectId}:${scope.worldId}:${scope.workId}:${sessionId}` : ''
  const notify = () => {if (mounted.current) redraw(value => value + 1)}
  useEffect(() => {
    mounted.current = true
    const warn = (event: BeforeUnloadEvent) => {
      if ([...entries.values()].some(row => row.pending || !chatComposerContentEqualV1(row, row.saved))) {
        event.preventDefault(); event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => {mounted.current = false; window.removeEventListener('beforeunload', warn)}
  }, [entries])
  useEffect(() => {
    if (!scope || sessionId == null || entries.has(key)) return
    const row: Entry = {scope: {...scope}, sessionId, text: '', saved: null, loading: true, pending: 0, sending: false, error: '', conflict: undefined, queue: Promise.resolve(), writeEpoch: 0}
    entries.set(key, row)
    row.queue = readChatComposerDraftV1(row.scope, row.sessionId).then(saved => {row.saved = saved; row.text = saved?.text ?? ''; row.audienceKeys = saved?.audienceKeys == null ? saved?.audienceKeys : [...saved.audienceKeys]})
      .catch(cause => {row.error = message(cause)}).finally(() => {row.loading = false; if (mounted.current) redraw(value => value + 1)})
    redraw(value => value + 1)
    // The stable key contains all scope fields and the session identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, key])
  const entry = entries.get(key)
  const enqueue = (row: Entry) => {
    const text = row.text, epoch = row.writeEpoch
    const audience = row.audienceKeys === undefined ? {} : {audienceKeys: row.audienceKeys === null ? null : [...row.audienceKeys]}
    row.pending++
    row.queue = row.queue.then(async () => {
      if (epoch !== row.writeEpoch || row.error || row.conflict !== undefined) return
      row.saved = await saveChatComposerDraftV1({scope: row.scope, sessionId: row.sessionId, text, ...audience, expectedRevision: row.saved?.revision ?? 0})
    }).catch(cause => {
      row.writeEpoch++
      if (cause instanceof ChatComposerConflictError) row.conflict = cause.current
      row.error = message(cause)
    }).finally(() => {row.pending--; notify()})
    notify()
  }
  const change = (text: string) => {if (entry && !entry.loading && !entry.sending && !entry.reviewedWrite) {entry.text = text; enqueue(entry)}}
  const changeAudience = (audienceKeys: string[] | null) => {
    if (entry && !entry.loading && !entry.sending && !entry.reviewedWrite) {entry.audienceKeys = audienceKeys === null ? null : [...audienceKeys]; enqueue(entry)}
  }
  const inspectReviewedDraft = () => {
    if (!entry || entry.loading || entry.sending || entry.reviewedWrite || entry.pending
      || entry.error || entry.conflict !== undefined || !chatComposerContentEqualV1(entry, entry.saved)) return undefined
    return { revision: entry.saved?.revision ?? 0, text: entry.text, audienceKeys: entry.audienceKeys }
  }
  const saveReviewedDraft = async (text: string, expectedRevision: number, host: ChatComposerDraftAuthorizationV1) => {
    const current = inspectReviewedDraft()
    if (!entry || !current || expectedRevision !== current.revision) throw new ChatComposerConflictError(entry?.saved ?? null)
    entry.reviewedWrite = true
    entry.pending++
    notify()
    try {
      const saved = await saveChatComposerDraftV1({ scope: entry.scope, sessionId: entry.sessionId, expectedRevision, text,
        audienceKeys: current.audienceKeys }, host)
      entry.saved = saved
      entry.text = saved.text
      return saved
    } finally {
      entry.reviewedWrite = false
      entry.pending--
      notify()
    }
  }
  const resolve = (keepLocal: boolean) => {
    if (!entry || entry.conflict === undefined) return
    entry.writeEpoch++
    entry.saved = entry.conflict; entry.conflict = undefined; entry.error = ''
    if (keepLocal) enqueue(entry)
    else {entry.text = entry.saved?.text ?? ''; entry.audienceKeys = entry.saved?.audienceKeys == null ? entry.saved?.audienceKeys : [...entry.saved.audienceKeys]; notify()}
  }
  const retry = async () => {
    if (!entry) return
    await entry.queue
    entry.writeEpoch++
    entry.loading = true; notify()
    try {
      const current = await readChatComposerDraftV1(entry.scope, entry.sessionId)
      if ((current?.revision ?? 0) !== (entry.saved?.revision ?? 0) && !chatComposerContentEqualV1(entry, current)) {
        entry.conflict = current; entry.error = new ChatComposerConflictError(current)
      } else {
        entry.saved = current; entry.error = ''; entry.conflict = undefined
        if (!chatComposerContentEqualV1(entry, current)) enqueue(entry)
      }
    } catch (cause) {entry.error = message(cause)}
    finally {entry.loading = false; notify()}
  }
  const prepareSend = async () => {
    const row = entry
    if (!row || row.loading || row.sending || row.reviewedWrite) throw new SfProjectCopyError("/source_46443db25b4ebcae2a299b45", '请等待输入草稿读取或保存完成。')
    row.sending = true; notify()
    try {
      await row.queue
      if (row.error) throw row.error instanceof Error ? row.error : new Error(renderProjectUiMessage(row.error)())
      if (row.conflict !== undefined) throw new SfProjectCopyError('/source_6fbbb9ad888075b3f415fa2c', '请先选择要发送的草稿版本。')
      if (!row.saved || !chatComposerContentEqualV1(row, row.saved) || !row.text.trim()) throw new SfProjectCopyError("/source_b5e37ea0712cfa811398b43c", '草稿尚未保存，不能发送。')
      const binding: ChatComposerSendBindingV1 = {scope: row.scope, sessionId: row.sessionId, text: row.text, revision: row.saved.revision,
        ...(row.saved.audienceKeys !== undefined ? {audienceKeys: row.saved.audienceKeys === null ? null : [...row.saved.audienceKeys]} : {})}
      return {binding, onCommitted: () => {
        row.saved = {...row.saved!, text: '', revision: binding.revision + 1, updatedAt: Date.now()}; row.text = ''; notify()
      }, onFailed: (cause: unknown) => {
        if (!(cause instanceof ChatComposerConflictError)) return false
        row.writeEpoch++; row.conflict = cause.current; row.error = cause; notify(); return true
      }, finish: () => {row.sending = false; notify()}}
    } catch (cause) {row.sending = false; notify(); throw cause}
  }
  return {text: entry?.text ?? '', audienceKeys: entry?.audienceKeys, loading: !entry || entry.loading, saving: !!entry?.pending, sending: !!entry?.sending,
    reviewedWrite: !!entry?.reviewedWrite, inspectReviewedDraft, saveReviewedDraft,
    saved: !!entry?.saved && !entry.error && entry.conflict === undefined && !entry.pending && chatComposerContentEqualV1(entry, entry.saved),
    error: entry?.error ? renderProjectUiMessage(entry.error)() : '', conflict: entry?.conflict, change, changeAudience, retry, resolve, prepareSend}
}
