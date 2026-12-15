import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldCreatorReleaseAuthorizationV1,
  WorkspaceScope,
} from '../types'
import {
  prepareProductProductionAdoption,
  publishProductProductionBuild,
  type PreparedProductProductionAdoptionV1,
  type ProductProductionPublishReceiptV1,
} from '../product-production/adoption'
import { createTextOpenWorldCreatorReleaseAuthorizationV1 } from './creator-release-contract'
import { assertTextOpenWorldNewSourceV1 } from './source-admission'

export interface PreparedTextOpenWorldCreatorPublicationV1
  extends PreparedProductProductionAdoptionV1 {
  productType: 'text-open-world'
  creatorRelease: NonNullable<PreparedProductProductionAdoptionV1['creatorRelease']>
}

export interface TextOpenWorldCreatorPublicationAcknowledgementV1 {
  sourceAndRightsReviewed: boolean
  buildAndQualityReviewed: boolean
  immutableReleaseReviewed: boolean
  publishNow: boolean
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_ba4e20348cff9e60019e1bf6", `[text-open-world-creator-release] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

export async function prepareTextOpenWorldCreatorReleaseV1(input: {
  scope: WorkspaceScope
  productionId: number
  expectedBuildId?: number
}): Promise<PreparedTextOpenWorldCreatorPublicationV1> {
  input = structuredClone(input)
  const prepared = await prepareProductProductionAdoption(input)
  if (prepared.productType !== 'text-open-world' || !prepared.creatorRelease) {
    fail(new SfProjectCopyText("/source_f960d57e956b67259e939ec5",'目标Production不是通过Creator双来源生产体系生成的文字开放世界Build'))
  }
  if (input.expectedBuildId != null && prepared.intent.buildId !== input.expectedBuildId) {
    fail(new SfProjectCopyText("/source_be3ca64669329c2395202bc2",'发布面板绑定的Build已经变化，请刷新后重新确认'))
  }
  return prepared as PreparedTextOpenWorldCreatorPublicationV1
}

export async function publishTextOpenWorldCreatorReleaseV1(input: {
  scope: WorkspaceScope
  productionId: number
  prepared: PreparedTextOpenWorldCreatorPublicationV1
  releaseLabel: string
  acknowledgement: TextOpenWorldCreatorPublicationAcknowledgementV1
  authorizationNonce: string
  authorizedAt?: number
  commandId?: string
  assertCommitAuthority?: () => Promise<void>
}): Promise<{
  authorization: TextOpenWorldCreatorReleaseAuthorizationV1
  receipt: ProductProductionPublishReceiptV1
}> {
  const { assertCommitAuthority, ...data } = input
  input = structuredClone(data)
  assertTextOpenWorldNewSourceV1(input.prepared.creatorRelease.sourceKind, '确认发布新产品版本')
  const releaseLabel = input.releaseLabel.trim().normalize('NFC')
  if (!releaseLabel) fail(new SfProjectCopyText("/source_71b4e8160c820ef6baf4cbdc",'发布名称不能为空'))
  const review = input.acknowledgement
  if (!(review.sourceAndRightsReviewed === true && review.buildAndQualityReviewed === true
    && review.immutableReleaseReviewed === true && review.publishNow === true)) {
    fail(new SfProjectCopyText("/source_fa52f35841329cb6523165b2",'发布前四项作者确认必须全部完成'))
  }
  const authorization = await createTextOpenWorldCreatorReleaseAuthorizationV1({
    productInstanceKey: input.prepared.intent.productionKey,
    buildNumber: input.prepared.intent.buildNumber,
    adoptionIntentHash: input.prepared.adoptionIntentHash,
    buildManifestHash: input.prepared.intent.manifestHash,
    runtimePackageHash: input.prepared.intent.packageHash,
    releaseQualityReceiptHash: input.prepared.creatorRelease.releaseQualityReceiptHash,
    releaseLabel,
    acknowledgement: {
      sourceAndRightsReviewed: true,
      buildAndQualityReviewed: true,
      immutableReleaseReviewed: true,
      publishNow: true,
    },
    authorizationNonce: input.authorizationNonce,
    ...(input.authorizedAt == null ? {} : { authorizedAt: input.authorizedAt }),
  })
  const receipt = await publishProductProductionBuild({
    scope: input.scope,
    productionId: input.productionId,
    label: releaseLabel,
    creatorReleaseAuthorization: authorization,
    assertCommitAuthority,
    command: {
      type: 'publish',
      commandId: input.commandId ?? `text-open-world.publish.${authorization.authorizationHash.slice(0, 24)}`,
      expectedStateRevision: input.prepared.intent.expectedStateRevision,
      buildNumber: input.prepared.intent.buildNumber,
      expectedManifestHash: input.prepared.intent.manifestHash,
      adoptionIntentHash: input.prepared.adoptionIntentHash,
      creatorReleaseAuthorizationHash: authorization.authorizationHash,
    },
  })
  return { authorization, receipt }
}
