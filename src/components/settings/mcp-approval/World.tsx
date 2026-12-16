import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { useTranslation } from '../../../i18n'
import { projectCopyTranslator } from '../../../i18n/project-copy'
import { atlasLayerLabels, atlasStyleLabels, atlasSymbolLabels } from '../../../i18n/atlas-copy'
import type { McpApproval } from '../../../lib/storyforge-mcp/application'
import { WORLD_PACKAGE_USES } from '../../../lib/types/world-sharing'
import type { AtlasLayers } from '../../../lib/world-map/atlas/layers'
import { WORLD_USE_NAMES } from './labels'

export function AtlasConsent({ atlas }: { atlas: NonNullable<McpApproval['atlas']> }) {
  const { lang } = useTranslation()
  const copy = projectCopyTranslator(lang)
  const labels = atlasLayerLabels(lang)
  const changes = Object.entries(atlas.layers ?? {}) as [keyof AtlasLayers, boolean][]
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{atlasStyleLabels(lang)[atlas.style]} · {atlasSymbolLabels(lang)[atlas.symbols]}</p>
    <p>{atlas.artworkState === 'stale'
      ? copy.text('/source_bc95b4693b45f7d31234a75a')
      : atlas.geometry === 'saved-reference'
      ? copy.text('/source_06917f9dcf1e11af7b9bb7ec')
      : copy.text('/source_2f157ef227d85a336a82e216')}</p>
    {atlas.artHash
      ? <p className="break-all">{atlas.artworkState === 'stale'
        ? copy.text('/source_f10da13791275ba9bac7c83f') : atlas.artworkState === 'temporary'
          ? copy.text('/source_97326505402b139c9fce65dc')
          : copy.text('/source_4c96c98727076c150d8ef956')} <code>{atlas.artHash}</code></p>
      : <p>{copy.text('/source_cc1791198d96975f65eaf083')}</p>}
    {atlas.textScale != null && <p>{copy.text('/source_c5e9cfbf0797a42fe891e723')} · {Math.round(atlas.textScale * 100)}%</p>}
    {!!changes.length && <ul>{changes.map(([layer, shown]) => <li key={layer}>
      {labels[layer]} · {shown ? copy.text('/source_af70a5930949b6663f24d41c') : copy.text('/source_a5dc22b98310cb22d9764d24')}
    </li>)}</ul>}
  </div>
}

export function WorldPackageConsent({ declaration, zh }: { declaration: NonNullable<McpApproval['sharing']>; zh: boolean }) {
  return <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
    <p>{<SfProjectMessage id="/source_60f7e8b8869c6ddca0cde554" />} · {declaration.authorName}</p>
    <p>{zh ? <SfProjectMessage2 id="/source_fb0950a39b0dc7e80554b10b" /> : 'Attribution'} · {declaration.attribution}</p>
    <p>{<SfProjectMessage id="/source_2e1ad00d88a33ad10fac47d2" />} · {declaration.license}</p>
    <ul>{WORLD_PACKAGE_USES.map(use => <li key={use}>
      {zh ? WORLD_USE_NAMES[use] : use} · {declaration.allowedUses[use] ? (zh ? '允许' : <SfProjectMessage2 id="/source_83063f6f9e718f4ecfdfd459" />) : (zh ? <SfProjectMessage2 id="/source_564110adaf05f4c5aa1feb0c" /> : 'Disallowed')}
    </li>)}</ul>
    {!!declaration.contentWarnings.length && <ul aria-label={zh ? '内容警告' : 'Content warnings'}>
      {declaration.contentWarnings.map((warning, index) => <li key={index}>{warning}</li>)}
    </ul>}
    <p className="break-all">{zh ? '发布版本校验' : 'Release hash'} <code>{declaration.releaseHash}</code></p>
  </div>
}

const LOCATION_REVIEW_ACTIONS = {
  read: ['披露地点', 'Disclose location'], add: ['新增地点', 'Add location'], edit: ['编辑地点', 'Edit location'],
  move: ['移动地点', 'Move location'], remove: ['删除地点子树', 'Remove location subtree'],
} as const

const LOCATION_REVIEW_FIELDS = {
  name: ['名称', 'Name'], tags: ['标签', 'Tags'], description: ['描述', 'Description'], significance: ['剧情作用', 'Story significance'],
} as const

export function LocationChangeReview({ location, zh }: { location: NonNullable<McpApproval['location']>; zh: boolean }) {
  const lang = zh ? 0 : 1
  const fields = (values: NonNullable<typeof location.before> | NonNullable<typeof location.after>) =>
    Object.entries(LOCATION_REVIEW_FIELDS).map(([key, labels]) => {
      const value: unknown = Reflect.get(values, key)
      return typeof value === 'string' && <div key={key}><dt>{labels[lang]}</dt><dd className="whitespace-pre-wrap">{value || '—'}</dd></div>
    })
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{LOCATION_REVIEW_ACTIONS[location.action][lang]} · {location.name}</p>
    {(location.parent || location.root) && <p>{zh ? '目标上级' : 'Destination parent'} · {location.parent ?? (zh ? '根层级' : 'Root')}</p>}
    {location.before && <dl>{fields(location.before)}</dl>}
    {location.after && <div><p>{zh ? '拟保存字段' : 'Proposed fields'}</p><dl>{fields(location.after)}</dl></div>}
    {!!location.removedLocations?.length && <div><p>{zh ? '以下地点将被删除。' : 'These locations will be removed.'}</p>
      <ul>{location.removedLocations.map(row => <li key={row.id}>#{row.id} · {row.name}</li>)}</ul></div>}
    {!!location.links?.length && <div><p>{zh ? '原生生命周期会清理地点引用。' : 'The native lifecycle clears these location links.'}</p>
      <ul>{location.links.map(link => <li key={link.table + ':' + link.recordId}>{link.table === 'characters'
        ? (<SfProjectMessage2 id="/source_1be1b87e201a88ce09544aef" />) : (zh ? <SfProjectMessage2 id="/source_5832642630028ee6a28debd9" /> : <SfProjectMessage2 id="/source_6bc9e75f518cdcb25e7a28d5" />)} · #{link.recordId} · {link.name}</li>)}</ul></div>}
  </div>
}

const LOCATION_EXTRACTION_ACTIONS = {
  generate: ['从正文提取地点', 'Extract locations from manuscript'], resume: ['继续原检查点', 'Resume the original checkpoint'],
  'read-candidate': ['披露地点候选', 'Disclose location candidates'], 'read-response': ['披露模型原答', 'Disclose the original model reply'],
  adopt: ['采纳选中的地点', 'Adopt the selected locations'], reject: ['拒绝本次地点候选', 'Reject these location candidates'],
  end: ['结束本次提取', 'End this extraction'],
} as const

const GEOGRAPHY_REVIEW_ACTIONS = {
  read: ['披露地理原件', 'Disclose geography'], overview: ['保存地理总述', 'Save geography overview'],
  add: ['新增地理节点', 'Add geography node'], edit: ['编辑地理节点', 'Edit geography node'],
  move: ['移动地理节点', 'Move geography node'], remove: ['删除地理子树', 'Remove geography subtree'],
} as const

export function GeographyReview({ geography, zh }: { geography: NonNullable<McpApproval['geography']>; zh: boolean }) {
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{GEOGRAPHY_REVIEW_ACTIONS[geography.action][zh ? 0 : 1]} · {geography.title}{geography.groupName && ` · ${geography.groupName}`}</p>
    {geography.action === 'read' && <p>{zh ? '地理总述字符数' : 'Overview characters'} · {geography.overviewLength} · {zh ? '地点树原件字符数' : 'Tree JSON characters'} · {geography.treeLength}</p>}
    {geography.action === 'move' && <p>{zh ? '目标上级' : 'Destination parent'} · {geography.parent ?? (zh ? '根层级' : 'Root')}</p>}
    {geography.original !== undefined && <div><p>{zh ? '当前保存内容' : 'Saved content'}</p><pre className="whitespace-pre-wrap">{geography.original}</pre></div>}
    {geography.revised !== undefined && <div><p>{zh ? '确认保存内容' : 'Content to save'}</p><pre className="whitespace-pre-wrap">{geography.revised}</pre></div>}
    {!!geography.removed?.length && <div><p>{zh ? '删除的地理节点' : 'Geography nodes to remove'}</p>
      <ul>{geography.removed.map(node => <li key={node.id}>{node.name} · {node.id}</li>)}</ul></div>}
  </div>
}

const CODEX_REVIEW_ACTIONS = {
  read: ['披露词条', 'Disclose entry'], add: ['新增词条', 'Add entry'], edit: ['保存词条', 'Save entry'], remove: ['删除词条', 'Remove entry'],
} as const

export function CodexReview({ codex, zh }: { codex: NonNullable<McpApproval['codex']>; zh: boolean }) {
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{CODEX_REVIEW_ACTIONS[codex.action][zh ? 0 : 1]} · {codex.category} · {codex.name}{codex.groupName && ` · ${codex.groupName}`}</p>
    {codex.original && <div><p>{zh ? '当前保存内容' : 'Saved content'}</p><pre className="whitespace-pre-wrap">{JSON.stringify(codex.original, null, 2)}</pre></div>}
    {codex.proposed && <div><p>{zh ? '确认保存内容' : 'Content to save'}</p><pre className="whitespace-pre-wrap">{JSON.stringify(codex.proposed, null, 2)}</pre></div>}
    {!!codex.links?.length && <div><p>{zh ? '选定的关联' : 'Selected references'}</p>
      <ul>{codex.links.map(link => <li key={`${link.field}:${link.table}:${link.id}`}>{link.name} · #{link.id}</li>)}</ul></div>}
    {!!codex.affected?.length && <div><p>{zh ? '删除词条时会清除这些关联' : 'Removing the entry clears these references'}</p>
      <ul>{codex.affected.map(item => <li key={`${item.table}:${item.id}`}>{item.name && `${item.name} · `}{item.table} · #{item.id}</li>)}</ul></div>}
  </div>
}

const CODEX_CATEGORY_REVIEW_ACTIONS = {
  read: ['披露分类原件', 'Disclose category'], add: ['新增分类', 'Add category'], edit: ['保存分类', 'Save category'], remove: ['删除分类及下属内容', 'Remove category and its contents'],
} as const

const CODEX_CATEGORY_DOMAINS = {
  natural: ['自然环境', 'Natural environment'], humanity: ['人文环境', 'Society'], origin: ['世界起源', 'World origins'],
} as const

export function CodexCategoryReview({ category, zh }: { category: NonNullable<McpApproval['codexCategory']>; zh: boolean }) {
  const language = zh ? 0 : 1
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{CODEX_CATEGORY_REVIEW_ACTIONS[category.action][language]} · {CODEX_CATEGORY_DOMAINS[category.domain][language]} · {category.title}</p>
    {category.parent !== undefined && <p>{zh ? '目标上级' : 'Destination parent'} · {category.parent ?? (zh ? '根分类' : 'Root')}</p>}
    {category.original && <div><p>{zh ? '当前保存内容' : 'Saved content'}</p><pre className="whitespace-pre-wrap">{JSON.stringify(category.original, null, 2)}</pre></div>}
    {category.proposed && <div><p>{zh ? '确认保存内容' : 'Content to save'}</p><pre className="whitespace-pre-wrap">{JSON.stringify(category.proposed, null, 2)}</pre></div>}
    {!!category.initializing?.length && <p>{zh ? '首次初始化的内置分类' : 'Built-in categories to initialize'} · {category.initializing.join(', ')}</p>}
    {!!category.retainedFields?.length && <p>{zh ? '原字段值仍保存在词条中' : 'Original field values remain stored'} · {category.retainedFieldEntryCount} {zh ? '条词条' : 'entries'} · {category.retainedFields.join(', ')}</p>}
    {!!category.categories?.length && <div><p>{zh ? '将删除的分类' : 'Categories to remove'} · {category.categories.length}</p>
      <ul>{category.categories.map(item => <li key={item.id}>{item.name} · #{item.id}</li>)}</ul></div>}
    {!!category.entries?.length && <div><p>{zh ? '将删除的词条' : 'Entries to remove'} · {category.entries.length}</p>
      <ul>{category.entries.map(item => <li key={item.id}>{item.name} · #{item.id}{item.worldGroupId != null && ` · ${zh ? '世界组' : 'World group'} #${item.worldGroupId}`}</li>)}</ul></div>}
    {!!category.references?.length && <div><p>{zh ? '将清除的关联' : 'References to clear'}</p>
      <ul>{category.references.map(item => <li key={`${item.table}:${item.id}`}>{item.name && `${item.name} · `}{item.table} · #{item.id}</li>)}</ul></div>}
  </div>
}

export function HistoryAnalysisReview({ analysis, zh }: { analysis: NonNullable<McpApproval['historyAnalysis']>; zh: boolean }) {
  const task = analysis.mode === 'consult' ? (zh ? '历史考据' : 'Historical research') : (zh ? '头脑风暴' : 'Brainstorming')
  const action = {
    start: zh ? '生成候选' : 'Generate candidate', adopt: analysis.continuingAdoption
      ? (zh ? '继续原确认' : 'Continue the original adoption') : (zh ? '采纳候选' : 'Adopt candidate'),
    reject: zh ? '拒绝候选' : 'Reject candidate', end: zh ? '结束原任务' : 'End original run',
    'read-candidate': zh ? '披露候选' : 'Disclose candidate', 'read-response': zh ? '披露模型原答' : 'Disclose original response',
  }[analysis.action]
  const target = analysis.targetKind === 'event' ? (zh ? '历史事件' : 'History event') : (zh ? '历史关键词' : 'History keyword')
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{action} · {task}{analysis.targetId && ` · ${target} ${analysis.item ?? `#${analysis.targetId}`}`}
      {analysis.group && ` · ${analysis.group}`}{analysis.runId && ` · #${analysis.runId}`}</p>
    {analysis.sources?.length ? <p>{zh ? '已登记来源' : <SfProjectMessage2 id="/source_da12f317fb9efd20bc281a2f" />} · {analysis.sources.join(', ')}</p> : null}
    {analysis.instructions && <pre className="whitespace-pre-wrap">{analysis.instructions}</pre>}
    {analysis.responseHash && <p className="break-all">{analysis.responseHash}</p>}
    {analysis.candidateText && <pre className="whitespace-pre-wrap">{analysis.candidateText}</pre>}
  </div>
}

export function CodexProductionReview({ production, zh }: { production: NonNullable<McpApproval['codexProduction']>; zh: boolean }) {
  const action = { start: ['生成候选', 'Generate candidates'], resume: ['恢复原任务', 'Resume original run'],
    revise: ['保存作者稿', 'Save author draft'], adopt: ['采纳所选词条', 'Adopt selected entries'],
    reject: ['拒绝候选', 'Reject candidates'], end: ['结束原任务', 'End original run'], disclose: ['披露原件', 'Disclose original'] }[production.action]
  const mode = production.mode === 'extract' ? (zh ? '原文拆分' : 'Source extraction') : (zh ? '创意补全' : 'Creative enrichment')
  return <div className="space-y-2 text-xs">
    <p className="font-medium">{action[zh ? 0 : 1]} · {mode} · {production.category ?? `#${production.categoryId}`}
      {production.worldGroup && ` · ${production.worldGroup}`}
      {production.runId && ` · #${production.runId}`}
    </p>
    {production.action === 'start' && <p>{production.supplementTags
      ? (zh ? '允许补充标签' : 'Allow supplementary tags') : (zh ? '补充标签关闭' : 'Supplementary tags off')}</p>}
    {production.context && <p>{zh ? '已登记的世界上下文' : 'Registered World context'} · {production.context.sources.join(', ')}</p>}
    {production.recoverySource && <p>{({
      'saved-response': zh ? '使用已保存的模型原答' : 'Use the saved model response',
      'provider-receipt': zh ? '查询原模型请求回执' : 'Check the original model request receipt',
      'original-model': zh ? '用原模型继续尚未派发的内容' : 'Send the remaining input to the original model',
    })[production.recoverySource]}</p>}
    {production.disclosure && <p className="break-all">
      {({ candidate: zh ? '模型候选' : 'Model candidate', draft: zh ? '作者稿' : 'Author draft',
        source: zh ? '原输入' : 'Original input', response: zh ? '模型原答' : 'Original model response' })[production.disclosure.kind]}
      {production.disclosure.hash && ` · ${production.disclosure.hash}`}
    </p>}
    {production.text && <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words">{production.text}</pre>}
    {production.rows?.map(({ index, name, ...fields }) => <details key={index} className="rounded border border-[var(--color-line)] p-2">
      <summary>{index + 1}. {name}</summary>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(fields, null, 2)}</pre>
    </details>)}
  </div>
}

export function LocationExtractionReview({ extraction, zh }: { extraction: NonNullable<McpApproval['locationExtraction']>; zh: boolean }) {
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p>{LOCATION_EXTRACTION_ACTIONS[extraction.action][zh ? 0 : 1]}{extraction.runId !== undefined && <> · #{extraction.runId}</>}</p>
    {extraction.source && <div>
      <p>{zh ? '已保存章节' : 'Saved chapters'} · {extraction.source.chapterCount} · {zh ? <SfProjectMessage2 id="/source_3186fef1a2be5f84f805f99c" /> : 'Model requests'} · {extraction.source.callCount}</p>
      <p>{zh ? '所列模型会接收已保存的正文和地点上下文，可能产生费用。生成结果待作者采纳。'
        : 'The listed model receives saved manuscript and location context and may incur charges. Candidates await adoption.'}</p>
    </div>}
    {extraction.callIndex !== undefined && <p>{zh ? '原始请求' : 'Original request'} · {extraction.callIndex + 1}</p>}
    {extraction.recoveringAdoption && <p>{zh ? '继续原作者确认的采纳，只校验或保存已选地点。'
      : 'Continue the original author-approved adoption and verify or save the selected locations.'}</p>}
    {extraction.rows?.map(row => <div key={row.index}>
      <p className="font-medium">{row.name} {row.tags.join(' · ')}</p>
      {row.description && <p className="whitespace-pre-wrap">{row.description}</p>}
      {row.significance && <p className="whitespace-pre-wrap">{row.significance}</p>}
    </div>)}
  </div>
}

export function WorldPatchReview({ selection, zh }: {
  selection: NonNullable<NonNullable<McpApproval['ttrpgOpen']>['worldPatch']>; zh: boolean
}) {
  const audience = zh
    ? { 'gm-only': '仅主持', private: '私密', party: '队伍', public: '公开' }
    : { 'gm-only': 'Host only', private: 'Private', party: 'Party', public: 'Public' }
  return <section className="space-y-2 rounded border border-border p-3">
    <p>{zh ? '确认后，客户端将收到所选事实、来源证据和世界对照资料。世界内容保持不变。'
      : 'The client will receive selected facts, source evidence and frozen World comparisons. The World stays unchanged.'}</p>
    <p>{zh ? '对照资料可见范围' : 'Comparison scope'} · {audience.public} · {audience.party}
      {selection.includePrivate && ' · ' + audience.private}
      {selection.includeGmOnly && ' · ' + audience['gm-only']}</p>
    <p>{zh ? '选中' : 'Selected'} {selection.facts.length} · {zh ? '仅附待审编号' : 'Pending IDs only'} {selection.pendingCount}</p>
    <ul className="max-h-56 space-y-2 overflow-auto">
      {selection.facts.map(fact => <li key={fact.factKey} className="border-t border-border pt-2">
        <strong>{audience[fact.audience]}</strong> · <code>{fact.factKey}</code>
        <p className="whitespace-pre-wrap">{fact.detail}</p>
        <code>{[fact.subjectRef, fact.predicateKey, fact.objectRef].filter(Boolean).join(' · ')} = {JSON.stringify(fact.canonicalValue)}</code>
      </li>)}
    </ul>
  </section>
}
