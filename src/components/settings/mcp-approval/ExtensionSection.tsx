import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import {
  ExtensionPublicationApproval, ExtensionPublicationReadApproval, ExtensionToolApproval,
  ExtensionAiApproval, ExtensionRecordApproval, ExtensionChangeApproval,
} from './Extensions'
import type { ApprovalView } from './use-approval'

export function ExtensionSection({
  approval, zh, extensionToolToken, setExtensionToolToken,
}: ApprovalView['extension']) {
  const consentCopy = useConsentCopy()
  return <>
    {approval.workshop?.kind === 'open' && approval.workshop.enablePreview && <p className="mt-2 text-sm">
      {consentCopy.text('/source_011e06f9b6bc8f113df43a31')}
    </p>}
    {approval.workshop?.kind === 'safe-mode' && <p className="mt-2 text-sm">
      {approval.workshop.reloading ? (consentCopy.text('/source_adffebc8ca39aee65dfb4584'))
        : (consentCopy.text('/source_8a49f93a6236106c5325bfc3'))}
    </p>}
    {(approval.workshop?.kind === 'read-catalog' || approval.workshop?.kind === 'install-catalog') &&
      <div className="mt-2 space-y-1 break-words text-sm">
        <p>{consentCopy.text('/source_9ef24e3d3bb83c92a14bf8b6')} · <code className="break-all">{approval.workshop.address}</code></p>
        {approval.workshop.kind === 'install-catalog' && <>
          <p><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (approval.workshop.pluginId), p1: (approval.workshop.version)}} /></p>
          <p>SHA-256 · <code className="break-all">{approval.workshop.digest}</code></p>
          <p>{consentCopy.text('/source_35abf2bf5bb4300506c6888d')}</p>
        </>}
      </div>}
    {approval.workshop?.kind === 'uninstall' && <div className="mt-2 space-y-1 break-words text-sm">
      <p><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (approval.workshop.package.name), p1: (approval.workshop.package.version)}} /></p>
      <p>SHA-256 · <code className="break-all">{approval.workshop.package.digest}</code></p>
      <p>{consentCopy.text('/source_43b95301f0d4349d11c4285c')}</p>
    </div>}
    {approval.extensionChange && <ExtensionChangeApproval review={approval.extensionChange} zh={zh} />}
    {approval.extensionRecord && <ExtensionRecordApproval review={approval.extensionRecord} zh={zh} />}
    {approval.extensionTool && <>
      <ExtensionToolApproval review={approval.extensionTool} zh={zh} />
      {approval.extensionTool.kind !== 'read' && <label className="mt-2 grid gap-1 text-sm">
        {consentCopy.text('/source_5e6aea46599233d83453a7e3')}
        <input type="password" autoComplete="off" spellCheck={false} value={extensionToolToken}
          onChange={event => setExtensionToolToken(event.target.value)} />
      </label>}
    </>}
    {approval.extensionAi && <ExtensionAiApproval review={approval.extensionAi} zh={zh} />}
    {approval.extensionPublication && <ExtensionPublicationApproval review={approval.extensionPublication} zh={zh} />}
    {approval.extensionPublicationRead && <ExtensionPublicationReadApproval review={approval.extensionPublicationRead} zh={zh} />}
    {approval.workshopWorkflow && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.workshopWorkflow.name} · {approval.workshopWorkflow.pluginId} · v{approval.workshopWorkflow.version}</p>
      <p>SHA-256 · <code className="break-all">{approval.workshopWorkflow.packageDigest}</code></p>
      <p>{approval.workshopWorkflow.nodes} {consentCopy.text('/source_cc2f99ad82d90c66adaac1df')} · {approval.workshopWorkflow.edges} {consentCopy.text('/source_cda402e5c03245e736c4723e')}</p>
      <p>{consentCopy.text('/source_2b616cf727218acd3269e718')}</p>
    </div>}
  </>
}
