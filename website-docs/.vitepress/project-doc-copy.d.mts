/* eslint no-unused-vars: "off" -- Ambient type signatures have no runtime variable uses. */
import type localeCatalog from '../../src/i18n/catalog.json'
import type { ProjectCopyKey, ProjectCopyParams } from '../../src/i18n/project-copy-core.mjs'

export type DocLocale = keyof typeof localeCatalog
export type ProjectDocBundle = Readonly<{ locale: string; messages: Readonly<Record<ProjectCopyKey, string>> }>
export function projectDocLocale(value: unknown): DocLocale
export function projectDocText(language: string, bundle: ProjectDocBundle | null | undefined, key: ProjectCopyKey, params?: ProjectCopyParams, englishParams?: ProjectCopyParams): string
export function createProjectDocCopy(readLocale: () => string, readBundle: () => ProjectDocBundle | null | undefined): Readonly<{
  text(key: ProjectCopyKey, params?: ProjectCopyParams, englishParams?: ProjectCopyParams): string
}>
