import { inputAreaLayoutV1 } from '../../lib/input-area-layout'
import { useScopedWorldviewReadback } from '../../hooks/useScopedWorldviewReadback'
import WorldviewReadBoundary from './WorldviewReadBoundary'
import { useState, useEffect } from 'react'
import { Check, Loader2, Sparkles, Trash2 } from 'lucide-react'
import { useWorldviewStore } from '../../stores/worldview'
import { useWorldGroupStore } from '../../stores/world-group'
import PromptRunPanel from '../shared/PromptRunPanel'
import { InlineTextarea, type InlineSave } from '../shared/InlineEdit'
import type { LocalSaveContractV1, LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import AIFieldModeTabs from '../shared/AIFieldModeTabs'
import CandidateDraftEditor from '../agent/CandidateDraftEditor'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import { useMasterCopilot, type PendingMasterCandidate } from '../agent/useMasterCopilot'
import {
  formatStoryCoreGenerationRequestV1,
  type StoryCoreField,
} from '../../lib/agent/story-core-copilot'
import { STORY_CORE_GENERATABLE_FIELD_SPECS } from '../../lib/registry/field-registry'
import type { Project } from '../../lib/types'
import type { FieldGenerationMode } from '../../lib/ai/field-generation-context'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'
import HarnessEvidencePanel from '../agent/HarnessEvidencePanel'
import CopilotGenerationStatus from '../agent/CopilotGenerationStatus'
import MasterFailure from '../agent/MasterFailure'
import { useTranslation } from '../../i18n'
import { formatNumber } from '../../i18n/format'
import { masterUITranslator } from '../../i18n/master-ui'
import { storyCoreFieldLabelV1, storyCoreFieldPresentationV1 } from '../../i18n/story-core-presentation'

// ── 字段定义 ──────────────────────────────────────────────────

interface FieldDef {
  key: StoryCoreField
  emoji: string
  label: string
  description: string
  dimension: string
  saveKey: StoryCoreField
}

export const STORY_CORE_PANEL_FIELDS: readonly FieldDef[] = STORY_CORE_GENERATABLE_FIELD_SPECS.map(spec => ({
  key: spec.field,
  saveKey: spec.field,
  ...storyCoreFieldPresentationV1('zh-CN', spec.field),
}))

const FIELDS = STORY_CORE_PANEL_FIELDS

// ── 主面板 ─────────────────────────────────────────────────────

interface Props {
  project: Project
  resizableInputs?: boolean
  initialStoryCoreId?: number | null
  confirmedLocalSaves?: boolean
}

export default function StoryCorePanel({ project, initialStoryCoreId, resizableInputs = false, confirmedLocalSaves = false }: Props) {
  const { lang } = useTranslation()
  const t = masterUITranslator(lang)
  const fields = FIELDS.map(field => ({ ...field, ...storyCoreFieldPresentationV1(lang, field.key) }))
  const { storyCore, saveStoryCore, storyCoreSaveWitnesses } = useWorldviewStore()
  const activeGroupId = useWorldGroupStore(s => s.activeGroupId)
  const { authorScope, reloadCurrent } = useScopedWorldviewReadback(project, activeGroupId)
  const copilot = useMasterCopilot({
    project,
    worldGroupId: project.enableMultiWorld ? activeGroupId : null,
  })

  const [values, setValues] = useState<Record<string, string>>({})
  const [activeKey, setActiveKey] = useState(FIELDS[0].key)
  const [runningKey, setRunningKey] = useState<StoryCoreField | null>(null)
  useInitialRecordTarget(initialStoryCoreId, storyCore?.id === initialStoryCoreId)

  useEffect(() => {
    setValues({
      logline:         storyCore?.logline ?? '',
      concept:         storyCore?.concept ?? '',
      theme:           storyCore?.theme ?? '',
      centralConflict: storyCore?.centralConflict ?? '',
      plotPattern:     storyCore?.plotPattern ?? '',
      mainPlot:        storyCore?.mainPlot ?? '',
      subPlots:        storyCore?.subPlots ?? '',
    })
  }, [storyCore])

  const save = (key: string, v: string, intent?: LocalSaveIntentV1) => {
    const field = FIELDS.find(f => f.key === key)!
    const data = { projectId: project.id!, [field.saveKey]: v }
    return intent ? saveStoryCore(data, authorScope, intent) : saveStoryCore(data, authorScope)
  }

  const pendingStoryCoreCandidates = copilot.pendingCandidates.filter(candidate => (
    candidate.payload.skillId === 'world-origin.story-core'
  ))
  const pendingStoryCoreField = pendingStoryCoreCandidates[0]?.payload.storyCoreField
  const hasOtherPendingCandidates = copilot.pendingCandidates.some(candidate => (
    candidate.payload.skillId !== 'world-origin.story-core'
  ))

  useEffect(() => {
    if (pendingStoryCoreField) setActiveKey(pendingStoryCoreField)
  }, [pendingStoryCoreField])

  return (
    <WorldviewReadBoundary onRetry={reloadCurrent}>
    <div
      {...initialRecordTargetAttributes(storyCore?.id === initialStoryCoreId, storyCore?.id)}
      className={`flex flex-col md:flex-row gap-4 max-w-5xl rounded-xl ${
        storyCore?.id === initialStoryCoreId ? INITIAL_RECORD_TARGET_CLASS : ''
      }`}
    >
      {/* ── 左侧导航 ── */}
      <div className="flex flex-wrap md:block md:w-40 shrink-0 gap-1 space-y-0.5 pt-1" aria-label={t('storyFieldsAria')}>
        {fields.map(f => {
          const active = activeKey === f.key
          const hasContent = values[f.key] != null && values[f.key] !== ''
          const isFieldStreaming = copilot.busy && runningKey === f.key
          const hasPendingCandidate = pendingStoryCoreField === f.key
          return (
            <button
              key={f.key}
              onClick={() => setActiveKey(f.key)}
              className={`md:w-full max-w-full flex items-center gap-2 px-2 py-2 rounded-lg text-left transition-all ${
                active
                  ? 'bg-accent/8 border-l-2 border-accent'
                  : 'hover:bg-bg-hover border-l-2 border-transparent'
              }`}
            >
              <span className="text-base shrink-0">{f.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-medium truncate ${active ? 'text-accent' : 'text-text-primary'}`}>
                  {f.label}
                </p>
                {hasContent && (
                  <p className="text-[10px] text-text-muted truncate">
                    {typeof values[f.key] === 'string' ? <span data-i18n-original-content="story-core-preview">{`${values[f.key].slice(0, 12)}…`}</span> : t('storyInvalidFormat')}
                  </p>
                )}
              </div>
              {isFieldStreaming && !active && (
                <span className="w-2 h-2 rounded-full bg-accent animate-pulse shrink-0" />
              )}
              {hasPendingCandidate && !isFieldStreaming && (
                <span
                  className="w-2 h-2 rounded-full bg-warning shrink-0"
                  title={t('storyPendingTitle')}
                  aria-label={t('storyPendingAria', { label: f.label })}
                />
              )}
            </button>
          )
        })}
      </div>

      {/* ── 右侧：所有字段同时渲染，hidden 控制显示 ── */}
      <div className="flex-1 min-w-0">
        <CopilotGenerationStatus busy={copilot.busy && !copilot.pendingCandidates.length} onStop={copilot.stop} />
        {fields.map(f => (
          <div key={f.key} className={activeKey === f.key ? '' : 'hidden'}>
            <FieldEditor
              resizableInputs={resizableInputs}
              field={f}
              value={values[f.key] ?? ''}
              localSave={confirmedLocalSaves ? {
                identity: { ...authorScope, table: 'storyCores', field: f.saveKey, worldGroupId: null },
                witness: storyCoreSaveWitnesses?.[f.saveKey] ?? null,
              } : undefined}
              onChange={(v, intent) => {
                setValues(prev => ({ ...prev, [f.key]: v }))
                return save(f.key, v, intent)
              }}
              project={project}
              activeGroupId={activeGroupId}
              copilot={copilot}
              candidate={pendingStoryCoreCandidates.find(candidate => candidate.payload.storyCoreField === f.key)}
              otherPendingStoryCoreField={pendingStoryCoreCandidates.find(
                candidate => candidate.payload.storyCoreField !== f.key,
              )?.payload.storyCoreField}
              hasOtherPendingCandidates={hasOtherPendingCandidates}
              onRunningChange={running => setRunningKey(running ? f.key : null)}
              onAdopted={async candidate => {
                await copilot.adoptCandidate(candidate)
                await reloadCurrent()
              }}
            />
          </div>
        ))}
      </div>
    </div>
    </WorldviewReadBoundary>
  )
}

// ── 单字段编辑器（各自独立的 AI 流） ──────────────────────────

function FieldEditor({
  resizableInputs = false,
  field,
  value,
  localSave,
  onChange,
  project,
  activeGroupId,
  copilot,
  candidate,
  otherPendingStoryCoreField,
  hasOtherPendingCandidates,
  onRunningChange,
  onAdopted,
}: {
  field: FieldDef
  resizableInputs?: boolean
  value: string
  localSave?: LocalSaveContractV1
  onChange: InlineSave
  project: Project
  activeGroupId: number | null
  copilot: ReturnType<typeof useMasterCopilot>
  candidate?: PendingMasterCandidate
  otherPendingStoryCoreField?: StoryCoreField
  hasOtherPendingCandidates: boolean
  onRunningChange: (running: boolean) => void
  onAdopted: (candidate: PendingMasterCandidate) => Promise<void>
}) {
  const { lang } = useTranslation()
  const t = masterUITranslator(lang)
  const [hint, setHint] = useState('')
  const [parameterValues, setParameterValues] = useState<Record<string, unknown>>({})
  const [systemOverride, setSystemOverride] = useState<string | null>(null)
  const [userOverride, setUserOverride] = useState<string | null>(null)
  const [mode, setMode] = useState<FieldGenerationMode>('expand')
  const handleGenerate = async () => {
    onRunningChange(true)
    try {
      const request = formatStoryCoreGenerationRequestV1({
        field: field.key,
        mode,
        hint,
        locale: lang,
      })
      await copilot.submitTargetedRequest(request, {
        agentId: 'world-origin',
        skillId: 'world-origin.story-core',
        instruction: request,
        promptExecution: {
          version: 1,
          moduleKey: 'story.generate',
          ...(Object.keys(parameterValues).length ? { parameterValues } : {}),
          ...(systemOverride === null ? {} : { systemOverride }),
          ...(userOverride === null ? {} : { userOverride }),
        },
      })
    } finally {
      onRunningChange(false)
    }
  }

  const blocked = copilot.loading
    || copilot.busy
    || copilot.pendingCandidates.length > 0
    || (project.enableMultiWorld === true && activeGroupId == null)

  return (
    <div className="space-y-4">
      {/* 标题 + 描述 */}
      <div>
        <h2 className="text-xl font-bold text-text-primary mb-0.5">
          {field.emoji} {field.label}
        </h2>
        <p className="text-sm text-text-muted">{field.description}</p>
      </div>

      {/* 内容区 — 行内编辑 */}
      <div className="bg-bg-surface border border-border rounded-lg p-4">
        <InlineTextarea markdownRead
          localSave={localSave}
          inputAreaLayout={inputAreaLayoutV1(resizableInputs, `story.${field.key}`)}
          value={value}
          onChange={onChange}
          placeholder={t('storyPlaceholder', { label: field.label })}
        />
      </div>

      {/* AI 生成区 */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <AIFieldModeTabs value={mode} onChange={setMode} />
          <input
            value={hint}
            onChange={e => setHint(e.target.value)}
            placeholder={t('storyHint')}
            className="min-w-0 flex-1 basis-40 px-2 py-1.5 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
          />
          <button
            onClick={handleGenerate}
            disabled={blocked}
            className="flex items-center gap-1.5 px-3 py-2 bg-bg-elevated text-text-secondary text-sm rounded-md hover:text-accent disabled:opacity-50 transition-colors border border-border hover:border-accent/50"
          >
            {copilot.busy
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
              : <Sparkles className="w-3.5 h-3.5" />}
            {t('storyGenerate')}
          </button>
        </div>

        <PromptRunPanel
          moduleKey="story.generate"
          parameterValues={parameterValues}
          onParamChange={setParameterValues}
          systemOverride={systemOverride}
          onSystemOverrideChange={setSystemOverride}
          userOverride={userOverride}
          onUserOverrideChange={setUserOverride}
        />

        {copilot.error && (
          <MasterFailure error={copilot.error} cause={copilot.errorCause} className="rounded border border-error/30 bg-error/5 px-3 py-2 text-xs text-error" />
        )}

        {hasOtherPendingCandidates && (
          <p className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
            {t('storyOtherPending')}
          </p>
        )}

        {!candidate && otherPendingStoryCoreField && (
          <p className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
            {t('storyOtherFieldPending', { label: storyCoreFieldLabelV1(lang, otherPendingStoryCoreField) })}
          </p>
        )}

        {candidate && (
          <section className="border border-accent/30 bg-bg-surface p-4 rounded-lg">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-text-primary">{t('candidatePending', { label: field.label })}</h3>
              <span className="text-[11px] text-text-muted">
                {candidate.payload.contextEvidence
                  ? t('storyReferenceEstimate', { tokens: formatNumber(lang, candidate.payload.contextEvidence.estimatedInputTokens) })
                  : t('sourceCount', { count: candidate.payload.contextSources.length })}
              </span>
            </div>
            <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope}
              draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy}
              onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
              <CandidateDraftEditor
                key={candidate.event.id}
                resizableInputs={resizableInputs}
                inputAreaField={`story.${field.key}`}
                payload={candidate.payload}
                value={candidate.event.content}
                disabled={copilot.busy}
                onCommit={() => copilot.flushCandidateDraft(candidate.event.id!)}
                onChange={content => {
                  void copilot.updateCandidate(candidate.event.id!, content)
                }}
              />
            </CandidateSaveFeedback>
            <HarnessEvidencePanel
              contextEvidence={candidate.payload.contextEvidence}
              lifecycle={candidate.lifecycle}
              promptExecutionEvidence={candidate.payload.promptExecutionEvidence}
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                disabled={copilot.busy}
                onMouseDown={event => { if (event.button === 0) event.preventDefault() }}
                onClick={() => { void copilot.rejectCandidate(candidate) }}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-text-muted hover:bg-bg-hover hover:text-text-primary rounded disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('reject')}
              </button>
              <button
                type="button"
                disabled={copilot.busy}
                onMouseDown={event => { if (event.button === 0) event.preventDefault() }}
                onClick={() => { void onAdopted(candidate) }}
                className="flex items-center gap-1 bg-accent px-3 py-1.5 text-xs text-white hover:opacity-90 rounded disabled:opacity-50"
              >
                {copilot.busy
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <Check className="h-3.5 w-3.5" />}
                {t('adopt')}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

// InlineTextarea 已移至 shared/InlineEdit.tsx（组合输入安全版）
