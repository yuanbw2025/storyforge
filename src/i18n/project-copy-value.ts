import type { LangCode } from './catalog'
import type { ProjectCopyKey, ProjectCopyParams } from './project-copy-core.mjs'
import { MessageContractError } from './message-contract.mjs'

type ProjectCopyReader = (locale: LangCode) => {
  text(key: ProjectCopyKey, params?: ProjectCopyParams): string
}
let preparedReader: ProjectCopyReader | undefined
const errorIdentity = Symbol('StoryForge.project-copy.error')

/** The platform host installs its already governed reader. Shared errors do
 * not import React, browser preferences, resource globs or author storage. */
export function installProjectCopyReader(reader: ProjectCopyReader): void {
  preparedReader = reader
}

export function readPreparedProjectCopy(locale: LangCode): ReturnType<ProjectCopyReader> {
  if (!preparedReader) throw new MessageContractError('I18N_LOCALE_NOT_PREPARED', locale, '')
  return preparedReader(locale)
}

export function formatProjectCopyText(locale: LangCode | undefined, key: ProjectCopyKey, legacy: string, params?: ProjectCopyParams): string {
  return locale === undefined ? legacy : formatCopy(locale, key, params)
}

function formatCopy(locale: LangCode, key: ProjectCopyKey, params?: ProjectCopyParams): string {
  if (!preparedReader) throw new MessageContractError('I18N_LOCALE_NOT_PREPARED', locale, key)
  return preparedReader(locale).text(key, params)
}

/** A fixed software message retained as identity rather than rendered text. */
export class ProjectCopyText {
  declare readonly key: ProjectCopyKey
  declare readonly params: ProjectCopyParams | undefined
  declare readonly original: string
  constructor(key: ProjectCopyKey, original: string, params?: ProjectCopyParams) {
    Object.defineProperties(this, {
      key: { value: key }, original: { value: original }, params: { value: params ? Object.freeze({ ...params }) : undefined },
    })
  }
  toString(): string { return this.original }
  formatNative(locale: LangCode): string { return formatCopy(locale, this.key, this.params) }
}

/** Legacy diagnostics and matching retain their original bytes. Presentation
 * keeps an explicit identity and parameters, including after a language switch. */
export class ProjectCopyError extends Error {
  declare private readonly [errorIdentity]: Readonly<{ key: ProjectCopyKey; params: ProjectCopyParams | undefined }>
  constructor(key: ProjectCopyKey, legacyMessage: string, params?: ProjectCopyParams) {
    super(legacyMessage)
    Object.defineProperty(this, errorIdentity, { value: Object.freeze({ key, params: params ? Object.freeze({ ...params }) : undefined }) })
  }
  formatNative(locale: LangCode): string {
    return formatCopy(locale, this[errorIdentity].key, this[errorIdentity].params)
  }
}
