import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from '../../i18n'
import { masterUITranslator } from '../../i18n/master-ui'
import { parseAgentEventPayload, type Project } from '../../lib/types'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import MasterFailure from '../agent/MasterFailure'
import { AndroidReview, useReviewLabels } from '../editor/AndroidReview'

const labels = {
  'zh-CN': ['讨论 / 试写', '只参考本次对话。可以粘贴片段，讨论结果由你决定如何使用。', '加入补充要求'],
  en: ['Discuss / Try a draft', 'Only this conversation is used. Paste an excerpt and decide how to use the reply.', 'Add to instructions'],
  fr: ['Discuter / Essayer', 'Seule cette discussion est utilisée. Collez un extrait et choisissez comment utiliser la réponse.', 'Ajouter aux consignes'],
  de: ['Besprechen / Testen', 'Nur dieser Chat wird verwendet. Text einfügen und selbst entscheiden, was übernommen wird.', 'Zu den Vorgaben'],
  es: ['Conversar / Probar', 'Solo se usa esta conversación. Pega un fragmento y decide cómo usar la respuesta.', 'Añadir a las instrucciones'],
  it: ['Discuti / Prova', 'Viene usata solo questa conversazione. Incolla un estratto e scegli come usare la risposta.', 'Aggiungi alle istruzioni'],
}

export function useDiscussionLabel() {
  return (labels[useTranslation().lang] ?? labels.en)[0]
}

export default function AndroidShortDiscussion({ project, visible, onClose, onAppend, canAppend }: {
  project: Project; visible: boolean; onClose: () => void; canAppend: boolean
  onAppend: (text: string) => void
}) {
  const { lang } = useTranslation()
  const [title, description, append] = labels[lang] ?? labels.en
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
