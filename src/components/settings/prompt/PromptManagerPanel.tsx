import { saveFile } from '../../../lib/platform/save-file'
import { useNovelBack } from '../../editor/AndroidManuscript'
import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { authorSaveFailureText, isKnownAuthorSaveFailure } from '../../../i18n/author-save'
import { promptOriginalDiagnostic } from '../../../i18n/prompt-failure'
import { PROMPT_GENRE_LABELS } from '../../../i18n/prompt-library-labels'
import { promptUiNotice, promptUiFailure, usePromptLibraryTranslation } from '../../../i18n/use-prompt-library'
import { useState, useRef, useMemo } from 'react'
import { getLang, useTranslation } from '../../../i18n'
import { builtinPromptView, resolveBuiltinPrompt } from '../../../i18n/builtin-prompts'
import { Plus, Upload, Download, Layers, FileText, Workflow } from 'lucide-react'
import { promptGenreSnapshot, usePromptStore } from '../../../stores/prompt'
import type { PromptTemplate } from '../../../lib/types/prompt'
import { isRetiredPromptModuleKey } from '../../../lib/types/prompt'
import type { Project } from '../../../lib/types'
import { GENRE_PACKS } from '../../../lib/ai/prompt-seeds-genre-packs'
import { encodePromptTemplateExchange } from '../../../lib/ai/prompt-template-exchange'
import PromptInitializationNotice from './PromptInitializationNotice'
import PromptTemplateList from './PromptTemplateList'
import PromptTemplateEditor from './PromptTemplateEditor'
import PromptWorkflowsPanel from './PromptWorkflowsPanel'
import { useToast } from '../../shared/Toast'

type ScopeFilter = 'all' | 'system' | 'user' | 'craft'

interface Props {
  /** 当前项目 — 工作流的「保存到项目」需要 */
  project?: Project
  androidNovel?: boolean
}

export default function PromptManagerPanel({ project, androidNovel }: Props = {}) {
  const toast = useToast()
  const { lang, t } = useTranslation()
  const { pt } = usePromptLibraryTranslation()
  const templates = usePromptStore(s => s.templates)
  const saveTemplate = usePromptStore(s => s.saveTemplate)
  const importTemplates = usePromptStore(s => s.importTemplates)
  const activateGenre = usePromptStore(s => s.activateGenre)
  const reload = usePromptStore(s => s.reload)
  // 退役模板保留在原库和导出文件中，配置入口不再展示或批量激活。
  const views = useMemo(() => new Map(templates.map(row => [row.id, builtinPromptView(row, lang)])), [templates, lang])
  const configurableTemplates = templates.filter(row => !isRetiredPromptModuleKey(row.moduleKey)).map(row => {
    const view = views.get(row.id)!
    return view.template ?? { ...row,
      name: t('promptLibrary.translationUnavailableName', { id: row.assetId ?? String(row.id) }),
      description: view.issue!, systemPrompt: '', userPromptTemplate: '' }
  })

  const [reading, setReading] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all')
  const [search, setSearch] = useState('')
  const genrePack = usePromptStore(s => s.genrePack)
  const [tab, setTab] = useState<'templates' | 'workflows'>('templates')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleGenrePackChange = async (genreId: string) => {
    try {
      await activateGenre(genreId, { expectedSnapshot: promptGenreSnapshot(templates, genrePack) })
    } catch (cause) {
      const known = isKnownAuthorSaveFailure(cause)
      toast.error({
        render: () => {
          const locale = getLang(), copy = getProjectCopy(locale)
          const reason = known ? authorSaveFailureText(locale, cause) : copy.text('/source_fa8a660f4c4300ba6ba64168')
          return copy.text('/source_9b5f64955f2881f4660f8db5', { p0: reason })
        },
        diagnostic: known ? undefined : promptOriginalDiagnostic(cause),
      })
    }
  }

  // 过滤后的模板
  const filtered = configurableTemplates.filter(t => {
    const matchesScope = scopeFilter === 'all'
      || (scopeFilter === 'craft' ? t.assetId?.startsWith('CRAFT-') : t.scope === scopeFilter)
    const keywords = search.trim().toLocaleLowerCase(lang).split(/\s+/).filter(Boolean)
    const searchable = `${t.name} ${t.description} ${t.moduleKey} ${t.assetId ?? ''}`.toLocaleLowerCase(lang).replace(/\s+/g, '')
    return matchesScope && keywords.every(keyword => searchable.includes(keyword))
  })

  const selectedView = selectedId ? views.get(selectedId) : undefined
  const selected = selectedView?.template ?? null

  useNovelBack(Boolean(androidNovel && reading && tab === 'templates'), () => setReading(false), '(max-width: 900px)')

  /** 新建一个空模板（user scope） */
  const handleNew = async () => {
    const now = Date.now()
    const blank: PromptTemplate = {
      scope: 'user',
      moduleKey: 'worldview.dimension',
      promptType: 'generate',
      name: pt('untitled'),
      description: '',
      systemPrompt: '',
      userPromptTemplate: '',
      variables: [],
      isActive: false,
      createdAt: now,
      updatedAt: now,
    }
    try {
      const newId = await saveTemplate(blank)
      setSelectedId(newId)
      if (androidNovel) setReading(true)
    } catch (cause) { toast.error(promptUiFailure('createFailed', cause)) }
  }

  /** 导出全部模板为 JSON */
  const handleExportAll = async () => {
    try {
      const blob = new Blob([encodePromptTemplateExchange(templates.map(row => resolveBuiltinPrompt(row, lang)))], { type: 'application/json' })
      const filename = `storyforge-prompts-${new Date().toISOString().slice(0, 10)}.json`
      if (androidNovel) await saveFile(blob, filename)
      else triggerDownload(blob, filename)
    } catch (cause) {
      toast.error(promptUiFailure('exportFailed', cause))
    }
  }

  /** 导入 JSON 文件 */
  const handleImportClick = () => fileInputRef.current?.click()

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const count = await importTemplates(text)
      toast.success(promptUiNotice('importSuccess', { count }))
    } catch (err) {
      toast.error(promptUiFailure('importFailed', err))
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className="h-full flex flex-col">
      <PromptInitializationNotice />
      {/* 二级 Tab：模板 / 工作流 */}
      <div className="flex items-center gap-1 border-b border-border px-3 pt-2 flex-shrink-0">
        <button
          onClick={() => setTab('templates')}
          className={`flex items-center gap-1.5 px-3 py-2 text-sm rounded-t border-b-2 transition-colors ${
            tab === 'templates'
              ? 'border-accent text-accent font-medium'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          <FileText className="w-3.5 h-3.5" /> {pt('templates')}
        </button>
        <button
          onClick={() => setTab('workflows')}
          className={`flex items-center gap-1.5 px-3 py-2 text-sm rounded-t border-b-2 transition-colors ${
            tab === 'workflows'
              ? 'border-accent text-accent font-medium'
              : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          <Workflow className="w-3.5 h-3.5" /> {pt('experiments')}
        </button>
      </div>

      {tab === 'workflows' ? (
        <div className="flex-1 overflow-y-auto">
          <PromptWorkflowsPanel project={project} />
        </div>
      ) : (
        <PromptTemplatesView
          androidNovel={androidNovel} reading={reading} setReading={setReading}
          templates={configurableTemplates}
          filtered={filtered}
          selected={selected}
          selectedIssue={selectedView?.issue}
          selectedId={selectedId}
          setSelectedId={setSelectedId}
          search={search}
          setSearch={setSearch}
          scopeFilter={scopeFilter}
          setScopeFilter={setScopeFilter}
          genrePack={genrePack}
          handleGenrePackChange={handleGenrePackChange}
          handleNew={handleNew}
          handleImportClick={handleImportClick}
          handleExportAll={handleExportAll}
          handleImportFile={handleImportFile}
          fileInputRef={fileInputRef}
          reload={reload}
        />
      )}
    </div>
  )
}

interface TemplatesViewProps {
  androidNovel?: boolean
  reading: boolean
  setReading: (value: boolean) => void
  templates: PromptTemplate[]
  filtered: PromptTemplate[]
  selected: PromptTemplate | null | undefined
  selectedIssue?: string | null
  selectedId: number | null
  setSelectedId: (id: number | null) => void
  search: string
  setSearch: (value: string) => void
  scopeFilter: ScopeFilter
  setScopeFilter: (s: ScopeFilter) => void
  genrePack: string
  handleGenrePackChange: (g: string) => void
  handleNew: () => void
  handleImportClick: () => void
  handleExportAll: () => void
  handleImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void
  fileInputRef: React.RefObject<HTMLInputElement | null>
  reload: () => Promise<void>
}

function PromptTemplatesView({
  androidNovel, reading, setReading,
  filtered, selected, selectedIssue, selectedId, setSelectedId, search, setSearch, scopeFilter, setScopeFilter,
  genrePack, handleGenrePackChange, handleNew, handleImportClick,
  handleExportAll, handleImportFile, fileInputRef, reload,
}: TemplatesViewProps) {
  const { pt } = usePromptLibraryTranslation()
  const genreDescription = PROMPT_GENRE_LABELS[genrePack]?.description
  return (
    <div data-an-prompts={androidNovel ? reading ? 'reading' : 'list' : undefined} className="flex-1 flex flex-col overflow-hidden">
      {/* 题材包切换器（一级显著位置） */}
      <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-border flex-shrink-0 bg-bg-elevated/30">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Layers className="w-4 h-4 text-accent flex-shrink-0" />
          <span className="text-xs text-text-secondary flex-shrink-0">{pt('genrePack')}</span>
          <select
            value={genrePack}
            onChange={e => handleGenrePackChange(e.target.value)}
            className="px-2 py-1 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
          >
            {GENRE_PACKS.map(p => (
              <option key={p.id} value={p.id}>{p.emoji} {PROMPT_GENRE_LABELS[p.id] ? pt(PROMPT_GENRE_LABELS[p.id]!.name) : p.id}</option>
            ))}
          </select>
          <span className="ml-2 text-xs text-text-muted truncate">
            {genreDescription ? pt(genreDescription) : ''}
          </span>
        </div>
      </div>

      <div className="px-5 py-3 border-b border-border space-y-2">
        <input
          type="search"
          aria-label={pt('searchLabel')}
          placeholder={pt('searchPlaceholder')}
          value={search}
          onChange={event => setSearch(event.target.value)}
          className="w-full px-3 py-2 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
        />
        {scopeFilter === 'craft' && (
          <p className="text-xs text-text-secondary">
            {pt('craftHelp')}
          </p>
        )}
      </div>

      {/* 工具栏 */}
      <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-border flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-xs text-text-secondary">{pt('scope')}</span>
          <select
            value={scopeFilter}
            onChange={e => setScopeFilter(e.target.value as ScopeFilter)}
            className="px-2 py-1 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
          >
            <option value="all">{pt('all')}</option>
            <option value="system">{pt('builtins')}</option>
            <option value="user">{pt('mine')}</option>
            <option value="craft">{pt('craft')}</option>
          </select>
          <span className="ml-3 text-xs text-text-muted">
            {pt('count', { count: filtered.length })}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleNew}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent/10 text-accent text-sm rounded hover:bg-accent/20"
          >
            <Plus className="w-3.5 h-3.5" /> {pt('create')}
          </button>
          <button
            onClick={handleImportClick}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-hover text-text-primary text-sm rounded hover:bg-bg-elevated"
          >
            <Upload className="w-3.5 h-3.5" /> {pt('import')}
          </button>
          <button
            onClick={handleExportAll}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-hover text-text-primary text-sm rounded hover:bg-bg-elevated"
          >
            <Download className="w-3.5 h-3.5" /> {pt('exportAll')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>
      </div>

      {/* 主区：左列表 + 右编辑器 */}
      <div className="flex-1 flex overflow-hidden" data-an-prompt-columns={androidNovel || undefined}>
        <div className="w-80 flex-shrink-0 border-r border-border overflow-y-auto">
          <PromptTemplateList
            templates={filtered}
            selectedId={selectedId}
            onSelect={id => { setSelectedId(id); if (androidNovel) setReading(true) }}
          />
        </div>
        <div className="flex-1 overflow-y-auto" ref={node => {
          if (node && androidNovel && node.dataset.template !== String(selectedId)) {
            node.dataset.template = String(selectedId)
            node.scrollTop = 0
          }
        }}>
          {androidNovel && <button type="button" className="an-return-list" onClick={() => setReading(false)}>‹ {pt('templates')}</button>}
          {selectedIssue && <p role="alert" className="p-4 text-sm text-error">{selectedIssue}</p>}
          <PromptTemplateEditor
            androidNovel={androidNovel}
            template={selected ?? null}
            onChanged={() => reload()}
            onDeleted={() => { setSelectedId(null); setReading(false) }}
          />
        </div>
      </div>
    </div>
  )
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
