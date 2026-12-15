import { hashCanonicalValue } from '../../agent/run/hash'
import { mcpUnavailable, readAuthorizedWorkspace } from '../authorization'
import { workspaceReceiptOutsideScope } from '../workspace-receipt-scope'
import {
  mcpPendingSchemaIssue, mcpReceiptResult, supportsMcpReceipt, updateMcpReceipt, type McpReceipt,
  type McpResult,
} from '../receipts'
import { issue } from './commands'
import type { McpSession } from './session'
import { recoverWorkEditsReceipt } from './recovery/work-edits'
import { recoverAuthoringReceipt } from './recovery/authoring'
import { recoverWorldReceipt } from './recovery/world'
import { recoverContinuityReceipt } from './recovery/continuity'
import { recoverMapReceipt } from './recovery/map'
import { recoverAdaptationReceipt } from './recovery/adaptation'
import { recoverProductionReceipt } from './recovery/production'
import { recoverGamesReceipt } from './recovery/games'
import { recoverChatReceipt } from './recovery/chat'
import { recoverTabletopReceipt } from './recovery/tabletop'
import { recoverProjectImportReceipt } from './recovery/project-import'
import { recoverMapRunReceipt } from './recovery/map-run'

export async function inspectReceipt(app: McpSession, row: McpReceipt): Promise<McpResult> {
  const result = mcpReceiptResult(row)
  if (!supportsMcpReceipt(row)) return result
  if (workspaceReceiptOutsideScope(row)) return { ...issue(mcpUnavailable()), operationId: row.id }
  if (row.state === 'awaiting_author' && row.actionSchemaHash) {
    const definition = app.receiptActionDefinition(row.name)
    const issue = mcpPendingSchemaIssue(row, definition && await hashCanonicalValue(definition.inputSchema))
    if (issue) return issue
  }
  if (row.nativeFolderPermission && (row.state === 'running' || row.state === 'needs_verification')) {
    if (app.executing.has(row.id)) return result
    const { readMcpFolderPermissionResult } = await import('../folder-snapshot')
    const actual = await readMcpFolderPermissionResult(await readAuthorizedWorkspace(app.auth), app.auth, row.nativeFolderPermission)
    if (actual?.granted) {
      const observed = { state: 'completed' as const, result: actual, message: undefined }
      await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state, patch: observed })
      return { ...observed, operationId: row.id }
    }
    return { state: 'needs_verification', operationId: row.id, result: actual,
      message: 'Check the browser permission for the original bound directory before continuing.' }
  }
  const voice = app.voiceActivities.get(row.id)
  if (row.state === 'running' && voice) {
    return { ...result, result: voice.read() }
  }
  const performance = app.performanceLab?.activity
  if (row.name === 'storyforge_product_production_performance_start' && row.state === 'running' && performance?.operationId === row.id) {
    return { ...result, result: performance }
  }
  const mediaScan = app.productMediaScans.get(row.id)
  if (row.state === 'running' && mediaScan) return { ...result, result: { progress: mediaScan.progress } }
  const workEdits = await recoverWorkEditsReceipt(app, row, result)
  if (workEdits) return workEdits
  const authoring = await recoverAuthoringReceipt(app, row, result)
  if (authoring) return authoring
  const world = await recoverWorldReceipt(app, row, result)
  if (world) return world
  const continuity = await recoverContinuityReceipt(app, row, result)
  if (continuity) return continuity
  const verifyTemporaryPaint = row.nativeAtlasPaintTemporary && row.state === 'committed'
  if ((!verifyTemporaryPaint && !['running', 'needs_verification'].includes(row.state)) || app.executing.has(row.id)) return result
  const map = await recoverMapReceipt(app, row, result, Boolean(verifyTemporaryPaint))
  if (map) return map
  const adaptation = await recoverAdaptationReceipt(app, row, result)
  if (adaptation) return adaptation
  const production = await recoverProductionReceipt(app, row, result)
  if (production) return production
  const games = await recoverGamesReceipt(app, row)
  if (games) return games
  const chat = await recoverChatReceipt(app, row)
  if (chat) return chat
  const tabletop = await recoverTabletopReceipt(app, row)
  if (tabletop) return tabletop
  const projectImport = await recoverProjectImportReceipt(app, row, result)
  if (projectImport) return projectImport
  const mapRun = await recoverMapRunReceipt(app, row)
  if (mapRun) return mapRun
  return { state: 'needs_verification', operationId: row.id, message: 'Check the native StoryForge result before attempting this action again.' }
}
