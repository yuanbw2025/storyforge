import { useProjectCopy } from '../../../i18n/project-copy-react'
import { type ApprovalProps, useApproval } from './use-approval'
import { HeaderSection } from './HeaderSection'
import { ExtensionSection } from './ExtensionSection'
import { WritingSection } from './WritingSection'
import { ProductionSection } from './ProductionSection'
import { CreatorSection } from './CreatorSection'
import { AvgSection } from './AvgSection'
import { AdventureSection } from './AdventureSection'
import { DeviceSection } from './DeviceSection'
import { EditorSection } from './EditorSection'
import { CommunitySection } from './CommunitySection'
import { EvidenceSection } from './EvidenceSection'
import { ActionsSection } from './ActionsSection'

export default function AuthorApproval(props: ApprovalProps) {
  const view = useApproval(props)
  const { dialog, withdraw } = view
  const copy = useProjectCopy()
  return <dialog
    ref={dialog}
    onCancel={event => { event.preventDefault(); withdraw() }}
    aria-label={copy.text('/source_3c78d7c1e3fc0fed5b616550')}
    className="w-[min(92vw,36rem)] rounded-xl border border-border bg-bg-surface p-6 text-text-primary shadow-xl backdrop:bg-black/50"
  >
    <HeaderSection {...view.header} />
    <ExtensionSection {...view.extension} />
    <WritingSection {...view.writing} />
    <ProductionSection {...view.production} />
    <CreatorSection {...view.creator} />
    <AvgSection {...view.avg} />
    <AdventureSection {...view.adventure} />
    <DeviceSection {...view.device} />
    <EditorSection {...view.editor} />
    <CommunitySection {...view.community} />
    <EvidenceSection {...view.evidence} />
    <ActionsSection {...view.actions} />
  </dialog>
}
