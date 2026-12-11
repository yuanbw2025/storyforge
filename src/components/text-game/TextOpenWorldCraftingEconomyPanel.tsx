import { useTranslation as useReceiptLanguage } from "../../i18n"
import { presentTextOpenWorldPlayerCraftingEconomyReceiptV1 } from "../../lib/open-world/player-crafting-economy"
import { ProjectCopyText as SfPlayerText, captureProjectCopyParameter as sfPlayerParameter, type ProjectCopyFragment as PlayerCopyFragment } from "../../i18n/project-copy-value"
import { textOpenWorldPlayerIssueFieldCopyV1 } from '../../i18n/open-world-player-errors.generated'
import type { ProjectCopyFragment } from '../../i18n/project-copy-value'
import { renderProjectUiMessage } from '../../i18n/project-message-state'
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import {getProjectCopy as getSfHelperCopy2} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import {
  CheckCircle2,
  Coins,
  Hammer,
  LockKeyhole,
  Minus,
  PackageOpen,
  Plus,
  ShoppingBasket,
  Store,
  TriangleAlert,
  X,
} from 'lucide-react'
import type {
  TextOpenWorldPlayerCraftingEconomyExecuteRequestV1,
  TextOpenWorldPlayerCraftingEconomyProjectionV1,
  TextOpenWorldPlayerCraftingEconomyReceiptV1,
  TextOpenWorldPlayerTradeEquipmentComparisonV1,
} from '../../lib/open-world/player-crafting-economy'
import { classifyTextOpenWorldPlayerIssueV1 } from '../../lib/open-world/player-resilience'

type PrimaryView = 'crafting' | 'shop'
type TradeView = 'buy' | 'sell'
type CraftingFilter = 'all' | 'available' | 'materials-insufficient'

function nextHorizontalTab<T extends string>(
  event: KeyboardEvent<HTMLButtonElement>,
  order: readonly T[],
  current: T,
): T | null {
  const currentIndex = order.indexOf(current)
  if (currentIndex < 0) return null
  if (event.key === 'Home') return order[0] ?? null
  if (event.key === 'End') return order[order.length - 1] ?? null
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return null
  const direction = event.key === 'ArrowRight' ? 1 : -1
  return order[(currentIndex + direction + order.length) % order.length] ?? null
}

type ExecuteResult =
  | TextOpenWorldPlayerCraftingEconomyReceiptV1
  | null
  | void
  | Promise<TextOpenWorldPlayerCraftingEconomyReceiptV1 | null | void>

interface PendingConfirmation {
  sessionKey: string | number
  request: TextOpenWorldPlayerCraftingEconomyExecuteRequestV1
  heading: string | PlayerCopyFragment
  summary: Array<string | PlayerCopyFragment>
  submitLabel: string | PlayerCopyFragment
}

interface RequestOutcome {
  sessionKey: string | number
  request: TextOpenWorldPlayerCraftingEconomyExecuteRequestV1
  receipt: TextOpenWorldPlayerCraftingEconomyReceiptV1 | null
  error: string | ProjectCopyFragment | null
}

interface LastRequest {
  sessionKey: string | number
  request: TextOpenWorldPlayerCraftingEconomyExecuteRequestV1
  receiptAtRequest: TextOpenWorldPlayerCraftingEconomyReceiptV1 | null
}

export interface TextOpenWorldCraftingEconomyPanelProps {
  /** Pure UI identity. A change invalidates confirmations and in-flight local results. */
  sessionKey: string | number
  projection: TextOpenWorldPlayerCraftingEconomyProjectionV1
  busy: boolean
  /** Optional fresh, disclosure-safe receipt supplied by the runtime shell. */
  receipt?: TextOpenWorldPlayerCraftingEconomyReceiptV1 | null
  onExecute(request: TextOpenWorldPlayerCraftingEconomyExecuteRequestV1): ExecuteResult
}

function clampQuantity(value: number, maximum: number): number {
  if (maximum < 1) return 1
  if (!Number.isSafeInteger(value)) return 1
  return Math.min(maximum, Math.max(1, value))
}

function requestsEqual(
  left: TextOpenWorldPlayerCraftingEconomyExecuteRequestV1,
  right: TextOpenWorldPlayerCraftingEconomyExecuteRequestV1,
): boolean {
  return left.sessionId === right.sessionId
    && left.expectedBaseSequence === right.expectedBaseSequence
    && left.kind === right.kind
    && left.actionKey === right.actionKey
    && left.targetKey === right.targetKey
    && left.quantity === right.quantity
    && ('itemKey' in left ? left.itemKey : null) === ('itemKey' in right ? right.itemKey : null)
}

function publicError(error: unknown): string | ProjectCopyFragment {
  const issue = classifyTextOpenWorldPlayerIssueV1({
    error,
    surface: 'runtime-operation',
  })
  if (issue?.code === 'TOW-PLAYER-STALE') return new SfPlayerText("/source_ea0aec5e94ac259c4960536a", '交易状态已变化，请重新确认。')
  if (issue?.code === 'TOW-PLAYER-UNKNOWN-RESULT') return new SfPlayerText("/source_5a116887f85e74316d57fb07", '上一项交易结果尚未确认，请先核对当前存档。')
  if (issue?.state === 'blocking-error') return textOpenWorldPlayerIssueFieldCopyV1(issue, 'message')
  return new SfPlayerText("/source_47d468592b7354da0a2e3f9a", '请求未能完成，请确认当前状态后重试。')
}

function unavailableText(reasons: Array<{ message: string }>): string {
  const messages = [...new Set(reasons.map(reason => reason.message.trim()).filter(Boolean))]
  return messages.join('；') || getSfHelperCopy().text("/source_ae009acee8d6393539ea7dfb")
}

function QuantityControl(props: {
  label: string
  value: number
  maximum: number
  disabled: boolean
  onChange(value: number): void
}) {
  const sfProjectCopy3 = useSfProjectCopy2()

  const disabled = props.disabled || props.maximum < 1
  return <fieldset className="min-w-0 rounded border border-border/70 bg-bg-base/60 p-3" disabled={disabled}>
    <legend className="px-1 text-[10px] text-text-muted">{props.label}</legend>
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <button
        type="button"
        aria-label={sfProjectCopy3.text("/source_aaed3d03e8851f0c50634c5a", {p0: (`${(props.label)}`)})}
        disabled={disabled || props.value <= 1}
        onClick={() => props.onChange(clampQuantity(props.value - 1, props.maximum))}
        className="grid min-h-10 min-w-10 place-items-center rounded border border-border text-text-muted disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={Math.max(1, props.maximum)}
        step={1}
        value={props.value}
        disabled={disabled}
        aria-label={sfProjectCopy3.text("/source_21b9f148e33481c49ca997bc", {p0: (`${(props.label)}`)})}
        data-testid="text-open-world-crafting-economy-quantity"
        onChange={event => props.onChange(clampQuantity(Number(event.target.value), props.maximum))}
        className="min-h-10 w-20 rounded border border-border bg-bg-surface px-2 text-center font-mono text-sm outline-none focus:border-accent disabled:cursor-not-allowed disabled:opacity-45"
      />
      <button
        type="button"
        aria-label={sfProjectCopy3.text("/source_a10464a2226d7c5ada017706", {p0: (`${(props.label)}`)})}
        disabled={disabled || props.value >= props.maximum}
        onClick={() => props.onChange(clampQuantity(props.value + 1, props.maximum))}
        className="grid min-h-10 min-w-10 place-items-center rounded border border-border text-text-muted disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        disabled={disabled || props.value === props.maximum}
        onClick={() => props.onChange(Math.max(1, props.maximum))}
        className="min-h-10 rounded border border-accent/40 px-3 py-2 text-[10px] text-accent disabled:cursor-not-allowed disabled:border-border disabled:text-text-muted"
      ><SfProjectMessage id="/source_30d274a6731f8d895a8f0d81" params={{p0: (props.maximum)}} /></button>
    </div>
  </fieldset>
}

function TradeEquipmentComparison(props: {
  comparison: TextOpenWorldPlayerTradeEquipmentComparisonV1
}) {
  return <details className="rounded border border-border/70 bg-bg-base/60 p-3">
    <summary className="cursor-pointer text-xs font-semibold text-accent"><SfProjectMessage id="/source_486e73c6036e612948b4bfd6" /></summary>
    <p className="mt-2 text-[10px] leading-5 text-text-muted">{props.comparison.note}</p>
    <p className="mt-1 text-[10px] text-text-muted">
      {props.comparison.slotLabel}：{props.comparison.currentTitle ?? <SfProjectMessage2 id="/source_5e066e1c1bd3a2727a00f592" />} → {props.comparison.candidateTitle}
    </p>
    <div className="mt-2 overflow-x-auto">
      <table className="w-full min-w-[360px] text-left text-[10px]">
        <caption className="sr-only"><SfProjectMessage id="/source_51328acc770001ee00723a92" /></caption>
        <thead className="text-text-muted"><tr><th className="py-1 pr-3 font-normal"><SfProjectMessage id="/source_86de52d178203799951d818b" /></th><th className="px-2 py-1 text-right font-normal"><SfProjectMessage id="/source_6db5c7f85a5186e41c44ed0f" /></th><th className="px-2 py-1 text-right font-normal"><SfProjectMessage id="/source_f1f1b44c5224c4418430a474" /></th><th className="py-1 pl-2 text-right font-normal"><SfProjectMessage id="/source_973e5d7657db48ab5de03450" /></th></tr></thead>
        <tbody>{props.comparison.stats.map(stat => <tr key={stat.semantic} className="border-t border-border/60" data-change-direction={stat.direction}>
          <th className="py-1 pr-3 font-normal">{stat.label}</th>
          <td className="px-2 py-1 text-right font-mono text-text-muted">{stat.displayBefore}</td>
          <td className="px-2 py-1 text-right font-mono">{stat.displayAfter}</td>
          <td className={stat.direction === 'increase' ? 'py-1 pl-2 text-right font-mono text-success' : stat.direction === 'decrease' ? 'py-1 pl-2 text-right font-mono text-warning' : 'py-1 pl-2 text-right font-mono text-text-muted'}>{stat.displayDelta}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {props.comparison.resourceAdjustmentMessages.length > 0 && <aside className="mt-2 rounded border border-warning/35 bg-warning/5 p-2 text-[9px] leading-4 text-warning" role="note">
      {props.comparison.resourceAdjustmentMessages.map((message, index) => <p key={index} className="m-0 mt-1 first:mt-0">{message}</p>)}
    </aside>}
  </details>
}

function ConfirmationDialog(props: {
  confirmation: PendingConfirmation
  busy: boolean
  onCancel(): void
  onConfirm(): void
}) {
  const sfProjectCopy = useSfProjectCopy()

  const dialogRef = useRef<HTMLElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    // A confirmation should never place keyboard focus on the irreversible
    // action by default. The safe exit is the initial focus target.
    cancelRef.current?.focus()
  }, [])

  return <section
    ref={dialogRef}
    role="alertdialog"
    aria-modal="true"
    aria-labelledby="text-open-world-crafting-economy-confirm-title"
    aria-describedby="text-open-world-crafting-economy-confirm-summary"
    className="fixed inset-0 z-50 grid place-items-center bg-bg-base/80 p-4"
    onMouseDown={event => {
      if (event.target === event.currentTarget && !props.busy) props.onCancel()
    }}
    onKeyDown={event => {
      if (event.key === 'Escape' && !props.busy) {
        event.preventDefault()
        props.onCancel()
        return
      }
      if (event.key !== 'Tab') return
      const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])
      if (!controls.length) return
      const first = controls[0]!
      const last = controls[controls.length - 1]!
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }}
  >
    <div className="w-full max-w-lg rounded border border-accent/40 bg-bg-surface p-5 shadow-xl" onMouseDown={event => event.stopPropagation()}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <small className="text-[9px] tracking-wide text-warning"><SfProjectMessage id="/source_6c4e75250fc7db5635f33dc1" /></small>
          <h2 id="text-open-world-crafting-economy-confirm-title" className="mt-1 font-serif text-xl">
            {renderProjectUiMessage(props.confirmation.heading)()}
          </h2>
        </div>
        <button
          type="button"
          aria-label={sfProjectCopy.text("/source_1a8a8f1d870c2aed68fdbb51")}
          disabled={props.busy}
          onClick={props.onCancel}
          className="grid min-h-10 min-w-10 place-items-center rounded border border-border text-text-muted disabled:opacity-45"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>
      <ul id="text-open-world-crafting-economy-confirm-summary" className="mt-4 grid gap-2 rounded border border-border/70 bg-bg-base/60 p-3 text-xs">
        {props.confirmation.summary.map((line, index) => <li key={index}>{renderProjectUiMessage(line)()}</li>)}
      </ul>
      <p className="mt-3 text-[10px] leading-5 text-text-muted">
        <SfProjectMessage id="/source_5a400fe180564ef168f2925f" /></p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button
          ref={cancelRef}
          type="button"
          disabled={props.busy}
          onClick={props.onCancel}
          className="min-h-10 rounded border border-border px-4 py-2 text-xs text-text-muted disabled:opacity-45"
        ><SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
        <button
          type="button"
          disabled={props.busy}
          onClick={props.onConfirm}
          data-testid="text-open-world-crafting-economy-confirm-submit"
          className="min-h-10 rounded bg-accent px-4 py-2 text-xs text-white disabled:cursor-not-allowed disabled:opacity-45"
        >{props.busy ? <SfProjectMessage2 id="/source_18931020ad52e63a09e01c7e" /> : renderProjectUiMessage(props.confirmation.submitLabel)()}</button>
      </div>
    </div>
  </section>
}

export default function TextOpenWorldCraftingEconomyPanel(
  props: TextOpenWorldCraftingEconomyPanelProps,
) {
  const receiptLocale = useReceiptLanguage().lang

 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy5 = useSfProjectCopy3()

  const sfProjectCopy4 = useSfProjectCopy2()

  const sfProjectCopy2 = useSfProjectCopy()

  const [primaryView, setPrimaryView] = useState<PrimaryView>('crafting')
  const [tradeView, setTradeView] = useState<TradeView>('buy')
  const [craftingFilter, setCraftingFilter] = useState<CraftingFilter>('all')
  const [selectedRecipeIndex, setSelectedRecipeIndex] = useState(0)
  const [selectedVendorIndex, setSelectedVendorIndex] = useState(0)
  const [selectedTradeItemIndex, setSelectedTradeItemIndex] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null)
  const [lastRequest, setLastRequest] = useState<LastRequest | null>(null)
  const [outcome, setOutcome] = useState<RequestOutcome | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const currentContextRef = useRef({
    sessionKey: props.sessionKey,
    sessionId: props.projection.operationIdentity.sessionId,
  })
  currentContextRef.current = {
    sessionKey: props.sessionKey,
    sessionId: props.projection.operationIdentity.sessionId,
  }
  const requestGenerationRef = useRef(0)
  const submittingRef = useRef(false)
  const [localSubmitting, setLocalSubmitting] = useState(false)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const confirmationOpenRef = useRef(false)
  const previousBaseSequenceRef = useRef(props.projection.operationIdentity.expectedBaseSequence)
  const previousSessionIdentityRef = useRef({
    sessionKey: props.sessionKey,
    sessionId: props.projection.operationIdentity.sessionId,
  })

  const resetChoice = () => {
    setSelectedTradeItemIndex(0)
    setQuantity(1)
    setOutcome(null)
  }

  useEffect(() => {
    const previous = previousSessionIdentityRef.current
    const sessionId = props.projection.operationIdentity.sessionId
    if (previous.sessionKey === props.sessionKey && previous.sessionId === sessionId) return
    previousSessionIdentityRef.current = { sessionKey: props.sessionKey, sessionId }
    requestGenerationRef.current += 1
    submittingRef.current = false
    setPrimaryView('crafting')
    setTradeView('buy')
    setCraftingFilter('all')
    setSelectedRecipeIndex(0)
    setSelectedVendorIndex(0)
    setSelectedTradeItemIndex(0)
    setQuantity(1)
    setConfirmation(null)
    setLastRequest(null)
    setOutcome(null)
    setLocalSubmitting(false)
    triggerRef.current = null
    previousBaseSequenceRef.current = props.projection.operationIdentity.expectedBaseSequence
  }, [
    props.projection.operationIdentity.expectedBaseSequence,
    props.projection.operationIdentity.sessionId,
    props.sessionKey,
  ])

  useEffect(() => {
    const nextBaseSequence = props.projection.operationIdentity.expectedBaseSequence
    if (previousBaseSequenceRef.current === nextBaseSequence) return
    previousBaseSequenceRef.current = nextBaseSequence
    const restoreHeadingFocus = confirmationOpenRef.current
    setConfirmation(null)
    setQuantity(1)
    triggerRef.current = null
    if (restoreHeadingFocus) queueMicrotask(() => headingRef.current?.focus())
  }, [props.projection.operationIdentity.expectedBaseSequence])

  useEffect(() => () => {
    requestGenerationRef.current += 1
    submittingRef.current = false
  }, [])

  const visibleRecipes = props.projection.crafting.learnedRecipes.filter(entry => (
    craftingFilter === 'all'
      || (craftingFilter === 'available'
        ? entry.available
        : entry.unavailableReasons.some(reason => reason.code === 'materials-insufficient'))
  ))
  const recipe = visibleRecipes[selectedRecipeIndex]
    ?? visibleRecipes[0]
    ?? null
  const vendor = props.projection.vendors[selectedVendorIndex]
    ?? props.projection.vendors[0]
    ?? null
  const tradeItems = vendor ? (tradeView === 'buy' ? vendor.buy : vendor.sell) : []
  const tradeItem = tradeItems[selectedTradeItemIndex] ?? tradeItems[0] ?? null
  const maximumQuantity = primaryView === 'crafting'
    ? recipe?.maximumQuantity ?? 0
    : tradeItem?.maximumQuantity ?? 0
  const effectiveQuantity = clampQuantity(quantity, maximumQuantity)
  const actionBusy = props.busy || localSubmitting
  const craftingFilterOptions: Array<{
    kind: CraftingFilter
    label: string
    count: number
  }> = [
    { kind: 'all', label: getSfHelperCopy().text("/source_d1be592b3d51d16781c3dee9"), count: props.projection.crafting.learnedRecipes.length },
    {
      kind: 'available',
      label: getSfHelperCopy().text("/source_643fd70eccf4284fe537e2ad"),
      count: props.projection.crafting.learnedRecipes.filter(entry => entry.available).length,
    },
    {
      kind: 'materials-insufficient',
      label: getSfHelperCopy().text("/source_ee99da5f8a5cf2e48a3e0910"),
      count: props.projection.crafting.learnedRecipes.filter(entry => (
        entry.unavailableReasons.some(reason => reason.code === 'materials-insufficient')
      )).length,
    },
  ]

  const selectCraftingFilter = (next: CraftingFilter) => {
    setCraftingFilter(next)
    setSelectedRecipeIndex(0)
    setQuantity(1)
    setOutcome(null)
  }

  const closeConfirmation = (restoreFocus = true) => {
    setConfirmation(null)
    if (restoreFocus) queueMicrotask(() => triggerRef.current?.focus())
  }

  const openConfirmation = (
    event: MouseEvent<HTMLButtonElement>,
    pending: Omit<PendingConfirmation, 'sessionKey'>,
  ) => {
    if (actionBusy) return
    triggerRef.current = event.currentTarget
    setOutcome(null)
    setConfirmation({ ...pending, sessionKey: props.sessionKey })
  }

  const submit = (pending: PendingConfirmation) => {
    if (actionBusy || submittingRef.current) return
    const identity = props.projection.operationIdentity
    if (pending.sessionKey !== props.sessionKey
      || pending.request.sessionId !== identity.sessionId
      || pending.request.expectedBaseSequence !== identity.expectedBaseSequence) {
      closeConfirmation(false)
      setOutcome({
        sessionKey: props.sessionKey,
        request: pending.request,
        receipt: null,
        error: new SfPlayerText("/source_636600911ec13f231349b746", '游戏状态已经变化，请重新选择数量并确认。'),
      })
      return
    }

    closeConfirmation(false)
    const request = pending.request
    const generation = requestGenerationRef.current + 1
    requestGenerationRef.current = generation
    submittingRef.current = true
    setLocalSubmitting(true)
    setOutcome(null)
    setLastRequest({
      sessionKey: props.sessionKey,
      request,
      receiptAtRequest: props.receipt ?? null,
    })

    let result: ExecuteResult
    try {
      result = props.onExecute(request)
    } catch (error) {
      result = Promise.reject(error)
    }
    void Promise.resolve(result)
      .then(receipt => {
        const context = currentContextRef.current
        if (requestGenerationRef.current !== generation
          || context.sessionKey !== props.sessionKey
          || context.sessionId !== request.sessionId) return
        if (!receipt) return
        setOutcome({
          sessionKey: props.sessionKey,
          request,
          receipt: requestsEqual(receipt.request, request) ? receipt : null,
          error: requestsEqual(receipt.request, request)
            ? null
            : new SfPlayerText("/source_6a2d0acf6639ccb7b2929205", '返回结果不属于本次请求，已停止显示。'),
        })
      })
      .catch(error => {
        const context = currentContextRef.current
        if (requestGenerationRef.current !== generation
          || context.sessionKey !== props.sessionKey
          || context.sessionId !== request.sessionId) return
        setOutcome({ sessionKey: props.sessionKey, request, receipt: null, error: publicError(error) })
      })
      .finally(() => {
        const context = currentContextRef.current
        if (requestGenerationRef.current !== generation
          || context.sessionKey !== props.sessionKey
          || context.sessionId !== request.sessionId) return
        submittingRef.current = false
        setLocalSubmitting(false)
      })
  }

  const propReceipt = lastRequest
    && lastRequest.sessionKey === props.sessionKey
    && props.receipt
    && props.receipt !== lastRequest.receiptAtRequest
    && requestsEqual(props.receipt.request, lastRequest.request)
    ? props.receipt
    : null
  const visibleOutcome = outcome?.sessionKey === props.sessionKey ? outcome : null
  const rawReceipt = propReceipt ?? visibleOutcome?.receipt ?? null
  const visibleReceipt = rawReceipt ? presentTextOpenWorldPlayerCraftingEconomyReceiptV1(rawReceipt, receiptLocale) : null
  const visibleError = visibleOutcome?.error ?? null
  const receiptSuccessful = visibleReceipt?.status === 'succeeded' || visibleReceipt?.status === 'degraded'
  const receiptPending = visibleReceipt?.status === 'pending'
  const feedbackFailure = visibleError != null || (visibleReceipt != null && !receiptSuccessful && !receiptPending)
  const visibleConfirmation = confirmation?.sessionKey === props.sessionKey
    && confirmation.request.sessionId === props.projection.operationIdentity.sessionId
    && confirmation.request.expectedBaseSequence === props.projection.operationIdentity.expectedBaseSequence
    ? confirmation
    : null
  confirmationOpenRef.current = confirmation != null

  return <section
    className="min-w-0"
    data-testid="text-open-world-crafting-economy-panel"
    data-open-world-ui-key="overlay.crafting overlay.shop"
    aria-labelledby="text-open-world-crafting-economy-title"
    aria-busy={actionBusy}
  >
    <div
      className="grid min-w-0 gap-4"
      data-testid="text-open-world-crafting-economy-content"
      inert={visibleConfirmation != null}
      aria-hidden={visibleConfirmation != null || undefined}
    >
    <header className="rounded border border-accent/25 bg-gradient-to-br from-accent/10 via-bg-surface to-bg-surface p-4 sm:p-5">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div>
          <small className="font-mono text-[8px] tracking-[0.16em] text-accent"><SfProjectMessage id="/source_2d46802aacaa465b6514e53c" /></small>
          <h1
            id="text-open-world-crafting-economy-title"
            ref={headingRef}
            tabIndex={-1}
            className="mt-1 flex items-center gap-2 font-serif text-2xl text-text-primary"
          ><SfProjectMessage id="/source_0c517cc3c003823ae07dc19d" params={{p0: (<Hammer className="h-5 w-5 text-accent" aria-hidden="true" />)}} /></h1>
          <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_a50c4fca41a899157bb73a43" params={{p0: (props.projection.location.title)}} /></p>
        </div>
        <dl className="rounded border border-border/70 bg-bg-base/60 px-4 py-2 text-right">
          <dt className="flex items-center justify-end gap-1 text-[9px] text-text-muted"><SfProjectMessage id="/source_15fba760453a110e912f2410" params={{p0: (<Coins className="h-3 w-3 text-accent" aria-hidden="true" />), p1: (props.projection.currency.label)}} /></dt>
          <dd className="mt-1 font-mono text-lg font-semibold">{props.projection.currency.amount}</dd>
        </dl>
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label={sfProjectCopy2.text("/source_93b5511b08dbbd66d9e38890")}>
        <button
          id="text-open-world-crafting-tab-control"
          type="button"
          role="tab"
          data-testid="text-open-world-crafting-tab"
          aria-selected={primaryView === 'crafting'}
          tabIndex={primaryView === 'crafting' ? 0 : -1}
          aria-controls="text-open-world-crafting-view"
          onClick={() => { setPrimaryView('crafting'); setQuantity(1); setOutcome(null) }}
          onKeyDown={event => {
            const next = nextHorizontalTab(event, ['crafting', 'shop'] as const, primaryView)
            if (!next) return
            event.preventDefault()
            if (next === 'crafting') {
              setPrimaryView('crafting')
              setQuantity(1)
              setOutcome(null)
            } else {
              setPrimaryView('shop')
              resetChoice()
            }
            queueMicrotask(() => document.getElementById(`text-open-world-${next}-tab-control`)?.focus())
          }}
          className={primaryView === 'crafting'
            ? 'min-h-10 rounded bg-accent px-4 py-2 text-xs text-white'
            : 'min-h-10 rounded border border-border px-4 py-2 text-xs text-text-muted'}
        ><SfProjectMessage id="/source_da2dadcd3ff9c5bc455a1fb2" /></button>
        <button
          id="text-open-world-shop-tab-control"
          type="button"
          role="tab"
          data-testid="text-open-world-shop-tab"
          aria-selected={primaryView === 'shop'}
          tabIndex={primaryView === 'shop' ? 0 : -1}
          aria-controls="text-open-world-shop-view"
          onClick={() => { setPrimaryView('shop'); resetChoice() }}
          onKeyDown={event => {
            const next = nextHorizontalTab(event, ['crafting', 'shop'] as const, primaryView)
            if (!next) return
            event.preventDefault()
            if (next === 'crafting') {
              setPrimaryView('crafting')
              setQuantity(1)
              setOutcome(null)
            } else {
              setPrimaryView('shop')
              resetChoice()
            }
            queueMicrotask(() => document.getElementById(`text-open-world-${next}-tab-control`)?.focus())
          }}
          className={primaryView === 'shop'
            ? 'min-h-10 rounded bg-accent px-4 py-2 text-xs text-white'
            : 'min-h-10 rounded border border-border px-4 py-2 text-xs text-text-muted'}
        ><SfProjectMessage3 id="/source_d332367a0d9dcf94fe511b8b" /></button>
      </div>
    </header>

    {(props.projection.compatibility.notice
      || props.projection.compatibility.craftingReadOnly
      || props.projection.compatibility.economyReadOnly) && <aside
      className="rounded border border-warning/35 bg-warning/5 p-3 text-xs leading-5 text-warning"
      role="note"
    >
      {props.projection.compatibility.notice ?? <SfProjectMessage2 id="/source_780c6dd77e41edb5749d1fef" />}
    </aside>}

    <div
      className={`min-h-6 rounded border px-3 py-2 text-xs ${feedbackFailure ? 'border-danger/40 bg-danger/5' : visibleReceipt ? 'border-success/40 bg-success/5' : 'border-transparent'}`}
      data-testid="text-open-world-crafting-economy-feedback"
      role={feedbackFailure ? 'alert' : 'status'}
      aria-live={feedbackFailure ? 'assertive' : 'polite'}
      aria-atomic="true"
    >
      {visibleError && <p className="m-0"><strong><SfProjectMessage id="/source_2b749830e7b6a0fa9333df43" /></strong>{renderProjectUiMessage(visibleError)()}</p>}
      {visibleReceipt && <div>
        <strong className={receiptSuccessful ? 'text-success' : receiptPending ? 'text-warning' : 'text-danger'}>
          {visibleReceipt.title}
        </strong>
        {visibleReceipt.message && <p className="m-0 mt-1 text-text-muted">{visibleReceipt.message}</p>}
        {visibleReceipt.details.length > 0 && <ul className="mt-1 list-disc space-y-1 pl-4 text-text-muted">
          {visibleReceipt.details.slice(0, 6).map((detail, index) => <li key={index}>{detail}</li>)}
        </ul>}
      </div>}
      {localSubmitting && !visibleError && !visibleReceipt && <span><SfProjectMessage id="/source_1f86a31c9926ea60e0280c5c" /></span>}
    </div>

    {primaryView === 'crafting' && <div
      id="text-open-world-crafting-view"
      role="tabpanel"
      aria-labelledby="text-open-world-crafting-tab-control"
      className="grid min-w-0 gap-4 xl:grid-cols-[minmax(240px,0.72fr)_minmax(0,1.28fr)]"
    >
      <aside className="min-w-0 rounded border border-border bg-bg-surface p-4" aria-label={sfProjectCopy2.text("/source_062e212f56289bd20f33a32b")}>
        <header className="flex items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_3919057da1eaabd8df0edf40" params={{p0: (<Hammer className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></h2>
            <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_f63dd9cab3be0eb9e7042d91" /></p>
          </div>
          <span className="rounded-full border border-border px-2 py-1 text-[9px] text-text-muted"><SfProjectMessage id="/source_71ffeec1cc4ecbb97f3add95" params={{p0: (props.projection.crafting.learnedRecipes.length)}} /></span>
        </header>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={sfProjectCopy2.text("/source_8502ae2533c13bfef22ae54b")}>
          {craftingFilterOptions.map(option => <button
            key={option.kind}
            type="button"
            aria-pressed={craftingFilter === option.kind}
            data-testid={`text-open-world-recipe-filter-${option.kind}`}
            onClick={() => selectCraftingFilter(option.kind)}
            className={craftingFilter === option.kind
              ? 'min-h-9 rounded-full bg-accent px-3 py-1 text-[10px] text-white'
              : 'min-h-9 rounded-full border border-border px-3 py-1 text-[10px] text-text-muted'}
          >{option.label} {option.count}</button>)}
        </div>
        {visibleRecipes.length > 0
          ? <ul className="mt-3 grid gap-2">
              {visibleRecipes.map((entry, index) => <li key={index}>
                <button
                  type="button"
                  aria-pressed={recipe === entry}
                  onClick={() => { setSelectedRecipeIndex(index); setQuantity(1); setOutcome(null) }}
                  className={recipe === entry
                    ? 'grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] gap-2 rounded border border-accent/45 bg-accent/10 p-3 text-left'
                    : 'grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] gap-2 rounded border border-border/70 bg-bg-base/60 p-3 text-left hover:border-accent/30'}
                  data-testid="text-open-world-recipe-option"
                >
                  <span className="min-w-0"><strong className="block break-words text-xs">{entry.title}</strong><small className="mt-1 block text-[9px] text-text-muted">{entry.categoryLabel}</small></span>
                  <small className={entry.available ? 'self-center text-success' : 'self-center text-warning'}>{entry.available ? <SfProjectMessage2 id="/source_643fd70eccf4284fe537e2ad" /> : <SfProjectMessage2 id="/source_460b3574e4bdb8ca1d460510" />}</small>
                </button>
              </li>)}
            </ul>
          : <div className="mt-4 grid place-items-center gap-2 rounded border border-dashed border-border p-5 text-center">
              <PackageOpen className="h-5 w-5 text-text-muted" aria-hidden="true" />
              <p className="m-0 text-xs text-text-muted">
                {props.projection.crafting.learnedRecipes.length === 0
                  ? <SfProjectMessage2 id="/source_e0aa7a83ad0ac140be7658b9" />
                  : <SfProjectMessage2 id="/source_a087442f3052be1787cf9ccc" />}
              </p>
            </div>}
        {craftingFilter === 'all' && props.projection.crafting.lockedRecipeCount > 0 && props.projection.crafting.lockedPlaceholder && <section className="mt-4" aria-label={sfProjectCopy2.text("/source_623ac993ad8876ee9f623ea7")}>
          <h3 className="flex items-center gap-1 text-[10px] font-semibold text-text-muted"><SfProjectMessage id="/source_3ebb1430c7698498fc7efc38" params={{p0: (<LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />), p1: (props.projection.crafting.lockedRecipeCount)}} /></h3>
          <ul className="mt-2 grid gap-2">
            {Array.from({ length: props.projection.crafting.lockedRecipeCount }, (_, index) => <li
              key={index}
              className="rounded border border-dashed border-border bg-bg-base/45 p-3"
              data-testid="text-open-world-locked-recipe-placeholder"
            >
              <strong className="text-xs text-text-muted">{props.projection.crafting.lockedPlaceholder!.title}</strong>
              <p className="m-0 mt-1 text-[9px] leading-4 text-text-muted">{props.projection.crafting.lockedPlaceholder!.message}</p>
            </li>)}
          </ul>
        </section>}
      </aside>

      {recipe ? <article className="min-w-0 rounded border border-border bg-bg-surface p-4" data-testid="text-open-world-recipe-detail">
        <header>
          <small className="text-[9px] text-accent">{recipe.categoryLabel}</small>
          <h2 className="mt-1 break-words font-serif text-xl">{recipe.title}</h2>
          <p className="mt-2 text-xs leading-5 text-text-muted">{recipe.description}</p>
        </header>
        <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
          <section className="rounded border border-border/70 bg-bg-base/60 p-3" aria-label={sfProjectCopy5.text("/source_760df2d3bc6e1ffc466c2f8e")}>
            <h3 className="text-xs font-semibold"><SfProjectMessage3 id="/source_760df2d3bc6e1ffc466c2f8e" /></h3>
            <ul className="mt-2 grid gap-2">
              {recipe.ingredients.map((ingredient, index) => <li key={index} className="flex min-w-0 justify-between gap-2 text-[10px]">
                <span className="min-w-0 break-words">{ingredient.title}</span>
                <span className={ingredient.inventoryQuantity >= ingredient.requiredQuantity * effectiveQuantity ? 'shrink-0 font-mono text-success' : 'shrink-0 font-mono text-warning'}><SfProjectMessage id="/source_fb9f5c24cd82a70593bffba2" params={{p0: (ingredient.requiredQuantity * effectiveQuantity), p1: (ingredient.inventoryQuantity)}} /></span>
              </li>)}
              {!recipe.ingredients.length && <li className="text-[10px] text-text-muted"><SfProjectMessage id="/source_3ab529fb9cd1edcf853ec3ea" /></li>}
            </ul>
          </section>
          <section className="rounded border border-border/70 bg-bg-base/60 p-3" aria-label={sfProjectCopy2.text("/source_933d3b3497cc337cec6fd92e")}>
            <h3 className="text-xs font-semibold"><SfProjectMessage id="/source_420dbee6d6b0391be0130af1" /></h3>
            <ul className="mt-2 grid gap-2">
              {recipe.outputs.map((output, index) => <li key={index} className="flex min-w-0 justify-between gap-2 text-[10px]">
                <span className="min-w-0 break-words">{output.title}</span><strong className="shrink-0 font-mono text-accent">×{output.quantity * effectiveQuantity}</strong>
              </li>)}
            </ul>
            <p className="mt-3 text-[10px] text-text-muted"><SfProjectMessage id="/source_e4241328bf6909f25df090b8" params={{p0: (recipe.timeCostMinutes * effectiveQuantity)}} /></p>
          </section>
        </div>
        <div className="mt-4 grid gap-3">
          <QuantityControl
            label={sfProjectCopy2.text("/source_da2dadcd3ff9c5bc455a1fb2")}
            value={effectiveQuantity}
            maximum={recipe.maximumQuantity}
            disabled={actionBusy || !recipe.available || !recipe.action || props.projection.compatibility.craftingReadOnly}
            onChange={setQuantity}
          />
          {!recipe.available && <p className="m-0 flex items-start gap-1 text-[10px] leading-5 text-warning" role="note">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{unavailableText(recipe.unavailableReasons)}
          </p>}
          <button
            type="button"
            disabled={actionBusy || !recipe.available || !recipe.action?.available || recipe.maximumQuantity < 1 || props.projection.compatibility.craftingReadOnly}
            aria-describedby={!recipe.available ? 'text-open-world-selected-recipe-reason' : undefined}
            data-testid="text-open-world-craft-submit"
            onClick={event => {
              if (!recipe.action) return
              const request: TextOpenWorldPlayerCraftingEconomyExecuteRequestV1 = {
                sessionId: props.projection.operationIdentity.sessionId,
                expectedBaseSequence: props.projection.operationIdentity.expectedBaseSequence,
                kind: 'craft',
                actionKey: recipe.action.actionKey,
                targetKey: recipe.action.targetKey,
                quantity: effectiveQuantity,
              }
              openConfirmation(event, {
                request,
                heading: ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_e020c342b5ad4d214d680132", `确认制作“${sfPlayerP0}”`, {p0:sfPlayerP0}))(sfPlayerParameter(recipe.title)),
                submitLabel: new SfPlayerText("/source_3e26949400a74a3e1c0ccbd6", '确认制作'),
                summary: [
                  ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_579c2771f29b95d2d616c8a5", `数量：${sfPlayerP0} 份`, {p0:sfPlayerP0}))(sfPlayerParameter(effectiveQuantity)),
                  ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_0969eb05579273a425e0f20a", `产物：${sfPlayerP0}`, {p0:sfPlayerP0}))(sfPlayerParameter(recipe.outputs.map(output => `${output.title} ×${output.quantity * effectiveQuantity}`).join('、'))),
                  ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_85fa3850035c978c1ae9a69f", `材料：${sfPlayerP0}`, {p0:sfPlayerP0}))(sfPlayerParameter(recipe.ingredients.map(ingredient => `${ingredient.title} ×${ingredient.requiredQuantity * effectiveQuantity}`).join('、') || new SfPlayerText("/source_0193b9e6f777d7fa3d073be9", '无'))),
                  ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_eb2710b5e26603c488bdadbe", `耗时：${sfPlayerP0} 分钟`, {p0:sfPlayerP0}))(sfPlayerParameter(recipe.timeCostMinutes * effectiveQuantity)),
                ],
              })
            }}
            className="min-h-11 rounded bg-accent px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:bg-border disabled:text-text-muted"
          ><SfProjectMessage id="/source_d4170c9c2d23b09c4a47ad7c" params={{p0: (effectiveQuantity)}} /></button>
          {!recipe.available && <span id="text-open-world-selected-recipe-reason" className="sr-only">{unavailableText(recipe.unavailableReasons)}</span>}
        </div>
      </article> : <article className="grid min-h-52 place-items-center rounded border border-border bg-bg-surface p-6 text-center">
        <div><LockKeyhole className="mx-auto h-7 w-7 text-text-muted" aria-hidden="true" /><p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_1927cb427a5aac85d6469c16" /></p></div>
      </article>}
    </div>}

    {primaryView === 'shop' && <div
      id="text-open-world-shop-view"
      role="tabpanel"
      aria-labelledby="text-open-world-shop-tab-control"
      className="grid min-w-0 gap-4"
    >
      {props.projection.vendors.length ? <>
        <section className="rounded border border-border bg-bg-surface p-4" aria-label={sfProjectCopy2.text("/source_f382f9da0d93217072c9deda")}>
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_8bf08dd0935a610b39cc42b5" params={{p0: (<Store className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></h2><p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_ce374eac8c591d8dc9f00e60" /></p></div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={sfProjectCopy2.text("/source_fe38328eda8774ffcee59552")}>
              {props.projection.vendors.map((entry, index) => <button
                key={index}
                type="button"
                aria-pressed={vendor === entry}
                onClick={() => { setSelectedVendorIndex(index); resetChoice() }}
                className={vendor === entry ? 'min-h-9 rounded bg-accent px-3 py-1 text-[10px] text-white' : 'min-h-9 rounded border border-border px-3 py-1 text-[10px] text-text-muted'}
              >{entry.title}</button>)}
            </div>
          </header>
        </section>
        {vendor && <section
          id="text-open-world-trade-view"
          role="tabpanel"
          aria-labelledby={`text-open-world-${tradeView}-tab-control`}
          className="grid min-w-0 gap-4 xl:grid-cols-[minmax(240px,0.76fr)_minmax(0,1.24fr)]"
        >
          <aside className="min-w-0 rounded border border-border bg-bg-surface p-4">
            <header>
              <small className="text-[9px] text-accent">{vendor.merchantName} · {vendor.attitude.label}</small>
              <h2 className="mt-1 font-serif text-xl">{vendor.title}</h2>
            </header>
            {!vendor.available && <p className="mt-3 flex items-start gap-1 text-[10px] leading-5 text-warning" role="note">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{unavailableText(vendor.unavailableReasons)}
            </p>}
            <div className="mt-4 flex gap-2" role="tablist" aria-label={sfProjectCopy2.text("/source_4511c8fe917065ff691dce7d")}>
              {(['buy', 'sell'] as const).map(kind => <button
                key={kind}
                id={`text-open-world-${kind}-tab-control`}
                type="button"
                role="tab"
                aria-controls="text-open-world-trade-view"
                data-testid={`text-open-world-${kind}-tab`}
                aria-selected={tradeView === kind}
                tabIndex={tradeView === kind ? 0 : -1}
                onClick={() => { setTradeView(kind); resetChoice() }}
                onKeyDown={event => {
                  const next = nextHorizontalTab(event, ['buy', 'sell'] as const, tradeView)
                  if (!next) return
                  event.preventDefault()
                  setTradeView(next)
                  resetChoice()
                  queueMicrotask(() => document.getElementById(`text-open-world-${next}-tab-control`)?.focus())
                }}
                className={tradeView === kind ? 'min-h-10 flex-1 rounded bg-accent px-3 py-2 text-xs text-white' : 'min-h-10 flex-1 rounded border border-border px-3 py-2 text-xs text-text-muted'}
              >{kind === 'buy' ? <SfProjectMessage2 id="/source_a1557ec3b0779ac2d5b7b7da" /> : <SfProjectMessage2 id="/source_fb28ba14091d4ffa528d7035" />}</button>)}
            </div>
            <section className="mt-4 rounded border border-border/70 bg-bg-base/60 p-3" aria-label={sfProjectCopy4.text("/source_43bc54e0985c3659757c61aa", {p0: (`${(tradeView === 'buy' ? sfDisplayCopy.text("/source_a1557ec3b0779ac2d5b7b7da") : sfDisplayCopy.text("/source_fb28ba14091d4ffa528d7035"))}`)})}>
              <h3 className="text-xs font-semibold"><SfProjectMessage id="/source_10dce99c4631c4e25b49dbb2" /></h3>
              <ul className="mt-2 grid gap-1 text-[10px] text-text-muted">
                {vendor.priceExplanation[tradeView].map((part, index) => <li key={index} className="flex justify-between gap-2"><span>{part.label}</span><strong className="font-mono text-text-primary">{part.display}</strong></li>)}
              </ul>
              <p className="mt-2 text-[9px] leading-4 text-text-muted">
                {tradeView === 'buy' ? vendor.priceExplanation.buyRounding : vendor.priceExplanation.sellRounding}
              </p>
              <p className="mt-2 text-[9px] leading-4 text-text-muted"><SfProjectMessage id="/source_5db62bcf8737d001ca5bc542" /></p>
            </section>
            <ul className="mt-4 grid gap-2" aria-label={sfProjectCopy4.text("/source_7ed2a123f1848d0bf119be4b", {p0: (`${(tradeView === 'buy' ? sfDisplayCopy.text("/source_a1557ec3b0779ac2d5b7b7da") : sfDisplayCopy.text("/source_fb28ba14091d4ffa528d7035"))}`)})}>
              {tradeItems.map((entry, index) => <li key={index}>
                <button
                  type="button"
                  aria-pressed={tradeItem === entry}
                  onClick={() => { setSelectedTradeItemIndex(index); setQuantity(1); setOutcome(null) }}
                  className={tradeItem === entry ? 'grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] gap-2 rounded border border-accent/45 bg-accent/10 p-3 text-left' : 'grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] gap-2 rounded border border-border/70 bg-bg-base/60 p-3 text-left'}
                  data-testid="text-open-world-trade-item-option"
                >
                  <span className="min-w-0"><strong className="block break-words text-xs">{entry.title}</strong><small className="mt-1 block text-[9px] text-text-muted">{entry.categoryLabel} · {entry.stock.label}</small></span>
                  <span className="self-center text-right"><strong className="block font-mono text-xs text-accent">{entry.unitPrice ?? '—'}</strong><small className={entry.available ? 'text-success' : 'text-warning'}>{entry.available ? <SfProjectMessage2 id="/source_7e51630f56d2345388f99b1a" /> : <SfProjectMessage2 id="/source_460b3574e4bdb8ca1d460510" />}</small></span>
                </button>
              </li>)}
              {!tradeItems.length && <li className="rounded border border-dashed border-border p-5 text-center text-xs text-text-muted"><SfProjectMessage id="/source_4460d5484a374e6aa350071b" params={{p0: (tradeView === 'buy' ? getSfHelperCopy2().text("/source_a1557ec3b0779ac2d5b7b7da") : getSfHelperCopy2().text("/source_fb28ba14091d4ffa528d7035"))}} /></li>}
            </ul>
          </aside>

          {tradeItem ? <article className="min-w-0 rounded border border-border bg-bg-surface p-4" data-testid="text-open-world-trade-detail">
            <header>
              <small className="text-[9px] text-accent">{tradeItem.categoryLabel} · {tradeView === 'buy' ? <SfProjectMessage2 id="/source_a1557ec3b0779ac2d5b7b7da" /> : <SfProjectMessage2 id="/source_fb28ba14091d4ffa528d7035" />}</small>
              <h2 className="mt-1 font-serif text-xl">{tradeItem.title}</h2>
              <p className="mt-2 text-xs leading-5 text-text-muted">{tradeItem.description}</p>
            </header>
            <dl className="mt-4 grid gap-2 rounded border border-border/70 bg-bg-base/60 p-3 text-xs sm:grid-cols-2">
              <div><dt className="text-[9px] text-text-muted"><SfProjectMessage id="/source_b04ceb534aea9ea67913adba" /></dt><dd className="mt-1 font-mono font-semibold">{tradeItem.playerQuantity}</dd></div>
              <div><dt className="text-[9px] text-text-muted"><SfProjectMessage id="/source_2a421ef62ead9150d61112af" /></dt><dd className="mt-1 font-mono font-semibold">{tradeItem.stock.label}</dd></div>
              <div><dt className="text-[9px] text-text-muted"><SfProjectMessage id="/source_af05b87cf68d5a3af712e58d" /></dt><dd className="mt-1 font-mono font-semibold">{tradeItem.unitPrice == null ? <SfProjectMessage2 id="/source_79c727e675d4be4189c07b80" /> : `${tradeItem.unitPrice} ${props.projection.currency.label}`}</dd></div>
              <div><dt className="text-[9px] text-text-muted"><SfProjectMessage id="/source_6a9fda60994a00d7bbc301bf" /></dt><dd className="mt-1 font-mono font-semibold">{tradeItem.maximumQuantity}</dd></div>
              <div className="sm:col-span-2"><dt className="text-[9px] text-text-muted"><SfProjectMessage id="/source_8a7fc14c12e4b033a734934e" /></dt><dd className="mt-1 font-mono text-lg font-semibold text-accent">{tradeItem.unitPrice == null ? <SfProjectMessage2 id="/source_79c727e675d4be4189c07b80" /> : `${tradeItem.unitPrice * effectiveQuantity} ${props.projection.currency.label}`}</dd></div>
            </dl>
            {tradeItem.equipmentComparison && <div className="mt-4">
              <TradeEquipmentComparison comparison={tradeItem.equipmentComparison} />
            </div>}
            <div className="mt-4 grid gap-3">
              <QuantityControl
                label={tradeView === 'buy' ? getSfHelperCopy().text("/source_a1557ec3b0779ac2d5b7b7da") : getSfHelperCopy().text("/source_fb28ba14091d4ffa528d7035")}
                value={effectiveQuantity}
                maximum={tradeItem.maximumQuantity}
                disabled={actionBusy || !vendor.available || !tradeItem.available || !tradeItem.action?.available || tradeItem.unitPrice == null || props.projection.compatibility.economyReadOnly}
                onChange={setQuantity}
              />
              {!tradeItem.available && <p className="m-0 flex items-start gap-1 text-[10px] leading-5 text-warning" role="note">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{unavailableText(tradeItem.unavailableReasons)}
              </p>}
              <button
                type="button"
                disabled={actionBusy || !vendor.available || !tradeItem.available || !tradeItem.action?.available || tradeItem.unitPrice == null || tradeItem.maximumQuantity < 1 || props.projection.compatibility.economyReadOnly}
                data-testid="text-open-world-trade-submit"
                onClick={event => {
                  if (!tradeItem.action || tradeItem.unitPrice == null) return
                  const relationshipModifier = vendor.priceExplanation[tradeView]
                    .find(part => part.label.includes('关系'))
                  const request: TextOpenWorldPlayerCraftingEconomyExecuteRequestV1 = {
                    sessionId: props.projection.operationIdentity.sessionId,
                    expectedBaseSequence: props.projection.operationIdentity.expectedBaseSequence,
                    kind: tradeView,
                    actionKey: tradeItem.action.actionKey,
                    targetKey: tradeItem.action.targetKey,
                    itemKey: tradeItem.action.itemKey,
                    quantity: effectiveQuantity,
                  }
                  openConfirmation(event, {
                    request,
                    heading: ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>,sfPlayerP1: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_24e9bb4c526d2fc003fa7ec8", `确认${sfPlayerP0}“${sfPlayerP1}”`, {p0:sfPlayerP0,p1:sfPlayerP1}))(sfPlayerParameter(tradeView === 'buy' ? new SfPlayerText("/source_a1557ec3b0779ac2d5b7b7da", '买入') : new SfPlayerText("/source_fb28ba14091d4ffa528d7035", '卖出')),sfPlayerParameter(tradeItem.title)),
                    submitLabel: ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_1b1d3b2b93632c7183d93112", `确认${sfPlayerP0}`, {p0:sfPlayerP0}))(sfPlayerParameter(tradeView === 'buy' ? new SfPlayerText("/source_a1557ec3b0779ac2d5b7b7da", '买入') : new SfPlayerText("/source_fb28ba14091d4ffa528d7035", '卖出'))),
                    summary: [
                      ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>,sfPlayerP1: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_8d447a2fff50b2c272e3d785", `商店：${sfPlayerP0}（${sfPlayerP1}）`, {p0:sfPlayerP0,p1:sfPlayerP1}))(sfPlayerParameter(vendor.title),sfPlayerParameter(vendor.merchantName)),
                      ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_ce6d86a9f262c326960d22a0", `数量：${sfPlayerP0}`, {p0:sfPlayerP0}))(sfPlayerParameter(effectiveQuantity)),
                      ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_af72464f2b2f7e485afbd9b7", `商店库存：${sfPlayerP0}`, {p0:sfPlayerP0}))(sfPlayerParameter(tradeItem.stock.label)),
                      ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_b2bc230a83df75cb735bd7b1", `当前关系：${sfPlayerP0}`, {p0:sfPlayerP0}))(sfPlayerParameter(vendor.attitude.label)),
                      ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_7d886743d2a0c173c91c162a", `关系倍率：${sfPlayerP0}`, {p0:sfPlayerP0}))(sfPlayerParameter(relationshipModifier ? `${relationshipModifier.label} ${relationshipModifier.display}` : new SfPlayerText("/source_9c9a659f41044493aa33f114", '本方向无单独关系修正'))),
                      ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>,sfPlayerP1: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_d2ba18ae49479c6d63a479e6", `单价：${sfPlayerP0} ${sfPlayerP1}`, {p0:sfPlayerP0,p1:sfPlayerP1}))(sfPlayerParameter(tradeItem.unitPrice),sfPlayerParameter(props.projection.currency.label)),
                      ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>,sfPlayerP1: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_4bcba95fbb066dede8c8c6ab", `总价：${sfPlayerP0} ${sfPlayerP1}`, {p0:sfPlayerP0,p1:sfPlayerP1}))(sfPlayerParameter(tradeItem.unitPrice * effectiveQuantity),sfPlayerParameter(props.projection.currency.label)),
                      ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>,sfPlayerP1: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_be1f309b49c60c10c8f77eba", `当前持有：${sfPlayerP0} ${sfPlayerP1}`, {p0:sfPlayerP0,p1:sfPlayerP1}))(sfPlayerParameter(props.projection.currency.amount),sfPlayerParameter(props.projection.currency.label)),
                    ],
                  })
                }}
                className="min-h-11 rounded bg-accent px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:bg-border disabled:text-text-muted"
              ><SfProjectMessage id="/source_f7a4fd398c30cbe89b4dc727" params={{p0: (<ShoppingBasket className="mr-1 inline h-4 w-4" aria-hidden="true" />), p1: (tradeView === 'buy' ? getSfHelperCopy2().text("/source_a1557ec3b0779ac2d5b7b7da") : getSfHelperCopy2().text("/source_fb28ba14091d4ffa528d7035")), p2: (effectiveQuantity), p3: (tradeItem.unitPrice == null ? getSfHelperCopy2().text("/source_79c727e675d4be4189c07b80") : `${tradeItem.unitPrice * effectiveQuantity} ${props.projection.currency.label}`)}} /></button>
            </div>
          </article> : <article className="grid min-h-52 place-items-center rounded border border-border bg-bg-surface p-6 text-center">
            <div><PackageOpen className="mx-auto h-7 w-7 text-text-muted" aria-hidden="true" /><p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_21d2db59effa5b2816595545" /></p></div>
          </article>}
        </section>}
      </> : <section className="grid min-h-52 place-items-center rounded border border-dashed border-border bg-bg-surface p-6 text-center" role="status">
        <div><Store className="mx-auto h-7 w-7 text-text-muted" aria-hidden="true" /><h2 className="mt-2 text-sm font-semibold"><SfProjectMessage id="/source_ab0bcf7983839407a642193d" /></h2><p className="mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_239f23afa60496f310b80dec" /></p></div>
      </section>}
    </div>}

    <footer className="flex flex-wrap items-center gap-2 rounded border border-border/70 bg-bg-surface px-3 py-2 text-[9px] text-text-muted"><SfProjectMessage id="/source_4cfdb331d056f2ae84c5c730" params={{p0: (<CheckCircle2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />)}} /></footer>
    </div>

    {visibleConfirmation && <ConfirmationDialog
        confirmation={visibleConfirmation}
        busy={actionBusy}
        onCancel={() => closeConfirmation()}
        onConfirm={() => submit(visibleConfirmation)}
      />}
  </section>
}
