import { useTranslation } from '../../i18n'
import { worldFieldUiTranslator } from '../../i18n/world-field-ui'
import { worldHumanityPanelFields } from '../../i18n/world-panel-presentation'
import { inputAreaLayoutV1, worldviewInputAreaFieldV1 } from '../../lib/input-area-layout'
import ScopedWorldAuthoringBoundary from '../world-group/ScopedWorldAuthoringBoundary'
import { useScopedWorldviewReadback } from '../../hooks/useScopedWorldviewReadback'
import WorldviewReadBoundary from './WorldviewReadBoundary'
import { useState, useEffect } from 'react'
import { useWorldviewStore } from '../../stores/worldview'
import { useWorldGroupStore } from '../../stores/world-group'
import WorldGroupSwitcher from '../world-group/WorldGroupSwitcher'
import { InlineTextarea, type InlineSave } from '../shared/InlineEdit'
import type { LocalSaveContractV1, LocalSaveWorldviewTextFieldV1 } from '../../lib/authoring/local-save-evidence'
import { useMasterCopilot, type PendingMasterCandidate } from '../agent/useMasterCopilot'
import WorldviewAgentControls from './WorldviewAgentControls'
import type { Project } from '../../lib/types'
import type { WorldviewAgentField } from '../../lib/agent/worldview-field-copilot'
import CodexPanel from '../codex/CodexPanel'
import CodexSearchBar from '../codex/CodexSearchBar'
import { useWorldSettingsLayout, WorldSettingsToolbar } from '../longform/WorldSettingsLayout'
import { useCodexStore } from '../../stores/codex'
import { codexEntryInWorld } from '../../lib/types/codex'

// ── 字段定义（统一标签，兼容幻想与历史） ─────────────────────────

interface FieldMeta {
  key: string       // skipKey for buildCtx
  field: LocalSaveWorldviewTextFieldV1
  emoji: string
  label: string
  description: string
  /** 与独立管理面板重叠时的导航提示 */
  hint?: string
}

const FIELDS: FieldMeta[] = worldHumanityPanelFields('zh-CN')
export const WORLDVIEW_HUMANITY_AGENT_FIELDS = FIELDS.map(field => field.field)

// 每个方面(子页) → 其专属词条分类(builtInKey)。下方只显示该方面对应的词条。
const HUMANITY_CODEX_KEYS: Record<string, string[] | undefined> = {
  races: ['race'],
  factions: ['faction'],
  cities: ['city'],
  politics: ['humPolitics'],
  economy: ['humEconomy'],
  culture: ['humCulture'],
  conflicts: ['humConflict'],
  items: ['artifact'],
}

// ── 主面板 ─────────────────────────────────────────────────────

interface Props {
  project: Project
  confirmedLocalSaves?: boolean
  resizableInputs?: boolean
}

export default function WorldviewHumanityPanel({ project, resizableInputs = false, confirmedLocalSaves = false }: Props) {
  const activeGroupId = useWorldGroupStore(s => s.activeGroupId)
  return <ScopedWorldAuthoringBoundary project={project} activeGroupId={activeGroupId}>
    {view => <ScopedHumanityPanel {...view} resizableInputs={resizableInputs} confirmedLocalSaves={confirmedLocalSaves} />}
  </ScopedWorldAuthoringBoundary>
}

function ScopedHumanityPanel({ project, activeGroupId, resizableInputs = false, confirmedLocalSaves = false }: Props & { activeGroupId: number | null }) {
  const { lang } = useTranslation(), t=worldFieldUiTranslator(lang)
  const fields=worldHumanityPanelFields(lang)
  const compact = useWorldSettingsLayout()
  const { worldview, saveWorldview, loadedScope, activeWorldGroupId, loading, loadError, localSaveWitnesses } = useWorldviewStore()
  const { authorScope, reloadCurrent } = useScopedWorldviewReadback(project, activeGroupId)
  const readReady = !loading && !loadError && loadedScope?.projectId === authorScope.projectId
    && loadedScope.worldId === authorScope.worldId && loadedScope.workId === authorScope.workId
    && activeWorldGroupId === (project.enableMultiWorld ? activeGroupId : null)
  const targetWorldGroupId = project.enableMultiWorld ? activeGroupId : (worldview?.worldGroupId ?? null)
  const codex = useCodexStore()
  const legacyExists = (keys: string[]) => {
    if (!authorScope || codex.loadedScope?.projectId !== authorScope.projectId || codex.loadedScope.worldId !== authorScope.worldId) return false
    const ids = new Set(codex.categories.filter(category => keys.includes(category.builtInKey ?? '')).map(category => category.id))
    return codex.entries.some(entry => ids.has(entry.categoryId) && codexEntryInWorld(entry, targetWorldGroupId))
  }

  const copilot = useMasterCopilot({
    project,
    worldGroupId: targetWorldGroupId,
  })

  const [values, setValues] = useState<Record<string, string>>({})
  const [activeKey, setActiveKey] = useState(FIELDS[0].key)
  const [runningField, setRunningField] = useState<WorldviewAgentField | null>(null)

  useEffect(() => {
    if (!readReady) return
    setValues({
      races:     worldview?.races ?? '',
      factions:  worldview?.factionLayout ?? '',
      cities:    worldview?.regionDimensions ?? '',
      politics: worldview?.politicsOverview ?? '',
      economy: worldview?.economyOverview ?? '',
      culture: worldview?.cultureOverview ?? '',
      conflicts: worldview?.internalConflicts ?? '',
      items:     worldview?.itemDesign ?? '',
    })
  }, [worldview, readReady])

  const save = (fieldName: string, v: string) =>
    saveWorldview({ projectId: project.id!, worldGroupId: targetWorldGroupId, [fieldName]: v }, authorScope)

  const pendingWorldviewCandidates = copilot.pendingCandidates.filter(candidate => (
    (['world-origin.worldview-field','world-origin.worldview-field.v2'] as const).some(id => id === candidate.payload.skillId)
  ))
  const pendingWorldviewField = pendingWorldviewCandidates[0]?.payload.worldviewField
  const pendingPanelKey = FIELDS.find(field => field.field === pendingWorldviewField)?.key
  const hasOtherPendingCandidates = copilot.pendingCandidates.some(candidate => (
    !(['world-origin.worldview-field','world-origin.worldview-field.v2'] as const).some(id => id === candidate.payload.skillId)
  ))
  const streamingKeys = new Set<string>()
  const runningPanelKey = FIELDS.find(field => field.field === runningField)?.key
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
            {t('humanityTitle')}</h2>
          {project.enableMultiWorld && <WorldGroupSwitcher />}
        </div>
        <p className="text-xs text-text-muted mt-0.5">
          {t('humanityIntro')}</p>
        {/* 词条搜索:跨本面板所有方面,点结果跳到对应子页 */}
        <div className="mt-3 max-w-xl">
          <CodexSearchBar scope={authorScope} worldGroupId={targetWorldGroupId}
            categoryKeys={[
              ...new Set([
                ...Object.values(HUMANITY_CODEX_KEYS).flat().filter(Boolean),
                'humSociety',
              ] as string[]),
            ]}
            onJump={(catKey) => {
              if (catKey === 'humSociety') {
                setActiveKey('politics')
                return
              }
              const sub = Object.keys(HUMANITY_CODEX_KEYS).find(k => HUMANITY_CODEX_KEYS[k]?.includes(catKey))
              if (sub) setActiveKey(sub)
            }}
          />
        </div>
      </div>}

      <div className={compact ? 'lf-world-columns flex-1 min-h-0' : 'flex flex-1 overflow-hidden'}>
        {/* ── 左侧导航 ── */}
        <nav className="w-max min-w-32 max-w-44 flex-shrink-0 border-r border-border overflow-y-auto py-4 pr-1">
          {fields.map(f => {
            const isActive = f.key === activeKey
            const isFieldStreaming = streamingKeys.has(f.key)
            const hasPendingCandidate = pendingPanelKey === f.key
            return (
              <button
                key={f.key}
                onClick={() => setActiveKey(f.key)}
                className={`w-full text-left px-4 py-2.5 text-sm transition-colors border-l-2 flex items-center gap-1 ${
                  isActive
                    ? 'border-accent bg-accent/8 text-accent font-medium'
                    : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-bg-elevated'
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
        <div className={compact ? 'lf-world-content overflow-y-auto' : 'flex-1 min-w-0 overflow-y-auto p-6'}>
          {compact && <WorldSettingsToolbar title={`${fields.find(field => field.key === activeKey)?.emoji ?? ''} ${fields.find(field => field.key === activeKey)?.label ?? ''}`}
            actions={project.enableMultiWorld && <WorldGroupSwitcher />}
            search={<CodexSearchBar compact scope={authorScope} worldGroupId={targetWorldGroupId}
              categoryKeys={[...new Set([...Object.values(HUMANITY_CODEX_KEYS).flat().filter(Boolean), 'humSociety'] as string[])]}
              onJump={catKey => {
                if (catKey === 'humSociety') { setActiveKey('politics'); return }
                const sub = Object.keys(HUMANITY_CODEX_KEYS).find(key => HUMANITY_CODEX_KEYS[key]?.includes(catKey))
                if (sub) setActiveKey(sub)
              }} />}
          />}
          {fields.map(f => (
            <div key={f.key} className={activeKey === f.key ? '' : 'hidden'}>
              {/* 全貌（上）：现有字段本身就是这个方面的整体概述，带 AI 生成 */}
              <HumanityFieldEditor
                resizableInputs={resizableInputs}
                meta={f}
                value={values[f.key] ?? ''}
                localSave={confirmedLocalSaves ? { identity: { ...authorScope, table: 'worldviews', field: f.field, worldGroupId: targetWorldGroupId }, witness: localSaveWitnesses[f.field] ?? null } : undefined}
                onChange={(v, intent) => {
                  if (intent) return saveWorldview({ projectId: project.id!, worldGroupId: targetWorldGroupId, [f.field]: v }, authorScope, intent)
                  setValues(prev => ({ ...prev, [f.key]: v }))
                  return save(f.field, v)
                }}
                project={project}
                activeGroupId={activeGroupId}
                copilot={copilot}
                candidate={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField === f.field)}
                otherPendingWorldviewLabel={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField !== f.field)?.payload.label}
                hasOtherPendingCandidates={hasOtherPendingCandidates}
                onRunningChange={running => setRunningField(running ? f.field : null)}
                onAdopted={async candidate => {
                  await copilot.adoptCandidate(candidate)
                  await reloadCurrent()
                }}
              />
              {/* 词条（下）：在全貌之下,把"本方面"细化为一个个具体条目(只显示对应那一类,可打星) */}
              {HUMANITY_CODEX_KEYS[f.key] && (
                <div className="mt-6">
                  <h3 className="text-sm font-semibold text-text-primary mb-1">{t('fieldEntriesTitle',{label:f.label})}</h3>
                  <p className="text-xs text-text-muted mb-3">{t('fieldEntriesHelp',{label:f.label})}</p>
                  <CodexPanel
                    project={project}
                    fixedCategoryKeys={HUMANITY_CODEX_KEYS[f.key]}
                    extractionSourceText={values[f.key] ?? ''}
                    embedded
                  />
                {f.key === 'politics' && legacyExists(['humSociety']) && <section aria-label={t('legacySocietyTitle')} className="mt-4 space-y-2">
                <h3 className="text-sm font-semibold">{t('legacySocietyTitle')}</h3>
                <p className="text-xs text-text-muted">{t('legacySocietyHelp')}</p>
                <CodexPanel project={project} fixedCategoryKeys={['humSociety']} embedded existingOnly />
              </section>}
              </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
    </WorldviewReadBoundary>
  )
}

// ── 单字段编辑器（各自独立的 AI 流） ──────────────────────────

function HumanityFieldEditor({
  resizableInputs = false,
  meta,
  value,
  onChange,
  localSave,
  project,
  activeGroupId,
  copilot,
  candidate,
  otherPendingWorldviewLabel,
  hasOtherPendingCandidates,
  onRunningChange,
  onAdopted,
}: {
  meta: FieldMeta
  resizableInputs?: boolean
  value: string
  onChange: InlineSave
  localSave?: LocalSaveContractV1
  project: Project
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
        {!compact && <h3 className="text-lg font-semibold text-text-primary">{meta.emoji} {meta.label}</h3>}
        <p className={compact ? 'lf-world-field-description' : 'mt-1 text-sm text-text-muted'}>{meta.description}</p>
        {meta.hint && (
          <p className="mt-1.5 text-xs text-accent/80 bg-accent/5 border border-accent/15 rounded px-2 py-1">
            💡 {meta.hint}
          </p>
        )}
      </div>

      <div className="bg-bg-surface border border-border rounded-xl p-4">
        <InlineTextarea markdownRead localSave={localSave} inputAreaLayout={inputAreaLayoutV1(resizableInputs, worldviewInputAreaFieldV1(meta.field))} value={value} onChange={onChange} placeholder={meta.description} />
      </div>
      <WorldviewAgentControls
        field={meta.field}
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
