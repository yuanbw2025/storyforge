import type { LangCode } from './catalog.js'
import type { ProjectCopyKey, ProjectCopyParams } from './project-copy-core.mjs'
import { MessageContractError } from './message-contract.mjs'
import { LocalizedDomainError } from './domain-error.js'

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
export type ProjectCopyTransferNodeV1 =
  | { kind: 'text'; key: ProjectCopyKey; original: string; params: Readonly<Record<string, string | number | ProjectCopyTransferNodeV1>> }
  | { kind: 'parts'; values: readonly (string | ProjectCopyTransferNodeV1)[] }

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
  toTransferV1(): ProjectCopyTransferNodeV1 | undefined { return undefined }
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
  toTransferV1(): ProjectCopyTransferNodeV1 | undefined {
    return new ProjectCopyParts(this.parts.flatMap((part, i) => i < this.values.length ? [part, this.values[i]] : [part])).toTransferV1()
  }
}

class ProjectCopyParts extends ProjectCopyFragment {
  private readonly values: readonly (string | ProjectCopyFragment)[]
  constructor(values: readonly (string | ProjectCopyFragment)[]) {
    super(values.join(''))
    this.values = Object.freeze([...values])
  }
  formatNative(locale: LangCode): string {
    return this.values.map(value => value instanceof ProjectCopyFragment ? value.formatNative(locale) : value).join('')
  }
  toTransferV1(): ProjectCopyTransferNodeV1 | undefined {
    const values: Array<string | ProjectCopyTransferNodeV1> = []
    for (const value of this.values) {
      const item = value instanceof ProjectCopyFragment ? value.toTransferV1() : value
      if (item === undefined) return undefined
      values.push(item)
    }
    return { kind: 'parts', values }
  }
}

/** Combine only explicitly tagged project text. Untagged author/diagnostic
 * values remain exact strings; this never searches for source-language words. */
export function projectCopyParts(values: readonly (string | ProjectCopyFragment)[]): ProjectCopyFragment {
  return new ProjectCopyParts(values)
}
export function joinProjectCopyMessages(values: readonly (string | ProjectCopyFragment)[], separator: string | ProjectCopyFragment): string | ProjectCopyFragment {
  const result = projectCopyParts(values.flatMap((value, i) => i ? [separator, value] : [value]))
  return String(result) ? result : ''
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
  /** Rehydrate a schema-checked wire identity, never a new source literal. */
  static fromTransferV1(key: ProjectCopyKey, original: string, params: ProjectCopyMessageParams): ProjectCopyText {
    return new ProjectCopyText(key, original, params)
  }
  toString(): string { return this.original }
  formatNative(locale: LangCode): string { return formatCopy(locale, this.key, this.params) }
  toTransferV1(): ProjectCopyTransferNodeV1 | undefined {
    const params: Record<string, string | number | ProjectCopyTransferNodeV1> = Object.create(null)
    for (const [key, value] of Object.entries(this.params ?? {})) {
      const item = value instanceof ProjectCopyFragment ? value.toTransferV1() : value
      if (item === undefined) return undefined
      Object.defineProperty(params, key, { value: item, enumerable: true })
    }
    return { kind: 'text', key: this.key, original: this.original, params }
  }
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
  projectCopyMessageV1(): ProjectCopyFragment | undefined {
    return this.diagnostic instanceof ProjectCopyFragment ? new ProjectCopyParts([this.diagnosticPrefix, this.diagnostic]) : undefined
  }
}

/** Legacy diagnostics and matching retain their original bytes. Presentation
 * keeps an explicit identity and parameters, including after a language switch. */
export class ProjectCopyError extends LocalizedDomainError {
  declare private readonly [errorIdentity]: Readonly<{ key: ProjectCopyKey; params: ProjectCopyMessageParams | undefined }>
  constructor(key: ProjectCopyKey, legacyMessage: string, params?: ProjectCopyMessageParams) {
    super(legacyMessage)
    Object.defineProperty(this, errorIdentity, { value: Object.freeze({ key, params: params ? Object.freeze({ ...params }) : undefined }) })
  }
  formatNative(locale: LangCode): string {
    return formatCopy(locale, this[errorIdentity].key, this[errorIdentity].params)
  }
  projectCopyMessageV1(): ProjectCopyFragment {
    return new ProjectCopyText(this[errorIdentity].key, this.message, this[errorIdentity].params)
  }
}

export function projectCopyErrorMessage(error: unknown): ProjectCopyFragment | undefined {
  if (!(error instanceof ProjectCopyError || error instanceof ProjectCopyDiagnosticError)) return undefined
  const message = error.projectCopyMessageV1()
  return message && String(message) === error.message ? message : undefined
}
