import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { NovelWorkflowProfile, Work, WorkKind } from '../types/world-ownership'

export const SHORT_NOVEL_MIN_WORDS = 5_000
export const SHORT_NOVEL_MAX_WORDS = 25_000
export const SHORT_NOVEL_DEFAULT_WORDS = 10_000

export function effectiveWorkKind(work: Pick<Work, 'kind'>): WorkKind {
  return work.kind
}

export function effectiveNovelProfile(
  work: Pick<Work, 'kind' | 'novelProfile'>,
): NovelWorkflowProfile | null {
  return work.kind === 'novel' ? work.novelProfile : null
}

export function assertShortNovelTargetWords(targetWordCount: number): void {
  if (
    !Number.isInteger(targetWordCount)
    || targetWordCount < SHORT_NOVEL_MIN_WORDS
    || targetWordCount > SHORT_NOVEL_MAX_WORDS
  ) {
    throw ((sfErrorP03, sfErrorP1) => new SfProjectCopyError("/source_79215993fadf622506352c67", `短篇目标字数必须是 ${sfErrorP03}～${sfErrorP1} 的整数`, {p0: sfErrorP03, p1: sfErrorP1}))(`${(SHORT_NOVEL_MIN_WORDS.toLocaleString())}`, `${(SHORT_NOVEL_MAX_WORDS.toLocaleString())}`)
  }
}

export function normalizeNewWorkClassification(input: {
  kind?: WorkKind
  novelProfile?: NovelWorkflowProfile | null
  targetWordCount: number
}): { kind: WorkKind; novelProfile: NovelWorkflowProfile | null } {
  const kind = input.kind ?? 'novel'
  if (kind !== 'novel') {
    if (input.novelProfile != null) throw new SfProjectCopyError("/source_bf9a86adc7d36f8e98c0641a", '非小说 Work 不能携带小说 Profile')
    return { kind, novelProfile: null }
  }
  const novelProfile = input.novelProfile ?? 'long'
  if (novelProfile === 'short') assertShortNovelTargetWords(input.targetWordCount)
  return { kind, novelProfile }
}

export function assertStoredWorkClassification(
  work: Pick<Work, 'kind' | 'novelProfile'> & Partial<Pick<Work, 'targetWordCount'>>,
): void {
  if (!(['novel', 'screenplay', 'comic', 'motion-drama', 'avg', 'ttrpg', 'ai-town', 'character-interaction'] as const).includes(work.kind)) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_a6ebddf2af521c928d1529ea", `未知 Work kind：${sfErrorP02}`, {p0: sfErrorP02}))(`${(String(work.kind))}`)
  }
  if (work.novelProfile != null && !(['short', 'long'] as const).includes(work.novelProfile)) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_5c0db99cf9cf5472288a0180", `未知小说 Profile：${sfErrorP0}`, {p0: sfErrorP0}))(`${(String(work.novelProfile))}`)
  }
  const kind = work.kind
  const profile = kind === 'novel' ? work.novelProfile : null
  if (kind === 'novel' && profile == null) throw new SfProjectCopyError("/source_2ec3bd5e1cfb17a45873d388", '小说 Work 必须解析出 short 或 long Profile')
  if (kind !== 'novel' && work.novelProfile != null) throw new SfProjectCopyError("/source_bf9a86adc7d36f8e98c0641a", '非小说 Work 不能携带小说 Profile')
  if (kind === 'novel' && profile === 'short') assertShortNovelTargetWords(work.targetWordCount ?? Number.NaN)
}

export function deriveShortNovelStructure(
  targetWordCount: number,
  preferredChapterCount?: number,
): { volumeCount: 1; chapterCount: number; targetWordsPerChapter: number } {
  assertShortNovelTargetWords(targetWordCount)
  if (preferredChapterCount != null && (!Number.isInteger(preferredChapterCount) || preferredChapterCount < 3 || preferredChapterCount > 8)) {
    throw new SfProjectCopyError("/source_bc6b137e51cb181e9f2aacf5", '短篇建议章数必须为 3～8 的整数')
  }
  const chapterCount = preferredChapterCount ?? (
    targetWordCount < 13_000 ? 3
        : targetWordCount < 18_000 ? 4
          : targetWordCount < 22_000 ? 5
            : 6
  )
  return {
    volumeCount: 1,
    chapterCount,
    targetWordsPerChapter: Math.ceil(targetWordCount / chapterCount),
  }
}
