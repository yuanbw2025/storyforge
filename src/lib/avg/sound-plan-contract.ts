import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { avgEnum, avgKey, avgList, avgProtocolBody, avgRecord, avgText, avgUnique } from './protocol-validation'

// Independent local-processing contracts. The semantic V1 sound plan stays
// strict and cannot acquire processing, provider or author authority.
export { parseAvgAudioProcessingRecipeV1, parseAvgAudioProcessingReceiptV1, assertAvgAudioProcessingReceiptV1 } from './audio-processing-contract'
export type { AvgAudioProcessingRecipeV1, AvgAudioProcessingReceiptV1 } from './audio-processing-contract'

/** Semantic proposal only. A plan cannot grant a source licence, edit a Cue,
 * choose a provider, approve sound quality or adopt an audio asset. */
export interface AvgSoundPlanV1 {
  schema: 'storyforge.avg.sound-plan'
  version: 1
  direction: { goal: string; dialogueSpace: string; continuity: string }
  entries: Array<{ requirementKey: string; designIntent: string; prompt: string | null
    librarySourceKey: string | null; acceptanceNotes: string[] }>
}

export function parseAvgMusicPromptV1(value: unknown): string {
  const prompt = avgText(value, new SfForwardedCopy("/source_c768007e89e153f14aeba3b2",'music prompt'), 512)
  if ([...prompt].some(c => {
    const scalar = c.codePointAt(0)!
    return scalar < 32 && ![9, 10, 13].includes(scalar) || scalar >= 0xd800 && scalar <= 0xdfff
  })) throw new SfProjectCopyError("/source_aeb18f6ac527f5c4fb7fbc8b", '[avg-sound] 音乐说明不能包含控制字符或无效Unicode')
  return prompt
}

export function parseAvgSoundPlanV1(value: unknown): AvgSoundPlanV1 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'direction', 'entries'], new SfForwardedCopy("/source_36d99b4900766436e615cf54",'sound plan'))
  if (r.schema !== 'storyforge.avg.sound-plan' || r.version !== 1) throw new SfProjectCopyError("/source_4a447473c62b3a9d4796584c", '[avg-sound] 声音方案版本无效')
  const d = avgRecord(r.direction, ['goal', 'dialogueSpace', 'continuity'], new SfForwardedCopy("/source_83cf6d22517a945ba4d61519",'sound direction'))
  const entries = avgUnique(avgList(r.entries, new SfForwardedCopy2("/source_9e6b21147169f73fa8ba33a1",'sound entries'), value => {
    const e = avgRecord(value, ['requirementKey', 'designIntent', 'prompt', 'librarySourceKey', 'acceptanceNotes'], new SfForwardedCopy("/source_737098d600843b48aa6e0b57",'sound entry'))
    const prompt = e.prompt === null ? null : parseAvgMusicPromptV1(e.prompt)
    const librarySourceKey = e.librarySourceKey === null ? null : avgKey(e.librarySourceKey, new SfForwardedCopy("/source_52e8d43fee05b16ae526fb9a",'library source key'))
    if ((prompt === null) === (librarySourceKey === null)) {
      throw new SfProjectCopyError("/source_a2ce12f962b28e59dc5b6a48", '[avg-sound] 每项必须明确生成说明或音效库来源，不得夹带控制字符')
    }
    return { requirementKey: avgKey(e.requirementKey, new SfForwardedCopy("/source_85bf54d59dbb27f7def25d5f",'sound requirement')), designIntent: avgText(e.designIntent, new SfForwardedCopy("/source_4b952c821685f542d55b5643",'sound intent'), 2000),
      prompt, librarySourceKey, acceptanceNotes: avgList(e.acceptanceNotes, new SfForwardedCopy2("/source_7b4e8c6678df59d4634b21d3",'sound acceptance notes'), (v, label) => avgText(v, label, 1000), 16) }
  }, 8), e => e.requirementKey, new SfForwardedCopy("/source_9e6b21147169f73fa8ba33a1",'sound entries'))
  if (!entries.length) throw new SfProjectCopyError("/source_a436e479159f07d635aa0013", '[avg-sound] 声音方案不能为空')
  return { schema: r.schema, version: 1, direction: { goal: avgText(d.goal, new SfForwardedCopy("/source_25fb46f74b6540ea91fb2ad1",'sound goal'), 2000),
    dialogueSpace: avgText(d.dialogueSpace, new SfForwardedCopy("/source_d351435c97561de6407cc373",'dialogue space'), 2000), continuity: avgText(d.continuity, new SfForwardedCopy("/source_939109acc8524dc648c23417",'sound continuity'), 2000) }, entries }
}

export const AVG_SOUND_CHANNELS_V1 = ['bgm', 'ambience', 'sfx'] as const
export { parseAvgAudioProductionProcessingPlanV1, assertAvgAudioProcessingPlanTargetsV1,
  avgProcessedAudioArtifactKeyV1, avgAudioProcessingTaskKeyV1,
  type AvgAudioProductionProcessingPlanV1, type AvgAudioProcessingDomainV1 } from './audio-production-contract'
export type AvgSoundChannelV1 = typeof AVG_SOUND_CHANNELS_V1[number]
export function parseAvgSoundChannelV1(value: unknown): AvgSoundChannelV1 {
  return avgEnum(value, AVG_SOUND_CHANNELS_V1, new SfForwardedCopy("/source_ff2f49ece51151230a4c4d77",'sound channel'))
}
