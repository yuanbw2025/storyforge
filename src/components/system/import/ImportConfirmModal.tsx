import { useTranslation } from '../../../i18n'
import { getProjectCopy as getSfNativeCaptionCopy } from "../../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../../i18n/project-copy-react"
import { useMemo, useState } from 'react'
import { X, Wand2, AlertTriangle, Info, Gauge, Timer, Coins, BookOpen, ChevronDown, ChevronRight, Microscope } from 'lucide-react'
import type { ChunkPlan } from '../../../lib/import/chunker'
import type { VolumeDetectResult } from '../../../lib/import/volume-detector'
import type { WorldGroup, ReferenceAnalysisDepth } from '../../../lib/types'
import type { SameNameConflictItemV1, ReferenceDuplicateItemV1 } from '../../../lib/import/dedup'

interface Props {
  filename: string
  totalChars: number
  chunks: ChunkPlan[]
  chunkSize: number
  automaticChunking?: boolean
  onAutomaticChunkingChange?: (automatic: boolean) => void
  /** 本地检测到的分卷结构 */
  volumeDetect?: VolumeDetectResult | null
  /** 单块估算用时（秒），给总时预估用 */
  estSecondsPerChunk?: number
  worldGroups?: WorldGroup[]
  targetWorldGroupId?: number | null
  onTargetWorldGroupChange?: (id: number | null) => void
  onChunkSizeChange: (size: number) => void
  onConfirm: (target: 'project' | 'reference', targetWorldGroupId?: number | null, depth?: ReferenceAnalysisDepth) => void
  onCancel: () => void
  /** 032-L1-d：待导入条目与目标世界已有条目的同名清单（纯展示；空数组/缺省时不渲染区块） */
  sameNameConflicts?: SameNameConflictItemV1[]
  /** 032-L1-d-REFERENCE-DUP：参考路径重复/同名清单；仅在"导入项目参考"区块内展示。 */
  referenceDuplicates?: ReferenceDuplicateItemV1[]
}

/**
 * 解析前确认弹窗 —— Phase 18「事前请示」。
 *
 * 把 AI 要处理多少块、预计花多久、大概吃多少 tokens、会不会有风险
 * 一股脑摆给用户看，避免"点下按钮后啥都看不见"的黑盒感。
 */
export default function ImportConfirmModal({
  filename, totalChars, chunks, chunkSize,
  automaticChunking = false, onAutomaticChunkingChange,
  volumeDetect,
  estSecondsPerChunk = 35,
  worldGroups = [],
  targetWorldGroupId = null,
  onTargetWorldGroupChange,
  onChunkSizeChange, onConfirm, onCancel,
  sameNameConflicts,
  referenceDuplicates,
}: Props) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const [showStructure, setShowStructure] = useState(false)
  const [refDepth, setRefDepth] = useState<ReferenceAnalysisDepth>('quick')
  const [showExample, setShowExample] = useState(false)
  const stats = useMemo(() => {
    const totalChunks = chunks.length
    const totalSeconds = totalChunks * estSecondsPerChunk
    // 中文 token 粗估：1 字 ≈ 1 token；输入 ≈ chunkSize，输出 ≈ 3k tokens/块
    const estInputTokens = totalChars + totalChunks * 800 // prompt overhead
    const estOutputTokens = totalChunks * 3000
    // 简单成本估算（以 Gemini 2.5 Flash ¥0.001/1K in, ¥0.002/1K out 的量级参考）
    const estRmbLow = (estInputTokens * 0.001 + estOutputTokens * 0.002) / 1000
    const estRmbHigh = estRmbLow * 4 // 给高价模型留 4x 余量
    return {
      totalChunks,
      totalSeconds,
      estInputTokens,
      estOutputTokens,
      estRmbLow,
      estRmbHigh,
    }
  }, [chunks, totalChars, estSecondsPerChunk])

  // 深层分析额外成本估算（浅层随解析免费,深层逐块深析:15k/块,每维 ~400 字 → ~5k 输出/块）
  const deepCost = useMemo(() => {
    const nChunks = Math.max(1, Math.ceil(totalChars / 15000))
    const inTok = nChunks * (15000 + 800)
    const outTok = nChunks * 5000
    const low = (inTok * 0.001 + outTok * 0.002) / 1000
    return { nChunks, low, high: low * 4, seconds: nChunks * estSecondsPerChunk }
  }, [totalChars, estSecondsPerChunk])
  const fmtRmb = (low: number, high: number) => `¥${low.toFixed(2)} ~ ¥${high.toFixed(2)}`

  const fmtDuration = (sec: number) => {
    if (sec < 60) return getSfNativeCaptionCopy().text("/source_79c6b1e055283eb00d3afeb1", {p0: (`${(sec)}`)})
    if (sec < 3600) return getSfNativeCaptionCopy().text("/source_f7d4c2cd62dcf9cc139b375f", {p0: (`${(Math.round(sec / 60))}`)})
    const h = Math.floor(sec / 3600)
    const m = Math.round((sec % 3600) / 60)
    return getSfNativeCaptionCopy().text("/source_8a79ae27c4cf01cf038affd5", {p0: (`${(h)}`), p1: (`${(m)}`)})
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-bg-surface border border-border rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Wand2 className="w-5 h-5 text-accent" />
            <h3 className="text-base font-semibold text-text-primary">
              <SfProjectMessage id="/source_6ca49e04d6b1e05633764c82" /></h3>
          </div>
          <button onClick={onCancel} className="p-1 hover:bg-bg-hover rounded">
            <X className="w-4 h-4 text-text-muted" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* 文件概览 */}
          <div className="bg-bg-base border border-border rounded-lg p-3">
            <div className="text-xs text-text-muted mb-1"><SfProjectMessage id="/source_39932f24fe11a6baf55145a8" /></div>
            <div className="text-sm text-text-primary font-medium break-all">{filename}</div>
            <div className="text-xs text-text-muted mt-1"><SfProjectMessage id="/source_86d4c0af94242d6ba0f8c63f" params={{p0: (totalChars.toLocaleString(lang)), p1: (automaticChunking ? getSfHelperCopy().text("/source_2b7b6a1651715f6cdba55b97") : getSfHelperCopy().text("/source_3d58056804ae51f03a7bb611",{p0:(`${(stats.totalChunks)}`)}))}} /></div>
          </div>

          <p className="text-sm text-text-secondary">
            <SfProjectMessage id="/source_1707ebd93d82534b4191d902" /></p>

          {/* 分卷结构检测 */}
          {volumeDetect && (volumeDetect.hasVolumes || volumeDetect.totalChapters > 0) && (
            <div className="bg-bg-base border border-border rounded-lg p-3">
              <button
                onClick={() => setShowStructure(v => !v)}
                className="flex items-center gap-2 w-full text-left"
              >
                <BookOpen className="w-3.5 h-3.5 text-accent" />
                <span className="text-xs font-medium text-text-primary flex-1"><SfProjectMessage id="/source_29a0d9135ce5e929ae1f9fe5" params={{p0: (volumeDetect.hasVolumes
                    ? getSfHelperCopy().text("/source_311dddb0f5bd98a49eedd3de",{p0:(`${(volumeDetect.totalVolumes)}`),p1:(`${(volumeDetect.totalChapters)}`)})
                    : getSfHelperCopy().text("/source_42b8092de7c088512fbceb2c",{p0:(`${(volumeDetect.totalChapters)}`)}))}} /></span>
                {showStructure
                  ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" />
                  : <ChevronRight className="w-3.5 h-3.5 text-text-muted" />}
              </button>
              {showStructure && (
                <div className="mt-2 max-h-[200px] overflow-y-auto text-xs space-y-1">
                  {volumeDetect.orphanChapters.length > 0 && (
                    <div className="space-y-0.5 mb-2">
                      {volumeDetect.orphanChapters.map((ch, i) => (
                        <div key={i} className="pl-4 text-text-muted truncate">📄 {ch.title}</div>
                      ))}
                    </div>
                  )}
                  {volumeDetect.volumes.map((vol, vi) => (
                    <div key={vi}>
                      <div className="font-medium text-accent truncate">📚 {vol.title}</div>
                      {vol.chapters.map((ch, ci) => (
                        <div key={ci} className="pl-6 text-text-muted truncate">📄 {ch.title}</div>
                      ))}
                    </div>
                  ))}
                  {volumeDetect.hasVolumes && (
                    <div className="pt-1 text-text-muted italic">
                      <SfProjectMessage id="/source_ca4254eb1287f1ef3130cb94" /></div>
                  )}
                </div>
              )}
            </div>
          )}

          {onAutomaticChunkingChange && <label className="flex items-start gap-2 text-xs text-text-secondary">
            <input type="checkbox" checked={automaticChunking} onChange={event => onAutomaticChunkingChange(event.target.checked)} className="mt-0.5 accent-[var(--color-accent)]" />
            <span><SfProjectMessage id="/source_b3eca4acd7d0652053805bbe" params={{p0: (<strong className="text-text-primary"><SfProjectMessage id="/source_f18bfd510011f57d592db97c" /></strong>), p1: (<br />)}} /></span>
          </label>}
          {!automaticChunking && <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs text-text-secondary flex items-center gap-1"><SfProjectMessage id="/source_2e921e456b7a5b0afeb17da9" params={{p0: (<Gauge className="w-3 h-3" />)}} /></label>
              <span className="text-xs text-accent font-mono"><SfProjectMessage id="/source_ab227538d16d1f576d714644" params={{p0: (chunkSize.toLocaleString(lang))}} /></span>
            </div>
            <input
              type="range"
              min={20000}
              max={80000}
              step={5000}
              value={chunkSize}
              onChange={e => onChunkSizeChange(Number(e.target.value))}
              className="w-full accent-[var(--color-accent)]"
            />
            <div className="flex justify-between text-[10px] text-text-muted mt-1">
              <span><SfProjectMessage id="/source_b96f9cc81f6dacc0fa0a2da6" /></span>
              <span><SfProjectMessage id="/source_a8b2059030a57054986c843b" /></span>
              <span><SfProjectMessage id="/source_11460236f0206d6d723acd05" /></span>
            </div>
          </div>}

          {/* 预估卡片 */}
          {!automaticChunking && <div className="grid grid-cols-3 gap-2">
            <EstCard
              icon={Timer} label={sfProjectCopy.text("/source_1f3880de0423d50f977393c3")}
              value={fmtDuration(stats.totalSeconds)}
              hint={sfProjectCopy.text("/source_8dbd6675d9dd6c58da18d8b1", { p0: `${(estSecondsPerChunk)}` })}
            />
            <EstCard
              icon={Gauge} label={sfProjectCopy.text("/source_11de4cd93e67497125e0d8d1")}
              value={sfProjectCopy.text('/source_7be83ffa64de2260a705e4d7', { p0: Math.round((stats.estInputTokens + stats.estOutputTokens) / 1000) })}
              hint={sfProjectCopy.text("/source_ad4ba0138847e9fad0c0b9c3", { p0: `${(Math.round(stats.estInputTokens / 1000))}`, p1: `${(Math.round(stats.estOutputTokens / 1000))}` })}
            />
            <EstCard
              icon={Coins} label={sfProjectCopy.text("/source_807b533180b00ea8425cd965")}
              value={`¥${stats.estRmbLow.toFixed(2)} ~ ${stats.estRmbHigh.toFixed(2)}`}
              hint={sfProjectCopy.text("/source_4bf711060c5f1cd751791274")}
            />
          </div>}

          {/* 行为说明 */}
          <div className="bg-accent/5 border border-accent/30 rounded-lg p-3 space-y-1.5 text-xs text-text-secondary leading-relaxed">
            <div className="flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-accent mt-0.5 flex-shrink-0" />
              <span><SfProjectMessage id="/source_15b406dd5e1263805f27f2a5" params={{p0: (<strong className="text-text-primary"><SfProjectMessage id="/source_7a427deba7e4452305c854ee" /></strong>)}} /></span>
            </div>
            <div className="flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-accent mt-0.5 flex-shrink-0" />
              <span><SfProjectMessage id="/source_3b617787f8692cda4f7a88fe" params={{p0: (<strong className="text-text-primary"><SfProjectMessage id="/source_77a2188ad771a04a858ece62" /></strong>)}} /></span>
            </div>
            <div className="flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-accent mt-0.5 flex-shrink-0" />
              <span><SfProjectMessage id="/source_c4257c89bee78904cd55f945" params={{p0: (<strong className="text-text-primary"><SfProjectMessage id="/source_06b135438a1344d543f23887" /></strong>)}} /></span>
            </div>
            <div className="flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-accent mt-0.5 flex-shrink-0" />
              <span><SfProjectMessage id="/source_706f47886df6d25dc0cdc6ea" params={{p0: (<strong className="text-text-primary"><SfProjectMessage id="/source_41e0ebd67d19935de56a6d37" /></strong>)}} /></span>
            </div>
            <div className="flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-accent mt-0.5 flex-shrink-0" />
              <span><SfProjectMessage id="/source_428ac18ba1bc5061501cd113" params={{p0: (<strong className="text-text-primary"><SfProjectMessage id="/source_e78b37e099d9c87e489783f5" /></strong>)}} /></span>
            </div>
          </div>

          {/* 032-L1-d：同名冲突只读提示（仅当检测到同名条目时出现） */}
          {sameNameConflicts && sameNameConflicts.length > 0 && (
            <div className="bg-warning/10 border border-warning/30 rounded-lg p-3 text-xs leading-relaxed" role="status">
              <div className="flex items-start gap-1.5 mb-1.5 text-warning">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                <span className="font-medium"><SfProjectMessage id="/source_3182c99bb379ff6a2e64322d" params={{p0: (sameNameConflicts.length)}} /></span>
              </div>
              <ul className="space-y-1 mb-2 max-h-[160px] overflow-y-auto">
                {sameNameConflicts.map((conflict, index) => (
                  <li key={`${conflict.kind}-${conflict.incomingName}-${index}`} className="text-text-secondary">
                    <span className="text-text-primary font-medium"><SfProjectMessage id="/source_8a111c3b715d5db6e737eb72" params={{p0: (conflict.kind === 'character' ? getSfHelperCopy().text("/source_1be1b87e201a88ce09544aef") : getSfHelperCopy().text("/source_dbd2d7ec9164bc7885374631")), p1: (conflict.incomingName)}} /></span>
                    <span className="text-text-muted"><SfProjectMessage id="/source_5b3b778db23af08ea4d0e13a" params={{p0: (conflict.kind === 'character' ? getSfHelperCopy().text("/source_1be1b87e201a88ce09544aef") : getSfHelperCopy().text("/source_dbd2d7ec9164bc7885374631")), p1: (conflict.existingName), p2: (conflict.similarity != null && conflict.similarity !== 1 && getSfHelperCopy().text("/source_029fa9b64b271155db38106e",{p0:(`${(Math.round(conflict.similarity * 100))}`)}))}} /></span>
                  </li>
                ))}
              </ul>
              <p className="text-text-muted">
                <SfProjectMessage id="/source_16ad19c56f85b04ba38244d3" /></p>
            </div>
          )}

          {/* 风险提示 */}
          <div className="bg-warning/10 border border-warning/30 rounded-lg p-3 text-xs text-warning leading-relaxed flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
            <span><SfProjectMessage id="/source_7c1ad774b32bf9a3dd87ef9e" params={{p0: (<strong><SfProjectMessage id="/source_4ffef8f3113a3a11ef5d0e07" /></strong>)}} /></span>
          </div>
        </div>

        {/* 导入目标说明 */}
        <div className="px-5 py-3 border-t border-border bg-bg-elevated/50">
          <div className="text-xs text-text-muted mb-2"><SfProjectMessage id="/source_7ea7bd8cbcb13d4051985e64" /></div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-bg-base border border-accent/30 rounded-lg p-2.5">
              <div className="font-medium text-accent mb-0.5"><SfProjectMessage id="/source_162058c3175ad8e3ad542461" /></div>
              <div className="text-text-muted leading-relaxed"><SfProjectMessage id="/source_5f6ae00a19d106bb4c489089" /></div>
              {worldGroups.length > 0 && (
                <label className="block mt-2">
                  <span className="block text-[10px] text-text-muted mb-1"><SfProjectMessage3 id="/source_31baa8e633592f9e93dfa432" /></span>
                  <select
                    value={targetWorldGroupId ?? ''}
                    onChange={e => onTargetWorldGroupChange?.(e.target.value ? Number(e.target.value) : null)}
                    className="w-full rounded border border-border bg-bg-surface px-2 py-1 text-xs text-text-primary focus:outline-none focus:border-accent"
                  >
                    {worldGroups.map(group => (
                      <option key={group.id} value={group.id}>
                        {group.icon ? `${group.icon} ` : ''}{group.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="bg-bg-base border border-purple-400/30 rounded-lg p-2.5" data-target="reference">
              <div className="font-medium text-purple-400 mb-0.5"><SfProjectMessage id="/source_d3096cce17223244383430dd" /></div>
              {/* 032-L1-d-REFERENCE-DUP：仅参考路径的重复/同名提示（只读，不改变按钮语义） */}
              {referenceDuplicates && referenceDuplicates.length > 0 && (
                <div role="status" className="mb-2 rounded border border-warning/30 bg-warning/10 p-2 text-[11px] leading-relaxed">
                  <span className="text-warning font-medium"><SfProjectMessage id="/source_8454bed36dd9dbffb32c0926" params={{p0: (referenceDuplicates.length)}} /></span>
                  <ul className="mt-1 space-y-0.5 text-text-secondary">
                    {referenceDuplicates.map((duplicate, index) => (
                      <li key={`${duplicate.reason}-${duplicate.incomingTitle}-${index}`}>
                        {duplicate.reason === 'same-file'
                          ? <><SfProjectMessage id="/source_ddcac845b6f62d49b8cf75ac" params={{p0: (duplicate.incomingTitle), p1: (duplicate.existingTitle !== duplicate.incomingTitle ? `（${duplicate.existingTitle}）` : '')}} /></>
                          : <><SfProjectMessage id="/source_6eafad966069ad1f81ba4bf1" params={{p0: (duplicate.incomingTitle), p1: (duplicate.existingTitle !== duplicate.incomingTitle ? `（${duplicate.existingTitle}）` : '')}} /></>}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_8f590234780eb52c382a67b5" /></p>
                </div>
              )}
              <div className="text-text-muted leading-relaxed mb-2"><SfProjectMessage id="/source_6b89231350e73aff57ea5536" params={{p0: (<span className="text-text-secondary"><SfProjectMessage id="/source_e7bd3a612cd90da82a91eee7" /></span>)}} /></div>
              {/* 浅 / 深 档位 */}
              <div className="space-y-1.5">
                {([
                  { key: 'quick' as const, name: getSfNativeCaptionCopy().text("/source_afe4dcc38d937da6de66cfce"), desc: getSfNativeCaptionCopy().text("/source_b5fae5eb1e247e20bd68f25d"), cost: getSfNativeCaptionCopy().text("/source_3dcc84e67ba6f852f04612dd"), time: '' },
                  { key: 'deep' as const, name: getSfNativeCaptionCopy().text("/source_f81b985bcd96dfe743a208ec"), desc: getSfNativeCaptionCopy().text("/source_418e1c49705e446d166f32fc"), cost: fmtRmb(deepCost.low, deepCost.high), time: fmtDuration(deepCost.seconds) },
                ]).map(opt => (
                  <label key={opt.key} className={`block rounded border p-1.5 cursor-pointer transition-colors ${refDepth === opt.key ? 'border-purple-400 bg-purple-400/10' : 'border-border hover:border-purple-400/40'}`}>
                    <div className="flex items-center gap-1.5">
                      <input type="radio" name="refDepth" checked={refDepth === opt.key} onChange={() => setRefDepth(opt.key)} className="accent-purple-400" />
                      <span className="text-[11px] font-medium text-text-primary">{opt.name}</span>
                    </div>
                    <div className="pl-5 text-[10px] text-text-muted leading-snug">{opt.desc}</div>
                    <div className="pl-5 text-[10px]"><span className="text-amber-400">{opt.cost}</span>{opt.time && <span className="text-text-muted"> · {opt.time}</span>}</div>
                  </label>
                ))}
              </div>
              <button onClick={() => setShowExample(v => !v)} className="mt-1.5 flex items-center gap-0.5 text-[10px] text-purple-400 hover:underline">
                <Microscope className="w-3 h-3" /> {showExample ? <SfProjectMessage2 id="/source_9f28ec16f7167d815d547046" /> : <SfProjectMessage2 id="/source_c42cd4585b4ef647171d7570" />}
              </button>
              {showExample && (
                <div className="mt-1 text-[10px] leading-relaxed bg-bg-surface rounded p-2 space-y-1.5 border border-border">
                  <div className="text-text-muted"><SfProjectMessage id="/source_e19df1f226a65d93c7cdbeee" /></div>
                  <div><SfProjectMessage id="/source_f594fdb6c948ddc50013de31" params={{p0: (<span className="text-green-400 font-medium"><SfProjectMessage3 id="/source_ee59c2bb4b341e728added36" /></span>)}} /></div>
                  <div><SfProjectMessage id="/source_d90497f8dd49c3c2fe2c4581" params={{p0: (<span className="text-red-400 font-medium"><SfProjectMessage3 id="/source_d94c1ab9bb5845d0906fa358" /></span>), p1: (<span className="text-text-muted"><SfProjectMessage id="/source_2311e47713f91ca1cbd9fe0a" /></span>)}} /></div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer：按钮左右对齐上方卡片（导入当前项目=左，取消居中，导入项目参考=右） */}
        <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-border bg-bg-base">
          <button
            onClick={() => onConfirm('project', targetWorldGroupId)}
            className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white text-sm rounded hover:bg-accent-hover"
          ><SfProjectMessage id="/source_b3bb81b7c63ff3961c9e374c" params={{p0: (<Wand2 className="w-4 h-4" />), p1: (automaticChunking ? getSfHelperCopy().text("/source_862c53e4aa7d0063b95ba57a") : getSfHelperCopy().text("/source_e9501e7e2490c2c742a8af34",{p0:(`${(stats.totalChunks)}`)}))}} /></button>
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-text-secondary hover:bg-bg-hover rounded"
          >
            <SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
          <button
            onClick={() => onConfirm('reference', null, refDepth)}
            className="flex items-center gap-1.5 px-4 py-2 bg-purple-500/80 text-white text-sm rounded hover:bg-purple-500 transition-colors"
          ><SfProjectMessage id="/source_7da8c80202ddfd149abbff74" params={{p0: (refDepth === 'deep' ? getSfHelperCopy().text("/source_d94c1ab9bb5845d0906fa358") : getSfHelperCopy().text("/source_ee59c2bb4b341e728added36"))}} /></button>
        </div>
      </div>
    </div>
  )
}

function EstCard({
  icon: Icon, label, value, hint,
}: {
  icon: typeof Info; label: string; value: string; hint?: string
}) {
  return (
    <div className="bg-bg-base border border-border rounded-lg p-3">
      <div className="flex items-center gap-1 text-[10px] text-text-muted mb-1">
        <Icon className="w-3 h-3" /> {label}
      </div>
      <div className="text-sm font-semibold text-text-primary">{value}</div>
      {hint && <div className="text-[10px] text-text-muted mt-0.5">{hint}</div>}
    </div>
  )
}
