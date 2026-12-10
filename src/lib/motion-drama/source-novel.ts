import type { CreateWorkspaceInput } from '../types'
import { countWords } from '../utils/html'
import { createWorkspace } from '../workspace/create-workspace'

const MAX_IMPORTED_WORDS = 25_000

type MotionNovelInput = { mode: 'premise' | 'manuscript'; text: string }

export function inspectMotionNovelSourceV1(input: MotionNovelInput) {
  const text = input.text.trim()
  if (!text) throw Error(input.mode === 'premise' ? '请填写一句话故事' : '请填写来源正文')
  const words = countWords(text)
  if (input.mode === 'manuscript' && words > MAX_IMPORTED_WORDS) throw Error('超过 25,000 字的原著请先在长篇中导入，再选择本地小说')
  return { mode: input.mode, text, words }
}

export async function readMotionNovelFileV1(file: File, signal?: AbortSignal) {
  if (!/\.(txt|md|docx|pdf)$/i.test(file.name)) throw Error('漫剧原作支持 TXT、Markdown、DOCX 和 PDF 文件')
  const { extractTextFromFile } = await import('../doc-parser')
  const original = await extractTextFromFile(file, { signal })
  return inspectMotionNovelSourceV1({ mode: 'manuscript', text: original.text })
}

export async function createMotionNovelSourceV1(input: { title: string; source: MotionNovelInput; workspaceUid?: CreateWorkspaceInput['workspaceUid'] }) {
  const title = input.title.trim()
  if (!title) throw Error('请填写漫剧素材名称')
  const source = inspectMotionNovelSourceV1(input.source)
  const premise = source.mode === 'premise'
  return createWorkspace({ workspaceUid: input.workspaceUid, name: `${title} · 原著`, description: premise ? source.text : source.text.slice(0, 240),
    genres: [], status: 'drafting', targetWordCount: premise ? 20_000 : Math.max(5_000, source.words),
  }, { purpose: 'independent-work', kind: 'novel', novelProfile: 'short', initialChapterSummary: premise ? source.text : '作者导入的原著',
    initialChapterContent: premise ? undefined : source.text })
}
