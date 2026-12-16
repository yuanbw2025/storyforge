import type { PluginContext } from 'rollup'
interface PromptResourceData { version: number; locale: string; entries: Record<string, unknown> }
interface PromptResourceChunksPlugin {
  name: string
  apply: 'build'
  enforce: 'post'
  resolveId(id: string): string | null
  load(id: string): string | null
  transform(this: Pick<PluginContext, 'addWatchFile'>, code: string, id: string): {code: string; map: null} | null
}
export function splitPromptResourceEntries(resource: PromptResourceData, maxBytes?: number): Record<string, unknown>[]
export function promptResourceChunkName(id: string): string | undefined
export function promptResourceChunksPlugin(): PromptResourceChunksPlugin
