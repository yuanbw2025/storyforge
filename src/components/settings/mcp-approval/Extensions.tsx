import type { LangCode } from '../../../i18n/catalog'
import { readPreparedProjectCopy } from '../../../i18n/project-copy-value'
import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import type { McpApproval } from '../../../lib/storyforge-mcp/application'

export function ExtensionPublicationApproval({ review }: { review: NonNullable<McpApproval['extensionPublication']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (review.pluginId), p1: (review.version), p2: (review.contributionId)}} /></p>
    <p>SHA-256 · <code className="break-all">{review.packageDigest}</code></p>
    {review.kind === 'world-semantics' ? <>
      <p>{consentCopy.text('/source_54e5f403276788d2ee2a0e65')}</p>
      <div className="max-h-60 space-y-2 overflow-auto">
        {review.entries.map(entry => <article key={entry.key} className="rounded border border-border p-2">
          <p className="font-medium">{entry.name} · {consentCopy.text('/source_ff8f65cf0c8f97d395b9bcb6')} {entry.revision}</p>
          <p className="whitespace-pre-wrap">{entry.summary}</p>
          <p className="whitespace-pre-wrap">{entry.description}</p>
          {Object.entries(entry.fields).filter(([key]) => key !== 'extensionSource').map(([key, value]) =>
            <p key={key} className="whitespace-pre-wrap">{key} · {value}</p>)}
        </article>)}
      </div>
    </> : <>
      <p>{review.title} · {review.ruleSystemVersion} · {review.actionCount} {consentCopy.text('/source_8132307541ebdcfa37b3dcb7')}</p>
      <p>{review.ruleSystemId} · {review.attribution}</p>
      <p>SHA-256 · <code className="break-all">{review.contentHash}</code></p>
      <p>{consentCopy.text('/source_b21fdf1358be13a89b90ac97')}</p>
    </>}
  </div>
}

export function ExtensionPublicationReadApproval({ review }: { review: NonNullable<McpApproval['extensionPublicationRead']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.pluginId} · {review.contributionId} · {review.size} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /></p>
    <p>SHA-256 · <code className="break-all">{review.sha256}</code></p>
    {review.changedSincePublication && <p>{consentCopy.text('/source_a626e6bea21e995daeeeab72')}</p>}
    <details>
      <summary>{consentCopy.text('/source_5b6081abce07379a29bad8f5')}</summary>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
      {review.previewTruncated && <p>{consentCopy.text('/source_9879ab79b8db4f7ea7855dd0')}</p>}
    </details>
  </div>
}

export const EXTENSION_AI_BUTTONS = {
  start: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d6e0c1f04ac02a5ab184a97b'),
  read: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_8f85e902585eb6dc01e4d2d5'),
  edit: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_6163a51606f0a2607dcf3c25'),
  adopt: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_52432d1a4e8312bc1b44a160'),
  discard: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_2c92d1d7426a880f5b08d863'),
  stop: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_8469678bc7615eaa2045e192'),
}

export const EXTENSION_TOOL_BUTTONS = {
  start: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_cec9985205ae46df3401b2d7'),
  read: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_9c1ae55927dea69d49181896'),
  query: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5611b955dcbd54210b039d5e'),
  cancel: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f615a444ad7efed9ec5bd11d'),
}

export function ExtensionToolApproval({ review }: { review: NonNullable<McpApproval['extensionTool']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  const owner = review.owner === 'world' ? (consentCopy.text('/source_dfc25b6aa4e94136bf47f635')) : (consentCopy.text('/source_9e672d69b5312acbb02f5636'))
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{owner} · {review.kind === 'start' ? `${review.pluginName} · v${review.version}` : review.pluginId} · {review.tool}</p>
    <p>SHA-256 · <code className="break-all">{review.packageDigest}</code></p>
    {review.kind === 'read' ? <>
      <p><SfProjectMessage id="/source_a2344135aa5b4002beaa8741" params={{p0: review.runId}} /> · <SfProjectMessage
        id="/source_006fd636e8b98c4e54bec8c1" params={{p0: review.size, p1: review.sha256}} /></p>
      <details>
        <summary>{consentCopy.text('/source_c783441b8b690b9329071560')}</summary>
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
        {review.previewTruncated && <p>{consentCopy.text('/source_e47397a3bc5585e8540ff3bd')}</p>}
      </details>
    </> : <>
      <p>{review.connector.title} · {review.connector.url} · {review.connector.protocol}</p>
      {review.kind === 'start' ? <>
        <p>{consentCopy.text('/source_9fc7330154eccffde8395fcf')}</p>
        <pre aria-label={consentCopy.text('/source_e28b7ad29668d9f13dd83c84')} className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.input}</pre>
      </> : <p>{consentCopy.text('/source_62455aff6898a88bb5bef9dc')} {review.taskId} · {review.remoteStatus}</p>}
    </>}
  </div>
}

export function ExtensionAiApproval({ review, zh }: { review: NonNullable<McpApproval['extensionAi']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (review.pluginName), p1: (review.pluginVersion), p2: (review.taskTitle)}} /></p>
    <p>{review.owner === 'world' ? (zh ? <SfProjectMessage2 id="/source_a68bf12b8eb4fb35f7e95b0d" /> : 'Current World') : (zh ? <SfProjectMessage2 id="/source_3affe56c87ba204f25e52534" /> : 'Current Work')}
      {' · '}{review.recordKey} · {review.outputSchema}</p>
    <p>SHA-256 · <code className="break-all">{review.packageDigest}</code></p>
    {review.kind === 'start' ? <>
      <p>{consentCopy.text('/source_1ae17b39fdb6c14f702418f6')} · {review.contextSources.join('、')}</p>
      <p>{consentCopy.text('/source_8a2b71f4c0b34bc364417f7a')} {review.profileRevision} · {review.recordRevision === null
        ? (consentCopy.text('/source_9e0a9f4f6bb2d2647f7c4b9d')) : (consentCopy.text('/source_afa763f99ba2163aeddb0f81')) + review.recordRevision}</p>
      {review.instruction && <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.instruction}</pre>}
    </> : <>
      <p>{consentCopy.text('/source_cb80c76789a211892d78f70b')} #{review.runId} · {consentCopy.text('/source_aa33a5c207d71e4b5f260c2a')} {review.sequence}</p>
      {review.sha256 && <details>
        <summary>{consentCopy.text('/source_4c1f3fc30803ecb3c45f7e9c')}</summary>
        <p>{review.size} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /> · SHA-256 · <code className="break-all">{review.sha256}</code></p>
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
        {review.previewTruncated && <p>{consentCopy.text('/source_9879ab79b8db4f7ea7855dd0')}</p>}
      </details>}
    </>}
  </div>
}

export function ExtensionRecordApproval({ review, zh }: { review: NonNullable<McpApproval['extensionRecord']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  const { plugin, record } = review
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.owner === 'world' ? (zh ? <SfProjectMessage2 id="/source_a68bf12b8eb4fb35f7e95b0d" /> : 'Current World') : (zh ? <SfProjectMessage2 id="/source_3affe56c87ba204f25e52534" /> : 'Current Work')}
      {' · '}{plugin.pluginId} · v{plugin.version}</p>
    <p>{record.key} · {consentCopy.text('/source_38a726f6c52e2f4940ee4869')} {record.generation} · {consentCopy.text('/source_ff8f65cf0c8f97d395b9bcb6')} {record.revision}</p>
    <p>{record.schemaId} v{record.schemaVersion} · {review.size} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /></p>
    <p>SHA-256 · <code className="break-all">{review.sha256}</code></p>
    <details>
      <summary>{consentCopy.text('/source_3ec168169da5c50d97cff93c')}</summary>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words">{review.preview}</pre>
      {review.previewTruncated && <p>{consentCopy.text('/source_898e8c9570952ef2ae656784')}</p>}
    </details>
  </div>
}

export function ExtensionChangeApproval({ review }: { review: NonNullable<McpApproval['extensionChange']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  const packages = review.packages.length ? review.packages : [review.target ?? review.current].filter(value => value !== undefined)
  return <div className="mt-2 max-h-64 space-y-2 overflow-auto break-words text-sm">
    <p>{review.owner === 'world' ? (consentCopy.text('/source_9ec7a945db33eff1a2a20257'))
      : (consentCopy.text('/source_62f286e09ee24fcbe7522130'))}</p>
    {review.profile && <p><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (consentCopy.text('/source_33cfc7e0fa093859094dd9d3')), p1: (review.profile.version), p2: (review.profile.generation)}} /></p>}
    {packages.map(pkg => <div key={pkg.digest} className="rounded border border-border p-2">
      <p>{pkg.name} · {pkg.author} · v{pkg.version}</p>
      <p>{pkg.pluginId} · <code className="break-all">{pkg.digest}</code></p>
      <p>{consentCopy.text('/source_624c4aec3e87ac0641563f92')} · {pkg.permissions.join('、') || (consentCopy.text('/source_a854d44f5c7510b24a06471a'))}</p>
      {pkg.networkOrigins.length > 0 && <p>{consentCopy.text('/source_c93ba8f5ef0d45f049bf76e1')} · {pkg.networkOrigins.join('、')}</p>}
      {pkg.connectorOrigins.length > 0 && <p>{consentCopy.text('/source_c8ecebb7dd44baa6958dd9a2')} · {pkg.connectorOrigins.join('、')}</p>}
    </div>)}
    {review.packages.some(pkg => pkg.kind === 'feature') && <p>
      {consentCopy.text('/source_a65e186bb54abb39e8bea8e3')}
    </p>}
    {review.kind === 'upgrade' && <p>{consentCopy.text('/source_deb107ed01156bca305fd123')}</p>}
    {review.kind === 'restore' && <p>{consentCopy.text('/source_6e039b0796df86710ed366ff')}</p>}
    {review.generation != null && <p>{consentCopy.text('/source_850453e186bde77be0276482')} · {review.generation} · {review.records} <SfProjectMessage2 id="/source_86eb3e0ec9f3456e9572dda3" /></p>}
  </div>
}
