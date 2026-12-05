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

const TASK_ROUTE_META: Record<AITaskKind, { label: string; description: string }> = {
  creation: { label: '创作生成', description: '正文、大纲、细纲、世界观与角色生成' },
  extraction: { label: '结构提取', description: '状态、事实、物品、关系、词条与导入解析' },
  analysis: { label: '分析总结', description: '参考资料、摘要、文风学习与检索分析' },
  review: { label: '审查校验', description: '章节审校、一致性检查、场景与历史考证' },
  'agent-orchestrator': { label: '主 Agent 编排', description: '拆分任务、安排依赖；不直接生成作品' },
  'agent-world-origin': { label: '世界领域 Agent', description: '世界来源与文明起点生成' },
  'agent-character': { label: '角色领域 Agent', description: '新角色设计' },
  'agent-inspiration': { label: '灵感领域 Agent', description: '项目灵感反推' },
  'agent-outline': { label: '大纲领域 Agent', description: '卷纲与章纲生成' },
  'agent-prose': { label: '正文领域 Agent', description: '空白章生成与显式续写' },
}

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

const CONTEXT_PROFILE_META: Record<AgentContextProfile, { label: string; description: string }> = {
  lean: { label: '精简', description: '约 45% 登记源预算，优先节省输入' },
  balanced: { label: '均衡（推荐）', description: '约 72% 登记源预算，兼顾质量与成本' },
  full: { label: '完整', description: '沿用登记源完整预算，适合高风险长上下文任务' },
}

const TEAM_BUDGET_META: Record<AgentTeamBudgetProfile, { label: string; description: string }> = {
  'service-capacity': { label: '按服务容量', description: '不设应用层总 token 和调用额度，单次请求遵从实际服务容量' },
  economy: { label: '节省', description: '每轮最多约 80K tokens' },
  balanced: { label: '均衡（推荐）', description: '每轮最多约 160K tokens' },
  expanded: { label: '充分', description: '每轮最多约 240K tokens' },
}

const CREATIVE_QUALITY_META: Record<CreativeQualityModeV1, { label: string; description: string }> = {
  economy: { label: '节省', description: '一次生成，只做免费本地校验' },
  balanced: { label: '均衡（推荐）', description: '必要时最多一次定向修复' },
  refine: { label: '精修', description: '自动调用仍为 1+1；语义评审由作者另行触发' },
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
