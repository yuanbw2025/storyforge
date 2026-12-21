import type { LangCode } from '../../i18n/catalog'
import { getWorkGenreOptions } from '../../i18n/work-info'
import { ProjectCopyError, ProjectCopyFragment, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { canonicalStringify } from '../agent/run/hash'
import { WORK_INFO_WORD_TARGET, type WorkInfoFields } from '../authoring/work-info'
import { db } from '../db/schema'
import { GENRE_OPTIONS, type Work } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { effectiveNovelProfile, effectiveWorkKind } from '../workspace/work-kind'
import { updateActiveWork } from '../workspace/works'
import {
  assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization,
} from './authorization'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type Owner = WorkspaceOwnershipResolution
type InfoChange = McpToolArguments['storyforge_work_info_update']
type InfoField = keyof WorkInfoFields

const genreLabels = new Map<string, string>(GENRE_OPTIONS.map(option => [option.value, option.label]))
const fieldLabels: Record<InfoField, ProjectCopyText> = {
  title: new ProjectCopyText('/source_03b2675193cf688cbf3ca4c1', '作品名称'), genres: new ProjectCopyText('/source_a95e0463a41f3fe14087cd00', '流派'), description: new ProjectCopyText('/source_cd3a52bfeb48b19c69148017', '作品简介'), targetWordCount: new ProjectCopyText('/source_8655f2f1ea6537c16c71a65b', '目标字数'),
}

function requireNativeWorkInfo(work: Work, expectedUpdatedAt?: number) {
  if (effectiveWorkKind(work) !== 'novel' || effectiveNovelProfile(work) !== 'long') throw mcpUnavailable()
  if (expectedUpdatedAt !== undefined && work.updatedAt !== expectedUpdatedAt) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_0af1ad18a0b644f531fbc3d7', 'The original Work changed. Read its current information before requesting a new review.'))
  }
  return work
}

function describeWorkInfo(work: Work) {
  return { workId: work.id, workCode: work.code, title: work.title, genres: [...work.genres],
    targetWordCount: work.targetWordCount, hasDescription: Boolean(work.description), expectedUpdatedAt: work.updatedAt }
}

export type McpWorkInfoResult = {
  change: 'set-work-info'
  work: ReturnType<typeof describeWorkInfo>
  written: Partial<WorkInfoFields>
}

export function getMcpWorkInfo(owner: Owner) {
  return {
    work: describeWorkInfo(requireNativeWorkInfo(owner.work)), projectId: owner.scope.projectId, worldId: owner.scope.worldId,
    genreOptions: GENRE_OPTIONS, targetOptions: WORK_INFO_WORD_TARGET,
  }
}

export function readMcpWorkInfoDescription(owner: Owner, expectedUpdatedAt: number) {
  return requireNativeWorkInfo(owner.work, expectedUpdatedAt).description
}

function validateNewGenres(current: string[], proposed: string[]) {
  const allowance = new Map<string, number>()
  for (const genre of current) allowance.set(genre, (allowance.get(genre) ?? 0) + 1)
  const selected = new Map<string, number>()
  for (const genre of proposed) {
    const count = (selected.get(genre) ?? 0) + 1
    if (count > Math.max(genreLabels.has(genre) ? 1 : 0, allowance.get(genre) ?? 0)) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_0f3cb4f1d8df86fc021459d3', 'Choose new genres from the native list and select each new genre once.'))
    }
    selected.set(genre, count)
  }
}

function requestedFields(work: Work, { expectedUpdatedAt, patch }: InfoChange) {
  requireNativeWorkInfo(work, expectedUpdatedAt)
  const fields = (Object.keys(fieldLabels) as InfoField[]).filter(key => patch[key] !== undefined)
  if (!fields.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_1c775b5538f8f539e5f9b8c9', 'Choose at least one Work information field.'))
  if (patch.genres !== undefined) validateNewGenres(work.genres, patch.genres)
  const target = patch.targetWordCount
  const { min, max, step } = WORK_INFO_WORD_TARGET
  if (target !== undefined && target !== work.targetWordCount && (target < min || target > max || (target - min) % step !== 0)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_df9a880218868b40db71f6bd', 'Use a word target selectable in the native Work information form.'))
  }
  return fields
}

// Keep the approval separate from the Work and the external option list.
// Unregistered values remain the original author-provided IDs.
class GenreSelection extends ProjectCopyFragment {
  readonly #values: readonly string[]
  constructor(values: readonly string[]) {
    super(values.map(genre => genreLabels.get(genre) ?? genre).join(' · '))
    this.#values = [...values]
  }

  formatNative(locale: LangCode): string {
    const labels = new Map<string, string>(getWorkGenreOptions(locale).map(item => [item.value, item.label]))
    return this.#values.map(value => labels.get(value) ?? value).join(' · ')
  }
}

function describeField(value: WorkInfoFields[InfoField] | undefined) {
  if (Array.isArray(value)) return new GenreSelection(value)
  return value === undefined ? '' : String(value)
}

export function prepareMcpWorkInfoUpdate(owner: Owner, input: InfoChange) {
  return requestedFields(owner.work, input).map(key => ({
    label: fieldLabels[key], value: describeField(owner.work[key]), proposed: describeField(input.patch[key]),
  }))
}

export async function commitMcpWorkInfo(auth: McpAuthorization, owner: Owner, input: InfoChange,
  operation: { id: string; expiresAt: number }) {
  const { scope } = owner
  return applyMcpWorkEditWithReceipt(async () => {
    const result = await recoverMcpWorkEdit(auth, operation.id)
    return result?.change === 'set-work-info' ? result : undefined
  }, () => {
    const fields = requestedFields(owner.work, input)
    return updateActiveWork(scope.projectId, input.patch, scope, async (current, transaction) => {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      requestedFields(current, input)
    }, {
      tables: [db.workNoteOperationReceipts],
      record(saved, transaction) {
        const written = Object.fromEntries(fields.map(key => [key, saved[key]])) as Partial<WorkInfoFields>
        if (canonicalStringify(written) !== canonicalStringify(input.patch)) throw new ProjectCopyError('/source_3748170188f8d6fb866c8889', 'The original Work information could not be verified.')
        return recordMcpWorkEdit(auth, transaction, operation, { change: 'set-work-info', work: describeWorkInfo(saved), written })
      },
    })
  })
}
