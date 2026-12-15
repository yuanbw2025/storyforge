import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { formatNarrativeCanonContextV1 } from './narrative-context-text'
import { db } from '../db/schema'
import { PROJECT_TABLES } from '../registry/project-tables'
import { isPortableResourceUidV1 } from '../context-gateway/resource-uid'
import type { WorkspaceScope } from '../types/world-ownership'
import { captureNarrativeDomainV1, resolveNarrativeDomainGroupV1 } from './narrative-domain-capture'
import { projectNarrativeDomainCaptureV1 } from './narrative-domain-projection'
import { narrativeFail } from './narrative-json'

/** Authoring-only extension of the existing canonAssertions source. It reads
 * current reviewed domain data for one explicit Work/World scope, never a
 * product runtime. Product POV/permission reads remain on frozen WorldRelease.
 * No row limit or silent source expansion: assembly owns the final budget. */
export async function readNarrativeCanonContextV1(input: {
  scope: WorkspaceScope
  worldGroupId?: number | null
  translate?: RegisteredContextTranslator
}): Promise<string> {
  const t = input.translate ?? translateRegisteredContextSource
  const work = await db.works.get(input.scope.workId)
  if (!work) narrativeFail('owner', t('narrativeOwnerMissing'))
  const capture = await captureNarrativeDomainV1({ scope: input.scope, owner: { kind: 'work', workCode: work.code } })
  const selectedSourceKeys: string[] = []
  for (const spec of PROJECT_TABLES) {
    if (!spec.worldSemantic?.projector || !spec.resourceIdentity) continue
    for (const row of capture.rows.get(spec.name) ?? []) {
      if (!row.narrativeAuthorityV1) continue
      const group = resolveNarrativeDomainGroupV1(capture, spec.name, row)
      if (input.worldGroupId !== undefined && group && group.id !== input.worldGroupId) continue
      const uid = row[spec.resourceIdentity.field]
      if (!isPortableResourceUidV1(uid, spec.resourceIdentity.resourceKind)) {
        narrativeFail('source-uid', t('narrativeSourceUidMissing'))
      }
      selectedSourceKeys.push(`${spec.resourceIdentity.contextKind}:${uid}`)
    }
  }
  if (!selectedSourceKeys.length) return ''
  const projection = await projectNarrativeDomainCaptureV1(capture, { branchKey: 'canon', selectedSourceKeys })
  return formatNarrativeCanonContextV1(projection, t)
}
