import { isLangCode, type LangCode } from './catalog'
import { ProseInstructionErrorV1 } from './prose-authoring-source'
import { readPreparedProjectCopy } from './project-copy-value'
import type { ProjectCopyKey, ProjectCopyParams } from './project-copy-core.mjs'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { stateContextPresentationV1 } from './state-context'
import type { AgentRunPromptExecutionBindingV1 } from '../lib/types/agent-run'
import scope from './chapter-organization-copy-keys.json'

export interface ChapterOrganizationInstructionLanguageV1 {
  readonly version: 1
  readonly locale: LangCode
  readonly resourceVersion: string
}
const moduleKey = 'chapter.organization.compiled-v1'
export class ChapterOrganizationInstructionErrorV1 extends ProseInstructionErrorV1 {
  constructor() { super('errorChanged') }
}
function invalid(): never {
  throw new ChapterOrganizationInstructionErrorV1()
}
function resourceText(reader: ReturnType<typeof readPreparedProjectCopy>, key: ProjectCopyKey, params: ProjectCopyParams): string {
  return reader.text(key, params)
}
/** For registered source assembly, which has already prepared the captured locale. */
export function preparedChapterOrganizationInstructionsV1(locale: LangCode): ChapterOrganizationInstructionLanguageV1 {
  if (!isLangCode(locale)) return invalid()
  const reader = readPreparedProjectCopy(locale)
  const resources = scope.entries.map(entry => ({ ...entry,
    text: resourceText(reader, entry.key as ProjectCopyKey, Object.fromEntries(entry.parameters.map(name => [name, `__I18N_SLOT_${name}__`]))),
  }))
  return Object.freeze({ version: 1, locale, resourceVersion: messageCatalogSourceHash({
    scope: scope.scope, locale, resources, stateContext: stateContextPresentationV1(locale),
  }) })
}
export async function captureChapterOrganizationInstructionsV1(locale: LangCode): Promise<ChapterOrganizationInstructionLanguageV1> {
  if (!isLangCode(locale)) return invalid()
  const [{ prepareProjectCopyLocale }, { prepareRegisteredContextLocale }] = await Promise.all([import('./project-copy'), import('./registered-context')])
  await Promise.all([prepareProjectCopyLocale(locale), prepareRegisteredContextLocale(locale)])
  return preparedChapterOrganizationInstructionsV1(locale)
}
/** Undefined is only the old immutable request protocol. New product callers capture a record. */
export function readChapterOrganizationInstructionLocaleV1(value?: ChapterOrganizationInstructionLanguageV1): LangCode | undefined {
  if (value === undefined) return undefined
  if (!value || Object.keys(value).sort().join('|') !== 'locale|resourceVersion|version' || value.version !== 1
    || !isLangCode(value.locale) || typeof value.resourceVersion !== 'string' || !/^[a-f0-9]{64}$/.test(value.resourceVersion)) return invalid()
  if (preparedChapterOrganizationInstructionsV1(value.locale).resourceVersion !== value.resourceVersion) return invalid()
  return value.locale
}
export function chapterOrganizationPromptBindingV1(value: ChapterOrganizationInstructionLanguageV1): AgentRunPromptExecutionBindingV1 {
  readChapterOrganizationInstructionLocaleV1(value)
  return {
    version: 1, moduleKey, templateId: null, templateName: 'compiled:chapter-organization-v4', templateScope: 'system', templateUpdatedAt: 0,
    templateHash: messageCatalogSourceHash(scope), parameterValuesHash: messageCatalogSourceHash({}), overridesHash: value.resourceVersion,
  }
}
export async function restoreChapterOrganizationInstructionsV1(value: {
  instructionLocale?: LangCode; promptExecution?: AgentRunPromptExecutionBindingV1
}): Promise<ChapterOrganizationInstructionLanguageV1 | undefined> {
  if (value.instructionLocale === undefined && value.promptExecution === undefined) return undefined
  if (!isLangCode(value.instructionLocale) || value.promptExecution?.moduleKey !== moduleKey) return invalid()
  const current = await captureChapterOrganizationInstructionsV1(value.instructionLocale)
  if (messageCatalogSourceHash(chapterOrganizationPromptBindingV1(current)) !== messageCatalogSourceHash(value.promptExecution)) return invalid()
  return current
}
