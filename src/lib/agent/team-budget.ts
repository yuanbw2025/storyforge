import { ProjectCopyText as SfForwardedCopy, captureProjectCopyParameter as sfForwardedParameter } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { captureStructuredOutputRepairV1, structuredOutputRepairIssueTextV1 } from '../../i18n/structured-output-repair-source'
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { estimateTokens } from '../ai/context-budget'
import type { ChatMessage } from '../types'

export const AGENT_TEAM_BUDGET_PROFILES = ['economy', 'balanced', 'expanded', 'service-capacity'] as const
export type AgentTeamBudgetProfile = typeof AGENT_TEAM_BUDGET_PROFILES[number]

export interface AgentTeamBudgetPolicy {
  profile: AgentTeamBudgetProfile
  maxTokens: number
  maxCalls: number
  maxCanonRetries: number
}

export interface AgentTeamBudgetEvidence extends AgentTeamBudgetPolicy {
  usedTokens: number
  calls: number
  canonRetries: number
}

export interface AgentTeamCallReservation {
  reservationId: number
  label: string
  estimatedInputTokens: number
  reservedOutputTokens: number
}

const POLICIES: Record<AgentTeamBudgetProfile, AgentTeamBudgetPolicy> = {
  // Zero denotes no application quota for this explicit mode; per-request service capacity still applies.
  'service-capacity': { profile: 'service-capacity', maxTokens: 0, maxCalls: 0, maxCanonRetries: 1 },
  economy: { profile: 'economy', maxTokens: 80_000, maxCalls: 7, maxCanonRetries: 1 },
  balanced: { profile: 'balanced', maxTokens: 160_000, maxCalls: 7, maxCanonRetries: 1 },
  expanded: { profile: 'expanded', maxTokens: 240_000, maxCalls: 7, maxCanonRetries: 1 },
}

export class AgentTeamBudgetExceededError extends SfNativeDiagnosticError {
  constructor(message: string | SfNativeDiagnosticFragment) {
    super(message)
    this.name = 'AgentTeamBudgetExceededError'
  }
}

export function sanitizeAgentTeamBudgetProfile(value: unknown): AgentTeamBudgetProfile {
  return AGENT_TEAM_BUDGET_PROFILES.includes(value as AgentTeamBudgetProfile)
    ? value as AgentTeamBudgetProfile
    : 'balanced'
}

export function resolveAgentTeamBudgetPolicy(
  profile: AgentTeamBudgetProfile,
): AgentTeamBudgetPolicy {
  return { ...POLICIES[profile] }
}

function outputText(value: unknown): string {
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

type BudgetIssue = { code?: string; path?: string; message: string }

class BudgetIssueList extends SfNativeDiagnosticFragment {
  private readonly items: BudgetIssue[]
  constructor(issues: readonly BudgetIssue[], private readonly root: 'object' | 'array') {
    super(issues.map(issue => issue.message).join('；'))
    this.items = issues.map(({code, path, message}) => ({code, path, message}))
  }
  formatNative(locale: LangCode): string {
    if (locale === 'zh-CN') return this.original
    const instructions = captureStructuredOutputRepairV1(locale)
    return this.items.map(issue => issue.code
      ? structuredOutputRepairIssueTextV1(instructions, { ...issue, code: issue.code }, this.root)
      : issue.message).join(' · ')
  }
}

export class AgentTeamBudgetTracker {
  readonly policy: AgentTeamBudgetPolicy
  private usedTokens = 0
  private calls = 0
  private canonRetries = 0
  private nextReservationId = 1
  private readonly outstandingReservations = new Map<number, AgentTeamCallReservation>()

  constructor(profile: AgentTeamBudgetProfile, restored?: AgentTeamBudgetEvidence) {
    this.policy = resolveAgentTeamBudgetPolicy(profile)
    if (restored) {
      const matchesPolicy = restored.profile === this.policy.profile
        && restored.maxTokens === this.policy.maxTokens
        && restored.maxCalls === this.policy.maxCalls
        && restored.maxCanonRetries === this.policy.maxCanonRetries
      const validUsage = Number.isInteger(restored.usedTokens)
        && restored.usedTokens >= 0
        && Number.isInteger(restored.calls)
        && restored.calls >= 0
        && Number.isInteger(restored.canonRetries)
        && restored.canonRetries >= 0
        && restored.canonRetries <= this.policy.maxCanonRetries
      if (!matchesPolicy || !validUsage) {
        throw new AgentTeamBudgetExceededError(new SfForwardedCopy("/source_497d2b4e20e1de4a2d3d0c96",'持久化的 Agent 团队预算证据无效或与当前策略不一致。'))
      }
      this.usedTokens = restored.usedTokens
      this.calls = restored.calls
      this.canonRetries = restored.canonRetries
    }
  }

  reserveCall(input: {
    label: string
    messages: readonly ChatMessage[]
    maxOutputTokens: number
  }): AgentTeamCallReservation {
    const estimatedInputTokens = input.messages
      .reduce((sum, message) => sum + estimateTokens(message.content), 0)
    const reservedOutputTokens = Math.max(1, Math.floor(input.maxOutputTokens))
    this.calls += 1
    const reservation = {
      reservationId: this.nextReservationId++,
      label: input.label,
      estimatedInputTokens,
      reservedOutputTokens,
    }
    this.outstandingReservations.set(reservation.reservationId, reservation)
    return reservation
  }

  settleCall(reservation: AgentTeamCallReservation, output: unknown): void {
    this.consumeReservation(reservation)
    this.usedTokens += reservation.estimatedInputTokens + estimateTokens(outputText(output))
  }

  settleFailedCall(reservation: AgentTeamCallReservation): void {
    this.consumeReservation(reservation)
    this.usedTokens += reservation.estimatedInputTokens
  }

  /** Only for a known refusal before the transport was entered. */
  releaseUnsentCall(reservation: AgentTeamCallReservation): void {
    this.consumeReservation(reservation)
    this.calls -= 1
  }

  private consumeReservation(reservation: AgentTeamCallReservation): void {
    if (this.outstandingReservations.get(reservation.reservationId) !== reservation) {
      throw new AgentTeamBudgetExceededError(((sfForwardedP0) => new SfForwardedCopy("/source_3198e29930e838d0c3ab0a5e",`模型调用“${sfForwardedP0}”的预算预留不存在或已经结算。`,{p0:sfForwardedP0}))(sfForwardedParameter(reservation.label)))
    }
    this.outstandingReservations.delete(reservation.reservationId)
  }

  claimCanonRetry(issues: readonly BudgetIssue[], root: 'object' | 'array' = 'object'): void {
    if (this.canonRetries >= this.policy.maxCanonRetries) {
      const count = this.policy.maxCanonRetries
      const details = new BudgetIssueList(issues, root)
      throw new AgentTeamBudgetExceededError(new SfForwardedCopy('/source_b6aac319edfab10e4e0be7b6',
        `确定性 Canon 校验仍未通过，且本轮 ${count} 次受控打回机会已经用完：${details}`, {p0: count, p1: details}))
    }
    this.canonRetries += 1
  }

  snapshot(): AgentTeamBudgetEvidence {
    return {
      ...this.policy,
      usedTokens: this.usedTokens,
      calls: this.calls,
      canonRetries: this.canonRetries,
    }
  }
}
