import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { PromptWorkflow } from '../lib/types/workflow'
import { SYSTEM_WORKFLOW_SEEDS } from '../lib/ai/workflow-seeds'
import { parseImportedWorkflows } from '../lib/workflow/import-export'
import { BuiltinWorkflowIdentityError, indexBuiltinWorkflows } from '../lib/ai/builtin-workflow-identity'
import { createLinearWorkflowGraph, validateWorkflowGraph } from '../lib/workflow/graph'
import { builtinWorkflowContentSignature } from '../lib/ai/builtin-workflow-signature'
import { getLang, translate } from '../i18n'
import { WorkflowUiError } from '../i18n/workflow-ui'
import { LocalizedMessageError } from '../i18n/message-error'
import { prepareBuiltinWorkflowLocale, resolveBuiltinWorkflow } from '../i18n/builtin-workflows'
import { writeLocalAuthorAsset, type LocalAuthorAssetWrite } from './local-author-asset'

export type WorkflowWriteAuthority = LocalAuthorAssetWrite<PromptWorkflow>

interface WorkflowStore {
  workflows: PromptWorkflow[]
  loaded: boolean
  initializationIssue: 'identityConflict' | 'initializationFailed' | null
  initializationDiagnostic: string | null
  init(): Promise<void>
  reload(): Promise<void>
  importWorkflows(json: string, authority?: WorkflowWriteAuthority): Promise<number>
  save(w: PromptWorkflow, authority?: WorkflowWriteAuthority): Promise<number>
  remove(id: number, authority?: WorkflowWriteAuthority): Promise<void>
  clone(id: number, newName?: string, authority?: WorkflowWriteAuthority): Promise<number>
}

let initializing: Promise<void> | null = null

export const useWorkflowStore = create<WorkflowStore>((set, get) => ({
  workflows: [],
  loaded: false,
  initializationIssue: null,
  initializationDiagnostic: null,

  init: () => {
    if (initializing) return initializing
    if (get().loaded) return Promise.resolve()
    const work = (async () => {
      await db.transaction('rw', db.promptWorkflows, async () => {
        // Latest native transaction state is authoritative across tabs.
        // Resolve every identity before the first write; conflicts leave all rows intact.
        const current = await db.promptWorkflows.toArray()
        const byIdentity = indexBuiltinWorkflows(current)
        const now = Date.now()
        for (const seed of SYSTEM_WORKFLOW_SEEDS) {
          const original = byIdentity.get(seed.assetId)
          if (!original) {
            await db.promptWorkflows.add({ ...structuredClone(seed), createdAt: now, updatedAt: now })
          } else {
            const patch: Partial<PromptWorkflow> = original.assetId === seed.assetId ? {} : { assetId: seed.assetId }
            if (original.graph == null) {
              // A proven pre-graph stock definition can gain its explicit linear graph
              // once, using its own old step IDs. Never infer or replace an authored graph.
              try {
                const graph = createLinearWorkflowGraph(original.steps)
                if (builtinWorkflowContentSignature({ ...original, graph }) === builtinWorkflowContentSignature(seed)) patch.graph = graph
              } catch { /* Unproven legacy content stays intact for explicit recovery. */ }
            }
            // Never refresh random step IDs, existing edges/layout, timestamps or author edits.
            if (Object.keys(patch).length) await db.promptWorkflows.update(original.id!, patch)
          }
        }
      })
      set({ workflows: await db.promptWorkflows.toArray(), loaded: true, initializationIssue: null, initializationDiagnostic: null })
    })().catch(async (cause: unknown) => {
      const initializationIssue = cause instanceof BuiltinWorkflowIdentityError ? 'identityConflict' : 'initializationFailed'
      let workflows = get().workflows
      try { workflows = await db.promptWorkflows.toArray() } catch { /* Retain the last readable originals. */ }
      set({ workflows, loaded: false, initializationIssue, initializationDiagnostic: cause instanceof Error ? cause.message : String(cause) })
      throw new LocalizedMessageError(getLang(), `workflowLibrary.${initializationIssue}`, undefined, cause)
    })
    const pending = work.finally(() => { if (initializing === pending) initializing = null })
    initializing = pending
    return pending
  },

  reload: async () => {
    set({ workflows: await db.promptWorkflows.toArray() })
  },

  importWorkflows: async (json, authority) => {
    const rows = parseImportedWorkflows(JSON.parse(json))
    await writeLocalAuthorAsset(db.promptWorkflows, authority, async () => {
      if (rows.length) await db.promptWorkflows.bulkAdd(rows.map(row => ({ ...row, lastAuthorOperationId: authority?.operationId })))
    })
    await get().reload()
    return rows.length
  },

  save: async (w, authority) => {
    const graphIssues = validateWorkflowGraph(w)
    if (graphIssues.length) throw new WorkflowUiError('graphInvalid', undefined, graphIssues.map(issue => issue.failure))
    const now = Date.now()
    const row: PromptWorkflow = { ...w, updatedAt: now, createdAt: w.createdAt || now, lastAuthorOperationId: authority?.operationId }
    const id = await writeLocalAuthorAsset(db.promptWorkflows, authority, async () => {
      if (authority) authority.assertCurrent(row.id === undefined ? undefined : await db.promptWorkflows.get(row.id))
      return db.promptWorkflows.put(row)
    })
    await get().reload()
    return id as number
  },

  remove: async (id, authority) => {
    await writeLocalAuthorAsset(db.promptWorkflows, authority, async () => {
      if (authority) authority.assertCurrent(await db.promptWorkflows.get(id))
      await db.promptWorkflows.delete(id)
    })
    await get().reload()
  },

  clone: async (id, newName, authority) => {
    const locale = getLang()
    await prepareBuiltinWorkflowLocale(locale)
    const newId = await writeLocalAuthorAsset(db.promptWorkflows, authority, async () => {
      const src = await db.promptWorkflows.get(id)
      if (!src) throw new LocalizedMessageError(locale, 'workflowLibrary.notFound', { id })
      authority?.assertCurrent(src)
      const now = Date.now()
      const source = resolveBuiltinWorkflow(src, locale)
      const { id: _id, ...rest } = source
      return db.promptWorkflows.add({
        ...rest,
        scope: 'user',
        name: newName || translate(locale, 'promptLibrary.copyName', { name: source.name }),
        isDefault: false,
        createdAt: now,
        updatedAt: now,
        lastAuthorOperationId: authority?.operationId,
      })
    })
    await get().reload()
    return newId as number
  },
}))
