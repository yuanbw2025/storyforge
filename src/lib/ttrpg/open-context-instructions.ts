import type { LangCode } from '../../i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../i18n/project-copy'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import type { ContextGatewaySourceSnapshotInputV1 } from '../context-gateway/attempt-evidence'
import { verifyResourcePresentationEvidenceV1 } from '../context-gateway/resource-presentation'
import type { ContextResourceDescriptorV1 } from '../registry/types'
import { openContextCaptionV1 } from './open-context-caption'

export function situationCaptionSlotsV1(resources: readonly { suffix: string; value: unknown }[],
  templates: readonly { templateKey: string }[]) {
  const adopted = new Set(templates.map(template => 'situation-definition.' + template.templateKey))
  return new Map(resources.map(item => {
    const suffix = item.suffix
    const slot = adopted.has(suffix) ? suffix.replace('situation-definition.', 'adopted-situation.')
      : suffix.startsWith('entity.') && (item.value as { schema?: unknown } | null)?.schema === 'storyforge.ttrpg-open-current-instance-reference'
        ? suffix.replace('entity.', 'instance.') : suffix
    return [suffix, slot] as const
  }))
}

// Only these full-JSON resources contain software instructions. Read the
// existing registration for the request locale before computing its budget.
export function instructionBodySourceV1(source: string) {
  return ['ttrpgOpenSituationInput', 'ttrpgOpenPublicSituationInput', 'ttrpgOpenKpInput', 'ttrpgOpenBriefInput'].includes(source)
}
export function instructionBudgetRowV1(row: ContextResourceDescriptorV1): ContextResourceDescriptorV1 {
  const p = row.presentation
  return p && p.depthHashes.full !== row.contentHash
    ? { ...row, tokenEstimate: { ...row.tokenEstimate, full: p.tokenEstimate.full } } : row
}

/** Localize only the format examples, generated reference captions and
 * instructions in a provider-owned contract. No recursive string replacement. */
export function openInstructionBodyV1(source: string, slot: string, original: string, locale: LangCode,
  slots?: ReadonlyMap<string, string>): string {
  if (!instructionBodySourceV1(source)) return original
  // This one contract contains English requirements even in the original JSON.
  if (locale === 'zh-CN' && (source !== 'ttrpgOpenSituationInput' || slot !== 'situation-contract')) return original
  const copy = projectCopyTranslator(locale)
  const narration = source === 'ttrpgOpenKpInput' && ['kp-contract', 'kp-contract.v2', 'kp-contract.v3'].includes(slot)
  if (narration || source === 'ttrpgOpenBriefInput' && slot === 'brief-contract') {
    const value = JSON.parse(original) as { output: { paragraphs: { text: string }[] } }
    value.output.paragraphs[0].text = narration
      ? copy.text('/source_3b648ae6dfa5a7655d0693f0')
      : copy.text('/source_edea182c671f5b5ff491cf1e')
    return canonicalStringify(value)
  }
  if (source === 'ttrpgOpenPublicSituationInput' && slot === 'public-situation-contract') {
    const value = JSON.parse(original) as { semanticRequirements: string[] }
    value.semanticRequirements = [
      copy.text('/source_25589dc9b4f2d42d8dd5f979'),
      copy.text('/source_22deae3e5136e025fbb5c033'),
      copy.text('/source_235bf41f708ac72eec5a21ac'),
      copy.text('/source_ad270a083a31854b7bd4d1a4'),
      copy.text('/source_0aa263b05d0ec97326be9dec'),
      copy.text('/source_ca00fcd40d7d3bf4489a505d'),
      copy.text('/source_66f55a15bb3e59a847dfc343'),
      copy.text('/source_b0d1bec9a294f02ee825650a'),
      copy.text('/source_85823a04ce080b949ead378c'),
      copy.text('/source_a0c9365945a88beb4f9db8b3'),
      copy.text('/source_75db50c36c254bd83a504e55'),
    ]
    return canonicalStringify(value)
  }
  if (source !== 'ttrpgOpenSituationInput') return original
  if (slot === 'situation-directory' && slots) {
    const value = JSON.parse(original) as { resourceDirectory: { suffix: string; title: string }[] }
    for (const entry of value.resourceDirectory) {
      const header = slots.get(entry.suffix)
      if (header) entry.title = openContextCaptionV1(source, header, entry.title, locale) ?? entry.title
    }
    return canonicalStringify(value)
  }
  if (slot !== 'situation-contract') return original
  const value = JSON.parse(original) as {
    version: number
    output: { template: string; personalizationSourceKeys: string }
    invariants: string[]
    semanticRequirements: string[]
  }
  value.output.template = copy.text('/source_c64f8ce5f645ff81213267cd')
  value.output.personalizationSourceKeys = copy.text('/source_1458d744a425ccd13adcc9f1')
  value.invariants[1] = copy.text('/source_93828aec6a2cfa6aa3bc5278')
  value.invariants[2] = copy.text('/source_6f32925af54d6f8791535124')
  value.invariants[3] = copy.text('/source_147304b5d8cbc1f9231133e3')
  value.semanticRequirements = [
    copy.text('/source_7ed4544a8ade784014484616'),
    copy.text('/source_ede4ddef98df560e931ff5b9'),
    copy.text('/source_feee0966ac21cb4ccdd2a2d1'),
    copy.text('/source_86449fff755e1dd3253dcb67'),
    copy.text('/source_7935ab59c318a4b5c507cb59'),
    value.version === 2 ? copy.text('/source_a34413f90da8e311ff09640a') : copy.text('/source_312d57a6e762dec0efb5233f'),
    copy.text('/source_b86e97b26c452f26d4e475a0'),
    copy.text('/source_fac0accc7b0676952e4b7a72'),
    copy.text('/source_84185e28c0b2f0e76661bd7d'),
    copy.text('/source_5bb49e0e6850483ac182bfce'),
    copy.text('/source_4ddb4731934555bff9230592'),
  ]
  return canonicalStringify(value)
}

/** On recovery the reference owns the identity and the verified artifact
 * owns the bytes. Keep both the rendered and canonical read proofs together. */
export function readOpenSourceSnapshotV1(ref: { sourceKey?: string; resourceKey?: string }, body: string) {
  const { content, presentation } = JSON.parse(body) as { content: string; presentation?: ContextGatewaySourceSnapshotInputV1['presentation'] }
  return { sourceKey: ref.sourceKey, resourceKey: ref.resourceKey, content, ...(presentation ? { presentation } : {}) }
}

/** Before dispatch the Gateway has already verified the presentation and
 * canonical read hashes. The delivery review below checks them again on replay. */
export function sameInstructionReadV1(read: ContextGatewaySourceSnapshotInputV1,
  expected: { suffix: string; value: unknown }, slots?: ReadonlyMap<string, string>) {
  const original = canonicalStringify(expected.value)
  if (!read.presentation || read.presentation.read.canonicalReadHash === read.presentation.read.contentHash) {
    return read.content === original
  }
  return read.content === openInstructionBodyV1(read.sourceKey ?? '', expected.suffix, original,
    read.presentation.metadata.locale, slots)
}

export async function verifiedInstructionReadV1(read: ContextGatewaySourceSnapshotInputV1,
  expected: { suffix: string; value: unknown }, slots?: ReadonlyMap<string, string>) {
  if (read.presentation) {
    const { read: proof, metadata } = read.presentation
    await verifyResourcePresentationEvidenceV1(read.presentation, read.content)
    if (proof.depth !== 'full' || !proof.complete || proof.canonicalReadHash !== await hashCanonicalValue(expected.value)) return false
    if (proof.canonicalReadHash !== proof.contentHash) await prepareProjectCopyLocale(metadata.locale)
  }
  return sameInstructionReadV1(read, expected, slots)
}
