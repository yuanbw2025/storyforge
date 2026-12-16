import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import {
  ExtensionPublicationApproval, ExtensionPublicationReadApproval, ExtensionToolApproval,
  ExtensionAiApproval, ExtensionRecordApproval, ExtensionChangeApproval,
} from './Extensions'
import type { ApprovalView } from './use-approval'

export function ExtensionSection({
  approval, zh, extensionToolToken, setExtensionToolToken,
}: ApprovalView['extension']) {
  return <>
    {approval.workshop?.kind === 'open' && approval.workshop.enablePreview && <p className="mt-2 text-sm">
      {zh ? '打开前启用创意工坊开发预览。' : 'Enable Workshop development preview before opening it.'}
    </p>}
    {approval.workshop?.kind === 'safe-mode' && <p className="mt-2 text-sm">
      {approval.workshop.reloading ? (zh ? '确认后此窗口会重载。重新授权同一标签页即可查询这次操作。'
        : 'This window reloads after approval. Authorize the same tab again to check this operation.')
        : (zh ? '当前窗口已经是请求的安全模式状态。' : 'This window already uses the requested safe mode setting.')}
    </p>}
    {(approval.workshop?.kind === 'read-catalog' || approval.workshop?.kind === 'install-catalog') &&
      <div className="mt-2 space-y-1 break-words text-sm">
        <p>{zh ? '目录地址' : 'Catalog address'} · <code className="break-all">{approval.workshop.address}</code></p>
        {approval.workshop.kind === 'install-catalog' && <>
          <p><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (approval.workshop.pluginId), p1: (approval.workshop.version)}} /></p>
          <p>SHA-256 · <code className="break-all">{approval.workshop.digest}</code></p>
          <p>{zh ? '下载校验后的安装包及依赖。启用时需要作者确认。'
            : 'Download the verified package and dependencies. Activation requires author approval.'}</p>
        </>}
      </div>}
    {approval.workshop?.kind === 'uninstall' && <div className="mt-2 space-y-1 break-words text-sm">
      <p><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (approval.workshop.package.name), p1: (approval.workshop.package.version)}} /></p>
      <p>SHA-256 · <code className="break-all">{approval.workshop.package.digest}</code></p>
      <p>{zh ? '重装相同文件后，可以继续使用项目里的插件数据。'
        : 'Reinstall the same file to use the plugin’s existing project data again.'}</p>
    </div>}
    {approval.extensionChange && <ExtensionChangeApproval review={approval.extensionChange} zh={zh} />}
    {approval.extensionRecord && <ExtensionRecordApproval review={approval.extensionRecord} zh={zh} />}
    {approval.extensionTool && <>
      <ExtensionToolApproval review={approval.extensionTool} zh={zh} />
      {approval.extensionTool.kind !== 'read' && <label className="mt-2 grid gap-1 text-sm">
        {zh ? '工具访问令牌（服务需要时填写，仅供本次连接）' : 'Tool access token (optional, for this connection)'}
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
      <p>{approval.workshopWorkflow.nodes} {zh ? '个节点' : 'nodes'} · {approval.workshopWorkflow.edges} {zh ? '条连线' : 'connections'}</p>
      <p>{zh ? '确认后可在节点工作台编辑副本，并在那里另行开始运行。'
        : 'After approval, edit the copy in the node workbench and start it there when ready.'}</p>
    </div>}
  </>
}
