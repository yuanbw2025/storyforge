import { compareHistoricalDatesV1 } from '../history/year-format'
/**
 * Phase 32.3 — 世界规则清单生成器（World Rules Manifest）
 *
 * 将用户填写的「真实与幻想」数据（WorldRulesProfile）转成结构化文本，
 * 注入所有 AI prompt 的 system / context 层。
 *
 * 设计原则：
 * - 只输出非空节点，不浪费 token
 * - 史实锚点（historicalAnchors）和架空改造（fictionalAdaptations）分区显示
 * - 冲突优先级作为 AI 裁决依据
 * - 历史时间线事件（isHistorical=true）自动注入为不可违反的锚点
 * - 历史关键词按分类注入为时代质感约束
 * - 不设硬性 token 上限，仅提供估算供 UI 展示
 */

import type { WorldRulesProfile } from '../types/world-rules'
import { buildWorldRulesManifest } from './world-rules-context-text'
import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
export { buildWorldRulesManifest } from './world-rules-context-text'
export type { ManifestOptions } from './world-rules-context-text'

// ── Token 估算（供 UI 展示） ─────────────────────────────────────

/**
 * 估算清单文本的 token 数（中文约 0.6 token/字符）
 */
export function estimateManifestTokens(manifestText: string): number {
  if (!manifestText) return 0
  // 中文：约 1.5 字符/token → 0.67 token/字符
  // 英文/数字：约 4 字符/token → 0.25 token/字符
  // 混合文本取 0.6 作为中文为主的估算
  return Math.ceil(manifestText.length * 0.6)
}

// ── 便捷：从 DB 读取并生成完整清单 ────────────────────────────

import { readOwnedRows, resolveScope } from '../workspace/scope'
import type { WorkspaceScope } from '../types/world-ownership'

/**
 * 一站式：从 DB 读取项目的世界规则 + 时间线 + 关键词，生成完整清单。
 * 用于 prompt 注入时调用。
 */
async function resolveDefaultWorldRulesProfile(projectId: number, scope?: WorkspaceScope): Promise<WorldRulesProfile | null> {
  const resolved = scope ?? await resolveScope({ projectId })
  const profiles = await readOwnedRows<WorldRulesProfile>(resolved, 'worldRulesProfiles', { owner: 'world' })
  const nullProfile = profiles.find(p => (p.worldGroupId ?? null) === null)
  if (nullProfile) return nullProfile
  const primary = await readOwnedRows<any>(resolved, 'worldGroups', { owner: 'world' })
    .then(groups => groups.find(g => g.type === 'primary') ?? groups.sort((a, b) => a.order - b.order)[0])
  if (!primary?.id) return null
  return profiles.find(p => p.worldGroupId === primary.id) ?? null
}

export async function buildWorldRulesContext(
  projectId: number,
  worldGroupId?: number | null,
  scope?: WorkspaceScope,
  translator: RegisteredContextTranslator = translateRegisteredContextSource,
): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  // 1. 读世界规则 profile
  const profile = worldGroupId !== undefined
    ? (await readOwnedRows<WorldRulesProfile>(resolved, 'worldRulesProfiles', { owner: 'world' }))
      .find(p => (p.worldGroupId ?? null) === (worldGroupId ?? null)) ?? null
    : await resolveDefaultWorldRulesProfile(projectId, resolved)

  if (!profile) return ''
  const effectiveWorldGroupId = worldGroupId !== undefined
    ? (worldGroupId ?? null)
    : (profile.worldGroupId ?? null)
  const shouldFilterWorld = worldGroupId !== undefined || effectiveWorldGroupId != null

  // 2. 读历史时间线事件
  const timelineEvents = (await readOwnedRows<any>(resolved, 'historicalTimelineEvents', { owner: 'world' }))
    .sort(compareHistoricalDatesV1)
    .filter(e => !shouldFilterWorld || (e.worldGroupId ?? null) === effectiveWorldGroupId)

  // 3. 读历史关键词
  const keywords = (await readOwnedRows<any>(resolved, 'historicalKeywords', { owner: 'world' }))
    .filter((k: any) => !shouldFilterWorld || (k.worldGroupId ?? null) === effectiveWorldGroupId)

  return buildWorldRulesManifest(profile, { timelineEvents, keywords, translator })
}
