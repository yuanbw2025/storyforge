import { editorUiTextV1 } from '../../i18n/editor-ui'
import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from '../../i18n'
import { masterUITranslator } from '../../i18n/master-ui'
import { parseAgentEventPayload, type Project } from '../../lib/types'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import MasterFailure from '../agent/MasterFailure'
import { AndroidReview, useReviewLabels } from '../editor/AndroidReview'

export function useDiscussionLabel() {
  return editorUiTextV1(useTranslation().lang, 'androidNovelDiscussion')
}

export default function AndroidShortDiscussion({ project, visible, onClose, onAppend, canAppend }: {
  project: Project; visible: boolean; onClose: () => void; canAppend: boolean
  onAppend: (text: string) => void
}) {
  const { lang } = useTranslation()
  const title = editorUiTextV1(lang, 'androidNovelDiscussion')
  const description = editorUiTextV1(lang, 'androidNovelDiscussionInfo')
  const append = editorUiTextV1(lang, 'androidNovelDiscussionAppend')
  const t = masterUITranslator(lang)
  const { later } = useReviewLabels()
  const chat = useMasterCopilot({ project, worldGroupId: null, discussionOnly: true })
  const messages = chat.events.filter(event => event.kind === 'message' && (event.role === 'user'
    || (event.role === 'assistant' && parseAgentEventPayload<{ kind?: string }>(event, {}).kind === 'free-discussion')))
  const recent = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (visible) recent.current?.scrollIntoView({ block: 'start' })
  }, [messages.length, visible])
  if (!visible) return null
  return <AndroidReview title={title} onBack={onClose}>
    <header><strong>{title}</strong><button type="button" onClick={onClose}>{later}</button></header>
    <div className="an-review-fields an-trial" aria-live="polite">
      <p>{description}</p>
      {chat.loading && <p role="status">{t('restoringConversation')}</p>}
      {messages.map((message, index) => <div key={message.id} ref={index === messages.length - 1 ? recent : undefined}
        data-role={message.role}>
        <p className="whitespace-pre-wrap">{message.content}</p>
        {message.role === 'assistant' && canAppend && <button type="button" disabled={chat.busy}
          onClick={() => onAppend(message.content)}>{append}</button>}
      </div>)}
      {chat.error && <MasterFailure error={chat.error} cause={chat.errorCause} />}
    </div>
    <div className="an-trial-compose">
      <textarea aria-label={t('requestAria')} placeholder={title} rows={3}
        value={chat.authorRequest} onChange={e => chat.setAuthorRequest(e.target.value)} disabled={chat.busy} />
      {chat.busy ? <button type="button" onClick={chat.stop}>{t('stop')}</button> :
        <button type="button" disabled={chat.loading || chat.authorConversationId == null || !chat.authorRequest.trim()}
          onClick={() => void chat.discuss(true, 'none')}>{t('sendFree')}</button>}
    </div>
  </AndroidReview>
}
