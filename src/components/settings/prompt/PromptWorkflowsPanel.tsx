import WorkflowFailure from './WorkflowFailure'
import { useWorkflowTranslation, workflowUiText, workflowUiNotice, workflowUiFailure } from '../../../i18n/use-workflow-ui'
import { useTranslation } from '../../../i18n'
import { builtinWorkflowView, resolveBuiltinWorkflow } from '../../../i18n/builtin-workflows'
import WorkflowInitializationNotice from './WorkflowInitializationNotice'
import { promptUiFailure } from '../../../i18n/use-prompt-library'
import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { useWorldGroupStore } from '../../../stores/world-group'
import { previewLegacyWorkflowMigrationV1, migrateLegacyWorkflowV1 } from '../../../lib/node-authoring/legacy-workflow-migration'
import type { PromptWorkflow } from '../../../lib/types/workflow'
import {
  Play, Trash2, Copy, ArrowRight,
  Upload, Download, Plus, Edit3,
} from 'lucide-react'
import { useWorkflowStore } from '../../../stores/workflow'
import type { Project, PromptWorkflowStep } from '../../../lib/types'
import WorkflowEditor from './WorkflowEditor'
import WorkflowRunner from './WorkflowRunner'
import { useDialog } from '../../shared/Dialog'
import { useToast } from '../../shared/Toast'
import {
  parseImportedWorkflows,
  serializeWorkflows,
} from '../../../lib/workflow/import-export'
import { createLinearWorkflowGraph } from '../../../lib/workflow/graph'

interface Props {
  project?: Project
}

/** 工作流面板：列表 + Runner / Editor（同一面板切换视图） */
export default function PromptWorkflowsPanel({ project }: Props = {}) {
  const { t } = useTranslation()
  const { lang, wt } = useWorkflowTranslation()
  const dialog = useDialog()
  const navigate = useNavigate()
  const [experimental, setExperimental] = useState(false)
  const [migration, setMigration] = useState<PromptWorkflow | null>(null)
  const [converting, setConverting] = useState(false)
  const migrationView = migration ? builtinWorkflowView(migration, lang).workflow : null
  const migrationState = (() => {
    try { return { preview: migrationView ? previewLegacyWorkflowMigrationV1(migrationView, lang) : null, failure: null as unknown } }
    catch (failure) { return { preview: null, failure } }
  })()
  const migrationPreview = migrationState.preview
  const convert = async () => {
    if (!migration || !project?.id || converting) return
    setConverting(true)
    try {
      await migrateLegacyWorkflowV1(migration, project.id, project.enableMultiWorld ? useWorldGroupStore.getState().activeGroupId : null, lang)
      setMigration(null); toast.success(workflowUiNotice('converted'))
      navigate(`/workspace/${project.id}?module=visual-workflows`)
    } catch (error) { toast.error(workflowUiFailure(error)) } finally { setConverting(false) }
  }
  const toast = useToast()
  const originals = useWorkflowStore(s => s.workflows)
  const loaded = useWorkflowStore(s => s.loaded)
  const views = useMemo(() => new Map(originals.map(row => [row.id, builtinWorkflowView(row, lang)])), [originals, lang])
  const workflows = originals.map(row => views.get(row.id)?.workflow ?? { ...row,
    name: t('workflowLibrary.translationUnavailableName', { id: row.assetId ?? String(row.id) }),
    description: views.get(row.id)!.issue!, steps: [] })
  const cloneWorkflow = useWorkflowStore(s => s.clone)
  const removeWorkflow = useWorkflowStore(s => s.remove)
  const saveWorkflow = useWorkflowStore(s => s.save)
  const reloadWorkflows = useWorkflowStore(s => s.reload)
  const initWorkflows = useWorkflowStore(s => s.init)

  const [runningId, setRunningId] = useState<number | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { void initWorkflows().catch(() => { /* The initialization notice retains the failure. */ }) }, [initWorkflows])

  const handleExportAll = () => {
    try {
      const blob = new Blob([serializeWorkflows(originals.map(row => resolveBuiltinWorkflow(row, lang)))], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `storyforge-workflows-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a); a.click(); document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (cause) { toast.error(promptUiFailure('exportFailed', cause)) }
  }

  const handleImportClick = () => fileInputRef.current?.click()

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const data = JSON.parse(text)
      const now = Date.now()
      let count = 0
      for (const imported of parseImportedWorkflows(data, now)) {
        await saveWorkflow(imported)
        count++
      }
      await reloadWorkflows()
      toast.success(workflowUiNotice('importSuccess', { count }))
    } catch (err) {
      toast.error(workflowUiFailure(err))
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleNew = async () => {
    const now = Date.now()
    const steps: PromptWorkflowStep[] = []
    const id = await saveWorkflow({
      scope: 'user',
      name: wt('newName'),
      description: '',
      steps,
      graph: createLinearWorkflowGraph(steps),
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    })
    setEditingId(id)
  }

  const handleRemove = async (id: number, name: string) => {
    const ok = await dialog.confirm({
      title: workflowUiText('deleteTitle', { name }),
      message: workflowUiText('deleteWarning'),
      confirmText: workflowUiText('delete'),
      tone: 'danger',
    })
    if (ok) { try { await removeWorkflow(id) } catch (cause) { toast.error(workflowUiFailure(cause)) } }
  }

  if (runningId !== null) {
    const wf = originals.find(w => w.id === runningId)
    if (!wf) {
      setRunningId(null)
      return null
    }
    return <WorkflowRunner workflow={wf} project={project} onClose={() => setRunningId(null)} />
  }

  if (editingId !== null) {
    const wf = originals.find(w => w.id === editingId)
    if (!wf) {
      setEditingId(null)
      return null
    }
    return <WorkflowEditor workflow={wf} onClose={() => setEditingId(null)} />
  }

  return (
    <div className="p-5 space-y-3">
      <WorkflowInitializationNotice />
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-text-primary mb-1">{wt('title')}</h2>
          <p className="text-sm text-text-muted">
            {wt('intro')}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            disabled={!loaded} onClick={() => { void handleNew().catch(cause => toast.error(workflowUiFailure(cause))) }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent/10 text-accent text-xs rounded hover:bg-accent/20"
          >
            <Plus className="w-3.5 h-3.5" /> {wt('new')}
          </button>
          <button
            disabled={!loaded} onClick={handleImportClick}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-hover text-text-primary text-xs rounded hover:bg-bg-elevated"
          >
            <Upload className="w-3.5 h-3.5" /> {wt('import')}
          </button>
          <button
            onClick={handleExportAll}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-hover text-text-primary text-xs rounded hover:bg-bg-elevated"
          >
            <Download className="w-3.5 h-3.5" /> {wt('exportAll')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-text-muted"><input type="checkbox" checked={experimental} onChange={event => setExperimental(event.target.checked)} />{wt('experimental')}</label>
      {migrationState.failure != null && <section className="space-y-2 rounded border border-border p-3"><WorkflowFailure cause={migrationState.failure} /><button disabled={converting} onClick={() => setMigration(null)}>{wt('closePreview')}</button></section>}
      {migration && migrationView && migrationPreview && <section className="space-y-2 rounded border border-border p-3" aria-label={wt('conversionPreview')}><h3>{wt('previewTitle', { name: migrationView.name })}</h3><p className="text-xs">{wt('conversionHelp')}</p>{migrationPreview.mappings.map(item => <p key={item} className="text-xs">{item}</p>)}{migrationPreview.issues.map(item => <p key={item} role="alert" className="text-xs text-warning">{item}</p>)}<div className="flex gap-3"><button disabled={converting || !!migrationPreview.issues.length || !project?.id} onClick={() => void convert()} className="text-accent disabled:opacity-40">{wt('confirmConvert')}</button><button disabled={converting} onClick={() => setMigration(null)}>{wt('closePreview')}</button></div>{!project?.id && <p>{wt('enterWork')}</p>}</section>}
      {workflows.length === 0 ? (
        <div className="text-center py-12 text-text-muted text-sm">{wt(loaded ? 'empty' : 'loading')}</div>
      ) : (
        <div className="space-y-2">
          {workflows.map(w => (
            <div key={w.id} className="bg-bg-surface border border-border rounded-xl p-4">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-text-primary truncate">{w.name}</h3>
                    {w.scope === 'system'
                      ? <span className="text-[10px] px-1.5 py-0.5 rounded bg-warning/15 text-warning">{wt('system')}</span>
                      : <span className="text-[10px] px-1.5 py-0.5 rounded bg-info/15 text-info">{wt('mine')}</span>}
                    {w.isDefault && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/15 text-accent">★ {wt('default')}</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-text-secondary">{w.description}</p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button type="button" disabled={!loaded || !views.get(w.id)?.workflow} onClick={() => setMigration(originals.find(row => row.id === w.id)!)} className="px-2 py-1 text-xs text-accent">{wt('convert')}</button>
                  <button
                    disabled={!loaded || !experimental || !views.get(w.id)?.workflow}
                    type="button"
                    aria-label={wt('runNamed', { name: w.name })}
                    onClick={() => setRunningId(w.id!)}
                    className="flex items-center gap-1 px-3 py-1.5 bg-accent text-white text-xs rounded hover:bg-accent-hover"
                  >
                    <Play className="w-3 h-3" /> {wt('run')}
                  </button>
                  {w.scope === 'user' && (
                    <button
                      type="button"
                      aria-label={wt('editNamed', { name: w.name })}
                      onClick={() => setEditingId(w.id!)}
                      className="p-1.5 text-text-muted hover:text-text-primary"
                      title={wt('edit')}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={wt('cloneNamed', { name: w.name })}
                    disabled={!loaded || !views.get(w.id)?.workflow}
                    onClick={() => { void cloneWorkflow(w.id!).catch(cause => toast.error(promptUiFailure('cloneFailed', cause))) }}
                    className="p-1.5 text-text-muted hover:text-text-primary"
                    title={wt('clone')}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  {w.scope === 'user' && (
                    <button
                      type="button"
                      aria-label={wt('deleteNamed', { name: w.name })}
                      onClick={() => { void handleRemove(w.id!, w.name) }}
                      className="p-1.5 text-text-muted hover:text-error"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* 步骤预览 */}
              <div className="flex items-center gap-1 flex-wrap mt-2">
                {w.steps.map((s, i) => (
                  <span key={s.stepId} className="flex items-center gap-1 text-xs">
                    <span className="px-2 py-0.5 bg-bg-elevated text-text-secondary rounded">
                      {i + 1}. {s.label}
                    </span>
                    {i < w.steps.length - 1 && <ArrowRight className="w-3 h-3 text-text-muted" />}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-xs text-text-muted">
                {wt('summary', { steps: w.steps.length, confirm: w.steps.filter(s => s.userConfirmRequired).length })}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
