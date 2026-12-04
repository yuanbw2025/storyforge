import type { LangCode } from './catalog'
import { getLang } from './index'
import { projectCopyTranslator } from './project-copy'

/** Capture once for one existing operation; never consult or change Work data. */
export function getProjectCopy(locale: LangCode = getLang()) {
  return projectCopyTranslator(locale)
}
