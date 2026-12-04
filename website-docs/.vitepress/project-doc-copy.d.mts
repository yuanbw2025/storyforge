/* eslint no-unused-vars: "off" -- Ambient type signatures have no runtime variable uses. */
import type { LangCode } from '../../src/i18n/catalog'
import type { ProjectCopyKey, ProjectCopyParams } from '../../src/i18n/project-copy-core.mjs'

export type ProjectDocBundle = Readonly<{ locale: LangCode; messages: Readonly<Record<ProjectCopyKey, string>> }>
export function projectDocLocale(value: string): LangCode
export function projectDocText(language: string, bundle: ProjectDocBundle, key: ProjectCopyKey, params?: ProjectCopyParams, englishParams?: ProjectCopyParams): string
export function createProjectDocCopy(readLocale: () => string, readBundle: () => ProjectDocBundle): Readonly<{
  text(key: ProjectCopyKey, params?: ProjectCopyParams, englishParams?: ProjectCopyParams): string
}>
