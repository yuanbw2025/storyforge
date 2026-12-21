import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { avgHash, avgKey, avgList, avgNumber, avgProtocolBody, avgRecord, avgUnique } from './protocol-validation'
import { avgMediaBriefArtifactKeyV1, type AvgVisualPlanningScopeV1 } from './visual-planning-contract'

export interface AvgVisualArtifactRefV4 { artifactKey: string; version: number; contentHash: string }
/** Logical, portable locators only. Reading this descriptor grants no write,
 * retry or dispatch authority; each use must prove the original records. */
export interface AvgVisualProposalReuseSourceV4 {
  schema: 'storyforge.avg.visual-proposal-reuse-source'; version: 1
  productionKey: string; buildNumber: number; buildRevision: number; controlEpoch: number
  briefHash: string; planHash: string; artifact: AvgVisualArtifactRefV4; authorReceiptHash: string
  proposal: AvgVisualArtifactRefV4; producerReceiptHash: string; requestSnapshotHash: string; rawResponseHash: string
}
/** Original V5 producer and accepted author change remain bound to their
 * own versioned proof. A successor may re-stage this payload, but never its
 * old adoption or request authority. */
export interface AvgVisualProposalReuseSourceV5 {
  schema: 'storyforge.avg.visual-proposal-reuse-source'; version: 2
  productionKey: string; buildNumber: number; buildRevision: number; controlEpoch: number
  briefHash: string; planHash: string; artifact: AvgVisualArtifactRefV4; authorReceiptHash: string
  proposal: AvgVisualArtifactRefV4; producerReceiptHash: string; requestSnapshotHash: string; rawResponseHash: string
}
export type AvgVisualReusePathV4 = readonly string[]

export function parseAvgVisualArtifactRefV4(value: unknown): AvgVisualArtifactRefV4 {
  const r = avgRecord(value,['artifactKey','version','contentHash'],new SfForwardedCopy("/source_1b2e0f3581cd9e7d3da47bfd",'visual artifact ref'))
  return { artifactKey: avgKey(r.artifactKey,'artifactKey'), version: avgNumber(r.version,new SfForwardedCopy("/source_6c8c7d46f81e53838444f74d",'artifact version'),1,Number.MAX_SAFE_INTEGER),
    contentHash: avgHash(r.contentHash,new SfForwardedCopy("/source_e878f9e2d0434d93c4fdef86",'artifact contentHash')) }
}
export function parseAvgVisualProposalReuseSourceV4(value: unknown): AvgVisualProposalReuseSourceV4 {
  const r = avgRecord(avgProtocolBody(value),['schema','version','productionKey','buildNumber','buildRevision','controlEpoch',
    'briefHash','planHash','artifact','authorReceiptHash','proposal','producerReceiptHash','requestSnapshotHash','rawResponseHash'],new SfForwardedCopy("/source_eb44f8eb1473c844c42469c0",'visual proposal reuse source'))
  if(r.schema!=='storyforge.avg.visual-proposal-reuse-source'||r.version!==1)throw new SfProjectCopyError("/source_fcd2c7dbe0d526ea7df000d5", '[avg-visual-reuse] 来源版本无效')
  const artifact=parseAvgVisualArtifactRefV4(r.artifact),proposal=parseAvgVisualArtifactRefV4(r.proposal)
  if(!/^avg\.media\.(visual-bible|(?:environment|character|prop)-brief\.[A-Za-z0-9._:-]+)$/.test(artifact.artifactKey)
    ||proposal.artifactKey!==artifact.artifactKey.replace(/^avg\.media\./,'avg.proposal.'))throw new SfProjectCopyError("/source_43c272316c6eb5259d60d0f3", '[avg-visual-reuse] 来源岗位与原始方案不一致')
  return {schema:r.schema,version:1,productionKey:avgKey(r.productionKey,'productionKey'),
    buildNumber:avgNumber(r.buildNumber,new SfForwardedCopy("/source_d37920e0839c392864d9b244",'source buildNumber'),1,Number.MAX_SAFE_INTEGER-1),
    buildRevision:avgNumber(r.buildRevision,new SfForwardedCopy("/source_49afbe8f8a90d54098b71731",'source buildRevision'),0,Number.MAX_SAFE_INTEGER),
    controlEpoch:avgNumber(r.controlEpoch,new SfForwardedCopy("/source_11050893d104c808dfddff3a",'source controlEpoch'),0,Number.MAX_SAFE_INTEGER),
    briefHash:avgHash(r.briefHash,new SfForwardedCopy("/source_ce6b53a0f2619269b5621466",'source briefHash')),planHash:avgHash(r.planHash,new SfForwardedCopy("/source_99c454e0b774d53c293165e6",'source planHash')),artifact,
    authorReceiptHash:avgHash(r.authorReceiptHash,new SfForwardedCopy("/source_a21e5c9ff95616d81acdf1d6",'source authorReceiptHash')),proposal,
    producerReceiptHash:avgHash(r.producerReceiptHash,new SfForwardedCopy("/source_e2eb1530411d4943e04709a6",'source producerReceiptHash')),
    requestSnapshotHash:avgHash(r.requestSnapshotHash,new SfForwardedCopy("/source_2b26d5e2c5139a971db54c5b",'source requestSnapshotHash')),rawResponseHash:avgHash(r.rawResponseHash,new SfForwardedCopy("/source_9372a9d34d22140a12ccd3c4",'source rawResponseHash'))}
}
export function parseAvgVisualProposalReuseSourceV5(value:unknown):AvgVisualProposalReuseSourceV5{
  const r=avgRecord(avgProtocolBody(value),['schema','version','productionKey','buildNumber','buildRevision','controlEpoch',
    'briefHash','planHash','artifact','authorReceiptHash','proposal','producerReceiptHash','requestSnapshotHash','rawResponseHash'],new SfForwardedCopy("/source_1668ebaf1838a35af6c733df",'V5 visual proposal reuse source'))
  if(r.schema!=='storyforge.avg.visual-proposal-reuse-source'||r.version!==2)throw new SfProjectCopyError("/source_1e57ecae46cc9e6b4123190a", '[avg-visual-reuse] V5 来源版本无效')
  const artifact=parseAvgVisualArtifactRefV4(r.artifact),proposal=parseAvgVisualArtifactRefV4(r.proposal)
  if(!/^avg\.media\.(visual-bible|(?:environment|character|prop)-brief\.[A-Za-z0-9._:-]+)$/.test(artifact.artifactKey)
    ||proposal.artifactKey!==artifact.artifactKey.replace(/^avg\.media\./,'avg.proposal.'))throw new SfProjectCopyError("/source_15840cfdd1f2fff16fa599bb", '[avg-visual-reuse] V5 来源岗位与原始方案不一致')
  return {schema:r.schema,version:2,productionKey:avgKey(r.productionKey,'V5 productionKey'),buildNumber:avgNumber(r.buildNumber,new SfForwardedCopy("/source_995bb020b827daa8f090fa29",'V5 source buildNumber'),1,Number.MAX_SAFE_INTEGER-1),
    buildRevision:avgNumber(r.buildRevision,new SfForwardedCopy("/source_0657c02f415c0afd7e507cdc",'V5 source buildRevision'),0,Number.MAX_SAFE_INTEGER),controlEpoch:avgNumber(r.controlEpoch,new SfForwardedCopy("/source_6b38e77ef9fc7313f33bc445",'V5 source controlEpoch'),0,Number.MAX_SAFE_INTEGER),
    briefHash:avgHash(r.briefHash,new SfForwardedCopy("/source_2baaa54f380b938a2f95b38c",'V5 source briefHash')),planHash:avgHash(r.planHash,new SfForwardedCopy("/source_df418fda238a62257eb18a3a",'V5 source planHash')),artifact,
    authorReceiptHash:avgHash(r.authorReceiptHash,'V5 authorReceiptHash'),proposal,producerReceiptHash:avgHash(r.producerReceiptHash,'V5 producerReceiptHash'),
    requestSnapshotHash:avgHash(r.requestSnapshotHash,'V5 requestSnapshotHash'),rawResponseHash:avgHash(r.rawResponseHash,'V5 rawResponseHash')}
}
export function avgVisualPlanningTargetKeysV4(scope:Pick<AvgVisualPlanningScopeV1,'templates'>){
  return ['avg.media.visual-bible',...[...new Map(scope.templates.map(t=>[t.parameters.family.subjectKey,t.subjectKind])).entries()]
    .map(([subject,kind])=>avgMediaBriefArtifactKeyV1(kind,subject))]
}
export function parseAvgVisualProposalReuseSourcesV4(value:unknown,scope:AvgVisualPlanningScopeV1){
  const items=avgUnique(avgList(value,new SfForwardedCopy2("/source_0bcc7621f72550171dae937d",'proposal reuse'),parseAvgVisualProposalReuseSourceV4,9),r=>r.artifact.artifactKey,new SfForwardedCopy("/source_1b230f203702793835d05c1a",'reuse target'))
  const targets=avgVisualPlanningTargetKeysV4(scope)
  if(!items.length||items.some(r=>!targets.includes(r.artifact.artifactKey)))throw new SfProjectCopyError("/source_f948ae5ecd795b2191ac00ea", '[avg-visual-reuse] 复用来源为空或超出本批准确岗位')
  return items
}
export function parseAvgVisualProposalReuseSourcesV5(value:unknown,scope:Pick<AvgVisualPlanningScopeV1,'templates'>){
  const items=avgUnique(avgList(value,new SfForwardedCopy2("/source_343b2779d1385d82ace4930c",'V5 proposal reuse'),parseAvgVisualProposalReuseSourceV5,9),r=>r.artifact.artifactKey,new SfForwardedCopy("/source_96dcec91706836194b077233",'V5 reuse target'))
  const targets=avgVisualPlanningTargetKeysV4(scope)
  if(!items.length||items.some(r=>!targets.includes(r.artifact.artifactKey)))throw new SfProjectCopyError("/source_ead099365cee92c31b323f16", '[avg-visual-reuse] V5 复用来源为空或超出本批准确岗位')
  return items
}
