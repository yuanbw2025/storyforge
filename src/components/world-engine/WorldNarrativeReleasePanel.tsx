import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useCallback, useEffect, useState } from 'react'
import {
  Gamepad2,
  GitBranch,
  Globe2,
  Loader2,
  Rocket,
  ShieldCheck,
  WandSparkles,
} from 'lucide-react'
import type {
  ProductProductionHandoffV1,
  WorldRelease,
  WorldRevision,
  WorkspaceScope,
} from '../../lib/types'
import type { WorldReleaseSection } from '../../lib/registry/types'
import { resolveScopeLike } from '../../lib/workspace/scope'
import {
  createWorldRevision,
  diffWorldRevisions,
  listWorldReleases,
  listWorldRevisions,
  publishWorldRevision,
  WORLD_RELEASE_SECTIONS,
  worldReleaseSectionTables,
} from '../../lib/world-engine/releases'
import { useDialog } from '../shared/Dialog'
import NarrativeCompilationPanel from './NarrativeCompilationPanel'


interface Props {
  projectId: number
  activeWorkId?: number | null
  onChanged: () => Promise<void> | void
  onOpenProductProduction: (handoff: ProductProductionHandoffV1) => void
}

export default function WorldNarrativeReleasePanel({
  projectId,
  activeWorkId,
  onChanged,
  onOpenProductProduction,
}: Props) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()
  const sectionCaptions = {
    foundation: { label: sfProjectCopy.text("/source_6d01362bf29a06e010d0f80f"), description: sfProjectCopy.text("/source_52825542459eee3124fa62f9") },
    characters: { label: sfProjectCopy.text("/source_6422e52b9184da0cb30593bb"), description: sfProjectCopy.text("/source_ecc500d19db97bd3bc52c73e") },
    narrative: { label: sfProjectCopy.text("/source_a4b297949d88da35cc5df7a5"), description: sfProjectCopy.text("/source_d8f7e463ae20a14e663181fb") },
    outline: { label: sfProjectCopy.text("/source_11dee9ce035acb8ddbefe698"), description: sfProjectCopy.text("/source_5615c30503588248b8db0fda") },
  } as const satisfies Record<WorldReleaseSection, { label: string; description: string }>

  const dialog = useDialog()
  const [scope, setScope] = useState<WorkspaceScope | null>(null)
  const [revisions, setRevisions] = useState<WorldRevision[]>([])
  const [releases, setReleases] = useState<WorldRelease[]>([])
  const [revisionLabel, setRevisionLabel] = useState('')
  const [selectedRevisionId, setSelectedRevisionId] = useState<number | null>(null)
  const [selectedReleaseId, setSelectedReleaseId] = useState<number | null>(null)
  const [selectedSections, setSelectedSections] = useState<Set<WorldReleaseSection>>(
    () => new Set(WORLD_RELEASE_SECTIONS.map(section => section.key)),
  )
  const [revisionDiff, setRevisionDiff] = useState<{
    added: string[]
    removed: string[]
    changed: string[]
  } | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useSfProjectMessageState('')
  const narrativePreview = import.meta.env.DEV && new URLSearchParams(window.location.search).has('narrative-preview')

  const load = useCallback(async () => {
    const resolved = await resolveScopeLike(projectId)
    const [revisionRows, releaseRows] = await Promise.all([
      listWorldRevisions(resolved),
      listWorldReleases(resolved),
    ])
    setScope(resolved)
    setRevisions(revisionRows)
    setSelectedRevisionId(previous => revisionRows.some(row => row.id === previous) ? previous : revisionRows[0]?.id ?? null)
    setReleases(releaseRows)
    setRevisionDiff(revisionRows.length > 1
      ? await diffWorldRevisions(revisionRows[1].id!, revisionRows[0].id!)
      : null)
    setSelectedReleaseId(previous => releaseRows.some(release => release.id === previous)
      ? previous
      : releaseRows[0]?.id ?? null)
  }, [projectId])

  useEffect(() => {
    void load().catch(cause => setMessage(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_2df8db4e9968b422cfe06fad", '读取世界版本失败'))))
  }, [activeWorkId, load, setMessage])

  const latestRevision = revisions[0] ?? null
  const latestRelease = releases[0] ?? null
  const selectedRevision = revisions.find(row => row.id === selectedRevisionId) ?? null
  const selectedRelease = releases.find(release => release.id === selectedReleaseId) ?? null

  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      await flushPendingEditsV1()
      await action()
    } catch (cause) {
      setMessage(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfForwardedCopy("/source_54364c9bbbc33b94e1081f90",'操作失败')))
    } finally {
      setBusy(false)
    }
  }

  const createRevision = () => run(async () => {
    if (!scope || selectedSections.size === 0) return
    const created = await createWorldRevision({
      scope,
      label: revisionLabel,
      parentRevisionId: latestRevision?.id ?? null,
      selectedTables: [...selectedSections].flatMap(section => worldReleaseSectionTables(section)),
    })
    setSelectedRevisionId(created.id!)
    setRevisionLabel('')
    setMessage(new SfProjectCopyText("/source_74d05dcab60c810736b04374", '已冻结新的纯语义世界修订；上层产品、媒资和运行状态均未进入。'))
    await load()
  })

  const publish = () => run(async () => {
    if (!selectedRevision?.id) return
    const confirmed = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_ded46d5bb1d3e969ed2e2d9a",`发布修订 ${sfFeedbackP0}？`,{p0:sfFeedbackP0}))(`${(selectedRevision.revision)}`)),
      message: renderSfFeedback(new SfFeedbackText("/source_26968fc68e469c1dae708206",'发布后该 WorldRelease 保持不可变；后续草稿修改只会进入新修订。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_aa3f9670981f679147af7888",'发布世界版本')),
    })
    if (!confirmed) return
    await publishWorldRevision(selectedRevision.id)
    setMessage(new SfProjectCopyText("/source_3dec0361a8a44910ff5f3aca", '不可变 WorldRelease 已发布，可在具体产品内引用。'))
    await load()
    await onChanged()
  })

  const handoff = (productType: ProductProductionHandoffV1['productType']) => {
    if (!selectedRelease?.id) return
    onOpenProductProduction({
      schema: 'storyforge.product-production-handoff',
      version: 1,
      productType,
      worldReleaseId: selectedRelease.id,
      worldContentHash: selectedRelease.contentHash,
    })
  }

  return (
    <section className="sf-world-pipeline" aria-label={sfProjectCopy.text("/source_40c050a20b1f5ae229862ef3")}>
      <div className="sf-world-pipeline-heading">
        <div>
          <span className="sf-card-kicker"><SfProjectMessage id="/source_eaaed78a6535e3e028fccce1" params={{p0: (<GitBranch className="h-4 w-4" />)}} /></span>
          <h3><SfProjectMessage id="/source_9214fae16d12dfced0c72ff0" /></h3>
        </div>
        <span className="sf-project-status"><SfProjectMessage id="/source_1cf6ced69795780211f3c462" params={{p0: (<ShieldCheck className="h-3.5 w-3.5" />)}} /></span>
      </div>

      <div className="sf-world-pipeline-grid">
        <div className="sf-world-pipeline-stage">
          <div className="sf-world-pipeline-stage-head"><span>1</span><div><strong><SfProjectMessage id="/source_ace4ff15ade0333e5bd72d58" /></strong><small><SfProjectMessage id="/source_ec452238c2f98b5f03e2db2c" /></small></div></div>
          <fieldset className="sf-world-release-sections">
            <legend><SfProjectMessage id="/source_cba4d8588702176c5ff89435" /></legend>
            {WORLD_RELEASE_SECTIONS.map(section => (
              <label key={section.key} title={sectionCaptions[section.key].description}>
                <input
                  type="checkbox"
                  checked={selectedSections.has(section.key)}
                  onChange={event => setSelectedSections(previous => {
                    const next = new Set(previous)
                    if (event.target.checked) next.add(section.key)
                    else next.delete(section.key)
                    return next
                  })}
                />
                <span>{sectionCaptions[section.key].label}</span>
              </label>
            ))}
          </fieldset>
          <label className="sf-world-pipeline-field"><SfProjectMessage id="/source_7d95f93fe79e48a1bb6a451b" params={{p0: (<input value={revisionLabel} onChange={event => setRevisionLabel(event.target.value)} placeholder={sfProjectCopy2.text("/source_a580b75dc53560f4013cd0b6", {p0: (`${(revisions.length + 1)}`)})} />)}} /></label>
          <label className="sf-world-pipeline-field"><SfProjectMessage id="/source_01e431b9438031f338ee9ef0" params={{p0: (<select value={selectedRevisionId ?? ''} onChange={event=>setSelectedRevisionId(Number(event.target.value)||null)}><option value=""><SfProjectMessage id="/source_9b6d383efa51995d75ac59c4" /></option>{revisions.map(row=><option key={row.id} value={row.id}><SfProjectMessage id="/source_9dbb4102f5d4ab9bce6c0500" params={{p0: (row.revision), p1: (row.label)}} /></option>)}</select>)}} /></label>
          <div className="sf-world-pipeline-actions">
            {!narrativePreview && <button className="sf-button sf-button-secondary" onClick={createRevision} disabled={busy || selectedSections.size === 0}><SfProjectMessage id="/source_a34f324abf1c9b7d7f1a422a" params={{p0: (busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />)}} /></button>}
            <button className="sf-button sf-button-primary" onClick={publish} disabled={busy || !selectedRevision?.id || releases.some(release=>release.revisionId === selectedRevision.id)}><SfProjectMessage id="/source_5183e8322fec2efb67f156bd" params={{p0: (<Rocket className="h-4 w-4" />)}} /></button>
          </div>
          {narrativePreview && scope && <NarrativeCompilationPanel scope={scope}
            selectedTables={[...selectedSections].flatMap(section => worldReleaseSectionTables(section, 4))}
            label={revisionLabel} parentRevisionId={latestRevision?.id ?? null} revisions={revisions} disabled={busy}
            onSealed={async revision => { setSelectedRevisionId(revision.id!); setRevisionLabel(''); await load() }} />}
          <div className="sf-world-pipeline-status"><span><SfProjectMessage id="/source_cb1df5ec02386e947e8575bb" params={{p0: (revisions.length)}} /></span><span><SfProjectMessage id="/source_5550f812508feba4e150c049" params={{p0: (releases.length)}} /></span>{latestRelease && <span><SfProjectMessage id="/source_b4502bb01b8bf9614b30f5b4" params={{p0: (latestRelease.version)}} /></span>}</div>
          {revisionDiff && <div className="sf-world-revision-diff" role="region" aria-label={sfProjectCopy.text("/source_f1a0a94f8630d86544f76676")}>
            <strong><SfProjectMessage id="/source_e8841addac22295c1a027bd9" params={{p0: (revisions[1]?.revision)}} /></strong>
            <span><SfProjectMessage id="/source_7f7cc352b7b6c55c4ca3b84a" params={{p0: (revisionDiff.added.length)}} /></span>
            <span><SfProjectMessage id="/source_fc9c5137817e88af321c9976" params={{p0: (revisionDiff.changed.length)}} /></span>
            <span><SfProjectMessage id="/source_912bb1fc3b17be61bbedfafc" params={{p0: (revisionDiff.removed.length)}} /></span>
          </div>}
        </div>

        <div className="sf-world-pipeline-stage">
          <div className="sf-world-pipeline-stage-head"><span>2</span><div><strong><SfProjectMessage id="/source_0a8f9a86eff16458a0d1482a" /></strong><small><SfProjectMessage id="/source_59eb009fc3b9bbd61f211bfd" /></small></div></div>
          <label className="sf-world-pipeline-field"><SfProjectMessage id="/source_64a55dc9b05464965badd71f" params={{p0: (<select value={selectedReleaseId ?? ''} onChange={event => setSelectedReleaseId(Number(event.target.value) || null)}><option value=""><SfProjectMessage id="/source_7505411e2d616b127efdbe68" /></option>{releases.map(release => <option key={release.id} value={release.id}><SfProjectMessage id="/source_cc6d4ea1e502c5fdddb707ad" params={{p0: (release.version), p1: (release.label)}} /></option>)}</select>)}} /></label>
          <p className="sf-world-pipeline-note"><SfProjectMessage id="/source_c44785f95f187f5587255afd" /></p>
          {selectedRelease && <code><SfProjectMessage id="/source_15384466fc8d23c57dc0dd95" params={{p0: (selectedRelease.sourceWorldCode), p1: (selectedRelease.version), p2: (selectedRelease.contentHash.slice(0, 16))}} /></code>}
          <div className="sf-world-pipeline-actions">
            <button className="sf-button sf-button-secondary" onClick={() => handoff('text-adventure')} disabled={!selectedRelease?.id}><SfProjectMessage id="/source_70b5725e75c1cbe5778dbdae" params={{p0: (<Gamepad2 className="h-4 w-4" />)}} /></button>
            <button className="sf-button sf-button-secondary" onClick={() => handoff('text-open-world')} disabled={!selectedRelease?.id}><SfProjectMessage id="/source_40aa24f2d23e0218880f2aa6" params={{p0: (<Globe2 className="h-4 w-4" />)}} /></button>
            <button className="sf-button sf-button-primary" onClick={() => handoff('ttrpg')} disabled={!selectedRelease?.id}><SfProjectMessage id="/source_a916de1edc5a3b1ca1bcfc20" params={{p0: (<WandSparkles className="h-4 w-4" />)}} /></button>
          </div>
        </div>
      </div>
      {message && <p className="sf-product-message" role="status">{message}</p>}
    </section>
  )
}
