import { saveFile } from '../../../lib/platform/save-file'
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { STORY_CORE_CONTENT_METHODS, STORY_CORE_MODE_METHODS, storyCoreMethodFlags } from '../../../lib/creation/story-core-content-skill'
import { useState, useEffect, useMemo, useRef } from 'react'
import {
  Save, Trash2, Copy, Download, CheckCircle2, Lock, Plus, X,
} from 'lucide-react'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../../../lib/ai/prompt-engine'
import { getPromptPreviewVars } from '../../../lib/ai/prompt-preview-vars'
import { encodePromptTemplateExchange } from '../../../lib/ai/prompt-template-exchange'
import type { PromptTemplate, PromptModuleKey, PromptParameter } from '../../../lib/types/prompt'
import PromptParametersEditor from './PromptParametersEditor'
import PromptExamplesEditor from './PromptExamplesEditor'
import { useDialog } from '../../shared/Dialog'
import { useToast } from '../../shared/Toast'
import { translate } from '../../../i18n'
import { PROMPT_MODULE_LABELS } from '../../../i18n/prompt-library-labels'
import { promptUiFailure, promptUiNotice, promptUiText, usePromptLibraryTranslation } from '../../../i18n/use-prompt-library'


interface Props {
  androidNovel?: boolean
  template: PromptTemplate | null
  onChanged: () => void
  onDeleted: () => void
}

export default function PromptTemplateEditor({ androidNovel, template, onChanged, onDeleted }: Props) {
  const dialog = useDialog()
  const toast = useToast()
  const { lang, pt } = usePromptLibraryTranslation()
  const moduleLabels = PROMPT_MODULE_LABELS.map(option => ({ ...option, label: 'fullLabel' in option ? pt(option.fullLabel) : pt('moduleLabel', { group: pt(option.group), task: 'pending' in option ? pt('pendingTask', { task: pt(option.task) }) : pt(option.task) }) }))
  const saveTemplate = usePromptStore(s => s.saveTemplate)
  const cloneTemplate = usePromptStore(s => s.cloneTemplate)
  const setActive = usePromptStore(s => s.setActive)
  const deleteTemplate = usePromptStore(s => s.deleteTemplate)

  // 本地编辑状态（draft），只在选中模板变化时同步
  const [draft, setDraft] = useState<PromptTemplate | null>(template)
  const [storyField, setStoryField] = useState('concept')
  const [storyMode, setStoryMode] = useState('create')
  const [dirty, setDirty] = useState(false)
  const [baseModuleKey, setBaseModuleKey] = useState(template?.moduleKey)
  const draftRef = useRef(draft)
  draftRef.current = draft

  useEffect(() => {
    if (draftRef.current?.id === template?.id && dirty) return
    setDraft(template)
    setDirty(false)
    setBaseModuleKey(template?.moduleKey)
  }, [template?.id, lang]) // eslint-disable-line react-hooks/exhaustive-deps -- Refresh clean language views; never overwrite an unsaved author draft.

  // 实时预览（draft 即使没保存也能看效果）
  const preview = useMemo(() => {
    if (!draft) return null
    try {
      const previewVars: Record<string, string | number> = { ...getPromptPreviewVars(lang), ...(draft.moduleKey === 'story.generate' ? { ...storyCoreMethodFlags(storyField, storyMode), dimension: storyField, generationMode: storyMode, currentValue: translate(lang, 'promptPreview.fieldOriginal') } : {}) }
      for (const binding of draft.variableBindings ?? []) {
        if (previewVars[binding.variable] == null || previewVars[binding.variable] === '') {
          previewVars[binding.variable] = translate(lang, 'promptPreview.bindingExample', { label: binding.label })
        }
      }
      return renderPrompt(draft, previewVars, { parameterValues: draft.moduleKey === 'story.generate' ? {} : undefined, locale: lang })
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) }
    }
  }, [draft, storyField, storyMode, lang])

  if (!template || !draft || template.id !== draft.id) {
    return (
      <div className="h-full flex items-center justify-center text-text-muted text-sm">
        {pt('chooseTemplate')}
      </div>
    )
  }

  const isSystem = template.scope === 'system'
  const isActive = template.isActive

  /** 字段更新 helper */
  const update = (patch: Partial<PromptTemplate> | ((current: PromptTemplate) => Partial<PromptTemplate>)) => {
    const editingId = draft.id
    if (draftRef.current?.id !== editingId) return
    setDraft(current => current && current.id === editingId
      ? { ...current, ...(typeof patch === 'function' ? patch(current) : patch) }
      : current)
    setDirty(true)
  }

  const handleSave = async () => {
    if (!draft.id || baseModuleKey === undefined) return
    const savedDraft = draft
    try {
      await saveTemplate(savedDraft, { expectedModuleKey: baseModuleKey })
      if (draftRef.current?.id !== savedDraft.id) return
      setBaseModuleKey(savedDraft.moduleKey)
      if (draftRef.current === savedDraft) setDirty(false)
      onChanged()
      if (baseModuleKey !== savedDraft.moduleKey) toast.info(promptUiNotice('moved'))
    } catch (cause) {
      toast.error(promptUiFailure('saveFailed', cause))
    }
  }

  const handleClone = async () => {
    if (!draft.id) return
    try {
      const newId = await cloneTemplate(draft.id)
      onChanged()
      toast.success(promptUiNotice('cloned', { id: newId }))
    } catch (cause) { toast.error(promptUiFailure('cloneFailed', cause)) }
  }

  const handleSetActive = async () => {
    if (!draft.id || baseModuleKey === undefined) return
    if (draft.moduleKey !== baseModuleKey) {
      toast.error(promptUiNotice('saveModuleFirst'))
      return
    }
    try {
      await setActive(draft.id, { expectedModuleKey: baseModuleKey })
      onChanged()
    } catch (cause) {
      toast.error(promptUiFailure('activateFailed', cause))
    }
  }

  const handleDelete = async () => {
    if (!draft.id) return
    const ok = await dialog.confirm({
      title: promptUiText('deleteTitle', { name: draft.name }),
      message: promptUiText('irreversible'),
      confirmText: promptUiText('remove'),
      tone: 'danger',
    })
    if (!ok) return
    try {
      await deleteTemplate(draft.id)
      onDeleted()
      onChanged()
    } catch (cause) { toast.error(promptUiFailure('deleteFailed', cause)) }
  }

  const handleExport = async () => {
    try {
      const blob = new Blob([encodePromptTemplateExchange([draft])], { type: 'application/json' })
      if (androidNovel) {
        await saveFile(blob, draft.name.replace(/[\\/:*?"<>|\s]+/g, '_') + '.json')
        return
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${draft.name.replace(/\s+/g, '_')}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (cause) {
      toast.error(promptUiFailure('exportFailed', cause))
    }
  }

  /** 变量列表的增删 */
  const addVariable = async () => {
    const name = (await dialog.prompt({
      title: promptUiText('addVariable'),
      message: promptUiText('variableRules'),
      placeholder: 'variable_name',
    }))?.trim()
    if (!name || !/^[a-zA-Z0-9_]+$/.test(name)) return
    if (draft.variables.includes(name)) return
    update({ variables: [...draft.variables, name] })
  }
  const removeVariable = (name: string) => {
    update({ variables: draft.variables.filter(v => v !== name) })
  }

  return (
    <div className="p-5 space-y-4">
      {/* Meta + 操作 */}
      <div className="bg-bg-surface border border-border rounded-xl p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            {isSystem ? (
              <div className="min-w-0 space-y-1">
                <div className="flex items-start gap-2">
                  <Lock className="w-4 h-4 mt-0.5 shrink-0 text-text-muted" />
                  <h3 className="min-w-0 break-words text-base font-semibold text-text-primary">{draft.name}</h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-warning/15 text-warning">{pt('system')}</span>
                  {draft.isDefault && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/15 text-accent">★ {pt('default')}</span>
                  )}
                  {isActive && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-success/15 text-success">{pt('active')}</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={draft.name}
                  onChange={e => update({ name: e.target.value })}
                  className="flex-1 px-2 py-1 bg-bg-base border border-border rounded text-base font-semibold text-text-primary focus:outline-none focus:border-accent"
                />
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-info/15 text-info">{pt('mine')}</span>
                {isActive && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-success/15 text-success">{pt('active')}</span>
                )}
              </div>
            )}
            <p className="mt-1 text-xs text-text-secondary">
              {isSystem ? draft.description : (
                <input
                  type="text"
                  value={draft.description}
                  onChange={e => update({ description: e.target.value })}
                  placeholder={pt('descriptionPlaceholder')}
                  className="w-full px-2 py-1 bg-bg-base border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              )}
            </p>
          </div>
        </div>

        {/* moduleKey 选择 */}
        <div className="flex items-center gap-2 text-xs">
          <label className="text-text-secondary flex-shrink-0">{pt('module')}</label>
          {isSystem ? (
            <span className="text-text-primary">{moduleLabels.find(o => o.value === draft.moduleKey)?.label || draft.moduleKey}</span>
          ) : (
            <select
              aria-label={pt('module')}
              value={draft.moduleKey}
              onChange={e => update({ moduleKey: e.target.value as PromptModuleKey })}
              className="flex-1 px-2 py-1 bg-bg-base border border-border rounded text-text-primary focus:outline-none focus:border-accent"
            >
              {moduleLabels.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          )}
        </div>

        {(draft.moduleKey === 'chapter.content' || draft.moduleKey === 'chapter.continue') && (
          <div className="flex items-center gap-2 text-xs">
            <label className="text-text-secondary flex-shrink-0">{pt('continuity')}</label>
            <select
              value={draft.continuityMode ?? 'inherit'}
              onChange={e => update({
                continuityMode: e.target.value as PromptTemplate['continuityMode'],
              })}
              disabled={isSystem}
              className="flex-1 px-2 py-1 bg-bg-base border border-border rounded text-text-primary disabled:opacity-60"
            >
              <option value="inherit">{pt('inherit')}</option>
              <option value="required">{pt('required')}</option>
              <option value="off">{pt('off')}</option>
            </select>
          </div>
        )}

        {/* 操作按钮 */}
        <div className="flex flex-wrap gap-2 pt-1">
          {!isSystem && (
            <button
              onClick={handleSave}
              disabled={!dirty}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-accent text-bg-base text-sm rounded hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Save className="w-3.5 h-3.5" /> {pt('save')}{dirty && ' *'}
            </button>
          )}
          {!isActive && (
            <button
              onClick={handleSetActive}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-success/10 text-success text-sm rounded hover:bg-success/20"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> {pt('activate')}
            </button>
          )}
          <button
            onClick={handleClone}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-hover text-text-primary text-sm rounded hover:bg-bg-elevated"
          >
            <Copy className="w-3.5 h-3.5" /> {pt('clone')}
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-hover text-text-primary text-sm rounded hover:bg-bg-elevated"
          >
            <Download className="w-3.5 h-3.5" /> {pt('export')}
          </button>
          {!isSystem && (
            <button
              onClick={handleDelete}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-error/10 text-error text-sm rounded hover:bg-error/20 ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" /> {pt('remove')}
            </button>
          )}
        </div>
      </div>

      {/* System Prompt */}
      <div className="bg-bg-surface border border-border rounded-xl p-4">
        <label className="block text-sm font-medium text-text-primary mb-2">{pt('systemPrompt')}</label>
        <textarea
          aria-label={pt('systemPrompt')}
          value={draft.systemPrompt}
          onChange={e => update({ systemPrompt: e.target.value })}
          readOnly={isSystem}
          rows={8}
          className={`w-full px-3 py-2 bg-bg-base border border-border rounded text-sm text-text-primary font-mono focus:outline-none focus:border-accent resize-y ${
            isSystem ? 'opacity-70 cursor-not-allowed' : ''
          }`}
        />
      </div>

      {/* User Prompt Template */}
      <div className="bg-bg-surface border border-border rounded-xl p-4">
        <div className="flex flex-col gap-1 mb-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <label className="text-sm font-medium text-text-primary">{pt('userPrompt')}</label>
          <span className="text-xs text-text-muted">
             {pt('supports')} <code className="px-1 bg-bg-base rounded">{'{{var}}'}</code>  {pt('and')} <code className="px-1 bg-bg-base rounded">{<SfProjectMessage id="/source_efb6737236b51b39e58c5aaa" />}</code>
          </span>
        </div>
        <textarea
          aria-label={pt('userPrompt')}
          value={draft.userPromptTemplate}
          onChange={e => update({ userPromptTemplate: e.target.value })}
          readOnly={isSystem}
          rows={12}
          className={`w-full px-3 py-2 bg-bg-base border border-border rounded text-sm text-text-primary font-mono focus:outline-none focus:border-accent resize-y ${
            isSystem ? 'opacity-70 cursor-not-allowed' : ''
          }`}
        />
      </div>

      {/* 可调参数 */}
      <PromptParametersEditor
        parameters={draft.parameters || []}
        onChange={(params: PromptParameter[]) => update({ parameters: params })}
        readOnly={isSystem}
      />

      {/* 示例 / 反例 (P15) */}
      <PromptExamplesEditor
        key={`${template.id}:${template.scope}:${template.moduleKey}:${draft.moduleKey}`}
        template={draft}
        onChange={(editExamples) => update(current => ({ examples: editExamples(current.examples ?? {}) }))}
        readOnly={isSystem}
      />

      {/* 变量列表 */}
      <div className="bg-bg-surface border border-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-text-primary">{pt('declaredVariables')}</label>
          {!isSystem && (
            <button
              onClick={addVariable}
              className="flex items-center gap-1 px-2 py-1 text-xs bg-bg-hover text-text-primary rounded hover:bg-bg-elevated"
            >
              <Plus className="w-3 h-3" /> {pt('add')}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {draft.variables.length === 0 && (
            <span className="text-xs text-text-muted">{pt('none')}</span>
          )}
          {draft.variables.map(v => (
            <span
              key={v}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-accent/10 text-accent rounded"
            >
              {v}
              {!isSystem && (
                <button aria-label={pt('remove')} onClick={() => removeVariable(v)} className="hover:text-error">
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      </div>

      {draft.variableBindings?.length ? (
        <div className="bg-bg-surface border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-text-primary">{pt('bindings')}</label>
            {draft.assetId && <span className="text-xs font-mono text-accent">{draft.assetId}</span>}
          </div>
          <div className="space-y-2">
            {draft.variableBindings.map(binding => (
              <div key={binding.variable} className="border-b border-border/60 pb-2 last:border-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <code className="text-accent">{binding.variable}</code>
                  <span className="text-text-primary">{binding.label}</span>
                  {binding.required && <span className="text-error">{pt('mandatory')}</span>}
                  {binding.manual && <span className="text-text-muted">{pt('manualAllowed')}</span>}
                </div>
                <div className="mt-1 flex flex-wrap gap-1 text-[10px] text-text-secondary">
                  {binding.workField && (
                    <span className="px-1.5 py-0.5 bg-bg-base rounded">{pt('workField', { field: binding.workField })}</span>
                  )}
                  {binding.sourceKeys?.map(sourceKey => (
                    <span key={sourceKey} className="px-1.5 py-0.5 bg-bg-base rounded">{pt('contextSource', { source: sourceKey })}</span>
                  ))}
                  {!binding.workField && !binding.sourceKeys?.length && (
                    <span className="px-1.5 py-0.5 bg-bg-base rounded">{pt('manualInput')}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {draft.moduleKey === 'story.generate' && <div className="flex gap-2 text-sm">
        <label> {pt('previewField')} <select aria-label={pt('previewFieldAria')} value={storyField} onChange={event => setStoryField(event.target.value)}>{Object.keys(STORY_CORE_CONTENT_METHODS).map(key => <option key={key}>{key}</option>)}</select></label>
        <label> {pt('previewAction')} <select aria-label={pt('previewActionAria')} value={storyMode} onChange={event => setStoryMode(event.target.value)}>{Object.keys(STORY_CORE_MODE_METHODS).map(key => <option key={key}>{key}</option>)}</select></label>
      </div>}
      {/* 实时预览 */}
      <div className="bg-bg-surface border border-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-text-primary">{pt('preview')}</label>
          <span className="text-xs text-text-muted">{pt('previewUpdates')}</span>
        </div>
        {preview && 'error' in preview ? (
          <div role="alert" className="text-error text-sm">{pt('renderFailed', { detail: pt('unknownFailure') })}<details><summary>{translate(lang, 'startup.diagnostics')}</summary><pre data-i18n-original-diagnostic="prompt-preview">{preview.error}</pre></details></div>
        ) : preview ? (
          <div className="space-y-2">
            {preview.messages.map((m, i) => (
              <div key={i} className="border border-border rounded">
                <div className="px-3 py-1 bg-bg-base text-xs text-text-secondary border-b border-border">
                  {m.role === 'system' ? pt('previewSystem') : pt('previewUser')}
                </div>
                <pre className="px-3 py-2 text-xs text-text-primary whitespace-pre-wrap font-mono max-h-64 overflow-y-auto">
                  {m.content}
                </pre>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
