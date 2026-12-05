import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import type { captureProductProductionOriginalResponseV1 } from '../../lib/product-production/local-request'
import type { bookTtrpgOpenOriginalResponseV1, TtrpgOpenOriginalResponseOwnerV1, TtrpgOpenOriginalResponseRefV1,
  TtrpgOpenOriginalBookingSummaryV1 } from '../../lib/ttrpg/open-original-response-review-service'

type Captured = Awaited<ReturnType<typeof captureProductProductionOriginalResponseV1>>
export default function TtrpgOpenOriginalResponseHandoff(props: {
  owner: TtrpgOpenOriginalResponseOwnerV1; expectedStateRevision: number; value: string; disabled: boolean
  booking: TtrpgOpenOriginalBookingSummaryV1 | null
  onBusy: (value: boolean) => void
  onBooked: (result: Awaited<ReturnType<typeof bookTtrpgOpenOriginalResponseV1>>) => void
  onDraft: (text: string, source: TtrpgOpenOriginalResponseRefV1) => void
}) {
  useSfHelperLocale()

  const [captured, setCaptured] = useState<Captured | null>(null), [busy, setBusy] = useState(false)
  const [error, setError] = useSfProjectMessageState(''), [upperBound, setUpperBound] = useState(false)
  const current = useRef(props), active = useRef(true), serial = useRef(0), inFlight = useRef(false)
  current.current = props
  useEffect(() => { const token = serial; active.current = true; return () => { active.current = false; token.current++ } }, [])
  const valid = (before: typeof props, token: number) => active.current && token === serial.current
    && JSON.stringify(current.current.owner) === JSON.stringify(before.owner)
  const perform = async (action: (before: typeof props, token: number) => Promise<void>) => {
    if (inFlight.current || props.disabled) return
    inFlight.current = true
    const before = current.current, token = ++serial.current
    setBusy(true); setError(''); before.onBusy(true)
    try { await action(before, token) }
    catch (e) { if (valid(before, token)) setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) }
    finally { inFlight.current = false; before.onBusy(false); if (valid(before, token)) setBusy(false) }
  }
  const retain = () => perform(async (before, token) => {
    const { captureProductProductionOriginalResponseV1 } = await import('../../lib/product-production/local-request')
    const result = await captureProductProductionOriginalResponseV1({ ...before.owner, confirmation: 'retain-original-complete-response-without-inference-v1' })
    if (valid(before, token)) setCaptured(result)
  })
  const nativeUsageKnown = !!captured?.usage && Number.isSafeInteger(captured.usage.inputTokens)
    && Number.isSafeInteger(captured.usage.outputTokens) && captured.usage.inputTokens > 0 && captured.usage.outputTokens > 0
  const book = () => perform(async (before, token) => {
    if (!captured) throw new SfProjectCopyError("/source_278917c3fdea6cd8388a9f30", '请先保留完整原回答。')
    const { bookTtrpgOpenOriginalResponseV1 } = await import('../../lib/ttrpg/open-original-response-review-service')
    const result = await bookTtrpgOpenOriginalResponseV1({ owner: before.owner, expectedStateRevision: before.expectedStateRevision,
      source: { captureRunId: captured.runId, captureReceiptHash: captured.receiptHash },
      disposition: nativeUsageKnown ? 'use-native-token-usage' : upperBound ? 'charge-reservation-upper-bound'
        : (() => { throw new SfProjectCopyError("/source_0626f4a5932f0670869e65c4", '没有可核对的用量；请明确选择原预留上限。') })() })
    if (valid(before, token)) before.onBooked(result)
  })
  const load = () => perform(async (before, token) => {
    if (!captured) throw new SfProjectCopyError("/source_a632ac6a51951745ca58f000", '请先读取已保留的完整回答。')
    const { readTtrpgOpenOriginalResponseDraftV1 } = await import('../../lib/ttrpg/open-original-response-review-service')
    const result = await readTtrpgOpenOriginalResponseDraftV1({ owner: before.owner, existingDraft: before.value,
      source: { captureRunId: captured.runId, captureReceiptHash: captured.receiptHash } })
    if (!valid(before, token)) return
    if (current.current.value !== before.value) throw new SfProjectCopyError("/source_d031d85d28bf1a2a0fc11989", '读取期间你修改了修订稿，已保留你的修改；请重新关联。')
    before.onDraft(result.authorDraftJson, result.originalResponseSource)
  })
  const booked = captured && props.booking?.captureRunId === captured.runId && props.booking.captureReceiptHash === captured.receiptHash
  return <section className="mt-3 rounded border border-accent/40 bg-accent/5 p-4 text-xs" data-testid="ttrpg-original-response-handoff">
    <h3 className="font-semibold"><SfProjectMessage id="/source_4f3e16e0148c5851109b86d7" /></h3>
    <p className="my-2 leading-5 text-text-muted"><SfProjectMessage id="/source_89f55a0fdaafa5ada6a319e6" /></p>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={props.disabled || busy} onClick={() => { void retain() }} className="rounded border border-border px-3 py-2">{captured ? <SfProjectMessage2 id="/source_de050a65383e8617d374bdf4" /> : <SfProjectMessage2 id="/source_a0e830168b02799c7cdedacc" />}</button>
      {captured && !booked && <button type="button" disabled={props.disabled || busy || (!nativeUsageKnown && !upperBound)} onClick={() => { void book() }} className="rounded border border-accent/40 px-3 py-2"><SfProjectMessage id="/source_4a4cee8272f19ced68681880" /></button>}
      {captured && booked && !props.booking?.blocked && <button type="button" disabled={props.disabled || busy} onClick={() => { void load() }} className="rounded border border-accent/40 px-3 py-2">{props.value.trim() ? <SfProjectMessage2 id="/source_8e591fe93fe850011e49baa4" /> : <SfProjectMessage2 id="/source_80a6d2dc4aee13cf10651572" />}</button>}
    </div>
    {captured && !nativeUsageKnown && !booked && <label className="mt-3 block"><SfProjectMessage id="/source_95c48ccfa3b119e91f09d227" params={{p0: (<input type="checkbox" checked={upperBound} disabled={busy || props.disabled} onChange={event => setUpperBound(event.target.checked)} />)}} /></label>}
    {booked && <p role="status" className="mt-3">{props.booking?.blocked ? <SfProjectMessage2 id="/source_30cf3b64f1602b31005fbee6" /> : <SfProjectMessage2 id="/source_e5e01632e499194247449bc1" />}</p>}
    {captured && <details className="mt-3"><summary className="cursor-pointer"><SfProjectMessage id="/source_7c2716907b0162a982b879cf" /></summary><p className="mt-2"><SfProjectMessage id="/source_dac50b608ca86c049bf964a7" params={{p0: (JSON.stringify(captured.usage) ?? getSfHelperCopy().text("/source_b4724185c9ede81ab69a391d"))}} /></p><pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words">{captured.text}</pre></details>}
    {error && <p role="alert" className="mt-3 text-error">{error}</p>}
  </section>
}
