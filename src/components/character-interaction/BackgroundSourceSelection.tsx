import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {useEffect, useState} from 'react'
import type {WorkspaceScope} from '../../lib/types'
import type {ChatAuthoringSettings} from '../../lib/character-interaction/authoring-contract'
import {loadChatBackgroundOptionsV1} from '../../lib/character-interaction/background-source'

export const CHAT_BACKGROUND_LABELS: Record<string, string> = {
  entity: '地点与设定', relation: '人物关系', event: '事件', assertion: '事实', disclosure: '揭示',
  location: '地点', 'codex-entry': '百科与组织', 'character-relation': '人物关系', 'story-core': '故事设定',
  'story-arc': '故事线', 'storyline-progress': '故事进展', worldview: '世界观', geography: '地理', history: '历史',
  'world-rules': '世界规则', 'power-system': '力量体系', 'cultivation-system': '修炼体系', 'historical-event': '历史事件',
  'outline-node': '大纲', 'detailed-outline': '场景细纲', chapter: '正文', foreshadow: '伏笔',
}

export default function BackgroundSourceSelection(props: {
  scope: WorkspaceScope; worldReleaseId: number | null; settings: ChatAuthoringSettings; disabled: boolean
  onChange: (keys: string[]) => void
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const {projectId, worldId, workId} = props.scope
  const [options, setOptions] = useState<Awaited<ReturnType<typeof loadChatBackgroundOptionsV1>>>([])
  const [error, setError] = useSfProjectMessageState(''), [loading, setLoading] = useState(false), [query, setQuery] = useState(''), [limit, setLimit] = useState(40)
  useEffect(() => {
    let active = true
    setOptions([]); setError(''); setQuery(''); setLimit(40); setLoading(!!props.worldReleaseId)
    if (props.worldReleaseId) void loadChatBackgroundOptionsV1({projectId, worldId, workId}, props.worldReleaseId)
      .then(rows => {if (active) setOptions(rows)})
      .catch(reason => {if (active) setError(preserveSfProjectMessage(reason, reason instanceof Error ? reason.message : String(reason)))})
      .finally(() => {if (active) setLoading(false)})
    return () => {active = false}
  }, [projectId, worldId, workId, props.worldReleaseId, setError])
  if (props.settings.version === 1) return <p><SfProjectMessage id="/source_3297248f1c918beca9e90445" /></p>
  const selected = props.settings.backgroundResourceKeys ?? []
  const shown = options.filter(option => `${option.label} ${CHAT_BACKGROUND_LABELS[option.resourceKind] ?? '世界资料'}`.includes(query.trim()))
  return <details className="mt-5 space-y-3 rounded border border-border p-3" data-testid="chat-background-selection">
    <summary className="cursor-pointer"><SfProjectMessage id="/source_1e9fda4fb1fae1243cbbd9fd" params={{p0: (selected.length)}} /></summary>
    <p className="text-sm text-text-muted"><SfProjectMessage id="/source_4e10425a84a8715732141efd" /></p>
    {loading && <p role="status"><SfProjectMessage id="/source_fefb31a4b4e0c92128d773d7" /></p>}
    {error && <p role="alert" className="text-danger">{error}</p>}
    {!props.worldReleaseId && <p><SfProjectMessage id="/source_7b123df348a0352c7faf7963" /></p>}
    {!!options.length && <>
      <label className="block text-sm"><SfProjectMessage id="/source_32eddb1f6e7afecda97c83e5" params={{p0: (<input aria-label={sfProjectCopy.text("/source_f06cee4c8dec5a4647e9ddf8")} value={query} onChange={event => {setQuery(event.target.value); setLimit(40)}} className="mt-1 w-full" />)}} /></label>
      <div className="space-y-2">{shown.slice(0, limit).map(option => <label key={option.resourceKey} className="flex items-start gap-2 break-words text-sm">
        <input type="checkbox" aria-label={sfProjectCopy2.text("/source_9ae7318b1414e40fca28e737", {p0: (`${(option.label)}`)})} checked={selected.includes(option.resourceKey)} disabled={props.disabled || !selected.includes(option.resourceKey) && selected.length >= 128}
          onChange={event => props.onChange(event.target.checked ? [...selected, option.resourceKey] : selected.filter(key => key !== option.resourceKey))} />
        <span>{option.label}<span className="ml-2 text-xs text-text-muted">{CHAT_BACKGROUND_LABELS[option.resourceKind] ?? <SfProjectMessage2 id="/source_827e4fd8281d531291b850f8" />}</span></span>
      </label>)}</div>
      {!shown.length && <p><SfProjectMessage id="/source_8f297a76a9389cc82021787a" /></p>}
      {shown.length > limit && <button type="button" className="lf-action" onClick={() => setLimit(limit + 40)}><SfProjectMessage id="/source_58c2c1eb996421a36f563887" /></button>}
    </>}
    {!!props.worldReleaseId && !loading && !error && !options.length && <p><SfProjectMessage id="/source_ba63e333e9f3d922ccbf46ec" /></p>}
    <p className="text-xs text-text-muted"><SfProjectMessage id="/source_d7cae213a02458c031cccdfc" /></p>
  </details>
}
