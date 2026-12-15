import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {ChatFactEvidenceRecordV1, ChatNarrativeStateV1} from '../types/chat-narrative'

function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_b62f5683d7d0752fec10c798", `[chat-fact-evidence] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}

export function parseChatFactEvidenceVersionV1(value: unknown): 1 | undefined {
  if (value === undefined) return undefined
  if (value !== 1) fail(new SfProjectCopyText("/source_ac63542453fe4bd5c569d461",'事实来源提交版本无效'))
  return 1
}

/** Called only from the same deterministic reduction as the reviewed effects.
 * Old events never acquire provenance merely by being replayed in new code. */
export function recordChatFactEvidenceV1(story: ChatNarrativeStateV1, version: unknown, records: ChatFactEvidenceRecordV1[]): void {
  if (parseChatFactEvidenceVersionV1(version) === undefined || !records.length) return
  story.factEvidence ??= {version: 1, records: []}
  story.factEvidence.records.push(...structuredClone(records))
}

export function validateChatFactEvidenceV1(story: ChatNarrativeStateV1, participantKeys: readonly string[]): void {
  const evidence = story.factEvidence
  if (evidence === undefined) return
  const row = (value: unknown, keys: string): Record<string, unknown> => {
    if (!value || typeof value !== 'object' || Array.isArray(value)
      || Object.keys(value).sort().join(',') !== keys.split(',').sort().join(',')) fail(new SfProjectCopyText("/source_e0eb923bb33a29e89256b32a",'事实来源字段无效'))
    return value as Record<string, unknown>
  }
  const header = row(evidence, 'version,records'), facts = story.situation.facts
  if (header.version !== 1 || story.revision === 0 || !Array.isArray(header.records)
    || !header.records.length || header.records.length > facts.length) fail(new SfProjectCopyText("/source_0b4de1059e0b5e2eddcf6f5a",'事实来源版本或数量无效'))
  const factIndex = new Map(facts.map((fact, index) => [fact.factKey, index]))
  const seen = new Set<string>()
  for (const raw of header.records) {
    const record = row(raw, 'factKey,kind,evidenceFactKeys,actorKey,goalKey,source')
    const index = factIndex.get(String(record.factKey)) ?? -1, fact = facts[index]
    if (typeof record.factKey !== 'string' || !fact || seen.has(fact.factKey) || !['runtime-consequence', 'runtime-situation'].includes(fact.origin)
      || fact.sourceEventSequence === 0) fail(new SfProjectCopyText("/source_6cf2b3f227042f2d803caee2",'事实来源必须唯一绑定已提交运行事实'))
    seen.add(fact.factKey)
    if (typeof record.source !== 'string' || !['action', 'situation', 'inquiry'].includes(record.source)
      || (record.source === 'action') !== (fact.origin === 'runtime-consequence')) fail(new SfProjectCopyText("/source_7e9f41a7a7af21cc9881e635",'事实来源与提交路径不符'))
    if (!story.permissions.allowedNewFactKinds.includes(record.kind as ChatFactEvidenceRecordV1['kind'])
      || record.source === 'inquiry' && record.kind !== 'observation') fail(new SfProjectCopyText("/source_05256e011caf9096e3c9c7eb",'事实类型与冻结权限或询问路径不符'))
    if (record.actorKey !== null && (typeof record.actorKey !== 'string' || !participantKeys.includes(record.actorKey))
      || record.source !== 'situation' && record.actorKey === null) fail(new SfProjectCopyText("/source_549fae5dc333236328950e8c",'事实来源角色无效'))
    if (record.goalKey !== null && !story.situation.goals.some(g => g.goalKey === record.goalKey && g.actorKey === record.actorKey)) fail(new SfProjectCopyText("/source_e0009937aee9cdc988e31eaa",'事实来源目标无效'))
    if (!Array.isArray(record.evidenceFactKeys) || new Set(record.evidenceFactKeys).size !== record.evidenceFactKeys.length) fail(new SfProjectCopyText("/source_342a800baafc38d2226d8bae",'事实依据引用无效'))
    for (const key of record.evidenceFactKeys) {
      const prior = factIndex.get(key) ?? -1, dependency = facts[prior]
      // Original source order disambiguates dependencies in the same event.
      // Initial facts (sequence zero) are timeless even in rebased branches.
      if (prior < 0 || prior >= index || dependency.sourceEventSequence !== 0 && dependency.sourceEventSequence > fact.sourceEventSequence) fail(new SfProjectCopyText("/source_504b0d9f2cdd81ca19a2fa6f",'事实依据缺失、自引用、循环或尚未成立'))
      if (record.actorKey !== null && !dependency.audienceKeys.includes(String(record.actorKey))) fail(new SfProjectCopyText("/source_8587c045c9a3f8a3ddbb92ee",'事实依据不属于来源角色的知识'))
    }
  }
}
