import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import {
  verifyFormalRuntimeSourceV1,
  type VerifiedFormalRuntimeSourceV1,
} from '../product/runtime-core'
import type {
  ProductRuntimeSession,
  TextOpenWorldRuntimePackageV1,
  TextOpenWorldSessionProjectionV1,
} from '../types'
import { parseTextOpenWorldSessionProjectionV1 } from './session-projection'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_aaced336ed1f97c1ad0b79b5", `[text-open-world-binding] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function packageMatches(
  projection: TextOpenWorldSessionProjectionV1,
  runtimePackage: TextOpenWorldRuntimePackageV1,
) {
  if (canonicalProductProductionJsonV2(projection.runtimePackage)
    !== canonicalProductProductionJsonV2(runtimePackage)) {
    fail(new SfProjectCopyText("/source_06dd8759a54934e2131c82e4",'Session投影的vNext RuntimePackage与ProductRelease/Build不一致'))
  }
}

export interface VerifiedTextOpenWorldVNextSessionBindingV1 {
  formal: VerifiedFormalRuntimeSourceV1
  runtimePackage: TextOpenWorldRuntimePackageV1
}

/**
 * Verifies the one formal ProductRelease/Build source before a command opens
 * its commit transaction. The WorldRelease is provenance, never a runtime read.
 */
export async function verifyTextOpenWorldVNextSessionBindingV1(
  session: ProductRuntimeSession,
): Promise<VerifiedTextOpenWorldVNextSessionBindingV1> {
  const formal = await verifyFormalRuntimeSourceV1(session, ['text-open-world'])
  const runtimePackage = formal.runtimePackage.textOpenWorldVNext
    ?? fail(new SfProjectCopyText("/source_49a7fd483c960cd9f0f85e01",'ProductRuntimePackage未包含vNext文字开放世界运行包'))
  if (session.rulesetVersion !== runtimePackage.metadata.rulesetVersion
    || formal.runtimePackage.definition.rulesetVersion !== runtimePackage.metadata.rulesetVersion) {
    fail(new SfProjectCopyText("/source_c20ff2055aaf352ee2a7efe3",'Session rulesetVersion与ProductRelease/Build不一致'))
  }
  let initialRaw: unknown
  try { initialRaw = JSON.parse(session.initialStateJson) } catch { fail(new SfProjectCopyText("/source_640e1e318d9771c56c4eb165",'Session InitialState不是合法JSON')) }
  const initialProjection = parseTextOpenWorldSessionProjectionV1((initialRaw as { textOpenWorld?: unknown }).textOpenWorld)
  packageMatches(initialProjection, runtimePackage)
  return { formal, runtimePackage }
}

/** Synchronous projection check used after the source rows are locked in a transaction. */
export function assertTextOpenWorldVNextProjectionBindingV1(
  currentProjection: TextOpenWorldSessionProjectionV1 | null | undefined,
  binding: VerifiedTextOpenWorldVNextSessionBindingV1,
): void {
  if (!currentProjection) fail(new SfProjectCopyText("/source_d75827ce4d15113792c38aaa",'Session缺少vNext文字开放世界权威投影'))
  packageMatches(parseTextOpenWorldSessionProjectionV1(currentProjection), binding.runtimePackage)
}
