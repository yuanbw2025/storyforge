import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { lazy, Suspense, useEffect, useState } from 'react'
import { useWorldGroupStore } from '../../stores/world-group'
import { readOwnedRows, resolveScope } from '../../lib/workspace/scope'
import type { CodexEntry, Geography, ImportantLocation, Location, Project } from '../../lib/types'
const LocationPanel = lazy(() => import('./LocationPanel'))
const GeographyPanel = lazy(() => import('../geography/GeographyPanel'))
const WorldMapPanel = lazy(() => import('../geography/WorldMapPanel'))
const CodexPanel = lazy(() => import('../codex/CodexPanel'))
export type PlacesTab = 'locations' | 'geography' | 'world-map' | 'city' | 'links'
const TABS: [PlacesTab, string, string][] = [
  ['locations', '地点库', '保存地点实体及其父子关系；城池词条可以显式关联到这里的地点。'],
  ['geography', '地理设定', '保留地理总述与既有地点树。树节点和地点库有独立身份，同名不代表同一地点。'],
  ['world-map', '世界地图', '管理地图布局与世界节点。布局不会自动替换地点主档或地理层级。'],
  ['city', '城池词条', '保存城池人文属性；选择关联地点后，两种视图可指向同一地点实体。'],
  ['links', '资料关联预览', '检查已有明确关联和独立资料。本页只读，不自动合并同名地点。'],
]

function PlaceLinks({ project }: { project: Project }) {
  const group = useWorldGroupStore(state => state.activeGroupId)
  const [lines, setLines] = useState<string[]>([])
  const [error, setError] = useSfProjectMessageState('')
  useEffect(() => {
    let active = true
    setLines([]); setError('')
    void resolveScope({ projectId: project.id! }).then(async scope => {
      const [places, geographies, entries] = await Promise.all([
        readOwnedRows<ImportantLocation>(scope, 'importantLocations'), readOwnedRows<Geography>(scope, 'geographies'), readOwnedRows<CodexEntry>(scope, 'codexEntries'),
      ])
      const worldGroupId = project.enableMultiWorld ? group : null
      const byId = new Map(places.map(place => [place.id, place]))
      const descriptions = entries.filter(entry => entry.importantLocationId != null && (entry.worldGroupId ?? null) === worldGroupId).map(entry => {
        const place = byId.get(entry.importantLocationId!)
        return place ? `已关联：词条「${entry.name}」 → 地点「${place.name}」` : `关联待修复：词条「${entry.name}」引用的地点已不可用`
      })
      for (const geography of geographies.filter(item => (item.worldGroupId ?? null) === worldGroupId)) {
        const tree: unknown = JSON.parse(geography.locations || '[]')
        if (!Array.isArray(tree)) throw new SfProjectCopyError("/source_8ae50a8ef7d8e5f0f8d657f2", '地理层级格式有误，原始资料仍保留。')
        for (const node of tree as Location[]) {
          const sameName = places.filter(place => place.name === node.name)
          descriptions.push(`地理树「${node.name}」${sameName.length ? `：地点库有 ${sameName.length} 个同名地点，尚未建立身份映射` : '：独立地理节点'}；上级 ${node.parentId ? (tree as Location[]).find(parent => parent.id === node.parentId)?.name ?? '待核对' : '无'}`)
        }
      }
      if (active) setLines(descriptions)
    }).catch(reason => { if (active) setError(preserveSfProjectMessage(reason, String(reason), "string")) })
    return () => { active = false }
  }, [project.id, project.activeWorldId, project.enableMultiWorld, group, setError])
  return <div className="space-y-2 p-4 text-sm">{error && <p role="alert">{error}</p>}{lines.map((line, index) => <p key={index} className="rounded border border-border p-2">{line}</p>)}{!error && !lines.length && <p><SfProjectMessage id="/source_4c09a66682f3d83b5b37598f" /></p>}</div>
}

export default function PlacesWorkspace({ project, tab, onTab }: { project: Project; tab: PlacesTab; onTab: (tab: PlacesTab) => void }) {
  const sfProjectCopy = useSfProjectCopy()

  return <section className="min-w-0" aria-label={sfProjectCopy.text("/source_0f4363dc7d9807aee69a6e26")}>
    <header className="border-b border-border p-4"><h2 className="font-semibold"><SfProjectMessage id="/source_91aaf06885b8006009139da3" /></h2><nav className="my-3 flex flex-wrap gap-2" aria-label={sfProjectCopy.text("/source_4e05c3030c5ce52d1ad11995")}>{TABS.map(([key, label]) => <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => onTab(key)} className={`rounded px-3 py-1.5 text-sm ${tab === key ? 'bg-accent/10 text-accent' : 'bg-bg-base text-text-muted'}`}>{label}</button>)}</nav><p className="text-xs text-text-muted">{TABS.find(([key]) => key === tab)?.[2]}</p></header>
    <Suspense fallback={<p role="status" className="p-4"><SfProjectMessage id="/source_f391c376804fe4bfddc53ecf" /></p>}>
      {tab === 'locations' ? <LocationPanel project={project} /> : tab === 'geography' ? <GeographyPanel project={project} /> : tab === 'world-map' ? <WorldMapPanel project={project} /> : tab === 'city' ? <CodexPanel project={project} fixedCategoryKeys={['city']} embedded /> : <PlaceLinks project={project} />}
    </Suspense>
  </section>
}
