import { getProjectCopy as getSfFixedCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfFixedText, captureProjectCopyParameter as captureSfFixedParameter } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFixedMessage } from "../../i18n/project-message-state"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { lazy, Suspense, useEffect, useState } from 'react'
import { useWorldGroupStore } from '../../stores/world-group'
import { resolveScope } from '../../lib/workspace/scope'
import { readPlaceLinksV1 } from '../../lib/location/place-links'
import type { Project } from '../../lib/types'
const LocationPanel = lazy(() => import('./LocationPanel'))
const GeographyPanel = lazy(() => import('../geography/GeographyPanel'))
const WorldMapPanel = lazy(() => import('../geography/WorldMapPanel'))
const CodexPanel = lazy(() => import('../codex/CodexPanel'))
export type PlacesTab = 'locations' | 'geography' | 'world-map' | 'city' | 'links'


function PlaceLinks({ project }: { project: Project }) {
  const group = useWorldGroupStore(state => state.activeGroupId)
  const [lines, setLines] = useState<SfFixedText[]>([])
  const [error, setError] = useSfProjectMessageState('')
  useEffect(() => {
    let active = true
    setLines([]); setError('')
    void resolveScope({ projectId: project.id! }).then(async scope => {
      const { linkedEntries, treeNodes } = await readPlaceLinksV1(scope, project.enableMultiWorld ? group : null)
      if (!active) return
      setLines([
        ...linkedEntries.map(entry => entry.locationName !== null
          ? ((sfFixedP0, sfFixedP1) => new SfFixedText("/source_c4a2bab359978e2d717a9f59", `已关联：词条「${sfFixedP0}」 → 地点「${sfFixedP1}」`, {p0: sfFixedP0, p1: sfFixedP1}))(captureSfFixedParameter(entry.entryName), captureSfFixedParameter(entry.locationName))
          : ((sfFixedP0) => new SfFixedText("/source_d267f85ab9cba0d9ba6c89e6", `关联待修复：词条「${sfFixedP0}」引用的地点已不可用`, {p0: sfFixedP0}))(captureSfFixedParameter(entry.entryName))),
        ...treeNodes.map(node => ((sfFixedP0, sfFixedP1, sfFixedP2) => new SfFixedText("/source_a955d4d990be3b66d0b16979", `地理树「${sfFixedP0}」${sfFixedP1}；上级 ${sfFixedP2}`, {p0: sfFixedP0, p1: sfFixedP1, p2: sfFixedP2}))(captureSfFixedParameter(node.nodeName), captureSfFixedParameter(node.sameNameLocationCount ? ((sfFixedP0) => new SfFixedText("/source_e7aa8fe7853481e7300abd4f", `：地点库有 ${sfFixedP0} 个同名地点，尚未建立身份映射`, {p0: sfFixedP0}))(captureSfFixedParameter(node.sameNameLocationCount)) : new SfFixedText("/source_74869cd2d9e5937f2797be3b", "：独立地理节点")), captureSfFixedParameter(node.parentId ? node.parentName ?? new SfFixedText("/source_ad6d586a5ac18242fdbd9ed5", "待核对") : new SfFixedText("/source_4b7eb3d026a81912b5951286", "无")))),
      ])
    }).catch(reason => { if (active) setError(preserveSfProjectMessage(reason, String(reason), "string")) })
    return () => { active = false }
  }, [project.id, project.activeWorldId, project.enableMultiWorld, group, setError])
  return <div className="space-y-2 p-4 text-sm">{error && <p role="alert">{error}</p>}{lines.map((line, index) => <p key={index} className="rounded border border-border p-2">{renderSfFixedMessage(line)()}</p>)}{!error && !lines.length && <p><SfProjectMessage id="/source_4c09a66682f3d83b5b37598f" /></p>}</div>
}

export default function PlacesWorkspace({ project, tab, onTab }: { project: Project; tab: PlacesTab; onTab: (tab: PlacesTab) => void }) {
  const sfProjectCopy = useSfProjectCopy()
const TABS: [PlacesTab, string, string][] = [
  ['locations', getSfFixedCopy().text("/source_9fc15cce4aeed8cff737493a"), getSfFixedCopy().text("/source_27f37632ba99a6a87031a396")],
  ['geography', getSfFixedCopy().text("/source_1cc1c0e15a2014c3c0b2a794"), getSfFixedCopy().text("/source_12994b53a8138ee36e86f174")],
  ['world-map', getSfFixedCopy().text("/source_271fb89bc723744f078e647f"), getSfFixedCopy().text("/source_fb6afd6a5f9281821b499e14")],
  ['city', getSfFixedCopy().text("/source_dc312e4289624abdb27312eb"), getSfFixedCopy().text("/source_e6061ac3e7c134da84497a7f")],
  ['links', getSfFixedCopy().text("/source_72950c5e93b00a240bd4d0fd"), getSfFixedCopy().text("/source_3a965a53f4270aa4fca2da3d")],
]

  return <section className="min-w-0" aria-label={sfProjectCopy.text("/source_0f4363dc7d9807aee69a6e26")}>
    <header className="border-b border-border p-4"><h2 className="font-semibold"><SfProjectMessage id="/source_91aaf06885b8006009139da3" /></h2><nav className="my-3 flex flex-wrap gap-2" aria-label={sfProjectCopy.text("/source_4e05c3030c5ce52d1ad11995")}>{TABS.map(([key, label]) => <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => onTab(key)} className={`rounded px-3 py-1.5 text-sm ${tab === key ? 'bg-accent/10 text-accent' : 'bg-bg-base text-text-muted'}`}>{label}</button>)}</nav><p className="text-xs text-text-muted">{TABS.find(([key]) => key === tab)?.[2]}</p></header>
    <Suspense fallback={<p role="status" className="p-4"><SfProjectMessage id="/source_f391c376804fe4bfddc53ecf" /></p>}>
      {tab === 'locations' ? <LocationPanel project={project} /> : tab === 'geography' ? <GeographyPanel project={project} /> : tab === 'world-map' ? <WorldMapPanel project={project} /> : tab === 'city' ? <CodexPanel project={project} fixedCategoryKeys={['city']} embedded /> : <PlaceLinks project={project} />}
    </Suspense>
  </section>
}
