import { ProjectCopyText, joinProjectCopyMessages } from '../../i18n/project-copy-value'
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

const policyLabels = { off: new ProjectCopyText('/source_5aeb196f7189aaa03a15476f', '关闭（只做本地失效标记）'), suggest: new ProjectCopyText('/source_19af61af831aa48df4e4aa01', '建议（确认后运行）'), 'auto-with-budget': new ProjectCopyText('/source_e2e73acb0a220b89b4185211', '预算内自动运行') }
const taskLabels = { organization: new ProjectCopyText('/source_ed4972ebc1834cc756f0a0aa', '七域候选'), memory: new ProjectCopyText('/source_0fd21fc8918d6638458869ed', '章节记忆'), retrieval: new ProjectCopyText('/source_6f2d3386ba0f60501f776ed2', '检索重建'), consistency: new ProjectCopyText('/source_89f21422361609953544265c', '一致性守卫') }

function showBudget({ budget }: ResolvedPostAdoptionSettingsV1) {
  return joinProjectCopyMessages([
    ((p0) => new ProjectCopyText('/source_dc2f6ab676659c93943d973a', `调用上限 ${p0}`, { p0 }))(budget.maxModelCalls), ((p0) => new ProjectCopyText('/source_4cda711d4d1578d65c5e4b7c', `输入 token ${p0}`, { p0 }))(budget.maxInputTokens), ((p0) => new ProjectCopyText('/source_0d0f992c4d7a95f8df0d9d6c', `输出 token ${p0}`, { p0 }))(budget.maxOutputTokens),
    ((p0) => new ProjectCopyText('/source_353652840c021c8370aefad6', `费用上限 USD ${p0}`, { p0 }))(budget.maxCostUsd), ((p0) => new ProjectCopyText('/source_813bef664a99d0b7f017b1c5', `允许费用未知的模型 ${p0}`, { p0 }))(budget.allowUnknownCost ? new ProjectCopyText('/source_d808f124af1f005a2bb4b9a8', '是') : new ProjectCopyText('/source_9186c19174b82230df4ed7c8', '否')),
  ], '\n')
}

export function prepareMcpChapterAfterSettings(owner: Owner, input: Change) {
  const { settings } = getMcpChapterAfterSettings(owner)
  assertReviewedSettings(owner.work, input)
  const proposed = normalizePostAdoptionSettingsV1(input.settings)
  if (canonicalStringify(proposed) === canonicalStringify(settings)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_b206069cf2679325d6d886fc', 'The Work already has these after-chapter settings.'))
  }
  return [
    { label: ((p0) => new ProjectCopyText('/source_1c16a6c6a170dbeb983a58d2', `${p0} · 正文采纳后的运行方式`, { p0 }))(owner.work.title), value: policyLabels[settings.policy], proposed: policyLabels[proposed.policy] },
    { label: new ProjectCopyText('/source_61555593c0f64ec54337f607', '选择的章后任务'), value: joinProjectCopyMessages(settings.taskTypes.map(task => taskLabels[task]), '、'),
      proposed: joinProjectCopyMessages(proposed.taskTypes.map(task => taskLabels[task]), '、') },
    { label: new ProjectCopyText('/source_0920e18f3ce249fc3440b702', '自动运行预算'), value: showBudget(settings), proposed: showBudget(proposed) },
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
