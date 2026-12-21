import { getProjectCopy } from '../../i18n/project-copy-browser'
import Dexie, { type Transaction } from 'dexie'
import { adopt } from '../registry/adopt'
import type { AdoptResult } from '../registry/types'
import type { WorkspaceScope } from '../types'

export interface GeneratedOutlineItem {
  title: string
  summary: string
}

export interface AdoptGeneratedOutlineItemsInput {
  projectId: number
  workspaceScope?: WorkspaceScope
  worldGroupId?: number | null
  parentId: number | null
  type: 'volume' | 'chapter'
  items: GeneratedOutlineItem[]
  startingOrder: number
}

export interface AdoptGeneratedOutlineItemsResult {
  writtenCount: number
  firstId: number | null
  skippedReasons: string[]
}

export async function adoptGeneratedOutlineSummary(
  projectId: number,
  recordId: number,
  summary: string,
  scope?: WorkspaceScope,
  transaction?: Transaction,
): Promise<{ written: boolean; reason?: string }> {
  const result = await Dexie.Promise.resolve(adopt({
    projectId,
    scope,
    target: 'outlineNodes',
    recordId,
    mode: 'replace',
    data: { summary },
  }, transaction && { transaction, bindOutlineTransaction: true }))
  return {
    written: result.written.length > 0,
    reason: result.written.length === 0 ? (result.skipped[0]?.reason ?? getProjectCopy().text('/source_b23a1b5a9057fc604e3c9149')) : undefined,
  }
}

export async function adoptGeneratedOutlineItems(
  input: AdoptGeneratedOutlineItemsInput,
  transaction?: Transaction,
  onWritten?: (items: AdoptResult['written']) => void,
): Promise<AdoptGeneratedOutlineItemsResult> {
  let writtenCount = 0
  let firstId: number | null = null
  const skippedReasons = new Set<string>()

  for (let index = 0; index < input.items.length; index++) {
    const item = input.items[index]
    const result = await Dexie.Promise.resolve(adopt({
      projectId: input.projectId,
      scope: input.workspaceScope,
      worldGroupId: input.worldGroupId,
      target: 'outlineNodes',
      mode: 'add',
      data: {
        parentId: input.parentId,
        type: input.type,
        title: item.title,
        summary: item.summary,
        order: input.startingOrder + index,
      },
    }, transaction && { transaction, bindOutlineTransaction: true }))
    const id = result.written[0]?.id ?? null
    if (id != null) {
      onWritten?.(result.written)
      writtenCount++
      if (firstId == null) firstId = id
    } else {
      skippedReasons.add(result.skipped[0]?.reason ?? getProjectCopy().text('/source_a1a9da9ee6ed040160b2b2f4'))
    }
  }

  return { writtenCount, firstId, skippedReasons: [...skippedReasons] }
}
