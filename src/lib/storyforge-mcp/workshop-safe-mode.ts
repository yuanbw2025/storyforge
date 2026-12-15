import { reloadWorkshopWithSafeMode, workshopSafeModePath, workshopSafeModeState } from '../extensions/workshop-preferences'
import type { McpReceipt, McpResult } from './receipts'

const proofKey = 'storyforge.mcp.workshop-safe-mode'

type ModeProof = {
  operationId: string
  expiresAt: number
  documentStartedAt: number
  previousSafeMode: boolean
  enabled: boolean
  reloadPath: string | null
  observed?: { safeMode: boolean; confirmed: boolean; observedAt: number }
}

function readProofs(): ModeProof[] {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(proofKey) ?? '[]')
    return Array.isArray(stored) ? stored.filter(proof => typeof proof?.operationId === 'string' && proof.expiresAt > Date.now()) : []
  } catch { return [] }
}

export function applyMcpWorkshopSafeMode(enabled: boolean, operation: Pick<McpReceipt, 'id' | 'expiresAt'>): McpResult {
  const mode = workshopSafeModeState()
  const reloadPath = mode.forcedByUrl || mode.tabPreference !== enabled ? workshopSafeModePath() : null
  const proof: ModeProof = { operationId: operation.id, expiresAt: operation.expiresAt, documentStartedAt: performance.timeOrigin,
    previousSafeMode: mode.safeMode, enabled, reloadPath,
    ...(reloadPath ? {} : { observed: { safeMode: mode.safeMode, confirmed: true, observedAt: Date.now() } }) }
  sessionStorage.setItem(proofKey, JSON.stringify([...readProofs(), proof]))
  if (!reloadPath) return workshopSafeModeReceipt(proof)
  reloadWorkshopWithSafeMode(enabled, reloadPath)
  return { state: 'running', message: 'StoryForge is reloading this window. Authorize the same tab and read this operation.' }
}

export function captureMcpWorkshopSafeModeStartup(): void {
  const proofs = readProofs()
  if (!proofs.some(proof => !proof.observed && proof.documentStartedAt !== performance.timeOrigin)) return
  const { safeMode, tabPreference, forcedByUrl } = workshopSafeModeState()
  const observedAt = Date.now()
  const path = location.pathname + location.search
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  for (const proof of proofs) {
    if (proof.observed || proof.documentStartedAt === performance.timeOrigin) continue
    proof.observed = { safeMode, observedAt, confirmed: path === base + proof.reloadPath
      && !forcedByUrl && tabPreference === proof.enabled && safeMode === proof.enabled }
  }
  try { sessionStorage.setItem(proofKey, JSON.stringify(proofs)) }
  catch { /* The requested mode stays unverified if the tab cannot save its observation. */ }
}

function workshopSafeModeReceipt(proof: ModeProof): McpResult {
  if (!proof.observed) {
    return proof.documentStartedAt === performance.timeOrigin
      ? { state: 'running', message: 'Authorize the reloaded StoryForge tab to verify this operation.' }
      : { state: 'needs_verification', message: 'StoryForge could not record the Workshop mode after reload.' }
  }
  if (!proof.observed.confirmed) {
    return { state: 'needs_verification', message: 'The reloaded tab did not verify the requested Workshop mode.' }
  }
  return { state: 'completed', result: { safeMode: proof.observed.safeMode, previousSafeMode: proof.previousSafeMode,
    changed: proof.previousSafeMode !== proof.observed.safeMode, reloaded: proof.reloadPath !== null,
    path: proof.reloadPath, observedAt: proof.observed.observedAt } }
}

export function readMcpWorkshopSafeModeReceipt(operationId: string): McpResult | undefined {
  const proof = readProofs().find(entry => entry.operationId === operationId)
  return proof && workshopSafeModeReceipt(proof)
}
