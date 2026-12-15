import { AUTHORING_NODE_CATALOG, AUTHORING_NODE_BY_ID } from '../lib/node-authoring/catalog'
import type { AuthoringNodeTemplate, AuthoringParameterDefinition, AuthoringPortDefinition } from '../lib/node-authoring/contracts'
import { SUPPORTED_LOCALES, type LangCode } from './catalog'
import { resolveCatalogMessage } from './core'
import { messageCatalogSourceHash, validateCatalogSourceHashes } from './catalog-source-contract.mjs'
import { validateMessageCatalogs } from './message-contract.mjs'
import sourceManifest from './catalog-source-hashes.json'
import bindingFile from './node-catalog-bindings.json'
import zh from './domains/node-catalog/zh-CN.json'
import en from './domains/node-catalog/en.json'
import fr from './domains/node-catalog/fr.json'
import de from './domains/node-catalog/de.json'
import it from './domains/node-catalog/it.json'
import es from './domains/node-catalog/es.json'
import { ProjectCopyFragment } from './project-copy-value'

export const NODE_CATALOG_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type NodeCatalogMessageKey = keyof typeof zh
export const nodeCatalogTranslator = (locale: LangCode) => (key: NodeCatalogMessageKey): string =>
  resolveCatalogMessage(NODE_CATALOG_MESSAGES, locale, key)

interface TemplateBinding {
  label: string
  description: string
  category: string
  inputs: Record<string, string>
  outputs: Record<string, string>
  parameters: Record<string, { label: string; options: string[] }>
}
const bindings: Record<string, TemplateBinding> = bindingFile.templates
const domain = 'domain:node-catalog'
const normalized = (value: unknown): unknown => JSON.parse(JSON.stringify(value))
let validated = false
function assertSource(): void {
  if (validated) return
  if (bindingFile.version !== 1 || messageCatalogSourceHash(normalized(AUTHORING_NODE_CATALOG)) !== bindingFile.sourceHash
    || Object.keys(bindings).sort().join('|') !== AUTHORING_NODE_CATALOG.map(row => row.id).sort().join('|')) throw new Error('I18N_NODE_CATALOG_SOURCE_CHANGED')
  validateCatalogSourceHashes({ version: 1, catalogs: { [domain]: sourceManifest.catalogs[domain] } }, { [domain]: NODE_CATALOG_MESSAGES }, SUPPORTED_LOCALES)
  if (validateMessageCatalogs(NODE_CATALOG_MESSAGES, SUPPORTED_LOCALES).length
    || SUPPORTED_LOCALES.some(locale => locale !== 'zh-CN' && /\p{Script=Han}/u.test(JSON.stringify(NODE_CATALOG_MESSAGES[locale])))) throw new Error('I18N_NODE_CATALOG_RESOURCES_INVALID')
  validated = true
}

function displayText(locale: LangCode, key: string | undefined, original: string): string {
  if (!key || zh[key as NodeCatalogMessageKey] !== original) throw new Error('I18N_NODE_CATALOG_TEXT_CHANGED')
  return nodeCatalogTranslator(locale)(key as NodeCatalogMessageKey)
}

export interface AuthoringParameterPresentation extends AuthoringParameterDefinition {
  /** Keys are the original machine values, never translated select values. */
  optionLabels: Record<string, string>
}
export interface AuthoringTemplatePresentation extends Omit<AuthoringNodeTemplate, 'parameters'> {
  parameters?: AuthoringParameterPresentation[]
}

/** A fresh, source-bound presentation. No mutation of the executable catalogue,
 * stored graphs, configurations, author titles, or frozen run snapshots. */
export function authoringTemplatePresentation(locale: LangCode, id: string): AuthoringTemplatePresentation {
  assertSource()
  const template = AUTHORING_NODE_BY_ID.get(id), binding = bindings[id]
  if (!template || !binding) throw new Error('I18N_NODE_CATALOG_UNKNOWN_TEMPLATE')
  return {
    ...structuredClone(template),
    label: displayText(locale, binding.label, template.label),
    description: displayText(locale, binding.description, template.description),
    category: displayText(locale, binding.category, template.category),
    inputs: template.inputs.map(port => ({ ...port, label: displayText(locale, binding.inputs[port.id], port.label) })),
    outputs: template.outputs.map(port => ({ ...port, label: displayText(locale, binding.outputs[port.id], port.label) })),
    parameters: template.parameters?.map(parameter => {
      const map = binding.parameters[parameter.key]
      if (!map || map.options.length !== (parameter.options ?? []).length) throw new Error('I18N_NODE_CATALOG_PARAMETER_CHANGED')
      return { ...structuredClone(parameter), label: displayText(locale, map.label, parameter.label),
        optionLabels: Object.fromEntries((parameter.options ?? []).map((value, index) => [value, displayText(locale, map.options[index], value)])) }
    }),
  }
}

export function authoringCatalogPresentation(locale: LangCode): AuthoringTemplatePresentation[] {
  return AUTHORING_NODE_CATALOG.map(template => authoringTemplatePresentation(locale, template.id))
}

class AuthoringTemplateLabelCopy extends ProjectCopyFragment {
  constructor(private readonly templateId: string, original: string) { super(original) }
  formatNative(locale: LangCode): string { return authoringTemplatePresentation(locale, this.templateId).label }
}
/** Software template captions can remain localizable inside diagnostic frames. */
export function authoringTemplateLabelCopyV1(templateId: string): ProjectCopyFragment {
  assertSource()
  const template = AUTHORING_NODE_BY_ID.get(templateId)
  if (!template) throw new Error('I18N_NODE_CATALOG_UNKNOWN_TEMPLATE')
  return new AuthoringTemplateLabelCopy(templateId, template.label)
}

/** Stored custom ports remain author text. Only the complete known template
 * port shape, bound to its original template identity, receives a display view. */
export function authoringPortPresentationLabel(locale: LangCode, templateId: string, direction: 'inputs' | 'outputs', port: AuthoringPortDefinition): string {
  assertSource()
  const template = AUTHORING_NODE_BY_ID.get(templateId), source = template?.[direction].find(row => row.id === port.id)
  if (!source || messageCatalogSourceHash(normalized(source)) !== messageCatalogSourceHash(normalized(port))) return port.label
  return displayText(locale, bindings[templateId]?.[direction][port.id], port.label)
}
