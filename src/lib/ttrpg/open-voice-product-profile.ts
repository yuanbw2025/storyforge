import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Closed product profiles. A browser preference is only a proposal when an
 * explicit new execution is prepared, never authority to rewrite an old Run. */
import melo from '../../../scripts/ttrpg-local-tts/product-profile.json'
import male from '../../../scripts/ttrpg-local-tts/product-qwen-uncle_fu-v1.json'
import female from '../../../scripts/ttrpg-local-tts/product-qwen-serena-v1.json'
import { canonicalStringify } from '../agent/run/hash'
import type { TtrpgNarratorVoiceV1 } from './narration-listening-preferences'
import * as p from './open-contract-parse'

export type TtrpgOpenVoiceProductProfileV1 = typeof melo | typeof male | typeof female
export function ttrpgOpenOriginalVoiceLabelV1(profileId: unknown): string {
  if (profileId === male.profileId) return getProjectCopy().text('/source_05fd14a1a45d31e92023d951')
  if (profileId === female.profileId) return getProjectCopy().text('/source_10d397893064a28d709b43ce')
  if (profileId === melo.profileId) return getProjectCopy().text('/source_602ca4b59f60605b23476bfb')
  return getProjectCopy().text('/source_fa4cf5ec0ed7e3c8416d357e')
}
export function currentTtrpgOpenVoiceProductProfileV1(voice?: TtrpgNarratorVoiceV1): TtrpgOpenVoiceProductProfileV1 {
  if (voice === undefined || voice === 'melo.zh') return structuredClone(melo)
  if (voice === 'qwen.uncle_fu') return structuredClone(male)
  if (voice === 'qwen.serena') return structuredClone(female)
  return p.fail(new SfForwardedCopy("/source_b084fa0817a8e3511c682a19",'未知旁白声线，不能选择任意模型或人声'))
}
export function parseTtrpgOpenOriginalVoiceProfileV1(value: unknown): TtrpgOpenVoiceProductProfileV1 {
  const row = p.object(value, new SfForwardedCopy2("/source_e8cec404fce9929fa6ff06fa",'original product voice profile')), { implementation, ...core } = row
  const supported = [melo, male, female].find(profile => profile.profileId === row.profileId)
  if (!supported) p.fail(new SfForwardedCopy("/source_b6f425867a63e26873077a4d",'原旁白版本不受支持，保留原请求'))
  const { implementation: expectedImplementation, ...expectedCore } = supported
  const impl = p.record(implementation, ['version', 'sources'], new SfForwardedCopy2("/source_4130126df5de7805b94d566b",'original voice implementation'))
  const sources = p.list(impl.sources, new SfForwardedCopy3("/source_99c99ba2241745922c4e2d81",'original voice sources'), (value, label) => {
    const source = p.record(value, ['path', 'sha256'], label)
    return { path: p.text(source.path, label, 300), sha256: p.hash(source.sha256, label) }
  }, expectedImplementation.sources.length, expectedImplementation.sources.length)
  if (canonicalStringify(core) !== canonicalStringify(expectedCore) || impl.version !== expectedImplementation.version
    || canonicalStringify(sources.map(s => s.path)) !== canonicalStringify(expectedImplementation.sources.map(s => s.path))) p.fail(new SfForwardedCopy("/source_c525e033e917983706021e27",'原声线或物理合同已变化，不能升级旧任务'))
  return structuredClone(row) as TtrpgOpenVoiceProductProfileV1
}
