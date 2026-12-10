import { ProjectCopyText as SfForwardedCopy, captureProjectCopyParameter as sfForwardedParameter } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import type { TableSpec } from '../registry/types'

const RESOURCE_UID = /^res:v1:([a-z][a-z0-9-]{0,63}):([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i

export class ContextResourceIdentityError extends SfNativeDiagnosticError {
  constructor(public readonly code: string, message: string | SfNativeDiagnosticFragment) {
    super(message, `[context-resource:${code}] `)
    this.name = 'ContextResourceIdentityError'
  }
}

export function isPortableResourceUidV1(value: unknown, resourceKind?: string): value is string {
  if (typeof value !== 'string') return false
  const match = RESOURCE_UID.exec(value.trim())
  return match != null && (resourceKind == null || match[1] === resourceKind)
}

export function createPortableResourceUidV1(resourceKind: string): string {
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(resourceKind)) {
    throw new ContextResourceIdentityError('kind', ((sfForwardedP0) => new SfForwardedCopy("/source_f96abead8228a2d7a8f292a1",`非法 resource kind: ${sfForwardedP0}`,{p0:sfForwardedP0}))(sfForwardedParameter(resourceKind)))
  }
  if (typeof globalThis.crypto?.randomUUID !== 'function') {
    throw new ContextResourceIdentityError('random', new SfForwardedCopy("/source_a972f650ce7195d5b3009cd0",'当前运行环境不支持 crypto.randomUUID()'))
  }
  return `res:v1:${resourceKind}:${globalThis.crypto.randomUUID()}`
}

/** Stamps only PROJECT_TABLES-declared resources and rejects caller-supplied fake identities. */
export function stampResourceIdentityV1(
  spec: Pick<TableSpec, 'name' | 'resourceIdentity'>,
  row: Record<string, unknown>,
): void {
  const identity = spec.resourceIdentity
  if (!identity) return
  const existing = row[identity.field]
  if (existing == null || existing === '') {
    row[identity.field] = createPortableResourceUidV1(identity.resourceKind)
    return
  }
  if (!isPortableResourceUidV1(existing, identity.resourceKind)) {
    throw new ContextResourceIdentityError(
      'invalid',
      ((sfForwardedP02,sfForwardedP1,sfForwardedP2) => new SfForwardedCopy("/source_2c14a8c24c3edd706e390aa5",`${sfForwardedP02}.${sfForwardedP1} 不是 ${sfForwardedP2} 的 portable UID`,{p0:sfForwardedP02,p1:sfForwardedP1,p2:sfForwardedP2}))(sfForwardedParameter(spec.name),sfForwardedParameter(identity.field),sfForwardedParameter(identity.resourceKind)),
    )
  }
}
