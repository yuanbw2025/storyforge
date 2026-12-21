import type { LangCode } from './catalog'
import { projectCopyTranslator } from './project-copy'

/** The sample title and manuscript are author content. Only the launcher uses this copy. */
export function atlasExampleMessages(locale: LangCode) {
  const copy = projectCopyTranslator(locale)
  return {
    opening: copy.text('/source_5bcd2348f7b295dc1f71edad'),
    localOnly: copy.text('/source_b45851a8803c0da4d8fe3680'),
    readFailed: copy.text('/source_1b98423fc1d6e1381cb2a30c'),
  }
}
