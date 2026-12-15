import {getProjectCopy as getSfHelperCopy} from "../../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../../i18n"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../../i18n/project-copy-react"
import { useSyncExternalStore } from 'react'
import { Info } from 'lucide-react'
import { FILE_LIMIT_HINTS, importFormatNotice } from '../../../lib/doc-parser'
import type { ProjectCopyText } from '../../../i18n/project-copy-value'
import type { CsvGridV1 } from '../../../lib/import/csv-grid'
import type { DocxStructureV1 } from '../../../lib/import/docx-structure'
import type { ImportSession } from '../../../lib/types/import-session'

/** 032-L1-a：恢复钩子与介绍区都在授权写集内，用一个只读外部快照把
 * 固定提示送到真实界面；不要求修改 ImportDocPanel，也不新增平行入口。 */
let textLayerNoticeV1: string | ProjectCopyText | null = null
const textLayerListeners = new Set<() => void>()
export function publishTextLayerNoticeV1(notice: string | ProjectCopyText | null) {
  if (textLayerNoticeV1 === notice) return
  textLayerNoticeV1 = notice
  for (const listener of textLayerListeners) listener()
}
function subscribeTextLayerNoticeV1(listener: () => void) {
  textLayerListeners.add(listener)
  return () => { textLayerListeners.delete(listener) }
}
function readTextLayerNoticeV1() { return textLayerNoticeV1 }
export function useTextLayerNoticeV1() {
  const { lang } = useSfHelperLocale()
  const notice = useSyncExternalStore(subscribeTextLayerNoticeV1, readTextLayerNoticeV1, readTextLayerNoticeV1)
  return typeof notice === 'string' || !notice ? notice : notice.formatNative(lang)
}

/** 032-L1-c：仅 csv 上传成功时出现的只读对照侧车快照；不进 AI/adopt/persistence。
 * ImportDocIntro 通过 useCsvGridViewV1() 订阅，recovery/prep hook 通过 publishCsvGridViewV1() 发布。 */
let csvGridViewV1: CsvGridV1 | null = null
const csvGridListeners = new Set<() => void>()
export function publishCsvGridViewV1(grid: CsvGridV1 | null) {
  csvGridViewV1 = grid
  for (const fn of csvGridListeners) fn()
}
function subscribeCsvGridViewV1(fn: () => void) { csvGridListeners.add(fn); return () => { csvGridListeners.delete(fn) } }
export function useCsvGridViewV1() {
  const snap = useSyncExternalStore(subscribeCsvGridViewV1, () => csvGridViewV1, () => csvGridViewV1)
  return snap
}

export function ImportDocIntro({ chunkSize, automaticChunking = false, docxStructure }: { chunkSize: number; automaticChunking?: boolean; docxStructure?: DocxStructureV1 | null }) {
  const { lang } = useSfHelperLocale()
  const textLayerNotice = useTextLayerNoticeV1()
  const csvGrid = useCsvGridViewV1()
  return (
    <div>
      {textLayerNotice && <div role="status" className="mb-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">{textLayerNotice}</div>}
      {csvGrid && <CsvPreviewCardV1 grid={csvGrid} />}
      {docxStructure && <DocxPreviewCardV1 structure={docxStructure} />}
      <h2 className="text-xl font-bold text-text-primary mb-1"><SfProjectMessage id="/source_14f8ec3631feae63b780a6b0" /></h2>
      <p className="text-sm text-text-muted"><SfProjectMessage id="/source_8a5af423f396b179ba450197" params={{p0: (<span className="text-accent"><SfProjectMessage id="/source_c4df1ed8bf16f7b6182f61d2" /></span>), p1: (<strong><SfProjectMessage id="/source_bf962b2b913f6ce56d75b408" /></strong>), p2: (<strong><SfProjectMessage3 id="/source_8814b0af93fd02b3a31e9083" /></strong>)}} /></p>
      <div className="mt-2 bg-bg-surface border border-border rounded-lg p-3 text-xs text-text-secondary">
        <div className="flex items-center gap-1.5 mb-1.5 text-text-primary">
          <Info className="w-3.5 h-3.5 text-accent" />
          <span className="font-medium"><SfProjectMessage id="/source_0684f2071e21c845b0ccd44f" /></span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {FILE_LIMIT_HINTS.map(hint => (
            <div key={hint.ext} className="text-center px-2 py-1.5 bg-bg-base rounded">
              <div className="text-xs font-mono text-accent">.{hint.ext}</div>
              <div className="text-[10px] text-text-muted">{hint.ext === 'txt'
                ? <SfProjectMessage id="/source_f9124b40e8ccbeabb73c3cfb" />
                : hint.ext === 'xlsx' ? <SfProjectMessage id="/source_4cfd2a71932c922d7246fe07" /> : hint.label}</div>
              <div className="text-xs text-text-primary font-medium">{hint.mb === null ? <SfProjectMessage2 id="/source_d55e2bf9485ff7a3a9f4faed" /> : `≤ ${hint.mb} MB`}</div>
            </div>
          ))}
        </div>
        <div className="mt-2 text-[11px] text-text-muted leading-relaxed">
          {automaticChunking ? <SfProjectMessage id="/source_8a6de7eceb66486ac6c9acf1" />
            : <SfProjectMessage id="/source_bd57ffc5b1ea814ed29a1cdd" params={{ p0: chunkSize.toLocaleString(lang) }} />}<br />
          <SfProjectMessage id="/source_a271dedcc48fe4e8b1053779" /><br />
          <SfProjectMessage id="/source_f3332fc96ed191604659e7e8" /><br />
          <SfProjectMessage id="/source_4a4da9eff36cf1cb10531e78" /><br />
          <strong><SfProjectMessage id="/source_452f73e2e6b4e7f5c71c5e96" /></strong> <SfProjectMessage id="/source_8a1abaa41be828b7516a497a" />
        </div>
      </div>
    </div>
  )
}

export function DocxPreviewCardV1({ structure }: { structure: DocxStructureV1 }) {
  const { lang } = useSfHelperLocale()
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const tables = structure.blocks.filter(block => block.kind === 'table')
  return <details className="mb-3 rounded-lg border border-border bg-bg-surface p-3 text-xs" aria-label={sfProjectCopy.text("/source_3d8ab3dd5a815df6c8dba95c")}>
    <summary className="cursor-pointer font-medium"><SfProjectMessage id="/source_53fede969019efea9d3453dd" params={{p0: (structure.blocks.length), p1: (tables.length)}} /></summary>
    {structure.notices.map((notice, index) => {
      const message = importFormatNotice(notice)
      return <p className="my-2 text-text-muted" key={index}>{typeof message === 'string' ? message : message.formatNative(lang)}</p>
    })}
    <p className="my-2 text-text-muted"><SfProjectMessage id="/source_0a75fbd94956a93e90beccb9" /></p>
    <div className="max-h-96 space-y-2 overflow-auto">
      {structure.blocks.slice(0, 20).map(block => <div key={block.index} className="rounded border border-border p-2">
        <p className="mb-1 text-text-muted"><SfProjectMessage id="/source_817c08ca382b19f4971f5047" params={{p0: (block.index + 1), p1: (block.kind === 'table' ? getSfHelperCopy().text("/source_5190cc0e9d2d7d21f978b17c",{p0:(`${(block.rows.length)}`)}) : block.kind === 'heading' ? getSfHelperCopy().text("/source_0c6599b3df4e35b6700b0292",{p0:(`${(block.level)}`)}) : getSfHelperCopy().text("/source_d72a61c556dfa955ca29edb6"))}} /></p>
        {block.kind === 'table' ? <table className="border-collapse" aria-label={sfProjectCopy2.text("/source_7c8ade5f3cec0290c50bdbe9", {p0: (`${(block.index + 1)}`)})}><tbody>{block.rows.slice(0, 8).map((row, ri) => <tr key={ri}>{row.slice(0, 12).map((cell, ci) => <td
          key={ci} colSpan={cell.colSpan} rowSpan={cell.rowSpan} className="max-w-xs whitespace-pre-wrap border border-border p-2 align-top">{cell.text}</td>)}</tr>)}</tbody></table>
          : <p className="whitespace-pre-wrap">{block.text || <SfProjectMessage2 id="/source_3f841f797293e40a1457b8ee" />}</p>}
      </div>)}
    </div>
  </details>
}

export function ImportReusableSessionBanner({
  session,
  applying,
  originalTextAvailable,
  onApplyProject,
  onApplyReference,
  onReviewCodex,
  onShowReport,
  onRestoreOriginal,
  onIgnore,
}: {
  session: ImportSession
  applying: boolean
  originalTextAvailable: boolean
  onApplyProject: () => void
  onApplyReference: (depth: 'quick' | 'deep') => void
  onReviewCodex?: () => void
  onShowReport: () => void
  onRestoreOriginal?: () => void
  onIgnore: () => void
}) {
  const { lang } = useSfHelperLocale()
  const confirmed = session.chunks.every(chunk => chunk.durableParse?.confirmation)
  return (
    <div className="rounded-lg border border-purple-400/40 bg-purple-400/5 p-3 text-xs">
      <div className="flex items-center gap-1.5 font-medium text-purple-300 mb-1"><SfProjectMessage id="/source_737e641e7ed1e88190b43384" params={{p0: (session.filename), p1: (session.totalChars.toLocaleString(lang)), p2: (session.totalChunks)}} /></div>
      <div className="text-text-muted mb-2 leading-relaxed">
        {confirmed ? <SfProjectMessage2 id="/source_7e9a36a8ac50388c30a7cb22" /> : <SfProjectMessage2 id="/source_5c5812e0a0e8db3140cdb782" />}
        {!originalTextAvailable && confirmed && <SfProjectMessage2 id="/source_d62b01bbb5e89edeaf816af8" />}
      </div>
      <div className="flex flex-wrap gap-2">
        <button disabled={applying} onClick={onShowReport}
          className="px-3 py-1.5 rounded border border-purple-400/60 text-purple-200 hover:bg-purple-400/10 disabled:opacity-50">
          <SfProjectMessage id="/source_b7aa7735b5362a275ae914b2" /></button>
        {onRestoreOriginal && <button onClick={onRestoreOriginal} disabled={applying}
          className="px-3 py-1.5 rounded border border-purple-400/60 text-purple-200 hover:bg-purple-400/10">
          <SfProjectMessage id="/source_ae5f5b9e5357eb00890da72c" /></button>}
        {confirmed && session.importTarget === 'reference' && <button disabled={applying} onClick={onApplyProject}
          className="px-3 py-1.5 rounded bg-accent text-white hover:bg-accent/90 disabled:opacity-50 font-medium">
          <SfProjectMessage id="/source_38c98beb0173d4ce4dfc7385" /></button>}
        {confirmed && session.importTarget === 'project' && <button disabled={applying} onClick={() => onApplyReference('quick')}
          className="px-3 py-1.5 rounded bg-purple-500/80 text-white hover:bg-purple-500 disabled:opacity-50">
          <SfProjectMessage id="/source_ccf9b7dfa190c37ca998ccab" /></button>}
        {confirmed && session.importTarget === 'project' && originalTextAvailable && <button disabled={applying} onClick={() => onApplyReference('deep')}
          className="px-3 py-1.5 rounded border border-purple-400/60 text-purple-200 hover:bg-purple-400/10 disabled:opacity-50">
          <SfProjectMessage id="/source_d186761a432e4afd19751a4a" /></button>}
        {confirmed && onReviewCodex && (session.merged?.codexCandidates?.length || 0) > 0 && !session.codexAdoption && (
          <button disabled={applying} onClick={onReviewCodex}
            className="px-3 py-1.5 rounded border border-accent/60 text-accent hover:bg-accent/10 disabled:opacity-50"><SfProjectMessage id="/source_d51cf7b232f9cfa6c55c9849" params={{p0: (session.merged?.codexCandidates?.length)}} /></button>
        )}
        <button disabled={applying} onClick={onIgnore}
          className="px-3 py-1.5 rounded text-text-muted hover:bg-bg-hover">
          <SfProjectMessage3 id="/source_22f1a38e15e47e72fde328ec" /></button>
      </div>
    </div>
  )
}

/** 032-L1-c：CSV 行列只读对照卡片（仅展示，不写入任何持久化或 AI 链）。最多前 10 行 + 列数/ragged 提示。 */
export function CsvPreviewCardV1({ grid }: { grid: CsvGridV1 }) {
  const previewRows = grid.rows.slice(0, 10)
  return (
    <div role="status" className="mb-2 rounded-lg border border-border bg-bg-surface p-3 text-xs">
      <div className="flex items-center gap-2 mb-1.5 text-text-primary font-medium">
        <span><SfProjectMessage id="/source_3071fbffef334cf2838d0d9a" /></span>
        <span className="text-text-muted"><SfProjectMessage id="/source_d10882f548e2a38302f7f648" params={{p0: (grid.columnCount), p1: (grid.rows.length)}} /></span>
        {grid.hasHeaderRow && <span className="px-1.5 py-0.5 rounded bg-accent/10 text-accent text-[10px]"><SfProjectMessage id="/source_8a8028f5ccad04a7ab819eba" /></span>}
      </div>
      {grid.raggedRows.length > 0 && (
        <p className="mb-1 text-warning"><SfProjectMessage id="/source_f9c1f582401710d89fb2ed75" params={{p0: (grid.raggedRows.join(', '))}} /></p>
      )}
      {grid.quoteErrors && <p className="mb-1 text-warning"><SfProjectMessage id="/source_cab73ed46329b53445484f61" /></p>}
      <table className="w-full border-collapse">
        <thead>
          <tr>{previewRows[0]?.map((cell, ci) => (
            <th key={ci} className="border border-border px-2 py-1 text-left text-[11px] text-text-muted bg-bg-base font-mono">{cell || '—'}</th>
          ))}</tr>
        </thead>
        <tbody>
          {(grid.hasHeaderRow ? previewRows.slice(1) : previewRows).map((row, ri) => (
            <tr key={ri}>{row.map((cell, ci) => (
              <td key={ci} className="border border-border px-2 py-1 text-text-secondary font-mono whitespace-pre-wrap max-w-[220px] align-top">{cell || ''}</td>
            ))}</tr>
          ))}
        </tbody>
      </table>
      {grid.rows.length > 10 && <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_867b259216a658359609353a" /></p>}
    </div>
  )
}
