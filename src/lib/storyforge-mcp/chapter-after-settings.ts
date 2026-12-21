import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import {
  normalizePostAdoptionSettingsV1, resolveWorkPostAdoptionSettingsV1, updateWorkPostAdoptionSettingsV1,
  type ResolvedPostAdoptionSettingsV1,
} from '../prose/post-adoption-policy'
import type { Work } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { guardMcpTransaction, McpActionError, type McpAuthorization } from './authorization'
import { assertMcpEditableNovel, assertMcpNarrativeWorkbenchOwner } from './chapters'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type Change = McpToolArguments['storyforge_work_chapter_after_settings_change']
type Owner = WorkspaceOwnershipResolution

function describeSettings(work: Work) {
  const settings = resolveWorkPostAdoptionSettingsV1(work)
  const source = { workId: work.id, workCode: work.code, settings }
  return { ...source, expectedRevision: hashCanonicalValueInTransactionV1(source) }
}

export type McpChapterAfterSettingsResult = ReturnType<typeof describeSettings> & { change: 'set-chapter-after-settings' }

export function getMcpChapterAfterSettings(owner: Owner) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return describeSettings(owner.work)
}

function assertReviewedSettings(work: Work | undefined, input: Change) {
  if (!work || describeSettings(work).expectedRevision !== input.expectedRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_73a8237dd3f2c25cd503beac', 'The Work’s after-chapter policy changed. Read the saved settings and request a new review.'))
  }
}

const policyLabels = { off: '关闭（只做本地失效标记）', suggest: '建议（确认后运行）', 'auto-with-budget': '预算内自动运行' }
const taskLabels = { organization: '七域候选', memory: '章节记忆', retrieval: '检索重建', consistency: '一致性守卫' }

function showBudget({ budget }: ResolvedPostAdoptionSettingsV1) {
  return [
    `调用上限 ${budget.maxModelCalls}`, `输入 token ${budget.maxInputTokens}`, `输出 token ${budget.maxOutputTokens}`,
    `费用上限 USD ${budget.maxCostUsd}`, `允许费用未知的模型 ${budget.allowUnknownCost ? '是' : '否'}`,
  ].join('\n')
}

export function prepareMcpChapterAfterSettings(owner: Owner, input: Change) {
  const { settings } = getMcpChapterAfterSettings(owner)
  assertReviewedSettings(owner.work, input)
  const proposed = normalizePostAdoptionSettingsV1(input.settings)
  if (canonicalStringify(proposed) === canonicalStringify(settings)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_b206069cf2679325d6d886fc', 'The Work already has these after-chapter settings.'))
  }
  return [
    { label: `${owner.work.title} · 正文采纳后的运行方式`, value: policyLabels[settings.policy], proposed: policyLabels[proposed.policy] },
    { label: '选择的章后任务', value: settings.taskTypes.map(task => taskLabels[task]).join('、'),
      proposed: proposed.taskTypes.map(task => taskLabels[task]).join('、') },
    { label: '自动运行预算', value: showBudget(settings), proposed: showBudget(proposed) },
  ]
}

export async function commitMcpChapterAfterSettings(auth: McpAuthorization, owner: Owner, input: Change,
  operation: { id: string; expiresAt: number }) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return applyMcpWorkEditWithReceipt(async () => {
    const receipt = await recoverMcpWorkEdit(auth, operation.id)
    return receipt?.change === 'set-chapter-after-settings' ? receipt : undefined
  }, () => updateWorkPostAdoptionSettingsV1({ scope: owner.scope, settings: input.settings }, {
    tables: [db.workNoteOperationReceipts],
    async before(work, transaction) {
      guardMcpTransaction(auth, transaction)
      await assertMcpEditableNovel(auth, owner, transaction)
      assertReviewedSettings(work, input)
    },
    record: (work, transaction) => recordMcpWorkEdit(auth, transaction, operation, {
      change: 'set-chapter-after-settings', ...describeSettings(work),
    }),
  }))
}
