import { renderProjectUiMessage as renderSfNativeFailure, preserveProjectUiMessage as preserveSfNativeFailure } from "../../i18n/project-message-state"
import { useTranslation, getLang } from '../../i18n'
import { powerTranslator, powerMessage, powerFailureText } from '../../i18n/power-authoring'
import MasterFailure from '../agent/MasterFailure'
import { PowerAuthoringButtonV1 } from './PowerAuthoringControls'
import { inputAreaLayoutV1 } from '../../lib/input-area-layout'
import { useEffect, useMemo, useState, useRef, useContext } from 'react'
import { GitBranch, Plus, Trash2 } from 'lucide-react'
import type { Project } from '../../lib/types'
import {
  cultivationStageTiers,
  stringifyCultivationStages,
  validateCultivationStages,
  type CultivationStage,
  type CultivationSystem,
} from '../../lib/types/cultivation'
import { useCultivationStore, type CultivationSaveOptionsV1 } from '../../stores/cultivation'
import { decodePowerStagesStrictV1 } from '../../lib/cultivation/power-authoring-contract'
import type { LocalSaveAckV1, LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import { AuthorRecordSaveScopeV1, useAuthorRecordSavesV1 } from '../shared/AuthorRecordSaveScope'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import ScopedWorldAuthoringBoundary from '../world-group/ScopedWorldAuthoringBoundary'
import { useWorldGroupStore } from '../../stores/world-group'
import { useDialog } from '../shared/Dialog'
import { useToast } from '../shared/Toast'
import { InlineInput, InlineTextarea } from '../shared/InlineEdit'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'

function nextStageId(): string {
  return `stage-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

interface Props { project: Project; resizableInputs?: boolean; initialSystemId?: number | null }
export default function CultivationSystemsPanel(props: Props) {
  const activeGroupId = useWorldGroupStore(state => state.activeGroupId)
  const admitted = useContext(AuthorRecordSaveScopeV1) !== null
  return <ScopedWorldAuthoringBoundary project={props.project} activeGroupId={activeGroupId}>
    {view => <AuthorRecordSaveScopeV1.Provider value={admitted ? { projectId: view.project.id!, worldId: view.project.activeWorldId!, workId: view.project.activeWorkId! } : null}>
      <ScopedCultivationSystemsPanel {...props} {...view} />
    </AuthorRecordSaveScopeV1.Provider>}
  </ScopedWorldAuthoringBoundary>
}
function inspectStages(raw: string) {
  try { return { stages: decodePowerStagesStrictV1(raw), error: '' } }
  catch (cause) { return { stages: [] as CultivationStage[], error: cause instanceof Error ? cause.message : String(cause) } }
}
function ScopedCultivationSystemsPanel({ project, initialSystemId, resizableInputs = false, activeGroupId }: Props & { activeGroupId: number | null }) {
  const { lang } = useTranslation(), t = powerTranslator(lang)
  const dialog = useDialog()
  const toast = useToast()
  const { systems, loadAll, addSystem, updateSystem, deleteSystem, loading, loadError, loadedScope } = useCultivationStore()
  const scope = useMemo(() => ({ projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! }), [project.id, project.activeWorldId, project.activeWorkId])
  const ready = !loading && !loadError && loadedScope?.projectId === scope.projectId && loadedScope.worldId === scope.worldId && loadedScope.workId === scope.workId
  const groups = useWorldGroupStore(state => state.groups)
  const [selectedId, setSelectedId] = useState<number | null>(null)

  useEffect(() => { void loadAll(scope).catch(() => undefined) }, [loadAll, scope])

  const activeBelongsToProject = groups.some(group =>
    group.projectId === project.id && group.id === activeGroupId)
  const worldGroupId = project.enableMultiWorld
    ? (activeBelongsToProject ? activeGroupId! : undefined)
    : null
  // Preloads can move the shared store before the boundary receives its new
  // props. Keep the original disabled editor mounted until its draft flushes.
  const retained = useRef<CultivationSystem[]>([])
  if (ready) retained.current = systems
  const displaySystems = ready ? systems : retained.current
  const scoped = useMemo(() => worldGroupId === undefined ? [] : displaySystems.filter(system => (system.worldGroupId ?? null) === worldGroupId), [displaySystems, worldGroupId])
  const selected = scoped.find(system => system.id === selectedId) ?? scoped[0] ?? null

  useEffect(() => {
    if (selected?.id !== selectedId) setSelectedId(selected?.id ?? null)
  }, [selected, selectedId])
  useEffect(() => {
    if (scoped.some(system => system.id === initialSystemId)) setSelectedId(initialSystemId ?? null)
  }, [initialSystemId, scoped])
  useInitialRecordTarget(initialSystemId, selected?.id === initialSystemId)

  const guarded = async (action: () => void | Promise<void>) => {
    try { await flushPendingEditsV1(); await action() }
    catch (cause) { toast.error({ render: () => powerFailureText(getLang(), cause) }) }
  }
  const handleAdd = async () => {
    if (worldGroupId === undefined) {
      toast.error({ render: powerMessage('worldNotReady') })
      return
    }
    const name = (await dialog.prompt({
      title: powerMessage('addSystemTitle'),
      placeholder: powerMessage('systemPlaceholder'),
    }))?.trim()
    if (!name) return
    const id = await addSystem({
      projectId: project.id!,
      worldGroupId,
      name,
      description: '',
      stages: '[]',
    }, scope)
    setSelectedId(id)
  }

  const handleDelete = async (system: CultivationSystem) => {
    if (!await dialog.confirm({
      title: powerMessage('deleteSystemTitle', { name: system.name }),
      message: powerMessage('deleteSystemHelp'),
      confirmText: powerMessage('delete'),
      tone: 'danger',
    })) return
    await deleteSystem(system.id!, scope)
  }

  return (
    <section aria-label={t('systemsAria')} className="mt-8 border-t border-border pt-6">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-accent" />{t('systemsTitle')}</h2>
          <p className="text-xs text-text-muted mt-1">{t('systemsHelp')}</p>
        </div>
        <button
          onClick={() => { void guarded(handleAdd) }}
          disabled={!ready || worldGroupId === undefined}
          className="px-3 py-1.5 text-xs rounded-md bg-accent text-white disabled:opacity-40 inline-flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />{t('addSystem')}</button>
      </div>

      {loadError && <div role="alert" className="mb-3 text-sm text-error"><MasterFailure cause={loadError} message={t('errorLoad')} className="text-sm text-error"/><button type="button" className="ml-3 underline" onClick={() => { void loadAll(scope).catch(() => undefined) }}>{t('reloadSystems')}</button></div>}
      <fieldset disabled={!ready} inert={!ready} className="contents" aria-label={t('readProtection')}>
      {scoped.length === 0 ? (
        <div className="border border-dashed border-border rounded-xl py-10 text-center text-sm text-text-muted">{t('noSystems')}</div>
      ) : (
        <div className="space-y-3 min-w-0">
          <nav aria-label={t('pathsAria')} className="flex gap-2 overflow-x-auto pb-1">
            {scoped.map(system => (
              <button
                key={system.id}
                aria-pressed={selected?.id === system.id}
                {...initialRecordTargetAttributes(system.id === initialSystemId, system.id)}
                onClick={() => { void guarded(() => setSelectedId(system.id!)) }}
                className={`shrink-0 max-w-56 px-3 py-2 rounded-lg text-left text-sm border ${
                  selected?.id === system.id
                    ? 'border-accent/40 bg-accent/10 text-accent'
                    : 'border-transparent hover:bg-bg-hover text-text-secondary'
                } ${system.id === initialSystemId ? INITIAL_RECORD_TARGET_CLASS : ''}`}
              >
                <span className="block truncate">{system.name}</span>
                <span className="text-[10px] text-text-muted">
                  {inspectStages(system.stages).error ? t('repairStages') : t('stageCount', { count: inspectStages(system.stages).stages.length })}
                </span>
              </button>
            ))}
          </nav>
          {selected && (
            <CultivationSystemEditor
              resizableInputs={resizableInputs}
              key={selected.id}
              system={selected}
              onUpdate={(patch, options) => updateSystem(selected.id!, patch, { ...options, scope })}
              onDelete={() => handleDelete(selected)}
            />
          )}
        </div>
      )}
      </fieldset>
    </section>
  )
}

function CultivationSystemEditor({
  resizableInputs = false,
  system,
  onUpdate,
  onDelete,
}: {
  system: CultivationSystem
  resizableInputs?: boolean
  onUpdate: (patch: Partial<CultivationSystem>, options?: Omit<CultivationSaveOptionsV1, 'scope'>) => Promise<void | LocalSaveAckV1>
  onDelete: () => Promise<void>
}) {
  const { lang } = useTranslation(), t = powerTranslator(lang)
  const toast = useToast()
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null)
  const localSave = useAuthorRecordSavesV1('cultivationSystems', system)
  const graph = useMemo(() => inspectStages(system.stages), [system.stages])
  const stages = graph.stages
  const tiers = useMemo(() => cultivationStageTiers(stages), [stages])
  const maxTier = Math.max(0, ...tiers.values())
  const selectedStage = stages.find(stage => stage.id === selectedStageId) ?? null

  const guarded = async (action: () => void | Promise<unknown>) => {
    try { await flushPendingEditsV1(); await action() }
    catch (cause) { toast.error(cause instanceof Error ? ((sfNativeCause)=>{const sfNativeOriginal=sfNativeCause.message;const sfNativeRetained=preserveSfNativeFailure(sfNativeCause,sfNativeOriginal);return sfNativeRetained===sfNativeOriginal?sfNativeOriginal:{render:renderSfNativeFailure(sfNativeRetained)}})(cause) : ((sfNativeString,sfNativeCause2)=>{const sfNativeOriginal2=sfNativeString(sfNativeCause2);const sfNativeRetained2=preserveSfNativeFailure(sfNativeCause2,sfNativeOriginal2,"string");return sfNativeRetained2===sfNativeOriginal2?sfNativeOriginal2:{render:renderSfNativeFailure(sfNativeRetained2)}})(String,cause)) }
  }
  const latestGraph = () => {
    const latest = useCultivationStore.getState().systems.find(row => row.id === system.id) ?? system
    return { source: latest.stages, stages: decodePowerStagesStrictV1(latest.stages) }
  }
  const saveStages = async (next: CultivationStage[], expectedStages: string) => {
    const validation = validateCultivationStages(next)
    if (!validation.valid) throw new Error(validation.errors.join('；'))
    await onUpdate({ stages: stringifyCultivationStages(next) }, { expectedStages })
  }
  const patchStage = (stageId: string, patch: Partial<CultivationStage>, confirmation?: LocalSaveIntentV1) => onUpdate({}, {
    stageEdit: { stageId, patch }, confirmation, ...(confirmation ? {} : { expectedStages: system.stages }),
  })
  const addStage = async () => {
    const current = latestGraph(), ids = cultivationStageTiers(current.stages), id = nextStageId()
    const deepest = [...current.stages].sort((left, right) => (ids.get(right.id) ?? 0) - (ids.get(left.id) ?? 0))[0]
    const next: CultivationStage = { id, name: t('newStage'), features: '', breakthrough: '', parentStageIds: deepest ? [deepest.id] : [], branchLabel: '' }
    await saveStages([...current.stages, next], current.source); setSelectedStageId(id)
  }
  const removeStage = async (id: string) => {
    const current = latestGraph()
    const next = current.stages.filter(stage => stage.id !== id).map(stage => ({ ...stage, parentStageIds: stage.parentStageIds.filter(parent => parent !== id) }))
    await saveStages(next, current.source); setSelectedStageId(null)
  }

  return (
    <div className="border border-border rounded-xl bg-bg-surface p-4 min-w-0">
      <div className="grid gap-3 md:grid-cols-[minmax(9rem,0.4fr)_minmax(0,1fr)_auto] items-start">
        <div className="min-w-0">
          <label className="block text-[11px] text-text-muted mb-1">{t('label_pathName')}<PowerAuthoringButtonV1 target={{ table: 'cultivationSystems', recordId: system.id!, field: 'name' }}/></label>
          <InlineInput
            value={system.name}
            localSave={localSave('name')} onChange={(name, confirmation) => onUpdate({ name }, { confirmation })}
            className="text-lg font-semibold text-text-primary"
          />
        </div>
        <div className="min-w-0">
          <label className="block text-[11px] text-text-muted mb-1">{t('label_pathPrinciple')}<PowerAuthoringButtonV1 target={{ table: 'cultivationSystems', recordId: system.id!, field: 'description' }}/></label>
          <InlineTextarea markdownRead
            inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'cultivation.description')}
            value={system.description}
            localSave={localSave('description')} onChange={(description, confirmation) => onUpdate({ description }, { confirmation })}
            placeholder={t('pathPlaceholder')}
          />
        </div>
        <button onClick={() => { void guarded(onDelete) }} aria-label={t('deleteSystemAria')} className="p-1.5 text-text-muted hover:text-error">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center justify-between mt-4 mb-2">
        <h3 className="text-sm font-medium text-text-secondary">{t('growthPaths')}<PowerAuthoringButtonV1 target={{ table: 'cultivationSystems', recordId: system.id!, field: 'stages' }}/></h3>
        <button onClick={() => { void guarded(addStage) }} disabled={!!graph.error} className="text-xs text-accent inline-flex items-center gap-1">
          <Plus className="w-3.5 h-3.5" />{t('addNextStage')}</button>
      </div>
      {graph.error && <div role="alert" className="mb-3 rounded border border-error/30 p-3 text-xs text-error"><MasterFailure cause={graph.error} message={t('graphUnsafe')} className="text-xs text-error"/>
        <details><summary>{t('originalStages')}</summary><pre className="whitespace-pre-wrap break-all">{system.stages}</pre></details>
      </div>}
      <div className="grid gap-3 lg:grid-cols-[10rem_minmax(0,1fr)] items-start" data-power-stage-workspace>
        <nav aria-label={t('stagesAria')} className="max-h-[32rem] overflow-y-auto space-y-1 rounded-lg border border-border bg-bg-base/50 p-2">
          {stages.length === 0 ? <button onClick={() => { void guarded(addStage) }} disabled={!!graph.error} className="w-full py-8 text-xs text-text-muted hover:text-accent">{t('addFirstStage')}</button>
            : stages.map(stage => <button key={stage.id}
              aria-label={stage.name}
              aria-pressed={selectedStageId === stage.id}
              onClick={() => { void guarded(() => setSelectedStageId(stage.id)) }}
              className={`w-full rounded-md border px-2 py-2 text-left ${selectedStageId === stage.id ? 'border-accent bg-accent/10' : 'border-transparent hover:bg-bg-hover'}`}>
              <span className="block truncate text-sm font-medium text-text-primary">{stage.name}</span>
              <span className="block text-[10px] text-text-muted">{t('tier', { tier: tiers.get(stage.id) ?? 0 })}{stage.branchLabel ? ` · ${stage.branchLabel}` : ''}</span>
              {stage.parentStageIds.length > 0 && <span className="block truncate text-[10px] text-text-muted">← {stage.parentStageIds.map(id => stages.find(row => row.id === id)?.name ?? id).join(' + ')}</span>}
            </button>)}
        </nav>

      {selectedStage ? (
        <div className="min-w-0 border border-border rounded-lg p-3 space-y-3" data-power-stage-fields>
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] text-text-muted mb-1">{t('stageName')}<PowerAuthoringButtonV1 target={{ table: 'cultivationSystems', recordId: system.id!, field: 'stages', stageId: selectedStage.id, stageField: 'name' }}/></label>
              <InlineInput
                value={selectedStage.name}
                localSave={localSave('stages.name', selectedStage.id)} onChange={(name, confirmation) => patchStage(selectedStage.id, { name }, confirmation)}
                className="text-sm font-medium text-text-primary"
              />
            </div>
            <button onClick={() => { void guarded(() => removeStage(selectedStage.id)) }} aria-label={t('deleteStageAria')} className="p-1.5 text-text-muted hover:text-error">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div>
            <label className="block text-[11px] text-text-muted mb-1">{t('branchLabel')}<PowerAuthoringButtonV1 target={{ table: 'cultivationSystems', recordId: system.id!, field: 'stages', stageId: selectedStage.id, stageField: 'branchLabel' }}/></label>
            <InlineInput value={selectedStage.branchLabel || ''}
              localSave={localSave('stages.branchLabel', selectedStage.id)} onChange={(branchLabel, confirmation) => patchStage(selectedStage.id, { branchLabel }, confirmation)}
              placeholder={t('branchPlaceholder')} className="text-sm text-text-primary" />
          </div>
          <div>
            <label className="block text-[11px] text-text-muted mb-1">{t('prerequisitesHelp')}<PowerAuthoringButtonV1 target={{ table: 'cultivationSystems', recordId: system.id!, field: 'stages', stageId: selectedStage.id, stageField: 'parentStageIds' }}/></label>
            <div className="flex flex-wrap gap-1.5">
              {stages.filter(stage => stage.id !== selectedStage.id).map(stage => (
                <label key={stage.id} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-border">
                  <input type="checkbox" checked={selectedStage.parentStageIds.includes(stage.id)} onChange={() => {
                    const current = selectedStage.parentStageIds
                    void guarded(() => patchStage(selectedStage.id, { parentStageIds: current.includes(stage.id) ? current.filter(id => id !== stage.id) : [...current, stage.id] }))
                  }} />
                  {stage.name}
                </label>
              ))}
              {stages.length === 1 && <span className="text-xs text-text-muted">{t('noPrerequisites')}</span>}
            </div>
          </div>
          <div className="grid gap-3 xl:grid-cols-2" data-power-stage-pair>
            <div className="min-w-0">
              <label className="block text-[11px] text-text-muted mb-1">{t('featuresLabel')}<PowerAuthoringButtonV1 target={{ table: 'cultivationSystems', recordId: system.id!, field: 'stages', stageId: selectedStage.id, stageField: 'features' }}/></label>
              <InlineTextarea markdownRead inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'power.stageFeatures')}
                value={selectedStage.features || ''}
                localSave={localSave('stages.features', selectedStage.id)} onChange={(features, confirmation) => patchStage(selectedStage.id, { features }, confirmation)}
                placeholder={t('featuresPlaceholder')} />
            </div>
            <div className="min-w-0">
              <label className="block text-[11px] text-text-muted mb-1">{t('breakthroughLabel')}<PowerAuthoringButtonV1 target={{ table: 'cultivationSystems', recordId: system.id!, field: 'stages', stageId: selectedStage.id, stageField: 'breakthrough' }}/></label>
              <InlineTextarea markdownRead inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'power.breakthrough')}
                value={selectedStage.breakthrough || ''}
                localSave={localSave('stages.breakthrough', selectedStage.id)} onChange={(breakthrough, confirmation) => patchStage(selectedStage.id, { breakthrough }, confirmation)}
                placeholder={t('breakthroughPlaceholder')} />
            </div>
          </div>
        </div>
      ) : <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-xs text-text-muted">{t('selectStageHelp')}</p>}
      </div>

      {stages.length > 0 && <details className="mt-3">
      <summary className="cursor-pointer text-xs text-text-muted">{t('graphTitle')}</summary>
      <div className="mt-2 overflow-x-auto border border-border rounded-lg bg-bg-base/50 p-3">
          <div className="flex items-stretch gap-5 min-w-max">
            {Array.from({ length: maxTier + 1 }, (_, tier) => (
              <div key={tier} className="w-40 space-y-2">
                <div className="text-[10px] text-text-muted text-center">{t('tier', { tier })}</div>
                {stages
                  .filter(stage => (tiers.get(stage.id) ?? 0) === tier)
                  .map(stage => (
                    <button
                      key={stage.id}
                      onClick={() => { void guarded(() => setSelectedStageId(stage.id)) }}
                      className={`w-full rounded-lg border p-2 text-left ${
                        selectedStageId === stage.id
                          ? 'border-accent bg-accent/10'
                          : 'border-border bg-bg-surface hover:border-accent/40'
                      }`}
                    >
                      <span className="block text-sm font-medium text-text-primary truncate">{stage.name}</span>
                      {stage.branchLabel && <span className="text-[10px] text-accent">{stage.branchLabel}</span>}
                      {stage.parentStageIds.length > 0 && (
                        <span className="block text-[10px] text-text-muted mt-1 truncate">
                          ← {stage.parentStageIds.map(id => stages.find(row => row.id === id)?.name ?? id).join(' + ')}
                        </span>
                      )}
                    </button>
                  ))}
              </div>
            ))}
          </div>
      </div>

      </details>}

    </div>
  )
}
