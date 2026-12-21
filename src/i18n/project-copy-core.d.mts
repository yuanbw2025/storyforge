import type { LangCode } from './catalog'

export const projectCopyBuckets: readonly string[]
export function projectCopyBucket(key: string): string
export type ProjectCopyKey = `/source_${string}`
export type ProjectCopyParams = Readonly<Record<string, string | number>>
export type ProjectCopyPart = Readonly<{ kind: 'literal'; text: string } | { kind: 'parameter'; name: string; text: string }>
export type ProjectCopyManifest = Readonly<{
  schema: 'storyforge.i18n.project-copy.v2'
  locales: readonly LangCode[]
  buckets: Readonly<Record<string, Readonly<{
    count: number
    keyHash: string
    sourceHash: string
    resourceHashes: Readonly<Record<LangCode, string>>
  }>>>
}>

export function createProjectCopyService(manifest: unknown, loadBucket: (locale: LangCode, bucket: string) => Promise<unknown>): Readonly<{
  historicalParts(locale: LangCode, key: ProjectCopyKey, params: ProjectCopyParams): Promise<readonly ProjectCopyPart[]>
  isPrepared(locale: LangCode): boolean
  prepare(locale: LangCode): Promise<void>
  translator(locale: LangCode): Readonly<{
    text(key: ProjectCopyKey, params?: ProjectCopyParams): string
    parts(key: ProjectCopyKey, params?: ProjectCopyParams): readonly ProjectCopyPart[]
  }>
}>
