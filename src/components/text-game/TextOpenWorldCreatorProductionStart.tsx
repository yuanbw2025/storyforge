import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getProductionStartCopy} from '../../i18n/project-copy-browser'
import {getLang as getSfDisplayLocale,useTranslation as useSfFormatLocale} from "../../i18n"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { sumProductTaskBudgetReservationsV1 } from '../../lib/product-production/task-budget-totals'
import { useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  GitFork,
  Loader2,
  Play,
  ShieldCheck,
  WalletCards,
} from 'lucide-react'
import type { TextOpenWorldCreatorBriefSessionV1 } from '../../lib/open-world/creator-brief'
import { createTextOpenWorldCreatorSourceLocatorV1 } from '../../lib/open-world/creator-brief-persistence'
import type { TextOpenWorldCreatorStartPreparationV1 } from '../../lib/open-world/creator-production-start'
import {
  authorizeTextOpenWorldCreatorProductionStartV1,
  previewTextOpenWorldCreatorProductionStartV1,
} from '../../lib/product-production/service'
import type {
  TextOpenWorldCreatorProductionPreflightConfirmationV1,
  TextOpenWorldCreatorProductionPreflightV1,
  TextOpenWorldSourceRightsBasisV1,
} from '../../lib/types'

export interface TextOpenWorldCreatorProductionStartProps {
  session: TextOpenWorldCreatorBriefSessionV1
  preflight: TextOpenWorldCreatorProductionPreflightV1
  confirmation: TextOpenWorldCreatorProductionPreflightConfirmationV1
  onBack: () => void
  onStarted: (productionId: number) => void
}

function compactHash(value: string): string {
  return `${value.slice(0, 10)}…${value.slice(-8)}`
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat(getSfDisplayLocale()).format(value)
}

function formatDuration(milliseconds: number): string {
  const copy=getProductionStartCopy()

  const seconds = Math.max(1, Math.round(milliseconds / 1_000))
  return seconds >= 3_600 ? copy.text("/source_f34c8f0bb40c7d68829c7dd8",{p0:(`${((seconds / 3_600).toFixed(1))}`)})
    : seconds >= 60 ? copy.text("/source_ef98cc7d85d2d76b52967cf8",{p0:(`${(Math.round(seconds / 60))}`)}) : copy.text("/source_67d54f9c74b780b7c8b29102",{p0:(`${(seconds)}`)})
}

function taskCost(value: number | null): string {
  const copy=getProductionStartCopy()

  return value == null ? copy.text("/source_df9fc914e49f6e97e4b6312b") : `$${value.toFixed(value >= 1 ? 2 : 4)}`
}

function defaultRightsNote(basis: TextOpenWorldSourceRightsBasisV1): string {
  const copy=getProductionStartCopy()

  if (basis === 'author-owned') return copy.text("/source_a055d7a2f4f3aa31d9618c38")
  if (basis === 'licensed') return copy.text("/source_0c13bb96281ef6a98b323feb")
  return copy.text("/source_8a11d3432e852547d5b213d5")
}

export function TextOpenWorldCreatorProductionStart(props: TextOpenWorldCreatorProductionStartProps) {
  useSfFormatLocale()

  const brief = props.session.confirmedBrief
  const [rightsBasis, setRightsBasis] = useState<TextOpenWorldSourceRightsBasisV1 | ''>('')
  const [rightsNote, setRightsNote] = useState('')
  const [preparation, setPreparation] = useState<TextOpenWorldCreatorStartPreparationV1 | null>(null)
  const [busy, setBusy] = useState<'preview' | 'start' | null>(null)
  const [error, setError] = useSfProjectMessageState('')
  const nonce = useRef(crypto.randomUUID())
  const authorizedAt = useRef<number | null>(null)
  const sourceLocator = useMemo(() => (
    props.session.selection ? createTextOpenWorldCreatorSourceLocatorV1(props.session.selection) : null
  ), [props.session.selection])

  const chooseRights = (value: TextOpenWorldSourceRightsBasisV1 | '') => {
    setRightsBasis(value)
    setRightsNote(value ? defaultRightsNote(value) : '')
    setPreparation(null)
    authorizedAt.current = null
  }

  const preview = async () => {
    if (!brief || !sourceLocator || !rightsBasis || !rightsNote.trim()) return
    setBusy('preview')
    setError('')
    try {
      const frozenAt = Date.now()
      const next = await previewTextOpenWorldCreatorProductionStartV1({
        instructionLocale: getSfDisplayLocale(),
        scope: props.session.scope,
        productionId: props.session.production.id,
        briefRevision: brief.revision,
        briefHash: brief.briefHash,
        expectedStateRevision: props.session.production.stateRevision,
        sourceLocator,
        preflight: props.preflight,
        confirmation: props.confirmation,
        rightsBasis,
        rightsNote,
        authorizationNonce: nonce.current,
        authorizedAt: frozenAt,
      })
      authorizedAt.current = frozenAt
      setPreparation(next)
    } catch (cause) {
      authorizedAt.current = null
      setPreparation(null)
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setBusy(null)
    }
  }

  const start = async () => {
    if (!brief || !sourceLocator || !rightsBasis || !rightsNote.trim()
      || !preparation || authorizedAt.current == null) return
    setBusy('start')
    setError('')
    try {
      await authorizeTextOpenWorldCreatorProductionStartV1({
        instructionLocale: preparation.start.executionBrief.instructionLocale,
        scope: props.session.scope,
        productionId: props.session.production.id,
        briefRevision: brief.revision,
        briefHash: brief.briefHash,
        expectedStateRevision: props.session.production.stateRevision,
        sourceLocator,
        preflight: props.preflight,
        confirmation: props.confirmation,
        rightsBasis,
        rightsNote,
        authorizationNonce: nonce.current,
        authorizedAt: authorizedAt.current,
        expectedPlanHash: preparation.start.productionPlanHash,
      })
      props.onStarted(props.session.production.id)
    } catch (cause) {
      setPreparation(null)
      authorizedAt.current = null
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setBusy(null)
    }
  }

  if (!brief || !sourceLocator) return <main className="mx-auto w-full max-w-6xl p-5">
    <section role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-5 text-sm text-danger"><SfProjectMessage id="/source_dcf38de90f9ea1004cd9edf0" params={{p0: (<button type="button" onClick={props.onBack} className="ml-3 underline"><SfProjectMessage2 id="/source_6ac408937df50ca23dffe96c" /></button>)}} /></section>
  </main>

  const tasks = preparation?.plan.tasks ?? []
  const groups = [...new Set(tasks.map(task => task.concurrencyGroup))]
  const total = sumProductTaskBudgetReservationsV1(tasks)

  return <main className="mx-auto w-full max-w-7xl space-y-5 p-4 text-text-primary md:p-6"
    data-testid="text-open-world-creator-production-start">
    <header className="rounded-xl border border-border bg-bg-elevated p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-[10px] font-semibold tracking-[0.2em] text-accent"><SfProjectMessage id="/source_439543ab5f4bba25635592b4" /></span>
          <h1 className="mt-2 text-xl font-semibold"><SfProjectMessage id="/source_59d374b9a4b31fc0503038a7" /></h1>
          <p className="mt-2 max-w-4xl text-xs leading-6 text-text-muted">
            <SfProjectMessage id="/source_681e04fcaf81627991dc88a5" /></p>
        </div>
        <button type="button" onClick={props.onBack} disabled={busy != null}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs disabled:opacity-40"><SfProjectMessage id="/source_1de5df4a91f7aa0f1d3c5ebb" params={{p0: (<ArrowLeft className="h-4 w-4" />)}} /></button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-[10px] text-text-muted">
        <span className="rounded-full border border-border bg-bg-base px-3 py-1"><SfProjectMessage2 id="/source_db1648545b70fc0a57651bba" params={{p0: (brief.revision)}} /></span>
        <span className="rounded-full border border-border bg-bg-base px-3 py-1"><SfProjectMessage id="/source_3c2616df08cadb3fb1277f81" params={{p0: (brief.sourceBinding.kind === 'world-release' ? 'WorldRelease' : getSfHelperCopy().text("/source_2d48a7731fb3325df50b37ee"))}} /></span>
        <span className="rounded-full border border-border bg-bg-base px-3 py-1 font-mono">{compactHash(brief.briefHash)}</span>
      </div>
    </header>

    {error && <div role="alert" className="rounded-lg border border-danger/40 bg-danger/5 p-4 text-sm text-danger">
      <AlertTriangle className="mr-2 inline h-4 w-4" />{error}
      <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_6deee118afb9b1bc6b686f78" /></p>
    </div>}

    <section className="rounded-xl border border-border bg-bg-elevated p-5">
      <h2 className="flex items-center gap-2 text-base font-semibold"><SfProjectMessage id="/source_d47e88745fad491daafd5ac7" params={{p0: (<ShieldCheck className="h-4 w-4 text-accent" />)}} /></h2>
      <p className="mt-1 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_dda26116b2a08d5a3c11f419" /></p>
      <div className="mt-4 grid gap-4 md:grid-cols-[260px_minmax(0,1fr)]">
        <label className="grid gap-1.5 text-xs font-medium"><SfProjectMessage id="/source_acdd8abcef8efeea228854d8" params={{p0: (<select value={rightsBasis} onChange={event => chooseRights(event.target.value as TextOpenWorldSourceRightsBasisV1 | '')}
            className="rounded-lg border border-border bg-bg-base px-3 py-2 text-sm">
            <option value=""><SfProjectMessage id="/source_ec5768ae6eebc59d9c218d1d" /></option>
            <option value="author-owned"><SfProjectMessage id="/source_282b4ec9a44cb25e22c9d2a8" /></option>
            <option value="licensed"><SfProjectMessage id="/source_0cb6ff62f46da6d1d0fca2ab" /></option>
            <option value="public-domain"><SfProjectMessage id="/source_fc8bc0a8136410a68f16836d" /></option>
          </select>)}} /></label>
        <label className="grid gap-1.5 text-xs font-medium"><SfProjectMessage id="/source_72adabf82043869ed33a8445" params={{p0: (<textarea value={rightsNote} rows={3} maxLength={2_000}
            onChange={event => { setRightsNote(event.target.value); setPreparation(null); authorizedAt.current = null }}
            className="rounded-lg border border-border bg-bg-base px-3 py-2 text-sm" />)}} /></label>
      </div>
      <button type="button" onClick={() => void preview()}
        disabled={busy != null || !rightsBasis || !rightsNote.trim()}
        className="mt-4 inline-flex items-center gap-2 rounded-lg border border-accent/40 bg-accent/10 px-4 py-2 text-xs font-semibold text-accent disabled:opacity-40"><SfProjectMessage id="/source_73c32be887a55e5da0f5521d" params={{p0: (busy === 'preview' ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitFork className="h-4 w-4" />)}} /></button>
    </section>

    {preparation && <>
      <section className="rounded-xl border border-border bg-bg-elevated p-5" data-testid="text-open-world-creator-plan-preview">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold"><SfProjectMessage id="/source_0d1e0ef90c4799fe069f6d20" params={{p0: (<WalletCards className="h-4 w-4 text-accent" />), p1: (preparation.buildNumber)}} /></h2>
            <p className="mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_1474ee41a5255e8e8b3ddaf7" params={{p0: (props.preflight.providerBinding.provider), p1: (props.preflight.providerBinding.model), p2: (tasks.length), p3: (groups.length)}} /></p>
          </div>
          <span className="rounded-full border border-success/30 bg-success/5 px-3 py-1 text-[10px] text-success"><SfProjectMessage id="/source_e2bdc56f3ce800f6deaa283f" params={{p0: (<CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />)}} /></span>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <article className="rounded-lg bg-bg-base p-3 text-xs"><span className="text-text-muted"><SfProjectMessage id="/source_bc9b653fb09406eaa49ad44a" /></span><strong className="mt-1 block">{total.modelCalls}</strong></article>
          <article className="rounded-lg bg-bg-base p-3 text-xs"><span className="text-text-muted"><SfProjectMessage id="/source_607f953adb95480eabea30d1" /></span><strong className="mt-1 block">{formatNumber(total.inputTokens)} / {formatNumber(total.outputTokens)}</strong></article>
          <article className="rounded-lg bg-bg-base p-3 text-xs"><span className="text-text-muted"><SfProjectMessage id="/source_9846ea35eaf5910502ae4928" /></span><strong className="mt-1 block">{taskCost(total.maximumCostUsd)}</strong></article>
          <article className="rounded-lg bg-bg-base p-3 text-xs"><span className="text-text-muted"><SfProjectMessage id="/source_4c06984ddf22bce69a20ab65" /></span><strong className="mt-1 block">{formatDuration(total.durationMs)} / {(total.storageBytes / 1_000_000).toFixed(0)} MB</strong></article>
        </div>
        <dl className="mt-4 grid gap-2 text-[10px] text-text-muted md:grid-cols-3">
          <div className="rounded border border-border bg-bg-base p-3"><dt><SfProjectMessage id="/source_a782bdeb21b5ebd401244f6d" /></dt><dd className="mt-1 font-mono" title={brief.briefHash}>{compactHash(brief.briefHash)}</dd></div>
          <div className="rounded border border-border bg-bg-base p-3"><dt><SfProjectMessage id="/source_ffa47a65b6eda025ee396c26" /></dt><dd className="mt-1 font-mono" title={preparation.sourcePlan.planHash}>{compactHash(preparation.sourcePlan.planHash)}</dd></div>
          <div className="rounded border border-border bg-bg-base p-3"><dt><SfProjectMessage id="/source_2f689f73ae7f35cadad4068b" /></dt><dd className="mt-1 font-mono" title={preparation.start.productionPlanHash}>{compactHash(preparation.start.productionPlanHash)}</dd></div>
        </dl>
      </section>

      <section className="rounded-xl border border-border bg-bg-elevated p-5">
        <h2 className="text-base font-semibold"><SfProjectMessage id="/source_910052aab5f03cea1263a047" /></h2>
        <p className="mt-1 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_39ca272738628542bd36b4d6" /></p>
        <div className="mt-4 grid gap-3 lg:grid-cols-2" data-testid="text-open-world-creator-plan-tasks">
          {tasks.map(task => <article key={task.taskKey} className="rounded-lg border border-border bg-bg-base p-4">
            <div className="flex items-start justify-between gap-3"><strong className="text-xs">{task.taskKey}</strong><span className="rounded bg-bg-elevated px-2 py-1 text-[9px] text-accent">{task.lane} · {task.executionMode}</span></div>
            <p className="mt-2 text-[10px] leading-5 text-text-muted"><SfProjectMessage id="/source_2190c133b95c697855d82c09" params={{p0: (task.dependsOn.length ? task.dependsOn.join('、') : getSfHelperCopy().text("/source_5491701e1c3a8cfd9553d76c")), p1: (<br />), p2: (task.concurrencyGroup), p3: (task.maxAttempts), p4: (formatDuration(task.timeoutMs)), p5: (<br />), p6: (task.budgetReservation.modelCalls), p7: (formatNumber(task.budgetReservation.inputTokens)), p8: (formatNumber(task.budgetReservation.outputTokens)), p9: (taskCost(task.budgetReservation.maximumCostUsd)), p10: (<br />), p11: (task.acceptanceGateIds.length ? task.acceptanceGateIds.join('、') : getSfHelperCopy().text("/source_d66478816409429a63a8da5d"))}} /></p>
          </article>)}
        </div>
      </section>

      <section className="rounded-xl border border-success/30 bg-success/5 p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold"><SfProjectMessage id="/source_d875558266544069b413bc59" params={{p0: (<Play className="h-4 w-4" />)}} /></h2>
        <p className="mt-2 text-xs leading-6 text-text-muted">
          <SfProjectMessage id="/source_25b11a4927ebd4e9e3d3ea9a" /></p>
        <button type="button" onClick={() => void start()} disabled={busy != null}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-success px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-40"><SfProjectMessage id="/source_b297cfa3fdb015b4532a7429" params={{p0: (busy === 'start' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock3 className="h-4 w-4" />)}} /></button>
      </section>
    </>}
  </main>
}

export default TextOpenWorldCreatorProductionStart
