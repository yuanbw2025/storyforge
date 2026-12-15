import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { MapPinned } from 'lucide-react'
import { measureTtrpgTabletopDistanceV1 } from '../../lib/ttrpg/tabletop'
import type { TtrpgViewerProjectionV1 } from '../../lib/ttrpg/viewer-projection'

type Tabletop = NonNullable<TtrpgViewerProjectionV1['tabletop']>

export default function TtrpgTabletopSurface(props: {
  tabletop: Tabletop
  viewerRole: 'gm' | 'player' | 'spectator'
  viewerActorKey: string | null
  selectedTokenKey: string
  disabled: boolean
  resolveEntityName: (entityKey: string) => string
  onSelectToken: (tokenKey: string) => void
  onMoveToken?: (input: { tokenKey: string; x: number; y: number; controllerKey: string | null }) => Promise<void>
  onSetFog?: (input: { fogKey: string; revealed: boolean }) => Promise<void>
  onSetLayer?: (input: { layerKey: string; visible: boolean }) => Promise<void>
  testId?: string
  label?: string
}) {
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const canControl = (controllerKey: string | null) => props.viewerRole === 'gm'
    || (props.viewerRole === 'player' && !!props.viewerActorKey && controllerKey === props.viewerActorKey)
  const selected = props.tabletop.tokens.find(token => token.tokenKey === props.selectedTokenKey && canControl(token.controllerKey))
    ?? props.tabletop.tokens.find(token => canControl(token.controllerKey))
    ?? null
  const canMove = !!selected && canControl(selected.controllerKey) && !!props.onMoveToken
  const move = async (dx: number, dy: number) => {
    if (!selected || !props.onMoveToken) return
    await props.onMoveToken({
      tokenKey: selected.tokenKey,
      x: Math.max(0, Math.min(100, selected.x + dx)),
      y: Math.max(0, Math.min(100, selected.y + dy)),
      controllerKey: selected.controllerKey,
    })
  }

  return <section className="rounded border border-border bg-bg-base p-3" data-testid={props.testId ?? 'ttrpg-tabletop'} aria-label={props.label ?? sfProjectCopy3.text("/source_6cd1dae4bddc052c8a28bed2")}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="flex items-center gap-2 text-sm font-semibold text-text-primary"><MapPinned className="h-4 w-4 text-accent" />{props.tabletop.title}</div><p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_88e4d8999de031e51eb13c75" params={{p0: (props.tabletop.grid.kind === 'square' ? getSfHelperCopy().text("/source_cded0118e42b0600ca4c1dc5") : getSfHelperCopy().text("/source_3382870bc4ada94e9371d9b2")), p1: (props.tabletop.grid.distancePerCell), p2: (props.tabletop.grid.unit), p3: (props.tabletop.width), p4: (props.tabletop.height)}} /></p></div>
      <span className="rounded bg-bg-surface px-2 py-1 text-[10px] text-text-muted">{props.viewerRole === 'gm' ? <SfProjectMessage2 id="/source_b5972ef5ef76ea0fb438365e" /> : props.viewerRole === 'player' ? <SfProjectMessage2 id="/source_33f2ab4521c2287e7c7aab94" /> : <SfProjectMessage2 id="/source_35f35daef4c76e94705a0d2f" />}</span>
    </div>
    <div className="relative mt-3 aspect-[5/3] min-h-[260px] overflow-hidden rounded-lg border border-border bg-[#101820]" style={{
      backgroundImage: 'linear-gradient(rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.06) 1px,transparent 1px),radial-gradient(circle at 45% 40%,rgba(120,160,150,.18),transparent 55%)',
      backgroundSize: `${100 / props.tabletop.width}% ${100 / props.tabletop.height}%,${100 / props.tabletop.width}% ${100 / props.tabletop.height}%,auto`,
    }}>
      {props.tabletop.areas.map(area => <div key={area.areaKey} className={`absolute rounded border ${area.gmOnly ? 'border-dashed border-warning/70 bg-warning/5 text-warning' : 'border-accent/35 bg-accent/5 text-text-secondary'}`} style={{ left: `${area.x}%`, top: `${area.y}%`, width: `${area.width}%`, height: `${area.height}%` }}><span className="absolute left-1 top-1 rounded bg-bg-base/80 px-1 text-[9px]">{area.title}</span></div>)}
      {props.tabletop.fog.filter(fog => !fog.revealed).map(fog => <div key={fog.fogKey} className="absolute z-20 grid place-items-center border border-white/10 bg-slate-950/90 text-[9px] text-slate-400" style={{ left: `${fog.x}%`, top: `${fog.y}%`, width: `${fog.width}%`, height: `${fog.height}%` }}>{props.viewerRole === 'gm' ? fog.title ?? <SfProjectMessage2 id="/source_06f43f4185628e8e60d9edc0" /> : <SfProjectMessage2 id="/source_208b5ca0ae3699c0d5c03325" />}</div>)}
      {props.tabletop.tokens.map(token => {
        const selectedToken = selected?.tokenKey === token.tokenKey
        const name = props.resolveEntityName(token.entityKey)
        const selectable = canControl(token.controllerKey)
        return <button key={token.tokenKey} type="button" disabled={!selectable || props.disabled} aria-pressed={selectedToken} aria-label={sfProjectCopy2.text("/source_56460067616b71af9819a093", {p0: (`${(name)}`)})} onClick={() => props.onSelectToken(token.tokenKey)} className={`absolute z-30 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 text-[10px] font-semibold shadow-lg ${selectedToken ? 'border-white bg-accent text-white' : token.hidden ? 'border-dashed border-warning bg-slate-900 text-warning' : 'border-accent/70 bg-bg-surface text-text-primary'} disabled:opacity-70`} style={{ left: `${token.x}%`, top: `${token.y}%`, width: `${Math.max(28, token.size * 5)}px`, height: `${Math.max(28, token.size * 5)}px` }} title={`${name}${token.hidden ? getSfHelperCopy().text("/source_3cc152c35d395d12466cb5db") : ''}`}>{name.slice(0, 1)}</button>
      })}
    </div>
    <p className="mt-2 text-[10px] leading-4 text-text-muted">{props.tabletop.fallbackDescription}</p>
    <div className="mt-3 flex flex-wrap items-center gap-2" aria-label={sfProjectCopy.text("/source_47e706587eb4b5147fb2a9eb")}>
      <span className="text-[10px] text-text-muted">{selected ? <SfProjectMessage2 id="/source_0b4dbc3b154e6f7feec88ad1" params={{p0: (`${(props.resolveEntityName(selected.entityKey))}`)}} /> : props.viewerRole === 'spectator' ? <SfProjectMessage2 id="/source_5c3fe4cfe7c3dbc87c12d5a6" /> : <SfProjectMessage2 id="/source_f18392b36a2464936fe55490" />}</span>
      {([['↑', 0, -5], ['←', -5, 0], ['↓', 0, 5], ['→', 5, 0]] as const).map(([label, dx, dy]) => <button key={label} type="button" disabled={props.disabled || !canMove} onClick={() => void move(dx, dy)} className="h-7 w-8 rounded border border-border text-xs text-text-secondary disabled:opacity-40" aria-label={sfProjectCopy2.text("/source_985602c4d292f9e5b3e22544", {p0: (`${(label)}`)})}>{label}</button>)}
    </div>
    {selected && <div className="mt-2 flex flex-wrap gap-1" aria-label={sfProjectCopy.text("/source_ea2b353f362cee4402a65a74")}>{props.tabletop.tokens.filter(token => token.tokenKey !== selected.tokenKey).map(token => {
      const measured = measureTtrpgTabletopDistanceV1({ map: props.tabletop, from: selected, to: token })
      return <span key={token.tokenKey} className="rounded bg-bg-surface px-2 py-1 text-[9px] text-text-muted"><SfProjectMessage id="/source_3a0f37711272109a714bc9f8" params={{p0: (props.resolveEntityName(token.entityKey)), p1: (measured.distance), p2: (measured.unit)}} /></span>
    })}</div>}
    {props.viewerRole === 'gm' && <div className="mt-3 grid gap-3 md:grid-cols-2">
      <div><strong className="text-[10px] text-text-secondary"><SfProjectMessage id="/source_f2926eb3bb7c6252a339017a" /></strong><div className="mt-1 flex flex-wrap gap-1">{props.tabletop.layers.map(layer => <button key={layer.layerKey} type="button" disabled={props.disabled || !props.onSetLayer} aria-pressed={layer.visible} onClick={() => void props.onSetLayer?.({ layerKey: layer.layerKey, visible: !layer.visible })} className={`rounded border px-2 py-1 text-[9px] ${layer.visible ? 'border-accent text-accent' : 'border-border text-text-muted'}`}>{layer.title}{layer.gmOnly ? ' · GM' : ''}</button>)}</div></div>
      <div><strong className="text-[10px] text-text-secondary"><SfProjectMessage id="/source_06f43f4185628e8e60d9edc0" /></strong><div className="mt-1 flex flex-wrap gap-1">{props.tabletop.fog.map(fog => <button key={fog.fogKey} type="button" disabled={props.disabled || !props.onSetFog} aria-pressed={fog.revealed} onClick={() => void props.onSetFog?.({ fogKey: fog.fogKey, revealed: !fog.revealed })} className={`rounded border px-2 py-1 text-[9px] ${fog.revealed ? 'border-success text-success' : 'border-border text-text-muted'}`}>{fog.title ?? <SfProjectMessage2 id="/source_06f43f4185628e8e60d9edc0" />} · {fog.revealed ? <SfProjectMessage2 id="/source_79c26767d2fa20410cadc673" /> : <SfProjectMessage2 id="/source_968a95957c16efaecb89740d" />}</button>)}</div></div>
    </div>}
  </section>
}
