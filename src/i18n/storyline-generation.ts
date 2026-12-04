import { isLangCode, type LangCode } from './catalog'
import { LocalizedMessageError } from './message-error'
import { readPreparedProjectCopy } from './project-copy-value'
import type { ProjectCopyKey, ProjectCopyParams } from './project-copy-core.mjs'
import { hashCanonicalValue } from '../lib/agent/run/hash'
import type { AgentSkillDefinitionV1 } from '../lib/agent/skill-registry'
import type { AgentContextInputStateEvidenceV1 } from '../lib/agent/context-policy'
import resourceScope from './storyline-copy-keys.json'
import { captureStructuredOutputRepairV1 } from './structured-output-repair-source'

export interface StorylineInstructionLanguageV1 {
  readonly version: 1
  readonly locale: LangCode
  readonly resourceVersion: string
}

function invalid(locale: LangCode = 'en'): never {
  throw new LocalizedMessageError(locale, 'common.unavailable', undefined, new Error('I18N_STORYLINE_INSTRUCTIONS_INVALID'))
}

export function parseStorylineInstructionLanguageV1(value: unknown): StorylineInstructionLanguageV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid()
  const row = value as Record<string, unknown>
  if (Object.keys(row).sort().join('|') !== 'locale|resourceVersion|version' || row.version !== 1 || !isLangCode(row.locale)
    || typeof row.resourceVersion !== 'string' || !/^[a-f0-9]{64}$/.test(row.resourceVersion)) return invalid()
  return { version: 1, locale: row.locale, resourceVersion: row.resourceVersion }
}

function resourceText(reader: ReturnType<typeof readPreparedProjectCopy>, key: ProjectCopyKey, params: ProjectCopyParams) {
  return reader.text(key, params)
}

export async function captureStorylineInstructionLanguageV1(locale: LangCode): Promise<StorylineInstructionLanguageV1> {
  if (!isLangCode(locale)) return invalid()
  const reader = readPreparedProjectCopy(locale)
  const resources = resourceScope.entries.map(entry => ({
    ...entry,
    text: resourceText(reader, entry.key as ProjectCopyKey, Object.fromEntries(entry.parameters.map(p => [p, `__I18N_SLOT_${p}__`]))),
  }))
  return { version: 1, locale, resourceVersion: await hashCanonicalValue({ scope: resourceScope.scope, locale, resources, repair: captureStructuredOutputRepairV1(locale) }) }
}

export async function assertCurrentStorylineInstructionLanguageV1(value: StorylineInstructionLanguageV1): Promise<void> {
  const parsed = parseStorylineInstructionLanguageV1(value)
  if ((await captureStorylineInstructionLanguageV1(parsed.locale)).resourceVersion !== parsed.resourceVersion) invalid(parsed.locale)
}

const POLICY_KEYS = {
  empty: '/source_82d43fee12d15adc24290943',
  partial: '/source_1f72a2b0cc5985a426d8435b',
  complete: '/source_2147247614cb2ef64d0bffa3',
} as const

export async function storylinePolicyInstructionV1(skill: AgentSkillDefinitionV1, state: AgentContextInputStateEvidenceV1, locale?: LangCode): Promise<string> {
  if (locale === undefined) return skill.inputPolicy.states[state.state].instruction
  if (skill.id !== 'outline.storyline-progress' || skill.inputPolicy.states[state.state]?.handling !== state.handling) return invalid(locale)
  const source = resourceScope.entries.find(entry => entry.key === POLICY_KEYS[state.state])
  if (!source || await hashCanonicalValue(skill.inputPolicy.states[state.state].instruction) !== source.sourceHash) return invalid(locale)
  const copy = readPreparedProjectCopy(locale)
  const instruction = state.state === 'empty' ? copy.text('/source_82d43fee12d15adc24290943')
    : state.state === 'partial' ? copy.text('/source_1f72a2b0cc5985a426d8435b') : copy.text('/source_2147247614cb2ef64d0bffa3')
  return instruction
}
