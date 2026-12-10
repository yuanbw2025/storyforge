import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useMemo, useState } from 'react'
import { Check, Loader2, MessageSquareText, Save, Sparkles, Wrench } from 'lucide-react'
import { buildStyleCalibrationPrompt } from '../../lib/ai/adapters/style-adapter'
import { resolveRequestConfig } from '../../lib/ai/client'
import { executeRegisteredAIEntryV1 } from '../../lib/agent/formal-ai-entry'
import { getAIConfigRequiredMessage, isAIConfigReady } from '../../lib/ai/config-readiness'
import {
  formatStyleCalibrationFeedback,
  formatStyleFewShotPairs,
  parseStyleCalibrationFeedback,
  parseStyleRevisionPairs,
} from '../../lib/style/style-learning'
import type { StyleCalibrationVerdict, UserStyleProfile } from '../../lib/types/user-style'
import { useAIConfigStore } from '../../stores/ai-config'
import { useUserStyleStore } from '../../stores/user-style'
import { useToast } from '../shared/Toast'


interface Props {
  projectId: number
  profile: UserStyleProfile
}

export default function StyleCalibrationPanel({ projectId, profile }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const aiConfig = useAIConfigStore(state => state.config)
  const captureRevisionPair = useUserStyleStore(state => state.captureRevisionPair)
  const addCalibrationFeedback = useUserStyleStore(state => state.addCalibrationFeedback)
  const toast = useToast()
  const [sourceText, setSourceText] = useState('')
  const [resultText, setResultText] = useState('')
  const [feedbackNote, setFeedbackNote] = useState('')
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const revisionPairs = useMemo(
    () => formatStyleFewShotPairs(parseStyleRevisionPairs(profile.revisionPairs)),
    [profile.revisionPairs],
  )
  const calibrationFeedback = useMemo(
    () => formatStyleCalibrationFeedback(parseStyleCalibrationFeedback(profile.calibrationFeedback)),
    [profile.calibrationFeedback],
  )
  const hasChangedResult = !!sourceText.trim()
    && !!resultText.trim()
    && sourceText.trim() !== resultText.trim()

  const generate = async () => {
    if (!sourceText.trim() || running) return
    const effectiveConfig = resolveRequestConfig(aiConfig, { category: 'style.calibrate' }).config
    if (!isAIConfigReady(effectiveConfig)) {
      setError(getAIConfigRequiredMessage(effectiveConfig))
      return
    }
    setRunning(true)
    setError(null)
    try {
      const messages = buildStyleCalibrationPrompt({
        profile: profile.profile,
        revisionPairs,
        calibrationFeedback,
        sourceText: sourceText.trim(),
      })
      const output = await executeRegisteredAIEntryV1('style.calibration.preview', messages, aiConfig, {
        category: 'style.calibrate',
        projectId,
      })
      if (!output.trim()) {
        setError('AI 未返回校准稿，请重试。')
        return
      }
      setResultText(output.trim())
    } catch (generateError) {
      console.error('[StyleCalibration] 生成失败:', generateError)
      setError(generateError instanceof Error ? generateError.message : '生成失败，请重试。')
    } finally {
      setRunning(false)
    }
  }

  const recordFeedback = async (verdict: StyleCalibrationVerdict) => {
    if (!resultText.trim()) return
    setError(null)
    try {
      await addCalibrationFeedback(projectId, {
        verdict,
        note: feedbackNote,
        sourceText,
        resultText,
      })
      toast.success(verdict === 'closer' ? {render:renderSfFeedback(new SfFeedbackText("/source_af8b7cde49b86e03fa9a8384",'已记录：更接近你的风格'))} : {render:renderSfFeedback(new SfFeedbackText("/source_55065902372e8decb1a57309",'已记录：仍需调整'))})
    } catch (feedbackError) {
      setError(`反馈保存失败：${feedbackError instanceof Error ? feedbackError.message : String(feedbackError)}`)
    }
  }

  const savePair = async () => {
    if (!hasChangedResult) return
    setError(null)
    try {
      const pair = await captureRevisionPair(projectId, {
        chapterTitle: '互动校准样本',
        beforeText: sourceText,
        afterText: resultText,
        authorNote: feedbackNote,
      })
      if (!pair) return
      toast.success({render:renderSfFeedback(new SfFeedbackText("/source_bc3a2c1325fb33d117b807cc",'已保存改前/改后样本；下次重新学习画像时会优先参考'))})
    } catch (pairError) {
      setError(`样本保存失败：${pairError instanceof Error ? pairError.message : String(pairError)}`)
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-bg-surface p-4">
      <div>
        <h3 className="flex items-center gap-1.5 text-sm font-medium text-text-primary"><SfProjectMessage id="/source_7a1b81b48ad2f65fe64d2f10" params={{p0: (<Wrench className="h-4 w-4 text-accent" />)}} /></h3>
        <p className="mt-1 text-[11px] leading-5 text-text-muted">
          <SfProjectMessage id="/source_006d10f3e18756d08d8e400b" /></p>
      </div>

      {!profile.profile.trim() && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_b4c4146311f051da0a226839" /></p>}
      <textarea
        value={sourceText}
        onChange={event => setSourceText(event.target.value)}
        rows={6}
        placeholder={sfProjectCopy.text("/source_336fc775cf9e804818fa83ee")}
        className="w-full resize-y rounded border border-border bg-bg-base px-3 py-2 text-sm leading-relaxed text-text-secondary focus:border-accent focus:outline-none"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_d1e31e7c42710ad77401407b" params={{p0: (sourceText.length.toLocaleString())}} /></span>
        <button
          type="button"
          onClick={() => { void generate() }}
          disabled={running || !sourceText.trim()}
          className="inline-flex items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {running
            ? <><SfProjectMessage id="/source_e32f5b0aff8722bdf8ee50ab" params={{p0: (<Loader2 className="h-3.5 w-3.5 animate-spin" />)}} /></>
            : <><SfProjectMessage id="/source_c21a8ef41630d785e9baa759" params={{p0: (<Sparkles className="h-3.5 w-3.5" />)}} /></>}
        </button>
      </div>

      {error && <p className="rounded bg-error/10 p-2 text-xs text-error">{error}</p>}

      {resultText && (
        <div className="space-y-2 border-t border-border pt-3">
          <label className="text-xs font-medium text-text-secondary" htmlFor="style-calibration-result">
            <SfProjectMessage id="/source_fa85909b07a81f01eb42e157" /></label>
          <textarea
            id="style-calibration-result"
            value={resultText}
            onChange={event => setResultText(event.target.value)}
            rows={7}
            className="w-full resize-y rounded border border-accent/30 bg-accent/5 px-3 py-2 text-sm leading-relaxed text-text-secondary focus:border-accent focus:outline-none"
          />
          <div className="flex items-center gap-1.5 text-xs font-medium text-text-secondary"><SfProjectMessage id="/source_0eaa0411d56ee7e8ae6c9a68" params={{p0: (<MessageSquareText className="h-3.5 w-3.5" />)}} /></div>
          <input
            value={feedbackNote}
            onChange={event => setFeedbackNote(event.target.value)}
            placeholder={sfProjectCopy.text("/source_6a5f97c788f8373e47ad2de0")}
            className="w-full rounded border border-border bg-bg-base px-2.5 py-1.5 text-xs text-text-secondary focus:border-accent focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => { void recordFeedback('closer') }}
              className="inline-flex items-center gap-1 rounded bg-success/15 px-2.5 py-1.5 text-xs font-medium text-success hover:bg-success/25"
            ><SfProjectMessage id="/source_503177063921a825e9ed47cb" params={{p0: (<Check className="h-3.5 w-3.5" />)}} /></button>
            <button
              type="button"
              onClick={() => { void recordFeedback('needs-adjustment') }}
              className="inline-flex items-center gap-1 rounded bg-warning/15 px-2.5 py-1.5 text-xs font-medium text-warning hover:bg-warning/25"
            ><SfProjectMessage id="/source_bc95417e93266af35ac69181" params={{p0: (<Wrench className="h-3.5 w-3.5" />)}} /></button>
            <button
              type="button"
              onClick={() => { void savePair() }}
              disabled={!hasChangedResult}
              className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
            ><SfProjectMessage id="/source_03eaee853836fcfd3a73ffc3" params={{p0: (<Save className="h-3.5 w-3.5" />)}} /></button>
          </div>
        </div>
      )}
    </div>
  )
}
