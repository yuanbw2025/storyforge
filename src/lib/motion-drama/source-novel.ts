import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { CreateWorkspaceInput } from '../types'
import { countWords } from '../utils/html'
import { createWorkspace } from '../workspace/create-workspace'

const MAX_IMPORTED_WORDS = 25_000

type MotionNovelInput = { mode: 'premise' | 'manuscript'; text: string }

export function inspectMotionNovelSourceV1(input: MotionNovelInput) {
  const text = input.text.trim()
  if (!text) throw Error(input.mode === 'premise' ? getProjectCopy().text('/source_70a9aad8856100f031b2983c') : getProjectCopy().text('/source_77905d76dce942f4b12a7567'))
  const words = countWords(text)
  if (input.mode === 'manuscript' && words > MAX_IMPORTED_WORDS) throw new SfProjectCopyError("/source_9553722e7a58386d9f893ad4", '超过 25,000 字的原著请先在长篇中导入，再选择本地小说')
  return { mode: input.mode, text, words }
}

export async function readMotionNovelFileV1(file: File, signal?: AbortSignal) {
  if (!/\.(txt|md|docx|pdf)$/i.test(file.name)) throw new SfProjectCopyError('/source_f181f8ae77cc691079bcbf25', '漫剧原作支持 TXT、Markdown、DOCX 和 PDF 文件')
  const { extractTextFromFile } = await import('../doc-parser')
  const original = await extractTextFromFile(file, { signal })
  return inspectMotionNovelSourceV1({ mode: 'manuscript', text: original.text })
}

export async function createMotionNovelSourceV1(input: { title: string; source: MotionNovelInput; workspaceUid?: CreateWorkspaceInput['workspaceUid'] }) {
  const title = input.title.trim()
  if (!title) throw new SfProjectCopyError("/source_55f2e94e186fcc1cbc5b84ef", '请填写漫剧素材名称')
  const source = inspectMotionNovelSourceV1(input.source)
  const premise = source.mode === 'premise'
  return createWorkspace({ workspaceUid: input.workspaceUid, name: getProjectCopy().text('/source_242b9e2970c70ed0cc87538b', { p0: `${(title)}` }), description: premise ? source.text : source.text.slice(0, 240),
    genres: [], status: 'drafting', targetWordCount: premise ? 20_000 : Math.max(5_000, source.words),
  }, { purpose: 'independent-work', kind: 'novel', novelProfile: 'short', initialChapterSummary: premise ? source.text : getProjectCopy().text('/source_d088ac9fdf3b1171618cbb79'),
    initialChapterContent: premise ? undefined : source.text })
}
