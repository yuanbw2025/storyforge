import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { createWorkspace } from '../workspace/create-workspace'

export type ImportedAdaptationMedium = 'screenplay' | 'comic'

export function createImportedAdaptationSource(
  input: { medium: ImportedAdaptationMedium; title: string; text: string; workspaceUid?: string },
  assertCommitAuthority?: () => void | Promise<void>,
) {
  if (!input.text.trim()) throw new SfProjectCopyError("/source_23d44d5514c8728a068a0bd8", '请粘贴或上传原作内容')
  return createWorkspace({
    workspaceUid: input.workspaceUid, name: input.title.trim() + ' · 原作',
    description: input.medium === 'screenplay' ? '作者导入的剧本改编来源' : '作者导入的漫画改编来源',
    genres: [], status: 'drafting', targetWordCount: Math.max(5000, input.text.length),
  }, { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: input.text }, assertCommitAuthority)
}
