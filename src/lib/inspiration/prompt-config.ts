import { PromptUiError } from '../../i18n/prompt-ui-error'
import {
  createPromptExecutionRequestV1,
  freezePromptExecutionOptionsV1,
  verifyPromptTemplateSelectionV1,
  type PromptTemplateSelectionV1,
} from '../agent/prompt-execution'
import type { PromptTemplate } from '../types/prompt'

export const INSPIRATION_PROMPT_CONFIG_MODULES_V1 = ['inspiration.reverse', 'inspiration.reverse.multiworld'] as const
export type InspirationPromptConfigModuleV1 = typeof INSPIRATION_PROMPT_CONFIG_MODULES_V1[number]
export type InspirationPromptChoiceV1 = { kind: 'follow-default' } | (
  { kind: 'bound'; parameterValues?: Record<string, unknown> } & PromptTemplateSelectionV1
)
export interface InspirationPromptConfigV1 {
  version: 1
  revision: number
  updatedAt: number
  modes: Partial<Record<InspirationPromptConfigModuleV1, InspirationPromptChoiceV1>>
}

type ConfigFailure = 'configUnknownField' | 'configString' | 'configJson' | 'configObject' | 'configHeader' | 'configMode' | 'configChoice'
function fail(key: ConfigFailure): never { throw new PromptUiError(key) }
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function fields(value: Record<string, unknown>, allowed: readonly string[]): void {
  if (Object.keys(value).some(key => !allowed.includes(key))) fail('configUnknownField')
}

/** Synchronous backup shape validation. Absence is legacy-compatible, never a synthesized write. */
export function parseInspirationPromptConfigV1(raw: unknown): InspirationPromptConfigV1 | null {
  if (raw === undefined) return null
  if (typeof raw !== 'string') fail('configString')
  let value: unknown
  try { value = JSON.parse(raw) } catch { fail('configJson') }
  if (!record(value)) fail('configObject')
  fields(value, ['version', 'revision', 'updatedAt', 'modes'])
  if (value.version !== 1 || !Number.isSafeInteger(value.revision) || Number(value.revision) < 1
    || !Number.isSafeInteger(value.updatedAt) || Number(value.updatedAt) < 0 || !record(value.modes)) {
    fail('configHeader')
  }
  fields(value.modes, INSPIRATION_PROMPT_CONFIG_MODULES_V1)
  const modes: InspirationPromptConfigV1['modes'] = {}
  for (const moduleKey of INSPIRATION_PROMPT_CONFIG_MODULES_V1) {
    if (!Object.prototype.hasOwnProperty.call(value.modes, moduleKey)) continue
    const choice = value.modes[moduleKey]
    if (!record(choice)) fail('configMode')
    if (choice.kind === 'follow-default') {
      fields(choice, ['kind'])
      modes[moduleKey] = { kind: 'follow-default' }
    } else if (choice.kind === 'bound') {
      fields(choice, ['kind', 'template', 'templateHash', 'parameterValues'])
      const request = createPromptExecutionRequestV1({
        moduleKey,
        selection: { template: choice.template, templateHash: choice.templateHash } as PromptTemplateSelectionV1,
        ...(choice.parameterValues === undefined ? {} : { parameterValues: choice.parameterValues as Record<string, unknown> }),
      })
      modes[moduleKey] = {
        kind: 'bound', ...request.selection!,
        ...(request.parameterValues === undefined ? {} : { parameterValues: request.parameterValues }),
      }
    } else fail('configChoice')
  }
  return { version: 1, revision: Number(value.revision), updatedAt: Number(value.updatedAt), modes }
}

/** Must finish before any import/config write transaction opens. Never resolves a global template id. */
export async function verifyInspirationPromptConfigV1(config: InspirationPromptConfigV1): Promise<void> {
  const parsed = parseInspirationPromptConfigV1(JSON.stringify(config))!
  for (const moduleKey of INSPIRATION_PROMPT_CONFIG_MODULES_V1) {
    const choice = parsed.modes[moduleKey]
    if (choice?.kind === 'bound') await verifyPromptTemplateSelectionV1({ template: choice.template, templateHash: choice.templateHash })
  }
}

export async function selectInspirationPromptTemplateV1(template: PromptTemplate): Promise<PromptTemplateSelectionV1> {
  if (template.moduleKey !== 'inspiration.reverse' && template.moduleKey !== 'inspiration.reverse.multiworld') throw new PromptUiError('selectCurrentModule')
  const frozen = await freezePromptExecutionOptionsV1({ request: createPromptExecutionRequestV1({ moduleKey: template.moduleKey }), template })
  return { template: frozen.template, templateHash: frozen.templateHash }
}

export async function resolveInspirationPromptSelectionV1(module: InspirationPromptConfigModuleV1, templates: PromptTemplate[], rawConfig?: string) {
  const config = parseInspirationPromptConfigV1(rawConfig)
  if (config) await verifyInspirationPromptConfigV1(config)
  const stored = config?.modes[module]
  const activeUser = !stored && templates.find(row => row.moduleKey === module && row.scope === 'user' && row.isActive)
  const defaultTemplate = templates.find(row => row.moduleKey === module && row.scope === 'system' && row.isActive)
    ?? templates.find(row => row.moduleKey === module && row.scope === 'system')
  const template = activeUser || defaultTemplate
  const selection = stored?.kind === 'bound' ? { template: stored.template, templateHash: stored.templateHash }
    : template ? await selectInspirationPromptTemplateV1(template) : null
  if (!selection) throw new PromptUiError('defaultTemplateUnavailable')
  const choice: InspirationPromptChoiceV1 = stored ?? (activeUser ? { kind: 'bound', ...selection } : { kind: 'follow-default' })
  return { config, selection, choice, parameters: choice.kind === 'bound' ? choice.parameterValues ?? {} : {} }
}
