import type { RefObject } from 'react'
import { useTranslation } from '../../i18n'
import { registeredContextTranslator } from '../../i18n/registered-context'
import { editorUiTextV1 } from '../../i18n/editor-ui'
import { useProjectCopy } from '../../i18n/project-copy-react'
import type { OutlineNode, WorkspaceScope } from '../../lib/types'
import { useOutlineStore } from '../../stores/outline'
import AcknowledgedTextField from '../shared/AcknowledgedTextField'
import { useAuthorRecordSavesV1 } from '../shared/AuthorRecordSaveScope'

export default function AndroidChapterOutline({ node, scope, panel, hasDetail, onDetail }: {
  onDetail?: (id: number) => void; hasDetail: boolean
  node: OutlineNode; scope: WorkspaceScope; panel: RefObject<HTMLDetailsElement | null>
}) {
  const { lang } = useTranslation()
  const copy = useProjectCopy()
  const savedText = useAuthorRecordSavesV1('outlineNodes', node)
  const label = copy.text("/source_edb0ff72d26a74d0e7a3eacf")
  return <details className="an-outline" ref={panel}>
    <summary>{label} · {node.title}</summary>
    <AcknowledgedTextField label={label} rows={4} value={node.summary}
      localSave={savedText('summary')}
      onCommit={(value, expected, confirmation) => useOutlineStore.getState().updateNode(node.id!, { summary: value },
        { scope, expected: { summary: expected as string }, ...(confirmation ? { confirmation } : {}) })}
      placeholder={copy.text("/source_24b30e490e05d2d90ecc2b9a")} />
    {onDetail && <>
      {!hasDetail && <p className="text-sm text-text-secondary">{registeredContextTranslator(lang)('errorGatewayProseDetail')}</p>}
      <button type="button" className="text-accent" onClick={() => onDetail(node.id!)}>{editorUiTextV1(lang, 'ChaptersListPanel_cb97f531')}</button>
    </>}
  </details>
}
