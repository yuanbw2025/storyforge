import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { isTextAdventurePlaytestAssessmentComplete } from '../product-production/playtest-assessment'
import type { TextAdventureHumanPlaytestAssessmentV1 } from '../product-production/quality-receipts'

export interface McpProductPlaytestAttestation {
  confirmed: boolean
  participantLabel: string
  assessment: TextAdventureHumanPlaytestAssessmentV1
}

type Review = McpToolArguments['storyforge_product_production_playtest_confirm']['review']

export function isMcpProductPlaytestConfirmed(review: Review, attestation?: McpProductPlaytestAttestation) {
  return attestation?.confirmed === true && (review.kind === 'main-route' ||
    Boolean(attestation.participantLabel.trim()) && isTextAdventurePlaytestAssessmentComplete(attestation.assessment))
}
