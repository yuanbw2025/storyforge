import { ProjectCopyError } from '../i18n/project-copy-value'
/**
 * 自适应文风学习 Store(FB-5)
 *
 * 每个 Work 一份文风画像（旧库继续保留 projectId 物理字段）。
 * 本 store 只管作者显式的手改、开关、样本与反馈；AI 学习由
 * prose.style-learn durable Run 确认后经 adopt() 写入。
 */
import { create } from 'zustand'
import { getLang } from '../i18n'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../lib/db/schema'
import {
  createStyleCalibrationFeedback,
  createStyleRevisionPair,
  parseStyleCalibrationFeedback,
  parseStyleRevisionPairs,
  upsertStyleRevisionPair,
} from '../lib/style/style-learning'
import type {
  StyleCalibrationFeedback,
  StyleCalibrationVerdict,
  StyleRevisionPair,
  UserStyleProfile,
} from '../lib/types/user-style'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveReadScopeLike,
  resolveScopeLike,
  scopeTransactionTables,
  stampNewRecord,
  type WorkspaceScopeLike,
} from '../lib/workspace/scope'
import type { WorkspaceScope } from '../lib/types/world-ownership'

interface CaptureRevisionPairInput {
  sourceChapterId?: number | null
  chapterTitle: string
  beforeText: string
  afterText: string
  authorNote?: string
}

interface CaptureRevisionPairAuthority {
  scope: WorkspaceScope
  transactionTables: Table[]
  assertCommitAuthority: (transaction: Transaction) => Promise<void>
  record: (sampleId: string, transaction: Transaction) => Promise<void>
}

interface AddCalibrationFeedbackInput {
  verdict: StyleCalibrationVerdict
  note: string
  sourceText: string
  resultText: string
}

interface UserStyleState {
  profile: UserStyleProfile | null
  loading: boolean

  /** 加载项目文风画像(无则置 null,不自动建空记录) */
  loadProfile: (scope: WorkspaceScopeLike) => Promise<void>
  /** 手动改写画像文本并保存 */
  updateProfileText: (text: string) => Promise<void>
  /** 开/关下游注入 */
  setEnabled: (enabled: boolean) => Promise<void>
  /** 删除本 Work 的画像、改稿样本和校准反馈。 */
  clearLearnedStyle: () => Promise<void>
  /** 保存一次有实际差异的改前/改后样本；相同样本会去重，最多保留 8 组 */
  captureRevisionPair: (
    projectId: number,
    input: CaptureRevisionPairInput,
    authority?: CaptureRevisionPairAuthority,
  ) => Promise<StyleRevisionPair | null>
  /** 更新样本的人类说明，供后续学习优先使用 */
  updateRevisionPairNote: (pairId: string, note: string) => Promise<void>
  /** 删除不应参与文风学习的样本 */
  removeRevisionPair: (pairId: string) => Promise<void>
  /** 保存一条互动校准判断；只保留最近 12 条 */
  addCalibrationFeedback: (
    projectId: number,
    input: AddCalibrationFeedbackInput,
  ) => Promise<StyleCalibrationFeedback>
}

export type UserStyleProfileEdit =
  | { kind: 'text'; text: string }
  | { kind: 'enabled'; enabled: boolean }
  | { kind: 'note'; pairId: string; note: string }
  | { kind: 'remove-pair'; pairId: string }
  | { kind: 'capture-pair'; pair: StyleRevisionPair }
  | { kind: 'record-feedback'; feedback: StyleCalibrationFeedback }
  | { kind: 'clear' }

export interface UserStyleProfileWriteAuthority {
  signal: AbortSignal
  transactionTables: Table[]
  assertCurrent: (row: UserStyleProfile, transaction: Transaction) => Promise<void>
  record: (saved: UserStyleProfile | null, transaction: Transaction) => Promise<void>
}

function styleProfilePatch(profile: UserStyleProfile, edit: Exclude<UserStyleProfileEdit, { kind: 'clear' }>) {
  if (edit.kind === 'text') return { profile: edit.text }
  if (edit.kind === 'enabled') return { enabled: edit.enabled }
  if (edit.kind === 'record-feedback') {
    const feedback = [edit.feedback, ...parseStyleCalibrationFeedback(profile.calibrationFeedback).filter(entry => entry.id !== edit.feedback.id)]
    return { calibrationFeedback: JSON.stringify(feedback) }
  }
  const pairs = parseStyleRevisionPairs(profile.revisionPairs)
  if (edit.kind === 'capture-pair') return { revisionPairs: JSON.stringify(upsertStyleRevisionPair(pairs, edit.pair)) }
  const revisionPairs = edit.kind === 'note'
    ? pairs.map(pair => pair.id === edit.pairId ? { ...pair, authorNote: edit.note.trim() || undefined } : pair)
    : pairs.filter(pair => pair.id !== edit.pairId)
  return { revisionPairs: JSON.stringify(revisionPairs) }
}

export async function changeUserStyleProfileV1(
  input: { scope: WorkspaceScope; profileId: number; edit: UserStyleProfileEdit },
  authority?: UserStyleProfileWriteAuthority,
) {
  const { scope, profileId, edit } = input
  return db.transaction('rw', scopeTransactionTables(db.userStyleProfiles, ...(authority?.transactionTables ?? [])), async transaction => {
    const current = await db.userStyleProfiles.get(profileId)
    if (!current || !await assertRecordInScope(scope, 'userStyleProfiles', current, { owner: 'work' })) return undefined
    const abort = () => transaction.abort()
    authority?.signal.addEventListener('abort', abort, { once: true })
    try {
      await authority?.assertCurrent(current, transaction)
      let saved: UserStyleProfile | null = null
      if (edit.kind === 'clear') await db.userStyleProfiles.delete(profileId)
      else {
        const patch = { ...styleProfilePatch(current, edit), updatedAt: Date.now() }
        if (await db.userStyleProfiles.update(profileId, patch) !== 1) return undefined
        saved = { ...current, ...patch }
      }
      await authority?.record(saved, transaction)
      return saved
    } finally {
      authority?.signal.removeEventListener('abort', abort)
    }
  })
}

async function upsertProfileRow(
  scope: WorkspaceScope,
  patch: Partial<UserStyleProfile>,
): Promise<UserStyleProfile> {
  const now = Date.now()
  const existing = (await readOwnedRows<UserStyleProfile>(scope, 'userStyleProfiles', { owner: 'work' }))[0]
  const row = stampNewRecord(scope, 'userStyleProfiles', {
    ...(existing ?? {}),
    projectId: scope.projectId,
    profile: existing?.profile ?? '',
    enabled: existing?.enabled ?? false,
    sourceChapterIds: existing?.sourceChapterIds ?? '[]',
    sampleCount: existing?.sampleCount ?? 0,
    sampleWords: existing?.sampleWords ?? 0,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    ...patch,
  } as UserStyleProfile, { owner: 'work' }) as UserStyleProfile
  if (existing?.id != null) {
    await db.userStyleProfiles.update(existing.id, row)
    return { ...row, id: existing.id }
  }
  const id = await db.userStyleProfiles.add(row)
  return { ...row, id: id as number }
}

export const useUserStyleStore = create<UserStyleState>((set, get) => ({
  profile: null,
  loading: false,

  loadProfile: async (scopeInput) => {
    set({ loading: true })
    try {
      const profile = (await readOwnedRows<UserStyleProfile>(
        await resolveReadScopeLike(scopeInput),
        'userStyleProfiles',
        { owner: 'work' },
      ))[0]
      set({ profile: profile ?? null })
    } finally {
      set({ loading: false })
    }
  },

  updateProfileText: async (text) => {
    const { profile } = get()
    if (!profile?.id) return
    const scope = await resolveScopeLike(profile.projectId)
    const saved = await changeUserStyleProfileV1({ scope, profileId: profile.id, edit: { kind: 'text', text } })
    if (saved) set({ profile: saved })
  },

  setEnabled: async (enabled) => {
    const { profile } = get()
    if (!profile?.id) return
    const scope = await resolveScopeLike(profile.projectId)
    const saved = await changeUserStyleProfileV1({ scope, profileId: profile.id, edit: { kind: 'enabled', enabled } })
    if (saved) set({ profile: saved })
  },

  clearLearnedStyle: async () => {
    const { profile } = get()
    if (profile?.id == null) return
    const scope = await resolveScopeLike({
      projectId: profile.projectId,
      worldId: profile.worldId,
      workId: profile.workId,
    })
    const saved = await changeUserStyleProfileV1({ scope, profileId: profile.id, edit: { kind: 'clear' } })
    if (saved === null) set({ profile: saved })
  },

  captureRevisionPair: async (projectId, input, authority) => {
    const pair = createStyleRevisionPair(input, getLang())
    if (!pair) return null
    const scope = await resolveScopeLike(authority?.scope ?? projectId)
    if (scope.projectId !== projectId) throw new ProjectCopyError('/source_02b082def4dff18eddd97a2e', '改稿样本必须属于原作品。')
    const row = await db.transaction('rw', scopeTransactionTables(db.userStyleProfiles, ...(authority?.transactionTables ?? [])), async transaction => {
      if (authority) await Dexie.Promise.resolve(authority.assertCommitAuthority(transaction))
      const existing = (await readOwnedRows<UserStyleProfile>(scope, 'userStyleProfiles', { owner: 'work' }))[0]
      const revisionPairs = upsertStyleRevisionPair(parseStyleRevisionPairs(existing?.revisionPairs), pair)
      const saved = await upsertProfileRow(scope, { revisionPairs: JSON.stringify(revisionPairs) })
      if (authority) await Dexie.Promise.resolve(authority.record(pair.id, transaction))
      return saved
    })
    const displayed = get().profile
    if (!displayed || displayed.workId === scope.workId) set({ profile: row })
    return pair
  },

  updateRevisionPairNote: async (pairId, note) => {
    const { profile } = get()
    if (profile?.id == null) return
    const scope = await resolveScopeLike(profile.projectId)
    const saved = await changeUserStyleProfileV1({ scope, profileId: profile.id, edit: { kind: 'note', pairId, note } })
    if (saved) set({ profile: saved })
  },

  removeRevisionPair: async (pairId) => {
    const { profile } = get()
    if (profile?.id == null) return
    const scope = await resolveScopeLike(profile.projectId)
    const saved = await changeUserStyleProfileV1({ scope, profileId: profile.id, edit: { kind: 'remove-pair', pairId } })
    if (saved) set({ profile: saved })
  },

  addCalibrationFeedback: async (projectId, input) => {
    const feedback = createStyleCalibrationFeedback(input)
    const scope = await resolveScopeLike(projectId)
    const existing = (await readOwnedRows<UserStyleProfile>(scope, 'userStyleProfiles', { owner: 'work' }))[0]
    if (existing?.id) {
      const saved = await changeUserStyleProfileV1({ scope, profileId: existing.id, edit: { kind: 'record-feedback', feedback } })
      if (!saved) throw new ProjectCopyError('/source_7ce02adaa9b3c1563c317759', '文风画像已经变化，请重新打开后保存反馈。')
      set({ profile: saved })
      return feedback
    }
    const calibrationFeedback = [
      feedback,
      ...parseStyleCalibrationFeedback(existing?.calibrationFeedback)
        .filter(item => item.id !== feedback.id),
    ]
    const row = await upsertProfileRow(scope, {
      calibrationFeedback: JSON.stringify(calibrationFeedback),
    })
    set({ profile: row })
    return feedback
  },
}))
