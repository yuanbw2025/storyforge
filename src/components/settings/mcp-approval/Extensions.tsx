import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import type { McpApproval } from '../../../lib/storyforge-mcp/application'

export function ExtensionPublicationApproval({ review, zh }: { review: NonNullable<McpApproval['extensionPublication']>; zh: boolean }) {
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (review.pluginId), p1: (review.version), p2: (review.contributionId)}} /></p>
    <p>SHA-256 · <code className="break-all">{review.packageDigest}</code></p>
    {review.kind === 'world-semantics' ? <>
      <p>{zh ? '所选内容将写入可编辑的世界词条。' : 'The selected content will be copied into editable world entries.'}</p>
      <div className="max-h-60 space-y-2 overflow-auto">
        {review.entries.map(entry => <article key={entry.key} className="rounded border border-border p-2">
          <p className="font-medium">{entry.name} · {zh ? '记录修订' : 'Record revision'} {entry.revision}</p>
          <p className="whitespace-pre-wrap">{entry.summary}</p>
          <p className="whitespace-pre-wrap">{entry.description}</p>
          {Object.entries(entry.fields).filter(([key]) => key !== 'extensionSource').map(([key, value]) =>
            <p key={key} className="whitespace-pre-wrap">{key} · {value}</p>)}
        </article>)}
      </div>
    </> : <>
      <p>{review.title} · {review.ruleSystemVersion} · {review.actionCount} {zh ? '种行动' : 'actions'}</p>
      <p>{review.ruleSystemId} · {review.attribution}</p>
      <p>SHA-256 · <code className="break-all">{review.contentHash}</code></p>
      <p>{zh ? '规则将保存到当前跑团作品的规则库。制作时可选择这一版本。'
        : 'The rules will be saved in this tabletop Work’s rule library. Select this version when configuring production.'}</p>
    </>}
  </div>
}

export function ExtensionPublicationReadApproval({ review, zh }: { review: NonNullable<McpApproval['extensionPublicationRead']>; zh: boolean }) {
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.pluginId} · {review.contributionId} · {review.size} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /></p>
    <p>SHA-256 · <code className="break-all">{review.sha256}</code></p>
    {review.changedSincePublication && <p>{zh ? '保存的记录在导入后有过更新。' : 'The saved records have changed since the import.'}</p>}
    <details>
      <summary>{zh ? '核对当前保存的 JSON' : 'Review currently saved JSON'}</summary>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
      {review.previewTruncated && <p>{zh ? '此处显示开头。' : 'The preview shows the beginning.'}</p>}
    </details>
  </div>
}

export const EXTENSION_AI_BUTTONS = {
  start: { zh: '确认开始生成', en: 'Confirm generation' },
  read: { zh: '披露任务原件', en: 'Disclose original text' },
  edit: { zh: '保存候选修改', en: 'Save candidate draft' },
  adopt: { zh: '确认写入插件内容', en: 'Adopt into plugin records' },
  discard: { zh: '放弃此候选', en: 'Discard this candidate' },
  stop: { zh: '停止本次请求', en: 'Stop this request' },
}

export const EXTENSION_TOOL_BUTTONS = {
  start: { zh: '确认执行一次外部工具', en: 'Run the external tool once' },
  read: { zh: '披露工具结果 JSON', en: 'Disclose tool result JSON' },
  query: { zh: '查询已有外部任务', en: 'Query the existing external task' },
  cancel: { zh: '取消已有外部任务', en: 'Cancel the existing external task' },
}

export function ExtensionToolApproval({ review, zh }: { review: NonNullable<McpApproval['extensionTool']>; zh: boolean }) {
  const owner = review.owner === 'world' ? (zh ? '当前世界' : 'Current World') : (zh ? '当前作品' : 'Current Work')
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{owner} · {review.kind === 'start' ? `${review.pluginName} · v${review.version}` : review.pluginId} · {review.tool}</p>
    <p>SHA-256 · <code className="break-all">{review.packageDigest}</code></p>
    {review.kind === 'read' ? <>
      <p><SfProjectMessage id="/source_a2344135aa5b4002beaa8741" params={{p0: review.runId}} /> · <SfProjectMessage
        id="/source_006fd636e8b98c4e54bec8c1" params={{p0: review.size, p1: review.sha256}} /></p>
      <details>
        <summary>{zh ? '核对将披露的结果 JSON' : 'Review the result JSON to disclose'}</summary>
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
        {review.previewTruncated && <p>{zh ? '完整结果可在工坊的外部工具记录查看。' : 'Workshop tool history shows the full result.'}</p>}
      </details>
    </> : <>
      <p>{review.connector.title} · {review.connector.url} · {review.connector.protocol}</p>
      {review.kind === 'start' ? <>
        <p>{zh ? '将向此服务发送下列参数，结果保存到工坊工具记录。' : 'These arguments will be sent to this service. Workshop saves the result in tool history.'}</p>
        <pre aria-label={zh ? '将发送的工具参数' : 'Tool arguments to send'} className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.input}</pre>
      </> : <p>{zh ? '已登记的外部任务' : 'Existing external task'} {review.taskId} · {review.remoteStatus}</p>}
    </>}
  </div>
}

export function ExtensionAiApproval({ review, zh }: { review: NonNullable<McpApproval['extensionAi']>; zh: boolean }) {
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (review.pluginName), p1: (review.pluginVersion), p2: (review.taskTitle)}} /></p>
    <p>{review.owner === 'world' ? (zh ? <SfProjectMessage2 id="/source_a68bf12b8eb4fb35f7e95b0d" /> : 'Current World') : (zh ? <SfProjectMessage2 id="/source_3affe56c87ba204f25e52534" /> : 'Current Work')}
      {' · '}{review.recordKey} · {review.outputSchema}</p>
    <p>SHA-256 · <code className="break-all">{review.packageDigest}</code></p>
    {review.kind === 'start' ? <>
      <p>{zh ? '读取来源' : 'Context sources'} · {review.contextSources.join('、')}</p>
      <p>{zh ? '插件修订' : 'Plugin revision'} {review.profileRevision} · {review.recordRevision === null
        ? (zh ? '新记录' : 'New record') : (zh ? '目标记录修订 ' : 'Target record revision ') + review.recordRevision}</p>
      {review.instruction && <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.instruction}</pre>}
    </> : <>
      <p>{zh ? '原生运行' : 'Native run'} #{review.runId} · {zh ? '当前序号' : 'Current sequence'} {review.sequence}</p>
      {review.sha256 && <details>
        <summary>{zh ? '核对本次内容' : 'Review the text'}</summary>
        <p>{review.size} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /> · SHA-256 · <code className="break-all">{review.sha256}</code></p>
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
        {review.previewTruncated && <p>{zh ? '此处显示开头。' : 'The preview shows the beginning.'}</p>}
      </details>}
    </>}
  </div>
}

export function ExtensionRecordApproval({ review, zh }: { review: NonNullable<McpApproval['extensionRecord']>; zh: boolean }) {
  const { plugin, record } = review
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.owner === 'world' ? (zh ? <SfProjectMessage2 id="/source_a68bf12b8eb4fb35f7e95b0d" /> : 'Current World') : (zh ? <SfProjectMessage2 id="/source_3affe56c87ba204f25e52534" /> : 'Current Work')}
      {' · '}{plugin.pluginId} · v{plugin.version}</p>
    <p>{record.key} · {zh ? '数据代' : 'Data generation'} {record.generation} · {zh ? '记录修订' : 'Record revision'} {record.revision}</p>
    <p>{record.schemaId} v{record.schemaVersion} · {review.size} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /></p>
    <p>SHA-256 · <code className="break-all">{review.sha256}</code></p>
    <details>
      <summary>{zh ? '核对保存的 JSON' : 'Review the saved JSON'}</summary>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
      {review.previewTruncated && <p>{zh ? '此处显示开头，完整记录可在当前范围的插件工作台查看。'
        : 'The preview shows the beginning. The full record is available in this scope’s Workshop workbench.'}</p>}
    </details>
  </div>
}

export function ExtensionChangeApproval({ review, zh }: { review: NonNullable<McpApproval['extensionChange']>; zh: boolean }) {
  const packages = review.packages.length ? review.packages : [review.target ?? review.current].filter(value => value !== undefined)
  return <div className="mt-2 max-h-64 space-y-2 overflow-auto break-words text-sm">
    <p>{review.owner === 'world' ? (zh ? '目标数据归当前世界' : 'The selected World owns the data')
      : (zh ? '目标数据归当前作品' : 'The selected Work owns the data')}</p>
    {review.profile && <p><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (zh ? '当前版本和数据代' : 'Current version and data generation'), p1: (review.profile.version), p2: (review.profile.generation)}} /></p>}
    {packages.map(pkg => <div key={pkg.digest} className="rounded border border-border p-2">
      <p>{pkg.name} · {pkg.author} · v{pkg.version}</p>
      <p>{pkg.pluginId} · <code className="break-all">{pkg.digest}</code></p>
      <p>{zh ? '声明的权限' : 'Declared permissions'} · {pkg.permissions.join('、') || (zh ? '无' : 'None')}</p>
      {pkg.networkOrigins.length > 0 && <p>{zh ? '网络来源' : 'Network origins'} · {pkg.networkOrigins.join('、')}</p>}
      {pkg.connectorOrigins.length > 0 && <p>{zh ? '外部工具服务来源' : 'External tool service origins'} · {pkg.connectorOrigins.join('、')}</p>}
    </div>)}
    {review.packages.some(pkg => pkg.kind === 'feature') && <p>
      {zh ? '功能插件属于可信本地代码，可访问同一浏览器中的数据。请确认你信任这些作者和文件。'
        : 'Feature plugins run as trusted local code and can access data in this browser. Confirm you trust these authors and files.'}
    </p>}
    {review.kind === 'upgrade' && <p>{zh ? '升级会执行该版本的迁移并校验结果，旧数据代留作恢复。'
      : 'Upgrade runs this version’s migration and verifies its output. Earlier data generations are kept for recovery.'}</p>}
    {review.kind === 'restore' && <p>{zh ? '将选定数据代复制到新数据代，保留较新的编辑。'
      : 'Copy the selected generation into a new generation and keep the newer records.'}</p>}
    {review.generation != null && <p>{zh ? '所选数据代' : 'Selected generation'} · {review.generation} · {review.records} <SfProjectMessage2 id="/source_86eb3e0ec9f3456e9572dda3" /></p>}
  </div>
}
