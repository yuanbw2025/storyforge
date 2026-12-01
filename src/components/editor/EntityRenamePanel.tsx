import { editorDialogNoticeV1, editorNoticeV1 } from '../../i18n/editor-ui'
import { editorUiTextV1, editorFailureTextV1 } from '../../i18n/editor-ui'
import type { LangCode } from '../../i18n/catalog'
import { getLang, useTranslation } from '../../i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { liveQuery } from 'dexie'
import { db } from '../../lib/db/schema'
import type { Project, WorkspaceScope } from '../../lib/types'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { AlertTriangle, CheckCircle2, Eye, RotateCcw, ShieldCheck } from 'lucide-react'
import { useBackupStore } from '../../stores/backup'
import { useChapterStore } from '../../stores/chapter'
import { useCharacterStore } from '../../stores/character'
import { useCodexStore } from '../../stores/codex'
import { useLocationStore } from '../../stores/location'
import { useStateCardStore } from '../../stores/state-card'
import { buildEntityRenamePreview, executeEntityRename, listRenamableEntities, undoEntityRename, type EntityRenamePreview, type EntityRenameTarget, type EntityRenameUndoPatch, type RenamableEntity, type RenamableEntityKind } from '../../lib/editor/entity-rename'
import { useDialog } from '../shared/Dialog'
import { useToast } from '../shared/Toast'

interface Props {
  projectId: number
  onSelectOutlineNode: (outlineNodeId: number) => void
}

const KIND_LABELS = (ownedLocale: LangCode): Record<RenamableEntityKind, string> => ({
  character: editorUiTextV1(ownedLocale, 'EntityRenamePanel_c47b54e8'),
  location: editorUiTextV1(ownedLocale, 'EntityRenamePanel_253ac66f'),
  codexEntry: editorUiTextV1(ownedLocale, 'EntityRenamePanel_aad9c1ad'),
})

function formatTime(ts: number): string {
  const date = new Date(ts)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function entityKey(entity: RenamableEntity): string {
  return `${entity.kind}:${entity.id}`
}

function parseEntityKey(value: string): EntityRenameTarget | null {
  const [kind, rawId] = value.split(':')
  const id = Number(rawId)
  if (!['character', 'location', 'codexEntry'].includes(kind) || !Number.isFinite(id)) return null
  return { kind: kind as RenamableEntityKind, id }
}

export default function EntityRenamePanel({ projectId, onSelectOutlineNode }: Props) {
  useTranslation()

  const dialog = useDialog()
  const { toast } = useToast()
  const createSnapshot = useBackupStore(state => state.createSnapshot)
  const loadChapters = useChapterStore(state => state.loadAll)
  const loadCharacters = useCharacterStore(state => state.loadAll)
  const loadLocations = useLocationStore(state => state.loadAll)
  const loadCodex = useCodexStore(state => state.loadExisting)
  const loadStateCards = useStateCardStore(state => state.loadAll)
  const [roots, setRoots] = useState<Project>()
  useEffect(() => {
    setRoots(undefined)
    const subscription = liveQuery(async () => await db.projects.get(projectId)).subscribe({
      next: setRoots,
      error: cause => { setRoots(undefined); toast('error', editorUiTextV1(getLang(), 'EntityRenamePanel_98cac3ea', { p0: String(String(cause)) })) },
    })
    return () => subscription.unsubscribe()
  }, [projectId, toast])
  const scope = useMemo<WorkspaceScope | null>(() => roots?.id === projectId && roots.activeWorldId != null && roots.activeWorkId != null
    ? { projectId, worldId: roots.activeWorldId, workId: roots.activeWorkId } : null,
  [projectId, roots?.id, roots?.activeWorldId, roots?.activeWorkId])
  const requestVersion = useRef(0)
  const invalidateRequest = () => { requestVersion.current++ }
  const currentScopeRef = useRef(scope)
  currentScopeRef.current = scope
  const isCurrent = (owner: WorkspaceScope) => {
    const current = currentScopeRef.current
    return current?.projectId === owner.projectId && current.worldId === owner.worldId && current.workId === owner.workId
  }

  const [entities, setEntities] = useState<RenamableEntity[]>([])
  const [selectedKey, setSelectedKey] = useState('')
  const [newName, setNewName] = useState('')
  const [preview, setPreview] = useState<EntityRenamePreview | null>(null)
  const [undoPatch, setUndoPatch] = useState<EntityRenameUndoPatch | null>(null)
  const [activity, setActivity] = useState<'preview' | 'write' | null>(null)
  const busy = activity !== null

  const selected = useMemo(
    () => entities.find(entity => entityKey(entity) === selectedKey) ?? null,
    [entities, selectedKey],
  )

  const refreshEntities = async (owner: WorkspaceScope) => {
    const next = await listRenamableEntities(owner)
    if (isCurrent(owner)) setEntities(next)
    return next
  }

  const refreshProjectStores = async (owner: WorkspaceScope) => {
    if (!isCurrent(owner)) return
    await Promise.all([
      loadChapters(owner),
      loadCharacters(owner),
      loadLocations(owner),
      loadCodex(owner),
      loadStateCards(owner),
    ])
  }

  useEffect(() => {
    let active = true
    setEntities([])
    setNewName('')
    setSelectedKey('')
    setPreview(null)
    setActivity(null)
    if (!scope) return
    void listRenamableEntities(scope)
      .then(items => {
        if (active) setEntities(items)
      })
      .catch(error => {
        if (active) toast('error', editorUiTextV1(getLang(), 'EntityRenamePanel_0c57d422', { p0: String(error instanceof Error ? editorFailureTextV1(getLang(), error) : String(error)) }))
      })
    return () => {
      active = false
      invalidateRequest()
    }
  }, [scope, toast])

  // Scope switches and edits supersede pending previews and confirmations.
  const beginRequest = () => {
    const version = ++requestVersion.current
    return () => version === requestVersion.current
  }

  const invalidatePreview = () => {
    invalidateRequest()
    setPreview(null)
    setActivity(null)
  }

  const buildPreview = async () => {
    const ownedRequestLocale = getLang()

    if (!scope) return
    const owner = scope
    const target = parseEntityKey(selectedKey)
    if (!target) {
      toast('error', editorUiTextV1(ownedRequestLocale, 'EntityRenamePanel_74ec1579'))
      return
    }
    if (!newName.trim()) {
      toast('error', editorUiTextV1(ownedRequestLocale, 'EntityRenamePanel_7b69cb86'))
      return
    }
    const current = beginRequest()
    setActivity('preview')
    try {
      await flushPendingEditsV1()
      const next = await buildEntityRenamePreview(owner, target, newName)
      if (current() && isCurrent(owner)) setPreview(next)
    } catch (error) {
      if (current()) toast('error', editorUiTextV1(ownedRequestLocale, 'EntityRenamePanel_4f7dd1a2', { p0: String(error instanceof Error ? editorFailureTextV1(ownedRequestLocale, error) : String(error)) }))
    } finally {
      if (current()) setActivity(null)
    }
  }

  const applyRename = async () => {
    const ownedRequestLocale = getLang()

    if (!preview || preview.blockers.length || !isCurrent(preview.scope)) return
    const current = beginRequest()
    const ok = await dialog.confirm({
      title: editorDialogNoticeV1(editorNoticeV1('EntityRenamePanel_1f4a0818', { p0: String(preview.entity.name), p1: String(preview.newName) }), getLang),
      message: editorDialogNoticeV1([
        editorNoticeV1('EntityRenamePanel_cae11c9f', { p0: String(preview.chapterReplacementCount), p1: String(preview.changes.filter(change => change.target !== 'chapters').length) }),
        editorNoticeV1('EntityRenamePanel_5693d0cd', { p0: String(preview.manualReview.length) }),
        editorNoticeV1('EntityRenamePanel_21d05890'),
      ].join('\n'), getLang),
      confirmText: editorDialogNoticeV1(editorNoticeV1('EntityRenamePanel_348d808a'), getLang),
      cancelText: editorDialogNoticeV1(editorNoticeV1('ChapterEditorToolbar_2cd0f3be'), getLang),
      tone: 'danger',
    })
    if (!ok || !current()) return

    setActivity('write')
    try {
      await flushPendingEditsV1()
      if (!current()) return
      const result = await executeEntityRename({
        projectId,
        scope: preview.scope,
        entity: { kind: preview.entity.kind, id: preview.entity.id },
        newName: preview.newName,
        expectedBaseline: preview.baseline,
        createSnapshot,
        label: editorUiTextV1(ownedRequestLocale, 'EntityRenamePanel_f7e92b18', { p0: String(formatTime(Date.now())) }),
      })
      if (!current() || !isCurrent(preview.scope)) return
      setUndoPatch(result.undoPatch)
      await refreshProjectStores(preview.scope)
      const next = await refreshEntities(preview.scope)
      if (!current() || !isCurrent(preview.scope)) return
      const renamed = next.find(entity =>
        entity.kind === preview.entity.kind && entity.id === preview.entity.id,
      )
      setSelectedKey(renamed ? entityKey(renamed) : '')
      setNewName('')
      setPreview(null)
      toast('success', editorUiTextV1(ownedRequestLocale, 'EntityRenamePanel_e8c0f4fc', { p0: String(result.changedRecords), p1: String(result.chapterReplacements) }))
    } catch (error) {
      if (current()) toast('error', editorUiTextV1(ownedRequestLocale, 'EntityRenamePanel_bca8618c', { p0: String(error instanceof Error ? editorFailureTextV1(ownedRequestLocale, error) : String(error)) }))
    } finally {
      if (current()) setActivity(null)
    }
  }

  const undoRename = async () => {
    const ownedRequestLocale = getLang()

    if (!undoPatch || !isCurrent(undoPatch.scope)) return
    const current = beginRequest()
    const ok = await dialog.confirm({
      title: editorDialogNoticeV1(editorNoticeV1('EntityRenamePanel_d217d996'), getLang),
      message: editorDialogNoticeV1([
        editorNoticeV1('EntityRenamePanel_3c48ac96', { p0: String(undoPatch.newName), p1: String(undoPatch.oldName) }),
        editorNoticeV1('EntityRenamePanel_f0e28d0f'),
      ].join('\n'), getLang),
      confirmText: editorDialogNoticeV1(editorNoticeV1('EntityRenamePanel_cbc6a1e3'), getLang),
      cancelText: editorDialogNoticeV1(editorNoticeV1('ChapterEditorToolbar_2cd0f3be'), getLang),
      tone: 'danger',
    })
    if (!ok || !current()) return
    setActivity('write')
    try {
      await flushPendingEditsV1()
      if (!current()) return
      await undoEntityRename(undoPatch)
      if (!current() || !isCurrent(undoPatch.scope)) return
      await refreshProjectStores(undoPatch.scope)
      await refreshEntities(undoPatch.scope)
      if (!current() || !isCurrent(undoPatch.scope)) return
      setSelectedKey('')
      setNewName('')
      setPreview(null)
      setUndoPatch(null)
      toast('success', editorUiTextV1(ownedRequestLocale, 'EntityRenamePanel_fd9e4c43'))
    } catch (error) {
      if (current()) toast('error', editorUiTextV1(ownedRequestLocale, 'FindReplacePanel_7bbc5a26', { p0: String(error instanceof Error ? editorFailureTextV1(ownedRequestLocale, error) : String(error)) }))
    } finally {
      if (current()) setActivity(null)
    }
  }

  return (
    <div className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-3">
        <div className="grid gap-2 md:grid-cols-2">
          <label className="space-y-1">
            <span className="text-[11px] text-text-muted">{editorUiTextV1(getLang(), 'EntityRenamePanel_7266389c')}</span>
            <select
              value={selectedKey}
              disabled={activity === 'write'}
              onChange={event => {
                setSelectedKey(event.target.value)
                setNewName('')
                invalidatePreview()
              }}
              className="w-full rounded-md border border-border bg-bg-base px-3 py-2 text-sm text-text-primary outline-none focus:border-accent"
            >
              <option value="">{editorUiTextV1(getLang(), 'EntityRenamePanel_98c03c1e')}</option>
              {entities.map(entity => (
                <option key={entityKey(entity)} value={entityKey(entity)}>
                  {KIND_LABELS(getLang())[entity.kind]} · {entity.label}（{entity.detail}）
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-text-muted">{editorUiTextV1(getLang(), 'EntityRenamePanel_92ddb51d')}</span>
            <input
              value={newName}
              onChange={event => {
                setNewName(event.target.value)
                invalidatePreview()
              }}
              placeholder={selected ? editorUiTextV1(getLang(), 'EntityRenamePanel_b5a7e84a', { p0: String(selected.name) }) : editorUiTextV1(getLang(), 'EntityRenamePanel_95444a12')}
              disabled={!selected || activity === 'write'}
              className="w-full rounded-md border border-border bg-bg-base px-3 py-2 text-sm text-text-primary outline-none focus:border-accent disabled:opacity-50"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void buildPreview()}
            disabled={busy || !scope || !selected || !newName.trim()}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-elevated px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary disabled:opacity-50"
          >
            <Eye className="h-3.5 w-3.5" /> {editorUiTextV1(getLang(), 'EntityRenamePanel_77a04454')}</button>
          {preview && !preview.blockers.length && (
            <button
              onClick={() => void applyRename()}
              disabled={busy || !isCurrent(preview.scope)}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> {editorUiTextV1(getLang(), 'EntityRenamePanel_348d808a')}</button>
          )}
          {undoPatch && (
            <button
              onClick={() => void undoRename()}
              disabled={busy || !isCurrent(undoPatch.scope)}
              className="inline-flex items-center gap-1.5 rounded-md border border-warning/40 bg-warning/10 px-3 py-1.5 text-xs text-warning hover:bg-warning/20 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> {editorUiTextV1(getLang(), 'EntityRenamePanel_406305d5')}</button>
          )}
        </div>

        <div className="rounded-lg border border-border bg-bg-base p-3 text-[11px] leading-5 text-text-muted">
          <p>{editorUiTextV1(getLang(), 'EntityRenamePanel_634bf488')}</p>
          <p>{editorUiTextV1(getLang(), 'EntityRenamePanel_95c4236e')}</p>
        </div>

        {preview && (
          <div className="space-y-2">
            {preview.blockers.map(blocker => (
              <div key={blocker} className="flex gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{blocker}</span>
              </div>
            ))}
            {!preview.blockers.length && (
              <div className="flex gap-2 rounded-lg border border-success/30 bg-success/10 p-3 text-xs text-success">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{editorUiTextV1(getLang(), 'EntityRenamePanel_cfcedf79')}</span>
              </div>
            )}
            {preview.warnings.map(warning => (
              <div key={warning} className="flex gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{warning}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <aside className="rounded-lg border border-border bg-bg-base p-3">
        <p className="mb-2 text-xs font-medium text-text-secondary">{editorUiTextV1(getLang(), 'EntityRenamePanel_0ce4c40f')}</p>
        {!preview && <p className="py-8 text-center text-xs text-text-muted">{editorUiTextV1(getLang(), 'EntityRenamePanel_a898f965')}</p>}
        {preview && (
          <div className="max-h-80 space-y-3 overflow-y-auto pr-1 text-[11px]">
            <section>
              <p className="font-medium text-text-secondary">{editorUiTextV1(getLang(), 'ChapterEditor_d661c3d9')}</p>
              <p className="text-text-muted">{preview.chapterReplacementCount} {editorUiTextV1(getLang(), 'FindReplacePanel_ec8ba123')}{preview.chapterMatches.length} {editorUiTextV1(getLang(), 'ChapterEditorToolbar_7b5a5d75')}</p>
              {preview.chapterMatches.map(match => (
                <button
                  key={match.chapterId}
                  onClick={() => onSelectOutlineNode(match.outlineNodeId)}
                  className="mt-1 block w-full truncate text-left text-accent hover:underline"
                >
                  {match.title} · {match.count} {editorUiTextV1(getLang(), 'FindReplacePanel_34ee554a')}</button>
              ))}
            </section>
            <section>
              <p className="font-medium text-text-secondary">{editorUiTextV1(getLang(), 'EntityRenamePanel_30036b3c')}</p>
              {preview.structuredCounts.map(item => (
                <p key={item.label} className="text-text-muted">{item.label} · {item.count} {editorUiTextV1(getLang(), 'ChapterEditor_f004f1d8')}</p>
              ))}
            </section>
            <section>
              <p className="font-medium text-text-secondary">{editorUiTextV1(getLang(), 'EntityRenamePanel_48786639')}{preview.manualReview.length} {editorUiTextV1(getLang(), 'ChapterEditor_f004f1d8')}</p>
              {preview.manualReview.slice(0, 12).map((item, index) => (
                <p key={`${item.source}-${item.label}-${index}`} className="mt-1 text-text-muted">
                  {item.source} · {item.label}：{item.detail}
                </p>
              ))}
              {preview.manualReview.length > 12 && (
                <p className="mt-1 text-text-muted">{editorUiTextV1(getLang(), 'FindReplacePanel_268ec690')}{preview.manualReview.length - 12} {editorUiTextV1(getLang(), 'EntityRenamePanel_a2e6dacd')}</p>
              )}
            </section>
          </div>
        )}
      </aside>
    </div>
  )
}
