import { useProjectLoadError } from '../../i18n/project-message-state'
import { useProjectCopy } from '../../i18n/project-copy-react'
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback, preserveProjectUiMessage, useProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import { Library, Upload } from 'lucide-react'
import { useReferenceStore } from '../../stores/reference'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import type { Project, Reference, ReferenceType } from '../../lib/types'
import { useDialog } from '../shared/Dialog'
import ReferenceDetailCard from './ReferenceDetailCard'
import {
  REFERENCE_GLYPH_COLORS,
  REFERENCE_TYPE_CONFIG,
} from './reference-view'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'

// ── 常量 ─────────────────────────────────────────────────────────

interface Props {
  project: Project
  initialReferenceId?: number | null
}

// ── 主面板 ─────────────────────────────────────────────────────────

export default function ReferencePanel({ project, initialReferenceId }: Props) {
  const copy = useProjectCopy()
  const dialog = useDialog()
  const { references, loadAll, updateReference, deleteReference, loadError: originalError, loadErrorCause } = useReferenceStore()
  const loadError = useProjectLoadError(originalError, loadErrorCause)
  const [navigationError, setNavigationError] = useProjectMessageState('')
  const [filter, setFilter] = useState<ReferenceType | 'all'>('all')
  const [selected, setSelected] = useState<number | null>(null)

  useEffect(() => { void loadAll({ projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! }).catch(() => undefined) }, [project.id, project.activeWorldId, project.activeWorkId, loadAll])
  const guarded = async (action: () => void | Promise<void>) => {
    try { await flushPendingEditsV1(); await action(); setNavigationError('') }
    catch (error) {
      setNavigationError(preserveProjectUiMessage(error, error instanceof Error
        ? error.message : new SfFeedbackText('/source_e1ae6a6812a417b1cc5d9341', '参考输入尚未保存。')))
    }
  }

  const displayed = filter === 'all'
    ? references
    : references.filter(r => r.type === filter)

  const storyCount = references.filter(r => r.type === 'story').length
  const styleCount = references.filter(r => r.type === 'style').length
  const importedCount = references.filter(r => r.importedData).length

  const selectedRef = references.find(r => r.id === selected)
  const targetRef = references.find(reference => reference.id === initialReferenceId) ?? null

  useEffect(() => {
    if (!targetRef) return
    setFilter(targetRef.type)
    setSelected(targetRef.id ?? null)
  }, [targetRef])
  useInitialRecordTarget(
    initialReferenceId,
    displayed.some(reference => reference.id === initialReferenceId),
  )

  const handleDelete = async (ref: Reference) => {
    const ok = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_d3431f3c433a8f2bbcd12502",`删除「${sfFeedbackP0}」？`,{p0:sfFeedbackP0}))(`${(ref.title)}`)),
      message: renderSfFeedback(new SfFeedbackText("/source_278c3b3d3804e7898cbbbac8", '此操作不可恢复。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_8b419ccfd7946b7829bd38fb",'删除')),
      tone: 'danger',
    })
    if (!ok) return
    await deleteReference(ref.id!)
    if (selected === ref.id) setSelected(null)
  }

  return (
    <div className="flex gap-4">
      {/* 左侧列表 */}
      <div className="w-52 shrink-0 space-y-2">
        {/* 导入提示 */}
        <div className="bg-bg-elevated rounded-lg p-2.5 text-xs text-text-muted"><SfProjectMessage id="/source_745fcd8fd3e082b40ca05ca7" params={{p0: (<Upload className="w-3.5 h-3.5 inline mr-1 text-accent" />)}} /></div>

        {/* 筛选 tabs */}
        <div className="flex gap-1 bg-bg-elevated rounded-lg p-1">
          {([
            ['all', copy.text('/source_d1be592b3d51d16781c3dee9'), references.length],
            ['story', copy.text('/source_2a031ca1f3c959c9daecb639'), storyCount],
            ['style', copy.text('/source_9fcdf28640899c0190541eb7'), styleCount],
            ['historical', copy.text('/source_ed765ef62edc158375a13c2d'), references.filter(r => r.type === 'historical').length],
          ] as const).map(
            ([v, l, c]) => (
              <button
                key={v}
                onClick={() => { void guarded(() => setFilter(v)) }}
                className={`flex-1 text-xs py-1 rounded px-1 transition-colors ${filter === v ? 'bg-accent text-white' : 'text-text-muted hover:text-text-secondary'}`}
              >
                {l} {c > 0 && <span className="opacity-70">({c})</span>}
              </button>
            )
          )}
        </div>

        {importedCount > 0 && (
          <div className="text-[10px] text-text-muted px-1"><SfProjectMessage id="/source_463a202ee78e2e1af5a7cbb7" params={{p0: (importedCount)}} /></div>
        )}

        {/* 列表 */}
        <div className="space-y-0.5 max-h-[calc(100vh-320px)] overflow-y-auto">
          {displayed.length === 0 && (
            <div className="text-center text-text-muted text-sm py-8">
              <Library className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p><SfProjectMessage id="/source_f771b0ad328e37108b119205" /></p>
            </div>
          )}
          {displayed.map((ref, i) => {
            const cfg = REFERENCE_TYPE_CONFIG[ref.type]
            const active = selected === ref.id
            const hasImported = !!ref.importedData
            const colorClass = REFERENCE_GLYPH_COLORS[i % REFERENCE_GLYPH_COLORS.length]
            return (
              <button
                key={ref.id}
                {...initialRecordTargetAttributes(ref.id === initialReferenceId, ref.id)}
                onClick={() => { void guarded(() => setSelected(active ? null : ref.id!)) }}
                className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left transition-all ${
                  active
                    ? 'bg-accent/8 border-l-2 border-accent'
                    : 'hover:bg-bg-hover border-l-2 border-transparent'
                } ${ref.id === initialReferenceId ? INITIAL_RECORD_TARGET_CLASS : ''}`}
              >
                <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${colorClass}`}>
                  {ref.title.charAt(0)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium truncate ${active ? 'text-accent' : 'text-text-primary'}`}>{ref.title}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <span className={`text-[10px] px-1 py-0.5 rounded border ${cfg.color}`}>
                      {cfg.label}
                    </span>
                    {hasImported && (
                      <span className="text-[10px] px-1 py-0.5 rounded border border-blue-400/30 text-blue-400 bg-blue-400/10">
                        <SfProjectMessage2 id="/source_94a86172c9480ac714be9885" /></span>
                    )}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* 右侧详情 */}
      <div className="flex-1 min-w-0">
        {(navigationError || loadError) && <p role="alert" className="mb-3 text-sm text-error">{navigationError || loadError}
          {loadError && <button type="button" className="ml-2 underline" onClick={() => { void guarded(() => loadAll({ projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! })) }}><SfProjectMessage id="/source_fa6c015601477fd21999f332" /></button>}
        </p>}
        {selectedRef ? (
          <ReferenceDetailCard
            key={selectedRef.id}
            reference={selectedRef}
            referenceIndex={references.findIndex(r => r.id === selectedRef.id)}
            onUpdate={(data, confirmation) => {
              if (selectedRef?.id) {
                const scope = { projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! }
                return confirmation ? updateReference(selectedRef.id, data, { scope, expected: selectedRef, confirmation })
                  : updateReference(selectedRef.id, data, { scope, expected: selectedRef })
              }
              return Promise.reject(new SfProjectCopyError("/source_0bb180ee350eb45086e19980", '参考已不可编辑，输入尚未保存。'))
            }}
            onDelete={() => { void guarded(() => handleDelete(selectedRef)) }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-64 text-text-muted text-sm gap-3">
            <Library className="w-12 h-12 opacity-20" />
            <p><SfProjectMessage id="/source_d26858acae1f4d9a54086dec" /></p>
            <div className="text-xs text-text-muted/60 text-center max-w-xs space-y-0.5">
              <p><SfProjectMessage id="/source_a388ce56e060a9b654e361f6" params={{p0: (<span className="text-accent"><SfProjectMessage id="/source_1a46a577f406d92cd318ede6" /></span>)}} /></p>
              <p><SfProjectMessage id="/source_0b55d9a5de562cb6f6286bda" params={{p0: (<span className="text-purple-400"><SfProjectMessage id="/source_458113a12520256326c16c89" /></span>)}} /></p>
              <p><SfProjectMessage id="/source_3690df954b9fadd7b29fd6a3" params={{p0: (<span className="text-amber-500"><SfProjectMessage id="/source_cd6e4d84ed8423cd49928bab" /></span>)}} /></p>
              <p><SfProjectMessage id="/source_39aa947ddb741c47b7198cad" params={{p0: (<span className="text-blue-400"><SfProjectMessage id="/source_aa482998fbab8e47055364fc" /></span>)}} /></p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
