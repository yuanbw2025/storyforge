import { expect, it } from 'vitest'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import {
  textAdventureQualityScopeSafeIssueV1, textAdventureQualityReviewBatchCoverageViolationsV1,
  textAdventureQualityExecutableRecommendationV1,
} from '../../src/lib/product-production/text-adventure-quality'

it('keeps scope decisions stable across all six repair languages', async () => {
  const coverage = {
    scope: 'act-1' as const,
    supplementalAssignmentRule: 'bundle-entry-index-modulo-three' as const,
    allSceneKeys: ['scene.001', 'scene.002', 'scene.005', 'scene.009', 'scene.010'],
    sceneKeys: ['scene.001', 'scene.002'],
    allEndingKeys: ['ending.001'],
    endingKeys: [],
    ownedChoiceKeys: ['choice.001'],
    choiceTargetByKey: {
      'choice.001': 'scene.005',
      'choice.009': 'scene.010',
    },
    ownedDecisionKeys: ['decision.001'],
    decisionEchoSceneKeysByKey: {
      'decision.001': ['scene.005'],
      'decision.009': ['scene.010'],
    },
    ownedOptionKeys: ['option.001.a'],
    optionEchoSceneKeysByKey: {
      'option.001.a': ['scene.005'],
      'option.009.a': ['scene.010'],
    },
    objectiveKeys: ['objective.001', 'objective.009'],
    ownedObjectiveKeys: ['objective.001'],
    alternativeKeys: ['alternative.001.a', 'alternative.009.a'],
    ownedAlternativeKeys: ['alternative.001.a'],
    allSupplementalEntryKeys: ['side-1', 'side-3', 'ambient-1'],
    ownedSupplementalEntryKeys: ['side-1', 'ambient-1'],
    allSupplementalStageKeys: ['side-1.stage-1', 'side-3.stage-1', 'ambient-1.stage-1'],
    ownedSupplementalStageKeys: ['side-1.stage-1', 'ambient-1.stage-1'],
  }
  const issue = {
    artifactKey: 'content.narrative',
    detail: '[owningKey=scene.001] 真实但非本幕边界的 scene.009 开场动作不足。',
    recommendation: '重写 scene.009 的 openingBeat。',
  }
  const choice = {
    detail: '[owningKey=choice.005] 当前选择文案与目标节点开场不一致。',
    recommendation: '将 choice.005 的 label 与 description 改为等待批准；同时把 targetNodeKey 改为 scene.009。',
  }
  const outputs = new Set<string>()
  for (const lang of ['zh-CN','en','fr','de','it','es'] as const) {
    await prepareProjectCopyLocale(lang)
    const violations = textAdventureQualityReviewBatchCoverageViolationsV1([issue], coverage, lang)
    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('scene.009')
    const safe = textAdventureQualityScopeSafeIssueV1(issue, coverage, lang)
    expect(safe.detail).toContain('[owningKey=scene.001]')
    expect(safe.detail).not.toContain('scene.009')
    expect(safe.recommendation).toContain('scene.001')
    expect(textAdventureQualityReviewBatchCoverageViolationsV1([safe], coverage, lang)).toEqual([])
    const invalid = {...issue, detail: 'scene.009'}
    expect(textAdventureQualityScopeSafeIssueV1(invalid, coverage, lang)).toBe(invalid)
    const fix = textAdventureQualityExecutableRecommendationV1(choice, lang)
    expect(fix).toContain('choice.005')
    expect(fix).not.toContain('scene.009')
    expect(fix).toContain('targetNodeKey')
    outputs.add(fix)
  }
  expect(outputs.size).toBe(6)
  expect(issue.detail).toContain('scene.009')
  expect(textAdventureQualityReviewBatchCoverageViolationsV1([issue], coverage))
    .toEqual(['act-1 审查把批次外内容当作返修目标:scene.009'])
}, 60000)
