import { productProductionMessage as notice, productProductionUiDisplay, type ProductProductionUiText } from '../../i18n/product-production'
import { useProductProductionText, ProductProductionNotice } from './ProductProductionNotice'
import { getLang } from '../../i18n'
import { useState } from 'react'
import { useDialog } from '../shared/Dialog'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { deleteWork } from '../../lib/workspace/lifecycle'
import { deleteTextAdventureDraftV1 } from '../../lib/product-production/delete-draft'
import type { ProductProductionRecordV1, Work, WorkspaceScope } from '../../lib/types'

function ConfirmDeleteButton(props: { title: ProductProductionUiText; message: ProductProductionUiText; label: ProductProductionUiText; disabled?: boolean; remove(): Promise<void>; onDeleted?(): void | Promise<void> }) {
  const { lang } = useProductProductionText()
  const dialog = useDialog()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ProductProductionUiText>('')
  return <div>
    <button type="button" className="lf-action" disabled={busy || props.disabled} onClick={() => { void (async () => {
      setBusy(true); setError('')
      try {
        if (!await dialog.confirm({ title: () => productProductionUiDisplay(props.title, getLang()), message: () => productProductionUiDisplay(props.message, getLang()), confirmText: () => productProductionUiDisplay(props.label, getLang()), tone: 'danger' })) return
        await flushPendingEditsV1()
        await props.remove()
        await props.onDeleted?.()
      } catch (cause) { setError(cause instanceof Error ? cause : notice('panels150')) }
      finally { setBusy(false) }
    })() }}>{productProductionUiDisplay(props.label, lang)}</button>
    {error && <ProductProductionNotice role="alert" className="text-xs text-error" value={error} failure />}
  </div>
}

export function DeleteProductWorkButton(props: { work: Work; disabled?: boolean; onDeleted?(): void | Promise<void> }) {
  // Legacy production rows can refer to a novel; never offer to delete its owner.
  if (props.work.kind !== 'avg' && props.work.kind !== 'ttrpg') return null
  return <ConfirmDeleteButton title={notice('panels151', { p0: props.work.title })} label={notice('panels152')} disabled={props.disabled}
    message={notice('panels153')}
    remove={() => deleteWork(props.work.id!, { expected: props.work })} onDeleted={props.onDeleted} />
}

export function DeleteTextAdventureDraftButton(props: { scope: WorkspaceScope; production: ProductProductionRecordV1; disabled?: boolean; onDeleted?(): void | Promise<void> }) {
  if (props.production.productType !== 'text-adventure' || !['consulting', 'brief-ready'].includes(props.production.status)) return null
  return <ConfirmDeleteButton title={notice('panels154', { p0: props.production.title })} label={notice('panels155')} disabled={props.disabled}
    message={notice('panels156')}
    remove={() => deleteTextAdventureDraftV1(props.scope, props.production)} onDeleted={props.onDeleted} />
}
