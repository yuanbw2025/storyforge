export const CHAT_VISUAL_PREFERENCE_CHANGED = 'storyforge:chat-visual-preference-changed'

export function chatVisualPreferenceKeyV1(sessionId: number) {
  return `storyforge:chat-visual-paused:${sessionId}`
}

export function readChatVisualPausedV1(sessionId: number) {
  return localStorage.getItem(chatVisualPreferenceKeyV1(sessionId)) === 'true'
}

export function writeChatVisualPausedV1(sessionId: number, paused: boolean) {
  localStorage.setItem(chatVisualPreferenceKeyV1(sessionId), String(paused))
  window.dispatchEvent(new CustomEvent(CHAT_VISUAL_PREFERENCE_CHANGED, { detail: sessionId }))
}
