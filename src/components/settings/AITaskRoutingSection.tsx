import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import './ai-task-routing.css'
import type { AIConfigPreset } from '../../lib/types'
import {
  AGENT_ROLE_TASK_KINDS,
  GENERAL_AI_TASK_KINDS,
  type AITaskKind,
  type AITaskRoutes,
} from '../../lib/ai/task-routing'
import {
  AGENT_CONTEXT_TASK_KINDS,
  type AgentContextProfile,
  type AgentContextProfiles,
  type AgentContextTaskKind,
} from '../../lib/agent/context-policy'
import type { AgentTeamBudgetProfile } from '../../lib/agent/team-budget'
import type { CreativeQualityModeV1 } from '../../lib/agent/creative-reliability'



interface Props {
  presets: AIConfigPreset[]
  routes: AITaskRoutes
  contextProfiles: AgentContextProfiles
  teamBudgetProfile: AgentTeamBudgetProfile
  creativeQualityMode: CreativeQualityModeV1
  onSetRoute: (taskKind: AITaskKind, presetId: string | null) => void
  onSetContextProfile: (taskKind: AgentContextTaskKind, profile: AgentContextProfile) => void
  onSetTeamBudgetProfile: (profile: AgentTeamBudgetProfile) => void
  onSetCreativeQualityMode: (mode: CreativeQualityModeV1) => void
}







function isContextTaskKind(taskKind: AITaskKind): taskKind is AgentContextTaskKind {
  return AGENT_CONTEXT_TASK_KINDS.includes(taskKind as AgentContextTaskKind)
}

export default function AITaskRoutingSection({
  presets,
  routes,
  contextProfiles,
  teamBudgetProfile,
  creativeQualityMode,
  onSetRoute,
  onSetContextProfile,
  onSetTeamBudgetProfile,
  onSetCreativeQualityMode,
}: Props) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()
const TASK_ROUTE_META: Record<AITaskKind, { label: string; description: string }> = {
  creation: { label: sfProjectCopy.text("/source_8c09a15647a30e00719ceec7"), description: sfProjectCopy.text("/source_2f411ef51252d4536213e1a0") },
  extraction: { label: sfProjectCopy.text("/source_08c299bedc63df70f83c327f"), description: sfProjectCopy.text("/source_d8e590b83437eecd9c11a094") },
  analysis: { label: sfProjectCopy.text("/source_7e652f4db8423363824fa420"), description: sfProjectCopy.text("/source_d88f2bcdb581a4176a238ffc") },
  review: { label: sfProjectCopy.text("/source_585ed1a4ef08a80e839d6995"), description: sfProjectCopy.text("/source_4953f4c5836fcfba3224dfec") },
  'agent-orchestrator': { label: sfProjectCopy.text("/source_bf55eb6156c80878a4c56741"), description: sfProjectCopy.text("/source_7bd791e6ae2003253ec8ce8b") },
  'agent-world-origin': { label: sfProjectCopy.text("/source_bf8a14eba15310f6ac1c8bae"), description: sfProjectCopy.text("/source_20b50737e9797303f9dd0b34") },
  'agent-character': { label: sfProjectCopy.text("/source_aeed392ee6125fa5a4816b0e"), description: sfProjectCopy.text("/source_bc235b5aaf78e8b7c2339b4a") },
  'agent-inspiration': { label: sfProjectCopy.text("/source_d6ff985525f027050d06fa93"), description: sfProjectCopy.text("/source_d2321edf7ed3c6fd56da4308") },
  'agent-outline': { label: sfProjectCopy.text("/source_459fd70499d81b3886269149"), description: sfProjectCopy.text("/source_35df7fac1656011af9047b1b") },
  'agent-prose': { label: sfProjectCopy.text("/source_80911dc2bb442da9e63ec240"), description: sfProjectCopy.text("/source_ed3f27c0961bf8b4e9876ca2") },
}

const CONTEXT_PROFILE_META: Record<AgentContextProfile, { label: string; description: string }> = {
  lean: { label: sfProjectCopy.text("/source_a2d590bbd6d16a3b871df0a2"), description: sfProjectCopy.text("/source_feedb8203d48c85b4c36154b") },
  balanced: { label: sfProjectCopy.text("/source_8dd1fceed43b6a459e227f2f"), description: sfProjectCopy.text("/source_820c706de986dd4404d3e64b") },
  full: { label: sfProjectCopy.text("/source_196881f2ea1bd02c4cc179bc"), description: sfProjectCopy.text("/source_d6921fbe51cf92aa2a847042") },
}

const TEAM_BUDGET_META: Record<AgentTeamBudgetProfile, { label: string; description: string }> = {
  'service-capacity': { label: sfProjectCopy.text("/source_b3a597fe91f6bdaac32d8468"), description: sfProjectCopy.text("/source_70630356b58167585e093963") },
  economy: { label: sfProjectCopy.text("/source_adde7ca654535fbae49a9caf"), description: sfProjectCopy.text("/source_0bcc3557161db28fa67d1fbc") },
  balanced: { label: sfProjectCopy.text("/source_8dd1fceed43b6a459e227f2f"), description: sfProjectCopy.text("/source_91c927db343b6e06cc57d0c7") },
  expanded: { label: sfProjectCopy.text("/source_52b60cf62c82505c1800e014"), description: sfProjectCopy.text("/source_0d5496f5c69d6425a898a5d8") },
}

const CREATIVE_QUALITY_META: Record<CreativeQualityModeV1, { label: string; description: string }> = {
  economy: { label: sfProjectCopy.text("/source_adde7ca654535fbae49a9caf"), description: sfProjectCopy.text("/source_03fbf7443869089037673c7b") },
  balanced: { label: sfProjectCopy.text("/source_8dd1fceed43b6a459e227f2f"), description: sfProjectCopy.text("/source_c176e667c72656146727f23f") },
  refine: { label: sfProjectCopy.text("/source_a5f7ad7e443f5f704c53f2fb"), description: sfProjectCopy.text("/source_8fdb30a9942d0f8cbb6cae21") },
}


  const renderModelSelect = (taskKind: AITaskKind) => {
    const selectedPreset = presets.find(preset => preset.id === routes[taskKind])
    return (
      <select value={selectedPreset?.id ?? ''}
        onChange={event => onSetRoute(taskKind, event.target.value || null)}
        aria-label={sfProjectCopy2.text("/source_41a4bdbed982cf989455cd3c", {p0: (`${(TASK_ROUTE_META[taskKind].label)}`)})}
        className="ai-route-select rounded border border-border bg-bg-surface px-2 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none">
        <option value=""><SfProjectMessage id="/source_be7b806b736a20ae01be198f" /></option>
        {presets.map(preset => (
          <option key={preset.id} value={preset.id}>{preset.name} · {preset.config.provider}/{preset.config.model}</option>
        ))}
      </select>
    )
  }

  const renderGeneralRoutes = () => (
    <div className="ai-routing-grid ai-routing-general">
      {GENERAL_AI_TASK_KINDS.map(taskKind => (
        <label key={taskKind} className="ai-route-card rounded border border-border bg-bg-base p-2.5">
          <span className="block text-sm font-medium text-text-primary">{TASK_ROUTE_META[taskKind].label}</span>
          <span className="block text-[13px] leading-4 text-text-muted">{TASK_ROUTE_META[taskKind].description}</span>
          {renderModelSelect(taskKind)}
        </label>
      ))}
    </div>
  )

  return (
    <div className="ai-task-routing mb-4 border-b border-border/50 pb-4">
      <div className="mb-2">
        <h4 className="text-sm font-medium text-text-secondary"><SfProjectMessage id="/source_6aed35d39c35d18a8aaa1737" /></h4>
        <p className="mt-1 text-[13px] text-text-muted">
          <SfProjectMessage id="/source_5ae1e8e0961f7c9c07f7ec3c" /></p>
      </div>
      {renderGeneralRoutes()}
      <div className="mb-2 mt-4">
        <h5 className="text-sm font-medium text-text-secondary"><SfProjectMessage id="/source_77062ddedee905ba243563ac" /></h5>
        <p className="mt-1 text-[13px] text-text-muted">
          <SfProjectMessage id="/source_8f5b884e9e49f9a9025d85dc" /></p>
      </div>
      <section className="ai-team-strategy rounded-lg border border-border bg-bg-base" aria-label={sfProjectCopy.text("/source_d75f288fe6bd0b0eabc76182")}>
        <h6 className="text-xs font-medium text-text-secondary"><SfProjectMessage id="/source_d75f288fe6bd0b0eabc76182" /></h6>
        <div className="ai-team-controls">
          <label className="ai-team-control">
            <span className="block text-sm font-medium text-text-primary"><SfProjectMessage id="/source_e285b74a159986865a56e42c" /></span>
            <select
              value={creativeQualityMode}
              onChange={event => onSetCreativeQualityMode(event.target.value as CreativeQualityModeV1)}
              aria-label={sfProjectCopy.text("/source_e285b74a159986865a56e42c")}
              className="ai-route-select mt-2 w-full rounded border border-border bg-bg-surface px-2 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none"
            >
              {(Object.entries(CREATIVE_QUALITY_META) as Array<[CreativeQualityModeV1, typeof CREATIVE_QUALITY_META[CreativeQualityModeV1]]>)
                .map(([mode, meta]) => (
                  <option key={mode} value={mode}>{meta.label}</option>
                ))}
            </select>
            <span className="ai-team-selected-detail text-text-muted"><SfProjectMessage id="/source_283a74fd9d091acd1932c56b" params={{p0: (CREATIVE_QUALITY_META[creativeQualityMode].description)}} /></span>
          </label>
          <label className="ai-team-control">
            <span className="block text-sm font-medium text-text-primary"><SfProjectMessage id="/source_53dc031ad7f3b7a8ad012b00" /></span>
            <select
              value={teamBudgetProfile}
              onChange={event => onSetTeamBudgetProfile(event.target.value as AgentTeamBudgetProfile)}
              aria-label={sfProjectCopy.text("/source_1ed18c8cd17a0fd71e8ceb92")}
              className="ai-route-select mt-2 w-full rounded border border-border bg-bg-surface px-2 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none"
            >
              {(Object.entries(TEAM_BUDGET_META) as Array<[AgentTeamBudgetProfile, typeof TEAM_BUDGET_META[AgentTeamBudgetProfile]]>)
                .map(([profile, meta]) => (
                  <option key={profile} value={profile}>{meta.label}</option>
                ))}
            </select>
            <span className="ai-team-selected-detail text-text-muted"><SfProjectMessage id="/source_0be0b25f5f03afb895f185c6" params={{p0: (TEAM_BUDGET_META[teamBudgetProfile].description)}} /></span>
          </label>
        </div>
      </section>
      <div className="ai-team-roles rounded-lg border border-border" role="group" aria-label={sfProjectCopy.text("/source_fa70ad591fbfa69566fc2bf5")}>
        <div className="ai-team-role-head text-xs text-text-muted" aria-hidden="true">
          <span><SfProjectMessage2 id="/source_652dfd4991d7042808ccbb66" /></span><span><SfProjectMessage id="/source_cc1c6dcf7415908df2818fb3" /></span><span><SfProjectMessage id="/source_fd14ae1f8c35190abc2cb5f3" /></span>
        </div>
        {AGENT_ROLE_TASK_KINDS.map(taskKind => {
          const selectedPreset = presets.find(preset => preset.id === routes[taskKind])
          const contextTask = isContextTaskKind(taskKind)
          return <div key={taskKind} className="ai-team-role-row">
            <div className="ai-team-role-info">
              <span className="block text-sm font-medium text-text-primary">{TASK_ROUTE_META[taskKind].label}</span>
              <span className="ai-team-description text-text-muted">{TASK_ROUTE_META[taskKind].description}</span>
            </div>
            <label className="ai-team-role-model">
              <span className="ai-team-mobile-label text-xs text-text-muted"><SfProjectMessage id="/source_cc1c6dcf7415908df2818fb3" /></span>
              {renderModelSelect(taskKind)}
              {selectedPreset && <span className="ai-team-description text-text-muted">
                {selectedPreset.name} · {selectedPreset.config.provider}/{selectedPreset.config.model}
              </span>}
            </label>
            {contextTask ? <label className="ai-team-role-context">
              <span className="ai-team-mobile-label text-xs text-text-muted"><SfProjectMessage id="/source_fd14ae1f8c35190abc2cb5f3" /></span>
              <select value={contextProfiles[taskKind]}
                title={CONTEXT_PROFILE_META[contextProfiles[taskKind]].description}
                onChange={event => onSetContextProfile(taskKind, event.target.value as AgentContextProfile)}
                aria-label={sfProjectCopy2.text("/source_ca4ce7758dfe2c3ca6ef7ed2", {p0: (`${(TASK_ROUTE_META[taskKind].label)}`)})}
                className="ai-route-select rounded border border-border bg-bg-surface text-text-primary focus:border-accent focus:outline-none">
                {(Object.entries(CONTEXT_PROFILE_META) as Array<[AgentContextProfile, typeof CONTEXT_PROFILE_META[AgentContextProfile]]>)
                  .map(([profile, meta]) => <option key={profile} value={profile}>{meta.label}</option>)}
              </select>
            </label> : <div className="ai-team-description ai-team-orchestrator-note text-text-muted"><SfProjectMessage id="/source_3b57d6616b4335af1d883185" /></div>}
          </div>
        })}
      </div>
      {presets.length === 0 && (
        <p className="mt-2 text-[13px] text-amber-400"><SfProjectMessage id="/source_6480c1016363a843980670bf" /></p>
      )}
    </div>
  )
}
