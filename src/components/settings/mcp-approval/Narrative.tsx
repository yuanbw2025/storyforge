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
        <p>{sfDisplayCopy.text('/source_9a3f63cb0f2503a1db4c6f6a')}</p>
        <pre className="whitespace-pre-wrap">{typeof approval.worldOriginRun.power.original === 'string'
          ? approval.worldOriginRun.power.original : JSON.stringify(approval.worldOriginRun.power.original, null, 2)}</pre>
        {approval.worldOriginRun.power.removal && <div aria-label={sfDisplayCopy.text('/source_bb4a6daeb8c22c36fcc1e8e8')}>
          <p className="font-medium">{sfDisplayCopy.text('/source_5928dc270bb3183d3bb78e65')}</p>
          <ul>{approval.worldOriginRun.power.removal.stages.map(stage => <li key={stage.id}>{stage.name} · {stage.id}</li>)}</ul>
          {approval.worldOriginRun.power.removal.references.length === 0
            ? <p>{sfDisplayCopy.text('/source_4598ee804f66ffa6152b2b19')}</p>
            : <ul>{approval.worldOriginRun.power.removal.references.map(ref => <li key={`${ref.table}:${ref.id}`}>
              {ref.label} · #{ref.id} · {ref.stageId}{ref.workId !== null && (zh ? ` · 作品 #${ref.workId}` : ` · Work #${ref.workId}`)}
            </li>)}</ul>}
        </div>}
        {!!approval.worldOriginRun.power.facts?.length && <ul aria-label={sfDisplayCopy.text('/source_7de3aba8c3e744ae6a32d671')}>
          {approval.worldOriginRun.power.facts.map(fact => <li key={fact.id}>{fact.label} · #{fact.id} · {fact.status === 'stale'
            ? (zh ? <SfProjectMessage2 id="/source_6c42f72d9f67b4a75c18d6b2" /> : 'Needs review') : (<SfProjectMessage2 id="/source_06d999263f08999f161661aa" />)}</li>)}
        </ul>}
      </section>}
      {approval.worldOriginRun.text && <pre className="whitespace-pre-wrap">{approval.worldOriginRun.text}</pre>}
      {approval.worldOriginRun.prompt && <details><summary>{sfDisplayCopy.text('/source_cf67b8cb16cc02242f436d61')}</summary>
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
      <p>{approval.history.kind === 'event' ? (sfDisplayCopy.text('/source_a3ebea4a716f7261955040ec')) : (zh ? <SfProjectMessage2 id="/source_bc65dfbbf6caa3af22735141" /> : 'History keyword')}
        {approval.history.group && ' · ' + approval.history.group}</p>
      {approval.history.before && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.history.before, null, 2)}</pre></div>}
      {approval.history.after && <div><p>{sfDisplayCopy.text('/source_118026f0d89543424d6072e6')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.history.after, null, 2)}</pre></div>}
      {!!approval.history.chapters?.length && <ul>{approval.history.chapters.map(chapter =>
        <li key={chapter.id}>#{chapter.id} · {chapter.title}</li>)}</ul>}
      {approval.history.affected && <div><p>{sfDisplayCopy.text('/source_69d46ea490df89cd0df773f7')} · {approval.history.affected.length}</p>
        <ul>{approval.history.affected.map(item => <li key={`${item.table}:${item.id}`}>
          {item.action === 'delete' ? (<SfProjectMessage id="/source_8b419ccfd7946b7829bd38fb" />) : (sfDisplayCopy.text('/source_993307e7c45ab2d5721b422c'))} · {item.table} #{item.id} · {item.title}
        </li>)}</ul>
      </div>}
    </div>}
    {approval.worldStructure && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{({
        read: sfDisplayCopy.text('/source_e8ebffdabfea4b5632d1de56'),
        enable: sfDisplayCopy.text('/source_8bf5e85ebb77ae6d8f29d93e'),
        disable: sfDisplayCopy.text('/source_08abdcb5060a02200197e89e'),
        'select-group': sfDisplayCopy.text('/source_4facb2005ddba7e89c276e47'),
        'create-group': sfDisplayCopy.text('/source_ecd23838599ae78ff43d6d48'),
        'edit-group': sfDisplayCopy.text('/source_76d38c1f8329f0425ea163e6'),
        'remove-group': sfDisplayCopy.text('/source_7219b8823a7970d5a0540ec1'),
        'reorder-groups': sfDisplayCopy.text('/source_361ccdbb1062d1b0c82d6981'),
        'create-link': sfDisplayCopy.text('/source_ebd244a7279365187929e390'),
        'edit-link': sfDisplayCopy.text('/source_9431a86ede346f4eaafc07c6'),
        'remove-link': sfDisplayCopy.text('/source_c2961391c6b5119a49606ba0'),
      })[approval.worldStructure.action]}{approval.worldStructure.title && ' · ' + approval.worldStructure.title}</p>
      {approval.worldStructure.workspaceWorkCount !== undefined && <p>{sfDisplayCopy.text('/source_8f8b2dfbb90f6c51b9d24775')} · {approval.worldStructure.workspaceWorkCount}</p>}
      {approval.worldStructure.migrationWorlds?.map(world => <article key={world.worldId} className="rounded border border-border p-2">
        <p className="font-medium">{world.name}</p>
        <p>{world.works.join(' · ')}</p>
        <p>{world.createPrimary ? (sfDisplayCopy.text('/source_8d0d36f8778e21d42973bf01')) : (sfDisplayCopy.text('/source_13ecd3bde491b974c4b13a50'))} · {world.primaryName}</p>
        <p>{sfDisplayCopy.text('/source_dcfb196826c531cf276a6216')} · {world.records}</p>
      </article>)}
      {!!approval.worldStructure.endpoints?.length && <ul>{approval.worldStructure.endpoints.map(group =>
        <li key={group.id}>#{group.id} · {group.name}</li>)}</ul>}
      {approval.worldStructure.migration && <ul>{approval.worldStructure.migration.map(row =>
        <li key={row.table}>{row.table} · {row.count}</li>)}</ul>}
      {!!approval.worldStructure.affected?.length && <ul>{approval.worldStructure.affected.map(row =>
        <li key={`${row.table}:${row.id}`}>{row.action === 'delete' ? (zh ? <SfProjectMessage2 id="/source_8b419ccfd7946b7829bd38fb" /> : 'Remove') : (sfDisplayCopy.text('/source_cccbf144480e6884a993185f'))} · {row.table} #{row.id} {row.title}</li>)}</ul>}
      {approval.worldStructure.before && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.worldStructure.before, null, 2)}</pre></div>}
      {approval.worldStructure.after && <div><p>{sfDisplayCopy.text('/source_118026f0d89543424d6072e6')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.worldStructure.after, null, 2)}</pre></div>}
    </div>}
    {approval.worldMapRecovery && <div className="mt-2 space-y-1 break-words text-sm">
      <p className="font-medium">{approval.worldMapRecovery.action === 'restore-candidate'
        ? (sfDisplayCopy.text('/source_ece14c8e6a53809e173e29ce'))
        : (sfDisplayCopy.text('/source_670baa2b73cbc4ded8600a7c'))} · {approval.worldMapRecovery.nodeName} #{approval.worldMapRecovery.runId}</p>
      <p>{approval.worldMapRecovery.action === 'restore-candidate'
        ? (sfDisplayCopy.text('/source_518d727904cde4e3c9bc5e5f'))
        : (sfDisplayCopy.text('/source_f00be47c3255cbc445fe1071'))}</p>
    </div>}
    {approval.worldMapManual && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{({
        'create-node': sfDisplayCopy.text('/source_8f349c986288e8e3f7c72db5'),
        'rename-node': sfDisplayCopy.text('/source_d76e1d06fa042c43c33ec6c5'),
        'remove-node': sfDisplayCopy.text('/source_1f23a6a8dde6a2a69870184e'),
        regenerate: sfDisplayCopy.text('/source_76918609b7f9d853a77185d7'),
        scale: sfDisplayCopy.text('/source_f0ff73487f89fada82daeab1'),
      })[approval.worldMapManual.action]} · {approval.worldMapManual.name}</p>
      {approval.worldMapManual.groupName && <p>{zh ? <SfProjectMessage2 id="/source_5558b33b1d0f006313f90730" /> : 'World group'} · {approval.worldMapManual.groupName}</p>}
      {approval.worldMapManual.parentName && <p>{sfDisplayCopy.text('/source_e038c3af390d36088acbe734')} · {approval.worldMapManual.parentName}</p>}
      {approval.worldMapManual.priorName && <p>{sfDisplayCopy.text('/source_0c953900fcada4223dc331ed')} · {approval.worldMapManual.priorName}</p>}
      {approval.worldMapManual.kmPerPixel !== undefined && <p>
        {approval.worldMapManual.previousScale ?? (zh ? <SfProjectMessage2 id="/source_7eb336e42cb5076b0eac0305" /> : 'Automatic')} → {approval.worldMapManual.kmPerPixel} km/px
      </p>}
      {!!approval.worldMapManual.subtree?.length && <div>
        <p>{sfDisplayCopy.text('/source_da5e325a1a99393f130ee84a')}</p>
        <ul>{approval.worldMapManual.subtree.map(node => <li key={node.id}>#{node.id} · {node.name}</li>)}</ul>
      </div>}
      {!!approval.worldMapManual.portalSources?.length && <div>
        <p>{sfDisplayCopy.text('/source_d306cafa70098029c9a01abe')}</p>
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
        : <p className="break-all">{sfDisplayCopy.text('/source_6674c954313c918bd2cf6d7d')} <code>{approval.geographyPreview.revision}</code></p>}
    </div>}
    {approval.codex && <CodexReview codex={approval.codex} zh={zh} />}
    {approval.codexCategory && <CodexCategoryReview category={approval.codexCategory} zh={zh} />}
    {approval.codexProduction && <CodexProductionReview production={approval.codexProduction} zh={zh} />}
    {approval.locationExtraction && <LocationExtractionReview extraction={approval.locationExtraction} zh={zh} />}
    {approval.emotionBeat && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.emotionBeat.title}</p>
      {approval.emotionBeat.sources && <p>{sfDisplayCopy.text('/source_01b7c753d35563b6ed55985d')} · {approval.emotionBeat.sources.join('、')}</p>}
      {approval.emotionBeat.revision && <p className="break-all">{sfDisplayCopy.text('/source_8c2807da56cf6006859ece05')} · {approval.emotionBeat.revision}</p>}
      {approval.emotionBeat.action === 'adopt' && <p>{sfDisplayCopy.text('/source_465bbe0e195d0ea0d4004665')}</p>}
      {approval.emotionBeat.action === 'reject' && <p>{sfDisplayCopy.text('/source_528158dcc9785cb8d4c2f8e6')}</p>}
      {approval.emotionBeat.action === 'abandon' && <p>{sfDisplayCopy.text('/source_87abd5d24b7fcd6071ca29ae')}</p>}
      {approval.emotionBeat.action === 'remove' && <p>{sfDisplayCopy.text('/source_511a82f3d94c8332b2610ab4')}</p>}
      {approval.emotionBeat.before && <div><p>{sfDisplayCopy.text('/source_993467901db7b293679bffdc')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.emotionBeat.before, null, 2)}</pre></div>}
      {approval.emotionBeat.after && <div><p>{sfDisplayCopy.text('/source_31c59f5f0c874312747044a2')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.emotionBeat.after, null, 2)}</pre></div>}
    </div>}
    {approval.sceneVerification && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.sceneVerification.title}{approval.sceneVerification.worldGroup && ` · ${approval.sceneVerification.worldGroup}`}</p>
      {approval.sceneVerification.input && <dl className="space-y-1">
        <dt>{sfDisplayCopy.text('/source_15f9393156976bcb56b3c500')}</dt>
        <dd>{{
          scene: sfDisplayCopy.text('/source_d9644dc77e5ac835db2b66d7'),
          plan: sfDisplayCopy.text('/source_cd34d1ed4607f58ee3f7d59f'),
          sources: sfDisplayCopy.text('/source_190bff5fbd81d40911f7b124'),
        }[approval.sceneVerification.input.researchMode]}</dd>
        <dt><SfProjectMessage2 id="/source_f7031b9aa0db417bd1e4073d" /></dt><dd className="whitespace-pre-wrap">{approval.sceneVerification.input.scene}</dd>
        {approval.sceneVerification.input.sceneEra && <><dt>{zh ? '时代' : <SfProjectMessage2 id="/source_3ef2a5e8319d37f258587c10" />}</dt><dd>{approval.sceneVerification.input.sceneEra}</dd></>}
        {approval.sceneVerification.input.sceneLocation && <><dt><SfProjectMessage2 id="/source_55b8aaed71d132f626a13a11" /></dt><dd>{approval.sceneVerification.input.sceneLocation}</dd></>}
        {approval.sceneVerification.input.sources && <><dt>{sfDisplayCopy.text('/source_9cc7e810fcb9a05623d87a6b')}</dt>
          <dd className="whitespace-pre-wrap">{approval.sceneVerification.input.sources}</dd></>}
      </dl>}
      {approval.sceneVerification.description && <p className="whitespace-pre-wrap">{approval.sceneVerification.description}</p>}
      {!!approval.sceneVerification.sources?.length && <p>{sfDisplayCopy.text('/source_01b7c753d35563b6ed55985d')} · {approval.sceneVerification.sources.join('、')}</p>}
      {approval.sceneVerification.action === 'read' && approval.sceneVerification.reportState !== 'complete' && <p className="text-warning">
        {sfDisplayCopy.text('/source_963a4242f8bc22718e452633')}</p>}
    </div>}
    {approval.chapterImpact && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chapterImpact.title}</p>
      {approval.chapterImpact.item ? <>
        <p>{approval.chapterImpact.item.reason}</p>
        <p>{sfDisplayCopy.text('/source_66c675116013aa151a5620c6')} · {approval.chapterImpact.item.id}</p>
        <p>{approval.chapterImpact.decision === 'needs-manual-action'
          ? sfDisplayCopy.text('/source_c424f713de5f2e760f890067')
          : sfDisplayCopy.text('/source_bcbfbf13e90ffc05da667a56')}</p>
        {approval.chapterImpact.previousNote && <p className="whitespace-pre-wrap">
          {sfDisplayCopy.text('/source_ea2bc4d5c2e29389cdb9ec2b')} · {approval.chapterImpact.previousNote}</p>}
        <p className="whitespace-pre-wrap">{approval.chapterImpact.note}</p>
      </> : <p>{sfDisplayCopy.text('/source_010fdc0adbdf6fec324b42fc')} · {approval.chapterImpact.count}</p>}
      {approval.chapterImpact.invalidatedFacts && <ul className="space-y-2">
        {approval.chapterImpact.invalidatedFacts.map(fact => <li key={fact.factId}>
          <p>{fact.subject} · {fact.predicate}</p>
          <blockquote className="whitespace-pre-wrap">{fact.quote}</blockquote>
        </li>)}
      </ul>}
    </div>}
    {approval.impactHandoff && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactHandoff.title}</p>
      <p>{sfDisplayCopy.text('/source_39c8343f4953257f092def18')} · {approval.impactHandoff.module} · {approval.impactHandoff.table} #{approval.impactHandoff.recordId}</p>
      {approval.impactHandoff.phase === 'start' && <p>{sfDisplayCopy.text('/source_dc852e3ba0c785e7ea4d04b5')}</p>}
      {approval.impactHandoff.phase === 'complete' && <p>{sfDisplayCopy.text('/source_7bdbcffd807b8bda63cf5877')}</p>}
      {approval.impactHandoff.record && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.impactHandoff.record, null, 2)}</pre>}
      <p className="font-mono text-xs">{approval.impactHandoff.revision}</p>
    </div>}
    {approval.impactPatch && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactPatch.title} → {approval.impactPatch.target}</p>
      {approval.impactPatch.action === 'adopt' && <p>{sfDisplayCopy.text('/source_2b6b6d89da6564d0798df6dc')}</p>}
      {approval.impactPatch.action === 'reject' && <p>{sfDisplayCopy.text('/source_d80fa4b73c47c49b9653e2c8')}</p>}
      {approval.impactPatch.before !== undefined && <div><p>{sfDisplayCopy.text('/source_48398f49927b6e9d20cb4326')}</p>
        <p className="whitespace-pre-wrap">{approval.impactPatch.before}</p></div>}
      <div><p>{sfDisplayCopy.text('/source_2b2365a296077c8066923fc9')}</p><p className="whitespace-pre-wrap">{approval.impactPatch.summary}</p></div>
      <div><p>{sfDisplayCopy.text('/source_ebe2a9b87c9e812a5c176afc')}</p><p className="whitespace-pre-wrap">{approval.impactPatch.reason}</p></div>
    </div>}
    {approval.consistencyAudit && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.consistencyAudit.title} · {approval.consistencyAudit.mode === 'fast' ? <SfProjectMessage id="/source_9b634da641b1665c7dd2ac6a" /> : <SfProjectMessage id="/source_19cccd4c9029ff2536f85ccb" />}</p>
      {approval.consistencyAudit.worldGroup && <p>{approval.consistencyAudit.worldGroup}</p>}
      {approval.consistencyAudit.runId && <p>{sfDisplayCopy.text('/source_20fde2df5948d74842ae239a')} · #{approval.consistencyAudit.runId}</p>}
      {approval.consistencyAudit.contentHash && <p><code>{approval.consistencyAudit.contentHash}</code></p>}
      {approval.consistencyAudit.current === false && approval.consistencyAudit.action === 'report' && <p>{sfDisplayCopy.text('/source_3601479adb7a9bebe7a04613')}</p>}
    </div>}
    {approval.qualityReview && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.qualityReview.title}
        {approval.qualityReview.mode && ' · ' + ({ quality: sfDisplayCopy.text('/source_d3bce614ac75c1307450ce07'),
          style: sfDisplayCopy.text('/source_88943b24f92de9d56efd43f7'), readability: sfDisplayCopy.text('/source_f6381db72dcc2264100293fb') }[approval.qualityReview.mode])}</p>
      {approval.qualityReview.worldGroup && <p>{approval.qualityReview.worldGroup}</p>}
      {approval.qualityReview.runId && <p>{sfDisplayCopy.text('/source_20fde2df5948d74842ae239a')} · #{approval.qualityReview.runId}</p>}
      {approval.qualityReview.contentHash && <code className="break-all">{approval.qualityReview.contentHash}</code>}
      {approval.qualityReview.authorRequest && <p className="whitespace-pre-wrap">{approval.qualityReview.authorRequest}</p>}
      {approval.qualityReview.issueQuotes?.map((issue, index) => <div key={index}>
        <blockquote className="whitespace-pre-wrap">{issue.quote}</blockquote><p>{issue.reason}</p>
      </div>)}
      {approval.qualityReview.allowedText && <div>
        <p>{sfDisplayCopy.text('/source_490483dd70c1de8c4cf039a9')}</p>
        {approval.qualityReview.allowedText.map((span, index) => <p className="whitespace-pre-wrap" key={index}>{span}</p>)}
      </div>}
      {!!approval.qualityReview.protectedQuotes?.length && <div><p>{sfDisplayCopy.text('/source_475db2432cf76e1525b7777b')}</p>
        <p className="whitespace-pre-wrap">{approval.qualityReview.protectedQuotes.join('\n')}</p></div>}
      {approval.qualityReview.recheckModel && <p>{sfDisplayCopy.text('/source_82db86c84a4a086138405242')} · {approval.qualityReview.recheckModel.model} · {approval.qualityReview.recheckModel.provider} · {approval.qualityReview.recheckModel.destination}</p>}
      {approval.qualityReview.action === 'review' && <p>{sfDisplayCopy.text('/source_d10dd778020dbe6265e9b338')}</p>}
      {approval.qualityReview.action === 'revise' && <p>{sfDisplayCopy.text('/source_ebe1f9c52d2273908d56eab0')}</p>}
      {approval.qualityReview.action === 'adopt' && <p>{sfDisplayCopy.text('/source_21242994f6b80f7dbb9e2dfe')}</p>}
      {approval.qualityReview.action === 'reject' && <p>{sfDisplayCopy.text('/source_d7910315087592be9173dfef')}</p>}
      {approval.qualityReview.before !== undefined && <div><p>{sfDisplayCopy.text('/source_12c3a9f0ab513a2301ebd80c')}</p>
        <p className="whitespace-pre-wrap">{approval.qualityReview.before}</p></div>}
      {approval.qualityReview.after !== undefined && <div><p>{sfDisplayCopy.text('/source_4b5181c26532f817a6e51316')}</p>
        <p className="whitespace-pre-wrap">{approval.qualityReview.after}</p></div>}
    </div>}
    {approval.inspiration && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.inspiration.title}{approval.inspiration.mode && ` · ${approval.inspiration.mode}`}</p>
      {approval.inspiration.runId && <p>{sfDisplayCopy.text('/source_20fde2df5948d74842ae239a')} · #{approval.inspiration.runId}</p>}
      {approval.inspiration.template && <p>{approval.inspiration.template.name} · <code>{approval.inspiration.template.hash}</code></p>}
      {approval.inspiration.originals?.map((source, index) => <div key={index}>
        <p>{source.label}</p><blockquote className="whitespace-pre-wrap">{source.text}</blockquote>
      </div>)}
      {approval.inspiration.originalText !== undefined && <div>
        {approval.inspiration.action === 'apply' && <p>{sfDisplayCopy.text('/source_141c4c64d6dbc33ada6b6ec0')}</p>}
        {approval.inspiration.action === 'prompt-draft-change' && <p>{sfDisplayCopy.text('/source_df93673cccfdd16f64a42e4d')}</p>}
        <pre className="whitespace-pre-wrap">{approval.inspiration.originalText}</pre></div>}
      {approval.inspiration.proposedText !== undefined && <div>
        {approval.inspiration.action === 'apply' && <p>{sfDisplayCopy.text('/source_40b330e05e83f247d9681c41')}</p>}
        {approval.inspiration.action === 'prompt-draft-change' && <p>{sfDisplayCopy.text('/source_1c1a976614320715a0a0702b')}</p>}
        <pre className="whitespace-pre-wrap">{approval.inspiration.proposedText}</pre></div>}
      {approval.inspiration.action === 'adopt' && <p>{sfDisplayCopy.text('/source_a2144c7e26b2ba9746ce8544')}</p>}
      {approval.inspiration.action === 'reject' && <p>{sfDisplayCopy.text('/source_739d407e9477ec82335bf8cf')}</p>}
    </div>}
    {approval.creativeRules && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.creativeRules.title}</p>
      {approval.creativeRules.recordId != null && <p>{sfDisplayCopy.text('/source_64afe8fb9cc4462dea742e69')} · #{approval.creativeRules.recordId}</p>}
      {approval.creativeRules.before && <div><p>{sfDisplayCopy.text('/source_1453d70e5445655b4018c562')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.creativeRules.before, null, 2)}</pre></div>}
      {approval.creativeRules.after && <div><p>{sfDisplayCopy.text('/source_c068e6379e80ac209ff907a0')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.creativeRules.after, null, 2)}</pre></div>}
      {approval.creativeRules.originalText !== undefined && <pre className="whitespace-pre-wrap">{approval.creativeRules.originalText}</pre>}
      {approval.creativeRules.proposedText !== undefined && <pre className="whitespace-pre-wrap">{approval.creativeRules.proposedText}</pre>}
    </div>}
    {approval.impactRegeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactRegeneration.title} · {approval.impactRegeneration.mode === 'outline'
        ? (sfDisplayCopy.text('/source_d96b1ebd5a06dd57101ad168')) : (sfDisplayCopy.text('/source_58ca09c9b8ea9f2b8db444db'))}</p>
      {approval.impactRegeneration.itemId && <p>{approval.impactRegeneration.itemId}</p>}
      {approval.impactRegeneration.artifactHash && <p><code>{approval.impactRegeneration.artifactHash}</code></p>}
      {approval.impactRegeneration.before && <div><p>{sfDisplayCopy.text('/source_85d3c862bcbb3c893dc7a44a')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.impactRegeneration.before, null, 2)}</pre></div>}
      {approval.impactRegeneration.after && <div><p>{sfDisplayCopy.text('/source_0555ef15809738e92524e3e4')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.impactRegeneration.after, null, 2)}</pre></div>}
      {approval.impactRegeneration.action === 'resume-adoption' && <p>{sfDisplayCopy.text('/source_4aa059cccf2bed5091d3550a')}</p>}
    </div>}
    {approval.impactRebuild && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.impactRebuild.title}</p>
      {approval.impactRebuild.chapterRetrieval && <p>{sfDisplayCopy.text('/source_e0c9c2c8223381ec65a42214')}</p>}
      {approval.impactRebuild.bookSummaries && <p>{sfDisplayCopy.text('/source_e1344c6678f8c57fe16eaa06')}</p>}
      {approval.impactRebuild.resume && <p>{sfDisplayCopy.text('/source_834b847a4099c0404034fb27')}</p>}
    </div>}
    {approval.chapterMemory && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chapterMemory.title}</p>
      {approval.chapterMemory.selections ? <>
        {approval.chapterMemory.existingForeshadow && <p>{sfDisplayCopy.text('/source_39f8643300e9f02009a2fa93')}</p>}
        {approval.chapterMemory.selections.some(row => row.action === 'apply') && <div>
          <p>{sfDisplayCopy.text('/source_89e06542d8f1cbdfa5739ede')}</p>
          <p className="whitespace-pre-wrap">{approval.chapterMemory.outlineSummary}</p>
        </div>}
        <ul className="space-y-2">{approval.chapterMemory.selections.map(row => <li key={`${row.section}:${row.index}`}>
          <p>{{ apply: sfDisplayCopy.text('/source_70d2f0af280d2e26e5b49656'), confirm: sfDisplayCopy.text('/source_2c398b1629e68526292ff36f'), dismiss: sfDisplayCopy.text('/source_9a0bc57a5bedfd82ccc58057'),
            foreshadow: sfDisplayCopy.text('/source_6d859d25d4f07fd1c2918e10') }[row.action]}</p>
          <p className="whitespace-pre-wrap">{row.text}</p>
        </li>)}</ul>
      </> : <ul>
        {approval.chapterMemory.hasSummary && <li>{<SfProjectMessage id="/source_066f1913c79332aca64a4f0d" />}</li>}
        {approval.chapterMemory.hasHandoff && <li>{sfDisplayCopy.text('/source_8aa4f2ddb7a4edbf74c2a815')}</li>}
        {approval.chapterMemory.hasReconciliation && <li>{zh ? <SfProjectMessage2 id="/source_ea5b4605b3d63a01116ae9d5" /> : 'Plan-to-manuscript reconciliation'}</li>}
      </ul>}
    </div>}
    {approval.chapterMemoryGeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chapterMemoryGeneration.title}</p>
      {approval.chapterMemoryGeneration.sourceKeys && <p>{sfDisplayCopy.text('/source_01b7c753d35563b6ed55985d')} · {approval.chapterMemoryGeneration.sourceKeys.join('、')}</p>}
      {approval.chapterMemoryGeneration.nextOutlineRead && <p>{sfDisplayCopy.text('/source_d2c521e2330c624376fe5e94')}</p>}
      {approval.chapterMemoryGeneration.action === 'adopt' && <p>{sfDisplayCopy.text('/source_e18ca090a7d5f0b7f4768086')}</p>}
      {approval.chapterMemoryGeneration.action === 'reject' && <p>{sfDisplayCopy.text('/source_eb13fe4015e1e68871601276')}</p>}
      {approval.chapterMemoryGeneration.action === 'abandon' && <p>{sfDisplayCopy.text('/source_95a22682f837586c6a063ca6')}</p>}
      {approval.chapterMemoryGeneration.draft && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.chapterMemoryGeneration.draft, null, 2)}</pre>}
    </div>}
    {approval.stateCard && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      {approval.stateCard.entity && <p className="font-medium">{approval.stateCard.entity}</p>}
      {approval.stateCard.problem && <p className="text-warning">{approval.stateCard.problem}</p>}
      {approval.stateCard.action === 'repair' && <p>{sfDisplayCopy.text('/source_af0c9ec16085e21dfc475939')}</p>}
      {approval.stateCard.count !== undefined && <p>{sfDisplayCopy.text('/source_582fb5added6640715115938')} · {approval.stateCard.count}</p>}
      {approval.stateCard.original !== undefined && <div><p>{sfDisplayCopy.text('/source_d49fdcc14cd321b2d0f38af0')}</p>
        <pre className="whitespace-pre-wrap">{approval.stateCard.original}</pre></div>}
      {approval.stateCard.proposed !== undefined && <div><p>{sfDisplayCopy.text('/source_c068e6379e80ac209ff907a0')}</p>
        <pre className="whitespace-pre-wrap">{approval.stateCard.proposed}</pre></div>}
    </div>}
    {approval.inventory && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      {approval.inventory.before && <div><p>{sfDisplayCopy.text('/source_eaef5fc73b633673d454afc3')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.inventory.before, null, 2)}</pre></div>}
      {approval.inventory.after && <div><p>{sfDisplayCopy.text('/source_906a403b49a482183bbf6bbc')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.inventory.after, null, 2)}</pre></div>}
      {approval.inventory.action === 'remove' && <p>{sfDisplayCopy.text('/source_c2c2e7448b523b2acd03e199')}</p>}
      {approval.inventory.totalsBefore && <div><p>{sfDisplayCopy.text('/source_cd9626be642585a8f0414507')}</p>
        <ul>{approval.inventory.totalsBefore.map((item, index) => <li key={index}>{item.heldByName} · {item.itemName} · {item.quantity}</li>)}</ul>
      </div>}
      {approval.inventory.totalsAfter && <div><p>{sfDisplayCopy.text('/source_c966164913da9cd52a8aea1d')}</p>
        <ul>{approval.inventory.totalsAfter.map((item, index) => <li key={index}>{item.heldByName} · {item.itemName} · {item.quantity}</li>)}</ul>
      </div>}
    </div>}
    {approval.knowledge && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.knowledge.character}</p>
      {approval.knowledge.chapter && <p><SfProjectMessage2 id="/source_f6f60107de445532431dc877" /> · {approval.knowledge.chapter}</p>}
      {approval.knowledge.factId !== undefined && <p>{zh ? <SfProjectMessage2 id="/source_36a6ee04b6a6df25c7dd6bf9" /> : 'Linked fact'} · #{approval.knowledge.factId}</p>}
      {approval.knowledge.action === 'create' && <p>{sfDisplayCopy.text('/source_d06b439284c71f19ffd539c4')}</p>}
      {approval.knowledge.action === 'confirm' && <p>{sfDisplayCopy.text('/source_007424fab2f66fcc37e3ea11')}</p>}
      {approval.knowledge.action === 'reject' && <p>{sfDisplayCopy.text('/source_7247086e7e91316f4389fe1c')}</p>}
      {approval.knowledge.action === 'projection' && <p>{sfDisplayCopy.text('/source_3a6b385cc127300ef1168403')} · {approval.knowledge.count}</p>}
      {approval.knowledge.details && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.knowledge.details, null, 2)}</pre>}
    </div>}
    {approval.fact && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{approval.fact.subject} · {approval.fact.predicate} · {approval.fact.value}</p>
      {approval.fact.quote && <blockquote className="whitespace-pre-wrap">{approval.fact.quote}</blockquote>}
      {approval.fact.decision === 'confirm' && <p>{sfDisplayCopy.text('/source_d7eecd54a282f2c37647981e')}</p>}
      {approval.fact.decision === 'reject' && <p>{sfDisplayCopy.text('/source_c7751058c25f5e90e0a49271')}</p>}
      {approval.fact.decision === 'replace-constitution' && <p>{sfDisplayCopy.text('/source_43020044038b60bcb97ac94d')}</p>}
      {!!approval.fact.conflicts?.length && <ul>{approval.fact.conflicts.map(row =>
        <li key={row.factId}>#{row.factId} · {row.value}{row.locked && <> · <SfProjectMessage2 id="/source_a5af09e82e1ec0059692f159" /></>}</li>)}</ul>}
    </div>}
    {approval.selectionEdit && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.selectionEdit.title} · <SfProjectMessage2 id="/source_f6f60107de445532431dc877" /> #{approval.selectionEdit.chapterId}</p>
      <p>{(new Map<string, string>([
        ['polish', sfDisplayCopy.text('/source_43702cd4a20474c5c9edcdc7')], ['expand', sfDisplayCopy.text('/source_4235b3f22cec32f009880fee')],
        ['condense', sfDisplayCopy.text('/source_3b5cdba889ab323f1dfef4af')], ['rewrite', sfDisplayCopy.text('/source_3ae48e6c0ea9debaf871c1fc')],
        ['deai', sfDisplayCopy.text('/source_5d2e6b396ee5bba2684cc97f')],
        ['deai-full', sfDisplayCopy.text('/source_017f66434a74ee3898c6a147')], ['check', sfDisplayCopy.text('/source_ac8ddd31cba1915f659953c8')],
        ['adopt', sfDisplayCopy.text('/source_cf067909e042186e670eafd7')],
        ['acknowledge', sfDisplayCopy.text('/source_344f5b07031277f069a017c5')], ['reject', sfDisplayCopy.text('/source_13098aaf27217723f33d05fc')],
        ['recover', sfDisplayCopy.text('/source_6f397b549f64beebc285e5a9')], ['stop', sfDisplayCopy.text('/source_75e46954787793dabece433f')],
        ['abandon', sfDisplayCopy.text('/source_af68cb6a74150fb2288d82c8')],
        ['source', sfDisplayCopy.text('/source_c2a6663ff76b52f40f15d53a')], ['candidate', sfDisplayCopy.text('/source_56eccf43069911ceea5a4141')],
        ['response', sfDisplayCopy.text('/source_808af8116d7eb9c1dfe80a3c')],
      ])).get(approval.selectionEdit.action)}</p>
      {approval.selectionEdit.range && <p>{approval.selectionEdit.range.whole ? (sfDisplayCopy.text('/source_b8fa99d85491cee188e8ab79'))
        : `${sfDisplayCopy.text('/source_0900e8e3cfa6697e3ee62070')} ${approval.selectionEdit.range.from}–${approval.selectionEdit.range.to}`}</p>}
      {approval.selectionEdit.instruction && <p>{approval.selectionEdit.instruction}</p>}
      {approval.selectionEdit.source !== undefined && <div><p>{zh ? '原正文' : <SfProjectMessage2 id="/source_878da2a0e389865476f28268" />}</p><pre className="whitespace-pre-wrap">{approval.selectionEdit.source}</pre></div>}
      {approval.selectionEdit.proposed !== undefined && <div><p>{sfDisplayCopy.text('/source_c1801ccfd50da78d6ea58a59')}</p><pre className="whitespace-pre-wrap">{approval.selectionEdit.proposed}</pre></div>}
    </div>}
    {approval.prose && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.prose.title}</p>
      {approval.prose.operation && <p>{approval.prose.operation === 'continue' ? (zh ? <SfProjectMessage2 id="/source_1ce7ce9e4fc7f4cb0aaf896a" /> : 'Continue') : (sfDisplayCopy.text('/source_6af617f45baac7656bceee6d'))}</p>}
      {approval.prose.control === 'stop' && <p>{sfDisplayCopy.text('/source_bede550c115a8fe9aadb68ed')}</p>}
      {approval.prose.control === 'resume' && <p>{sfDisplayCopy.text('/source_a9f8eaa84490053aea095d11')}</p>}
      {approval.prose.replacing && <p>{sfDisplayCopy.text('/source_8ad377ef3c8f9ff570456281')}</p>}
      {approval.prose.lengthPlan?.mode === 'explicit' && <p>{zh
        ? describeTaskLengthPlanV1(approval.prose.lengthPlan)
        : [approval.prose.lengthPlan.basis === 'additional-text' ? 'New text' : 'Final text',
          approval.prose.lengthPlan.intent.acceptance.minWords ?? '–', approval.prose.lengthPlan.intent.acceptance.maxWords ?? '–'].join(' · ')}</p>}
      {approval.prose.downstream && <div>
        <p>{sfDisplayCopy.text('/source_4775d1f09d0dc5172a896c55')} · {approval.prose.downstream.tasks.join('，')}</p>
        <p>{sfDisplayCopy.text('/source_5e9fa87b2de301b8e698dd75')} · {approval.prose.downstream.policy}</p>
        {approval.prose.downstream.estimate && <p>
          {sfDisplayCopy.text('/source_978fc11cc9ea42e851d6dad9')} · {approval.prose.downstream.estimate.modelCalls}
          {' · '}{sfDisplayCopy.text('/source_9cb255b6d67679ba6c549b68')} · {approval.prose.downstream.estimate.costUsd
            ? `$${approval.prose.downstream.estimate.costUsd.max.toFixed(4)}` : (<SfProjectMessage id="/source_f1632d9b47563ba85c183880" />)}
        </p>}
        {approval.prose.downstream.reason && <p>{approval.prose.downstream.reason}</p>}
        {approval.prose.action === 'adopt' && approval.prose.downstream.policy === 'auto-with-budget' && !approval.prose.downstream.reason
          && <p>{sfDisplayCopy.text('/source_75934c3f32b63cb13ffff513')}</p>}
        {!!approval.prose.downstream.models.length && <ul>{approval.prose.downstream.models.map(model =>
          <li key={model.category}>{model.category} · {model.provider} / {model.model} · {model.destination}</li>)}</ul>}
      </div>}
      {approval.prose.instruction && <p>{approval.prose.instruction}</p>}
      {approval.prose.action && <p>{approval.prose.action === 'adopt' ? (sfDisplayCopy.text('/source_2f77f4febc1af98219497471'))
        : approval.prose.action === 'revise' ? (sfDisplayCopy.text('/source_e2434f51df69c2c20e8e4e03')) : (sfDisplayCopy.text('/source_0fcc10917e9b3adaf6f74274'))}</p>}
      {approval.prose.draft && <pre className="whitespace-pre-wrap">{approval.prose.draft}</pre>}
    </div>}
    {approval.candidateDraftSave && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{sfDisplayCopy.text('/source_b9b5c7009387f2d2754d5dd7')}</p>
      <p>{approval.candidateDraftSave.stage} · #{approval.candidateDraftSave.runId}</p>
      <p>{sfDisplayCopy.text('/source_5b04768d12c1f2a89b77ed41')} · {approval.candidateDraftSave.previousHash ?? (sfDisplayCopy.text('/source_3322a8d14f39fa7fa8a609f5'))}</p>
      {approval.candidateDraftSave.selectedKeys && <p>{sfDisplayCopy.text('/source_5ce6b83eb7045e49f2b327aa')} · {approval.candidateDraftSave.selectedKeys.join('，') || '–'}</p>}
      <pre className="whitespace-pre-wrap">{approval.candidateDraftSave.text}</pre>
    </div>}
  </>
}
