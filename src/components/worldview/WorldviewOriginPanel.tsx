import { useTranslation } from '../../i18n'
import { worldFieldUiTranslator } from '../../i18n/world-field-ui'
import { worldOriginPanelFields } from '../../i18n/world-panel-presentation'
import MasterFailure from '../agent/MasterFailure'
import { PowerAuthoringWorkspaceV1 } from './PowerAuthoringControls'
import { useCultivationStore } from '../../stores/cultivation'
import { inputAreaLayoutV1, worldviewInputAreaFieldV1 } from '../../lib/input-area-layout'
import { useScopedWorldviewReadback } from '../../hooks/useScopedWorldviewReadback'
import WorldviewReadBoundary from './WorldviewReadBoundary'
import { useState, useEffect } from 'react'
import { EMPTY_DIVINE_DESIGN } from '../../lib/types/worldview'
import { useWorldviewStore, type WorldviewAuthorPatch } from '../../stores/worldview'
import { useWorldGroupStore } from '../../stores/world-group'
import WorldGroupSwitcher from '../world-group/WorldGroupSwitcher'
import { InlineTextarea, type InlineSave } from '../shared/InlineEdit'
import type { LocalSaveAckV1, LocalSaveContractV1, LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import CodexPanel from '../codex/CodexPanel'
import CodexSearchBar from '../codex/CodexSearchBar'
import { useMasterCopilot, type PendingMasterCandidate } from '../agent/useMasterCopilot'
import WorldviewAgentControls from './WorldviewAgentControls'
import { useWorldSettingsLayout, WorldSettingsToolbar } from '../longform/WorldSettingsLayout'
import WorldviewOriginSidebar, {
  WORLDVIEW_ORIGIN_FIELDS,
  type WorldviewOriginFieldKey,
} from './WorldviewOriginSidebar'
import PowerSystemDetails from './PowerSystemDetails'
import CultivationSystemsPanel from './CultivationSystemsPanel'
import type { Project, DivineDesign } from '../../lib/types'
import type { WorldviewAgentField } from '../../lib/agent/worldview-field-copilot'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'

const AGENT_FIELD_BY_ORIGIN_KEY: Record<WorldviewOriginFieldKey, WorldviewAgentField> = {
  origin: 'worldOrigin',
  power: 'powerHierarchy',
  divine: 'divineDesign',
}

export const WORLDVIEW_ORIGIN_AGENT_FIELDS = Object.values(AGENT_FIELD_BY_ORIGIN_KEY)

interface Props {
  project: Project
  confirmedLocalSaves?: boolean
  resizableInputs?: boolean
  initialWorldviewId?: number | null
  initialField?: WorldviewOriginFieldKey
  onFieldChange?: (field: WorldviewOriginFieldKey, activate: () => void) => void
  initialPowerTarget?: { table: 'powerSystems' | 'cultivationSystems'; recordId: number } | null
}

// ── 主面板 ─────────────────────────────────────────────────────

/** v3 §2.1 — 世界观.世界起源（三个子模块） */
export default function WorldviewOriginPanel({ project, initialWorldviewId, initialField, onFieldChange, initialPowerTarget, resizableInputs = false, confirmedLocalSaves = false }: Props) {
  const { lang } = useTranslation(), t=worldFieldUiTranslator(lang)
  const fields=worldOriginPanelFields(lang)
  const compact = useWorldSettingsLayout()
  const { worldview, saveWorldview, localSaveWitnesses, loading, loadError, loadedScope, activeWorldGroupId } = useWorldviewStore()
  const activeGroupId = useWorldGroupStore(s => s.activeGroupId)
  const { authorScope, reloadCurrent } = useScopedWorldviewReadback(project, activeGroupId)
  const targetWorldGroupId = project.enableMultiWorld ? activeGroupId : (worldview?.worldGroupId ?? null)
  const readReady = !loading && !loadError && loadedScope?.projectId === authorScope.projectId
    && loadedScope.worldId === authorScope.worldId && loadedScope.workId === authorScope.workId
    && activeWorldGroupId === (project.enableMultiWorld ? activeGroupId : null)
  const copilot = useMasterCopilot({
    project,
    worldGroupId: targetWorldGroupId,
  })

  const [active, setActive] = useState<WorldviewOriginFieldKey>(initialPowerTarget ? 'power' : initialField ?? 'origin')
  const [worldOrigin, setWorldOrigin] = useState('')
  const [powerHierarchy, setPowerHierarchy] = useState('')
  const [divineDesign, setDivineDesign] = useState<DivineDesign>({ ...EMPTY_DIVINE_DESIGN })
  const [runningField, setRunningField] = useState<WorldviewAgentField | null>(null)
  useInitialRecordTarget(initialWorldviewId, worldview?.id === initialWorldviewId)

  const powerTargetKey = initialPowerTarget ? `${initialPowerTarget.table}:${initialPowerTarget.recordId}` : null
  useEffect(() => {
    setActive(powerTargetKey ? 'power' : initialField ?? 'origin')
  }, [initialField, powerTargetKey])

  // 同步 store -> 本地 state
  useEffect(() => {
    if (!readReady) return
    setWorldOrigin(worldview?.worldOrigin ?? '')
    setPowerHierarchy(worldview?.powerHierarchy ?? '')
    setDivineDesign(worldview?.divineDesign || { ...EMPTY_DIVINE_DESIGN })
  }, [worldview, readReady])

  // 通用保存
  const save = (patch: WorldviewAuthorPatch) =>
    saveWorldview({ projectId: project.id!, worldGroupId: targetWorldGroupId, ...patch }, authorScope)

  const pendingWorldviewCandidates = copilot.pendingCandidates.filter(candidate => (
    (['world-origin.worldview-field','world-origin.worldview-field.v2'] as const).some(id => id === candidate.payload.skillId)
  ))
  const pendingWorldviewField = pendingWorldviewCandidates[0]?.payload.worldviewField
  const pendingOriginKey = (Object.entries(AGENT_FIELD_BY_ORIGIN_KEY) as Array<[
    WorldviewOriginFieldKey,
    WorldviewAgentField,
  ]>).find(([, field]) => field === pendingWorldviewField)?.[0]
  const hasOtherPendingCandidates = copilot.pendingCandidates.some(candidate => (
    !(['world-origin.worldview-field','world-origin.worldview-field.v2'] as const).some(id => id === candidate.payload.skillId)
  ))
  const streamingKeys = new Set<string>()
  const pendingKeys = new Set<string>()
  const runningOriginKey = (Object.entries(AGENT_FIELD_BY_ORIGIN_KEY) as Array<[
    WorldviewOriginFieldKey,
    WorldviewAgentField,
  ]>).find(([, field]) => field === runningField)?.[0]
  if (copilot.busy && runningOriginKey) streamingKeys.add(runningOriginKey)
  if (pendingOriginKey) pendingKeys.add(pendingOriginKey)

  useEffect(() => {
    if (pendingOriginKey) setActive(pendingOriginKey)
  }, [pendingOriginKey])

  return (
    <WorldviewReadBoundary onRetry={reloadCurrent} ready={readReady}>
    <div
      {...initialRecordTargetAttributes(worldview?.id === initialWorldviewId, worldview?.id)}
      className={`worldview-origin-panel flex flex-col w-full ${compact ? 'lf-world-panel' : 'max-w-5xl space-y-4'} rounded-xl ${
        worldview?.id === initialWorldviewId ? INITIAL_RECORD_TARGET_CLASS : ''
      }`}
    >
      {/* 顶部 */}
      {!compact && <div className="pb-4 border-b border-border/40">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xl font-bold text-text-primary flex items-center gap-2">
            {t('originTitle')}</h2>
          {project.enableMultiWorld && <WorldGroupSwitcher />}
        </div>
        <p className="text-xs text-text-muted mt-0.5">
          {t('originIntro')}</p>
        <div className="mt-3 max-w-xl">
          <CodexSearchBar scope={authorScope} worldGroupId={targetWorldGroupId}
            categoryKeys={['originPower', 'originDeity']}
            onJump={(catKey) => setActive(catKey === 'originDeity' ? 'divine' : 'power')}
          />
        </div>
      </div>}

      <div className={`worldview-origin-layout ${compact ? 'lf-world-columns' : 'flex gap-4'}`}>
        {/* ── 左侧边栏 ── */}
        <WorldviewOriginSidebar
          active={active}
          streamingKeys={streamingKeys}
          pendingKeys={pendingKeys}
          onSelect={field => {
            const activate = () => setActive(field)
            if (onFieldChange) onFieldChange(field, activate)
            else activate()
          }}
        />

        {/* ── 右侧：所有字段同时渲染，hidden 控制显示 ── */}
        <div className={compact ? 'lf-world-content' : 'flex-1 min-w-0'}>
          {compact && <WorldSettingsToolbar title={<>{fields.find(field => field.key === active)?.icon} {fields.find(field => field.key === active)?.label}</>}
            actions={project.enableMultiWorld && <WorldGroupSwitcher />}
            search={<CodexSearchBar compact scope={authorScope} worldGroupId={targetWorldGroupId}
              categoryKeys={['originPower', 'originDeity']} onJump={key => setActive(key === 'originDeity' ? 'divine' : 'power')} />}
          />}
          {/* 世界来源 */}
          <div className={active === 'origin' ? '' : 'hidden'}>
            <TextFieldEditor
              resizableInputs={resizableInputs}
              field={fields[0]}
              value={worldOrigin}
              localSave={confirmedLocalSaves ? { identity: { ...authorScope, table: 'worldviews', field: 'worldOrigin', worldGroupId: targetWorldGroupId }, witness: localSaveWitnesses.worldOrigin ?? null } : undefined}
              onChange={(v, intent) => {
                if (intent) return saveWorldview({ projectId: project.id!, worldGroupId: targetWorldGroupId, worldOrigin: v }, authorScope, intent)
                setWorldOrigin(v); return save({ worldOrigin: v })
              }}
              project={project}
              agentField="worldOrigin"
              activeGroupId={activeGroupId}
              copilot={copilot}
              candidate={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField === 'worldOrigin')}
              otherPendingWorldviewLabel={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField !== 'worldOrigin')?.payload.label}
              hasOtherPendingCandidates={hasOtherPendingCandidates}
              onRunningChange={running => setRunningField(running ? 'worldOrigin' : null)}
              onAdopted={async candidate => {
                await copilot.adoptCandidate(candidate)
                await reloadCurrent()
              }}
            />
          </div>

          {/* 力量体系:全貌(上) + 具体词条(下) */}
          <div className={active === 'power' ? '' : 'hidden'}>
            <TextFieldEditor
              resizableInputs={resizableInputs}
              field={fields[1]}
              value={powerHierarchy}
              localSave={confirmedLocalSaves ? { identity: { ...authorScope, table: 'worldviews', field: 'powerHierarchy', worldGroupId: targetWorldGroupId }, witness: localSaveWitnesses.powerHierarchy ?? null } : undefined}
              onChange={(v, intent) => {
                if (intent) return saveWorldview({ projectId: project.id!, worldGroupId: targetWorldGroupId, powerHierarchy: v }, authorScope, intent)
                setPowerHierarchy(v); return save({ powerHierarchy: v })
              }}
              project={project}
              agentField="powerHierarchy"
              activeGroupId={activeGroupId}
              copilot={copilot}
              candidate={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField === 'powerHierarchy')}
              otherPendingWorldviewLabel={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField !== 'powerHierarchy')?.payload.label}
              hasOtherPendingCandidates={hasOtherPendingCandidates}
              onRunningChange={running => setRunningField(running ? 'powerHierarchy' : null)}
              onAdopted={async candidate => {
                await copilot.adoptCandidate(candidate)
                await reloadCurrent()
              }}
            />
            <PowerAuthoringWorkspaceV1 key={`${authorScope.worldId}:${authorScope.workId}:${targetWorldGroupId}`} project={project} copilot={copilot} onDone={async () => { await reloadCurrent(); await useCultivationStore.getState().loadAll(authorScope) }}>
            <PowerSystemDetails resizableInputs={resizableInputs} project={project} initialRecordId={initialPowerTarget?.table === 'powerSystems' ? initialPowerTarget.recordId : null}/>
            <CultivationSystemsPanel resizableInputs={resizableInputs} project={project} initialSystemId={initialPowerTarget?.table === 'cultivationSystems' ? initialPowerTarget.recordId : null}/>
            </PowerAuthoringWorkspaceV1>
            <div className="mt-6">
              <h3 className="text-sm font-semibold text-text-primary mb-1">{t('powerEntriesTitle')}</h3>
              <p className="text-xs text-text-muted mb-3">{t('powerEntriesHelp')}</p>
              <CodexPanel
                project={project}
                fixedCategoryKeys={['originPower']}
                extractionSourceText={powerHierarchy}
                embedded
              />
            </div>
          </div>

          {/* 神明与信仰:全貌(上) + 具体词条(下) */}
          <div className={active === 'divine' ? '' : 'hidden'}>
            <DivineFieldEditor
              resizableInputs={resizableInputs}
              field={fields[2]}
              divineDesign={divineDesign}
              localSaveFor={confirmedLocalSaves ? key => ({
                identity: { ...authorScope, table: 'worldviews', field: `divineDesign.${key}`, worldGroupId: targetWorldGroupId },
                witness: localSaveWitnesses[`divineDesign.${key}`] ?? null,
              }) : undefined}
              onDivineChange={async (next, intent) => {
                if (intent) return saveWorldview({ projectId: project.id!, worldGroupId: targetWorldGroupId, divineDesign: next }, authorScope, intent)
                setDivineDesign(current => ({ ...current, ...next }))
                await save({ divineDesign: next })
              }}
              project={project}
              activeGroupId={activeGroupId}
              copilot={copilot}
              candidate={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField === 'divineDesign')}
              otherPendingWorldviewLabel={pendingWorldviewCandidates.find(candidate => candidate.payload.worldviewField !== 'divineDesign')?.payload.label}
              hasOtherPendingCandidates={hasOtherPendingCandidates}
              onRunningChange={running => setRunningField(running ? 'divineDesign' : null)}
              onAdopted={async candidate => {
                await copilot.adoptCandidate(candidate)
                await reloadCurrent()
              }}
            />
            <div className="mt-6">
              <h3 className="text-sm font-semibold text-text-primary mb-1">{t('deityEntriesTitle')}</h3>
              <p className="text-xs text-text-muted mb-3">{t('deityEntriesHelp')}</p>
              <CodexPanel
                project={project}
                fixedCategoryKeys={['originDeity']}
                extractionSourceText={[
                  divineDesign.divineNames,
                  divineDesign.divineRank,
                  divineDesign.divineRules,
                ].filter(Boolean).join('\n\n')}
                embedded
              />
            </div>
          </div>
        </div>
      </div>
    </div>
    </WorldviewReadBoundary>
  )
}

// ── 文本字段编辑器（世界来源 / 力量体系） ────────────────────────

function TextFieldEditor({
  resizableInputs = false,
  field,
  value,
  onChange,
  localSave,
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
  field: typeof WORLDVIEW_ORIGIN_FIELDS[number]
  resizableInputs?: boolean
  value: string
  onChange: InlineSave
  localSave?: LocalSaveContractV1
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
    <div className="space-y-4">
      <div>
        {!compact && <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
          <span>{field.icon}</span> {field.label}
        </h2>}
        <p className="text-xs text-text-muted mt-0.5">{field.desc}</p>
      </div>

      <div className="bg-bg-surface border border-border rounded-lg p-4">
        <InlineTextarea markdownRead localSave={localSave} inputAreaLayout={inputAreaLayoutV1(resizableInputs, worldviewInputAreaFieldV1(agentField))} value={value} onChange={onChange} placeholder={field.desc} />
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

// ── 神明与信仰编辑器（人工字段 + 受治理结构化候选） ────────────────

function DivineFieldEditor({
  resizableInputs = false,
  field,
  divineDesign,
  onDivineChange,
  localSaveFor,
  project,
  activeGroupId,
  copilot,
  candidate,
  otherPendingWorldviewLabel,
  hasOtherPendingCandidates,
  onRunningChange,
  onAdopted,
}: {
  field: typeof WORLDVIEW_ORIGIN_FIELDS[number]
  resizableInputs?: boolean
  divineDesign: DivineDesign
  onDivineChange: (next: Partial<DivineDesign>, intent?: LocalSaveIntentV1) => Promise<void | LocalSaveAckV1>
  localSaveFor?: (key: 'divineRank' | 'divineNames' | 'divineRules') => LocalSaveContractV1
  project: Project
  activeGroupId: number | null
  copilot: ReturnType<typeof useMasterCopilot>
  candidate?: PendingMasterCandidate
  otherPendingWorldviewLabel?: string
  hasOtherPendingCandidates: boolean
  onRunningChange: (running: boolean) => void
  onAdopted: (candidate: PendingMasterCandidate) => Promise<void>
}) {
  const { lang } = useTranslation(), t=worldFieldUiTranslator(lang)
  const [toggleSaving, setToggleSaving] = useState(false)
  const compact = useWorldSettingsLayout()
  const [toggleFailure, setToggleFailure] = useState<{ cause: unknown; retry: () => Promise<void> } | null>(null)
  const saveDivinity = async (hasDivinity: boolean, writer = onDivineChange) => {
    setToggleSaving(true)
    try {
      await writer({ hasDivinity })
      setToggleFailure(null)
    } catch (cause) {
      setToggleFailure({
        cause,
        retry: () => saveDivinity(hasDivinity, writer),
      })
    } finally { setToggleSaving(false) }
  }
  return (
    <div className="space-y-4">
      <div>
        {!compact && <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
          <span>{field.icon}</span> {field.label}
        </h2>}
        <p className="text-xs text-text-muted mt-0.5">{field.desc}</p>
      </div>

      {/* 存在神明/信仰 checkbox */}
      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input
          type="checkbox"
          checked={divineDesign.hasDivinity}
          disabled={toggleSaving}
          onChange={e => { void saveDivinity(e.target.checked) }}
          className="accent-accent"
        />
        <span className="text-text-secondary">{t('divinityToggle')}</span>
      </label>

      {toggleFailure && <div className="text-xs text-error">
        <MasterFailure cause={toggleFailure.cause} message={t('divinitySaveFailed')} className="text-xs text-error" />
        <button type="button" disabled={toggleSaving} onClick={() => { void toggleFailure.retry() }} className="underline">{t('retrySave')}</button>
      </div>}

      {divineDesign.hasDivinity && (
        <div className="space-y-0 divide-y divide-border/40">
          <div className="flex gap-4 py-3 first:pt-0">
            <span className="w-24 shrink-0 text-xs text-text-muted pt-0.5 text-right">{t('divineLabel_divineRank')}</span>
            <div className="flex-1 min-w-0">
              <InlineTextarea
                markdownRead
                inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'world.divineRank')}
                value={divineDesign.divineRank}
                localSave={localSaveFor?.('divineRank')}
                onChange={(v, intent) => onDivineChange({ divineRank: v }, intent)}
                placeholder={t('divineExample_divineRank')}
              />
            </div>
          </div>
          <div className="flex gap-4 py-3">
            <span className="w-24 shrink-0 text-xs text-text-muted pt-0.5 text-right">{t('divineLabel_divineNames')}</span>
            <div className="flex-1 min-w-0">
              <InlineTextarea
                markdownRead
                inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'world.divineNames')}
                value={divineDesign.divineNames}
                localSave={localSaveFor?.('divineNames')}
                onChange={(v, intent) => onDivineChange({ divineNames: v }, intent)}
                placeholder={t('divineExample_divineNames')}
              />
            </div>
          </div>
          <div className="flex gap-4 py-3">
            <span className="w-24 shrink-0 text-xs text-text-muted pt-0.5 text-right">{t('divineLabel_divineRules')}</span>
            <div className="flex-1 min-w-0">
              <InlineTextarea
                markdownRead
                inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'world.divineRules')}
                value={divineDesign.divineRules}
                localSave={localSaveFor?.('divineRules')}
                onChange={(v, intent) => onDivineChange({ divineRules: v }, intent)}
                placeholder={t('divineExample_divineRules')}
              />
            </div>
          </div>
        </div>
      )}

      <WorldviewAgentControls
        field="divineDesign"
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
