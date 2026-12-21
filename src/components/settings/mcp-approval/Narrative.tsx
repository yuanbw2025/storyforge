import { useProjectCopy as useSfDisplayCopy } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { describeTaskLengthPlanV1 } from '../../../lib/ai/author-length-intent'
import type { McpApproval } from '../../../lib/storyforge-mcp/application'
import {
  LocationChangeReview, GeographyReview, CodexReview, CodexCategoryReview, HistoryAnalysisReview,
  CodexProductionReview, LocationExtractionReview,
} from './World'

export function NarrativeReviewDetails({ approval, zh }: { approval: McpApproval; zh: boolean }) {
 const sfDisplayCopy=useSfDisplayCopy()


  return <>
    {approval.foreshadowSuggestion && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.foreshadowSuggestion.title}</p>
      {approval.foreshadowSuggestion.sources && <p><SfProjectMessage2 id="/source_01b7c753d35563b6ed55985d" /> · {approval.foreshadowSuggestion.sources.join('、')}</p>}
      {approval.foreshadowSuggestion.decision === 'reject' && <p><SfProjectMessage2 id="/source_f63b9d0535b468eb12ad199b" /></p>}
      {approval.foreshadowSuggestion.decision === 'abandon' && <p><SfProjectMessage2 id="/source_b979593fca24c244df6de668" /></p>}
      {approval.foreshadowSuggestion.decision === 'adopt' && <p><SfProjectMessage2 id="/source_302ca42cd97217b7d137017e" /></p>}
      {approval.foreshadowSuggestion.rows && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.foreshadowSuggestion.rows, null, 2)}</pre>}
    </div>}
    {approval.cultivationProgress && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.cultivationProgress.title}</p>
      {approval.cultivationProgress.chapterTitle && <p>{approval.cultivationProgress.chapterTitle}</p>}
      {approval.cultivationProgress.context && <p>{zh ?
        `后续写作中的修炼进度：${approval.cultivationProgress.context.enabled ? '开启' : '关闭'} → ${approval.cultivationProgress.context.requested ? '开启' : '关闭'}` :
        `Cultivation progress in later writing · ${approval.cultivationProgress.context.enabled ? 'On' : sfDisplayCopy.text("/source_476db5f2210925ceb48e650b")} → ${approval.cultivationProgress.context.requested ? 'On' : sfDisplayCopy.text("/source_476db5f2210925ceb48e650b")}`}</p>}
      {approval.cultivationProgress.sources && <p>{zh ? '登记来源' : <SfProjectMessage2 id="/source_da12f317fb9efd20bc281a2f" />} · {approval.cultivationProgress.sources.join('、')}</p>}
      {approval.cultivationProgress.decision === 'adopt' && <p><SfProjectMessage2 id="/source_0d7abdee3ff7f0c2649a9dbe" /></p>}
      {approval.cultivationProgress.decision === 'reject' && <p><SfProjectMessage2 id="/source_ac9cd780f5bad16ab9224290" /></p>}
      {approval.cultivationProgress.decision === 'abandon' && <p><SfProjectMessage2 id="/source_4e8e0dccdd3bc812f3748a00" /></p>}
      {approval.cultivationProgress.decision === 'remove' && <p><SfProjectMessage2 id="/source_e692c853dec73bf051842fd8" /></p>}
      {approval.cultivationProgress.event && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.cultivationProgress.event, null, 2)}</pre>}
      {approval.cultivationProgress.rows && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.cultivationProgress.rows, null, 2)}</pre>}
      {approval.cultivationProgress.revision && <p className="font-mono text-xs">{approval.cultivationProgress.revision}</p>}
    </div>}
    {approval.foreshadow && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.foreshadow.name}</p>
      <p>{approval.foreshadow.action === 'create' ? (zh ? <SfProjectMessage2 id="/source_03617db5776e9ddca16eaa3e" /> : 'Create foreshadowing record')
        : approval.foreshadow.action === 'edit' ? (<SfProjectMessage2 id="/source_900fc5353b5a76f235917d8a" />)
          : approval.foreshadow.action === 'remove' ? (<SfProjectMessage2 id="/source_13bf50c457b3a3e6ae2fa6ba" />)
            : (<SfProjectMessage2 id="/source_d7f5b2b5d13052ca985760f0" />)}</p>
      {approval.foreshadow.before && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.foreshadow.before, null, 2)}</pre></div>}
      {approval.foreshadow.after && <div><p><SfProjectMessage2 id="/source_118026f0d89543424d6072e6" /></p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.foreshadow.after, null, 2)}</pre></div>}
      {!!approval.foreshadow.chapters?.length && <ul>{approval.foreshadow.chapters.map(chapter => <li key={chapter.id}>{chapter.title} · #{chapter.id}</li>)}</ul>}
      {!!approval.foreshadow.affected?.length && <ul>{approval.foreshadow.affected.map(item => <li key={`${item.table}:${item.id}`}>
        {item.title || item.table} · #{item.id} · {item.action === 'delete' ? (zh ? <SfProjectMessage2 id="/source_8b419ccfd7946b7829bd38fb" /> : 'Remove') : (<SfProjectMessage2 id="/source_48f5b60b3e09fccbb3233070" />)}
      </li>)}</ul>}
    </div>}
    {approval.historyText && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      {approval.historyText.group && <p>{approval.historyText.group}</p>}
      {approval.historyText.fields.map(field => <section key={field.field}>
        <h4 className="font-medium">{field.field === 'overview' ? (zh ? <SfProjectMessage2 id="/source_8f26d01fca2c0ea1358c7706" /> : 'History overview') : (zh ? <SfProjectMessage2 id="/source_2dfe96f926f15a717a69b033" /> : 'Calendar system')}</h4>
        {field.length !== undefined && <p>{field.length} {zh ? <SfProjectMessage2 id="/source_556c52be5c7e6ebbfd76bedd" /> : 'characters'}</p>}
        {field.original !== undefined && <><p><SfProjectMessage2 id="/source_f094e7e07ede5fd5a8873320" /></p><pre className="whitespace-pre-wrap">{field.original}</pre></>}
        {field.proposed !== undefined && <><p><SfProjectMessage2 id="/source_ce4777781fc09fe80536bf62" /></p><pre className="whitespace-pre-wrap">{field.proposed}</pre></>}
      </section>)}
    </div>}
    {approval.worldOriginRun && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.worldOriginRun.label}{approval.worldOriginRun.group && ' · ' + approval.worldOriginRun.group}</p>
      <p>{(zh ? { source: '披露原记录', start: '起草候选', candidate: '披露候选', response: '披露模型原答', edit: '保存候选修改',
        adopt: approval.worldOriginRun.mode === 'suggestions' ? '将已选建议加入关键词草稿' : '采纳已选内容',
        reject: '拒绝候选', resume: '恢复原生成', stop: '停止生成', end: '结束原任务' } : {
        source: 'Disclose the saved record', start: 'Draft a candidate', candidate: 'Disclose the candidate', response: 'Disclose the original response', edit: 'Save the candidate edit',
        adopt: approval.worldOriginRun.mode === 'suggestions' ? 'Add selected suggestions to keyword drafts' : 'Adopt the selected content',
        reject: 'Reject the candidate', resume: 'Resume the original run', stop: 'Stop the run', end: 'End the run',
      })[approval.worldOriginRun.action]}
      {approval.worldOriginRun.runId && ' · #' + approval.worldOriginRun.runId}</p>
      {approval.worldOriginRun.action === 'start' && <p>{(zh ? { expand: '扩写', rewrite: '重写', polish: '润色',
        'from-empty': '从零起草', supplement: '补充时间轴', bridge: '衔接两个事件', refine: '完善已有事件',
        suggestions: '推荐待选关键词', 'fill-empty': '仅补写空白字段', power: '起草指定字段或路径' } : {
        expand: 'Expand', rewrite: 'Rewrite', polish: 'Polish', 'from-empty': 'Start a timeline', supplement: 'Supplement the timeline',
        bridge: 'Bridge two events', refine: 'Refine an original event', suggestions: 'Suggest keywords', 'fill-empty': 'Fill empty fields', power: 'Draft the selected field or path',
      })[approval.worldOriginRun.mode]}{approval.worldOriginRun.template && ' · ' + approval.worldOriginRun.template}
      {approval.worldOriginRun.count !== undefined && (zh ? ` · 最多 ${approval.worldOriginRun.count} 项` : ` · up to ${approval.worldOriginRun.count} items`)}</p>}
      {approval.worldOriginRun.references?.map(item => <section key={item.itemId}>
        <p className="font-medium">#{item.itemId} · {item.name}{item.date && ' · ' + item.date}</p>
        {item.fields?.map(field => <div key={field.field}>
          <p>{(zh ? { title: '名称', era: '时期', date: '时间文字', impact: '影响与后果',
            description: approval.worldOriginRun?.kind === 'keyword' ? '条目内容' : '过程与前因',
            conceptNote: '创作方向建议', customTimeRange: '时间范围', location: '地点', aiBrainstorm: '风暴灵感' } : {
            title: 'Name', era: 'Era', date: 'Date text', impact: 'Impact and consequences',
            description: approval.worldOriginRun?.kind === 'keyword' ? 'Entry content' : 'Events and causes',
            conceptNote: 'Creative direction', customTimeRange: 'Time range', location: 'Location', aiBrainstorm: 'Brainstorm',
          })[field.field]}</p>
          <pre className="whitespace-pre-wrap">{field.value}</pre>
        </div>)}
      </section>)}
      {approval.worldOriginRun.power && <section className="space-y-2">
        <p className="font-medium">{approval.worldOriginRun.power.name} · #{approval.worldOriginRun.power.recordId}
          {approval.worldOriginRun.power.stageId && ' · ' + approval.worldOriginRun.power.stageId}</p>
        <p>{zh ? '已保存原值' : 'Saved value'}</p>
        <pre className="whitespace-pre-wrap">{typeof approval.worldOriginRun.power.original === 'string'
          ? approval.worldOriginRun.power.original : JSON.stringify(approval.worldOriginRun.power.original, null, 2)}</pre>
        {approval.worldOriginRun.power.removal && <div aria-label={zh ? '删除阶段及引用影响' : 'Stages to remove and affected references'}>
          <p className="font-medium">{zh ? '拟删除阶段及受影响的引用' : 'Stages to remove and affected references'}</p>
          <ul>{approval.worldOriginRun.power.removal.stages.map(stage => <li key={stage.id}>{stage.name} · {stage.id}</li>)}</ul>
          {approval.worldOriginRun.power.removal.references.length === 0
            ? <p>{zh ? '当前无引用' : 'No current references'}</p>
            : <ul>{approval.worldOriginRun.power.removal.references.map(ref => <li key={`${ref.table}:${ref.id}`}>
              {ref.label} · #{ref.id} · {ref.stageId}{ref.workId !== null && (zh ? ` · 作品 #${ref.workId}` : ` · Work #${ref.workId}`)}
            </li>)}</ul>}
        </div>}
        {!!approval.worldOriginRun.power.facts?.length && <ul aria-label={zh ? '受影响的设定事实' : 'Affected setting facts'}>
          {approval.worldOriginRun.power.facts.map(fact => <li key={fact.id}>{fact.label} · #{fact.id} · {fact.status === 'stale'
            ? (zh ? <SfProjectMessage2 id="/source_6c42f72d9f67b4a75c18d6b2" /> : 'Needs review') : (<SfProjectMessage2 id="/source_06d999263f08999f161661aa" />)}</li>)}
        </ul>}
      </section>}
      {approval.worldOriginRun.text && <pre className="whitespace-pre-wrap">{approval.worldOriginRun.text}</pre>}
      {approval.worldOriginRun.prompt && <details><summary>{zh ? '本次提示词参数和改写' : 'Prompt parameters and overrides'}</summary>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.worldOriginRun.prompt, null, 2)}</pre></details>}
    </div>}
    {approval.worldRules && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{({
        profile: sfDisplayCopy.text("/source_e614843806245015639a69a1"),
        manifest: sfDisplayCopy.text("/source_fc4dc18aa31cb09e2e0fb016"),
        draft: sfDisplayCopy.text("/source_3c5d89454337a9f6cfa8bf0e"),
        "set-entry": sfDisplayCopy.text("/source_094b597df0f9354aec86034b"),
        "set-note": sfDisplayCopy.text("/source_1b568bc4cf29735a551dc7f6"),
        "add-node": sfDisplayCopy.text("/source_6046d8a612ffedfefada83c9"),
        "edit-node": sfDisplayCopy.text("/source_d7d7a5a1a4597535aacd86e8"),
        "clear-entry": sfDisplayCopy.text("/source_47573a1c981204fb54642f67"),
        "remove-node": sfDisplayCopy.text("/source_a2456907f19d077325f26579"),
        "retry-draft": sfDisplayCopy.text("/source_b42d51e04d309f263cdff610"),
        "discard-draft": sfDisplayCopy.text("/source_1619b96fa8ce432286c957fb"),
      })[approval.worldRules.action]}{approval.worldRules.title && ' · ' + approval.worldRules.title}
        {approval.worldRules.group && ' · ' + approval.worldRules.group}
        {approval.worldRules.recordId !== undefined && ' · #' + approval.worldRules.recordId}</p>
      {approval.worldRules.affected && <ul aria-label={sfDisplayCopy.text("/source_a7004ff639882b6194058f3c")}>
        {approval.worldRules.affected.map(node => <li key={node.id}>{node.label}</li>)}
      </ul>}
      {approval.worldRules.before !== undefined && <div><p>{['draft', 'discard-draft'].includes(approval.worldRules.action)
        ? (sfDisplayCopy.text("/source_5d22d3bcb03c9fe81cd57228")) : (<SfProjectMessage id="/source_9f1e759cb8f453d184af2fe3" />)}</p>
        <pre className="whitespace-pre-wrap">{typeof approval.worldRules.before === 'string' ? approval.worldRules.before : JSON.stringify(approval.worldRules.before, null, 2)}</pre>
      </div>}
      {approval.worldRules.after !== undefined && <div><p>{sfDisplayCopy.text("/source_118026f0d89543424d6072e6")}</p>
        <pre className="whitespace-pre-wrap">{typeof approval.worldRules.after === 'string' ? approval.worldRules.after : JSON.stringify(approval.worldRules.after, null, 2)}</pre>
      </div>}
    </div>}
    {approval.powerManual && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{({
        "save-overview": sfDisplayCopy.text("/source_e76afa00eb813eb4e70403fc"),
        "save-rules": sfDisplayCopy.text("/source_9fdd76106f4d654a7670d0a1"),
        "create-path": sfDisplayCopy.text("/source_c56a480bdab7222602ad98d6"),
        "edit-path": sfDisplayCopy.text("/source_0479b5b9e7514f2088dc07d9"),
        "add-stage": sfDisplayCopy.text("/source_8a02072059575c79cb9aef31"),
        "edit-stage": sfDisplayCopy.text("/source_c341686ef941bc1750723e28"),
        "remove-stage": sfDisplayCopy.text("/source_213302f92dbb42bc971eb2ba"),
        "remove-path": sfDisplayCopy.text("/source_a53c22e68623c23ba23c3805"),
      })[approval.powerManual.action]} · {approval.powerManual.title}
        {approval.powerManual.group && ' · ' + approval.powerManual.group}
        {approval.powerManual.recordId !== undefined && ' · #' + approval.powerManual.recordId}
        {approval.powerManual.stageId && ' · ' + approval.powerManual.stageId}</p>
      {approval.powerManual.before && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.powerManual.before, null, 2)}</pre></div>}
      {approval.powerManual.after && <div><p>{sfDisplayCopy.text("/source_118026f0d89543424d6072e6")}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.powerManual.after, null, 2)}</pre></div>}
      {!!approval.powerManual.affected.length && <ul aria-label={sfDisplayCopy.text("/source_137bdf264495714c11eb0e6f")}>
        {approval.powerManual.affected.map(ref => <li key={`${ref.table}:${ref.id}`}>
          {ref.title || ref.table} · #{ref.id} · {ref.fields.join(' · ')}</li>)}
      </ul>}
    </div>}
    {approval.historyAnalysis && <HistoryAnalysisReview analysis={approval.historyAnalysis} zh={zh} />}
    {approval.historyDraft && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{({
        read: sfDisplayCopy.text("/source_518bfe111218a77a26d4b8e5"),
        add: sfDisplayCopy.text("/source_157a97c4e134d399ceb69f88"),
        edit: sfDisplayCopy.text("/source_5329e3f0ee463df52ef9d8aa"),
        select: sfDisplayCopy.text("/source_0e16180c75eb3d299d7ca6a8"),
        delete: sfDisplayCopy.text("/source_1dfe58237bbf0c469916a53e"),
        restore: sfDisplayCopy.text("/source_d20d05c1b09eb32b8de14faa"),
        "clear-selection": sfDisplayCopy.text("/source_6dd5d86fd3b197d42fa29947"),
        "create-keywords": sfDisplayCopy.text("/source_2ca5a9e3a72625b55b32b810"),
      })[approval.historyDraft.action]}{approval.historyDraft.group && ' · ' + approval.historyDraft.group}</p>
      {!!approval.historyDraft.existingNames?.length && <p>{sfDisplayCopy.text("/source_63af43d57fd1bba997fde2a6")} · {approval.historyDraft.existingNames.join('、')}</p>}
      {approval.historyDraft.allowSameNames && <p>{sfDisplayCopy.text("/source_07690e0e35f1442abf7738ab")}</p>}
      {approval.historyDraft.rows.map((row, index) => <details key={row.draftId ?? index} className="rounded border border-[var(--color-line)] p-2">
        <summary>{row.keyword || (sfDisplayCopy.text("/source_865f0a03ab3d5e9ef9b16500"))}</summary>
        <pre className="whitespace-pre-wrap break-words">{JSON.stringify(row, null, 2)}</pre>
      </details>)}
    </div>}
    {approval.history && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.history.label}</p>
      <p>{approval.history.kind === 'event' ? (zh ? '历史事件' : 'History event') : (zh ? <SfProjectMessage2 id="/source_bc65dfbbf6caa3af22735141" /> : 'History keyword')}
        {approval.history.group && ' · ' + approval.history.group}</p>
      {approval.history.before && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.history.before, null, 2)}</pre></div>}
      {approval.history.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.history.after, null, 2)}</pre></div>}
      {!!approval.history.chapters?.length && <ul>{approval.history.chapters.map(chapter =>
        <li key={chapter.id}>#{chapter.id} · {chapter.title}</li>)}</ul>}
      {approval.history.affected && <div><p>{zh ? '将随历史条目变更的原生记录' : 'Native records affected by this removal'} · {approval.history.affected.length}</p>
        <ul>{approval.history.affected.map(item => <li key={`${item.table}:${item.id}`}>
          {item.action === 'delete' ? (<SfProjectMessage id="/source_8b419ccfd7946b7829bd38fb" />) : (zh ? '断开引用' : 'Detach')} · {item.table} #{item.id} · {item.title}
        </li>)}</ul>
      </div>}
    </div>}
    {approval.worldStructure && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{({
        read: zh ? '读取分组或通道原件' : 'Read the original group or connection',
        enable: zh ? '启用多世界并将已有资料归入主世界' : 'Enable multi-world mode and assign existing records to the primary group',
        disable: zh ? '关闭工作区的多世界模式并保留已有分组与资料' : 'Disable multi-world mode for the workspace and retain its groups and records',
        'select-group': zh ? '在当前页面切换到指定世界分组' : 'Select the specified group in the current page',
        'create-group': zh ? '新建世界分组' : 'Create a World group',
        'edit-group': zh ? '编辑世界分组' : 'Edit a World group',
        'remove-group': zh ? '删除世界分组' : 'Remove a World group',
        'reorder-groups': zh ? '重排世界分组' : 'Reorder the World groups',
        'create-link': zh ? '新建通道' : 'Create a connection',
        'edit-link': zh ? '编辑通道' : 'Edit a connection',
        'remove-link': zh ? '删除通道' : 'Remove a connection',
      })[approval.worldStructure.action]}{approval.worldStructure.title && ' · ' + approval.worldStructure.title}</p>
      {approval.worldStructure.workspaceWorkCount !== undefined && <p>{zh ? '工作区内的作品数' : 'Works in this workspace'} · {approval.worldStructure.workspaceWorkCount}</p>}
      {approval.worldStructure.migrationWorlds?.map(world => <article key={world.worldId} className="rounded border border-border p-2">
        <p className="font-medium">{world.name}</p>
        <p>{world.works.join(' · ')}</p>
        <p>{world.createPrimary ? (zh ? '新建主世界' : 'Create primary group') : (zh ? '沿用主世界' : 'Use existing primary group')} · {world.primaryName}</p>
        <p>{zh ? '归入该主世界的记录数' : 'Records to assign to this primary group'} · {world.records}</p>
      </article>)}
      {!!approval.worldStructure.endpoints?.length && <ul>{approval.worldStructure.endpoints.map(group =>
        <li key={group.id}>#{group.id} · {group.name}</li>)}</ul>}
      {approval.worldStructure.migration && <ul>{approval.worldStructure.migration.map(row =>
        <li key={row.table}>{row.table} · {row.count}</li>)}</ul>}
      {!!approval.worldStructure.affected?.length && <ul>{approval.worldStructure.affected.map(row =>
        <li key={`${row.table}:${row.id}`}>{row.action === 'delete' ? (zh ? <SfProjectMessage2 id="/source_8b419ccfd7946b7829bd38fb" /> : 'Remove') : (zh ? '解除关联' : 'Detach')} · {row.table} #{row.id} {row.title}</li>)}</ul>}
      {approval.worldStructure.before && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.worldStructure.before, null, 2)}</pre></div>}
      {approval.worldStructure.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.worldStructure.after, null, 2)}</pre></div>}
    </div>}
    {approval.worldMapRecovery && <div className="mt-2 space-y-1 break-words text-sm">
      <p className="font-medium">{approval.worldMapRecovery.action === 'restore-candidate'
        ? (zh ? '找回已保存的地图候选' : 'Restore the saved map candidate')
        : (zh ? '放弃中断的地图运行' : 'Abandon the interrupted map run')} · {approval.worldMapRecovery.nodeName} #{approval.worldMapRecovery.runId}</p>
      <p>{approval.worldMapRecovery.action === 'restore-candidate'
        ? (zh ? '使用原检查点。正式地图仍需要另行确认采纳。' : 'Use the original checkpoint. Adopting the map still requires separate confirmation.')
        : (zh ? '此次不会重发模型请求。此前可能已经发生的用量按原记录保留。' : 'This does not resend the model request. Any prior usage remains recorded.')}</p>
    </div>}
    {approval.worldMapManual && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{({
        'create-node': zh ? '新建世界节点' : 'Create a world node',
        'rename-node': zh ? '重命名世界节点' : 'Rename a world node',
        'remove-node': zh ? '移除世界节点及子节点' : 'Remove a world node and its descendants',
        regenerate: zh ? '保存新种子并重新绘制地图' : 'Save a new seed and redraw the map',
        scale: zh ? '保存地图比例尺' : 'Save the map scale',
      })[approval.worldMapManual.action]} · {approval.worldMapManual.name}</p>
      {approval.worldMapManual.groupName && <p>{zh ? <SfProjectMessage2 id="/source_5558b33b1d0f006313f90730" /> : 'World group'} · {approval.worldMapManual.groupName}</p>}
      {approval.worldMapManual.parentName && <p>{zh ? '父节点' : 'Parent node'} · {approval.worldMapManual.parentName}</p>}
      {approval.worldMapManual.priorName && <p>{zh ? '原名称' : 'Previous name'} · {approval.worldMapManual.priorName}</p>}
      {approval.worldMapManual.kmPerPixel !== undefined && <p>
        {approval.worldMapManual.previousScale ?? (zh ? <SfProjectMessage2 id="/source_7eb336e42cb5076b0eac0305" /> : 'Automatic')} → {approval.worldMapManual.kmPerPixel} km/px
      </p>}
      {!!approval.worldMapManual.subtree?.length && <div>
        <p>{zh ? '将移除的节点' : 'Nodes to remove'}</p>
        <ul>{approval.worldMapManual.subtree.map(node => <li key={node.id}>#{node.id} · {node.name}</li>)}</ul>
      </div>}
      {!!approval.worldMapManual.portalSources?.length && <div>
        <p>{zh ? '将解除传送门引用的节点' : 'Nodes losing portal references'}</p>
        <ul>{approval.worldMapManual.portalSources.map(node => <li key={node.id}>#{node.id} · {node.name}</li>)}</ul>
      </div>}
    </div>}
    {approval.location && <LocationChangeReview location={approval.location} />}
    {approval.geography && <GeographyReview geography={approval.geography} />}
    {approval.geographyPreview && <div className="mt-3 space-y-1 break-words text-sm">
      <p>{approval.geographyPreview.title}{approval.geographyPreview.groupName && ` · ${approval.geographyPreview.groupName}`}</p>
      {'locationCount' in approval.geographyPreview && <p>{zh ? <SfProjectMessage2 id="/source_c542b634c4a52d239277bc83" /> : 'Locations'} · {approval.geographyPreview.locationCount}</p>}
      {'size' in approval.geographyPreview && <p>{approval.geographyPreview.size.toLocaleString()} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /></p>}
      {'sha256' in approval.geographyPreview ? <p className="break-all">SHA-256 <code>{approval.geographyPreview.sha256}</code></p>
        : <p className="break-all">{zh ? '来源修订' : 'Source revision'} <code>{approval.geographyPreview.revision}</code></p>}
    </div>}
    {approval.codex && <CodexReview codex={approval.codex} zh={zh} />}
    {approval.codexCategory && <CodexCategoryReview category={approval.codexCategory} zh={zh} />}
    {approval.codexProduction && <CodexProductionReview production={approval.codexProduction} zh={zh} />}
    {approval.locationExtraction && <LocationExtractionReview extraction={approval.locationExtraction} zh={zh} />}
    {approval.emotionBeat && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.emotionBeat.title}</p>
      {approval.emotionBeat.sources && <p>{zh ? '本次读取的登记来源' : 'Registered sources for this request'} · {approval.emotionBeat.sources.join('、')}</p>}
      {approval.emotionBeat.revision && <p className="break-all">{zh ? '原件版本' : 'Original revision'} · {approval.emotionBeat.revision}</p>}
      {approval.emotionBeat.action === 'adopt' && <p>{zh ? '将此候选写入本章情感节拍卡。' : 'Save this proposal to the chapter’s emotion beat card.'}</p>}
      {approval.emotionBeat.action === 'reject' && <p>{zh ? '拒绝所选情感节拍候选。' : 'Reject the selected proposal.'}</p>}
      {approval.emotionBeat.action === 'abandon' && <p>{zh ? '结束此次运行并保留已保存的证据。已发出的模型调用仍可能计费。'
        : 'End this run and keep its saved evidence. Model calls already sent may still be billed.'}</p>}
      {approval.emotionBeat.action === 'remove' && <p>{zh ? '删除本章的情感节拍卡。' : 'Remove this chapter’s emotion beat card.'}</p>}
      {approval.emotionBeat.before && <div><p>{zh ? '已保存节拍卡' : 'Saved emotion beat card'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.emotionBeat.before, null, 2)}</pre></div>}
      {approval.emotionBeat.after && <div><p>{zh ? '拟保存节拍' : 'Proposed emotion beats'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.emotionBeat.after, null, 2)}</pre></div>}
    </div>}
    {approval.sceneVerification && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.sceneVerification.title}{approval.sceneVerification.worldGroup && ` · ${approval.sceneVerification.worldGroup}`}</p>
      {approval.sceneVerification.input && <dl className="space-y-1">
        <dt>{zh ? '考证模式' : 'Research mode'}</dt>
        <dd>{{
          scene: zh ? '场景合理性' : 'Scene plausibility',
          plan: zh ? '制定研究计划' : 'Research plan',
          sources: zh ? '分析所给资料' : 'Analyze supplied sources',
        }[approval.sceneVerification.input.researchMode]}</dd>
        <dt><SfProjectMessage2 id="/source_f7031b9aa0db417bd1e4073d" /></dt><dd className="whitespace-pre-wrap">{approval.sceneVerification.input.scene}</dd>
        {approval.sceneVerification.input.sceneEra && <><dt>{zh ? '时代' : <SfProjectMessage2 id="/source_3ef2a5e8319d37f258587c10" />}</dt><dd>{approval.sceneVerification.input.sceneEra}</dd></>}
        {approval.sceneVerification.input.sceneLocation && <><dt><SfProjectMessage2 id="/source_55b8aaed71d132f626a13a11" /></dt><dd>{approval.sceneVerification.input.sceneLocation}</dd></>}
        {approval.sceneVerification.input.sources && <><dt>{zh ? '本轮提供的资料' : 'Supplied source text'}</dt>
          <dd className="whitespace-pre-wrap">{approval.sceneVerification.input.sources}</dd></>}
      </dl>}
      {approval.sceneVerification.description && <p className="whitespace-pre-wrap">{approval.sceneVerification.description}</p>}
      {!!approval.sceneVerification.sources?.length && <p>{zh ? '本次读取的登记来源' : 'Registered sources for this request'} · {approval.sceneVerification.sources.join('、')}</p>}
      {approval.sceneVerification.action === 'read' && approval.sceneVerification.reportState !== 'complete' && <p className="text-warning">
        {zh ? '本次运行只留下了部分报告。' : 'Only a partial report is available for this run.'}</p>}
    </div>}
    {approval.chapterImpact && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chapterImpact.title}</p>
      {approval.chapterImpact.item ? <>
        <p>{approval.chapterImpact.item.reason}</p>
        <p>{zh ? '影响项' : 'Impact item'} · {approval.chapterImpact.item.id}</p>
        <p>{approval.chapterImpact.decision === 'needs-manual-action'
          ? zh ? '需要人工修正' : 'Needs manual correction'
          : zh ? '确认已复核' : 'Acknowledge the review'}</p>
        {approval.chapterImpact.previousNote && <p className="whitespace-pre-wrap">
          {zh ? '原有复核备注' : 'Previous review note'} · {approval.chapterImpact.previousNote}</p>}
        <p className="whitespace-pre-wrap">{approval.chapterImpact.note}</p>
      </> : <p>{zh ? '影响项' : 'Impact items'} · {approval.chapterImpact.count}</p>}
      {approval.chapterImpact.invalidatedFacts && <ul className="space-y-2">
        {approval.chapterImpact.invalidatedFacts.map(fact => <li key={fact.factId}>
          <p>{fact.subject} · {fact.predicate}</p>
          <blockquote className="whitespace-pre-wrap">{fact.quote}</blockquote>
        </li>)}
      </ul>}
    </div>}
    {approval.impactHandoff && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactHandoff.title}</p>
      <p>{zh ? '原生编辑目标' : 'Native target'} · {approval.impactHandoff.module} · {approval.impactHandoff.table} #{approval.impactHandoff.recordId}</p>
      {approval.impactHandoff.phase === 'start' && <p>{zh ? '保存当前记录的原始版本并返回应用编辑入口。' : 'Freeze the current record and return its editor link.'}</p>}
      {approval.impactHandoff.phase === 'complete' && <p>{zh ? '核验已保存的实际变化并记录新的影响计划。' : 'Verify the saved change and record the new impact plan.'}</p>}
      {approval.impactHandoff.record && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.impactHandoff.record, null, 2)}</pre>}
      <p className="font-mono text-xs">{approval.impactHandoff.revision}</p>
    </div>}
    {approval.impactPatch && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactPatch.title} → {approval.impactPatch.target}</p>
      {approval.impactPatch.action === 'adopt' && <p>{zh ? '将此候选写入所选章纲摘要。' : 'Save this proposal to the selected outline summary.'}</p>}
      {approval.impactPatch.action === 'reject' && <p>{zh ? '放弃此修订候选。' : 'Reject this repair candidate.'}</p>}
      {approval.impactPatch.before !== undefined && <div><p>{zh ? '当前摘要' : 'Current summary'}</p>
        <p className="whitespace-pre-wrap">{approval.impactPatch.before}</p></div>}
      <div><p>{zh ? '拟保存摘要' : 'Proposed summary'}</p><p className="whitespace-pre-wrap">{approval.impactPatch.summary}</p></div>
      <div><p>{zh ? '修订理由' : 'Reason for repair'}</p><p className="whitespace-pre-wrap">{approval.impactPatch.reason}</p></div>
    </div>}
    {approval.consistencyAudit && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.consistencyAudit.title} · {approval.consistencyAudit.mode === 'fast' ? <SfProjectMessage id="/source_9b634da641b1665c7dd2ac6a" /> : <SfProjectMessage id="/source_19cccd4c9029ff2536f85ccb" />}</p>
      {approval.consistencyAudit.worldGroup && <p>{approval.consistencyAudit.worldGroup}</p>}
      {approval.consistencyAudit.runId && <p>{zh ? '原运行' : 'Original run'} · #{approval.consistencyAudit.runId}</p>}
      {approval.consistencyAudit.contentHash && <p><code>{approval.consistencyAudit.contentHash}</code></p>}
      {approval.consistencyAudit.current === false && approval.consistencyAudit.action === 'report' && <p>{zh ? '该报告对应较早版本的正文或设定。' : 'This report applies to an earlier manuscript or Canon revision.'}</p>}
    </div>}
    {approval.qualityReview && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.qualityReview.title}
        {approval.qualityReview.mode && ' · ' + ({ quality: zh ? '章节阅读质量' : 'Reading quality',
          style: zh ? '表达与重复' : 'Style and repetition', readability: zh ? '继续阅读的动力' : 'Readability' }[approval.qualityReview.mode])}</p>
      {approval.qualityReview.worldGroup && <p>{approval.qualityReview.worldGroup}</p>}
      {approval.qualityReview.runId && <p>{zh ? '原运行' : 'Original run'} · #{approval.qualityReview.runId}</p>}
      {approval.qualityReview.contentHash && <code className="break-all">{approval.qualityReview.contentHash}</code>}
      {approval.qualityReview.authorRequest && <p className="whitespace-pre-wrap">{approval.qualityReview.authorRequest}</p>}
      {approval.qualityReview.issueQuotes?.map((issue, index) => <div key={index}>
        <blockquote className="whitespace-pre-wrap">{issue.quote}</blockquote><p>{issue.reason}</p>
      </div>)}
      {approval.qualityReview.allowedText && <div>
        <p>{zh ? '允许替换的原文' : 'Original text authorized for replacement'}</p>
        {approval.qualityReview.allowedText.map((span, index) => <p className="whitespace-pre-wrap" key={index}>{span}</p>)}
      </div>}
      {!!approval.qualityReview.protectedQuotes?.length && <div><p>{zh ? '受保护文字' : 'Protected text'}</p>
        <p className="whitespace-pre-wrap">{approval.qualityReview.protectedQuotes.join('\n')}</p></div>}
      {approval.qualityReview.recheckModel && <p>{zh ? '复核模型' : 'Recheck model'} · {approval.qualityReview.recheckModel.model} · {approval.qualityReview.recheckModel.provider} · {approval.qualityReview.recheckModel.destination}</p>}
      {approval.qualityReview.action === 'review' && <p>{zh ? '所列模型将读取已保存的整章正文及已登记的创作资料。' : 'The selected model will receive the saved whole chapter and registered context.'}</p>}
      {approval.qualityReview.action === 'revise' && <p>{zh ? '确认后运行一次修订和一次复核。写入正文需要另行确认。' : 'Approval runs one revision and one recheck. Applying the result requires a separate decision.'}</p>}
      {approval.qualityReview.action === 'adopt' && <p>{zh ? '确认后将修订候选写入本章正文。' : 'Approval applies this revision to the saved chapter.'}</p>}
      {approval.qualityReview.action === 'reject' && <p>{zh ? '确认后放弃此范围修订候选。' : 'Approval rejects the scoped revision.'}</p>}
      {approval.qualityReview.before !== undefined && <div><p>{zh ? '保存的原文' : 'Saved manuscript'}</p>
        <p className="whitespace-pre-wrap">{approval.qualityReview.before}</p></div>}
      {approval.qualityReview.after !== undefined && <div><p>{zh ? '拟保存正文' : 'Proposed manuscript'}</p>
        <p className="whitespace-pre-wrap">{approval.qualityReview.after}</p></div>}
    </div>}
    {approval.inspiration && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.inspiration.title}{approval.inspiration.mode && ` · ${approval.inspiration.mode}`}</p>
      {approval.inspiration.runId && <p>{zh ? '原运行' : 'Original run'} · #{approval.inspiration.runId}</p>}
      {approval.inspiration.template && <p>{approval.inspiration.template.name} · <code>{approval.inspiration.template.hash}</code></p>}
      {approval.inspiration.originals?.map((source, index) => <div key={index}>
        <p>{source.label}</p><blockquote className="whitespace-pre-wrap">{source.text}</blockquote>
      </div>)}
      {approval.inspiration.originalText !== undefined && <div>
        {approval.inspiration.action === 'apply' && <p>{zh ? '当前正式记录' : 'Current creative records'}</p>}
        {approval.inspiration.action === 'prompt-draft-change' && <p>{zh ? '当前浏览器草稿' : 'Current browser draft'}</p>}
        <pre className="whitespace-pre-wrap">{approval.inspiration.originalText}</pre></div>}
      {approval.inspiration.proposedText !== undefined && <div>
        {approval.inspiration.action === 'apply' && <p>{zh ? '选定的反推内容' : 'Selected material to apply'}</p>}
        {approval.inspiration.action === 'prompt-draft-change' && <p>{zh ? '拟保存浏览器草稿' : 'Proposed browser draft'}</p>}
        <pre className="whitespace-pre-wrap">{approval.inspiration.proposedText}</pre></div>}
      {approval.inspiration.action === 'adopt' && <p>{zh ? '确认后保存至本作品的灵感版本。' : 'Save this candidate as an inspiration version of this Work.'}</p>}
      {approval.inspiration.action === 'reject' && <p>{zh ? '确认后放弃当前灵感候选。' : 'Reject the current inspiration candidate.'}</p>}
    </div>}
    {approval.creativeRules && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.creativeRules.title}</p>
      {approval.creativeRules.recordId != null && <p>{zh ? '创作规则记录' : 'Creative rules record'} · #{approval.creativeRules.recordId}</p>}
      {approval.creativeRules.before && <div><p>{zh ? '当前保存内容' : 'Saved values'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.creativeRules.before, null, 2)}</pre></div>}
      {approval.creativeRules.after && <div><p>{zh ? '拟保存字段' : 'Proposed fields'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.creativeRules.after, null, 2)}</pre></div>}
      {approval.creativeRules.originalText !== undefined && <pre className="whitespace-pre-wrap">{approval.creativeRules.originalText}</pre>}
      {approval.creativeRules.proposedText !== undefined && <pre className="whitespace-pre-wrap">{approval.creativeRules.proposedText}</pre>}
    </div>}
    {approval.impactRegeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactRegeneration.title} · {approval.impactRegeneration.mode === 'outline'
        ? (zh ? '后续章纲摘要' : 'Downstream outline summary') : (zh ? '故事年表事件' : 'Story timeline event')}</p>
      {approval.impactRegeneration.itemId && <p>{approval.impactRegeneration.itemId}</p>}
      {approval.impactRegeneration.artifactHash && <p><code>{approval.impactRegeneration.artifactHash}</code></p>}
      {approval.impactRegeneration.before && <div><p>{zh ? '原记录' : 'Original record'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.impactRegeneration.before, null, 2)}</pre></div>}
      {approval.impactRegeneration.after && <div><p>{zh ? '重建候选' : 'Rebuild candidate'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.impactRegeneration.after, null, 2)}</pre></div>}
      {approval.impactRegeneration.action === 'resume-adoption' && <p>{zh ? '继续保存作者已确认的原候选。' : 'Continue saving the original author-approved candidate.'}</p>}
    </div>}
    {approval.impactRebuild && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactRebuild.title}</p>
      {approval.impactRebuild.chapterRetrieval && <p>{zh ? '重建选中章节的检索块。' : 'Rebuild retrieval chunks for the selected chapter.'}</p>}
      {approval.impactRebuild.bookSummaries && <p>{zh ? '重建当前作品的章、卷和全书摘要树。' : 'Rebuild chapter, volume and full-book summaries for this work.'}</p>}
      {approval.impactRebuild.resume && <p>{zh ? '沿用原检查点及原输入。' : 'Continue from the original checkpoint and inputs.'}</p>}
    </div>}
    {approval.chapterMemory && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chapterMemory.title}</p>
      {approval.chapterMemory.selections ? <>
        {approval.chapterMemory.existingForeshadow && <p>{zh ? '当前作品已有同一条目的伏笔，将沿用原记录。' : 'The existing foreshadowing record for this item will be reused.'}</p>}
        {approval.chapterMemory.selections.some(row => row.action === 'apply') && <div>
          <p>{zh ? '当前章纲摘要' : 'Current outline summary'}</p>
          <p className="whitespace-pre-wrap">{approval.chapterMemory.outlineSummary}</p>
        </div>}
        <ul className="space-y-2">{approval.chapterMemory.selections.map(row => <li key={`${row.section}:${row.index}`}>
          <p>{{ apply: zh ? '同步到章纲' : 'Sync to outline', confirm: zh ? '接受' : 'Accept', dismiss: zh ? '排除' : 'Dismiss',
            foreshadow: zh ? '设为伏笔' : 'Save as foreshadowing' }[row.action]}</p>
          <p className="whitespace-pre-wrap">{row.text}</p>
        </li>)}</ul>
      </> : <ul>
        {approval.chapterMemory.hasSummary && <li>{<SfProjectMessage id="/source_066f1913c79332aca64a4f0d" />}</li>}
        {approval.chapterMemory.hasHandoff && <li>{zh ? '连续性交接记忆' : 'Continuity handoff'}</li>}
        {approval.chapterMemory.hasReconciliation && <li>{zh ? <SfProjectMessage2 id="/source_ea5b4605b3d63a01116ae9d5" /> : 'Plan-to-manuscript reconciliation'}</li>}
      </ul>}
    </div>}
    {approval.chapterMemoryGeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chapterMemoryGeneration.title}</p>
      {approval.chapterMemoryGeneration.sourceKeys && <p>{zh ? '本次读取的登记来源' : 'Registered sources for this request'} · {approval.chapterMemoryGeneration.sourceKeys.join('、')}</p>}
      {approval.chapterMemoryGeneration.nextOutlineRead && <p>{zh ? '本轮还会读取下一章章纲。' : 'This request also reads the following chapter outline.'}</p>}
      {approval.chapterMemoryGeneration.action === 'adopt' && <p>{zh ? '将选定的摘要、交接与对账写入原章节。' : 'Save the selected summary, continuity handoff and reconciliation to this chapter.'}</p>}
      {approval.chapterMemoryGeneration.action === 'reject' && <p>{zh ? '放弃所选章节记忆候选。' : 'Reject this chapter memory candidate.'}</p>}
      {approval.chapterMemoryGeneration.action === 'abandon' && <p>{zh ? '结束原运行并保留已保存的记录。' : 'End this run and retain its saved records.'}</p>}
      {approval.chapterMemoryGeneration.draft && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.chapterMemoryGeneration.draft, null, 2)}</pre>}
    </div>}
    {approval.stateCard && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      {approval.stateCard.entity && <p className="font-medium">{approval.stateCard.entity}</p>}
      {approval.stateCard.problem && <p className="text-warning">{approval.stateCard.problem}</p>}
      {approval.stateCard.action === 'repair' && <p>{zh ? '以核对后的原文修复这张状态卡。' : 'Repair this state card with the reviewed field text.'}</p>}
      {approval.stateCard.count !== undefined && <p>{zh ? '导出的状态卡' : 'State cards to export'} · {approval.stateCard.count}</p>}
      {approval.stateCard.original !== undefined && <div><p>{zh ? '原始字段' : 'Original fields'}</p>
        <pre className="whitespace-pre-wrap">{approval.stateCard.original}</pre></div>}
      {approval.stateCard.proposed !== undefined && <div><p>{zh ? '拟保存字段' : 'Proposed fields'}</p>
        <pre className="whitespace-pre-wrap">{approval.stateCard.proposed}</pre></div>}
    </div>}
    {approval.inventory && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      {approval.inventory.before && <div><p>{zh ? '已保存流水' : 'Saved movement'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.inventory.before, null, 2)}</pre></div>}
      {approval.inventory.after && <div><p>{zh ? '拟保存流水' : 'Proposed movement'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.inventory.after, null, 2)}</pre></div>}
      {approval.inventory.action === 'remove' && <p>{zh ? '删除所选流水。' : 'Remove the selected movement.'}</p>}
      {approval.inventory.totalsBefore && <div><p>{zh ? '变更前持有量' : 'Holdings before change'}</p>
        <ul>{approval.inventory.totalsBefore.map((item, index) => <li key={index}>{item.heldByName} · {item.itemName} · {item.quantity}</li>)}</ul>
      </div>}
      {approval.inventory.totalsAfter && <div><p>{zh ? '变更后持有量' : 'Holdings after change'}</p>
        <ul>{approval.inventory.totalsAfter.map((item, index) => <li key={index}>{item.heldByName} · {item.itemName} · {item.quantity}</li>)}</ul>
      </div>}
    </div>}
    {approval.knowledge && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.knowledge.character}</p>
      {approval.knowledge.chapter && <p><SfProjectMessage2 id="/source_f6f60107de445532431dc877" /> · {approval.knowledge.chapter}</p>}
      {approval.knowledge.factId !== undefined && <p>{zh ? <SfProjectMessage2 id="/source_36a6ee04b6a6df25c7dd6bf9" /> : 'Linked fact'} · #{approval.knowledge.factId}</p>}
      {approval.knowledge.action === 'create' && <p>{zh ? '保存为待确认候选。' : 'Save as a candidate for review.'}</p>}
      {approval.knowledge.action === 'confirm' && <p>{zh ? '确认后纳入符合时点条件的角色认知。' : 'Confirmation makes this event eligible for the character’s subsequent knowledge.'}</p>}
      {approval.knowledge.action === 'reject' && <p>{zh ? '拒绝这条角色认知候选。' : 'Reject this character knowledge candidate.'}</p>}
      {approval.knowledge.action === 'projection' && <p>{zh ? '所选章开场时的角色认知条数' : 'Knowledge entries at the start of the selected chapter'} · {approval.knowledge.count}</p>}
      {approval.knowledge.details && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.knowledge.details, null, 2)}</pre>}
    </div>}
    {approval.fact && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{approval.fact.subject} · {approval.fact.predicate} · {approval.fact.value}</p>
      {approval.fact.quote && <blockquote className="whitespace-pre-wrap">{approval.fact.quote}</blockquote>}
      {approval.fact.decision === 'confirm' && <p>{zh ? '确认此项事实的证据和时序。' : 'Confirm this fact’s evidence and timeline.'}</p>}
      {approval.fact.decision === 'reject' && <p>{zh ? '否决此项事实。' : 'Reject this fact.'}</p>}
      {approval.fact.decision === 'replace-constitution' && <p>{zh ? '确认替换下列现有设定。' : 'Confirm replacement of these existing settings.'}</p>}
      {!!approval.fact.conflicts?.length && <ul>{approval.fact.conflicts.map(row =>
        <li key={row.factId}>#{row.factId} · {row.value}{row.locked && <> · <SfProjectMessage2 id="/source_a5af09e82e1ec0059692f159" /></>}</li>)}</ul>}
    </div>}
    {approval.selectionEdit && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.selectionEdit.title} · <SfProjectMessage2 id="/source_f6f60107de445532431dc877" /> #{approval.selectionEdit.chapterId}</p>
      <p>{(new Map<string, string>([
        ['polish', zh ? '润色冻结选区' : 'Polish the frozen selection'], ['expand', zh ? '扩写冻结选区' : 'Expand the frozen selection'],
        ['condense', zh ? '缩写冻结选区' : 'Condense the frozen selection'], ['rewrite', zh ? '改写冻结选区' : 'Rewrite the frozen selection'],
        ['deai', zh ? '对冻结选区去 AI 味' : 'Remove AI-like style from the frozen selection'],
        ['deai-full', zh ? '对整章去 AI 味' : 'Remove AI-like style from the entire chapter'], ['check', zh ? '查漏并保留报告' : 'Check the selection and keep the report'],
        ['adopt', zh ? '确认替换所核对的正文范围' : 'Adopt the exact reviewed replacement'],
        ['acknowledge', zh ? '确认查漏报告' : 'Acknowledge the read-only report'], ['reject', zh ? '拒绝此候选' : 'Reject this candidate'],
        ['recover', zh ? '恢复已保存的候选' : 'Recover the saved candidate'], ['stop', zh ? '停止原请求' : 'Stop the original request'],
        ['abandon', zh ? '结束原选区运行' : 'End the original selection run'],
        ['source', zh ? '披露原选中文字' : 'Disclose the original selection'], ['candidate', zh ? '披露候选' : 'Disclose the candidate'],
        ['response', zh ? '披露原模型输出' : 'Disclose the original model response'],
      ])).get(approval.selectionEdit.action)}</p>
      {approval.selectionEdit.range && <p>{approval.selectionEdit.range.whole ? (zh ? '范围为整章' : 'Scope is the entire chapter')
        : `${zh ? '选区位置' : 'Selection positions'} ${approval.selectionEdit.range.from}–${approval.selectionEdit.range.to}`}</p>}
      {approval.selectionEdit.instruction && <p>{approval.selectionEdit.instruction}</p>}
      {approval.selectionEdit.source !== undefined && <div><p>{zh ? '原正文' : <SfProjectMessage2 id="/source_878da2a0e389865476f28268" />}</p><pre className="whitespace-pre-wrap">{approval.selectionEdit.source}</pre></div>}
      {approval.selectionEdit.proposed !== undefined && <div><p>{zh ? '实际候选' : 'Saved candidate'}</p><pre className="whitespace-pre-wrap">{approval.selectionEdit.proposed}</pre></div>}
    </div>}
    {approval.prose && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.prose.title}</p>
      {approval.prose.operation && <p>{approval.prose.operation === 'continue' ? (zh ? <SfProjectMessage2 id="/source_1ce7ce9e4fc7f4cb0aaf896a" /> : 'Continue') : (zh ? '生成本章' : 'Generate chapter')}</p>}
      {approval.prose.control === 'stop' && <p>{zh ? '应用会向正在运行的任务发出停止信号，并保留已收到的内容。'
        : 'StoryForge signals the active task to stop and retains the response already received.'}</p>}
      {approval.prose.control === 'resume' && <p>{zh ? '从原检查点恢复。尚未发送的原请求可能会调用模型。'
        : 'Resume the verified checkpoint. A request that has not yet been sent can invoke the model.'}</p>}
      {approval.prose.replacing && <p>{zh ? '采纳生成结果时会替换本章正文。' : 'Adopting a generated draft replaces this chapter’s manuscript.'}</p>}
      {approval.prose.lengthPlan?.mode === 'explicit' && <p>{zh
        ? describeTaskLengthPlanV1(approval.prose.lengthPlan)
        : [approval.prose.lengthPlan.basis === 'additional-text' ? 'New text' : 'Final text',
          approval.prose.lengthPlan.intent.acceptance.minWords ?? '–', approval.prose.lengthPlan.intent.acceptance.maxWords ?? '–'].join(' · ')}</p>}
      {approval.prose.downstream && <div>
        <p>{zh ? '当前作品的章后任务' : 'After-chapter tasks for this Work'} · {approval.prose.downstream.tasks.join('，')}</p>
        <p>{zh ? '已保存策略' : 'Saved policy'} · {approval.prose.downstream.policy}</p>
        {approval.prose.downstream.estimate && <p>
          {zh ? '预计正文后处理的模型调用次数' : 'Estimated after-chapter model calls'} · {approval.prose.downstream.estimate.modelCalls}
          {' · '}{zh ? '费用上限估算' : 'Estimated cost ceiling'} · {approval.prose.downstream.estimate.costUsd
            ? `$${approval.prose.downstream.estimate.costUsd.max.toFixed(4)}` : (<SfProjectMessage id="/source_f1632d9b47563ba85c183880" />)}
        </p>}
        {approval.prose.downstream.reason && <p>{approval.prose.downstream.reason}</p>}
        {approval.prose.action === 'adopt' && approval.prose.downstream.policy === 'auto-with-budget' && !approval.prose.downstream.reason
          && <p>{zh ? '采纳后将按上述授权启动章后任务。' : 'Adoption starts the approved after-chapter tasks.'}</p>}
        {!!approval.prose.downstream.models.length && <ul>{approval.prose.downstream.models.map(model =>
          <li key={model.category}>{model.category} · {model.provider} / {model.model} · {model.destination}</li>)}</ul>}
      </div>}
      {approval.prose.instruction && <p>{approval.prose.instruction}</p>}
      {approval.prose.action && <p>{approval.prose.action === 'adopt' ? (zh ? '采纳下列候选' : 'Adopt this draft')
        : approval.prose.action === 'revise' ? (zh ? '保存下列候选修改' : 'Save the edited draft') : (zh ? '拒绝下列候选' : 'Reject this draft')}</p>}
      {approval.prose.draft && <pre className="whitespace-pre-wrap">{approval.prose.draft}</pre>}
    </div>}
    {approval.candidateDraftSave && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{zh ? '保存到作者工作台，正式采纳需要另行确认。' : 'Save to the author workbench. Adoption needs separate confirmation.'}</p>
      <p>{approval.candidateDraftSave.stage} · #{approval.candidateDraftSave.runId}</p>
      <p>{zh ? '当前草稿校验值' : 'Current draft hash'} · {approval.candidateDraftSave.previousHash ?? (zh ? '首次保存' : 'First save')}</p>
      {approval.candidateDraftSave.selectedKeys && <p>{zh ? '勾选条目' : 'Checked items'} · {approval.candidateDraftSave.selectedKeys.join('，') || '–'}</p>}
      <pre className="whitespace-pre-wrap">{approval.candidateDraftSave.text}</pre>
    </div>}
  </>
}
