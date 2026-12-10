import type { LangCode } from './catalog'
import type { ProjectCopyKey, ProjectCopyParams } from './project-copy-core.mjs'
import { MessageContractError } from './message-contract.mjs'
import { LocalizedDomainError } from './domain-error'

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

export type ProjectCopyMessageParams = Readonly<Record<string, string | number | ProjectCopyFragment>>

/** Preserve tagged software text through diagnostic helpers. Unknown values
 * keep the original template-literal coercion, without language detection. */
export function captureProjectCopyParameter(value: unknown): string | ProjectCopyFragment {
  return value instanceof ProjectCopyFragment ? value : `${value}`
}

function formatCopy(locale: LangCode, key: ProjectCopyKey, params?: ProjectCopyMessageParams): string {
  if (!preparedReader) throw new MessageContractError('I18N_LOCALE_NOT_PREPARED', locale, key)
  const native = params && Object.fromEntries(Object.entries(params).map(([name, value]) => [name,
    value instanceof ProjectCopyFragment ? value.formatNative(locale) : value]))
  return preparedReader(locale).text(key, native)
}

export abstract class ProjectCopyFragment {
  declare readonly original: string
  protected constructor(original: string) { Object.defineProperty(this, 'original', { value: original }) }
  toString(): string { return this.original }
  abstract formatNative(locale: LangCode): string
}

class ProjectCopyPath extends ProjectCopyFragment {
  private readonly parts: readonly string[]
  private readonly values: readonly (string | ProjectCopyFragment)[]
  constructor(parts: readonly string[], values: readonly (string | ProjectCopyFragment)[]) {
    super(parts.reduce((text, part, i) => text + part + (i < values.length ? values[i] : ''), ''))
    this.parts = Object.freeze([...parts])
    this.values = Object.freeze([...values])
  }
  formatNative(locale: LangCode): string {
    return this.parts.reduce((text, part, i) => text + part + (i < this.values.length
      ? this.values[i] instanceof ProjectCopyFragment ? this.values[i].formatNative(locale) : this.values[i] : ''), '')
  }
}

/** Machine path punctuation is not translated. A localized field label can
 * travel through e.g. label[index].key without becoming an untagged string. */
export function projectCopyPath(parts: readonly string[], values: readonly (string | ProjectCopyFragment)[]): ProjectCopyFragment {
  if (parts.length !== values.length + 1 || !/^@(?:\[@\]|\[(?:\d+|[A-Za-z_]\w*)\]|\.[A-Za-z_]\w*)*$/.test(parts.join('@'))) {
    throw new MessageContractError('I18N_PROJECT_PATH_INVALID', '', '')
  }
  return new ProjectCopyPath(parts, values)
}

/** A fixed software message retained as identity rather than rendered text. */
export class ProjectCopyText extends ProjectCopyFragment {
  declare readonly key: ProjectCopyKey
  declare readonly params: ProjectCopyMessageParams | undefined
  constructor(key: ProjectCopyKey, original: string, params?: ProjectCopyMessageParams) {
    super(original)
    Object.defineProperties(this, {
      key: { value: key }, params: { value: params ? Object.freeze({ ...params }) : undefined },
    })
  }
  toString(): string { return this.original }
  formatNative(locale: LangCode): string { return formatCopy(locale, this.key, this.params) }
}

/** A diagnostic helper can forward a tagged message without rendering it.
 * Machine prefixes and legacy Error/JSON evidence keep their original bytes. */
export class ProjectCopyDiagnosticError extends LocalizedDomainError {
  declare private readonly diagnosticPrefix: string
  constructor(message: string | ProjectCopyFragment, prefix = '') {
    super(prefix ? prefix + `${message}` : message instanceof ProjectCopyFragment ? `${message}` : message, message)
    Object.defineProperty(this, 'diagnosticPrefix', { value: prefix })
  }
  formatNative(locale: LangCode): string {
    return this.diagnostic instanceof ProjectCopyFragment
      ? this.diagnosticPrefix + this.diagnostic.formatNative(locale)
      : this.message
  }
}

/** Legacy diagnostics and matching retain their original bytes. Presentation
 * keeps an explicit identity and parameters, including after a language switch. */
export class ProjectCopyError extends Error {
  declare private readonly [errorIdentity]: Readonly<{ key: ProjectCopyKey; params: ProjectCopyMessageParams | undefined }>
  constructor(key: ProjectCopyKey, legacyMessage: string, params?: ProjectCopyMessageParams) {
    super(legacyMessage)
    Object.defineProperty(this, errorIdentity, { value: Object.freeze({ key, params: params ? Object.freeze({ ...params }) : undefined }) })
  }
  formatNative(locale: LangCode): string {
    return formatCopy(locale, this[errorIdentity].key, this[errorIdentity].params)
  }
}
