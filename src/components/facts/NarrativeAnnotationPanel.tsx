import { getProjectCopy as getSfPanelCopy } from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useTranslation } from '../../i18n'
import {getProjectCopy as getSfInitialCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getNarrativeLabelCopy} from '../../i18n/project-copy-browser'
import {useTranslation as useNarrativeLabelsLocale} from '../../i18n'
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Project, RagLibraryEntry, WorkspaceScope } from '../../lib/types'
import { db } from '../../lib/db/schema'
import { resolveScopeLike } from '../../lib/workspace/scope'
import { buildRagLibrary, ragLibraryFieldLabelForDisplay, ragLibrarySourceLabelForDisplay } from '../../lib/retrieval/rag-library'
import { REGISTRY_BY_NAME } from '../../lib/registry/project-tables'
import { useAIConfigStore } from '../../stores/ai-config'
import { useWorldGroupStore } from '../../stores/world-group'
import { getAIConfigRequiredError, isAIConfigReady } from '../../lib/ai/config-readiness'
import { canonicalNarrativeJsonV1 } from '../../lib/world-engine/narrative-json'
import type { NarrativeAnnotationProposalV1 } from '../../lib/world-engine/narrative-domain-candidate'
import { creativeArtifactCanAdoptV1 } from '../../lib/agent/creative-reliability'
import { abandonNarrativeAnnotationRunV1, adoptNarrativeAnnotationCandidateV1, generateNarrativeAnnotationCandidateV1,
  listNarrativeAnnotationRunsV1, readNarrativeAnnotationRunV1, rejectNarrativeAnnotationCandidateV1,
  reviseNarrativeAnnotationCandidateV1 } from '../../lib/agent/run/narrative-annotation-durable'

type LoadedRun = Awaited<ReturnType<typeof readNarrativeAnnotationRunV1>>
function getNarrativeLabels(): Record<string, string> {
  const copy=getNarrativeLabelCopy()
  return {
  narrativeModalityV1: copy.text("/source_13c19613b23b6048f1720a73"), narrativeVisibilityV1: copy.text("/source_9a5ac310e42f2354091b05e9"), narrativeTimeV1: copy.text("/source_7f5c7c7d5b069c562e15a488"), narrativeEvidenceV1: copy.text("/source_158c43caf2b511fdf1c63b77"),
  narrativeDependenciesV1: copy.text("/source_ac3312fe92a1663f70265aa3"), narrativeAliasesV1: copy.text("/source_55c4cb3d74643b57713eed7d"), narrativeEventV1: copy.text("/source_5576bc2a5e7b0bbe494e7bf7"), narrativeAssertionV1: copy.text("/source_59d33a01849737838665bfbc"),
  narrativeRuleV1: copy.text("/source_5752dfff0864f9e7002b2759"), narrativeRelationV1: copy.text("/source_d8c4a1e5ffb318cad7c005ea"), narrativeEpistemicV1: copy.text("/source_99f750b4604d883b5679bf5b"),
  narrativeDevelopmentsV1: copy.text("/source_c5a1e90765dc6529681f7163"), narrativeDisclosuresV1: copy.text("/source_fe31be10c52ceb552c3bc00d"), narrativeChronologyV1: copy.text("/source_7686e298bfd2ae1f8ae30286"),
  class: copy.text("/source_9a5ac310e42f2354091b05e9"), audienceKeys: copy.text("/source_89c28df7140f8ea3c209d999"), eventType: copy.text("/source_264cbe0efcf37a8fc21fb559"), participants: copy.text("/source_de2045141aacec21df00b510"), entity: copy.text("/source_4cd6b82c95148ac37cb02df3"), role: copy.text("/source_06b8fd12abbad7fa78d02e9f"),
  locations: copy.text("/source_71546465045041b61ccc8cdc"), propositions: copy.text("/source_6df0e496add99ea8d7c7f6f5"), effects: copy.text("/source_dfdcd4e5e7bb21697af2dd78"), communication: copy.text("/source_f74b6469c3b0755d3c83a51b"), sender: copy.text("/source_6b2cf28fc97fe8afb9e1d7ff"), recipients: copy.text("/source_1cb5682863bc91f23e260812"),
  channel: copy.text("/source_8e7a2584d253ce03f7ba53b8"), observer: copy.text("/source_dc450a706027f8ec32935201"), before: copy.text("/source_51bbed5a160b470efc01aa89"), attitude: copy.text("/source_76337f55d21620c7334453d9"), transition: copy.text("/source_6059dd276ea51f53a8678a30"), assertedValue: copy.text("/source_80b7767b90e95370350e586a"),
  value: copy.text("/source_cf6517e8dfd9805afe38ee99"), values: copy.text("/source_cf6517e8dfd9805afe38ee99"), sourceEvent: copy.text("/source_3a4352fe921be26fe608ffbd"), revises: copy.text("/source_ea86f215bebafecf8cdf3e4a"), causeEvent: copy.text("/source_9c8a6022a6d57db7fe43391b"), target: copy.text("/source_9011e2d3bb7ca1d7b2807529"),
  quote: copy.text("/source_ba5062e4d8f2d154e05ab06c"), occurrence: copy.text("/source_5a0e0d048fd7ac3aa241f453"), supportRole: copy.text("/source_5cd0f8e9e9a61dc91153cc67"), source: copy.text("/source_723fa05fe38ad9f25a534923"), fieldPointer: copy.text("/source_80c7bbf5239ff1f745d398c5"),
  occurred: copy.text("/source_81a54d6edff7fb484189e051"), valid: copy.text("/source_4827d8bab4f0249f06856182"), narratedAt: copy.text("/source_fa98c40812910940b65aeb4c"), disclosedAt: copy.text("/source_180bc1e6491d63c982917324"), acquiredAt: copy.text("/source_c5205af4d599eee42c37f1b9"),
  start: copy.text("/source_5491701e1c3a8cfd9553d76c"), end: copy.text("/source_129b7f6241e038ccb5cde2c8"), endMeaning: copy.text("/source_9b5409229b3e1786f09f82cc"), kind: copy.text("/source_7b656ed69c4053d6ec19aeb6"), label: copy.text("/source_867aeb088228d20eacd5c3af"), timelineKey: copy.text("/source_15696f3ebae20651b0687b04"), side: copy.text("/source_66062971234f422d1928a013"),
  chapter: copy.text("/source_f6f60107de445532431dc877"), spanStart: copy.text("/source_15139b6950b8be4356fbfda6"), statement: copy.text("/source_58a5c57255b56fdbf79742d0"), developmentType: copy.text("/source_99815563db8ea34f59838b71"), owners: copy.text("/source_eaebc4b164b9362b799b4d5c"), members: copy.text("/source_832ef86f2007418f6437a48f"),
  state: copy.text("/source_92d5adc36c2de7223966f358"), transitions: copy.text("/source_16d5cb51cc3190a4a3e4a245"), subjects: copy.text("/source_1e3eec8450ede1469e8a2edd"), polarity: copy.text("/source_0c3f4dee38279d6ebd177c47"), preconditions: copy.text("/source_bb9f5f19c7f14c1c83bc2f60"),
}
}
function getNarrativeEnums(): Record<string, Record<string, string>> {
  const copy=getNarrativeLabelCopy()
  return {
  narrativeModalityV1: { established: copy.text("/source_7fa40a7daf34346bf125136c"), belief: copy.text("/source_ad26a1b34e23e047e8be6894"), intent: copy.text("/source_aee39cd7e6defd1dc6373723") },
  class: { unclassified: copy.text("/source_fd60a084a2faf8b7b35bb533"), 'author-only': copy.text("/source_6b1999a6a76c9800b4c42d8f"), public: copy.text("/source_7a73baf0ce9abe54e3b5011d"), restricted: copy.text("/source_39b53d732bb82f3c668ec613") },
  attitude: { know: copy.text("/source_d7b6472b11240bd231fedbae"), believe: copy.text("/source_34241e377625e23c49ba5f15"), doubt: copy.text("/source_e738a91616ffca68198e7e1f"), unaware: copy.text("/source_89df5a935f92c2cb366ea26f") },
  transition: { acquire: copy.text("/source_81eb38f7759c9ce9bf32a871"), revise: copy.text("/source_bb5315f05b14fcc08cb061e1"), forget: copy.text("/source_e67024e284ae717872e4337c"), 'deny-awareness': copy.text("/source_ecf011ec77f719a55c400c7a") },
  eventType: { action: copy.text("/source_253fb75906c692ba3b0a4ab7"), observation: copy.text("/source_f262badacb76ab43faaefdb3"), communication: copy.text("/source_f74b6469c3b0755d3c83a51b") },
  supportRole: { supports: copy.text("/source_54f0a30e38d15b1a312650a4"), contradicts: copy.text("/source_a1e9f4ed43a629fe541361f5"), context: copy.text("/source_cc2849f44d00925110bb25bc") },
  endMeaning: { known: copy.text("/source_5c77fa61d1d85d7b79b742ea"), open: copy.text("/source_c9804277773f11cd26980e9f"), unknown: copy.text("/source_29a35eccc23a0633c0e2f09e") },
  polarity: { positive: copy.text("/source_7f08691de6e73f12743745ac"), negative: copy.text("/source_03824032b2439d4c6bfbfbff") },
  developmentType: { thread: copy.text("/source_c71efbd0d335e0913f2f6b2d"), goal: copy.text("/source_5ff3eb2b714fce20590d97d4"), conflict: copy.text("/source_4ade93319dec35c842ab01f9"), commitment: copy.text("/source_a2335f3879b766e8ae45ece6"), foreshadow: copy.text("/source_be43b8623bc39d80e135142e") },
  state: { open: copy.text("/source_57d1b0ff6874355ef2649624"), advancing: copy.text("/source_c346b6762758f1ae954f58b0"), blocked: copy.text("/source_973ea026221e6205651a333b"), resolved: copy.text("/source_b7aae49b52a386dc3cf3e737"), fulfilled: copy.text("/source_95a0284ff84fd6eb6586c379"), abandoned: copy.text("/source_b6719689189554a458cc745a") },
}
}
const HIDDEN_KEYS = new Set(['semanticSubKey', 'policyVersion', 'evidenceKey', 'evidenceKeys', 'resolutionEvidenceKeys', 'subKey'])
const control = 'w-full rounded border border-border bg-bg-base px-2 py-1.5 text-sm text-text-primary'
const button = 'rounded border border-border px-3 py-1.5 text-sm disabled:opacity-40'

function ProposalValue({ value, name, path, names, disabled, readOnly = false, change }: {
  value: unknown; name: string; path: string; names: Map<string, string>; disabled: boolean; readOnly?: boolean; change: (next: unknown) => void
}) {
  useNarrativeLabelsLocale()
  const LABELS=getNarrativeLabels()
  const ENUMS=getNarrativeEnums()

  const label = LABELS[name] ?? getSfHelperCopy().text("/source_86de52d178203799951d818b")
  if (value === null) return <p className="text-xs text-text-muted"><SfProjectMessage id="/source_2547804e0850995187283824" params={{p0: (label)}} /></p>
  if (Array.isArray(value)) return <fieldset className="space-y-2 border-l border-border pl-3"><legend className="text-sm">{label}</legend>
    {value.length === 0 && <p className="text-xs text-text-muted"><SfProjectMessage4 id="/source_030b6e817d46a1f57ec1c1aa" /></p>}
    {value.map((item, index) => <div key={index} className="space-y-1"><ProposalValue value={item} name={name} path={path + '.' + index} names={names} disabled={disabled} readOnly={readOnly}
      change={next => change(value.map((current, at) => at === index ? next : current))}/>
      {!readOnly && <button type="button" className="text-xs text-rose-400" disabled={disabled} onClick={() => change(value.filter((_, at) => at !== index))}><SfProjectMessage4 id="/source_c32a5e382694becae3fca6dd" /></button>}</div>)}
  </fieldset>
  if (typeof value === 'object') {
    const row = value as Record<string, unknown>
    if (typeof row.sourceUid === 'string') return <p className="text-sm">{label}：{names.get(row.sourceUid) ?? <SfProjectMessage2 id="/source_746181c96383849dfaf28a6f" />}</p>
    if (row.self === true) return <p className="text-sm"><SfProjectMessage id="/source_34bcae2ad602819a7beb8992" params={{p0: (label)}} /></p>
    return <fieldset className="space-y-2 rounded border border-border p-3"><legend className="px-1 text-sm">{label}</legend>
      {Object.entries(row).filter(([key]) => !HIDDEN_KEYS.has(key)).map(([key, child]) => <ProposalValue key={key} value={child} name={key} path={path + '.' + key}
        names={names} disabled={disabled} readOnly={readOnly} change={next => change({ ...row, [key]: next })}/>)}
      {!readOnly && ['causeEvent', 'sourceEvent'].includes(name) && <button type="button" className="text-xs text-rose-400" disabled={disabled} onClick={() => change(null)}><SfProjectMessage id="/source_e675e04111f33bcad622d7ae" /></button>}
    </fieldset>
  }
  if (name === 'fieldPointer') return <p className="text-xs text-text-muted">{label}：{String(value).replace(/^\//, '')}</p>
  const options = name === 'role' && path.includes('narrativeDependenciesV1')
    ? { supports: getSfPanelCopy().text("/source_54f0a30e38d15b1a312650a4"), contradicts: getSfPanelCopy().text("/source_a1e9f4ed43a629fe541361f5"), 'derived-from': getSfPanelCopy().text("/source_1d696cb67f0bb2f9d55e40af"), causes: getSfPanelCopy().text("/source_2bb577ecfc1a692ad9749330"), requires: getSfPanelCopy().text("/source_c9e9a062f5d588f3adb48145") } : ENUMS[name]
  if (readOnly) return <p className="whitespace-pre-wrap text-sm">{label}：{options?.[String(value)] ?? (typeof value === 'boolean' ? value ? <SfProjectMessage3 id="/source_d808f124af1f005a2bb4b9a8" /> : <SfProjectMessage3 id="/source_9186c19174b82230df4ed7c8" /> : String(value))}</p>
  return <label className="block space-y-1 text-sm"><span>{label}</span>
    {options ? <select aria-label={label} className={control} value={String(value)} disabled={disabled} onChange={event => change(event.target.value)}>
      {Object.entries(options).map(([key, text]) => <option value={key} key={key}>{text}</option>)}
    </select> : typeof value === 'boolean' ? <input type="checkbox" aria-label={label} checked={value} disabled={disabled} onChange={event => change(event.target.checked)}/>
      : typeof value === 'number' ? <input type="number" aria-label={label} className={control} min={0} step={1} value={value} disabled={disabled} onChange={event => change(Number(event.target.value))}/>
        : <textarea aria-label={label} className={control} rows={name === 'quote' || name === 'statement' ? 3 : 1} value={String(value)} disabled={disabled} onChange={event => change(event.target.value)}/>}
  </label>
}

export default function NarrativeAnnotationPanel({ project, onBack }: { project: Project; onBack: () => void }) {
 const sfDisplayCopy2=useSfDisplayCopy2()


  const { lang } = useTranslation()
  const LABELS=getNarrativeLabels()

 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()

  const config = useAIConfigStore(state => state.config)
  const groupId = useWorldGroupStore(state => state.activeGroupId)
  const [scope, setScope] = useState<WorkspaceScope | null>(null)
  const [entries, setEntries] = useState<RagLibraryEntry[]>([])
  const [target, setTarget] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [instruction, setInstruction] = useState(() => getSfInitialCopy().text("/source_ac67a6513a442c3b1864a0d8"))
  const [run, setRun] = useState<LoadedRun | null>(null)
  const [draft, setDraft] = useState<NarrativeAnnotationProposalV1 | null>(null)
  const [runs, setRuns] = useState<Array<{ id: number; status: string }>>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useSfProjectMessageState('')
  const names = useMemo(() => new Map(entries.map(entry => [entry.documentId, entry.title])), [entries])
  const targets = useMemo(() => [...new Map(entries.filter(entry => REGISTRY_BY_NAME.get(entry.tableName)?.worldSemantic?.projector)
    .map(entry => [entry.tableName + ':' + entry.documentId, entry])).entries()], [entries])
  const targetEntry = targets.find(([key]) => key === target)?.[1]
  const dirty = !!run?.candidate?.proposal && canonicalNarrativeJsonV1(draft) !== canonicalNarrativeJsonV1(run.candidate.proposal)
  const reviewable = run?.snapshot.projection.state === 'awaiting_confirmation' && !run.staleReason
  const edit = useCallback((loaded: LoadedRun | null) => { setRun(loaded); setDraft(loaded?.candidate?.proposal ? structuredClone(loaded.candidate.proposal) : null) }, [])
  const refresh = useCallback(async (current: WorkspaceScope, runId?: number,
    preserveDraft?: { runId: number; candidateHash: string | undefined }) => {
    const list = await listNarrativeAnnotationRunsV1(current)
    setRuns(list)
    const id = runId ?? list.find(row => ['running', 'paused', 'awaiting_confirmation'].includes(row.status))?.id
    const loaded = id ? await readNarrativeAnnotationRunV1(current, id) : null
    if (loaded && preserveDraft?.runId === loaded.snapshot.run.id
      && preserveDraft.candidateHash === loaded.candidate?.candidateHash) setRun(loaded)
    else edit(loaded)
  }, [edit])
  useEffect(() => {
    let active = true
    setRun(null); setDraft(null); setEntries([]); setSelected([]); setTarget(''); setScope(null)
    void (async () => {
      const current = await resolveScopeLike(project.id!)
      const library = await buildRagLibrary({ projectId: current.projectId, scope: current, worldGroupId: groupId })
      const available = library.filter(entry => entry.enabled && REGISTRY_BY_NAME.get(entry.tableName)?.worldSemantic)
      if (!active) return
      setScope(current); setEntries(available)
      await refresh(current)
    })().catch(error => { if (active) setMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : String(error))) })
    return () => { active = false }
  }, [project.id, project.activeWorkId, project.activeWorldId, groupId, refresh, setMessage])
  const act = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true); setMessage('')
    try { await action() }
    catch (error) {
      setMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : String(error)))
      // A failed validation must keep the author's unsaved correction. A failed
      // generation must still reveal its persisted unknown-call run.
      if (scope) await refresh(scope, run?.snapshot.run.id, run ? {
        runId: run.snapshot.run.id, candidateHash: run.candidate?.candidateHash,
      } : undefined).catch(() => {})
    }
    finally { setBusy(false) }
  }
  const generate = () => act(async () => {
    if (!scope || !targetEntry) return
    if (!isAIConfigReady(config)) throw getAIConfigRequiredError(config)
    const work = await db.works.get(scope.workId)
    if (!work) throw new SfProjectCopyError("/source_f760417032fa9e171ca64c59", '当前作品不存在')
    const generated = await generateNarrativeAnnotationCandidateV1({ scope, aiConfig: config, instruction,
      selection: { table: targetEntry.tableName, sourceUid: targetEntry.documentId,
        owner: { kind: 'work', workCode: work.code }, entryKeys: selected } })
    await refresh(scope, generated.snapshot.run.id)
    setMessage(new SfProjectCopyText("/source_6fd3510bbeebdca5f5eb6a76", '候选已保存。核对原文和修改内容后，再确认写入。'))
  })
  return <section className="mx-auto max-w-4xl space-y-5 p-6" aria-label={sfProjectCopy.text("/source_d2c683883871a9676bc2e96d")}>
    <div className="flex items-center justify-between gap-3"><h1 className="text-lg font-semibold"><SfProjectMessage id="/source_7b86e7d115692fac71d0d623" /></h1><button className={button} onClick={onBack} disabled={busy}><SfProjectMessage id="/source_48032e478751ee34683241a9" /></button></div>
    <p className="text-sm text-text-muted"><SfProjectMessage id="/source_45fa9429f59f320eb90da784" /></p>
    {message && <p role="status" className="rounded border border-border p-3 text-sm whitespace-pre-wrap">{message}</p>}
    {runs.length > 0 && <label className="block text-sm"><SfProjectMessage id="/source_2362f5005d4698eed0c66130" params={{p0: (<select className={control} value={run?.snapshot.run.id ?? ''} disabled={busy}
      onChange={event => void act(async () => { if (scope) await refresh(scope, Number(event.target.value)) })}>
      <option value="" disabled><SfProjectMessage id="/source_70c00c891230dae5e0797458" /></option>{runs.map(item => <option value={item.id} key={item.id}><SfProjectMessage id="/source_d215805fa582424fd478e913" params={{p0: (item.id), p1: (({ completed: sfDisplayCopy.text("/source_682f63b31ebf5287eab6f67f"), cancelled: sfDisplayCopy.text("/source_b6719689189554a458cc745a"), awaiting_confirmation: sfDisplayCopy.text("/source_7bf25421c6df4ad7e2aaf246"), paused: getSfPanelCopy().text("/source_2c93c5f8368c2f8af59e4502"), running: getSfPanelCopy().text("/source_f9a2dd40318078b2ad027717") } as Record<string, string>)[item.status] ?? getSfHelperCopy().text("/source_f7880145199550cbed919277"))}} /></option>)}
    </select>)}} /></label>}
    {run && <article className="space-y-4 rounded border border-border p-4">
      <h2 className="font-medium">{run.candidate ? getSfPanelCopy().text("/source_899e08903b10017df42aa614", {p0: run.candidate.revision}) : <SfProjectMessage2 id="/source_4428978835d70ec5fb126bbf" />}</h2>
      <p className="text-sm text-text-muted">{run.staleReason ? <SfProjectMessage2 id="/source_adafe422f22be9525469b7f8" />
        : reviewable ? <SfProjectMessage2 id="/source_be47ad9ddbb80959f92b08b2" /> : run.needsReverification ? <SfProjectMessage2 id="/source_6f69dcebc8ffe7dfb780c3f4" />
        : run.snapshot.projection.state === 'completed' ? <SfProjectMessage2 id="/source_72f60266f745e5164d9c1d4d" /> : <SfProjectMessage2 id="/source_89caaa4978bb84a21078bbd4" />}</p>
      <details><summary className="cursor-pointer text-sm"><SfProjectMessage id="/source_cc78fc7339ef80cb94bacd52" /></summary><div className="space-y-3 py-3">
        {run.state.baseline.originalFields.map(field => <blockquote key={field.key} className="whitespace-pre-wrap border-l border-border pl-3 text-sm"><strong>{names.get(field.sourceUid) ?? <SfProjectMessage3 id="/source_bdef2fb796f2e8cc7663f120" />}</strong><p>{field.text}</p></blockquote>)}
      </div></details>
      {run.state.baseline.targetState && <details><summary className="cursor-pointer text-sm"><SfProjectMessage id="/source_839e26b2ff8a27f4c532ed33" /></summary>
        <p className="py-2 text-xs text-text-muted"><SfProjectMessage id="/source_4e7c6674da9bce9fe2280971" /></p>
        <div className="space-y-3 py-3">{Object.entries(run.state.baseline.targetState.annotations).map(([field, value]) =>
          <ProposalValue key={field} value={value} name={field} path={field} names={names} disabled readOnly change={() => {}}/>)}
          {!Object.keys(run.state.baseline.targetState.annotations).length && <p className="text-sm text-text-muted"><SfProjectMessage id="/source_3fcf66114cc149ec5054695e" /></p>}
        </div>
      </details>}
      {draft && <div className="space-y-3">{Object.entries(draft.annotations).map(([field, value]) => <div key={field} className="space-y-2">
        <ProposalValue value={value} name={field} path={field} names={names} disabled={busy || !reviewable}
          change={next => setDraft({ ...draft, annotations: { ...draft.annotations, [field]: next } })}/>
        <button className="text-xs text-rose-400" disabled={busy || !reviewable} onClick={() => { const annotations = { ...draft.annotations }; delete annotations[field]; setDraft({ ...draft, annotations }) }}><SfProjectMessage id="/source_3050245c53e86ebfccf078ed" /></button>
      </div>)}
      {draft.clearFields.length > 0 && <p className="text-sm text-amber-300"><SfProjectMessage id="/source_2b9c9c9db9b7750736c770bf" params={{p0: (draft.clearFields.map(field => LABELS[field] ?? sfDisplayCopy2.text("/source_508bf3307053298f697c510b")).join('、'))}} /></p>}
      </div>}
      {run.candidate?.artifact.issues.map((issue, index) => <p key={index} className="text-sm text-amber-300">{issue.message}</p>)}
      <details><summary className="cursor-pointer text-sm"><SfProjectMessage id="/source_b95ef07806d7b391398e0d3d" /></summary><p className="py-2 text-xs text-text-muted"><SfProjectMessage id="/source_e54a9e87b923046a57038b62" params={{p0: (run.state.model.model), p1: (run.state.calls.length), p2: (run.state.context.catalogReadRestarts ?? 0)}} /></p>
        {run.state.calls.map(call => <pre key={call.index} className="whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs">{call.output ?? <SfProjectMessage2 id="/source_c5f629b012b352a6f7e38d1d" />}</pre>)}
      </details>
      <div className="flex flex-wrap gap-2">
        {run.needsReverification && !run.staleReason && <button className={button} disabled={busy} onClick={() => void act(async () => {
          await adoptNarrativeAnnotationCandidateV1({ scope: scope!, runId: run.snapshot.run.id, candidateHash: run.candidate!.candidateHash })
          await refresh(scope!, run.snapshot.run.id); setMessage(new SfProjectCopyText("/source_9005bb4cfa33f4b3f80f6891", '已核验恢复后的内容，原采纳内容没有重写。'))
        })}><SfProjectMessage id="/source_1d5f5ba98a1c28af29f67295" /></button>}
        {reviewable && <><button className={button} disabled={busy || !dirty || !draft} onClick={() => void act(async () => {
          await reviseNarrativeAnnotationCandidateV1({ scope: scope!, runId: run.snapshot.run.id, expectedCandidateHash: run.candidate!.candidateHash, draft: canonicalNarrativeJsonV1(draft) })
          await refresh(scope!, run.snapshot.run.id); setMessage(new SfProjectCopyText("/source_a460063803796ae87f8350ea", '修改已保存并通过校验，请确认这一版本。'))
        })}><SfProjectMessage id="/source_40bb9312d35ca27da9bc17b8" /></button>
        <button className={button + ' bg-emerald-600/20'} disabled={busy || dirty || !run.candidate || !creativeArtifactCanAdoptV1(run.candidate.artifact)} onClick={() => void act(async () => {
          await adoptNarrativeAnnotationCandidateV1({ scope: scope!, runId: run.snapshot.run.id, candidateHash: run.candidate!.candidateHash })
          await refresh(scope!, run.snapshot.run.id); setMessage(new SfProjectCopyText("/source_5e79f1c4c118322de3ad676d", '已确认并写入原领域记录，节点和分步骤将读取同一份注释。'))
        })}><SfProjectMessage id="/source_ec65fa853f07447b47803434" /></button>
        <button className={button} disabled={busy} onClick={() => void act(async () => {
          await rejectNarrativeAnnotationCandidateV1({ scope: scope!, runId: run.snapshot.run.id, candidateHash: run.candidate!.candidateHash }); await refresh(scope!); setMessage(new SfProjectCopyText("/source_70734a37da6f71ffeb4aa1bd", '已拒绝，原记录未改变。'))
        })}><SfProjectMessage4 id="/source_13ae3a4b172ec6f80a189381" /></button></>}
        {(['running', 'paused'].includes(run.snapshot.projection.state) || (run.staleReason && run.snapshot.projection.state === 'awaiting_confirmation')) && <button className={button} disabled={busy} onClick={() => void act(async () => {
          await abandonNarrativeAnnotationRunV1({ scope: scope!, runId: run.snapshot.run.id }); await refresh(scope!); setMessage(new SfProjectCopyText("/source_0c5ca3fada25e3211a96a340", '已放弃此次运行。原始响应和来源记录仍可查看。'))
        })}><SfProjectMessage id="/source_31bee8690113f242b3b7b9f5" /></button>}
        {!['running', 'paused', 'awaiting_confirmation'].includes(run.snapshot.projection.state) && <button className={button} disabled={busy} onClick={() => edit(null)}><SfProjectMessage id="/source_73cad70c1db079bfa2aa9131" /></button>}
      </div>
    </article>}
    {!run && <div className="space-y-4 rounded border border-border p-4">
      <label className="block text-sm"><SfProjectMessage id="/source_bd3ef35282dd90becca6c40e" params={{p0: (<select className={control} value={target} disabled={busy} onChange={event => {
        const key = event.target.value, entry = targets.find(([value]) => value === key)?.[1]; setTarget(key)
        setSelected(entry ? entries.filter(item => item.documentId === entry.documentId).map(item => item.key) : [])
      }}><option value=""><SfProjectMessage id="/source_37c9f80bf3b1ae5a8770eae6" /></option>{targets.map(([key, entry]) => <option value={key} key={key}>{ragLibrarySourceLabelForDisplay(entry, lang)} · {entry.title}</option>)}</select>)}} /></label>
      <fieldset className="max-h-64 overflow-auto space-y-2"><legend className="mb-2 text-sm"><SfProjectMessage id="/source_971f2ccce765fcdac6942e4f" /></legend>
        {entries.map(entry => <label key={entry.key} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={selected.includes(entry.key)} disabled={busy}
          onChange={event => setSelected(event.target.checked ? [...selected, entry.key] : selected.filter(key => key !== entry.key))}/><span>{entry.title} · {ragLibraryFieldLabelForDisplay(entry, lang)}</span></label>)}
        {!entries.length && <p className="text-sm text-text-muted"><SfProjectMessage id="/source_3d9f6850b0d32ea1a82c2382" /></p>}
      </fieldset>
      <p className="text-xs text-text-muted"><SfProjectMessage id="/source_0506d852cb26e875dcfeca3c" /></p>
      <label className="block text-sm"><SfProjectMessage id="/source_80c1a2f8b12b375b7f01cf51" params={{p0: (<textarea className={control} rows={3} maxLength={4000} value={instruction} disabled={busy} onChange={event => setInstruction(event.target.value)}/>)}} /></label>
      <button className={button} disabled={busy || !scope || !targetEntry || !selected.length || !instruction.trim()} onClick={() => void generate()}>{busy ? <SfProjectMessage2 id="/source_6ede16a743197cb30c3910ae" /> : <SfProjectMessage2 id="/source_4d6389985d828c2d06f4b7a1" />}</button>
    </div>}
  </section>
}
