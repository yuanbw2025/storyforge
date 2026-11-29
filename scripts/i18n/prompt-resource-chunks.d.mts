import type { Plugin } from 'vite'
interface PromptResourceData { version: number; locale: string; entries: Record<string, unknown> }
export function splitPromptResourceEntries(resource: PromptResourceData, maxBytes?: number): Record<string, unknown>[]
export function promptResourceChunkName(id: string): string | undefined
export function promptResourceChunksPlugin(): Plugin

