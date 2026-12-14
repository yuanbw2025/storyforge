import { useTranslation } from '../../i18n'
import {getProjectCopy as getSfMappedCopy} from "../../i18n/project-copy-browser"
import { getProjectCopy as getSfDialogCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
/**
 * AI 消耗统计页 — 设置区
 *
 * 展示每次 AI 调用：时间 / 消耗类型(标签) / 输入 / 输出 / 花费(美元上·人民币下)。
 * 顶部汇总：总输入/输出/总花费；可调美元→人民币汇率；可清空。
 */
import { useEffect, useMemo, useState } from 'react'
import { Trash2, RefreshCw, Coins } from 'lucide-react'
import { useAIUsageStore } from '../../stores/ai-usage'
import { categoryMeta, getUsdCnyRate, setUsdCnyRate } from '../../lib/ai/usage-log'
import type { Project } from '../../lib/types'
import { useDialog } from '../shared/Dialog'

interface Props {
  project?: Project
}

function priceFormatters(lang: string, currency: 'USD' | 'CNY', precision: number) {
  const make = (places: number) => new Intl.NumberFormat(lang, {
    style: 'currency', currency, minimumFractionDigits: places, maximumFractionDigits: places,
  })
  const small = make(precision + 2), normal = make(precision)
  return (value: number) => (value < 0.01 ? small : normal).format(value)
}

const TASK_KIND_LABELS = {
  get creation() { return getSfMappedCopy().text("/source_685ad5410207eef1de3bd188") },
  get extraction() { return getSfMappedCopy().text("/source_7f4ee6d02a5e3badedd2961e") },
  get analysis() { return getSfMappedCopy().text("/source_2af437d328db325831990e42") },
  get review() { return getSfMappedCopy().text("/source_747dd85101cbcd7423b1ea4c") },
  get 'agent-orchestrator'() { return getSfMappedCopy().text("/source_0dbe21a0ac82ac138d3f93ff") },
  get 'agent-world-origin'() { return getSfMappedCopy().text("/source_c1eb3933240de7cfea6d21d8") },
  get 'agent-character'() { return getSfMappedCopy().text("/source_c32cf650ce531f712e90305f") },
  get 'agent-inspiration'() { return getSfMappedCopy().text("/source_aab89d3e28be296582d23abe") },
  get 'agent-outline'() { return getSfMappedCopy().text("/source_6398e8684dcc31ba30842902") },
  get 'agent-prose'() { return getSfMappedCopy().text("/source_815f4ce2fbe382aabd40046f") },
} as const

export default function UsageStatsPage({ project }: Props) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()
  const { fmtTime, fmtUsd, fmtCny } = useMemo(() => ({
    fmtTime: new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'medium' }).format,
    fmtUsd: priceFormatters(lang, 'USD', 4),
    fmtCny: priceFormatters(lang, 'CNY', 2),
  }), [lang])

  const dialog = useDialog()
  const { entries, loading, loadAll, clearAll } = useAIUsageStore()
  const [rate, setRate] = useState(getUsdCnyRate())
  const [scopeProject, setScopeProject] = useState(true)  // 仅当前项目 / 全部

  useEffect(() => {
    loadAll(scopeProject ? (project?.id ?? null) : null)
  }, [loadAll, scopeProject, project?.id])

  const totals = useMemo(() => {
    return entries.reduce(
      (acc, e) => {
        acc.input += e.inputTokens
        acc.output += e.outputTokens
        acc.usd += e.costUsd ?? 0
        acc.count += 1
        return acc
      },
      { input: 0, output: 0, usd: 0, count: 0 },
    )
  }, [entries])

  const handleRateChange = (v: string) => {
    const n = Number(v)
    if (n > 0) { setRate(n); setUsdCnyRate(n) }
  }

  const handleClear = async () => {
    const ok = await dialog.confirm({
      title: renderSfFeedback(new SfFeedbackText("/source_a88f21eb57ae4aa91a6d3e70",'清空消耗记录？')),
      message: renderSfFeedback(new SfFeedbackText("/source_438b9267f6b2b69c00650bf1",'此操作不可撤销。')),
      confirmText: () => getSfDialogCopy().text('/source_90ab1d50464dd61089765332'),
      tone: 'danger',
    })
    if (ok) clearAll(scopeProject ? (project?.id ?? null) : null)
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-4">
      <div className="flex items-center gap-2">
        <Coins className="w-5 h-5 text-accent" />
        <h2 className="text-xl font-bold text-text-primary"><SfProjectMessage id="/source_6f77eac49cf0fae180003e8a" /></h2>
        <span className="text-xs text-text-muted"><SfProjectMessage id="/source_457cd68a0ff323375c837497" params={{p0: (totals.count)}} /></span>
        <div className="ml-auto flex items-center gap-3">
          <label className="text-xs text-text-muted flex items-center gap-1"><SfProjectMessage id="/source_4ac0749da88128f553c4f468" params={{p0: (<input
              type="number" value={rate} step="0.1" min="0.1"
              onChange={e => handleRateChange(e.target.value)}
              className="w-16 px-1.5 py-1 rounded bg-bg-elevated border border-border text-text-primary text-xs"
            />)}} /></label>
          <label className="text-xs text-text-muted flex items-center gap-1"><SfProjectMessage id="/source_e6f4382d1492477c218732fd" params={{p0: (<input type="checkbox" checked={scopeProject} onChange={e => setScopeProject(e.target.checked)} />)}} /></label>
          <button
            onClick={() => loadAll(scopeProject ? (project?.id ?? null) : null)}
            className="text-xs text-text-muted hover:text-text-primary inline-flex items-center gap-1"
          ><SfProjectMessage id="/source_f86a84f7148d66eeae37ab23" params={{p0: (<RefreshCw className="w-3.5 h-3.5" />)}} /></button>
          <button
            onClick={() => { void handleClear() }}
            className="text-xs text-red-400 hover:text-red-300 inline-flex items-center gap-1"
          ><SfProjectMessage id="/source_209f7587cbc285a9e6a8176c" params={{p0: (<Trash2 className="w-3.5 h-3.5" />)}} /></button>
        </div>
      </div>

      {/* 汇总卡 */}
      <div className="grid grid-cols-3 gap-3">
        <SummaryCard label={sfProjectCopy.text("/source_c3992998333bf1d4f08d8d99")} value={totals.input.toLocaleString(lang)} />
        <SummaryCard label={sfProjectCopy.text("/source_06ee83411648ec8a9241155b")} value={totals.output.toLocaleString(lang)} />
        <SummaryCard
          label={sfProjectCopy.text("/source_d4c4d072cc3cb71a2ec1ca7e")}
          value={fmtUsd(totals.usd)}
          sub={fmtCny(totals.usd * rate)}
        />
      </div>

      {/* 明细表 */}
      <div className="rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-bg-elevated text-text-muted text-xs">
              <th className="text-left font-medium px-3 py-2"><SfProjectMessage3 id="/source_7f5c7c7d5b069c562e15a488" /></th>
              <th className="text-left font-medium px-3 py-2"><SfProjectMessage id="/source_2922bec66e0360c5cef4eff5" /></th>
              <th className="text-left font-medium px-3 py-2"><SfProjectMessage id="/source_c98e118e0a43f078bac8043a" /></th>
              <th className="text-right font-medium px-3 py-2"><SfProjectMessage3 id="/source_1d9f20ddb4e695c72a89f2a2" /></th>
              <th className="text-right font-medium px-3 py-2"><SfProjectMessage3 id="/source_e79226671ec9f7682fb2cd48" /></th>
              <th className="text-right font-medium px-3 py-2"><SfProjectMessage id="/source_311fd2d94ce8c2eb2eca621f" /></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={6} className="text-center text-text-muted py-6"><SfProjectMessage3 id="/source_0220f09db77a1f08d04700c7" /></td></tr>
            )}
            {!loading && entries.length === 0 && (
              <tr><td colSpan={6} className="text-center text-text-muted py-8"><SfProjectMessage id="/source_791bd1af7d6fae1eea451be2" /></td></tr>
            )}
            {entries.map(e => {
              const meta = categoryMeta(e.category, sfProjectCopy)
              return (
                <tr key={e.id} className="border-t border-border/50 hover:bg-bg-hover/50">
                  <td className="px-3 py-2 text-text-secondary whitespace-nowrap">{fmtTime(e.timestamp)}</td>
                  <td className="px-3 py-2">
                    <span
                      className="inline-block px-2 py-0.5 rounded text-xs font-medium"
                      style={{ backgroundColor: meta.color + '22', color: meta.color }}
                    >
                      {meta.label}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-text-muted text-xs whitespace-nowrap max-w-[180px]" title={`${e.provider ?? ''} ${e.model}`}>
                    <div className="truncate">{e.model}</div>
                    {(e.provider || e.taskKind) && (
                      <div className="truncate text-[10px] text-text-muted/70">
                        {[e.provider, e.taskKind ? TASK_KIND_LABELS[e.taskKind] : null].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right text-text-secondary tabular-nums">{e.inputTokens.toLocaleString(lang)}</td>
                  <td className="px-3 py-2 text-right text-text-secondary tabular-nums">{e.outputTokens.toLocaleString(lang)}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                    <div className="text-text-primary">{e.costUsd == null ? <SfProjectMessage2 id="/source_01d620005fc985c5b5628f1b" /> : fmtUsd(e.costUsd)}</div>
                    <div className="text-text-muted text-xs">{e.costUsd == null ? <SfProjectMessage2 id="/source_5c1b18350ab7291dc6cc017d" /> : fmtCny(e.costUsd * rate)}</div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-text-muted leading-relaxed">
        <SfProjectMessage id="/source_3da61308d66f44538dccec8f" /></p>
    </div>
  )
}

function SummaryCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-border bg-bg-surface p-4">
      <div className="text-xs text-text-muted mb-1">{label}</div>
      <div className="text-lg font-semibold text-text-primary tabular-nums">{value}</div>
      {sub && <div className="text-sm text-text-muted tabular-nums">{sub}</div>}
    </div>
  )
}
