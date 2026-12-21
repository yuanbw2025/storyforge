import { getLang } from '../../i18n'
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {projectUiMessageParameter as nativeSfFeedbackParameter} from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { preserveProjectUiMessage, projectUiMessageText, type ProjectUiMessage, useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_V1, isTextOpenWorldCreatorEndingCountV1 } from '../../lib/open-world/creator-ending-count'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react'
import {
  applyTextOpenWorldCreatorBriefSynthesisV1,
  confirmTextOpenWorldCreatorBriefV1,
  createDefaultTextOpenWorldCreatorBriefDraftV1,
  generateTextOpenWorldCreatorBriefCandidateV1,
  saveTextOpenWorldCreatorBriefDraftV1,
  startTextOpenWorldCreatorBriefSessionV1,
  TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1,
  type TextOpenWorldCreatorBriefSessionV1,
} from '../../lib/open-world/creator-brief'
import { listTextOpenWorldCreatorProtagonistChoicesV1 } from '../../lib/open-world/creator-source'
import { describeTextOpenWorldProviderFailureV1 } from '../../lib/open-world/creator-production-preflight'
import type {
  TextOpenWorldCreatorBriefDraftV1,
  TextOpenWorldCreatorSourceSelectionV1,
} from '../../lib/types'
import { useAIConfigStore } from '../../stores/ai-config'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import { canonicalStringify } from '../../lib/agent/run/hash'
import TextOpenWorldCreatorBriefEvidence from './TextOpenWorldCreatorBriefEvidence'

export interface TextOpenWorldCreatorBriefStudioProps {
  selection?: TextOpenWorldCreatorSourceSelectionV1 | null
  initialSession?: TextOpenWorldCreatorBriefSessionV1 | null
  onBack: () => void
  onConfirmed?: (session: TextOpenWorldCreatorBriefSessionV1) => void
  onContinue?: (session: TextOpenWorldCreatorBriefSessionV1) => void
  readOnly?: boolean
}

type BusyAction = 'opening' | 'saving' | 'consulting' | 'confirming' | null

function errorMessage(cause: unknown, fallback: SfProjectCopyText) {
  return preserveProjectUiMessage(cause, cause instanceof Error && cause.message.trim() ? cause.message : fallback)
}

function briefErrorText(text: string): string {
  return text.replace(/^\[[^\]]+\]\s*/, '').slice(0, 500)
}

function lines(value: string): string[] {
  return [...new Set(value.split(/\r?\n/).map(item => item.trim()).filter(Boolean))]
}

function LinesField(props: {
  id: string
  label: string
  value: string[]
  hint?: string
  onChange: (value: string[]) => void
}) {
  return <label className="block space-y-1.5" htmlFor={props.id}>
    <span className="text-xs font-medium text-text-primary">{props.label}</span>
    <textarea
      id={props.id}
      className="min-h-24 w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm leading-6 outline-none focus:border-accent"
      value={props.value.join('\n')}
      onChange={event => props.onChange(lines(event.target.value))}
      aria-describedby={props.hint ? `${props.id}-hint` : undefined}
    />
    {props.hint && <span id={`${props.id}-hint`} className="block text-[11px] leading-5 text-text-muted">{props.hint}</span>}
  </label>
}

function TextField(props: {
  id: string
  label: string
  value: string
  multiline?: boolean
  hint?: string
  onChange: (value: string) => void
}) {
  const common = {
    id: props.id,
    value: props.value,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => props.onChange(event.target.value),
    'aria-describedby': props.hint ? `${props.id}-hint` : undefined,
    className: 'w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm leading-6 outline-none focus:border-accent',
  }
  return <label className="block space-y-1.5" htmlFor={props.id}>
    <span className="text-xs font-medium text-text-primary">{props.label}</span>
    {props.multiline ? <textarea {...common} className={`${common.className} min-h-24`} /> : <input {...common} />}
    {props.hint && <span id={`${props.id}-hint`} className="block text-[11px] leading-5 text-text-muted">{props.hint}</span>}
  </label>
}

function RangeField(props: {
  id: string
  label: string
  value: { minimum: number; maximum: number }
  onChange: (value: { minimum: number; maximum: number }) => void
}) {
  return <fieldset className="space-y-1.5">
    <legend className="text-xs font-medium text-text-primary">{props.label}</legend>
    <div className="grid grid-cols-2 gap-2">
      <label className="space-y-1 text-[11px] text-text-muted" htmlFor={`${props.id}-min`}><SfProjectMessage id="/source_9741f105c7d910ba92b5bb7f" params={{p0: (<input id={`${props.id}-min`} type="number" min={0} value={props.value.minimum}
          className="mt-1 w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm text-text-primary"
          onChange={event => props.onChange({ ...props.value, minimum: Number(event.target.value) })} />)}} /></label>
      <label className="space-y-1 text-[11px] text-text-muted" htmlFor={`${props.id}-max`}><SfProjectMessage id="/source_35eda7379b38863a1dd77fb2" params={{p0: (<input id={`${props.id}-max`} type="number" min={0} value={props.value.maximum}
          className="mt-1 w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm text-text-primary"
          onChange={event => props.onChange({ ...props.value, maximum: Number(event.target.value) })} />)}} /></label>
    </div>
  </fieldset>
}

function compactHash(value: string): string {
  return `${value.slice(0, 10)}…${value.slice(-8)}`
}

export function TextOpenWorldCreatorBriefStudio(props: TextOpenWorldCreatorBriefStudioProps) {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const aiConfig = useAIConfigStore(state => state.config)
  const [session, setSession] = useState<TextOpenWorldCreatorBriefSessionV1 | null>(props.initialSession ?? null)
  const [draft, setDraft] = useState<TextOpenWorldCreatorBriefDraftV1 | null>(props.initialSession?.draft ?? null)
  const [roleChoices, setRoleChoices] = useState<{
    referenceHash: string
    options: Awaited<ReturnType<typeof listTextOpenWorldCreatorProtagonistChoicesV1>>
    error?: ProjectUiMessage
  } | null>(null)
  const [followUp, setFollowUp] = useState('')
  const [busy, setBusy] = useState<BusyAction>(props.initialSession ? null : 'opening')
  const [displayError, setError] = useSfProjectMessageState('')
  const error = briefErrorText(displayError)
  const [notice, setNotice] = useSfProjectMessageState('')
  const [acknowledgements, setAcknowledgements] = useState({
    sourceIdentityReviewed: false,
    productBoundaryReviewed: false,
    unresolvedItemsClosed: false,
    directPublishWorkflowReviewed: false,
  })
  const generation = useRef(0)
  const readOnly = props.readOnly === true || session?.sourceBinding.kind === 'novel'
    || (!session && props.selection?.sourceKind === 'novel')

  useEffect(() => {
    if (props.initialSession) {
      setSession(props.initialSession)
      setDraft(props.initialSession.draft)
      setError('')
      setBusy(null)
      return
    }
    if (!props.selection || readOnly) {
      setBusy(null)
      return
    }
    const current = ++generation.current
    setBusy('opening')
    setError('')
    void startTextOpenWorldCreatorBriefSessionV1({
      selection: props.selection,
      sessionKey: 'primary',
      locale: getLang(),
    }).then(next => {
      if (generation.current !== current) return
      setSession(next)
      setDraft(next.draft)
      setBusy(null)
    }).catch(cause => {
      if (generation.current !== current) return
      setError(errorMessage(cause, new SfProjectCopyText('/source_37549be69be7f6f721919ad5', '无法打开创作者会谈。')))
      setBusy(null)
    })
    return () => { generation.current += 1 }
  }, [props.initialSession, props.selection, readOnly, setError])

  const endingCountReady = draft != null && isTextOpenWorldCreatorEndingCountV1(draft.scale.endings)
  const selectedSource = session?.selection
  const sourceCharacterMode = draft?.protagonistMode === 'source-character'
  const sourceReferenceHash = selectedSource?.sourceKind === 'world-release'
    ? selectedSource.preview.worldReference.referenceHash : null
  useEffect(() => {
    if (!sourceCharacterMode || !selectedSource || !sourceReferenceHash || readOnly) return
    let cancelled = false
    void listTextOpenWorldCreatorProtagonistChoicesV1(selectedSource).then(options => {
      if (!cancelled) setRoleChoices({ referenceHash: sourceReferenceHash, options })
    }).catch(cause => {
      if (!cancelled) setRoleChoices({ referenceHash: sourceReferenceHash, options: [],
        error: errorMessage(cause, new SfProjectCopyText('/source_78aa7c5b30c5ec0b1a260443', '无法读取当前封存角色。')) })
    })
    return () => { cancelled = true }
  }, [readOnly, selectedSource, sourceCharacterMode, sourceReferenceHash])
  const currentRoleChoices = roleChoices?.referenceHash === sourceReferenceHash ? roleChoices : null
  const protagonistSelectionReady = !sourceCharacterMode ||
    Boolean(currentRoleChoices?.options.some(item => item.resourceKey === draft?.protagonistSourceResourceKey))

  const allAcknowledged = Object.values(acknowledgements).every(Boolean)
  const canConfirm = Boolean(!readOnly && session && draft && !session.sourceIssue
    && endingCountReady && protagonistSelectionReady && draft.unresolvedQuestions.length === 0 && allAcknowledged && !busy)
  const canContinue = Boolean(!readOnly && session?.confirmedBrief && draft && !busy && !session.sourceIssue
    && endingCountReady && protagonistSelectionReady && session.production.status === 'brief-ready'
    && canonicalStringify(draft) === canonicalStringify(session.confirmedBrief.draft))
  const sourceLabel = session?.sourceSummary.label ?? getSfHelperCopy().text("/source_7924ad1a636337d9cf6e0056")
  const hasAI = isAIConfigReady(aiConfig)
  const fixedBoundary = useMemo(() => Object.entries(TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1), [])

  const updateProtagonist = (mode: TextOpenWorldCreatorBriefDraftV1['protagonistMode'], key?: string) => {
    setDraft(current => {
      if (!current) return current
      const { protagonistSourceResourceKey: _previous, ...rest } = current
      return { ...rest, protagonistMode: mode,
        ...(mode === 'source-character' && key ? { protagonistSourceResourceKey: key } : {}) }
    })
  }

  const updateDraft = (patch: Partial<TextOpenWorldCreatorBriefDraftV1>) => {
    setDraft(current => current ? { ...current, ...patch } : current)
    setNotice('')
  }
  const updateScale = (patch: Partial<TextOpenWorldCreatorBriefDraftV1['scale']>) => {
    setDraft(current => current ? { ...current, scale: { ...current.scale, ...patch } } : current)
    setNotice('')
  }

  const saveDraft = async () => {
    if (readOnly || !session || !draft) return
    setBusy('saving'); setError(''); setNotice('')
    try {
      const next = await saveTextOpenWorldCreatorBriefDraftV1({ session, draft, locale: getLang() })
      setSession(next); setDraft(next.draft); setNotice(new SfProjectCopyText("/source_3d71df6d3691f21de815fe13", '草稿已保存，可刷新后继续。'))
    } catch (cause) { setError(errorMessage(cause, new SfProjectCopyText('/source_190b7c86d2f903737523bb5f', '保存草稿失败。'))) }
    finally { setBusy(null) }
  }

  const consult = async () => {
    if (readOnly || !session || !draft) return
    setBusy('consulting'); setError(''); setNotice('')
    try {
      const next = await generateTextOpenWorldCreatorBriefCandidateV1({
        instructionLocale: getLang(),
        session, draft, followUp, aiConfig,
      })
      setSession(next); setDraft(next.draft); setFollowUp('')
      setNotice(new SfProjectCopyText("/source_2678519bfb601245dad73957", '主 Agent 已形成理解候选。请审阅后决定是否采纳。'))
    } catch (cause) {
      const failure = describeTextOpenWorldProviderFailureV1(cause)
      setError(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>, sfFeedbackP1: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_d3818c5ff6f466fcbafcd48e", `${sfFeedbackP0} ${sfFeedbackP1} 你仍可人工填写并确认 Brief。`, {p0: sfFeedbackP0, p1: sfFeedbackP1}))(nativeSfFeedbackParameter(failure, `${(failure.message)}`), captureSfFeedbackParameter(failure.retryHint)))
    }
    finally { setBusy(null) }
  }

  const applyCandidate = () => {
    if (readOnly || !session?.candidate || !draft) return
    setDraft(applyTextOpenWorldCreatorBriefSynthesisV1(draft, session.candidate.synthesis, getLang()))
    setNotice(new SfProjectCopyText("/source_36f61c497f7014a5271e2826", '已把 Agent 建议合入当前表单；正式确认前仍可继续修改。'))
  }

  const resetDraft = () => {
    const selection = session?.selection ?? props.selection
    if (readOnly || !selection || session?.sourceIssue) return
    setDraft(createDefaultTextOpenWorldCreatorBriefDraftV1(selection, getLang()))
    setAcknowledgements({
      sourceIdentityReviewed: false,
      productBoundaryReviewed: false,
      unresolvedItemsClosed: false,
      directPublishWorkflowReviewed: false,
    })
    setError('')
    setNotice(new SfProjectCopyText("/source_cae56c37a11d14049e4124c3", '已恢复为当前来源的预填内容，尚未保存。'))
  }

  const confirm = async () => {
    if (readOnly || !session || !draft) return
    setBusy('confirming'); setError(''); setNotice('')
    try {
      const next = await confirmTextOpenWorldCreatorBriefV1({ session, draft, acknowledgements, locale: getLang() })
      setSession(next); setDraft(next.draft)
      setNotice(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_88830004d67985b47a913c0b", `Brief v${sfFeedbackP0} 已确认，当前只进入待授权状态，尚未创建新 Build。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(next.confirmedBrief?.revision ?? '—')))
      props.onConfirmed?.(next)
    } catch (cause) { setError(errorMessage(cause, new SfProjectCopyText('/source_28b59331410f6c3095701076', '确认 Brief 失败。'))) }
    finally { setBusy(null) }
  }

  if (!session || !draft) return <main className="mx-auto w-full max-w-6xl p-5" data-testid="text-open-world-creator-brief-loading">
    <section className="rounded-xl border border-border bg-bg-elevated p-6 text-sm text-text-muted">
      {busy === 'opening' && <Loader2 className="mr-2 inline h-4 w-4 animate-spin" aria-hidden="true" />}
      {busy === 'opening' ? <SfProjectMessage2 id="/source_aef3413157d7d2476f75dc63" /> : error || <SfProjectMessage2 id="/source_c7e59d9dfd7639b16e369581" />}
      {error && <button className="ml-3 text-accent underline" type="button" onClick={props.onBack}><SfProjectMessage id="/source_3b5ca68b45ebde16d5b5c2b1" /></button>}
    </section>
  </main>

  return <main className="mx-auto w-full max-w-6xl space-y-5 p-4 text-text-primary md:p-6"
    data-testid="text-open-world-creator-brief-studio" aria-busy={Boolean(busy) || undefined}>
    <header className="rounded-xl border border-border bg-bg-elevated p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-[10px] font-semibold tracking-[0.2em] text-accent"><SfProjectMessage id="/source_e8e71f4c0091b4f9804e5921" /></span>
          <h1 className="mt-2 text-xl font-semibold">{readOnly ? <SfProjectMessage2 id="/source_7fecc5ab140fb9ed61035995" /> : <SfProjectMessage2 id="/source_dc30a8c36b36048e40121ac0" />}</h1>
          <p className="mt-2 max-w-3xl text-xs leading-6 text-text-muted">
            <SfProjectMessage id="/source_304433bcb5b7c7189414ba7f" /></p>
        </div>
        <button type="button" onClick={props.onBack} disabled={Boolean(busy)}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"><SfProjectMessage id="/source_c7383f45984a466be9150982" params={{p0: (<ArrowLeft className="h-4 w-4" aria-hidden="true" />)}} /></button>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-border bg-bg-base p-3">
          <div className="text-[10px] text-text-muted"><SfProjectMessage id="/source_a8947048bdabc3432a87fddb" /></div>
          <div className="mt-1 text-sm font-medium">{sourceLabel}</div>
          <div className="mt-1 font-mono text-[10px] text-text-muted">{compactHash(session.sourceBindingHash)}</div>
        </div>
        <div className="rounded-lg border border-border bg-bg-base p-3">
          <div className="text-[10px] text-text-muted"><SfProjectMessage id="/source_13a7c655a7d4213c0c7e77e8" /></div>
          <div className="mt-1 text-sm font-medium">{session.production.status === 'brief-ready' ? <SfProjectMessage2 id="/source_43335474ef5749ac198dedc6" /> : <SfProjectMessage3 id="/source_34115f6722da14d137ac5a57" />}</div>
          <div className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_b33cb4031620161655f7a331" params={{p0: (session.production.currentBriefRevision ?? 0), p1: (session.production.currentBuildNumber == null ? 'Build 0' : getSfHelperCopy().text("/source_500ab8d88fcbb5e8200a6dac",{p0:(`${(session.production.currentBuildNumber)}`)}))}} /></div>
        </div>
        <div className="rounded-lg border border-border bg-bg-base p-3">
          <div className="text-[10px] text-text-muted"><SfProjectMessage id="/source_ca745aa338649b8349ced45c" /></div>
          <div className="mt-1 text-sm font-medium">{readOnly ? <SfProjectMessage2 id="/source_bad18c6fc53599295505b39d" /> : hasAI ? <SfProjectMessage2 id="/source_00844fb60f82b1ee5231aeab" /> : <SfProjectMessage2 id="/source_d3fb13ed3663a49394446fa1" />}</div>
          <div className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_54f4e49054d9f8d9f4cedef8" /></div>
        </div>
      </div>
    </header>

    {session.sourceIssue && <div role="alert" className="rounded-lg border border-danger/40 bg-danger/5 p-4 text-sm text-danger"><SfProjectMessage id="/source_2a8a418af2b0040777f59f69" params={{p0: (<AlertTriangle className="mr-2 inline h-4 w-4" aria-hidden="true" />), p1: (session.sourceIssue)}} /></div>}
    {error && <div role="alert" className="rounded-lg border border-danger/40 bg-danger/5 p-4 text-sm text-danger">{error}</div>}
    {notice && <div role="status" className="rounded-lg border border-success/30 bg-success/5 p-4 text-sm text-success">{notice}</div>}
    {readOnly && <TextOpenWorldCreatorBriefEvidence session={session} />}

    <fieldset disabled={readOnly} className="contents">
    <section className="rounded-xl border border-border bg-bg-elevated p-5">
      <h2 className="text-base font-semibold"><SfProjectMessage id="/source_5483ce7c8844db1b684a8982" /></h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <TextField id="tow-title" label={sfProjectCopy3.text("/source_105387457196408f7ed3d511")} value={draft.gameTitle} onChange={gameTitle => updateDraft({ gameTitle })} />
        <label className="block space-y-1.5" htmlFor="tow-protagonist-mode">
          <span className="text-xs font-medium"><SfProjectMessage id="/source_c803442a698fd0e997d78e8f" /></span>
          <select id="tow-protagonist-mode" value={draft.protagonistMode}
            className="w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm"
            onChange={event => updateProtagonist(event.target.value as TextOpenWorldCreatorBriefDraftV1['protagonistMode'])}>
            <option value="author-defined"><SfProjectMessage id="/source_a7c93c16eb5896a5ec5c54bb" /></option>
            <option value="source-character"><SfProjectMessage id="/source_7573efed922586a35cf0b5fe" /></option>
          </select>
        </label>
        {sourceCharacterMode && <label className="block space-y-1.5" htmlFor="tow-protagonist-resource">
          <span className="text-xs font-medium"><SfProjectMessage id="/source_d5d9b6d391d3c8e526556ee4" /></span>
          <select id="tow-protagonist-resource" value={draft.protagonistSourceResourceKey ?? ''}
            disabled={!currentRoleChoices?.options.length}
            className="w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm"
            onChange={event => updateProtagonist('source-character', event.target.value)}>
            <option value="">{currentRoleChoices ? <SfProjectMessage2 id="/source_d36e9985750161b417d5517d" /> : readOnly
              ? (draft.protagonistSourceResourceKey ?? <SfProjectMessage2 id="/source_97536615ba36083292d8e56d" />) : <SfProjectMessage2 id="/source_0e83373ced94bcfcb6297dff" />}</option>
            {readOnly && draft.protagonistSourceResourceKey && <option value={draft.protagonistSourceResourceKey}>
              {draft.protagonistSourceResourceKey}
            </option>}
            {currentRoleChoices?.options.map(option => <option key={option.resourceKey} value={option.resourceKey}>
              {option.label}
            </option>)}
          </select>
          {currentRoleChoices?.error && <span role="alert" className="block text-xs text-danger">{briefErrorText(projectUiMessageText(currentRoleChoices.error, getLang()))}</span>}
          {currentRoleChoices && !currentRoleChoices.error && currentRoleChoices.options.length === 0 &&
            <span className="block text-xs text-text-muted"><SfProjectMessage id="/source_b12d11dc00836bf89d495311" /></span>}
        </label>}
        <TextField id="tow-player-role" label={sfProjectCopy.text("/source_0b8c75b13825a56cb8189576")} value={draft.playerRole} multiline onChange={playerRole => updateDraft({ playerRole })} />
        <TextField id="tow-protagonist" label={sfProjectCopy.text("/source_8890eb2b69dc2097a097b05a")} value={draft.protagonistDirective} multiline onChange={protagonistDirective => updateDraft({ protagonistDirective })} />
        <TextField id="tow-fantasy" label={sfProjectCopy.text("/source_f81bc08b7a1c8f5d1d39bead")} value={draft.playerFantasy} multiline onChange={playerFantasy => updateDraft({ playerFantasy })} />
        <TextField id="tow-core-goal" label={sfProjectCopy.text("/source_facaa39ed338716fae080c9a")} value={draft.coreGoal} multiline onChange={coreGoal => updateDraft({ coreGoal })} />
        <TextField id="tow-conflict" label={sfProjectCopy3.text("/source_9b9dc0eeb3044f517839ce18")} value={draft.primaryConflict} multiline onChange={primaryConflict => updateDraft({ primaryConflict })} />
        <TextField id="tow-opening" label={sfProjectCopy.text("/source_cf3a9a838c68267926136361")} value={draft.openingSituation} multiline onChange={openingSituation => updateDraft({ openingSituation })} />
        <LinesField id="tow-pillars" label={sfProjectCopy.text("/source_6dd5d65ca9e5c5713a58c9db")} value={draft.experiencePillars} onChange={experiencePillars => updateDraft({ experiencePillars })} />
        <LinesField id="tow-tone" label={sfProjectCopy.text("/source_322ae941eb77e81355cae2d2")} value={draft.toneKeywords} onChange={toneKeywords => updateDraft({ toneKeywords })} />
      </div>
    </section>

    <section className="rounded-xl border border-border bg-bg-elevated p-5">
      <h2 className="text-base font-semibold"><SfProjectMessage id="/source_1726e320d1207ec9dfc2cc3f" /></h2>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <LinesField id="tow-must-keep" label={sfProjectCopy3.text("/source_912f41484eb5fd9b662789af")} value={draft.mustKeep} onChange={mustKeep => updateDraft({ mustKeep })} />
        <LinesField id="tow-inferences" label={sfProjectCopy.text("/source_a05d2e79a4bfc46c20180128")} value={draft.allowedInferences} onChange={allowedInferences => updateDraft({ allowedInferences })} />
        <LinesField id="tow-forbidden" label={sfProjectCopy.text("/source_9de0f2b56791911016fe7a13")} value={draft.forbiddenChanges} onChange={forbiddenChanges => updateDraft({ forbiddenChanges })} />
        <LinesField id="tow-boundaries" label={sfProjectCopy.text("/source_ca133ccb83c49172faaa5234")} value={draft.contentBoundaries} onChange={contentBoundaries => updateDraft({ contentBoundaries })} />
        <TextField id="tow-rating" label={sfProjectCopy3.text("/source_56a81eecaeb87317f0a4ad40")} value={draft.contentRating} onChange={contentRating => updateDraft({ contentRating })} />
        <TextField id="tow-notes" label={sfProjectCopy.text("/source_3717853caf9472440345b1a2")} value={draft.authorNotes} multiline onChange={authorNotes => updateDraft({ authorNotes })} />
      </div>
    </section>

    <section className="rounded-xl border border-border bg-bg-elevated p-5">
      <h2 className="text-base font-semibold"><SfProjectMessage id="/source_28a4fe26da323cd462ac17a8" /></h2>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <label className="space-y-1.5 text-xs font-medium" htmlFor="tow-regions"><SfProjectMessage id="/source_70f5e8d795d87774df944fa7" params={{p0: (<input id="tow-regions" type="number" min={1} max={12} value={draft.scale.regions}
            className="mt-1 w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm"
            onChange={event => updateScale({ regions: Number(event.target.value) })} />)}} /></label>
        <RangeField id="tow-locations" label={sfProjectCopy.text("/source_5369ff6f3224e118210c0c6f")} value={draft.scale.namedLocations} onChange={namedLocations => updateScale({ namedLocations })} />
        <RangeField id="tow-mainline" label={sfProjectCopy.text("/source_f54412a960c9bc9f762bde3a")} value={draft.scale.mainlineStages} onChange={mainlineStages => updateScale({ mainlineStages })} />
        <label className="space-y-1.5 text-xs font-medium" htmlFor="tow-endings"><SfProjectMessage id="/source_f1858675fe213f19f42d85d4" params={{p0: (<input id="tow-endings" type="number" min={TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_V1.minimum}
            max={TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_V1.maximum} value={draft.scale.endings}
            aria-invalid={!endingCountReady} aria-describedby={endingCountReady ? undefined : 'tow-ending-count-error'}
            className="mt-1 w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm"
            onChange={event => updateScale({ endings: Number(event.target.value) })} />), p1: (!endingCountReady && <span id="tow-ending-count-error" className="mt-1 block text-text-muted">
            {sfProjectCopy3.text('/source_02c725f7e4ef7152cff234ea', { p0: TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_V1.minimum, p1: TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_V1.maximum })}
          </span>)}} /></label>
        <label className="space-y-1.5 text-xs font-medium" htmlFor="tow-threads"><SfProjectMessage id="/source_3904c54b82f64c854af9dddd" params={{p0: (<input id="tow-threads" type="number" min={0} max={30} value={draft.scale.significantStorylines}
            className="mt-1 w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm"
            onChange={event => updateScale({ significantStorylines: Number(event.target.value) })} />)}} /></label>
        <RangeField id="tow-ordinary" label={sfProjectCopy.text("/source_0f066c97b89a51621d368ee0")} value={draft.scale.ordinaryQuests} onChange={ordinaryQuests => updateScale({ ordinaryQuests })} />
        <RangeField id="tow-templates" label={sfProjectCopy.text("/source_f46ec7482cc2e783869750e0")} value={draft.scale.taskTemplates} onChange={taskTemplates => updateScale({ taskTemplates })} />
        <RangeField id="tow-events" label={sfProjectCopy.text("/source_f8b3819f8bab0ca828c674cd")} value={draft.scale.randomEvents} onChange={randomEvents => updateScale({ randomEvents })} />
        <RangeField id="tow-required-minutes" label={sfProjectCopy.text("/source_a21ed5142519ebed1db7358b")} value={draft.scale.requiredPlayMinutes} onChange={requiredPlayMinutes => updateScale({ requiredPlayMinutes })} />
        <RangeField id="tow-optional-minutes" label={sfProjectCopy.text("/source_08c651d9685794980170ccd1")} value={draft.scale.optionalInventoryMinutes} onChange={optionalInventoryMinutes => updateScale({ optionalInventoryMinutes })} />
        <label className="space-y-1.5 text-xs font-medium" htmlFor="tow-audio"><SfProjectMessage id="/source_944a60c2164700da1a340992" params={{p0: (<select id="tow-audio" value={draft.media.audio}
            className="mt-1 w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm"
            onChange={event => setDraft(current => current ? {
              ...current, media: { ...current.media, audio: event.target.value as 'none' | 'optional' },
            } : current)}>
            <option value="none"><SfProjectMessage id="/source_1d77c63dc6ac0a4d3d481bd1" /></option><option value="optional"><SfProjectMessage id="/source_537352400c495fb8f6d5fcd0" /></option>
          </select>)}} /></label>
        <TextField id="tow-art" label={sfProjectCopy3.text("/source_c76862548017e0e53352ef92")} value={draft.media.artDirection} multiline onChange={artDirection => setDraft(current => current ? { ...current, media: { ...current.media, artDirection } } : current)} />
      </div>
      <p className="mt-4 rounded-lg border border-border bg-bg-base p-3 text-xs leading-6 text-text-muted">
        <SfProjectMessage id="/source_7535de2939132bcc0efc34f4" /></p>
    </section>

    <section className="rounded-xl border border-border bg-bg-elevated p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-base font-semibold"><SfProjectMessage id="/source_eccd3ce4cc9e190f054b3bcc" /></h2>
          <p className="mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_bf5a89a001b9ae0c3b1a1c60" /></p></div>
        <button type="button" disabled={readOnly || !hasAI || !endingCountReady || Boolean(busy) || Boolean(session.sourceIssue)} onClick={consult}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-40"><SfProjectMessage id="/source_50bc075a03bbe1c43e055680" params={{p0: (busy === 'consulting' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />)}} /></button>
      </div>
      <TextField id="tow-follow-up" label={sfProjectCopy.text("/source_5e39706aaaf31b28e7cb5ed7")} value={followUp} multiline onChange={setFollowUp} />
      {session.candidate && <article className="mt-4 space-y-3 rounded-lg border border-accent/30 bg-accent/5 p-4" data-testid="text-open-world-creator-brief-candidate">
        <h3 className="text-sm font-semibold">{session.candidate.synthesis.suggestedTitle}</h3>
        <p className="text-xs leading-6 text-text-muted">{session.candidate.synthesis.understandingSummary}</p>
        <div className="grid gap-3 text-xs md:grid-cols-2">
          <div><strong><SfProjectMessage id="/source_d9c425fd1e1b71ef45c3053e" /></strong><p className="mt-1 leading-5 text-text-muted">{session.candidate.synthesis.experiencePromise}</p></div>
          <div><strong><SfProjectMessage id="/source_f65cb06055912f5d7204127a" /></strong><p className="mt-1 leading-5 text-text-muted">{session.candidate.synthesis.protagonistFit}</p></div>
          <div><strong><SfProjectMessage id="/source_4eba98f451b1c47f550528a4" /></strong><ul className="mt-1 list-disc pl-5 text-text-muted">{session.candidate.synthesis.sourceUsePlan.map(item => <li key={item}>{item}</li>)}</ul></div>
          <div><strong><SfProjectMessage id="/source_af75e78cac28095f4013ab59" /></strong><ul className="mt-1 list-disc pl-5 text-text-muted">{session.candidate.synthesis.risks.map(item => <li key={item}>{item}</li>)}</ul></div>
        </div>
        <button type="button" disabled={readOnly} onClick={applyCandidate} className="rounded-lg border border-accent px-3 py-2 text-xs text-accent"><SfProjectMessage id="/source_08a05ea0776eb7a18fef3ef0" /></button>
      </article>}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <LinesField id="tow-unresolved" label={sfProjectCopy2.text("/source_1b03c7a7fb7953ec27f01da3", {p0: (`${(draft.unresolvedQuestions.length)}`)})} value={draft.unresolvedQuestions}
          hint={sfProjectCopy3.text("/source_69a5e785e57a949aa721809e")} onChange={unresolvedQuestions => updateDraft({ unresolvedQuestions })} />
        <LinesField id="tow-assumptions" label={sfProjectCopy.text("/source_f9c535b415c7e8d6d6d31d5e")} value={draft.acceptedAssumptions}
          onChange={acceptedAssumptions => updateDraft({ acceptedAssumptions })} />
      </div>
    </section>

    <section className="rounded-xl border border-border bg-bg-elevated p-5">
      <h2 className="text-base font-semibold"><SfProjectMessage id="/source_7e76cd1d1be85c08fe26f7a1" /></h2>
      <dl className="mt-4 grid gap-2 text-xs md:grid-cols-2">
        {fixedBoundary.map(([key, value]) => <div key={key} className="flex justify-between gap-3 rounded-lg border border-border bg-bg-base px-3 py-2">
          <dt className="text-text-muted">{key}</dt><dd className="font-mono text-right">{String(value)}</dd>
        </div>)}
      </dl>
      <div className="mt-5 space-y-2">
        {([
          ['sourceIdentityReviewed', sfDisplayCopy.text("/source_c5882e2e777c542f04260076")],
          ['productBoundaryReviewed', sfDisplayCopy.text("/source_c0e21e708540c40417f00081")],
          ['unresolvedItemsClosed', sfDisplayCopy.text("/source_110d01f2540410013693a48c")],
          ['directPublishWorkflowReviewed', sfDisplayCopy.text("/source_31aaf6ea780954b746510ca8")],
        ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2 text-xs leading-5">
          <input type="checkbox" className="mt-1" checked={acknowledgements[key]}
            onChange={event => setAcknowledgements(current => ({ ...current, [key]: event.target.checked }))} />
          <span>{label}</span>
        </label>)}
      </div>
    </section>

    <footer className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg-elevated/95 p-4 shadow-lg backdrop-blur">
      <div className="text-xs text-text-muted">
        {session.confirmedBrief
          ? <><SfProjectMessage id="/source_dfed2278754afbed01a7d058" params={{p0: (<CheckCircle2 className="mr-1 inline h-4 w-4 text-success" />), p1: (session.confirmedBrief.revision)}} /></>
          : <SfProjectMessage2 id="/source_2cfa411bed626c1b3dc052ba" />}
        {session.confirmedBrief && !canContinue && !busy && <p className="mt-1"><SfProjectMessage id="/source_19b01479a75d066833a62f71" /></p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {session.confirmedBrief && props.onContinue && <button type="button" disabled={!canContinue}
          onClick={() => props.onContinue?.(session)}
          data-testid="text-open-world-creator-brief-continue"
          className="inline-flex items-center gap-2 rounded-lg border border-accent px-4 py-2 text-xs font-semibold text-accent disabled:opacity-40"><SfProjectMessage id="/source_0b55c15c9f664e3ee9f281ef" params={{p0: (<ArrowRight className="h-4 w-4" />)}} /></button>}
        <button type="button" disabled={readOnly || Boolean(busy) || Boolean(session.sourceIssue) || !(session.selection ?? props.selection)} onClick={resetDraft}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs disabled:opacity-40"><SfProjectMessage id="/source_5787d3f00604ab3277d75ed4" params={{p0: (<RotateCcw className="h-4 w-4" />)}} /></button>
        <button type="button" disabled={readOnly || !endingCountReady || Boolean(busy) || Boolean(session.sourceIssue)} onClick={saveDraft}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs disabled:opacity-40"><SfProjectMessage id="/source_617b46aeaa10c8806a47376b" params={{p0: (busy === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />)}} /></button>
        <button type="button" disabled={!canConfirm} onClick={confirm} data-testid="text-open-world-creator-brief-confirm"
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"><SfProjectMessage id="/source_883ccd97169bf5f850facd4e" params={{p0: (busy === 'confirming' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCheck2 className="h-4 w-4" />)}} /></button>
      </div>
    </footer>
    </fieldset>
  </main>
}

export default TextOpenWorldCreatorBriefStudio
