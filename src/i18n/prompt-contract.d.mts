import type { PromptSeed } from '../lib/ai/prompt-seed-type'

export interface PromptTranslationEntry { sourceHash: string; template: PromptSeed }
export interface PromptTranslationResource {
  version: 1
  locale: string
  entries: Record<string, PromptTranslationEntry>
}
export function promptControlShape(value: unknown, path?: string): unknown
export function parsePromptResource(value: unknown, catalog: unknown, locale: string): PromptTranslationResource
export function assertPromptTranslation(source: PromptSeed, entry: PromptTranslationEntry, sourceHash: string): void

export function assertPromptParameterLabels(parameter: unknown): void
