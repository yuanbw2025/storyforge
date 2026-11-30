import { useTranslation } from '../../i18n'
import { worldFieldUiTranslator } from '../../i18n/world-field-ui'
import { worldNaturalPanelFields, worldNaturalOverviewPresentation } from '../../i18n/world-panel-presentation'
import { inputAreaLayoutV1, worldviewInputAreaFieldV1 } from '../../lib/input-area-layout'
import ScopedWorldAuthoringBoundary from '../world-group/ScopedWorldAuthoringBoundary'
import { useScopedWorldviewReadback } from '../../hooks/useScopedWorldviewReadback'
import WorldviewReadBoundary from './WorldviewReadBoundary'
import { useState, useEffect } from 'react'
import { EMPTY_NATURAL_RESOURCES } from '../../lib/types/worldview'
import { useWorldviewStore, type WorldviewAuthorPatch } from '../../stores/worldview'
import { useWorldGroupStore } from '../../stores/world-group'
import WorldGroupSwitcher from '../world-group/WorldGroupSwitcher'
import CodexPanel from '../codex/CodexPanel'
import CodexSearchBar from '../codex/CodexSearchBar'
import { InlineTextarea, type InlineSave } from '../shared/InlineEdit'
import { useMasterCopilot, type PendingMasterCandidate } from '../agent/useMasterCopilot'
import WorldviewAgentControls from './WorldviewAgentControls'
import { useWorldSettingsLayout, WorldSettingsToolbar } from '../longform/WorldSettingsLayout'
import type { Project, NaturalResources } from '../../lib/types'
import type { WorldviewAgentField } from '../../lib/agent/worldview-field-copilot'

import type { LocalSaveAckV1, LocalSaveContractV1, LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'

interface Props { project: Project; resizableInputs?: boolean; confirmedLocalSaves?: boolean }

// ── 字段定义（统一标签，兼容幻想与历史） ─────────────────────────

type FieldKey = ReturnType<typeof worldNaturalPanelFields>[number]['key'] | 'naturalResources'

const NATURAL_PANEL_KEY_BY_AGENT_FIELD: Partial<Record<WorldviewAgentField, FieldKey>> = {
  worldStructure: 'worldStructure',
  worldDimensions: 'worldDimensions',
  continentLayout: 'continentLayout',
  mountainsRivers: 'mountainsRivers',
  climateByRegion: 'climateByRegion',
  naturalResourceOverview: 'naturalResources',
  naturalResources: 'naturalResources',
}

export const WORLDVIEW_NATURAL_AGENT_FIELDS = Object.keys(NATURAL_PANEL_KEY_BY_AGENT_FIELD) as WorldviewAgentField[]

// 每个方面(子页) → 其专属词条分类(builtInKey)。(重镇/城池已移到人文环境;自然资源单独处理)
const NATURAL_CODEX_KEYS: Record<string, string[] | undefined> = {
  worldStructure: ['natStructure'],
  worldDimensions: ['natDimension'],
  continentLayout: ['natTerrain'],
  mountainsRivers: ['natWater'],
  climateByRegion: ['natClimate'],
}

// ── 主面板 ─────────────────────────────────────────────────────

export default function WorldviewNaturalPanel({ project, resizableInputs = false, confirmedLocalSaves = false }: Props) {
  const activeGroupId = useWorldGroupStore(s => s.activeGroupId)
  return <ScopedWorldAuthoringBoundary project={project} activeGroupId={activeGroupId}>
    {view => <ScopedNaturalPanel {...view} resizableInputs={resizableInputs} confirmedLocalSaves={confirmedLocalSaves} />}
  </ScopedWorldAuthoringBoundary>
}

function ScopedNaturalPanel({ project, activeGroupId, resizableInputs = false, confirmedLocalSaves = false }: Props & { activeGroupId: number | null }) {
  const { lang } = useTranslation(), t=worldFieldUiTranslator(lang)
  const fields=worldNaturalPanelFields(lang)
  const compact = useWorldSettingsLayout()
  const { worldview, saveWorldview, loadedScope, activeWorldGroupId, loading, loadError, localSaveWitnesses } = useWorldviewStore()
  const { authorScope, reloadCurrent } = useScopedWorldviewReadback(project, activeGroupId)
  const readReady = !loading && !loadError && loadedScope?.projectId === authorScope.projectId
    && loadedScope.worldId === authorScope.worldId && loadedScope.workId === authorScope.workId
    && activeWorldGroupId === (project.enableMultiWorld ? activeGroupId : null)
  const targetWorldGroupId = project.enableMultiWorld ? activeGroupId : (worldview?.worldGroupId ?? null)
  const copilot = useMasterCopilot({
    project,
    worldGroupId: targetWorldGroupId,
  })

  const [values, setValues] = useState<Record<string, string>>({})
  const [naturalResources, setNaturalResources] = useState<NaturalResources>({ ...EMPTY_NATURAL_RESOURCES })
  const [activeKey, setActiveKey] = useState<FieldKey>('worldStructure')
  const [runningField, setRunningField] = useState<WorldviewAgentField | null>(null)

  useEffect(() => {
    if (!readReady) return
    setValues({
      worldStructure:   worldview?.worldStructure ?? '',
      worldDimensions:  worldview?.worldDimensions ?? '',
      continentLayout:  worldview?.continentLayout ?? '',
      regionDimensions: worldview?.regionDimensions ?? '',
      mountainsRivers:  worldview?.mountainsRivers ?? '',
      climateByRegion:  worldview?.climateByRegion ?? '',
      naturalResourceOverview: worldview?.naturalResourceOverview ?? '',
    })
    setNaturalResources(worldview?.naturalResources || { ...EMPTY_NATURAL_RESOURCES })
  }, [worldview, readReady])

  const save = (patch: WorldviewAuthorPatch, intent?: LocalSaveIntentV1) => intent
    ? saveWorldview({ projectId: project.id!, worldGroupId: targetWorldGroupId, ...patch }, authorScope, intent)
    : saveWorldview({ projectId: project.id!, worldGroupId: targetWorldGroupId, ...patch }, authorScope)

  const pendingWorldviewCandidates = copilot.pendingCandidates.filter(candidate => (
    (['world-origin.worldview-field','world-origin.worldview-field.v2'] as const).some(id => id === candidate.payload.skillId)
  ))
  const pendingWorldviewField = pendingWorldviewCandidates[0]?.payload.worldviewField
  const pendingPanelKey = pendingWorldviewField
    ? NATURAL_PANEL_KEY_BY_AGENT_FIELD[pendingWorldviewField]
    : undefined
  const hasOtherPendingCandidates = copilot.pendingCandidates.some(candidate => (
    !(['world-origin.worldview-field','world-origin.worldview-field.v2'] as const).some(id => id === candidate.payload.skillId)
  ))
  const streamingKeys = new Set<string>()
  const runningPanelKey = runningField ? NATURAL_PANEL_KEY_BY_AGENT_FIELD[runningField] : undefined
  if (copilot.busy && runningPanelKey) streamingKeys.add(runningPanelKey)

  useEffect(() => {
    if (pendingPanelKey) setActiveKey(pendingPanelKey)
  }, [pendingPanelKey])

  return (
    <WorldviewReadBoundary onRetry={reloadCurrent} ready={readReady}>
    <div className={compact ? 'lf-world-panel flex h-full flex-col' : 'flex flex-col w-full h-full space-y-4'}>
      {/* 顶部 */}
      {!compact && <div className="pb-4 border-b border-border/40 px-6 pt-4 shrink-0">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xl font-bold text-text-primary flex items-center gap-2">
            {t('naturalTitle')}</h2>
          {project.enableMultiWorld && <WorldGroupSwitcher />}
        </div>
        <p className="text-xs text-text-muted mt-0.5">
          {t('naturalIntro')}</p>
        <div className="mt-3 max-w-xl">
          <CodexSearchBar scope={authorScope} worldGroupId={targetWorldGroupId}
            categoryKeys={[...Object.values(NATURAL_CODEX_KEYS).flat().filter(Boolean) as string[], 'mineral', 'herb', 'beast']}
            onJump={(catKey) => {
              if (['mineral', 'herb', 'beast'].includes(catKey)) { setActiveKey('naturalResources'); return }
              const sub = Object.keys(NATURAL_CODEX_KEYS).find(k => NATURAL_CODEX_KEYS[k]?.includes(catKey))
              if (sub) setActiveKey(sub as FieldKey)
            }}
          />
        </div>
      </div>}

      <div className={compact ? 'lf-world-columns flex-1 min-h-0' : 'flex flex-1 overflow-hidden'}>
        {/* ── 左侧边栏 ── */}
        <nav className="w-max min-w-32 max-w-44 flex-shrink-0 border-r border-border bg-bg-surface/50 overflow-y-auto">
          {[...fields.map(f => ({ key: f.key, emoji: f.emoji, label: f.label })),
            { key: 'naturalResources' as const, emoji: '🌿', label: t('resourcesLabel') },
          ].map(f => {
            const isActive = activeKey === f.key
            const isFieldStreaming = streamingKeys.has(f.key)
            const hasPendingCandidate = pendingPanelKey === f.key
            return (
              <button
                key={f.key}
                onClick={() => setActiveKey(f.key)}
                className={`w-full text-left px-3 py-2.5 text-sm transition-colors border-l-2 flex items-center gap-1 ${
                  isActive
                    ? 'border-accent bg-accent/10 text-text-primary font-medium'
                    : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-bg-elevated/50'
                }`}
              >
                <span className="flex-1">{f.emoji} {f.label}</span>
                {isFieldStreaming && !isActive && (
                  <span className="w-2 h-2 rounded-full bg-accent animate-pulse shrink-0" />
                )}
                {hasPendingCandidate && !isFieldStreaming && (
                  <span
                    aria-label={t('pendingField',{label:f.label})}
                    title={t('pendingIndicator')}
                    className="w-2 h-2 rounded-full bg-warning shrink-0"
                  />
                )}
              </button>
            )
          })}
        </nav>

        {/* ── 右侧：所有字段同时渲染，hidden 控制显示 ── */}
        <div className={compact ? 'lf-world-content overflow-y-auto' : 'flex-1 overflow-y-auto p-6'}>
          {compact && <WorldSettingsToolbar title={activeKey === 'naturalResources' ? '🌿 '+t('resourcesLabel')
            : `${fields.find(field => field.key === activeKey)?.emoji ?? ''} ${fields.find(field => field.key === activeKey)?.label ?? ''}`}
            actions={project.enableMultiWorld && <WorldGroupSwitcher />}
            search={<CodexSearchBar compact scope={authorScope} worldGroupId={targetWorldGroupId}
              categoryKeys={[...Object.values(NATURAL_CODEX_KEYS).flat().filter(Boolean) as string[], 'mineral', 'herb', 'beast']}
              onJump={catKey => {
                if (['mineral', 'herb', 'beast'].includes(catKey)) { setActiveKey('naturalResources'); return }
                const sub = Object.keys(NATURAL_CODEX_KEYS).find(key => NATURAL_CODEX_KEYS[key]?.includes(catKey))
                if (sub) setActiveKey(sub as FieldKey)
              }} />}
          />}
          {fields.map(f => (
            <div key={f.key} className={activeKey === f.key ? '' : 'hidden'}>
              <SimpleFieldEditor
                resizableInputs={resizableInputs}
                field={f}
                value={values[f.key] ?? ''}
                markdownRead
                localSave={confirmedLocalSaves ? {
                  identity: { ...authorScope, table: 'worldviews', field: f.key, worldGroupId: targetWorldGroupId },
                  witness: localSaveWitnesses[f.key] ?? null,
                } : undefined}
                onChange={(v, intent) => {
                  if (intent) return saveWorldview({ projectId: project.id!, worldGroupId: targetWorldGroupId, [f.key]: v }, authorScope, intent)
                    .then(ack => { setValues(prev => ({ ...prev, [f.key]: v })); return ack })
                  setValues(prev => ({ ...prev, [f.key]: v }))
                  return save({ [f.key]: v })
                }}
                project={project}
                agentField={f.key}
                activeGroupId={activeGroupId}
                copilot={copilot}
                candidate={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField === f.key)}
                otherPendingWorldviewLabel={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField !== f.key)?.payload.label}
                hasOtherPendingCandidates={hasOtherPendingCandidates}
                onRunningChange={running => setRunningField(running ? f.key : null)}
                onAdopted={async candidate => {
                  await copilot.adoptCandidate(candidate)
                  await reloadCurrent()
                }}
              />
              {/* 全貌之下:本方面的专属词条(只显示对应那一类) */}
              {NATURAL_CODEX_KEYS[f.key] && (
                <div className="mt-6">
                  <h3 className="text-sm font-semibold text-text-primary mb-1">{t('fieldEntriesTitle',{label:f.label})}</h3>
                  <p className="text-xs text-text-muted mb-3">{t('fieldEntriesHelp',{label:f.label})}</p>
                  <CodexPanel
                    project={project}
                    fixedCategoryKeys={NATURAL_CODEX_KEYS[f.key]}
                    extractionSourceText={values[f.key] ?? ''}
                    embedded
                  />
                </div>
              )}
            </div>
          ))}
          <div className={activeKey === 'naturalResources' ? 'space-y-4' : 'hidden'}>
            {/* 全貌(上):自然资源整体概述,带 AI 生成,与其它方面一致 */}
            <SimpleFieldEditor
              resizableInputs={resizableInputs}
              field={worldNaturalOverviewPresentation(lang)}
              value={values.naturalResourceOverview ?? ''}
              markdownRead
              onChange={v => {
                setValues(prev => ({ ...prev, naturalResourceOverview: v }))
                return save({ naturalResourceOverview: v })
              }}
              project={project}
              agentField="naturalResourceOverview"
              activeGroupId={activeGroupId}
              copilot={copilot}
              candidate={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField === 'naturalResourceOverview')}
              otherPendingWorldviewLabel={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField !== 'naturalResourceOverview')?.payload.label}
              hasOtherPendingCandidates={hasOtherPendingCandidates}
              onRunningChange={running => setRunningField(running ? 'naturalResourceOverview' : null)}
              onAdopted={async candidate => {
                await copilot.adoptCandidate(candidate)
                await reloadCurrent()
              }}
            />
            {/* 自然资源:矿物/草药/异兽 三类词条 */}
            <div>
              <h3 className="text-sm font-semibold text-text-primary mb-1">{t('naturalEntriesTitle')}</h3>
              <p className="text-xs text-text-muted mb-2">{t('naturalEntriesHelp')}</p>
              <CodexPanel
                project={project}
                fixedCategoryKeys={['mineral', 'herb', 'beast']}
                extractionSourceText={[
                  values.naturalResourceOverview,
                  naturalResources.minerals,
                  naturalResources.herbs,
                  naturalResources.rareCreatures,
                  naturalResources.others,
                ].filter(Boolean).join('\n\n')}
                embedded
              />
            </div>
            {/* 原生结构明细：保持 object 类型，不序列化成旁路字符串。 */}
            <details className="border-t border-border/60 pt-3" open={pendingWorldviewField === 'naturalResources'}>
              <summary className="text-xs text-text-muted cursor-pointer hover:text-text-secondary">{t('naturalDetails')}</summary>
              <div className="mt-2">
                <NaturalResourcesEditor
                  resizableInputs={resizableInputs}
                  naturalResources={naturalResources}
                  setNaturalResources={setNaturalResources}
                  save={save}
                  localSaveFor={confirmedLocalSaves ? key => ({
                    identity: { ...authorScope, table: 'worldviews', field: `naturalResources.${key}`, worldGroupId: targetWorldGroupId },
                    witness: localSaveWitnesses[`naturalResources.${key}`] ?? null,
                  }) : undefined}
                />
                <div className="mt-4">
                  <WorldviewAgentControls
                    field="naturalResources"
                    project={project}
                    activeGroupId={activeGroupId}
                    copilot={copilot}
                    candidate={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField === 'naturalResources')}
                    otherPendingWorldviewLabel={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField !== 'naturalResources')?.payload.label}
                    hasOtherPendingCandidates={hasOtherPendingCandidates}
                    onRunningChange={running => setRunningField(running ? 'naturalResources' : null)}
                    onAdopted={async candidate => {
                      await copilot.adoptCandidate(candidate)
                      await reloadCurrent()
                    }}

                  />
                </div>
              </div>
            </details>
          </div>
        </div>
      </div>
    </div>
    </WorldviewReadBoundary>
  )
}

// ── 单字段编辑器（各自独立的 AI 流） ──────────────────────────

function SimpleFieldEditor({
  resizableInputs = false,
  field,
  value,
  onChange,
  localSave,
  markdownRead = false,
  project,
  agentField,
  activeGroupId,
  copilot,
  candidate,
  otherPendingWorldviewLabel,
  hasOtherPendingCandidates,
  onRunningChange,
  onAdopted,
}: {
  resizableInputs?: boolean
  field: { key: string; emoji: string; label: string; desc: string }
  value: string
  onChange: InlineSave
  localSave?: LocalSaveContractV1
  markdownRead?: boolean
  project: Project
  agentField: WorldviewAgentField
  activeGroupId: number | null
  copilot: ReturnType<typeof useMasterCopilot>
  candidate?: PendingMasterCandidate
  otherPendingWorldviewLabel?: string
  hasOtherPendingCandidates: boolean
  onRunningChange: (running: boolean) => void
  onAdopted: (candidate: PendingMasterCandidate) => Promise<void>
}) {
  const compact = useWorldSettingsLayout()
  return (
    <div className={compact ? 'lf-world-field space-y-3' : 'max-w-3xl space-y-4'}>
      <div>
        {!compact && <h3 className="text-lg font-semibold text-text-primary">{field.emoji} {field.label}</h3>}
        <p className={compact ? 'lf-world-field-description' : 'mt-1 text-sm text-text-muted'}>{field.desc}</p>
      </div>

      <div className="bg-bg-surface border border-border rounded-lg p-4">
        <InlineTextarea inputAreaLayout={inputAreaLayoutV1(resizableInputs, worldviewInputAreaFieldV1(agentField))} value={value} onChange={onChange} localSave={localSave} markdownRead={markdownRead} placeholder={field.desc} />
      </div>
      <WorldviewAgentControls
        field={agentField}
        resizableInputs={resizableInputs}
        project={project}
        activeGroupId={activeGroupId}
        copilot={copilot}
        candidate={candidate}
        otherPendingWorldviewLabel={otherPendingWorldviewLabel}
        hasOtherPendingCandidates={hasOtherPendingCandidates}
        onRunningChange={onRunningChange}
        onAdopted={onAdopted}
      />
    </div>
  )
}

// ── 自然资源编辑器 ─────────────────────────────────────────────

function NaturalResourcesEditor({ naturalResources, setNaturalResources, save, localSaveFor, resizableInputs = false }: {
  naturalResources: NaturalResources
  resizableInputs?: boolean
  setNaturalResources: React.Dispatch<React.SetStateAction<NaturalResources>>
  save: (patch: WorldviewAuthorPatch, intent?: LocalSaveIntentV1) => Promise<void | LocalSaveAckV1>
  localSaveFor?: (key: keyof NaturalResources) => LocalSaveContractV1
}) {
  const { lang } = useTranslation(), t=worldFieldUiTranslator(lang)
  const compact = useWorldSettingsLayout()
  const rows: { key: keyof NaturalResources; label: string; placeholder: string }[] = [
    { key: 'rareCreatures', label: t('resourceLabel_rareCreatures'), placeholder: t('resourceExample_rareCreatures') },
    { key: 'herbs',         label: t('resourceLabel_herbs'), placeholder: t('resourceExample_herbs') },
    { key: 'minerals',      label: t('resourceLabel_minerals'),     placeholder: t('resourceExample_minerals') },
    { key: 'others',        label: t('resourceLabel_others'),         placeholder: t('resourceExample_others') },
  ]

  const update = (key: keyof NaturalResources, v: string, intent?: LocalSaveIntentV1) => {
    if (intent) return save({ naturalResources: { [key]: v } }, intent)
    setNaturalResources(current => ({ ...current, [key]: v }))
    return save({ naturalResources: { [key]: v } })
  }

  return (
    <div className={compact ? 'lf-world-field space-y-3' : 'max-w-3xl space-y-4'}>
      <div>
        <h3 className="text-lg font-semibold text-text-primary">🌿 {t('resourcesLabel')}</h3>
        <p className="mt-1 text-sm text-text-muted">{t('resourcesIntro')}</p>
      </div>
      <div className="bg-bg-surface border border-border rounded-lg p-4 space-y-4">
        {rows.map(r => (
          <div key={r.key} className={`flex items-start gap-3 ${compact ? 'lf-world-resource-row' : ''}`}>
            <span className="text-sm text-text-secondary w-28 flex-shrink-0 pt-0.5">{r.label}</span>
            <div className="flex-1">
              <InlineTextarea markdownRead localSave={localSaveFor?.(r.key)} inputAreaLayout={inputAreaLayoutV1(resizableInputs, worldviewInputAreaFieldV1(r.key))} value={naturalResources[r.key]} onChange={(v, intent) => update(r.key, v, intent)} placeholder={r.placeholder} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
