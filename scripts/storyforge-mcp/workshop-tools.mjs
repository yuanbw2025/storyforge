import { z } from 'zod'
import { parseMcpTool } from './catalog.mjs'

export const WORKSHOP_TOOL_CHUNK_SIZE = 256
const namePattern = /^storyforge_ext_flow_[a-f0-9]{32}$/
const namespacePattern = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/
const contributionPattern = /^[a-z][a-z0-9-]{0,63}$/
const descriptor = z.strictObject({
  name: z.string().regex(namePattern),
  pluginId: z.string().max(120).regex(namespacePattern),
  flowId: z.string().regex(contributionPattern),
})
const argumentsSchema = z.strictObject({ requestKey: z.string().regex(/^[A-Za-z0-9._-]{8,128}$/) })
export const workshopToolInputSchema = z.toJSONSchema(argumentsSchema)

/** @typedef {z.infer<typeof descriptor>} WorkshopTool */

/** @param {unknown} scope @param {unknown} product */
export function allowsMcpWorkshopTools(scope, product) {
  return scope === 'workspace-author' && (product === 'independent.longform' || product === 'world-engine')
}

/** @param {string} name */
export function isMcpWorkshopToolName(name) {
  return namePattern.test(name)
}

/** @param {unknown} input */
export function parseMcpWorkshopToolArgs(input) {
  const result = argumentsSchema.safeParse(input)
  return result.success ? result.data : undefined
}

/** @param {unknown} value */
export function parseMcpWorkshopToolChunk(value) {
  const parsed = descriptor.array().max(WORKSHOP_TOOL_CHUNK_SIZE).safeParse(value)
  return parsed.success ? parsed.data : undefined
}

/** @param {unknown} value @returns {WorkshopTool[]} */
function workshopTools(value) {
  if (!Array.isArray(value)) return []
  const tools = []
  const names = new Set()
  for (const entry of value) {
    const parsed = descriptor.safeParse(entry)
    if (parsed.success && !names.has(parsed.data.name)) {
      names.add(parsed.data.name)
      tools.push(parsed.data)
    }
  }
  return tools
}

/** @param {{ scope: unknown, product?: unknown, workshopTools?: unknown }} grant */
export function listPublishedMcpWorkshopTools(grant) {
  if (!allowsMcpWorkshopTools(grant.scope, grant.product)) return []
  return workshopTools(grant.workshopTools).map(({ name, pluginId, flowId }) => ({
    name, title: 'Copy Workshop workflow ' + pluginId + '/' + flowId,
    description: 'Request author approval to create an editable copy of this enabled native workflow. Starting the graph is a separate action.',
    inputSchema: /** @type {Record<string, unknown> & {type: 'object'}} */ (workshopToolInputSchema),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }))
}

/** @param {{ scope: string, product?: unknown, narrativePreview?: unknown, workshopTools?: unknown }} grant @param {string} name @param {unknown} input */
export function parsePublishedMcpTool(grant, name, input) {
  if (!isMcpWorkshopToolName(name)) {
    return parseMcpTool(grant.scope, name, input, typeof grant.product === 'string' ? grant.product : undefined, grant.narrativePreview === true)
  }
  if (!allowsMcpWorkshopTools(grant.scope, grant.product) || !workshopTools(grant.workshopTools).some(tool => tool.name === name)) {
    return /** @type {const} */ ({ ok: false, state: 'not_available', message: 'This action is unavailable to the current StoryForge connection.' })
  }
  const args = parseMcpWorkshopToolArgs(input)
  return args
    ? /** @type {const} */ ({ ok: true, name, args })
    : /** @type {const} */ ({ ok: false, state: 'invalid_input', message: 'Arguments do not match the published tool schema.' })
}
