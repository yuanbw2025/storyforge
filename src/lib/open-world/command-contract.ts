import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from '../product-production/hash'
import type { TextOpenWorldCommandEnvelopeV1, TextOpenWorldCommandEventPayloadV1 } from '../types'

type Row = Record<string, unknown>

const COMMAND_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const STABLE_KEY = /^[a-z][a-z0-9._:-]{0,199}$/
const SOURCES = ['system-action', 'fixed-choice', 'mapped-intent'] as const
const MAX_PAYLOAD_BYTES = 65_536

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_9898451d03119dc3f72cfac1", `[text-open-world-command] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function row(value: unknown, label: string | SfProjectCopyFragment): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Row
}
function exact(value: Row, keys: readonly string[], label: string | SfProjectCopyFragment) {
  const expected = [...keys].sort()
  const actual = Object.keys(value).sort()
  if (expected.length !== actual.length || expected.some((key, index) => key !== actual[index])) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_bed33038436238695fbf0a28",`${sfDetailP02} 字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP03,sfDetailP12,sfDetailP2)=>new SfProjectCopyText("/source_56a3be7ef1ca949a6dfd7cd8",`${sfDetailP03} 必须是${sfDetailP12}到${sfDetailP2}的整数`,{p0:sfDetailP03,p1:sfDetailP12,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(minimum),sfCopyParameter(maximum)))
  return Number(value)
}
function token(value: unknown, label: string | SfProjectCopyFragment, pattern: RegExp): string {
  if (typeof value !== 'string') fail(((sfDetailP04)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP04} 必须是字符串`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  const parsed = value.trim()
  if (!pattern.test(parsed)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return parsed
}

export function parseTextOpenWorldCommandLookupKeyV1(value: unknown): { sessionId: number; commandId: string } {
  const parsed = row(value, 'commandLookup')
  exact(parsed, ['sessionId', 'commandId'], 'commandLookup')
  return {
    sessionId: integer(parsed.sessionId, 'commandLookup.sessionId', 1, Number.MAX_SAFE_INTEGER),
    commandId: token(parsed.commandId, 'commandLookup.commandId', COMMAND_ID),
  }
}

export function parseTextOpenWorldCommandEnvelopeV1(value: unknown): TextOpenWorldCommandEnvelopeV1 {
  const parsed = row(value, 'command')
  exact(parsed, ['schema', 'version', 'commandId', 'sessionId', 'actorKey', 'actionKey', 'payload', 'baseSequence', 'baseStateHash', 'source', 'requestedAt'], 'command')
  if (parsed.schema !== 'storyforge.text-open-world.command' || parsed.version !== 1) fail(new SfProjectCopyText("/source_eb61b3c4acf06ca24ad7f4ed",'command schema/version无效'))
  const payload = row(parsed.payload, 'command.payload')
  const canonicalPayload = canonicalProductProductionJsonV2(payload)
  if (new TextEncoder().encode(canonicalPayload).byteLength > MAX_PAYLOAD_BYTES) fail(((sfDetailP06)=>new SfProjectCopyText("/source_e9cf2ba59290f0298003c447",`command.payload不能超过${sfDetailP06}字节`,{p0:sfDetailP06}))(sfCopyParameter(MAX_PAYLOAD_BYTES)))
  if (!SOURCES.includes(parsed.source as typeof SOURCES[number])) fail(new SfProjectCopyText("/source_b762cb6efe1395ada6ed3d13",'command.source无效'))
  if (!isSha256Hash(parsed.baseStateHash)) fail(new SfProjectCopyText("/source_852407b7d358ed048201b6ed",'command.baseStateHash不是SHA-256'))
  return {
    schema: 'storyforge.text-open-world.command',
    version: 1,
    commandId: token(parsed.commandId, 'command.commandId', COMMAND_ID),
    sessionId: integer(parsed.sessionId, 'command.sessionId', 1, Number.MAX_SAFE_INTEGER),
    actorKey: token(parsed.actorKey, 'command.actorKey', STABLE_KEY),
    actionKey: token(parsed.actionKey, 'command.actionKey', STABLE_KEY),
    payload: structuredClone(payload),
    baseSequence: integer(parsed.baseSequence, 'command.baseSequence', 0, Number.MAX_SAFE_INTEGER),
    baseStateHash: parsed.baseStateHash,
    source: parsed.source as TextOpenWorldCommandEnvelopeV1['source'],
    requestedAt: integer(parsed.requestedAt, 'command.requestedAt', 0, Number.MAX_SAFE_INTEGER),
  }
}

/** requestedAt is audit metadata, not gameplay identity, so a transport retry may refresh it. */
export async function fingerprintTextOpenWorldCommandV1(value: unknown): Promise<string> {
  const command = parseTextOpenWorldCommandEnvelopeV1(value)
  return hashProductProductionValueV2({
    schema: command.schema,
    version: command.version,
    commandId: command.commandId,
    // Command lookup and uniqueness are already scoped by the owning Session.
    // Keeping the local IndexedDB primary key out of the gameplay identity
    // makes an exported event stream portable after its envelope is remapped.
    actorKey: command.actorKey,
    actionKey: command.actionKey,
    payload: command.payload,
    baseSequence: command.baseSequence,
    baseStateHash: command.baseStateHash,
    source: command.source,
  })
}

export function parseTextOpenWorldCommandEventPayloadV1(value: unknown): TextOpenWorldCommandEventPayloadV1 {
  const parsed = row(value, 'commandEvent')
  exact(parsed, ['schema', 'version', 'envelope', 'requestFingerprint', 'resultingSequence', 'resultingStateHash'], 'commandEvent')
  if (parsed.schema !== 'storyforge.text-open-world.command-event' || parsed.version !== 1) fail(new SfProjectCopyText("/source_46af432a59eb313eeee7cd10",'commandEvent schema/version无效'))
  if (!isSha256Hash(parsed.requestFingerprint) || !isSha256Hash(parsed.resultingStateHash)) fail(new SfProjectCopyText("/source_ee9d599ae6d558af695014e5",'commandEvent hash无效'))
  return {
    schema: 'storyforge.text-open-world.command-event',
    version: 1,
    envelope: parseTextOpenWorldCommandEnvelopeV1(parsed.envelope),
    requestFingerprint: parsed.requestFingerprint,
    resultingSequence: integer(parsed.resultingSequence, 'commandEvent.resultingSequence', 1, Number.MAX_SAFE_INTEGER),
    resultingStateHash: parsed.resultingStateHash,
  }
}
