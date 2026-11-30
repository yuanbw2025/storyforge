import { assembleBoundPrompt, getPromptBindingSourceKeys, promptMissingInputLabels } from '../ai/prompt-variable-bindings'
import { db } from '../db/schema'
import type { PromptTemplate, WorkspaceScope } from '../types'
import { resolveReadScope } from '../workspace/scope'
import { hashAuthoringText } from './bindings'
import type { AuthoringNodeInstance } from './contracts'
import { getLang, translate, type LangCode } from '../../i18n'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { isLangCode } from '../../i18n/catalog'

/** Selection is a versioned author-owned snapshot in graph config, not a new
 * template store. It travels with graph backup and never changes global active
 * templates. Legacy numeric references remain readable on the original device. */
export async function renderAuthoringPromptControl(input: {
  node: AuthoringNodeInstance
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  instructionLocale?: LangCode
}) {
  const snapshot = input.node.config.promptSnapshot as PromptTemplate | undefined
  const frozenLocale = input.node.config.promptLocale
  if (snapshot && frozenLocale !== undefined && !isLangCode(frozenLocale)) throw new Error(translate(getLang(), 'promptLibrary.frozenLocaleInvalid'))
  // Old snapshots retain the original Chinese wrapper contract. New selections
  // freeze the one application language alongside their actual prompt body.
  const locale: LangCode = !snapshot ? input.instructionLocale ?? getLang() : isLangCode(frozenLocale) ? frozenLocale : 'zh-CN'
  const id = Number(input.node.config.templateId)
  const original = snapshot ?? (Number.isInteger(id) && id > 0 ? await db.promptTemplates.get(id) : undefined)
  if (!snapshot) await prepareBuiltinPromptLocale(locale)
  // Graph snapshots are author-owned frozen versions, including historical runs.
  const template = original && !snapshot ? resolveBuiltinPrompt(original, locale) : original
  if (!template || typeof template.systemPrompt !== 'string' || typeof template.userPromptTemplate !== 'string') {
    throw new Error(translate(getLang(), 'promptBinding.invalidTemplate'))
  }
  const scope = await resolveReadScope({ projectId: input.projectId, scope: input.scope })
  const [project, work] = await Promise.all([db.projects.get(scope.projectId), db.works.get(scope.workId)])
  const result = await assembleBoundPrompt({
    template, project, work, scope, worldGroupId: input.worldGroupId, locale,
    userHint: String(input.node.config.supplement ?? ''),
    manualValues: input.node.config.manualValues as Record<string, string> | undefined,
    parameterValues: input.node.config.parameterValues as Record<string, unknown> | undefined,
  })
  if (result.missingVariables.length || result.missingScopes.length) {
    const displayLocale = getLang()
    throw new Error(translate(displayLocale, 'promptBinding.nodeMissing', { fields: promptMissingInputLabels(result, displayLocale).fields }))
  }
  const output = [result.messages.map(message => message.content).join('\n\n'), input.node.config.supplement ? `${translate(locale, 'promptBinding.supplementTitle')}\n${String(input.node.config.supplement)}` : ''].filter(Boolean).join('\n\n')
  return { output, semantic: 'control.prompt' as const, sourceHash: hashAuthoringText(output), sourceKeys: getPromptBindingSourceKeys(template), sourceEvidence: result.contextEvidence }
}
