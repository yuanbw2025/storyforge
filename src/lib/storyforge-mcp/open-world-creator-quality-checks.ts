import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { TextOpenWorldCreatorFullPlaytestHumanChecksV1, TextOpenWorldCreatorGrayboxHumanChecksV1,
  TextOpenWorldCreatorHumanQualityChecksV1, TextOpenWorldCreatorUpdateVerificationHumanChecksV1 } from '../open-world/creator-quality-contract'

type ChangeKind = McpToolArguments['storyforge_open_world_creator_quality_change']['change']['kind']
type Check = keyof TextOpenWorldCreatorHumanQualityChecksV1 | keyof TextOpenWorldCreatorGrayboxHumanChecksV1
  | keyof TextOpenWorldCreatorFullPlaytestHumanChecksV1 | keyof TextOpenWorldCreatorUpdateVerificationHumanChecksV1
  | 'sourceTextExcluded' | 'acceptAdvisoryRisk' | 'reviewCalibration'
export type McpCreatorQualityChecks = Partial<Record<Check, boolean>>

export const CREATOR_QUALITY_CHECKS: Record<ChangeKind, readonly Check[]> = {
  'report-issue': ['sourceTextExcluded'],
  'waive-advisory': ['acceptAdvisoryRisk'],
  calibrate: ['reviewCalibration'],
  graybox: ['refreshedAndRecovered', 'guidanceWasUnderstandable', 'narrativeExperienceReviewed', 'mediaAndFallbacksReviewed', 'allObservedProblemsReported'],
  'full-playtest': ['personallyPlayedAllRoutes', 'noAutomationOrModelProxy', 'freeInputActuallyTested', 'allObservedProblemsReported'],
  'verify-update': ['repairedBehaviorRetested', 'oldVersionStillAvailable', 'savePolicyActuallyVerified', 'noAutomationOrModelProxy'],
  finalize: ['narrativeAndGuidanceReviewed', 'regionalAndQuestVarietyReviewed', 'dialogueAndKnowledgeReviewed',
    'mediaAndAccessibilityReviewed', 'issueListComplete'],
}

export function creatorQualityChecksComplete(kind: ChangeKind, checks: McpCreatorQualityChecks) {
  return CREATOR_QUALITY_CHECKS[kind].every(key => checks[key] === true)
}
