import { getProjectCopy } from '../../i18n/project-copy-browser'

export function shortformPages() {
  const copy = getProjectCopy()
  return [
    ['library', copy.text('/source_197e5c77e1772f15174523ba')], ['intent', copy.text('/source_b12047f539ddd8ea7168a722')], ['story', copy.text('/source_12591733027ac44b1896737d')], ['chapters', copy.text('/source_2f5d8988a80f67e54204b14b')],
    ['editor', copy.text('/source_a77a84219ac1f8550683cf98')], ['review', copy.text('/source_4920b795793added40d785eb')], ['versions', copy.text('/source_85f443c345fa01854e2b64a4')],
    ['derive', copy.text('/source_310dc97b342c1ec7e67b32f7')], ['community', copy.text('/source_df25cf59118dac3beea80398')], ['settings', copy.text('/source_6f0841bfad97cb0b2b72b8ba')],
  ] as const
}

export function shortformPagePath(page: string, projectId?: number | null, workId?: number | null) {
  if (projectId == null) return `/short/${page}`
  return `/short/${page}?project=${projectId}${workId == null ? '' : `&work=${workId}`}`
}
