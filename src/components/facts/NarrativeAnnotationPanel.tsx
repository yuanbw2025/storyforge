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
import { buildRagLibrary } from '../../lib/retrieval/rag-library'
import { REGISTRY_BY_NAME } from '../../lib/registry/project-tables'
import { useAIConfigStore } from '../../stores/ai-config'
import { useWorldGroupStore } from '../../stores/world-group'
import { getAIConfigRequiredMessage, isAIConfigReady } from '../../lib/ai/config-readiness'
import { canonicalNarrativeJsonV1 } from '../../lib/world-engine/narrative-json'
import type { NarrativeAnnotationProposalV1 } from '../../lib/world-engine/narrative-domain-candidate'
import { creativeArtifactCanAdoptV1 } from '../../lib/agent/creative-reliability'
import { abandonNarrativeAnnotationRunV1, adoptNarrativeAnnotationCandidateV1, generateNarrativeAnnotationCandidateV1,
  listNarrativeAnnotationRunsV1, readNarrativeAnnotationRunV1, rejectNarrativeAnnotationCandidateV1,
  reviseNarrativeAnnotationCandidateV1 } from '../../lib/agent/run/narrative-annotation-durable'

type LoadedRun = Awaited<ReturnType<typeof readNarrativeAnnotationRunV1>>
const LABELS: Record<string, string> = {
  narrativeModalityV1: '内容性质', narrativeVisibilityV1: '可见范围', narrativeTimeV1: '时间', narrativeEvidenceV1: '原文证据',
  narrativeDependenciesV1: '依赖与因果', narrativeAliasesV1: '别名', narrativeEventV1: '事件', narrativeAssertionV1: '断言',
  narrativeRuleV1: '规则条件', narrativeRelationV1: '关系变化', narrativeEpistemicV1: '角色认知',
  narrativeDevelopmentsV1: '发展与承诺', narrativeDisclosuresV1: '揭示给读者', narrativeChronologyV1: '纪年',
  class: '可见范围', audienceKeys: '受众', eventType: '事件类型', participants: '参与者', entity: '角色或实体', role: '关系',
  locations: '地点', propositions: '涉及的事实', effects: '影响', communication: '消息传递', sender: '发送者', recipients: '接收者',
  channel: '传播方式', observer: '观察者', before: '先于其他事件', attitude: '认知态度', transition: '认知变化', assertedValue: '认知内容',
  value: '内容', values: '内容', sourceEvent: '来源事件', revises: '修订的旧认知', causeEvent: '导致变化的事件', target: '依赖来源',
  quote: '逐字引文', occurrence: '引文出现序号（从 0 开始）', supportRole: '证据作用', source: '证据来源', fieldPointer: '原文字段',
  occurred: '发生时间', valid: '有效时间', narratedAt: '叙述位置', disclosedAt: '揭示位置', acquiredAt: '获知时间',
  start: '起点', end: '终点', endMeaning: '终点是否明确', kind: '类型', label: '说明', timelineKey: '纪年标识', side: '相对位置',
  chapter: '章节', spanStart: '正文位置', statement: '承诺或发展内容', developmentType: '发展类型', owners: '相关角色', members: '涉及事件或事实',
  state: '进展', transitions: '推进事件', subjects: '揭示内容', polarity: '肯定或否定', preconditions: '前提',
}
const ENUMS: Record<string, Record<string, string>> = {
  narrativeModalityV1: { established: '已确立', belief: '角色信念（可能有误）', intent: '计划或意图（尚未发生）' },
  class: { unclassified: '尚未评审', 'author-only': '仅作者可见', public: '公开', restricted: '指定受众' },
  attitude: { know: '知道', believe: '相信', doubt: '怀疑', unaware: '尚不知情' },
  transition: { acquire: '获得认知', revise: '修订认知', forget: '遗忘', 'deny-awareness': '确认不知情' },
  eventType: { action: '行动', observation: '观察', communication: '消息传递' },
  supportRole: { supports: '支持', contradicts: '反驳', context: '背景' },
  endMeaning: { known: '终点已知', open: '持续有效', unknown: '终点未知' },
  polarity: { positive: '肯定', negative: '否定' },
  developmentType: { thread: '线索', goal: '目标', conflict: '冲突', commitment: '承诺', foreshadow: '伏笔' },
  state: { open: '未展开', advancing: '推进中', blocked: '受阻', resolved: '已解决', fulfilled: '已兑现', abandoned: '已放弃' },
}
const HIDDEN_KEYS = new Set(['semanticSubKey', 'policyVersion', 'evidenceKey', 'evidenceKeys', 'resolutionEvidenceKeys', 'subKey'])
const control = 'w-full rounded border border-border bg-bg-base px-2 py-1.5 text-sm text-text-primary'
const button = 'rounded border border-border px-3 py-1.5 text-sm disabled:opacity-40'

function ProposalValue({ value, name, path, names, disabled, readOnly = false, change }: {
  value: unknown; name: string; path: string; names: Map<string, string>; disabled: boolean; readOnly?: boolean; change: (next: unknown) => void
}) {
  const label = LABELS[name] ?? '属性'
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
    ? { supports: '支持', contradicts: '反驳', 'derived-from': '推导自', causes: '导致', requires: '需要' } : ENUMS[name]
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
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()

  const config = useAIConfigStore(state => state.config)
  const groupId = useWorldGroupStore(state => state.activeGroupId)
  const [scope, setScope] = useState<WorkspaceScope | null>(null)
  const [entries, setEntries] = useState<RagLibraryEntry[]>([])
  const [target, setTarget] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [instruction, setInstruction] = useState('区分事实、角色认知和计划；只补充有原文证据的注释，不推测日期或因果。')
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
    if (!isAIConfigReady(config)) throw new Error(getAIConfigRequiredMessage(config))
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
      <option value="" disabled><SfProjectMessage id="/source_70c00c891230dae5e0797458" /></option>{runs.map(item => <option value={item.id} key={item.id}><SfProjectMessage id="/source_d215805fa582424fd478e913" params={{p0: (item.id), p1: (({ completed: sfDisplayCopy.text("/source_682f63b31ebf5287eab6f67f"), cancelled: sfDisplayCopy.text("/source_b6719689189554a458cc745a"), awaiting_confirmation: sfDisplayCopy.text("/source_7bf25421c6df4ad7e2aaf246"), paused: '需要处理', running: '未完成' } as Record<string, string>)[item.status] ?? '未完成')}} /></option>)}
    </select>)}} /></label>}
    {run && <article className="space-y-4 rounded border border-border p-4">
      <h2 className="font-medium">{run.candidate ? '候选版本 ' + run.candidate.revision : <SfProjectMessage2 id="/source_4428978835d70ec5fb126bbf" />}</h2>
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
      {draft.clearFields.length > 0 && <p className="text-sm text-amber-300"><SfProjectMessage id="/source_2b9c9c9db9b7750736c770bf" params={{p0: (draft.clearFields.map(field => LABELS[field] ?? '注释').join('、'))}} /></p>}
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
      }}><option value=""><SfProjectMessage id="/source_37c9f80bf3b1ae5a8770eae6" /></option>{targets.map(([key, entry]) => <option value={key} key={key}>{entry.sourceLabel} · {entry.title}</option>)}</select>)}} /></label>
      <fieldset className="max-h-64 overflow-auto space-y-2"><legend className="mb-2 text-sm"><SfProjectMessage id="/source_971f2ccce765fcdac6942e4f" /></legend>
        {entries.map(entry => <label key={entry.key} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={selected.includes(entry.key)} disabled={busy}
          onChange={event => setSelected(event.target.checked ? [...selected, entry.key] : selected.filter(key => key !== entry.key))}/><span>{entry.title} · {entry.fieldLabel}</span></label>)}
        {!entries.length && <p className="text-sm text-text-muted"><SfProjectMessage id="/source_3d9f6850b0d32ea1a82c2382" /></p>}
      </fieldset>
      <p className="text-xs text-text-muted"><SfProjectMessage id="/source_0506d852cb26e875dcfeca3c" /></p>
      <label className="block text-sm"><SfProjectMessage id="/source_80c1a2f8b12b375b7f01cf51" params={{p0: (<textarea className={control} rows={3} maxLength={4000} value={instruction} disabled={busy} onChange={event => setInstruction(event.target.value)}/>)}} /></label>
      <button className={button} disabled={busy || !scope || !targetEntry || !selected.length || !instruction.trim()} onClick={() => void generate()}>{busy ? <SfProjectMessage2 id="/source_6ede16a743197cb30c3910ae" /> : <SfProjectMessage2 id="/source_4d6389985d828c2d06f4b7a1" />}</button>
    </div>}
  </section>
}
