import { useTranslation } from '../../i18n'
import { characterUiTranslator, characterUiFailureText, characterRoleLabel, characterMoralLabel, characterAxesSummary, CharacterUiGuardErrorV1 } from '../../i18n/character-ui'
import { characterDimensionLabel, characterAuthoringTranslator } from '../../i18n/character-authoring'
import { masterCandidateLabelV1 } from '../../i18n/master-candidate-label'
import type { AuthorSaveFailure } from '../../i18n/author-save'
import MasterFailure from '../agent/MasterFailure'
import { useState, useEffect, useRef } from 'react'
import type { LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import {
  Check, Plus, Sparkles, ChevronDown, Loader2, Trash2,
} from 'lucide-react'
import { CInput } from '../shared/CompositionInput'
import { useCharacterStore } from '../../stores/character'
import { useWorldGroupStore } from '../../stores/world-group'
import { useMasterCopilot, type PendingMasterCandidate } from '../agent/useMasterCopilot'
import PromptRunPanel from '../shared/PromptRunPanel'
import CandidateDraftEditor from '../agent/CandidateDraftEditor'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import type {
  Project, Character, CharacterMoralAxis, CharacterOrderAxis, CharacterRoleWeight,
} from '../../lib/types'
import CharacterDimensionPicker from './CharacterDimensionPicker'
import { CHARACTER_DIMENSIONS, type CharacterDimensionKey } from '../../lib/character/character-dimensions'
import CharacterAxesPicker from './CharacterAxesPicker'
import CharacterDetailCard from './CharacterDetailCard'
import { formatCharacterGenerationRequestV1, parseCharacterCandidateDraft } from '../../lib/agent/character-copilot'
import {
  filterCharactersByRoleWeight,
} from '../../lib/character/character-axes'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'
import HarnessEvidencePanel from '../agent/HarnessEvidencePanel'
import CopilotGenerationStatus from '../agent/CopilotGenerationStatus'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import CharacterReadStatus from './CharacterReadStatus'

// ── 常量 ───────────────────────────────────────────────────────

// 首字圆的柔和色板（按角色 index 循环取色）
const GLYPH_COLORS = [
  'bg-[#C17D5E]/15 text-[#C17D5E]',   // 陶土
  'bg-[#7BA08A]/15 text-[#7BA08A]',   // 青竹
  'bg-[#8B7BB0]/15 text-[#8B7BB0]',   // 紫藤
  'bg-[#B08B6B]/15 text-[#B08B6B]',   // 琥珀
  'bg-[#6B8EB0]/15 text-[#6B8EB0]',   // 墨蓝
  'bg-[#B06B7B]/15 text-[#B06B7B]',   // 玫红
]

interface Props {
  project: Project
  view?: 'generator' | 'main'
  initialCharacterId?: number | null
}

// ── 主面板 ─────────────────────────────────────────────────────

export default function CharacterPanel({ project, view = 'generator', initialCharacterId }: Props) {
  const { characters, loading, loadError, loadedScope, loadAll, addCharacter, updateCharacter, deleteCharacter } = useCharacterStore()
  const { lang } = useTranslation(), t = characterUiTranslator(lang)
  const [actionError, setActionError] = useState<AuthorSaveFailure | null>(null)
  const guarded = async (operation: () => void | Promise<unknown>) => {
    try { await flushPendingEditsV1(); await operation(); setActionError(null) }
    catch (cause) { setActionError({ cause }) }
  }
  const { groups, activeGroupId } = useWorldGroupStore()
  // 多世界：角色世界过滤器（'all' | 'cross' | 世界组 id）
  const [worldFilter, setWorldFilter] = useState<'all' | 'cross' | number>('all')
  const copilot = useMasterCopilot({
    project,
    worldGroupId: project.enableMultiWorld
      ? (typeof worldFilter === 'number' ? worldFilter : activeGroupId)
      : null,
  })
  const [selected, setSelected] = useState<number | null>(null)
  const [hint, setHint] = useState('')
  const [showRolePicker, setShowRolePicker] = useState(false)
  const [draftAxes, setDraftAxes] = useState<{
    roleWeight: CharacterRoleWeight | null
    moralAxis: CharacterMoralAxis | null
    orderAxis: CharacterOrderAxis | null
  }>({ roleWeight: null, moralAxis: null, orderAxis: null })
  const [parameterValues, setParameterValues] = useState<Record<string, unknown>>({})
  // B：AI 生成时选哪些维度（默认全选；可按戏份预设/增减）
  const [genDims, setGenDims] = useState<Set<CharacterDimensionKey>>(() => new Set(CHARACTER_DIMENSIONS.map(d => d.key)))
  const [showDimPicker, setShowDimPicker] = useState(false)
  const [systemOverride, setSystemOverride] = useState<string | null>(null)
  const [userOverride, setUserOverride] = useState<string | null>(null)
  useEffect(() => { void loadAll(project.id!) }, [project.id, project.activeWorldId, project.activeWorkId, loadAll])

  // 多世界过滤：跨世界角色在任意世界都显示
  const worldFilteredChars = !project.enableMultiWorld || worldFilter === 'all'
    ? characters
    : worldFilter === 'cross'
      ? characters.filter(c => c.isCrossWorld)
      : characters.filter(c => c.isCrossWorld || c.homeWorldGroupId === worldFilter)
  const displayedChars = view === 'main'
    ? filterCharactersByRoleWeight(worldFilteredChars, 'main')
    : worldFilteredChars

  const selectedChar = characters.find(c => c.id === selected)

  useEffect(() => {
    if (!characters.some(character => character.id === initialCharacterId)) return
    setWorldFilter('all')
    setSelected(initialCharacterId ?? null)
  }, [characters, initialCharacterId])
  useInitialRecordTarget(
    initialCharacterId,
    displayedChars.some(character => character.id === initialCharacterId),
  )

  // 多世界模式下新建角色时归属的世界（过滤器选了具体世界则用它，否则用当前活跃世界）
  const newCharHomeWorld = (): number | null => {
    if (!project.enableMultiWorld) return null
    if (typeof worldFilter === 'number') return worldFilter
    if (worldFilter === 'cross') return null
    return activeGroupId
  }

  const handleAdd = async () => {
    if (!draftAxes.roleWeight || !draftAxes.moralAxis || !draftAxes.orderAxis) return
    await flushPendingEditsV1()
    const id = await addCharacter({
      projectId: project.id!, name: t('newCharacter'),
      roleWeight: draftAxes.roleWeight,
      moralAxis: draftAxes.moralAxis,
      orderAxis: draftAxes.orderAxis,
      shortDescription: '', appearance: '', personality: '',
      background: '', motivation: '', abilities: '', relationships: '', arc: '',
      homeWorldGroupId: newCharHomeWorld(),
      isCrossWorld: project.enableMultiWorld && worldFilter === 'cross',
    })
    setDraftAxes({ roleWeight: null, moralAxis: null, orderAxis: null })
    setShowRolePicker(false)
    setSelected(id)
  }

  const handleUpdate = (field: keyof Character, value: string, confirmation?: LocalSaveIntentV1) => {
    if (confirmation && !loadedScope) return Promise.reject(new CharacterUiGuardErrorV1('errorScopeNotReady'))
    if (selectedChar?.id) return confirmation
      ? updateCharacter(selectedChar.id, { [field]: value }, { scope: loadedScope!, expected: selectedChar, confirmation })
      : updateCharacter(selectedChar.id, { [field]: value }, { scope: loadedScope ?? undefined, expected: selectedChar })
    if (confirmation) return Promise.reject(new CharacterUiGuardErrorV1('errorRecordChanged'))
  }

  const handleAIGenerate = async () => {
    setActionError(null)
    // 统计阵容缺口
    const weightCounts: Record<CharacterRoleWeight, number> = {
      main: 0, secondary: 0, npc: 0, extra: 0,
    }
    characters.forEach(c => { weightCounts[c.roleWeight]++ })
    const rosterGap = t('generation_roster', Object.fromEntries(Object.entries(weightCounts).map(([key, value]) => [key, String(value)])))
    const existing = characters.map(c =>
      t('generation_rosterItem', { name: c.name, axes: characterAxesSummary(lang, c) }),
    ).join(lang === 'zh-CN' ? '、' : ', ')
    // B：维度指令——始终告诉 AI 要设计哪些维度(基础提示词只覆盖老字段,新维度靠这里点名才会生成)。
    // 全选→"完整设计全部"；部分→"只设计这些、其余留空"。走 CHARACTER_DIMENSIONS 单源,不动脆弱的基础模板。
    const allKeys = CHARACTER_DIMENSIONS.map(d => d.key)
    const selectedLabels = CHARACTER_DIMENSIONS.filter(d => genDims.has(d.key)).map(d => characterDimensionLabel(lang, d.key)).join(lang === 'zh-CN' ? '、' : ', ')
    const dimInstruction = genDims.size === 0
      ? ''
      : genDims.size < allKeys.length
        ? t('generation_partialDimensions', { labels: selectedLabels })
        : t('generation_allDimensions', { labels: selectedLabels })
    if (project.enableMultiWorld && (worldFilter === 'cross' || activeGroupId == null)) return
    const enrichedHint = [hint, rosterGap, dimInstruction, t('generation_existing', { characters: existing || t('generation_none') })]
      .filter(Boolean)
      .join('\n')
    const request = formatCharacterGenerationRequestV1({
      hint: enrichedHint,
    }, lang)
    await copilot.submitTargetedRequest(request, {
      agentId: 'character',
      skillId: 'character.create',
      instruction: request,
      promptExecution: {
        version: 1,
        moduleKey: 'character.generate',
        ...(Object.keys(parameterValues).length ? { parameterValues } : {}),
        ...(systemOverride === null ? {} : { systemOverride }),
        ...(userOverride === null ? {} : { userOverride }),
      },
    }, lang)
  }

  const pendingCharacterCandidates = copilot.pendingCandidates.filter(candidate => (
    candidate.payload.agentId === 'character' && candidate.payload.skillId === 'character.create'
  ))
  const hasOtherPendingCandidates = copilot.pendingCandidates.some(candidate => (
    candidate.payload.agentId !== 'character' || candidate.payload.skillId !== 'character.create'
  ))

  return (
    <>
    <CharacterReadStatus projectId={project.id!} />
    {actionError && <MasterFailure className="text-sm text-error" cause={actionError.cause} message={characterUiFailureText(lang, actionError.cause)} />}
    <div inert={loading || Boolean(loadError)} className="space-y-3">
      {/* 工具栏 */}
      <div className="flex items-center gap-3 flex-wrap">
        {view === 'generator' && (
          <>
            <div className="relative">
              <button
                onClick={() => setShowRolePicker(!showRolePicker)}
                className="flex items-center gap-1.5 px-3 py-2 bg-accent text-white text-sm rounded-md hover:bg-accent-hover transition-colors"
              >
                <Plus className="w-4 h-4" /> {t('newCharacterButton')} <ChevronDown className="w-3 h-3 ml-0.5" />
              </button>
              {showRolePicker && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowRolePicker(false)} />
                  <div className="fixed left-4 right-4 top-32 z-50 max-h-[calc(100dvh-10rem)] overflow-y-auto bg-bg-surface border border-border rounded-lg shadow-lg p-3 sm:absolute sm:top-full sm:left-0 sm:right-auto sm:mt-1 sm:w-[430px]">
                    <CharacterAxesPicker {...draftAxes} onChange={setDraftAxes} compact />
                    <button
                      onClick={() => { void guarded(handleAdd) }}
                      disabled={!draftAxes.roleWeight || !draftAxes.moralAxis || !draftAxes.orderAxis}
                      className="mt-3 w-full px-3 py-2 bg-accent text-white text-sm rounded disabled:opacity-40"
                    >
                      {t('createAndRoute')}
                    </button>
                  </div>
                </>
              )}
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2 flex-1">
              <CInput
                value={hint}
                onChange={e => setHint(e.target.value)}
                placeholder={t('characterHint')}
                className="min-w-0 w-full sm:w-48 px-2 py-1.5 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
              />
              <div className="relative">
                <button
                  onClick={() => setShowDimPicker(!showDimPicker)}
                  className="flex items-center gap-1 px-2.5 py-2 bg-bg-surface text-text-secondary text-xs rounded-md hover:text-accent transition-colors border border-border"
                  title={t('chooseDimensionsHelp')}
                >
                  {t('dimensionCount', { selected: genDims.size, total: CHARACTER_DIMENSIONS.length })} <ChevronDown className="w-3 h-3" />
                </button>
                {showDimPicker && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowDimPicker(false)} />
                    <div className="fixed left-4 right-4 top-32 z-50 max-h-[calc(100dvh-10rem)] overflow-y-auto bg-bg-surface border border-border rounded-lg shadow-lg p-3 sm:absolute sm:top-full sm:left-auto sm:right-0 sm:mt-1 sm:w-[420px]">
                      <CharacterDimensionPicker selected={genDims} onChange={setGenDims} />
                    </div>
                  </>
                )}
              </div>
              <button
                onClick={() => { void handleAIGenerate().catch(cause => setActionError({ cause })) }}
                disabled={copilot.loading || copilot.busy || copilot.pendingCandidates.length > 0
                  || (project.enableMultiWorld && (activeGroupId == null || worldFilter === 'cross'))}
                className="flex items-center gap-1.5 px-3 py-2 bg-bg-elevated text-text-secondary text-sm rounded-md hover:text-accent disabled:opacity-50 transition-colors border border-border hover:border-accent/50"
              >
                <Sparkles className="w-3.5 h-3.5" /> {t('aiDesign')}
              </button>
            </div>
          </>
        )}
        <span className="text-xs text-text-muted ml-auto">
          {t('listCount', { label: t(view === 'main' ? 'mainCharacters' : 'characterGeneration'), count: displayedChars.length })}
        </span>
      </div>

      {/* 多世界：世界过滤器 */}
      {project.enableMultiWorld && groups.length > 1 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => setWorldFilter('all')}
            className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${
              worldFilter === 'all'
                ? 'bg-accent text-white border-accent'
                : 'bg-bg-base text-text-secondary border-border hover:border-accent/50'
            }`}
          >
            {t('all')}
          </button>
          {groups.map(g => (
            <button
              key={g.id}
              onClick={() => setWorldFilter(g.id!)}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-full border transition-colors ${
                worldFilter === g.id
                  ? 'bg-accent text-white border-accent'
                  : 'bg-bg-base text-text-secondary border-border hover:border-accent/50'
              }`}
            >
              <span>{g.icon || '🌐'}</span>{g.name}
            </button>
          ))}
          <button
            onClick={() => setWorldFilter('cross')}
            className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${
              worldFilter === 'cross'
                ? 'bg-accent text-white border-accent'
                : 'bg-bg-base text-text-secondary border-border hover:border-accent/50'
            }`}
          >
            {t('crossWorld')}
          </button>
        </div>
      )}

      {/* 调参浮窗 */}
      {view === 'generator' && (
        <PromptRunPanel
          moduleKey="character.generate"
          parameterValues={parameterValues}
          onParamChange={setParameterValues}
          systemOverride={systemOverride}
          onSystemOverrideChange={setSystemOverride}
          userOverride={userOverride}
          onUserOverrideChange={setUserOverride}
        />
      )}

      {view === 'generator' && hasOtherPendingCandidates && (
        <p className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
          {t('otherCandidates')}
        </p>
      )}

      {view === 'generator' && copilot.error && (
        <MasterFailure className="rounded border border-error/30 bg-error/5 px-3 py-2 text-xs text-error" cause={copilot.errorCause ?? copilot.error} message={characterUiFailureText(lang, copilot.errorCause ?? copilot.error)} />
      )}

      {view === 'generator' && <CopilotGenerationStatus busy={copilot.busy && !copilot.pendingCandidates.length} onStop={copilot.stop} />}

      {view === 'generator' && pendingCharacterCandidates.map(candidate => (
        <CharacterCandidateCard
          key={candidate.event.id}
          candidate={candidate}
          copilot={copilot}
          onAdopted={async () => {
            let name = ''
            try { name = parseCharacterCandidateDraft(candidate.event.content).name } catch { /* gate reports invalid draft */ }
            const beforeIds = new Set(useCharacterStore.getState().characters.map(character => character.id))
            await copilot.adoptCandidate(candidate)
            await loadAll(project.id!)
            const adopted = useCharacterStore.getState().characters.find(character => (
              character.name === name && !beforeIds.has(character.id)
            ))
            if (adopted?.id != null) setSelected(adopted.id)
          }}
        />
      ))}

      {/* 主体：左侧列表 + 右侧详情 */}
      {displayedChars.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-text-muted gap-3">
          <div className="text-4xl opacity-20">📖</div>
          <p className="text-sm">
            {t(view === 'main' ? 'emptyMain' : 'emptyCharacters')}
          </p>
        </div>
      ) : (
        <div className="flex flex-col md:flex-row gap-4">
          {/* 左侧角色列表 */}
          <div className="w-full md:w-40 shrink-0 space-y-0.5">
            {displayedChars.map((c, i) => {
              const active = selected === c.id
              const colorClass = GLYPH_COLORS[i % GLYPH_COLORS.length]
              return (
                <button
                  key={c.id}
                  {...initialRecordTargetAttributes(c.id === initialCharacterId, c.id)}
                  onClick={() => { void guarded(() => setSelected(active ? null : c.id!)) }}
                  className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left transition-all ${
                    active
                      ? 'bg-accent/8 border-l-2 border-accent'
                      : 'hover:bg-bg-hover border-l-2 border-transparent'
                  } ${c.id === initialCharacterId ? INITIAL_RECORD_TARGET_CLASS : ''}`}
                >
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${colorClass}`}>
                    {typeof c.name === 'string' ? c.name.charAt(0) : '?'}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-sm font-medium truncate ${active ? 'text-accent' : 'text-text-primary'}`}>{typeof c.name === 'string' ? c.name : t('invalidName')}</p>
                    <p className="text-[10px] text-text-muted truncate">
                      {(typeof c.shortDescription === 'string' ? c.shortDescription.slice(0, 10) : '') || t('axesSummary', { role: characterRoleLabel(lang, c.roleWeight), alignment: characterMoralLabel(lang, c.moralAxis) })}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>

          {/* 右侧详情卡 */}
          <div className="flex-1 min-w-0">
            {selectedChar ? (
              <CharacterDetailCard
                key={selectedChar.id}
                char={selectedChar}
                glyphColor={GLYPH_COLORS[characters.findIndex(c => c.id === selectedChar.id) % GLYPH_COLORS.length]}
                project={project}
                onUpdateField={handleUpdate}
                onPatch={(patch, expected, confirmation) => confirmation && loadedScope
                  ? updateCharacter(selectedChar.id!, patch, { scope: loadedScope, expected: expected ?? selectedChar, confirmation })
                  : updateCharacter(selectedChar.id!, patch, { scope: loadedScope ?? undefined, expected: expected ?? selectedChar })}
                onReload={() => loadAll(project.id!)}
                onDelete={() => { void guarded(async () => { await deleteCharacter(selectedChar.id!); setSelected(null) }) }}
                multiWorld={!!project.enableMultiWorld}
                worldGroups={groups}
                activeWorldGroupId={activeGroupId}
              />
            ) : (
              <div className="flex items-center justify-center h-64 text-text-muted text-sm">
                {t('selectCharacter')}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
    </>
  )
}

function CharacterCandidateCard({
  candidate,
  copilot,
  onAdopted,
}: {
  candidate: PendingMasterCandidate
  copilot: ReturnType<typeof useMasterCopilot>
  onAdopted: () => Promise<void>
}) {
  const { lang } = useTranslation(), t = characterUiTranslator(lang), a = characterAuthoringTranslator(lang)
  const [composing, setComposing] = useState(false), composingRef = useRef(false)
  return (
    <section onCompositionStartCapture={() => { composingRef.current = true; setComposing(true) }} onCompositionEndCapture={() => { composingRef.current = false; setComposing(false) }} className="border border-accent/30 bg-bg-surface p-4 rounded-lg">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">{t('pendingCandidate', { label: masterCandidateLabelV1(lang, candidate.payload) })}</h3>
        <span className="text-[11px] text-text-muted">
          {candidate.payload.contextEvidence
            ? t('estimatedTokens', { tokens: candidate.payload.contextEvidence.estimatedInputTokens })
            : t('sourceCount', { count: candidate.payload.contextSources.length })}
        </span>
      </div>
      <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope}
        draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy}
        onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
        <CandidateDraftEditor
          key={candidate.event.id}
          payload={candidate.payload}
          value={candidate.event.content}
          disabled={copilot.busy}
          onCommit={() => copilot.flushCandidateDraft(candidate.event.id!)}
          onChange={content => { void copilot.updateCandidate(candidate.event.id!, content) }}
        />
      </CandidateSaveFeedback>
      <HarnessEvidencePanel
        contextEvidence={candidate.payload.contextEvidence}
        lifecycle={candidate.lifecycle}
        promptExecutionEvidence={candidate.payload.promptExecutionEvidence}
      />
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          disabled={copilot.busy || composing}
          onMouseDown={event => { if (event.button === 0) event.preventDefault() }}
          onClick={() => { if (!composingRef.current) void copilot.rejectCandidate(candidate) }}
          className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-text-muted hover:bg-bg-hover hover:text-text-primary rounded disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {a('reject')}
        </button>
        <button
          type="button"
          disabled={copilot.busy || composing}
          onMouseDown={event => { if (event.button === 0) event.preventDefault() }}
          onClick={() => { if (!composingRef.current) void onAdopted() }}
          className="flex items-center gap-1 bg-accent px-3 py-1.5 text-xs text-white hover:opacity-90 rounded disabled:opacity-50"
        >
          {copilot.busy
            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
            : <Check className="h-3.5 w-3.5" />}
          {a('adopt')}
        </button>
      </div>
    </section>
  )
}
