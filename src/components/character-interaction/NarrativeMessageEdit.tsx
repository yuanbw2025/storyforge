import { useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import {useState} from 'react'
import type {ChatMessageEditPlanV1} from '../../lib/character-interaction/narrative-edit'
import type {ChatMessageEditDraftV1} from '../../lib/types/chat-narrative'

export function MessageEditPreview(props: {plan: ChatMessageEditPlanV1; disabled: boolean; maxCharacters: number; onConfirm: (text: string) => void; onCancel: () => void}) {
  const sfProjectCopy = useSfProjectCopy()

  const [text, setText] = useState(props.plan.text)
  const continuation = props.plan.mode === 'continue'
  return <section data-testid="chat-edit-preview" className="space-y-3 rounded border border-accent/30 bg-bg-surface p-4">
    <h2 className="text-sm font-semibold">{continuation ? <SfProjectMessage2 id="/source_4a80532844abde64bf248cf2" /> : <SfProjectMessage2 id="/source_ddc087fc2a18f2451a16350e" />}</h2>
    <p className="text-xs text-text-muted"><SfProjectMessage id="/source_8cea003eab03361fc3fdd9ad" params={{p0: (Math.max(0, props.plan.removedMessageCount - 1))}} /></p>
    <textarea aria-label={continuation ? sfProjectCopy.text("/source_1054be79911c1d82ca8885ba") : sfProjectCopy.text("/source_9508d32eca1fc08ee31affc9")} readOnly={continuation} rows={4} value={text} disabled={props.disabled} onChange={event => setText(event.target.value)} className="w-full rounded border border-border bg-bg-base p-2 text-sm" />
    <p className="text-xs text-text-muted">{continuation ? <SfProjectMessage2 id="/source_0a21aa15ea2187627baa09f7" /> : props.plan.role === 'character' ? <SfProjectMessage2 id="/source_87a43aa81966b139398bf664" /> : <SfProjectMessage2 id="/source_9d25d72739a95f36160dfe21" />}</p>
    <div className="flex gap-2"><button disabled={props.disabled || !text.trim()} onClick={() => props.onConfirm(text.trim())} className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40">{continuation ? <SfProjectMessage2 id="/source_20eda8cd1bb9b0071e915c41" /> : <SfProjectMessage2 id="/source_8dd8ce4aa97e59447450b4dc" />}</button><button disabled={props.disabled} onClick={props.onCancel} className="rounded border border-border px-3 py-2 text-xs">{continuation ? <SfProjectMessage2 id="/source_7ebc88bffd3a9c31ff8dfd53" /> : <SfProjectMessage2 id="/source_230bf2260c3aa19285181d98" />}</button></div>
  </section>
}

export function PendingMessageEdit(props: {draft: ChatMessageEditDraftV1; disabled: boolean; canApply: boolean; maxCharacters: number; onApply: (text: string) => void; onCancel: () => void}) {
  const sfProjectCopy2 = useSfProjectCopy()

  const [text, setText] = useState(props.draft.text)
  const continuation = props.draft.mode === 'continue'
  const historicalOption = props.draft.mode === 'option'
  return <section data-testid="chat-pending-edit" className="space-y-3 rounded border border-accent/30 bg-bg-surface p-4">
    <h2 className="text-sm font-semibold">{historicalOption ? <SfProjectMessage2 id="/source_5aeb388eebcf25341c00d14b" /> : continuation ? <SfProjectMessage2 id="/source_9c0586b544ef910cb9f1f125" /> : <SfProjectMessage2 id="/source_5ef65c8e15d675f1ab729420" />}</h2>
    <p className="text-xs text-text-muted"><SfProjectMessage id="/source_1ae8d202a98ba16b759e5221" /></p>
    <textarea aria-label={historicalOption ? sfProjectCopy2.text("/source_1504189b1bc62cabe8cc7bd2") : continuation ? sfProjectCopy2.text("/source_4ed332428303a83843fe17d1") : sfProjectCopy2.text("/source_5ef65c8e15d675f1ab729420")} readOnly={continuation || historicalOption} rows={4} value={text} disabled={props.disabled} onChange={event => setText(event.target.value)} className="w-full rounded border border-border bg-bg-base p-2 text-sm" />
    {historicalOption && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_03c89a48365cefa27e76cf48" /></p>}
    <div className="flex gap-2"><button disabled={props.disabled || !props.canApply || !text.trim()} onClick={() => props.onApply(text.trim())} className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40">{historicalOption ? <SfProjectMessage2 id="/source_4468ee4161a2d77fd970c3e6" /> : continuation ? <SfProjectMessage2 id="/source_1bb73ca5140ef328c396cfbf" /> : props.draft.role === 'player' ? <SfProjectMessage2 id="/source_2079e40b0a096ab8724b0133" /> : <SfProjectMessage2 id="/source_cc725bd97783fff2f19157aa" />}</button><button disabled={props.disabled} onClick={props.onCancel} className="rounded border border-border px-3 py-2 text-xs">{historicalOption ? <SfProjectMessage2 id="/source_1aad8e0e38b3dc1517ffe6ce" /> : continuation ? <SfProjectMessage2 id="/source_37c7ffb66be54a03362688de" /> : <SfProjectMessage2 id="/source_3bdcae8f8180b9ad7e2e1086" />}</button></div>
    {props.draft.role === 'character' && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_9f8250fc5a9c650f16c2ed09" /></p>}
  </section>
}
