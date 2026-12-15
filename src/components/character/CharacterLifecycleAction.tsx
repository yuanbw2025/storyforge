import { useTranslation } from '../../i18n'
import { characterAuthoringTranslator, characterAuthoringFailureText, CharacterAuthoringErrorV1, characterStatusLabel } from '../../i18n/character-authoring'
import MasterFailure from '../agent/MasterFailure'
import { useEffect, useMemo, useState, useRef } from 'react'
import { Check, Loader2, RefreshCw, X } from 'lucide-react'
import {
  CHARACTER_NARRATIVE_STATUSES,
  parseCharacterLifecycleCandidateV1,
  serializeCharacterLifecycleCandidateV1,
  type CharacterLifecycleCandidateV1,
} from '../../lib/agent/character-lifecycle-copilot'
import type { Character, CharacterNarrativeStatus, Project } from '../../lib/types'
import { useChapterStore } from '../../stores/chapter'
import { useStoryArcStore } from '../../stores/story-arc'
import { useOutlineStore } from '../../stores/outline'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import HarnessEvidencePanel from '../agent/HarnessEvidencePanel'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import { CInput, CTextarea } from '../shared/CompositionInput'


export default function CharacterLifecycleAction({
  character,
  project,
  worldGroupId,
  onDone,
  compact = false,
}: {
  character: Character
  project: Project
  worldGroupId: number | null
  onDone?: () => void
  compact?: boolean
}) {
  const { lang } = useTranslation(), t = characterAuthoringTranslator(lang)
  const [open, setOpen] = useState(false)
  const current = character.narrativeStatus ?? 'active'
  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        className={compact
          ? 'p-1 text-text-muted hover:text-accent rounded transition-colors'
          : 'px-2 py-1 text-xs text-text-secondary hover:text-accent border border-border rounded hover:border-accent/50 transition-colors'}
        title={t('statusTitle', { status: characterStatusLabel(lang, current) })}
      >
        {compact ? <RefreshCw className="h-3.5 w-3.5" /> : <>{t('statusButton', { status: characterStatusLabel(lang, current) })}</>}
      </button>
      {open && (
        <LifecycleDialog
          character={character}
          project={project}
          worldGroupId={worldGroupId}
          onClose={() => setOpen(false)}
          onDone={onDone}
        />
      )}
    </div>
  )
}

function LifecycleDialog({
  character,
  project,
  worldGroupId,
  onClose,
  onDone,
}: {
  character: Character
  project: Project
  worldGroupId: number | null
  onClose: () => void
  onDone?: () => void
}) {
  const { lang } = useTranslation(), t = characterAuthoringTranslator(lang)
  const [composing, setComposing] = useState(false), composingRef = useRef(false)
  const copilot = useMasterCopilot({ project, worldGroupId })
  const [editError, setEditError] = useState<unknown>(null)
  const chapters = useChapterStore(state => state.chapters)
  const loadChapters = useChapterStore(state => state.loadAll)
  const arcs = useStoryArcStore(state => state.arcs)
  const loadArcs = useStoryArcStore(state => state.loadAll)
  const outlineNodes = useOutlineStore(state => state.nodes)
  const loadOutlineNodes = useOutlineStore(state => state.loadAll)
  const current = character.narrativeStatus ?? 'active'
  const [targetStatus, setTargetStatus] = useState<CharacterNarrativeStatus>(
    current === 'active' ? 'inactive' : 'active',
  )
  const [chapterId, setChapterId] = useState<number | null>(null)
  const [arcId, setArcId] = useState<number | null>(null)
  const [hint, setHint] = useState('')
  const candidate = copilot.pendingCandidates.find(item => (
    item.payload.skillId === 'character.lifecycle'
    && item.payload.characterLifecycleRequest?.characterId === character.id
  ))
  const parsed = useMemo(() => {
    if (!candidate) return null
    try {
      return parseCharacterLifecycleCandidateV1(candidate.event.content, candidate.payload.baseSnapshot as never)
    } catch {
      return null
    }
  }, [candidate])
  useEffect(() => setEditError(null), [candidate?.event.id])
  const visibleOutlineIds = useMemo(() => new Set(outlineNodes
    .filter(node => (node.worldGroupId ?? null) === worldGroupId)
    .map(node => node.id)
    .filter((id): id is number => id != null)), [outlineNodes, worldGroupId])
  const visibleChapters = useMemo(() => chapters.filter(chapter => (
    visibleOutlineIds.has(chapter.outlineNodeId)
  )), [chapters, visibleOutlineIds])
  const visibleArcs = useMemo(() => arcs.filter(arc => (
    (arc.worldGroupId ?? null) === worldGroupId
  )), [arcs, worldGroupId])

  useEffect(() => {
    if (project.id == null) return
    void Promise.all([loadChapters(project.id), loadArcs(project.id), loadOutlineNodes(project.id)])
  }, [loadArcs, loadChapters, loadOutlineNodes, project.id])

  const run = async () => {
    if (composingRef.current || character.id == null || (chapterId == null && arcId == null)) return
    await copilot.submitTargetedRequest(
      t('generation_lifecycleAuthor', { name: character.name, from: characterStatusLabel(lang, current), target: characterStatusLabel(lang, targetStatus) }),
      {
        id: `character-lifecycle-${character.id}`,
        agentId: 'character',
        skillId: 'character.lifecycle',
        instruction: hint.trim() || t('generation_lifecycleInstruction', { name: character.name, target: characterStatusLabel(lang, targetStatus) }),
        characterLifecycleRequest: {
          characterId: character.id,
          targetStatus,
          evidenceChapterId: chapterId,
          evidenceStoryArcId: arcId,
        },
      },
      lang,
    )
  }

  const updateCandidate = async (patch: Partial<CharacterLifecycleCandidateV1>) => {
    if (!candidate || !parsed) return
    const next = { ...parsed, ...patch }
    setEditError(null)
    try {
      await copilot.updateCandidate(
        candidate.event.id!,
        serializeCharacterLifecycleCandidateV1(next, candidate.payload.baseSnapshot as never),
      )
    } catch (cause) {
      setEditError(cause || new CharacterAuthoringErrorV1('errorCandidateSave', cause))
    }
  }

  const adoptCandidate = async () => {
    if (composingRef.current || editError || !candidate || !await copilot.adoptCandidate(candidate)) return
    onDone?.()
    onClose()
  }

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div onCompositionStartCapture={() => { composingRef.current = true; setComposing(true) }} onCompositionEndCapture={() => { composingRef.current = false; setComposing(false) }} className="absolute top-full right-0 mt-1 z-50 w-[min(560px,calc(100vw-2rem))] max-h-[min(720px,calc(100vh-4rem))] overflow-y-auto rounded-lg border border-border bg-bg-surface p-3 shadow-lg">
        <div className="mb-2 flex items-center justify-between">
          <strong className="text-sm text-text-primary">{t('statusDialogTitle', { name: character.name })}</strong>
          <button type="button" onClick={onClose} aria-label={t('closeStatus')}><X className="h-4 w-4" /></button>
        </div>
        {!candidate && (
          <div className="space-y-2">
            <label className="block text-xs text-text-secondary">{t('targetStatus')}
              <select
                aria-label={t('targetStatusAria')}
                value={targetStatus}
                onChange={event => setTargetStatus(event.target.value as CharacterNarrativeStatus)}
                className="mt-1 w-full rounded border border-border bg-bg-elevated px-2 py-1.5"
              >
                {CHARACTER_NARRATIVE_STATUSES.filter(value => value !== current).map(value => (
                  <option key={value} value={value}>{characterStatusLabel(lang, value)}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-text-secondary">{t('chapterEvidence')}
              <select
                aria-label={t('chapterEvidenceAria')}
                value={chapterId ?? ''}
                onChange={event => setChapterId(event.target.value ? Number(event.target.value) : null)}
                className="mt-1 w-full rounded border border-border bg-bg-elevated px-2 py-1.5"
              >
                <option value="">{t('unselected')}</option>
                {visibleChapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
              </select>
            </label>
            <label className="block text-xs text-text-secondary">{t('arcEvidence')}
              <select
                aria-label={t('arcEvidenceAria')}
                value={arcId ?? ''}
                onChange={event => setArcId(event.target.value ? Number(event.target.value) : null)}
                className="mt-1 w-full rounded border border-border bg-bg-elevated px-2 py-1.5"
              >
                <option value="">{t('unselected')}</option>
                {visibleArcs.map(arc => <option key={arc.id} value={arc.id}>{arc.name}</option>)}
              </select>
            </label>
            <CInput value={hint} onChange={event => setHint(event.target.value)} placeholder={t('optionalHint')} />
          </div>
        )}
        {!!(editError || copilot.error) && <MasterFailure className="mt-2 text-xs text-error" cause={editError ?? copilot.errorCause ?? copilot.error}
          message={characterAuthoringFailureText(lang, editError ?? copilot.errorCause ?? copilot.error, editError ? 'errorCandidateSave' : 'errorOperation')} />}
        {candidate && parsed && (
          <div className="mt-3 space-y-2">
            <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope}
              draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy}
              onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
            <p className="text-xs text-text-secondary">{characterStatusLabel(lang, parsed.fromStatus)} → {characterStatusLabel(lang, parsed.targetStatus)}</p>
            <CTextarea aria-label={t('reasonAria')} rows={4} value={parsed.reason} onChange={event => { void updateCandidate({ reason: event.target.value }) }} />
            <CTextarea aria-label={t('endingAria')} rows={3} value={parsed.ending} onChange={event => { void updateCandidate({ ending: event.target.value }) }} />
            <CInput aria-label={t('activeRangeAria')} value={parsed.activeChapterRange} onChange={event => { void updateCandidate({ activeChapterRange: event.target.value }) }} />
            </CandidateSaveFeedback>
            <HarnessEvidencePanel contextEvidence={candidate.payload.contextEvidence} lifecycle={candidate.lifecycle} />
          </div>
        )}
        <div className="mt-3 flex justify-end gap-2">
          {candidate ? (
            <>
              <button type="button" disabled={copilot.busy || composing} onClick={() => { void copilot.rejectCandidate(candidate) }} className="px-2 py-1 text-xs"><X className="inline h-3 w-3" /> {t('reject')}</button>
              <button type="button" disabled={copilot.busy || composing || !parsed || !!editError} onClick={() => { void adoptCandidate() }} className="rounded bg-accent px-2.5 py-1.5 text-xs text-white"><Check className="inline h-3 w-3" /> {t('adopt')}</button>
            </>
          ) : (
            <button type="button" disabled={copilot.loading || copilot.busy || composing || (chapterId == null && arcId == null)} onClick={() => { void run() }} className="rounded bg-accent px-2.5 py-1.5 text-xs text-white disabled:opacity-50">
              {copilot.loading ? <Loader2 className="inline h-3 w-3 animate-spin" /> : <RefreshCw className="inline h-3 w-3" />} {t('generateCandidate')}
            </button>
          )}
        </div>
      </div>
    </>
  )
}
