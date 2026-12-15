import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { AuthoringNodeTemplate } from './contracts'

export type AuthoringDomainActionIdV1 =
  | 'worldview-field-copilot'
  | 'story-core-field-copilot'
  | 'character-profile-copilot'
  | 'character-supplement-copilot'
  | 'character-relationship-durable'
  | 'story-arc-copilot'
  | 'outline-copilot'
  | 'detailed-outline-copilot'
  | 'prose-copilot'
  | 'prose-quality-review-durable'
  | 'prose-quality-revision-durable'
  | 'chapter-organization-durable'
  | 'fact-extraction-durable'

export interface FormalAuthoringDomainActionBindingV1 {
  version: 1
  mode: 'formal-domain-action'
  actionId: AuthoringDomainActionIdV1
  skillId: string
  adoptionBoundary: string
}

export interface ExperimentalAuthoringDraftBindingV1 {
  version: 1
  mode: 'experimental-draft'
  actionId: 'generic-draft-generation'
  skillId: null
  adoptionBoundary: 'candidate-only'
}

export type AuthoringDomainActionBindingV1 =
  | FormalAuthoringDomainActionBindingV1
  | ExperimentalAuthoringDraftBindingV1

const FORMAL_EXACT = new Map<string, Omit<FormalAuthoringDomainActionBindingV1, 'version' | 'mode'>>([
  ['chapter.quality-review', {
    actionId: 'prose-quality-review-durable',
    skillId: 'prose.quality-review',
    adoptionBoundary: 'read-only-report',
  }],
  ['chapter.quality-revision', {
    actionId: 'prose-quality-revision-durable',
    skillId: 'prose.quality-revise',
    adoptionBoundary: 'adoptQualityRevisionV1',
  }],
  ['character.profile', {
    actionId: 'character-profile-copilot',
    skillId: 'character.create',
    adoptionBoundary: 'adoptCharacterCopilotCandidate',
  }],
  ['character.relation', {
    actionId: 'character-relationship-durable',
    skillId: 'character.relationships',
    adoptionBoundary: 'adoptCharacterRelationshipCandidateV1',
  }],
  ['story.arc', {
    actionId: 'story-arc-copilot',
    skillId: 'outline.story-arcs',
    adoptionBoundary: 'adoptRestoredStoryArcCandidate',
  }],
  ['continuity.storyline', {
    actionId: 'story-arc-copilot',
    skillId: 'outline.story-arcs',
    adoptionBoundary: 'adoptRestoredStoryArcCandidate',
  }],
  ['outline.volume', {
    actionId: 'outline-copilot',
    skillId: 'outline.volumes',
    adoptionBoundary: 'adoptRestoredOutlineCandidate',
  }],
  ['outline.chapter', {
    actionId: 'outline-copilot',
    skillId: 'outline.chapters',
    adoptionBoundary: 'adoptRestoredOutlineCandidate',
  }],
  ['outline.plan', {
    actionId: 'detailed-outline-copilot',
    skillId: 'outline.details',
    adoptionBoundary: 'adoptChapterOutlineWorkshopResult',
  }],
  ['chapter.prose', {
    actionId: 'prose-copilot',
    skillId: 'prose.generate',
    adoptionBoundary: 'adoptRestoredProseCandidate',
  }],
  ['chapter.organize', {
    actionId: 'chapter-organization-durable',
    skillId: 'prose.organize',
    adoptionBoundary: 'adoptChapterOrganizationSelection',
  }],
  ['continuity.fact', {
    actionId: 'fact-extraction-durable',
    skillId: 'prose.organize',
    adoptionBoundary: 'adoptFactCandidates',
  }],
])

const STORY_FIELDS = new Set([
  'story.logline', 'story.concept', 'story.theme', 'story.conflict',
  'story.pattern', 'story.main-plot', 'story.sub-plots',
])

/**
 * ARCH-06 single source of truth: maps a visual node to the same domain action,
 * Skill and adoption boundary used by the step-by-step product. It does not
 * contain prompts or persistence logic.
 */
export function authoringDomainActionBindingV1(
  template: Pick<AuthoringNodeTemplate, 'id' | 'capability'>,
): AuthoringDomainActionBindingV1 | null {
  if (template.capability !== 'generate-field' && template.capability !== 'generate-collection') return null
  const exact = FORMAL_EXACT.get(template.id)
  if (exact) return { version: 1, mode: 'formal-domain-action', ...exact }
  if (template.id.startsWith('world.')) return {
    version: 1,
    mode: 'formal-domain-action',
    actionId: 'worldview-field-copilot',
    skillId: 'world-origin.worldview-field',
    adoptionBoundary: 'adoptRestoredWorldviewFieldCandidate',
  }
  if (STORY_FIELDS.has(template.id)) return {
    version: 1,
    mode: 'formal-domain-action',
    actionId: 'story-core-field-copilot',
    skillId: 'world-origin.story-core',
    adoptionBoundary: 'adoptRestoredStoryCoreCandidate',
  }
  if (template.id.startsWith('character.field.')) return {
    version: 1,
    mode: 'formal-domain-action',
    actionId: 'character-supplement-copilot',
    skillId: 'character.supplement',
    adoptionBoundary: 'adoptRestoredCharacterSupplementCandidateV1',
  }
  return {
    version: 1,
    mode: 'experimental-draft',
    actionId: 'generic-draft-generation',
    skillId: null,
    adoptionBoundary: 'candidate-only',
  }
}

export function assertOfficialAuthoringGraphUsesFormalActionsV1(input: {
  templateId: string
  nodes: Array<{ templateId: string }>
  catalog: ReadonlyMap<string, AuthoringNodeTemplate>
}): void {
  const gaps: string[] = []
  for (const node of input.nodes) {
    const template = input.catalog.get(node.templateId)
    if (!template) {
      gaps.push(`${node.templateId}:missing-template`)
      continue
    }
    const binding = authoringDomainActionBindingV1(template)
    if (binding?.mode === 'experimental-draft') gaps.push(`${node.templateId}:experimental-draft`)
  }
  if (gaps.length) {
    throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_4bab63fb575d56766262efa8", `[node-same-source] 官方模板 ${sfErrorP0} 含未同源节点:${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(input.templateId)}`, `${(gaps.join('、'))}`)
  }
}
