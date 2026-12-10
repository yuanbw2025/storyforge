import type { LangCode } from './catalog'
import { prepareProjectCopyLocale } from './project-copy'
import { prepareRegisteredContextLocale } from './registered-context'
import { readAgentToolDescriptionV1 } from './agent-tool-descriptions.generated'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { MessageContractError } from './message-contract.mjs'
import { AGENT_TOOL_BY_NAME } from '../lib/agent/tool-registry'
import type { AgentToolJsonSchema } from '../lib/agent/types'

export async function prepareAgentToolPresentationV1(locale: LangCode): Promise<void> {
  await Promise.all([prepareProjectCopyLocale(locale), prepareRegisteredContextLocale(locale)])
}

/** Only compiled registry metadata enters this projection. No tool grant,
 * schema constraint, author input or registry source object is changed. */
export function agentToolPresentationV1(locale: LangCode, name: string) {
  const tool = AGENT_TOOL_BY_NAME.get(name)
  if (!tool || tool.risk !== 'read') throw new MessageContractError('I18N_AGENT_TOOL_METADATA_UNKNOWN', locale, name)
  const parameters = JSON.parse(JSON.stringify(tool.parameters)) as AgentToolJsonSchema
  function project(value: unknown): void {
    if (!value || typeof value !== 'object') return
    if (Array.isArray(value)) { value.forEach(project); return }
    const object = value as Record<string, unknown>
    if (typeof object.description === 'string') object.description = readAgentToolDescriptionV1(locale, object.description)
    for (const child of Object.values(object)) project(child)
  }
  project(parameters)
  return { name: tool.name, description: readAgentToolDescriptionV1(locale, tool.description), parameters }
}

export function agentToolPresentationVersionV1(locale: LangCode, names: readonly string[]): string {
  return messageCatalogSourceHash({ locale, tools: names.map(name => agentToolPresentationV1(locale, name)) })
}

