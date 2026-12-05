import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import { useEffect, useRef, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { ChatAuthoringDraftV1, ChatAuthoringSettings } from '../../lib/character-interaction/authoring-contract'
import { confirmChatSourceReviewV1, loadChatSourceProjectionV1 } from '../../lib/character-interaction/draft-service'
import { chatProjectionResourcesV1, readPreparedChatSourceProjectionViewV1, type ChatSourceClassificationV1, type ChatSourceFragmentV1, type ChatSourceProjectionDraftV1 } from '../../lib/character-interaction/source-projection'
import {getChatBackgroundLabels} from './BackgroundSourceSelection'
import { FIELD_BY_TARGET } from '../../lib/registry/field-registry'
import { MORAL_AXIS_LABELS, ORDER_AXIS_LABELS, ROLE_WEIGHT_LABELS } from '../../lib/character/character-axes'
import SourceSuggestions from './SourceSuggestions'
import RoleProfiles from './RoleProfiles'
import SourceUnits from './SourceUnits'

const PURPOSES = {identity: '身份与价值观', motivation: '目标与顾虑', voice: '语言与举止', knowledge: '事实与经历'} as const
const VISIBILITY = {unclassified: '待分类，暂不使用', public: '所有参与者知道', participants: '仅指定参与者知道', 'author-only': '仅作者掌握', discoverable: '暂时无人知道，允许调查发现'} as const
const FIELD_LABELS: Record<string, string> = {
  canonicalLabel: '姓名', aliases: '别名', entityType: '资料类型', modality: '事实状态',
  authority: '确认依据', evidence: '来源证据', closure: '相关资料', supportingAtoms: '相关事实',
  voice: '说话方式', roleWeight: '人物地位', moralAxis: '道德立场', orderAxis: '秩序立场',
  ...Object.fromEntries((FIELD_BY_TARGET.get('characters') ?? []).filter(field => field.labels?.length).map(field => [field.field, field.labels![0]])),
}
const fieldName = (pointer: string) => pointer.replace(/^\/atom\//, '/').slice(1).replace(/~1/g, '/').replace(/~0/g, '~')
const BACKGROUND_FIELDS: Record<string, string> = {...FIELD_LABELS, canonicalLabel: '名称', name: '名称', title: '标题', description: '说明', summary: '概述', content: '正文', label: '关系称谓', relationType: '关系类型', isBidirectional: '双向关系', stages: '发展阶段', globalNote: '总体规则', entries: '规则条目', customNodes: '自定义规则', mainPlot: '主线安排', subPlots: '支线安排', logline: '故事梗概', theme: '主题', centralConflict: '核心矛盾', plotPattern: '情节模式'}
const NESTED_FIELDS: Record<string, string> = {name: '名称', title: '标题', description: '说明', content: '正文', label: '名称', hints: '提示', historicalAnchors: '历史依据', fictionalAdaptations: '架空设定', priority: '冲突优先级'}
function passageLabel(fragment: ChatSourceFragmentV1, fragments: ChatSourceFragmentV1[], background = false): string {
  const path = fragment.pointer.slice(1).split('/').map(key => key.replace(/~1/g, '/').replace(/~0/g, '~'))
  if (path[0] === 'atom' && path.length > 1) path.shift()
  const labels = background ? BACKGROUND_FIELDS : FIELD_LABELS
  const label = path.map((key, index) => {
    const names = index === 0 ? labels : NESTED_FIELDS
    return Object.prototype.hasOwnProperty.call(names, key) ? names[key] : key
  }).join(' · ')
  if (!fragment.textRange) return label
  const passages = fragments.filter(f => f.resourceKey === fragment.resourceKey && f.pointer === fragment.pointer)
  return `${label}（片段 ${passages.findIndex(f => f.fragmentKey === fragment.fragmentKey) + 1}/${passages.length}）`
}
function readableValue(pointer: string, valueJson: string): string {
  const value: unknown = JSON.parse(valueJson)
  const enums: Record<string, Record<string, string>> = {moralAxis: MORAL_AXIS_LABELS, orderAxis: ORDER_AXIS_LABELS, roleWeight: ROLE_WEIGHT_LABELS,
    modality: {established: '已确立事实', belief: '人物信念', intent: '作者安排', hypothesis: '假设'},
    entityType: {character: '人物', location: '地点', 'codex-entry': '百科条目', 'world-group': '世界分组'}}
  return typeof value === 'string' ? enums[fieldName(pointer)]?.[value] ?? value : JSON.stringify(value, null, 2)
}

export default function SourceReview(props: {
  scope: WorkspaceScope
  draft: ChatAuthoringDraftV1
  settings: ChatAuthoringSettings
  dirty: boolean
  onConfirmed: () => void
}) {
  const backgroundLabels=getChatBackgroundLabels()
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const canAuthor = evaluateCurrentProductEntryV1('upper.character-interaction').enterable
  const [projection, setProjection] = useState<ChatSourceProjectionDraftV1 | null>(null)
  const [decisions, setDecisions] = useState<ChatSourceClassificationV1[]>([])
  const [viewer, setViewer] = useState('player')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const [suggestionKeys, setSuggestionKeys] = useState<string[]>([])
  const generation = useRef({value: 0}).current
  useEffect(() => { generation.value++; setProjection(null); setDecisions([]); setSuggestionKeys([]); setError(''); setViewer('player'); setBusy(false)
    return () => { generation.value++ }
  }, [generation, props.scope.workId, props.draft.revision, setError])
  const load = async () => {
    const ticket = ++generation.value
    setBusy(true); setError('')
    try {
      const next = await loadChatSourceProjectionV1(props.scope, props.draft.revision)
      const saved = props.settings.version !== 1 && props.settings.sourceReview?.projectionHash === next.projectionHash ? props.settings.sourceReview : null
      if (saved) readPreparedChatSourceProjectionViewV1({draft: next, review: saved, viewerKey: 'player'})
      const savedDecisions = new Map(saved?.classifications.map(row => [row.fragmentKey, row]))
      const nextDecisions = chatProjectionResourcesV1(next).flatMap(c => c.fragments.map(fragment => savedDecisions.get(fragment.fragmentKey) ?? ({
        projectionHash: next.projectionHash, fragmentKey: fragment.fragmentKey,
        purpose: 'knowledge' as const, visibility: 'unclassified' as const, audienceKeys: [],
      })))
      readPreparedChatSourceProjectionViewV1({draft: next, review: {projectionHash: next.projectionHash, classifications: nextDecisions}, viewerKey: 'player'})
      if (ticket !== generation.value) return
      setProjection(next); setDecisions(nextDecisions); setSuggestionKeys([])
    } catch (reason) { if (ticket === generation.value) setError(preserveSfProjectMessage(reason, reason instanceof Error ? reason.message : String(reason))) }
    finally { if (ticket === generation.value) setBusy(false) }
  }
  const change = (fragmentKey: string, patch: Partial<ChatSourceClassificationV1>) => {
    setDecisions(rows => rows.map(row => {
      if (row.fragmentKey !== fragmentKey) return row
      const next = {...row, ...patch}
      if (!next.discovery) delete next.discovery
      if (!['participants', 'discoverable'].includes(next.visibility)) delete next.discovery
      if (next.visibility === 'discoverable' && !next.discovery) {
        next.purpose = 'knowledge'
        next.discovery = {actorKeys: projection?.characters.slice(0, 1).map(c => c.resourceKey) ?? [], condition: '', prerequisiteFragmentKeys: []}
      }
      if (next.discovery) next.discovery = {...next.discovery, actorKeys: next.discovery.actorKeys.filter(key => !next.audienceKeys.includes(key))}
      return next
    }))
  }
  const saveReview = async () => {
    if (!projection) return
    const ticket = ++generation.value
    setBusy(true); setError('')
    try {
      await confirmChatSourceReviewV1(props.scope, props.draft.revision, {projectionHash: projection.projectionHash, classifications: decisions})
      if (ticket !== generation.value) return
      setProjection(null)
      props.onConfirmed()
    } catch (reason) { if (ticket === generation.value) setError(preserveSfProjectMessage(reason, reason instanceof Error ? reason.message : String(reason))) }
    finally { if (ticket === generation.value) setBusy(false) }
  }
  const disabled = busy || props.dirty
  const discoveryEnabled = props.settings.version === 3 && !!props.settings.narrative.permissions.maxDiscoveriesPerSituation
  const decisionsByKey = new Map(decisions.map(row => [row.fragmentKey, row]))
  const audiences = [{key: 'player', name: '玩家'}, ...(projection?.characters.map(c => ({key: c.resourceKey, name: c.label})) ?? [])]
  const suggestionActors = (projection?.characters ?? []).map(character => {
    let knownFragmentKeys: string[] | null = null
    if (projection && props.settings.version !== 1 && props.settings.sourceReview) {
      try {knownFragmentKeys = readPreparedChatSourceProjectionViewV1({draft: projection, review: props.settings.sourceReview, viewerKey: character.resourceKey}).map(fragment => fragment.fragmentKey)}
      catch { /* Stale or incomplete decisions cannot authorize actor-scoped reading. */ }
    }
    return {key: character.resourceKey, label: character.label, knownFragmentKeys}
  })
  let preview: ReturnType<typeof readPreparedChatSourceProjectionViewV1> = [], previewIssue = ''
  if (projection) try {preview = readPreparedChatSourceProjectionViewV1({draft: projection, review: {projectionHash: projection.projectionHash, classifications: decisions}, viewerKey: viewer})}
  catch (reason) {previewIssue = (reason instanceof Error ? reason.message : String(reason)).replace(/^\[chat-source-projection\] /, '')}
  return <section className="mt-6 space-y-3 border-t border-border pt-4" aria-label={sfProjectCopy.text("/source_d5dae115ba1f62f741b842a4")}>
    <h4><SfProjectMessage id="/source_4b1324090c979f25459bcbe4" /></h4>
    <p><SfProjectMessage id="/source_7ea32af4073c6eb7e57e42cf" /></p>
    <p><SfProjectMessage id="/source_3d8732c88f8ac3234a80a376" /></p>
    <p><SfProjectMessage id="/source_0c8f08c62edb2f161930fa20" /></p>
    {discoveryEnabled && <p><SfProjectMessage id="/source_a4cfa2c479325a6192685a22" /></p>}
    <p><SfProjectMessage id="/source_b86331d240fe68b5b5e166f8" /></p>
    <p><SfProjectMessage id="/source_8f050615b2727e5c53144e87" /></p>
    <p>{props.settings.version === 1 ? <SfProjectMessage2 id="/source_9d702206c3ffb797510761aa" />
      : props.settings.sourceReview ? <SfProjectMessage2 id="/source_c9950533c6eac6e43568cf1d" /> : <SfProjectMessage2 id="/source_079c1c61aedeb01058651319" />}</p>
    {props.dirty && <p><SfProjectMessage id="/source_e6c46e11559f12c82c5bc339" /></p>}
    {error && <p role="alert" className="text-danger">{error}</p>}
    <button type="button" className="lf-action" disabled={disabled} onClick={() => void load()}>{busy ? <SfProjectMessage3 id="/source_049138548e538f9dbb874c4a" /> : <SfProjectMessage2 id="/source_491dde8bd8a28d8d063885da" />}</button>
    {projection && <>
      {props.settings.version === 3 && <SourceUnits scope={props.scope} revision={props.draft.revision} projection={projection} selectedKeys={suggestionKeys} disabled={disabled}
        draft={props.draft} settings={props.settings} onConfirmed={props.onConfirmed}/>}
      {props.settings.version !== 1 && <SourceSuggestions scope={props.scope} revision={props.draft.revision} projectionHash={projection.projectionHash}
        fragmentKeys={suggestionKeys} disabled={disabled} actors={suggestionActors} labels={new Map(chatProjectionResourcesV1(projection).flatMap(resource => resource.fragments.map(fragment =>
          [fragment.fragmentKey, `${resource.label} · ${passageLabel(fragment, resource.fragments, 'resourceKind' in resource)}`] as const)))}/>}
      {props.settings.version !== 1 && <RoleProfiles scope={props.scope} draft={props.draft} settings={props.settings} projection={projection}
        selectedKeys={suggestionKeys} disabled={disabled} onConfirmed={props.onConfirmed}/>}
      <div className="space-y-3">{chatProjectionResourcesV1(projection).map(character => <details key={character.resourceKey} open>
        <summary>{character.label}{'origin' in character && character.origin === 'product-private' && <span className="ml-2 text-xs text-text-muted"><SfProjectMessage id="/source_598ebc024c480451241cac90" /></span>}{projection.playerCharacter?.resourceKey === character.resourceKey && <span className="ml-2 text-xs text-text-muted"><SfProjectMessage id="/source_1e2ae2513b6b3493776eda1e" /></span>}{'resourceKind' in character && <span className="ml-2 text-xs text-text-muted">{backgroundLabels[String(character.resourceKind)] ?? <SfProjectMessage2 id="/source_eaf104cbb5de6c9f6a7c5a3a" />}</span>}</summary>
        {'relatedResourceKeys' in character && Array.isArray(character.relatedResourceKeys) && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_7c65dda0d90a8b11ad235221" params={{p0: (character.relatedResourceKeys.map(key => projection.playerCharacter?.resourceKey === key ? '玩家' : audiences.find(a => a.key === key)?.name ?? '未加入聊天的人物').join('、'))}} /></p>}
        {character.fragments.map(fragment => {
          const background = 'resourceKind' in character
          const playerCharacter = projection.playerCharacter?.resourceKey === character.resourceKey
          const label = passageLabel(fragment, character.fragments, background)
          const decision: ChatSourceClassificationV1 = decisionsByKey.get(fragment.fragmentKey) ?? {projectionHash: projection.projectionHash, fragmentKey: fragment.fragmentKey, purpose: 'knowledge', visibility: 'unclassified', audienceKeys: []}
          return <div key={fragment.fragmentKey} data-testid="chat-source-fragment" className="my-3 space-y-2 rounded border border-border p-3">
            <strong>{label}</strong>
            {props.settings.version !== 1 && <label className="ml-3 text-xs"><SfProjectMessage id="/source_562420bed2320b921646331d" params={{p0: (<input type="checkbox" aria-label={sfProjectCopy2.text("/source_80b2360a0dc2fb5a6112aebd", {p0: (`${(character.label)}`), p1: (`${(label)}`)})}
              disabled={disabled || !canAuthor || suggestionKeys.length >= 12 && !suggestionKeys.includes(fragment.fragmentKey)} checked={suggestionKeys.includes(fragment.fragmentKey)}
              onChange={e => setSuggestionKeys(keys => e.target.checked ? [...keys, fragment.fragmentKey] : keys.filter(key => key !== fragment.fragmentKey))}/>)}} /></label>}
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs">{readableValue(fragment.pointer, fragment.valueJson)}</pre>
            <div className="flex flex-wrap gap-3">
              <label><SfProjectMessage id="/source_cb62926133b7c5e11033aff5" params={{p0: (<select disabled={disabled || !canAuthor || background || !!decision.discovery} aria-label={sfProjectCopy2.text("/source_04d79afa4cb4333b01938d04", {p0: (`${(character.label)}`), p1: (`${(label)}`)})} value={decision.purpose} onChange={e => change(fragment.fragmentKey, {purpose: e.target.value as ChatSourceClassificationV1['purpose']})}>{Object.entries(PURPOSES).filter(([value]) => !playerCharacter || ['identity', 'knowledge'].includes(value)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>)}} /></label>
              <label><SfProjectMessage id="/source_6d1eb4a009b2270871a53f6f" params={{p0: (<select disabled={disabled || !canAuthor} aria-label={sfProjectCopy2.text("/source_4803f704943a534aa2372b78", {p0: (`${(character.label)}`), p1: (`${(label)}`)})} value={decision.visibility} onChange={e => change(fragment.fragmentKey, {visibility: e.target.value as ChatSourceClassificationV1['visibility'], audienceKeys: e.target.value === 'participants' ? [playerCharacter ? 'player' : background ? projection.characters[0].resourceKey : character.resourceKey] : []})}>{Object.entries(VISIBILITY).filter(([value]) => discoveryEnabled || value !== 'discoverable').map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>)}} /></label>
            </div>
            {decision.visibility === 'participants' && <div data-testid="chat-initial-audience" className="flex flex-wrap gap-3">{audiences.map(audience => <label key={audience.key}><input type="checkbox" disabled={disabled || !canAuthor || decision.audienceKeys.length === 1 && decision.audienceKeys.includes(audience.key)} checked={decision.audienceKeys.includes(audience.key)} onChange={e => change(fragment.fragmentKey, {audienceKeys: e.target.checked ? [...decision.audienceKeys, audience.key] : decision.audienceKeys.filter(key => key !== audience.key)})}/>{audience.name}</label>)}</div>}
            {discoveryEnabled && decision.visibility === 'participants' && <label><SfProjectMessage id="/source_398f0bec6732ce81dec50e37" params={{p0: (<input type="checkbox" disabled={disabled || !canAuthor || !decision.discovery && projection.characters.every(c => decision.audienceKeys.includes(c.resourceKey))} checked={!!decision.discovery} onChange={e => change(fragment.fragmentKey, {purpose: 'knowledge', discovery: e.target.checked ? {actorKeys: projection.characters.filter(c => !decision.audienceKeys.includes(c.resourceKey)).slice(0, 1).map(c => c.resourceKey), condition: '', prerequisiteFragmentKeys: []} : undefined})}/>)}} /></label>}
            {decision.discovery && <div data-testid="chat-source-discovery" className="space-y-2 rounded bg-surface-secondary p-3">
              <label className="block"><SfProjectMessage id="/source_e74ceb8cf4c9132b5fac5988" params={{p0: (<textarea aria-label={sfProjectCopy2.text("/source_197d18ccdd7dcd06cb909038", {p0: (`${(character.label)}`), p1: (`${(label)}`)})} className="w-full" disabled={disabled || !canAuthor} maxLength={2000} value={decision.discovery.condition} onChange={e => change(fragment.fragmentKey, {discovery: {...decision.discovery!, condition: e.target.value}})}/>)}} /></label>
              <p className="text-xs text-text-muted"><SfProjectMessage id="/source_e113237a4557b594704cc54e" /></p>
              <fieldset><legend><SfProjectMessage id="/source_b87d39e54f75d2d405ea720d" /></legend>{projection.characters.filter(c => !decision.audienceKeys.includes(c.resourceKey)).map(c => <label className="mr-3 inline-flex gap-1" key={c.resourceKey}><input type="checkbox" disabled={disabled || !canAuthor} checked={decision.discovery!.actorKeys.includes(c.resourceKey)} onChange={e => change(fragment.fragmentKey, {discovery: {...decision.discovery!, actorKeys: e.target.checked ? [...decision.discovery!.actorKeys, c.resourceKey] : decision.discovery!.actorKeys.filter(key => key !== c.resourceKey)}})}/>{c.label}</label>)}</fieldset>
              <fieldset className="max-h-48 overflow-auto"><legend><SfProjectMessage id="/source_1be2a7b37c6afcc89670671d" /></legend>{chatProjectionResourcesV1(projection).flatMap(resource => resource.fragments.map(item => {
                const known = decisionsByKey.get(item.fragmentKey), rule = decision.discovery!
                const selected = rule.prerequisiteFragmentKeys.includes(item.fragmentKey)
                const eligible = item.fragmentKey !== fragment.fragmentKey && known?.purpose === 'knowledge' && (known.visibility === 'public' || known.visibility === 'participants' && rule.actorKeys.every(key => known.audienceKeys.includes(key)))
                if (!eligible && !selected) return null
                return <label className="block text-sm" key={item.fragmentKey}><input type="checkbox" disabled={disabled || !canAuthor} checked={selected} onChange={e => change(fragment.fragmentKey, {discovery: {...rule, prerequisiteFragmentKeys: e.target.checked ? [...rule.prerequisiteFragmentKeys, item.fragmentKey] : rule.prerequisiteFragmentKeys.filter(key => key !== item.fragmentKey)}})}/>{resource.label} · {passageLabel(item, resource.fragments, 'resourceKind' in resource)}：{readableValue(item.pointer, item.valueJson)}{!eligible && <span className="block text-danger"><SfProjectMessage id="/source_c8c106e39518c8cabffb1903" /></span>}</label>
              }))}</fieldset>
              <p className="text-xs text-text-muted"><SfProjectMessage id="/source_f2975d4db1988700df48aeb0" /></p>
            </div>}
          </div>
        })}
      </details>)}</div>
      <details><summary><SfProjectMessage id="/source_f1e9c5baed7dcaf56cd3bcbc" /></summary><label><SfProjectMessage id="/source_bf09947d7452b19549f7e93c" params={{p0: (<select value={viewer} onChange={e => setViewer(e.target.value)}>{audiences.map(a => <option key={a.key} value={a.key}>{a.name}</option>)}</select>)}} /></label>
        {preview.length ? preview.map(fragment => <p className="whitespace-pre-wrap break-words text-xs" key={fragment.fragmentKey}>{PURPOSES[fragment.purpose]} · {passageLabel(fragment, chatProjectionResourcesV1(projection).flatMap(c => c.fragments), !!projection.background?.some(r => r.resourceKey === fragment.resourceKey))}：{readableValue(fragment.pointer, fragment.valueJson)}</p>) : <p><SfProjectMessage id="/source_3f5145ba9396f22ced31541c" /></p>}
      </details>
      {previewIssue && <p role="alert" className="text-danger"><SfProjectMessage id="/source_a9f651c18633224e22f519e6" params={{p0: (previewIssue)}} /></p>}
      <button type="button" className="lf-action lf-action-primary" disabled={disabled || !canAuthor || !!previewIssue} onClick={() => void saveReview()}><SfProjectMessage id="/source_6a08b83baf44981d3534c2c5" /></button>
    </>}
  </section>
}
