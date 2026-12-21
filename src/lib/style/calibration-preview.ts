import { getLang } from '../../i18n'
import { ProjectCopyError } from '../../i18n/project-copy-value'
import { buildStyleCalibrationPrompt } from '../ai/adapters/style-adapter'
import { resolveRequestConfig } from '../ai/client'
import { getAIConfigRequiredMessage, isAIConfigReady } from '../ai/config-readiness'
import { executeRegisteredAIEntryV1 } from '../agent/formal-ai-entry'
import type { AIConfig, UserStyleProfile } from '../types'
import { formatStyleCalibrationFeedback, formatStyleFewShotPairs, parseStyleCalibrationFeedback, parseStyleRevisionPairs } from './style-learning'

export function prepareStyleCalibrationPreviewV1(profile: UserStyleProfile, sourceText: string, locale = getLang()) {
  const source = sourceText.trim()
  if (!source) throw new ProjectCopyError('/source_3d119f7c9f5fe5bee5f27d90', '请先填写待校准的文字。')
  return buildStyleCalibrationPrompt({ profile: profile.profile, sourceText: source,
    revisionPairs: formatStyleFewShotPairs(parseStyleRevisionPairs(profile.revisionPairs), undefined, locale),
    calibrationFeedback: formatStyleCalibrationFeedback(parseStyleCalibrationFeedback(profile.calibrationFeedback), undefined, locale) }, { locale })
}

export async function runStyleCalibrationPreviewV1(input: {
  projectId: number
  messages: ReturnType<typeof prepareStyleCalibrationPreviewV1>
  config: AIConfig
  signal?: AbortSignal
  assertConnection?: (config: AIConfig) => Promise<void>
}) {
  const meta = { category: 'style.calibrate' as const, projectId: input.projectId }
  const resolution = resolveRequestConfig(input.config, meta)
  if (!isAIConfigReady(resolution.config)) throw new Error(getAIConfigRequiredMessage(resolution.config))
  await input.assertConnection?.(resolution.config)
  input.signal?.throwIfAborted()
  const raw = await executeRegisteredAIEntryV1('style.calibration.preview', input.messages, input.config, {
    category: 'style.calibrate', projectId: input.projectId,
  }, input.signal, undefined, undefined, resolution)
  if (!raw.trim()) throw new ProjectCopyError('/source_d07e0d70251f3c30029ced54', 'AI 未返回校准稿，请重试。')
  return { raw, draft: raw.trim() }
}
