import { promptUiNotice, promptUiFailure, promptUiText, usePromptLibraryTranslation } from '../../../i18n/use-prompt-library'
import { translatePromptUi } from '../../../i18n/prompt-library'
import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2, Sparkles, ThumbsUp, ThumbsDown, Loader2 } from 'lucide-react'
import { useAIStream } from '../../../hooks/useAIStream'
import { useAIConfigStore } from '../../../stores/ai-config'
import { aiProviderAllowsEmptyKey, isAIConfigReady } from '../../../lib/ai/config-readiness'
import { resolveRequestConfig, type StreamResult } from '../../../lib/ai/client'
import type { PromptTemplate, PromptExample } from '../../../lib/types/prompt'
import { useDialog } from '../../shared/Dialog'
import { useToast } from '../../shared/Toast'

interface Props {
  template: PromptTemplate
  onChange: (edit: (current: NonNullable<PromptTemplate['examples']>) => NonNullable<PromptTemplate['examples']>) => void
  readOnly?: boolean
}

/**
 * 模板编辑器中的"示例 / 反例"区。
 * 用户可以：
 *  - 手动添加示例（粘贴优秀输出/避免输出）
 *  - 让 AI 自动生成几条示例（基于当前模板的 systemPrompt 反推）
 *  - 删除示例
 *
 * 示例会自动被 prompt-engine 拼到 user prompt 末尾作为 few-shot 参考。
 */
export default function PromptExamplesEditor({ template, onChange, readOnly }: Props) {
  const { lang, pt } = usePromptLibraryTranslation()
  const dialog = useDialog()
  const toast = useToast()
  const ai = useAIStream()
  const stop = ai.stop
  const aiConfig = useAIConfigStore(s => s.config)
  const [generatingFor, setGeneratingFor] = useState<'good' | 'bad' | null>(null)
  const mounted = useRef(false)
  const activeOperation = useRef<object | null>(null)
  const latest = useRef({ template, onChange, readOnly })
  latest.current = { template, onChange, readOnly }

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (activeOperation.current) {
        activeOperation.current = null
        stop()
      }
    }
  }, [stop])

  const ownsTemplate = (source: PromptTemplate) => mounted.current && !latest.current.readOnly
    && latest.current.template.id === source.id
    && latest.current.template.moduleKey === source.moduleKey

  const examples = template.examples || {}
  const good = examples.good || []
  const bad = examples.bad || []

  const addManual = async (kind: 'good' | 'bad') => {
    if (readOnly) return
    const source = template
    const text = await dialog.prompt({
      title: promptUiText(kind === 'good' ? 'addGood' : 'addBad'),
      message: promptUiText('pasteExample'),
      placeholder: promptUiText('pastePlaceholder'),
    })
    if (!text || !text.trim() || !ownsTemplate(source)) return
    const ex: PromptExample = {
      id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      text: text.trim(),
      source: 'system',
      rating: kind === 'good' ? 5 : 1,
      createdAt: Date.now(),
    }
    latest.current.onChange(current => ({ ...current, [kind]: [...(current[kind] ?? []), ex] }))
  }

  const remove = (kind: 'good' | 'bad', id: string) => {
    if (readOnly) return
    onChange(current => ({ ...current, [kind]: (current[kind] ?? []).filter(e => e.id !== id) }))
  }

  /** 让 AI 自动生成示例：用 meta-prompt 让 AI 基于模板生成 2 条示例 */
  const generateWithAI = async (kind: 'good' | 'bad') => {
    if (readOnly || activeOperation.current) return
    const effectiveConfig = resolveRequestConfig(aiConfig, { category: 'prompt.examples' }).config
    if (!isAIConfigReady(effectiveConfig)) {
      toast.error(promptUiNotice(effectiveConfig.provider === 'codex' ? 'apiCodex' : aiProviderAllowsEmptyKey(effectiveConfig.provider) ? 'apiLocal' : 'apiKey'))
      return
    }
    const operation = {}
    const source = template
    activeOperation.current = operation
    setGeneratingFor(kind)
    const isCurrent = () => activeOperation.current === operation && ownsTemplate(source)

    const taskLocale = lang
    try {
      const metaPrompt = translatePromptUi(taskLocale, kind === 'good' ? 'examplesPositive' : 'examplesNegative',
        kind === 'good' ? { system: source.systemPrompt, user: source.userPromptTemplate } : { system: source.systemPrompt })
      const streamResult: StreamResult = {}
      const result = await ai.start([
        { role: 'system', content: translatePromptUi(taskLocale, 'examplesSystem') },
        { role: 'user', content: metaPrompt },
      ], undefined, { formalEntryId: 'prompt.examples.generate', category: 'prompt.examples' }, undefined, streamResult)
      if (!isCurrent()) return
      if (streamResult.completion !== 'complete') {
        toast.error(promptUiNotice('incompleteExamples'))
        return
      }
      // 解析输出
      const parts = result.split(/===EXAMPLE===/i).map(s => s.trim()).filter(Boolean)
      const newExamples: PromptExample[] = parts.slice(0, 3).map(t => ({
        id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text: t,
        source: 'ai-generated',
        rating: kind === 'good' ? 4 : 2,
        createdAt: Date.now(),
      }))
      if (newExamples.length === 0) {
        toast.error(promptUiNotice('unrecognizedExamples'))
      } else {
        latest.current.onChange(current => ({ ...current, [kind]: [...(current[kind] ?? []), ...newExamples] }))
        toast.info(promptUiNotice(kind === 'good' ? 'addedGood' : 'addedBad', { count: newExamples.length }))
      }
    } catch (e) {
      if (isCurrent()) toast.error(promptUiFailure('generationFailed', e))
    } finally {
      if (mounted.current && activeOperation.current === operation) {
        activeOperation.current = null
        setGeneratingFor(null)
        ai.reset()
      }
    }
  }

  const stopGenerating = () => {
    if (!activeOperation.current) return
    activeOperation.current = null
    ai.stop()
    setGeneratingFor(null)
    toast.info(promptUiNotice('stoppedExamples'))
  }

  const renderList = (kind: 'good' | 'bad') => {
    const list = kind === 'good' ? good : bad
    const Icon = kind === 'good' ? ThumbsUp : ThumbsDown
    const colorClass = kind === 'good' ? 'text-success' : 'text-error'
    const bgClass = kind === 'good' ? 'bg-success/5 border-success/20' : 'bg-error/5 border-error/20'
    const label = pt(kind === 'good' ? 'good' : 'bad')
    const isGenerating = generatingFor === kind

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Icon className={`w-3.5 h-3.5 ${colorClass}`} />
            <span className="text-sm font-medium text-text-primary">
              {label} <span className="text-text-muted text-xs">({list.length.toLocaleString(lang)})</span>
            </span>
          </div>
          {!readOnly && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => { void addManual(kind) }}
                className="flex items-center gap-1 px-2 py-1 text-xs text-text-secondary hover:text-text-primary hover:bg-bg-hover rounded"
                title={pt('manualTitle')}
              >
                <Plus className="w-3 h-3" /> {pt('manual')}
              </button>
              <button
                onClick={() => generateWithAI(kind)}
                disabled={isGenerating || ai.isStreaming}
                className="flex items-center gap-1 px-2 py-1 text-xs text-accent hover:bg-accent/10 rounded disabled:opacity-50"
                title={pt('generateTitle')}
              >
                {isGenerating
                  ? <Loader2 className="w-3 h-3 animate-spin" />
                  : <Sparkles className="w-3 h-3" />}
                {pt('generate')}
              </button>
            </div>
          )}
        </div>

        {list.length === 0 ? (
          <p className={`text-xs text-text-muted py-2 px-3 border border-dashed border-border rounded ${bgClass}`}>
            {pt('noExamples', { kind: label })}{!readOnly ? pt('addExamplesHelp') : ''}
          </p>
        ) : (
          <div className="space-y-1.5">
            {list.map(ex => (
              <div key={ex.id} className={`px-2 py-1.5 border rounded text-xs ${bgClass}`}>
                <div className="flex items-start gap-2">
                  <pre className="flex-1 whitespace-pre-wrap text-text-primary font-sans line-clamp-3" title={ex.text}>
                    {ex.text}
                  </pre>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <span className="text-[10px] text-text-muted">
                      {ex.source === 'ai-generated' ? '🤖' : ex.source === 'user-marked' ? '👤' : '✍️'}
                    </span>
                    {!readOnly && (
                      <button
                        aria-label={pt('remove')}
                        onClick={() => remove(kind, ex.id)}
                        className="p-0.5 text-text-muted hover:text-error"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="bg-bg-surface border border-border rounded-xl p-4">
      <div className="flex items-baseline justify-between mb-3">
        <label className="text-sm font-medium text-text-primary">
           {pt('examplesHeading')} <span className="text-text-muted text-xs">{pt('examplesHint')}</span>
        </label>
        <span className="text-xs text-text-muted">
          {pt('examplesSources')}
        </span>
        {generatingFor && (
          <button onClick={stopGenerating} className="text-xs text-text-secondary hover:text-text-primary">
            {pt('stop')}
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {renderList('good')}
        {renderList('bad')}
      </div>
      {ai.tokenUsage && !ai.isStreaming && (
        <div className="mt-2 text-[10px] text-text-muted">
          {pt('tokenUsage', { input: ai.tokenUsage.inputTokens.toLocaleString(lang), output: ai.tokenUsage.outputTokens.toLocaleString(lang) })}
        </div>
      )}
      <p className="mt-3 text-xs text-text-muted">
        {pt('exampleTip')}
      </p>
    </div>
  )
}
