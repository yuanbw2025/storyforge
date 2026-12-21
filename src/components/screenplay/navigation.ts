import { getProjectCopy } from '../../i18n/project-copy-browser'

export function screenplayPages() {
  const copy = getProjectCopy()
  return [
    ['library', copy.text('/source_211968c91b5fdaabebc8723f')], ['source', copy.text('/source_abd8fbeca6914a35b31babbc')], ['brief', copy.text('/source_663339253e3da20a37fdb282')], ['structure', copy.text('/source_ae66f6621230b609d9b95cd1')],
    ['scenes', copy.text('/source_e8e459bcae8310ce773e9c76')], ['editor', copy.text('/source_b525cd009897e669635f452a')], ['grounding', copy.text('/source_9bf1e108637bd99eeba70141')],
    ['review', copy.text('/source_e299e0599e1ef0a31ad1ac41')], ['versions', copy.text('/source_85f443c345fa01854e2b64a4')], ['settings', copy.text('/source_6f0841bfad97cb0b2b72b8ba')],
  ] as const
}

export function screenplayPagePath(page: string, workId?: number | null) {
  return `/script/${page}${workId == null ? '' : `?work=${workId}`}`
}
