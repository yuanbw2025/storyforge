import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/** Validate memory projections against replayed real E15 receipts, including preserved ancestors. */
import type { ProductRuntimeEvent } from '../types'
import { parseTtrpgNarrativeMemoryV1 } from './narrative-memory'
import type { TtrpgOpenMemoryReceipt } from './open-memory-receipt'
import { parseProductRuntimeState, replayProductRuntimeEvents } from '../product/runtime-core'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { verifyTtrpgOpenMemoryReceiptsV1 } from './open-memory-proof'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'

export async function assertTtrpgNarrativeMemoryBackupV1(backup: Record<string, unknown>): Promise<void> {
  const rows = backup.ttrpgNarrativeMemories, sessions = backup.productRuntimeSessions, events = backup.productRuntimeEvents
  if (!Array.isArray(rows) || !Array.isArray(sessions) || !Array.isArray(events)) throw new SfProjectCopyError("/source_66b040589dd37d2208f79b57", '[ttrpg-memory-backup] 缺少实例、事件或记忆表')
  const byId = new Map(sessions.map(row => [row._exportId, row]))
  const receipts = new Map<number, readonly TtrpgOpenMemoryReceipt[]>()
  const eventsBySession = new Map<number, typeof events>()
  for (const event of events) { const bucket = eventsBySession.get(event._productRuntimeSessionExportId) ?? []; bucket.push(event); eventsBySession.set(event._productRuntimeSessionExportId, bucket) }
  const ownersWithRows = new Set(rows.map(row => row._productRuntimeSessionExportId))
  for (const session of sessions) {
    if (session.kind !== 'ttrpg') continue
    const ownEvents = eventsBySession.get(session._exportId) ?? []
    const initial = JSON.parse(session.initialStateJson)
    if (!ownersWithRows.has(session._exportId)
      && !initial.ttrpg?.openRun?.memoryReceipts?.length && !ownEvents.some(e => e.type === 'ttrpg.memory.recorded')) continue
    const replayEvents: ProductRuntimeEvent[] = ownEvents.map(event => {
      const payload = JSON.parse(event._portablePayloadJson ?? event.payloadJson)
      if (payload?.envelope && typeof payload.envelope === 'object' && payload.envelope.sessionId === session._exportId) payload.envelope.sessionId = session._exportId + 1
      return { ...event, projectId: 0, sessionId: session._exportId + 1, worldGroupId: session._worldGroupExportId ?? null,
        payloadJson: JSON.stringify(payload) } as ProductRuntimeEvent
    })
    const state = replayProductRuntimeEvents(parseProductRuntimeState(initial), replayEvents)
    const runtime = parseTtrpgRuntimeStateV2(state.ttrpg)
    if (!runtime) throw new SfProjectCopyError("/source_b394581dda0e05c01a140ad7", '[ttrpg-memory-backup] 记忆不属于 open 实例')
    await verifyTtrpgOpenMemoryReceiptsV1({ runtime, runtimeSourceHash: session.runtimeSourceHash, events: replayEvents })
    receipts.set(session._exportId, runtime.openRun?.memoryReceipts ?? [])
  }
  const allowed = new Set(['_exportId', '_worldGroupExportId', '_worldExportId', '_workExportId',
    '_productRuntimeSessionExportId', '_sourceSessionExportId', 'revisionKey', 'observerKey', 'reliability', 'audience',
    'knownBy', 'summary', 'fromEventSequence', 'toEventSequence', 'derivedFromHash', 'stale', 'updatedAt'])
  const identities = new Set<string>(), exportIds = new Set<number>()
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Object.keys(row).some(key => !allowed.has(key))) throw new SfProjectCopyError("/source_9251d26b959b07b8da3cec34", '[ttrpg-memory-backup] 记忆字段不是准确便携合同')
    const owner = byId.get(row._productRuntimeSessionExportId)
    if (!Number.isSafeInteger(row._exportId) || row._exportId < 0 || exportIds.has(row._exportId) || !owner || owner.kind !== 'ttrpg'
      || owner._worldExportId !== row._worldExportId || owner._workExportId !== row._workExportId
      || (owner._worldGroupExportId ?? null) !== (row._worldGroupExportId ?? null)) throw new SfProjectCopyError("/source_5fe5ec3f72936d8084f18196", '[ttrpg-memory-backup] 记忆 owner、作用域或身份不一致')
    exportIds.add(row._exportId)
    const { _exportId, _worldGroupExportId, _worldExportId, _workExportId, _productRuntimeSessionExportId, _sourceSessionExportId, ...fields } = row
    parseTtrpgNarrativeMemoryV1({ ...fields, projectId: 1, worldGroupId: _worldGroupExportId == null ? null : _worldGroupExportId + 1,
      worldId: _worldExportId + 1, workId: _workExportId + 1, sessionId: _productRuntimeSessionExportId + 1,
      sourceSessionId: _sourceSessionExportId == null ? null : _sourceSessionExportId + 1 })
    const receipt = receipts.get(row._productRuntimeSessionExportId)?.find(r => r.draft.revisionKey === row.revisionKey)
    if (!receipt || stable(fields) !== stable({ ...receipt.draft, derivedFromHash: receipt.derivedFromHash, stale: false, updatedAt: receipt.recordedAt })) throw new SfProjectCopyError("/source_1f0ea4a9effcc297b2af3b3b", '[ttrpg-memory-backup] 记忆行不匹配实际确认回执')
    if (_sourceSessionExportId != null) {
      const source = byId.get(_sourceSessionExportId)
      if (!source || source.kind !== 'ttrpg' || source._worldExportId !== owner._worldExportId || source._workExportId !== owner._workExportId
        || source.runtimeSourceHash !== receipt.runtimeSourceHash || JSON.parse(source.initialStateJson).ttrpg?.sessionKey !== receipt.sourceRef.sessionKey) throw new SfProjectCopyError("/source_84458765334d7708d6d8a413", '[ttrpg-memory-backup] 本地来源定位与稳定原实例不一致')
    }
    const identity = `${row._productRuntimeSessionExportId}:${row.revisionKey}`
    if (identities.has(identity)) throw new SfProjectCopyError("/source_a757eb7e5f5316e5720746e9", '[ttrpg-memory-backup] 记忆版本重复')
    identities.add(identity)
  }
  for (const [session, values] of receipts) for (const receipt of values ?? []) {
    if (!identities.has(`${session}:${receipt.draft.revisionKey}`)) throw new SfProjectCopyError("/source_67ecef8c466ad704ba75e6a5", '[ttrpg-memory-backup] 已确认记忆缺少完整表投影')
  }
}
