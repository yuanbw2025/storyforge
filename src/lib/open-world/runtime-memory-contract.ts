import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  ProductRuntimeEvent,
  TextOpenWorldMemoryCommittedEventPayloadV1,
  TextOpenWorldLongTermMemoryKindV1,
} from '../types'
import { hashProductProductionValueV2 } from '../product-production/hash'

const STABLE_KEY = /^[a-z][a-z0-9._:-]{0,199}$/
const HASH = /^[a-f0-9]{64}$/

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_5a17194fb5147e226ff72c5e", `[text-open-world-runtime-memory-contract] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function row(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, fields: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...fields].sort()
  if (actual.length !== expected.length || actual.some((field, index) => field !== expected[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_fcacebed4f71cffba887f537",`${sfDetailP02}字段不在允许闭集:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_b4ca52f044d53279bba2a7f2",`${sfDetailP03}必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.normalize('NFC').trim()
  if (!normalized || normalized.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP04}无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}

function token(value: unknown, label: string | SfProjectCopyFragment): string {
  const normalized = text(value, label, 200)
  if (!STABLE_KEY.test(normalized)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_c7e46b9feed26cde4add80ba",`${sfDetailP05}不是稳定键`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return normalized
}

function nullableToken(value: unknown, label: string | SfProjectCopyFragment): string | null {
  return value == null ? null : token(value, label)
}

function hash(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !HASH.test(value)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_132f1d9253b44f4fd92cd897",`${sfDetailP06}不是SHA-256`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0): number {
  if (!Number.isSafeInteger(value) || Number(value) < minimum) fail(((sfDetailP07)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP07}无效`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return Number(value)
}

function uniqueTokens(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP08,sfDetailP12)=>new SfProjectCopyText("/source_0304db48f782d874b2187b53",`${sfDetailP08}必须是最多${sfDetailP12}项数组`,{p0:sfDetailP08,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  const result = value.map((item, index) => token(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(result).size !== result.length) fail(((sfDetailP09)=>new SfProjectCopyText("/source_7f039c11a031e6ab37de339b",`${sfDetailP09}不能重复`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return result
}

function uniqueHashes(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP010,sfDetailP13)=>new SfProjectCopyText("/source_0304db48f782d874b2187b53",`${sfDetailP010}必须是最多${sfDetailP13}项数组`,{p0:sfDetailP010,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  const result = value.map((item, index) => hash(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(result).size !== result.length) fail(((sfDetailP011)=>new SfProjectCopyText("/source_7f039c11a031e6ab37de339b",`${sfDetailP011}不能重复`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return result
}

function sequences(value: unknown, label: string | SfProjectCopyFragment): number[] {
  if (!Array.isArray(value) || value.length > 128) fail(((sfDetailP012)=>new SfProjectCopyText("/source_b319619dcd3e8255d01d6ea1",`${sfDetailP012}必须是最多128项数组`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  const result = value.map((item, index) => integer(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 1))
  if (new Set(result).size !== result.length
    || result.some((sequence, index) => index > 0 && result[index - 1]! >= sequence)) {
    fail(((sfDetailP013)=>new SfProjectCopyText("/source_13b508782c35060e041e5998",`${sfDetailP013}必须严格递增且不能重复`,{p0:sfDetailP013}))(sfCopyParameter(label)))
  }
  return result
}

export function parseTextOpenWorldMemoryCommittedEventPayloadV1(
  value: unknown,
): TextOpenWorldMemoryCommittedEventPayloadV1 {
  const parsed = row(value, 'memoryEvent')
  exact(parsed, [
    'schema', 'version', 'memoryKey', 'kind', 'subjectKey', 'sceneKey', 'actorKey', 'summary',
    'coveredEventSequences', 'coveredEventHashes', 'playerKnowledgeKeys', 'actorKnowledgeKeys',
    'sourceDialogueKnowledgeKeys', 'openThreadKeys', 'sourceDialogueHash', 'candidateHash',
    'contextManifestHash', 'adoptionHash', 'worldMinute',
  ], 'memoryEvent')
  if (parsed.schema !== 'storyforge.text-open-world.memory-committed-event' || parsed.version !== 1) {
    fail(new SfProjectCopyText("/source_1496a08bee3ac9faa913725e",'memoryEvent schema/version无效'))
  }
  const kind = String(parsed.kind) as TextOpenWorldLongTermMemoryKindV1
  if (!['dialogue-window', 'player-memory', 'actor-memory'].includes(kind)) fail(new SfProjectCopyText("/source_af78914b373d290f18a1b2b1",'kind无效'))
  const subjectKey = token(parsed.subjectKey, 'subjectKey')
  const sceneKey = nullableToken(parsed.sceneKey, 'sceneKey')
  const actorKey = nullableToken(parsed.actorKey, 'actorKey')
  if (kind === 'dialogue-window' && (!actorKey || !sceneKey || subjectKey !== actorKey)) {
    fail(new SfProjectCopyText("/source_da0c10a5b9cfa9441702ac88",'dialogue-window必须精确绑定场景和角色主体'))
  }
  if (kind === 'actor-memory' && (!actorKey || subjectKey !== actorKey)) fail(new SfProjectCopyText("/source_8bacf8cbadd6a16396f8a65c",'actor-memory主体无效'))
  if (kind === 'player-memory' && (actorKey != null || subjectKey !== 'player')) fail(new SfProjectCopyText("/source_e06ec861cf20cba49eb5ff0c",'player-memory主体无效'))
  const coveredEventSequences = sequences(parsed.coveredEventSequences, 'coveredEventSequences')
  const coveredEventHashes = uniqueHashes(parsed.coveredEventHashes, 'coveredEventHashes', 128)
  if (coveredEventSequences.length !== coveredEventHashes.length) fail(new SfProjectCopyText("/source_9a3fecedef9845697b947ef8",'事件序号与Hash数量不一致'))
  return {
    schema: 'storyforge.text-open-world.memory-committed-event',
    version: 1,
    memoryKey: token(parsed.memoryKey, 'memoryKey'),
    kind,
    subjectKey,
    sceneKey,
    actorKey,
    summary: text(parsed.summary, 'summary', 4_000),
    coveredEventSequences,
    coveredEventHashes,
    playerKnowledgeKeys: uniqueTokens(parsed.playerKnowledgeKeys, 'playerKnowledgeKeys', 64),
    actorKnowledgeKeys: uniqueTokens(parsed.actorKnowledgeKeys, 'actorKnowledgeKeys', 64),
    sourceDialogueKnowledgeKeys: uniqueTokens(parsed.sourceDialogueKnowledgeKeys, 'sourceDialogueKnowledgeKeys', 64),
    openThreadKeys: uniqueTokens(parsed.openThreadKeys, 'openThreadKeys', 32),
    sourceDialogueHash: hash(parsed.sourceDialogueHash, 'sourceDialogueHash'),
    candidateHash: hash(parsed.candidateHash, 'candidateHash'),
    contextManifestHash: hash(parsed.contextManifestHash, 'contextManifestHash'),
    adoptionHash: hash(parsed.adoptionHash, 'adoptionHash'),
    worldMinute: integer(parsed.worldMinute, 'worldMinute'),
  }
}

/** Portable evidence fingerprint; excludes local database ids and wall time. */
export async function createTextOpenWorldMemoryEvidenceEventHashV1(
  event: ProductRuntimeEvent,
): Promise<string> {
  return hashProductProductionValueV2({
    schema: 'storyforge.text-open-world.memory-evidence-event',
    version: 1,
    sequence: event.sequence,
    type: event.type,
    actorKey: event.actorKey ?? null,
    targetKey: event.targetKey ?? null,
    commandId: event.commandId ?? null,
    baseSequence: event.baseSequence ?? null,
    baseStateHash: event.baseStateHash ?? null,
    payloadJson: event.payloadJson,
  })
}

export async function createTextOpenWorldMemoryAdoptionHashV1(
  payload: Omit<TextOpenWorldMemoryCommittedEventPayloadV1, 'adoptionHash'>,
): Promise<string> {
  return hashProductProductionValueV2({
    schema: 'storyforge.text-open-world.memory-adoption',
    version: 1,
    memory: payload,
  })
}
