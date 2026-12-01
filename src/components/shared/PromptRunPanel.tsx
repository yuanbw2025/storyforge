import { getModelCapacityLimitsV1 } from '../../lib/ai/model-capacity'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, RotateCcw, Save, Settings2 } from 'lucide-react'
import { usePromptStore } from '../../stores/prompt'
import { useAIConfigStore } from '../../stores/ai-config'
import type { PromptModuleKey, PromptParameter, PromptTemplate } from '../../lib/types/prompt'
import { resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { usePromptLibraryTranslation, promptUiFailure, promptUiNotice, promptUiText } from '../../i18n/use-prompt-library'
import { PromptUiError } from '../../i18n/prompt-failure'
import { promptParameterValue, validatePromptParameterLabels } from '../../lib/ai/prompt-parameter-labels'
import type { LangCode } from '../../i18n/catalog'
import { useDialog } from './Dialog'
import { useToast } from './Toast'
import PromptFailure from './PromptFailure'

// Several field panels can mount after a hot update resets the in-memory
// store. Share one initialization so they do not seed the database in parallel.
let promptStoreRead: Promise<void> | null = null
function readPromptStore(): Promise<void> {
  return promptStoreRead ??= usePromptStore.getState().init().finally(() => { promptStoreRead = null })
}

interface Props {
  moduleKey: PromptModuleKey
  parameterValues: Record<string, unknown>
  onParamChange: (next: Record<string, unknown>) => void
  systemOverride: string | null
  onSystemOverrideChange: (next: string | null) => void
  userOverride: string | null
  onUserOverrideChange: (next: string | null) => void
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** A missing Work-bound template must never fall back to a global selection. */
  configuration?: {
    template: PromptTemplate | null
    mode: 'follow-default' | 'bound'
    choices: readonly PromptTemplate[]
    loading: boolean
    saving: boolean
    error: string
    failure?: unknown
    onSelect: (template: PromptTemplate) => Promise<void>
    onFollowDefault: () => Promise<void>
    onSaveAs: (name: string) => Promise<void>
    onRetry: () => Promise<void>
    onTemperatureChange: (temperature: number) => Promise<void>
  }
}

function viewTemplate(template: PromptTemplate | undefined, locale: LangCode) {
  try { return { template: template ? resolveBuiltinPrompt(template, locale) : null, failure: undefined as unknown } }
  catch (failure) { return { template: null, failure } }
}

/** Runtime overrides only. Language changes never write parameters, drafts or saved versions. */
export default function PromptRunPanel({
  moduleKey, parameterValues, onParamChange, systemOverride, onSystemOverrideChange,
  userOverride, onUserOverrideChange, defaultOpen = false, open: controlledOpen, onOpenChange, configuration,
}: Props) {
  const { lang, pt } = usePromptLibraryTranslation()
  const dialog = useDialog()
  const toast = useToast()
  const templates = usePromptStore(s => s.templates)
  const loaded = usePromptStore(s => s.loaded)
  const saveTemplate = usePromptStore(s => s.saveTemplate)
  const aiConfig = useAIConfigStore(s => s.config)
  const [loadFailure, setLoadFailure] = useState<{ cause: unknown } | null>(null)
  const [readAttempt, setReadAttempt] = useState(0)
  const controlled = configuration !== undefined
  useEffect(() => {
    if (controlled || loaded) return
    let active = true
    setLoadFailure(null)
    void readPromptStore().catch(cause => { if (active) setLoadFailure({ cause }) })
    return () => { active = false }
  }, [controlled, loaded, readAttempt])
  const globalTemplate = templates.find(t => t.moduleKey === moduleKey && t.scope === 'user' && t.isActive)
    ?? templates.find(t => t.moduleKey === moduleKey && t.scope === 'system' && t.isActive)
    ?? templates.find(t => t.moduleKey === moduleKey)
  // A saved Work snapshot is actual content, not a display-only global template lookup.
  const view = configuration ? { template: configuration.template, failure: configuration.failure ?? (configuration.error ? new Error(configuration.error) : undefined) }
    : !loaded ? { template: null, failure: loadFailure ? new PromptUiError('globalTemplateReadFailed', undefined, loadFailure.cause) : undefined }
      : viewTemplate(globalTemplate, lang)
  const tpl = view.template
  const choices = configuration?.choices.filter(t => t.id != null && t.moduleKey === moduleKey).map(original => ({ original, ...viewTemplate(original, lang) }))
  const [internalOpen, setInternalOpen] = useState(defaultOpen)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const current = useRef({ moduleKey, templateId: tpl?.id, parameterValues, systemOverride, userOverride, onParamChange, onSystemOverrideChange, onUserOverrideChange })
  current.current = { moduleKey, templateId: tpl?.id, parameterValues, systemOverride, userOverride, onParamChange, onSystemOverrideChange, onUserOverrideChange }
  const open = controlledOpen ?? internalOpen
  const setOpen = (next: boolean) => { if (controlledOpen === undefined) setInternalOpen(next); onOpenChange?.(next) }
  const perform = (operation: () => Promise<void>) => { void operation().catch(cause => toast.error(promptUiFailure('configurationFailed', cause))) }

  if (!tpl) return <div className="text-xs text-text-muted px-3 py-2 bg-bg-elevated rounded">
    {view.failure !== undefined ? <PromptFailure cause={view.failure} /> : configuration || !loaded ? <p role="status">{pt(configuration ? 'configurationLoading' : 'globalTemplatesLoading')}</p> : <PromptFailure cause={new PromptUiError('missingModuleTemplate', { module: moduleKey })} />}
    {configuration && <button onClick={() => perform(configuration.onRetry)} className="mt-1 text-accent">{pt('retryRead')}</button>}
    {!controlled && !loaded && loadFailure && <button type="button" onClick={() => setReadAttempt(value => value + 1)} className="mt-1 text-accent">{pt('retryRead')}</button>}
  </div>

  const params = tpl.parameters ?? []
  let parameterFailure: unknown
  try { for (const parameter of params) validatePromptParameterLabels(parameter, lang) }
  catch (cause) { parameterFailure = cause }
  const dirty = Object.keys(parameterValues).length > 0 || systemOverride != null || userOverride != null
  const handleSaveAs = async () => {
    // Capture actual text, canonical values and the owner callback before the dialog awaits.
    const captured = current.current
    const template = structuredClone(tpl)
    const values = structuredClone(parameterValues)
    const controlledSave = configuration?.onSaveAs
    const name = await dialog.prompt({ title: promptUiText('saveAsTitle'), defaultValue: pt('customizedName', { name: template.name }), placeholder: promptUiText('templateNamePlaceholder') })
    if (!name) return
    if (controlledSave) { await controlledSave(name); return }
    const now = Date.now()
    await saveTemplate({
      ...template, id: undefined, parentId: template.id, name, scope: 'user', isActive: false, createdAt: now, updatedAt: now,
      systemPrompt: captured.systemOverride ?? template.systemPrompt,
      userPromptTemplate: captured.userOverride ?? template.userPromptTemplate,
      parameters: template.parameters?.map(parameter => ({ ...parameter, default: values[parameter.key] !== undefined ? values[parameter.key] as PromptParameter['default'] : parameter.default })),
    })
    const live = current.current
    if (mounted.current && Object.keys(captured).every(key => live[key as keyof typeof live] === captured[key as keyof typeof captured])) {
      captured.onParamChange({}); captured.onSystemOverrideChange(null); captured.onUserOverrideChange(null)
    }
    toast.success(promptUiNotice('savedAs', { name }))
  }
  const handleReset = () => { onParamChange({}); onSystemOverrideChange(null); onUserOverrideChange(null) }

  return <div className="bg-bg-elevated border border-border rounded-lg text-xs">
    <button onClick={() => setOpen(!open)} aria-expanded={open} className="w-full flex items-center justify-between gap-2 px-3 py-2 hover:bg-bg-hover transition-colors text-left">
      <div className="flex flex-wrap min-w-0 items-center gap-2 break-words">
        <Settings2 className="w-3.5 h-3.5 text-text-secondary shrink-0" />
        <span className="text-text-secondary">{pt('currentTemplate')}</span><span className="text-text-primary font-medium break-words">{tpl.name}</span>
        {configuration && <span className="text-text-muted">{pt(configuration.mode === 'bound' ? 'versionBound' : 'versionDefault')}</span>}
        {configuration?.saving && <span className="text-text-muted" role="status">{pt('saving')}</span>}
        {dirty && <span className="px-1.5 py-0.5 rounded bg-warning/15 text-warning text-[10px]">{pt('temporaryChanges')}</span>}
      </div>
      {open ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
    </button>
    {configuration && view.failure !== undefined && <div className="px-3 pb-2"><PromptFailure cause={view.failure} /><button className="mt-1 text-accent" onClick={() => perform(configuration.onRetry)}>{pt('retryDiscard')}</button></div>}
    {open && <div className="border-t border-border p-3 space-y-3">
      {configuration && <label className="flex flex-wrap items-center gap-2 text-text-secondary">{pt('templateVersion')}
        <select aria-label={pt('templateVersionAria')} value={configuration.mode === 'bound' ? 'bound-current' : 'follow-default'} disabled={configuration.loading || configuration.saving}
          onChange={event => {
            const selected = event.target.value
            if (selected === 'follow-default') perform(configuration.onFollowDefault)
            else if (selected !== 'bound-current') {
              const template = choices?.find(t => String(t.original.id) === selected)?.template
              if (template) perform(() => configuration.onSelect(template))
            }
          }} className="min-w-0 flex-1 bg-bg-base border border-border rounded px-2 py-1">
          <option value="follow-default">{pt('followLatest')}</option>
          {configuration.mode === 'bound' && <option value="bound-current">{pt('savedVersion', { name: tpl.name })}</option>}
          {choices?.map(({ original, template }) => <option key={original.id} value={original.id} disabled={!template}>{template ? pt('templateChoice', { scope: pt(original.scope === 'user' ? 'mine' : 'builtins'), name: template.name }) : pt('missingModuleTemplate', { module: original.assetId ?? String(original.id) })}</option>)}
        </select>
      </label>}
      {configuration && <label className="flex flex-wrap items-center gap-2 text-text-secondary">{pt('temperature')}
        <input aria-label={pt('temperatureAria')} type="number" min={0} max={2} step={0.1} disabled={configuration.saving} value={tpl.modelOverride?.temperature ?? aiConfig.temperature}
          onChange={event => { const value = event.currentTarget.value; if (event.currentTarget.validity.valid && value !== '') perform(() => configuration.onTemperatureChange(Number(value))) }} className="w-20 bg-bg-base border border-border rounded px-2 py-1" />
      </label>}
      {parameterFailure !== undefined ? <PromptFailure cause={parameterFailure} /> : params.length === 0 ? <p className="text-text-muted">{pt('noAdjustableParameters')}</p> : <div className="space-y-2">
        {params.map(parameter => <ParamControl key={parameter.key} param={parameter} value={parameterValues[parameter.key]} onChange={value => onParamChange({ ...parameterValues, [parameter.key]: value })} />)}
      </div>}
      <details className="border-t border-border pt-2" open={showAdvanced} onToggle={event => setShowAdvanced(event.currentTarget.open)}>
        <summary className="cursor-pointer text-text-secondary hover:text-text-primary">{pt('advancedPrompt')}</summary>
        <div className="mt-2 space-y-2">
          <div><div className="flex items-center justify-between gap-2 mb-1"><span className="text-text-muted">{pt('systemPrompt')}</span>{systemOverride != null && <button onClick={() => onSystemOverrideChange(null)} className="text-accent hover:underline">{pt('restore')}</button>}</div>
            <textarea aria-label={pt('systemPrompt')} value={systemOverride ?? tpl.systemPrompt} onChange={event => onSystemOverrideChange(event.target.value)} rows={4} className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-text-primary font-mono text-[11px] resize-y focus:outline-none focus:border-accent" />
          </div>
          <div><div className="flex items-center justify-between gap-2 mb-1"><span className="text-text-muted">{pt('userPrompt')}</span>{userOverride != null && <button onClick={() => onUserOverrideChange(null)} className="text-accent hover:underline">{pt('restore')}</button>}</div>
            <textarea aria-label={pt('userPrompt')} value={userOverride ?? tpl.userPromptTemplate} onChange={event => onUserOverrideChange(event.target.value)} rows={5} className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-text-primary font-mono text-[11px] resize-y focus:outline-none focus:border-accent" />
          </div>
        </div>
      </details>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
        <button onClick={() => configuration ? perform(configuration.onFollowDefault) : handleReset()} disabled={configuration ? configuration.saving || (!dirty && configuration.mode === 'follow-default') : !dirty} className="flex items-center gap-1 text-text-secondary hover:text-text-primary disabled:opacity-40"><RotateCcw className="w-3 h-3 shrink-0" />{pt(configuration ? 'restoreFollowing' : 'reset')}</button>
        <button onClick={() => { void handleSaveAs().catch(cause => toast.error(promptUiFailure('saveFailed', cause))) }} disabled={configuration ? configuration.saving : !dirty} className="flex items-center gap-1 px-2 py-1 bg-accent/10 text-accent rounded hover:bg-accent/20 disabled:opacity-40"><Save className="w-3 h-3 shrink-0" />{pt('saveMine')}</button>
      </div>
    </div>}
  </div>
}

function ParamControl({ param, value, onChange }: { param: PromptParameter; value: unknown; onChange: (value: unknown) => void }) {
  const { lang, pt } = usePromptLibraryTranslation()
  const aiConfig = useAIConfigStore(s => s.config)
  const isAutoEnabled = param.optional && value === undefined && param.default !== undefined
  const enabled = !param.optional || isAutoEnabled || (value !== undefined && value !== '')
  const shown = value !== undefined && value !== '' ? value : param.default
  // Existing model-capacity conversion; production word/character units are governed separately.
  const sliderMax = param.maxFromModelOutput ? Math.max(param.min ?? 0, Math.round((getModelCapacityLimitsV1(aiConfig).maxOutput * 1.5) / 100) * 100) : param.max
  return <div className="flex flex-wrap items-center gap-2">
    {param.optional && <input type="checkbox" checked={enabled} onChange={event => onChange(event.target.checked ? param.default : '')} className="accent-accent shrink-0" title={pt(enabled ? 'disableParameter' : 'enableParameter', { name: param.label })} aria-label={pt(enabled ? 'disableParameter' : 'enableParameter', { name: param.label })} />}
    <label className={`w-28 max-w-[40%] break-words shrink-0 ${enabled ? 'text-text-secondary' : 'text-text-muted line-through'}`}>{param.label}</label>
    {param.type === 'select' && <select aria-label={param.label} value={String(shown)} onChange={event => onChange(event.target.value)} disabled={!enabled} className="min-w-0 flex-1 px-2 py-1 bg-bg-base border border-border rounded text-text-primary disabled:opacity-50 focus:outline-none focus:border-accent">
      {!param.options?.includes(String(shown)) && <option value={String(shown)}>{String(shown)}</option>}
      {(param.options ?? []).map(option => <option key={option} value={option}>{String(promptParameterValue(param, option, lang))}</option>)}
    </select>}
    {param.type === 'slider' && <><input type="range" aria-label={pt('sliderAria', { name: param.label })} min={param.min} max={sliderMax} step={param.step ?? 1} value={Math.min(Number(shown), Number(sliderMax))} onChange={event => onChange(Number(event.target.value))} disabled={!enabled} className="min-w-0 flex-1 accent-accent disabled:opacity-50" />
      <input type="number" aria-label={param.label} min={param.min} step={param.step ?? 1} value={Number(shown)} onChange={event => onChange(Number(event.target.value))} disabled={!enabled} className={`w-16 px-1 py-0.5 text-right bg-bg-base border border-border rounded disabled:opacity-50 focus:outline-none focus:border-accent ${enabled ? 'text-text-primary' : 'text-text-muted'}`} /></>}
    {param.type === 'number' && <input type="number" aria-label={param.label} min={param.min} max={param.max} step={param.step ?? 1} value={Number(shown)} onChange={event => onChange(Number(event.target.value))} disabled={!enabled} className="min-w-0 flex-1 px-2 py-1 bg-bg-base border border-border rounded text-text-primary disabled:opacity-50 focus:outline-none focus:border-accent" />}
    {param.type === 'text' && <input type="text" aria-label={param.label} value={String(shown)} onChange={event => onChange(event.target.value)} disabled={!enabled} className="min-w-0 flex-1 px-2 py-1 bg-bg-base border border-border rounded text-text-primary disabled:opacity-50 focus:outline-none focus:border-accent" />}
    {param.type === 'boolean' && <input type="checkbox" aria-label={param.label} checked={Boolean(shown)} onChange={event => onChange(event.target.checked)} disabled={!enabled} className="accent-accent disabled:opacity-50" />}
    {param.description && <span className="text-text-muted text-[10px]" title={param.description}>ⓘ</span>}
  </div>
}
