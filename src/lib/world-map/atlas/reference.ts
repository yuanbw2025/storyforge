import { ProjectCopyError } from '../../../i18n/project-copy-value'
import type { WorkspaceScope } from '../../types'
import { parseAtlasReference, type AtlasGeometry } from './geometry'

const MAX_REFERENCE_FILE_BYTES = 2_000_000

export async function readAtlasReferenceFileV1(file: File, onBytes?: (bytes: Uint8Array) => void): Promise<AtlasGeometry> {
  if (file.size > MAX_REFERENCE_FILE_BYTES) throw new ProjectCopyError('/source_a4ac3be3b4d91db9009a0b21', '参考布局文件超过 2 MB。')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const geometry = parseAtlasReference(JSON.parse(new TextDecoder().decode(bytes)))
  onBytes?.(bytes)
  return geometry
}

export async function saveAtlasReferenceV1(
  scope: WorkspaceScope,
  node: { id: number; mapConfigJSON: string },
  reference: AtlasGeometry,
  assertCommitAuthority?: () => Promise<void>,
) {
  const { adopt, hashAdoptFieldValueV1 } = await import('../../registry/adopt')
  const atlasReference = parseAtlasReference(reference)
  const mapConfigJSON = JSON.stringify({ ...JSON.parse(node.mapConfigJSON), atlasReference })
  const result = await adopt({
    projectId: scope.projectId, scope, target: 'worldNodes', recordId: node.id, mode: 'replace',
    data: { mapConfigJSON },
    compareAndSet: {
      kind: 'record-field-value-hash', field: 'mapConfigJSON',
      expectedHash: await hashAdoptFieldValueV1(node.mapConfigJSON),
      assertCommitAuthority,
    },
  })
  return result.written.some(row => row.id === node.id && row.fields.includes('mapConfigJSON'))
}
