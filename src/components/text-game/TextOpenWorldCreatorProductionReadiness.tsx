import { getLang } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { presentTextOpenWorldPreflightDiagnosticV1 } from '../../lib/open-world/creator-production-preflight'
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import {getProjectCopy as getSfHelperCopy2} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale} from "../../i18n"
import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Coins,
  Database,
  ExternalLink,
  KeyRound,
  Loader2,
  Server,
  ShieldCheck,
} from 'lucide-react'
import type {
  TextOpenWorldCreatorProductionPreflightConfirmationV1,
  TextOpenWorldCreatorProductionPreflightV1,
  TextOpenWorldProductionBudgetProfileV1,
} from '../../lib/types'
import {
  readTextOpenWorldCreatorConsultationUsageV1,
  type TextOpenWorldCreatorBriefSessionV1,
  type TextOpenWorldCreatorConsultationUsageV1,
} from '../../lib/open-world/creator-brief'
import {
  confirmTextOpenWorldCreatorProductionPreflightV1,
  createTextOpenWorldCreatorProductionPreflightV1,
  defaultTextOpenWorldCreatorPricingModeV1,
  isTextOpenWorldCreatorLocalEndpointV1,
  type TextOpenWorldCreatorManualPriceV1,
  type TextOpenWorldCreatorPreflightAcknowledgementV1,
  type TextOpenWorldCreatorPricingModeV1,
} from '../../lib/open-world/creator-production-preflight'
import { knownProviderModelPrice } from '../../lib/ai/usage-log'
import { useAIConfigStore } from '../../stores/ai-config'

export interface TextOpenWorldCreatorProductionReadinessProps {
  session: TextOpenWorldCreatorBriefSessionV1
  onBack: () => void
  onOpenSettings?: () => void
  onConfirmed?: (
    confirmation: TextOpenWorldCreatorProductionPreflightConfirmationV1,
    preflight: TextOpenWorldCreatorProductionPreflightV1,
  ) => void
}

const EMPTY_ACKNOWLEDGEMENT: TextOpenWorldCreatorPreflightAcknowledgementV1 = {
  credentialPolicyReviewed: false,
  providerAndModelReviewed: false,
  priceAndBudgetReviewed: false,
  mediaCostBoundaryReviewed: false,
}

function formatTokens(value: number): string {
  return new Intl.NumberFormat(getSfDisplayLocale()).format(value)
}

function formatDuration(milliseconds: number): string {
  const minutes = Math.round(milliseconds / 60_000)
  return minutes >= 60 ? getSfHelperCopy().text("/source_f34c8f0bb40c7d68829c7dd8",{p0:(`${((minutes / 60).toFixed(1))}`)}) : getSfHelperCopy().text("/source_ef98cc7d85d2d76b52967cf8",{p0:(`${(minutes)}`)})
}

function formatBytes(value: number): string {
  return `${(value / 1_000_000).toFixed(0)} MB`
}

function compactHash(value: string): string {
  return `${value.slice(0, 10)}…${value.slice(-8)}`
}

function cost(value: number | null): string {
  return value == null ? getSfHelperCopy().text("/source_f1632d9b47563ba85c183880") : `$${value.toFixed(value >= 1 ? 2 : 4)}`
}

export function TextOpenWorldCreatorProductionReadiness(
  props: TextOpenWorldCreatorProductionReadinessProps,
) {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()

  const aiConfig = useAIConfigStore(state => state.config)
  const rememberApiKey = useAIConfigStore(state => state.rememberApiKey)
  const presets = useAIConfigStore(state => state.presets)
  const taskRoutes = useAIConfigStore(state => state.taskRoutes)
  const [pricingMode, setPricingMode] = useState<TextOpenWorldCreatorPricingModeV1>(() => (
    defaultTextOpenWorldCreatorPricingModeV1(aiConfig, props.session.scope.projectId)
  ))
  const [manualPrice, setManualPrice] = useState<TextOpenWorldCreatorManualPriceV1>({
    inputUsdPerMillionTokens: null,
    outputUsdPerMillionTokens: null,
    sourceLabel: '',
    asOf: new Date().toISOString().slice(0, 10),
  })
  const [resourceProfile, setResourceProfile] = useState<TextOpenWorldProductionBudgetProfileV1>('standard-v1')
  const [preflight, setPreflight] = useState<Awaited<ReturnType<
    typeof createTextOpenWorldCreatorProductionPreflightV1
  >> | null>(null)
  const [acknowledgement, setAcknowledgement] = useState(EMPTY_ACKNOWLEDGEMENT)
  const [confirmation, setConfirmation] = useState<TextOpenWorldCreatorProductionPreflightConfirmationV1 | null>(null)
  const [error, setError] = useSfProjectMessageState('')
  const generation = useRef(0)
  const brief = props.session.confirmedBrief
  const hasCatalogPrice = Boolean(preflight && knownProviderModelPrice(
    preflight.providerBinding.provider,
    preflight.providerBinding.model,
  ) && preflight.providerBinding.catalogPricingEligible)
  const localEndpoint = Boolean(preflight
    && isTextOpenWorldCreatorLocalEndpointV1(preflight.providerBinding.endpointOrigin))
  const pricing = useMemo(() => ({
    mode: pricingMode,
    ...(pricingMode === 'manual' ? { manual: manualPrice } : {}),
  }), [manualPrice, pricingMode])

  useEffect(() => {
    setPricingMode(defaultTextOpenWorldCreatorPricingModeV1(aiConfig, props.session.scope.projectId))
    setManualPrice(current => ({ ...current, accountZeroCostConfirmed: false }))
    setAcknowledgement(EMPTY_ACKNOWLEDGEMENT)
    setConfirmation(null)
  }, [aiConfig, presets, props.session.scope.projectId, rememberApiKey, taskRoutes])

  useEffect(() => {
    const current = ++generation.current
    setPreflight(null)
    setConfirmation(null)
    setAcknowledgement(EMPTY_ACKNOWLEDGEMENT)
    setError('')
    if (!brief) return
    void createTextOpenWorldCreatorProductionPreflightV1({
      brief, projectId: props.session.scope.projectId, aiConfig, rememberApiKey, pricing, resourceProfile,
    }).then(result => {
      if (generation.current === current) setPreflight(result)
    }).catch(() => {
      if (generation.current === current) setError(new SfProjectCopyText("/source_ffca865637a0b230b577f71c", '无法完成生产前检查；没有创建 Build 或发出模型请求。'))
    })
    return () => { generation.current += 1 }
  }, [aiConfig, brief, presets, pricing, props.session.scope.projectId, rememberApiKey, resourceProfile, taskRoutes, setError])

  const [usageLoad, setUsageLoad] = useState<{
    session: TextOpenWorldCreatorBriefSessionV1
    usage: TextOpenWorldCreatorConsultationUsageV1 | null
  } | null>(null)
  useEffect(() => {
    const session = props.session
    if (!session.confirmedBrief) return
    let cancelled = false
    void readTextOpenWorldCreatorConsultationUsageV1(session).then(usage => {
      if (!cancelled) setUsageLoad({ session, usage })
    }).catch(() => {
      if (!cancelled) setUsageLoad({ session, usage: null })
    })
    return () => { cancelled = true }
  }, [props.session])
  const currentUsage = usageLoad?.session === props.session ? usageLoad : null
  const usage = currentUsage?.usage
  const consultationCalls = usage?.calls ?? []
  const unresolvedRequests = usage?.unresolvedRequests ?? 0
  const consultationTotals = consultationCalls.reduce((sum, item) => ({
    inputTokens: sum.inputTokens == null && item.inputTokens == null
      ? null : (sum.inputTokens ?? 0) + (item.inputTokens ?? 0),
    outputTokens: sum.outputTokens == null && item.outputTokens == null
      ? null : (sum.outputTokens ?? 0) + (item.outputTokens ?? 0),
    latencyMs: sum.latencyMs == null || item.latencyMs == null ? null : sum.latencyMs + item.latencyMs,
    costUsd: sum.costUsd == null || item.estimatedCostUsd == null ? null : sum.costUsd + item.estimatedCostUsd,
  }), { inputTokens: null as number | null, outputTokens: null as number | null,
    latencyMs: 0 as number | null, costUsd: 0 as number | null })
  const partialTokens = unresolvedRequests > 0 || consultationCalls.some(item => item.inputTokens == null || item.outputTokens == null)
  const consultationCostUsd = unresolvedRequests ? null : consultationTotals.costUsd
  const displayedConsultationCost = consultationCostUsd != null && consultationCostUsd > 0 && consultationCostUsd < 0.00005
    ? '<$0.0001' : cost(consultationCostUsd)
  const allAcknowledged = Object.values(acknowledgement).every(Boolean)

  const confirm = async () => {
    if (!brief || !preflight) return
    setError('')
    try {
      const next = await confirmTextOpenWorldCreatorProductionPreflightV1({
        brief,
        preflight,
        projectId: props.session.scope.projectId,
        aiConfig,
        rememberApiKey,
        acknowledgement,
      })
      setConfirmation(next)
      props.onConfirmed?.(next, preflight)
    } catch {
      setError(new SfProjectCopyText("/source_0df973126bd0826c4aa5e061", '当前检查尚未全部通过，或确认项不完整。'))
    }
  }

  if (!brief) return <main className="mx-auto w-full max-w-6xl p-5">
    <section role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-5 text-sm text-danger"><SfProjectMessage id="/source_9dfb3eb294f139661b964385" params={{p0: (<button type="button" onClick={props.onBack} className="ml-3 underline"><SfProjectMessage id="/source_d639e60cfaddc8c08101e5a4" /></button>)}} /></section>
  </main>

  return <main
    className="mx-auto w-full max-w-6xl space-y-5 p-4 text-text-primary md:p-6"
    data-testid="text-open-world-creator-production-readiness"
  >
    <header className="rounded-xl border border-border bg-bg-elevated p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-[10px] font-semibold tracking-[0.2em] text-accent"><SfProjectMessage id="/source_c90670a36d7ec9e2d76e3327" /></span>
          <h1 className="mt-2 text-xl font-semibold"><SfProjectMessage id="/source_ca63cccce6669ec1ca779b2e" /></h1>
          <p className="mt-2 max-w-3xl text-xs leading-6 text-text-muted">
            <SfProjectMessage id="/source_407670c362c5329db54466a6" /></p>
        </div>
        <button type="button" onClick={props.onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs hover:border-accent"><SfProjectMessage id="/source_5f95636e913a0f8dd5526c09" params={{p0: (<ArrowLeft className="h-4 w-4" aria-hidden="true" />)}} /></button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-[10px] text-text-muted">
        <span className="rounded-full border border-border bg-bg-base px-3 py-1"><SfProjectMessage id="/source_956151bee540e55c164298b9" params={{p0: (brief.revision)}} /></span>
        <span className="rounded-full border border-border bg-bg-base px-3 py-1 font-mono">{compactHash(brief.briefHash)}</span>
        <span className="rounded-full border border-border bg-bg-base px-3 py-1"><SfProjectMessage id="/source_8395e377a704d0ea3ba95952" /></span>
      </div>
    </header>

    {error && <div role="alert" className="rounded-lg border border-danger/40 bg-danger/5 p-4 text-sm text-danger">{error}</div>}
    {!preflight && !error && <div role="status" className="rounded-lg border border-border bg-bg-elevated p-4 text-sm text-text-muted"><SfProjectMessage id="/source_4d7815f7997249dd65f10c48" params={{p0: (<Loader2 className="mr-2 inline h-4 w-4 animate-spin" />)}} /></div>}

    {preflight && <>
      <section className="rounded-xl border border-border bg-bg-elevated p-5" aria-labelledby="tow-provider-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="tow-provider-heading" className="flex items-center gap-2 text-base font-semibold"><SfProjectMessage id="/source_02d4736b5d012a0183ee6f27" params={{p0: (<Server className="h-4 w-4 text-accent" />)}} /></h2>
            <p className="mt-1 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_64df409adcf158724187d280" /></p>
          </div>
          {props.onOpenSettings
            ? <button type="button" onClick={props.onOpenSettings} className="inline-flex items-center gap-2 rounded-lg border border-accent/40 px-3 py-2 text-xs text-accent"><SfProjectMessage id="/source_c487f81f6b778fb411d2d284" params={{p0: (<ExternalLink className="h-3.5 w-3.5" />)}} /></button>
            : <a href="/settings" className="inline-flex items-center gap-2 rounded-lg border border-accent/40 px-3 py-2 text-xs text-accent"><SfProjectMessage id="/source_c487f81f6b778fb411d2d284" params={{p0: (<ExternalLink className="h-3.5 w-3.5" />)}} /></a>}
        </div>
        <dl className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-border bg-bg-base p-3"><dt className="text-[10px] text-text-muted"><SfProjectMessage id="/source_663ddbdbe9e4ce68f6c4b34c" /></dt><dd className="mt-1 break-words text-sm font-medium">{preflight.providerBinding.provider}</dd></div>
          <div className="rounded-lg border border-border bg-bg-base p-3"><dt className="text-[10px] text-text-muted"><SfProjectMessage id="/source_c98e118e0a43f078bac8043a" /></dt><dd className="mt-1 break-words text-sm font-medium">{preflight.providerBinding.model || <SfProjectMessage2 id="/source_80a57e03f0717f9106a3154e" />}</dd></div>
          <div className="rounded-lg border border-border bg-bg-base p-3"><dt className="text-[10px] text-text-muted"><SfProjectMessage id="/source_875c667ebbb679ac05790bd2" /></dt><dd className="mt-1 break-all font-mono text-xs">{preflight.providerBinding.endpointOrigin || <SfProjectMessage2 id="/source_fe2f58e065e0b89c24ac29c1" />}</dd></div>
          <div className="rounded-lg border border-border bg-bg-base p-3"><dt className="text-[10px] text-text-muted"><SfProjectMessage id="/source_f3493fb9d08fb23829dcf5a2" /></dt><dd className="mt-1 flex items-center gap-1.5 text-sm font-medium"><KeyRound className="h-3.5 w-3.5" />{
            preflight.providerBinding.credentialMode === 'session' ? <SfProjectMessage2 id="/source_a822d2072d2519f2a5f2e657" />
              : preflight.providerBinding.credentialMode === 'remembered-browser' ? <SfProjectMessage2 id="/source_740ae06cc0b3a1ffa0d7a6a7" />
                : preflight.providerBinding.credentialMode === 'local-no-key' ? <SfProjectMessage2 id="/source_61bfd0b12dfea7650f4bd2fb" />
                  : <SfProjectMessage2 id="/source_694922b89176a999b6753b9a" />
          }</dd></div>
        </dl>
        <p className="mt-3 text-[11px] leading-5 text-text-muted"><SfProjectMessage id="/source_e953ad3377f3218b24e9ffb7" params={{p0: (<span className="font-mono">{compactHash(preflight.providerBinding.bindingHash)}</span>)}} /></p>
      </section>

      <section className="rounded-xl border border-border bg-bg-elevated p-5" aria-labelledby="tow-price-heading">
        <h2 id="tow-price-heading" className="flex items-center gap-2 text-base font-semibold"><SfProjectMessage id="/source_ecd18e8bd1a098382d41bccb" params={{p0: (<Coins className="h-4 w-4 text-accent" />)}} /></h2>
        <p className="mt-1 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_eb599f56e3304b1157aebc19" /></p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="space-y-1.5 text-xs font-medium" htmlFor="tow-pricing-mode"><SfProjectMessage id="/source_940531dee16ef24b4579d87e" params={{p0: (<select id="tow-pricing-mode" value={pricingMode}
              onChange={event => setPricingMode(event.target.value as TextOpenWorldCreatorPricingModeV1)}
              className="mt-1 w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm">
              <option value="catalog" disabled={!hasCatalogPrice}><SfProjectMessage id="/source_9406504994d734c2825c5555" params={{p0: (hasCatalogPrice ? '' : getSfHelperCopy2().text("/source_e24f4a6de6ad1dd0f25eb425"))}} /></option>
              <option value="manual"><SfProjectMessage id="/source_0ed5eebe49dce8a10db109a0" /></option>
              <option value="local-zero" disabled={!localEndpoint || !preflight
                || !['ollama', 'custom'].includes(preflight.providerBinding.provider)}><SfProjectMessage id="/source_38abbf8f5b330d5607ae3e97" /></option>
            </select>)}} /></label>
          {preflight.priceQuote && <div className="rounded-lg border border-border bg-bg-base p-3 text-xs">
            <div className="text-text-muted"><SfProjectMessage id="/source_ec2c0548d6287b3235f26767" /></div>
            <div className="mt-1 font-medium">{['storyforge-catalog', 'author-confirmed-local-zero'].includes(preflight.priceQuote.source) ? presentTextOpenWorldPreflightDiagnosticV1(preflight.priceQuote.sourceLabel, getLang()) : preflight.priceQuote.sourceLabel} · {preflight.priceQuote.asOf}</div>
            <div className="mt-2 font-mono text-[11px]"><SfProjectMessage id="/source_4f54d34f53f1b8a4b604bac9" params={{p0: (preflight.priceQuote.inputUsdPerMillionTokens), p1: (preflight.priceQuote.outputUsdPerMillionTokens)}} /></div>
          </div>}
        </div>
        {pricingMode === 'manual' && <div className="mt-4 grid gap-3 rounded-lg border border-border bg-bg-base p-4 md:grid-cols-2" data-testid="text-open-world-manual-price-fields">
          {preflight.providerBinding.provider === 'agnes' && preflight.providerBinding.catalogPricingEligible && <label className="flex items-start gap-2 text-xs leading-5 md:col-span-2"><SfProjectMessage id="/source_909170c67b77f97ece651f7e" params={{p0: (<input type="checkbox" checked={manualPrice.accountZeroCostConfirmed === true}
              onChange={event => setManualPrice(current => ({
                ...current,
                accountZeroCostConfirmed: event.target.checked,
                ...(event.target.checked ? {
                  inputUsdPerMillionTokens: 0,
                  outputUsdPerMillionTokens: 0,
                  sourceLabel: current.sourceLabel || getProjectCopy().text("/source_891f9a9526484f2b92315a94"),
                } : {}),
              }))} />)}} /></label>}
          <label className="text-xs text-text-muted" htmlFor="tow-input-price"><SfProjectMessage id="/source_bd782ad5f1d4b772d0ae6c70" params={{p0: (<input id="tow-input-price" type="number" min={0} step="0.0001" value={manualPrice.inputUsdPerMillionTokens ?? ''}
              onChange={event => setManualPrice(current => ({ ...current, accountZeroCostConfirmed: false, inputUsdPerMillionTokens: event.target.value === '' ? null : Number(event.target.value) }))}
              className="mt-1 w-full rounded-lg border border-border bg-bg-elevated px-3 py-2 text-sm text-text-primary" />)}} /></label>
          <label className="text-xs text-text-muted" htmlFor="tow-output-price"><SfProjectMessage id="/source_3b7eb1ab92142a2b7704d3e8" params={{p0: (<input id="tow-output-price" type="number" min={0} step="0.0001" value={manualPrice.outputUsdPerMillionTokens ?? ''}
              onChange={event => setManualPrice(current => ({ ...current, accountZeroCostConfirmed: false, outputUsdPerMillionTokens: event.target.value === '' ? null : Number(event.target.value) }))}
              className="mt-1 w-full rounded-lg border border-border bg-bg-elevated px-3 py-2 text-sm text-text-primary" />)}} /></label>
          <label className="text-xs text-text-muted" htmlFor="tow-price-source"><SfProjectMessage id="/source_768868553a0da3eaf47e1338" params={{p0: (<input id="tow-price-source" maxLength={100} value={manualPrice.sourceLabel}
              onChange={event => setManualPrice(current => ({ ...current, sourceLabel: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-border bg-bg-elevated px-3 py-2 text-sm text-text-primary" placeholder={sfProjectCopy.text("/source_e3bd8bb04bb8768e47730c2b")} />)}} /></label>
          <label className="text-xs text-text-muted" htmlFor="tow-price-date"><SfProjectMessage id="/source_ccef0b11298a35680f0f0fc7" params={{p0: (<input id="tow-price-date" type="date" value={manualPrice.asOf}
              onChange={event => setManualPrice(current => ({ ...current, asOf: event.target.value }))}
              className="mt-1 w-full rounded-lg border border-border bg-bg-elevated px-3 py-2 text-sm text-text-primary" />)}} /></label>
        </div>}
      </section>

      <section className="rounded-xl border border-border bg-bg-elevated p-5" aria-labelledby="tow-budget-heading">
        <h2 id="tow-budget-heading" className="flex items-center gap-2 text-base font-semibold"><SfProjectMessage id="/source_a414e8fbda2310685fd94d57" params={{p0: (<ShieldCheck className="h-4 w-4 text-accent" />)}} /></h2>
        <p className="mt-1 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_646c2843ad257e2e81c508ff" /></p>
        <label className="mt-3 block text-xs"><SfProjectMessage id="/source_3111662a6808169ec282c746" params={{p0: (<select aria-label={sfProjectCopy.text("/source_5548433ed28fbe526904b6ba")} value={resourceProfile}
            onChange={event => setResourceProfile(event.target.value as TextOpenWorldProductionBudgetProfileV1)}
            className="mt-1 block w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm">
            <option value="standard-v1"><SfProjectMessage id="/source_8afaa6d5e10acf6de0350498" /></option>
            <option value="bounded-repair-v1"><SfProjectMessage id="/source_f07d01d95e2fb64b2b49869b" /></option>
          </select>)}} /></label>
        <p className="mt-2 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_9115652bc9ea65a26d96f404" /></p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" data-testid="text-open-world-preflight-budget">
          <div className="rounded-lg border border-border bg-bg-base p-3"><dt className="text-[10px] text-text-muted"><SfProjectMessage id="/source_bc9b653fb09406eaa49ad44a" /></dt><dd className="mt-1 text-sm font-semibold">{preflight.estimate.recommendedModelCalls} / {preflight.estimate.maximumModelCalls}</dd><small className="text-[10px] text-text-muted"><SfProjectMessage id="/source_64123dc049d8f01b5350bf61" /></small></div>
          <div className="rounded-lg border border-border bg-bg-base p-3"><dt className="text-[10px] text-text-muted"><SfProjectMessage id="/source_13abdb7bcc7c78f80f57b6ee" /></dt><dd className="mt-1 text-sm font-semibold">{formatTokens(preflight.estimate.reservedInputTokens)}</dd></div>
          <div className="rounded-lg border border-border bg-bg-base p-3"><dt className="text-[10px] text-text-muted"><SfProjectMessage id="/source_1096311175d10302e9a326de" /></dt><dd className="mt-1 text-sm font-semibold">{formatTokens(preflight.estimate.reservedOutputTokens)}</dd></div>
          <div className="rounded-lg border border-border bg-bg-base p-3"><dt className="text-[10px] text-text-muted"><SfProjectMessage id="/source_276b33e6dc247336a762610f" /></dt><dd className="mt-1 text-sm font-semibold">{cost(preflight.estimate.estimatedTextCostUsd)} / ${preflight.estimate.maximumCostUsd.toFixed(2)}</dd></div>
          <div className="rounded-lg border border-border bg-bg-base p-3"><dt className="text-[10px] text-text-muted"><SfProjectMessage id="/source_6b70caea657096edac810c0b" /></dt><dd className="mt-1 text-sm font-semibold">{formatDuration(preflight.estimate.maximumDurationMs)}</dd><small className="text-[10px] text-text-muted"><SfProjectMessage id="/source_10250bdf50a1787e7519e2e8" params={{p0: (formatBytes(preflight.estimate.maximumStorageBytes))}} /></small></div>
        </dl>
      </section>

      <section className="rounded-xl border border-border bg-bg-elevated p-5" aria-labelledby="tow-usage-heading">
        <h2 id="tow-usage-heading" className="flex items-center gap-2 text-base font-semibold"><SfProjectMessage id="/source_d2184aa97a893acc3844db90" params={{p0: (<Clock3 className="h-4 w-4 text-accent" />)}} /></h2>
        {currentUsage == null ? <p role="status"><SfProjectMessage id="/source_2fde31b2f69dacf7a10972e7" /></p>
          : !usage ? <p role="status"><SfProjectMessage id="/source_97f6964cd920f3b4dbb794c7" /></p>
          : consultationCalls.length || unresolvedRequests ? <>
          <p className="mt-3 text-xs text-text-muted"><SfProjectMessage id="/source_6ac090c190118cbc678be067" params={{p0: (usage.confirmedOrigin === 'author'
              ? getSfHelperCopy2().text("/source_e546a5bebc2f3a91355f39c7")
              : usage.confirmedCalls == null ? getSfHelperCopy2().text("/source_fbacb5ce54fbbdd46e9cca51")
                : getSfHelperCopy2().text("/source_73135800a17758bfe2a707be",{p0:(`${(usage.confirmedCalls)}`)}))}} /></p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="text-open-world-consultation-usage">
            <div className="rounded-lg border border-border bg-bg-base p-3"><span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_fbc6b40c83ae0996535dca7b" /></span><strong className="mt-1 block text-sm">{consultationCalls.length ? <SfProjectMessage2 id="/source_8025c91e91f2b78443075b09" params={{p0: (`${(consultationCalls.length)}`)}} /> : <SfProjectMessage3 id="/source_f1632d9b47563ba85c183880" />}</strong>{unresolvedRequests > 0 && <small><SfProjectMessage id="/source_c5684dc8ca355ccfa53292b8" params={{p0: (unresolvedRequests)}} /></small>}</div>
            <div className="rounded-lg border border-border bg-bg-base p-3"><span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_ef899af5d2c267f2f8641e04" /></span><strong className="mt-1 block text-sm">{consultationTotals.inputTokens == null ? <SfProjectMessage3 id="/source_f1632d9b47563ba85c183880" /> : formatTokens(consultationTotals.inputTokens)} / {consultationTotals.outputTokens == null ? <SfProjectMessage3 id="/source_f1632d9b47563ba85c183880" /> : formatTokens(consultationTotals.outputTokens)}</strong>{partialTokens && <small><SfProjectMessage id="/source_b8e5d2b929962321cbf91ef7" /></small>}</div>
            <div className="rounded-lg border border-border bg-bg-base p-3"><span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_e14a70ef831e1e5aa4aaf094" /></span><strong className="mt-1 block text-sm">{unresolvedRequests || consultationTotals.latencyMs == null ? <SfProjectMessage3 id="/source_f1632d9b47563ba85c183880" /> : <SfProjectMessage2 id="/source_67d54f9c74b780b7c8b29102" params={{p0: (`${((consultationTotals.latencyMs / 1_000).toFixed(1))}`)}} />}</strong></div>
            <div className="rounded-lg border border-border bg-bg-base p-3"><span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_1f43683ccfece7f99a355f21" /></span><strong className="mt-1 block text-sm">{displayedConsultationCost}</strong><small className="text-[10px] text-text-muted"><SfProjectMessage id="/source_bfe17a89be8898af1e4f188e" /></small></div>
          </div>
          <ul className="mt-3 space-y-1 text-[11px] text-text-muted">
            {consultationCalls.map((item, index) => <li key={`${item.runId}:${item.generation}:${item.attempt}`}>
              #{index + 1} {item.provider && item.model ? `${item.provider} / ${item.model}` : <SfProjectMessage2 id="/source_e53c8ddcd7af3bd637d55e29" />} · {item.usageSource === 'provider' ? <SfProjectMessage2 id="/source_c12584736938a7ceff868986" /> : item.usageSource === 'estimated' ? <SfProjectMessage2 id="/source_0efd24f13362f30ed1550598" /> : <SfProjectMessage2 id="/source_a60c73638e8b7e67ba76ff73" />}
            </li>)}
          </ul>
        </> : usage.confirmedOrigin === 'author' && usage.confirmedCalls === 0
          ? <p className="mt-3 rounded-lg border border-border bg-bg-base p-3 text-xs text-text-muted">
            <SfProjectMessage id="/source_f82394aef875fb9875a59e3d" /></p>
          : <p role="status"><SfProjectMessage id="/source_97f6964cd920f3b4dbb794c7" /></p>}
      </section>

      {preflight.blockers.length > 0 && <section role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-5 text-sm text-danger" data-testid="text-open-world-preflight-blockers">
        <h2 className="flex items-center gap-2 font-semibold"><SfProjectMessage id="/source_7064d0860d7a28cf1c0476ca" params={{p0: (<AlertTriangle className="h-4 w-4" />)}} /></h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5">{preflight.blockers.map(item => <li key={item}>{presentTextOpenWorldPreflightDiagnosticV1(item, getLang())}</li>)}</ul>
      </section>}
      {preflight.warnings.length > 0 && <section className="rounded-xl border border-warning/35 bg-warning/5 p-5 text-xs leading-5 text-text-muted">
        <h2 className="font-semibold text-text-primary"><SfProjectMessage id="/source_56a6d800c90aedcc75d50b5b" /></h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">{preflight.warnings.map(item => <li key={item}>{presentTextOpenWorldPreflightDiagnosticV1(item, getLang())}</li>)}</ul>
      </section>}

      <section className="rounded-xl border border-border bg-bg-elevated p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold"><SfProjectMessage id="/source_ba76902159ba14965c698adb" params={{p0: (<Database className="h-4 w-4 text-accent" />)}} /></h2>
        <div className="mt-4 space-y-2">
          {([
            ['credentialPolicyReviewed', sfDisplayCopy.text("/source_5c52ead32dc6c073dc7a529f")],
            ['providerAndModelReviewed', sfDisplayCopy.text("/source_d225dd55274a019a51699f35")],
            ['priceAndBudgetReviewed', sfDisplayCopy.text("/source_0e26cf4f1a9b1f7158c5f180")],
            ['mediaCostBoundaryReviewed', sfDisplayCopy.text("/source_04b01935f49207864cb5c13d")],
          ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2 text-xs leading-5">
            <input type="checkbox" className="mt-1" checked={acknowledgement[key]}
              onChange={event => setAcknowledgement(current => ({ ...current, [key]: event.target.checked }))} />
            <span>{label}</span>
          </label>)}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-text-muted">{confirmation
            ? <><SfProjectMessage id="/source_791318ecba0efd4d75fb143d" params={{p0: (<CheckCircle2 className="mr-1 inline h-4 w-4 text-success" />)}} /></>
            : <SfProjectMessage2 id="/source_64e7121f7c281647fb919198" />}</p>
          <button type="button" onClick={confirm}
            disabled={!preflight.ready || !allAcknowledged || Boolean(confirmation)}
            data-testid="text-open-world-preflight-confirm"
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"><SfProjectMessage id="/source_c0efe3bac951a58980d0c072" params={{p0: (<ShieldCheck className="h-4 w-4" />)}} /></button>
        </div>
      </section>
    </>}
  </main>
}

export default TextOpenWorldCreatorProductionReadiness
