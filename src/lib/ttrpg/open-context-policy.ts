import { ProjectCopyText as SfForwardedCopy, captureProjectCopyParameter as sfForwardedParameter } from "../../i18n/project-copy-value"
/** Optional immutable product context policy. It never grants knowledge, rule writes or player decisions. */
import * as p from './open-contract-parse'
import { TTRPG_OPEN_BASE_CONTEXT_SOURCES_V1, TTRPG_OPEN_CONTEXT_CONSUMERS_V1, type TtrpgOpenContextConsumerV1 } from './open-model-purpose-contract'
import { parseTtrpgContextTriggerDefinitionV1, TTRPG_CONTEXT_TEXT_NORMALIZATION_V1,
  type TtrpgContextTriggerV1 } from './context-trigger-contract'

export { TTRPG_OPEN_CONTEXT_CONSUMERS_V1, type TtrpgOpenContextConsumerV1 } from './open-model-purpose-contract'
export interface TtrpgOpenContextPolicyV1 {
  schema: 'storyforge.ttrpg-open-context-policy'
  version: 1
  normalization: typeof TTRPG_CONTEXT_TEXT_NORMALIZATION_V1
  maximumContextTokens: number
  cjkTextMatching: 'disabled' | 'explicit-phrase'
  triggers: Array<{ consumers: TtrpgOpenContextConsumerV1[]; trigger: TtrpgContextTriggerV1 }>
}

const sourcesFor = (consumer: TtrpgOpenContextConsumerV1): readonly string[] => TTRPG_OPEN_BASE_CONTEXT_SOURCES_V1[consumer]

export function parseTtrpgOpenContextPolicyV1(value: unknown): TtrpgOpenContextPolicyV1 {
  const r = p.record(p.json(value), ['schema', 'version', 'normalization', 'maximumContextTokens', 'cjkTextMatching', 'triggers'], 'contextPolicy')
  const cjkTextMatching = p.oneOf(r.cjkTextMatching, ['disabled', 'explicit-phrase'], 'contextPolicy.cjkTextMatching')
  const triggers = p.list(r.triggers, 'contextPolicy.triggers', (value, label) => {
    const row = p.record(value, ['consumers', 'trigger'], label)
    const consumers = p.unique(p.list(row.consumers, `${label}.consumers`, value => p.oneOf(value, TTRPG_OPEN_CONTEXT_CONSUMERS_V1, label), 3, 1), label)
    const trigger = parseTtrpgContextTriggerDefinitionV1(row.trigger)
    if (trigger.audience === 'gm-only' && consumers.some(c => c !== 'gm-assistant')) p.fail(((sfForwardedP0) => new SfForwardedCopy("/source_5ca93ac0ca13ed4d92256fff",`${sfForwardedP0}: 主持私域指引不能用于角色或共同叙述`,{p0:sfForwardedP0}))(sfForwardedParameter(label)))
    if (trigger.audience !== 'private' && trigger.knownByActorKeys.length) p.fail(((sfForwardedP02) => new SfForwardedCopy("/source_61c72db2371cf66bbc163795",`${sfForwardedP02}: 仅 private 指引声明接收者`,{p0:sfForwardedP02}))(sfForwardedParameter(label)))
    if (cjkTextMatching === 'disabled' && trigger.textPatterns.some(text => /[\u3400-\u9fff\uf900-\ufaff]/u.test(text))) {
      p.fail(((sfForwardedP03) => new SfForwardedCopy("/source_fbed50db61b61f3aec5edcb6",`${sfForwardedP03}: 中文短语匹配须由作者明确启用`,{p0:sfForwardedP03}))(sfForwardedParameter(label)))
    }
    // These are source-category dependencies, never a claim that a concrete fact was read.
    if (consumers.some(consumer => trigger.sourceRefs.some(key => !sourcesFor(consumer).includes(key)))) {
      p.fail(((sfForwardedP04) => new SfForwardedCopy("/source_d9baf071a8e3be8dbdaadacc",`${sfForwardedP04}: 来源依赖超出本指引接收场景的登记读取范围`,{p0:sfForwardedP04}))(sfForwardedParameter(label)))
    }
    return { consumers, trigger }
  }, 256)
  p.unique(triggers.map(row => row.trigger.triggerKey), 'contextPolicy.triggerKey')
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-context-policy', 'contextPolicy.schema'),
    version: p.literal(r.version, 1, 'contextPolicy.version'),
    normalization: p.literal(r.normalization, TTRPG_CONTEXT_TEXT_NORMALIZATION_V1, 'contextPolicy.normalization'),
    maximumContextTokens: p.integer(r.maximumContextTokens, 'contextPolicy.maximumContextTokens', 256, Number.MAX_SAFE_INTEGER),
    cjkTextMatching, triggers }
}
