import { displayWorkflowFailure } from '../../../i18n/workflow-ui'
import { builtinPromptView } from '../../../i18n/builtin-prompts'
import { PROMPT_MODULE_LABELS } from '../../../i18n/prompt-library-labels'
import { usePromptLibraryTranslation } from '../../../i18n/use-prompt-library'
import { translate } from '../../../i18n/core'
import { useWorkflowTranslation, workflowUiText, workflowUiNotice, workflowUiFailure } from '../../../i18n/use-workflow-ui'
import { useMemo, useState } from 'react'
import { AlertTriangle, GitBranch, List, Plus, Save, Trash2, X } from 'lucide-react'
import { nanoid } from 'nanoid'
import { useWorkflowStore } from '../../../stores/workflow'
import { usePromptStore } from '../../../stores/prompt'
import { isRetiredPromptModuleKey } from '../../../lib/types/prompt'
import type {
  PromptWorkflow,
  PromptWorkflowGraph,
  PromptWorkflowStep,
} from '../../../lib/types/workflow'
import {
  ALL_MODULE_KEYS_FOR_WORKFLOW,
  SAVE_TARGET_PRESETS,
  saveTargetPresetLabel,
  saveTargetToValue,
  valueToSaveTarget,
} from './workflow-helpers'
import {
  WORKFLOW_NODE_HEIGHT,
  WORKFLOW_NODE_WIDTH,
  validateWorkflowGraph,
  workflowGraphFor,
} from '../../../lib/workflow/graph'
import { useDialog } from '../../shared/Dialog'
import { useToast } from '../../shared/Toast'
import WorkflowCanvas from './WorkflowCanvas'

type EditorMode = 'canvas' | 'details'

export default function WorkflowEditor({
  workflow,
  onClose,
}: {
  workflow: PromptWorkflow
  onClose: () => void
}) {
  const { lang, wt } = useWorkflowTranslation()
  const { pt } = usePromptLibraryTranslation()
  const dialog = useDialog()
  const toast = useToast()
  const saveWorkflow = useWorkflowStore(state => state.save)
  const removeWorkflow = useWorkflowStore(state => state.remove)
  const templates = usePromptStore(state => state.templates)
  const [draft, setDraft] = useState<PromptWorkflow>(workflow)
  const [dirty, setDirty] = useState(false)
  const [mode, setMode] = useState<EditorMode>('canvas')
  const [selectedStepId, setSelectedStepId] = useState<string | null>(
    workflow.steps[0]?.stepId ?? null,
  )
  const graphIssues = useMemo(() => validateWorkflowGraph(draft), [draft])
  const graph = useMemo(() => workflowGraphFor(draft), [draft])
  const selectedStep = draft.steps.find(step => step.stepId === selectedStepId) ?? null
  const selectedStepIndex = selectedStep
    ? draft.steps.findIndex(step => step.stepId === selectedStep.stepId)
    : -1

  const update = (patch: Partial<PromptWorkflow>) => {
    setDraft(current => ({ ...current, ...patch }))
    setDirty(true)
  }

  const updateStepById = (stepId: string, patch: Partial<PromptWorkflowStep>) => {
    setDraft(current => ({
      ...current,
      steps: current.steps.map(step => step.stepId === stepId ? { ...step, ...patch } : step),
    }))
    setDirty(true)
  }

  const updateGraph = (updater: (graph: PromptWorkflowGraph, current: PromptWorkflow) => PromptWorkflowGraph) => {
    setDraft(current => ({
      ...current,
      graph: updater(workflowGraphFor(current), current),
    }))
    setDirty(true)
  }

  const addStep = () => {
    const stepId = `s-${nanoid(8)}`
    setDraft(current => {
      const currentGraph = workflowGraphFor(current)
      const rightmost = currentGraph.nodes.reduce(
        (max, node) => Math.max(max, node.x + WORKFLOW_NODE_WIDTH),
        0,
      )
      const row = currentGraph.nodes.length % 3
      const step: PromptWorkflowStep = {
        stepId,
        label: wt('newNode', { number: current.steps.length + 1 }),
        promptModuleKey: 'chapter.content',
        userConfirmRequired: true,
      }
      return {
        ...current,
        steps: [...current.steps, step],
        graph: {
          ...currentGraph,
          nodes: [
            ...currentGraph.nodes,
            {
              stepId,
              x: Math.max(48, rightmost + 96),
              y: 48 + row * (WORKFLOW_NODE_HEIGHT + 72),
            },
          ],
        },
      }
    })
    setSelectedStepId(stepId)
    setDirty(true)
  }

  const removeStepById = (stepId: string) => {
    setDraft(current => {
      const currentGraph = workflowGraphFor(current)
      const nextSteps = current.steps.filter(step => step.stepId !== stepId)
      if (selectedStepId === stepId) {
        setSelectedStepId(nextSteps[0]?.stepId ?? null)
      }
      return {
        ...current,
        steps: nextSteps,
        graph: {
          ...currentGraph,
          nodes: currentGraph.nodes.filter(node => node.stepId !== stepId),
          edges: currentGraph.edges.filter(
            edge => edge.sourceStepId !== stepId && edge.targetStepId !== stepId,
          ),
        },
      }
    })
    setDirty(true)
  }

  const moveStepOrder = (stepId: string, direction: -1 | 1) => {
    setDraft(current => {
      const index = current.steps.findIndex(step => step.stepId === stepId)
      const target = index + direction
      if (index < 0 || target < 0 || target >= current.steps.length) return current
      const next = [...current.steps]
      ;[next[index], next[target]] = [next[target], next[index]]
      return { ...current, steps: next }
    })
    setDirty(true)
  }

  const addEdge = (sourceStepId: string, targetStepId: string) => {
    const targetStep = draft.steps.find(step => step.stepId === targetStepId)
    if (!targetStep) return
    const targetVariable = targetStep.inputMapping?.previousOutput?.trim() || 'worldContext'
    const edgeId = `e-${nanoid(8)}`
    const nextGraph: PromptWorkflowGraph = {
      ...graph,
      edges: [
        ...graph.edges,
        { edgeId, sourceStepId, targetStepId, targetVariable },
      ],
    }
    const nextDraft = { ...draft, graph: nextGraph }
    const errors = validateWorkflowGraph(nextDraft)
    const hardConnectionError = errors.find(issue =>
      issue.code === 'duplicate-edge' ||
      issue.code === 'self-edge' ||
      issue.code === 'cycle'
    )
    if (hardConnectionError) {
      toast.error(workflowUiFailure(hardConnectionError.failure))
      return
    }
    setDraft(nextDraft)
    setDirty(true)
    setSelectedStepId(targetStepId)
  }

  const updateEdgeVariable = (edgeId: string, targetVariable: string) => {
    updateGraph(current => ({
      ...current,
      edges: current.edges.map(edge => edge.edgeId === edgeId
        ? { ...edge, targetVariable }
        : edge),
    }))
  }

  const removeEdge = (edgeId: string) => {
    updateGraph(current => ({
      ...current,
      edges: current.edges.filter(edge => edge.edgeId !== edgeId),
    }))
  }

  const handleSave = async () => {
    if (graphIssues.length) {
      toast.error(workflowUiNotice('fixGraph'))
      return
    }
    try {
      await saveWorkflow(draft)
      setDirty(false)
      toast.success(workflowUiNotice('saved'))
    } catch (error) {
      toast.error(workflowUiFailure(error))
    }
  }

  const handleClose = async () => {
    if (dirty) {
      const ok = await dialog.confirm({
        title: workflowUiText('discardTitle'),
        message: workflowUiText('discardHelp'),
        confirmText: workflowUiText('discard'),
        tone: 'danger',
      })
      if (!ok) return
    }
    onClose()
  }

  const handleDelete = async () => {
    if (!draft.id) return
    const ok = await dialog.confirm({
      title: workflowUiText('deleteTitle', { name: draft.name }),
      message: workflowUiText('deleteGraphWarning'),
      confirmText: workflowUiText('delete'),
      tone: 'danger',
    })
    if (!ok) return
    try { await removeWorkflow(draft.id); onClose() } catch (cause) { toast.error(workflowUiFailure(cause)) }
  }

  const incomingEdges = selectedStep
    ? graph.edges.filter(edge => edge.targetStepId === selectedStep.stepId)
    : []
  const template = selectedStep
    ? (
        selectedStep.templateId != null
          ? templates.find(item => item.id === selectedStep.templateId)
          : templates.find(item => item.moduleKey === selectedStep.promptModuleKey && item.isActive)
            ?? templates.find(item => item.moduleKey === selectedStep.promptModuleKey)
      )
    : undefined
  const templateView = template ? builtinPromptView(template, lang) : null
  const bindings = templateView?.template?.variableBindings ?? []

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-bg-surface px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-text-primary">
            {wt('editorTitle', { name: draft.name })}
          </h2>
          <p className="text-xs text-text-muted">
            {wt('editorHelp')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded border border-border bg-bg-base p-0.5">
            <button
              type="button"
              onClick={() => setMode('canvas')}
              className={`flex items-center gap-1 rounded px-2.5 py-1.5 text-xs ${
                mode === 'canvas' ? 'bg-accent text-white' : 'text-text-secondary'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" /> {wt('canvas')}
            </button>
            <button
              type="button"
              onClick={() => setMode('details')}
              className={`flex items-center gap-1 rounded px-2.5 py-1.5 text-xs ${
                mode === 'details' ? 'bg-accent text-white' : 'text-text-secondary'
              }`}
            >
              <List className="h-3.5 w-3.5" /> {wt('order')}
            </button>
          </div>
          <button
            type="button"
            onClick={() => { void handleSave() }}
            disabled={!dirty || graphIssues.length > 0}
            className="flex items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-sm text-white hover:bg-accent-hover disabled:opacity-40"
          >
            <Save className="h-4 w-4" /> {wt('save')}{dirty && ' *'}
          </button>
          <button
            type="button"
            onClick={() => { void handleClose() }}
            className="rounded px-3 py-1.5 text-sm text-text-secondary hover:bg-bg-hover"
          >
            {wt('back')}
          </button>
        </div>
      </div>

      {graphIssues.length > 0 && (
        <div role="alert" className="flex items-start gap-2 border-b border-error/30 bg-error/10 px-4 py-2 text-xs text-error">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          <span>{graphIssues.map(issue => displayWorkflowFailure(lang, issue.failure)).join('\n')}</span>
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-h-0 p-3">
          {mode === 'canvas' ? (
            <WorkflowCanvas
              workflow={draft}
              selectedStepId={selectedStepId}
              onSelectStep={setSelectedStepId}
              onAddStep={addStep}
              onMoveNode={(stepId, x, y) => updateGraph(current => ({
                ...current,
                nodes: current.nodes.map(node => node.stepId === stepId ? { ...node, x, y } : node),
              }))}
              onAddEdge={addEdge}
              onRemoveEdge={removeEdge}
              onRemoveStep={removeStepById}
              onViewportChange={viewport => updateGraph(current => ({ ...current, viewport }))}
            />
          ) : (
            <div className="h-full min-h-[620px] overflow-y-auto rounded-xl border border-border bg-bg-surface p-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-text-primary">{wt('authorOrder')}</h3>
                  <p className="text-[11px] text-text-muted">
                    {wt('orderHelp')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addStep}
                  className="flex items-center gap-1 rounded px-2 py-1 text-xs text-accent hover:bg-accent/10"
                >
                  <Plus className="h-3 w-3" /> {wt('addNode')}
                </button>
              </div>
              <div className="space-y-2">
                {draft.steps.map((step, index) => (
                  <div
                    key={step.stepId}
                    className={`flex w-full items-center gap-2 rounded border p-3 text-left ${
                      selectedStepId === step.stepId
                        ? 'border-accent bg-accent/5'
                        : 'border-border bg-bg-base'
                    }`}
                  >
                    <span className="w-6 text-xs text-text-muted">{index + 1}.</span>
                    <button
                      type="button"
                      onClick={() => setSelectedStepId(step.stepId)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block truncate text-xs font-medium text-text-primary">{step.label}</span>
                      <span className="block truncate text-[10px] text-text-muted">{step.promptModuleKey}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={wt('moveUp', { label: step.label })}
                      disabled={index === 0}
                      onClick={() => moveStepOrder(step.stepId, -1)}
                      className="rounded px-1 text-xs text-text-muted hover:bg-bg-hover disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      aria-label={wt('moveDown', { label: step.label })}
                      disabled={index === draft.steps.length - 1}
                      onClick={() => moveStepOrder(step.stepId, 1)}
                      className="rounded px-1 text-xs text-text-muted hover:bg-bg-hover disabled:opacity-30"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      aria-label={wt('deleteNode', { label: step.label })}
                      onClick={() => removeStepById(step.stepId)}
                      className="rounded p-1 text-text-muted hover:bg-error/10 hover:text-error"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="min-h-0 overflow-y-auto border-l border-border bg-bg-surface p-4">
          <div className="mb-4 space-y-3 border-b border-border pb-4">
            <div>
              <label className="mb-1 block text-[10px] text-text-muted">{wt('workflowName')}</label>
              <input
                value={draft.name}
                onChange={event => update({ name: event.target.value })}
                className="w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-text-muted">{wt('description')}</label>
              <textarea
                value={draft.description}
                onChange={event => update({ description: event.target.value })}
                rows={2}
                className="w-full resize-y rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {selectedStep ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-text-primary">{wt('inspector')}</h3>
                <span className="text-[10px] text-text-muted">
                  {selectedStepIndex + 1} / {draft.steps.length}
                </span>
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-text-muted">{wt('nodeName')}</label>
                <input
                  value={selectedStep.label}
                  onChange={event => updateStepById(selectedStep.stepId, { label: event.target.value })}
                  className="w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-text-muted">{wt('module')}</label>
                <select
                  aria-label={wt('module')}
                  value={selectedStep.promptModuleKey}
                  onChange={event => updateStepById(selectedStep.stepId, {
                    promptModuleKey: event.target.value as PromptWorkflowStep['promptModuleKey'],
                    templateId: undefined,
                  })}
                  className="w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none"
                >
                  {ALL_MODULE_KEYS_FOR_WORKFLOW.map(key => (
                    <option key={key} value={key}>{(() => { const item = PROMPT_MODULE_LABELS.find(module => module.value === key); return item ? 'fullLabel' in item ? pt(item.fullLabel) : pt('moduleLabel', { group: pt(item.group), task: pt(item.task) }) : key })()}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-text-muted">{wt('nodeTemplate')}</label>
                <select
                  aria-label={wt('nodeTemplate')}
                  value={selectedStep.templateId ?? ''}
                  onChange={event => updateStepById(selectedStep.stepId, {
                    templateId: event.target.value ? Number(event.target.value) : undefined,
                  })}
                  className="w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none"
                >
                  <option value="">{wt('followActive')}</option>
                  {selectedStep.templateId != null && !templates.some(item => item.id === selectedStep.templateId) && <option value={selectedStep.templateId}>{wt('missingTemplate', { id: selectedStep.templateId })}</option>}
                  {templates.filter(item => item.moduleKey === selectedStep.promptModuleKey && !isRetiredPromptModuleKey(item.moduleKey)).map(item => (
                    <option key={item.id} value={item.id}>{builtinPromptView(item, lang).template?.name ?? translate(lang, 'promptLibrary.translationUnavailableName', { id: item.assetId ?? String(item.id) })}</option>
                  ))}
                </select>
                {templateView && <p className="mt-1 text-[10px] text-text-muted">{templateView.template?.description ?? templateView.issue}</p>}
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-text-muted">{wt('aiHint')}</label>
                <textarea
                  aria-label={wt('aiHint')}
                  value={selectedStep.userHint ?? ''}
                  onChange={event => updateStepById(selectedStep.stepId, { userHint: event.target.value })}
                  rows={3}
                  className="w-full resize-y rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-text-muted">{wt('target')}</label>
                <select
                  value={saveTargetToValue(selectedStep.saveTarget)}
                  onChange={event => updateStepById(selectedStep.stepId, {
                    saveTarget: valueToSaveTarget(event.target.value),
                  })}
                  className="w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none"
                >
                  {SAVE_TARGET_PRESETS.map(preset => (
                    <option key={preset.value} value={preset.value}>{saveTargetPresetLabel(preset.value, lang)}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-text-secondary">
                <input
                  type="checkbox"
                  checked={selectedStep.userConfirmRequired ?? false}
                  onChange={event => updateStepById(selectedStep.stepId, {
                    userConfirmRequired: event.target.checked,
                  })}
                  className="accent-accent"
                />
                {wt('pauseAfter')}
              </label>

              {incomingEdges.length > 0 && (
                <div className="border-t border-border pt-3">
                  <p className="mb-2 text-[10px] font-medium text-text-secondary">{wt('inputPorts')}</p>
                  <div className="space-y-2">
                    {incomingEdges.map(edge => {
                      const source = draft.steps.find(step => step.stepId === edge.sourceStepId)
                      return (
                        <div key={edge.edgeId} className="rounded border border-border bg-bg-base p-2">
                          <div className="mb-1 flex items-center justify-between gap-2 text-[10px] text-text-muted">
                            <span className="truncate">{wt('from', { label: source?.label ?? edge.sourceStepId })}</span>
                            <button
                              type="button"
                              onClick={() => removeEdge(edge.edgeId)}
                              className="rounded p-0.5 hover:bg-error/10 hover:text-error"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                          <input
                            aria-label={wt('edgeVariable', { label: source?.label ?? edge.sourceStepId })}
                            value={edge.targetVariable}
                            onChange={event => updateEdgeVariable(edge.edgeId, event.target.value)}
                            className="w-full rounded border border-border bg-bg-surface px-2 py-1 text-[11px] text-text-primary focus:border-accent focus:outline-none"
                          />
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {bindings.length > 0 && (
                <div className="border-t border-border pt-3">
                  <p className="mb-2 text-[10px] text-text-muted">
                    {bindings.some(binding => binding.sourceKeys?.length)
                      ? wt('registeredInputs')
                      : wt('manualInputs')}
                  </p>
                  <div className="space-y-2">
                    {bindings.map(binding => (
                      <div key={binding.variable}>
                        <label className="mb-1 block text-[10px] text-text-muted">
                          {binding.label}{binding.required ? ' *' : ''}
                        </label>
                        <textarea
                          aria-label={binding.label}
                          placeholder={binding.placeholder}
                          value={selectedStep.inputValues?.[binding.variable] ?? ''}
                          onChange={event => updateStepById(selectedStep.stepId, {
                            inputValues: {
                              ...(selectedStep.inputValues ?? {}),
                              [binding.variable]: event.target.value,
                            },
                          })}
                          rows={2}
                          className="w-full resize-y rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-text-muted">
              {wt('selectNode')}
            </div>
          )}

          {draft.scope === 'user' && draft.id && (
            <button
              type="button"
              onClick={() => { void handleDelete() }}
              className="mt-6 flex items-center gap-1.5 rounded px-3 py-1.5 text-xs text-error hover:bg-error/10"
            >
              <Trash2 className="h-3 w-3" /> {wt('deleteWorkflow')}
            </button>
          )}
        </aside>
      </div>
    </div>
  )
}
