import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { createWorkspace } from '../workspace/create-workspace'

export type ImportedAdaptationMedium = 'screenplay' | 'comic'

export function createImportedAdaptationSource(
  input: { medium: ImportedAdaptationMedium; title: string; text: string; workspaceUid?: string },
  assertCommitAuthority?: () => void | Promise<void>,
) {
  if (!input.text.trim()) throw new SfProjectCopyError("/source_23d44d5514c8728a068a0bd8", '请粘贴或上传原作内容')
  return createWorkspace({
    workspaceUid: input.workspaceUid, name: getProjectCopy().text('/source_15b613986bdd39f35fe3c0b5', { p0: `${(input.title.trim())}` }),
    description: input.medium === 'screenplay' ? getProjectCopy().text('/source_d8b37da8e62ff8d9f4603206') : getProjectCopy().text('/source_35751ce1ebc4398e4ecd104f'),
    genres: [], status: 'drafting', targetWordCount: Math.max(5000, input.text.length),
  }, { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: input.text }, assertCommitAuthority)
}
