import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertInstanceBinding } from '../product/runtime-instances'
import { verifyProductRuntimeSource } from '../product-production/preview-source'
import { assertProductReleaseUnchanged } from '../product/releases'
import { verifyProductReleaseManifestV1 } from '../product-production/runtime-package'
import { db } from '../db/schema'
import type { ProductRuntimeSourceV1, WorkspaceScope } from '../types'
import { createTtrpgVerifiedContentViewV1 } from './content-version'
import { assertTtrpgScriptedOnlyV1 } from './run-format'

/** One verified, immutable content reader shared by the playing table and director. */
export async function loadTtrpgRuntimeContentV1(input: { scope: WorkspaceScope; productRuntimeSessionId: number }) {
  const session = await assertInstanceBinding(input.productRuntimeSessionId, input.scope)
  if (session.kind !== 'ttrpg') throw new SfProjectCopyError("/source_a6cbdd9162c80804d2b068f9", '[ttrpg-content] 不是跑团实例')
  let source: ProductRuntimeSourceV1 = { kind: 'release', productReleaseId: session.productReleaseId! }
  const result = session.productReleaseId != null
    ? await verifyProductReleaseManifestV1((await assertProductReleaseUnchanged(session.productReleaseId)).manifestJson)
    : await (async () => {
      const build = await db.productBuilds.get(session.productBuildId!)
      if (!build?.previewHash) throw new SfProjectCopyError("/source_eb07d6f16199e275cb37e930", '[ttrpg-content] 预览源无效')
      source = { kind: 'build', productBuildId: build.id!, expectedPreviewHash: build.previewHash }
      return verifyProductRuntimeSource({ scope: input.scope, source })
    })()
  if (!result.runtimePackage.ttrpg || result.packageHash !== session.runtimeSourceHash) throw new SfProjectCopyError("/source_506dc0c69dbe966682650db5", '[ttrpg-content] 冻结源绑定不一致')
  const runtimeView = await createTtrpgVerifiedContentViewV1(result.runtimePackage.ttrpg)
  assertTtrpgScriptedOnlyV1(runtimeView.runFormat, '旧版玩家运行器')
  return {
    session, source,
    runtimePackage: result.runtimePackage,
    rawRuntimePackage: result.runtimePackage,
    runtimeView,
    campaign: result.runtimePackage.ttrpg.campaign,
    rulePack: result.runtimePackage.ttrpg.rulePack.content,
  }
}
