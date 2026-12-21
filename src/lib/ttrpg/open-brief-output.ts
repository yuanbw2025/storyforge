import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Citation selection is semantic; authority and attribution come only from exact delivered source bytes. */
import type { ContextGatewaySourceSnapshotInputV1 } from '../context-gateway/attempt-evidence'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { canonicalStringify } from '../agent/run/hash'
import { parseTtrpgOpenSourceRefV1 } from './open-coordination'
import * as p from './open-contract-parse'
import { ttrpgOpenDeliveredCommonIdentitiesV1 } from './open-common-identity-contract'
import { TTRPG_OPEN_COMMON_IDENTITY_SOURCE_V1 } from './open-model-purpose-contract'

import { parseTtrpgOpenBriefAttributionV1, TTRPG_OPEN_BRIEF_ENTRY_KINDS_V1, TTRPG_OPEN_BRIEF_RELIABILITY_V1, type TtrpgOpenBriefAttributionV1 } from './open-brief-contract'
export { parseTtrpgOpenBriefV1, type TtrpgOpenBriefV1, type TtrpgOpenBriefAttributionV1 } from './open-brief-contract'

/** This is not a substitute for the Gateway/candidate proof. Its inputs must be the retained actual full reads. */
export async function ttrpgOpenDeliveredBriefAttributionsV1(reads: readonly ContextGatewaySourceSnapshotInputV1[]): Promise<TtrpgOpenBriefAttributionV1[]> {
  const bodies = reads.map(read => {
    if (!['ttrpgOpenBriefInput', 'ttrpgOpenPartyMemory', TTRPG_OPEN_COMMON_IDENTITY_SOURCE_V1].includes(read.sourceKey ?? '') || !read.resourceKey?.includes(':gm:')
      || typeof read.content !== 'string') p.fail(new SfForwardedCopy("/source_8bef297fa6e89fc3612bf6fc",'复盘引用只接受本次准确的共同资料完整读取'))
    const value = p.object(JSON.parse(read.content as string), new SfForwardedCopy2("/source_845296e315722d16c144998e",'delivered recap resource'))
    if (value.version !== 1 && !(read.sourceKey === 'ttrpgOpenPartyMemory' && value.schema === 'storyforge.ttrpg-open-memory-context' && value.version === 2)) p.fail(new SfForwardedCopy("/source_9e6d8608b7659ebc05e764d0",'复盘引用来源版本未支持'))
    return { read, value }
  })
  const contracts = bodies.filter(({ read, value }) => read.sourceKey === 'ttrpgOpenBriefInput' && value.schema === 'storyforge.ttrpg-open-brief-contract')
  const frames = bodies.filter(({ read, value }) => read.sourceKey === 'ttrpgOpenBriefInput' && value.schema === 'storyforge.ttrpg-open-brief-frame')
  const memoryContracts = bodies.filter(({ read, value }) => read.sourceKey === 'ttrpgOpenPartyMemory' && value.schema === 'storyforge.ttrpg-open-memory-context-contract')
  if (contracts.length !== 1 || frames.length !== 1 || memoryContracts.length !== 1
    || contracts[0].value.consumer !== 'party-narrator'
    || ['noMechanicalAuthority', 'noKnowledgeGrant', 'noWorldWrite', 'noPlayerDecision'].some(key => contracts[0].value[key] !== true)
    || memoryContracts[0].value.noMechanicalAuthority !== true || memoryContracts[0].value.noKnowledgeGrant !== true
    || contracts[0].value.citationsOnlyFromDeliveredResources !== true || contracts[0].value.keepOriginalReliabilityAndObserver !== true
    || memoryContracts[0].value.consumer !== 'party-narrator') p.fail(new SfForwardedCopy("/source_21fd957f64b87437c77d3742",'复盘缺少唯一准确交付合同与阶段视图'))
  const recipients = p.keys(frames[0].value.recipientActorKeys, new SfForwardedCopy4("/source_dd6694bdeb4e0755f26b1305",'actual recap recipients'), 1000, 1)
  const commonReads = bodies.filter(({ read }) => read.sourceKey === TTRPG_OPEN_COMMON_IDENTITY_SOURCE_V1)
  const common = ttrpgOpenDeliveredCommonIdentitiesV1(commonReads.map(row => row.value), recipients)
  const result: TtrpgOpenBriefAttributionV1[] = []
  for (const { read, value } of bodies) {
    const schema = value.schema
    if (read.sourceKey === TTRPG_OPEN_COMMON_IDENTITY_SOURCE_V1 && schema === 'storyforge.ttrpg-open-common-identities-context') {
      if (!read.resourceKey!.endsWith(':common-identity-contract')) p.fail(new SfForwardedCopy("/source_27f1fa6b2aaae9154090f3c0",'共同身份合同没有同一资源身份'))
      continue
    }
    if (schema === 'storyforge.ttrpg-open-brief-contract' || schema === 'storyforge.ttrpg-open-memory-context-contract') continue
    let source: Omit<TtrpgOpenBriefAttributionV1, 'resourceKey' | 'contextSourceKey' | 'contentHash'>
    if (read.sourceKey === 'ttrpgOpenBriefInput' && schema === 'storyforge.ttrpg-open-brief-frame' && read.resourceKey!.endsWith(':brief-frame')) {
      source = { citationKey: 'brief.frame', kind: 'stage', reliability: 'confirmed', observerKey: null, origin: null, sourceRef: null }
    } else if (read.sourceKey === 'ttrpgOpenBriefInput' && schema === 'storyforge.ttrpg-open-brief-entry') {
      const entry = p.record(value.entry, ['sourceKey', 'kind', 'reliability', 'observerKey', 'value'], new SfForwardedCopy2("/source_3c9419122d29e9aa052054fa",'actual recap entry'))
      const citationKey = p.key(entry.sourceKey, new SfForwardedCopy3("/source_84bb9bbe503d22274f31e569",'recap entry citation'))
      if (!read.resourceKey!.endsWith(`:brief-entry.${citationKey}`)) p.fail(new SfForwardedCopy("/source_aa060209a153c318511a3a4f",'复盘条目没有同一真实资源身份'))
      const kind = p.oneOf(entry.kind, TTRPG_OPEN_BRIEF_ENTRY_KINDS_V1, new SfForwardedCopy2("/source_f4d58121234ee0836789f3eb",'recap entry kind'))
      const reliability = p.oneOf(entry.reliability, TTRPG_OPEN_BRIEF_RELIABILITY_V1, new SfForwardedCopy2("/source_1a2dc994359425dad11f129f",'recap source reliability'))
      const body = p.object(entry.value, new SfForwardedCopy2("/source_4c6d27e7304c448d061014e5",'recap entry body'))
      source = { citationKey, kind, reliability, observerKey: p.nullable(entry.observerKey, p.key, new SfForwardedCopy4("/source_80e879c2ce2a694414e424ae",'actual recap observer')),
        origin: body.origin === undefined ? null : p.oneOf(body.origin, ['human-authored', 'model-reviewed'], new SfForwardedCopy2("/source_4fd1033598bfb04b7beea652",'retained source origin')),
        sourceRef: body.sourceRef === undefined ? null : parseTtrpgOpenSourceRefV1(body.sourceRef) }
    } else if (read.sourceKey === TTRPG_OPEN_COMMON_IDENTITY_SOURCE_V1 && schema === 'storyforge.ttrpg-open-common-identity') {
      const row = common.find(row => row.citationKey === value.citationKey)
      if (!row || !read.resourceKey!.endsWith(`:common-${row.citationKey}`)) p.fail(new SfForwardedCopy("/source_736dce2a39313f258d37badd",'共同身份没有准确完整交付资源'))
      source = { citationKey: row.citationKey, kind: 'known-identity', reliability: row.reliability, observerKey: null, origin: null, sourceRef: null }
    } else if (read.sourceKey === 'ttrpgOpenPartyMemory' && schema === 'storyforge.ttrpg-open-memory-context') {
      const revisionKey = p.key(value.revisionKey, new SfForwardedCopy3("/source_345909afa7a715b8ebcf0c5c",'actual memory revision')), audience = p.oneOf(value.audience, ['public', 'party', 'private'], new SfForwardedCopy2("/source_7c2768dd7b437d4ece3e080a",'party recap memory audience'))
      const knownBy = p.keys(value.knownBy, new SfForwardedCopy4("/source_56929c156d6a118fe661f2a7",'memory frozen recipients'), 1000, 0)
      if (audience !== 'public' && !recipients.every(key => knownBy.includes(key)) || value.noMechanicalAuthority !== true || value.noKnowledgeGrant !== true) p.fail(new SfForwardedCopy("/source_0b80e48a7076b1e9ef8fe164",'复盘记忆不属于每名实际接收者或声称额外权威'))
      source = { citationKey: `memory.${revisionKey}`, kind: 'memory', reliability: p.oneOf(value.reliability, ['observed', 'hearsay', 'belief'], new SfForwardedCopy2("/source_3ff222cb90723a178346216d",'memory original reliability')),
        observerKey: p.nullable(value.observerKey, p.key, new SfForwardedCopy4("/source_62e723f2bbfac32d5883610d",'memory original observer')), origin: p.oneOf(value.origin, ['human-authored', 'model-reviewed'], new SfForwardedCopy2("/source_64b15c875e534235571f841b",'memory original origin')),
        sourceRef: parseTtrpgOpenSourceRefV1(value.sourceRef) }
      if (value.version === 2) {
        if (source.origin !== 'model-reviewed') p.fail(new SfForwardedCopy("/source_a619c1593ba769bef490145e",'模型记忆来源代际不一致'))
        const previous = p.list(value.sourceAttributions, new SfForwardedCopy4("/source_e74795749d39f14ab101a777",'actual model memory original sources'), parseTtrpgOpenBriefAttributionV1, 256, 1)
        const flattened = previous.flatMap(attribution => attribution.originalSources ?? [attribution])
        const unique = new Map<string, typeof flattened[number]>()
        for (const attribution of flattened) {
          const identity = `${attribution.resourceKey}:${attribution.contentHash}`, existing = unique.get(identity)
          if (existing && canonicalStringify(existing) !== canonicalStringify(attribution)) p.fail(new SfForwardedCopy("/source_adfce7d4f63656663604f6e0",'多代记忆的同一原始来源标记发生冲突'))
          unique.set(identity, attribution)
        }
        source.originalSources = [...unique.values()]
      }
    } else p.fail(new SfForwardedCopy("/source_6044f74fbf5fb78a9db4521a",'复盘引用混入其他来源或非完整资源'))
    if (result.some(previous => previous.citationKey === source.citationKey)) p.fail(new SfForwardedCopy("/source_3fc09875da6600fded9ca9d5",'复盘引用身份重复或存在冲突'))
    result.push(parseTtrpgOpenBriefAttributionV1({ ...source, resourceKey: read.resourceKey!, contextSourceKey: read.sourceKey as TtrpgOpenBriefAttributionV1['contextSourceKey'], contentHash: await sha256Text(read.content as string) }))
  }
  return result
}
