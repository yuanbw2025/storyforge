import { CHAT_RUNTIME_OBJECTIVE_CONTEXT_FRAMES } from './chat-action-instructions.generated'
import { formatMessage } from './message-contract.mjs'

/** Exact project wrapper equivalence for retained requests. This verifies the
 * same objective and Gateway text; it never detects an author's language. All
 * compiled locale frames remain valid after the current setting changes. */
export function matchesChatRuntimeObjectiveContextV1(message: unknown, objective: string, context: string): boolean {
  return Object.entries(CHAT_RUNTIME_OBJECTIVE_CONTEXT_FRAMES).some(([locale, frame]) =>
    message === formatMessage(locale, '/source_d536125c21b5c827c0473e16', frame, { p0: objective, p1: context }))
}
