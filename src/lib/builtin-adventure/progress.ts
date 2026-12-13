import type { ProjectCopyText } from '../../i18n/project-copy-value'

/** Existing callers still receive the exact original string. UI callers can
 * retain the optional fixed-copy identity through a later language switch. */
export type BuiltinAdventureProgress = (message: string, copy?: ProjectCopyText) => void
export function builtinAdventureProgress(callback: BuiltinAdventureProgress) {
  return (copy: ProjectCopyText): void => callback(String(copy), copy)
}
