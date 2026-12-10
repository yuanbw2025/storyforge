import type { LangCode } from './catalog'
import { readPreparedProjectCopy } from './project-copy-value'
export { parseStyleLearningProtocolHeadings } from './style-learning-protocol-contract.mjs'

/** The protocol and its section titles come from the same master-table cell. */
export function styleLearningProtocolText(locale: LangCode): string {
  return readPreparedProjectCopy(locale).text('/source_ab9333de486b747b8cd7fe0c')
}
