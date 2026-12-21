import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ADOPTION_BY_TARGET } from '../registry/adoption-schema'
import { CONTEXT_SOURCE_BY_KEY } from '../registry/context-sources'
import { FIELD_BY_TARGET } from '../registry/field-registry'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import { AUTHORING_NODE_CATALOG } from './catalog'
import { isAuthoringSemantic, type AuthoringNodeTemplate } from './contracts'

export interface AuthoringCatalogIssue {
  code: string
  templateId?: string
  message: string
}

function issue(
  issues: AuthoringCatalogIssue[],
  code: string,
  message: string,
  templateId?: string,
) {
  issues.push({ code, templateId, message })
}

export function validateAuthoringNodeCatalog(
  catalog: readonly AuthoringNodeTemplate[] = AUTHORING_NODE_CATALOG,
  options?: { availablePromptKeys?: ReadonlySet<string> },
): AuthoringCatalogIssue[] {
  const issues: AuthoringCatalogIssue[] = []
  const ids = new Set<string>()
  const catalogIds = new Set(catalog.map(template => template.id))

  for (const template of catalog) {
    if (!template.id.trim()) issue(issues, 'empty-id', getProjectCopy().text('/source_b6c544e5dd69d99f7979a7f2'))
    if (ids.has(template.id)) issue(issues, 'duplicate-id', getProjectCopy().text('/source_d2d77226228ffa8e6798fc39', { p0: `${(template.id)}` }), template.id)
    ids.add(template.id)

    if (!template.inputs.length && !template.outputs.length) {
      issue(issues, 'no-ports', getProjectCopy().text('/source_ae80bac6e31f1af1ed8edb64'), template.id)
    }

    for (const [direction, ports] of [['input', template.inputs], ['output', template.outputs]] as const) {
      const portIds = new Set<string>()
      for (const port of ports) {
        if (!port.id.trim() || portIds.has(port.id)) {
          issue(issues, 'invalid-port-id', getProjectCopy().text('/source_bfc8a40804f4a29f8570bcf2', { p0: `${(direction)}`, p1: `${(port.id)}` }), template.id)
        }
        portIds.add(port.id)
        if (!isAuthoringSemantic(port.semantic)) {
          issue(issues, 'unknown-semantic', getProjectCopy().text('/source_33d4d9ca569feb073b25b693', { p0: `${(String(port.semantic))}` }), template.id)
        }
        if (port.maxTokens != null && (!Number.isFinite(port.maxTokens) || port.maxTokens <= 0)) {
          issue(issues, 'invalid-budget', getProjectCopy().text('/source_0978ac1650884f74846864e5', { p0: `${(port.id)}` }), template.id)
        }
      }
    }

    for (const sourceKey of template.reads?.sourceKeys ?? []) {
      if (!CONTEXT_SOURCE_BY_KEY.has(sourceKey)) {
        issue(issues, 'unknown-source', getProjectCopy().text('/source_ad18e0870766bec646a794a4', { p0: `${(sourceKey)}` }), template.id)
      }
    }

    if (template.writes) {
      const { target, fields = [] } = template.writes
      if (!REGISTRY_BY_NAME.has(target)) {
        issue(issues, 'unknown-table', getProjectCopy().text('/source_24e33e049b725f34e3221d5f', { p0: `${(target)}` }), template.id)
      }
      const registeredFields = new Set((FIELD_BY_TARGET.get(target) ?? []).map(field => field.field))
      for (const field of fields) {
        if (!registeredFields.has(field)) {
          issue(issues, 'unknown-field', getProjectCopy().text('/source_6248706e32dd10e7addd4ec4', { p0: `${(target)}`, p1: `${(field)}` }), template.id)
        }
      }
      if (!fields.length && !ADOPTION_BY_TARGET.has(target)) {
        issue(issues, 'missing-adoption-schema', getProjectCopy().text('/source_1ee301fb812ff7cfa74434b0', { p0: `${(target)}` }), template.id)
      }
    }

    if (
      template.promptModuleKey
      && options?.availablePromptKeys
      && !options.availablePromptKeys.has(template.promptModuleKey)
    ) {
      issue(issues, 'missing-prompt', getProjectCopy().text('/source_2c122d0785f8fc6181d4a9cf', { p0: `${(template.promptModuleKey)}` }), template.id)
    }

    for (const referencedId of [
      ...(template.recommendedBefore ?? []),
      ...(template.recommendedAfter ?? []),
    ]) {
      if (!catalogIds.has(referencedId)) {
        issue(issues, 'unknown-recommendation', getProjectCopy().text('/source_96d4f4a7a5b59167c1eed7e5', { p0: `${(referencedId)}` }), template.id)
      }
    }

    if (template.class === 'control') {
      if (template.outputs.some(port => port.state !== 'control')) {
        issue(issues, 'control-state', getProjectCopy().text('/source_3e72bfd0f929718cebadb8a2'), template.id)
      }
      if (template.reads || template.writes) {
        issue(issues, 'control-governance', getProjectCopy().text('/source_1e0665a36d420d50c9ad56f9'), template.id)
      }
    }
  }

  return issues
}

export function assertValidAuthoringNodeCatalog(
  catalog: readonly AuthoringNodeTemplate[] = AUTHORING_NODE_CATALOG,
  options?: { availablePromptKeys?: ReadonlySet<string> },
): void {
  const issues = validateAuthoringNodeCatalog(catalog, options)
  if (issues.length) throw new Error(issues.map(item => item.message).join('\n'))
}
