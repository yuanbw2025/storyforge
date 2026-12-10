import type { TextAdventureHumanPlaytestAssessmentV1 } from './quality-receipts'

export type TextAdventurePlaytestAssessmentDraft = Omit<TextAdventureHumanPlaytestAssessmentV1, 'blockingIssues'> & {
  blockingIssuesText: string
}

export function createTextAdventurePlaytestAssessmentDraft(): TextAdventurePlaytestAssessmentDraft {
  return {
    ratings: { comprehension: 0, pacing: 0, agency: 0, emotionalImpact: 0 },
    feedback: { comprehensionObstacles: '', boringMoments: '', errors: '', choiceExperience: '', endingFeedback: '' },
    blockingIssuesText: '',
    note: '',
  }
}

export function prepareTextAdventurePlaytestAssessment(draft: TextAdventurePlaytestAssessmentDraft): TextAdventureHumanPlaytestAssessmentV1 {
  const { blockingIssuesText, ...assessment } = draft
  return { ...assessment, blockingIssues: blockingIssuesText.split('\n').map(line => line.trim()).filter(Boolean) }
}

export function isTextAdventurePlaytestAssessmentComplete(assessment: Pick<TextAdventureHumanPlaytestAssessmentV1, 'ratings' | 'feedback'>) {
  return Object.values(assessment.ratings).every(value => Number.isInteger(value) && value >= 1 && value <= 5)
    && Object.values(assessment.feedback).every(value => value.trim().length > 0)
}
