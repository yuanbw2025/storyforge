import { STORY_CORE_CONTENT_METHODS, STORY_CORE_MODE_METHODS, storyCoreMethodFlags } from '../../../lib/creation/story-core-content-skill'
import { INSPIRATION_PREPARATION_MODES, INSPIRATION_PREPARATION_LABELS, INSPIRATION_PREPARATION_MODULES } from '../../../lib/inspiration/preparation-contract'
import { useState, useEffect, useMemo, useRef } from 'react'
import {
  Save, Trash2, Copy, Download, CheckCircle2, Lock, Plus, X,
} from 'lucide-react'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../../../lib/ai/prompt-engine'
import { PREVIEW_VARS } from '../../../lib/ai/prompt-preview-vars'
import { encodePromptTemplateExchange } from '../../../lib/ai/prompt-template-exchange'
import type { PromptTemplate, PromptModuleKey, PromptParameter } from '../../../lib/types/prompt'
import PromptParametersEditor from './PromptParametersEditor'
import PromptExamplesEditor from './PromptExamplesEditor'
import { useDialog } from '../../shared/Dialog'
import { useToast } from '../../shared/Toast'

const ALL_MODULE_KEYS: { value: PromptModuleKey; label: string }[] = [
  { value: 'inspiration.reverse', label: '灵感 · 单世界完整反推' },
  { value: 'inspiration.reverse.multiworld', label: '灵感 · 多世界完整反推' },
  ...INSPIRATION_PREPARATION_MODES.map(mode => ({ value: INSPIRATION_PREPARATION_MODULES[mode], label: `灵感准备 · ${INSPIRATION_PREPARATION_LABELS[mode]}` })),
  { value: 'history.timeline', label: '历史 · 时间轴事件' },
  { value: 'history.event-refine', label: '完善已有历史事件' },
  { value: 'history.overview-calendar', label: '历史总述与纪年联合起草' },
  { value: 'history.keyword-content', label: '历史关键词条目创作' },
  { value: 'history.keyword-suggestions', label: '历史关键词推荐' },
  { value: 'history.overview', label: '历史 · 总述起草' },
  { value: 'history.calendar', label: '历史 · 纪年体系' },
  { value: 'worldview.dimension',         label: '世界观 · 维度生成' },
  { value: 'worldview.generate',          label: '世界观 · 完整生成（待启用）' },
  { value: 'worldview.worldbuilding',     label: '世界观 · 阶段任务' },
  { value: 'character.generate',          label: '角色 · 完整设计' },
  { value: 'character.dimension',         label: '角色 · 维度补全' },
  { value: 'character.design',            label: '角色 · 创作阶段' },
  { value: 'story.generate',              label: '故事 · 整体生成（待启用）' },
  { value: 'story.brief',                 label: '故事 · 立项简报' },
  { value: 'story.ideation',              label: '故事 · 灵感' },
  { value: 'story.positioning',           label: '故事 · 定位' },
  { value: 'story.core',                  label: '故事 · 故事核心' },
  { value: 'story.packaging',             label: '故事 · 作品包装' },
  { value: 'rules.generate',              label: '创作规则 · 单字段建议' },
  { value: 'research.method',             label: '研究考证 · 研究方法' },
  { value: 'prompt.operations',           label: 'Prompt · 管理与评测' },
  { value: 'outline.volume',              label: '大纲 · 卷级' },
  { value: 'outline.chapter',             label: '大纲 · 章节级' },
  { value: 'outline.plot',                label: '大纲 · 剧情设计' },
  { value: 'outline.structure',           label: '大纲 · 结构设计' },
  { value: 'outline.long-form',           label: '大纲 · 长篇架构' },
  { value: 'outline.short-story',         label: '大纲 · 短篇架构' },
  { value: 'outline.serialization',       label: '大纲 · 连载架构' },
  { value: 'detail.scene',                label: '细纲 · 场景（待启用）' },
  { value: 'detail.chapter-planning',     label: '细纲 · 章场规划' },
  { value: 'chapter.content',             label: '章节 · 正文生成' },
  { value: 'chapter.continue',            label: '章节 · 续写' },
  { value: 'chapter.drafting',            label: '章节 · 正文创作' },
  { value: 'chapter.continuity',          label: '章节 · 连续性' },
  { value: 'chapter.line-editing',        label: '章节 · 语言修订' },
  { value: 'chapter.memory',              label: '章节 · 连续性记忆抽取' },
  { value: 'chapter.polish',              label: '章节 · 润色' },
  { value: 'chapter.expand',              label: '章节 · 扩写' },
  { value: 'chapter.condense',            label: '章节 · 缩写' },
  { value: 'chapter.rewrite',             label: '章节 · 改写' },
  { value: 'chapter.check',               label: '章节 · 局部查漏' },
  { value: 'chapter.de-ai',               label: '章节 · 去 AI 味' },
  { value: 'review.developmental',        label: '审校 · 宏观修订' },
  { value: 'review.line-editing',         label: '审校 · 语言修订' },
  { value: 'review.reader-validation',    label: '审校 · 读者验证' },
  { value: 'foreshadow.generate',         label: '伏笔 · 建议' },
  { value: 'geography.concept-map',       label: '地理 · 概念地图 SVG' },
  { value: 'geography.image-map-prompt',  label: '地理 · 图像 Prompt' },
  { value: 'import.parse-all',            label: '导入 · 智能统一解析' },
  { value: 'import.parse-character',      label: '导入 · 角色专项解析' },
  { value: 'import.parse-worldview',      label: '导入 · 世界观专项解析' },
  { value: 'import.parse-outline',        label: '导入 · 大纲专项解析' },
  { value: 'style.learn',                 label: '文风 · 画像学习' },
  { value: 'style.calibrate',             label: '文风 · 互动校准' },
]

interface Props {
  template: PromptTemplate | null
  onChanged: () => void
  onDeleted: () => void
}

export default function PromptTemplateEditor({ template, onChanged, onDeleted }: Props) {
  const dialog = useDialog()
  const toast = useToast()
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
    setDraft(template)
    setDirty(false)
    setBaseModuleKey(template?.moduleKey)
  }, [template?.id]) // eslint-disable-line react-hooks/exhaustive-deps -- 只在切换模板时重建草稿，外部同模板刷新不能覆盖未保存编辑

  // 实时预览（draft 即使没保存也能看效果）
  const preview = useMemo(() => {
    if (!draft) return null
    try {
      const previewVars: Record<string, string | number> = { ...PREVIEW_VARS, ...(draft.moduleKey === 'story.generate' ? { ...storyCoreMethodFlags(storyField, storyMode), dimension: storyField, generationMode: storyMode, currentValue: '（此处为当前字段原文样例）' } : {}) }
      for (const binding of draft.variableBindings ?? []) {
        if (previewVars[binding.variable] == null || previewVars[binding.variable] === '') {
          previewVars[binding.variable] = `（示例：${binding.label}）`
        }
      }
      return renderPrompt(draft, previewVars, { parameterValues: draft.moduleKey === 'story.generate' ? {} : undefined })
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) }
    }
  }, [draft, storyField, storyMode])

  if (!template || !draft || template.id !== draft.id) {
    return (
      <div className="h-full flex items-center justify-center text-text-muted text-sm">
        从左侧选择一个模板查看 / 编辑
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
      if (baseModuleKey !== savedDraft.moduleKey) toast.info('已移到新模块，尚未激活；需要时请在新模块显式设为激活。')
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : '保存失败，未保存的编辑仍保留。')
    }
  }

  const handleClone = async () => {
    if (!draft.id) return
    const newId = await cloneTemplate(draft.id)
    onChanged()
    toast.success(`已克隆为「我的」模板（id=${newId}），请在左侧列表中查看。`)
  }

  const handleSetActive = async () => {
    if (!draft.id || baseModuleKey === undefined) return
    if (draft.moduleKey !== baseModuleKey) {
      toast.error('请先保存模块变更，再在新模块设为激活；未保存的编辑仍保留。')
      return
    }
    try {
      await setActive(draft.id, { expectedModuleKey: baseModuleKey })
      onChanged()
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : '激活失败，请重试。')
    }
  }

  const handleDelete = async () => {
    if (!draft.id) return
    const ok = await dialog.confirm({
      title: `删除模板「${draft.name}」？`,
      message: '此操作不可恢复。',
      confirmText: '删除',
      tone: 'danger',
    })
    if (!ok) return
    await deleteTemplate(draft.id)  // Phase 3.3: 走 store action,不直接 db.delete
    onDeleted()
    onChanged()
  }

  const handleExport = () => {
    try {
      const blob = new Blob([encodePromptTemplateExchange([draft])], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${draft.name.replace(/\s+/g, '_')}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (cause) {
      toast.error(`导出失败：${cause instanceof Error ? cause.message : String(cause)}`)
    }
  }

  /** 变量列表的增删 */
  const addVariable = async () => {
    const name = (await dialog.prompt({
      title: '新增变量',
      message: '变量名仅支持字母、数字、下划线。',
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
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-text-muted" />
                <h3 className="text-base font-semibold text-text-primary truncate">{draft.name}</h3>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-warning/15 text-warning">系统</span>
                {draft.isDefault && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/15 text-accent">★ 默认</span>
                )}
                {isActive && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-success/15 text-success">激活</span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={draft.name}
                  onChange={e => update({ name: e.target.value })}
                  className="flex-1 px-2 py-1 bg-bg-base border border-border rounded text-base font-semibold text-text-primary focus:outline-none focus:border-accent"
                />
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-info/15 text-info">我的</span>
                {isActive && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-success/15 text-success">激活</span>
                )}
              </div>
            )}
            <p className="mt-1 text-xs text-text-secondary">
              {isSystem ? draft.description : (
                <input
                  type="text"
                  value={draft.description}
                  onChange={e => update({ description: e.target.value })}
                  placeholder="模板描述..."
                  className="w-full px-2 py-1 bg-bg-base border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              )}
            </p>
          </div>
        </div>

        {/* moduleKey 选择 */}
        <div className="flex items-center gap-2 text-xs">
          <label className="text-text-secondary flex-shrink-0">所属模块</label>
          {isSystem ? (
            <span className="text-text-primary">{ALL_MODULE_KEYS.find(o => o.value === draft.moduleKey)?.label || draft.moduleKey}</span>
          ) : (
            <select
              value={draft.moduleKey}
              onChange={e => update({ moduleKey: e.target.value as PromptModuleKey })}
              className="flex-1 px-2 py-1 bg-bg-base border border-border rounded text-text-primary focus:outline-none focus:border-accent"
            >
              {ALL_MODULE_KEYS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          )}
        </div>

        {(draft.moduleKey === 'chapter.content' || draft.moduleKey === 'chapter.continue') && (
          <div className="flex items-center gap-2 text-xs">
            <label className="text-text-secondary flex-shrink-0">连续性上下文</label>
            <select
              value={draft.continuityMode ?? 'inherit'}
              onChange={e => update({
                continuityMode: e.target.value as PromptTemplate['continuityMode'],
              })}
              disabled={isSystem}
              className="flex-1 px-2 py-1 bg-bg-base border border-border rounded text-text-primary disabled:opacity-60"
            >
              <option value="inherit">继承默认注入</option>
              <option value="required">强制注入</option>
              <option value="off">关闭注入</option>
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
              <Save className="w-3.5 h-3.5" /> 保存{dirty && ' *'}
            </button>
          )}
          {!isActive && (
            <button
              onClick={handleSetActive}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-success/10 text-success text-sm rounded hover:bg-success/20"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> 设为激活
            </button>
          )}
          <button
            onClick={handleClone}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-hover text-text-primary text-sm rounded hover:bg-bg-elevated"
          >
            <Copy className="w-3.5 h-3.5" /> 克隆
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-hover text-text-primary text-sm rounded hover:bg-bg-elevated"
          >
            <Download className="w-3.5 h-3.5" /> 导出
          </button>
          {!isSystem && (
            <button
              onClick={handleDelete}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-error/10 text-error text-sm rounded hover:bg-error/20 ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" /> 删除
            </button>
          )}
        </div>
      </div>

      {/* System Prompt */}
      <div className="bg-bg-surface border border-border rounded-xl p-4">
        <label className="block text-sm font-medium text-text-primary mb-2">System Prompt</label>
        <textarea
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
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-text-primary">User Prompt 模板</label>
          <span className="text-xs text-text-muted">
            支持 <code className="px-1 bg-bg-base rounded">{'{{var}}'}</code> 和 <code className="px-1 bg-bg-base rounded">{'{{#if var}}...{{/if}}'}</code>
          </span>
        </div>
        <textarea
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
          <label className="text-sm font-medium text-text-primary">声明的变量（自描述用，不影响渲染）</label>
          {!isSystem && (
            <button
              onClick={addVariable}
              className="flex items-center gap-1 px-2 py-1 text-xs bg-bg-hover text-text-primary rounded hover:bg-bg-elevated"
            >
              <Plus className="w-3 h-3" /> 添加
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {draft.variables.length === 0 && (
            <span className="text-xs text-text-muted">（暂无）</span>
          )}
          {draft.variables.map(v => (
            <span
              key={v}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-xs bg-accent/10 text-accent rounded"
            >
              {v}
              {!isSystem && (
                <button onClick={() => removeVariable(v)} className="hover:text-error">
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
            <label className="text-sm font-medium text-text-primary">变量字段绑定</label>
            {draft.assetId && <span className="text-xs font-mono text-accent">{draft.assetId}</span>}
          </div>
          <div className="space-y-2">
            {draft.variableBindings.map(binding => (
              <div key={binding.variable} className="border-b border-border/60 pb-2 last:border-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <code className="text-accent">{binding.variable}</code>
                  <span className="text-text-primary">{binding.label}</span>
                  {binding.required && <span className="text-error">必填</span>}
                  {binding.manual && <span className="text-text-muted">可人工补充</span>}
                </div>
                <div className="mt-1 flex flex-wrap gap-1 text-[10px] text-text-secondary">
                  {binding.workField && (
                    <span className="px-1.5 py-0.5 bg-bg-base rounded">项目字段：{binding.workField}</span>
                  )}
                  {binding.sourceKeys?.map(sourceKey => (
                    <span key={sourceKey} className="px-1.5 py-0.5 bg-bg-base rounded">上下文：{sourceKey}</span>
                  ))}
                  {!binding.workField && !binding.sourceKeys?.length && (
                    <span className="px-1.5 py-0.5 bg-bg-base rounded">人工输入</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {draft.moduleKey === 'story.generate' && <div className="flex gap-2 text-sm">
        <label>预览字段 <select aria-label="预览故事核心字段" value={storyField} onChange={event => setStoryField(event.target.value)}>{Object.keys(STORY_CORE_CONTENT_METHODS).map(key => <option key={key}>{key}</option>)}</select></label>
        <label>预览操作 <select aria-label="预览故事核心操作" value={storyMode} onChange={event => setStoryMode(event.target.value)}>{Object.keys(STORY_CORE_MODE_METHODS).map(key => <option key={key}>{key}</option>)}</select></label>
      </div>}
      {/* 实时预览 */}
      <div className="bg-bg-surface border border-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-text-primary">实时预览（用样例变量字典渲染）</label>
          <span className="text-xs text-text-muted">编辑模板时同步更新</span>
        </div>
        {preview && 'error' in preview ? (
          <div className="text-error text-sm">渲染错误：{preview.error}</div>
        ) : preview ? (
          <div className="space-y-2">
            {preview.messages.map((m, i) => (
              <div key={i} className="border border-border rounded">
                <div className="px-3 py-1 bg-bg-base text-xs text-text-secondary border-b border-border">
                  {m.role === 'system' ? '🛠 SYSTEM' : '💬 USER'}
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
