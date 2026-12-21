import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Closed, name-only common knowledge. Inputs must be actual full Gateway reads. */
import * as p from './open-contract-parse'

export function ttrpgOpenDeliveredCommonIdentitiesV1(values: readonly unknown[], recipients: readonly string[]) {
  const objects = values.map(value => p.object(value, new SfForwardedCopy2("/source_bed6281a7e76d1229bf31ef1",'delivered common identity resource')))
  const contracts = objects.filter(value => value.schema === 'storyforge.ttrpg-open-common-identities-context')
  const entries = objects.filter(value => value.schema === 'storyforge.ttrpg-open-common-identity')
  if (!contracts.length && !entries.length) return []
  if (contracts.length !== 1) p.fail(new SfForwardedCopy("/source_c7d7938dc4d22ab716b5043a",'共同身份缺少唯一实际交付合同'))
  const contract = p.record(contracts[0], ['schema', 'version', 'recipientActorKeys', 'semanticIdentitiesOnly', 'originalNames',
    'receiptSelection', 'reliabilityAggregation', 'hearsayIsNotFirsthand', 'grantsNoTargetOrResourcePermission',
    'locationEquipmentAndCurrentStateExcluded', 'grantsNoEvidenceGate', 'citationsOnlyFromDeliveredResources'], new SfForwardedCopy2("/source_3c376977f3a39b46adc48ca5",'common identity contract'))
  if (contract.version !== 1 || contract.receiptSelection !== 'strongest-reliability-then-latest'
    || contract.reliabilityAggregation !== 'weakest-of-current-recipients'
    || ['semanticIdentitiesOnly', 'originalNames', 'hearsayIsNotFirsthand', 'grantsNoTargetOrResourcePermission',
      'locationEquipmentAndCurrentStateExcluded', 'grantsNoEvidenceGate', 'citationsOnlyFromDeliveredResources'].some(key => contract[key] !== true)) p.fail(new SfForwardedCopy("/source_68e1a0a123146e60ba94a0c8",'共同身份合同版本或权限非法'))
  const current = [...recipients].sort(), audience = p.keys(contract.recipientActorKeys, new SfForwardedCopy4("/source_b9dc8989f0ef7d96eea24d34",'common identity recipients'), 256, 1).sort()
  if (current.join(',') !== audience.join(',')) p.fail(new SfForwardedCopy("/source_84a09b63cb05670945e1857b",'共同身份未覆盖当前全部实际队员'))
  const rows = entries.map(value => {
    const r = p.record(value, ['schema', 'version', 'citationKey', 'entityRef', 'kind', 'name', 'reliability'], new SfForwardedCopy2("/source_22b64d1d39f171af0fc12abe",'common identity entry'))
    const entityRef = p.key(r.entityRef, new SfForwardedCopy3("/source_1b57c60c582ba7976bb25bc3",'common identity original key')), citationKey = p.text(r.citationKey, new SfForwardedCopy2("/source_49f9c8e3fffb4c7ddf2c4d36",'common identity citation'), 512)
    if (r.version !== 1 || citationKey !== `identity.${entityRef}`) p.fail(new SfForwardedCopy("/source_ba0964ba58e15440731efa3c",'共同身份版本或引用身份非法'))
    return { citationKey, entityRef, kind: p.oneOf(r.kind, ['actor', 'location', 'item'], new SfForwardedCopy2("/source_f6347e2c6038c8df4c4a0d90",'common identity kind')), name: p.text(r.name, new SfForwardedCopy2("/source_f503cb81cbbdfccb40f6e1f7",'common identity original name'), 1000),
      reliability: p.oneOf(r.reliability, ['observed', 'hearsay', 'belief'], new SfForwardedCopy2("/source_e0208eae7fc2532b51e8b015",'common identity original grade')) }
  })
  p.unique(rows.map(row => row.citationKey), new SfForwardedCopy2("/source_0bf684580eb9543a7ac3281e",'delivered common identities'))
  return rows
}
