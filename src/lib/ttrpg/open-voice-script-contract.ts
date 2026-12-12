import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Exact accepted prose and listener snapshot. Parsing grants no read, model,
 * import, adoption or playback authority; the runtime owner must prove it. */
import { parseTtrpgOpenSourceRefV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenNarrationBindingV1, type TtrpgOpenNarrationBindingV1 } from './open-kp-binding'
import { TTRPG_OPEN_KP_MAX_BODY_CHARACTERS_V1, TTRPG_OPEN_KP_MAX_PARAGRAPHS_V1 } from './open-kp-narration'
import { parseTtrpgOpenAudioScopeV1, type TtrpgOpenAudioScopeV1 } from './open-audio-scope'
import * as p from './open-contract-parse'

export interface TtrpgOpenVoiceScriptV1 {
  schema: 'storyforge.ttrpg-open-voice-script'; version: 1
  sessionKey: string; runtimeSourceHash: string
  narrationSourceRef: TtrpgOpenSourceRefV1; narrationBinding: TtrpgOpenNarrationBindingV1
  scope: TtrpgOpenAudioScopeV1
  /** Exact accepted paragraphs joined with two LF bytes; never trim or NFC again. */
  text: string
}
export function parseTtrpgOpenVoiceScriptV1(value: unknown): TtrpgOpenVoiceScriptV1 {
  const row = p.record(value, ['schema', 'version', 'sessionKey', 'runtimeSourceHash', 'narrationSourceRef', 'narrationBinding', 'scope', 'text'], new SfForwardedCopy2("/source_b6d6c5f37317efb161b96827",'voice script'))
  const maximum = TTRPG_OPEN_KP_MAX_BODY_CHARACTERS_V1 + 2 * (TTRPG_OPEN_KP_MAX_PARAGRAPHS_V1 - 1)
  if (typeof row.text !== 'string' || !row.text.trim() || row.text.length > maximum) p.fail(new SfForwardedCopy("/source_b24698b0fa749b434bec7382",'配音原叙述为空或超出原完整叙述范围'))
  const scope = parseTtrpgOpenAudioScopeV1(row.scope)
  if (scope.audience === 'public') p.fail(new SfForwardedCopy("/source_4a5ff3e593e4dd9e06159eb8",'配音不能扩大原全队叙述的准确接收者'))
  const sessionKey = p.key(row.sessionKey, new SfForwardedCopy3("/source_01064e13671ea8f5d2d48ead",'voice session'))
  if (scope.authorizationRef.sessionKey !== sessionKey) p.fail(new SfForwardedCopy("/source_8271253a036c066be8ab20a8",'配音来源与当前授权不属于同一团局'))
  return { schema: p.literal(row.schema, 'storyforge.ttrpg-open-voice-script', new SfForwardedCopy2("/source_e2c0b694a0dbd7bc5fe2d40d",'voice script schema')),
    version: p.literal(row.version, 1, new SfForwardedCopy2("/source_f50336b16ebf92033da3ceb7",'voice script version')), sessionKey,
    runtimeSourceHash: p.hash(row.runtimeSourceHash, new SfForwardedCopy2("/source_b94d09a95a9dc48ec5929a61",'voice runtime source')),
    narrationSourceRef: parseTtrpgOpenSourceRefV1(row.narrationSourceRef), narrationBinding: parseTtrpgOpenNarrationBindingV1(row.narrationBinding), scope, text: row.text }
}
