import type { CharacterInteractionRuntimeState } from '../types'
import { chatInquiryRepliesV1 } from './narrative-inquiry'

export function projectChatPlayerMessages(interaction: CharacterInteractionRuntimeState) {
  const { playerKey } = interaction
  const messages = interaction.messages.filter(message => message.supersededBySequence == null &&
    (message.role === 'player' || message.audienceKeys == null || message.audienceKeys.includes(playerKey)))
    .map(message => ({ ...message, inquiryReply: false }))
  const inquiries = interaction.chatNarrative ? chatInquiryRepliesV1(interaction.chatNarrative, playerKey) : []
  const replies = inquiries.map(reply => ({
    messageId: `inquiry:${reply.sequence}`, eventSequence: reply.sequence, role: 'character' as const,
    speakerKey: reply.respondentName, text: reply.answerText, audienceKeys: [playerKey],
    replyToSequence: reply.questionSequence, supersededBySequence: null, inquiryReply: true,
  }))
  return [...messages, ...replies].sort((left, right) => left.eventSequence - right.eventSequence)
}
