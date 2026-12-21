import { ProjectCopyText } from '../../i18n/project-copy-value'
import { ScreenplayMessageErrorV1, screenplayValidatorLabelV1, screenplayDiagnosticLabelV1, screenplayDiagnosticTextV1, screenplayOwnedDiagnosticParamV1 } from '../../i18n/screenplay-diagnostics'
import type {
  ScreenplayBeatCandidateV1,
  ScreenplayReviewCategoryV1,
  ScreenplayReviewIssueCandidateV1,
  ScreenplayRewritePatchCandidateV1,
  ScreenplaySceneCardCandidateV1,
} from '../types'
import { validateScreenplayBlocksV1 } from './contracts'

const KEY = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/
const BEAT_SCOPES = new Set(['act', 'sequence', 'episode'])
const REVIEW_CATEGORIES = new Set(['grounding', 'continuity', 'dramaturgy', 'format'])
const REVIEW_SEVERITIES = new Set(['critical', 'major', 'minor'])

function exactObject(value: unknown, keys: readonly string[], label: string | ProjectCopyText): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ScreenplayMessageErrorV1('msg_3a01c6cda7', { p0: screenplayValidatorLabelV1(label) })
  const actual = Object.keys(value)
  const unknown = actual.filter(key => !keys.includes(key))
  const missing = keys.filter(key => !actual.includes(key))
  if (unknown.length || missing.length) throw new ScreenplayMessageErrorV1('msg_a771342ab3', { p0: screenplayValidatorLabelV1(label), p1: String([...unknown, ...missing].join('、')) })
}

function text(value: unknown, label: string, max = 8_000): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new ScreenplayMessageErrorV1('msg_0f77c19588', { p0: screenplayDiagnosticLabelV1(label), p1: String(max) })
}

function key(value: unknown, label: string): asserts value is string {
  if (typeof value !== 'string' || !KEY.test(value)) throw new ScreenplayMessageErrorV1('msg_c9498d0f7e', { p0: screenplayDiagnosticLabelV1(label) })
}

function positive(value: unknown, label: string, max = 86_400): asserts value is number {
  if (!Number.isInteger(value) || Number(value) <= 0 || Number(value) > max) throw new ScreenplayMessageErrorV1('msg_36f2c838ef', { p0: screenplayDiagnosticLabelV1(label) })
}

function nonNegative(value: unknown, label: string): asserts value is number {
  if (!Number.isInteger(value) || Number(value) < 0) throw new ScreenplayMessageErrorV1('msg_2747e3d8ac', { p0: screenplayDiagnosticLabelV1(label) })
}

function keyArray(value: unknown, label: string, allowEmpty = false): asserts value is string[] {
  if (!Array.isArray(value) || (!allowEmpty && value.length === 0) || value.length > 500
    || value.some(item => typeof item !== 'string' || !KEY.test(item)) || new Set(value).size !== value.length) {
    throw new ScreenplayMessageErrorV1('msg_0f1b199ad6', {
      p0: screenplayDiagnosticLabelV1(label),
      p1: locale => screenplayDiagnosticTextV1(locale, allowEmpty ? 'msg_6f0318cda6' : 'msg_50f1f5b3c9'),
    })
  }
}

export const SCREENPLAY_BEAT_CANDIDATE_KEYS_V1 = [
  'stableKey', 'sectionKey', 'sectionTitle', 'scope', 'episodeNumber', 'order', 'objective',
  'conflict', 'turn', 'outcome', 'causalFactKeys', 'decisionKeys', 'sourceUnitKeys', 'estimatedSeconds',
] as const

export function assertScreenplayBeatCandidateV1(value: unknown): asserts value is ScreenplayBeatCandidateV1 {
  exactObject(value, SCREENPLAY_BEAT_CANDIDATE_KEYS_V1, new ProjectCopyText('/source_ecbcc059d8765d6deadb6361', 'Beat'))
  key(value.stableKey, 'Beat.stableKey'); key(value.sectionKey, 'Beat.sectionKey')
  text(value.sectionTitle, 'Beat.sectionTitle', 500)
  if (!BEAT_SCOPES.has(String(value.scope))) throw new ScreenplayMessageErrorV1('msg_7f8c02672b')
  positive(value.episodeNumber, 'Beat.episodeNumber', 1_000); nonNegative(value.order, 'Beat.order')
  text(value.objective, 'Beat.objective'); text(value.conflict, 'Beat.conflict'); text(value.turn, 'Beat.turn'); text(value.outcome, 'Beat.outcome')
  keyArray(value.causalFactKeys, 'Beat.causalFactKeys', true); keyArray(value.decisionKeys, 'Beat.decisionKeys')
  keyArray(value.sourceUnitKeys, 'Beat.sourceUnitKeys'); positive(value.estimatedSeconds, 'Beat.estimatedSeconds')
}

export const SCREENPLAY_SCENE_CARD_CANDIDATE_KEYS_V1 = [
  'stableKey', 'beatKey', 'episodeNumber', 'sceneNumber', 'order', 'purpose', 'conflict',
  'entryState', 'exitState', 'visibleAction', 'informationReveal', 'sourceUnitKeys', 'estimatedSeconds',
] as const

export function assertScreenplaySceneCardCandidateV1(value: unknown): asserts value is ScreenplaySceneCardCandidateV1 {
  exactObject(value, SCREENPLAY_SCENE_CARD_CANDIDATE_KEYS_V1, 'SceneCard')
  key(value.stableKey, 'SceneCard.stableKey'); key(value.beatKey, 'SceneCard.beatKey')
  positive(value.episodeNumber, 'SceneCard.episodeNumber', 1_000); positive(value.sceneNumber, 'SceneCard.sceneNumber', 10_000); nonNegative(value.order, 'SceneCard.order')
  text(value.purpose, 'SceneCard.purpose'); text(value.conflict, 'SceneCard.conflict')
  text(value.entryState, 'SceneCard.entryState'); text(value.exitState, 'SceneCard.exitState')
  text(value.visibleAction, 'SceneCard.visibleAction'); text(value.informationReveal, 'SceneCard.informationReveal')
  keyArray(value.sourceUnitKeys, 'SceneCard.sourceUnitKeys'); positive(value.estimatedSeconds, 'SceneCard.estimatedSeconds')
}

export const SCREENPLAY_REVIEW_ISSUE_CANDIDATE_KEYS_V1 = [
  'stableKey', 'category', 'severity', 'sceneKey', 'blockId', 'evidence', 'problem', 'suggestion', 'sourceUnitKeys',
] as const

export function assertScreenplayReviewIssueCandidateV1(value: unknown, expectedCategory?: ScreenplayReviewCategoryV1): asserts value is ScreenplayReviewIssueCandidateV1 {
  exactObject(value, SCREENPLAY_REVIEW_ISSUE_CANDIDATE_KEYS_V1, 'ReviewIssue')
  key(value.stableKey, 'ReviewIssue.stableKey'); key(value.sceneKey, 'ReviewIssue.sceneKey')
  if (!REVIEW_CATEGORIES.has(String(value.category)) || (expectedCategory && value.category !== expectedCategory)) throw new ScreenplayMessageErrorV1('msg_396c5c8a63')
  if (!REVIEW_SEVERITIES.has(String(value.severity))) throw new ScreenplayMessageErrorV1('msg_03ec6e7967')
  if (value.blockId !== null) key(value.blockId, 'ReviewIssue.blockId')
  text(value.evidence, 'ReviewIssue.evidence'); text(value.problem, 'ReviewIssue.problem'); text(value.suggestion, 'ReviewIssue.suggestion')
  keyArray(value.sourceUnitKeys, 'ReviewIssue.sourceUnitKeys', value.category !== 'grounding')
}

export const SCREENPLAY_REWRITE_PATCH_KEYS_V1 = ['sceneKey', 'expectedSceneRevision', 'issueKeys', 'summary', 'blocks'] as const

export function assertScreenplayRewritePatchCandidateV1(value: unknown): asserts value is ScreenplayRewritePatchCandidateV1 {
  exactObject(value, SCREENPLAY_REWRITE_PATCH_KEYS_V1, 'RewritePatch')
  key(value.sceneKey, 'RewritePatch.sceneKey'); positive(value.expectedSceneRevision, 'RewritePatch.expectedSceneRevision', Number.MAX_SAFE_INTEGER)
  keyArray(value.issueKeys, 'RewritePatch.issueKeys'); text(value.summary, 'RewritePatch.summary', 20_000)
  if (!Array.isArray(value.blocks)) throw new ScreenplayMessageErrorV1('msg_e9231780b7')
  const report = validateScreenplayBlocksV1(value.blocks as ScreenplayRewritePatchCandidateV1['blocks'])
  if (!report.valid) throw new ScreenplayMessageErrorV1('msg_4e5f73f134', { p0: screenplayOwnedDiagnosticParamV1(report.issues.filter(item => item.level === 'error')) })
}

export function assertCandidateBatchV1<T>(values: unknown, validate: (value: unknown) => asserts value is T, label: string | ProjectCopyText, allowEmpty = false, max = 500): asserts values is T[] {
  if (!Array.isArray(values) || (!allowEmpty && values.length === 0) || values.length > max) throw new ScreenplayMessageErrorV1('msg_abb22eab45', { p0: screenplayValidatorLabelV1(label) })
  values.forEach(validate)
  const keys = values.map(value => (value as { stableKey?: string }).stableKey).filter(Boolean)
  if (keys.length && new Set(keys).size !== keys.length) throw new ScreenplayMessageErrorV1('msg_a6358106df', { p0: screenplayValidatorLabelV1(label) })
}
