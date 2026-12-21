import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { atlasViewOwnerKey, readAtlasView, readAtlasViewMode, rememberAtlasViewMode, removeAtlasView, saveAtlasView, type AtlasViewMode } from '../authoring/atlas-view-cache'
import {
  AtlasPaintDraftConflict, clearAtlasPaintDrafts, clearTemporaryAtlasPaint, consumeAtlasPaintDraft, countAtlasPaintDrafts,
  describeTemporaryAtlasPaint, listAtlasPaintDrafts, prepareAtlasPaintDraft, publishAtlasPaintDraft, readAtlasPaintDraft,
  readTemporaryAtlasPaint, setTemporaryAtlasPaintMode, showTemporaryAtlasPaint, type AtlasPaintDraft, type AtlasPaintTarget,
} from '../authoring/atlas-paint-session'
import { atlasImageConfig, atlasImageConnectionProblem, readAtlasImageConnection, resolveAtlasImagePresetV1 } from '../world-map/atlas/image-connection'
import { createAtlasPaintPackageDownload, type AtlasPaintPackageV2 } from '../world-map/atlas/paint-package'
import { atlasPaintGeometryHash, generateAtlasPaintPreview, type AtlasPaintPreview, readAtlasPaintFileForStyleV1, renderAtlasPaintReferenceV1 } from '../world-map/atlas/paint-preview'
import { loadAtlasSymbols } from '../world-map/atlas/symbols'
import { indicateMapChanged } from '../world-map/update-events'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import type { McpResult } from './receipts'
import { readMcpAtlas } from './atlas'
import { hashMcpFile } from './attachments'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type AtlasTarget = AtlasPaintTarget
type PaintModeChange = McpToolArguments['storyforge_world_map_paint_mode_change']
type CandidateIdentity = Pick<McpToolArguments['storyforge_world_map_paint_adopt'], 'candidateId' | 'candidateHash'>
type PaintState = Awaited<ReturnType<typeof readAtlasPaintState>>

const MAX_CANDIDATES = 4
const CANDIDATE_AGE_MS = 10 * 60 * 1000

function getAtlasImagePreset() {
  const connection = readAtlasImageConnection()
  const current = useAIConfigStore.getState()
  const config = resolveAtlasImagePresetV1(connection, current.presets, current.config)
  return { connection, config, problem: atlasImageConnectionProblem(connection, config) }
}

async function readAtlasImageModel() {
  const { connection, config, problem } = getAtlasImagePreset()
  if (problem || !config) throw new McpActionError('not_available', problem || new ProjectCopyText('/source_1bb31f0ac14a8bee124924e8', 'Select the native atlas image connection.'))
  const native = atlasImageConfig(connection, config)
  let destination = native.provider as string
  try { destination = new URL(native.baseUrl).origin } catch { /* The native provider reports an invalid endpoint. */ }
  const hash = await hashCanonicalValue({ connection, provider: native.provider, baseUrl: native.baseUrl, apiKey: native.apiKey })
  return { native, connection, model: { category: 'geography.world-map-paint', provider: native.provider, model: connection.model,
    destination, hash } }
}

export async function captureMcpAtlasImageModel() {
  return (await readAtlasImageModel()).model
}

export function mcpPaintTarget(input: AtlasTarget): AtlasTarget {
  const { worldNodeId, expectedRevision, style, symbols, geometry } = input
  return { worldNodeId, expectedRevision, style, symbols, geometry }
}

async function readAtlasPaintState(owner: Owner, target: AtlasTarget) {
  const view = await readMcpAtlas(owner, target)
  const entry = await readAtlasView(view.ownerKey, target.style, target.symbols, { persistedOnly: true })
  const oldArt = entry?.art
  return { view, oldArt, oldArtHash: oldArt ? await hashCanonicalValue(oldArt) : null,
    committedOperationId: entry?.operationId, temporary: readTemporaryAtlasPaint(view.ownerKey, target),
    modePreference: readAtlasViewMode(view.ownerKey, target.style, target.symbols) }
}

function describePaintState(target: AtlasTarget, state: PaintState) {
  const { view, oldArt, oldArtHash } = state
  const artwork = oldArt ? (oldArt.geometryHash === view.terrainHash ? 'adopted' : 'stale') : 'unavailable'
  return {
    worldNodeId: target.worldNodeId, expectedRevision: target.expectedRevision, geometry: target.geometry ?? 'automatic',
    style: target.style, symbols: target.symbols, terrainHash: view.terrainHash, artHash: oldArtHash,
    artwork, source: oldArt?.source, temporaryArtwork: describeTemporaryAtlasPaint(state.temporary),
    path: view.path,
  }
}

async function describePaintMode(target: AtlasTarget, state: PaintState) {
  const { expectedRevision, style, symbols, geometry = 'automatic' } = target
  const modeRevision = await hashCanonicalValue({ owner: state.view.ownerKey, expectedRevision, style, symbols, geometry,
    artHash: state.oldArtHash, modePreference: state.modePreference,
    temporaryHash: state.temporary?.artHash, temporaryEnabled: state.temporary?.enabled })
  const cached = describePaintState(target, state)
  const displayed = state.temporary?.enabled ?? (cached.artwork === 'adopted' && state.modePreference !== 'procedural')
  const displayMode: AtlasViewMode = displayed ? 'artwork' : 'procedural'
  return { ...cached, displayMode, modeRevision }
}

export async function describeMcpPaintState(owner: Owner, target: AtlasTarget) {
  const current = await readAtlasPaintState(owner, target)
  const { connection, problem } = getAtlasImagePreset()
  return { ...await describePaintMode(target, current),
    imageConnection: { available: !problem, protocol: connection.protocol, model: connection.model, reason: problem || undefined } }
}

function paintModeConflict() {
  return new McpActionError('conflict', new ProjectCopyText('/source_7203c5a9cca4373bd0bf7473', 'The atlas artwork or display mode changed. Read the current view and request confirmation again.'))
}

export async function prepareMcpPaintMode(owner: Owner, input: PaintModeChange) {
  const current = await readAtlasPaintState(owner, input)
  const status = await describePaintMode(input, current)
  if (status.modeRevision !== input.expectedModeRevision) throw paintModeConflict()
  if (input.mode === 'artwork' && status.artwork !== 'adopted' && !current.temporary) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e4360b2a23f22b278d1f4cc2', 'The selected terrain has no current artwork.'))
  }
  return { current, status }
}

export async function applyMcpPaintMode(owner: Owner, auth: McpAuthorization, input: PaintModeChange) {
  const { current } = await prepareMcpPaintMode(owner, input)
  await assertWorkspaceCommitAuthority(auth)
  const key = current.view.ownerKey
  const { style, symbols, mode } = input
  if (readTemporaryAtlasPaint(key, input) !== current.temporary) throw paintModeConflict()
  if (current.temporary) {
    if (!setTemporaryAtlasPaintMode(current.temporary, mode === 'artwork')) throw paintModeConflict()
    return describePaintMode(input, { ...current, temporary: readTemporaryAtlasPaint(key, input) })
  }
  if (readAtlasViewMode(key, style, symbols) !== current.modePreference) throw paintModeConflict()
  assertMcpAuthorization(auth)
  if (!rememberAtlasViewMode(key, style, symbols, mode === 'artwork')) {
    throw new McpActionError('not_available', new ProjectCopyText('/source_8aa9485d743728703fb80e12', 'StoryForge could not save the native atlas display preference in this browser.'))
  }
  const modePreference = readAtlasViewMode(key, style, symbols)
  if (modePreference !== mode) throw paintModeConflict()
  return describePaintMode(input, { ...current, modePreference })
}

export async function checkMcpPaintBasis(owner: Owner, target: AtlasTarget, expectedArtHash: string | null) {
  const current = await readAtlasPaintState(owner, target)
  if (current.oldArtHash !== expectedArtHash) throw new McpActionError('conflict', new ProjectCopyText('/source_1cc6ed3fc4acd4e07952cabd', 'The cached artwork changed. Review the atlas again.'))
  return current
}

export async function prepareMcpAtlasPaintFile(owner: Owner, target: AtlasTarget, file: File, signal: AbortSignal) {
  const { view, oldArtHash } = await readAtlasPaintState(owner, target)
  const art = await readAtlasPaintFileForStyleV1(file, view.geometry, view.seed, {
    terrainHash: view.terrainHash, style: target.style, symbols: target.symbols,
  })
  return { kind: 'atlas-paint' as const, art, oldArtHash, digest: await hashMcpFile(file, signal),
    fileName: file.name, byteSize: file.size, preview: {
      terrainHash: view.terrainHash, style: target.style, symbols: target.symbols, packageVersion: art.version,
    } }
}

export type PreparedMcpAtlasPaint = Awaited<ReturnType<typeof prepareMcpAtlasPaintFile>>

type PaintModel = Awaited<ReturnType<typeof captureMcpAtlasImageModel>>
export function describeMcpPaintCandidate(candidate: AtlasPaintDraft) {
  const { candidateId, candidateHash, expiresAt, art, target, sourceSha256, staleAtReceipt } = candidate
  return { candidateId, candidateHash, expiresAt, worldNodeId: target.worldNodeId, expectedRevision: target.expectedRevision,
    style: target.style, symbols: target.symbols, geometry: target.geometry ?? 'automatic', packageVersion: art.version,
    sourceSha256, staleAtReceipt, origin: candidate.session.channel, source: art.version === 2 ? art.source : undefined }
}

export class McpAtlasPaintCandidates {
  private readonly session = { channel: 'mcp' } as const

  clear() { clearAtlasPaintDrafts(this.session) }

  private assertRoom() {
    if (countAtlasPaintDrafts(this.session) >= MAX_CANDIDATES) throw new McpActionError('conflict', new ProjectCopyText('/source_ec27902d8a88e3d9bf7625fd', 'Review the outstanding atlas candidates before adding another.'))
  }

  private canRead(candidate: AtlasPaintDraft) {
    return candidate.session === this.session || candidate.session.channel === 'author'
  }

  list(owner: Owner, target: AtlasTarget) {
    return listAtlasPaintDrafts(atlasViewOwnerKey(owner.project.workspaceUid, target.worldNodeId), target)
      .filter(candidate => this.canRead(candidate)).map(describeMcpPaintCandidate)
  }

  private async stage(auth: McpAuthorization, owner: Owner, target: AtlasTarget, candidateId: string,
    art: AtlasPaintPreview, oldArtHash: string | null, options: { sourceSha256?: string; preserveReturnedImage?: boolean; signal?: AbortSignal }) {
    const { sourceSha256, preserveReturnedImage } = options
    let staleAtReceipt: boolean | undefined
    try {
      await checkMcpPaintBasis(owner, target, oldArtHash)
    } catch (error) {
      if (!preserveReturnedImage || !(error instanceof McpActionError) || error.state !== 'conflict') throw error
      staleAtReceipt = true
    }
    const ownerKey = atlasViewOwnerKey(owner.project.workspaceUid, target.worldNodeId)
    const candidate = await prepareAtlasPaintDraft({ candidateId, ownerKey, session: this.session,
      expiresAt: Date.now() + CANDIDATE_AGE_MS, target, art, oldArtHash, sourceSha256, staleAtReceipt })
    await readAuthorizedWorkspace(auth)
    options.signal?.throwIfAborted()
    this.assertRoom()
    publishAtlasPaintDraft(candidate)
    return describeMcpPaintCandidate(candidate)
  }

  async import(auth: McpAuthorization, owner: Owner, target: AtlasTarget, candidateId: string, file: PreparedMcpAtlasPaint) {
    return this.stage(auth, owner, target, candidateId, file.art, file.oldArtHash, { sourceSha256: file.digest })
  }

  async generate(auth: McpAuthorization, owner: Owner, target: AtlasTarget, candidateId: string,
    oldArtHash: string | null, model: PaintModel | undefined, stopSignal: AbortSignal): Promise<McpResult> {
    const signal = AbortSignal.any([stopSignal, auth.signal, AbortSignal.timeout(90_000)])
    let requestStarted = false
    try {
      signal.throwIfAborted()
      this.assertRoom()
      const { view } = await checkMcpPaintBasis(owner, target, oldArtHash)
      const assertBeforeDispatch = async () => {
        assertMcpAuthorization(auth)
        if (!model || model.hash !== (await captureMcpAtlasImageModel()).hash) {
          throw new McpActionError('conflict', new ProjectCopyText('/source_7fc0efa62d8e70de61428363', 'The selected atlas image connection changed. Request approval again.'))
        }
        await checkMcpPaintBasis(await readAuthorizedWorkspace(auth), target, oldArtHash)
      }
      await assertBeforeDispatch()
      const captured = await readAtlasImageModel()
      if (!model || captured.model.hash !== model.hash) throw new McpActionError('conflict', new ProjectCopyText('/source_352ddd2b7aeea436e3575a17', 'The selected atlas image connection changed.'))
      const { connection, native } = captured
      const sheet = target.style === 'sketch' ? undefined : await loadAtlasSymbols(target.symbols).catch(() => undefined)
      signal.throwIfAborted()
      const frame = await renderAtlasPaintReferenceV1({ geometry: view.geometry, seed: view.seed, style: target.style, sheet })
      const art = await generateAtlasPaintPreview({ geometry: view.geometry, seed: view.seed,
        ...frame, style: target.style, symbols: target.symbols, aiConfig: native,
        protocol: connection.protocol, imageModel: connection.model, signal, assertBeforeDispatch,
        onRequestStart: () => { requestStarted = true },
      })
      const result = await this.stage(auth, owner, target, candidateId, art, oldArtHash, { preserveReturnedImage: true, signal })
      return { state: 'candidate_ready', result }
    } catch (error) {
      if (!signal.aborted) throw error
      return requestStarted
        ? { state: 'needs_verification',
          message: 'Stopped waiting for the atlas image. The request may have reached the provider. Check the result before retrying.',
          result: { stoppedWaiting: true, providerRequestStarted: true } }
        : { state: 'cancelled', message: 'Stopped the atlas image request before contacting the provider.',
          result: { stoppedWaiting: true, providerRequestStarted: false } }
    }
  }

  get(owner: Owner, input: CandidateIdentity) {
    const draft = readAtlasPaintDraft(input.candidateId)
    if (!draft || !this.canRead(draft) || draft.candidateHash !== input.candidateHash
      || draft.ownerKey !== atlasViewOwnerKey(owner.project.workspaceUid, draft.target.worldNodeId)) throw mcpUnavailable()
    return draft
  }

  has(candidateId: string) {
    return readAtlasPaintDraft(candidateId)?.session === this.session
  }

  private async consume<T>(draft: AtlasPaintDraft, commit: () => Promise<T>) {
    try { return await consumeAtlasPaintDraft(draft, commit) }
    catch (error) {
      if (error instanceof AtlasPaintDraftConflict) throw new McpActionError('conflict', error.message)
      throw error
    }
  }

  async reject(owner: Owner, input: CandidateIdentity, record: (result: ReturnType<typeof describeMcpPaintCandidate>) => Promise<void>) {
    const candidate = this.get(owner, input)
    await this.consume(candidate, () => record(describeMcpPaintCandidate(candidate)))
  }

  async adopt(auth: McpAuthorization, owner: Owner, input: CandidateIdentity, operationId: string) {
    const candidate = this.get(owner, input)
    const { art, target, oldArtHash } = candidate
    if (candidate.staleAtReceipt) throw new McpActionError('conflict', new ProjectCopyText('/source_d3d2da9271bbd84b1bb508a1', 'The original map changed while the image provider was generating.'))
    return this.consume(candidate, async () => {
      const current = await checkMcpPaintBasis(owner, target, oldArtHash)
      if (art.version === 1) {
        const fingerprint = await atlasPaintGeometryHash(current.view.geometry, current.view.seed)
        if (art.geometryHash !== fingerprint) throw new McpActionError('conflict', new ProjectCopyText('/source_15f7ed6cc5d085ef37b0c846', 'The original atlas terrain changed.'))
        await showTemporaryAtlasPaint(candidate, art, async () => {
          await checkMcpPaintBasis(await readAuthorizedWorkspace(auth), target, oldArtHash)
          assertMcpAuthorization(auth)
        }, operationId)
      } else {
        if (art.geometryHash !== current.view.terrainHash) throw new McpActionError('conflict', new ProjectCopyText('/source_21969405904e71c5db9703f5', 'The atlas terrain changed.'))
        await readAuthorizedWorkspace(auth)
        await saveAtlasView(current.view.ownerKey, art, {
          operationId, assertCurrent: live => assertCurrentPaint(auth, current.oldArt, live),
        })
        clearTemporaryAtlasPaint(current.temporary)
        rememberAtlasViewMode(current.view.ownerKey, target.style, target.symbols, true)
        indicateMapChanged(owner.scope.projectId)
      }
      const actual = await readMcpAdoptedPaint(owner, target, operationId)
      if (!actual) throw new ProjectCopyError('/source_ddec24eb8a5fc7ee86c86e38', 'The native atlas view could not be verified.')
      return actual
    })
  }
}

function assertCurrentPaint(auth: McpAuthorization, expected: AtlasPaintPackageV2 | undefined, live: AtlasPaintPackageV2 | undefined) {
  assertMcpAuthorization(auth)
  if (canonicalStringify(live) !== canonicalStringify(expected)) throw new McpActionError('conflict', new ProjectCopyText('/source_d6ab6af75c28c8d1740564a9', 'The cached artwork changed during confirmation.'))
}

export async function readMcpAdoptedPaint(owner: Owner, target: AtlasTarget, operationId: string) {
  const current = await readAtlasPaintState(owner, target)
  if (current.temporary?.operationId === operationId) return describePaintMode(target, current)
  if (current.committedOperationId !== operationId || current.oldArt?.geometryHash !== current.view.terrainHash) return undefined
  return describePaintState(target, current)
}

export async function removeMcpAtlasPaint(owner: Owner, auth: McpAuthorization, target: AtlasTarget & { artHash: string }) {
  const current = await readAtlasPaintState(owner, target)
  if (current.temporary?.artHash === target.artHash) {
    await readAuthorizedWorkspace(auth)
    if (!clearTemporaryAtlasPaint(current.temporary)) throw paintModeConflict()
    return describePaintMode(target, { ...current, temporary: undefined })
  }
  if (current.oldArtHash !== target.artHash) throw paintModeConflict()
  await readAuthorizedWorkspace(auth)
  await removeAtlasView(current.view.ownerKey, target.style, target.symbols, {
    assertCurrent: live => assertCurrentPaint(auth, current.oldArt, live),
  })
  rememberAtlasViewMode(current.view.ownerKey, target.style, target.symbols, false)
  indicateMapChanged(owner.scope.projectId)
  const actual = await readAtlasPaintState(owner, target)
  if (actual.oldArt) throw new ProjectCopyError('/source_5586725df73e421f70594b57', 'The removal of the native atlas view could not be verified.')
  return describePaintState(target, actual)
}

export const exportMcpAtlasPaintCandidate = (candidate: AtlasPaintDraft) => createAtlasPaintPackageDownload(candidate.art)
