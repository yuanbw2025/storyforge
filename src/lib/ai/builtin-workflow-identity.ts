import type { PromptWorkflow } from '../types/workflow'
import manifest from './builtin-workflow-identities.json'

export class BuiltinWorkflowIdentityError extends Error {
  constructor() { super('I18N_WORKFLOW_IDENTITY_CONFLICT') }
}

/** Original-name evidence is explicit and never derived from a translated label. */
export function indexBuiltinWorkflows(rows: readonly PromptWorkflow[]): Map<string, PromptWorkflow> {
  const entries = Object.entries(manifest)
  const result = new Map<string, PromptWorkflow>()
  for (const row of rows) {
    if (row.scope !== 'system') continue
    let assetId = row.assetId
    if (assetId !== undefined && (typeof assetId !== 'string' || !assetId.trim())) throw new BuiltinWorkflowIdentityError()
    if (assetId === undefined) {
      const matches = entries.filter(([, item]) => item.legacyNames.includes(row.name))
      if (matches.length > 1) throw new BuiltinWorkflowIdentityError()
      assetId = matches[0]?.[0]
    }
    if (!assetId || !Object.prototype.hasOwnProperty.call(manifest, assetId)) continue
    if (result.has(assetId)) throw new BuiltinWorkflowIdentityError()
    result.set(assetId, row)
  }
  return result
}
