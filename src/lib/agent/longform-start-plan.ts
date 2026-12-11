import type { MasterAgentPlan } from './orchestrator'
import type { LangCode } from '../../i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../i18n/project-copy'
import type { OutlineNode, WorkspaceScope } from '../types'
import { readOwnedRows } from '../workspace/scope'
import { walkOutlineChaptersInCanonicalOrder } from '../outline/canonical-outline-walk'
import { parseAuthorOrdinalV1 } from './author-intent'

/** A visible proposal only. Each prerequisite uses the existing outline Skill
 * and must be adopted before the following task can read it. No placeholder
 * Canon, full-book outline, character or world generation is created here. */
export async function prepareLongformStartProposalV1(
  plan: MasterAgentPlan,
  scope: WorkspaceScope,
  worldGroupId: number | null,
  locale: LangCode,
): Promise<MasterAgentPlan> {
  if (plan.tasks.length !== 1 || plan.tasks[0].skillId !== 'prose.generate') return plan
  const nodes = await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
  if (
    walkOutlineChaptersInCanonicalOrder(nodes).chapters.some(
      (item) => (item.worldGroupId ?? null) === worldGroupId,
    )
  )
    return plan
  const volumes = nodes.filter(
    (node) =>
      node.type === 'volume' && node.parentId === null && (node.worldGroupId ?? null) === worldGroupId,
  )
  const prose = plan.tasks[0]
  await prepareProjectCopyLocale(locale)
  const copy = projectCopyTranslator(locale)
  const ordinal = prose.instruction.match(/第\s*([零〇一二两三四五六七八九十百千\d]+)\s*章/)
  if (ordinal && parseAuthorOrdinalV1(ordinal[1]) !== 1) {
    return {
      ...plan,
      tasks: [],
      summary: copy.text("/source_06a0db531e6d86abcbb5d4b4", {p0: `${ordinal[1]}`}),
    }
  }
  const prefix = `start-${prose.id}`.slice(0, 50)
  const volumeId = `${prefix}-volume`
  const chapterId = `${prefix}-chapter`
  const authorGoal = copy.text("/source_cfc94620e2fc13971bdb675e", {p0: `${prose.instruction}`})
  return {
    ...plan,
    summary:
      copy.text("/source_dfeb0126b935d8ccfdf0a8e1"),
    workflow: {
      version: 1,
      workflowId: 'staged-author-confirmed',
      reasonCodes: ['outline-prose-confirmation-barrier', 'multiple-explicit-domains'],
    },
    tasks: [
      ...(!volumes.length
        ? [
            {
              id: volumeId,
              agentId: 'outline' as const,
              skillId: 'outline.volumes' as const,
              instruction: copy.text("/source_d22ff40f99ae9d9c135f41c4", {p0: `${authorGoal}`}),
              dependsOn: [],
              ...(prose.requestContext ? { requestContext: prose.requestContext } : {}),
            },
          ]
        : []),
      {
        id: chapterId,
        agentId: 'outline',
        skillId: 'outline.chapters',
        instruction: copy.text("/source_28128eb83468aaed1809ef5f", {p0: `${authorGoal}`}),
        dependsOn: volumes.length ? [] : [volumeId],
        ...(prose.requestContext ? { requestContext: prose.requestContext } : {}),
      },
      { ...prose, dependsOn: [chapterId] },
    ],
  }
}
