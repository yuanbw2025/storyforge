import { useTranslation as usePlayerViewLanguage } from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import {
  Backpack,
  Coins,
  PackageOpen,
  Search,
  ShieldAlert,
  Swords,
  TriangleAlert,
} from 'lucide-react'
import {
  projectTextOpenWorldPlayerInventoryV1,
  type TextOpenWorldPlayerEquipmentChangePreviewV1,
  type TextOpenWorldPlayerInventoryActionV1,
  type TextOpenWorldPlayerInventoryCategoryV1,
  type TextOpenWorldPlayerInventoryItemV1,
} from '../../lib/open-world/player-inventory'
import type {
  TextOpenWorldFeedbackReceiptV1,
  TextOpenWorldSessionProjectionV1,
} from '../../lib/types'

type InventoryView = 'inventory' | 'equipment'
type InventoryCategory = 'all' | TextOpenWorldPlayerInventoryCategoryV1
type InventorySort = 'category' | 'name' | 'quantity' | 'base-value'

const CATEGORY_ORDER: TextOpenWorldPlayerInventoryCategoryV1[] = [
  'equipment',
  'consumable',
  'material',
  'quest',
  'misc',
]

function compareText(left: string, right: string): number {
  return left.localeCompare(right, 'zh-CN')
}

function InventoryActionButton(props: {
  kind: 'use' | 'equip' | 'unequip' | 'drop'
  action: TextOpenWorldPlayerInventoryActionV1 | null
  busy: boolean
  onExecute: (actionKey: string, targetKey: string) => void | Promise<void>
}) {
  const { action } = props
  if (!action) return null
  const disabled = props.busy || !action.available
  return <div className="grid min-w-0 gap-1" data-action-kind={props.kind}>
    <button
      type="button"
      disabled={disabled}
      onClick={() => { void props.onExecute(action.actionKey, action.targetKey) }}
      className={props.kind === 'drop'
        ? 'min-h-10 rounded border border-danger/40 px-3 py-2 text-xs text-danger disabled:cursor-not-allowed disabled:opacity-45'
        : 'min-h-10 rounded border border-accent/40 px-3 py-2 text-xs text-accent disabled:cursor-not-allowed disabled:opacity-45'}
    >
      {action.label}
    </button>
    {action.confirmationRequired && action.available && <small className="text-[9px] text-text-muted">
      <SfProjectMessage id="/source_be70095a15d5d05e36c3def9" /></small>}
    {!action.available && <small className="max-w-60 text-[9px] leading-4 text-warning">
      {action.unavailableReasons.map(reason => reason.message).join('；') || <SfProjectMessage2 id="/source_ae009acee8d6393539ea7dfb" />}
    </small>}
  </div>
}

function EquipmentPreview(props: {
  title: string
  preview: TextOpenWorldPlayerEquipmentChangePreviewV1
}) {
  return <details className="min-w-0 rounded border border-border/70 bg-bg-surface/70 p-2">
    <summary className="cursor-pointer text-[10px] text-accent">{props.title}</summary>
    <div className="mt-2 overflow-x-auto">
      <table className="w-full min-w-[360px] text-left text-[10px]">
        <caption className="sr-only"><SfProjectMessage id="/source_02caaa61e2202630d70f7fb7" params={{p0: (props.title)}} /></caption>
        <thead className="text-text-muted">
          <tr>
            <th className="py-1 pr-3 font-normal"><SfProjectMessage id="/source_86de52d178203799951d818b" /></th>
            <th className="px-2 py-1 text-right font-normal"><SfProjectMessage id="/source_6db5c7f85a5186e41c44ed0f" /></th>
            <th className="px-2 py-1 text-right font-normal"><SfProjectMessage id="/source_f1f1b44c5224c4418430a474" /></th>
            <th className="py-1 pl-2 text-right font-normal"><SfProjectMessage id="/source_973e5d7657db48ab5de03450" /></th>
          </tr>
        </thead>
        <tbody>
          {props.preview.stats.map(stat => <tr
            key={stat.semantic}
            className="border-t border-border/60"
            data-change-direction={stat.direction}
          >
            <th className="py-1 pr-3 font-normal text-text-primary">{stat.label}</th>
            <td className="px-2 py-1 text-right font-mono text-text-muted">{stat.displayBefore}</td>
            <td className="px-2 py-1 text-right font-mono">{stat.displayAfter}</td>
            <td className={stat.direction === 'increase'
              ? 'py-1 pl-2 text-right font-mono text-success'
              : stat.direction === 'decrease'
                ? 'py-1 pl-2 text-right font-mono text-warning'
                : 'py-1 pl-2 text-right font-mono text-text-muted'}>
              {stat.displayDelta}
            </td>
          </tr>)}
        </tbody>
      </table>
    </div>
    {!!props.preview.resourceAdjustmentMessages.length && <div
      className="mt-2 rounded border border-warning/30 bg-warning/5 p-2 text-[9px] leading-4 text-warning"
      role="note"
    >
      <strong className="flex items-center gap-1"><SfProjectMessage id="/source_1f9a8a58afa4a0a7158a56db" params={{p0: (<TriangleAlert className="h-3 w-3" aria-hidden="true" />)}} /></strong>
      {props.preview.resourceAdjustmentMessages.map(message => <p key={message} className="m-0 mt-1">{message}</p>)}
    </div>}
  </details>
}

function InventoryDetail(props: {
  item: TextOpenWorldPlayerInventoryItemV1
  busy: boolean
  onExecute: (actionKey: string, targetKey: string) => void | Promise<void>
}) {
  const sfProjectCopy = useSfProjectCopy()

  const { item } = props
  const actions = [
    { kind: 'use' as const, action: item.actions.use },
    { kind: 'equip' as const, action: item.actions.equip },
    { kind: 'unequip' as const, action: item.actions.unequip },
    { kind: 'drop' as const, action: item.actions.drop },
  ]
  return <article
    className="min-w-0 rounded border border-border bg-bg-surface p-4"
    data-testid="text-open-world-inventory-detail"
  >
    <header className="flex min-w-0 flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <small className="text-[9px] tracking-wide text-accent">{item.category.label}</small>
        <h2 className="mt-1 break-words font-serif text-xl text-text-primary">{item.title}</h2>
        {item.equippedSlot && <span className="mt-1 inline-block rounded-full bg-accent/15 px-2 py-1 text-[9px] text-accent"><SfProjectMessage id="/source_498ca9d7519b7ac7b56efaf7" params={{p0: (item.equippedSlot.label)}} /></span>}
      </div>
      <dl className="grid shrink-0 grid-cols-2 gap-x-3 gap-y-1 text-right text-[10px]">
        <dt className="text-text-muted"><SfProjectMessage id="/source_d40cb8aa4f66e8b1c7bed753" /></dt><dd className="font-mono font-semibold">{item.quantity}</dd>
        <dt className="text-text-muted"><SfProjectMessage id="/source_c0db2c52259a6412c846c9eb" /></dt><dd className="font-mono font-semibold">{item.removableQuantity}</dd>
      </dl>
    </header>

    <p className="mt-3 break-words text-xs leading-6 text-text-muted">{item.description}</p>
    {!!item.tags.length && <div className="mt-2 flex flex-wrap gap-1" aria-label={sfProjectCopy.text("/source_5df30a73af25ecc4857a5d19")}>
      {item.tags.map(tag => <span key={tag} className="rounded border border-border px-2 py-0.5 text-[9px] text-text-muted">{tag}</span>)}
    </div>}

    <dl className="mt-4 grid gap-2 rounded border border-border/70 bg-bg-base/60 p-3 text-xs sm:grid-cols-2">
      <div className="min-w-0">
        <dt className="text-[9px] text-text-muted"><SfProjectMessage id="/source_5f69e34fc8c89fc2f7b52f7c" /></dt>
        <dd className="mt-1 break-words">{item.sourceSummary}</dd>
      </div>
      <div>
        <dt className="text-[9px] text-text-muted"><SfProjectMessage id="/source_c19ec9842f6055331bfdd244" params={{p0: (item.baseValue.label)}} /></dt>
        <dd className="mt-1 font-mono">{item.baseValue.amount}</dd>
      </div>
      <div>
        <dt className="text-[9px] text-text-muted"><SfProjectMessage3 id="/source_6f70608e8faaf641995dff34" /></dt>
        <dd className="mt-1">{item.category.kind === 'equipment'
          ? <SfProjectMessage2 id="/source_764f4a976a08998adab4d5b6" />
          : item.category.kind === 'consumable'
            ? <SfProjectMessage2 id="/source_28d26b391a9329e0739c8868" />
            : item.category.kind === 'material'
              ? <SfProjectMessage2 id="/source_32537cb3ceeada963f8954ac" />
              : item.category.kind === 'quest'
                ? <SfProjectMessage2 id="/source_eebb09a5c9368a09edf5e757" />
                : <SfProjectMessage2 id="/source_abd823ba0c6a6bdf7c62fd13" />}</dd>
      </div>
      <div>
        <dt className="text-[9px] text-text-muted"><SfProjectMessage id="/source_39343d0e617966f991e2b173" /></dt>
        <dd className="mt-1"><SfProjectMessage id="/source_b8e9a322c482b37644caadda" params={{p0: (item.equippedQuantity), p1: (item.removableQuantity)}} /></dd>
      </div>
    </dl>

    <section className="mt-4" aria-label={sfProjectCopy.text("/source_d7ede639a723622b13b8deaf")}>
      <h3 className="text-xs font-semibold"><SfProjectMessage id="/source_d7ede639a723622b13b8deaf" /></h3>
      {item.statModifiers.length
        ? <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {item.statModifiers.map(modifier => <li
              key={modifier.semantic}
              className="flex justify-between rounded border border-border/70 bg-bg-base/60 px-3 py-2 text-[10px]"
            >
              <span>{modifier.label}</span><strong className="font-mono text-accent">{modifier.displayValue}</strong>
            </li>)}
          </ul>
        : <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_301c924521f7fe421a561e8f" /></p>}
    </section>

    {!!item.protectionMessages.length && <aside
      className="mt-4 rounded border border-warning/30 bg-warning/5 p-3 text-[10px] leading-5 text-warning"
      aria-label={sfProjectCopy.text("/source_739ca602519ef8b365c1ad05")}
    >
      <strong className="flex items-center gap-1"><SfProjectMessage id="/source_b24c47dbb90f58a2469af015" params={{p0: (<ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />)}} /></strong>
      {item.protectionMessages.map(message => <p key={message} className="m-0 mt-1">{message}</p>)}
    </aside>}

    <section className="mt-4" aria-label={sfProjectCopy.text("/source_c9438cfbda590d62a1873fec")}>
      <h3 className="text-xs font-semibold"><SfProjectMessage id="/source_71c5f2bd9da273e8e79ad3b5" /></h3>
      <div className="mt-2 flex min-w-0 flex-wrap items-start gap-2">
        {actions.map(entry => <InventoryActionButton
          key={entry.kind}
          kind={entry.kind}
          action={entry.action}
          busy={props.busy}
          onExecute={props.onExecute}
        />)}
        {!actions.some(entry => entry.action) && <small className="text-text-muted"><SfProjectMessage id="/source_1948be557567df6c74433588" /></small>}
      </div>
    </section>

    <section className="mt-4 rounded border border-border/70 bg-bg-base/60 p-3" aria-label={sfProjectCopy.text("/source_3db2d2cb1d5b0c7a31522f14")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold"><SfProjectMessage id="/source_3db2d2cb1d5b0c7a31522f14" /></h3>
          <p className={item.salePolicy.protected
            ? 'm-0 mt-1 break-words text-[10px] text-warning'
            : 'm-0 mt-1 break-words text-[10px] text-text-muted'}>
            {item.salePolicy.message}
          </p>
        </div>
        {item.salePolicy.sellable && <span className="rounded border border-border px-3 py-2 text-[10px] text-text-muted">
          <SfProjectMessage id="/source_92ad87c6618cef4e34f7c9ba" /></span>}
      </div>
      {item.salePolicy.sellable && <small className="mt-2 block text-[9px] text-text-muted">
        <SfProjectMessage id="/source_d548d03c3f90a33287516d98" /></small>}
    </section>
  </article>
}

export interface TextOpenWorldInventoryPanelProps {
  sessionKey: string | number
  projection: TextOpenWorldSessionProjectionV1
  busy: boolean
  feedback: TextOpenWorldFeedbackReceiptV1 | null
  onExecute: (actionKey: string, targetKey: string) => void | Promise<void>
}

export default function TextOpenWorldInventoryPanel(props: TextOpenWorldInventoryPanelProps) {
  const playerViewLocale = usePlayerViewLanguage().lang

  const sfProjectCopy3 = useSfProjectCopy2()

  const sfProjectCopy2 = useSfProjectCopy()

  const inventory = projectTextOpenWorldPlayerInventoryV1(props.projection, playerViewLocale)
  const [view, setView] = useState<InventoryView>('inventory')
  const [category, setCategory] = useState<InventoryCategory>('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<InventorySort>('category')
  const [selectedTargetKey, setSelectedTargetKey] = useState<string | null>(null)
  const [lastRequest, setLastRequest] = useState<{
    sessionKey: string | number
    actionKey: string
    targetKey: string
    feedbackReceiptHashAtRequest: string | null
  } | null>(null)

  useEffect(() => {
    setView('inventory')
    setCategory('all')
    setQuery('')
    setSort('category')
    setSelectedTargetKey(null)
    setLastRequest(null)
  }, [props.sessionKey])

  const execute = (actionKey: string, targetKey: string) => {
    setLastRequest({
      sessionKey: props.sessionKey,
      actionKey,
      targetKey,
      feedbackReceiptHashAtRequest: props.feedback?.receiptHash ?? null,
    })
    return props.onExecute(actionKey, targetKey)
  }

  const normalizedQuery = query.trim().toLocaleLowerCase('zh-CN')
  const visibleItems = inventory.items
    .filter(item => category === 'all' || item.category.kind === category)
    .filter(item => !normalizedQuery || [item.title, item.description, item.category.label, ...item.tags]
      .some(value => value.toLocaleLowerCase('zh-CN').includes(normalizedQuery)))
    .sort((left, right) => {
      const name = compareText(left.title, right.title)
      if (sort === 'name') return name
      if (sort === 'quantity') return right.quantity - left.quantity || name
      if (sort === 'base-value') return right.baseValue.amount - left.baseValue.amount || name
      return CATEGORY_ORDER.indexOf(left.category.kind) - CATEGORY_ORDER.indexOf(right.category.kind) || name
    })
  const selectedItem = visibleItems.find(item => item.operationTargetKey === selectedTargetKey)
    ?? visibleItems[0]
    ?? null

  const categoryOptions: Array<{ kind: InventoryCategory; label: string; count: number }> = [
    { kind: 'all', label: sfProjectCopy2.text("/source_d1be592b3d51d16781c3dee9"), count: inventory.summary.distinctItemCount },
    ...inventory.categories.map(entry => ({
      kind: entry.kind,
      label: entry.label,
      count: entry.distinctItemCount,
    })),
  ]
  const ownedFeedback = lastRequest?.sessionKey === props.sessionKey
    && props.feedback?.actionKey === lastRequest.actionKey
    && props.feedback.targetKey === lastRequest.targetKey
    && props.feedback.receiptHash !== lastRequest.feedbackReceiptHashAtRequest
    && (typeof props.sessionKey !== 'number' || props.feedback.sessionId === props.sessionKey)
    ? props.feedback
    : null

  return <section
    className="grid min-w-0 gap-4"
    data-testid="text-open-world-inventory-panel"
    data-open-world-ui-key="overlay.inventory overlay.equipment"
    aria-label={sfProjectCopy2.text("/source_66bb0dd60ec37db7b51708c0")}
    aria-busy={props.busy}
  >
    <header className="rounded border border-accent/25 bg-gradient-to-br from-accent/10 via-bg-surface to-bg-surface p-4 sm:p-5">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div>
          <small className="font-mono text-[8px] tracking-[0.16em] text-accent"><SfProjectMessage id="/source_6e00fc796f5e2cd9af80afe8" /></small>
          <h1 className="mt-1 flex items-center gap-2 font-serif text-2xl text-text-primary"><SfProjectMessage id="/source_d7195567575e54db4839990f" params={{p0: (<Backpack className="h-5 w-5 text-accent" aria-hidden="true" />)}} /></h1>
        </div>
        <dl
          className="grid grid-cols-2 gap-x-5 gap-y-1 rounded border border-border/70 bg-bg-base/60 px-3 py-2 text-[10px] sm:grid-cols-4"
          data-testid="text-open-world-inventory-summary"
        >
          <div><dt className="text-text-muted"><SfProjectMessage id="/source_a28cf187c617333ffb68f62e" /></dt><dd className="font-mono font-semibold">{inventory.summary.distinctItemCount}</dd></div>
          <div><dt className="text-text-muted"><SfProjectMessage id="/source_e46885514d8797f64473cff7" /></dt><dd className="font-mono font-semibold">{inventory.summary.totalQuantity}</dd></div>
          <div><dt className="text-text-muted"><SfProjectMessage id="/source_a68821c6195f910352ff4baa" /></dt><dd className="font-mono font-semibold">{inventory.summary.equippedSlotCount}/{inventory.summary.totalSlotCount}</dd></div>
          <div><dt className="text-text-muted">{inventory.summary.currency.label}</dt><dd className="font-mono font-semibold">{inventory.summary.currency.amount}</dd></div>
        </dl>
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={sfProjectCopy2.text("/source_9d56818b1c02f2c7fd6ac4ed")}>
        <button
          type="button"
          aria-pressed={view === 'inventory'}
          onClick={() => setView('inventory')}
          className={view === 'inventory'
            ? 'min-h-10 rounded bg-accent px-4 py-2 text-xs text-white'
            : 'min-h-10 rounded border border-border px-4 py-2 text-xs text-text-muted'}
        ><SfProjectMessage id="/source_015845346aa9dc94f515bee8" /></button>
        <button
          type="button"
          aria-pressed={view === 'equipment'}
          onClick={() => setView('equipment')}
          className={view === 'equipment'
            ? 'min-h-10 rounded bg-accent px-4 py-2 text-xs text-white'
            : 'min-h-10 rounded border border-border px-4 py-2 text-xs text-text-muted'}
        ><SfProjectMessage id="/source_144a327039fee815aaee2481" /></button>
      </div>
    </header>

    <div
      className="min-h-5 text-xs text-text-muted"
      aria-live="polite"
      aria-atomic="true"
      data-testid="text-open-world-inventory-feedback"
    >
      {ownedFeedback && <p className="m-0">
        <strong className="text-text-primary">{ownedFeedback.presentation.headline}</strong>
        {ownedFeedback.reason?.message && `：${ownedFeedback.reason.message}`}
      </p>}
    </div>

    {view === 'inventory' && <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(260px,0.72fr)_minmax(0,1.28fr)]">
      <aside className="min-w-0 rounded border border-border bg-bg-surface p-4" aria-label={sfProjectCopy2.text("/source_02725c076ee282e37f3e822e")}>
        <div className="grid gap-3">
          <label className="relative block min-w-0">
            <span className="sr-only"><SfProjectMessage id="/source_8d9038a3cd8ced8da61cbc7a" /></span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={sfProjectCopy2.text("/source_9e7e9aa7d1455499bf30a337")}
              aria-label={sfProjectCopy2.text("/source_8d9038a3cd8ced8da61cbc7a")}
              className="min-h-10 w-full rounded border border-border bg-bg-base py-2 pl-9 pr-3 text-xs outline-none focus:border-accent"
            />
          </label>
          <label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_5a02694e20d002b43bff08a6" params={{p0: (<select
              value={sort}
              onChange={event => setSort(event.target.value as InventorySort)}
              aria-label={sfProjectCopy2.text("/source_928cfa252b243c2979008dc3")}
              className="min-h-10 rounded border border-border bg-bg-base px-3 py-2 text-xs text-text-primary"
            >
              <option value="category"><SfProjectMessage id="/source_1348005659c35b04d1383390" /></option>
              <option value="name"><SfProjectMessage id="/source_79464200f2c30c4d1a349e5a" /></option>
              <option value="quantity"><SfProjectMessage id="/source_aed8f58bd895006d283abe33" /></option>
              <option value="base-value"><SfProjectMessage id="/source_26718017a5013ea7e6bb5da3" /></option>
            </select>)}} /></label>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={sfProjectCopy2.text("/source_a46c6b0d7a6b52edfa322ed4")}>
          {categoryOptions.map(option => <button
            key={option.kind}
            type="button"
            aria-pressed={category === option.kind}
            data-category={option.kind}
            onClick={() => setCategory(option.kind)}
            className={category === option.kind
              ? 'min-h-9 rounded-full bg-accent px-3 py-1 text-[10px] text-white'
              : 'min-h-9 rounded-full border border-border px-3 py-1 text-[10px] text-text-muted'}
          >{option.label} {option.count}</button>)}
        </div>

        {visibleItems.length > 0
          ? <ul className="mt-4 grid gap-2" data-testid="text-open-world-inventory-list">
              {visibleItems.map(item => <li key={item.operationTargetKey}>
                <button
                  type="button"
                  aria-pressed={selectedItem?.operationTargetKey === item.operationTargetKey}
                  onClick={() => setSelectedTargetKey(item.operationTargetKey)}
                  className={selectedItem?.operationTargetKey === item.operationTargetKey
                    ? 'grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] gap-2 rounded border border-accent/45 bg-accent/10 p-3 text-left'
                    : 'grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] gap-2 rounded border border-border/70 bg-bg-base/60 p-3 text-left hover:border-accent/30'}
                  data-testid="text-open-world-inventory-item"
                >
                  <span className="min-w-0">
                    <strong className="block break-words text-xs">{item.title}</strong>
                    <small className="mt-1 block text-[9px] text-text-muted">
                      {item.category.label}{item.equippedQuantity ? <SfProjectMessage2 id="/source_abcd80e4e7ff69a5456c308e" params={{p0: (`${(item.equippedQuantity)}`)}} /> : ''}
                    </small>
                  </span>
                  <strong className="self-center font-mono text-xs text-accent">×{item.quantity}</strong>
                </button>
              </li>)}
            </ul>
          : <div className="mt-6 grid place-items-center gap-2 rounded border border-dashed border-border p-6 text-center">
              <PackageOpen className="h-6 w-6 text-text-muted" aria-hidden="true" />
              <p className="m-0 text-xs text-text-muted">
                {inventory.items.length ? <SfProjectMessage2 id="/source_45b52c9508f9113f1e2b82c0" /> : <SfProjectMessage2 id="/source_97ae7b1674e823c97b453fe9" />}
              </p>
              {!!inventory.items.length && <button
                type="button"
                onClick={() => { setCategory('all'); setQuery('') }}
                className="min-h-9 rounded border border-border px-3 py-1 text-[10px] text-accent"
              ><SfProjectMessage id="/source_657d9cbf45ec9e6a87298c93" /></button>}
            </div>}
      </aside>

      {selectedItem
        ? <InventoryDetail item={selectedItem} busy={props.busy} onExecute={execute} />
        : <article className="grid min-h-48 place-items-center rounded border border-border bg-bg-surface p-6 text-center">
            <div>
              <PackageOpen className="mx-auto h-7 w-7 text-text-muted" aria-hidden="true" />
              <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_ca0e50ec22ea8e02bcaf1ff5" /></p>
            </div>
          </article>}
    </div>}

    {view === 'equipment' && <div className="grid min-w-0 gap-4" data-testid="text-open-world-equipment-view">
      <div className="rounded border border-border bg-bg-surface p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_0bbdce5b95d0a87fb0ef638d" params={{p0: (<Swords className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></h2>
        <p className="mt-1 text-[10px] text-text-muted">
          <SfProjectMessage id="/source_2d435f6aa8aa87e5a410809b" /></p>
      </div>
      <div className="grid min-w-0 gap-4 xl:grid-cols-3">
        {inventory.equipmentSlots.map(slot => <article
          key={slot.semantic}
          className="min-w-0 rounded border border-border bg-bg-surface p-4"
          data-testid="text-open-world-equipment-slot"
        >
          <header className="flex items-center justify-between gap-2 border-b border-border/70 pb-3">
            <h3 className="text-sm font-semibold">{slot.label}</h3>
            <span className="rounded-full border border-border px-2 py-1 text-[9px] text-text-muted">
              {slot.current ? <SfProjectMessage2 id="/source_a68821c6195f910352ff4baa" /> : <SfProjectMessage2 id="/source_a244e21556ea3314314c0377" />}
            </span>
          </header>
          <section className="mt-3 rounded bg-bg-base/60 p-3" aria-label={sfProjectCopy3.text("/source_e95561e3d495e45816e50d53", {p0: (`${(slot.label)}`)})}>
            <small className="text-[9px] text-text-muted"><SfProjectMessage id="/source_96dab22a52cdd219503dcf3b" /></small>
            <strong className="mt-1 block break-words text-xs">{slot.current?.title ?? <SfProjectMessage2 id="/source_2e03e7c94fc7b46fa88bf76c" />}</strong>
            {slot.current && <div className="mt-3 grid gap-2">
              <EquipmentPreview title={sfProjectCopy2.text("/source_6f0118f369519b4bcb2e808f")} preview={slot.current.preview} />
              <InventoryActionButton
                kind="unequip"
                action={slot.current.unequipAction}
                busy={props.busy}
                onExecute={execute}
              />
            </div>}
          </section>
          <section className="mt-4" aria-label={sfProjectCopy3.text("/source_df4de8f01ea3423e8639ce18", {p0: (`${(slot.label)}`)})}>
            <h4 className="text-xs font-semibold"><SfProjectMessage id="/source_793b2b668ae628a1116227f3" /></h4>
            {slot.candidates.length
              ? <ul className="mt-2 grid gap-3">
                  {slot.candidates.map(candidate => <li
                    key={candidate.operationTargetKey}
                    className="min-w-0 rounded border border-border/70 bg-bg-base/60 p-3"
                  >
                    <span className="flex min-w-0 items-start justify-between gap-2">
                      <strong className="min-w-0 break-words text-xs">{candidate.title}</strong>
                      <small className="shrink-0 font-mono text-text-muted">×{candidate.quantity}</small>
                    </span>
                    <small className="mt-1 block text-[9px] text-text-muted"><SfProjectMessage id="/source_18b77482d93ff18d7efe0017" params={{p0: (candidate.removableQuantity)}} /></small>
                    <div className="mt-2 grid gap-2">
                      <EquipmentPreview title={sfProjectCopy2.text("/source_ee0588fd0374dc3394bd7b6e")} preview={candidate.preview} />
                      <InventoryActionButton
                        kind="equip"
                        action={candidate.equipAction}
                        busy={props.busy}
                        onExecute={execute}
                      />
                    </div>
                  </li>)}
                </ul>
              : <p className="mt-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_f857243e65d8f07bf63ac199" params={{p0: (slot.label)}} /></p>}
          </section>
        </article>)}
      </div>
    </div>}

    <footer className="flex flex-wrap items-center gap-2 rounded border border-border/70 bg-bg-surface px-3 py-2 text-[9px] text-text-muted"><SfProjectMessage id="/source_fdebb599b60a6be8a6114971" params={{p0: (<Coins className="h-3.5 w-3.5 text-accent" aria-hidden="true" />)}} /></footer>
  </section>
}
