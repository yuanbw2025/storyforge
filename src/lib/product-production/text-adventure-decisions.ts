import type { ProductProductionReviewArtifactV1 } from './service'

interface SourceDecisionDisplayV1 {
  decision: 'ready-with-private-additions' | 'blocked'
  gaps: string[]
  privateAdditions: Array<{ key: string; title: string; rationale: string }>
}

export function sourceDecisionDisplay(
  artifacts: ProductProductionReviewArtifactV1[],
): SourceDecisionDisplayV1 | null {
  const artifact = artifacts.find(item => item.artifactKey === 'content.source-sufficiency')
  if (!artifact?.payload || typeof artifact.payload !== 'object' || Array.isArray(artifact.payload)) return null
  const row = artifact.payload as Record<string, unknown>
  if (row.decision !== 'ready-with-private-additions' && row.decision !== 'blocked') return null
  const gaps = Array.isArray(row.gaps) ? row.gaps.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const gap = value as Record<string, unknown>
    return typeof gap.description === 'string' ? [gap.description] : []
  }) : []
  const privateAdditions = Array.isArray(row.privateAdditions) ? row.privateAdditions.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const addition = value as Record<string, unknown>
    return typeof addition.key === 'string' && typeof addition.title === 'string'
      && typeof addition.rationale === 'string'
      ? [{ key: addition.key, title: addition.title, rationale: addition.rationale }]
      : []
  }) : []
  return { decision: row.decision, gaps, privateAdditions }
}

interface MediaAnchorDisplayV1 {
  style: string
  palette: string[]
  compositionRules: string[]
  continuityRules: string[]
  characterAnchors: Array<{
    characterKey: string
    name: string
    role: string
    identity: string
    visualAnchor: string
    palette: string[]
    requirementArtifactKeys: string[]
    hardConstraints: string[]
  }>
  assetRequirements: Array<{
    artifactKey: string
    mediaKind: string
    sceneTag: string
    beatKey: string
  }>
}

export function mediaAnchorDisplay(
  artifacts: ProductProductionReviewArtifactV1[],
): MediaAnchorDisplayV1 | null {
  const artifact = artifacts.find(item => item.artifactKey === 'media.visual-bible')
  if (!artifact?.payload || typeof artifact.payload !== 'object' || Array.isArray(artifact.payload)) return null
  const row = artifact.payload as Record<string, unknown>
  if (typeof row.style !== 'string' || !Array.isArray(row.palette)
    || !Array.isArray(row.compositionRules) || !Array.isArray(row.continuityRules)
    || !Array.isArray(row.characterAnchors) || !Array.isArray(row.assetRequirements)) return null
  const characterAnchors = row.characterAnchors.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const anchor = value as Record<string, unknown>
    return typeof anchor.characterKey === 'string' && typeof anchor.name === 'string'
      && typeof anchor.role === 'string' && typeof anchor.identity === 'string'
      && typeof anchor.visualAnchor === 'string' && Array.isArray(anchor.palette)
      && Array.isArray(anchor.requirementArtifactKeys) && Array.isArray(anchor.hardConstraints)
      ? [{
          characterKey: anchor.characterKey,
          name: anchor.name,
          role: anchor.role,
          identity: anchor.identity,
          visualAnchor: anchor.visualAnchor,
          palette: anchor.palette.filter((color): color is string => typeof color === 'string'),
          requirementArtifactKeys: anchor.requirementArtifactKeys.filter((key): key is string => typeof key === 'string'),
          hardConstraints: anchor.hardConstraints.filter((rule): rule is string => typeof rule === 'string'),
        }]
      : []
  })
  const assetRequirements = row.assetRequirements.flatMap(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const requirement = value as Record<string, unknown>
    return typeof requirement.artifactKey === 'string' && typeof requirement.mediaKind === 'string'
      && typeof requirement.sceneTag === 'string' && typeof requirement.beatKey === 'string'
      ? [{
          artifactKey: requirement.artifactKey, mediaKind: requirement.mediaKind,
          sceneTag: requirement.sceneTag, beatKey: requirement.beatKey,
        }] : []
  })
  return {
    style: row.style,
    palette: row.palette.filter((color): color is string => typeof color === 'string'),
    compositionRules: row.compositionRules.filter((rule): rule is string => typeof rule === 'string'),
    continuityRules: row.continuityRules.filter((rule): rule is string => typeof rule === 'string'),
    characterAnchors,
    assetRequirements,
  }
}
