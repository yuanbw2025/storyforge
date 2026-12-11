import { useTtrpgOpenPreviewEnabledV1 } from '../../lib/ttrpg/open-preview-preferences'
import { Link } from 'react-router'
import { useEffect, useMemo, useState } from 'react'
import { Dices, ShieldCheck, Trash2 } from 'lucide-react'
import type { OnlineRoomJoinHandoffV1 } from '../../lib/online/http-transport'
import type { Project, WorkspaceScope } from '../../lib/types'
import { useTtrpgRuntimePlayerStore } from '../../stores/ttrpg-runtime-player'
import { useDialog } from '../shared/Dialog'
import TtrpgCampaignGuide from './TtrpgCampaignGuide'
import TtrpgPlayTable from './TtrpgPlayTable'
import { localTtrpgTablePath } from '../../lib/ttrpg/local-table-navigation'
import TtrpgOpenSavePanel from './TtrpgOpenSavePanel'

/**
 * Product-owned TTRPG runtime surface.
 *
 * This component never creates a session from a mutable world draft and never
 * offers generic sandbox/NPC modes.  Sessions arrive only through the product
 * runtime factory after a verified ProductRelease or governed Build Preview.
 */
export default function TtrpgRuntimePanel(props: {
  authorPanel?: "inventory" | "tabletop" | "room" | "history"
  onSessionSelected?: (id:number) => void
  project: Project
  worldGroupId: number | null
  workspaceScope: WorkspaceScope
  initialSessionId?: number | null
  initialOnlineHandoff?: OnlineRoomJoinHandoffV1 | null
  keepOnlineRoomOpen?: boolean
  onOnlineHandoffConsumed?: () => void
}) {
  const store = useTtrpgRuntimePlayerStore()
  const { loading: selectionLoading, selectedSessionId, select: selectSession } = store
  const dialog = useDialog()
  const [actionError, setActionError] = useState('')
  const [toolsOpen, setToolsOpen] = useState(false)
  const [playing, setPlaying] = useState(false), [saving, setSaving] = useState(false)
  const busy = playing || saving

  useEffect(() => {
    let cancelled = false
    void store.load(props.project.id!, props.worldGroupId).then(async () => {
      if (!cancelled && props.initialSessionId != null) await store.select(props.initialSessionId)
    })
    return () => { cancelled = true }
  // Zustand action identity is stable; workspace identity is the reload boundary.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.project.id, props.worldGroupId, props.initialSessionId])

  const sessions = useMemo(() => store.sessions.filter(session => (
    session.projectId === props.workspaceScope.projectId
    && session.worldId === props.workspaceScope.worldId
    && session.workId === props.workspaceScope.workId
    && (session.worldGroupId ?? null) === props.worldGroupId
    && session.kind === 'ttrpg'
    && Boolean(session.runtimeSourceHash)
    && Number(session.productReleaseId != null) + Number(session.productBuildId != null) === 1
  )), [props.workspaceScope, props.worldGroupId, store.sessions])
  const selected = sessions.find(session => session.id === store.selectedSessionId) ?? null
  const openRun = Boolean(store.runtimeState.ttrpg && 'runFormat' in store.runtimeState.ttrpg && store.runtimeState.ttrpg.runFormat === 'open')
  const openPreview = useTtrpgOpenPreviewEnabledV1()
  const selectChild = async (job: Promise<number>) => {
    const id = await job
    props.onSessionSelected?.(id)
    return id
  }

  useEffect(() => {
    if (selectionLoading || sessions.some(session => session.id === selectedSessionId)) return
    const nextSessionId = sessions[0]?.id ?? null
    if (selectedSessionId !== nextSessionId) void selectSession(nextSessionId)
  }, [sessions, selectionLoading, selectedSessionId, selectSession])

  const remove = async () => {
    if (!selected?.id || busy) return
    const confirmed = await dialog.confirm({
      title: `删除跑团存档“${selected.title}”？`,
      message: '该产品实例的事件、检查点与私域演化记录将一并删除；世界引擎和产品发布不会被修改。',
      confirmText: '删除存档',
      tone: 'danger',
    })
    if (!confirmed) return
    try {
      setActionError('')
      await store.remove(selected.id)
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  return <div className="flex h-full min-h-[36rem] flex-col bg-bg-base lg:flex-row" data-testid="ttrpg-runtime-panel">
    <aside className="max-h-[28rem] w-full shrink-0 overflow-y-auto border-b border-border bg-bg-surface p-4 lg:max-h-none lg:w-72 lg:border-b-0 lg:border-r">
      <div className="mb-4">
        <div className="mb-1 flex items-center gap-2"><Dices className="h-4 w-4 text-accent" /><h2 className="font-semibold text-text-primary">跑团存档</h2></div>
        <p className="text-xs leading-relaxed text-text-muted">选择一个存档，继续你的冒险。每个存档独立保存角色、线索与选择。</p>
      </div>
      <div className="mb-4 rounded-lg border border-accent/30 bg-accent/5 p-3 text-xs leading-5 text-text-secondary" data-testid="formal-runtime-release-only">
        <div className="flex items-center gap-2 font-medium text-text-primary"><ShieldCheck className="h-3.5 w-3.5 text-accent" />产品来源已锁定</div>
        <p className="mt-1">游戏内容已固定，冒险进度自动保存在当前设备。</p>
      </div>
      <div className="space-y-1">
        {sessions.map(session => <button key={session.id} disabled={busy} onClick={() => { void store.select(session.id!); props.onSessionSelected?.(session.id!) }} className={`w-full rounded px-3 py-2 text-left ${session.id === store.selectedSessionId ? 'bg-accent/10 text-accent' : 'text-text-secondary hover:bg-bg-hover'}`}>
          <div className="truncate text-sm font-medium">{session.title}</div>
          <div className="mt-0.5 text-[11px] text-text-muted">跑团 · {session.status}</div>
        </button>)}
        {!store.loading && sessions.length === 0 && <p className="py-6 text-center text-xs text-text-muted">还没有跑团产品存档，请先完成制作或启动可玩预览。</p>}
      </div>
    </aside>
    <main className="min-w-0 flex-1 overflow-y-auto p-6">
      {!selected ? <div className="flex h-full items-center justify-center text-sm text-text-muted">请先完成跑团制作，并从已验证的发布或预览进入。</div> : store.runtimeState.ttrpg?.product ? <div className="mx-auto max-w-6xl space-y-4">
        <header className="flex items-start justify-between gap-4">
          <div><div className="mb-1 text-xs text-text-muted">PLAY / TTRPG</div><h1 className="text-xl font-semibold text-text-primary">{selected.title}</h1><p className="mt-1 text-xs text-text-muted">冻结来源 · 事件 {store.runtimeState.lastSequence} · 检查点 {store.checkpoints.length}</p></div>
          <button disabled={busy} onClick={() => void remove()} className="rounded p-2 text-danger hover:bg-danger/10" title="删除跑团存档" aria-label={`删除跑团存档 ${selected.title}`}><Trash2 className="h-4 w-4" /></button>
        </header>
        {(store.error || actionError) && <div className="rounded border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{actionError || store.error}</div>}
        {((!props.authorPanel && !props.initialOnlineHandoff) || (openRun && (props.authorPanel === 'inventory' || props.authorPanel === 'tabletop') && !props.initialOnlineHandoff)) && <fieldset disabled={saving} aria-label="跑团游玩桌面">
          <TtrpgPlayTable key={selected.id} session={selected} state={store.runtimeState}
            scope={props.workspaceScope} onChanged={() => store.select(selected.id!)} onCheckpoint={name => store.checkpoint(name)} onBusyChange={setPlaying} />
        </fieldset>}
        {selected.id != null && <Link to={localTtrpgTablePath(selected.id)} className="inline-flex text-sm text-accent">打开沉浸游玩页面 →</Link>}
        {(!openRun || openPreview) && <button className="text-xs text-text-muted underline underline-offset-4" onClick={() => setToolsOpen(value => !value)}>{openRun ? (toolsOpen ? '收起存档工具' : '存档与分支') : (toolsOpen ? '收起主持工具' : '主持、联机与存档工具')}</button>}
        {openRun ? <>
          {(props.authorPanel === 'room' || props.initialOnlineHandoff) && <section role="status"><p>开放跑团的联机桌面尚未开放。当前冒险与进度已保留，请返回游玩页继续。</p></section>}
          {openPreview && (props.authorPanel === 'history' || toolsOpen) && <TtrpgOpenSavePanel key={selected.id}
            session={selected} checkpoints={store.checkpoints} busy={playing}
            onBusyChange={setSaving} onCheckpoint={name => store.checkpoint(name)}
            onBranch={title => selectChild(store.branch(title))}
            onRestoreCheckpoint={id => selectChild(store.restoreCheckpoint(id))} />}
        </> : (props.authorPanel || toolsOpen || props.initialOnlineHandoff) && <TtrpgCampaignGuide
          panel={props.authorPanel}
          session={selected}
          state={store.runtimeState}
          workspaceScope={props.workspaceScope}
          checkpoints={store.checkpoints}
          onCheckpoint={name => store.checkpoint(name)}
          onBranch={title => selectChild(store.branch(title))}
          onRestoreCheckpoint={checkpointId => selectChild(store.restoreCheckpoint(checkpointId))}
          onChanged={() => store.select(selected.id!)}
          initialOnlineHandoff={props.initialOnlineHandoff}
          keepOnlineRoomOpen={props.keepOnlineRoomOpen}
          onOnlineHandoffConsumed={props.onOnlineHandoffConsumed}
        />}
      </div> : <div className="rounded border border-danger/30 bg-danger/10 p-4 text-sm text-danger">该存档缺少正式跑团产品状态，已被拒绝进入运行界面。请从 ProductRelease 重新创建实例。</div>}
    </main>
  </div>
}
