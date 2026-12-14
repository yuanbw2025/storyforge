import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { PromptWorkflow } from '../lib/types/workflow'
import { SYSTEM_WORKFLOW_SEEDS } from '../lib/ai/workflow-seeds'
import { parseImportedWorkflows } from '../lib/workflow/import-export'
import { validateWorkflowGraph } from '../lib/workflow/graph'
import { writeLocalAuthorAsset, type LocalAuthorAssetWrite } from './local-author-asset'

export type WorkflowWriteAuthority = LocalAuthorAssetWrite<PromptWorkflow>
let initializing: Promise<void> | undefined

interface WorkflowStore {
  workflows: PromptWorkflow[]
  loaded: boolean

  init(): Promise<void>
  reload(): Promise<void>
  importWorkflows(json: string, authority?: WorkflowWriteAuthority): Promise<number>
  save(w: PromptWorkflow, authority?: WorkflowWriteAuthority): Promise<number>
  remove(id: number, authority?: WorkflowWriteAuthority): Promise<void>
  clone(id: number, newName?: string, authority?: WorkflowWriteAuthority): Promise<number>
}

export const useWorkflowStore = create<WorkflowStore>((set, get) => ({
  workflows: [],
  loaded: false,

  init: async () => {
    if (get().loaded) return
    initializing ??= db.transaction('rw', db.promptWorkflows, async () => {
      const existing = await db.promptWorkflows.toArray()
      const now = Date.now()

      if (existing.length === 0) {
        const rows: PromptWorkflow[] = SYSTEM_WORKFLOW_SEEDS.map(s => ({
          ...s, createdAt: now, updatedAt: now,
        }))
        await db.promptWorkflows.bulkAdd(rows)
      } else {
        const existingMap = new Map(
          existing.filter(w => w.scope === 'system').map(w => [w.name, w]),
        )
        for (const seed of SYSTEM_WORKFLOW_SEEDS) {
          const old = existingMap.get(seed.name)
          if (!old) {
            await db.promptWorkflows.add({ ...seed, createdAt: now, updatedAt: now })
          } else {
            await db.promptWorkflows.update(old.id!, {
              description: seed.description,
              steps: seed.steps,
              graph: seed.graph,
              isDefault: seed.isDefault,
              genres: seed.genres,
              updatedAt: now,
            })
          }
        }
      }
      return db.promptWorkflows.toArray()
    }).then(workflows => { set({ workflows, loaded: true }) }).finally(() => { initializing = undefined })
    await initializing
  },

  reload: async () => {
    const all = await db.promptWorkflows.toArray()
    set({ workflows: all })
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
    if (graphIssues.length) {
      throw new Error(`工作流图无效：${graphIssues.map(issue => issue.message).join('；')}`)
    }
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
    const newId = await writeLocalAuthorAsset(db.promptWorkflows, authority, async () => {
      const src = await db.promptWorkflows.get(id)
      if (!src) throw new Error(`workflow ${id} not found`)
      authority?.assertCurrent(src)
      const now = Date.now()
      const { id: _id, ...rest } = src
      return db.promptWorkflows.add({
        ...rest,
        scope: 'user',
        name: newName || `${src.name} (副本)`,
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
